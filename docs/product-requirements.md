# Product requirements

Civic Texas is a legislative comprehension platform for everyday Texas residents. It is not primarily a database,
directory, political dashboard or document archive. Every page, and every future feature, must show how it helps a
reader answer one of three questions, or supplies the evidence behind an answer:

1. **What does this bill or law mean?**
2. **What is its current status?**
3. **How could it affect me?**

## The bill page

The bill page leads with the three questions, in that order, each as a major section. Supporting detail sits below,
under **Explore the record**, in independently expandable panels.

| Section | Must show | Today |
| --- | --- | --- |
| Identity | Identifier, the official caption labeled as the Legislature's own wording, session, chamber, status stamp, official source link and last check | Done |
| What does it mean? | A reviewed plain-language explanation: purpose, what existing requirements change, new requirements, exceptions and conditions. Clearly separate from official language | **No reviewed explanations exist.** The section says so, explains that the caption is not an explanation, and points to the official text and its markup. Subjects are listed as the Legislature assigned them |
| What's the status? | Proposed or enacted; current stage; latest official action; whether it is in effect; confirmed or conditional effective dates. Progress shown without implying the process is linear | Done, from verified status and the official history |
| How could it affect you? | Who may be affected, what could change, conditions and exceptions, when. Potential relevance kept apart from legal applicability | **No reviewed impact explanations exist.** The section says so and states only what the record supports (a proposal changes nothing unless enacted; an enacted bill applies from its effective date). No guesses, no placeholders |
| How can you get involved? | Nonpartisan steps that fit the bill's verified stage: find your legislators, contact authors, sponsors and committees, attend or testify at hearings the official history lists, send House public comments, follow the bill, contact the Governor's office, comment on agency rules after enactment, vote on constitutional amendments. Open-now steps kept apart from steps that need the bill to advance | Done, deterministic from status, session dates, referrals and listed hearings, with official links only (`web/src/lib/participation.ts`) |
| Explore the record | History, authors and sponsors, committees and votes, seat diagrams, bill text and versions, fiscal notes, sources and provenance | Done; each panel opens on its own and from links to its id |

Status, the official source link, staleness warnings and material limitations stay visible without opening any panel.

## Rules

- **Never fabricate.** No invented summaries, impacts, applicability or placeholder personalized text. Where evidence is
  missing, say so in plain words.
- **No nonfunctional controls.** Nothing appears that suggests a feature which doesn't work yet.
- **Comprehension never depends on Help Mode.** Help Mode adds definitions, reading guides and status guidance; the
  three answers are readable with it off.
- **Discovery without jargon.** Search accepts bill numbers, topics and everyday words; the full index stays available
  without any personalization.
- **No political profiling.** No ideological scores, no recommendations about how to vote or whom to support.
- **Acceptance:** a first-time reader can tell, from one bill page, what it proposes or changes, whether it is law,
  and whether and when it could affect them, or is told plainly that we can't yet say. Evaluate comprehension
  accuracy, not only whether people found the page.

## Dependencies for the missing answers

In priority order. Details of the existing pipeline: [summarization.md](summarization.md).

| # | Dependency | Unblocks | State |
| --- | --- | --- | --- |
| 1 | Owner approval and budget for a model provider (paid service) | Generating any explanation | Not approved |
| 2 | Provider adapter with a server-side key | Generation | Not built |
| 3 | Explanation schema extended with: changes to existing law (exists), affected-population classes from a controlled list, conditions, applicability dates, evidence citations per claim | Meaning and impact sections | Partly exists (`affected_groups`, `changes_to_existing_law`, `uncertainties`) |
| 4 | Statutory context: the text of the code sections a bill amends, by version | Explaining changes accurately | Not built |
| 5 | Evaluation set covering common bill shapes, with expected answers for meaning and affected populations | Trusting outputs | 11 candidates, meaning only |
| 6 | Named reviewers, checklist and review interface | Publishing | CLI only |
| 7 | Invalidation when the underlying version changes | Keeping explanations current | Built (trigger supersedes on text change) |
| 8 | Comprehension testing with residents (moderated sessions) | Acceptance | Not done |
| 9 | Voluntary circumstances profile, stored on the device or with explicit consent; deterministic matching against affected-population classes; a visible "why this matched" explanation; potential relevance never stated as legal applicability | Personalized "How could it affect you?" | Not started; depends on 3 and 6 |

Personalization comes last: it can only be as good as reviewed, classified, source-grounded explanations.
