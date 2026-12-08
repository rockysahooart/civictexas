"""Integration tests against a real PostgreSQL database.

Set TEST_DATABASE_ADMIN_URL to a server where a throwaway database
`civictexas_test` may be created and dropped, e.g.
    postgresql://postgres@localhost:54329/postgres
Skipped when it is not set.
"""
import json
from datetime import date
import os
from pathlib import Path

import psycopg
import pytest

from civictexas_ingest.models import BillRef
from civictexas_ingest.providers.base import LegislativeProvider, ValidationError
from civictexas_ingest.providers.tlc_ftp import parse_bill_xml
from civictexas_ingest.sync import sync_bills

ROOT = Path(__file__).resolve().parents[2]
OFFICIAL = Path(__file__).parent / "fixtures" / "official"
ADMIN_URL = os.environ.get("TEST_DATABASE_ADMIN_URL")
pytestmark = pytest.mark.skipif(not ADMIN_URL, reason="TEST_DATABASE_ADMIN_URL not set")


class FixtureProvider(LegislativeProvider):
    """Serves the official fixture files instead of hitting the network."""
    source_id = "tlc_ftp"
    is_authoritative = True

    def __init__(self):
        self.bills = {BillRef("89R", "HB", 2): (OFFICIAL / "89R_HB_2.xml").read_bytes(),
                      BillRef("89R", "HB", 4): (OFFICIAL / "89R_HB_4.xml").read_bytes(),
                      BillRef("90R", "HB", 101): (OFFICIAL / "90R_HB_101.xml").read_bytes(),
                      BillRef("90R", "HB", 1344): (OFFICIAL / "90R_HB_1344.xml").read_bytes()}
        self.documents = {}
        self.default_document = (OFFICIAL / "90R_HB00101I.htm").read_bytes()

    def list_bills(self, session_id, bill_types=None, limit=None):
        return iter([r for r in self.bills if r.session_id == session_id])

    def list_changed_bills(self, session_id, since_cursor):
        return list(self.list_bills(session_id)), "cursor"

    def fetch_bill(self, ref):
        if ref not in self.bills:
            raise ValidationError(f"no fixture for {ref}")
        return parse_bill_xml(self.bills[ref], source_url=f"fixture://{ref}", expected=ref)

    def fetch_document(self, url):
        return self.documents.get(url, self.default_document)


@pytest.fixture()
def conn():
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute("drop database if exists civictexas_test")
        admin.execute("create database civictexas_test")
    url = ADMIN_URL.rsplit("/", 1)[0] + "/civictexas_test"
    with psycopg.connect(url, autocommit=True) as setup:
        setup.execute((ROOT / "supabase/local/supabase_shim.sql").read_text())
        # Mimic Supabase's default privileges so tests catch over-broad grants.
        setup.execute("alter default privileges in schema public grant all on tables to anon, authenticated")
        for migration in sorted((ROOT / "supabase/migrations").glob("*.sql")):
            setup.execute(migration.read_text())
    with psycopg.connect(url, prepare_threshold=None) as connection:
        yield connection
    with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
        admin.execute("drop database if exists civictexas_test with (force)")


def count(conn, sql, *params):
    return conn.execute(sql, params).fetchone()[0]


def test_sync_is_idempotent(conn):
    provider = FixtureProvider()
    first = sync_bills(conn, provider, "89R", [BillRef("89R", "HB", 2)], mode="sample")
    assert first.status == "succeeded" and first.changed == 1
    assert first.documents_added == 10  # 5 bill text versions + 5 fiscal notes
    assert count(conn, "select count(*) from bill_actions") > 100
    assert count(conn, "select status from bills where bill_number = 2") == "signed"
    assert count(conn, "select count(*) from votes where vote_type = 'committee'") == 2
    assert count(conn, "select count(*) from votes where vote_type = 'floor' and yeas is null") >= 1

    second = sync_bills(conn, provider, "89R", [BillRef("89R", "HB", 2)], mode="sample")
    assert (second.changed, second.documents_added) == (0, 0)
    assert count(conn, "select count(*) from bills") == 1
    assert count(conn, "select count(*) from source_documents") == 10
    assert count(conn, "select count(*) from sync_runs where status = 'succeeded'") == 2


def test_bill_numbers_are_scoped_to_sessions(conn):
    provider = FixtureProvider()
    xml = (OFFICIAL / "90R_HB_101.xml").read_bytes()
    provider.bills[BillRef("89R", "HB", 101)] = xml.replace(b'bill="90(R) HB 101"', b'bill="89(R) HB 101"')  # SYNTHETIC
    sync_bills(conn, provider, "90R", [BillRef("90R", "HB", 101)], mode="sample", fetch_documents=False)
    sync_bills(conn, provider, "89R", [BillRef("89R", "HB", 101)], mode="sample", fetch_documents=False)
    assert count(conn, "select count(*) from bills where bill_type = 'HB' and bill_number = 101") == 2


