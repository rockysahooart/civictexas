"""Synchronization orchestrator.

Modes
- sample:      a fixed list of bills (see sample_bills.json). Used for the proof of concept.
- incremental: bills listed in the source's change index since the last cursor.
- full:        every bill in a session (paginated by range folder). Use --limit.

One bill failing does not stop the run. Each failure is logged in
sync_runs.errors and the run is marked 'partial'.

Recovery
- If the database connection drops (restart, password reset, pooler
  failover), the run reconnects with backoff and retries the current bill.
- Full runs can skip bills confirmed within the last few hours
  (`resume_within_hours`), so a restarted run continues where it stopped.
- A run left 'running' by a crashed job is marked failed when the next
  run for the same session starts.
"""
import logging
import time
from dataclasses import dataclass, field
from datetime import timedelta
from typing import Callable, Iterable, List, Optional

import psycopg

from . import db
from .documents import store_bill_text
from .fetch import FetchError
from .models import BillRef
from .providers.base import LegislativeProvider, ValidationError
from .status import derive_status

log = logging.getLogger(__name__)
# Progress lines are always shown (the CLI sets this logger to INFO).
progress_log = logging.getLogger(__name__ + ".progress")


@dataclass
class SyncResult:
    run_id: Optional[str]  # None when another sync of the session was already running
    status: str
    seen: int = 0
    changed: int = 0
    documents_added: int = 0
    skipped_recent: int = 0
    reconnects: int = 0
    errors: List[dict] = field(default_factory=list)
    conn: Optional[psycopg.Connection] = None  # the live connection at the end (may be a new one)


MAX_RECONNECTS = 5
PROGRESS_EVERY = 25


def _progress(result: "SyncResult", total: Optional[int], final: bool = False) -> None:
    failed = len({e["bill"] for e in result.errors if "document" not in e})
    pending = f", {total - result.seen - result.skipped_recent} pending" if total is not None else ""
    progress_log.info(
            "%s: %d processed (%d changed, %d failed), %d skipped as recently synced%s, "
            "%d documents added, %d reconnects",
            "finished" if final else "progress", result.seen, result.changed, failed,
            result.skipped_recent, pending, result.documents_added, result.reconnects)


def _connection_lost(conn: psycopg.Connection, error: Exception) -> bool:
    return conn.closed or conn.broken or isinstance(error, psycopg.OperationalError)


def _reconnect(reconnect: Callable[[], psycopg.Connection], attempt: int,
               sleep: Callable[[float], None]) -> psycopg.Connection:
    delay = min(60.0, 2.0 ** attempt)
    log.warning("database connection lost; reconnecting in %.0fs (attempt %d)", delay, attempt)
    sleep(delay)
    return reconnect()


def should_skip(conn: psycopg.Connection, provider: LegislativeProvider, session_id: str,
                min_interval_minutes: int) -> bool:
    last_success, _ = db.get_sync_state(conn, provider.source_id, session_id)
    if last_success is None or min_interval_minutes <= 0:
        return False
    return db.utcnow() - last_success < timedelta(minutes=min_interval_minutes)


