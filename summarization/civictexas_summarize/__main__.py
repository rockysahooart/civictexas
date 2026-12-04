"""Summary generation and human review.

    python -m civictexas_summarize generate --session 90R --bill "HB 101" [--version I]
    python -m civictexas_summarize plan [--page 1] [--page-size 10]          # what would be summarized; no API calls
    python -m civictexas_summarize estimate [--page 1] [--page-size 10]      # token counts and cost bounds; free
    python -m civictexas_summarize generate-page --budget 10 [--page 1] [--page-size 10]
    python -m civictexas_summarize spent
    python -m civictexas_summarize revalidate <summary-id>                   # re-check a rejected summary; no API call
    python -m civictexas_summarize export --out review.md                    # pending summaries as a review document
    python -m civictexas_summarize pending
    python -m civictexas_summarize show <summary-id>
    python -m civictexas_summarize review <summary-id> --approve|--reject --notes "..." [--reviewer <profile-uuid>]

Generation needs SUMMARY_PROVIDER=anthropic and SUMMARY_API_KEY (see providers.py). generate-page never
regenerates a bill whose current text already has a pending or approved summary, and stops before any call
that could take total recorded spending past --budget.
"""
import argparse
import json
import os
import sys

import psycopg

from .pipeline import (BudgetExceeded, directory_page, generate_summary, pending_reviews, prepare_prompt,
                       record_review, spent_usd)
from .providers import PRICES_PER_MTOK, NotConfiguredError, get_provider


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="civictexas_summarize")
    sub = parser.add_subparsers(dest="command", required=True)
    g = sub.add_parser("generate")
    g.add_argument("--session", required=True)
    g.add_argument("--bill", required=True, help='e.g. "HB 101"')
    g.add_argument("--version", help="version code (I, H, E, S, F); defaults to the latest")
    g.add_argument("--budget", type=float, required=True, help="maximum total spending, US dollars")
    for name in ("plan", "estimate", "generate-page"):
        p = sub.add_parser(name)
        p.add_argument("--page", type=int, default=1)
        p.add_argument("--page-size", type=int, default=10)
        if name == "generate-page":
            p.add_argument("--budget", type=float, required=True, help="maximum total spending, US dollars")
    sub.add_parser("spent")
    rv = sub.add_parser("revalidate")
    rv.add_argument("summary_id")
    e = sub.add_parser("export")
    e.add_argument("--out", required=True, help="markdown file to write (keep it out of the public repository)")
    sub.add_parser("pending")
    s = sub.add_parser("show")
    s.add_argument("summary_id")
    r = sub.add_parser("review")
    r.add_argument("summary_id")
    decision = r.add_mutually_exclusive_group(required=True)
    decision.add_argument("--approve", action="store_true")
    decision.add_argument("--reject", action="store_true")
    r.add_argument("--notes", required=True, help="what you checked, or why you rejected it")
    r.add_argument("--reviewer", help="reviewer's profile id (optional)")
    args = parser.parse_args(argv)

    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        print("DATABASE_URL is not set", file=sys.stderr)
        return 2

    with psycopg.connect(database_url, prepare_threshold=None) as conn:
        if args.command == "generate":
            try:
                provider = get_provider()
            except NotConfiguredError as error:
                print(error, file=sys.stderr)
                return 2
            bill_type, number = args.bill.upper().split()
            row = conn.execute(
                """
                select v.id from bill_versions v join bills b on b.id = v.bill_id
                where b.session_id = %s and b.bill_type = %s and b.bill_number = %s
                  and (%s::text is null or v.version_code = %s)
                order by v.ordinal desc limit 1
                """, (args.session, bill_type, int(number), args.version, args.version)).fetchone()
            if not row:
                print("bill version not found", file=sys.stderr)
                return 1
            try:
                result = generate_summary(conn, str(row[0]), provider, budget_usd=args.budget)
            except BudgetExceeded as error:
                print(f"stopped: {error}", file=sys.stderr)
                return 3
            except LookupError as error:
                print(f"not summarized: {error}", file=sys.stderr)
                return 1
            print(f"summary {result.summary_id}: {result.review_status}, ${result.cost_usd:.4f}; "
                  f"recorded total ${spent_usd(conn):.4f} of ${args.budget:.2f}")
            for issue in result.validation.issues:
                print(f"  {issue.severity}: {issue.code} at {issue.where}: {issue.message}")
        elif args.command in ("plan", "estimate", "generate-page"):
            return _page_command(conn, args)
        elif args.command == "revalidate":
            from .pipeline import revalidate_summary
            result = revalidate_summary(conn, args.summary_id)
            print(f"{result.review_status}" + (f": new summary {result.summary_id}" if result.summary_id else ""))
            for issue in result.validation.issues:
                print(f"  {issue.severity}: {issue.code} at {issue.where}: {issue.message}")
        elif args.command == "export":
            from .review_doc import export_pending
            count = export_pending(conn, args.out)
            print(f"wrote {count} pending summaries to {args.out}")
        elif args.command == "spent":
            print(f"recorded model spending: ${spent_usd(conn):.4f}")
        elif args.command == "pending":
            for summary_id, session, identifier, version, model, generated in pending_reviews(conn):
                print(f"{summary_id}  {session} {identifier} ({version})  {model}  {generated:%Y-%m-%d %H:%M}")
        elif args.command == "show":
            row = conn.execute("select content, validation, review_status from ai_summaries where id = %s",
                               (args.summary_id,)).fetchone()
            if not row:
                print("not found", file=sys.stderr)
                return 1
            print(json.dumps({"review_status": row[2], "validation": row[1], "content": row[0]}, indent=2))
        elif args.command == "review":
            record_review(conn, args.summary_id, "approved" if args.approve else "rejected", args.reviewer, args.notes)
            print("recorded")
    return 0


