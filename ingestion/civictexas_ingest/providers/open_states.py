"""Supplementary source: Open States.

Not authoritative. Used only for what the official TLC bulk files lack:

* Member details (party, district) from the Open States people repository
  (https://github.com/openstates/people, CC0). No API key needed.
* Member-level floor votes from the Open States API v3
  (https://v3.openstates.org), which compiles them from the House and Senate
  journals. Needs a free API key (OPEN_STATES_API_KEY).
"""
import json
import re
import unicodedata
import urllib.parse
from dataclasses import dataclass, field
from datetime import date
from typing import Dict, Iterator, List, Optional, Tuple

import yaml

from ..fetch import Fetcher

SOURCE_ID = "open_states"
PEOPLE_REPO_API = "https://api.github.com/repos/openstates/people"
PEOPLE_RAW = "https://raw.githubusercontent.com/openstates/people/{ref}/{path}"
API_BASE = "https://v3.openstates.org"
CHAMBERS = {"lower": "house", "upper": "senate"}


# --- legislative calendar ---------------------------------------------------

def _second_tuesday_of_january(year: int) -> date:
    first = date(year, 1, 1)
    first_tuesday = 1 + (1 - first.weekday()) % 7
    return date(year, 1, first_tuesday + 7)


def legislature_start(number: int) -> date:
    """The Nth Texas Legislature convenes on the second Tuesday of January of odd years (89th: 2025)."""
    return _second_tuesday_of_january(2025 + 2 * (number - 89))


def legislature_for(day: date) -> int:
    year = day.year if day.year % 2 == 1 else day.year - 1
    number = 89 + (year - 2025) // 2
    if day < legislature_start(number):
        number -= 1
    return number


def legislatures_served(start: date, end: Optional[date], today: Optional[date] = None) -> List[int]:
    """Every Legislature a role overlapped, up to today (future terms are not assumed)."""
    today = today or date.today()
    last_day = min(end, today) if end else today
    if last_day < start:
        return []
    return list(range(legislature_for(start), legislature_for(last_day) + 1))


# --- people -------------------------------------------------------------------

def normalize_name(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z]+", " ", text.lower()).strip()


@dataclass
class PersonTerm:
    person_id: str
    full_name: str
    family_name: str
    given_name: str
    other_names: List[str]
    chamber: str
    district: Optional[str]
    party: Optional[str]
    legislature_number: int


def _parse_date(value) -> Optional[date]:
    if value is None or value == "":
        return None
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value)[:10])


def parse_person(text: str, today: Optional[date] = None) -> List[PersonTerm]:
    """One Open States person YAML -> one PersonTerm per Legislature served in a chamber."""
    data = yaml.safe_load(text) or {}
    person_id = data.get("id", "")
    if not person_id.startswith("ocd-person/"):
        raise ValueError("person file has no ocd-person id")
    parties = data.get("party") or []
    terms: List[PersonTerm] = []
    for role in data.get("roles") or []:
        chamber = CHAMBERS.get(role.get("type"))
        start = _parse_date(role.get("start_date"))
        if not chamber or not start or "state:tx" not in (role.get("jurisdiction") or ""):
            continue
        end = _parse_date(role.get("end_date"))
        for number in legislatures_served(start, end, today):
            begins, ends = legislature_start(number), legislature_start(number + 1)
            party = _party_during(parties, begins, ends)
            terms.append(PersonTerm(
                person_id=person_id,
                full_name=data.get("name", ""),
                family_name=data.get("family_name") or data.get("name", "").split()[-1],
                given_name=data.get("given_name") or data.get("name", "").split()[0],
                other_names=[o.get("name", "") for o in data.get("other_names") or []],
                chamber=chamber,
                district=str(role.get("district")) if role.get("district") is not None else None,
                party=party,
                legislature_number=number,
            ))
    return terms


def _party_during(parties: List[dict], begins: date, ends: date) -> Optional[str]:
    matches = []
    for p in parties:
        start, end = _parse_date(p.get("start_date")), _parse_date(p.get("end_date"))
        if (start is None or start < ends) and (end is None or end >= begins):
            matches.append(p.get("name"))
    return matches[-1] if matches else None


def _family_keys(term: PersonTerm) -> List[str]:
    keys = {normalize_name(term.family_name)}
    for other in term.other_names:
        if "," in other:
            keys.add(normalize_name(other.split(",", 1)[0]))
    return [k for k in keys if k]


def match_member(display_name: str, chamber: str, candidates: List[PersonTerm]) -> Optional[PersonTerm]:
    """Match a TLC display name ("Bonnen", "Bell, Cecil", "Perez, Vincent") to exactly one member.

    1. Members of that chamber whose family name is exactly the TLC surname.
    2. Otherwise members who list that surname among their alternate names.
    3. If several remain and TLC gives a first name, keep those whose first name
       or nickname is a prefix of it, either way ("Vincent" / "Vince").
    Returns None unless exactly one member is left.
    """
    family, _, given = display_name.partition(",")
    family, given = normalize_name(family), normalize_name(given)
    in_chamber = [c for c in candidates if c.chamber == chamber]
    pool = [c for c in in_chamber if normalize_name(c.family_name) == family]
    if not pool:
        pool = [c for c in in_chamber if family in _family_keys(c)]
    if len(pool) > 1 and given:
        first = given.split()[0]

        def first_names(c: PersonTerm) -> List[str]:
            names = [normalize_name(c.given_name), normalize_name(c.full_name)]
            names += [normalize_name(o.split(",", 1)[1]) if "," in o else normalize_name(o) for o in c.other_names]
            return [n.split()[0] for n in names if n]

        pool = [c for c in pool if any(n.startswith(first) or first.startswith(n) for n in first_names(c))]
    unique = {c.person_id: c for c in pool}
    return next(iter(unique.values())) if len(unique) == 1 else None


