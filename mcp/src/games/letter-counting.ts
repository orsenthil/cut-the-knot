/*
 * run_game_logic actions and saved-position reader for Letter Counting.
 *
 * Everything is computed with the game's real core
 * (letter-counting/letter-counting-core.js, copied into src/generated/cores/
 * at build time as cores["letter-counting"]). The sentence
 * "This sentence is composed of @0 vowels and @1 consonants." claims a pair
 * of numbers and spells them out too; only the spelled words are letters
 * (the bracketed digits and the punctuation are not, and y is a consonant),
 * so the pair of counts is a function F of the claimed pair. Pressing
 * Iterate replaces the claim by F(claim).
 *
 * No pair is a fixed point of F: checked over all 1000 x 1000 pairs for both
 * of the core's sentences, so the sentence can never be true and the page's
 * "Which is true!" message is unreachable with the number words counted. F
 * has short cycles instead: the orbit from the applet's start (123, 200)
 * enters the 2-cycle (21, 39) <-> (21, 41), and there is a second 2-cycle and
 * two 3-cycles. The page saves only the sentence, the two numbers and their
 * counts - its orbit list is page-local - so position() rebuilds the core
 * state and derives the orbit from the saved pair.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

interface Piece { text: string; named: number | null; }

/** The core's position: the sentence template, the two numbers and their range. */
interface LetterState {
  sentence: string;
  values: number[];
  min: number;
  max: number;
}

