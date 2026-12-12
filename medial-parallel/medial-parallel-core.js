"use strict";

/*
 * Medial Parallel, from Alexander Bogomolny's applet MedialParallel.
 *
 * Take a triangle ABC and a point P on side AB. Draw through P the parallel to
 * BC until it meets CA, from there the parallel to AB until it meets BC, from
 * there the parallel to CA until it meets AB, and so on round the triangle,
 * the sides in the order BC, AB, CA, BC, AB, CA. The applet draws these six
 * parallels as a red path P, Q1, ..., Q6. The idea the page rests on: the sixth
 * parallel always ends exactly at P, whatever the triangle and wherever P is.
 * The path is a hexagon whose opposite sides are parallel, and it collapses to
 * the medial triangle (the triangle of the side midpoints) when P is the
 * midpoint of AB. The applet can also draw the medial triangle and the medians.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, MedialParallelCore. It works in the applet's
 * own units, a canvas 400 wide and 250 high, with the corners P0, P1, P2 of
 * the applet called A, B, C here. The position is plain data.
 */
const MedialParallelCore = (() => {
  const WIDTH = 400, HEIGHT = 250;      // the applet's "400 seems optimal", "250 seems optimal"
  const START_T = 0.3;                  // DoubLine.CreateMidPoint(0.3)
  const PARALLEL_LENGTH = 100;          // GeoSDoub.GetParallelTo scales the direction by 100

  /** The corners as init() lays them out, and P at 0.3 of the way from B to A. */
  function start() {
    const cx = WIDTH / 2, cy = (HEIGHT * 2) / 3;
    const r = Math.min(cx, cy) / 2;
    const a = 2.0943951023931953;       // 2 pi / 3
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const k = i - 1;
      pts[(i + 1) % 3] = { x: cx + r * Math.sin(a * k), y: cy - r * Math.cos(a * k) };
    }
    return {
      A: pts[0], B: pts[1], C: pts[2],
      t: START_T,
      showMedial: false,
      showMedians: false,
    };
  }

  /** The state with one corner moved (kept inside the canvas); P keeps its fraction t. */
  function withCorner(state, name, p) {
    const q = { x: clamp(p.x, 0, WIDTH), y: clamp(p.y, 0, HEIGHT) };
    return { ...state, [name]: q };
  }

  /** The state with P moved to the nearest point of segment AB. */
  function withPoint(state, p) {
    return { ...state, t: fractionOf(state, p) };
  }

  function withOption(state, name, on) {
    if (name === "medial") return { ...state, showMedial: Boolean(on) };
    if (name === "medians") return { ...state, showMedians: Boolean(on) };
    return state;
  }

  /** The fraction t of P = t*A + (1-t)*B nearest to p (RestrictToSegment). */
  function fractionOf(state, p) {
    const dx = state.A.x - state.B.x, dy = state.A.y - state.B.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 0.1) return state.t;
    return clamp(((p.x - state.B.x) * dx + (p.y - state.B.y) * dy) / len2, 0, 1);
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /** GeoSDoub.GetParallelTo(p, a, b): p + 100 (a - b). */
  function parallelTo(p, a, b) {
    return { x: p.x + PARALLEL_LENGTH * (a.x - b.x), y: p.y + PARALLEL_LENGTH * (a.y - b.y) };
  }

  /**
   * GeoSDoub.Intersect(p0, p1, p2, p3): the lines p0p1 and p2p3 as a x + b y + c = 0,
   * solved by Cramer's rule; NaN when |det| < 1.
   */
  function intersect(p0, p1, p2, p3) {
    const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
    const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /**
   * Everything the page draws: P, the six points Q1..Q6 of the path (the sixth
   * is where the path should land back on P), the medial triangle and the
   * medians. `path` is P, Q1 .. Q6, or null when two sides are so nearly
   * parallel that the applet's intersection gives NaN (a flat triangle).
   */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C;
    const V = [A, B, C];                // the applet's m_Points[0..2]
    const P = {
      x: B.x * (1 - state.t) + A.x * state.t,
      y: B.y * (1 - state.t) + A.y * state.t,
    };
    // Each step: the parallel to side (V[i] V[j]) through the current point,
    // cut by side (V[k] V[l]). The order is the one in DrawParallels.
    const steps = [[2, 1, 0, 2], [1, 0, 2, 1], [0, 2, 1, 0], [2, 1, 0, 2], [1, 0, 2, 1], [0, 2, 1, 0]];
    const path = [P];
    let cur = P;
    for (const [i, j, k, l] of steps) {
      const along = parallelTo(cur, V[i], V[j]);
      cur = intersect(cur, along, V[k], V[l]);
      path.push(cur);
    }
    const valid = path.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    const Ma = mid(B, C), Mb = mid(C, A), Mc = mid(A, B);
    return {
      A, B, C, P, Ma, Mb, Mc,
      path: valid ? path : null,
      valid,
      // how far the sixth parallel lands from P (about 0 whenever valid)
      gap: valid ? Math.hypot(path[6].x - P.x, path[6].y - P.y) : NaN,
    };
  }

  return { WIDTH, HEIGHT, START_T, start, withCorner, withPoint, withOption, fractionOf, compute, intersect, parallelTo };
})();
