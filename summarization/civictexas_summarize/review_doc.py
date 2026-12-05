"""A readable document of summaries awaiting review: each statement next to the quotes it relies on."""
from typing import List

import psycopg

_SECTIONS = [("key_provisions", "What it would do"), ("changes_to_existing_law", "How it would change current law"),
             ("exceptions_and_conditions", "Exceptions and conditions"), ("effective_dates", "When it would take effect")]


def _statement(s: dict) -> List[str]:
    lines = [f"- {s['text']}"]
    for c in s.get("citations", []):
        lines.append(f"  - *{c['section']}*: \"{c['quote']}\"")
    return lines


def export_pending(conn: psycopg.Connection, path: str) -> int:
    rows = conn.execute(
        """
        select s.id, b.session_id, b.identifier, b.caption, b.status, v.version_code, d.source_url, s.content,
               s.validation, s.model_id, s.generated_at,
               (select min(a.action_date) from bill_actions a where a.bill_id = b.id and a.description ilike 'Filed%%')
        from ai_summaries s join bills b on b.id = s.bill_id join bill_versions v on v.id = s.bill_version_id
        join source_documents d on d.id = s.source_document_id
        where s.review_status = 'pending_review' and d.is_current
        order by 12 desc, b.session_id desc, b.bill_type, b.bill_number desc
        """).fetchall()
    out = ["# Summaries awaiting publication approval", "",
           "Each was generated from the current official text, and every quote below was matched against that text "
           "by software. Approve or reject with `python -m civictexas_summarize review <id> --approve|--reject "
           "--notes \"...\"`.", ""]
    for (sid, session, ident, caption, status, version, url, c, val, model, generated, filed) in rows:
        gen = val.get("generation") or {}
        if val.get("revalidated_from"):
            orig = conn.execute("select validation->'generation' from ai_summaries where id = %s",
                                (val["revalidated_from"],)).fetchone()
            gen = (orig[0] if orig else None) or {}
        out += [f"## {ident} ({session}) — {caption}", "",
                f"Filed {filed} · status `{status}` · version {version} · [official text]({url})  ",
                f"Summary id `{sid}` · {model} · {generated:%Y-%m-%d %H:%M} UTC · "
                f"{gen.get('input_tokens', '?')} in / {gen.get('output_tokens', '?')} out · ${gen.get('cost_usd', 0):.4f}  ",
                f"Automated checks: {'passed' if val.get('passed') else 'FAILED'}, "
                f"{val.get('citations_checked', 0)} quotes verified"]
        for issue in val.get("issues", []):
            out.append(f"  - {issue['severity']}: {issue['code']} ({issue['where']}): {issue['message']}")
        out += ["", "### What does it mean?", ""] + _statement(c["overview"])
        for key, title in _SECTIONS:
            if c.get(key):
                out += ["", f"**{title}**", ""]
                for s in c[key]:
                    out += _statement(s)
        if c.get("fiscal_information"):
            out += ["", "**Cost, from the official fiscal note**", ""] + _statement(c["fiscal_information"])
        if c.get("affected_groups"):
            out += ["", "### How could it affect you?", ""]
            for g in c["affected_groups"]:
                basis = "stated in the bill" if g["basis"] == "stated" else "inferred"
                out += _statement({"text": f"**{g['group']}** ({basis}): {g['effect']}", "citations": g["citations"]})
        if c.get("population_impacts"):
            out += ["", "**Groups it could apply to (directory filters)**", ""]
            for i in c["population_impacts"]:
                cond = f" Condition: {i['condition']}." if i.get("condition") else ""
                out += _statement({"text": f"**{i['population']}** — {i['applicability']}: {i['explanation']}{cond}",
                                   "citations": i["citations"]})
        if val.get("reading_grade"):
            out += ["", f"Reading level (Flesch-Kincaid, overview and provisions): grade {val['reading_grade']}"]
        if c.get("uncertainties"):
            out += ["", "**What this explanation can't tell you**", ""] + [f"- {u}" for u in c["uncertainties"]]
        out += ["", "---", ""]
    with open(path, "w") as f:
        f.write("\n".join(out))
    return len(rows)
