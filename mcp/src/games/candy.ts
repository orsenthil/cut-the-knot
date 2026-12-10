/*
 * run_game_logic actions and saved-position reader for candy.
 *
 * Each action calls the game's real core (candy/ in the site), copied into
 * src/generated/cores/ at build time: the half-sharing step, its travelling
 * packets and the run that follows a circle until it settles or loops.
 * See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["candy"].CandyCore;

type CandyRun = {
  equalAt?: number;
  value?: number;
  loopAt?: number;
  period?: number;
  unknown?: boolean;
};

/** Validate a circle of dot values the way the page constrains it: 3..20 whole numbers. */
function readValues(source: Json): number[] {
  const C = core();
  const values = numArray(source, "values");
  if (values.length < C.MIN_N || values.length > C.MAX_N) {
    throw new Error(
      `"values" must have from ${C.MIN_N} to ${C.MAX_N} dots, got ${values.length}`,
    );
  }
  for (let i = 0; i < values.length; i++) {
    if (!Number.isSafeInteger(values[i])) {
      throw new Error(`"values"[${i}] must be a whole number, got ${JSON.stringify(values[i])}`);
    }
  }
  return values;
}

/** The page's Symmetric switch: absent means one-sided sharing. */
function readSymmetric(source: Json): boolean {
  if (source.symmetric === undefined || source.symmetric === null) return false;
  if (typeof source.symmetric !== "boolean") {
    throw new Error(`"symmetric" must be true or false, got ${JSON.stringify(source.symmetric)}`);
  }
  return source.symmetric;
}

function readMaxSteps(args: Json): number {
  const maxSteps = num(args, "maxSteps", 10000);
  if (!Number.isSafeInteger(maxSteps) || maxSteps < 0 || maxSteps > 10000) {
    throw new Error(`"maxSteps" must be a whole number from 0 to 10000, got ${JSON.stringify(maxSteps)}`);
  }
  return maxSteps;
}

const totalOf = (values: number[]) => values.reduce((a, b) => a + b, 0);

function outcomeNote(values: number[], symmetric: boolean, outcome: CandyRun): string {
  const mode = symmetric ? "Symmetric (two-sided) sharing" : "One-sided sharing";
  if (outcome.equalAt !== undefined) {
    if (outcome.equalAt === 0) {
      return `${mode} is already settled: every dot holds ${outcome.value}.`;
    }
    return `${mode} reaches all ${outcome.value}s after ${outcome.equalAt} step${outcome.equalAt === 1 ? "" : "s"} (total ${totalOf(values)} -> ${outcome.value! * values.length}; the teacher's top-ups can grow it).`;
  }
  if (outcome.loopAt !== undefined) {
    return `${mode} never settles: the circle at step ${outcome.loopAt} repeats the circle from step ${outcome.loopAt - outcome.period!}, so it loops with period ${outcome.period}.`;
  }
  return `${mode} neither settled nor repeated within the step cap.`;
}

