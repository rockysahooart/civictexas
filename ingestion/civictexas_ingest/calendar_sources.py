"""Calendar events from official notices that bill histories don't carry (docs/calendar.md).

Three sources, each official and each read politely (one request at a time, a second apart):

- Committee meeting notices on Texas Legislature Online. The upcoming-meetings page of each chamber (House,
  Senate, joint) lists every posted notice; each notice is a small HTML file with the committee, time, place,
  chair, agenda and how to take part. Cancellations are marked on the list and in the notice. Interim hearings
  are posted the same way. Three list pages per check, plus one request per notice that is new or still to come.
  `history` walks each committee's own meeting list once, to add meetings held since a date.
- The Sunset Advisory Commission's meetings page: the next meeting (and a following day that happens only if
  business is unfinished), tentative meetings, recent meetings with their documents, and the public comment
  deadline the page announces.
- The Texas Legislative Council's session reports of bills signed by the Governor or filed without signature,
  each with the law's effective date as its last action. When the report gives no date ("Effective on . . .")
  the bill's history file is read for the date in its remarks; "See remarks for effective date" has none on
  the record, so no date is invented.

Parsing is pure (tested against saved copies of the real pages in tests/fixtures/calendar); `sync_calendar`
writes. Nothing here is generated: every field is the source's own text.
"""
from __future__ import annotations

import hashlib
import html
import json
import logging
import re
import xml.etree.ElementTree as ET
from dataclasses import asdict, dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Dict, Iterable, List, Optional, Tuple
from urllib.parse import urljoin

from .fetch import FetchError, Fetcher, PermanentFetchError

log = logging.getLogger(__name__)

TLO = "https://capitol.texas.gov"
SUNSET = "https://www.sunset.texas.gov"
SUNSET_MEETINGS = f"{SUNSET}/sunset-commission-meetings"
TLC_FTP = "ftp://ftp.legis.state.tx.us/bills"
CHAMBERS = {"H": "house", "S": "senate", "J": "joint"}

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


@dataclass
class CalendarEvent:
    id: str
    source_id: str
    kind: str  # hearing | sunset | effective
    body: str
    starts_on: date
    source_url: str
    session_id: Optional[str] = None
    chamber: Optional[str] = None
    meeting: Optional[str] = None
    starts_at: Optional[time] = None
    time_note: Optional[str] = None
    status: str = "scheduled"
    status_note: Optional[str] = None
    location: Optional[str] = None
    chair: Optional[str] = None
    agenda: List[str] = field(default_factory=list)
    bills: List[dict] = field(default_factory=list)
    participation: List[dict] = field(default_factory=list)
    documents: List[dict] = field(default_factory=list)

    def content_hash(self) -> str:
        d = asdict(self)
        d["starts_on"] = self.starts_on.isoformat()
        d["starts_at"] = self.starts_at.isoformat() if self.starts_at else None
        return hashlib.sha256(json.dumps(d, sort_keys=True).encode()).hexdigest()


# ---- Text helpers ------------------------------------------------------------------------------------------------

def decode(raw: bytes) -> str:
    """TLO serves UTF-8 now and Windows-1252 for older notices."""
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="replace")


def clean(fragment: str) -> str:
    text = re.sub(r"<[^>]+>", " ", fragment)
    text = html.unescape(text).replace("\xa0", " ").replace("·", " ").replace("�", " ")
    return re.sub(r"\s+([.,;:!?])(?=\s|$)", r"\1", re.sub(r"\s+", " ", text)).strip()


def paragraphs(page: str) -> List[str]:
    """A page's paragraphs as text. Notices break sentences across paragraphs, so a paragraph that starts in lower
    case continues the one before it unless that one ended a sentence."""
    out: List[str] = []
    for p in re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", page):
        t = clean(p)
        if not t:
            continue
        if out and t[:1].islower() and not re.search(r"[.;!?]$", out[-1]):
            out[-1] = f"{out[-1]} {t}"
        else:
            out.append(t)
    return out


def long_date(text: str) -> Optional[date]:
    m = re.search(r"\b(" + "|".join(MONTHS) + r") (\d{1,2}), (\d{4})\b", text)
    return date(int(m.group(3)), MONTHS.index(m.group(1)) + 1, int(m.group(2))) if m else None


