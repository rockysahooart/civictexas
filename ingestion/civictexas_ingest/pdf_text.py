"""Extract bill text from an official Texas Legislative Council PDF.

Used only when the official HTML for a version is a placeholder ("This version
is not currently available… please see the PDF"). The output uses the same
amendment markers as text.html_to_text:

    {+added text+}    [-removed text-]

How TLC bill PDFs are built (checked against 90R files, December 2026):

* Every glyph is a real character in a monospaced Courier face, so text can be
  read without OCR. Spaces are not glyphs: they are gaps between characters.
* Fixed-width spaces (after "SECTION", "Sec.", "By:", "H.B.") are drawn as the
  letter "A" in a run separated from its neighbours by less than one character
  width. A real standalone "A" has at least a full space on each side.
* Underlining (text added to law) and strike-through (text removed) are drawn
  as thin horizontal shapes, not as font styles: one below the baseline, one
  through the middle of the line.
* Filed forms overprint fill-in underscores on the author and bill number.
* Line numbers sit in the left margin; the page number is centred at the foot.

Nothing here guesses: if the result doesn't look like bill text, validate()
says so and the caller keeps the PDF as the only readable version.
"""
from __future__ import annotations

import io
import re
from dataclasses import dataclass
from typing import Iterable, List, Optional, Tuple

ADD_OPEN, ADD_CLOSE = "{+", "+}"
DEL_OPEN, DEL_CLOSE = "[-", "-]"

_DRAFT_CODE = re.compile(r"^\d{2}[RS]\d*\S*[A-Z]{2,4}-[A-Z]$")
_HEADER = re.compile(r"^[HS]\.\s?[A-Z](\.\s?[A-Z])?\.\s*No\.\s*\d+$")

# Characters left of this x (points) are line numbers.
TEXT_LEFT = 66.0


@dataclass
class _Char:
    text: str
    x0: float
    x1: float
    y0: float
    y1: float
    mark: str = ""  # "", "add" or "del"


def _walk_chars(obj) -> Iterable:
    from pdfminer.layout import LTChar

    if isinstance(obj, LTChar):
        yield obj
    elif hasattr(obj, "__iter__"):
        for child in obj:
            yield from _walk_chars(child)


def _rules(page) -> List[Tuple[float, float, float]]:
    """Thin horizontal shapes on a page as (x0, x1, y)."""
    from pdfminer.layout import LTCurve

    out = []
    for el in page:
        if isinstance(el, LTCurve) and (el.y1 - el.y0) <= 2.0 and (el.x1 - el.x0) > 2.0:
            out.append((el.x0, el.x1, (el.y0 + el.y1) / 2))
    return out


def _mark_chars(chars: List[_Char], rules: List[Tuple[float, float, float]]) -> None:
    for c in chars:
        cx = (c.x0 + c.x1) / 2
        height = c.y1 - c.y0
        for x0, x1, y in rules:
            if not (x0 - 0.5 <= cx <= x1 + 0.5):
                continue
            if c.y0 - 3.0 <= y <= c.y0 + 0.35 * height:
                c.mark = "add"
            elif c.y0 + 0.35 * height < y < c.y1 - 0.15 * height:
                c.mark = "del"


def _drop_spacing_glyphs(line: List[_Char], char_w: float) -> List[_Char]:
    """Remove runs of 'A' that TLC uses as fixed spaces (see module docstring)."""
    out: List[_Char] = []
    i = 0
    while i < len(line):
        c = line[i]
        if c.text == "A" and i > 0:
            j = i
            while j + 1 < len(line) and line[j + 1].text == "A" and line[j + 1].x0 - line[j].x1 < 0.5:
                j += 1
            gap_before = c.x0 - line[i - 1].x1
            gap_after = (line[j + 1].x0 - line[j].x1) if j + 1 < len(line) else char_w
            if gap_before > 0.5 and gap_after > 0.5:
                if gap_after < char_w * 0.9:
                    # Spacing glyphs are followed by a short gap: drop the run.
                    i = j + 1
                    continue
                if j > i:
                    # Spacing glyphs, then a real word "A" followed by a full space.
                    out.append(line[j])
                    i = j + 1
                    continue
        out.append(c)
        i += 1
    return out


def _drop_overprinted_underscores(line: List[_Char]) -> List[_Char]:
    """Filed forms print fill-in blanks ("_") under the author and number; drop
    underscores that overlap a letter. Free-standing blanks are kept."""
    letters = [c for c in line if c.text != "_"]
    def covered(u: _Char) -> bool:
        return any(min(u.x1, c.x1) - max(u.x0, c.x0) > 0.5 * (u.x1 - u.x0) for c in letters)
    return [c for c in line if c.text != "_" or not covered(c)]


