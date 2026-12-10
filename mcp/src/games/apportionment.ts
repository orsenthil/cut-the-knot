/*
 * run_game_logic actions and saved-position reader for Apportionment.
 *
 * The core (apportionment/ in the site, copied into src/generated/cores/
 * at build time) knows the standard divisor, the standard and working
 * quotas, and their rounded-down totals. See _shared.ts for the shape of
 * a game module.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["apportionment"].ApportionmentCore;

type Analysis = {
  total: number;
  standardDivisor: number;
  divisor: number;
  standardQuotas: number[];
  quotas: number[];
  lower: number[];
  downward: number[];
  lowerTotal: number;
  downwardTotal: number;
  exact: boolean;
  letters: string[];
};

type Country = { seats: number; states: number; populations: number[] };

function readCountry(args: Json): Country {
  const C = core();
  const seats = num(args, "seats");
  const populations = numArray(args, "populations");
  if (!Number.isInteger(seats) || seats < C.MIN_SEATS || seats > C.MAX_SEATS) {
    throw new Error(`seats must be ${C.MIN_SEATS} to ${C.MAX_SEATS}`);
  }
  if (
    !populations.length ||
    populations.length > C.MAX_STATES ||
    populations.some((p) => !Number.isInteger(p) || p < 0 || p > C.MAX_POP)
  ) {
    throw new Error(
      `populations must be 1 to ${C.MAX_STATES} whole numbers from 0 to ${C.MAX_POP}`,
    );
  }
  if (args.states !== undefined && args.states !== null) {
    if (num(args, "states") !== populations.length) {
      throw new Error("states must match the population count");
    }
  }
  return { seats, states: populations.length, populations };
}

/** A divisor as the page accepts one: 1 to 1000, rounded to the 0.01 grid by the core. */
function pageDivisor(args: Json): number | null {
  if (args.divisor === undefined || args.divisor === null) return null;
  const C = core();
  const divisor = num(args, "divisor");
  if (divisor < C.MIN_DIVISOR || divisor > C.MAX_DIVISOR) {
    throw new Error(`divisor must be ${C.MIN_DIVISOR} to ${C.MAX_DIVISOR}`);
  }
  return divisor;
}

function rowsFor(a: Analysis, populations: number[]) {
  return populations.map((population, i) => ({
    state: a.letters[i],
    population,
    standardQuota: a.standardQuotas[i],
    lower: a.lower[i],
    quota: a.quotas[i],
    downward: a.downward[i],
  }));
}

function nextStep(a: Analysis, seats: number): string {
  if (a.exact) return "exact";
  if (a.total === 0) return "add a population";
  return a.downwardTotal < seats ? "lower the divisor" : "raise the divisor";
}

