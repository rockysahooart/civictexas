"""Choose bills to summarize by relevance to groups of people, not filing date. Makes no model calls.

Relevance is deterministic: official subject terms from the impact taxonomy (a subject that names the group counts
more than one about a program that serves it) plus words in the official caption. Each bill is counted once, even
when it matches several targets; the targets take turns choosing their most relevant remaining bill.
"""
import json
import re
from dataclasses import asdict, dataclass, field
from typing import Dict, List, Optional

import psycopg

from .impact import subject_matches
from .pipeline import RESOLUTION_TYPES, is_placeholder

# The five priority groups for the December 2026 run. Each lists taxonomy populations and caption words.
TARGETS = {
    "students": {
        "label": "Students",
        "populations": ["college_students", "k12_students"],
        "words": r"tuition|financial aid|student loan|scholarship|college|universit|higher education|student|"
                 r"dual credit|textbook|campus",
    },
    "tech_workers": {
        "label": "Technology workers",
        "populations": ["tech_workers", "workers"],
        "words": r"artificial intelligence|personal (?:data|information)|data privacy|privacy|cybersecurity|software|"
                 r"technolog|data center|social media|online|digital|employ|worker|wage|noncompete|non-compete",
    },
    "older_adults": {
        "label": "Older adults",
        "populations": ["older_adults", "retirees", "medicare"],
        "words": r"elderly|older (?:adult|person|individual)|senior|aging|age 65|65 years|retire|pension|medicare|"
                 r"nursing (?:home|facilit)|long-term care|assisted living|annuit|elder|guardianship|exploitation",
    },
    "disabilities": {
        "label": "People with disabilities",
        "populations": ["disabilities"],
        "words": r"disabilit|disabled|accessib|rehabilitat|autism|deaf|blind|special education|intellectual|"
                 r"wheelchair|service animal|guardianship|developmental",
    },
    "homeowners": {
        "label": "Property owners",
        "populations": ["homeowners"],
        "words": r"homestead|apprais|property tax|ad valorem|tax rate|residence|homeowner|windstorm|"
                 r"property insurance|mortgage|tax exemption|exemption from (?:ad valorem )?taxation",
    },
}
# Coverage run, December 7, 2026: choices on the front page with fewer than 10 bills that have reviewed impact
# analysis, emptiest first. Populations include the groups added to the taxonomy for this run.
COVERAGE_TARGETS = {
    "uninsured": {"label": "No health insurance", "populations": ["uninsured"],
                  "words": r"uninsured|without health (?:insurance|coverage)|charity care|indigent health|medical debt"},
    "border": {"label": "Border region", "populations": ["border"],
               "words": r"border|international bridge|port of entry|colonia|Rio Grande|Mexico"},
    "coast": {"label": "Gulf Coast", "populations": ["coast"],
              "words": r"coast|coastal|gulf|windstorm|hurricane|beach|seawall|storm surge"},
    "medicare": {"label": "Medicare", "populations": ["medicare"],
                 "words": r"medicare|medigap|medicare supplement"},
    "taxpayers": {"label": "Taxes", "populations": ["taxpayers"],
                  "words": r"sales and use tax|sales tax|franchise tax|motor fuel tax|tax rate|tax exemption|taxation"},
    "utility_customers": {"label": "Utility bills", "populations": ["utility_customers"],
                          "words": r"electric|utilit|water service|sewer|ERCOT|natural gas|broadband|internet service"},
    "drivers": {"label": "Driving or commuting", "populations": ["drivers"],
                "words": r"motor vehicle|driver|toll|traffic|vehicle registration|license plate|highway|transit|"
                         r"inspection|automobile insurance"},
    "agriculture": {"label": "Farming and ranching", "populations": ["farmers"],
                    "words": r"agricultur|farm|ranch|livestock|crop|timber|open-space|wildlife management"},
    "rural": {"label": "Rural areas", "populations": ["rural"],
              "words": r"rural|county with a population of less than|unincorporated"},
    "renters": {"label": "Renters", "populations": ["renters"],
                "words": r"tenant|landlord|lease|eviction|apartment|residential rental|manufactured home"},
    "unhoused": {"label": "Without stable housing", "populations": ["homeless"],
                 "words": r"homeless|shelter|supportive housing|camping"},
    "job_seekers": {"label": "Looking for work", "populations": ["job_seekers"],
                    "words": r"unemployment|job training|workforce|employment services|apprentice|job applicant|"
                             r"criminal history .*employment|hiring"},
    "private_insurance": {"label": "Private health insurance", "populations": ["private_insurance"],
                          "words": r"health benefit plan|health insurance|prior authorization|out-of-network|"
                                   r"deductible|health maintenance organization|coverage for"},
    "medicaid": {"label": "Medicaid or CHIP", "populations": ["medicaid"],
                 "words": r"medicaid|child health plan|CHIP|medical assistance"},
    "retail": {"label": "Retail and hospitality", "populations": ["retail_hospitality"],
               "words": r"retail|restaurant|alcoholic beverage|liquor|tobacco|e-cigarette|vap|hotel|seller|merchant|"
                        r"food establishment|bar\b"},
    "energy": {"label": "Energy, manufacturing and logistics", "populations": ["energy_industry"],
               "words": r"\boil\b|natural gas|pipeline|electric generation|power generation|refin|manufactur|freight|"
                        r"commercial motor vehicle|railroad|aviation|emissions|industrial|mining"},
    "consumers": {"label": "Prices and consumer protection", "populations": ["consumers"],
                  "words": r"consumer|deceptive|price|warranty|debt collect|refund|subscription|unfair|gift card|"
                           r"credit report"},
    "finance": {"label": "Finance and insurance", "populations": ["finance_insurance"],
                "words": r"\bbank|lender|\bloan|credit union|insurer|insurance company|mortgage|financial institution|"
                         r"payday|title loan"},
    "limited_income": {"label": "A limited income", "populations": ["income_limited"],
                       "words": r"low-income|poverty|indigent|financial assistance|SNAP|TANF|food assistance"},
}
# Third batch of the same run: front-page choices that the first two batches didn't target and that have fewer than
# 20 bills with reviewed analysis, plus the targets above with candidates left.
COVERAGE_TARGETS_B = {
    # Older adults and people with disabilities are the people cared for; their subjects find caregiving bills.
    "caregivers": {"label": "Caring for a relative", "populations": ["older_adults", "disabilities"],
                   "words": r"caregiver|guardian|power of attorney|respite|home and community-based|personal attendant|"
                            r"family leave|kinship|long-term care"},
    "pregnancy": {"label": "Expecting or a new parent", "populations": ["pregnancy"],
                  "words": r"pregnan|maternal|postpartum|prenatal|birth|newborn|adoption|infant|breast"},
    "retirees": {"label": "Retired or in a pension system", "populations": ["retirees"],
                 "words": r"retire|pension|annuit|Teacher Retirement|Employees Retirement|retirement system"},
    "mental_health": {"label": "Mental health or substance use care", "populations": ["mental_health"],
                      "words": r"mental health|behavioral health|substance use|overdose|suicid|psychiatric|crisis"},
    "licensed": {"label": "Licensed professions and trades", "populations": ["licensed_professionals"],
                 "words": r"license|licensing|certificat|occupational|board of|practitioner"},
    "veterans": {"label": "Veterans and military families", "populations": ["veterans"],
                 "words": r"veteran|military|armed forces|national guard|service member"},
    **{k: COVERAGE_TARGETS[k] for k in ("drivers", "consumers", "taxpayers", "retail", "energy", "finance")},
}
TARGET_SETS = {"dec5": TARGETS, "dec7": COVERAGE_TARGETS, "dec7b": COVERAGE_TARGETS_B}
MAX_TEXT_CHARS = 200_000  # about 50,000 tokens; longer bills are listed separately so cost stays predictable


