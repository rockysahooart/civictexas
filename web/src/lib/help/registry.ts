// Help Mode content registry: the only place legislative explanations live.
//
// Every entry is written from an authoritative source (cited on the entry),
// reviewed on the date shown, and kept short. Components look entries up by id
// and never write their own explanations of the legislative process.
// See docs/help-mode.md for how to add or change an entry.

import { BRAND, TRANSPARENCY } from "@/config/brand";
import { COVERAGE } from "@/config/coverage";

export type HelpContext =
  | "directory"
  | "bill"
  | "status"
  | "document"
  | "votes"
  | "people"
  | "system"
  | "search"
  | "participation";

export type HelpSource = { label: string; url: string };

export type HelpEntry = {
  /** Stable identifier. Never reuse or rename: links and tests depend on it. */
  id: string;
  /** The word or phrase as it appears in the interface. */
  term: string;
  /** One sentence, shown inline. */
  short: string;
  /** Optional longer explanation, shown on request. */
  long?: string;
  source: HelpSource;
  contexts: HelpContext[];
  /** ISO date this entry was last checked against its source. */
  reviewed: string;
};

export const TLC_GLOSSARY: HelpSource = {
  label: "Texas Legislative Council, Glossary of Legislative Terms",
  url: "https://tlc.texas.gov/docs/legref/glossary.pdf",
};
export const TLC_PROCESS: HelpSource = {
  label: "Texas Legislative Council, The Legislative Process in Texas",
  url: "https://tlc.texas.gov/docs/legref/legislativeprocess.pdf",
};
const LBB_FISCAL: HelpSource = { label: "Legislative Budget Board, Fiscal Notes", url: "https://www.lbb.texas.gov/Fiscal_Notes.aspx" };
const METHODOLOGY: HelpSource = { label: `${BRAND.name}, ${TRANSPARENCY.label}`, url: TRANSPARENCY.path };
const TX_CONST_ART3: HelpSource = { label: "Texas Constitution, Article III", url: "https://statutes.capitol.texas.gov/Docs/CN/htm/CN.3.htm" };
const HOUSE_JOURNAL: HelpSource = { label: "Journal of the House of Representatives", url: "https://journals.house.texas.gov/" };

const REVIEWED = "2026-12-03";

// Official participation resources, read on PARTICIPATION_REVIEWED (src/lib/participation.ts).
const WRM: HelpSource = { label: "Texas Legislative Council, Who Represents Me", url: "https://wrm.capitol.texas.gov/" };
const HOUSE_WITNESS: HelpSource = {
  label: "Texas House of Representatives, Witness Registration",
  url: "https://house.texas.gov/committees/witness-registration",
};
const HOUSE_COMMENT: HelpSource = { label: "Texas House, Public Comment", url: "https://comments.house.texas.gov/" };
const MY_TLO: HelpSource = { label: "Texas Legislature Online, My TLO", url: "https://capitol.texas.gov/MnuMyTLO.aspx" };
const GOVERNOR: HelpSource = { label: "Office of the Texas Governor, Contact", url: "https://gov.texas.gov/contact" };
const SOS_RULES: HelpSource = {
  label: "Texas Secretary of State, The Texas rulemaking process",
  url: "https://www.sos.texas.gov/rules-and-meetings/texas-rulemaking-process",
};
const VOTE_TEXAS: HelpSource = { label: "Texas Secretary of State, VoteTexas.gov", url: "https://www.votetexas.gov/" };
const INVOLVE_REVIEWED = "2026-12-04";

