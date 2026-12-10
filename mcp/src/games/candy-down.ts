/*
 * run_game_logic actions and saved-position reader for Candy Down.
 *
 * Every answer comes from the game's real core (candy-down/ in the site),
 * copied into src/generated/cores/ at build time. One step halves every
 * holding (truncating toward zero, so an odd holding throws one candy away):
 * one-way, a student keeps half of their own and receives half from the next
 * student; symmetric, nobody keeps anything and each receives half from both
 * neighbours. See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["candy-down"].CandyDownCore;

type RunOutcome = {
  equalAt?: number;
  value?: number;
  loopStart?: number;
  period?: number;
  unknown?: boolean;
};

/** Validate a circle of holdings the way the page constrains it: 3..20 students. */
function readValues(source: Json) {
  const C = core();
  const values = numArray(source, "values");
  if (values.length < C.MIN_N || values.length > C.MAX_N) {
    throw new Error(
      `"values" must hold between ${C.MIN_N} and ${C.MAX_N} holdings (one per student), got ${values.length}`,
    );
  }
  values.forEach((v, i) => {
    if (!Number.isSafeInteger(v)) {
      throw new Error(`"values[${i}]" must be a whole number of candies, got ${JSON.stringify(v)}`);
    }
  });
  return values.slice();
}