def clock(text: str) -> Optional[time]:
    m = re.match(r"\s*(\d{1,2}):(\d{2})\s*([AaPp])\.?\s*[Mm]\.?", text)
    if not m:
        return None
    hour = int(m.group(1)) % 12 + (12 if m.group(3).lower() == "p" else 0)
    return time(hour, int(m.group(2)))


BILL_WORDS = [(r"\bH\.\s?J\.\s?R\.", "HJR"), (r"\bS\.\s?J\.\s?R\.", "SJR"), (r"\bH\.\s?C\.\s?R\.", "HCR"),
              (r"\bS\.\s?C\.\s?R\.", "SCR"), (r"\bH\.\s?B\.", "HB"), (r"\bS\.\s?B\.", "SB"),
              (r"House Joint Resolution", "HJR"), (r"Senate Joint Resolution", "SJR"), (r"House Bill", "HB"),
              (r"Senate Bill", "SB")]
BILL_RE = re.compile(r"\b(HJR|SJR|HCR|SCR|HB|SB)\s?(\d{1,5})\b")


def bill_identifiers(texts: Iterable[str]) -> List[str]:
    """Bills an agenda names, as "HB 12", in order and without repeats."""
    seen: Dict[str, None] = {}
    for text in texts:
        for pattern, abbr in BILL_WORDS:
            text = re.sub(pattern, abbr, text)
        for kind, number in BILL_RE.findall(text):
            seen.setdefault(f"{kind} {int(number)}", None)
    return list(seen)


# ---- Committee notices (Texas Legislature Online) -----------------------------------------------------------------

NOTICE_URL = re.compile(r"https?://capitol\.texas\.gov/tlodocs/(\w+)/schedules/html/(C\d{3})(\d{8})(\d{4})\d+\.HTM",
                        re.I)


@dataclass
class Listed:
    """One meeting on a committee list: its notice and whether the list marks it canceled."""
    url: str
    pdf_url: Optional[str]
    canceled: bool


def parse_meeting_list(page: str) -> List[Listed]:
    """Rows of an upcoming-meetings or committee-meetings page that link a hearing notice."""
    out: Dict[str, Listed] = {}
    for row in re.findall(r"(?is)<tr\b.*?</tr>", page):
        notice = re.search(r'href="([^"]*/schedules/html/[^"]+\.HTM)"', row, re.I)
        if not notice:
            continue
        url = urljoin(TLO + "/", html.unescape(notice.group(1))).replace("http://", "https://")
        pdf = re.search(r'href="([^"]*/schedules/pdf/[^"]+\.PDF)"', row, re.I)
        out.setdefault(url, Listed(url, urljoin(TLO + "/", html.unescape(pdf.group(1))) if pdf else None,
                                   bool(re.search(r"cancel", clean(row), re.I))))
    return list(out.values())


def parse_committee_links(page: str, legislature: str) -> List[str]:
    """A chamber's committees page: each committee's own meeting list for a Legislature (e.g. "89")."""
    links = re.findall(r'href="(MeetingsByCmte\.aspx\?Leg=' + legislature + r'&(?:amp;)?Chamber=\w&(?:amp;)?CmteCode=C\d+)"',
                       page)
    return sorted({urljoin(f"{TLO}/Committees/", html.unescape(l)) for l in links})


# Where a notice turns from its agenda to how to take part, and where its boilerplate starts.
PARTICIPATION = re.compile(r"(?i)public comments? may|comments? (?:may|can) be submitted|testimony is limited|"
                           r"no (?:public|agency) testimony|who will be testifying|wish(?:es)? to testify|"
                           r"witness(?:es)? (?:that|who) wish|witness registration|registration card|"
                           r"live (?:video )?broadcast|live ?stream|instructions related to public access|"
                           r"wish to (?:provide|submit)")
BOILERPLATE = re.compile(r"(?i)^(NOTICE OF ASSISTANCE|PERSONS WITH DISABILITIES|\*\* See Committee Coordinator)")
LINK_LABELS = [
    (r"comments\.house\.texas\.gov|comments\.senate", "Submit a comment online"),
    (r"HWRS|witness", "Register as a witness"),
    (r"video|av-live|broadcast", "Watch the live broadcast"),
    (r"public-access", "Visiting the meeting room"),
]


