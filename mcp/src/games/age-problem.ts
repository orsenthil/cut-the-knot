/*
 * run_game_logic actions and saved-position reader for Two Simple Equations
 * (age-problem). The core (age-problem/ in the site, copied into
 * src/generated/cores/ at build time) knows the two lines, their signs and
 * when a total and a difference have an integer or counting-number pair.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["age-problem"].AgeProblemCore;

type AgeState = { a: number; b: number; c: number; d: number; maxNum: number };

/** A required whole number: the page's numbers are nudged by one, never fractions. */
function wholeArg(args: Json, key: string): number {
  const n = num(args, key);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be a whole number, got ${n}`);
  return n;
}

/** The position the page saves with Track.state: a, b, c, d and maxNum. */
function readState(args: Json): AgeState {
  const C = core();
  const maxNum =
    args.maxNum === undefined || args.maxNum === null ? C.DEFAULT_MAX_NUM : wholeArg(args, "maxNum");
  if (maxNum < C.MIN_MAX_NUM) {
    throw new Error(`argument "maxNum" must be at least ${C.MIN_MAX_NUM}, got ${maxNum}`);
  }
  return {
    a: wholeArg(args, "a"),
    b: wholeArg(args, "b"),
    c: wholeArg(args, "c"),
    d: wholeArg(args, "d"),
    maxNum,
  };
}

/** What the core makes of a position: both lines, their signs, and the pair the targets need. */
function reading(s: AgeState) {
  const C = core();
  const texts = C.texts(s);
  const leftValues = C.leftValues(s);
  const integerSolution = C.integerSolution(s.c, s.d);
  const changeSharedNumbersBy = integerSolution
    ? { a: integerSolution.a - s.a, b: integerSolution.b - s.b }
    : null;
  const solved = C.isSolved(s);
  return {
    texts,
    relations: C.relations(s),
    leftValues,
    leftMinusTarget: { sum: leftValues.sum - s.c, diff: leftValues.diff - s.d },
    solved,
    targetsHaveIntegerSolution: C.hasIntegerSolution(s.c, s.d),
    integerSolution,
    wholeNumberSolution: C.wholeNumberSolution(s.c, s.d),
    changeSharedNumbersBy,
    note: solved
      ? `Both lines are true: ${texts.sum} and ${texts.diff}.`
      : integerSolution
        ? `The targets ${s.c} and ${s.d} need a = ${integerSolution.a} and b = ${integerSolution.b}, so the shared numbers must change by a ${changeSharedNumbersBy?.a} and b ${changeSharedNumbersBy?.b}.`
        : `No integers can meet both targets ${s.c} and ${s.d}: they have different parity, which nudging a or b cannot change, so move one target by one.`,
  };
}

export function actions(): GameActions {
  return {
    solve_targets: {
      describe:
        "Solve a + b = total and a - b = difference in integers and in counting numbers (both at least 0). Adding the equations gives a = (total + difference) / 2 and b = (total - difference) / 2, so an integer pair exists exactly when total and difference have the same parity.",
      args: '{ "total": 12, "difference": 2 }',
      run: (args) => {
        const C = core();
        const total = wholeArg(args, "total");
        const difference = wholeArg(args, "difference");
        const integerSolution = C.integerSolution(total, difference);
        const wholeNumberSolution = C.wholeNumberSolution(total, difference);
        return {
          total,
          difference,
          targetsHaveIntegerSolution: C.hasIntegerSolution(total, difference),
          integerSolution,
          wholeNumberSolution,
          solvableInIntegers: integerSolution !== null,
          solvableInCountingNumbers: wholeNumberSolution !== null,
          why: integerSolution
            ? wholeNumberSolution
              ? "Total and difference have the same parity and 0 <= difference <= total, so a = (total + difference) / 2 and b = (total - difference) / 2 are counting numbers, and adding then subtracting the equations shows this pair is the only one."
              : "An integer pair exists because total and difference have the same parity, but it is not a pair of counting numbers: a counting answer also needs total at least 0 and 0 <= difference <= total."
            : "Total and difference have different parity, so (total + difference) / 2 is not a whole number and no two integers have this sum and difference; changing total or difference by one fixes the parity.",
        };
      },
    },
    check_position: {
      describe:
        "Check a position a, b, c, d: show both lines (a + b compared with c and a - b compared with d), how far each left side is from its target, and the unique integer pair for the targets c and d if one exists. The page's numbers are integers with no floor, so a and b may go negative.",
      args: '{ "a": 8, "b": 5, "c": 12, "d": 2 }',
      run: (args) => {
        const s = readState(args);
        return { ...s, ...reading(s) };
      },
    },
  };
}

/** What the core says about a position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Age Problem state version ${stateVersion}`);
  const s = readState(state);
  return { ...s, ...reading(s) };
}
