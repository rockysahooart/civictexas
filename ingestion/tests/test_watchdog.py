"""Simulated missed syncs: the watchdog's decisions for each way data can go stale."""
import unittest
from datetime import datetime, timedelta, timezone

from civictexas_ingest.watchdog import SessionState, decide, parse_upstream_cursor

NOW = datetime(2026, 12, 4, 20, 0, tzinfo=timezone.utc)


def state(hours_since_success=1.0, status="succeeded", started_hours_ago=None, upstream_hours_ago=2.0):
    return SessionState(
        session_id="90R",
        last_successful_at=None if hours_since_success is None else NOW - timedelta(hours=hours_since_success),
        upstream_updated_at=None if upstream_hours_ago is None else NOW - timedelta(hours=upstream_hours_ago),
        last_run_status=status,
        last_run_started_at=NOW - timedelta(hours=started_hours_ago if started_hours_ago is not None else hours_since_success or 0),
        last_run_finished_at=None,
    )


class WatchdogTest(unittest.TestCase):
    def test_recent_check_is_ok(self):
        d = decide(state(1), NOW)
        self.assertEqual((d.action, d.category, d.catch_up, d.alert), ("ok", "current", False, False))

    def test_quiet_upstream_is_not_a_failure(self):
        # Checked an hour ago; the Legislature hasn't published changes for two days.
        d = decide(state(1, upstream_hours_ago=48), NOW)
        self.assertEqual((d.action, d.category, d.alert), ("ok", "upstream_quiet", False))
        self.assertIn("not a sync failure", d.notes[0])

    def test_one_missed_slot_starts_a_catch_up(self):
        d = decide(state(4), NOW)
        self.assertEqual((d.action, d.category, d.catch_up, d.alert), ("catch_up", "missed_schedule", True, False))

    def test_just_inside_the_slot_waits(self):
        self.assertEqual(decide(state(3.4), NOW).action, "ok")

    def test_six_hours_without_success_alerts_and_catches_up(self):
        d = decide(state(6.5), NOW)
        self.assertEqual((d.action, d.catch_up, d.alert), ("alert", True, True))

    def test_failing_runs_are_named_as_failures(self):
        d = decide(state(7, status="failed", started_hours_ago=0.5), NOW)
        self.assertEqual((d.category, d.alert, d.catch_up), ("sync_failing", True, True))
        self.assertEqual(decide(state(5, status="partial", started_hours_ago=1), NOW).category, "sync_failing")

    def test_running_sync_is_not_doubled(self):
        d = decide(state(4, status="running", started_hours_ago=0.2), NOW)
        self.assertEqual((d.action, d.catch_up), ("ok", False))
        self.assertIn("running now", d.notes[0])

    def test_running_sync_past_its_timeout_is_stuck(self):
        d = decide(state(8, status="running", started_hours_ago=4), NOW)
        self.assertEqual((d.category, d.catch_up, d.alert), ("sync_stuck", True, True))

    def test_never_synced_alerts(self):
        d = decide(state(None, status=None, upstream_hours_ago=None), NOW)
        self.assertEqual((d.action, d.alert, d.catch_up), ("alert", True, True))

    def test_upstream_cursor_is_central_time(self):
        # TLC's change index is in Central time: 2:00 AM CST is 08:00 UTC.
        self.assertEqual(parse_upstream_cursor("12/04/2026 02:00:00 AM"), datetime(2026, 12, 4, 8, 0, tzinfo=timezone.utc))
        self.assertIsNone(parse_upstream_cursor(""))
        self.assertIsNone(parse_upstream_cursor("garbage"))


if __name__ == "__main__":
    unittest.main()