def _link_label(url: str) -> str:
    for pattern, label in LINK_LABELS:
        if re.search(pattern, url, re.I):
            return label
    return "More information"


def participation_items(texts: List[str]) -> List[dict]:
    """How to take part, in the notice's own words: each sentence with the link it ends on, if any."""
    joined = " ".join(texts)
    items: List[dict] = []
    last = 0
    for m in re.finditer(r"https?://[^\s<>\"]+", joined):
        url = m.group(0).rstrip(".,;)")
        text = joined[last:m.start()].strip().rstrip(":").strip()
        if text:
            # Text before the sentence that ends on this link stands on its own.
            parts = re.split(r"(?<=[.!?])\s+(?=[A-Z])", text)
            for p in parts[:-1]:
                items.append({"text": p})
            text = parts[-1]
        items.append({"text": text or None, "url": url, "label": _link_label(url)})
        last = m.end()
    rest = joined[last:].strip()
    if rest:
        items.extend({"text": p} for p in re.split(r"(?<=[.!?])\s+(?=[A-Z])", rest) if p)
    return [{k: v for k, v in i.items() if v} for i in items]


def parse_notice(raw: bytes, url: str, listed_canceled: bool = False, pdf_url: Optional[str] = None) -> CalendarEvent:
    m = NOTICE_URL.match(url)
    if not m:
        raise ValueError(f"not a committee notice address: {url}")
    session, code, ymd, hhmm = m.groups()
    paras = paragraphs(decode(raw))
    head = " ".join(paras[:3]).upper()
    chamber = "house" if "HOUSE OF REPRESENTATIVES" in head else "senate" if "SENATE" in head else "joint"

    def field_value(label: str) -> Optional[str]:
        for p in paras:
            if p.upper().startswith(label):
                return p[len(label):].strip(" :")
        return None

    committee = field_value("COMMITTEE") or code
    when = field_value("TIME & DATE") or ""
    place = field_value("PLACE") or ""
    chair = None
    if "CHAIR:" in place.upper():
        place, chair = re.split(r"(?i)CHAIR:", place, maxsplit=1)
        place, chair = place.strip(), chair.strip()

    day = long_date(when) or date(int(ymd[:4]), int(ymd[4:6]), int(ymd[6:]))
    starts_at = clock(when)
    note = None
    if starts_at:
        # "3:00 PM or upon final adjourn./recess, Thursday, March 20, 2025": the words between time and day.
        rest = re.sub(r"^\s*\d{1,2}:\d{2}\s*[AaPp]\.?\s*[Mm]\.?\s*", "", when)
        rest = re.split(r",?\s*(?:" + "|".join(WEEKDAYS) + r")\b", rest)[0].strip(" ,")
        note = rest or None
    elif hhmm != "0000":
        starts_at = time(int(hhmm[:2]), int(hhmm[2:]))

    kind_line = next((p for p in paras[:4] if re.search(r"(?i)\bNOTICE OF\b", p)), "")
    meeting = re.sub(r"(?i)^.*?\bNOTICE OF\s+", "", kind_line).strip().capitalize() or "Committee meeting"

    whole = " ".join(paras)
    status, status_note = "scheduled", None
    if listed_canceled or re.search(r"(?i)\bMEETING CANCEL+ED\b|\*\*\s*CANCEL+ED\s*\*\*", whole):
        status, status_note = "cancelled", next((p for p in paras if re.search(r"(?i)cancel", p)), None)
    elif re.search(r"(?i)\brescheduled\b", whole):
        status, status_note = "rescheduled", next((p for p in paras if re.search(r"(?i)rescheduled", p)), None)
    elif re.search(r"\*\*\s*REVISION\s*\*\*", whole):
        status, status_note = "revised", "Revised notice"

    # The agenda: what follows the header, up to how to take part; then how to take part, up to the boilerplate.
    start = next((i + 1 for i, p in enumerate(paras) if p.upper().startswith("PLACE")), 0)
    agenda: List[str] = []
    taking_part: List[str] = []
    address: List[str] = []
    collecting = False
    for p in paras[start:]:
        if BOILERPLATE.search(p):
            break
        if re.fullmatch(r"(?i)\*\*.*\*\*", p) or re.search(r"(?i)MEETING CANCEL", p):
            continue
        # A hearing away from the Capitol gives its address under "Public Access to Meeting Location at:".
        if re.match(r"(?i)public access to (?:the )?meeting location( at)?:?$", p):
            collecting = True
            continue
        if collecting:
            if len(p) <= 80 and not re.match(r"(?i)the\b", p):
                address.append(p)
                continue
            collecting = False
        if taking_part or PARTICIPATION.search(p) or re.match(r"https?://", p):
            taking_part.append(p)
        else:
            agenda.append(p)

    if address:
        place = ", ".join(address)
    chamber_word = {"house": "House", "senate": "Senate", "joint": "Joint"}[chamber]
    body = committee if re.search(r"(?i)\bcommittee\b", committee) else f"{chamber_word} Committee on {committee}"
    documents = [{"label": "Hearing notice", "url": url}] + ([{"label": "Hearing notice (PDF)", "url": pdf_url}]
                                                                 if pdf_url else [])
    return CalendarEvent(
        id=f"tlo-{session}-{url.rsplit('/', 1)[1].split('.')[0]}",
        source_id="tlo_committee_notices", kind="hearing", body=body, starts_on=day, source_url=url,
        session_id=session, chamber=chamber, meeting=meeting, starts_at=starts_at, time_note=note,
        status=status, status_note=status_note, location=place or None, chair=chair,
        agenda=agenda, bills=[{"session_id": session, "identifier": b} for b in bill_identifiers(agenda)],
        participation=participation_items(taking_part), documents=documents,
    )