interface LetterCountingCoreType {
  MIN: number;
  MAX: number;
  START: number[];
  SENTENCES: { composed: string; contains: string };
  VOWELS: string[];
  CONSONANTS: string[];
  numberWords(value: number): string[];
  pieces(state: LetterState): Piece[];
  letters(text: string): number[];
  counts(state: LetterState): number[];
  isTrue(state: LetterState): boolean;
  iterate(state: LetterState): LetterState;
  increase(state: LetterState, index: number): LetterState;
  decrease(state: LetterState, index: number): LetterState;
  start(options?: { sentence?: string; values?: number[] }): LetterState;
  result(state: LetterState): string | null;
  simpleString(state: LetterState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LetterCountingCoreType => {
  const entry = (cores as unknown as Record<string, { LetterCountingCore: LetterCountingCoreType } | undefined>)["letter-counting"];
  if (!entry?.LetterCountingCore) {
    throw new Error(
      'the generated cores have no "letter-counting" entry yet: add ' +
      '"letter-counting/letter-counting-core.js": ["LetterCountingCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LetterCountingCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The two counts as named numbers: [vowels, consonants]. */
const pair = (counts: number[]): { vowels: number; consonants: number } =>
  ({ vowels: counts[0], consonants: counts[1] });

const inRange = (C: LetterCountingCoreType, v: number): boolean =>
  Number.isInteger(v) && v >= C.MIN && v <= C.MAX;

interface Cycle { startsAtStep: number; length: number; entries: string[]; }
interface OrbitReading extends Cycle { orbit: string[]; }

/** Where the orbit of a pair ends up: the pairs before the cycle, then the cycle itself. */
function cycleFrom(C: LetterCountingCoreType, s: LetterState): OrbitReading {
  const seen = new Map<string, number>();
  const path: string[] = [];
  let cur = s;
  while (!seen.has(C.simpleString(cur))) {
    seen.set(C.simpleString(cur), path.length);
    path.push(C.simpleString(cur));
    cur = C.iterate(cur);
  }
  const startsAtStep = seen.get(C.simpleString(cur)) as number;
  return {
    orbit: path.slice(0, startsAtStep),
    startsAtStep,
    length: path.length - startsAtStep,
    entries: path.slice(startsAtStep),
  };
}

/** The pair to use: `values`, or the applet's start when it is omitted. */
function valuesArg(C: LetterCountingCoreType, args: Json): number[] {
  if (args.values === undefined || args.values === null) return C.START.slice();
  const values = numArray(args, "values");
  if (values.length !== 2 || !values.every((v) => inRange(C, v))) {
    throw new Error(
      `argument "values" must be two whole numbers from ${C.MIN} to ${C.MAX}, got ${JSON.stringify(args.values)}`,
    );
  }
  return values;
}

/** The sentence to use: one of the core's own, or the page's when omitted. */
function sentenceArg(C: LetterCountingCoreType, args: Json): string {
  if (args.sentence === undefined || args.sentence === null) return C.SENTENCES.composed;
  const known = Object.values(C.SENTENCES);
  if (typeof args.sentence !== "string" || !known.includes(args.sentence)) {
    throw new Error(
      `argument "sentence" must be one of the core's sentences (${known.map((s) => JSON.stringify(s)).join(" or ")}), ` +
      `got ${JSON.stringify(args.sentence)}`,
    );
  }
  return args.sentence;
}

export function actions(): GameActions {
  return {
    counts: {
      describe:
        "Count the letters the sentence really has when it claims `values` [vowels, consonants], with the core: only the spelled-out number words count, not the bracketed digits. Returns the claimed pair, the actual vowel and consonant counts, whether the sentence is true, and the pair one press of Iterate would claim next.",
      args: '{ "values": [123, 200] }',
      run: (args) => {
        const C = core();
        const s = C.start({ sentence: sentenceArg(C, args), values: valuesArg(C, args) });
        const actual = C.counts(s);
        const next = C.iterate(s);
        return {
          sentence: s.sentence,
          claimed: pair(s.values),
          actual: pair(actual),
          sentenceIsTrue: C.isTrue(s),
          nextIterate: {
            values: next.values.slice(),
            counts: pair(C.counts(next)),
            text: C.simpleString(next),
          },
          note: "Only the spelled-out number words are letters; the bracketed values and punctuation are not counted, and y is a consonant. The sentence is true when each claimed number equals its letter count, which no pair achieves for the applet's sentences.",
        };
      },
    },

    iterate: {
      describe:
        "Press Iterate `steps` times (1 to 50) from the claimed pair `values`, stopping as soon as a pair repeats. Returns the orbit of pairs with their letter counts, the cycle it falls into and the final pair; no pair is ever true, so the orbit never settles.",
      args: '{ "values": [123, 200], "steps": 6 }',
      run: (args) => {
        const C = core();
        const sentence = sentenceArg(C, args);
        const values = valuesArg(C, args);
        const steps = num(args, "steps", 6);
        if (!Number.isInteger(steps) || steps < 1 || steps > 50) {
          throw new Error(`argument "steps" must be a whole number from 1 to 50, got ${JSON.stringify(args.steps)}`);
        }
        let s = C.start({ sentence, values });
        const seen = new Map<string, number>();
        const orbit: { step: number; text: string; values: number[]; counts: number[]; isTrue: boolean }[] = [];
        let cycle: Cycle | null = null;
        let presses = 0;
        for (let step = 0; step <= steps; step++) {
          const text = C.simpleString(s);
          const at = seen.get(text);
          if (at !== undefined) {
            cycle = { startsAtStep: at, length: step - at, entries: orbit.slice(at).map((e) => e.text) };
            break;
          }
          seen.set(text, step);
          orbit.push({ step, text, values: s.values.slice(), counts: C.counts(s), isTrue: C.isTrue(s) });
          if (step < steps) {
            s = C.iterate(s);
            presses++;
          }
        }
        const last = orbit[orbit.length - 1];
        return {
          sentence,
          start: values.slice(),
          steps,
          presses,
          stoppedEarly: cycle !== null,
          orbit,
          cycle,
          final: { values: last.values, counts: last.counts, text: last.text, isTrue: last.isTrue },
          note: "Each entry is the claim before the next press, with the letters the sentence really has; a press replaces the claim by those counts. The orbit stops at the first repeated pair, so once `cycle` is set every later press only repeats its entries.",
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: LetterCountingCoreType, state: Json): { state: LetterState; counts: number[] } {
  const bad = (why: string): never => {
    throw new Error(`saved Letter Counting position: ${why}`);
  };
  const { sentence, values, counts } = state;

  const known = Object.values(C.SENTENCES);
  if (typeof sentence !== "string" || !known.includes(sentence)) {
    bad(`"sentence" must be one of the core's sentences (${known.map((s) => JSON.stringify(s)).join(" or ")}), ` +
      `got ${JSON.stringify(sentence)}`);
  }
  const savedSentence = sentence as string;

  if (!Array.isArray(values) || values.length !== 2 || !values.every((v) => inRange(C, v))) {
    bad(`"values" must be two whole numbers from ${C.MIN} to ${C.MAX}, got ${JSON.stringify(values)}`);
  }
  const savedValues = values as number[];

  const s = C.start({ sentence: savedSentence, values: savedValues });
  const actual = C.counts(s);

  if (!Array.isArray(counts) || counts.length !== 2 || !counts.every((c) => Number.isInteger(c) && c >= 0)) {
    bad(`"counts" must be two whole numbers, got ${JSON.stringify(counts)}`);
  }
  const savedCounts = counts as number[];
  if (savedCounts[0] !== actual[0] || savedCounts[1] !== actual[1]) {
    bad(`"counts" ${JSON.stringify(savedCounts)} are not the sentence's letter counts ${JSON.stringify(actual)}`);
  }
  return { state: s, counts: savedCounts };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Letter Counting state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Letter Counting position must be an object with sentence, values and counts");
  }
  const C = core();
  const saved = savedState(C, state);
  const s = saved.state;
  const actual = C.counts(s);
  const next = C.iterate(s);
  const result = C.result(s);
  return {
    valid: true,
    sentence: s.sentence,
    claimed: pair(s.values),
    actual: pair(actual),
    savedCounts: pair(saved.counts),
    sentenceIsTrue: C.isTrue(s),
    nextIterate: {
      values: next.values.slice(),
      counts: pair(C.counts(next)),
      text: C.simpleString(next),
      sentenceIsTrue: C.isTrue(next),
    },
    cycle: cycleFrom(C, s),
    result,
    finished: result === "done",
    note: "Only the spelled-out number words count as letters; the bracketed digits do not. claimed is what the sentence says, actual is what it really has, and nextIterate is one press of Iterate. cycle.orbit lists the pairs before the cycle, then cycle.entries repeats with length. No pair makes the sentence true, so finished (the page's .done status) is never reached: this is a demo with nothing to win.",
  };
}
