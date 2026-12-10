/*
 * run_game_logic actions and saved-position reader for Webster's
 * apportionment method. The core (webster/ in the site, copied into
 * src/generated/cores/ at build time) knows the quota table, the
 * one-seat-at-a-time allocation and the divisors that round to it.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["webster"].WebsterCore;

type Board = { seats: number; states: number; populations: number[]; divisor: number };
type Row = { letter: string; population: number; standard: number; lower: number; modified: number; rounded: number };
type Analysis = {
  divisor: number; standardDivisor: number; rows: Row[];
  totals: { population: number; seats: number; standard: number; lower: number; modified: number; rounded: number };
  exact: boolean;
};
type Interval = { allocation: number[]; low: number; high: number; exists: boolean };

function readState(args: Json): { seats: number; states: number; populations: number[]; divisor: number | null } {
  const C = core();
  const populations = numArray(args, "populations");
  const seats = num(args, "seats");
  if (!Number.isInteger(seats) || seats < C.MIN_SEATS || seats > C.MAX_SEATS) {
    throw new Error(`seats must be a whole number from ${C.MIN_SEATS} to ${C.MAX_SEATS}`);
  }
  if (!populations.length || populations.length > C.MAX_STATES ||
      populations.some((p) => !Number.isInteger(p) || p < 0 || p > C.MAX_POP)) {
    throw new Error(`populations must be 1 to ${C.MAX_STATES} whole numbers from 0 to ${C.MAX_POP}`);
  }
  if (args.states !== undefined && args.states !== null) {
    const states = num(args, "states");
    if (!Number.isInteger(states) || states !== populations.length) {
      throw new Error("states must match the population count");
    }
  }
  const divisor = args.divisor !== undefined && args.divisor !== null ? num(args, "divisor") : null;
  return { seats, states: populations.length, populations, divisor };
}

/** Rebuild a board with the game core (which rounds a divisor to a hundredth, as the page does). */
function boardFrom(read: ReturnType<typeof readState>): Board {
  const C = core();
  return C.start({
    seats: read.seats,
    states: read.states,
    populations: read.populations,
    ...(read.divisor === null ? {} : { divisor: read.divisor }),
  }) as Board;
}

const plainInterval = (iv: Interval) => ({
  allocation: iv.allocation,
  low: Number.isFinite(iv.low) ? iv.low : null,
  high: Number.isFinite(iv.high) ? iv.high : null,
  exists: iv.exists,
});

/**
 * A hundredth divisor inside (low, high] that the page's control can dial,
 * verified with the core itself, or null when the interval holds none.
 * Lowering the divisor raises every modified quota, so the largest
 * hundredth not above high is tried first (as on the page at 19.11).
 */
function fittingHundredth(board: Board, iv: Interval): number | null {
  const C = core();
  if (!iv.exists || !Number.isFinite(iv.low) || !Number.isFinite(iv.high)) return null;
  const minCents = Math.ceil(C.MIN_DIVISOR * 100);
  let cents = Math.min(Math.floor(C.MAX_DIVISOR * 100), Math.floor(iv.high * 100 + 1e-7));
  for (let tries = 0; tries < 5 && cents >= minCents; tries++, cents--) {
    const divisor = cents / 100;
    if (!(divisor > iv.low)) break;
    const a = C.analyze(C.setDivisor(board, divisor)) as Analysis;
    if (a.exact && a.rows.every((r, i) => r.rounded === iv.allocation[i])) return a.divisor;
  }
  return null;
}

function noteFor(board: Board, a: Analysis, iv: Interval, hundredth: number | null): string {
  if (a.exact) return `At divisor ${a.divisor} the rounded quotas add to ${board.seats} — this divisor works.`;
  if (a.totals.population === 0) return "Nobody has been counted yet, so every quota is 0 and no divisor can fill the seats.";
  if (!iv.exists) {
    return Number.isFinite(iv.low)
      ? `No divisor fits: the rounded total jumps over ${board.seats} at divisor ${iv.low}, where states cross a half together, so no single divisor rounds to the one-at-a-time allocation [${iv.allocation.join(", ")}].`
      : `No divisor fits these populations: the rounded quotas never add to ${board.seats}.`;
  }
  if (hundredth === null) {
    return `Real divisors in (${iv.low}, ${iv.high}] round to [${iv.allocation.join(", ")}], but that interval contains no hundredth between ${core().MIN_DIVISOR} and ${core().MAX_DIVISOR} for the page's divisor control to dial.`;
  }
  return a.totals.rounded < board.seats
    ? `The rounded quotas add to ${a.totals.rounded}, short of ${board.seats}. A smaller divisor works — ${hundredth} rounds to [${iv.allocation.join(", ")}].`
    : `The rounded quotas add to ${a.totals.rounded}, too many for ${board.seats}. A larger divisor works — ${hundredth} rounds to [${iv.allocation.join(", ")}].`;
}

