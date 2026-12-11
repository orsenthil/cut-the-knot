/*
 * run_game_logic actions and saved-position reader for the Sieve of
 * Eratosthenes.
 *
 * Everything is computed by the game's real core
 * (eratosthenes-sieve/eratosthenes-sieve-core.js, copied into src/generated/
 * at build time as cores["eratosthenes-sieve"]). A position is
 * { n, used, next, finished }: the primes sieved with so far and the number on
 * the step button. A saved one is accepted only if pressing the button that
 * many times on a new grid of n really gives it. See _shared.ts for the module
 * shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface SieveState { n: number; used: number[]; next: number; finished: boolean; }

interface LastStep { p: number; fresh: number[]; again: number; }

interface SieveCoreType {
  UNCHECKED: number; PRIME: number; COMPOSITE: number;
  MIN_N: number; MAX_N: number; START_N: number;
  signs(state: SieveState): number[];
  start(options?: { n?: number }): SieveState;
  move(state: SieveState, m: string): SieveState | null;
  result(state: SieveState): string | null;
  lastStep(state: SieveState): LastStep | null;
  primes(state: SieveState): number[];
}

/* Cast through Record so this file typechecks with or without the generated entry. */
const core = (): SieveCoreType => {
  const entry = (cores as unknown as Record<string, { EratosthenesSieveCore: SieveCoreType } | undefined>)["eratosthenes-sieve"];
  if (!entry?.EratosthenesSieveCore) {
    throw new Error(
      'the generated cores have no "eratosthenes-sieve" entry (add "eratosthenes-sieve/eratosthenes-sieve-core.js": ' +
      '["EratosthenesSieveCore"] to scripts/build-index.mjs and rebuild)',
    );
  }
  return entry.EratosthenesSieveCore;
};

/** The longest list of newly struck numbers given in full. */
const SHOWN = 20;

