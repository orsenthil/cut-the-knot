/*
 * run_game_logic actions and saved-position reader for black-hole.
 *
 * Each action calls the game's real core (black-hole/ in the site), copied
 * into src/generated/cores/ at build time. See _shared.ts for the shape.
 * The page saves the core state itself with Track.state: base, digits,
 * power, autonomous, digitValues (most significant first), maxIter, explored.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

interface State {
  base: number;
  digits: number;
  power: number;
  autonomous: boolean;
  digitValues: number[];
  maxIter: number;
  explored: boolean;
}

interface Sequence {
  terms: string[];
  found: boolean;
  cutShort: boolean;
  cycle: string[];
  cycleStart: number;
  fixedPoint: string | null;
  iterations: number;
}

interface Core {
  GLYPHS: string;
  BASE: { min: number; max: number; def: number };
  LENGTH: { min: number; max: number; def: number };
  POWER: { min: number; max: number; def: number };
  MAX_ITER: number;
  start: (options?: Record<string, unknown>) => State;
  format: (state: State) => string;
  value: (state: State) => bigint;
  editDigit: (state: State, index: number, direction: number) => State;
  nextValue: (n: bigint, base: number, power: number) => bigint;
  sequence: (state: State, maxIter?: number) => Sequence;
  result: (state: State) => string | null;
}

const core = (): Core => {
  const entry = (cores as unknown as Record<string, { BlackHoleCore?: Core }>)["black-hole"];
  if (!entry?.BlackHoleCore) {
    throw new Error('the "black-hole" core is not loaded (add "black-hole/black-hole-core.js" to CORES in scripts/build-index.mjs and rebuild)');
  }
  return entry.BlackHoleCore;
};

/** A whole-number argument in [min, max], or a clear error. */
function intIn(args: Json, key: string, fallback: number, min: number, max: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n)) {
    throw new Error(`argument "${key}" must be a whole number, got ${JSON.stringify(n)}`);
  }
  if (n < min || n > max) {
    throw new Error(`argument "${key}" must be between ${min} and ${max}, got ${n}`);
  }
  return n;
}

function boolIn(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function validateDigits(C: Core, ds: number[], base: number): number[] {
  if (ds.length < C.LENGTH.min || ds.length > C.LENGTH.max) {
    throw new Error(`"digitValues" must have between ${C.LENGTH.min} and ${C.LENGTH.max} digits, got ${ds.length}`);
  }
  ds.forEach((d, i) => {
    if (!Number.isInteger(d) || d < 0 || d >= base) {
      throw new Error(`"digitValues"[${i}] must be a whole number from 0 to ${base - 1} in base ${base}, got ${JSON.stringify(d)}`);
    }
  });
  return ds;
}

function validateValue(C: Core, value: unknown, base: number): string {
  let text: string;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`"value" must be a non-negative whole number or a string of digits, got ${JSON.stringify(value)}`);
    }
    text = String(value);
  } else if (typeof value === "string") {
    text = value.trim().toUpperCase();
  } else {
    throw new Error(`"value" must be a string of digits in base ${base} (or a non-negative whole number), got ${JSON.stringify(value)}`);
  }
  if (!text) throw new Error(`"value" must have at least one digit`);
  if (text.length > C.LENGTH.max) {
    throw new Error(`"value" must have at most ${C.LENGTH.max} digits, got ${text.length}`);
  }
  for (const ch of text) {
    const v = C.GLYPHS.indexOf(ch);
    if (v < 0 || v >= base) {
      throw new Error(`"value" digit "${ch}" is not a digit in base ${base} (digits are 0-${C.GLYPHS[base - 1]})`);
    }
  }
  return text;
}

/** The options every action shares, validated against the core's own ranges. */
function readOptions(C: Core, args: Json) {
  return {
    base: intIn(args, "base", C.BASE.def, C.BASE.min, C.BASE.max),
    power: intIn(args, "power", C.POWER.def, C.POWER.min, C.POWER.max),
    autonomous: boolIn(args, "autonomous", false),
    maxIter: intIn(args, "maxIter", C.MAX_ITER, 0, 1000),
  };
}

/** What the core says about one starting number: the run and where it ends. */
function outcome(C: Core, state: State, seq: Sequence) {
  const firstStep =
    seq.terms.length > 1
      ? {
          digits: [...seq.terms[0]],
          powers: [...seq.terms[0]].map((ch) => (BigInt(C.GLYPHS.indexOf(ch)) ** BigInt(state.power)).toString()),
          sum: C.nextValue(C.value(state), state.base, state.power).toString(),
          expression: `${[...seq.terms[0]].map((ch) => `${ch}^${state.power}`).join(" + ")} = ${seq.terms[1]}`,
        }
      : null;

  let note: string;
  if (seq.fixedPoint !== null) {
    const happy = state.base === 10 && state.power === 2 && seq.fixedPoint === "1";
    note = `Starting from ${seq.terms[0]}, the numbers reach ${seq.fixedPoint} and stay there` +
      (happy ? ` — ${seq.terms[0]} is a happy number` : ``) + `.`;
  } else if (seq.found) {
    note = seq.cycle.length <= 6
      ? `Starting from ${seq.terms[0]}, the numbers fall into the repeating cycle ${seq.cycle.join("→")}→${seq.cycle[0]}.`
      : `Starting from ${seq.terms[0]}, the numbers fall into a repeating cycle of ${seq.cycle.length} numbers, beginning ${seq.cycle.slice(0, 3).join("→")} and eventually returning to ${seq.cycle[0]}.`;
  } else {
    note = `Starting from ${seq.terms[0]}, no number repeats within ${state.maxIter} steps (cut short).`;
  }
  // Cubing decimal digits preserves the residue mod 3 (d^3 ≡ d mod 3), the
  // invariant that decides which class of ending a number can reach.
  const mod3Residue = state.base === 10 && state.power === 3 ? Number(C.value(state) % 3n) : null;

  return {
    terms: seq.terms,
    firstStep,
    iterations: seq.iterations,
    found: seq.found,
    cutShort: seq.cutShort,
    cycle: seq.cycle,
    cycleStart: seq.cycleStart,
    cycleLength: seq.cycle.length,
    fixedPoint: seq.fixedPoint,
    mod3Residue,
    note,
  };
}

