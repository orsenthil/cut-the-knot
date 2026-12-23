"use strict";

/*
 * Tucker circles, from Alexander Bogomolny's applet TuckerCircles.
 *
 * A triangle ABC is drawn, and a point P slides along the side AB. Starting
 * at P, draw a line antiparallel to one side of the triangle (parallel to a
 * side of its orthic triangle), meet the next side, then draw a line parallel
 * to a side, meet the next side, and so on six times. The surprising facts
 * are that the six lines always close the hexagon exactly (the last point is
 * P again) and that its six corners always lie on one circle - a Tucker
 * circle. The key idea the code relies on is that every point is the
 * intersection of two straight lines, so the whole construction is a chain of
 * line intersections; the orthic triangle's sides are the antiparallel
 * directions, and the circle is the circumcircle of three of the six points
 * (the applet averages their three distances to be robust to rounding).
 *
 * This file is the illustration's logic and nothing else: no document, no
 * window, no storage. It defines one global, TuckerCirclesCore, so the page
 * loads it with a plain <script> and porting/check-tucker-circles.mjs loads it
 * in Node.
 *
 * The position is plain data (four points and two checkbox booleans), so it
 * can be saved and handed to the tutor as it is. Every function returns a new
 * position and leaves the one it was given untouched.
 */
