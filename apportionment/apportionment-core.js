"use strict";

/*
 * Apportionment, from Alexander Bogomolny's applet Apportionment.
 *
 * Seats are shared among states in proportion to their populations. The
 * standard divisor is the total population divided by the number of seats,
 * so the standard quotas pop/standard-divisor add up to the seats exactly.
 * This page leaves the working divisor in the player's hands: lower it and
 * every quota grows, raise it and every quota shrinks, and the table shows
 * the quotas rounded down at the divisor you set. The hunt is for a divisor
 * whose rounded-down quotas add up to exactly the number of seats.
 *
 * The applet's panel fixes these ranges: 1 to 26 states (one letter each,
 * A to Z), 1 to 1000 seats, a divisor from 1 to 1000 in steps of 0.01, and
 * populations from 0 to 1000. A newly added state gets a random population
 * below 300, and removing states takes the last ones away. Changing the
 * seats, the states or a population recomputes the standard divisor but
 * leaves the working divisor where it is.
 *
 * No document, no window, no storage: one global, ApportionmentCore. The
 * position is plain data, so it can be saved and handed to the tutor.
 */
const ApportionmentCore = (() => {
  const MIN_STATES = 1;
  const MAX_STATES = 26;
  const MIN_SEATS = 1;
  const MAX_SEATS = 1000;
  const MIN_DIVISOR = 1;
  const MAX_DIVISOR = 1000;
  const DIVISOR_STEP = 0.01;
  const MAX_POP = 1000;
  const MAX_START_POP = 300;
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const clampInt = (v, lo, hi, fb) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb;
  };

  // The divisor control accepts two decimals and stays between 1 and 1000,
  // exactly like the numeric field it came from.
  const clampDivisor = (v, fb) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(MIN_DIVISOR, Math.min(MAX_DIVISOR, Math.round(n * 100) / 100));
  };

  function total(state) {
    return state.populations.reduce((a, b) => a + b, 0);
  }

  function standardDivisor(state) {
    return state.seats > 0 ? total(state) / state.seats : 0;
  }

  function start(options) {
    const opts = options || {};
    const random = opts.random || Math.random;
    const given = Array.isArray(opts.populations) ? opts.populations : null;
    const seats = clampInt(opts.seats === undefined ? 23 : opts.seats, MIN_SEATS, MAX_SEATS, 23);
    const wanted = opts.states === undefined && given ? given.length : opts.states;
    const states = clampInt(wanted === undefined ? 3 : wanted, MIN_STATES, MAX_STATES, 3);
    const populations = Array.from({ length: states }, (_, i) =>
      given && i < given.length
        ? clampInt(given[i], 0, MAX_POP, 0)
        : Math.floor(random() * MAX_START_POP));
    const state = { seats, states, populations, divisor: 1 };
    state.divisor = opts.divisor === undefined
      ? standardDivisor(state)
      : clampDivisor(opts.divisor, standardDivisor(state) || 1);
    return state;
  }

  /**
   * The applet's starting data, as one string: the number of seats, a colon,
   * then the populations separated by commas, e.g. "23:86,270,85". Returns
   * null when the string is not in that form.
   */
  function parseInfo(text) {
    if (typeof text !== "string") return null;
    const halves = text.split(":").filter((t) => t !== "");
    if (halves.length !== 2) return null;
    const int = (t) => {
      const s = t.trim();
      return /^[+-]?\d+$/.test(s) ? Number(s) : null;
    };
    const seats = int(halves[0]);
    if (seats === null) return null;
    const populations = halves[1].split(",").filter((t) => t !== "").map(int);
    if (populations.length === 0 || populations.some((p) => p === null)) return null;
    return { seats, populations };
  }

  function analyze(state) {
    const popTotal = total(state);
    const std = standardDivisor(state);
    const divisor = state.divisor > 0 ? state.divisor : 0;
    const standardQuotas = state.populations.map((p) => (std > 0 ? p / std : 0));
    const quotas = state.populations.map((p) => (divisor > 0 ? p / divisor : 0));
    const lower = standardQuotas.map((q) => Math.floor(q));
    const downward = quotas.map((q) => Math.floor(q));
    const lowerTotal = lower.reduce((a, b) => a + b, 0);
    const downwardTotal = downward.reduce((a, b) => a + b, 0);
    return {
      total: popTotal,
      standardDivisor: std,
      divisor: state.divisor,
      standardQuotas,
      quotas,
      lower,
      downward,
      lowerTotal,
      downwardTotal,
      exact: popTotal > 0 && downwardTotal === state.seats,
      letters: state.populations.map((_, i) => LETTERS[i]),
    };
  }

  function setPopulation(state, i, value) {
    if (i < 0 || i >= state.populations.length) return state;
    const populations = state.populations.slice();
    populations[i] = clampInt(value, 0, MAX_POP, populations[i]);
    return { ...state, populations };
  }

  function setSeats(state, value) {
    return { ...state, seats: clampInt(value, MIN_SEATS, MAX_SEATS, state.seats) };
  }

  function setStates(state, value, random) {
    const states = clampInt(value, MIN_STATES, MAX_STATES, state.states);
    const populations = state.populations.slice(0, states);
    const rand = random || Math.random;
    while (populations.length < states) {
      populations.push(Math.floor(rand() * MAX_START_POP));
    }
    return { ...state, states, populations };
  }

  function setDivisor(state, value) {
    return { ...state, divisor: clampDivisor(value, state.divisor) };
  }

  /** Put the working divisor back on the standard divisor, exactly. */
  function useStandardDivisor(state) {
    return { ...state, divisor: standardDivisor(state) };
  }

  return {
    MIN_STATES, MAX_STATES, MIN_SEATS, MAX_SEATS,
    MIN_DIVISOR, MAX_DIVISOR, DIVISOR_STEP, MAX_POP, MAX_START_POP, LETTERS,
    start, parseInfo, total, standardDivisor, analyze,
    setPopulation, setSeats, setStates, setDivisor, useStandardDivisor,
  };
})();
