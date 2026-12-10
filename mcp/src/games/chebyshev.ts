/*
 * run_game_logic actions and saved-position reader for Chebyshev Polynomials.
 * The core lives in chebyshev/ and is copied into src/generated/cores/ at
 * build time. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["chebyshev"].ChebyshevCore;

function degree(args: Json, key: string): number {
  const n = num(args, key);
  if (!Number.isInteger(n) || n < 1 || n > 100) {
    throw new Error(`"${key}" must be a whole degree from 1 to 100, got ${n}`);
  }
  return n;
}

function xValue(args: Json, key: string): number {
  const x = num(args, key);
  if (x < -1 || x > 1) throw new Error(`"${key}" must be between -1 and 1, got ${x}`);
  return x;
}

function displayNums(args: Json): boolean {
  const v = args.displayNums;
  if (v === undefined) return true;
  if (typeof v !== "boolean") throw new Error(`"displayNums" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function rangeState(args: Json) {
  return core().start({
    nMin: degree(args, "nMin"),
    nMax: degree(args, "nMax"),
    probeX: xValue(args, "x"),
    displayNums: displayNums(args),
  });
}

function noteFor(s: { displayNums: boolean }, count: number): string {
  if (count === 0) return "Min is larger than Max, so no curves are drawn and the claims hold vacuously.";
  if (!s.displayNums) return "The Min and Max boxes are hidden, so degrees 1 to 25 are drawn whatever nMin and nMax say.";
  return "Every drawn curve stays between -1 and 1; at x = 1 they all pass through 1.";
}

export function actions(): GameActions {
  return {
    evaluate: {
      describe: "Evaluate T_n(x) = cos(n arccos x) at one x in [-1, 1], also by the recurrence T_(k+1) = 2x T_k - T_(k-1), with the curve's roots and extrema. Writing x = cos(theta) turns the value into cos(n theta), so it stays between -1 and 1 and the extrema alternate between 1 and -1.",
      args: '{ "n": 3, "x": 0.5 }',
      run: (args) => {
        const c = core();
        const n = degree(args, "n");
        const x = xValue(args, "x");
        return {
          n, x, theta: Math.acos(x),
          value: c.value(n, x),
          recurrenceValue: c.recurrenceValue(n, x),
          roots: c.roots(n),
          extrema: c.extrema(n),
          note: `T_${n} has ${n} roots in (-1, 1) and ${n + 1} extrema where it touches 1 or -1.`,
        };
      },
    },
    probe: {
      describe: "Show the page's probe reading for degrees nMin to nMax at a probe position x, with the page's claims checked: bounded between -1 and 1, endpoints right, recurrence agreeing with the cosine formula, n roots and alternating extrema. With displayNums false the page draws degrees 1 to 25 instead, regardless of nMin and nMax.",
      args: '{ "nMin": 1, "nMax": 3, "x": 0.5 }',
      run: (args) => {
        const c = core();
        const s = rangeState(args);
        const degrees: number[] = c.degrees(s);
        return {
          nMin: s.nMin, nMax: s.nMax, probeX: s.probeX, displayNums: s.displayNums,
          degrees,
          probeValues: c.probeValues(s),
          claims: c.claims(s),
          note: noteFor(s, degrees.length),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Chebyshev state version ${stateVersion}`);
  const c = core();
  const s = c.start({
    nMin: degree(state, "nMin"),
    nMax: degree(state, "nMax"),
    probeX: xValue(state, "probeX"),
    displayNums: displayNums(state),
  });
  const degrees: number[] = c.degrees(s);
  return {
    stateVersion,
    nMin: s.nMin, nMax: s.nMax, probeX: s.probeX, displayNums: s.displayNums,
    degrees,
    probeValues: c.probeValues(s),
    claims: c.claims(s),
    note: noteFor(s, degrees.length),
  };
}
