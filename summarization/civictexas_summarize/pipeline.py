"""Generate, validate and store summaries; record human review decisions.

Lifecycle of a summary (public.ai_summaries.review_status):
  pending_review -> approved   (a person approved it for publication)
  pending_review -> rejected   (automatic validation failed, or a reviewer rejected it)
  approved       -> superseded (the official text changed; done by a database trigger)

Only 'approved' summaries are visible to the public (enforced by RLS).
"""
import json
import re
from dataclasses import dataclass, field
from typing import List, Optional

import psycopg

from .prompt import build_prompt
from .providers import SummaryProvider
from .schema import SchemaError, parse_summary
from .sections import clean_pdf_text
from .statutes import describe_references, statute_references
from .validate import Issue, ValidationResult, validate_summary

# Wording of TLC placeholder HTML (see ingestion/civictexas_ingest/documents.py).
_PLACEHOLDER = re.compile(r"this version is not currently available|html and word versions of this bill are not "
                          r"available|please see the pdf for the content of this bill", re.I)


def is_placeholder(text: str) -> bool:
    return len(text) < 1000 and bool(_PLACEHOLDER.search(text))


STATUS_LABELS_FOR_PROMPT = {
    "signed": "Signed by the Governor (enacted)",
    "became_law_without_signature": "Became law without the Governor's signature (enacted)",
}


@dataclass
class GenerationResult:
    summary_id: Optional[str]
    review_status: str
    validation: ValidationResult
    cost_usd: float = 0.0


class BudgetExceeded(RuntimeError):
    """A call could take total spending past the authorized budget, so it was not made."""


def spent_usd(conn: psycopg.Connection) -> float:
    """Total recorded model spending. Every call is stored, including rejected output, so this is the ledger."""
    return float(conn.execute(
        "select coalesce(sum((validation->'generation'->>'cost_usd')::numeric), 0) from ai_summaries").fetchone()[0])


def _load_source(conn: psycopg.Connection, bill_version_id: str):
    row = conn.execute(
        """
        select b.id, b.identifier, s.name, b.status, v.description, d.id, d.content_hash, d.plain_text, b.caption,
               d.source_url,
               exists(select 1 from fiscal_notes f where f.bill_id = b.id and f.version_code = v.version_code
                      and f.source_document_id is not null)
        from bill_versions v
        join bills b on b.id = v.bill_id
        join legislative_sessions s on s.id = b.session_id
        join source_documents d on d.bill_id = v.bill_id and d.doc_type = 'bill_text'
             and d.version_code = v.version_code and d.is_current
        where v.id = %s
        """, (bill_version_id,)).fetchone()
    if not row:
        raise LookupError("no stored official text for this bill version")
    *fields, source_url, has_fiscal = row
    fields = list(fields)
    text = fields[7]
    # Summaries are grounded only in the Legislature's own web text. A placeholder isn't bill text,
    # and text read from a PDF keeps printed line breaks that quote checks weren't designed for.
    if is_placeholder(text):
        raise LookupError("the official text for this version is a placeholder; nothing to summarize")
    from_pdf = source_url.lower().endswith(".pdf")
    if from_pdf:
        # Read from the official PDF (ingestion validated it against the bill). Page furniture is removed so
        # quotes spanning a page break still match; every quote is still checked against this text.
        fields[7] = clean_pdf_text(text)
    return (*fields, has_fiscal, from_pdf)


def prepare_prompt(conn: psycopg.Connection, bill_version_id: str):
    """Load the official sources for a version and build its prompt. Makes no model call."""
    (bill_id, identifier, session_name, status, version_desc, doc_id, content_hash, text, caption,
     has_fiscal, from_pdf) = _load_source(conn, bill_version_id)
    fiscal_text = ""
    if has_fiscal:
        fiscal_text = conn.execute(
            "select d.plain_text from fiscal_notes f join source_documents d on d.id = f.source_document_id "
            "join bill_versions v on v.bill_id = f.bill_id and v.version_code = f.version_code where v.id = %s",
            (bill_version_id,)).fetchone()[0]
    status_label = STATUS_LABELS_FOR_PROMPT.get(status, f"{status.replace('_', ' ')} (not enacted)")
    prompt = build_prompt(identifier, session_name, version_desc, status_label, text, fiscal_text, caption or "",
                          describe_references(statute_references(text)), from_pdf=from_pdf)
    return prompt, (bill_id, status, doc_id, content_hash, text, has_fiscal, from_pdf)


