"""Supplementary enrichment from Open States: member details and member-level floor votes.

Official records stay authoritative. Enrichment never edits official rows:
it adds legislator_terms, and adds floor-vote rows (source_id 'open_states')
next to the official record-vote references.
"""
import json
import logging
import re
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import psycopg

from . import db
from .fetch import FetchError, PermanentFetchError, RateLimitedError
from .providers.open_states import (SOURCE_ID, FloorVote, MemberVote, OpenStatesPeople, OpenStatesVotes,
                                    PersonTerm, match_member, normalize_name)

log = logging.getLogger(__name__)


@dataclass
class EnrichResult:
    run_id: str
    status: str = "running"
    matched: int = 0
    unmatched: List[str] = field(default_factory=list)
    bills: int = 0
    votes: int = 0
    member_votes: int = 0
    skipped: bool = False
    not_found: List[str] = field(default_factory=list)   # bills Open States does not have
    warnings: List[str] = field(default_factory=list)    # data-quality findings, imported with care
    stopped: Optional[str] = None                        # why the run stopped early, if it did
    errors: List[dict] = field(default_factory=list)


def legislature_of(session_id: str) -> int:
    """'89R' -> 89, '891' (first called session of the 89th) -> 89, '90R' -> 90."""
    match = re.match(r"^(\d{2,3})(R|\d)$", session_id)
    if not match:
        raise ValueError(f"bad session id {session_id!r}")
    return int(match.group(1))


def _finish(conn: psycopg.Connection, result: EnrichResult, session_id: str, seen: int, changed: int,
            notes: str, cursor: Optional[str]) -> EnrichResult:
    if result.status != "failed":
        result.status = "partial" if result.errors or result.stopped else "succeeded"
    db.finish_run(conn, result.run_id, result.status, seen, changed, 0, result.errors, notes=notes)
    db.save_sync_state(conn, SOURCE_ID, session_id, result.run_id, cursor if result.status == "succeeded" else None)
    return result


def enrich_members(conn: psycopg.Connection, people: OpenStatesPeople, session_id: str,
                   force: bool = False) -> EnrichResult:
    """Attach party and district (per Legislature) to members named on this session's bills."""
    number = legislature_of(session_id)
    commit = people.latest_commit()
    _, previous = db.get_sync_state(conn, SOURCE_ID, session_id)
    run_id = db.start_run(conn, SOURCE_ID, session_id, "members")
    result = EnrichResult(run_id=run_id)
    if previous == commit and not force:
        result.skipped = True
        return _finish(conn, result, session_id, 0, 0, f"people data unchanged ({commit[:10]})", commit)

    terms: List[PersonTerm] = list(people.terms(commit, {number}))
    members = conn.execute(
        """
        select distinct l.id, l.display_name, l.chamber
        from bill_sponsors s join legislators l on l.id = s.legislator_id join bills b on b.id = s.bill_id
        where b.session_id like %s
        """, (f"{number}%",)).fetchall()
    for legislator_id, display_name, chamber in members:
        term = match_member(display_name, chamber, terms)
        if not term:
            result.unmatched.append(f"{chamber}:{display_name}")
            continue
        conn.execute(
            """
            insert into legislator_terms (legislator_id, legislature_number, chamber, district, party, full_name,
                                          source_id, source_ref)
            values (%s, %s, %s, %s, %s, %s, %s, %s)
            on conflict (legislator_id, legislature_number) do update set
              chamber = excluded.chamber, district = excluded.district, party = excluded.party,
              full_name = excluded.full_name, source_ref = excluded.source_ref
            """, (legislator_id, number, term.chamber, term.district, term.party, term.full_name,
                  SOURCE_ID, term.person_id))
        result.matched += 1
    conn.commit()
    notes = (f"people {commit[:10]}: {len(terms)} member terms for Legislature {number}; "
             f"matched {result.matched} of {len(members)} named members")
    if result.unmatched:
        notes += f"; unmatched: {', '.join(sorted(result.unmatched)[:20])}"
    log.warning(notes)
    return _finish(conn, result, session_id, len(members), result.matched, notes, commit)


def _voter_legislator(conn, vote: FloorVote, number: int, cache: Dict) -> Dict[str, Optional[str]]:
    """Map Open States voters to our legislators via person id, then by name."""
    if number not in cache:
        rows = conn.execute(
            "select t.source_ref, t.legislator_id, l.display_name, t.chamber, t.full_name "
            "from legislator_terms t join legislators l on l.id = t.legislator_id where t.legislature_number = %s",
            (number,)).fetchall()
        by_ref = {r[0]: str(r[1]) for r in rows}
        by_name = defaultdict(set)
        for ref, lid, display, chamber, full in rows:
            for name in (display, full or ""):
                by_name[(chamber, normalize_name(name.replace(",", " ")))].add(str(lid))
                by_name[(chamber, normalize_name(name.split(",")[0]))].add(str(lid))
        cache[number] = (by_ref, by_name)
    by_ref, by_name = cache[number]
    mapping = {}
    for mv in vote.member_votes:
        lid = by_ref.get(mv.person_id or "")
        if not lid:
            ids = by_name.get((vote.chamber, normalize_name(mv.voter_name.replace(",", " "))), set())
            lid = next(iter(ids)) if len(ids) == 1 else None
        mapping[mv.voter_name] = lid
    return mapping