export function actions(): GameActions {
  return {
    quota_table: {
      describe:
        "For a country and a working divisor (the standard divisor when omitted), list each state's standard quota, its lower quota, and its quota and rounded-down quota at that divisor. Also returns both rounded-down totals and whether the working divisor fills the house exactly.",
      args: '{ "seats": 23, "populations": [86, 270, 85], "divisor": 18 }',
      run: (args) => {
        const C = core();
        const country = readCountry(args);
        const divisor = pageDivisor(args);
        const base = C.start({ seats: country.seats, populations: country.populations });
        const state = divisor === null ? base : C.setDivisor(base, divisor);
        const a = C.analyze(state) as Analysis;
        return {
          seats: country.seats,
          states: country.states,
          populations: country.populations,
          totalPopulation: a.total,
          standardDivisor: a.standardDivisor,
          divisor: a.divisor,
          rows: rowsFor(a, country.populations),
          lowerTotal: a.lowerTotal,
          downwardTotal: a.downwardTotal,
          seatsLeftAtStandardDivisor: country.seats - a.lowerTotal,
          seatsStillNeeded: country.seats - a.downwardTotal,
          exact: a.exact,
          nextStep: nextStep(a, country.seats),
        };
      },
    },
    find_exact_divisor: {
      describe:
        "Search the page's divisor grid (1.00 to 1000.00 in steps of 0.01) for a divisor whose rounded-down quotas add to exactly the number of seats. Returns the whole exact grid range when one exists, or null when the rounded-down total jumps over the seat count.",
      args: '{ "seats": 23, "populations": [86, 270, 85] }',
      run: (args) => {
        const C = core();
        const country = readCountry(args);
        const base = C.start({ seats: country.seats, populations: country.populations });
        const atStandard = C.analyze(base) as Analysis;
        const total = C.total(base) as number;
        if (total === 0) {
          return {
            seats: country.seats,
            states: country.states,
            populations: country.populations,
            totalPopulation: 0,
            standardDivisor: atStandard.standardDivisor,
            divisor: null,
            exactRangeOnPageGrid: null,
            fits: false,
            note: "Nobody lives in any state, so no divisor can fill the house.",
          };
        }
        // An exact divisor must satisfy total/(seats+states) < d <= standard
        // divisor: the quotas sum to total/d, and their floors sum to the
        // seats only between those bounds. Search that interval on the
        // page's 0.01 grid (with a cent of slack at each end) and let the
        // core judge every candidate.
        const lo = Math.max(
          C.MIN_DIVISOR * 100,
          Math.floor((total / (country.seats + country.states)) * 100) - 1,
        );
        const hi = Math.min(C.MAX_DIVISOR * 100, Math.ceil(atStandard.standardDivisor * 100) + 1);
        let first: number | null = null;
        let last: number | null = null;
        for (let cents = lo; cents <= hi; cents++) {
          const a = C.analyze(C.setDivisor(base, cents / 100)) as Analysis;
          if (a.exact) {
            if (first === null) first = cents / 100;
            last = cents / 100;
          }
        }
        return {
          seats: country.seats,
          states: country.states,
          populations: country.populations,
          totalPopulation: total,
          standardDivisor: atStandard.standardDivisor,
          lowerTotalAtStandardDivisor: atStandard.lowerTotal,
          divisor: last,
          exactRangeOnPageGrid: first === null ? null : { lowest: first, highest: last },
          fits: first !== null,
          note:
            first === null
              ? "No divisor on the page's 0.01 grid works: the rounded-down total jumps over the seat count."
              : `Lower the standard divisor into the range ${first} to ${last} and the rounded-down quotas fill the house exactly.`,
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page: the standard and
 * working quotas, both rounded-down totals, and which way to move the
 * divisor. The saved working divisor is rebuilt exactly (it may be the
 * unrounded standard divisor, which the core's setters would round to the
 * page's 0.01 grid).
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Apportionment state version ${stateVersion}`);
  }
  const C = core();
  const country = readCountry(state);
  const base = C.start({ seats: country.seats, populations: country.populations });
  let divisor = C.standardDivisor(base) as number;
  if (state.divisor !== undefined && state.divisor !== null) {
    divisor = num(state, "divisor");
    if (divisor < 0) throw new Error("divisor must be at least 0");
  }
  const a = C.analyze({ ...base, divisor }) as Analysis;
  const step = nextStep(a, country.seats);
  return {
    seats: country.seats,
    states: country.states,
    populations: country.populations,
    totalPopulation: a.total,
    standardDivisor: a.standardDivisor,
    divisor: a.divisor,
    rows: rowsFor(a, country.populations),
    lowerTotal: a.lowerTotal,
    seatsLeftAtStandardDivisor: country.seats - a.lowerTotal,
    downward: a.downward,
    downwardTotal: a.downwardTotal,
    exact: a.exact,
    seatsStillNeeded: country.seats - a.downwardTotal,
    nextStep: step,
    note:
      a.total === 0
        ? "Nobody lives in any state yet."
        : a.exact
          ? `Rounded down adds to exactly ${a.downwardTotal} seats at this divisor.`
          : `Rounded down adds to ${a.downwardTotal} of ${country.seats} seats — ${step}, and every quota ${step === "lower the divisor" ? "grows" : "shrinks"}.`,
  };
}