const ENTRIES: HelpEntry[] = [
  // ---- Terms -------------------------------------------------------------
  {
    id: "term.filed",
    term: "Filed",
    short: "The bill has been formally introduced in the House or Senate. It is a proposal, not a law.",
    long: "Bills can be filed before a regular session begins (prefiling) and until the filing deadline, the 60th day of the session, with exceptions. Every filed bill receives a number that stays the same throughout the process.",
    source: TLC_GLOSSARY,
    contexts: ["status", "bill", "directory"],
    reviewed: REVIEWED,
  },
  {
    id: "term.referred",
    term: "Referred to committee",
    short: "The bill was sent to a committee for study. No bill can be considered by the full chamber until a committee has considered it.",
    long: "Referral happens at the bill's first reading. The committee may hold a hearing, change the bill, or leave it pending. Many bills never leave committee.",
    source: TLC_GLOSSARY,
    contexts: ["status", "bill"],
    reviewed: REVIEWED,
  },
  {
    id: "term.committee-substitute",
    term: "Committee substitute",
    short: "A new version of the bill written by a committee to replace the original. It must keep the same subject.",
    long: "Committee substitutes are often labeled with \"CS\", as in CSHB 2. When a substitute is adopted, the substitute text is what moves forward.",
    source: TLC_GLOSSARY,
    contexts: ["document", "bill"],
    reviewed: REVIEWED,
  },
  {
    id: "term.amendment",
    term: "Amendment",
    short: "A proposed change to a bill, offered in committee or by any member during second or third reading.",
    long: "Adopted amendments are folded into the next printed version of the bill. On third reading, adopting an amendment takes a two-thirds vote of members present.",
    source: TLC_GLOSSARY,
    contexts: ["document", "bill"],
    reviewed: REVIEWED,
  },
  {
    id: "term.engrossed",
    term: "Engrossed",
    short: "The version passed by the chamber where the bill was filed, with that chamber's amendments included. It goes next to the other chamber.",
    source: TLC_GLOSSARY,
    contexts: ["document", "status"],
    reviewed: REVIEWED,
  },
  {
    id: "term.enrolled",
    term: "Enrolled",
    short: "The final version passed by both chambers in identical form, prepared for signature and sent to the Governor.",
    long: "An enrolled bill is not yet law. The Governor may sign it, veto it, or let it become law without signing.",
    source: TLC_GLOSSARY,
    contexts: ["document", "status"],
    reviewed: REVIEWED,
  },
  {
    id: "term.introduced",
    term: "Introduced",
    short: "The version of the bill as it was originally filed.",
    source: TLC_GLOSSARY,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "term.passed",
    term: "Passed",
    short: "Approved by a vote of the full chamber. Passing one chamber, or even both, does not make a bill law.",
    long: "A bill must pass both chambers in identical form, then be signed by the Governor or allowed to become law without a signature. Only then is it enacted.",
    source: TLC_PROCESS,
    contexts: ["status", "votes"],
    reviewed: REVIEWED,
  },
  {
    id: "term.enacted",
    term: "Enacted",
    short: "The bill completed the legislative process and became law. Enacted does not always mean in effect yet.",
    long: "An enacted bill takes effect on its effective date, which may be later than the day it was signed. Some parts of a law can take effect on different dates.",
    source: TLC_GLOSSARY,
    contexts: ["status"],
    reviewed: REVIEWED,
  },
  {
    id: "term.vetoed",
    term: "Vetoed",
    short: "The Governor rejected the bill. It did not become law unless both chambers override the veto by a two-thirds vote.",
    long: "Vetoes issued after the Legislature adjourns cannot be overridden.",
    source: TLC_PROCESS,
    contexts: ["status"],
    reviewed: REVIEWED,
  },
  {
    id: "term.effective-date",
    term: "Effective date",
    short: "The date a law becomes binding. It is usually stated in the bill itself, often in its last section.",
    long: "If a bill states no date, it takes effect on the 91st day after the session's final adjournment. A bill can take effect earlier only if it received a two-thirds vote of all members of each chamber; otherwise an \"immediate\" effective date falls back to the default. Bills can also take effect on a condition, such as voters approving a constitutional amendment.",
    source: TLC_PROCESS,
    contexts: ["status", "document"],
    reviewed: REVIEWED,
  },
  {
    id: "term.author",
    term: "Author",
    short: "The legislator who files the bill and guides it through the chamber where it was filed.",
    long: "The Senate allows several primary authors; the House allows one, plus up to four joint authors.",
    source: TLC_GLOSSARY,
    contexts: ["people"],
    reviewed: REVIEWED,
  },
  {
    id: "term.coauthor",
    term: "Coauthor",
    short: "A member of the same chamber whom the author authorized to join the bill. There is no limit on coauthors.",
    source: TLC_GLOSSARY,
    contexts: ["people"],
    reviewed: REVIEWED,
  },
  {
    id: "term.sponsor",
    term: "Sponsor",
    short: "The legislator in the other chamber who guides the bill after it passes the chamber where it was filed.",
    source: TLC_GLOSSARY,
    contexts: ["people"],
    reviewed: REVIEWED,
  },
  {
    id: "term.cosponsor",
    term: "Cosponsor",
    short: "A member of the other chamber who joins the sponsor in guiding the bill there.",
    source: TLC_GLOSSARY,
    contexts: ["people"],
    reviewed: REVIEWED,
  },
  {
    id: "term.fiscal-note",
    term: "Fiscal note",
    short: "An estimate by the Legislative Budget Board of a bill's likely cost or savings to the state and local governments.",
    long: "Fiscal notes are estimates, prepared for each version that needs one. They are not a judgment of whether a bill is good policy.",
    source: LBB_FISCAL,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "term.session",
    term: "Legislative session",
    short: "The period when the Legislature meets. Regular sessions start in January of odd-numbered years and last up to 140 days.",
    long: "The Governor can call special (called) sessions of up to 30 days. Codes here combine the Legislature and session: 89R is the 89th Legislature's regular session; 891 is its first called session.",
    source: TLC_GLOSSARY,
    contexts: ["search", "directory", "bill"],
    reviewed: REVIEWED,
  },
  {
    id: "term.record-vote",
    term: "Record vote",
    short: "A vote in which each member's vote is recorded by name in the House or Senate Journal.",
    long: "The number shown (for example RV#303) is the House's record vote number. The journals are the official record of how each member voted.",
    source: TLC_GLOSSARY,
    contexts: ["votes"],
    reviewed: REVIEWED,
  },
  {
    id: "term.caption",
    term: "Caption",
    short: "The official one-sentence description of what the bill is about. It gives notice of the subject, not a full summary.",
    source: TLC_GLOSSARY,
    contexts: ["bill", "directory"],
    reviewed: REVIEWED,
  },
  {
    id: "term.joint-resolution",
    term: "Joint resolution",
    short: "A measure (HJR or SJR) that proposes a change to the Texas Constitution. It does not go to the Governor; voters must approve it.",
    source: TLC_GLOSSARY,
    contexts: ["status", "bill"],
    reviewed: REVIEWED,
  },
  {
    id: "term.companion",
    term: "Companion bill",
    short: "A bill filed in the other chamber that is identical or very similar. Companions let both chambers work on the same idea at once.",
    source: TLC_GLOSSARY,
    contexts: ["bill"],
    reviewed: REVIEWED,
  },
  {
    id: "term.subjects",
    term: "Subjects",
    short: "Index terms the Texas Legislative Council assigns to each bill. They describe the topic, not the bill's effect.",
    source: METHODOLOGY,
    contexts: ["bill", "search"],
    reviewed: REVIEWED,
  },

  {
    id: "term.statute-reference",
    term: "Statutory references",
    short:
      "Texas law is organized into codes (Education Code, Tax Code…), divided into chapters, subchapters and sections. A bill changes the law by saying which of these it amends, adds to or repeals. The references here are copied from those clauses in the bill text.",
    long: "A reference like “Section 37.001, Education Code” is to the law as it stands today. The bill text shows the proposed change: underlined words would be added and struck-through words removed. The current law itself is published at statutes.capitol.texas.gov.",
    source: { label: "Texas Constitution and Statutes", url: "https://statutes.capitol.texas.gov/" },
    contexts: ["bill"],
    reviewed: REVIEWED,
  },

  // ---- Guides for parts of a record -----------------------------------------
  {
    id: "guide.status",
    term: "Reading the status",
    short: "The status comes from the latest step in the official history. Passing a chamber, or both, is not the same as becoming law.",
    long: "A bill becomes law only after both chambers pass the same text and the Governor signs it or lets it become law without a signature. Proposed constitutional amendments (joint resolutions) also need voter approval. Statuses here are derived from the official actions; the official record is the authority.",
    source: TLC_PROCESS,
    contexts: ["status", "bill"],
    reviewed: REVIEWED,
  },
  {
    id: "guide.history",
    term: "Reading the history",
    short: "Each line is an official action, worded exactly as the Legislature recorded it, with the chamber where it happened.",
    long: "With Help Mode on, actions that use a defined term are underlined: select one for its meaning. Abbreviations such as RV# (record vote number) refer to the House and Senate Journals.",
    source: TLC_PROCESS,
    contexts: ["bill"],
    reviewed: REVIEWED,
  },

  // ---- Reading a bill ------------------------------------------------------
  {
    id: "reading.structure",
    term: "How a bill is organized",
    short: "A bill opens with its caption and the enacting clause, then numbered SECTIONs. Each section usually amends, adds to, or repeals a specific part of Texas law.",
    long: "Sections often name the code being changed, for example \"Section 12.104, Education Code, is amended\". The last sections usually state the effective date. Use the section list to jump between sections.",
    source: TLC_PROCESS,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "reading.markup",
    term: "Added and removed language",
    short: "Underlined text would be added to existing law. Struck-through text would be removed. Plain text is existing law shown for context.",
    long: "In a new section that adds law outright, the whole section may be new without underlining. This markup shows proposed changes; it is not the law as it stands today unless the bill was enacted and is in effect.",
    source: TLC_PROCESS,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "reading.repealer",
    term: "Repealer",
    short: "A section that repeals (removes) existing law, usually listing the provisions it removes.",
    source: TLC_GLOSSARY,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "reading.effective-clause",
    term: "Effective-date section",
    short: "Look near the end of the bill for \"This Act takes effect\". Dates can depend on the vote a bill received or on a condition.",
    source: TLC_PROCESS,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "reading.versions",
    term: "Versions",
    short: "Each printed stage of the bill: Introduced, Committee Report, Engrossed, Senate Committee Report and Enrolled. Later versions include adopted changes.",
    long: "Read the latest version to see the current proposal. Compare versions on the official site to see what changed; side-by-side comparison here is planned.",
    source: TLC_PROCESS,
    contexts: ["document"],
    reviewed: REVIEWED,
  },

  // ---- Searching -----------------------------------------------------------
  {
    id: "search.number-vs-keyword",
    term: "Bill number or keyword",
    short: "Type a bill number like HB 2 or SB 31 to go straight to that bill. Any other words search captions and subjects.",
    long: "Bill numbers work with or without spaces or periods (HB2, H.B. 2). Keyword search matches word forms, so \"tax\" also finds \"taxes\". Use quotes for an exact phrase. Without a keyword, the list shows the newest filings first, by the date in each bill's official history; keyword results show the best matches first.",
    source: METHODOLOGY,
    contexts: ["search"],
    reviewed: REVIEWED,
  },
  {
    id: "search.filters",
    term: "Filters",
    short: "Narrow results by session, the chamber where a bill was filed, its current status, or a subject. Filters combine.",
    source: METHODOLOGY,
    contexts: ["search"],
    reviewed: REVIEWED,
  },
  {
    id: "search.empty",
    term: "No results",
    short: `Try fewer words, remove a filter, or check the session. This site holds ${COVERAGE.short}.`,
    source: METHODOLOGY,
    contexts: ["search"],
    reviewed: REVIEWED,
  },

  // ---- System conditions ---------------------------------------------------
  {
    id: "system.stale",
    term: "Out-of-date record",
    short: "This copy hasn't been checked against the official source recently. The official page may have newer actions.",
    long: `Records are checked against the Texas Legislative Council's official files ${COVERAGE.frequency}. If a check is delayed, records age until the next successful one.`,
    source: METHODOLOGY,
    contexts: ["system"],
    reviewed: REVIEWED,
  },
  {
    id: "system.unavailable",
    term: "Data unavailable",
    short: "We can't load legislative records right now. The official records are not affected and remain available on Texas Legislature Online.",
    source: METHODOLOGY,
    contexts: ["system"],
    reviewed: REVIEWED,
  },
  {
    id: "system.error",
    term: "Something went wrong",
    short: "An error occurred on our side while loading this page. Trying again often works. The official site is unaffected.",
    source: METHODOLOGY,
    contexts: ["system"],
    reviewed: REVIEWED,
  },
  {
    id: "system.offline",
    term: "Connection problem",
    short: "Your device seems to be offline. Pages you already opened stay readable; reconnect to load new records.",
    source: METHODOLOGY,
    contexts: ["system"],
    reviewed: REVIEWED,
  },
  {
    id: "guide.briefing",
    term: "Your edition",
    short:
      "Your edition lists only bills whose reviewed summary says, citing the bill text, which groups they’re relevant to and what they would mean for them. Bills still waiting for that analysis are listed apart, as possibly related.",
    long:
      "A bill is in your edition when its reviewed summary classifies an impact on a group you chose, or names that group with a cited effect. Impacts are marked direct, conditional or indirect. Whether a bill applies to you depends on its exact text and your situation. Bills are ordered by how direct the evidence is and by the date of the latest official action, never by popularity. Your choices stay in this browser.",
    source: METHODOLOGY,
    contexts: ["system", "directory"],
    reviewed: "2026-12-07",
  },
  {
    id: "system.coverage",
    term: "Coverage",
    short: `This site holds ${COVERAGE.short}. A bill missing here may still exist on the official site.`,
    source: METHODOLOGY,
    contexts: ["system", "search", "directory"],
    reviewed: REVIEWED,
  },
  {
    id: "system.missing-text",
    term: "Text not shown",
    short: "This version's text isn't shown here. The official HTML and PDF links still work.",
    source: METHODOLOGY,
    contexts: ["system", "document"],
    reviewed: REVIEWED,
  },
  {
    id: "document.pdf-text",
    term: "Text read from the PDF",
    short: "When the Legislature publishes a version only as a PDF, its text is read from that PDF and checked before it is shown: it must name the bill and contain its enacting or resolving clause. Underlined and struck-through words are marked as additions and removals. The PDF remains the official version; when the Legislature publishes web text, it replaces this at the next check.",
    source: METHODOLOGY,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "document.pdf-only",
    term: "Published as a PDF",
    short: "Some versions are published first, or only, as a PDF. When its text can't be read reliably, the official PDF is shown instead of a copy. Nothing on this page replaces it.",
    source: METHODOLOGY,
    contexts: ["document"],
    reviewed: REVIEWED,
  },
  {
    id: "system.missing-votes",
    term: "Member votes",
    short: "House member votes are copied from the official House Journal once the House publishes that day's final journal, and a member list is shown only when it adds up to the journal's totals. Senate member votes are not included; the Senate Journal is the official record.",
    source: METHODOLOGY,
    contexts: ["system", "votes"],
    reviewed: REVIEWED,
  },
  {
    id: "system.report",
    term: "Reporting a problem",
    short: "Reports are stored privately for review. No account is needed and your network address isn't stored. There is a limit of a few reports per hour.",
    source: METHODOLOGY,
    contexts: ["system"],
    reviewed: REVIEWED,
  },
  {
    id: "system.party-district",
    term: "Party and district",
    short: "Party and district come from Open States, not the official bill record, and are shown only for the Legislature the member served in.",
    source: METHODOLOGY,
    contexts: ["people"],
    reviewed: REVIEWED,
  },
  // Legislative figures: seats, roll calls and composition.
  {
    id: "viz.seats",
    term: "How seats are drawn",
    short:
      "Each mark is one member. The semicircle is a conceptual arrangement grouped by party and then district, not the chamber's actual seating chart. The Texas House has 150 seats and the Senate 31.",
    source: TX_CONST_ART3,
    contexts: ["votes", "people"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.party",
    term: "Party affiliation",
    short:
      "The member's party for that Legislature, as recorded by Open States. Party isn't part of the official bill or vote records, so it's labeled as supplementary. It says nothing about how a member will vote.",
    source: METHODOLOGY,
    contexts: ["votes", "people"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.question",
    term: "What was voted on",
    short:
      "A record vote is on one question, quoted from the official history: an amendment, a motion, a stage such as second reading, or final passage. Most record votes are not on final passage.",
    source: HOUSE_JOURNAL,
    contexts: ["votes"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.symbols",
    term: "Reading the marks",
    short:
      "Votes use green (yea, solid) and brown (nay, hatched); open gray marks are members who didn't vote yea or nay. Party uses solid blue (Democratic) and solid red (Republican). The two color sets never mix. Every vote mark also has its own pattern, and every seat's party is named in the key, the seat details and the member list.",
    source: METHODOLOGY,
    contexts: ["votes", "people"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.choices",
    term: "Vote classifications",
    short:
      "Yea is a vote for the question and nay a vote against it. Present, not voting means the member was there but didn't vote. Absent and excused members weren't recorded as present. Only yeas and nays decide most questions.",
    source: HOUSE_JOURNAL,
    contexts: ["votes"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.threshold",
    term: "Votes needed",
    short:
      "Different questions need different margins: a simple majority to pass a bill, two-thirds of all members for a proposed constitutional amendment, two-thirds of members present for an amendment on third reading, and four-fifths to suspend the three-day rule. We mark a line only when the record shows which rule applies.",
    source: TLC_PROCESS,
    contexts: ["votes"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.outcome",
    term: "Did it carry?",
    short:
      "The result is the official wording, such as \"Passed\" or \"Amendment tabled\". Tabling an amendment means the motion to set it aside carried, so the amendment was not added.",
    source: HOUSE_JOURNAL,
    contexts: ["votes"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.status",
    term: "Votes and the bill's status",
    short:
      "A single vote is one step. A bill becomes law only after both chambers pass the same text and the Governor signs it or lets it become law; the status at the top of this page says where it stands.",
    source: TLC_PROCESS,
    contexts: ["votes", "status"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.unavailable",
    term: "Why a vote may have no seats",
    short:
      "Seats are drawn only from a member list printed in the House Journal that adds up to its totals. If there's no list, or it doesn't add up, we show the totals alone rather than guess who voted how. Senate member votes are not included.",
    source: METHODOLOGY,
    contexts: ["votes", "system"],
    reviewed: REVIEWED,
  },
  {
    id: "viz.composition",
    term: "Chamber composition",
    short:
      "Composition counts members by party for one Legislature. A seat with no member record isn't necessarily vacant: members can change during a session, and some may not be matched.",
    source: METHODOLOGY,
    contexts: ["people"],
    reviewed: REVIEWED,
  },

  // ---- Getting involved -------------------------------------------------
  {
    id: "guide.involved",
    term: "Getting involved",
    short:
      "Anyone can share a view on a bill, whether they support it or oppose it. What you can do depends on where the bill is: most public input happens before committees vote.",
    long:
      "The list separates what is open now from what becomes possible only if the bill advances. It is built from the bill's official status, its committee referrals and any hearing the official history lists. We never list a hearing, deadline or opportunity the official record doesn't show. Contacting officials is done on their own sites; we don't collect or send anything for you.",
    source: TLC_PROCESS,
    contexts: ["participation", "bill"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.representatives",
    term: "Your legislators",
    short:
      "Every Texas address is in one state House district and one state Senate district. Your state representative and state senator are the legislators who answer to you.",
    long: "District lines are redrawn after each census, so check by address rather than by city or county.",
    source: WRM,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.contacting",
    term: "Contacting a legislator",
    short:
      "Call, write or visit a legislator's Capitol or district office. Say which bill you mean by its number, what you think, and, if you live in their district, that you're a constituent.",
    long: "The author files a bill and guides it through the chamber where it was filed. A sponsor carries it in the other chamber. Both can explain what the bill is meant to do.",
    source: TLC_PROCESS,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.committees",
    term: "Committees",
    short:
      "Committees study bills and decide which ones the full House or Senate will see. A committee can hold a hearing, change a bill, send it on, or leave it pending.",
    source: TLC_PROCESS,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.hearings",
    term: "Public hearings and testimony",
    short:
      "At a public hearing, a committee takes testimony on bills listed in an official notice posted beforehand. Members of the public can register as witnesses and testify.",
    long:
      "In the House, witnesses register at kiosks in the Capitol Extension and can create a profile in advance to save time; for bills on a House hearing notice, written comments can also be sent online. Senate committees post their own notices; the committee clerk can say how to register.",
    source: HOUSE_WITNESS,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.public-comment",
    term: "House public comment",
    short:
      "The House's official form lets Texas residents send written comments to House committees on measures included on public hearing notices.",
    source: HOUSE_COMMENT,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.following",
    term: "Following a bill",
    short:
      "Texas Legislature Online can alert you (with an account) when a bill is posted for a committee hearing or placed on a calendar, so you know when input matters most.",
    source: MY_TLO,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.governor",
    term: "The Governor's decision",
    short:
      "After both chambers pass a bill, the Governor can sign it, veto it, or let it become law without a signature. The Governor's office takes opinions by its contact form and phone line.",
    long: "The office notes that information submitted through its form, except your email address, is subject to public disclosure.",
    source: GOVERNOR,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.rulemaking",
    term: "Agency rulemaking",
    short:
      "Some laws direct a state agency to write rules that fill in details. Agencies publish proposed rules in the Texas Register, which explains how to comment before a rule is adopted.",
    source: SOS_RULES,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
  {
    id: "involve.voting",
    term: "Constitutional amendment elections",
    short:
      "Proposed amendments to the Texas Constitution take effect only if voters approve them. Registration deadlines and ballots for each election are on the state's official voter site.",
    source: VOTE_TEXAS,
    contexts: ["participation"],
    reviewed: INVOLVE_REVIEWED,
  },
];

export const HELP_REGISTRY: ReadonlyMap<string, HelpEntry> = new Map(ENTRIES.map((e) => [e.id, e]));

export function helpEntry(id: string): HelpEntry {
  const entry = HELP_REGISTRY.get(id);
  if (!entry) throw new Error(`Unknown help entry: ${id}`);
  return entry;
}

export function allHelpEntries(): HelpEntry[] {
  return [...ENTRIES];
}

/** Help entry for a bill version description, e.g. "Engrossed" -> term.engrossed. */
export function versionHelpId(description: string): string {
  const d = description.toLowerCase();
  if (d.includes("enrolled")) return "term.enrolled";
  if (d.includes("engrossed")) return "term.engrossed";
  if (d.includes("introduced")) return "term.introduced";
  // A committee report version may or may not be a committee substitute, so it
  // gets the general explanation of versions rather than a guess.
  return "reading.versions";
}

/**
 * What kind of slip an entry is, which sets its label and the color of its rule
 * (Figma: Help Mode v1 components). Derived from the entry id, so every entry
 * gets one without a field to keep in sync.
 */
export type HelpKind = "definition" | "status" | "effective" | "proposed" | "source" | "missing" | "guide";

const KIND_LABEL: Record<HelpKind, string> = {
  definition: "Definition",
  status: "What this status means",
  effective: "When it takes effect",
  proposed: "Proposed · not law",
  source: "Where this comes from",
  missing: "Why this is missing",
  guide: "How to",
};

export function helpKind(id: string): HelpKind {
  if (id === "term.effective-date" || id === "reading.effective-clause") return "effective";
  if (id === "term.vetoed") return "proposed";
  if (["system.missing-text", "system.missing-votes", "viz.unavailable", "document.pdf-only"].includes(id)) return "missing";
  if (["system.party-district", "system.coverage", "system.stale", "document.pdf-text", "viz.composition", "viz.party"].includes(id))
    return "source";
  if (id === "guide.status" || id === "viz.status" || id === "viz.outcome") return "status";
  if (id.startsWith("term.")) return "definition";
  return "guide";
}

export function helpKindLabel(kind: HelpKind, id?: string): string {
  if (kind === "guide" && id) {
    if (id.startsWith("involve.") || id === "guide.involved") return "How to take part";
    if (id.startsWith("search.")) return "How to search";
    if (id.startsWith("viz.") || id.startsWith("reading.") || id === "guide.history") return "How to read it";
    if (id.startsWith("system.")) return "About this notice";
  }
  return KIND_LABEL[kind];
}
