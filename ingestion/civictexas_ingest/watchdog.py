"""Freshness watchdog: decides whether legislative data needs a catch-up sync or an alert.

Runs independently of the sync schedule (.github/workflows/watchdog.yml). It never
writes legislative data and never triggers paid summary generation. It only reads
sync_state and sync_runs, then reports one decision per session:

- ok              the last successful check is recent.
- catch_up        no successful check for CATCH_UP_AFTER hours and no sync running:
                  start an incremental sync now (the sync workflow's concurrency group
                  and checkpoint cursor keep a double start harmless).
- alert           no successful check for ALERT_AFTER hours: tell the owner (an issue),
                  in addition to a catch-up when one is possible.

It also classifies why data looks old, so an upstream publication delay is not
reported as our failure:

- current           checked recently.
- upstream_quiet    checked recently, and the Legislature's change index simply has
                    no newer changes (publication delay or a quiet period). Not an alert.
- missed_schedule   no failed run, but no successful run either: the scheduler didn't run.
- sync_failing      the latest finished run failed or was partial.
- sync_stuck        a run has been "running" longer than the workflow timeout.
"""
from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from zoneinfo import ZoneInfo

SOURCE_ID = "tlc_ftp"
CENTRAL = ZoneInfo("America/Chicago")

CATCH_UP_AFTER = timedelta(hours=3, minutes=30)  # one 3-hour slot missed, with margin
ALERT_AFTER = timedelta(hours=6)
STUCK_AFTER = timedelta(hours=3, minutes=15)  # the sync job's timeout is 180 minutes
UPSTREAM_QUIET_AFTER = timedelta(hours=36)  # only informational


@dataclass
class SessionState:
    session_id: str
    last_successful_at: Optional[datetime]
    upstream_updated_at: Optional[datetime]
    last_run_status: Optional[str]
    last_run_started_at: Optional[datetime]
    last_run_finished_at: Optional[datetime]


@dataclass
class Decision:
    session_id: str
    action: str  # ok | catch_up | alert
    category: str  # current | upstream_quiet | missed_schedule | sync_failing | sync_stuck
    catch_up: bool
    alert: bool
    hours_since_success: Optional[float]
    upstream_updated_at: Optional[str]
    last_run_status: Optional[str]
    reason: str
    notes: List[str] = field(default_factory=list)


def parse_upstream_cursor(cursor: Optional[str]) -> Optional[datetime]:
    """The TLC change-index timestamp stored as the incremental cursor, in Central time."""
    if not cursor:
        return None
    for fmt in ("%m/%d/%Y %I:%M:%S %p", "%m/%d/%Y %H:%M:%S", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(cursor.strip(), fmt).replace(tzinfo=CENTRAL).astimezone(timezone.utc)
        except ValueError:
            continue
    return None


def decide(state: SessionState, now: datetime) -> Decision:
    age = now - state.last_successful_at if state.last_successful_at else None
    hours = round(age.total_seconds() / 3600, 2) if age is not None else None
    running = state.last_run_status == "running" and state.last_run_started_at is not None
    stuck = running and now - state.last_run_started_at > STUCK_AFTER
    in_progress = running and not stuck
    stale = age is None or age > CATCH_UP_AFTER
    overdue = age is None or age > ALERT_AFTER
    notes: List[str] = []

    if not stale:
        quiet = state.upstream_updated_at is not None and now - state.upstream_updated_at > UPSTREAM_QUIET_AFTER
        category = "upstream_quiet" if quiet else "current"
        if quiet:
            notes.append("Checked recently; the Legislature's change index has no newer changes. "
                         "This is a publication delay or a quiet period, not a sync failure.")
        return Decision(state.session_id, "ok", category, False, False, hours,
                        _iso(state.upstream_updated_at), state.last_run_status,
                        "last successful check is recent", notes)

    if stuck:
        category = "sync_stuck"
        reason = "a sync run has been marked running longer than the workflow timeout"
    elif state.last_run_status in ("failed", "partial"):
        category = "sync_failing"
        reason = f"the latest run ended {state.last_run_status}"
    else:
        category = "missed_schedule"
        reason = "no sync has run recently; the scheduler likely skipped or delayed it"

    catch_up = not in_progress
    if in_progress:
        notes.append("A sync is running now; not starting another.")
    action = "alert" if overdue else "catch_up" if catch_up else "ok"
    return Decision(state.session_id, action, category, catch_up, overdue, hours,
                    _iso(state.upstream_updated_at), state.last_run_status, reason, notes)


def _iso(value: Optional[datetime]) -> Optional[str]:
    return value.astimezone(timezone.utc).isoformat(timespec="minutes") if value else None


def load_states(conn, sessions: List[str]) -> List[SessionState]:
    states = []
    for session_id in sessions:
        row = conn.execute(
            "select last_successful_at, cursor from sync_state where source_id = %s and session_id = %s",
            (SOURCE_ID, session_id)).fetchone()
        run = conn.execute(
            """
            select status, started_at, finished_at from sync_runs
            where source_id = %s and session_id = %s and mode in ('incremental', 'full', 'sample')
            order by started_at desc limit 1
            """, (SOURCE_ID, session_id)).fetchone()
        states.append(SessionState(
            session_id=session_id,
            last_successful_at=row[0] if row else None,
            upstream_updated_at=parse_upstream_cursor(row[1]) if row else None,
            last_run_status=run[0] if run else None,
            last_run_started_at=run[1] if run else None,
            last_run_finished_at=run[2] if run else None,
        ))
    return states


def report(decisions: List[Decision]) -> str:
    return json.dumps([asdict(d) for d in decisions], indent=2)
