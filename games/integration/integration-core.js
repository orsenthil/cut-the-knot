"use strict";

/*
 * Riemann Sums, from Alexander Bogomolny's applet Integration.
 *
 * A smooth curve, a natural cubic spline through draggable control points, is
 * approximated by rectangles: on each subinterval the height is the value at
 * the left end, the right end, the lower or the higher of the two, the
 * midpoint, or a random point. Beside it the applet draws the exact integral
 * as a function of the upper limit and the running sum of the rectangles.
 *
 * The one idea: on each interval the spline is a cubic, so its value and its
 * exact integral are computed in closed form from the second derivatives M at
 * the knots, which solve a tridiagonal system (M is 0 at both ends: a natural
 * spline).
 *
 * No DOM: this file is the maths. The page loads it as one global,
 * IntegrationCore, and porting/check-integration.mjs loads it in Node.
 */

const IntegrationCore = (() => {
  /* ------------------------------------------------------------ constants */

  const XMIN = -5, XMAX = 5;                        // the plot's x range (the applet's XMargin..width-XMargin)
  const KNOTS = 11;                                 // control points in the applet's start
  const DEFAULT_INTERVALS = 20;                      // its scrollbar starts at 20
  const MIN_INTERVALS = 1, MAX_INTERVALS = 110;      // its scrollbar is 1..110
  const YLIMIT = 30;                                // heights stay in the picture (its canvas shows about +-31.7)
  const MAX_POINTS = 30;                             // more than the applet's 11, still light to draw
  const MIN_GAP = 0.1;                               // closest two control points may be in x
  const METHODS = ["left", "right", "random", "midpoint", "lower", "upper"];

  // The applet spaces its 11 points (W - 2*XMargin)/11 apart, not /10, and
  // starts them on y = 25/3 - (i-5)^2 (the screen flips y; the port draws y up).
  const seedX = (i) => XMIN + (i * (XMAX - XMIN)) / KNOTS;
  const seedY = (i) => 25 / 3 - (i - 5) * (i - 5);

  /* ------------------------------------------------------------- helpers */

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampY = (y) => clamp(y, -YLIMIT, YLIMIT);
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);

  /** xorshift32: a tiny deterministic generator, so a random sample is part of the position. */
  function makeRandom(seed) {
    let s = (seed >>> 0) || 1;
    const next = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    // Nearby seeds must not give nearby first draws, so the first few are discarded.
    for (let i = 0; i < 8; i++) next();
    return next;
  }

  /* --------------------------------------------------------------- state */

  /** The position a new page starts from: the applet's 11 points, Random, 20 intervals. */
  function start() {
    return {
      points: Array.from({ length: KNOTS }, (_, i) => ({ x: seedX(i), y: seedY(i) })),
      method: "random",          // the applet's Random checkbox is the one selected
      intervals: DEFAULT_INTERVALS,
      showIntegral: false,       // its "Show integral" box starts unchecked
      seed: 1,
    };
  }

  const setMethod = (state, method) => (METHODS.includes(method) ? { ...state, method } : null);
  const setIntervals = (state, n) =>
    Number.isInteger(n) && n >= MIN_INTERVALS && n <= MAX_INTERVALS ? { ...state, intervals: n } : null;
  const setShowIntegral = (state, on) => ({ ...state, showIntegral: !!on });
  const reroll = (state) => ({ ...state, seed: (state.seed + 1) >>> 0 || 1 });

  /** Move control point i to height y (x is fixed: the applet only drags up and down). */
  function movePoint(state, i, y) {
    if (!Number.isInteger(i) || i < 0 || i >= state.points.length || !isNum(y)) return null;
    return { ...state, points: state.points.map((p, k) => (k === i ? { x: p.x, y: clampY(y) } : p)) };
  }

  /** Add a control point at (x, y), keeping the points sorted; null when it is too close, outside, or full. */
  function insertPoint(state, x, y) {
    if (!isNum(x) || !isNum(y) || x < XMIN || x > XMAX) return null;
    if (state.points.length >= MAX_POINTS) return null;
    if (state.points.some((p) => Math.abs(p.x - x) < MIN_GAP)) return null;
    const points = state.points.concat([{ x, y: clampY(y) }]).sort((a, b) => a.x - b.x);
    return { ...state, points };
  }

  /* -------------------------------------------------------------- spline */

  /** Thomas algorithm: solve a tridiagonal system (lower[0] and upper[n-1] unused). */
  function solveTridiagonal(lower, diag, upper, rhs) {
    const n = diag.length, c = new Array(n), d = new Array(n), x = new Array(n);
    c[0] = upper[0] / diag[0];
    d[0] = rhs[0] / diag[0];
    for (let i = 1; i < n; i++) {
      const den = diag[i] - lower[i] * c[i - 1];
      c[i] = upper[i] / den;
      d[i] = (rhs[i] - lower[i] * d[i - 1]) / den;
    }
    x[n - 1] = d[n - 1];
    for (let i = n - 2; i >= 0; i--) x[i] = d[i] - c[i] * x[i + 1];
    return x;
  }

  /** The second derivatives M at the knots of the natural cubic spline (M[0] = M[n-1] = 0). */
  function secondDerivatives(points) {
    const n = points.length, M = new Array(n).fill(0);
    if (n < 3) return M;
    const h = Array.from({ length: n - 1 }, (_, i) => points[i + 1].x - points[i].x);
    const m = n - 2;
    const lower = new Array(m).fill(0), diag = new Array(m), upper = new Array(m).fill(0), rhs = new Array(m);
    for (let k = 1; k < n - 1; k++) {
      const j = k - 1;
      diag[j] = 2 * (h[j] + h[j + 1]);
      if (j > 0) lower[j] = h[j];
      if (j < m - 1) upper[j] = h[j + 1];
      rhs[j] = 6 * ((points[k + 1].y - points[k].y) / h[k] - (points[k].y - points[k - 1].y) / h[k - 1]);
    }
    const inner = solveTridiagonal(lower, diag, upper, rhs);
    for (let k = 0; k < m; k++) M[k + 1] = inner[k];
    return M;
  }

  /** The interval [i, i+1] holding x; the first or last one outside the knots (the applet does the same). */
  function intervalIndex(points, x) {
    let lo = 0, hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].x > x) hi = mid; else lo = mid;
    }
    return lo;
  }

  /** The spline's value at x (extrapolated past the end knots, as the applet does). */
  function valueAt(points, M, x) {
    const i = intervalIndex(points, x);
    const h = points[i + 1].x - points[i].x;
    const B = (points[i + 1].x - x) / h, A = (x - points[i].x) / h;
    const M0 = i === 0 ? 0 : M[i], M1 = i >= points.length - 2 ? 0 : M[i + 1];
    return B * points[i].y + A * points[i + 1].y + ((B * B * B - B) * M0 + (A * A * A - A) * M1) * h * h / 6;
  }

  /** The exact integral from the first knot to every knot (In[i] in the applet). */
  function cumulativeAtKnots(points, M) {
    const cum = new Array(points.length).fill(0);
    for (let i = 0; i < points.length - 1; i++) {
      const h = points[i + 1].x - points[i].x;
      cum[i + 1] = cum[i] + (h * (points[i].y + points[i + 1].y)) / 2 - (h * h * h * (M[i] + M[i + 1])) / 24;
    }
    return cum;
  }

  /** The exact integral from the first knot to x (the applet's Integral/ComputeIntegral). */
  function integralTo(points, M, cum, x) {
    const i = intervalIndex(points, x);
    const h = points[i + 1].x - points[i].x;
    const B = (points[i + 1].x - x) / h, A = (x - points[i].x) / h;
    const M0 = i === 0 ? 0 : M[i], M1 = i >= points.length - 2 ? 0 : M[i + 1];
    const y0 = points[i].y, y1 = points[i + 1].y;
    const piece =
      (h * (y0 * (A - (A * A) / 2) + (y1 * A * A) / 2)) +
      ((h * h * h) / 6) * (M0 * (B * B / 2 - (B * B * B * B) / 4 - 1 / 4) + M1 * (A * A * A * A / 4 - A * A / 2));
    return cum[i] + piece;
  }

  /* ----------------------------------------------------------- rectangles */

  const step = (state) => (XMAX - XMIN) / state.intervals;

  /**
   * The n rectangles the chosen method draws: {x0, x1, y} with y the height at
   * the chosen point of each subinterval. For "left"/"right"/"midpoint"/
   * "random" it is the spline's value there; for "lower"/"upper" it is the
   * smaller/larger of the two end values (the applet's screen y makes its
   * "Lower" the larger value; the port draws y up and names it by value).
   */
  function rectangles(state) {
    const { points, intervals: n, method } = state;
    const M = secondDerivatives(points);
    const h = step(state);
    const rnd = method === "random" ? makeRandom(state.seed) : null;
    const out = [];
    for (let i = 0; i < n; i++) {
      const x0 = XMIN + h * i, x1 = x0 + h;
      let y;
      if (method === "left") y = valueAt(points, M, x0);
      else if (method === "right") y = valueAt(points, M, x1);
      else if (method === "midpoint") y = valueAt(points, M, x0 + h / 2);
      else if (method === "random") y = valueAt(points, M, x0 + h * rnd());
      else y = Math[method === "lower" ? "min" : "max"](valueAt(points, M, x0), valueAt(points, M, x1));
      out.push({ x0, x1, y });
    }
    return out;
  }

  /** The signed area of the rectangles (the Riemann sum). */
  const riemannSum = (rects) => rects.reduce((s, r) => s + (r.x1 - r.x0) * r.y, 0);

  /** The running sum as a staircase: n+1 points, starting at 0 and ending at riemannSum. */
  function runningSum(rects, x0 = XMIN) {
    const out = [{ x: x0, y: 0 }];
    let sum = 0;
    for (const r of rects) {
      sum += (r.x1 - r.x0) * r.y;
      out.push({ x: r.x1, y: sum });
    }
    return out;
  }

  /** The exact integral curve on [XMIN, XMAX] as `steps`+1 points. */
  function integralCurve(state, steps = 200) {
    const { points } = state;
    const M = secondDerivatives(points), cum = cumulativeAtKnots(points, M), out = [];
    for (let i = 0; i <= steps; i++) {
      const x = XMIN + ((XMAX - XMIN) * i) / steps;
      out.push({ x, y: integralTo(points, M, cum, x) });
    }
    return out;
  }

  /** The exact integral over the whole plot, from XMIN to XMAX. */
  function totalIntegral(state) {
    const { points } = state;
    const M = secondDerivatives(points);
    return integralTo(points, M, cumulativeAtKnots(points, M), XMAX);
  }

  /** The spline as a plain function of x, for the page's curve. */
  function curve(state) {
    const { points } = state;
    const M = secondDerivatives(points);
    return (x) => valueAt(points, M, x);
  }

  /** The value a press at (x, y) grabs: the curve near it, else null. */
  function nearestOnCurve(state, x, y, reach = 1.5) {
    if (!isNum(x) || !isNum(y)) return null;
    const f = curve(state)(clamp(x, XMIN, XMAX));
    return Math.abs(f - y) <= reach ? { x: clamp(x, XMIN, XMAX), y: f } : null;
  }

  return {
    XMIN, XMAX, YLIMIT, KNOTS, MIN_INTERVALS, MAX_INTERVALS, DEFAULT_INTERVALS, MAX_POINTS, METHODS,
    start, setMethod, setIntervals, setShowIntegral, reroll, movePoint, insertPoint,
    secondDerivatives, valueAt, cumulativeAtKnots, integralTo, intervalIndex,
    rectangles, riemannSum, runningSum, integralCurve, totalIntegral, curve, nearestOnCurve,
    clampY, makeRandom,
  };
})();