def generate_summary(conn: psycopg.Connection, bill_version_id: str, provider: SummaryProvider,
                     budget_usd: Optional[float] = None) -> GenerationResult:
    prompt, (bill_id, status, doc_id, content_hash, text, has_fiscal, from_pdf) = prepare_prompt(conn, bill_version_id)
    if budget_usd is not None:
        spent = spent_usd(conn)
        worst = provider.worst_case_cost(prompt)
        if spent + worst > budget_usd:
            raise BudgetExceeded(f"spent ${spent:.4f}; this call could cost up to ${worst:.4f}, "
                                 f"which could exceed the ${budget_usd:.2f} budget")

    raw = provider.generate(prompt)
    usage = provider.last_usage
    try:
        summary = parse_summary(json.loads(raw))
        validation = validate_summary(summary, text, status, has_fiscal_note=has_fiscal)
        content = summary.to_json()
    except (json.JSONDecodeError, SchemaError) as error:
        validation = ValidationResult()
        validation.issues.append(Issue("invalid_output", str(error), "output"))
        content = {"raw_output": raw[:20000]}
    if from_pdf:
        validation.issues.append(Issue("source_pdf", "the official text was read from the PDF; check amendment markers "
                                       "(added and removed wording) against the PDF before approving", "source",
                                       "warning"))
    if usage is not None and usage.stop_reason not in ("", "end_turn"):
        validation.issues.append(Issue("incomplete_output", f"the model stopped early ({usage.stop_reason})", "output"))
    validation_json = validation.to_json()
    if usage is not None:
        validation_json["generation"] = usage.to_json()

    review_status = "pending_review" if validation.passed else "rejected"
    summary_id = conn.execute(
        """
        insert into ai_summaries (bill_id, bill_version_id, source_document_id, source_content_hash, provider,
                                  model_id, prompt_version, content, validation, review_status, review_notes)
        values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s, %s)
        returning id
        """,
        (bill_id, bill_version_id, doc_id, content_hash, provider.name, provider.model_id, prompt.prompt_version,
         json.dumps(content), json.dumps(validation_json), review_status,
         None if validation.passed else "Rejected automatically: failed validation")).fetchone()[0]
    conn.commit()
    return GenerationResult(str(summary_id), review_status, validation, usage.cost_usd if usage else 0.0)


# The directory's default order (web/src/lib/bills.ts, searchBills with sort "filed"): official filing date,
# newest first; ties by session (newest first), measure type, then bill number (highest, i.e. latest filed, first).
DIRECTORY_ORDER_SQL = """
    select b.id, b.session_id, b.identifier, f.filed_date
    from bills b
    join lateral (select min(a.action_date) as filed_date from bill_actions a
                  where a.bill_id = b.id and a.description ilike 'Filed%%') f on true
    order by f.filed_date desc nulls last, b.session_id desc,
             array_position(array['HB','SB','HJR','SJR','HCR','SCR','HR','SR'], b.bill_type), b.bill_number desc
    limit %s offset %s
"""


@dataclass
class PlannedBill:
    bill_id: str
    session_id: str
    identifier: str
    filed_date: object
    bill_version_id: Optional[str] = None
    skip_reason: Optional[str] = None
    notes: List[str] = field(default_factory=list)


RESOLUTION_TYPES = {"HR", "SR", "HCR", "SCR"}


def directory_page(conn: psycopg.Connection, page: int = 1, page_size: int = 10) -> List[PlannedBill]:
    """The bills on one page of the public directory, each with its latest version and whether it can be summarized."""
    planned = []
    for bill_id, session_id, identifier, filed in conn.execute(DIRECTORY_ORDER_SQL, (page_size, (page - 1) * page_size)):
        item = PlannedBill(str(bill_id), session_id, identifier, filed)
        version = conn.execute("select id from bill_versions where bill_id = %s order by ordinal desc limit 1",
                               (bill_id,)).fetchone()
        if identifier.split()[0] in RESOLUTION_TYPES:
            # Simple and concurrent resolutions are organized in WHEREAS/RESOLVED clauses, not SECTIONs, so the
            # citation checks can't verify them yet (90R HCR 22 was rejected for this). Skip them: no paid call.
            item.skip_reason = "resolution: citation checks support SECTIONs only"
        elif not version:
            item.skip_reason = "no published text version"
        else:
            item.bill_version_id = str(version[0])
            existing = conn.execute(
                """
                select s.review_status from ai_summaries s join source_documents d on d.id = s.source_document_id
                where s.bill_version_id = %s and d.is_current
                  and s.review_status in ('pending_review', 'approved')
                """, (item.bill_version_id,)).fetchone()
            if existing:
                item.skip_reason = f"already summarized ({existing[0]})"
            else:
                try:
                    _load_source(conn, item.bill_version_id)
                except LookupError as error:
                    item.skip_reason = str(error)
        planned.append(item)
    return planned