export function actions(): GameActions {
  return {
    quota_table: {
      describe:
        "Show Webster's quota table for a country at a divisor: each state's standard quota, lower quota, modified quota and rounded quota, with the totals and whether the rounded quotas fill the seats. The divisor is optional and defaults to the standard divisor rounded to a hundredth, as on the page; lowering it raises every modified quota.",
      args: '{ "seats": 23, "populations": [85, 270, 86], "divisor": 19.11 }',
      run: (args) => {
        const C = core();
        const board = boardFrom(readState(args));
        const a = C.analyze(board) as Analysis;
        const iv = C.divisorInterval(board) as Interval;
        return {
          seats: board.seats,
          states: board.states,
          populations: board.populations,
          divisor: a.divisor,
          standardDivisor: a.standardDivisor,
          rows: a.rows,
          totals: a.totals,
          roundedMinusSeats: a.totals.rounded - board.seats,
          exact: a.exact,
          done: C.result(board) === "done",
          note: noteFor(board, a, iv, fittingHundredth(board, iv)),
        };
      },
    },
    divisor_interval: {
      describe:
        "Give Webster's one-seat-at-a-time allocation — each next seat to the state with the largest population/(seats already held + 1/2) — and the real divisors (low, high] that round to it, plus a hundredth divisor the page can dial if one lies in the interval. When no interval exists the rounded total jumps over the seat count, so no divisor can fit.",
      args: '{ "seats": 23, "populations": [85, 270, 86] }',
      run: (args) => {
        const C = core();
        const board = boardFrom(readState(args));
        const iv = C.divisorInterval(board) as Interval;
        const hundredth = fittingHundredth(board, iv);
        const a = C.analyze(board) as Analysis;
        return {
          seats: board.seats,
          states: board.states,
          populations: board.populations,
          totalPopulation: C.total(board),
          standardDivisor: C.standardDivisor(board),
          allocation: iv.allocation,
          divisorInterval: plainInterval(iv),
          exists: iv.exists,
          fittingHundredthDivisor: hundredth,
          note: noteFor(board, a, iv, hundredth),
        };
      },
    },
  };
}

/** What the core says about a saved board (Track.state in webster.js). */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Webster state version ${stateVersion}`);
  const C = core();
  const board = boardFrom(readState(state));
  const a = C.analyze(board) as Analysis;
  const iv = C.divisorInterval(board) as Interval;
  const hundredth = fittingHundredth(board, iv);
  const savedRounded = Array.isArray(state.rounded) && state.rounded.every((v) => Number.isFinite(Number(v)))
    ? (state.rounded as unknown[]).map(Number)
    : a.rows.map((r) => r.rounded);
  const savedRoundedTotal = Number.isFinite(Number(state.roundedTotal)) && state.roundedTotal !== undefined && state.roundedTotal !== null
    ? Number(state.roundedTotal)
    : a.totals.rounded;
  return {
    // The fields the page saved with Track.state.
    stateVersion,
    seats: board.seats,
    states: board.states,
    populations: board.populations,
    divisor: a.divisor,
    rounded: savedRounded,
    roundedTotal: savedRoundedTotal,
    // The core's reading of that position.
    totalPopulation: a.totals.population,
    standardDivisor: a.standardDivisor,
    rows: a.rows,
    totals: a.totals,
    roundedMinusSeats: a.totals.rounded - board.seats,
    exact: a.exact,
    done: C.result(board) === "done",
    allocation: iv.allocation,
    divisorInterval: plainInterval(iv),
    divisorIntervalExists: iv.exists,
    fittingHundredthDivisor: hundredth,
    savedRoundedMatchesCore: savedRounded.length === a.rows.length &&
      savedRounded.every((v, i) => v === a.rows[i].rounded) && savedRoundedTotal === a.totals.rounded,
    note: noteFor(board, a, iv, hundredth),
  };
}
