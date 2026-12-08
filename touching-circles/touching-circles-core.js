"use strict";

/*
 * Touching Circles, from Alexander Bogomolny's applet TouchingCircles
 * (cut-the-knot.org/Curriculum/Geometry/TouchingCircles.shtml).
 *
 * Given an n-gon with vertices V_0, ..., V_{n-1} and side lengths
 * a_i = |V_i V_{(i+1) mod n}|, we seek circles centered at each vertex such
 * that consecutive circles are mutually tangent: r_i + r_{(i+1) mod n} = a_i.
 *
 * The key idea is parity of the cyclic linear system. Eliminating r_1..r_{n-1}
 * leaves r_0 = a_{n-1} - a_{n-2} + ... + (-1)^{n-1} a_0 + (-1)^n r_0.
 * - When n is odd, (-1)^n = -1, giving the unique solution
 *   r_0 = (a_0 - a_1 + a_2 - ... + a_{n-1}) / 2.
 * - When n is even, (-1)^n = +1, so r_0 cancels: a solution exists iff the
 *   alternating sum a_0 - a_1 + a_2 - ... - a_{n-1} = 0, and when it does,
 *   r_0 is a free parameter (the applet's scrollbar X).
 * Any negative signed radius r_i is drawn with radius |r_i| and touches its
 * neighbors internally.
 *
 * This file is pure geometry with no DOM or storage dependencies. It defines
 * one global, TouchingCirclesCore.
 */
const TouchingCirclesCore = (() => {
  const BOARD = Object.freeze({ width: 400, height: 300, margin: 14 });
  const MIN_N = 3;
  const MAX_N = 40;
  const DEFAULT_N = 3;
  const MIN_X = 0;
  const MAX_X = 200;
  const DEFAULT_X = 50;
  const CLOSED_EPS = 1.5;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function clampPoint(p) {
    return {
      x: clamp(p.x, BOARD.margin, BOARD.width - BOARD.margin),
      y: clamp(p.y, BOARD.margin, BOARD.height - BOARD.margin),
    };
  }

  /** Simple deterministic PRNG so start() is reproducible when no rng is passed. */
  function makeSeededRng(seed) {
    let s = (seed * 2654435761) >>> 0;
    if (s === 0) s = 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * Generate an n-gon matching TouchingCirclesCanvas.Reset():
   * radius = min(width / 4, height / 4) around (width / 2, height / 2),
   * angle_i = (2*pi / n) * i + rand * (2*pi / (3 * n)).
   */
  function makePolygon(n, rng) {
    const count = clamp(Math.round(n), MIN_N, MAX_N);
    const rand = typeof rng === "function" ? rng : makeSeededRng(count + 17);
    const rad = Math.min(Math.floor(BOARD.width / 4), Math.floor(BOARD.height / 4));
    const cx = Math.floor(BOARD.width / 2);
    const cy = Math.floor(BOARD.height / 2);
    const step = (2 * Math.PI) / count;
    const jitter = step / 3;
    const V = [];
    for (let i = 0; i < count; i++) {
      const a = step * i + rand() * jitter;
      V.push({
        x: cx + rad * Math.cos(a),
        y: cy + rad * Math.sin(a),
      });
    }
    return V;
  }

  /** Initial state: plain data { n, x, V }. */
  function start(options) {
    const opts = options || {};
    const n = clamp(Math.round(opts.n === undefined ? DEFAULT_N : opts.n), MIN_N, MAX_N);
    const x = clamp(opts.x === undefined ? DEFAULT_X : Number(opts.x), MIN_X, MAX_X);
    const V = Array.isArray(opts.V) && opts.V.length === n
      ? opts.V.map(clampPoint)
      : makePolygon(n, opts.rng);
    return { n, x, V };
  }

  function withVertex(state, index, pt) {
    if (index < 0 || index >= state.n) return state;
    const V = state.V.slice();
    V[index] = clampPoint(pt);
    return { n: state.n, x: state.x, V };
  }

  function withN(state, n, rng) {
    const nextN = clamp(Math.round(n), MIN_N, MAX_N);
    return { n: nextN, x: state.x, V: makePolygon(nextN, rng) };
  }

  function withX(state, x) {
    return { n: state.n, x: clamp(Number(x), MIN_X, MAX_X), V: state.V };
  }

  function reset(state, rng) {
    return { n: state.n, x: state.x, V: makePolygon(state.n, rng) };
  }

  /**
   * Compute side lengths, signed radii, drawn circles, closing gap, and
   * tangency points, matching TouchingCirclesCanvas.GetCircles().
   */
  function compute(state) {
    const n = state.n;
    const V = state.V;
    const sides = new Array(n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      sides[i] = Math.hypot(V[j].x - V[i].x, V[j].y - V[i].y);
    }

    let altSum = 0;
    for (let i = 0; i < n; i++) {
      altSum += i % 2 === 1 ? -sides[i] : sides[i];
    }

    const isOdd = n % 2 === 1;
    const signedRadii = new Array(n);
    signedRadii[0] = isOdd ? altSum / 2 : state.x;
    for (let i = 1; i < n; i++) {
      signedRadii[i] = sides[i - 1] - signedRadii[i - 1];
    }

    const circles = new Array(n);
    let negativeCount = 0;
    for (let i = 0; i < n; i++) {
      const sr = signedRadii[i];
      const internal = sr < -1e-9;
      if (internal) negativeCount++;
      circles[i] = {
        center: V[i],
        signedRadius: sr,
        radius: Math.abs(sr),
        internal,
      };
    }

    // For odd n, r_{n-1} + r_0 - a_{n-1} = 0 identically.
    // For even n, r_{n-1} + r_0 - a_{n-1} = altSum identically.
    const closingGap = (signedRadii[n - 1] + signedRadii[0]) - sides[n - 1];
    const isClosed = isOdd || Math.abs(closingGap) <= CLOSED_EPS;

    const touchPoints = new Array(n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = sides[i];
      if (a < 1e-9 || (i === n - 1 && !isClosed)) {
        touchPoints[i] = null;
      } else {
        const t = signedRadii[i] / a;
        touchPoints[i] = {
          x: V[i].x + t * (V[j].x - V[i].x),
          y: V[i].y + t * (V[j].y - V[i].y),
          internal: signedRadii[i] < -1e-9 || signedRadii[j] < -1e-9,
          closing: i === n - 1,
        };
      }
    }

    return {
      n,
      x: state.x,
      isOdd,
      sides,
      altSum,
      signedRadii,
      circles,
      closingGap,
      isClosed,
      negativeCount,
      touchPoints,
    };
  }

  return {
    BOARD,
    MIN_N,
    MAX_N,
    DEFAULT_N,
    MIN_X,
    MAX_X,
    DEFAULT_X,
    CLOSED_EPS,
    makePolygon,
    start,
    withVertex,
    withN,
    withX,
    reset,
    compute,
  };
})();
