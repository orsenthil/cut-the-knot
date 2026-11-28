"use strict";

/*
 * Pole and polar with respect to a triangle — the geometry behind Alexander
 * Bogomolny's Java applet PolePolarTriangle (cut-the-knot.org/Curriculum/
 * Geometry/PolePolarTriangle.shtml).
 *
 * The applet starts with a triangle ABC and one free point P. Its Compute()
 * draws the cevian through each corner: A' = AP ∩ BC, B' = BP ∩ CA,
 * C' = CP ∩ AB. It then crosses the corresponding sides of ABC and A'B'C':
 * A0 = BC ∩ B'C', B0 = CA ∩ A'C', C0 = AB ∩ A'B'. Desargues' theorem says
 * A0, B0, C0 lie on one line: the polar of P. The applet's own
 * GeoSDoub.Intersect is used here, including its |determinant| < 1 cut-off,
 * so the core keeps the same NaN points in nearly parallel pictures. Exact
 * intersections, cross-ratios and Ceva/Menelaus products are exposed
 * separately for the logic test.
 *
 * The one option in the applet is a "Show names" checkbox (on by default);
 * the canvas also has unused ShowOnes/A1/B1/C1 fields that are never switched
 * on, so no "1" points are ever drawn. There is no reset and no message in
 * the applet: the New configuration button added on the page restores the
 * opening points. This file is logic only: no document, no window, one global.
 * Positions are plain data so the page and the tutor can share them.
 */

