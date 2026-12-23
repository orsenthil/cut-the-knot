"use strict";

/*
 * Pythagorean Lune — the geometry of Alexander Bogomolny's Java applet
 * PythagoreanLune (cut-the-knot.org/Curriculum/Geometry/PythagoreanLune.shtml).
 * The live page now shows a GeoGebra applet in place of the Java one; the 2007
 * Wayback snapshot still embeds CODE="PythagoreanLune" WIDTH=500 HEIGHT=400.
 *
 * The applet fixes A and B on a horizontal diameter of a circle and lets C
 * slide around that circle (Thales: angle ACB is always 90 degrees). Three
 * semicircles are erected with A-B, B-C and C-A as diameters; the two blue
 * ones form the lunes whose total area equals the triangle's area. This file
 * owns the construction, the arc directions and the area formulas. It has no
 * document, no window and no storage, and defines one global.
 *
 * Positions are plain data. The helpers here follow the applet's bytecode:
 * the double arithmetic, the signed-angle sign convention, the 180-degree arc
 * sweep hard-coded in Arc.SetAngle and the radial projection of a dragged C
 * onto its circle are all kept, including the small quirks noted in the maths
 * section of the page.
 */
const PythagoreanLuneCore = (() => {
  // The tag on the archived page: WIDTH=500 HEIGHT=400. getParameterInfo calls
  // 400 by 250 optimal, so both sizes (and any other) are accepted here.
  const WIDTH = 500;
  const HEIGHT = 400;
  const START_ANGLE = Math.PI / 3; // init(): 1.0471975511965976
  const TWO_PI = 2 * Math.PI;
  const SWEEP = Math.PI; // Arc.SetAngle overwrites Value with PI

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.FindOrientation, instruction for instruction. */
  function findOrientation(v, p, q) {
    const value = q.x * (v.y - p.y) + q.y * (p.x - v.x) + v.x * p.y - p.x * v.y;
    return value > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle, including its 0.99 branch. */
  function signedAngle(v, p, q) {
    const dvp = dist(v, p), dvq = dist(v, q);
    const cosine = (sqDist(v, p) + sqDist(v, q) - sqDist(p, q)) / (2 * dvp * dvq);
    const angle = Math.acos(cosine);
    if (angle > 0.99) {
      const dx = p.x - v.x, dy = p.y - v.y;
      if (dx * dx + dy * dy <= 0) return Math.PI;
    }
    return findOrientation(v, p, q) === 1 ? angle : -angle;
  }

  /** Arc.MoveToFirstCircle: bring a signed angle into [0, 2*PI). */
  function firstCircle(angle) {
    let a = angle;
    while (a < 0) a += TWO_PI;
    while (a >= TWO_PI) a -= TWO_PI;
    return a;
  }

  /**
   * CTKMoveableDoub.UpdateLocation with m_Fixed = STAY_ON_CIRCLE: project the
   * wanted point radially onto the circle. A pointer drag keeps its small
   * offset before projecting; the resulting point is the same projection of
   * the wanted point, so the core only needs this last step.
   */
  function constrain(p, state) {
    if (!finite(p) || !state || !state.center || !Number.isFinite(state.radius)) return null;
    const d = dist(p, state.center);
    if (!Number.isFinite(d) || d === 0 || state.radius === 0) return null;
    const k = state.radius / d;
    return {
      x: state.center.x + (p.x - state.center.x) * k,
      y: state.center.y + (p.y - state.center.y) * k,
    };
  }

  /** The one semicircle the applet builds on side p-q, starting at `first`. */
  function arcOf(p, q, first) {
    const center = mid(p, q);
    const radius = dist(p, q) / 2;
    const east = { x: center.x + radius, y: center.y };
    const start = firstCircle(signedAngle(center, first, east));
    // Java angles are positive anticlockwise on screen; SVG's are clockwise.
    // `screenStart` below is the angle a caller uses to draw the same arc.
    return {
      center, radius, start, value: SWEEP, end: start + SWEEP,
      screenStart: -start, screenEnd: -(start + SWEEP),
      first, last: first === p ? q : p,
    };
  }

  /** The start position: init() uses Java int division for all three sizes. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) && o.width > 0 ? Math.floor(o.width) : WIDTH;
    const height = Number.isFinite(o.height) && o.height > 0 ? Math.floor(o.height) : HEIGHT;
    const center = { x: Math.floor(width / 2), y: Math.floor((height * 3) / 4) };
    const radius = Math.floor(Math.min(width, height) / 3);
    const A = { x: center.x - radius, y: center.y };
    const B = { x: center.x + radius, y: center.y };
    const initial = {
      x: center.x + radius * Math.cos(START_ANGLE),
      y: center.y - radius * Math.sin(START_ANGLE),
    };
    const base = {
      width, height, center, radius, A, B,
      C: finite(o.C) ? (constrain(o.C, { center, radius }) || initial) : initial,
      shade: o.shade === undefined ? true : !!o.shade,
      explored: false, moves: 0,
    };
    return base;
  }

  /** The semicircles, in the applet's own order: ArcC (AB), ArcA (BC), ArcB (CA). */
  function arcs(s) {
    return {
      AB: { name: "ArcC", ...arcOf(s.A, s.B, s.B) },
      BC: { name: "ArcA", ...arcOf(s.B, s.C, s.B) },
      CA: { name: "ArcB", ...arcOf(s.C, s.A, s.C) },
    };
  }

  /**
   * Areas in square board units. The segment of the AB semicircle cut off by
   * a chord of length L has central angle 2*asin(L/c) and area
   * (r*r/2)*(phi - sin(phi)); subtracting the two from the leg semicircles
   * gives the two lunes.
   */
  function areas(s) {
    const a = dist(s.B, s.C), b = dist(s.C, s.A), c = dist(s.A, s.B);
    const r = c / 2;
    const semicircle = (length) => (Math.PI * length * length) / 8;
    const hypSegment = (length) => {
      const phi = 2 * Math.asin(Math.min(1, length / c));
      return (r * r / 2) * (phi - Math.sin(phi));
    };
    const S = { AB: semicircle(c), BC: semicircle(a), CA: semicircle(b) };
    const segBC = hypSegment(a), segCA = hypSegment(b);
    const triangle = Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A))) / 2;
    const luneBC = S.BC - segBC, luneCA = S.CA - segCA;
    return {
      legs: { BC: a, CA: b }, hypotenuse: c,
      semicircles: S, segments: { BC: segBC, CA: segCA },
      lunes: { BC: luneBC, CA: luneCA }, totalLunes: luneBC + luneCA,
      triangle, scale: Math.max(1, a, b, c),
      gap: Math.abs(luneBC + luneCA - triangle),
    };
  }

  /** The whole picture at one position. */
  function compute(s) {
    const g = arcs(s);
    const a = areas(s);
    return {
      ...s, arcs: g, areas: a,
      lengths: a.legs,
      // The applet draws an extra radius from C to the AB arc's centre while
      // |C.x - (B.x + A.x)/2| < 1. Kept as the harmless quirk it is.
      showRadius: Math.abs(s.C.x - (s.B.x + s.A.x) / 2) < 1,
    };
  }

  /** A point at screen angle `theta` on one of the drawn semicircles. */
  function arcPoint(arc, theta) {
    return { x: arc.center.x + arc.radius * Math.cos(theta),
      y: arc.center.y - arc.radius * Math.sin(theta) };
  }

  /** The moves a player can make: slide C, jump to the isosceles case, reset, shade. */
  function legalMoves(s) {
    return [
      ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({
        type: "point", point: add(s.C, { x: dx * 5, y: dy * 5 }),
      })),
      { type: "point", point: { x: s.center.x + s.radius, y: s.center.y } },
      { type: "isosceles" },
      { type: "reset" },
      { type: "shade", on: !s.shade },
    ];
  }

  /** The position after a move, or null if the applet would refuse it. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      const c = constrain(m.point, state);
      if (!c) return null;
      next = { ...state, C: c };
    } else if (m.type === "isosceles") {
      next = { ...state, C: { x: state.center.x, y: state.center.y - state.radius } };
    } else if (m.type === "reset") {
      next = start({ width: state.width, height: state.height, shade: state.shade });
    } else if (m.type === "shade") {
      next = { ...state, shade: !!m.on };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, START_ANGLE, SWEEP,
    add, sub, mul, dot, cross, sqDist, dist, mid, finite,
    findOrientation, signedAngle, firstCircle, constrain, arcOf, arcPoint,
    start, arcs, areas, compute, legalMoves, move, result,
  };
})();
