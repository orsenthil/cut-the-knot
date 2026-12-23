"use strict";

/*
 * Two Equilateral Triangles — the geometry behind Bogomolny's illustration.
 *
 * ABC is an equilateral triangle, D slides along BC, and ADE is a second
 * equilateral triangle built on AD, with E on the same side of AD as C. The
 * claim to explore is that CE is parallel to AB, wherever D sits on BC.
 *
 * The one idea the code relies on is a rotation. Turn the figure 60 degrees
 * about A in the direction that sends B to C (and AB onto AC). E is exactly
 * where that turn sends D: turning AD by 60 degrees makes an equilateral
 * triangle ADD', so D' = E. The same turn sends the line BC to the line
 * through C and C' (the image of C), and that line is parallel to AB, so E,
 * which lands on it, makes CE parallel to AB too. This holds for every D on
 * the line BC — with one caveat: when D is at B, E lands on C and there is
 * no line CE at all.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoEquilateralTrianglesCore, so the page
 * loads it with a plain <script> and porting/check-two-equilateral-triangles.mjs
 * loads it in Node. All functions take plain data and return new objects;
 * nothing passed in is changed.
 *
 * Coordinates are board units in a 430 x 300 viewBox, y pointing down as on
 * screen, so "rotation" below is the ordinary algebraic formula evaluated in
 * those coordinates. ABC is fixed (only D moves, as in the original): A at
 * the top, BC the horizontal base. D is stored as a fraction t along BC
 * (0 at B, 1 at C); the page keeps D between B and C, while fromT() builds
 * positions on the whole line BC for checking the claim there.
 */