def test_changed_text_creates_new_version_and_supersedes_summary(conn):
    provider = FixtureProvider()
    ref = BillRef("90R", "HB", 101)
    sync_bills(conn, provider, "90R", [ref], mode="sample")
    doc_id, version_id, bill_id = conn.execute(
        "select id, bill_version_id, bill_id from source_documents where doc_type = 'bill_text'").fetchone()
    conn.execute(
        "insert into ai_summaries (bill_id, bill_version_id, source_document_id, source_content_hash, provider,"
        " model_id, prompt_version, content, validation, review_status)"
        " values (%s, %s, %s, 'h', 'test', 'test-model', 'v1', '{}', '{}', 'approved')",
        (bill_id, version_id, doc_id))
    conn.commit()

    # SYNTHETIC correction to the published text.
    url = next(d.source_html_url for d in provider.fetch_bill(ref).documents)
    provider.documents[url] = provider.default_document.replace(b"medical assistance", b"medical aid")
    result = sync_bills(conn, provider, "90R", [ref], mode="sample", refresh_documents=True)
    assert result.documents_added == 1

    rows = conn.execute("select is_current, supersedes_id from source_documents where doc_type = 'bill_text'"
                        " order by retrieved_at").fetchall()
    assert len(rows) == 2
    assert rows[0][0] is False and rows[1][0] is True
    assert rows[1][1] == doc_id
    assert count(conn, "select review_status from ai_summaries") == "superseded"


def test_source_documents_are_immutable(conn):
    sync_bills(conn, FixtureProvider(), "90R", [BillRef("90R", "HB", 101)], mode="sample")
    with pytest.raises(psycopg.errors.RaiseException, match="immutable"):
        conn.execute("update source_documents set plain_text = 'tampered'")
    conn.rollback()


def test_failures_are_logged_without_stopping_the_run(conn):
    refs = [BillRef("90R", "HB", 999), BillRef("90R", "HB", 101)]
    result = sync_bills(conn, FixtureProvider(), "90R", refs, mode="sample", fetch_documents=False,
                        cursor="new-cursor")
    assert result.status == "partial"
    errors = count(conn, "select errors from sync_runs")
    assert errors[0]["bill"] == "90R HB 999"
    # Cursor is not advanced on a partial run, so the failure is retried.
    assert count(conn, "select cursor from sync_state") is None


def as_role(conn, role, user_id=None):
    conn.execute(f"set local role {role}")
    if user_id:
        conn.execute("select set_config('request.jwt.claim.sub', %s, true)", (str(user_id),))


def test_row_level_security(conn):
    sync_bills(conn, FixtureProvider(), "90R", [BillRef("90R", "HB", 101)], mode="sample")
    doc_id, version_id, bill_id = conn.execute(
        "select id, bill_version_id, bill_id from source_documents where doc_type = 'bill_text'").fetchone()
    for status in ("pending_review", "rejected"):
        conn.execute(
            "insert into ai_summaries (bill_id, bill_version_id, source_document_id, source_content_hash, provider,"
            " model_id, prompt_version, content, validation, review_status)"
            " values (%s, %s, %s, 'h', 'test', 'm', 'v1', '{}', '{}', %s)", (bill_id, version_id, doc_id, status))
    conn.commit()

    # Anonymous visitors can read legislative data without an account...
    as_role(conn, "anon")
    assert count(conn, "select count(*) from bills") == 1
    # ...but cannot see unreviewed summaries...
    assert count(conn, "select count(*) from ai_summaries") == 0
    # ...cannot write legislative data...
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("update bills set caption = 'x'")
    conn.rollback()
    # ...but can report an inaccurate summary.
    as_role(conn, "anon")
    assert count(conn, "select submit_content_report('bill_data', %s, 'inaccurate', 'Section 2 is misdescribed',"
                       " 'abcdef0123456789')", bill_id) == "ok"
    # Direct inserts are not allowed; reports go through the rate-limited function.
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("insert into content_reports (target_type, target_id, reason, details)"
                     " values ('bill_data', %s, 'inaccurate', 'bypassing the limits')", (bill_id,))
    conn.rollback()

    # Users only see their own saved bills.
    users = [conn.execute("insert into auth.users default values returning id").fetchone()[0] for _ in range(2)]
    for user in users:
        conn.execute("insert into profiles (id) values (%s)", (user,))
    conn.execute("insert into saved_bills (user_id, bill_id) values (%s, %s)", (users[0], bill_id))
    conn.commit()
    as_role(conn, "authenticated", users[1])
    assert count(conn, "select count(*) from saved_bills") == 0
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("update profiles set role = 'admin' where id = %s", (users[1],))
    conn.rollback()
    as_role(conn, "authenticated", users[0])
    assert count(conn, "select count(*) from saved_bills") == 1
    conn.rollback()