# ---- Sunset Advisory Commission --------------------------------------------------------------------------------

def _section(page: str, title: str, until: Iterable[str]) -> str:
    i = page.find(title)
    if i < 0:
        return ""
    j = min([k for k in (page.find(t, i + len(title)) for t in until) if k > 0] or [len(page)])
    return page[i:j]


def _links(fragment: str) -> List[dict]:
    return [{"label": clean(text), "url": urljoin(SUNSET + "/", html.unescape(href))}
            for href, text in re.findall(r'(?is)<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', fragment) if clean(text)]


def _year_for(month_day: str, weekday: Optional[str], near: date) -> Optional[date]:
    """"December 8" said on a page read on `near`: the nearest such date, on the stated weekday if given."""
    m = re.match(r"(" + "|".join(MONTHS) + r") (\d{1,2})", month_day)
    if not m:
        return None
    options = []
    for y in (near.year - 1, near.year, near.year + 1):
        try:
            d = date(y, MONTHS.index(m.group(1)) + 1, int(m.group(2)))
        except ValueError:
            continue
        if weekday is None or WEEKDAYS[d.weekday()] == weekday:
            options.append(d)
    return min(options, key=lambda d: abs((d - near).days)) if options else None


def parse_sunset(page: str, today: date) -> List[CalendarEvent]:
    events: List[CalendarEvent] = []
    body = "Sunset Advisory Commission"
    input_form = {"label": "Send input to the Sunset Commission", "url": f"{SUNSET}/input-form"}

    nxt = _section(page, "Next Meeting", ["Tentative Upcoming Meetings", "Recent Meetings"])
    for block in re.split(r'(?i)<div class="[^"]*views-row', nxt)[1:]:
        heading = re.search(r"(?is)<h3>(.*?)</h3>", block)
        day = long_date(clean(heading.group(1))) if heading else None
        if not day:
            continue
        when = clean(heading.group(1))
        place = re.search(r"(?is)<h6>(.*?)</h6>", block)
        links = _links(block)
        documents = [l for l in links if re.search(r"(?i)agenda", l["label"])]
        participation = [l for l in links if not re.search(r"(?i)agenda", l["label"])
                         and not l["url"].startswith(f"{SUNSET}/reviews-and-reports")]
        testimony = re.search(r"(?is)Hearing Public Testimony on:(.*?)(?:</ul>)", block)
        decisions = re.search(r"(?is)Commission will report decisions on:(.*?)(?:</ul>)", block)
        agencies_t = [l["label"] for l in _links(testimony.group(1))] if testimony else []
        agencies_d = [l["label"] for l in _links(decisions.group(1))] if decisions else []
        agenda = []
        if agencies_t:
            agenda.append("Hearing public testimony on: " + "; ".join(agencies_t) + ".")
        if agencies_d:
            agenda.append("The Commission will report decisions on: " + "; ".join(agencies_d) + ".")
        if agencies_t:
            participation.insert(0, {"text": "Any person may attend the public hearing and testify on the staff "
                                             "recommendations, in person; written input can be sent online."})
        event = CalendarEvent(
            id=f"sunset-{day.isoformat()}", source_id="tx_sunset", kind="sunset", body=body,
            meeting="Public hearing and decisions" if agencies_t and agencies_d else
            "Public hearing" if agencies_t else "Commission meeting",
            starts_on=day, starts_at=clock(when.split("-")[-1]), source_url=SUNSET_MEETINGS,
            location=clean(place.group(1)) if place else None, agenda=agenda,
            participation=participation + ([input_form] if input_form["url"] not in [p.get("url") for p in participation] else []),
            documents=documents)
        events.append(event)
        # "Meeting on December 16 ONLY if there is unfinished business from December 15."
        for note in re.findall(r"(?is)<p>\s*<strong>(.*?)</strong>\s*</p>", block):
            text = clean(note)
            m = re.match(r"(?i)Meeting on (" + "|".join(MONTHS) + r" \d{1,2})\b.*\bonly\b", text)
            following = _year_for(m.group(1), None, day) if m else None
            if following and following != day:
                events.append(CalendarEvent(
                    id=f"sunset-{following.isoformat()}", source_id="tx_sunset", kind="sunset", body=body,
                    meeting="Continued meeting, only if needed", starts_on=following, source_url=SUNSET_MEETINGS,
                    status="conditional", status_note=text, location=event.location, agenda=event.agenda,
                    participation=event.participation, documents=documents))

    tentative = _section(page, "Tentative Upcoming Meetings", ["Accommodations for People", "Recent Meetings"])
    if not re.search(r"(?i)no upcoming meetings", tentative):
        for text in re.findall(r"(?is)<(?:h3|h4|strong|li)[^>]*>(.*?)</(?:h3|h4|strong|li)>", tentative):
            day = long_date(clean(text))
            if day and not any(e.starts_on == day for e in events):
                events.append(CalendarEvent(
                    id=f"sunset-{day.isoformat()}", source_id="tx_sunset", kind="sunset", body=body,
                    meeting="Commission meeting", starts_on=day, source_url=SUNSET_MEETINGS, status="tentative",
                    status_note="Tentative: provided for planning only and subject to change."))

    recent = _section(page, "Recent Meetings", ["How to Participate", "Meeting Archives"])
    for item in re.findall(r'(?is)<li class="mb-2">(.*?</ul>)', recent):
        strong = re.search(r"(?is)<strong[^>]*>(.*?)</strong>", item)
        day = long_date(clean(strong.group(1))) if strong else None
        if day and not any(e.starts_on == day for e in events):
            events.append(CalendarEvent(
                id=f"sunset-{day.isoformat()}", source_id="tx_sunset", kind="sunset", body=body,
                meeting="Commission meeting", starts_on=day, source_url=SUNSET_MEETINGS, documents=_links(item)))

    # The comment deadline the page announces: "Written comments on … heard at the December 2-3 Sunset Commission
    # meeting, are due by 5 p.m. on Tuesday, December 8."
    banner = clean(page)
    m = re.search(r"Written comments on (.+?) heard at the (.+?) Sunset Commission meeting, are due by "
                  r"(\d{1,2}(?::\d{2})? ?[ap]\.?m\.?) on (" + "|".join(WEEKDAYS) + r"), (" + "|".join(MONTHS)
                  + r") (\d{1,2})", banner)
    if m:
        due = _year_for(f"{m.group(5)} {m.group(6)}", m.group(4), today)
        if due:
            hour = re.match(r"(\d{1,2})(?::(\d{2}))? ?([ap])", m.group(3))
            at = time(int(hour.group(1)) % 12 + (12 if hour.group(3) == "p" else 0), int(hour.group(2) or 0))
            events.append(CalendarEvent(
                id=f"sunset-comments-{due.isoformat()}", source_id="tx_sunset", kind="sunset", body=body,
                meeting="Written comments due", starts_on=due, starts_at=at, source_url=SUNSET_MEETINGS,
                agenda=[f"Written comments on {m.group(1)} heard at the {m.group(2)} meeting."],
                participation=[{"text": "Send written comments with the Commission's public input form.",
                                "url": f"{SUNSET}/input-form", "label": "Public input form"}]))
    return events