def _page_command(conn, args) -> int:
    planned = directory_page(conn, args.page, args.page_size)
    ready = [p for p in planned if not p.skip_reason]
    for p in planned:
        print(f"{p.session_id} {p.identifier:<9} filed {p.filed_date}  "
              + (f"skip: {p.skip_reason}" if p.skip_reason else "ready"))
    if args.command == "plan" or not ready:
        return 0
    try:
        provider = get_provider()
    except NotConfiguredError as error:
        print(error, file=sys.stderr)
        return 2
    if args.command == "estimate":
        rate_in, rate_out = PRICES_PER_MTOK.get(provider.model_id, (0, 0))
        total_in = 0
        worst = 0.0
        for p in ready:
            prompt, _ = prepare_prompt(conn, p.bill_version_id)
            tokens = provider.count_input_tokens(prompt)
            total_in += tokens
            worst += provider.worst_case_cost(prompt)
            print(f"  {p.identifier}: {tokens} input tokens")
        typical_out = 6000 * len(ready)  # summary plus reasoning, a typical figure for these bills
        print(f"{len(ready)} bills, {total_in} input tokens on {provider.model_id}")
        print(f"expected  ~${(total_in * rate_in + typical_out * rate_out) / 1e6:.2f} "
              f"(assuming ~6,000 output tokens per bill)")
        print(f"ceiling    ${worst:.2f} (every call uses all 16,000 output tokens at the highest price)")
        print(f"already spent ${spent_usd(conn):.4f}")
        return 0
    total = 0.0
    for p in ready:
        try:
            result = generate_summary(conn, p.bill_version_id, provider, budget_usd=args.budget)
        except BudgetExceeded as error:
            print(f"stopped: {error}", file=sys.stderr)
            return 3
        total += result.cost_usd
        u = provider.last_usage
        print(f"  {p.identifier}: {result.review_status}, ${result.cost_usd:.4f}"
              + (f" ({u.input_tokens} in / {u.output_tokens} out, {u.model})" if u else ""))
        for issue in result.validation.issues:
            print(f"    {issue.severity}: {issue.code} at {issue.where}: {issue.message}")
    print(f"this run: ${total:.4f}; recorded total: ${spent_usd(conn):.4f} of ${args.budget:.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