def test_full_text_search(conn):
    sync_bills(conn, FixtureProvider(), "90R", [BillRef("90R", "HB", 101)], mode="sample", fetch_documents=False)
    found = conn.execute("select identifier from bills where search @@ websearch_to_tsquery('english', 'medicaid eligibility')").fetchall()
    assert found == [("HB 101",)]
    found = conn.execute("select identifier from bills where search @@ plainto_tsquery('simple', 'HB101')").fetchall()
    assert found == [("HB 101",)]


def test_restricted_roles(conn):
    # The sync job's role can run a full sync, including document snapshots.
    conn.execute("set role civictexas_ingest")
    result = sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample")
    assert result.status == "succeeded" and result.documents_added == 10
    # ...but cannot touch community or user tables, or rewrite official text.
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("select count(*) from content_reports")
    conn.rollback()
    conn.execute("set role civictexas_ingest")
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("update source_documents set plain_text = 'x'")
    conn.rollback()

    # The web role has no direct access; it can only act as anon.
    conn.execute("set role civictexas_web")
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("select count(*) from bills")
    conn.rollback()
    conn.execute("set role civictexas_web")
    conn.execute("set local role anon")
    assert count(conn, "select count(*) from bills") == 1
    conn.rollback()
    # (Whether civictexas_web may SET ROLE to other roles depends on the login
    # user, so it is checked against a real login, not in this superuser test.)
    conn.execute("reset role")


TEST_URL = ADMIN_URL.rsplit("/", 1)[0] + "/civictexas_test" if ADMIN_URL else None


class KillingProvider(FixtureProvider):
    """Terminates the sync's database session the first time a given bill is fetched,
    like a Supabase password reset or pooler restart does."""

    def __init__(self, conn, kill_on):
        super().__init__()
        xml = (OFFICIAL / "90R_HB_101.xml").read_bytes()
        self.bills[BillRef("90R", "HB", 102)] = xml.replace(b'bill="90(R) HB 101"', b'bill="90(R) HB 102"')  # SYNTHETIC
        self.pid = conn.info.backend_pid
        self.kill_on = kill_on
        self.killed = False
        self.fetched = []

    def fetch_bill(self, ref):
        self.fetched.append(ref)
        if ref == self.kill_on and not self.killed:
            self.killed = True
            with psycopg.connect(ADMIN_URL, autocommit=True) as admin:
                admin.execute("select pg_terminate_backend(%s)", (self.pid,))
        return super().fetch_bill(ref)


def test_sync_reconnects_after_connection_is_terminated(conn):
    refs = [BillRef("90R", "HB", 101), BillRef("90R", "HB", 102)]
    provider = KillingProvider(conn, kill_on=refs[1])
    result = sync_bills(conn, provider, "90R", refs, mode="full", fetch_documents=False,
                        reconnect=lambda: psycopg.connect(TEST_URL, prepare_threshold=None), sleep=lambda s: None)
    assert provider.killed and result.reconnects == 1
    assert result.status == "succeeded" and result.changed == 2 and not result.errors
    live = result.conn
    assert count(live, "select count(*) from bills where session_id = '90R'") == 2
    assert count(live, "select status from sync_runs where mode = 'full'") == "succeeded"
    live.close()


def test_without_reconnect_a_lost_connection_still_stops_the_run(conn):
    refs = [BillRef("90R", "HB", 101), BillRef("90R", "HB", 102)]
    with pytest.raises(psycopg.OperationalError):
        sync_bills(conn, KillingProvider(conn, kill_on=refs[1]), "90R", refs, mode="full", fetch_documents=False)


def test_full_sync_resumes_by_skipping_recently_synced_bills(conn):
    provider = FixtureProvider()
    ref = BillRef("90R", "HB", 101)
    sync_bills(conn, provider, "90R", [ref], mode="full", fetch_documents=False)
    calls = []
    provider.fetch_bill = lambda r: calls.append(r) or FixtureProvider.fetch_bill(provider, r)
    result = sync_bills(conn, provider, "90R", [ref], mode="full", fetch_documents=False, resume_within_hours=6)
    assert calls == [] and result.skipped_recent == 1 and result.seen == 0
    result = sync_bills(conn, provider, "90R", [ref], mode="full", fetch_documents=False, resume_within_hours=0)
    assert calls == [ref]


def test_stale_running_runs_are_closed(conn):
    sync_bills(conn, FixtureProvider(), "90R", [], mode="sample")
    conn.execute("insert into sync_runs (source_id, session_id, mode, status, started_at)"
                 " values ('tlc_ftp', '90R', 'full', 'running', now() - interval '5 hours'),"
                 "        ('tlc_ftp', '90R', 'full', 'running', now() - interval '10 minutes')")
    conn.commit()
    sync_bills(conn, FixtureProvider(), "90R", [], mode="sample")
    rows = conn.execute("select status, errors from sync_runs where mode = 'full' order by started_at").fetchall()
    assert rows[0][0] == "failed" and "interrupted" in rows[0][1][0]["error"]
    assert rows[1][0] == "running"  # a recent run may still be alive; leave it alone


