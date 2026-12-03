"""Retrieve bill text, falling back to the official PDF when the HTML is a placeholder.

The Texas Legislative Council sometimes publishes an HTML file that only says
the version isn't available yet ("This version is not currently available…
please see the PDF"). That file is not bill text. For those versions:

1. The placeholder HTML is kept as a snapshot (it is what was published) but
   only when nothing better is stored for that version.
2. The official PDF is fetched from the same FTP server and its text extracted
   (pdf_text.py). If the result passes validation it becomes the current
   snapshot, with the PDF as its source.
3. Every sync retries the HTML for versions whose current text is a placeholder
   or PDF-derived. When real HTML appears it supersedes both.

Nothing is deleted: earlier snapshots stay with is_current = false.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from typing import List, Optional

import psycopg

from . import db
from .models import DocumentRef
from .pdf_text import pdf_to_text, validate
from .text import decode_html, html_to_text, sha256

log = logging.getLogger(__name__)

# Wording of TLC placeholder files seen in 90R (December 2026). Matched only on
# short documents, so a bill that quotes the phrase is never mistaken for one.
PLACEHOLDER_PATTERNS = [
    re.compile(r"this version is not currently available", re.I),
    re.compile(r"html and word versions of this bill are not available", re.I),
    re.compile(r"please see the pdf for the content of this bill", re.I),
]
PLACEHOLDER_MAX_CHARS = 1000

# SQL equivalent, for finding stored placeholders. %% because it is used in parameterized queries.
PLACEHOLDER_SQL = (
    "(length(d.plain_text) < 1000 and (d.plain_text ilike '%%this version is not currently available%%' "
    "or d.plain_text ilike '%%html and word versions of this bill are not available%%' "
    "or d.plain_text ilike '%%please see the pdf for the content of this bill%%'))"
)


def is_placeholder(plain_text: str) -> bool:
    return len(plain_text) < PLACEHOLDER_MAX_CHARS and any(p.search(plain_text) for p in PLACEHOLDER_PATTERNS)


def pdf_source_url(html_source_url: str) -> str:
    """FTP PDF for an FTP HTML bill text URL: .../billtext/HTML/... -> .../billtext/pdf/....pdf"""
    url = re.sub(r"/billtext/html/", "/billtext/pdf/", html_source_url, flags=re.I)
    return re.sub(r"\.html?$", ".pdf", url, flags=re.I)


def html_source_url(pdf_url: str) -> str:
    url = re.sub(r"/billtext/pdf/", "/billtext/HTML/", pdf_url, flags=re.I)
    return re.sub(r"\.pdf$", ".HTM", url, flags=re.I)


@dataclass
class Outcome:
    stored: int = 0  # new snapshots
    recovered: bool = False  # current text is now real text (HTML or validated PDF)
    state: str = "html"  # html | pdf | placeholder
    note: Optional[str] = None


def _current(conn, bill_id, doc: DocumentRef):
    return conn.execute(
        "select id, content_hash, source_url, plain_text from source_documents "
        "where bill_id = %s and doc_type = %s and version_code = %s and is_current",
        (bill_id, doc.doc_type, doc.version_code)).fetchone()


def store_bill_text(conn: psycopg.Connection, provider, bill_id, bill_type: str, bill_number: int,
                    doc: DocumentRef, max_bytes: int) -> Outcome:
    """Fetch one bill text version and store the best available text. Doesn't commit."""
    out = Outcome()
    raw = provider.fetch_document(doc.source_html_url)
    if len(raw) > max_bytes:
        raise ValueError(f"skipped: {len(raw)} bytes exceeds limit")
    html = decode_html(raw)
    plain = html_to_text(html)
    if not is_placeholder(plain):
        if db.store_document(conn, bill_id, doc, raw, provider.source_id):
            out.stored += 1
        out.recovered = True
        return out

    current = _current(conn, bill_id, doc)
    if current is None:
        # Keep a record that the version exists, even if only as a placeholder.
        db.store_document(conn, bill_id, doc, raw, provider.source_id)
        out.stored += 1
        current = _current(conn, bill_id, doc)

    pdf_url = pdf_source_url(doc.source_html_url)
    try:
        pdf = provider.fetch_document(pdf_url)
    except Exception as error:  # noqa: BLE001 - recorded and retried next run
        out.state, out.note = "placeholder", f"PDF not retrieved: {error}"
        return out
    if len(pdf) > max_bytes:
        out.state, out.note = "placeholder", f"PDF skipped: {len(pdf)} bytes exceeds limit"
        return out
    if current and current[1] == sha256(pdf):
        out.state, out.recovered = "pdf", True  # already stored from this PDF
        return out
    try:
        text = pdf_to_text(pdf)
    except Exception as error:  # noqa: BLE001 - a damaged or unusual PDF; the PDF link still works
        out.state, out.note = "placeholder", f"PDF not readable: {type(error).__name__}"
        return out
    problem = validate(text, bill_type, bill_number)
    if problem:
        out.state, out.note = "placeholder", f"PDF text not usable: {problem}"
        return out
    pdf_doc = DocumentRef(doc.doc_type, doc.version_code, doc.description, doc.ordinal, pdf_url,
                          doc.official_pdf_url, doc.official_pdf_url)
    if db.store_document(conn, bill_id, pdf_doc, pdf, provider.source_id, content=text, plain_text=text):
        out.stored += 1
    out.state, out.recovered = "pdf", True
    return out