def record_review(conn: psycopg.Connection, summary_id: str, decision: str, reviewer_id: Optional[str],
                  notes: str) -> None:
    """Record a human decision. Approving requires the summary to still match current text."""
    if decision not in ("approved", "rejected"):
        raise ValueError("decision must be 'approved' or 'rejected'")
    row = conn.execute(
        """
        select s.review_status, s.validation->>'passed', d.is_current
        from ai_summaries s join source_documents d on d.id = s.source_document_id where s.id = %s
        """, (summary_id,)).fetchone()
    if not row:
        raise LookupError("summary not found")
    status, passed, is_current = row
    if status != "pending_review":
        raise ValueError(f"summary is {status}, not pending review")
    if decision == "approved" and (passed != "true" or not is_current):
        raise ValueError("only summaries that passed validation and match the current official text can be approved")
    if decision == "approved":
        # Only one approved summary per version; the newest approval wins.
        conn.execute(
            "update ai_summaries set review_status = 'superseded' where bill_version_id = "
            "(select bill_version_id from ai_summaries where id = %s) and review_status = 'approved'", (summary_id,))
    conn.execute(
        "update ai_summaries set review_status = %s, reviewed_by = %s, reviewed_at = now(), review_notes = %s "
        "where id = %s", (decision, reviewer_id, notes, summary_id))
    conn.commit()


def pending_reviews(conn: psycopg.Connection) -> List[tuple]:
    return conn.execute(
        """
        select s.id, b.session_id, b.identifier, v.description, s.model_id, s.generated_at
        from ai_summaries s join bills b on b.id = s.bill_id join bill_versions v on v.id = s.bill_version_id
        where s.review_status = 'pending_review' order by s.generated_at
        """).fetchall()


def revalidate_summary(conn: psycopg.Connection, summary_id: str) -> GenerationResult:
    """Re-run the automated checks on a stored summary after a validator fix, without calling the model.

    The original row is left untouched (its generation cost stays recorded there). If the content now passes, a
    new row with the same content is stored for review, linked to the original; it records no new spending.
    """
    row = conn.execute(
        "select bill_version_id, content, provider, model_id, prompt_version, review_status from ai_summaries "
        "where id = %s", (summary_id,)).fetchone()
    if not row:
        raise LookupError("summary not found")
    bill_version_id, content, provider_name, model_id, prompt_version, status = row
    if status != "rejected":
        raise ValueError(f"summary is {status}; only rejected summaries are revalidated")
    if "raw_output" in content:
        raise ValueError("this summary's output was not valid JSON; it must be regenerated")
    (bill_id, _, _, status_code, _, doc_id, content_hash, text, _, has_fiscal,
     from_pdf) = _load_source(conn, str(bill_version_id))
    summary = parse_summary(content)
    validation = validate_summary(summary, text, status_code, has_fiscal_note=has_fiscal)
    if from_pdf:
        validation.issues.append(Issue("source_pdf", "the official text was read from the PDF; check amendment markers "
                                       "(added and removed wording) against the PDF before approving", "source",
                                       "warning"))
    validation_json = validation.to_json()
    validation_json["revalidated_from"] = str(summary_id)
    if not validation.passed:
        return GenerationResult(None, "rejected", validation)
    new_id = conn.execute(
        """
        insert into ai_summaries (bill_id, bill_version_id, source_document_id, source_content_hash, provider,
                                  model_id, prompt_version, content, validation, review_status, review_notes)
        values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, 'pending_review', %s)
        returning id
        """,
        (bill_id, bill_version_id, doc_id, content_hash, provider_name, model_id, prompt_version,
         json.dumps(summary.to_json()), json.dumps(validation_json),
         f"Revalidated after a validator fix; generated as {summary_id}")).fetchone()[0]
    conn.commit()
    return GenerationResult(str(new_id), "pending_review", validation)