def test_a_second_sync_of_a_running_session_does_not_start(conn):
    from civictexas_ingest import db
    sync_bills(conn, FixtureProvider(), "90R", [], mode="sample")
    first = db.claim_run(conn, "tlc_ftp", "90R", "incremental")
    assert first is not None and db.running_run(conn, "tlc_ftp", "90R") == first
    result = sync_bills(conn, FixtureProvider(), "90R", [BillRef("90R", "HB", 101)], mode="incremental",
                        fetch_documents=False)
    assert result.status == "already_running" and result.run_id is None and result.seen == 0
    assert count(conn, "select count(*) from bills") == 0  # nothing written by the second start
    # Another session is independent.
    assert db.claim_run(conn, "tlc_ftp", "89R", "incremental") is not None
    # Once the first run finishes, the next sync starts normally.
    db.finish_run(conn, first, "succeeded", 0, 0, 0, [], None)
    assert db.running_run(conn, "tlc_ftp", "90R") is None
    assert sync_bills(conn, FixtureProvider(), "90R", [], mode="incremental").status == "succeeded"


def test_a_run_left_by_a_crash_does_not_block_the_next(conn):
    from civictexas_ingest import db
    sync_bills(conn, FixtureProvider(), "90R", [], mode="sample")
    conn.execute("insert into sync_runs (source_id, session_id, mode, status, started_at)"
                 " values ('tlc_ftp', '90R', 'incremental', 'running', now() - interval '5 hours')")
    conn.commit()
    assert db.running_run(conn, "tlc_ftp", "90R") is None
    assert sync_bills(conn, FixtureProvider(), "90R", [], mode="incremental").status == "succeeded"


def test_two_simultaneous_claims_cannot_both_win(conn):
    from civictexas_ingest import db
    sync_bills(conn, FixtureProvider(), "90R", [], mode="sample")
    url = ADMIN_URL.rsplit("/", 1)[0] + "/civictexas_test"
    with psycopg.connect(url) as other:
        # The other connection holds the lock mid-claim: this claim waits, then sees its run and stands down.
        other.execute("select pg_advisory_xact_lock(hashtext('civictexas-sync:tlc_ftp:90R'))")
        other.execute("insert into sync_runs (source_id, session_id, mode) values ('tlc_ftp', '90R', 'incremental')")
        import threading
        out = {}
        waiter = threading.Thread(target=lambda: out.setdefault("id", db.claim_run(conn, "tlc_ftp", "90R", "incremental")))
        waiter.start()
        waiter.join(1.0)
        assert waiter.is_alive()  # blocked on the lock, not racing past it
        other.commit()
        waiter.join(10)
    assert out["id"] is None
    assert count(conn, "select count(*) from sync_runs where status = 'running'") == 1


def test_ingest_role_can_claim_a_run(conn):
    """The restricted sync role, not only the owner, can take the overlap lock and claim a run."""
    from civictexas_ingest import db
    sync_bills(conn, FixtureProvider(), "90R", [], mode="sample")
    conn.execute("set role civictexas_ingest")
    run_id = db.claim_run(conn, "tlc_ftp", "90R", "incremental")
    assert run_id is not None and db.claim_run(conn, "tlc_ftp", "90R", "incremental") is None
    conn.execute("reset role")


def test_report_rate_limits(conn):
    sync_bills(conn, FixtureProvider(), "90R", [BillRef("90R", "HB", 101)], mode="sample", fetch_documents=False)
    bill_id = conn.execute("select id from bills").fetchone()[0]
    conn.commit()
    submit = "select submit_content_report(%s, %s, 'other', 'A test report about this bill', %s)"
    as_role(conn, "anon")
    results = [count(conn, submit, "bill_data", bill_id, "a" * 32) for _ in range(6)]
    assert results == ["ok"] * 5 + ["rate_limited"]                     # 5 per submitter per hour
    assert count(conn, submit, "bill_data", bill_id, "b" * 32) == "ok"   # a different submitter is fine
    assert count(conn, submit, "bill_data", "00000000-0000-0000-0000-000000000000", "c" * 32) == "invalid"
    assert count(conn, submit, "ai_summary", bill_id, "c" * 32) == "invalid"  # not an approved summary
    assert count(conn, submit, "bill_data", bill_id, "not-a-hash") == "invalid"
    conn.commit()
    assert count(conn, "select count(*) from content_reports") == 6


# --- Open States enrichment (SYNTHETIC supplementary data) ------------------------

