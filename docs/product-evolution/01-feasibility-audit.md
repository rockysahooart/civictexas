# 1. Existing infrastructure and feasibility audit

Dec. 7, 2026. This audit read the code and ran read-only queries as the public `anon` role. No schema, record, permission, workflow or deployment was changed, and no paid generation was run.

The question it answers: can the existing system support personal and professional legislative discovery without new infrastructure?

The short answer is **yes for discovery, partly for evidence**:

- Every record needed for discovery already exists and is public.
- Reviewed, text-quoted classifications cover about one bill in ten.
- The rest can be shown honestly as "related by the Legislature's own subject index, not yet checked".

## What exists and is reused unchanged

| Part | What it does today | Role in this iteration |
| --- | --- | --- |
| Supabase PostgreSQL | `bills`, `bill_actions`, `bill_versions`, `source_documents`, `votes`, `ai_summaries` and more. Row-level security; the web app reads as `anon`. | The only data source. No migration. |
| Legislative sync | `ingestion/` reads Texas Legislative Council bulk files every 3 hours. It stores official subject terms (`bills.subjects`), actions, versions, text and status. | Supplies the official subject terms that relate a bill to a circumstance or profession, plus status and action dates. |
| Summary pipeline | `summarization/` writes structured summaries with quoted citations. Since prompt v3 (Dec. 5, 2026) they include `population_impacts` for the 36-group taxonomy. Generation is manual and budgeted. | Supplies the reviewed, text-quoted evidence. Nothing is generated in this iteration. |
| Impact taxonomy | `web/src/lib/impact/taxonomy.json`, shared by the summarizer and the web app. 36 groups in nine categories, five applicability levels. | Extended with two lenses: circumstances and professions. They reuse the same groups and subject codes. |
| `/api/impact-index` | One public JSON index of every bill and the groups it relates to. It takes no parameters and is the same for every visitor. Filtering happens in the browser. | Extended with the fields a briefing needs. It stays parameter-free, so no request reveals a selection. |
| Vercel (Next.js 16) | Server-rendered pages; every route is `force-dynamic`. | Unchanged. New pages follow the same pattern. |
| GitHub Actions | CI (tests, lint, build), sync, watchdog, Pages. | Unchanged. New tests run in the existing CI job. |

## Measured coverage (public role, Dec. 7, 2026)

| Measure | Value | What it means for the briefing |
| --- | --- | --- |
| Bills | 1,870 (90R 1,855; 89R sample 15) | Discovery covers the whole record. |
| Bills with official subject terms | 1,870 of 1,870 | Every bill can be related to circumstances and professions through the Legislature's own index. |
| Approved summaries | 205 | Plain-language explanations exist for 11% of bills. |
| Summaries with at least one reviewed population classification | 177 (416 classifications) | Only these can say *how* a bill applies (direct, conditional, indirect, general). |
| Summaries with effective-date statements | 205 | Effective dates can be quoted from the text, but only for bills with a summary. |
| Bills by status | 1,855 filed; 6 signed; 1 vetoed; 1 filed with Secretary of State; 7 not passed | Almost everything is a proposal. Enacted law appears only in the 89R sample. |
| Bills with an official action in the last 14 days | 134 | Prefiling is underway; the 90th Legislature convenes Jan. 12, 2027. |
| Latest official action date | Dec. 4, 2026 | |

## Feasibility by requirement

| Requirement | Feasible now | How | Limit |
| --- | --- | --- | --- |
| Personal discovery across 13 circumstances | Yes | Circumstances map to official subject codes and to reviewed taxonomy groups. | About 90% of matches will be "not yet checked". |
| Professional discovery across 10 industries | Yes | Industries map to official subject codes and to the work-related groups. | Professional implications come from co-occurring official subjects. Reviewed, provision-level professional classification needs a schema extension and paid generation (section 3). |
| Explain why a bill is relevant | Yes | Reviewed: the summary's explanation and condition, with quoted citations. Subject-based: the official subject is named, and the explanation says it has not been checked. | |
| Supporting provisions | Partly | Reviewed summaries carry quoted provisions. | None for the other ~89% of bills, which is said where it applies. |
| Status, last update, official source | Yes | `bills.status`, `last_action_*`, `last_synced_at`, `official_url` | |
| Effective dates and deadlines | Partly | Only quoted effective-date statements from reviewed summaries, and only shown as law for enacted bills. | No hearing calendar is ingested, so no upcoming decisions are shown. |
| Local-only preferences | Yes | `localStorage`; the index request has no parameters; no analytics. | Preferences don't follow a person across devices, by design. |
| No accounts or payments | Yes | Nothing is added. | |

## Constraints respected

- No migration, new service, credential, workflow or deployment change.
- No paid generation. Extending reviewed classification to professions is designed in section 3 and needs a separate, owner-approved run.
- Production is unchanged until this branch is reviewed and merged.
