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


def candidates(conn: psycopg.Connection, session: str = "90R") -> List[Candidate]:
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
        for key, target in TARGETS.items():
            score, reasons = _score(subjects, caption, target)
            if score:
                c.scores[key], c.reasons[key] = score, reasons
        if c.scores:
            out.append(c)
    return out


def select(cands: List[Candidate], total: int = 100, per_target: int = 20):
    """Targets take turns choosing their best remaining bill. A target with too few bills gives its turns away."""
    pool = [c for c in cands if c.text_chars <= MAX_TEXT_CHARS]
    too_long = [c for c in cands if c.text_chars > MAX_TEXT_CHARS]
    ranked = {k: sorted((c for c in pool if k in c.scores),
                        key=lambda c: (-c.scores[k], -len(c.scores), c.identifier)) for k in TARGETS}
    counts = {k: 0 for k in TARGETS}
    chosen: List[Candidate] = []
    taken = set()
    # Identical captions are usually companion or duplicate bills; one of each is enough for this run.
    captions = set()
    quota = dict.fromkeys(TARGETS, per_target)
    while len(chosen) < total:
        progressed = False
        for k in TARGETS:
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
            open_targets = [k for k in TARGETS
                            if any(c.bill_id not in taken and c.caption.lower() not in captions for c in ranked[k])]
            if not open_targets:
                break
            for k in open_targets:
                quota[k] += 1
    return chosen, too_long


def coverage(chosen: List[Candidate]) -> Dict[str, Dict[str, int]]:
    return {k: {"chosen_for": sum(c.chosen_for == k for c in chosen),
                "matching": sum(k in c.scores for c in chosen)} for k in TARGETS}


def write_plan(path: str, chosen: List[Candidate]) -> None:
    with open(path, "w") as f:
        json.dump([asdict(c) for c in chosen], f, indent=1)


def read_plan(path: str) -> List[Candidate]:
    with open(path) as f:
        return [Candidate(**item) for item in json.load(f)]