const TwoEquilateralTrianglesCore = (() => {
  const EPS = 1e-9;
  const SQRT3 = Math.sqrt(3);
  const BOARD = { width: 430, height: 300 };
  const SIDE = 240;
  const APEX = { x: 165, y: 35 };
  const START_T = 0.7; // D starts 70% of the way from B to C.
  const ROT = Math.PI / 3; // 60 degrees, as a positive angle for rotateAbout.

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const vec = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });
  const crossVec = (u, v) => u.x * v.y - u.y * v.x;

  /**
   * GeoSDoub.Rotate, transcribed: rotate Q about P by angle * orientation.
   * The applet's Compute() calls this with angle = pi/3 and orientation -1
   * (in screen coordinates that is the turn sending B to C), for both
   * D -> E and C -> C'.
   */
  function rotateAbout(P, Q, angle, orientation) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    return {
      x: P.x + cs * (Q.x - P.x) - orientation * sn * (Q.y - P.y),
      y: P.y + orientation * sn * (Q.x - P.x) + cs * (Q.y - P.y),
    };
  }

  /** The fixed triangle ABC for this board. */
  function basePoints() {
    const A = { x: APEX.x, y: APEX.y };
    const B = { x: A.x - SIDE / 2, y: A.y + (SIDE * SQRT3) / 2 };
    const C = { x: A.x + SIDE / 2, y: A.y + (SIDE * SQRT3) / 2 };
    return { A, B, C };
  }

  /** A full position for a given fraction t along BC (t not clamped here). */
  function build(t) {
    const { A, B, C } = basePoints();
    const D = { x: B.x + (C.x - B.x) * t, y: B.y + (C.y - B.y) * t };
    const E = rotateAbout(A, D, ROT, -1);
    const Cp = rotateAbout(A, C, ROT, -1);
    return { A, B, C, D, E, Cp, t, side: SIDE };
  }

  /** The starting position; options.t (clamped to [0, 1]) moves D along BC. */
  function start(options) {
    const o = options || {};
    const t = o.t === undefined ? START_T : clamp01(o.t);
    return build(t);
  }

  /** A position for any t on the line BC, even outside the segment. */
  function fromT(t) {
    return build(t);
  }

  /** A new position with D at fraction t of BC, clamped to the segment. */
  function withT(state, t) {
    return build(clamp01(t));
  }

  /** The point on the segment XY nearest to p. */
  function projectOnSegment(p, x, y) {
    const dx = y.x - x.x, dy = y.y - x.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return { x: x.x, y: x.y };
    const t = clamp01(((p.x - x.x) * dx + (p.y - x.y) * dy) / len2);
    return { x: x.x + dx * t, y: y.y + dy * t };
  }

  /** A new position with D moved to the point of BC nearest to p. */
  function withPoint(state, p) {
    const d = projectOnSegment(p, state.B, state.C);
    const len = distance(state.B, state.C);
    const t = len > EPS ? distance(state.B, d) / len : 0;
    return build(clamp01(t));
  }

  /** Angle at v between the rays to p and q, in radians, in [0, PI]. */
  function angleAt(v, p, q) {
    const u = vec(v, p), w = vec(v, q);
    const norm = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
    if (norm < EPS) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / norm)));
  }

  /** |cross(CE, AB)| scaled by the side squared: 0 exactly when parallel. */
  function parallelCross(s) {
    const scale = Math.max(1, s.side * s.side);
    return Math.abs(crossVec(vec(s.A, s.B), vec(s.C, s.E))) / scale;
  }

  /** Everything the page needs to draw and describe the current diagram. */
  function measurements(s) {
    const side = s.side;
    const ceLength = distance(s.C, s.E);
    const degenerateCE = ceLength <= 1e-9 * side;
    const ab = vec(s.A, s.B), ce = vec(s.C, s.E);
    let lineAngle = null; // radians between the lines AB and CE, null if CE is no line
    if (!degenerateCE) {
      const cos = Math.abs(dot(ab, ce)) / (Math.hypot(ab.x, ab.y) * Math.hypot(ce.x, ce.y));
      lineAngle = Math.acos(Math.min(1, cos));
    }
    return {
      A: s.A, B: s.B, C: s.C, D: s.D, E: s.E, Cp: s.Cp, t: s.t, side,
      sidesABC: { AB: distance(s.A, s.B), BC: distance(s.B, s.C), CA: distance(s.C, s.A) },
      sidesADE: { AD: distance(s.A, s.D), DE: distance(s.D, s.E), EA: distance(s.E, s.A) },
      angles: {
        BAC: angleAt(s.A, s.B, s.C),
        ABC: angleAt(s.B, s.A, s.C),
        BCA: angleAt(s.B, s.C, s.A),
        DAE: angleAt(s.A, s.D, s.E),
        ADE: angleAt(s.D, s.A, s.E),
        DEA: angleAt(s.E, s.D, s.A),
        ACE: angleAt(s.C, s.A, s.E),
        CACp: angleAt(s.A, s.C, s.Cp),
      },
      ceLength,
      degenerateCE,
      ccPrimeLength: distance(s.C, s.Cp),
      parallelCross: parallelCross(s),
      lineAngle,
      sameSide: cross(s.A, s.D, s.E) * cross(s.A, s.D, s.C) > 0,
      eOnCCprime: Math.abs(cross(s.C, s.Cp, s.E)) <= 1e-7 * side * side,
    };
  }

  /** Each claim behind the picture, checked numerically at this position. */
  function claims(s) {
    const m = measurements(s);
    const side = s.side;
    const tol = 1e-7 * side;
    const tolArea = 1e-7 * side * side;
    const eq3 = (a, b, c) =>
      Math.abs(a - b) <= tol && Math.abs(b - c) <= tol && Math.abs(a - c) <= tol;
    const sixty = Math.PI / 3;
    const closeAngle = (a) => Math.abs(a - sixty) < 1e-6;
    const near = (p, q) => distance(p, q) <= tol;
    const rotB = rotateAbout(s.A, s.B, ROT, -1);
    return {
      abcEquilateral:
        eq3(m.sidesABC.AB, m.sidesABC.BC, m.sidesABC.CA) &&
        closeAngle(m.angles.BAC) && closeAngle(m.angles.ABC) && closeAngle(m.angles.BCA),
      adeEquilateral:
        eq3(m.sidesADE.AD, m.sidesADE.DE, m.sidesADE.EA) &&
        closeAngle(m.angles.DAE) && closeAngle(m.angles.ADE) && closeAngle(m.angles.DEA),
      eSameSideAsC: m.sameSide,
      rotationSendsBtoC: near(rotB, s.C),
      rotationMapsDE: near(rotateAbout(s.A, s.D, ROT, -1), s.E),
      rotationMapsCCp: near(rotateAbout(s.A, s.C, ROT, -1), s.Cp),
      eOnCCprimeLine: m.eOnCCprime,
      ccPrimeParallelAB:
        Math.abs(crossVec(vec(s.A, s.B), vec(s.C, s.Cp))) <= tolArea &&
        Math.abs(m.ccPrimeLength - side) <= tol,
      ceParallelAB: !m.degenerateCE && m.parallelCross <= 1e-9,
      ceDirectionParallel: m.parallelCross <= 1e-9,
      angleACE60: !m.degenerateCE && closeAngle(m.angles.ACE),
      angleCACp60: closeAngle(m.angles.CACp),
    };
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    BOARD, SIDE, START_T, ROT,
    rotateAbout, basePoints, start, fromT, withT, withPoint,
    projectOnSegment, angleAt, measurements, claims, result,
    distance, parallelCross,
  };
})();