from civictexas_ingest.enrich import enrich_members, enrich_votes  # noqa: E402
from civictexas_ingest.providers.open_states import FloorVote, MemberVote, PersonTerm  # noqa: E402


class FakePeople:
    def __init__(self, terms, commit="c1"):
        self._terms, self.commit, self.reads = terms, commit, 0

    def latest_commit(self):
        return self.commit

    def terms(self, ref, legislatures=None):
        self.reads += 1
        return [t for t in self._terms if legislatures is None or t.legislature_number in legislatures]


class FakeVotes:
    def __init__(self, votes, fail=None):
        self.votes, self.calls, self.fail = votes, [], fail or {}

    def bill_votes(self, session, identifier):
        self.calls.append(identifier)
        if identifier in self.fail:
            raise self.fail[identifier]
        return self.votes


def _term(name, family, given, chamber, district, party, pid, n=89):
    return PersonTerm(pid, name, family, given, [], chamber, district, party, n)


def test_member_enrichment_is_term_scoped_and_idempotent(conn):
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    people = FakePeople([
        _term("Brad Buckley", "Buckley", "Brad", "house", "54", "Republican", "ocd-person/buckley"),
        _term("Brandon Creighton", "Creighton", "Brandon", "senate", "4", "Republican", "ocd-person/creighton"),
        _term("Somebody Else", "Else", "Somebody", "house", "1", "Independent", "ocd-person/else", n=90),
    ])
    r = enrich_members(conn, people, "89R")
    assert r.status == "succeeded" and r.matched == 2
    rows = conn.execute("select l.display_name, t.legislature_number, t.party, t.district from legislator_terms t"
                        " join legislators l on l.id = t.legislator_id order by 1").fetchall()
    assert rows == [("Buckley", 89, "Republican", "54"), ("Creighton", 89, "Republican", "4")]
    # "Else" serves only in the 90th Legislature, so nothing is attached for the 89R bill.
    r2 = enrich_members(conn, people, "89R")
    assert r2.skipped and people.reads == 1                         # unchanged source is not re-read
    as_role(conn, "anon")
    assert count(conn, "select count(*) from legislator_terms") == len(rows)
    conn.rollback()


def test_vote_enrichment_adds_member_votes_without_touching_official_rows(conn):
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    enrich_members(conn, FakePeople([_term("Brandon Creighton", "Creighton", "Brandon", "senate", "4",
                                           "Republican", "ocd-person/creighton")]), "89R")
    official_before = conn.execute("select count(*), min(source_reference) from votes where source_id = 'tlc_ftp'").fetchone()
    vote = FloorVote(source_ref="openstates:ocd-vote/x", chamber="senate", vote_date=date(2025, 5, 20),
                     motion="passage", result="pass", counts={"yea": 2, "nay": 1},
                     member_votes=[MemberVote("Creighton", "ocd-person/creighton", "yea"),
                                   MemberVote("Unknown Member", None, "nay"),
                                   MemberVote("Hall", None, "yea")])
    api = FakeVotes([vote])
    r = enrich_votes(conn, api, "89R")
    assert (r.status, r.bills, r.votes, r.member_votes) == ("succeeded", 1, 1, 3)
    assert conn.execute("select count(*), min(source_reference) from votes where source_id = 'tlc_ftp'").fetchone() == official_before
    row = conn.execute("select yeas, nays, counts_source_id, result from votes where source_reference = 'openstates:ocd-vote/x'").fetchone()
    assert row == (2, 1, "open_states", "pass")
    records = dict(conn.execute("select voter_name, legislator_id is not null from vote_records").fetchall())
    assert records == {"Creighton": True, "Unknown Member": False, "Hall": False}
    # Up to date: not fetched again until the official record changes.
    assert enrich_votes(conn, api, "89R").bills == 0 and api.calls == ["HB 2"]
    conn.execute("update bills set source_updated_at = now() + interval '1 minute'")
    conn.commit()
    assert enrich_votes(conn, api, "89R").bills == 1
    assert count(conn, "select count(*) from vote_records") == 3   # replaced, not duplicated
    as_role(conn, "anon")
    assert count(conn, "select count(*) from vote_records") == 3   # public, like other legislative data
    conn.rollback()


def test_ingest_role_can_enrich(conn):
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    conn.execute("set role civictexas_ingest")
    r = enrich_members(conn, FakePeople([_term("Brandon Creighton", "Creighton", "Brandon", "senate", "4",
                                               "Republican", "ocd-person/creighton")]), "89R")
    assert r.matched == 1
    r = enrich_votes(conn, FakeVotes([FloorVote("openstates:v", "senate", None, "passage", None, {"yea": 1},
                                                [MemberVote("Creighton", "ocd-person/creighton", "yea")])]), "89R")
    assert r.status == "succeeded" and r.member_votes == 1
    conn.execute("reset role")