function readSymmetric(source: Json): boolean {
  const v = source.symmetric;
  if (v === undefined) return false;
  if (typeof v !== "boolean") {
    throw new Error(`"symmetric" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** The core's verdict on a circle, normalised: settled, looping, or neither found. */
function outcomeOf(values: number[], symmetric: boolean) {
  const C = core();
  const r = C.run(values, symmetric) as RunOutcome;
  return {
    settles: r.equalAt !== undefined,
    stepsFromHere: r.equalAt !== undefined ? r.equalAt : null,
    finalValue: r.equalAt !== undefined ? (r.value ?? null) : null,
    loopStart: r.loopStart !== undefined ? r.loopStart : null,
    loopPeriod: r.period !== undefined ? r.period : null,
    unknown: r.unknown === true,
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const oddCount = (xs: number[]) => xs.filter((x) => x % 2 !== 0).length;

function settleNote(values: number[], symmetric: boolean, outcome: ReturnType<typeof outcomeOf>): string {
  if (outcome.settles) {
    const steps = outcome.stepsFromHere ?? 0;
    return (
      `Everyone ends with ${outcome.finalValue} after ${steps} step${steps === 1 ? "" : "s"}. ` +
      `The finishing number need not be the starting average (${sum(values)} candies over ${values.length} students), ` +
      `because every odd holding throws one candy away at each step.`
    );
  }
  if (outcome.loopPeriod !== null) {
    return (
      `This circle never becomes all equal: after ${outcome.loopStart} step${outcome.loopStart === 1 ? "" : "s"} ` +
      `it repeats with period ${outcome.loopPeriod}. ` +
      (symmetric && values.length % 2 === 0
        ? "Symmetric sharing with an even number of students can split into two alternating sets that swap forever."
        : "Once a circle repeats, the steps cycle through the same circles forever.")
    );
  }
  return "The core found neither an all-equal circle nor a repeat within its step cap.";
}

export function actions(): GameActions {
  return {
    one_step: {
      describe:
        "Apply one Candy Down step and show the travelling piles it is built from. One-way, a student keeps trunc(their own/2) and receives trunc(next student's/2); symmetric, nobody keeps anything and each student receives half from both neighbours. For nonnegative holdings the total falls by exactly the number of odd holdings, which throw one candy away.",
      args: '{ "values": [13, 19, 3, 14], "symmetric": false }',
      run: (args) => {
        const C = core();
        const values = readValues(args);
        const symmetric = readSymmetric(args);
        const plan = C.plan(values, symmetric);
        const total = sum(values);
        const nextTotal = sum(plan.next);
        const odd = oddCount(values);
        return {
          values,
          symmetric,
          halves: values.map((v) => C.half(v)),
          keptWhileTravelling: plan.base,
          piles: plan.piles,
          nextValues: plan.next,
          total,
          nextTotal,
          oddHoldings: odd,
          candiesLost: total - nextTotal,
          largest: Math.max(...values),
          largestNext: Math.max(...plan.next),
          allEqual: C.allEqual(values),
          allEqualNext: C.allEqual(plan.next),
          note: symmetric
            ? "Symmetric: each new holding is half of the left neighbour plus half of the right neighbour, rounded down each time, and nothing is kept."
            : "Each new holding is trunc(own/2) plus trunc(next student's/2): a kept half plus the pile arriving from the next student.",
        };
      },
    },

    settle: {
      describe:
        "Step a circle repeatedly with the core until everyone holds the same number, or a circle repeats into a loop. Unlike the starting average, the finishing number reflects the odd candies thrown away each step, and symmetric sharing with an even number of students can loop between two alternating circles instead of settling.",
      args: '{ "values": [2, 0, 2, 0], "symmetric": true }',
      run: (args) => {
        const C = core();
        const values = readValues(args);
        const symmetric = readSymmetric(args);
        const outcome = outcomeOf(values, symmetric);

        const limit = outcome.settles
          ? (outcome.stepsFromHere ?? 0)
          : outcome.loopStart !== null && outcome.loopPeriod !== null
            ? outcome.loopStart + outcome.loopPeriod
            : 0;
        const circles: number[][] = [values.slice()];
        let cur = values.slice();
        for (let k = 0; k < limit; k++) {
          cur = C.step(cur, symmetric);
          circles.push(cur.slice());
        }

        const cycle =
          !outcome.settles && outcome.loopStart !== null
            ? circles.slice(outcome.loopStart, outcome.loopStart + (outcome.loopPeriod ?? 0))
            : null;

        return {
          values,
          symmetric,
          settles: outcome.settles,
          willLoopForever: outcome.loopPeriod !== null,
          stepsFromHere: outcome.stepsFromHere,
          finalValue: outcome.finalValue,
          loopStart: outcome.loopStart,
          loopPeriod: outcome.loopPeriod,
          unknown: outcome.unknown,
          finalValues: outcome.settles ? circles[circles.length - 1] : null,
          cycle,
          circles,
          total: sum(values),
          oddHoldings: oddCount(values),
          note: settleNote(values, symmetric, outcome),
        };
      },
    },
  };
}

/**
 * What the core says about a circle saved by the page: the holdings, the
 * totals before and after the next step (the drop is the number of odd
 * holdings), and whether stepping on from here settles or loops.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Candy Down state version ${stateVersion}`);

  const C = core();
  const values = readValues(state);
  const symmetric = readSymmetric(state);
  const steps = num(state, "steps", 0);
  if (!Number.isSafeInteger(steps) || steps < 0) {
    throw new Error(`"steps" must be a non-negative whole number, got ${JSON.stringify(steps)}`);
  }

  const plan = C.plan(values, symmetric);
  const outcome = outcomeOf(values, symmetric);
  const total = sum(values);
  const nextTotal = sum(plan.next);
  const largest = Math.max(...values);
  const smallest = Math.min(...values);

  return {
    values,
    students: values.length,
    symmetric,
    stepsSoFar: steps,
    total,
    oddHoldings: oddCount(values),
    largest,
    smallest,
    spread: largest - smallest,
    allEqual: C.allEqual(values),
    halves: values.map((v) => C.half(v)),
    keptWhileTravelling: plan.base,
    piles: plan.piles,
    nextValues: plan.next,
    nextTotal,
    candiesLostOnNextStep: total - nextTotal,
    settlesFromHere: outcome.settles,
    stepsToAllEqualFromHere: outcome.stepsFromHere,
    finalValue: outcome.finalValue,
    loopStart: outcome.loopStart,
    loopPeriod: outcome.loopPeriod,
    note: settleNote(values, symmetric, outcome),
  };
}
