import { describe, expect, it } from "vitest";
import { advance, charactersOf, delayOf, initialState, rangesOf, TIMING, type TypewriterState } from "./typewriter";
import { keepLastWordsTogether } from "./typography";

const PHRASES = ["What could change for you in Texas?", "Explore legislation relevant to your life.", "Know what’s being proposed on your behalf."];
const lengths = PHRASES.map((p) => charactersOf(p).length);

/** Every state from `from` until the cycle has returned to the same sentence, held in full. */
function cycle(from: TypewriterState, max = 1000): TypewriterState[] {
  const seen = [from];
  let s = from;
  for (let i = 0; i < max; i++) {
    s = advance(s, lengths);
    seen.push(s);
    if (s.phrase === from.phrase && s.phase === "holding") return seen;
  }
  throw new Error("no cycle");
}

describe("typewriter", () => {
  it("starts with the first sentence in full, as the server renders it", () => {
    expect(initialState(lengths)).toEqual({ phrase: 0, shown: lengths[0], phase: "holding" });
  });

  it("deletes the whole sentence, one character at a time, before typing the next", () => {
    const states = cycle(initialState(lengths));
    const first = states.slice(0, states.findIndex((s) => s.phrase !== 0));
    expect(first.map((s) => s.shown)).toEqual([...Array(lengths[0] + 1).keys()].reverse());
    expect(first.at(-1)).toEqual({ phrase: 0, shown: 0, phase: "resting" });
  });

  it("types left to right, one character at a time, then holds the full sentence", () => {
    const states = cycle(initialState(lengths));
    const second = states.filter((s) => s.phrase === 1);
    const typing = second.filter((s) => s.phase === "typing").map((s) => s.shown);
    expect(typing).toEqual([...Array(lengths[1]).keys()].slice(1));
    expect(second.find((s) => s.phase === "holding")).toEqual({ phrase: 1, shown: lengths[1], phase: "holding" });
  });

  it("goes through the sentences in order and back to the first, forever", () => {
    const states = cycle(initialState(lengths));
    const order = states.map((s) => s.phrase).filter((p, i, all) => p !== all[i - 1]);
    expect(order).toEqual([0, 1, 2, 0]);
    // A second lap is the same as the first.
    const again = cycle(states.at(-1)!);
    expect(again).toEqual(states);
  });

  it("holds each sentence once, and only in full", () => {
    const held = cycle(initialState(lengths)).slice(1).filter((s) => s.phase === "holding");
    expect(held).toEqual(PHRASES.map((_, i) => ({ phrase: (i + 1) % 3, shown: lengths[(i + 1) % 3], phase: "holding" })));
  });

  it("is calm: readable typing, faster deleting, a pause to read, and a short rest", () => {
    expect(TIMING.type).toBeGreaterThanOrEqual(50);
    expect(TIMING.type).toBeLessThanOrEqual(100);
    expect(TIMING.delete).toBeLessThan(TIMING.type);
    expect(TIMING.hold).toBeGreaterThanOrEqual(2000);
    expect(TIMING.rest).toBeLessThan(TIMING.hold);
    expect(delayOf({ phrase: 0, shown: 3, phase: "typing" })).toBe(TIMING.type);
    expect(delayOf({ phrase: 0, shown: 3, phase: "deleting" })).toBe(TIMING.delete);
    // One lap of all three sentences takes under half a minute.
    const lap = cycle(initialState(lengths)).slice(0, -1).reduce((ms, s) => ms + delayOf(s), 0);
    expect(lap).toBeGreaterThan(15_000);
    expect(lap).toBeLessThan(30_000);
  });

  it("counts a curly apostrophe as one character", () => {
    expect(charactersOf("what’s")).toHaveLength(6);
  });

  it("never leaves one word alone on a sentence's last line", () => {
    for (const p of PHRASES) expect(keepLastWordsTogether(p)).toMatch(/\u00a0\S+$/);
  });

  it("finds the word “you” whole, wherever it stands, and not inside “your”", () => {
    const at = (text: string) => rangesOf(charactersOf(text), "you");
    expect(at(PHRASES[0])).toEqual([[22, 25]]);
    expect(at(PHRASES[1])).toEqual([]);
    expect(at(PHRASES[2])).toEqual([]);
    expect(at("You, and you\u00a0too; youth")).toEqual([[0, 3], [9, 12]]);
    expect(at("you’re")).toEqual([[0, 3]]);
  });
});
