"""Command line entry point.

    python -m civictexas_ingest sync --session 90R --mode sample
    python -m civictexas_ingest sync --session 89R --mode incremental
    python -m civictexas_ingest sync --session 90R --mode full --limit 50
    python -m civictexas_ingest sync --session 89R --bills "HB 2,SB 1"
"""
import argparse
import json
import logging
import os
import sys
from pathlib import Path

from . import db
from .config import Config
from .fetch import Fetcher
from .models import BillRef
from .providers.tlc_ftp import TlcFtpProvider, parse_bill_id
from .sync import should_skip, sync_bills

# Exit status when another sync of the same session is running (EX_TEMPFAIL): not an error, nothing done.
ALREADY_RUNNING = 75

SAMPLE_FILE = Path(__file__).resolve().parent.parent / "sample_bills.json"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="civictexas_ingest")
    sub = parser.add_subparsers(dest="command", required=True)
    s = sub.add_parser("sync", help="synchronize bills from the official TLC bulk files")
    s.add_argument("--session", required=True, help="TLC session code, e.g. 89R, 891, 90R")
    s.add_argument("--mode", choices=["sample", "incremental", "full"], default="sample")
    s.add_argument("--bills", help="comma-separated bill ids (overrides --mode sample list)")
    s.add_argument("--limit", type=int, help="maximum bills to process (full mode)")
    s.add_argument("--refresh-documents", action="store_true",
                   help="re-download stored document versions to detect corrections")
    s.add_argument("--force", action="store_true", help="ignore SYNC_MIN_INTERVAL_MINUTES")
    s.add_argument("--resume-hours", type=float, default=None,
                   help="full mode: skip bills confirmed within this many hours (default 6; 0 disables)")
    s.add_argument("-v", "--verbose", action="store_true")
    e = sub.add_parser("enrich", help="add member details (Open States) and member-level floor votes (House Journal)")
    e.add_argument("--session", required=True)
    e.add_argument("--members", action="store_true", help="party and district from the Open States people repository")
    e.add_argument("--votes", action="store_true",
                   help="Open States member votes (needs OPEN_STATES_API_KEY; for manual review only)")
    e.add_argument("--journal-votes", action="store_true",
                   help="House record votes: counts and member votes from the official House Journal")
    e.add_argument("--max-votes", type=int, default=500, help="journal votes: maximum record votes this run")
    e.add_argument("--force", action="store_true", help="re-read member data even if unchanged")
    e.add_argument("--max-bills", type=int, default=100, help="votes: maximum bills to fetch this run")
    e.add_argument("-v", "--verbose", action="store_true")
    r = sub.add_parser("recover-documents",
                       help="retry bill text whose official HTML was a placeholder; fall back to the official PDF")
    r.add_argument("--session", help="limit to one session, e.g. 90R")
    r.add_argument("--limit", type=int, default=500, help="maximum versions to check this run")
    r.add_argument("--dry-run", action="store_true", help="fetch and extract, but write nothing")
    r.add_argument("-v", "--verbose", action="store_true")
    c = sub.add_parser("calendar", help="committee meeting notices, Sunset Commission meetings and laws' effective dates")
    c.add_argument("--sources", default="notices,sunset,laws",
                   help="comma-separated: notices (TLO), sunset (Sunset Commission), laws (TLC session reports)")
    c.add_argument("--law-sessions", default="89R 892 90R",
                   help="space-separated TLC session codes whose enacted laws' effective dates to read")
    c.add_argument("--law-hours", type=float, default=20,
                   help="laws: skip if read within this many hours (the reports change about daily); 0 always reads")
    c.add_argument("--history", metavar="LEGISLATURE",
                   help="notices: also read each committee's meeting list for this Legislature, e.g. 89")
    c.add_argument("--since", help="with --history: only meetings on or after this date (YYYY-MM-DD)")
    c.add_argument("-v", "--verbose", action="store_true")
    w = sub.add_parser("watchdog", help="report data freshness and whether a catch-up sync or alert is needed")
    w.add_argument("--sessions", required=True, help="space-separated session codes, e.g. \"90R\"")
    w.add_argument("--simulate-hours-since-success", type=float, default=None,
                   help="test only: pretend the last successful check was this many hours ago")
    w.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO if args.verbose else logging.WARNING,
                        format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("civictexas_ingest.sync.progress").setLevel(logging.INFO)
    config = Config.from_env()
    if args.command == "watchdog":
        return _watchdog(args, config)
    if args.command == "enrich":
        return _enrich(args, config)
    if args.command == "calendar":
        return _calendar(args, config)
    fetcher = Fetcher(min_interval=config.request_interval_seconds, max_retries=config.max_retries,
                      timeout=config.request_timeout_seconds)
    provider = TlcFtpProvider(fetcher, base_url=config.tlc_ftp_base)
    if args.command == "recover-documents":
        return _recover(args, config, provider, fetcher)

    with db.connect(config.database_url) as conn:
        # Checked before listing changes, so a second start costs no requests to the Legislature's server.
        # sync_bills checks again atomically when it claims the run.
        if db.running_run(conn, provider.source_id, args.session):
            print(f"Not starting {args.session}: another sync of this session is running.")
            return ALREADY_RUNNING
        if args.mode == "incremental" and not args.force and \
                should_skip(conn, provider, args.session, config.min_sync_interval_minutes):
            print(f"Skipping {args.session}: last successful sync was under "
                  f"{config.min_sync_interval_minutes} minutes ago (use --force to override).")
            return 0

        cursor = None
        if args.bills:
            refs = [BillRef(args.session, *parse_bill_id(b)) for b in args.bills.split(",") if b.strip()]
            mode = "sample"
        elif args.mode == "sample":
            sample = json.loads(SAMPLE_FILE.read_text())
            if args.session not in sample:
                print(f"No sample bills defined for {args.session} in {SAMPLE_FILE.name}", file=sys.stderr)
                return 2
            refs = [BillRef(args.session, *parse_bill_id(b)) for b in sample[args.session]]
            mode = "sample"
        elif args.mode == "incremental":
            _, previous = db.get_sync_state(conn, provider.source_id, args.session)
            refs, cursor = provider.list_changed_bills(args.session, previous)
            mode = "incremental"
        else:
            refs = provider.list_bills(args.session, limit=args.limit)
            mode = "full"

        resume = args.resume_hours if args.resume_hours is not None else (6 if mode == "full" else 0)
        result = sync_bills(conn, provider, args.session, refs, mode=mode,
                            fetch_documents=config.fetch_documents, refresh_documents=args.refresh_documents,
                            max_document_bytes=config.max_document_bytes, cursor=cursor,
                            reconnect=lambda: db.connect(config.database_url), resume_within_hours=resume)
        if result.conn is not None and result.conn is not conn:
            result.conn.close()

    if result.status == "already_running":
        print(f"Not starting {args.session}: another sync of this session started first.")
        return ALREADY_RUNNING
    print(f"{args.session} {mode}: {result.status} - {result.seen} seen, {result.changed} changed, "
          f"{result.documents_added} documents added, {len(result.errors)} errors, "
          f"{result.skipped_recent} skipped as recently synced, {result.reconnects} reconnects, "
          f"{fetcher.request_count} requests")
    for error in result.errors:
        print(f"  error: {error}", file=sys.stderr)
    return 0 if result.status in ("succeeded", "partial") else 1


