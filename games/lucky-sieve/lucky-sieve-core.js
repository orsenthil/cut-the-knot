"use strict";

/*
 * Lucky Sieve, from Alexander Bogomolny's applet LuckySieve.
 *
 * Write the numbers 1 to N in a square table. Cross out every second number.
 * The first number left after 1 is 3: cross out every third number still in
 * the list. The next survivor is 7: cross out every seventh. The numbers that
 * are never crossed out are the lucky numbers (OEIS A000959).
 *
 * The applet keeps one marker per number - 0 still in, 1 lucky, 2 crossed out -
 * plus the list of numbers still in play. One step finds the first still-in
 * number after 1, marks it lucky, and crosses out the m-th, 2m-th, ... entries
 * of that list (0-based index m - 1, then +m), which is exactly "remove every
 * m-th number among the remaining ones". The table dimension d gives N = d*d,
 * with d from 2 to 30 (the applet's spinner range), 10 by default.
 *
 * The applet also has SetM and FinishPrimes methods, but nothing ever calls
 * them: they are dead code, so they are not ported.
 *
 * DOM-free and one global, LuckySieveCore. Positions are plain data, so they
 * can be saved and handed to the tutor as they are.
 */
const LuckySieveCore = (() => {
  const UNMARKED = 0, LUCKY = 1, CROSSED = 2;
  const MIN_SIZE = 2, MAX_SIZE = 30, DEFAULT_SIZE = 10;

  /** The applet's spinner only offers integers 2..30; anything else clamps. */
  function clampSize(size) {
    const d = Math.floor(Number(size));
    if (!Number.isFinite(d)) return DEFAULT_SIZE;
    return Math.min(MAX_SIZE, Math.max(MIN_SIZE, d));
  }

  /** A fresh table: every number still in, 1 already lucky. */
  function start(options) {
    const size = clampSize(options && options.size !== undefined ? options.size : DEFAULT_SIZE);
    const n = size * size;
    const which = new Array(n).fill(UNMARKED);
    which[0] = LUCKY;
    const luckies = [];
    for (let i = 1; i <= n; i++) luckies.push(i);
    return { size, n, which, luckies, steps: 0 };
  }

  /** The next number to sieve (the applet's m), or 0 when none is left. */
  function nextCandidate(state) {
    for (let i = 1; i < state.luckies.length; i++) {
      const m = state.luckies[i];
      if (state.which[m - 1] === UNMARKED) return m;
    }
    return 0;
  }

  function canStep(state) {
    return nextCandidate(state) !== 0;
  }

  /**
   * One press of "One step": mark m lucky and cross out every m-th entry of
   * the list. Returns a new position; the one given is not changed.
   */
  function step(state) {
    const m = nextCandidate(state);
    if (!m) return state;
    const which = state.which.slice();
    which[m - 1] = LUCKY;
    for (let i = m - 1; i < state.luckies.length; i += m) which[state.luckies[i] - 1] = CROSSED;
    const luckies = [];
    for (let i = 0; i < state.n; i++) if (which[i] !== CROSSED) luckies.push(i + 1);
    return { size: state.size, n: state.n, which, luckies, steps: state.steps + 1 };
  }

  /** Press "One step" until nothing is left to sieve. */
  function finish(state) {
    let s = state;
    while (canStep(s)) s = step(s);
    return s;
  }

  /** "done" once every number is marked, else null. */
  function result(state) {
    return canStep(state) ? null : "done";
  }

  /** The lucky numbers so far, in order. */
  function luckyNumbers(state) {
    const out = [];
    for (let i = 0; i < state.n; i++) if (state.which[i] === LUCKY) out.push(i + 1);
    return out;
  }

  /** The numbers crossed out so far, in order. */
  function crossedNumbers(state) {
    const out = [];
    for (let i = 0; i < state.n; i++) if (state.which[i] === CROSSED) out.push(i + 1);
    return out;
  }

  /** The position as plain data for the player's record and the tutor. */
  function position(state) {
    return {
      size: state.size,
      steps: state.steps,
      next: nextCandidate(state) || null,
      lucky: luckyNumbers(state),
      crossed: crossedNumbers(state),
    };
  }

  return {
    UNMARKED, LUCKY, CROSSED, MIN_SIZE, MAX_SIZE, DEFAULT_SIZE,
    clampSize, start, nextCandidate, canStep, step, finish, result,
    luckyNumbers, crossedNumbers, position,
  };
})();
