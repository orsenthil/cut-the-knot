"use strict";

/*
 * Projective 45 — the geometry behind Alexander Bogomolny's Java applet
 * Projective45 (cut-the-knot.org/Curriculum/Geometry/Projective45.shtml; the
 * live page still embeds the applet).
 *
 * The applet puts M and N at the ends of a horizontal diameter of a circle.
 * P is a draggable point on that circle, initially at a random angle between
 * 30 and 60 degrees above the right half. BM is copied from the length PM
 * and CN from PN; the two base rays of an isosceles right triangle meet at A.
 * Because MN is a diameter, angle MPN is always 90 degrees, so
 * BM² + CN² = PM² + PN² = MN² and the base angles at B and C are 45 degrees.
 * The page asks for angle MAN, which is always 45 too. The hint draws the
 * 90-degree rotation of the triangle around A: Cp and Mp are computed here
 * exactly as the applet's Compute() does.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them. The
 * formulas follow the bytecode of GeoSDoub, CTKMoveableDoub and
 * Projective45Canvas.Compute(), including GeoSDoub.Intersect's |det| < 1
 * parallel cut-off and its unclamped Math.acos.
 */

const Projective45Core = (() => {
  // getParameterInfo(): 400 by 300 will do. reset(): centre at (W/2, 5H/6),
  // radius W/10; the starting angle is Math.random() in [PI/6, PI/3].
  const WIDTH = 400;
  const HEIGHT = 300;
  const CENTER = { x: WIDTH / 2, y: (HEIGHT * 5) / 6 };
  const RADIUS = WIDTH / 10;
  const MIN_ANGLE = Math.PI / 6;
  const MAX_ANGLE = Math.PI / 3;
  const EPS = 1e-9;
  const OPTIONS = ["names", "premise", "statement", "hint"];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const onCircle = (c, r, angle) => ({ x: c.x + r * Math.cos(angle), y: c.y - r * Math.sin(angle) });

  /** GeoSDoub.ComputeAngle(a,b,c): the angle at a, with no acos clamping. */
  function computeAngle(a, b, c) {
    const ab2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const ac2 = (c.x - a.x) ** 2 + (c.y - a.y) ** 2;
    const bc2 = (c.x - b.x) ** 2 + (c.y - b.y) ** 2;
    const cos = (ab2 + ac2 - bc2) / (2 * Math.sqrt(ab2) * Math.sqrt(ac2));
    return Math.acos(cos);
  }

  /** A clamped version, only for words on the page, never for the geometry. */
  function safeAngle(a, b, c) {
    const ab2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const ac2 = (c.x - a.x) ** 2 + (c.y - a.y) ** 2;
    const bc2 = (c.x - b.x) ** 2 + (c.y - b.y) ** 2;
    const den = 2 * Math.sqrt(ab2 * ac2);
    if (!den) return NaN;
    const cos = (ab2 + ac2 - bc2) / den;
    return Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  /** GeoSDoub.Rotate(centre, point, angle, sign), sign = -1 or +1. */
  function rotate(center, point, theta, sign) {
    const c = Math.cos(theta), s = Math.sin(theta);
    const dx = point.x - center.x, dy = point.y - center.y;
    return {
      x: center.x + c * dx - sign * s * dy,
      y: center.y + sign * s * dx + c * dy,
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its pixel-scale parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * CTKMoveableDoub's circle glider: move the pointer by the grab offset,
   * then project radially onto the circle. The applet divides by the distance
   * to the centre; at the exact centre it would make NaN, so the port keeps
   * the last good position instead.
   */
  function projectToCircle(center, radius, point, offset) {
    const dx = offset ? offset.x : 0, dy = offset ? offset.y : 0;
    const x = point.x + dx - center.x, y = point.y + dy - center.y;
    const d = Math.hypot(x, y);
    if (!Number.isFinite(d) || d < EPS) return null;
    return { x: center.x + (x * radius) / d, y: center.y + (y * radius) / d };
  }

  /**
   * Projective45Canvas.Compute(), line for line: B, C, A, Cp and Mp.
   * M and N are the horizontal ends of the diameter through the centre.
   */
  function compute(input) {
    const center = input.center || CENTER;
    const radius = input.radius === undefined ? RADIUS : input.radius;
    const P = input.P;
    const M = { x: center.x - radius, y: center.y };
    const N = { x: center.x + radius, y: center.y };
    const BM = dist(P, M);
    const CN = dist(P, N);
    const B = { x: M.x - BM, y: M.y };
    const C = { x: N.x + CN, y: N.y };
    const half = computeAngle(P, M, N) / 2;
    const rayB = rotate(B, C, half, -1);
    const rayC = rotate(C, B, half, 1);
    const A = intersect(B, rayB, C, rayC);
    // The applet stores (C.x - B.x)/2 but never uses it; Cp is exactly the
    // point below, and Mp uses BM, not BC. Keep that original ordering.
    const Cp = { x: C.x, y: C.y - (C.x - B.x) };
    const Mp = { x: C.x, y: C.y - BM };
    return { center, radius, P, M, N, B, C, A, Cp, Mp, BM, CN, half, rayB, rayC };
  }

  /** Independent lengths and angles, used by the page and by the logic test. */
  function measures(g) {
    return {
      MN: dist(g.M, g.N),
      BM: g.BM,
      CN: g.CN,
      PM: dist(g.P, g.M),
      PN: dist(g.P, g.N),
      AB: dist(g.A, g.B),
      AC: dist(g.A, g.C),
      AM: dist(g.A, g.M),
      AN: dist(g.A, g.N),
      AMp: dist(g.A, g.Mp),
      ANp: dist(g.A, g.Cp),
      CMp: dist(g.C, g.Mp),
      CCp: dist(g.C, g.Cp),
      NMp: dist(g.N, g.Mp),
      angleMPN: computeAngle(g.P, g.M, g.N),
      angleBAC: computeAngle(g.A, g.B, g.C),
      angleABC: computeAngle(g.B, g.A, g.C),
      angleACB: computeAngle(g.C, g.A, g.B),
      angleMAN: computeAngle(g.A, g.M, g.N),
      angleMAMp: safeAngle(g.A, g.M, g.Mp),
    };
  }

  /** Put the derived points into a plain position for the page and the tutor. */
  function withGeometry(state) {
    const g = compute(state);
    return { ...state, M: g.M, N: g.N, B: g.B, C: g.C, A: g.A, Cp: g.Cp, Mp: g.Mp };
  }

  /**
   * A fresh picture. The applet picks its starting angle at random; pass
   * `angle` for a reproducible picture (the logic test uses that to sweep
   * every starting angle and even angles outside the applet's range).
   */
  function start(options) {
    const o = options || {};
    const angle = Number.isFinite(o.angle)
      ? o.angle
      : MIN_ANGLE + Math.random() * (MAX_ANGLE - MIN_ANGLE);
    const center = { ...CENTER };
    const radius = RADIUS;
    const state = {
      center,
      radius,
      angle,
      P: onCircle(center, radius, angle),
      names: o.names === undefined ? true : !!o.names,
      // The applet's panel sets Hint from the "ShowNames" parameter too;
      // both default to on, Premise and Statement to off.
      premise: !!o.premise,
      statement: !!o.statement,
      hint: o.hint === undefined ? true : !!o.hint,
      options: { angle: Number.isFinite(o.angle) ? o.angle : null },
      moves: 0,
      explored: false,
    };
    return withGeometry(state);
  }

  /** Drag P, show/hide one overlay, or make a fresh picture. */
  function legalMoves(state) {
    return [
      { type: "point", name: "P" },
      ...OPTIONS.map((name) => ({ type: "option", name, value: !state[name] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = state;
    if (m.type === "point") {
      if (m.name !== "P" || !finite(m.point)) return null;
      const P = projectToCircle(state.center, state.radius, m.point, m.offset);
      if (!P) return null;
      next = { ...state, P, angle: Math.atan2(state.center.y - P.y, P.x - state.center.x) };
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "reset") {
      next = start(state.options);
      for (const name of OPTIONS) next[name] = state[name];
      next = withGeometry(next);
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** There is nothing to win: a picture counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, RADIUS, MIN_ANGLE, MAX_ANGLE, EPS, OPTIONS,
    start, legalMoves, move, result, compute, measures, withGeometry,
    computeAngle, safeAngle, rotate, intersect, projectToCircle,
    dist, sub, finite, onCircle,
  };
})();