# ---- Laws' effective dates (Texas Legislative Council reports) ---------------------------------------------------

@dataclass
class EnactedLaw:
    identifier: str  # "HB 12"
    caption: str
    last_action: str  # "06/20/2025 E Effective on 9/1/25"


def parse_enacted_report(page: str) -> List[EnactedLaw]:
    """A TLC report of enacted bills. Older reports are tables and newer ones are divs; both give each bill's link,
    then "Last Action:" and "Caption:" with their text, so the text between one bill's link and the next is read."""
    laws = []
    marks = list(re.finditer(r'Bill=([A-Z]+)(\d+)"', page))
    for i, m in enumerate(marks):
        end = page.rfind("<a", m.end(), marks[i + 1].start()) if i + 1 < len(marks) else len(page)
        segment = clean(page[m.end():end if end > 0 else marks[i + 1].start()])
        action = re.search(r"Last Action:?\s*(.*?)\s*Caption:?\s*(.*)$", segment)
        if action:
            caption = re.split(r"\s*(?:Texas Legislature Online|Number of Bills)", action.group(2))[0].strip()
            laws.append(EnactedLaw(f"{m.group(1)} {int(m.group(2))}", caption, action.group(1).strip()))
    return laws


def effective_date(last_action: str) -> Tuple[Optional[date], str]:
    """(date, how it's known) from a report's last action. "remarks" means the date is in the bill's history."""
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})\s+\w\s+(.*)$", last_action)
    if not m:
        return None, "unknown"
    acted = date(int(m.group(3)), int(m.group(1)), int(m.group(2)))
    text = m.group(4)
    if re.search(r"(?i)effective immediately", text):
        return acted, "immediately"
    d = re.search(r"(?i)effective (?:on|in 90 days --)\s*(\d{1,2})/(\d{1,2})/(\d{2,4})", text)
    if d:
        year = int(d.group(3)) + (2000 if len(d.group(3)) == 2 else 0)
        return date(year, int(d.group(1)), int(d.group(2))), "stated"
    if re.search(r"(?i)effective on\s*\.", text):
        return None, "remarks"
    return None, "unknown"