def check_vote(vote: FloorVote) -> Tuple[List[MemberVote], List[str]]:
    """Data-quality checks on one vote event before it is stored.

    - A voter listed twice with different choices is a conflict: neither entry
      is stored (we will not guess), and it is reported.
    - A voter listed twice with the same choice is stored once.
    - Totals that disagree with the member list are reported; both are stored
      as published, and the page says when the list is incomplete.
    """
    warnings: List[str] = []
    by_voter: Dict[str, List[MemberVote]] = defaultdict(list)
    for mv in vote.member_votes:
        by_voter[mv.voter_name].append(mv)
    records: List[MemberVote] = []
    for name, entries in by_voter.items():
        if len({e.choice for e in entries}) > 1:
            warnings.append(f"conflicting choices for {name} ({', '.join(sorted({e.choice for e in entries}))}); omitted")
        else:
            records.append(entries[0])
    listed: Dict[str, int] = defaultdict(int)
    for r in records:
        listed["absent" if r.choice == "excused" else r.choice] += 1
    totals = dict(vote.counts)
    totals["absent"] = totals.get("absent", 0) + totals.pop("excused", 0)
    for choice in sorted(set(totals) | set(listed)):
        if totals.get(choice, 0) != listed.get(choice, 0):
            warnings.append(f"{choice}: total {totals.get(choice, 0)} but {listed.get(choice, 0)} names listed")
    if not vote.counts:
        warnings.append("no totals published")
    return records, warnings


def enrich_votes(conn: psycopg.Connection, api: OpenStatesVotes, session_id: str,
                 max_bills: int = 100) -> EnrichResult:
    """Fetch member-level floor votes for bills whose official history records a floor vote."""
    number = legislature_of(session_id)
    run_id = db.start_run(conn, SOURCE_ID, session_id, "votes")
    result = EnrichResult(run_id=run_id)
    bills = conn.execute(
        """
        select b.id, b.identifier from bills b
        where b.session_id = %s
          and exists (select 1 from votes v where v.bill_id = b.id and v.vote_type = 'floor' and v.source_id = 'tlc_ftp')
          -- not fetched yet, or the official record changed since we last fetched votes
          and (not exists (select 1 from votes v where v.bill_id = b.id and v.source_id = %s)
               or b.source_updated_at > (select max(v.updated_at) from votes v where v.bill_id = b.id and v.source_id = %s))
        order by b.bill_type, b.bill_number limit %s
        """, (session_id, SOURCE_ID, SOURCE_ID, max_bills)).fetchall()
    cache: Dict = {}
    for bill_id, identifier in bills:
        label = f"{session_id} {identifier}"
        try:
            floor_votes = api.bill_votes(session_id, identifier)
        except PermanentFetchError as error:
            if error.status in (401, 403):
                # A rejected key fails every request: stop instead of repeating it.
                result.status, result.stopped = "failed", f"API key rejected (HTTP {error.status})"
                result.errors.append({"bill": label, "error": f"HTTP {error.status}: API key rejected"})
                break
            if error.status == 404:
                result.not_found.append(identifier)
                continue
            result.errors.append({"bill": label, "error": f"{type(error).__name__}: {error}"})
            continue
        except RateLimitedError:
            result.stopped = "rate limited; remaining bills are left for the next run"
            result.errors.append({"bill": label, "error": "HTTP 429: rate limit reached"})
            break
        except (FetchError, ValueError, KeyError, json.JSONDecodeError) as error:
            result.errors.append({"bill": label, "error": f"{type(error).__name__}: {error}"})
            continue
        try:
            for vote in floor_votes:
                records, warnings = check_vote(vote)
                result.warnings += [f"{identifier} {vote.source_ref}: {w}" for w in warnings]
                c = vote.counts
                vote_id = conn.execute(
                    """
                    insert into votes (bill_id, chamber, vote_type, vote_date, motion, result, yeas, nays,
                                       present_not_voting, absent, source_reference, source_id, counts_source_id)
                    values (%s, %s, 'floor', %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    on conflict (bill_id, chamber, vote_type,
                                 coalesce(committee_id, '00000000-0000-0000-0000-000000000000'::uuid), source_reference)
                    do update set vote_date = excluded.vote_date, motion = excluded.motion, result = excluded.result,
                      yeas = excluded.yeas, nays = excluded.nays, present_not_voting = excluded.present_not_voting,
                      absent = excluded.absent, counts_source_id = excluded.counts_source_id
                    returning id
                    """,
                    (bill_id, vote.chamber, vote.vote_date, vote.motion, vote.result, c.get("yea", 0), c.get("nay", 0),
                     c.get("present_not_voting", 0), c.get("absent", 0) + c.get("excused", 0),
                     vote.source_ref, SOURCE_ID, SOURCE_ID)).fetchone()[0]
                conn.execute("delete from vote_records where vote_id = %s", (vote_id,))
                mapping = _voter_legislator(conn, vote, number, cache)
                for mv in records:
                    conn.execute(
                        "insert into vote_records (vote_id, legislator_id, voter_name, choice, source_id) "
                        "values (%s, %s, %s, %s, %s)",
                        (vote_id, mapping.get(mv.voter_name), mv.voter_name, mv.choice, SOURCE_ID))
                result.votes += 1
                result.member_votes += len(records)
            conn.execute("update votes set updated_at = now() where bill_id = %s and source_id = %s",
                         (bill_id, SOURCE_ID))
            conn.commit()
            result.bills += 1
        except psycopg.Error as error:
            conn.rollback()
            result.errors.append({"bill": label, "error": f"{type(error).__name__}: {error}"})
    notes = (f"{result.bills} of {len(bills)} bills fetched; {result.votes} floor votes, "
             f"{result.member_votes} member votes")
    if result.not_found:
        notes += f"; not in Open States: {', '.join(result.not_found[:20])}"
    if result.stopped:
        notes += f"; stopped: {result.stopped}"
    if result.warnings:
        notes += f"; {len(result.warnings)} data warnings: {'; '.join(result.warnings[:10])}"
    log.warning(notes)
    return _finish(conn, result, session_id, len(bills), result.bills, notes, None)