def _calendar(args, config) -> int:
    from datetime import date
    from . import calendar_sources as cal

    fetcher = Fetcher(min_interval=config.request_interval_seconds, max_retries=config.max_retries,
                      timeout=config.request_timeout_seconds)
    wanted = {s.strip() for s in args.sources.split(",") if s.strip()}
    today = cal.texas_today()
    failed = 0
    with db.connect(config.database_url) as conn:
        jobs = []
        if "notices" in wanted:
            since = date.fromisoformat(args.since) if args.since else None
            jobs.append(("committee notices", lambda: cal.sync_notices(conn, fetcher, today, args.history, since)))
        if "sunset" in wanted:
            jobs.append(("Sunset Commission", lambda: cal.sync_sunset(conn, fetcher, today)))
        if "laws" in wanted:
            if args.law_hours and cal.laws_checked_recently(conn, args.law_hours):
                print(f"laws' effective dates: read within {args.law_hours:g} hours; skipped")
            else:
                jobs.append(("laws' effective dates", lambda: cal.sync_laws(conn, fetcher, args.law_sessions.split())))
        for name, job in jobs:
            try:
                r = job()
            except Exception as error:  # one source failing doesn't stop the others
                conn.rollback()
                failed += 1
                print(f"{name}: failed ({type(error).__name__}: {error})", file=sys.stderr)
                continue
            print(f"{name}: {r.status} - {r.seen} seen, {r.changed} changed, {len(r.errors)} errors"
                  + (f"; {r.notes}" if r.notes else ""))
            for error in r.errors[:10]:
                print(f"  error: {error}", file=sys.stderr)
    print(f"{fetcher.request_count} requests")
    return 1 if failed else 0