def history_effective_date(raw: bytes) -> Optional[date]:
    """The date in the remarks of a bill's "Effective on . . ." action ("April 1, 2027")."""
    root = ET.fromstring(raw)
    for action in root.iter("action"):
        if re.search(r"(?i)effective on", action.findtext("description") or ""):
            found = long_date(action.findtext("comment") or "")
            if found:
                return found
    return None


def history_url(session: str, identifier: str) -> str:
    from .providers.tlc_ftp import range_folder
    kind, number = identifier.split()
    folder = {"HB": "house_bills", "SB": "senate_bills", "HJR": "house_joint_resolutions",
              "SJR": "senate_joint_resolutions", "HCR": "house_concurrent_resolutions",
              "SCR": "senate_concurrent_resolutions"}[kind]
    return f"{TLC_FTP}/{session}/billhistory/{folder}/{range_folder(kind, int(number))}/{kind}%20{number}.xml"


def law_events(session: str, dated: List[Tuple[EnactedLaw, date, str]], known_session: bool) -> List[CalendarEvent]:
    by_day: Dict[date, List[Tuple[EnactedLaw, str]]] = {}
    for law, day, how in dated:
        by_day.setdefault(day, []).append((law, how))
    out = []
    for day, laws in sorted(by_day.items()):
        laws.sort(key=lambda x: (x[0].identifier.split()[0], int(x[0].identifier.split()[1])))
        immediate = all(how == "immediately" for _, how in laws)
        out.append(CalendarEvent(
            id=f"laws-{session}-{day.isoformat()}", source_id="tlc_ftp_reports", kind="effective",
            body="Texas Legislature", meeting="Took effect on signing" if immediate else "Laws take effect",
            starts_on=day, source_url=f"{TLC_FTP}/{session}/reports/signedbygov.htm",
            session_id=session if known_session else None,
            bills=[{"session_id": session, "identifier": l.identifier, "caption": l.caption} for l, _ in laws]))
    return out


