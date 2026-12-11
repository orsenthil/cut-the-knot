/*
 * run_game_logic actions and saved-position reader for Lucky Sieve.
 *
 * Everything is computed with the game's real core
 * (lucky-sieve/lucky-sieve-core.js, copied into src/generated/cores/ at build
 * time as cores["lucky-sieve"]). The lucky numbers (OEIS A000959) are what
 * survives this sieve: write 1 to N in a d by d table, cross out every second
 * number, then every third number still in the list, then every seventh...
 * Each press takes m = the first number still in the list after 1, marks it
 * lucky, and crosses out the m-th, 2m-th, ... entries (0-based m-1, then +m),
 * which is exactly every m-th number left. On the first press m = 2 and the
 * m-th entry is 2 itself, so its lucky mark is crossed by its own pass and 2
 * never shows as lucky; every later press starts beyond the lucky prefix and
 * adds one lucky number. The table is square, so it only sieves d*d numbers
 * (d from 2 to 30). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface SieveState {
  size: number;
  n: number;
  which: number[];
  luckies: number[];
  steps: number;
}

interface SavedPosition {
  size: number;
  steps: number;
  next: number | null;
  lucky: number[];
  crossed: number[];
}

interface SieveCoreType {
  UNMARKED: number;
  LUCKY: number;
  CROSSED: number;
  MIN_SIZE: number;
  MAX_SIZE: number;
  DEFAULT_SIZE: number;
  clampSize(size: unknown): number;
  start(options?: { size?: number }): SieveState;
  nextCandidate(state: SieveState): number;
  canStep(state: SieveState): boolean;
  step(state: SieveState): SieveState;
  finish(state: SieveState): SieveState;
  result(state: SieveState): string | null;
  luckyNumbers(state: SieveState): number[];
  crossedNumbers(state: SieveState): number[];
  position(state: SieveState): SavedPosition;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): SieveCoreType => {
  const entry = (cores as unknown as Record<string, { LuckySieveCore: SieveCoreType } | undefined>)["lucky-sieve"];
  if (!entry?.LuckySieveCore) {
    throw new Error(
      'the generated cores have no "lucky-sieve" entry yet: add ' +
      '"lucky-sieve/lucky-sieve-core.js": ["LuckySieveCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LuckySieveCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The table size from an action's arguments: a whole number the page offers. */
function sizeArg(C: SieveCoreType, args: Json): number {
  const size = num(args, "size", C.DEFAULT_SIZE);
  if (!Number.isInteger(size) || size < C.MIN_SIZE || size > C.MAX_SIZE) {
    throw new Error(`argument "size" must be a whole number from ${C.MIN_SIZE} to ${C.MAX_SIZE}, got ${JSON.stringify(args.size)}`);
  }
  return size;
}

/** The core's reading of a state, with the press sequence that led there. */
function summary(C: SieveCoreType, s: SieveState, presses: number[]) {
  const lucky = C.luckyNumbers(s);
  const crossed = C.crossedNumbers(s);
  const next = C.nextCandidate(s);
  const result = C.result(s);
  return {
    size: s.size,
    numbersConsidered: s.n,
    steps: s.steps,
    presses,
    next: next || null,
    lucky,
    luckyCount: lucky.length,
    crossedCount: crossed.length,
    stillInPlay: s.n - lucky.length - crossed.length,
    result,
    finished: result === "done",
  };
}

export function actions(): GameActions {
  return {
    sieve: {
      describe:
        "Press \"One step\" on a d by d table (d from 2 to 30, default 10): the first number still in the list after 1 becomes the press's m, and every m-th number left is crossed out. With `steps`, press that many times; without it, sieve to the end. Returns each press's m, the lucky numbers so far, the counts and the next m.",
      args: '{ "size": 10, "steps": 3 }',
      run: (args) => {
        const C = core();
        const size = sizeArg(C, args);
        const states = [C.start({ size })];
        while (C.canStep(states[states.length - 1]!)) states.push(C.step(states[states.length - 1]!));
        const total = states.length - 1;
        const steps = num(args, "steps", total);
        if (!Number.isInteger(steps) || steps < 0) {
          throw new Error(`argument "steps" must be a whole number, 0 or more, got ${JSON.stringify(args.steps)}`);
        }
        const taken = Math.min(steps, total);
        const s = states[taken]!;
        const presses: number[] = [];
        for (let i = 0; i < taken; i++) presses.push(C.nextCandidate(states[i]!));
        return {
          ...summary(C, s, presses),
          stepsToFinish: total,
          note: taken === total
            ? `The sieve is done on the ${size} by ${size} table: ${C.luckyNumbers(s).length} lucky numbers up to ${s.n}. This is a demo with nothing to win or lose.`
            : `The next press would take m = ${C.nextCandidate(s)}, the first number still in the list after 1.`,
        };
      },
    },

    lucky_numbers: {
      describe:
        "Sieve a square table just large enough for `limit` (1 to 900) to the end and list the lucky numbers up to it. The table is the game's own d by d shape (d from 2 to 30); extra numbers in a bigger table only affect numbers beyond `limit`, so the list is the game's answer for that range.",
      args: '{ "limit": 100 }',
      run: (args) => {
        const C = core();
        const limit = num(args, "limit");
        const max = C.MAX_SIZE * C.MAX_SIZE;
        if (!Number.isInteger(limit) || limit < 1 || limit > max) {
          throw new Error(`argument "limit" must be a whole number from 1 to ${max}, got ${JSON.stringify(args.limit)}`);
        }
        const size = C.clampSize(Math.ceil(Math.sqrt(limit)));
        const s = C.finish(C.start({ size }));
        const lucky = C.luckyNumbers(s).filter((x) => x <= limit);
        const crossed = C.crossedNumbers(s).filter((x) => x <= limit);
        return {
          limit,
          tableSize: size,
          numbersConsidered: s.n,
          steps: s.steps,
          lucky,
          luckyCount: lucky.length,
          crossedUpToLimit: crossed.length,
          lastLucky: lucky[lucky.length - 1],
          note: "1 is counted lucky because the sieve never crosses it. The survivors up to `limit` do not depend on how much bigger than `limit` the table is; a table smaller than `limit` would leave numbers out.",
        };
      },
    },
  };
}