def _skeleton(content):
    """The summary with every plain-language string blanked: what a wording revision may not change."""
    from .language import plain_strings
    paths = {p for p, _ in plain_strings(content)}

    def walk(x, path):
        if isinstance(x, dict):
            return {k: walk(v, f"{path}.{k}" if path else k) for k, v in x.items()}
        if isinstance(x, list):
            return [walk(v, f"{path}[{i}]") for i, v in enumerate(x)]
        return "" if path in paths else x
    return walk(content, "")


def _identity_additions(original: dict, revised: dict) -> List[dict]:
    """New identity classifications appended to a summary's population_impacts, or ValueError if anything else changed.

    The existing entries must stay exactly as they were, and every added entry must classify a sensitive (identity)
    group the summary doesn't already classify. Their citations are verified by validation like any other: each quote
    must be in the bill, and a quote must name the characteristic.
    """
    from .impact import sensitive_ids
    before = original.get("population_impacts") or []
    after = revised.get("population_impacts") or []
    if after[: len(before)] != before:
        raise ValueError("existing classifications may not change")
    added = after[len(before):]
    have = {p["population"] for p in before}
    for p in added:
        if p.get("population") not in sensitive_ids() or p["population"] in have:
            raise ValueError(f"only new identity classifications may be added, not {p.get('population')!r}")
        have.add(p["population"])
    return added


def revise_summary(conn: psycopg.Connection, summary_id: str, revised: dict, notes: str,
                   add_identity: bool = False) -> GenerationResult:
    """Store a wording-only revision of an approved summary for review, without calling the model.

    Used to apply an editorial standard retroactively (docs/editorial-guidelines.md). Only plain-language strings may
    differ: every quote, section, citation, population, applicability and pathway must be identical, so the facts and
    their sources are unchanged. The revision is validated like any summary and enters review as pending; approving
    it supersedes the original (record_review). It records no new spending.

    With add_identity, the revision may also append classifications for identity groups (race and ethnicity, sex,
    gender identity, religion), each citing bill text that names the characteristic: the one reprocessing the front
    page's Identity & community category needs, done without a model call.
    """
    row = conn.execute(
        "select bill_version_id, content, provider, model_id, prompt_version, review_status from ai_summaries "
        "where id = %s", (summary_id,)).fetchone()
    if not row:
        raise LookupError("summary not found")
    bill_version_id, content, provider_name, model_id, prompt_version, status = row
    if status != "approved":
        raise ValueError(f"summary is {status}; only approved summaries are revised")
    compare = revised
    if add_identity:
        # Identity classifications cited from the bill text may be added; nothing else about the analysis changes.
        if not _identity_additions(content, revised):
            raise ValueError("no identity classification was added")
        compare = {k: v for k, v in revised.items() if k != "population_impacts"}
        if "population_impacts" in content:
            compare["population_impacts"] = content["population_impacts"]
    if _skeleton(content) != _skeleton(compare):
        raise ValueError("the revision changes more than wording: quotes, citations and classifications must match")
    (bill_id, _, _, status_code, _, doc_id, content_hash, text, _, has_fiscal,
     from_pdf) = _load_source(conn, str(bill_version_id))
    summary = parse_summary(revised)
    validation = validate_summary(summary, text, status_code, has_fiscal_note=has_fiscal)
    if from_pdf:
        validation.issues.append(Issue("source_pdf", "the official text was read from the PDF; check amendment markers "
                                       "(added and removed wording) against the PDF before approving", "source",
                                       "warning"))
    validation_json = validation.to_json()
    validation_json["revised_from"] = str(summary_id)
    if not validation.passed:
        return GenerationResult(None, "rejected", validation)
    new_id = conn.execute(
        """
        insert into ai_summaries (bill_id, bill_version_id, source_document_id, source_content_hash, provider,
                                  model_id, prompt_version, content, validation, review_status, review_notes)
        values (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, 'pending_review', %s)
        returning id
        """,
        (bill_id, bill_version_id, doc_id, content_hash, provider_name, model_id, prompt_version,
         json.dumps(summary.to_json()), json.dumps(validation_json),
         f"Wording revision of {summary_id}: {notes}")).fetchone()[0]
    conn.commit()
    return GenerationResult(str(new_id), "pending_review", validation)