class OpenStatesPeople:
    """Reads Texas legislators from the Open States people repository."""

    def __init__(self, fetcher: Fetcher, api_fetcher: Optional[Fetcher] = None):
        """`api_fetcher` is used for the two GitHub API calls; give it an Authorization
        header (e.g. the Actions GITHUB_TOKEN) to avoid the unauthenticated rate limit."""
        self.fetcher = fetcher
        self.api_fetcher = api_fetcher or fetcher

    def latest_commit(self) -> str:
        raw = self.api_fetcher.get(f"{PEOPLE_REPO_API}/commits?path=data/tx&per_page=1")
        return json.loads(raw)[0]["sha"]

    def person_paths(self, ref: str) -> List[str]:
        raw = self.api_fetcher.get(f"{PEOPLE_REPO_API}/git/trees/{ref}?recursive=1")
        return sorted(item["path"] for item in json.loads(raw)["tree"]
                      if re.match(r"^data/tx/(legislature|retired)/[^/]+\.yml$", item["path"]))

    def terms(self, ref: str, legislatures: Optional[set] = None) -> Iterator[PersonTerm]:
        for path in self.person_paths(ref):
            text = self.fetcher.get(PEOPLE_RAW.format(ref=ref, path=urllib.parse.quote(path))).decode("utf-8")
            for term in parse_person(text):
                if legislatures is None or term.legislature_number in legislatures:
                    yield term


# --- votes --------------------------------------------------------------------

OPTION_TO_CHOICE = {
    "yes": "yea", "no": "nay", "not voting": "present_not_voting", "abstain": "present_not_voting",
    "absent": "absent", "excused": "excused", "other": "other",
}


@dataclass
class MemberVote:
    voter_name: str
    person_id: Optional[str]
    choice: str


@dataclass
class FloorVote:
    source_ref: str            # openstates:<vote event id>
    chamber: str
    vote_date: Optional[date]
    motion: str
    result: Optional[str]
    counts: Dict[str, int]
    member_votes: List[MemberVote] = field(default_factory=list)
    source_url: Optional[str] = None


def session_identifier(tlc_session: str) -> str:
    """TLC session code -> Open States session identifier.

    Open States names regular sessions '81'..'88' without a suffix but '89R',
    '90R' from the 89th Legislature on; called sessions are the same ('891').
    Source: openstates-scrapers scrapers/tx/__init__.py.
    """
    if tlc_session.endswith("R") and int(tlc_session[:-1]) <= 88:
        return tlc_session[:-1]
    return tlc_session


def parse_bill_votes(payload: dict) -> List[FloorVote]:
    votes = []
    for event in payload.get("votes") or []:
        chamber = CHAMBERS.get((event.get("organization") or {}).get("classification"))
        if not chamber or not event.get("id"):
            continue
        counts = {}
        for c in event.get("counts") or []:
            choice = OPTION_TO_CHOICE.get(str(c.get("option", "")).lower())
            if choice:
                counts[choice] = counts.get(choice, 0) + int(c.get("value") or 0)
        members = []
        for v in event.get("votes") or []:
            choice = OPTION_TO_CHOICE.get(str(v.get("option", "")).lower())
            name = (v.get("voter_name") or "").strip()
            if choice and name:
                members.append(MemberVote(voter_name=name, person_id=(v.get("voter") or {}).get("id"), choice=choice))
        sources = event.get("sources") or []
        votes.append(FloorVote(
            source_ref=f"openstates:{event['id']}",
            chamber=chamber,
            vote_date=_parse_date(event.get("start_date")),
            motion=(event.get("motion_text") or "").strip() or "Floor vote",
            result=event.get("result"),
            counts=counts,
            member_votes=members,
            source_url=sources[0].get("url") if sources else None,
        ))
    return votes


class OpenStatesVotes:
    """Member-level floor votes from the Open States API v3 (needs a free key)."""

    def __init__(self, fetcher: Fetcher, api_key: str):
        """`fetcher` must send the key as a header: Fetcher(headers={"X-API-KEY": key}).
        The key is never put in a URL, so it cannot leak into logged errors."""
        if not api_key or fetcher.headers.get("X-API-KEY") != api_key:
            raise RuntimeError("OPEN_STATES_API_KEY is not set or not configured as a request header")
        self.fetcher = fetcher

    def bill_votes(self, tlc_session: str, bill_identifier: str) -> List[FloorVote]:
        url = f"{API_BASE}/bills/tx/{session_identifier(tlc_session)}/{urllib.parse.quote(bill_identifier)}?include=votes"
        return parse_bill_votes(json.loads(self.fetcher.get(url)))
