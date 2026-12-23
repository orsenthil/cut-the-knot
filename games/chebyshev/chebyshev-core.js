"use strict";

/*
 * Chebyshev polynomials of the first kind, T_n(x) = cos(n * arccos(x)),
 * for degrees from a lowest to a highest degree, all drawn at once on
 * -1 <= x <= 1. There is nothing to win or lose: the player changes the
 * degree range and slides a probe along the axis to read off values.
 *
 * The one idea the code relies on is the cosine substitution. Writing
 * x = cos(theta) with 0 <= theta <= PI turns arccos(x) into theta, so
 * T_n(cos(theta)) = cos(n * theta). Boundedness, the roots and the
 * alternating extreme values all read off from that, and the recurrence
 * T_0 = 1, T_1 = x, T_{n+1} = 2x*T_n - T_{n-1} gives a second way to
 * compute the same values, which the logic test compares everywhere.
 *
 * This file is the mathematics and nothing else: no document, no window,
 * no storage. It defines one global, ChebyshevCore, so the page loads it
 * with a plain <script> and porting/check-chebyshev.mjs loads it in Node.
 * A state is plain data: { nMin, nMax, probeX, displayNums }. Functions
 * take a state and return a new one; they do not change what they are given.
 */
const ChebyshevCore = (() => {
  const MIN_DEGREE = 1;
  const MAX_DEGREE = 100;
  const DEFAULT_MIN = 1;
  const DEFAULT_MAX = 3;
  // With the Min/Max boxes hidden, degrees 1 to 25 are drawn instead.
  const HIDDEN_MIN = 1;
  const HIDDEN_MAX = 25;
  const DEFAULT_PROBE = 0.5;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** A whole degree in [1, 100]; anything not a finite number falls back. */
  function clampDegree(v, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return clamp(Math.round(n), MIN_DEGREE, MAX_DEGREE);
  }

  /** A probe position in [-1, 1]; anything not a finite number falls back. */
  function clampProbe(v, fallback) {
    const x = Number(v);
    if (!Number.isFinite(x)) return fallback;
    return clamp(x, -1, 1);
  }

  /** The starting picture: degrees 1 to 3, probe at x = 0.5, boxes shown. */
  function start(options) {
    const o = options || {};
    return {
      nMin: clampDegree(o.nMin, DEFAULT_MIN),
      nMax: clampDegree(o.nMax, DEFAULT_MAX),
      probeX: clampProbe(o.probeX, DEFAULT_PROBE),
      displayNums: o.displayNums !== false,
    };
  }

  /** The degrees drawn for a state, lowest first; empty if Min > Max. */
  function degrees(state) {
    const lo = state.displayNums ? state.nMin : HIDDEN_MIN;
    const hi = state.displayNums ? state.nMax : HIDDEN_MAX;
    const out = [];
    for (let n = lo; n <= hi; n++) out.push(n);
    return out;
  }

  function usable(n, x) {
    return Number.isInteger(n) && n >= 0 && Number.isFinite(x) && x >= -1 && x <= 1;
  }

  /**
   * T_n(x) = cos(n * arccos(x)). Degrees are whole numbers >= 0 and x
   * must lie in [-1, 1]; anything else gives NaN, since arccos is not
   * real outside that interval.
   */
  function value(n, x) {
    if (!usable(n, x)) return NaN;
    return Math.cos(n * Math.acos(clamp(x, -1, 1)));
  }

  /** The same T_n(x) by the recurrence T_{k+1} = 2x*T_k - T_{k-1}. */
  function recurrenceValue(n, x) {
    if (!usable(n, x)) return NaN;
    if (n === 0) return 1;
    if (n === 1) return x;
    let prev = 1;
    let cur = x;
    for (let k = 1; k < n; k++) {
      const next = 2 * x * cur - prev;
      prev = cur;
      cur = next;
    }
    return cur;
  }

  /** `count` points of (x, T_n(x)) with x running from -1 to 1 inclusive. */
  function sample(n, count) {
    const m = Math.max(2, Math.round(Number(count) || 2));
    const pts = [];
    for (let i = 0; i < m; i++) {
      const x = i === m - 1 ? 1 : -1 + (2 * i) / (m - 1);
      pts.push({ x, y: value(n, x) });
    }
    return pts;
  }

  /**
   * The roots of T_n: cos(k*PI/n) arguments where n*theta is an odd
   * multiple of PI/2, i.e. x = cos((2k+1)*PI/(2n)) for k = 0..n-1,
   * returned in increasing order. T_0 has no roots.
   */
  function roots(n) {
    if (!Number.isInteger(n) || n < 1) return [];
    const out = [];
    for (let k = n - 1; k >= 0; k--) out.push(Math.cos(((2 * k + 1) * Math.PI) / (2 * n)));
    return out;
  }

  /**
   * The extreme points of T_n on [-1,1]: x = cos(k*PI/n) for k = 0..n,
   * where the value is cos(k*PI) = (-1)^k, so the values alternate
   * between 1 and -1. Returned from x = 1 down to x = -1.
   */
  function extrema(n) {
    if (!Number.isInteger(n) || n < 1) return [];
    const out = [];
    for (let k = 0; k <= n; k++) {
      out.push({ x: Math.cos((k * Math.PI) / n), y: k % 2 ? -1 : 1 });
    }
    return out;
  }

  /**
   * The claims the picture rests on, checked for the degrees in `state`:
   * every value lies between -1 and 1, the endpoints are right, the
   * recurrence agrees with the cosine formula, the roots really are n
   * roots, and the extreme values alternate between 1 and -1. Over an
   * empty range (Min > Max) each claim holds vacuously.
   */
  function claims(state) {
    const degs = degrees(state);
    let bounded = true;
    let endpoints = true;
    let recurrence = true;
    let rootsOk = true;
    let extremaOk = true;
    for (const n of degs) {
      for (let i = 0; i <= 200 && bounded; i++) {
        const y = value(n, -1 + i / 100);
        if (!(y >= -1 - 1e-9 && y <= 1 + 1e-9)) bounded = false;
      }
      if (Math.abs(value(n, 1) - 1) > 1e-12) endpoints = false;
      if (Math.abs(value(n, -1) - (n % 2 ? -1 : 1)) > 1e-12) endpoints = false;
      for (let i = 0; i <= 100 && recurrence; i++) {
        const x = -1 + i / 50;
        if (Math.abs(value(n, x) - recurrenceValue(n, x)) > 1e-9) recurrence = false;
      }
      if (Math.abs(value(n, state.probeX) - recurrenceValue(n, state.probeX)) > 1e-9) recurrence = false;
      const rs = roots(n);
      if (rs.length !== n) rootsOk = false;
      for (const r of rs) {
        if (!(r > -1 && r < 1) || Math.abs(value(n, r)) > 1e-7) rootsOk = false;
      }
      const es = extrema(n);
      if (es.length !== n + 1) extremaOk = false;
      for (let k = 0; k < es.length; k++) {
        if (Math.abs(value(n, es[k].x) - es[k].y) > 1e-9) extremaOk = false;
        if (k > 0 && es[k].y === es[k - 1].y) extremaOk = false;
      }
    }
    return { bounded, endpoints, recurrence, rootsOk, extremaOk };
  }

  /**
   * The next state after a move, or null for a move that cannot be read:
   * {type:"min", value}, {type:"max", value}, {type:"probe", x},
   * {type:"displayNums", value} or {type:"reset"}. Degrees are clamped
   * to 1..100 and the probe to [-1, 1]; Min may exceed Max, which simply
   * draws no curves, exactly as setting the two numbers that way does.
   */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    if (m.type === "reset") return start();
    if (m.type === "min" || m.type === "max") {
      if (!Number.isFinite(Number(m.value))) return null;
      const next = { ...state };
      if (m.type === "min") next.nMin = clampDegree(m.value, state.nMin);
      else next.nMax = clampDegree(m.value, state.nMax);
      return next;
    }
    if (m.type === "probe") {
      if (!Number.isFinite(Number(m.x))) return null;
      return { ...state, probeX: clampProbe(m.x, state.probeX) };
    }
    if (m.type === "displayNums") {
      return { ...state, displayNums: Boolean(m.value) };
    }
    return null;
  }

  /** The values of the drawn degrees at the probe position. */
  function probeValues(state) {
    return degrees(state).map((n) => ({ n, y: value(n, state.probeX) }));
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    MIN_DEGREE, MAX_DEGREE, DEFAULT_MIN, DEFAULT_MAX,
    HIDDEN_MIN, HIDDEN_MAX, DEFAULT_PROBE,
    clampDegree, clampProbe, start, degrees, value, recurrenceValue,
    sample, roots, extrema, claims, move, probeValues, result,
  };
})();