# ---- Sync ----------------------------------------------------------------------------------------------------------

@dataclass
class CalendarResult:
    source: str
    status: str = "succeeded"
    seen: int = 0
    changed: int = 0
    requests: int = 0
    errors: List[dict] = field(default_factory=list)
    notes: Optional[str] = None


def upsert_events(conn, events: List[CalendarEvent]) -> int:
    changed = 0
    for e in events:
        digest = e.content_hash()
        row = conn.execute("select content_hash from calendar_events where id = %s", (e.id,)).fetchone()
        if row and row[0] == digest:
            conn.execute("update calendar_events set last_seen_at = now() where id = %s", (e.id,))
            continue
        changed += 1
        conn.execute(
            """
            insert into calendar_events (id, source_id, kind, session_id, chamber, body, meeting, starts_on, starts_at,
              time_note, status, status_note, location, chair, agenda, bills, participation, documents, source_url,
              content_hash)
            values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s::jsonb,
              %s, %s)
            on conflict (id) do update set source_id = excluded.source_id, kind = excluded.kind,
              session_id = excluded.session_id, chamber = excluded.chamber, body = excluded.body,
              meeting = excluded.meeting, starts_on = excluded.starts_on, starts_at = excluded.starts_at,
              time_note = excluded.time_note, status = excluded.status, status_note = excluded.status_note,
              location = excluded.location, chair = excluded.chair, agenda = excluded.agenda, bills = excluded.bills,
              participation = excluded.participation, documents = excluded.documents,
              source_url = excluded.source_url, content_hash = excluded.content_hash, updated_at = now(),
              last_seen_at = now()
            """,
            (e.id, e.source_id, e.kind, e.session_id, e.chamber, e.body, e.meeting, e.starts_on, e.starts_at,
             e.time_note, e.status, e.status_note, e.location, e.chair, json.dumps(e.agenda), json.dumps(e.bills),
             json.dumps(e.participation), json.dumps(e.documents), e.source_url, digest))
    conn.commit()
    return changed


def _known_sessions(conn) -> set:
    return {r[0] for r in conn.execute("select id from legislative_sessions").fetchall()}


def _run(conn, source_id: str, work) -> CalendarResult:
    from . import db
    run_id = db.start_run(conn, source_id, None, "calendar")
    result = CalendarResult(source_id)
    try:
        work(result)
    except Exception as error:  # recorded on the run, then raised for the caller to report
        conn.rollback()
        result.status = "failed"
        result.errors.append({"error": f"{type(error).__name__}: {error}"[:500]})
        db.finish_run(conn, run_id, "failed", result.seen, result.changed, 0, result.errors, result.notes)
        raise
    if result.errors and result.status == "succeeded":
        result.status = "partial"
    db.finish_run(conn, run_id, result.status, result.seen, result.changed, 0, result.errors[:50], result.notes)
    return result


