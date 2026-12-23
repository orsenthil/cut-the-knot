"use strict";

/*
 * Tricky Quickie, from Alexander Bogomolny's applet TrickyQuickie
 * (cut-the-knot.org/Curriculum/Geometry/TrickyQuickie.shtml).
 *
 * Given an n-gon, start with a point B0 on the side A(n-1)A0. Draw the circle
 * centred at A0 through B0; it meets the next side line at B1. Repeat around
 * the polygon to get B(n-1), then do a second round to get C0..C(n-1); the
 * last intersection is D. For an odd number of sides D returns to B0 and the
 * midpoints of B(i)C(i) never move; for an even number the gap between the two
 * rounds has a thickness that depends only on the polygon.
 *
 * The key fact behind both is a one-dimensional fold: if x is B(i)'s signed
 * distance from A(i) along the previous side and L(i) is the next side's
 * length, the next point is A(i) plus |x| along A(i)A(i+1), so its new signed
 * distance is |x| - L(i). Two reflections undo one another, which is why the
 * parity of n decides what happens after two rounds.
 *
 * Compute() below follows the applet literally: GeoSDoub.Intersect's two
 * quadratic forms (IntersectX for steep side lines, IntersectY for shallow
 * ones), the nearest/farther intersection choice from the bytecode, the
 * NaN guard, and the internal-touch fix-up. No DOM, no storage: the position
 * is plain data (points, a side parameter and display flags).
 */