@dataclass
class RecoveryResult:
    checked: int = 0
    recovered_html: int = 0
    recovered_pdf: int = 0
    still_placeholder: int = 0
    errors: Optional[List[dict]] = None


def recover_documents(conn: psycopg.Connection, provider, session_id: Optional[str], max_bytes: int,
                      limit: int = 500, dry_run: bool = False) -> RecoveryResult:
    """Retry bill text versions whose current text is a placeholder or PDF-derived."""
    result = RecoveryResult(errors=[])
    rows = conn.execute(
        f"""
        select d.bill_id, b.bill_type, b.bill_number, d.version_code, d.source_url, v.description, v.ordinal,
               v.html_url, v.pdf_url, {PLACEHOLDER_SQL} as placeholder
        from source_documents d
        join bills b on b.id = d.bill_id
        join bill_versions v on v.bill_id = d.bill_id and v.version_code = d.version_code
        where d.is_current and d.doc_type = 'bill_text'
          and (%(session)s::text is null or b.session_id = %(session)s)
          and ({PLACEHOLDER_SQL} or d.source_url ilike '%%.pdf')
        order by b.session_id, b.bill_type, b.bill_number, v.ordinal
        limit %(limit)s
        """, {"session": session_id, "limit": limit}).fetchall()
    for bill_id, bill_type, number, version, source_url, description, ordinal, html_url, pdf_url, _ in rows:
        result.checked += 1
        src = html_source_url(source_url) if source_url.lower().endswith(".pdf") else source_url
        doc = DocumentRef("bill_text", version, description, ordinal, src, html_url, pdf_url)
        label = f"{bill_type} {number} {version}"
        try:
            outcome = store_bill_text(conn, provider, bill_id, bill_type, number, doc, max_bytes)
            if dry_run:
                conn.rollback()
            else:
                conn.commit()
        except Exception as error:  # noqa: BLE001
            conn.rollback()
            result.errors.append({"document": label, "error": str(error)})
            continue
        if outcome.state == "html":
            result.recovered_html += 1
        elif outcome.state == "pdf":
            result.recovered_pdf += 1
        else:
            result.still_placeholder += 1
            result.errors.append({"document": label, "error": outcome.note})
        log.info("%s: %s%s", label, outcome.state, f" ({outcome.note})" if outcome.note else "")
    return result
