"""TexCivic operating-cost model. Every input is an explicit assumption; change it and rerun.

Usage: python3 model.py
"""

# ---- Traffic assumptions (per monthly active user, per month) -------------
PAGEVIEWS_PER_MAU = {"low": 6, "base": 12, "high": 30}
BOT_MULTIPLIER = {"low": 1.0, "base": 1.5, "high": 4.0}   # crawler and AI-agent page renders on top of humans
INVOCATIONS_PER_PAGEVIEW = 1.6          # HTML render + client-navigation RSC payloads + /api/impact-index (all force-dynamic)
ACTIVE_CPU_SEC_PER_INVOCATION = 0.12    # server render time on CPU (DB wait excluded under active-CPU pricing)
MEMORY_GB = 2.0                         # Vercel default function memory (assumption; check project settings)
WALL_SEC_PER_INVOCATION = 0.35          # measured TTFB 0.25-0.5 s for warm pages on Dec 7, 2026
EDGE_REQUESTS_PER_PAGEVIEW = 6          # HTML + RSC + share of the 13 static assets not served from browser cache
HTML_KB = 25                            # measured 11-32 KB compressed (Dec 7, 2026)
COLD_LOADS_PER_MAU = 1.5                # full static-asset downloads per user per month
STATIC_KB = 450                         # measured 453 KB compressed for a bill page's JS/CSS/fonts
DB_EGRESS_KB_PER_RENDER = 60            # rows returned to the function per render (bill text pages are the largest)

MAU_LEVELS = [100, 1_000, 10_000, 100_000]


def traffic(mau, case="base"):
    human_pv = mau * PAGEVIEWS_PER_MAU[case]
    renders = human_pv * BOT_MULTIPLIER[case]
    inv = renders * INVOCATIONS_PER_PAGEVIEW
    return {
        "pageviews": human_pv,
        "renders": renders,
        "invocations": inv,
        "edge_requests": renders * EDGE_REQUESTS_PER_PAGEVIEW,
        "transfer_gb": (renders * HTML_KB + mau * COLD_LOADS_PER_MAU * STATIC_KB) / 1e6,
        "active_cpu_h": inv * ACTIVE_CPU_SEC_PER_INVOCATION / 3600,
        "gb_hours": inv * WALL_SEC_PER_INVOCATION * MEMORY_GB / 3600,
        "db_egress_gb": inv * DB_EGRESS_KB_PER_RENDER / 1e6,
    }


# ---- Summary generation (measured from 205 approved summaries) -------------
AVG_IN_TOKENS, AVG_OUT_TOKENS = 9_674, 5_417
PRICES = {  # USD per million tokens (input, output), standard tier
    "opus-5.5": (4.0, 20.0),
    "sonnet-5.5": (2.0, 10.0),
}
BATCH_DISCOUNT = 0.5
ATTEMPT_OVERHEAD = 39.27 / (205 * 0.1470)   # all recorded spend / (approved summaries x mean cost per approved call): retries, failures, unpublished


def summary_cost(n, model="opus-5.5", batch=False):
    i, o = PRICES[model]
    per_call = (AVG_IN_TOKENS * i + AVG_OUT_TOKENS * o) / 1e6
    if batch:
        per_call *= BATCH_DISCOUNT
    return n * per_call * ATTEMPT_OVERHEAD


if __name__ == "__main__":
    for case in ["low", "base", "high"]:
        print(f"\n== traffic case: {case}")
        for m in MAU_LEVELS:
            t = traffic(m, case)
            print(m, {k: round(v, 1) for k, v in t.items()})
    print("\nper approved summary, all-in:", {k: round(summary_cost(1, k), 3) for k in PRICES},
          "batch:", {k: round(summary_cost(1, k, True), 3) for k in PRICES})
    for n in [2_000, 6_000, 13_000, 20_000]:
        print(n, "summaries:", {k: round(summary_cost(n, k)) for k in PRICES},
              "batch:", {k: round(summary_cost(n, k, True)) for k in PRICES})