export function actions(): GameActions {
  return {
    sequence: {
      describe:
        "Repeat the page's rule — replace the number by the sum of its digits (read in the given base) each raised to the given power — until a term repeats or maxIter steps are used; this is how a run can fall into a fixed point (a black hole) or a cycle that never ends. Give the start as \"value\" (digits in that base, such as \"1127\", or \"12\" in base 3) or as \"digitValues\" (digit values, most significant first); returns every term, the first-step sum broken into powers, and the fixed point or cycle reached.",
      args: '{ "value": "1127", "base": 10, "power": 2 }',
      run: (args) => {
        const C = core();
        const opts = readOptions(C, args);
        const hasValue = args.value !== undefined;
        const hasDigits = args.digitValues !== undefined;
        if (hasValue === hasDigits) {
          throw new Error(`give exactly one of "value" and "digitValues" (got ${hasValue ? "both" : "neither"})`);
        }
        const state = hasDigits
          ? C.start({ ...opts, digitValues: validateDigits(C, numArray(args, "digitValues"), opts.base) })
          : C.start({ ...opts, value: validateValue(C, args.value, opts.base) });
        return {
          base: state.base,
          power: state.power,
          autonomous: state.autonomous,
          maxIter: state.maxIter,
          startingNumber: C.format(state),
          value: C.value(state).toString(),
          digitValues: state.digitValues,
          ...outcome(C, state, C.sequence(state)),
        };
      },
    },

    edit_digit: {
      describe:
        "Apply one click to a starting number exactly as the page does: direction 1 raises a digit, -1 lowers it, wrapping within the base and — unless \"autonomous\" is true — carrying or borrowing into the digits on its left. \"digitValues\" is most significant first and \"index\" counts from the left; returns the edited starting number, which digits changed, and where its sequence then ends (fixed point or cycle).",
      args: '{ "digitValues": [1, 2, 9, 9], "index": 3, "direction": 1, "base": 10, "power": 2 }',
      run: (args) => {
        const C = core();
        const opts = readOptions(C, args);
        if (args.digitValues === undefined) {
          throw new Error(`missing required argument "digitValues" (digit values, most significant first)`);
        }
        const digitValues = validateDigits(C, numArray(args, "digitValues"), opts.base);
        if (args.index === undefined) throw new Error(`missing required argument "index" (0 = leftmost digit)`);
        const index = intIn(args, "index", 0, 0, digitValues.length - 1);
        const direction = num(args, "direction");
        if (direction !== 1 && direction !== -1) {
          throw new Error(`argument "direction" must be 1 (up) or -1 (down), got ${JSON.stringify(direction)}`);
        }
        const before = C.start({ ...opts, digitValues });
        const after = C.editDigit(before, index, direction);
        const changedIndices = after.digitValues
          .map((d, i) => (d !== before.digitValues[i] ? i : -1))
          .filter((i) => i >= 0);
        return {
          base: after.base,
          power: after.power,
          autonomous: after.autonomous,
          index,
          direction,
          before: C.format(before),
          after: C.format(after),
          digitValues: after.digitValues,
          value: C.value(after).toString(),
          changedIndices,
          carried: changedIndices.length > 1,
          ...outcome(C, after, C.sequence(after)),
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page (Track.state(state),
 * the core state itself): the starting number on screen and the whole run it
 * produces — first-step sum, ending fixed point or cycle, and, for decimal
 * cubes, the mod-3 residue the run keeps throughout.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported black-hole state version ${stateVersion}; this reader understands version 1`);
  }
  const C = core();
  const base = intIn(state, "base", C.BASE.def, C.BASE.min, C.BASE.max);
  const power = intIn(state, "power", C.POWER.def, C.POWER.min, C.POWER.max);
  const maxIter = intIn(state, "maxIter", C.MAX_ITER, 0, 1000);
  if (!Array.isArray(state.digitValues)) {
    throw new Error(`saved black-hole position has no "digitValues" array`);
  }
  const digitValues = validateDigits(C, numArray(state, "digitValues"), base);
  if (state.digits !== undefined) {
    const digits = intIn(state, "digits", digitValues.length, C.LENGTH.min, C.LENGTH.max);
    if (digits !== digitValues.length) {
      throw new Error(`saved black-hole position says ${digits} digits but holds ${digitValues.length} digit values`);
    }
  }
  const rebuilt = C.start({
    base,
    power,
    autonomous: boolIn(state, "autonomous", false),
    maxIter,
    digitValues,
    explored: boolIn(state, "explored", false),
  });
  return {
    base: rebuilt.base,
    power: rebuilt.power,
    digits: rebuilt.digits,
    autonomous: rebuilt.autonomous,
    maxIter: rebuilt.maxIter,
    explored: rebuilt.explored,
    result: C.result(rebuilt),
    digitValues: rebuilt.digitValues,
    startingNumber: C.format(rebuilt),
    value: C.value(rebuilt).toString(),
    ...outcome(C, rebuilt, C.sequence(rebuilt)),
  };
}