def _line_text(line: List[_Char], char_w: float) -> str:
    parts: List[str] = []
    mark = ""
    prev: Optional[_Char] = None
    for c in line:
        if prev is not None and c.x0 - prev.x1 > char_w * 0.25:
            # A space belongs inside a marker only if both neighbours share it.
            if mark and c.mark != mark:
                parts.append(ADD_CLOSE if mark == "add" else DEL_CLOSE)
                mark = ""
            parts.append(" ")
        if c.mark != mark:
            if mark:
                parts.append(ADD_CLOSE if mark == "add" else DEL_CLOSE)
            if c.mark:
                parts.append(ADD_OPEN if c.mark == "add" else DEL_OPEN)
            mark = c.mark
        parts.append(c.text)
        prev = c
    if mark:
        parts.append(ADD_CLOSE if mark == "add" else DEL_CLOSE)
    return "".join(parts)


def pdf_to_text(data: bytes) -> str:
    """Bill text with amendment markers, one printed line per line."""
    from pdfminer.high_level import extract_pages
    from pdfminer.layout import LAParams

    lines_out: List[str] = []
    for page_no, page in enumerate(extract_pages(io.BytesIO(data), laparams=LAParams())):
        raw = list(_walk_chars(page))
        if not raw:
            continue
        chars = [_Char(c.get_text(), c.x0, c.x1, c.y0, c.y1) for c in raw if c.get_text().strip()]
        _mark_chars(chars, _rules(page))
        widths = sorted(c.x1 - c.x0 for c in chars)
        char_w = widths[len(widths) // 2] if widths else 6.0
        rows: dict = {}
        for c in chars:
            rows.setdefault(round(c.y0 / 2), []).append(c)
        lowest = set(sorted(rows)[:3])
        top = max(rows) if rows else None
        for key in sorted(rows, reverse=True):
            line = sorted(rows[key], key=lambda c: c.x0)
            line = [c for c in line if c.x0 >= TEXT_LEFT]
            if not line:
                continue
            text_only = "".join(c.text for c in line)
            # Page number: digits alone near the foot of the page.
            if key in lowest and text_only.isdigit():
                continue
            # Drafting code printed at the foot of the last page ("90R487 RAL-D").
            if key in lowest and _DRAFT_CODE.match(text_only):
                continue
            line = _drop_overprinted_underscores(line)
            line = _drop_spacing_glyphs(line, char_w)
            text_line = _line_text(line, char_w)
            # Running header ("H.B. No. 1365") on continuation pages.
            if page_no > 0 and key == top and _HEADER.match(text_line):
                continue
            lines_out.append(text_line)
    # Filed-form header ("By: Curry  H.B. No. 1344") above "A BILL TO BE ENTITLED":
    # drop fill-in blanks and the spacing they leave behind.
    for i, line in enumerate(lines_out[:6]):
        if re.match(r"A (BILL|JOINT RESOLUTION|RESOLUTION|CONCURRENT RESOLUTION)\b", line):
            break
        line = line.replace("_", "")
        line = re.sub(r"^By:\s*(?:A{1,2}\s+)?", "By: ", line)
        line = re.sub(r"\b([HS])\s*\.\s*([A-Z])\s*\.(?:\s*([A-Z])\s*\.)?",
                      lambda m: ".".join(g for g in m.groups() if g) + ".", line)
        line = re.sub(r"No\.\s*(?:A\s+)?(\d)", r"No. \1", line)
        lines_out[i] = re.sub(r"\s+", " ", line).strip()
    text = "\n".join(lines_out)
    # Join markers split only by a line break, as the HTML converter does for tags.
    text = text.replace(ADD_CLOSE + "\n" + ADD_OPEN, "\n").replace(DEL_CLOSE + "\n" + DEL_OPEN, "\n")
    text = text.replace(ADD_CLOSE + ADD_OPEN, "").replace(DEL_CLOSE + DEL_OPEN, "")
    text = re.sub(r"[ \t]+", " ", text)
    # The apostrophe glyph sits slightly apart in TLC's font ("driver ’s").
    text = re.sub(r"(\w) ([’'])(?=\w)", r"\1\2", text)
    # TLC's HTML uses straight quotes; match it so both sources read the same.
    text = text.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    return re.sub(r"\n{3,}", "\n\n", text).strip()


_RESOLUTION_TYPES = {"HR", "SR", "HCR", "SCR", "HJR", "SJR"}


def validate(text: str, bill_type: str, bill_number: int) -> Optional[str]:
    """None if the text looks like the bill it claims to be, else the reason it doesn't."""
    plain = text.replace(ADD_OPEN, "").replace(ADD_CLOSE, "").replace(DEL_OPEN, "").replace(DEL_CLOSE, "")
    if len(plain) < 200:
        return "too short to be bill text"
    letters = sum(ch.isalpha() for ch in plain)
    if letters / max(len(plain), 1) < 0.6:
        return "mostly non-letter characters"
    words = re.findall(r"[A-Za-z]{2,}", plain)
    if len(words) < 30 or sum(len(w) for w in words) / len(words) < 3:
        return "doesn't read as words"
    label = ".".join(bill_type) + "."  # HB -> H.B.
    if not re.search(re.escape(label) + r"\s*No\.\s*" + str(bill_number) + r"\b", plain):
        return f"doesn't name {label} No. {bill_number}"
    enacting = "BE IT ENACTED" in plain or (bill_type in _RESOLUTION_TYPES and "RESOLVED" in plain)
    if not enacting:
        return "no enacting or resolving clause"
    return None
