/**
 * The front page headline's typing, as a small state machine with no timers or DOM, so the sequence can be tested on
 * its own (components/edition/typewriter-headline.tsx runs it). One sentence is typed left to right, held, deleted to
 * nothing, and after a short rest the next sentence is typed; after the last, the first again.
 *
 * `shown` counts characters (code points, so a curly apostrophe is one), never measured widths: the full sentence is
 * always laid out, and only how much of it is visible changes.
 */

export type Phase = "typing" | "holding" | "deleting" | "resting";

export interface TypewriterState {
  /** Which sentence, as an index into the list. */
  phrase: number;
  /** How many of its characters are visible. */
  shown: number;
  phase: Phase;
}

/**
 * Milliseconds each state is shown before the next. Calm and readable: typing at about 14 characters a second,
 * deleting twice as fast (as a held backspace does), and a pause long enough to read a sentence of seven words.
 */
export const TIMING = {
  type: 70,
  delete: 35,
  hold: 2600,
  rest: 500,
} as const;

/** The characters of a sentence, as the typing counts them. */
export const charactersOf = (text: string): string[] => Array.from(text);

/** The start: the first sentence already in full, as the server renders it, so nothing is empty on arrival. */
export const initialState = (lengths: readonly number[], phrase = 0): TypewriterState => ({
  phrase,
  shown: lengths[phrase] ?? 0,
  phase: "holding",
});

/** How long `state` stays on screen. */
export function delayOf(state: TypewriterState): number {
  switch (state.phase) {
    case "typing":
      return TIMING.type;
    case "holding":
      return TIMING.hold;
    case "deleting":
      return TIMING.delete;
    case "resting":
      return TIMING.rest;
  }
}

/** The state after `state`, given each sentence's length in characters. */
export function advance(state: TypewriterState, lengths: readonly number[]): TypewriterState {
  const length = lengths[state.phrase] ?? 0;
  switch (state.phase) {
    case "typing": {
      const shown = Math.min(state.shown + 1, length);
      return { ...state, shown, phase: shown >= length ? "holding" : "typing" };
    }
    case "holding":
    case "deleting": {
      const shown = Math.max(state.shown - 1, 0);
      return { ...state, shown, phase: shown === 0 ? "resting" : "deleting" };
    }
    case "resting": {
      const phrase = (state.phrase + 1) % Math.max(lengths.length, 1);
      const next = lengths[phrase] ?? 0;
      return { phrase, shown: Math.min(1, next), phase: next <= 1 ? "holding" : "typing" };
    }
  }
}

/**
 * Where a word stands in a sentence, as [start, end) character ranges, matching whole words only and ignoring case:
 * "you" is found in "for you in Texas" but not in "your life". The headline sets the reader it speaks to, "you", in
 * cobalt.
 */
export function rangesOf(chars: readonly string[], word: string): [number, number][] {
  const target = charactersOf(word.toLowerCase());
  const letter = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
  const out: [number, number][] = [];
  for (let i = 0; i + target.length <= chars.length; i++) {
    if (!target.every((c, j) => chars[i + j].toLowerCase() === c)) continue;
    if (letter(chars[i - 1]) || letter(chars[i + target.length])) continue;
    out.push([i, i + target.length]);
  }
  return out;
}