def sync_bills(conn: psycopg.Connection, provider: LegislativeProvider, session_id: str, refs: Iterable[BillRef],
               mode: str, fetch_documents: bool = True, refresh_documents: bool = False,
               max_document_bytes: int = 5_000_000, cursor: Optional[str] = None,
               reconnect: Optional[Callable[[], psycopg.Connection]] = None,
               resume_within_hours: float = 0, sleep: Callable[[float], None] = time.sleep) -> SyncResult:
    session_end = db.ensure_session(conn, session_id)
    conn.commit()
    db.close_stale_runs(conn, provider.source_id, session_id)
    run_id = db.claim_run(conn, provider.source_id, session_id, mode)
    if run_id is None:
        log.warning("another sync of %s is running; not starting a second", session_id)
        return SyncResult(run_id=None, status="already_running", conn=conn)
    result = SyncResult(run_id=run_id, status="running")
    recent = db.recently_synced(conn, session_id, resume_within_hours) if resume_within_hours > 0 else set()
    total = len(refs) if isinstance(refs, (list, tuple)) else None

    for ref in refs:
        if result.seen and result.seen % PROGRESS_EVERY == 0:
            _progress(result, total)
        if (ref.bill_type, ref.bill_number) in recent:
            result.skipped_recent += 1
            continue
        result.seen += 1
        attempt = 0
        while True:
            try:
                changed, added, doc_errors = _sync_one(conn, provider, ref, session_end, fetch_documents,
                                                       refresh_documents, max_document_bytes)
                # Counted only after the bill's transaction committed, so a retry never double-counts.
                result.changed += changed
                result.documents_added += added
                result.errors.extend(doc_errors)
                break
            except (ValidationError, FetchError, psycopg.Error, ValueError) as error:
                if isinstance(error, psycopg.Error) and _connection_lost(conn, error) \
                        and reconnect and attempt < MAX_RECONNECTS:
                    attempt += 1
                    result.reconnects += 1
                    try:
                        conn.close()
                    except psycopg.Error:
                        pass
                    try:
                        conn = _reconnect(reconnect, attempt, sleep)
                    except psycopg.Error as connect_error:
                        log.warning("reconnect failed: %s", type(connect_error).__name__)
                    continue  # retry the same bill
                if not conn.closed and not conn.broken:
                    conn.rollback()
                log.error("failed %s: %s", ref, error)
                result.errors.append({"bill": str(ref), "error": f"{type(error).__name__}: {error}"})
                if conn.closed or conn.broken:
                    raise  # cannot record anything without a connection
                break

    if result.seen == 0:
        result.status = "succeeded"
    elif len({e["bill"] for e in result.errors}) >= result.seen:
        result.status = "failed"
    else:
        result.status = "partial" if result.errors else "succeeded"

    _progress(result, total, final=True)
    notes = f"skipped {result.skipped_recent} recently synced; reconnects {result.reconnects}"
    db.finish_run(conn, run_id, result.status, result.seen, result.changed, result.documents_added, result.errors,
                  notes=notes)
    if result.status in ("succeeded", "partial"):
        # Only advance the incremental cursor when every bill succeeded, so
        # failed bills are retried next time.
        db.save_sync_state(conn, provider.source_id, session_id, run_id,
                           cursor if result.status == "succeeded" else None)
    result.conn = conn
    return result


def _sync_one(conn, provider, ref, session_end, fetch_documents, refresh_documents, max_document_bytes):
    """Fetch and store one bill in one transaction. Returns (changed, documents added, errors)."""
    changed, added, doc_errors = 0, 0, []
    bill = provider.fetch_bill(ref)
    synced_at = db.utcnow()
    bill.status, bill.status_date = derive_status(bill.ref.bill_type, bill.actions, session_end)
    existing = db.get_bill_hash(conn, bill)
    # Status can change without the record changing (e.g. the session ends).
    if existing and existing[1] == bill.content_hash and existing[2] == bill.status \
            and not refresh_documents:
        bill_id = existing[0]
        db.touch_bill(conn, bill_id, synced_at)
        log.info("unchanged %s", ref)
    else:
        bill_id = db.upsert_bill(conn, bill, session_end, synced_at)
        changed = 1
        log.info("updated %s (%s)", ref, bill.status)

    if fetch_documents:
        have = db.current_document_hashes(conn, bill_id)
        for doc in bill.documents:
            if doc.doc_type == "analysis" or not doc.source_html_url:
                continue  # analyses are linked, not stored, in this phase
            if (doc.doc_type, doc.version_code) in have and not refresh_documents:
                continue
            if doc.doc_type == "bill_text":
                # Handles TLC placeholder HTML by falling back to the official PDF.
                try:
                    outcome = store_bill_text(conn, provider, bill_id, ref.bill_type, ref.bill_number, doc,
                                              max_document_bytes)
                except ValueError as error:
                    doc_errors.append({"bill": str(ref), "document": doc.source_html_url, "error": str(error)})
                    continue
                added += outcome.stored
                if outcome.note:
                    # Not a sync failure: the version is stored and the site links to its PDF.
                    # recover-documents retries it on every scheduled run.
                    log.warning("%s %s: placeholder kept (%s)", ref, doc.version_code, outcome.note)
                continue
            raw = provider.fetch_document(doc.source_html_url)
            if len(raw) > max_document_bytes:
                doc_errors.append({"bill": str(ref), "document": doc.source_html_url,
                                   "error": f"skipped: {len(raw)} bytes exceeds limit"})
                continue
            if db.store_document(conn, bill_id, doc, raw, provider.source_id):
                added += 1
    conn.commit()
    return changed, added, doc_errors