const PolePolarTriangleCore = (() => {
  // The archived cut-the-knot page embeds the applet at 600 by 500 pixels.
  // The applet's init() uses integer division for the three corners.
  const WIDTH = 600;
  const HEIGHT = 500;
  const WEIGHTS = { A: 0.2, B: 0.3, C: 0.5 }; // P's initial barycentric weights
  const HANDLES = ["A", "B", "C", "P"];
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect
  const EXACT_EPS = 1e-12;     // only for the independent exact calculations
  const EDGE = 1e-6;           // keep dragged dots just inside the SVG viewBox

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const along = (p, q, t) => add(mul(p, t), mul(q, 1 - t));

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection with no pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < EXACT_EPS) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Signed coordinate of p on the line first→second: first = 0, second = 1. */
  function parameter(p, first, second) {
    const d = sub(second, first);
    const len2 = dot(d, d);
    if (!len2) return NaN;
    return dot(sub(p, first), d) / len2;
  }

  /** GeoSDoub/InBetween: is r between p and q (obtuse angle at r)? */
  function inBetween(p, q, r) {
    return dot(sub(p, q), sub(p, r)) < 0;
  }

  /** DrawLine(p,q,r): the applet draws only the two outermost of three dots. */
  function outermost(p, q, r) {
    if (inBetween(r, p, q)) return { from: p, to: q };
    if (inBetween(p, q, r)) return { from: q, to: r };
    return { from: p, to: r };
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** The opening picture, from init(): three integer pixels and a weighted P. */
  function start(options) {
    const o = options || {};
    const s = {
      A: { x: Math.floor(WIDTH / 6), y: Math.floor(HEIGHT / 2) },
      B: { x: Math.floor((2 * WIDTH) / 5), y: Math.floor((3 * HEIGHT) / 5) },
      C: { x: Math.floor((3 * WIDTH) / 10), y: Math.floor((2 * HEIGHT) / 5) },
      P: { x: 0, y: 0 },
      showNames: o.showNames !== false,
      moves: 0,
      explored: false,
    };
    s.P = {
      x: WEIGHTS.A * s.A.x + WEIGHTS.B * s.B.x + WEIGHTS.C * s.C.x,
      y: WEIGHTS.A * s.A.y + WEIGHTS.B * s.B.y + WEIGHTS.C * s.C.y,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = { x: o[name].x, y: o[name].y };
    }
    if (typeof o.showNames === "boolean") s.showNames = o.showNames;
    return s;
  }

  /**
   * The whole construction, in the applet's order. `lines` are the six
   * DoubLines clipped to the canvas; `segments` are the six shorter strokes
   * chosen by DrawLine's InBetween test. Points that GeoSDoub sends to NaN
   * carry a `nan` flag so the page can hide them.
   */
  function compute(s) {
    const Ap = intersect(s.A, s.P, s.B, s.C);
    const Bp = intersect(s.B, s.P, s.C, s.A);
    const Cp = intersect(s.C, s.P, s.A, s.B);
    const A0 = intersect(s.B, s.C, Bp, Cp);
    const B0 = intersect(s.A, s.C, Ap, Cp);
    const C0 = intersect(s.A, s.B, Ap, Bp);

    const sides = [
      { name: "BC", a: s.B, b: s.C },
      { name: "CA", a: s.C, b: s.A },
      { name: "AB", a: s.A, b: s.B },
    ];
    const cevianTriangle = [
      { name: "A'", a: Ap, b: Bp, nan: !finite(Ap) || !finite(Bp) },
      { name: "B'", a: Bp, b: Cp, nan: !finite(Bp) || !finite(Cp) },
      { name: "C'", a: Cp, b: Ap, nan: !finite(Cp) || !finite(Ap) },
    ];
    const cevians = [
      { name: "AA'", a: s.A, b: Ap, nan: !finite(Ap) },
      { name: "BB'", a: s.B, b: Bp, nan: !finite(Bp) },
      { name: "CC'", a: s.C, b: Cp, nan: !finite(Cp) },
    ];
    // DefineLine order in Compute(): BC, B'C', CA, C'A', AB, A'B'.
    const lines = [
      { name: "A", a: s.B, b: s.C, nan: false },
      { name: "A'", a: Bp, b: Cp, nan: !finite(Bp) || !finite(Cp) },
      { name: "B", a: s.C, b: s.A, nan: false },
      { name: "B'", a: Cp, b: Ap, nan: !finite(Cp) || !finite(Ap) },
      { name: "C", a: s.A, b: s.B, nan: false },
      { name: "C'", a: Ap, b: Bp, nan: !finite(Ap) || !finite(Bp) },
    ];
    // DrawLine order: the side extended to C', B', A', then the cevians.
    const segments = [
      { name: "AB→C'", a: s.A, b: s.B, c: Cp },
      { name: "BC→A'", a: s.B, b: s.C, c: Ap },
      { name: "CA→B'", a: s.C, b: s.A, c: Bp },
      { name: "AA'", a: s.A, b: Ap, c: s.P },
      { name: "BB'", a: s.B, b: Bp, c: s.P },
      { name: "CC'", a: s.C, b: Cp, c: s.P },
    ].map((seg) => ({ ...seg, ...outermost(seg.a, seg.b, seg.c) }));
    const polar = { a: A0, b: C0, nan: !finite(A0) || !finite(C0) };
    return {
      Ap, Bp, Cp, A0, B0, C0,
      sides, cevians, cevianTriangle, lines, segments, polar,
      points: [
        { name: "A'", point: Ap, nan: !finite(Ap) },
        { name: "B'", point: Bp, nan: !finite(Bp) },
        { name: "C'", point: Cp, nan: !finite(Cp) },
        { name: "A0", point: A0, nan: !finite(A0) },
        { name: "B0", point: B0, nan: !finite(B0) },
        { name: "C0", point: C0, nan: !finite(C0) },
      ],
    };
  }

  /** The independent (no pixel cut-off) points behind the page's claims. */
  function exact(s) {
    const Ap = intersectExact(s.A, s.P, s.B, s.C);
    const Bp = intersectExact(s.B, s.P, s.C, s.A);
    const Cp = intersectExact(s.C, s.P, s.A, s.B);
    const A0 = Ap && Bp && Cp ? intersectExact(s.B, s.C, Bp, Cp) : null;
    const B0 = Ap && Bp && Cp ? intersectExact(s.A, s.C, Ap, Cp) : null;
    const C0 = Ap && Bp && Cp ? intersectExact(s.A, s.B, Ap, Bp) : null;
    const scale = Math.max(1, ...HANDLES.map((n) =>
      Math.max(Math.abs(s[n].x), Math.abs(s[n].y))));
    const collinearity = A0 && B0 && C0
      ? distanceToLine(B0, A0, C0) / scale : Infinity;
    const q1 = Ap && Bp ? intersectExact(s.A, Ap, s.B, Bp) : null;
    const q2 = Ap && Cp ? intersectExact(s.A, Ap, s.C, Cp) : null;
    const concurrence = q1 && q2 ? dist(q1, q2) / scale : Infinity;
    return { Ap, Bp, Cp, A0, B0, C0, scale, collinearity, concurrence, join: q1 };
  }

  /** Cross-ratios (B,C;A',A0), (C,A;B',B0), (A,B;C',C0): all must be -1. */
  function harmonic(s) {
    const e = exact(s);
    if (!e.Ap || !e.Bp || !e.Cp || !e.A0 || !e.B0 || !e.C0) return null;
    const crossRatio = (w, x, first, second) => {
      const t = parameter(w, first, second), u = parameter(x, first, second);
      if (!Number.isFinite(t) || !Number.isFinite(u) || t === 1 || u === 1 || !t || !u) return NaN;
      return (t * (1 - u)) / (u * (1 - t));
    };
    return {
      A: crossRatio(e.Ap, e.A0, s.B, s.C),
      B: crossRatio(e.Bp, e.B0, s.C, s.A),
      C: crossRatio(e.Cp, e.C0, s.A, s.B),
    };
  }

  /** Signed Ceva and Menelaus products for the same picture. */
  function products(s) {
    const e = exact(s);
    if (!e.Ap || !e.Bp || !e.Cp) return null;
    const ratio = (p, first, second) => {
      const t = parameter(p, first, second);
      return Number.isFinite(t) && t !== 1 ? t / (1 - t) : NaN;
    };
    const ceva = ratio(e.Cp, s.A, s.B) * ratio(e.Ap, s.B, s.C) * ratio(e.Bp, s.C, s.A);
    if (!e.A0 || !e.B0 || !e.C0) return { ceva, menelaus: NaN };
    const menelaus = ratio(e.C0, s.A, s.B) * ratio(e.A0, s.B, s.C) * ratio(e.B0, s.C, s.A);
    return { ceva, menelaus };
  }

  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "names" },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
      // Unlike the sibling ports, the applet does not carry P along with the
      // corners: init() weights P once, and later drags move points alone.
    } else if (m.type === "names") {
      next = { ...state, showNames: typeof m.showNames === "boolean" ? m.showNames : !state.showNames };
    } else if (m.type === "reset") {
      next = { ...start({ showNames: state.showNames }) };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing can be won: any exploration finishes the illustration. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, WEIGHTS, HANDLES, PARALLEL_EPS, EXACT_EPS, EDGE,
    finite, add, sub, mul, dot, cross, dist, along, intersect, intersectExact,
    parameter, inBetween, outermost, distanceToLine, clampPoint, start, compute, exact, harmonic,
    products, legalMoves, move, result,
  };
})();
