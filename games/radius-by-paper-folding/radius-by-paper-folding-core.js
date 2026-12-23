"use strict";

/*
 * Radius of a Circle by Paper Folding — the sangaku construction in
 * Bogomolny's RadiusByPaperFolding applet.
 *
 * A unit square ABCD has A bottom-left, B bottom-right, C top-right and D
 * top-left (screen coordinates, so y grows downwards). A circle of radius r
 * sits snugly in corner C, its centre O on the diagonal AC. Choose X on the
 * right edge BC and fold A onto X: the crease is the perpendicular bisector
 * of AX and the old edge AD lands on the segment XN, crossing CD at P. When
 * XP just touches the circle, the protruding flap NP has length exactly r.
 *
 * RadiusByPaperFoldingCanvas.Compute is followed literally: its k = BX/BC,
 * its L1, L3, L5 intermediates, the formulas for P, N, M, the perpendicular
 * through midpoint(A,X) meeting AB at T, the applet's NearestPoint for K,
 * and its half-pixel Emphasize test. Coordinates here are in square-side
 * units (the applet used pixels); side is passed only for the pixel-sized
 * thresholds. This file is pure data: no document, no window, no storage.
 */
const RadiusByPaperFoldingCore = (() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

  /* The board square is 200 units on a side; the applet kept X one pixel
   * above B, so k never reaches 0. O is kept on the square, r <= 1/2. */
  const SIDE = 200;
  const K_MIN = 1 / SIDE;
  const R_MAX = 0.5;
  const MAX_RADIUS = 3 - 2 * Math.SQRT2; // max of k(1-k)/(1+k)

  const A = Object.freeze({ x: 0, y: 1 });
  const B = Object.freeze({ x: 1, y: 1 });
  const C = Object.freeze({ x: 1, y: 0 });
  const D = Object.freeze({ x: 0, y: 0 });

  /** GeoSDoub.Intersect: NaN when the determinant is below one screen pixel. */
  function intersect(p, q, u, v, detCut) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = u.y - v.y, b2 = v.x - u.x, c2 = u.x * v.y - u.y * v.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < detCut) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p,a,b), including its 0.1-pixel² early return. */
  function nearestPoint(p, a, b, side) {
    if (sqDist(p, a) < 0.1 / (side * side)) return { x: a.x, y: a.y };
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** The position a freshly loaded applet shows: X half way down BC, r=1/8. */
  function start(options) {
    const o = options || {};
    return {
      k: clamp(o.k === undefined ? 0.5 : o.k, K_MIN, 1),
      r: clamp(o.r === undefined ? 0.125 : o.r, 0, R_MAX),
      showNames: Boolean(o.showNames), // applet's "names" checkbox starts unchecked
      showHint: Boolean(o.showHint), // and "hint" is off unless ShowHint=1
    };
  }

  /** Move a draggable point (normalised board coordinates). X keeps x=1;
   * O is projected back onto the diagonal AC. */
  function withPoint(state, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    if (name === "X") return { ...state, k: clamp(1 - p.y, K_MIN, 1) };
    if (name === "O") return { ...state, r: clamp((1 - p.x + p.y) / 2, 0, R_MAX) };
    return state;
  }

  /** The applet's two checkboxes, "names" and "hint". */
  function withOption(state, name, value) {
    if (name !== "showNames" && name !== "showHint") return state;
    return { ...state, [name]: Boolean(value) };
  }

  /** The radius for which XP is tangent to the circle in corner C. */
  const tangencyRadius = (k) => k * (1 - k) / (1 + k);

  /** Both values of k that fit a given circle radius, or [] if too large. */
  function tangencyParameters(r) {
    const disc = (1 - r) * (1 - r) - 4 * r;
    if (disc < 0) return [];
    return [(1 - r - Math.sqrt(disc)) / 2, (1 - r + Math.sqrt(disc)) / 2];
  }

  /** RadiusByPaperFoldingCanvas.Compute, in square-side units. */
  function compute(state, side) {
    const px = side === undefined ? SIDE : side;
    const k = clamp(state.k, K_MIN, 1);
    const r = clamp(state.r, 0, R_MAX);
    const X = { x: 1, y: 1 - k };

    /* L1 = C.x - D.x is the square's side in the applet's pixels. */
    const L1 = 1;
    const L3 = L1 / (B.y - X.y);
    const P = { x: C.x - 2 * L1 / (L3 + 1), y: C.y };
    const L5 = (L3 * L3 + 1) / L3 / (L3 + 1);
    const N = {
      x: X.x + (P.x - X.x) / L5,
      y: X.y + (P.y - X.y) / L5,
    };
    const M = {
      x: P.x - L1 * (L3 - 1) * (L3 * L3 + 1) / (L3 + 1) / 2 / L3 / L3,
      y: C.y,
    };

    const O = { x: C.x - r, y: C.y + r };
    const mid = { x: (A.x + X.x) / 2, y: (A.y + X.y) / 2 };
    const perp = { x: mid.y - X.y, y: X.x - mid.x };
    const T = intersect(mid, { x: mid.x + perp.x, y: mid.y + perp.y }, A, B, 1 / (px * px));
    const K = nearestPoint(A, X, P, px);
    const onFold = nearestPoint(O, X, P, px);
    const gap = dist(O, onFold) - r;
    const emphasize = Math.abs(gap) < 0.5 / px;
    const R = { x: O.x + N.x - P.x, y: O.y + N.y - P.y };

    const cp = C.x - P.x;
    const xp = dist(X, P);
    const np = dist(N, P);
    const xc = X.y - C.y;
    return {
      valid: Number.isFinite(T.x) && Number.isFinite(K.x) && Number.isFinite(N.x),
      points: { A, B, C, D, X, P, N, M, O, K, T, R },
      circle: { center: O, radius: r },
      circleA: { center: A, radius: 1 },
      /* The applet's Draw order: paper, crease, fold, then the circle. */
      lines: [
        [M, D], [D, A], [A, T], [P, M],
        [T, B], [C, P], [P, N], [N, M], [M, T],
        [B, X], [X, C], [X, T], [X, P],
      ],
      fatLines: emphasize ? [[P, N], [O, R]] : [],
      emphasize: emphasize,
      gap: gap,
      measure: {
        k: k, r: r, cp: cp, xp: xp, np: np, xc: xc,
        inradius: (cp + xc - xp) / 2,
        perimeter: cp + xp + xc,
        xN: dist(X, N), dm: M.x - D.x, nm: dist(N, M),
        xb: B.y - X.y, pd: P.x - D.x, xk: dist(X, K), pk: dist(P, K),
        tangentRadius: tangencyRadius(k),
      },
    };
  }

  /** An illustration has no win, loss or end. */
  const result = () => null;

  return {
    SIDE: SIDE, K_MIN: K_MIN, R_MAX: R_MAX, MAX_RADIUS: MAX_RADIUS,
    A: A, B: B, C: C, D: D,
    start: start, withPoint: withPoint, withOption: withOption,
    compute: compute, result: result,
    tangencyRadius: tangencyRadius, tangencyParameters: tangencyParameters,
    intersect: intersect, nearestPoint: nearestPoint,
  };
})();
