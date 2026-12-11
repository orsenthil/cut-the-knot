"use strict";

/*
 * Sieve of Eratosthenes, from Alexander Bogomolny's applet Eratosphenes.
 *
 * The whole numbers from 1 to N are written in a grid and 1 is crossed out.
 * Each step marks the first number that is neither marked nor crossed as a
 * prime and crosses out its other multiples. As soon as the next such number
 * is larger than the square root of N, every number still untouched is a
 * prime too: a composite number up to N always has a factor that small.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, EratosthenesSieveCore.
 *
 * The position is plain data: { n, used, next, finished }, where `used` lists
 * the primes sieved with so far and `next` is the number on the step button.
 * The state of every number follows from those, by signs().
 */
const EratosthenesSieveCore = (() => {
  /* The applet's three states of a number, with its own values. */
  const UNCHECKED = 0, PRIME = 1, COMPOSITE = 2;

  /* The applet's number box: from 5 to 1000, starting at 100, its two spin
     arrows changing it by 100. */
  const MIN_N = 5, MAX_N = 1000, START_N = 100, SPIN = 100;

  /** A whole number brought into the box's range; 100 if it is no number. */
  function clampN(value) {
    const v = Math.trunc(Number(value));
    if (value === "" || value === null || value === undefined || !Number.isFinite(v)) return START_N;
    return Math.max(MIN_N, Math.min(MAX_N, v));
  }

  /** The box's value after a spin arrow: `way` is 1 (up) or -1 (down). */
  const spin = (n, way) => clampN(n + (way < 0 ? -SPIN : SPIN));

  /** Columns and rows of the grid: as near to a square as the applet makes it. */
  function grid(n) {
    const root = Math.trunc(Math.sqrt(n));
    const cols = root * root === n ? root : root + 1;
    let rows = cols;
    while (cols * rows > n) rows--;
    while (cols * rows < n) rows++;
    return { cols, rows };
  }

  /* One step on an array of states (index 0 holds the number 1): mark p,
     cross out 2p, 3p, ... and return the first untouched number after p,
     or 0 if there is none. */
  function sieveWith(sign, p) {
    sign[p - 1] = PRIME;
    for (let i = 2 * p - 1; i < sign.length; i += p) sign[i] = COMPOSITE;
    for (let i = p; i < sign.length; i++) {
      if (sign[i] === UNCHECKED) return i + 1;
    }
    return 0;
  }

  /** The state of the numbers 1..n in this position. */
  function signs(state) {
    const sign = new Array(state.n).fill(UNCHECKED);
    sign[0] = COMPOSITE;
    for (const p of state.used) sieveWith(sign, p);
    if (state.finished) {
      for (let i = 1; i < sign.length; i++) {
        if (sign[i] === UNCHECKED) sign[i] = PRIME;
      }
    }
    return sign;
  }

  /** The position a new sieve starts from. */
  function start(options) {
    const n = clampN(options && options.n);
    return { n, used: [], next: 2, finished: false };
  }

  const legalMoves = (state) => (state.finished ? [] : ["step"]);

  /** The position after pressing the step button, or null once it is off. */
  function move(state, m) {
    if (m !== "step" || state.finished) return null;
    const sign = signs(state);
    const next = sieveWith(sign, state.next);
    return {
      n: state.n,
      used: state.used.concat(state.next),
      next,
      finished: next > Math.trunc(Math.sqrt(state.n)),
    };
  }

  const result = (state) => (state.finished ? "done" : null);

  /**
   * What the latest step did: the prime used, the numbers it crossed out for
   * the first time, and how many of its multiples were crossed out already.
   */
  function lastStep(state) {
    if (!state.used.length) return null;
    const p = state.used[state.used.length - 1];
    const before = signs({ n: state.n, used: state.used.slice(0, -1), next: p, finished: false });
    const fresh = [];
    let again = 0;
    for (let k = 2 * p; k <= state.n; k += p) {
      if (before[k - 1] === COMPOSITE) again++;
      else fresh.push(k);
    }
    return { p, fresh, again };
  }

  /** The numbers marked as primes in this position. */
  function primes(state) {
    const found = [];
    signs(state).forEach((s, i) => { if (s === PRIME) found.push(i + 1); });
    return found;
  }

  return {
    UNCHECKED, PRIME, COMPOSITE, MIN_N, MAX_N, START_N, SPIN,
    clampN, spin, grid, signs, start, legalMoves, move, result, lastStep, primes,
  };
})();
