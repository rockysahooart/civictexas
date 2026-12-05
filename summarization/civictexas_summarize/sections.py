"""Split official bill text into citable sections.

Texas bills are organized into numbered SECTIONs ("SECTION 1.", "SECTION 2.").
Inside a SECTION, sections of a code being added or amended appear as
"Sec. 32.351." Both levels are citable.
"""
import re
from typing import Dict, List

_SECTION = re.compile(r"^\s*SECTION\s+(\d+[A-Z]?)\.", re.M)
_CODE_SEC = re.compile(r"(?:^|\{\+|\[-|\s)Sec\.\s+(\d+[A-Z]?\.\d+[A-Za-z0-9]*)\.", re.M)
_MARKERS = re.compile(r"\{\+|\+\}|\[-|-\]")


_ADDED = re.compile(r"\{\+(.*?)\+\}", re.S)
_REMOVED = re.compile(r"\[-(.*?)-\]", re.S)
_BRACKETED_REMOVAL = re.compile(r"\[(\[-.*?-\])\]", re.S)
# Text read from a PDF can keep deleted wording as plain brackets ("Texas [Legislative] Redistricting") when
# the strike-through isn't detected. Texas bills use brackets only for deletions, so this is one more reading.
_PLAIN_BRACKETS = re.compile(r"\[[^\[\]{}]{1,200}\]")


def views(text: str) -> List[str]:
    """Normalized readings of a passage, for quote matching:
    as amended (added text kept, removed text dropped), current law (the
    reverse), and the raw text with both."""
    # TLC prints deleted wording inside literal brackets, so text reads "[[-an-]]": treat the brackets as part
    # of the deletion, or the amended reading keeps a stray "[]".
    text = _BRACKETED_REMOVAL.sub(r"\1", text)
    amended = _REMOVED.sub("", _ADDED.sub(r"\1", text))
    current = _ADDED.sub("", _REMOVED.sub(r"\1", text))
    readings = [normalize(amended), normalize(current), normalize(text)]
    if _PLAIN_BRACKETS.search(amended):
        readings.append(normalize(_PLAIN_BRACKETS.sub("", amended)))
        readings.append(normalize(_PLAIN_BRACKETS.sub(lambda m: m.group(0)[1:-1], current)))
    return readings


# Page furniture that pdf_text leaves in text read from a TLC PDF: fixed-width spaces drawn as "A" runs, the
# version stamp printed on each page, and the filed-form header. Only whole lines that match exactly are removed.
_PDF_ARTIFACT_LINE = re.compile(
    r"^\s*(?:(?:A\s*)*A|As (?:Introduced|Received|Filed|Engrossed|Enrolled|Passed|Substituted)"
    r"|By: A \.[A-Z.]+ NAo\. A)\s*$", re.M)


def clean_pdf_text(text: str) -> str:
    """Remove page furniture from text read from an official PDF, so quotes that cross a page still match."""
    return re.sub(r"\n{2,}", "\n", _PDF_ARTIFACT_LINE.sub("", text)).strip()


def normalize(text: str) -> str:
    """Strip amendment markers, unify quotes and collapse whitespace for matching."""
    text = _MARKERS.sub("", text)
    text = text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    text = re.sub(r"\s+", " ", text)
    # Dropping a deletion leaves "enrollment , which": no space before punctuation in any reading.
    return re.sub(r" ([,.;:)])", r"\1", text).strip().lower()


def split_sections(text: str) -> Dict[str, str]:
    """Return {'SECTION 1': text, 'Sec. 32.351': text, ...}.

    'Sec.' entries run from their heading to the next 'Sec.' or SECTION.
    """
    sections: Dict[str, str] = {}
    starts = [(m.start(), f"SECTION {m.group(1)}") for m in _SECTION.finditer(text)]
    # The official caption is printed before SECTION 1 ("A BILL TO BE ENTITLED AN ACT relating to ...").
    if starts and re.search(r"\brelating to\b", text[:starts[0][0]], re.I):
        sections["Caption"] = text[:starts[0][0]]
    for i, (start, name) in enumerate(starts):
        end = starts[i + 1][0] if i + 1 < len(starts) else len(text)
        sections[name] = text[start:end]
    code_starts = sorted([(m.start(), f"Sec. {m.group(1)}") for m in _CODE_SEC.finditer(text)] + starts)
    for i, (start, name) in enumerate(code_starts):
        if not name.startswith("Sec."):
            continue
        end = code_starts[i + 1][0] if i + 1 < len(code_starts) else len(text)
        sections.setdefault(name, text[start:end])
    return sections


def canonical_section(name: str) -> str:
    """'section 1' / 'SECTION 1.' / 'Sec 32.351' -> canonical key."""
    name = name.strip().rstrip(".")
    if re.fullmatch(r"(?:official\s+)?caption|preamble|title", name, re.I):
        return "Caption"
    # A subsection or subdivision label after a code section ("Sec. 2306.1151(a)(1)") cites that section.
    name = re.sub(r"^((?:sec\.?|§)\s*\d+[a-z]?\.\d+[a-z0-9]*)\s*(?:\([a-z0-9-]+\))+$", r"\1", name, flags=re.I)
    # A subsection label after a bill SECTION ("SECTION 1(b)(2)") cites that SECTION.
    name = re.sub(r"^(section\s+\d+[a-z]?)\s*(?:\([a-z0-9-]+\))+$", r"\1", name, flags=re.I)
    m = re.match(r"^section\s+(\d+[a-z]?)$", name, re.I)
    if m:
        return f"SECTION {m.group(1).upper()}"
    m = re.match(r"^(?:sec\.?|§)\s*(\d+[a-z]?\.\d+[a-z0-9]*)$", name, re.I)
    if m:
        return f"Sec. {m.group(1)}"
    # Combined forms name the code section inside a longer label: "SECTION 1 (Sec. 5.0155(b))" or
    # "Sec. 320.002, Labor Code (SECTION 1)". Cite the code section, the narrower of the two.
    m = re.search(r"(?:\bsec\.?|§)\s*(\d+[a-z]?\.\d+[a-z0-9]*)", name, re.I)
    if m:
        return f"Sec. {m.group(1)}"
    return name