/** The grid size from an action's arguments: a whole number the page allows. */
function sizeArg(C: SieveCoreType, args: Json): number {
  const n = num(args, "n", C.START_N);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(args.n)}`);
  }
  return n;
}

/** Every position from a new grid to the finished sieve, one per button press. */
function run(C: SieveCoreType, n: number): SieveState[] {
  const states = [C.start({ n })];
  for (;;) {
    const next = C.move(states[states.length - 1]!, "step");
    if (!next) return states;
    states.push(next);
  }
}

function stepOut(C: SieveCoreType, state: SieveState) {
  const last = C.lastStep(state);
  if (!last) return null;
  return {
    sievedWith: last.p,
    newlyStruck: last.fresh.length,
    firstNewlyStruck: last.fresh.slice(0, SHOWN),
    multiplesStruckEarlier: last.again,
  };
}

/** How many numbers are boxed, crossed (1 included) and still untouched. */
function counts(C: SieveCoreType, state: SieveState) {
  const sign = C.signs(state);
  return {
    boxedAsPrime: sign.filter((s) => s === C.PRIME).length,
    crossedOutIncluding1: sign.filter((s) => s === C.COMPOSITE).length,
    untouched: sign.filter((s) => s === C.UNCHECKED).length,
  };
}

export function actions(): GameActions {
  return {
    sieve: {
      describe:
        "Run the sieve on the numbers 1 to n (5 to 1000) with the real core. Reports each step (the prime used, how many numbers it struck for the first time, how many of its multiples were already struck), where it stops and why, and the primes found. `steps` stops after that many presses.",
      args: '{ "n": 100, "steps": 2 }',
      run: (args) => {
        const C = core();
        const n = sizeArg(C, args);
        const states = run(C, n);
        const total = states.length - 1;
        const steps = num(args, "steps", total);
        if (!Number.isInteger(steps) || steps < 0) {
          throw new Error(`argument "steps" must be a whole number, 0 or more, got ${JSON.stringify(args.steps)}`);
        }
        const taken = Math.min(steps, total);
        const state = states[taken]!;
        return {
          n,
          stepsTaken: taken,
          stepsToFinish: total,
          steps: states.slice(1, taken + 1).map((s) => stepOut(C, s)),
          next: state.next,
          finished: state.finished,
          squareRootRoundedDown: Math.trunc(Math.sqrt(n)),
          ...counts(C, state),
          primesBoxed: C.primes(state),
          note: state.finished
            ? `The next untouched number, ${state.next}, is larger than the square root of ${n}, so every untouched number was boxed at once.`
            : `The step button shows ${state.next}. It is a prime because no smaller prime struck it.`,
        };
      },
    },

    trace_number: {
      describe:
        "Follow one number through the sieve of 1 to n: at which step it is first struck out (and by which prime, its smallest prime factor), or when it is boxed as a prime.",
      args: '{ "n": 100, "number": 91 }',
      run: (args) => {
        const C = core();
        const n = sizeArg(C, args);
        const k = num(args, "number");
        if (!Number.isInteger(k) || k < 1 || k > n) {
          throw new Error(`argument "number" must be a whole number from 1 to n = ${n}, got ${JSON.stringify(args.number)}`);
        }
        const states = run(C, n);
        const total = states.length - 1;
        const step = states.findIndex((s) => C.signs(s)[k - 1] !== C.UNCHECKED);
        const sign = C.signs(states[step]!)[k - 1];
        if (k === 1) {
          return { n, number: k, fate: "crossed out from the start", step: 0, stepsToFinish: total, note: "1 is not a prime; the grid starts with it crossed out." };
        }
        const p = states[step]!.used[step - 1]!;
        if (sign === C.COMPOSITE) {
          return {
            n, number: k, fate: "struck out as composite", step, stepsToFinish: total,
            struckBy: p, factorisation: `${p} x ${k / p}`,
            note: `${p} is the smallest prime factor of ${k}, and it is no larger than the square root of ${k}.`,
          };
        }
        const bySieving = p === k;
        return {
          n, number: k, fate: "boxed as a prime", step, stepsToFinish: total,
          how: bySieving ? "it was the number on the button" : "boxed with everything left when the sieve stopped",
          note: bySieving
            ? `No smaller prime struck ${k}, so it is a prime.`
            : `${k} was never struck. A composite number up to ${n} has a prime factor no larger than the square root of ${n}, and all those primes had been used.`,
        };
      },
    },
  };
}

/** The saved position, accepted only if the core reaches it from a new grid. */
function savedState(C: SieveCoreType, state: Json): { saved: SieveState; states: SieveState[] } {
  const fail = (why: string): never => {
    throw new Error(`saved Sieve of Eratosthenes position ${why}`);
  };
  const { n, used, next, finished } = state;
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    fail(`needs a whole number "n" from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(n)}`);
  }
  if (!Array.isArray(used) || !used.every((p) => typeof p === "number" && Number.isInteger(p))) {
    fail(`needs "used", a list of the primes sieved with, got ${JSON.stringify(used)}`);
  }
  if (typeof next !== "number" || !Number.isInteger(next)) fail(`needs a whole number "next", got ${JSON.stringify(next)}`);
  if (typeof finished !== "boolean") fail(`needs "finished" to be true or false, got ${JSON.stringify(finished)}`);

  const states = run(C, n as number);
  const list = used as number[];
  const there = states[list.length];
  if (!there || there.used.join() !== list.join()) {
    fail(`"used" ${JSON.stringify(list)} is not how the sieve of ${n as number} goes`);
  }
  if (there!.next !== next || there!.finished !== finished) {
    fail(`should have next ${there!.next} and finished ${there!.finished} after ${list.length} steps, got ${JSON.stringify(next)} and ${JSON.stringify(finished)}`);
  }
  return { saved: there!, states };
}

/** What the core says about the grid the player has on screen. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sieve of Eratosthenes state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Sieve of Eratosthenes position must be an object { n, used, next, finished }");
  }
  const C = core();
  const { saved, states } = savedState(C, state);
  const taken = saved.used.length;
  return {
    n: saved.n,
    used: saved.used,
    next: saved.next,
    finished: saved.finished,
    result: C.result(saved),
    stepsTaken: taken,
    stepsLeft: states.length - 1 - taken,
    squareRootRoundedDown: Math.trunc(Math.sqrt(saved.n)),
    ...counts(C, saved),
    primesBoxed: C.primes(saved),
    lastStep: stepOut(C, saved),
    note: saved.finished
      ? `The sieve has stopped: ${saved.next} is larger than the square root of ${saved.n}, so everything left was boxed as prime. This is a demonstration with no win or loss.`
      : taken
        ? `The button shows ${saved.next}. Every untouched number below ${saved.next} x ${saved.next} = ${saved.next * saved.next} is already certain to be prime, since all smaller primes have been used.`
        : "A new grid: only 1 is crossed out, and the button shows 2.",
  };
}