const TrickyQuickieCore = (() => {
  /** The SVG user-unit rectangle; the page's viewBox must match. */
  const VIEW = { width: 480, height: 400 };

  /** The spinner in TrickyQuickiePanel: initial 5, minimum 3, maximum 20. */
  const MIN_N = 3;
  const MAX_N = 20;
  const DEFAULT_N = 5;
  const DEFAULT_T = 0.6; // TrickyQuickieCanvas.CoefM
  const MARGIN = 10;

  const OPTION_KEYS = ["names", "points", "restrictToSegment", "allowInternalTouch"];

  const dist = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const inRange = (n) => Number.isInteger(n) && n >= MIN_N && n <= MAX_N;

  /** Reset(): vertices on a circle of radius min(width,height)/4, A0 nudged. */
  function polygon(n, width = VIEW.width, height = VIEW.height) {
    if (!inRange(n)) n = DEFAULT_N;
    const cx = width / 2;
    const cy = (height * 11) / 20;
    const r = Math.min(width, height) / 4;
    const A = [];
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n;
      A.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
    A[0] = { x: A[0].x - 20, y: A[0].y + 20 };
    return A;
  }

  /** DoubLine.CreateMidPoint(t) on the last side: A(n-1)*t + A0*(1-t). */
  function pointOnLastSide(A, t) {
    const p = A[A.length - 1];
    const q = A[0];
    return { x: p.x * t + q.x * (1 - t), y: p.y * t + q.y * (1 - t) };
  }

  /** The starting position: all display boxes unchecked, as in the applet. */
  function start(options = {}) {
    const n = inRange(options.n) ? options.n : DEFAULT_N;
    const t = Number.isFinite(options.t)
      ? Math.max(0, Math.min(1, options.t))
      : DEFAULT_T;
    const opts = {};
    for (const k of OPTION_KEYS) opts[k] = Boolean(options.options && options.options[k]);
    return { n, A: polygon(n), coefM: t, options: opts, touches: 0 };
  }

  /** InsideTest.IsInside(p, a, b): (p-a)·(p-b) <= 0. */
  function isInside(p, a, b) {
    return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.max(MARGIN, Math.min(VIEW.width - MARGIN, p.x)),
      y: Math.max(MARGIN, Math.min(VIEW.height - MARGIN, p.y)),
    };
  }

  /** Replace one vertex; moving an end of the last side keeps B0's fraction. */
  function moveVertex(state, name, p) {
    const q = clampPoint(p);
    if (!q) return state;
    const index = typeof name === "number" ? name : Number.parseInt(String(name).replace(/^A/, ""), 10);
    if (!Number.isInteger(index) || index < 0 || index >= state.n) return state;
    if (q.x === state.A[index].x && q.y === state.A[index].y) return state;
    const A = state.A.slice();
    A[index] = q;
    return { ...state, A, touches: state.touches + 1 };
  }

  /**
   * Drag B0. DoubLine.UpdateMidPoint computes the line parameter from the
   * pointer, then clamps it to [0,1] because the last side is restricted to a
   * segment in Reset().
   */
  function moveB0(state, p) {
    if (!finite(p)) return state;
    const a = state.A[state.n - 1];
    const b = state.A[0];
    const vx = a.x - b.x;
    const vy = a.y - b.y;
    const len2 = vx * vx + vy * vy;
    if (!(len2 > 0)) return state;
    let t = ((p.x - b.x) * vx + (p.y - b.y) * vy) / len2;
    // Reset() restricts the last side to a segment, and the glider's
    // UpdateMidPoint clips the parameter to [0,1] either way.
    t = Math.max(0, Math.min(1, t));
    if (t === state.coefM) return state;
    return { ...state, coefM: t, touches: state.touches + 1 };
  }

  /** The applet's N spinner: Reset() with a fresh polygon, keeping CoefM. */
  function setN(state, n) {
    const value = Math.round(Number(n));
    if (!inRange(value) || value === state.n) return state;
    return { ...state, n: value, A: polygon(value), touches: state.touches + 1 };
  }

  function setOption(state, key, value) {
    if (!OPTION_KEYS.includes(key)) return state;
    const on = Boolean(value);
    if (state.options[key] === on) return state;
    return { ...state, options: { ...state.options, [key]: on } };
  }

  /** TrickyQuickieCanvas.Reset(): everything back to the applet's defaults. */
  function reset(state) {
    return { ...start({ n: state.n, t: state.coefM, options: state.options }), touches: state.touches + 1 };
  }

  /* ------------------------- the applet's geometry, transcribed ---------- */

  /** GeoSDoub.IntersectX: solve x from y for a steep side line. */
  function intersectX(p, q, circle) {
    const m = (p.x - q.x) / (p.y - q.y);
    const b = q.x - m * q.y;
    const A = m * m + 1;
    const B = m * (b - circle.x) - circle.y;
    const C = circle.y * circle.y + (b - circle.x) * (b - circle.x) - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-B + root) / A;
    const y2 = (-B - root) / A;
    return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
  }

  /** GeoSDoub.IntersectY: solve y from x for a shallow side line. */
  function intersectY(p, q, circle) {
    const m = (p.y - q.y) / (p.x - q.x);
    const b = q.y - m * q.x;
    const A = m * m + 1;
    const B = m * (b - circle.y) - circle.x;
    const C = circle.x * circle.x + (b - circle.y) * (b - circle.y) - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x1 = (-B + root) / A;
    const x2 = (-B - root) / A;
    return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
  }

  /** GeoSDoub.Intersect(DoubCircle, DoubLine): steep uses X, shallow uses Y. */
  function circleLine(circle, p, q) {
    if (Math.abs(p.y - q.y) > 1) return intersectX(p, q, circle);
    if (Math.abs(p.x - q.x) > 1) return intersectY(p, q, circle);
    return null;
  }

  /** IsInternalTouch: the two radii differ by more than one drawing unit. */
  function internalTouch(c1, p, c2) {
    return Math.abs(dist(c1, p) - dist(c2, p)) > 1;
  }

  function validPoints(points) {
    return points && points.length === 2 && points.every(finite);
  }

  /** Pick the nearer (or, after an internal touch, the farther) intersection. */
  function choose(next, points, far) {
    const d0 = dist(next, points[0]);
    const d1 = dist(next, points[1]);
    if (far) return d0 < d1 ? points[1] : points[0];
    return d0 < d1 ? points[0] : points[1];
  }

  /**
   * Compute(): the two chains. C[0] is the end of the first round; D is the
   * discarded last intersection of the second round. `valid` is false when a
   * circle misses its side line (the applet sets NoDraw and stops drawing).
   */
  function geometry(state) {
    const A = state.A;
    const n = state.n;
    const opts = state.options;
    let M = pointOnLastSide(A, state.coefM);
    const B0 = isInside(M, A[n - 1], A[0])
      ? M
      : { x: 2 * A[0].x - M.x, y: 2 * A[0].y - M.y };
    const B = new Array(n);
    const C = new Array(n);
    const circle1 = new Array(n);
    const circle2 = new Array(n);
    B[0] = B0;

    let bad = false;
    let internal = false; // slot 1 in Compute()
    let secondPass = false; // slot 2 in Compute(): an internal touch was used
    let D = null;

    for (let i = 0; i < n && !bad; i++) {
      circle1[i] = { x: A[i].x, y: A[i].y, r: dist(A[i], B[i]) };
      const k = (i + 1) % n;
      const points = circleLine(circle1[i], A[i], A[k]);
      if (!validPoints(points)) { bad = true; break; }
      let touch = false;
      if (i > 0 && !secondPass) {
        const prev = (i + n - 1) % n;
        touch = opts.allowInternalTouch && internalTouch(circle1[prev], B[i], circle1[i]);
      }
      const chosen = choose(A[k], points, touch);
      if (touch) { internal = false; secondPass = true; }
      if (i === n - 1) C[0] = chosen;
      else B[k] = chosen;
    }

    internal = false;
    secondPass = false;
    for (let i = 0; i < n && !bad; i++) {
      circle2[i] = { x: A[i].x, y: A[i].y, r: dist(A[i], C[i]) };
      const k = (i + 1) % n;
      const points = circleLine(circle2[i], A[i], A[k]);
      if (!validPoints(points)) { bad = true; break; }
      let touch = false;
      if (i > 0) {
        const prev = (i + n - 1) % n;
        if (secondPass) secondPass = false;
        else touch = opts.allowInternalTouch && internalTouch(circle2[prev], C[i], circle2[i]);
      } else if (secondPass) {
        secondPass = false;
      } else {
        touch = opts.allowInternalTouch && internalTouch(circle1[n - 1], C[0], circle2[0]);
      }
      const chosen = choose(A[k], points, touch);
      if (touch) { internal = false; secondPass = true; }
      if (i === n - 1) D = chosen;
      else C[k] = chosen;
    }

    // MP (midpoints of B(i)C(i)) exists only when n is odd: Reset()
    // allocates it for odd n, and Draw() shows yellow dots there.
    let MP = null;
    if (!bad && n % 2 === 1) {
      MP = B.map((b, i) => ({ x: (b.x + C[i].x) / 2, y: (b.y + C[i].y) / 2 }));
    }
    return {
      A, B, C, circle1, circle2, M, D, MP,
      valid: !bad,
      // B0C0, B1C1, ... are all this length in the regular regime.
      gaps: bad ? [] : B.map((b, i) => dist(b, C[i])),
    };
  }

  /** An illustration: no win, no loss, no finish to report to the record. */
  function result() {
    return null;
  }

  return {
    VIEW, MIN_N, MAX_N, DEFAULT_N, DEFAULT_T, OPTION_KEYS,
    start, polygon, pointOnLastSide, b0Point: pointOnLastSide, moveVertex, moveB0, setN, setOption, reset,
    geometry, dist, isInside, result,
  };
})();
