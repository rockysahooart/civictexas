"""Official source: the Journal of the House of Representatives of Texas.

The House Journal is the official record of House floor votes. Each legislative
day is one HTML file, e.g.
https://journals.house.texas.gov/hjrnl/89r/html/89RDAY46FINAL.HTM
whose <title> is "Thursday, April 17, 2025 — 46th Day". A record vote reads:

    HB 2 was passed by (Record 303):  142 Yeas, 5 Nays, 0 Present, not voting.
    Yeas — Mr. Speaker(C); Alders; ...; Zwiener.
    Nays — Cain; Harrison; Lowe; Money; Olcott.
    Absent, Excused — Jones, V.; Morales Shaw.
    Absent — Kerwin.

The official bill history (TLC) gives each House record vote as "RV#303" with
its date, so a vote is located by date (-> day file) and record number.
There is no directory listing, so the day for a date is found by searching
day numbers, which increase with the calendar date.
"""
import html
import re
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Dict, List, Optional, Tuple

from ..fetch import Fetcher, PermanentFetchError

SOURCE_ID = "tx_house_journal"
BASE = "https://journals.house.texas.gov/hjrnl/{path}/html/{prefix}DAY{day:02d}FINAL.HTM"

# Headings of the name lists that follow a record vote, in the journal's words.
LIST_CHOICES = [
    (re.compile(r"^Yeas?$"), "yea"),
    (re.compile(r"^Nays?$"), "nay"),
    (re.compile(r"^Present, not voting$"), "present_not_voting"),
    (re.compile(r"^Absent, Excused(, .+)?$"), "excused"),   # e.g. "Absent, Excused, Committee Meeting"
    (re.compile(r"^Absent$"), "absent"),
]
_RECORD = re.compile(
    r"\(Record\s+(\d+)\):\s*(\d+)\s+Yeas?,\s*(\d+)\s+Nays?,\s*(\d+)\s+Present,\s*not\s+voting", re.I)
_LIST = re.compile(r"^([A-Za-z ,]+?)\s*[—–-]+\s*(.+)$")
_TITLE = re.compile(r"<title[^>]*>\s*([^<]+?)\s*</title>", re.I)


@dataclass
class JournalVote:
    record: int
    yeas: int
    nays: int
    present_not_voting: int
    motion_text: str                               # the paragraph that announces the vote
    lists: Dict[str, List[str]] = field(default_factory=dict)   # choice -> names as printed

    @property
    def absent(self) -> int:
        return len(self.lists.get("absent", [])) + len(self.lists.get("excused", []))

    def problems(self) -> List[str]:
        """Reasons the member lists cannot be published as complete; [] when they add up."""
        found = []
        for choice, printed in (("yea", self.yeas), ("nay", self.nays), ("present_not_voting", self.present_not_voting)):
            listed = len(self.lists.get(choice, []))
            if listed != printed:
                found.append(f"{choice}: journal total {printed} but {listed} names listed")
        names = [n for names in self.lists.values() for n in names]
        if len(names) != len(set(names)):
            found.append("a name appears in more than one list")
        return found


def day_url(session_id: str, day: int) -> str:
    return BASE.format(path=session_id.lower(), prefix=session_id.upper(), day=day)


def _paragraphs(text: str) -> List[str]:
    out = []
    for chunk in re.split(r"<div\b[^>]*>", text):
        chunk = chunk.split("</div>", 1)[0]
        plain = html.unescape(re.sub(r"<[^>]+>", " ", chunk)).replace("\xa0", " ")
        plain = re.sub(r"\s+", " ", plain).strip()
        if plain:
            out.append(plain)
    return out


def _names(text: str) -> List[str]:
    names = []
    for part in text.rstrip(". ").split(";"):
        name = re.sub(r"\s*\(C\)\s*$", "", part.strip())       # (C): the member presiding at the time
        if re.fullmatch(r".+, [A-Z]", name):
            name += "."                                       # the list's closing period took the initial's
        if name:
            names.append(name)
    return names


