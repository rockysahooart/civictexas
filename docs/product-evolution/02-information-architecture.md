# 2. Revised information architecture

TexCivic changes from a bill index you search into a legislative briefing organized around a person's life and work. The bill index stays, one step down, for people who already know what they are looking for.

## Hierarchy

| Level | Experience | Route | Status |
| --- | --- | --- | --- |
| Primary | Overview: what TexCivic is, the two ways in, and the week in the official record. For a returning visitor it also shows their briefing. | `/` | Rebuilt |
| Primary | My life: circumstances, then a personal briefing | `/my-life` | New |
| Primary | My profession: industries, then a professional briefing organized by implication | `/my-profession` | New |
| Supporting | Legislative directory and bill search | `/bills` (`?q=` for search) | Unchanged; demoted from the landing page |
| Supporting | Bill detail | `/bills/{session}/{billId}` | Kept. Shared links keep working. Adds "why this is in your briefing" and professional relevance. |
| Supporting | Legislature and representatives | `/legislature` | Unchanged |
| Supporting | Help Mode | the masthead toggle, on every page | Unchanged |
| Supporting | Sources and transparency | `/transparency` | Unchanged; adds how personalization works and what it stores |
| Supporting | About | `/about` | Unchanged |

Every existing route is preserved. No redirect is needed.

## Navigation

- **Folder tabs**, the primary navigation: A Overview · B My life · C My profession · D Bills · E Legislature.
- **Masthead:** the wordmark, a "Search bills" link that goes to `/bills#search`, and Help Mode.
- **Footer:** Sources and transparency, Privacy, Report an error and About, as today.
- **Mobile:** the existing "Change folder" disclosure lists the same five folders, followed by Sources and About.

## Overview page (`/`), top to bottom

1. **Statement.** What TexCivic does, in one sentence, with no legislative vocabulary.
2. **Two ways in.** My life and My profession, side by side from 1024px and stacked on phones. Each says what it finds and names a few starting points. A starting point opens that briefing with the circumstance or profession selected. The choice is stored in the browser, never in the address.
3. **Returning visitor.** Visitors with saved preferences see a short summary of their briefing first: what changed and how many matches have been checked against the text. This appears in the browser only.
4. **Explore without choosing.** A plain index of all 13 circumstances and 10 professions, each with its number of related bills.
5. **This week in the official record.** Recent official actions and recently filed bills, with dates from the record.
6. **Secondary utilities.** Bill search, the full directory, and the status of records table.
7. **Coverage.** How many bills have been checked against their text, and what "related" means.

## Briefing anatomy (My life and My profession)

| Group | Contents | Evidence rule |
| --- | --- | --- |
| Checked against the bill text | Matches whose applicability comes from a reviewed summary that quotes the text | Shows the level, the explanation, any condition, and that it was reviewed |
| Recent official actions | Matches with an official action in the last 30 days, newest first | Action date and text from the official history |
| Recently filed | Matches filed in the last 30 days | Filing date from the official history |
| Became law | Matches with an enacted status; effective dates only as quoted from the text | Enacted status from the official record |
| Related by official subject, not yet checked | Everything else, collapsed and loaded 20 at a time | Names the official subject. Says the text hasn't been checked. |

Every item shows:
- what it concerns: the official caption, or the reviewed overview;
- why it may be relevant;
- who could be affected;
- whether it is a proposal or law, and its status;
- when the record was last confirmed;
- a link to the official source.

Professional briefings group matches by implication within each industry. A bill appears once, under its first implication, and lists the others.

## What does not change

- The four questions on every bill page:
  1. What does it mean?
  2. What's the status?
  3. How could it affect you?
  4. How can you get involved?
- The supporting record, official documents and citations.
- The Legislature figures, Help Mode, and the transparency and correction paths.
