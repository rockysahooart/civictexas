# 5. Research-to-design traceability

Each row links a design decision to the evidence behind it and to the test that would validate it.

Sources:
- **S01:** Stage 01 survey, 15 respondents (Figma page "10 · Stage 01 · Foundational Research Report").
- **S02:** Stage 02 competitive analysis ("03 · Competitive Analysis Report").
- **S03:** Stage 03 competitive usability study, 10 participants ("05 · Competitive Usability Research Report", frames 05.09–05.10).
- **Audit:** the feasibility audit in this folder.

Every decision is an **untested hypothesis** until TexCivic itself is tested.

| # | Design decision | Evidence | Requirement (S03 05.10) | Validation method |
| --- | --- | --- | --- | --- |
| D1 | The landing page opens with My life and My profession, not a search box | S01: effect on profession valued by 15 of 15, on family by 14 of 15. S03: TLO search difficulty 7 of 10. | Topic-based discovery (P2) | First-click test from the landing page; time to a first relevant bill with no bill number given |
| D2 | Search and the directory become secondary utilities, one step away | S03: found without help, TLO 1 of 10, CORA 6 of 10, so people who search well still need a direct path | Independent retrieval (P1) | Known-item task (find HB 2); success without help |
| D3 | Five folders: Overview, My life, My profession, Bills, Legislature | S03: complex navigation on TLO 9 of 10; repeated navigation difficulty 9 of 10 | Simplified information architecture (P1) | Tree test of the five labels |
| D4 | The briefing is grouped (checked, recent actions, filed, law, related), with "related" collapsed | S03: too much information on TLO 8 of 10. S01: overload 8 of 15, lack of time 9 of 15. | Progressive disclosure (P2) | Time to the first relevant answer; volume satisfaction rating |
| D5 | Each item says proposal or law, with its status in words | S03: status without help, TLO 1 of 10, CORA 3 of 10. S01: whether a bill became law, 8 of 15. | Visible status (P1) | Task: state the stage of a bill shown in the briefing |
| D6 | Each item links the official source and gives the last-confirmed date | S01: distrust of information sources, 11 of 15. S03: official source without help, TLO 1 of 10, CORA 5 of 10. | Accessible official sources (P1) | Task: open the official text from a briefing item; is it recognized as official? |
| D7 | "Why it's here" names its evidence: checked against the text, or an official subject only | S01: distrust 11 of 15. Audit: 177 of 1,870 bills have reviewed classifications. | Accessible official sources; integrity | Comprehension check: can people tell "checked" from "related"? |
| D8 | Choosing a circumstance is optional; an index of all topics is browsable without choosing | S03: help was needed to find information, so let people look before committing | Independent retrieval | Share of first-time visitors who reach a bill without saving preferences |
| D9 | Preferences stay in the browser; no account, URL, analytics or server log | Privacy principle; S01 trust concerns | Trust | Privacy test: no request or URL carries a selection (e2e) |
| D10 | Professional matches are grouped by implication (licensing, compliance…) | S01: profession 15 of 15. S02: competitors filter by keyword, which this avoids. | Topic-based discovery | Card sort of the eight implication labels with professionals |
| D11 | Plain language first; official captions in serif; terms defined in Help Mode | S03: complex terminology on TLO 9 of 10. S01: legal language 4 of 15. S02: in-context help is a baseline. | Contextual terminology (P2) | Term-lookup task in context; clarity rating |
| D12 | One editorial order on every briefing item, and large type | S03: poor hierarchy on TLO 9 of 10; small text on TLO 5 of 10 | Consistent hierarchy (P2); accessible typography (P3) | Five-second test; reading at 200% zoom; WCAG 2.2 AA audit |
| D13 | No urgency, popularity or engagement ranking; order follows evidence strength and date | Editorial independence principle (Stage 04 governance) | Trust | Review of ranking rules; reader perception of neutrality |
| D14 | Insufficient-data states say what is missing and why, instead of "no results" | Audit: about 90% of matches are subject-only | Integrity | Comprehension of empty states |
