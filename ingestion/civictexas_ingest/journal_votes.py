"""Member-level House floor votes from the official House Journal.

For each official House record vote (TLC "RV#303" with a date) that has no
counts yet, find the vote in the House Journal and store:

* the journal's counts on the official vote row (counts_source_id = journal),
  with the journal page in votes.source_url;
* each member's vote, by the name the journal prints, in vote_records --
  only when the printed name lists add up to the printed totals. Otherwise the
  counts are stored and the lists are withheld and reported.

Names are linked to a legislator only when they match exactly one member of
that Legislature's House; otherwise they are kept by name, unlinked.
"""
import logging
import re
from collections import defaultdict
from typing import Callable, Dict, List, Optional, Tuple

import psycopg

from . import db
from .enrich import EnrichResult, _finish, legislature_of
from .fetch import FetchError, RateLimitedError
from .providers.house_journal import SOURCE_ID, HouseJournal, JournalVote
from .providers.open_states import normalize_name

log = logging.getLogger(__name__)


class HouseNames:
    """Resolves journal names ("Bell, C.", "Harris", "Garcia Hernandez") to legislators."""

    def __init__(self, members: List[Tuple[str, str]]):
        # members: (legislator_id, TLC display name) for one Legislature's House
        self.exact: Dict[str, set] = defaultdict(set)
        self.by_surname: Dict[str, List[Tuple[str, str]]] = defaultdict(list)
        for lid, display in members:
            surname, _, given = display.partition(",")
            if not given:
                self.exact[normalize_name(display)].add(lid)
            self.by_surname[normalize_name(surname)].append((lid, normalize_name(given)))

    def resolve(self, journal_name: str) -> Optional[str]:
        surname, _, initial = journal_name.partition(",")
        surname, initial = normalize_name(surname), normalize_name(initial)
        if initial:
            ids = {lid for lid, given in self.by_surname.get(surname, []) if given.startswith(initial)}
        else:
            ids = self.exact.get(surname, set())
        return next(iter(ids)) if len(ids) == 1 else None


def _house_names(conn: psycopg.Connection, number: int) -> HouseNames:
    rows = conn.execute(
        "select l.id, l.display_name from legislator_terms t join legislators l on l.id = t.legislator_id "
        "where t.legislature_number = %s and t.chamber = 'house'", (number,)).fetchall()
    return HouseNames([(str(lid), name) for lid, name in rows])


def _store(conn: psycopg.Connection, vote_id, journal_vote: JournalVote, url: str, names: HouseNames,
           publish_members: bool) -> int:
    conn.execute(
        "update votes set yeas = %s, nays = %s, present_not_voting = %s, absent = %s, "
        "counts_source_id = %s, source_url = %s where id = %s",
        (journal_vote.yeas, journal_vote.nays, journal_vote.present_not_voting, journal_vote.absent,
         SOURCE_ID, url, vote_id))
    conn.execute("delete from vote_records where vote_id = %s", (vote_id,))
    if not publish_members:
        return 0
    rows = [(vote_id, names.resolve(name), name, choice, SOURCE_ID)
            for choice, voters in journal_vote.lists.items() for name in voters]
    # One batched statement per vote (psycopg pipelines executemany): ~150 rows, one round trip.
    with conn.cursor() as cur:
        cur.executemany("insert into vote_records (vote_id, legislator_id, voter_name, choice, source_id) "
                        "values (%s, %s, %s, %s, %s)", rows)
    return len(rows)


def enrich_house_journal_votes(conn: psycopg.Connection, journal: HouseJournal, session_id: str,
                               max_votes: int = 500) -> EnrichResult:
    number = legislature_of(session_id)
    run_id = db.start_run(conn, SOURCE_ID, session_id, "journal_votes")
    result = EnrichResult(run_id=run_id)
    rows = conn.execute(
        r"""
        select v.id, v.vote_date, v.source_reference, b.identifier
        from votes v join bills b on b.id = v.bill_id
        where b.session_id = %s and v.source_id = 'tlc_ftp' and v.vote_type = 'floor' and v.chamber = 'house'
          and v.source_reference ~ '^RV#\d+$' and v.vote_date is not null
          and v.counts_source_id is distinct from %s           -- journal counts not stored yet
        order by v.vote_date, substring(v.source_reference from 4)::int limit %s
        """, (session_id, SOURCE_ID, max_votes)).fetchall()
    names = _house_names(conn, number)
    unlinked = set()
    for vote_id, vote_date, reference, identifier in rows:
        record = int(reference[3:])
        label = f"{identifier} {reference} ({vote_date})"
        try:
            found = journal.find_vote(vote_date, record)
        except RateLimitedError:
            result.stopped = "rate limited by the journal site; remaining votes are left for the next run"
            result.errors.append({"vote": label, "error": "HTTP 429"})
            break
        except FetchError as error:
            # Network or server trouble repeats for every vote: stop and let the next run resume.
            result.stopped = "journal site unavailable; remaining votes are left for the next run"
            result.errors.append({"vote": label, "error": f"{type(error).__name__}: {error}"})
            break
        if not found:
            result.not_found.append(label)        # e.g. the final journal for that day isn't published yet
            continue
        journal_vote, url = found
        problems = journal_vote.problems()
        result.warnings += [f"{label}: {p}; member list withheld" for p in problems]
        try:
            stored = _store(conn, vote_id, journal_vote, url, names, publish_members=not problems)
            conn.commit()
        except psycopg.Error as error:
            conn.rollback()
            result.errors.append({"vote": label, "error": f"{type(error).__name__}: {error}"})
            continue
        result.votes += 1
        result.member_votes += stored
        if not problems:
            unlinked |= {n for names_ in journal_vote.lists.values() for n in names_ if not names.resolve(n)}
    result.unmatched = sorted(unlinked)
    notes = (f"{result.votes} of {len(rows)} House record votes matched to the journal; "
             f"{result.member_votes} member votes; {len(unlinked)} journal names not linked to a member")
    if result.not_found:
        notes += f"; not in a published journal yet: {', '.join(result.not_found[:10])}"
    if result.stopped:
        notes += f"; stopped: {result.stopped}"
    if result.warnings:
        notes += f"; {len(result.warnings)} warnings: {'; '.join(result.warnings[:10])}"
    log.warning(notes)
    return _finish(conn, result, session_id, len(rows), result.votes, notes, None)
