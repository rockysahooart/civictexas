"""Statutory references read deterministically from official bill text.

A Python port of web/src/lib/statutes.ts, so the prompt and the bill page name
the same provisions. A reference is listed only when the text itself says a
provision "is amended" or "is repealed"; nothing is inferred.
"""
import re
from typing import Dict, List, Set, Tuple

_MARKERS = re.compile(r"\{\+|\+\}|\[-|-\]")
_UNIT = re.compile(r"\b(Sections?|Chapters?|Subchapters?|Articles?)\s")
_NUMBER = re.compile(r"\d+[A-Z]?(?:\.\d+[A-Z]?)*")
_REFERENCE = re.compile(
    r"\b((?:Sections?|Chapters?|Subchapters?|Articles?) (?:[^.;:]|\.(?=\d)){1,160}?), "
    r"((?:[A-Z][a-z]+ ){1,4}Code), (?:is|are) (?:hereby )?(amended|repealed)\b")


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", _MARKERS.sub("", text).replace("\\n", " "))


def _units_of(phrase: str) -> List[str]:
    m = _UNIT.search(phrase)
    if not m:
        return []
    kind = re.sub(r"s$", "", m.group(1))
    rest = phrase[m.end():]
    if kind == "Subchapter":
        sub = re.match(r"([A-Z0-9-]+),\s+Chapter\s+(\d+[A-Z]?)", rest)
        return [f"Chapter {sub.group(2)}, Subchapter {sub.group(1)}"] if sub else []
    numbers = _NUMBER.findall(re.sub(r"\([^)]*\)", "", rest))
    return [f"{kind} {n}" for n in dict.fromkeys(numbers)]


def _last_unit_phrase(phrase: str) -> str:
    keys = list(re.finditer(r"\b(Sections?|Chapters?|Subchapters?|Articles?) ", phrase))
    if not keys:
        return phrase
    start = keys[-1].start()
    sub = re.search(r"Subchapter [A-Z0-9-]+, $", phrase[:start])
    if sub:
        start = sub.start()
    return phrase[start:]


def _natural(value: str) -> Tuple:
    return tuple(int(p) if p.isdigit() else p for p in re.split(r"(\d+)", value))


def statute_references(text: str) -> List[Dict[str, object]]:
    """[{code, amended: [...], repealed: [...]}], most-referenced code first."""
    by_code: Dict[str, Dict[str, Set[str]]] = {}
    for m in _REFERENCE.finditer(_normalize(text or "")):
        units = _units_of(_last_unit_phrase(m.group(1)))
        if not units:
            continue
        entry = by_code.setdefault(m.group(2), {"amended": set(), "repealed": set()})
        entry[m.group(3)].update(units)
    out = [{"code": code, "amended": sorted(e["amended"], key=_natural), "repealed": sorted(e["repealed"], key=_natural)}
           for code, e in by_code.items()]
    out.sort(key=lambda r: (-(len(r["amended"]) + len(r["repealed"])), r["code"]))
    return out


def describe_references(refs: List[Dict[str, object]]) -> str:
    """Plain lines for the prompt: 'Education Code: amends Section 12.104; repeals Section 12.115'."""
    lines = []
    for r in refs:
        parts = []
        if r["amended"]:
            parts.append("amends " + ", ".join(r["amended"]))
        if r["repealed"]:
            parts.append("repeals " + ", ".join(r["repealed"]))
        lines.append(f"- {r['code']}: {'; '.join(parts)}")
    return "\n".join(lines)
