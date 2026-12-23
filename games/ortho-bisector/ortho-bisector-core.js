"use strict";

/*
 * OrthoBisector — "A Problem In an Isosceles Right Triangle" (CTK Geometry).
 *
 * ABC is an isosceles right triangle with its right angle at C. D on AC and E
 * on BC are the same distance from C. The perpendiculars from D and from C to
 * the line AE meet the hypotenuse AB at K and L. The page claims KL = BL.
 *
 * The key idea of the proof is a quarter turn about C: rotating triangle ACE
 * through 90 degrees puts A on B, E on F (F on AC beyond C with CF = CD), so
 * BF is perpendicular to AE and parallel to the two perpendiculars DK and CL.
 * Three parallel lines cut the transversals AB and AC in equal ratios:
 * CD = CF gives KL = LB.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, OrthoBisectorCore, so a page loads it with a plain
 * <script> and porting/check-ortho-bisector.mjs loads it in Node. All functions
 * take plain point data and return new objects; nothing passed in is changed.
 */
const OrthoBisectorCore = (() => {
  /* The applet tag on cut-the-knot embeds the canvas at 450 by 400. */
  const WIDTH = 450;
  const HEIGHT = 400;
  /* OrthoBisectorCanvas.Animate: MStep = 50, total angle = +/- PI / 2. */
  const MSTEP = 50;
  const QUARTER = Math.PI / 2;
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** OrthoBisectorCanvas.init: the starting triangle, in canvas units. */
  function start(options) {
    const o = options || {};
    const w = o.width === undefined ? WIDTH : o.width;
    const h = o.height === undefined ? HEIGHT : o.height;
    /* Java integer division truncates toward zero. */
    const u = Math.trunc(w / 4);
    const v = Math.trunc(h / 5);
    const C = { x: u, y: h - 2 * v };
    const A = { x: C.x, y: v };
    const B = { x: C.x + (C.y - A.y), y: C.y };
    const D = { x: C.x, y: C.y - v };
    const E = { x: C.x + (C.y - D.y), y: C.y };
    return { A, B, C, D, E };
  }

  /**
   * UpgradePoints, with the Fix(1)/Fix(2) coordinates of CTKMoveableDoub:
   * A and D are fixed in x and dragged in y, B and E fixed in y and dragged
   * in x. The partner is moved so CA = CB and CD = CE stay exactly true.
   */
  function move(state, name, p) {
    const next = {
      A: copy(state.A), B: copy(state.B), C: copy(state.C),
      D: copy(state.D), E: copy(state.E),
    };
    if (!p || !next[name] || name === "C") return next;
    const C = next.C;
    if (name === "A") {
      next.A.y = p.y;
      next.B.x = C.x + (C.y - next.A.y);
    } else if (name === "B") {
      next.B.x = p.x;
      next.A.y = C.y - (next.B.x - C.x);
    } else if (name === "D") {
      next.D.y = p.y;
      next.E.x = C.x + (C.y - next.D.y);
    } else if (name === "E") {
      next.E.x = p.x;
      next.D.y = C.y - (next.E.x - C.x);
    }
    return next;
  }

  /** GeoSDoub.NearestPoint: foot of the perpendicular on the infinite line. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if ((a.x - p.x) * (a.x - p.x) + (a.y - p.y) * (a.y - p.y) < 0.1) return copy(p);
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return copy(p);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.Intersect: line through p1,p2 with line through p3,p4. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** OrthoBisectorCanvas.Compute: X/Y feet, K/L on AB, and the reflected F. */
  function compute(state) {
    const { A, B, C, D, E } = state;
    /* The applet draws nothing while D or E is off its own leg. */
    const noDraw = !(D.y < C.y && D.y > A.y && E.x > C.x && E.x < B.x);
    if (noDraw) {
      return { noDraw: true, X: null, Y: null, K: null, L: null, F: { x: C.x, y: 0 } };
    }
    const X = nearestPoint(D, A, E);
    const K = intersect(D, X, A, B);
    const Y = nearestPoint(C, A, E);
    const L = intersect(C, Y, A, B);
    const F = { x: C.x, y: 2 * C.y - D.y };
    return { noDraw: false, X, Y, K, L, F };
  }

  /** RoTri.Move: turn a three-point figure about its first point. */
  function rotate(vertices, angle, step, mstep) {
    const t = (step / mstep) * angle;
    const cs = Math.cos(t), sn = Math.sin(t);
    const o = vertices[0];
    const out = [copy(o)];
    for (let i = 1; i < vertices.length; i++) {
      const dx = vertices[i].x - o.x, dy = vertices[i].y - o.y;
      out.push({ x: o.x + dx * cs - dy * sn, y: o.y + dx * sn + dy * cs });
    }
    return out;
  }

  /** Numbers a status line or a test may want to quote. */
  function measurements(state) {
    const { A, B, C, D, E } = state;
    const construction = compute(state);
    const m = {
      A, B, C, D, E,
      noDraw: construction.noDraw,
      X: construction.X, Y: construction.Y,
      K: construction.K, L: construction.L, F: construction.F,
      CA: dist(C, A), CB: dist(C, B), CD: dist(C, D), CE: dist(C, E),
    };
    m.KL = !m.noDraw ? dist(m.K, m.L) : NaN;
    m.BL = !m.noDraw ? dist(m.B, m.L) : NaN;
    m.KLoverBL = m.BL > EPS ? m.KL / m.BL : NaN;
    return m;
  }

  /** Every statement on the page, measured at this configuration. */
  function claims(state) {
    const m = measurements(state);
    const scale = Math.max(10, m.CA);
    const tol = 1e-7 * scale;
    const falseResult = {
      isoscelesRight: false, cdEqualsCe: false, dkPerpendicular: false,
      clPerpendicular: false, bfPerpendicular: false, threeParallels: false,
      pointsOnHypotenuse: false, congruentByRotation: false,
      interceptsEqual: false, klEqualsBl: false,
    };
    if (m.noDraw || !Number.isFinite(m.K.x) || !Number.isFinite(m.L.x)) return falseResult;

    const { A, B, C, D, E, F, K, L, X, Y } = m;
    const ae = { x: E.x - A.x, y: E.y - A.y };
    const dk = { x: K.x - D.x, y: K.y - D.y };
    const cl = { x: L.x - C.x, y: L.y - C.y };
    const fb = { x: F.x - B.x, y: F.y - B.y };
    const par = (u, v) => Math.abs(u.x * v.y - u.y * v.x) <= tol;
    const perp = (u, v) => Math.abs(dot(u, v)) <= tol;
    const turned = rotate([C, E, A], QUARTER, MSTEP, MSTEP);
    const matches = (p, q) => dist(p, q) <= tol;

    return {
      isoscelesRight:
        Math.abs(m.CA - m.CB) <= tol && perp({ x: A.x - C.x, y: A.y - C.y }, { x: B.x - C.x, y: B.y - C.y }),
      cdEqualsCe: Math.abs(m.CD - m.CE) <= tol,
      dkPerpendicular: perp(dk, ae),
      clPerpendicular: perp(cl, ae),
      bfPerpendicular: perp(fb, ae),
      threeParallels: par(dk, cl) && par(cl, fb),
      pointsOnHypotenuse: Math.abs(cross(A, B, K)) <= tol && Math.abs(cross(A, B, L)) <= tol,
      congruentByRotation:
        matches(turned[0], C) && matches(turned[1], F) && matches(turned[2], B) &&
        Math.abs(dist(A, E) - dist(F, B)) <= tol,
      interceptsEqual: Math.abs(m.CD / dist(C, F) - m.KL / m.BL) <= 1e-8,
      klEqualsBl: Math.abs(m.KL - m.BL) <= tol,
    };
  }

  /** This is an illustration: no move can win or lose. */
  function result(/* state */) {
    return null;
  }

  return {
    WIDTH, HEIGHT, MSTEP, QUARTER,
    dist, dot, cross, copy,
    start, move, nearestPoint, intersect, compute, rotate,
    measurements, claims, result,
  };
})();