def _two_bills(conn):
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2), BillRef("89R", "HB", 4)],
               mode="sample", fetch_documents=False)


def test_vote_enrichment_stops_on_rejected_key(conn):
    from civictexas_ingest.fetch import PermanentFetchError
    _two_bills(conn)
    api = FakeVotes([], fail={"HB 2": PermanentFetchError("https://v3.openstates.org/x: HTTP Error 401", 401)})
    r = enrich_votes(conn, api, "89R")
    assert r.status == "failed" and "API key rejected" in r.stopped and api.calls == ["HB 2"]   # HB 4 not tried
    assert conn.execute("select status from sync_runs where id = %s", (r.run_id,)).fetchone()[0] == "failed"
    assert count(conn, "select count(*) from votes where source_id = 'open_states'") == 0


def test_vote_enrichment_stops_when_rate_limited_and_resumes_later(conn):
    from civictexas_ingest.fetch import RateLimitedError
    _two_bills(conn)
    vote = FloorVote("openstates:v4", "house", None, "passage", "pass", {"yea": 1}, [MemberVote("Hall", None, "yea")])
    api = FakeVotes([vote], fail={"HB 4": RateLimitedError("https://v3.openstates.org/x: 429", 429)})
    r = enrich_votes(conn, api, "89R")
    assert (r.status, r.bills) == ("partial", 1) and "rate limited" in r.stopped
    api.fail = {}
    r2 = enrich_votes(conn, api, "89R")
    assert (r2.status, r2.bills) == ("succeeded", 1) and api.calls[-1] == "HB 4"    # only the bill left over


def test_vote_enrichment_records_missing_bills_and_omits_conflicts(conn):
    from civictexas_ingest.fetch import PermanentFetchError
    _two_bills(conn)
    vote = FloorVote("openstates:v", "house", date(2025, 4, 17), "passage", "pass", {"yea": 2, "nay": 0},
                     [MemberVote("Hall", None, "yea"), MemberVote("Hall", None, "nay"), MemberVote("Bell", None, "yea")])
    api = FakeVotes([vote], fail={"HB 4": PermanentFetchError("https://v3.openstates.org/x: HTTP Error 404", 404)})
    r = enrich_votes(conn, api, "89R")
    assert r.status == "succeeded" and r.not_found == ["HB 4"] and r.errors == []
    assert any("conflicting choices for Hall" in w for w in r.warnings)
    assert dict(conn.execute("select voter_name, choice from vote_records").fetchall()) == {"Bell": "yea"}
    assert conn.execute("select yeas, nays from votes where source_id = 'open_states'").fetchone() == (2, 0)
    notes = conn.execute("select notes from sync_runs where id = %s", (r.run_id,)).fetchone()[0]
    assert "not in Open States: HB 4" in notes and "conflicting" in notes


# --- House Journal record votes -------------------------------------------------

def _journal(texts=None):
    from tests.test_house_journal import FakeDays, _read
    from civictexas_ingest.providers.house_journal import HouseJournal
    from civictexas_ingest.fetch import Fetcher
    body = lambda name: _read(name).split("<body>", 1)[1]
    from datetime import timedelta
    earlier = {d: date(2025, 1, 14) + timedelta(days=d) for d in range(1, 45)}   # days 1-44: Jan 15 - Feb 27
    days = FakeDays({**earlier, 45: date(2025, 4, 16), 46: date(2025, 4, 17)},
                    texts=texts or {45: body("89RDAY45_excerpt.HTM"), 46: body("89RDAY46_excerpt.HTM")})
    return HouseJournal(Fetcher(min_interval=0, opener=days.opener), "89R", max_day=100), days


def test_journal_votes_fill_official_rows_and_member_lists(conn):
    from civictexas_ingest.journal_votes import enrich_house_journal_votes
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    enrich_members(conn, FakePeople([_term("Brad Buckley", "Buckley", "Brad", "house", "54", "Republican",
                                           "ocd-person/buckley")]), "89R")
    official_refs = conn.execute("select count(*) from votes where source_id = 'tlc_ftp'").fetchone()[0]
    journal, days = _journal()
    r = enrich_house_journal_votes(conn, journal, "89R")
    # HB 2 cites 17 House record votes; the excerpts print RV#230, #240 and #303.
    assert (r.status, r.votes) == ("succeeded", 3) and len(r.not_found) == 14 and r.warnings == []
    row = conn.execute("select yeas, nays, present_not_voting, absent, counts_source_id, source_url, source_id "
                       "from votes where source_reference = 'RV#303'").fetchone()
    assert row == (142, 5, 0, 3, "tx_house_journal",
                   "https://journals.house.texas.gov/hjrnl/89r/html/89RDAY46FINAL.HTM", "tlc_ftp")
    assert conn.execute("select count(*) from votes where source_id = 'tlc_ftp'").fetchone()[0] == official_refs
    records = conn.execute(
        "select r.choice, count(*) from vote_records r join votes v on v.id = r.vote_id "
        "where v.source_reference = 'RV#303' group by 1 order by 1").fetchall()
    assert records == [("absent", 1), ("excused", 2), ("nay", 5), ("yea", 142)]
    linked = conn.execute("select l.display_name from vote_records r join legislators l on l.id = r.legislator_id "
                          "join votes v on v.id = r.vote_id where v.source_reference = 'RV#303'").fetchall()
    assert linked == [("Buckley",)]                              # only exact, unique matches are linked
    assert r.member_votes == 142 + 5 + 3 + (113 + 21 + 1 + 15) + (144 + 4 + 2)
    # Done votes aren't fetched again, and an official re-sync keeps the journal counts.
    requests = len(days.requests)
    r2 = enrich_house_journal_votes(conn, journal, "89R")
    assert r2.votes == 0 and len(r2.not_found) == 14
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    assert conn.execute("select yeas from votes where source_reference = 'RV#303'").fetchone() == (142,)
    as_role(conn, "anon")
    assert count(conn, "select count(*) from vote_records") == r.member_votes
    conn.rollback()


