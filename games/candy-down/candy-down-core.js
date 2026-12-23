"use strict";

/*
 * Candy Down: students in a circle splitting their candies.
 *
 * N students (3 to 20, 4 to start) each hold a number of candies. One step:
 * everyone divides their holding into two equal piles, throwing away one
 * candy if the holding is odd, gives one pile to the next student, and keeps
 * the other. In index terms (indices round the circle) student i ends with
 * trunc(a[i] / 2) + trunc(a[i + 1] / 2): their own kept pile plus the pile
 * arriving from the next student. With "Symmetric" ticked everyone gives one
 * pile to each neighbour and keeps nothing, so student i ends with
 * trunc(a[i - 1] / 2) + trunc(a[i + 1] / 2).
 *
 * The applet's Java integer division truncates toward zero, which is floor
 * division for the nonnegative candy counts of the puzzle; trunc() here
 * keeps negative holdings (reachable by clicking a number's left side past
 * zero) behaving as the applet's did. Clicking the right side of a number
 * adds 1 and the left side takes 1 away, with no limit either way.
 *
 * Reset fills every holding with 0, or with a random integer from 2 to 21
 * when "Random" is ticked: (int) (20 * random) + 2.
 *
 * plan() exposes the moving piles the step is built from: the pile each
 * student receives, who it travels from, and what each disc shows while the
 * piles are on their way (a kept half, or nothing in the symmetric version).
 */

const CandyDownCore = (() => {
  const MIN_N = 3;
  const MAX_N = 20;
  const DEFAULT_N = 4;
  const RANDOM_SPAN = 20; // random holdings are trunc(rnd() * 20) + 2, i.e. 2..21

  const half = (x) => Math.trunc(x / 2);

  /** One step of the circle, one-way or symmetric. Does not mutate `a`. */
  function step(a, symmetric = false) {
    const n = a.length;
    if (symmetric) {
      return a.map((_, i) => half(a[(i + 1) % n]) + half(a[(i - 1 + n) % n]));
    }
    return a.map((x, i) => half(x) + half(a[(i + 1) % n]));
  }

  /**
   * The step as travelling piles: `base[i]` is what disc i shows during the
   * travel, each pile moves from one student (`from`) to another (`to`)
   * carrying `value` candies, and `next` is the circle the step lands on.
   */
  function plan(a, symmetric = false) {
    const n = a.length;
    const base = new Array(n);
    const piles = [];
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (symmetric) {
        const prev = (i - 1 + n) % n;
        piles.push({ from: next, to: i, value: half(a[next]) });
        piles.push({ from: prev, to: i, value: half(a[prev]) });
        base[i] = 0;
      } else {
        piles.push({ from: next, to: i, value: half(a[next]) });
        base[i] = half(a[i]);
      }
    }
    const nextValues = base.slice();
    for (const p of piles) nextValues[p.to] += p.value;
    return { base, piles, next: nextValues };
  }

  const allEqual = (a) => a.every((x) => x === a[0]);

  /** `delta` added to holding `i`, as a new circle; null if that is no move. */
  function edit(a, i, delta) {
    if (!Number.isInteger(i) || i < 0 || i >= a.length) return null;
    if (!Number.isInteger(delta)) return null;
    const b = a.slice();
    b[i] += delta;
    return b;
  }

  /** Fill a circle: zeros, or random holdings from 2 to 21. */
  function fill(n, random, rnd = Math.random) {
    return Array.from({ length: n }, () =>
      random ? Math.trunc(rnd() * RANDOM_SPAN) + 2 : 0);
  }

  /** The position a new circle starts from, as plain data for the record. */
  function start(options = {}) {
    const n = options.n === undefined ? DEFAULT_N : options.n;
    return {
      values: fill(n, Boolean(options.random), options.rnd),
      symmetric: Boolean(options.symmetric),
      steps: 0,
    };
  }

  /**
   * Follow a circle step by step. Returns { equalAt, value } when everyone
   * holds the same number after that many steps, { loopStart, period } when
   * a circle repeats, or { unknown: true } if neither happens in time.
   */
  function run(a, symmetric = false, maxSteps = 100000) {
    const seen = new Map();
    let cur = a.slice();
    for (let k = 0; k <= maxSteps; k++) {
      if (allEqual(cur)) return { equalAt: k, value: cur[0] };
      const key = cur.join(",");
      if (seen.has(key)) return { loopStart: seen.get(key), period: k - seen.get(key) };
      seen.set(key, k);
      cur = step(cur, symmetric);
    }
    return { unknown: true };
  }

  return { MIN_N, MAX_N, DEFAULT_N, RANDOM_SPAN, half, step, plan, allEqual, edit, fill, start, run };
})();
