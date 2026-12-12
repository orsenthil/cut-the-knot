/*
 * run_game_logic actions and saved-position reader for OET (Even, Odd, Total).
 *
 * Everything is computed with the game's real core (oet/oet-core.js, copied
 * into src/generated/cores/ at build time as cores["oet"]). One step replaces a
 * digit string by three numbers written side by side in the base: E, the count
 * of its even digits; O, the count of its odd digits; and E+O, the count of all
 * of them. Digits are 0-9 then A-Z, the base runs 2 to 36, and repeating the
 * step always reaches a fixed point or a short cycle: in base ten every start
 * settles on 123, because 123 has one even digit, two odd digits and three in
 * all, so the step writes 123 again.
 *
 * The page saves the core position itself with Track.state:
 * digits (most significant first), base and connected (whether a digit wheel
 * that wraps carries into its neighbour). OET is a demo with nothing to win or
 * lose, so result and finished are null. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

/** The core's position: the digit values, the base and the wheel behaviour. */
interface OetState {
  digits: number[];
  base: number;
  maxIter: number;
  connected: boolean;
}

/** The whole run: the starting string, each step, and the first repeat again at the end. */
interface OetRun {
  values: string[];
  cycleStart: number;
}

interface OetCoreType {
  MIN_BASE: number;
  MAX_BASE: number;
  MAX_LENGTH: number;
  MAX_ITER: number;
  text(digits: number[]): string;
  counts(digits: number[]): { even: number; odd: number };
  step(digits: number[], base: number): number[];
  iterate(state: OetState): OetRun;
  start(options?: { digits?: number[]; base?: number; connected?: boolean; maxIter?: number }): OetState;
  bump(state: OetState, index: number, delta: number): OetState | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): OetCoreType => {
  const entry = (cores as unknown as Record<string, { OetCore: OetCoreType } | undefined>)["oet"];
  if (!entry?.OetCore) {
    throw new Error(
      'the generated cores have no "oet" entry yet: add ' +
      '"oet/oet-core.js": ["OetCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.OetCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

type Fail = (why: string) => never;

/** An error raiser for one context: "" for action arguments, a prefix for a saved position. */
const failer = (prefix: string): Fail => (why) => {
  throw new Error(prefix + why);
};

/** `base`, a whole number in the core's own 2..36 range (default 10, the page's). */
function readBase(C: OetCoreType, args: Json, bad: Fail): number {
  const raw = args["base"] ?? 10;
  const base = Number(raw);
  if (!Number.isInteger(base) || base < C.MIN_BASE || base > C.MAX_BASE) {
    bad(`"base" must be a whole number from ${C.MIN_BASE} to ${C.MAX_BASE}, got ${JSON.stringify(raw)}`);
  }
  return base;
}

/** `digits`, most significant first: 1 to 40 whole digit values, each below the base. */
function readDigits(C: OetCoreType, args: Json, base: number, bad: Fail): number[] {
  const raw = args["digits"];
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > C.MAX_LENGTH) {
    bad(`"digits" must be an array of 1 to ${C.MAX_LENGTH} digit values, got ${JSON.stringify(raw)}`);
  }
  return raw.map((v: unknown, i: number) => {
    const d = Number(v);
    if (!Number.isInteger(d) || d < 0 || d >= base) {
      bad(`"digits"[${i}] must be a whole number from 0 to ${base - 1} in base ${base}, got ${JSON.stringify(v)}`);
    }
    return d;
  });
}

/** `connected`: true or false (the page's "Autonomous digits" box unchecked means true). */
function readConnected(args: Json, bad: Fail, fallback?: boolean): boolean {
  const v = args["connected"];
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v !== "boolean") {
    bad(`"connected" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/**
 * What the core says about one position: the counts of the starting number,
 * the next number, the whole run, and the cycle (or fixed point) it ends in.
 */
function summary(C: OetCoreType, state: OetState): Json {
  const { even, odd } = C.counts(state.digits);
  const run = C.iterate(state);
  // values ends with the first repeated string again, so the cycle is the
  // entries from cycleStart up to (not including) that last repeat.
  const cycle = run.cycleStart >= 0 ? run.values.slice(run.cycleStart, run.values.length - 1) : [];
  return {
    number: C.text(state.digits),
    base: state.base,
    even,
    odd,
    total: even + odd,
    next: C.text(C.step(state.digits, state.base)),
    sequence: run.values,
    cycleStart: run.cycleStart,
    iterations: run.cycleStart >= 0 ? run.values.length - 1 - run.cycleStart : null,
    cycle,
    attractor: cycle.length ? cycle.join("→") : null,
    fixedPoint: cycle.length === 1 ? cycle[0] : null,
    cutShort: run.cycleStart < 0,
  };
}

const note = (C: OetCoreType): string =>
  "Each step writes E (how many digits are even), O (how many are odd) and E+O side by side in the base: " +
  "digits are 0-9 then A-Z, the base is 2 to 36. The run stops at the first repeated number, so the last " +
  `entry loops back to sequence[cycleStart] (or no repeat was found within ${C.MAX_ITER} steps); cycle is that loop and attractor is it written out.`;

export function actions(): GameActions {
  return {
    sequence: {
      describe:
        "Iterate OET from a starting number given as digit values (most significant first) in `base` (2 to 36): each step replaces the number by E (its even digit count), O (its odd digit count) and E+O, written side by side. Returns the counts, the next number, the whole sequence and the cycle or fixed point it settles into.",
      args: '{ "digits": [6, 8, 6, 3, 3, 8, 2, 2, 2, 6], "base": 10 }',
      run: (args) => {
        const C = core();
        const bad = failer("");
        const base = readBase(C, args, bad);
        const digits = readDigits(C, args, base, bad);
        const s = C.start({ digits, base });
        return { ...summary(C, s), note: note(C) };
      },
    },

    bump: {
      describe:
        "Press one digit wheel of the starting number as the page does: `index` 0 is the leftmost digit, `delta` 1 raises it and -1 lowers it, and with `connected` true (the default) a digit that wraps carries into its left neighbour. Returns the number before and after, which digits changed, and where each one's run ends.",
      args: '{ "digits": [6, 8, 6, 3, 3, 8, 2, 2, 2, 6], "base": 10, "index": 9, "delta": 1, "connected": true }',
      run: (args) => {
        const C = core();
        const bad = failer("");
        const base = readBase(C, args, bad);
        const digits = readDigits(C, args, base, bad);
        const connected = readConnected(args, bad, true);
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 0 || index >= digits.length) {
          throw new Error(`argument "index" must be a whole number from 0 to ${digits.length - 1}, got ${JSON.stringify(index)}`);
        }
        const delta = num(args, "delta");
        if (!Number.isInteger(delta) || delta === 0) {
          throw new Error(`argument "delta" must be a non-zero whole number (1 raises, -1 lowers), got ${JSON.stringify(delta)}`);
        }
        const before = C.start({ digits, base, connected });
        const after = C.bump(before, index, delta);
        if (!after) throw new Error(`the digit at index ${index} cannot move by ${delta}`);
        const changedIndices = after.digits
          .map((d, i) => (d !== before.digits[i] ? i : -1))
          .filter((i) => i >= 0);
        return {
          index,
          delta,
          connected,
          before: summary(C, before),
          after: summary(C, after),
          changedIndices,
          carried: changedIndices.length > 1,
          note:
            "A connected wheel carries like an odometer, so raising a 9 can change several digits; an autonomous one " +
            "wraps in place. " + note(C),
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page (Track.state of
 * digits, base and connected): the starting number, its even/odd/total counts,
 * the next number, and the run with the cycle it repeats.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported OET state version ${stateVersion}; this reader understands version 1`);
  }
  if (!isPlain(state)) {
    throw new Error("saved OET position must be an object with digits, base and connected");
  }
  const C = core();
  const bad = failer("saved OET position: ");
  const base = readBase(C, state, bad);
  const digits = readDigits(C, state, base, bad);
  const connected = readConnected(state, bad);
  const s = C.start({ digits, base, connected });
  return {
    valid: true,
    digits: s.digits,
    base: s.base,
    connected: s.connected,
    ...summary(C, s),
    result: null,
    finished: null,
    note:
      "OET is an exploration with nothing to win or lose, so result and finished are null; the page marks the run " +
      "done once it loops, which is when cutShort is false. " + note(C),
  };
}