def test_journal_lists_that_do_not_add_up_are_withheld(conn):
    from tests.test_house_journal import _read
    from civictexas_ingest.journal_votes import enrich_house_journal_votes
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    broken = _read("89RDAY46_excerpt.HTM").split("<body>", 1)[1].replace("Cain; ", "")   # 5 nays printed, 4 listed
    journal, _ = _journal({46: broken})
    r = enrich_house_journal_votes(conn, journal, "89R")
    assert r.votes == 1 and r.member_votes == 0
    assert any("nay: journal total 5 but 4 names listed; member list withheld" in w for w in r.warnings)
    assert conn.execute("select nays from votes where source_reference = 'RV#303'").fetchone() == (5,)
    assert count(conn, "select count(*) from vote_records") == 0


def test_ingest_role_can_store_journal_votes(conn):
    from civictexas_ingest.journal_votes import enrich_house_journal_votes
    sync_bills(conn, FixtureProvider(), "89R", [BillRef("89R", "HB", 2)], mode="sample", fetch_documents=False)
    conn.execute("set role civictexas_ingest")
    r = enrich_house_journal_votes(conn, _journal()[0], "89R")
    assert r.votes == 3 and r.status == "succeeded"
    conn.execute("reset role")


HB1344_HTML = "ftp://ftp.legis.state.tx.us/bills/90R/billtext/HTML/house_bills/HB01300_HB01399/HB01344I.HTM"
HB1344_PDF = "ftp://ftp.legis.state.tx.us/bills/90R/billtext/pdf/house_bills/HB01300_HB01399/HB01344I.pdf"


def test_placeholder_falls_back_to_pdf_then_html(conn):
    from civictexas_ingest.documents import recover_documents

    provider = FixtureProvider()
    provider.documents[HB1344_HTML] = (OFFICIAL / "90R_HB01344I.htm").read_bytes()  # official placeholder
    provider.documents[HB1344_PDF] = (OFFICIAL / "90R_HB01344I.pdf").read_bytes()
    ref = BillRef("90R", "HB", 1344)
    sync_bills(conn, provider, "90R", [ref], mode="sample")

    rows = conn.execute("select source_url, is_current, plain_text from source_documents"
                        " where doc_type = 'bill_text' order by is_current").fetchall()
    assert len(rows) == 2  # placeholder kept as a record, PDF text current
    assert "not currently available" in rows[0][2] and rows[0][1] is False
    assert rows[1][0] == HB1344_PDF and rows[1][1] is True
    assert "BE IT ENACTED" in rows[1][2] and "H.B. No. 1344" in rows[1][2]

    # Retrying with the same PDF stores nothing new.
    again = recover_documents(conn, provider, "90R", max_bytes=5_000_000)
    assert again.checked == 1 and again.recovered_pdf == 1
    assert count(conn, "select count(*) from source_documents where doc_type = 'bill_text'") == 2

    # SYNTHETIC: the Legislature publishes real HTML for the version.
    provider.documents[HB1344_HTML] = provider.default_document
    done = recover_documents(conn, provider, "90R", max_bytes=5_000_000)
    assert done.recovered_html == 1
    current = conn.execute("select source_url from source_documents where doc_type = 'bill_text' and is_current").fetchall()
    assert current == [(HB1344_HTML,)]
    assert count(conn, "select count(*) from source_documents where doc_type = 'bill_text'") == 3
    # Nothing left to recover.
    assert recover_documents(conn, provider, "90R", max_bytes=5_000_000).checked == 0