def sync_notices(conn, fetcher: Fetcher, today: date, history_legislature: Optional[str] = None,
                 history_since: Optional[date] = None) -> CalendarResult:
    """Posted committee notices: new ones, and any still to come (revisions and cancellations)."""
    known = _known_sessions(conn)

    def work(result: CalendarResult):
        listed: Dict[str, Listed] = {}
        for letter in CHAMBERS:
            page = decode(fetcher.get(f"{TLO}/Committees/MeetingsUpcoming.aspx?Chamber={letter}"))
            for item in parse_meeting_list(page):
                listed.setdefault(item.url, item)
        if history_legislature:
            for letter in CHAMBERS:
                page = decode(fetcher.get(f"{TLO}/Committees/Committees.aspx?Chamber={letter}"))
                for link in parse_committee_links(page, history_legislature):
                    for item in parse_meeting_list(decode(fetcher.get(link))):
                        m = NOTICE_URL.match(item.url)
                        held = m and date(int(m.group(3)[:4]), int(m.group(3)[4:6]), int(m.group(3)[6:]))
                        if held and (history_since is None or held >= history_since):
                            listed.setdefault(item.url, item)
        stored = {r[0]: (r[1], r[2]) for r in conn.execute(
            "select source_url, starts_on, status from calendar_events where source_id = 'tlo_committee_notices'")}
        events = []
        for item in listed.values():
            result.seen += 1
            before = stored.get(item.url)
            # Past meetings already on file don't change; anything new or still to come is read again.
            if before and before[0] < today and (before[1] == "cancelled") == item.canceled:
                continue
            try:
                event = parse_notice(fetcher.get(item.url), item.url, item.canceled, item.pdf_url)
            except (FetchError, ValueError, ET.ParseError) as error:
                result.errors.append({"url": item.url, "error": str(error)[:300]})
                continue
            if event.session_id not in known:
                event.session_id = None
            events.append(event)
        result.changed = upsert_events(conn, events)
        result.notes = f"{len(listed)} notices listed, {len(events)} read"

    return _run(conn, "tlo_committee_notices", work)


def sync_sunset(conn, fetcher: Fetcher, today: date) -> CalendarResult:
    def work(result: CalendarResult):
        events = parse_sunset(decode(fetcher.get(SUNSET_MEETINGS)), today)
        result.seen = len(events)
        result.changed = upsert_events(conn, events)

    return _run(conn, "tx_sunset", work)


def sync_laws(conn, fetcher: Fetcher, sessions: List[str]) -> CalendarResult:
    """Each enacted law's effective date, from the session's reports; remarks dates from bill histories."""
    known = _known_sessions(conn)

    def work(result: CalendarResult):
        resolved: Dict[Tuple[str, str], date] = {}
        for row in conn.execute("select starts_on, bills from calendar_events where source_id = 'tlc_ftp_reports'"):
            for b in row[1]:
                resolved[(b["session_id"], b["identifier"])] = row[0]
        no_date = 0
        for session in sessions:
            laws: Dict[str, EnactedLaw] = {}
            for report in ("signedbygov", "filedwogovsign"):
                try:
                    page = decode(fetcher.get(f"{TLC_FTP}/{session}/reports/{report}.htm"))
                except PermanentFetchError:
                    continue
                for law in parse_enacted_report(page):
                    laws.setdefault(law.identifier, law)
            dated = []
            for law in laws.values():
                result.seen += 1
                day, how = effective_date(law.last_action)
                if how == "remarks":
                    day = resolved.get((session, law.identifier))
                    if day is None:
                        try:
                            day = history_effective_date(fetcher.get(history_url(session, law.identifier)))
                        except (FetchError, ET.ParseError) as error:
                            result.errors.append({"bill": f"{session} {law.identifier}", "error": str(error)[:300]})
                if day is None:
                    no_date += 1  # "See remarks for effective date", or not yet effective: nothing on the record
                    continue
                dated.append((law, day, how))
            result.changed += upsert_events(conn, law_events(session, dated, session in known))
        result.notes = f"{no_date} enacted bills have no effective date on the record"

    return _run(conn, "tlc_ftp_reports", work)


def laws_checked_recently(conn, hours: float) -> bool:
    row = conn.execute(
        "select 1 from sync_runs where source_id = 'tlc_ftp_reports' and status in ('succeeded', 'partial') "
        "and finished_at > now() - make_interval(hours => %s) limit 1", (hours,)).fetchone()
    return row is not None


def texas_today() -> date:
    from zoneinfo import ZoneInfo
    return datetime.now(ZoneInfo("America/Chicago")).date()


__all__ = ["CalendarEvent", "parse_notice", "parse_meeting_list", "parse_sunset", "parse_enacted_report",
           "effective_date", "history_effective_date", "sync_notices", "sync_sunset", "sync_laws", "texas_today"]
