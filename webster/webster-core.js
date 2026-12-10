"use strict";

/*
 * Webster's apportionment method.
 *
 * Seats are shared between states in proportion to their populations. The
 * standard divisor is total population divided by the number of seats, and
 * each state's standard quota is its population divided by that divisor, so
 * the standard quotas add up to the seat count. The applet's table also shows
 * the lower quota (the standard quota rounded down), then a modified quota at
 * a divisor the player can tune, and that modified quota rounded to the
 * nearest whole number, halves rounding up.
 *
 * The key idea is that lowering the divisor raises every modified quota, so
 * the rounded total climbs in steps. A state's rounded number rises from k
 * to k+1 exactly when the divisor reaches population/(k+1/2). Usually a
 * divisor can be found whose rounded quotas add to the seat count, but not
 * always: if two states cross a half-way threshold at the very same divisor,
 * the total jumps by two and steps over the seat count. The divisor controls
 * also move in hundredths, between 1 and 1000, so a fitting interval narrower
 * than a hundredth, or lying outside that range, cannot be dialled in.
 *
 * No document, no window, no storage: one global, WebsterCore. The position
 * is plain data (seat and state counts, populations and the current divisor),
 * so it can be saved and handed to the tutor.
 */
const WebsterCore = (() => {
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
  const DEFAULT_SEATS = 23;
  const DEFAULT_POPULATIONS = [85, 270, 86];

  const clampInt = (value, low, high, fallback) => {
    const v = Math.trunc(Number(value));
    return Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : fallback;
  };

  /* The divisor control moves in hundredths, from 1 to 1000. */
  const clampDivisor = (value, fallback) => {
    const v = Number(value);
    return Number.isFinite(v)
      ? Math.round(Math.max(MIN_DIVISOR, Math.min(MAX_DIVISOR, v)) * 100) / 100
      : fallback;
  };

  function standardDivisor(state) {
    return state && state.seats > 0 ? total(state) / state.seats : 0;
  }

  function total(state) {
    return (state.populations || []).reduce((a, b) => a + b, 0);
  }

  function start(options) {
    const opts = options || {};
    const seats = clampInt(opts.seats === undefined ? DEFAULT_SEATS : opts.seats, MIN_SEATS, MAX_SEATS, DEFAULT_SEATS);
    const states = clampInt(opts.states === undefined ? 3 : opts.states, MIN_STATES, MAX_STATES, 3);
    const random = opts.random || Math.random;
    const populations = opts.populations
      ? opts.populations.slice(0, states).map((p) => clampInt(p, 0, MAX_POP, 0))
      : DEFAULT_POPULATIONS.slice(0, states);
    while (populations.length < states) populations.push(Math.floor(random() * MAX_START_POP));
    const state = { seats, states, populations, divisor: MIN_DIVISOR };
    const std = standardDivisor(state);
    state.divisor = clampDivisor(
      opts.divisor === undefined ? std : opts.divisor,
      clampDivisor(std || MIN_DIVISOR, MIN_DIVISOR),
    );
    return state;
  }

  /** Round to the nearest whole number, halves up (as quotas are never negative here). */
  function roundQuota(quota) {
    return Math.round(quota);
  }

  /**
   * The columns the table draws, at the state's current divisor: the standard
   * quota, its lower (floored) quota, the modified quota, and that rounded off.
   */
  function analyze(state) {
    const std = standardDivisor(state);
    const divisor = clampDivisor(
      state.divisor === undefined ? std : state.divisor,
      clampDivisor(std || MIN_DIVISOR, MIN_DIVISOR),
    );
    const rows = state.populations.map((pop, i) => {
      const standard = std > 0 ? pop / std : 0;
      const modified = divisor > 0 ? pop / divisor : 0;
      return {
        letter: LETTERS[i],
        population: pop,
        standard,
        lower: Math.floor(standard),
        modified,
        rounded: roundQuota(modified),
      };
    });
    const sum = (key) => rows.reduce((a, r) => a + r[key], 0);
    const roundedTotal = sum("rounded");
    return {
      divisor,
      standardDivisor: std,
      rows,
      totals: {
        population: total(state),
        seats: state.seats,
        standard: sum("standard"),
        lower: sum("lower"),
        modified: sum("modified"),
        rounded: roundedTotal,
      },
      exact: roundedTotal === state.seats,
    };
  }

  /**
   * Give the seats out one at a time: each next seat goes to the state with
   * the largest population/(seats it already has + 1/2). This is the same
   * allocation that a fitting divisor produces, except when two states cross
   * a threshold together, where this rule still hands out every seat (ties
   * to the state listed first) but no single divisor can.
   */
  function allocate(state) {
    const seats = state.populations.map(() => 0);
    for (let k = 0; k < state.seats; k++) {
      let best = -1;
      let value = -Infinity;
      for (let i = 0; i < seats.length; i++) {
        if (state.populations[i] === 0) continue;
        const p = state.populations[i] / (seats[i] + 0.5);
        if (p > value) { value = p; best = i; }
      }
      if (best < 0) break;
      seats[best]++;
    }
    return seats;
  }

  /**
   * The real divisors D for which rounding every population/D gives the
   * one-at-a-time allocation above: low < D <= high. Such a divisor exists
   * exactly when low < high; when the bounds meet, the rounded total jumps
   * over the seat count at that single divisor.
   */
  function divisorInterval(state) {
    const allocation = allocate(state);
    if (total(state) === 0 || allocation.reduce((a, b) => a + b, 0) !== state.seats) {
      return { allocation, low: Infinity, high: -Infinity, exists: false };
    }
    let low = 0;
    let high = Infinity;
    state.populations.forEach((pop, i) => {
      if (pop === 0) return;
      low = Math.max(low, pop / (allocation[i] + 0.5));
      if (allocation[i] > 0) high = Math.min(high, pop / (allocation[i] - 0.5));
    });
    return { allocation, low, high, exists: low < high };
  }

  /** "done" once the rounded quotas at the current divisor fill the house exactly. */
  function result(state) {
    return analyze(state).exact ? "done" : null;
  }

  function setPopulation(state, index, value) {
    if (index < 0 || index >= state.populations.length) return state;
    const populations = state.populations.slice();
    populations[index] = clampInt(value, 0, MAX_POP, 0);
    return { ...state, populations };
  }

  function setDivisor(state, value) {
    return { ...state, divisor: clampDivisor(value, state.divisor) };
  }

  function setSeats(state, value) {
    return { ...state, seats: clampInt(value, MIN_SEATS, MAX_SEATS, state.seats) };
  }

  function setStates(state, value) {
    const states = clampInt(value, MIN_STATES, MAX_STATES, state.states);
    const populations = state.populations.slice(0, states);
    while (populations.length < states) populations.push(Math.floor(Math.random() * MAX_START_POP));
    return { ...state, states, populations };
  }

  return {
    MIN_STATES, MAX_STATES, MIN_SEATS, MAX_SEATS,
    MIN_DIVISOR, MAX_DIVISOR, DIVISOR_STEP, MAX_POP, LETTERS,
    start, total, standardDivisor, roundQuota, analyze, allocate, divisorInterval, result,
    setPopulation, setDivisor, setSeats, setStates,
  };
})();