export function actions(): GameActions {
  return {
    one_step: {
      describe:
        "Applies one Candy step: each dot keeps half of its own number and receives half of the next dot's (or, with `symmetric` true, half of each neighbour and keeps none), plus 1 when the landing total is odd. Returns the travelling half-packets, what each dot retained, the new circle, and the totals before and after.",
      args: '{ "values": [2, 0, 0], "symmetric": false }',
      run: (args) => {
        const C = core();
        const values = readValues(args);
        const symmetric = readSymmetric(args);
        const n = values.length;
        const nextValues = C.step(values, symmetric);
        const rawTotals = values.map((_, i) =>
          symmetric
            ? C.half(values[(i - 1 + n) % n]) + C.half(values[(i + 1) % n])
            : C.half(values[i]) + C.half(values[(i + 1) % n]),
        );
        return {
          values,
          symmetric,
          retained: C.retained(values, symmetric),
          packets: C.moves(values, symmetric),
          rawTotals,
          teacherAddsPerDot: rawTotals.map((raw, i) => nextValues[i] - raw),
          nextValues,
          totalBefore: totalOf(values),
          totalAfter: totalOf(nextValues),
          smallestBefore: Math.min(...values),
          largestBefore: Math.max(...values),
          allEqualBefore: C.isAllEqual(values),
          allEqualAfter: C.isAllEqual(nextValues),
          note: `After any step every number is even, because an odd landing total gains 1 from the teacher: ${values.join(", ")} -> ${nextValues.join(", ")}.`,
        };
      },
    },

    run_to_settle: {
      describe:
        "Follows repeated Candy steps until all dots are equal, a circle repeats, or `maxSteps` steps have been taken, returning the outcome and the trail. One-sided sharing always settles to all equal, while symmetric sharing with an even number of dots can loop forever.",
      args: '{ "values": [20, 0, 0, 0], "symmetric": false }',
      run: (args) => {
        const C = core();
        const values = readValues(args);
        const symmetric = readSymmetric(args);
        const maxSteps = readMaxSteps(args);
        const outcome = C.run(values, symmetric, maxSteps) as CandyRun;
        const limit = outcome.equalAt ?? outcome.loopAt ?? maxSteps;
        const trail = [values.slice()];
        let cur = values.slice();
        for (let k = 1; k <= limit; k++) {
          cur = C.step(cur, symmetric);
          if (trail.length <= 100) trail.push(cur.slice());
        }
        const settles = outcome.equalAt !== undefined ? true : outcome.loopAt !== undefined ? false : null;
        return {
          values,
          symmetric,
          maxSteps,
          settles,
          stepsToEqual: outcome.equalAt ?? null,
          finalValue: outcome.value ?? null,
          finalValues: cur,
          loopAt: outcome.loopAt ?? null,
          period: outcome.period ?? null,
          unknown: outcome.unknown === true,
          smallest: Math.min(...values),
          largest: Math.max(...values),
          total: totalOf(values),
          average: totalOf(values) / values.length,
          trail,
          trailTruncated: limit > 100,
          note: outcomeNote(values, symmetric, outcome),
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page: the saved circle and
 * its next step, and whether repeated steps from here settle to all equal
 * (and to what), loop, or run past the core's step cap.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Candy state version ${stateVersion}`);
  const C = core();
  const values = readValues(state);
  const n = values.length;
  const savedN = num(state, "n", n);
  if (savedN !== n) {
    throw new Error(`saved position has "n" ${JSON.stringify(savedN)} but "values" has ${n} dots`);
  }
  const steps = num(state, "steps", 0);
  if (!Number.isSafeInteger(steps) || steps < 0) {
    throw new Error(`"steps" must be a whole number of 0 or more, got ${JSON.stringify(steps)}`);
  }
  if (state.random !== undefined && state.random !== null && typeof state.random !== "boolean") {
    throw new Error(`"random" must be true or false, got ${JSON.stringify(state.random)}`);
  }
  const symmetric = readSymmetric(state);
  const outcome = C.run(values, symmetric) as CandyRun;
  const settles = outcome.equalAt !== undefined ? true : outcome.loopAt !== undefined ? false : null;
  return {
    n,
    values,
    symmetric,
    random: state.random === true,
    steps,
    stateVersion,
    allEqual: C.isAllEqual(values),
    equalValue: C.equalValue(values),
    smallest: Math.min(...values),
    largest: Math.max(...values),
    total: totalOf(values),
    average: totalOf(values) / n,
    allEven: values.every((v) => v % 2 === 0),
    nextValues: C.step(values, symmetric),
    settles,
    stepsFromHereToEqual: outcome.equalAt ?? null,
    finalValue: outcome.value ?? null,
    loopAt: outcome.loopAt ?? null,
    period: outcome.period ?? null,
    unknown: outcome.unknown === true,
    note: outcomeNote(values, symmetric, outcome),
  };
}
