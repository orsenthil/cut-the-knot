"use strict";

/*
 * No Regular Pentagon 2, construction II, from Alexander Bogomolny's applet
 * NoRegularPentagon2.
 *
 * Take any three noncollinear points A, B, C. K completes the parallelogram
 * ABCK, so K = A + C - B. Put D = A + phi (K - A) and E = C + phi (K - C),
 * where phi = (1 + sqrt(5))/2. Then ABCDE is a crooked pentagon whose five
 * diagonals are parallel to its five sides and whose diagonals cut one
 * another in the golden ratio. The code relies on affine invariance: every
 * construction here is a line intersection or a point on a line, so a shear
 * or a stretch of the starting triangle changes nothing about the ratios.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, NoRegularPentagon2Core, so the page
 * loads it with a plain <script> and porting/check-no-regular-pentagon-2.mjs
 * loads it in Node. Positions are plain data and functions return new data.
 */
const NoRegularPentagon2Core = (() => {
  const PHI = (1 + Math.sqrt(5)) / 2;

  // The applet's canvas is 500x500 (the page's <applet WIDTH HEIGHT>).
  // init() places A at (w/3, h/2), B at (2w/3, 4h/5), C at (12w/15, h/2).
  const SIZE = { width: 500, height: 500 };
  const START = {
    A: { x: SIZE.width / 3, y: SIZE.height / 2 },
    B: { x: (2 * SIZE.width) / 3, y: (4 * SIZE.height) / 5 },
    C: { x: (12 * SIZE.width) / 15, y: SIZE.height / 2 },
  };

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const scale = (p, t) => pt(p.x * t, p.y * t);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const ratio = (a, b) => (a.every(finite) && b.every(finite) ? dist(a[0], a[1]) / dist(b[0], b[1]) : NaN);

  /** Intersection of line(p,q) with line(r,s), or null for parallel lines. */
  function meet(p, q, r, s) {
    if (!finite(p) || !finite(q) || !finite(r) || !finite(s)) return null;
    const u = sub(q, p), v = sub(s, r);
    const det = cross(u, v);
    if (Math.abs(det) < 1e-10) return null;
    return add(p, scale(u, cross(sub(r, p), v) / det));
  }

  /** P + t (Q - P): the applet's Extend(P, Q, t). */
  function extend(p, q, t) {
    if (!finite(p) || !finite(q)) return null;
    return add(p, scale(sub(q, p), t));
  }

  /** The five diagonals and the five sides they are parallel to. */
  const PARALLEL_PAIRS = [
    { diagonal: "AD", side: "BC" },
    { diagonal: "BE", side: "CD" },
    { diagonal: "CE", side: "AB" },
    { diagonal: "AC", side: "DE" },
    { diagonal: "BD", side: "AE" },
  ];

  /** For each diagonal, the two internal crossing points that divide it. */
  const DIAGONAL_CUTS = [
    { diagonal: "AD", at: ["L", "K"] },
    { diagonal: "CE", at: ["M", "K"] },
    { diagonal: "BE", at: ["N", "L"] },
    { diagonal: "BD", at: ["P", "M"] },
    { diagonal: "AC", at: ["N", "P"] },
  ];

  /** The ratios named explicitly in the applet's explanation. */
  const RATIO_CLAIMS = [
    { name: "AD/AK", ends: ["A", "D"], parts: ["A", "K"] },
    { name: "AK/DK", ends: ["A", "K"], parts: ["D", "K"] },
    { name: "CK/KE", ends: ["C", "K"], parts: ["K", "E"] },
    { name: "BD/BM", ends: ["B", "D"], parts: ["B", "M"] },
    { name: "BE/BL", ends: ["B", "E"], parts: ["B", "L"] },
    { name: "BL/EL", ends: ["B", "L"], parts: ["E", "L"] },
    { name: "DE/LM", ends: ["D", "E"], parts: ["L", "M"] },
    { name: "DK/KL", ends: ["D", "K"], parts: ["K", "L"] },
    { name: "EK/KM", ends: ["E", "K"], parts: ["K", "M"] },
    { name: "DL/AL", ends: ["D", "L"], parts: ["A", "L"] },
    { name: "(AL+KL)/DK", ends: ["A", "K"], parts: ["D", "K"] },
  ];

  /** The illustration's position: only A, B and C are draggable. */
  function start() {
    return {
      A: pt(START.A.x, START.A.y),
      B: pt(START.B.x, START.B.y),
      C: pt(START.C.x, START.C.y),
      showNames: true,
    };
  }

  /** Move one of the three free points, leaving the others untouched. */
  function move(state, name, p) {
    if (!["A", "B", "C"].includes(name) || !finite(p)) return state;
    return Object.assign({}, state, { [name]: pt(p.x, p.y) });
  }

  /**
   * Every point the applet computes, in the order of its Compute() method.
   * A null means the underlying lines were parallel (the applet's Intersect
   * then returns a point with NaN coordinates); it propagates to dependants.
   */
  function construct(state) {
    const A = state.A, B = state.B, C = state.C;
    const K = meet(A, add(A, sub(B, C)), C, add(C, sub(A, B)));
    const E = extend(C, K, PHI);
    const D = extend(A, K, PHI);
    const L = meet(A, D, B, E);
    const M = meet(B, D, C, E);
    const N = meet(B, E, C, A);
    const P = meet(B, D, C, A);
    const U = meet(E, A, B, C);
    const V = meet(A, B, C, D);
    const W = meet(B, C, D, E);
    const X = meet(C, D, E, A);
    const Y = meet(D, E, A, B);
    return { A, B, C, K, D, E, L, M, N, P, U, V, W, X, Y };
  }

  /** Sine of the angle between two segments: 0 exactly when they are parallel. */
  function parallelError(p, q, r, s) {
    if (![p, q, r, s].every(finite)) return NaN;
    const u = sub(q, p), v = sub(s, r);
    const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
    if (!lu || !lv) return NaN;
    return Math.abs(cross(u, v)) / (lu * lv);
  }

  /** Is each of the five diagonals parallel to its side? */
  function parallelClaims(b) {
    return PARALLEL_PAIRS.map(({ diagonal, side }) => {
      const err = parallelError(b[diagonal[0]], b[diagonal[1]], b[side[0]], b[side[1]]);
      return { diagonal, side, error: err, ok: Number.isFinite(err) && err < 1e-9 };
    });
  }

  /** Where the two internal points sit on each diagonal, and the ratios. */
  function diagonalClaims(b) {
    return DIAGONAL_CUTS.map(({ diagonal, at }) => {
      const p = b[diagonal[0]], q = b[diagonal[1]];
      if (!finite(p) || !finite(q) || !at.every((n) => finite(b[n]))) return { diagonal, at, ok: false };
      const u = sub(q, p);
      const len2 = dot(u, u);
      if (!len2) return { diagonal, at, ok: false };
      const ts = at.map((n) => dot(sub(b[n], p), u) / len2).sort((a, c) => a - c);
      const [t1, t2] = ts;
      const ratios = [t1 / (t2 - t1), (1 - t2) / (t2 - t1), 1 / t2, 1 / (1 - t1)];
      return {
        diagonal, at, t1, t2, ratios,
        ok: ratios.every((v) => Number.isFinite(v) && Math.abs(v - PHI) < 1e-8),
      };
    });
  }

  /** The individual length ratios spelled out on the applet's page. */
  function ratioClaims(b) {
    return RATIO_CLAIMS.map(({ name, ends, parts }) => {
      const v = ratio([b[ends[0]], b[ends[1]]], [b[parts[0]], b[parts[1]]]);
      return { name, value: v, ok: Number.isFinite(v) && Math.abs(v - PHI) < 1e-8 };
    });
  }

  /** Everything the page claims, in one place for the UI and the logic test. */
  function verify(b, tolerance) {
    const tol = tolerance === undefined ? 1e-8 : tolerance;
    const nearPhi = (v) => Number.isFinite(v) && Math.abs(v - PHI) < tol;
    const failures = [];
    for (const c of parallelClaims(b)) {
      if (!Number.isFinite(c.error) || c.error >= tol) failures.push(c.diagonal + " not parallel to " + c.side);
    }
    for (const c of diagonalClaims(b)) {
      if (!c.ratios || !c.ratios.every(nearPhi)) failures.push("golden cuts missing on " + c.diagonal);
    }
    for (const c of ratioClaims(b)) {
      if (!nearPhi(c.value)) failures.push(c.name + " is not phi");
    }
    return { ok: failures.length === 0, failures };
  }

  return {
    PHI, SIZE, START, PARALLEL_PAIRS, DIAGONAL_CUTS, RATIO_CLAIMS,
    start, move, construct, meet, extend, parallelClaims, diagonalClaims,
    ratioClaims, parallelError, verify,
  };
})();