def title_date(text: str) -> Optional[date]:
    """The calendar date in a day file's <title>, e.g. 'Thursday, April 17, 2025 — 46th Day'."""
    match = _TITLE.search(text)
    if not match:
        return None
    found = re.search(r"([A-Z][a-z]+ \d{1,2}, \d{4})", html.unescape(match.group(1)))
    return datetime.strptime(found.group(1), "%B %d, %Y").date() if found else None


def parse_record_votes(text: str) -> Dict[int, JournalVote]:
    """Every record vote in one day file, keyed by record number."""
    votes: Dict[int, JournalVote] = {}
    paragraphs = _paragraphs(text)
    for i, para in enumerate(paragraphs):
        match = _RECORD.search(para)
        if not match:
            continue
        number = int(match.group(1))
        vote = JournalVote(number, int(match.group(2)), int(match.group(3)), int(match.group(4)), para)
        for following in paragraphs[i + 1:]:
            listed = _LIST.match(following)
            heading = listed.group(1).strip() if listed else ""
            choice = next((c for pattern, c in LIST_CHOICES if pattern.match(heading)), None)
            if not choice:
                break
            vote.lists.setdefault(choice, []).extend(_names(listed.group(2)))
        votes.setdefault(number, vote)       # the first printing is the vote itself
    return votes


class HouseJournal:
    """Finds and parses House Journal day files for one session, caching each day."""

    def __init__(self, fetcher: Fetcher, session_id: str, max_day: int = 160):
        self.fetcher = fetcher
        self.session_id = session_id
        self.max_day = max_day
        self._text: Dict[int, Optional[str]] = {}
        self._votes: Dict[int, Dict[int, JournalVote]] = {}

    def _day_text(self, day: int) -> Optional[str]:
        if day not in self._text:
            try:
                self._text[day] = self.fetcher.get(day_url(self.session_id, day)).decode("utf-8", "replace")
            except PermanentFetchError:
                self._text[day] = None           # no final journal for this day (yet)
        return self._text[day]

    def _day_date(self, day: int) -> Optional[date]:
        text = self._day_text(day)
        return title_date(text) if text else None

    def find_day(self, on: date) -> Optional[int]:
        """The last day file dated on or before `on` (binary search on day numbers); None if none."""
        # Day numbers are consecutive and their dates increase. A day without a final
        # journal is treated as later than the last published day (it usually is: the
        # newest days are published last), so a live session costs ~log2(max_day) requests.
        lo, hi, best = 1, self.max_day, None
        while lo <= hi:
            mid = (lo + hi) // 2
            found = self._day_date(mid)
            if found is None or found > on:
                hi = mid - 1
            else:
                best = mid
                if found == on:
                    return mid
                lo = mid + 1
        return best

    def _previous_day(self, day: int) -> Optional[int]:
        for earlier in range(day - 1, 0, -1):
            if self._day_text(earlier):
                return earlier
        return None

    def _votes_for_day(self, day: int) -> Dict[int, JournalVote]:
        if day not in self._votes:
            self._votes[day] = parse_record_votes(self._day_text(day) or "")
        return self._votes[day]

    def find_vote(self, on: date, record: int) -> Optional[Tuple[JournalVote, str]]:
        """The record vote TLC dates `on`, and the URL of the day file that prints it.

        A sitting that runs past midnight is printed under the day it began, so the
        previous day file is checked too. Record numbers are unique in a session,
        so this cannot pick up a different vote.
        """
        day = self.find_day(on)
        candidates = [day, self._previous_day(day)] if day else []
        for candidate in candidates:
            if candidate and record in self._votes_for_day(candidate):
                return self._votes_for_day(candidate)[record], day_url(self.session_id, candidate)
        return None

    def fetches(self) -> int:
        return len(self._text)
