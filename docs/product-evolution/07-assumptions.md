# 7. Assumptions and open questions

Everything here is a hypothesis until it is tested with TexCivic's readers. Nothing in this work has been validated with users.

## Product

1. **Two entry points fit most first visits.** Stage 01 respondents ranked professional (15 of 15) and family (14 of 15) relevance highest. That is a small survey, not a measure of what visitors do on the page. Validate with a first-click test (D1).
2. **Fewer, complete items beat more, partial ones.** Showing only 177 qualifying bills means most of the record is outside briefings. We assume readers trust a short, cited briefing more than a long, speculative one, and that "N more await analysis" makes the gap clear. Validate with a comprehension check on the empty and waiting states (D14).
3. **Circumstances and professions are the right units.** The 13 and 10 categories come from the brief. Real readers may describe themselves differently; a tree test of the labels should confirm them.
4. **A 14-day window defines "recent".** It is a convention, not evidence. Until the 90th Legislature convenes on 12 January 2027, almost nothing has a recent action after filing.
5. **Professional implications can be grouped by official subject.** Within a qualifying bill, the implication heading (licensing, compliance and so on) comes from the Legislature's subject index, not from reviewed text. A bill can be filed under one implication and matter most for another.

## Data and classification

6. **A reviewed summary of the current text is the evidence bar.** We treat an approved summary whose impact explanations cite the bill as sufficient evidence. Summaries are approved after automated checks and human review, as the transparency page describes; they can still be wrong.
7. **The 36 taxonomy groups map to lenses without loss.** A lens is linked only to groups that clearly belong to it (for example "renters" and "homeowners" to housing). Topics with no matching group are marked "not yet covered" rather than mapped loosely. Adding groups needs a new prompt version.
8. **`affected_groups` stays free text.** It is shown as written, with whether it is stated in or reasoned from the text, and is never used to place a bill in a lens.
9. **A newer text version invalidates the old analysis.** A summary of an earlier version is not shown in briefings even if the change was minor, because nothing checks how much changed.
10. **Thresholds are editorial.** The minimum lengths (overview 60, explanation 40, effect 30 characters) exist only to reject placeholders. They are not a measure of quality.

## Privacy

11. **Choices stay in the browser.** The public index is the same for every visitor and has no parameters, so the edge cache and server logs see identical requests. Choices are kept in `localStorage` (or only in memory if "Remember" is off) and never enter the address. Someone with access to the device can read them.
12. **No analytics.** We cannot know how briefings are used without adding measurement. Any future measurement must not record choices.

## Cost and operations

13. **Expanding coverage costs about $0.19 a bill** at measured Opus 5.5 rates, about half that with Batches (see [8](08-coverage-and-cost.md)). It has not been approved and nothing has been run.
14. **The index stays small enough to load on a phone.** It is now about 300 KB compressed (1.9 MB raw) for 1,870 bills. Full coverage would roughly triple the analysis part; at that point the index should be split, with briefing analysis loaded separately.

## Open questions for the owner

- Approve step A (about $2 to $5) to bring the 28 older summaries into briefings?
- Approve the taxonomy extension and reclassification (step B, about $12) to cover the 11 missing topics?
- Is 9.5% coverage acceptable for a first review, or should briefings stay unpublished until coverage is higher?
- The Figma explorations were drawn before this quality rule. Should they be revised to show only qualifying bills and the Awaiting impact analysis page?