def test_unreadable_pdf_keeps_placeholder(conn):
    provider = FixtureProvider()
    provider.documents[HB1344_HTML] = (OFFICIAL / "90R_HB01344I.htm").read_bytes()
    provider.documents[HB1344_PDF] = b"%PDF-1.4 SYNTHETIC not a real document"
    sync_bills(conn, provider, "90R", [BillRef("90R", "HB", 1344)], mode="sample")
    rows = conn.execute("select source_url, is_current from source_documents where doc_type = 'bill_text'").fetchall()
    assert rows == [(HB1344_HTML, True)]


class CalendarFetcher:
    """Serves saved copies of the real calendar pages instead of the network, counting requests."""

    def __init__(self):
        cal = OFFICIAL.parent / "calendar"
        empty = (cal / "upcoming_house_empty.html").read_bytes()
        notice = "https://capitol.texas.gov/tlodocs/89R/schedules/html/{}.HTM"
        # SYNTHETIC: the House's upcoming list with two real notices on it, one marked canceled.
        listing = (b'<table><tr><td>September 15, 2026</td><td><a href="' + notice.format("C4502026091510001").encode()
                   + b'">HTML</a></td></tr><tr><td>September 2, 2026 <span class="redText">(Canceled/see notice)'
                   b'</span></td><td><a href="' + notice.format("C5402026090210001").encode() + b'">HTML</a></td></tr></table>')
        self.pages = {
            "https://capitol.texas.gov/Committees/MeetingsUpcoming.aspx?Chamber=H": listing,
            "https://capitol.texas.gov/Committees/MeetingsUpcoming.aspx?Chamber=S": empty,
            "https://capitol.texas.gov/Committees/MeetingsUpcoming.aspx?Chamber=J": empty,
            notice.format("C4502026091510001"): (cal / "notice_C4502026091510001.htm").read_bytes(),
            notice.format("C5402026090210001"): (cal / "notice_C5402026090210001.htm").read_bytes(),
            "https://www.sunset.texas.gov/sunset-commission-meetings": (cal / "sunset_meetings.html").read_bytes(),
            "ftp://ftp.legis.state.tx.us/bills/89R/reports/signedbygov.htm":
                (cal / "signedbygov_89R_excerpt.htm").read_bytes(),
        }
        self.requests = []

    def get(self, url):
        from civictexas_ingest.fetch import PermanentFetchError
        self.requests.append(url)
        if url in self.pages:
            return self.pages[url]
        if "/billhistory/" in url:  # SYNTHETIC remarks, in the shape SB 2774 records them
            day = "January 1, 2027" if "SB%202774" in url else "April 1, 2027"
            return (f"<billhistory><action><description>Effective on . . .</description><comment>{day}</comment>"
                    f"</action></billhistory>").encode()
        raise PermanentFetchError(f"not found: {url}")


def test_calendar_sync_stores_events_idempotently_and_publicly(conn):
    from civictexas_ingest import calendar_sources as cal
    today = date(2026, 9, 1)
    fetcher = CalendarFetcher()
    notices = cal.sync_notices(conn, fetcher, today)
    assert (notices.status, notices.seen, notices.changed) == ("succeeded", 2, 2)
    assert count(conn, "select status from calendar_events where id = 'tlo-89R-C5402026090210001'") == "cancelled"
    assert count(conn, "select chair from calendar_events where id = 'tlo-89R-C4502026091510001'") == "Rep. Ken King"
    sunset = cal.sync_sunset(conn, fetcher, date(2026, 12, 7))
    assert sunset.changed == 6
    assert count(conn, "select status from calendar_events where id = 'sunset-2026-12-16'") == "conditional"
    laws = cal.sync_laws(conn, fetcher, ["89R"])
    assert laws.status == "succeeded"
    assert count(conn, "select jsonb_array_length(bills) from calendar_events where id = 'laws-89R-2027-01-01'") == 1
    assert "1 enacted bills have no effective date" in laws.notes  # SB 9: "See remarks", nothing invented
    assert count(conn, "select count(*) from sync_runs where mode = 'calendar' and status = 'succeeded'") == 3

    # Again: nothing changes, and past meetings already on file aren't fetched again.
    fetcher.requests.clear()
    assert cal.sync_notices(conn, fetcher, date(2026, 12, 7)).changed == 0
    assert not any("schedules/html" in u for u in fetcher.requests)
    assert cal.sync_sunset(conn, fetcher, date(2026, 12, 7)).changed == 0
    assert cal.sync_laws(conn, fetcher, ["89R"]).changed == 0
    assert not any("/billhistory/" in u for u in fetcher.requests)  # remarks dates already known
    assert cal.laws_checked_recently(conn, 20)

    # The public reads every event; it can't write any.
    conn.execute("set role anon")
    assert count(conn, "select count(*) from calendar_events") == 11  # 2 notices, 6 Sunset dates, 3 law dates
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        conn.execute("update calendar_events set status = 'cancelled'")
    conn.rollback()
