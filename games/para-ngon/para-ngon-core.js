"use strict";

/*
 * ParaNgonCore - the mathematics behind Bogomolny's ParaNgon applet.
 *
 * A polygon has N corners P0..P(N-1). For each corner Pi take the balance
 * point (barycenter) Qi of N/2 corners in a row, centred on Pi. The applet
 * draws the polygon Q0..Q(N-1) in blue. Its one idea:
 *
 *   Qi+1 - Qi = (Pi+N/2 - Pi) / (N/2),
 *
 * because every other term cancels. Half a turn later the same difference
 * returns with the opposite sign, so side i and side i+N/2 of Q are parallel
 * and equal: Q is a "paragon" (a parallelogram for N = 4, a parahexagon for
 * N = 6). Adding the two equations also gives Qi + Qi+N/2 = 2G for the common
 * centroid G, so every long diagonal of Q is bisected at G and all of them
 * pass through that one point.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, ParaNgonCore. A position is plain data
 * ({ n, points, cycle, hint }); functions return a new position instead of
 * changing the one they are given.
 */
const ParaNgonCore = (() => {
  /* The applet's number spinner: range 4..20, step 2, starting at 6. */
  const LIMITS = Object.freeze({ min: 4, max: 20, step: 2, initial: 6 });
  const SIZE = Object.freeze({ width: 400, height: 300 });

  const mod = (a, n) => ((a % n) + n) % n;

  /** The largest distance between two corners, used to scale tolerances. */
  function span(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return Math.max(1, Math.hypot(maxX - minX, maxY - minY));
  }

  /* ------------------------------------------------------------ the polygon */

  /** N/2, rounded down, as in the applet (for odd N the last corner is left out). */
  function halfCount(n) {
    return Math.floor(n / 2);
  }

  /**
   * The indices of the N/2 corners whose barycenter is Q_i, in order.
   * The applet centres the window: it starts at i - floor(N/4).
   */
  function windowIndices(n, i) {
    const k = halfCount(n);
    const start = i - Math.floor(k / 2);
    const out = [];
    for (let t = 0; t < k; t++) out.push(mod(start + t, n));
    return out;
  }

  /** The average of a list of points. */
  function average(points) {
    let x = 0, y = 0;
    for (const p of points) { x += p.x; y += p.y; }
    return { x: x / points.length, y: y / points.length };
  }

  /** The centroid (balance point) of all the corners. */
  function centroid(points) {
    return average(points);
  }

  /** Q_i: the barycenter of the N/2 corners in the window centred on i. */
  function barycenter(points, i) {
    return average(windowIndices(points.length, i).map((j) => points[j]));
  }

  /** The whole blue polygon Q0..Q(N-1). */
  function barycenters(points) {
    return points.map((_, i) => barycenter(points, i));
  }

  /* ----------------------------------------------------- the initial layout */

  /**
   * The applet's Reset: corners on a circle of radius min(w,h)/4 around the
   * centre, one per sector of angle PI/(N/2), each at a random angle inside
   * its sector. `random` returns a number in [0, 1).
   */
  function initialPolygon(n, width, height, random) {
    const rnd = random || Math.random;
    const cx = width / 2, cy = height / 2;
    const radius = Math.min(width, height) / 4;
    const sector = Math.PI / Math.floor(n / 2);
    const points = [];
    for (let i = 0; i < n; i++) {
      const angle = sector * i + sector * rnd();
      points.push({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
    }
    return points;
  }

  function clampN(n) {
    return Math.max(LIMITS.min, Math.min(LIMITS.max, Math.round(n)));
  }

  /**
   * One press of the applet's number spinner, with its exact wrap-around:
   * above the maximum it jumps to min + v - max - 1, below the minimum to
   * max + v - min + 1. That off-by-one is why odd N is reachable at all.
   */
  function stepN(n, up) {
    const { min, max, step } = LIMITS;
    let v = up ? n + step : n - step;
    if (up) {
      if (v > max) v = min + v - max - 1;
    } else if (v < min) {
      v = max + v - min + 1;
    }
    return v;
  }

  /* --------------------------------------------------------------- positions */

  /** A fresh position, as the applet opens: N = 6, no cycle, no hint. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? SIZE.width : o.width;
    const height = o.height === undefined ? SIZE.height : o.height;
    const n = o.n === undefined ? LIMITS.initial : clampN(o.n);
    return { n, points: initialPolygon(n, width, height, o.random), cycle: 0, hint: false };
  }

  /** New random corners, keeping N, the cycle step and the hint switch. */
  function shuffle(state, options) {
    const o = options || {};
    const width = o.width === undefined ? SIZE.width : o.width;
    const height = o.height === undefined ? SIZE.height : o.height;
    return { ...state, points: initialPolygon(state.n, width, height, o.random) };
  }

  /**
   * The applet's number change: new N, a fresh Set of corners (Reset), the
   * cycle kept but never past N, the hint switch untouched.
   */
  function withN(state, n, options) {
    const o = options || {};
    const width = o.width === undefined ? SIZE.width : o.width;
    const height = o.height === undefined ? SIZE.height : o.height;
    const nn = clampN(n);
    return {
      n: nn,
      points: initialPolygon(nn, width, height, o.random),
      cycle: Math.min(state.cycle, nn),
      hint: state.hint,
    };
  }

  /** The position with corner i moved to p. The old position is untouched. */
  function withPoint(state, i, p) {
    if (!Number.isInteger(i) || i < 0 || i >= state.points.length) return { ...state, points: state.points.map((q) => ({ ...q })) };
    const points = state.points.map((q, j) => (j === i ? { x: p.x, y: p.y } : { ...q }));
    return { ...state, points };
  }

  /* ------------------------------------------------------ the Cycle and Hint */

  /** The Cycle button: 0, 1, ..., N, then back to 0 (mod N+1). */
  function nextCycle(n, cycle) {
    return (cycle + 1) % (n + 1);
  }

  /** The corners highlighted at this cycle step (empty at step 0). */
  function cycleWindow(n, cycle) {
    return cycle <= 0 ? [] : windowIndices(n, cycle - 1);
  }

  /** The Hint checkbox: pairs (i, i + N/2) for i < N/2. */
  function hintPairs(n) {
    const k = halfCount(n);
    const out = [];
    for (let i = 0; i < k; i++) out.push([i, (i + k) % n]);
    return out;
  }

  /* ---------------------------------------------------------------- claims */

  function sideVector(points, i) {
    const n = points.length;
    const a = points[mod(i, n)], b = points[mod(i + 1, n)];
    return { x: b.x - a.x, y: b.y - a.y };
  }

  /**
   * The largest mismatch between a side of Q and the opposite side reversed.
   * Zero for a paragon; Infinity for an odd number of corners, which has no
   * opposite side.
   */
  function paragonGap(points) {
    const n = points.length;
    if (n % 2) return Infinity;
    const half = n / 2;
    let worst = 0;
    for (let i = 0; i < n; i++) {
      const a = sideVector(points, i), b = sideVector(points, i + half);
      worst = Math.max(worst, Math.hypot(a.x + b.x, a.y + b.y));
    }
    return worst;
  }

  function isParagon(points) {
    if (points.length % 2) return false;
    return paragonGap(points) <= 1e-9 * span(points);
  }

  /**
   * The largest distance of Qi + Qi+N/2 from 2G. It is zero exactly when all
   * the long diagonals are bisected by the common centroid G.
   */
  function diagonalSpread(points) {
    const n = points.length;
    if (n % 2) return Infinity;
    const half = n / 2;
    const Q = barycenters(points);
    const G = centroid(points);
    let worst = 0;
    for (let i = 0; i < n; i++) {
      worst = Math.max(worst, Math.hypot(Q[i].x + Q[(i + half) % n].x - 2 * G.x,
                                         Q[i].y + Q[(i + half) % n].y - 2 * G.y));
    }
    return worst;
  }

  /**
   * The largest error in Qi+1 - Qi = (Pi+l - Pi-j)/k, where the window of k
   * corners starts at i-j and l = k-j. The middle terms cancel; this is the
   * identity the paragon proof uses.
   */
  function sideFormulaError(points) {
    const n = points.length;
    const k = halfCount(n);
    const j = Math.floor(k / 2);
    const l = k - j;
    const Q = barycenters(points);
    let worst = 0;
    for (let i = 0; i < n; i++) {
      const side = sideVector(Q, i);
      const chord = {
        x: (points[mod(i + l, n)].x - points[mod(i - j, n)].x) / k,
        y: (points[mod(i + l, n)].y - points[mod(i - j, n)].y) / k,
      };
      worst = Math.max(worst, Math.hypot(side.x - chord.x, side.y - chord.y));
    }
    return worst;
  }

  /** The page's claims, tested numerically at this position. */
  function claims(state) {
    const Q = barycenters(state.points);
    const even = state.n % 2 === 0;
    const tol = 1e-9 * span(state.points);
    return {
      nEven: even,
      paragon: even && paragonGap(Q) <= tol,
      diagonalsMeet: even && diagonalSpread(state.points) <= tol,
      sideFormula: sideFormulaError(state.points) <= tol,
    };
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    LIMITS, SIZE,
    halfCount, windowIndices, centroid, barycenter, barycenters,
    initialPolygon, clampN, stepN,
    start, shuffle, withN, withPoint,
    nextCycle, cycleWindow, hintPairs,
    sideVector, paragonGap, isParagon, diagonalSpread, sideFormulaError, claims,
    result,
  };
})();
