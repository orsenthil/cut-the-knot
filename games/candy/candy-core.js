"use strict";

/*
 * Candy: numbers of candies on a circle (3 to 20 dots, 4 to start).
 *
 * One step, one-sided: every dot keeps half of its number and passes the
 * other half to the previous dot round the circle, so dot i ends with
 * half of its own number plus half of dot (i+1)'s. If that total is odd,
 * 1 is added. Halves are whole numbers rounded toward zero, which is
 * what truncating division gives; after any step every number is even.
 *
 * The Symmetric variant passes half to each neighbour and keeps nothing:
 * dot i ends with half of each neighbour, again plus 1 if the total is odd.
 *
 * Reset fills the circle with zeros, or with Random ticked, even numbers
 * from 2 to 20: (int)(random * 10) * 2 + 2. Clicking a dot's right half
 * adds 1 and its left half takes 1 away (withValue here).
 *
 * run() follows the step until all numbers are equal, a circle repeats,
 * or a step cap is hit. One-sided sharing always equalises in finitely
 * many steps; two-sided sharing does so when the number of dots is odd,
 * and can swap forever when it is even.
 */
const CandyCore = (() => {
  const MIN_N = 3;
  const MAX_N = 20;
  const DEFAULT_N = 4;

  /** Whole-number half, rounded toward zero: half(-3) is -1, half(3) is 1. */
  const half = (x) => Math.trunc(x / 2);

  /** The teacher's extra candy: an odd landing total gains 1 and is even. */
  const landed = (s) => (s % 2 !== 0 ? s + 1 : s);

  function clampN(n) {
    const v = Math.trunc(Number(n));
    if (!Number.isFinite(v)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, v));
  }

  /** Zeros, or random even numbers: trunc(rnd() * 10) * 2 + 2, so 2..20. */
  function fill(n, random, rnd = Math.random) {
    const m = clampN(n);
    return Array.from({ length: m }, () => (random ? Math.trunc(rnd() * 10) * 2 + 2 : 0));
  }

  /** The starting position as plain data. */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? DEFAULT_N : o.n);
    return {
      n: n,
      values: fill(n, Boolean(o.random), o.rnd),
      symmetric: Boolean(o.symmetric),
      random: Boolean(o.random),
      steps: 0,
    };
  }

  /** A copy of values with values[i] changed by delta (delta is +1 or -1). */
  function withValue(values, i, delta) {
    const next = values.slice();
    if (i >= 0 && i < next.length) next[i] += delta;
    return next;
  }

  /**
   * The half-packets that travel in one step, as the animation shows them:
   * { from, to, value } with value a halved number moving from one dot to
   * another. One-sided: one packet per dot, from dot i+1 to dot i.
   * Symmetric: two per dot, from each neighbour to dot i.
   */
  function moves(values, symmetric) {
    const n = values.length;
    const packets = [];
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      packets.push({ from: next, to: i, value: half(values[next]) });
      if (symmetric) {
        const prev = (i - 1 + n) % n;
        packets.push({ from: prev, to: i, value: half(values[prev]) });
      }
    }
    return packets;
  }

  /** What each dot keeps during a step: its own half, or 0 if symmetric. */
  function retained(values, symmetric) {
    return values.map((v) => (symmetric ? 0 : half(v)));
  }

  /** One step of the game. */
  function step(values, symmetric) {
    const n = values.length;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      if (symmetric) {
        out[i] = landed(half(values[(i - 1 + n) % n]) + half(values[(i + 1) % n]));
      } else {
        out[i] = landed(half(values[i]) + half(values[(i + 1) % n]));
      }
    }
    return out;
  }

  const isAllEqual = (values) => values.every((v) => v === values[0]);

  /** The common value, or null when the numbers are not all the same. */
  function equalValue(values) {
    return values.length && isAllEqual(values) ? values[0] : null;
  }

  /**
   * Follow a circle. Returns { equalAt: k, value } when it becomes all
   * equal after k steps, { loopAt: k, period } when a circle repeats, or
   * { unknown: true } when maxSteps steps were not enough.
   */
  function run(values, symmetric = false, maxSteps = 10000) {
    const seen = new Map();
    let cur = values.slice();
    for (let k = 0; k <= maxSteps; k++) {
      if (isAllEqual(cur)) return { equalAt: k, value: cur[0] };
      const key = cur.join(",");
      if (seen.has(key)) return { loopAt: k, period: k - seen.get(key) };
      seen.set(key, k);
      cur = step(cur, symmetric);
    }
    return { unknown: true };
  }

  return {
    MIN_N, MAX_N, DEFAULT_N,
    half, landed, clampN, fill, start, withValue, moves, retained, step,
    isAllEqual, equalValue, run,
  };
})();