@dataclass
class Candidate:
    bill_id: str
    session_id: str
    identifier: str
    caption: str
    bill_version_id: str
    text_chars: int
    scores: Dict[str, int] = field(default_factory=dict)
    reasons: Dict[str, List[str]] = field(default_factory=dict)
    chosen_for: Optional[str] = None


def _score(subjects: List[str], caption: str, target: dict):
    matches = subject_matches(subjects)
    score, reasons = 0, []
    for n, pid in enumerate(target["populations"]):
        m = matches.get(pid)
        if m:
            # The target's first population is its main one.
            score += (4 if n == 0 else 3) * len(m["named"]) + len(m["related"])
            reasons += [f"subject: {s}" for s in m["named"] + m["related"]]
    words = sorted({w.lower() for w in re.findall(target["words"], caption, re.I)})
    score += 2 * len(words)
    reasons += [f"caption: {w}" for w in words]
    has_named = any(matches.get(pid, {}).get("named") for pid in target["populations"])
    # Relevant only with a subject that names the group, or caption words plus a related subject.
    relevant = has_named or (words and score >= 3)
    return (score if relevant else 0), reasons


def candidates(conn: psycopg.Connection, session: str = "90R", targets: Optional[dict] = None) -> List[Candidate]:
    targets = targets or TARGETS
    rows = conn.execute(
        """
        select b.id, b.session_id, b.identifier, b.caption, b.subjects, v.id, length(d.plain_text),
               case when length(d.plain_text) < 1000 then d.plain_text else '' end
        from bills b
        join lateral (select id, version_code from bill_versions where bill_id = b.id order by ordinal desc limit 1) v
          on true
        join source_documents d on d.bill_id = b.id and d.doc_type = 'bill_text' and d.version_code = v.version_code
             and d.is_current
        where b.session_id = %s
          and not exists (select 1 from ai_summaries s join source_documents sd on sd.id = s.source_document_id
                          where s.bill_version_id = v.id and sd.is_current
                            and s.review_status in ('pending_review', 'approved'))
        """, (session,)).fetchall()
    out = []
    for bill_id, session_id, identifier, caption, subjects, version_id, chars, text in rows:
        if identifier.split()[0] in RESOLUTION_TYPES or is_placeholder(text):
            continue
        c = Candidate(str(bill_id), session_id, identifier, caption, str(version_id), chars)
        for key, target in targets.items():
            score, reasons = _score(subjects, caption, target)
            if score:
                c.scores[key], c.reasons[key] = score, reasons
        if c.scores:
            out.append(c)
    return out


