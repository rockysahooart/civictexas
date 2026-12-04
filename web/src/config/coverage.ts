// What the site holds and how often it is updated, stated once so every notice
// says the same thing. Verify against production before changing: these are
// factual claims shown to readers.
export const COVERAGE = {
  /** Full sentence for notices and the transparency page. */
  sessions: "Bills filed for the 90th Legislature (2027) and a selection of bills from the 89th Legislature (2025).",
  /** Fragment for "This site holds …" sentences. */
  short: "bills from the 90th Legislature and a selection from the 89th",
  /** Matches the schedule in .github/workflows/sync.yml. */
  frequency: "every three hours",
  /** Pages say a record may be out of date after this long without a successful check
   * (the watchdog alerts the owner at the same point; .github/workflows/watchdog.yml). */
  staleAfterHours: 6,
  /** A session this long past its end date is a final record: its history no longer changes. */
  finalAfterDays: 30,
} as const;