const TuckerCirclesCore = (() => {
  // The applet's canvas was around 400 by 250. The SVG board is 400 by 300.
  // The applet places an equilateral triangle on a circle of radius
  // min(W/2, (2H/3)/2)/2 about the centre; the port keeps that shape but a
  // larger radius so the picture fills the board, with P a third of the way
  // from B to A exactly as the applet's CreateMidPoint(0.3) does.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 20;
  const CENTER = { x: WIDTH / 2, y: 170 };
  const RADIUS = 115;
  const START_T = 0.3;
  const EPS = 1e-9;
  // GeoSDoub.GetParallelTo steps 100 base-lengths along a direction.
  const PARALLEL = 100;
  // GeoSDoub.Intersect gives up when its determinant is smaller than 1. That
  // is a blunt numerical guard, not a rule of the picture: on a small drawing
  // it throws away real triangles. The port keeps the same test with a tiny
  // threshold instead, so only truly parallel lines give nothing.
  const PARALLEL_LIMIT = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));

  /** Foot of the perpendicular from p to the line through a and b (FindAltitude). */
  function foot(p, a, b) {
    const d = sub(b, a);
    const n = dot(d, d);
    if (n < EPS) return null;
    return add(a, mul(d, dot(sub(p, a), d) / n));
  }

  /** A point 100 units from p in the a-to-b direction: p, this and ab are parallel. */
  function parallelPoint(p, a, b) {
    if (!p || !a || !b) return null;
    return { x: p.x + PARALLEL * (a.x - b.x), y: p.y + PARALLEL * (a.y - b.y) };
  }

  /**
   * Intersection of line(a,b) with line(c,d), or null when they are (nearly)
   * parallel. The threshold is the applet's own: |cross| < 1 gives nothing.
   */
  function intersect(a, b, c, d) {
    if (!a || !b || !c || !d) return null;
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < PARALLEL_LIMIT) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** Centre of the circle through a, b and c (FindCircumcenter), or null. */
  function circumcenter(a, b, c) {
    const m1 = mul(add(a, b), 0.5);
    const m2 = mul(add(b, c), 0.5);
    const d1 = { x: -(b.y - a.y), y: b.x - a.x };
    const d2 = { x: -(c.y - b.y), y: c.x - b.x };
    return intersect(m1, add(m1, d1), m2, add(m2, d2));
  }

  /** The point t of the way from B to A, as the applet's CreateMidPoint(t) does. */
  function pointOnSide(s, t) {
    return { x: s.A.x * t + s.B.x * (1 - t), y: s.A.y * t + s.B.y * (1 - t) };
  }

  /** Where P sits along AB: 0 at B, 1 at A (the applet's m_T). */
  function tOf(s) {
    const d = sub(s.A, s.B);
    const n = dot(d, d);
    if (n < EPS) return 0;
    return dot(d, sub(s.P, s.B)) / n;
  }

  /** The position a new illustration starts from. */
  function start() {
    const angle = (2 * Math.PI) / 3;
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const a = angle * (i - 1);
      pts[(i + 1) % 3] = {
        x: CENTER.x + RADIUS * Math.sin(a),
        y: CENTER.y - RADIUS * Math.cos(a),
      };
    }
    const s = { A: pts[0], B: pts[1], C: pts[2], P: { x: 0, y: 0 }, showPedal: false, showCircle: false };
    s.P = pointOnSide(s, START_T);
    return s;
  }

  /**
   * The whole construction from a position: the three altitude feet D, E, F
   * (the orthic triangle), the six hexagon corners Q[0..5] and the circle
   * through them. A point the applet would compute as NaN is null here.
   */
  function solve(s) {
    const { A, B, C, P } = s;
    const D = foot(A, B, C);
    const E = foot(B, C, A);
    const F = foot(C, A, B);
    // The six steps of the applet's DrawReflections, in its order: the
    // direction to draw through the current point, then the side to meet.
    const steps = [
      [D, F, B, C], // antiparallel to BC (parallel to DF)
      [A, B, A, C], // parallel to AB
      [E, F, A, B], // antiparallel to AB (parallel to EF)
      [A, C, B, C], // parallel to AC
      [D, E, A, C], // antiparallel to AC (parallel to DE)
      [B, C, A, B], // parallel to BC
    ];
    const Q = [];
    let cur = P;
    for (const [u, v, m, n] of steps) {
      cur = intersect(cur, parallelPoint(cur, u, v), m, n);
      Q.push(cur);
    }
    // The circle: the applet takes the circumcentre of Q1, Q2, Q3 and the
    // average of their distances; when that is undefined it falls back to the
    // triangle's own circumcircle. The average is exact because all six
    // points are concyclic, and averaging keeps the drawing steady.
    let fallback = false;
    let center = Q[0] && Q[1] && Q[2] ? circumcenter(Q[0], Q[1], Q[2]) : null;
    let radius = NaN;
    if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y)) {
      fallback = true;
      center = circumcenter(A, B, C);
      if (center && Number.isFinite(center.x)) {
        radius = (dist(A, center) + dist(B, center) + dist(C, center)) / 3;
      }
    } else {
      radius = (dist(Q[0], center) + dist(Q[1], center) + dist(Q[2], center)) / 3;
    }
    const circle = center && Number.isFinite(center.x) && Number.isFinite(radius)
      ? { x: center.x, y: center.y, r: radius }
      : null;
    return { A, B, C, P, D, E, F, Q, circle, fallback };
  }

  /** Keep a point inside the board, a margin away from its edges. */
  function clampToBoard(p) {
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    return {
      x: clamp(p.x, MARGIN, WIDTH - MARGIN),
      y: clamp(p.y, MARGIN, HEIGHT - MARGIN),
    };
  }

  /**
   * Drag one named point. A, B and C stay inside the board; P glides along
   * the line AB and stays on the segment, exactly as the applet's m_Point
   * does (it is restricted to the line and its parameter is clamped).
   */
  function move(s, name, p) {
    if (name === "A" || name === "B" || name === "C") {
      return Object.assign({}, s, { [name]: clampToBoard(p) });
    }
    if (name === "P") {
      const d = sub(s.A, s.B);
      const n = dot(d, d);
      if (n < EPS) return s;
      const t = Math.max(0, Math.min(1, dot(d, sub(p, s.B)) / n));
      return Object.assign({}, s, { P: pointOnSide(s, t) });
    }
    return s;
  }

  /** Turn one of the two checkboxes on or off. */
  function option(s, key, value) {
    return Object.assign({}, s, { [key]: !!value });
  }

  /** One plain sentence about the current picture, for the status line. */
  function describe(solved) {
    const percent = Math.round(tOf({ A: solved.A, B: solved.B, P: solved.P }) * 100);
    const where = `P is ${percent}% of the way from B to A.`;
    if (!solved.circle) return `${where} The Tucker circle is not defined for this position.`;
    const r = solved.circle.r.toFixed(1);
    if (solved.fallback) {
      return `${where} The Tucker circle is not defined here, so the circle shown is the triangle's own circumcircle (radius ${r}).`;
    }
    return `${where} The hexagon closes, and its six corners lie on one circle of radius ${r}.`;
  }

  return {
    WIDTH, HEIGHT, MARGIN, START_T,
    dist, dot, cross, sub,
    foot, parallelPoint, intersect, circumcenter,
    pointOnSide, tOf,
    start, solve, move, option, describe, clampToBoard,
  };
})();