def select(cands: List[Candidate], total: int = 100, per_target: int = 20, targets: Optional[dict] = None):
    targets = targets or TARGETS
    """Targets take turns choosing their best remaining bill. A target with too few bills gives its turns away."""
    pool = [c for c in cands if c.text_chars <= MAX_TEXT_CHARS]
    too_long = [c for c in cands if c.text_chars > MAX_TEXT_CHARS]
    ranked = {k: sorted((c for c in pool if k in c.scores),
                        key=lambda c: (-c.scores[k], -len(c.scores), c.identifier)) for k in targets}
    counts = {k: 0 for k in targets}
    chosen: List[Candidate] = []
    taken = set()
    # Identical captions are usually companion or duplicate bills; one of each is enough for this run.
    captions = set()
    quota = dict.fromkeys(targets, per_target)
    while len(chosen) < total:
        progressed = False
        for k in targets:
            if len(chosen) >= total or counts[k] >= quota[k]:
                continue
            nxt = next((c for c in ranked[k] if c.bill_id not in taken and c.caption.lower() not in captions), None)
            if nxt is None:
                continue
            nxt.chosen_for = k
            chosen.append(nxt)
            taken.add(nxt.bill_id)
            captions.add(nxt.caption.lower())
            counts[k] += 1
            progressed = True
        if not progressed:
            # Every target met its quota or ran out: let targets with bills left take the remaining places.
            open_targets = [k for k in targets
                            if any(c.bill_id not in taken and c.caption.lower() not in captions for c in ranked[k])]
            if not open_targets:
                break
            for k in open_targets:
                quota[k] += 1
    return chosen, too_long


def coverage(chosen: List[Candidate], targets: Optional[dict] = None) -> Dict[str, Dict[str, int]]:
    targets = targets or TARGETS
    return {k: {"chosen_for": sum(c.chosen_for == k for c in chosen),
                "matching": sum(k in c.scores for c in chosen)} for k in targets}


def write_plan(path: str, chosen: List[Candidate]) -> None:
    with open(path, "w") as f:
        json.dump([asdict(c) for c in chosen], f, indent=1)


def read_plan(path: str) -> List[Candidate]:
    with open(path) as f:
        return [Candidate(**item) for item in json.load(f)]