/** The saved position, accepted only if pressing the button that many times on a new table really gives it. */
function savedState(C: SieveCoreType, state: Json): SieveState {
  const bad = (why: string): never => {
    throw new Error(`saved Lucky Sieve position: ${why}`);
  };
  const { size, steps, next, lucky, crossed } = state;
  if (!Number.isInteger(size) || (size as number) < C.MIN_SIZE || (size as number) > C.MAX_SIZE) {
    bad(`"size" must be a whole number from ${C.MIN_SIZE} to ${C.MAX_SIZE}, got ${JSON.stringify(size)}`);
  }
  const d = size as number;
  const n = d * d;
  if (!Number.isInteger(steps) || (steps as number) < 0) {
    bad(`"steps" must be a whole number, 0 or more, got ${JSON.stringify(steps)}`);
  }
  const list = (v: unknown, what: string): number[] => {
    if (!Array.isArray(v)) bad(`"${what}" must be an array of numbers, got ${JSON.stringify(v)}`);
    const out = (v as unknown[]).map((x, i) => {
      if (!Number.isInteger(x) || (x as number) < 1 || (x as number) > n) {
        bad(`"${what}"[${i}] must be a whole number from 1 to ${n}, got ${JSON.stringify(x)}`);
      }
      return x as number;
    });
    for (let i = 1; i < out.length; i++) {
      if (out[i]! <= out[i - 1]!) bad(`"${what}" must be increasing without repeats, got ${JSON.stringify(out)}`);
    }
    return out;
  };
  const luckyList = list(lucky, "lucky");
  const crossedList = list(crossed, "crossed");
  if (next !== null && (!Number.isInteger(next) || (next as number) < 1 || (next as number) > n)) {
    bad(`"next" must be null or a whole number from 1 to ${n}, got ${JSON.stringify(next)}`);
  }
  const stepsTaken = steps as number;
  let s = C.start({ size: d });
  for (let i = 0; i < stepsTaken && C.canStep(s); i++) s = C.step(s);
  if (s.steps !== stepsTaken) {
    bad(`"steps" is ${stepsTaken}, but the sieve on a ${d} by ${d} table finishes after ${s.steps}`);
  }
  const there = C.position(s);
  if (there.next !== next) {
    bad(`"next" should be ${JSON.stringify(there.next)} after ${stepsTaken} step(s), got ${JSON.stringify(next)}`);
  }
  if (there.lucky.join() !== luckyList.join()) {
    bad(`"lucky" should be ${JSON.stringify(there.lucky)} after ${stepsTaken} step(s), got ${JSON.stringify(luckyList)}`);
  }
  if (there.crossed.join() !== crossedList.join()) {
    bad(`"crossed" should be ${JSON.stringify(there.crossed)} after ${stepsTaken} step(s), got ${JSON.stringify(crossedList)}`);
  }
  return s;
}

/** What the core says about the table the player has on screen. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Lucky Sieve state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Lucky Sieve position must be an object { size, steps, next, lucky, crossed }");
  }
  const C = core();
  const s = savedState(C, state);
  const lucky = C.luckyNumbers(s);
  const crossed = C.crossedNumbers(s);
  const next = C.nextCandidate(s);
  const result = C.result(s);
  return {
    size: s.size,
    numbersConsidered: s.n,
    steps: s.steps,
    lucky,
    luckyCount: lucky.length,
    crossedCount: crossed.length,
    stillInPlay: s.n - lucky.length - crossed.length,
    next: next || null,
    result,
    finished: result === "done",
    note: result === "done"
      ? `The sieve is done: every number up to ${s.n} is either lucky or crossed out, so there is nothing left to sieve. This is a demo with nothing to win or lose.`
      : `There are ${s.n - lucky.length - crossed.length} numbers still in play. This is a demo with nothing to win or lose; it counts as done when no number is left to sieve.`,
  };
}