def _recover(args, config, provider, fetcher) -> int:
    from .documents import recover_documents

    with db.connect(config.database_url) as conn:
        r = recover_documents(conn, provider, args.session, config.max_document_bytes, limit=args.limit,
                              dry_run=args.dry_run)
    prefix = "dry run, nothing written: " if args.dry_run else ""
    print(f"{prefix}{r.checked} placeholder or PDF-derived versions checked: {r.recovered_html} now have official "
          f"HTML, {r.recovered_pdf} use text from the official PDF, {r.still_placeholder} still have no text, "
          f"{fetcher.request_count} requests")
    for error in r.errors or []:
        print(f"  {error['document']}: {error['error']}", file=sys.stderr)
    return 0


def _enrich(args, config) -> int:
    from .enrich import enrich_members, enrich_votes
    from .providers.open_states import OpenStatesPeople, OpenStatesVotes

    if not (args.members or args.votes or args.journal_votes):
        print("Choose --members, --journal-votes and/or --votes", file=sys.stderr)
        return 2
    status = 0
    with db.connect(config.database_url) as conn:
        if args.members:
            token = os.environ.get("GITHUB_TOKEN")
            api_fetcher = Fetcher(min_interval=0.2, max_retries=config.max_retries, timeout=config.request_timeout_seconds,
                                  headers={"Authorization": f"Bearer {token}"} if token else None)
            people = OpenStatesPeople(Fetcher(min_interval=0.2, max_retries=config.max_retries,
                                              timeout=config.request_timeout_seconds), api_fetcher)
            r = enrich_members(conn, people, args.session, force=args.force)
            print(f"{args.session} members: {r.status} - {'unchanged, skipped' if r.skipped else f'{r.matched} matched, {len(r.unmatched)} unmatched'}")
        if args.votes:
            if not config.open_states_api_key:
                print(f"{args.session} votes: skipped - OPEN_STATES_API_KEY is not set")
            else:
                api = OpenStatesVotes(Fetcher(min_interval=1.0, max_retries=config.max_retries,
                                              timeout=config.request_timeout_seconds,
                                              headers={"X-API-KEY": config.open_states_api_key}),
                                      config.open_states_api_key)
                r = enrich_votes(conn, api, args.session, max_bills=args.max_bills)
                print(f"{args.session} votes: {r.status} - {r.bills} bills, {r.votes} floor votes, "
                      f"{r.member_votes} member votes, {len(r.not_found)} not in Open States, "
                      f"{len(r.warnings)} data warnings, {len(r.errors)} errors"
                      + (f"; stopped: {r.stopped}" if r.stopped else ""))
                for warning in r.warnings:
                    print(f"  warning: {warning}")
                for error in r.errors:
                    print(f"  error: {error}", file=sys.stderr)
                status = 0 if r.status != "failed" else 1
        if args.journal_votes:
            from .journal_votes import enrich_house_journal_votes
            from .providers.house_journal import HouseJournal
            journal = HouseJournal(Fetcher(min_interval=config.request_interval_seconds, max_retries=config.max_retries,
                                           timeout=config.request_timeout_seconds), args.session)
            r = enrich_house_journal_votes(conn, journal, args.session, max_votes=args.max_votes)
            print(f"{args.session} journal votes: {r.status} - {r.votes} record votes, {r.member_votes} member votes, "
                  f"{len(r.unmatched)} names not linked, {len(r.not_found)} not in a published journal yet, "
                  f"{len(r.warnings)} withheld lists, {len(r.errors)} errors, {journal.fetches()} pages fetched"
                  + (f"; stopped: {r.stopped}" if r.stopped else ""))
            for warning in r.warnings:
                print(f"  warning: {warning}")
            for error in r.errors:
                print(f"  error: {error}", file=sys.stderr)
            if r.status == "failed":
                status = 1
    return status




def _watchdog(args, config) -> int:
    """Prints one JSON decision per session; writes GitHub step outputs when available."""
    from datetime import datetime, timedelta, timezone
    from . import watchdog
    now = datetime.now(timezone.utc)
    sessions = args.sessions.split()
    with db.connect(config.database_url) as conn:
        states = watchdog.load_states(conn, sessions)
    if args.simulate_hours_since_success is not None:
        for s in states:
            s.last_successful_at = now - timedelta(hours=args.simulate_hours_since_success)
            if s.last_run_status == "running":
                s.last_run_status = "succeeded"
    decisions = [watchdog.decide(s, now) for s in states]
    print(watchdog.report(decisions))
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with open(output, "a") as f:
            f.write(f"catch_up={' '.join(d.session_id for d in decisions if d.catch_up)}\n")
            f.write(f"alert={'true' if any(d.alert for d in decisions) else 'false'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
