"""Legislative impact taxonomy: which groups of people a bill could apply to, and how.

The taxonomy lives in web/src/lib/impact/taxonomy.json so the summarizer and the directory filters share one
definition. Official subject terms only say that a bill is related to a group ("undetermined"). How it applies
(direct, conditional, indirect or general) is stated in a summary's population_impacts, where every entry cites
and quotes the bill text and a person approves it before publication.
"""
import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Dict, Iterable, List, Set

TAXONOMY_PATH = Path(__file__).resolve().parents[2] / "web" / "src" / "lib" / "impact" / "taxonomy.json"
LEVELS = ("direct", "conditional", "indirect", "general")
# How an impact reaches a group (taxonomy.json "pathways"). "economic_downstream" is a possibility the text supports,
# never a stated outcome, so it may not be classified as direct.
PATHWAYS = ("rights_duties", "household_costs", "professional_operational", "economic_downstream", "community")
_CODE = re.compile(r"\(([A-Z0-9]{5})\)\s*$")

# Words an income-based condition must use. A population marked incomeBased may only be classified from a quote
# that sets an income, poverty or financial-need test: never assumed.
INCOME_EVIDENCE = re.compile(r"\b(income|poverty|indigen\w*|financial need|means[- ]test\w*|low-income|"
                             r"economically disadvantaged|federal poverty|median family income|SNAP|TANF)\b", re.I)


@lru_cache(maxsize=1)
def taxonomy() -> dict:
    return json.loads(TAXONOMY_PATH.read_text())


def population_ids() -> List[str]:
    return [p["id"] for p in taxonomy()["populations"]]


def population(pid: str) -> dict:
    return next(p for p in taxonomy()["populations"] if p["id"] == pid)


def subject_code(subject: str) -> str:
    m = _CODE.search(subject)
    return m.group(1) if m else ""


def _matches(entry: str, subject: str) -> bool:
    if entry.startswith("^"):
        return subject.startswith(entry[1:])
    return subject_code(subject) == entry


def subject_matches(subjects: Iterable[str]) -> Dict[str, Dict[str, List[str]]]:
    """For each related population: the official subjects that name the group, and those about services for it."""
    out: Dict[str, Dict[str, List[str]]] = {}
    subjects = list(subjects)
    for p in taxonomy()["populations"]:
        named = [s for s in subjects if any(_matches(e, s) for e in p["subjects"])]
        related = [s for s in subjects if s not in named and any(_matches(e, s) for e in p["related"])]
        if named or related:
            out[p["id"]] = {"named": named, "related": related}
    return out


def prompt_population_list() -> str:
    lines = []
    for p in taxonomy()["populations"]:
        note = ""
        if p.get("incomeBased"):
            note = " (only if the bill sets an income limit, poverty level or financial-need test)"
        elif p.get("sensitive"):
            note = " (only if the bill text itself names this characteristic)"
        lines.append(f"- {p['id']}: {p['label']}{note}")
    return "\n".join(lines)


def sensitive_ids() -> Set[str]:
    return {p["id"] for p in taxonomy()["populations"] if p.get("sensitive")}


def income_ids() -> Set[str]:
    return {p["id"] for p in taxonomy()["populations"] if p.get("incomeBased")}
