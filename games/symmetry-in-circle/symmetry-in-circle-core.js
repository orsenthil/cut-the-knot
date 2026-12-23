"use strict";

/*
 * Symmetry in a Circle, from Alexander Bogomolny's applet SymmetryInCircle.
 *
 * The picture has a circle t with centre O and a point R on it (the radius is
 * OR), a point C gliding on t, and a point A anywhere else. The applet draws
 * the unique circle g through A and C that touches t at C: its centre is the
 * intersection of the tangent at C with the perpendicular bisector of AC.
 * It also draws A', found from OA · OA' = OC² = OR². Moving C changes g but
 * never A': that is circle inversion.
 *
 * The construction order and defaults follow SymmetryInCircleCanvas.init():
 * O = (W/2 - min(W,H)/4, H/2), R is one radius to the left of O, C is put on
 * the circle at a random angle in [-pi/4, 3pi/4), and A at two thirds of a
 * radius at another random angle in the same range. ShowNames is off unless
 * the applet's ShowNames parameter is 1.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SymmetryInCircleCore, so the page loads it
 * with a plain <script> and porting/check-symmetry-in-circle.mjs loads it in
 * Node. Every function returns a fresh position; none changes its input.
 */
const SymmetryInCircleCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 12;
  const EPS = 1e-9;
  const TOL_IS_ON = 0.1; // GeoSDoubCanvas.IsOn() uses abs(distance - radius) < 0.1

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** Line(a,b) with line(c,d), or null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < EPS) return null;
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }

  function clampPoint(q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  /** The radius of t: the applet's MoveableCircle is centred at O through R. */
  function radius(s) {
    return dist(s.O, s.R);
  }

  /** CTKMoveableDoub.RestrictToCircle: C is a glider on the circle t. */
  function projectToCircle(s, q) {
    const r = radius(s);
    const v = sub(q, s.O);
    const d = len(v);
    if (d < EPS) return { x: s.O.x + r, y: s.O.y };
    return { x: s.O.x + (r * v.x) / d, y: s.O.y + (r * v.y) / d };
  }

  /** The opening figure, with the applet's own random draws (C first, then A). */
  function start(options) {
    const o = options || {};
    const rand = o.random || Math.random;
    const r = Math.min(WIDTH, HEIGHT) / 4;
    const O = { x: WIDTH / 2 - r, y: HEIGHT / 2 };
    const R = { x: O.x - r, y: O.y };
    const polar = (radiusValue) => {
      const angle = rand() * Math.PI - Math.PI / 4;
      return { x: O.x + radiusValue * Math.cos(angle), y: O.y + radiusValue * Math.sin(angle) };
    };
    return {
      O,
      R,
      C: polar(r),
      A: polar((2 * r) / 3),
      showNames: !!o.showNames,
    };
  }

  /**
   * Everything SymmetryInCircleCanvas.Draw() works out from the position.
   * `g` is the circle through A and C perpendicular to t. Its centre is where
   * the tangent at C (GeoSDoub.Intersect's first line) meets the perpendicular
   * bisector of AC (the second line). When that centre runs off to infinity
   * the circle has become the straight line through C and A; the applet's
   * IsOn(t's centre, g) test with tolerance 0.1 detects it.
   */
  function compute(s) {
    const { O, A } = s;
    const C = projectToCircle(s, s.C);
    const r = radius(s);
    const dOA = dist(O, A);
    const factor = (r * r) / (dOA * dOA);
    const Aprime = dOA < EPS ? null : {
      x: O.x + (A.x - O.x) * factor,
      y: O.y + (A.y - O.y) * factor,
    };

    // Tangent to t at C: the point (C.x + C.y - O.y, C.y - C.x + O.x).
    const tangent = { x: C.x + (C.y - O.y), y: C.y - (C.x - O.x) };
    const M = midpoint(A, C);
    // A second point on the perpendicular bisector of AC.
    const bisector = { x: M.x + (C.y - A.y), y: M.y - (C.x - A.x) };
    const G = intersect(C, tangent, M, bisector);
    const gRadius = G ? dist(C, G) : null;
    const isOn = !!(G && Math.abs(dist(O, G) - gRadius) < TOL_IS_ON);
    const gLine = isOn && dOA > 1;
    const gCircle = !!(G && Number.isFinite(gRadius) && !isOn && gRadius < 1e7);
    return { O, R: s.R, C, A, r, dOA, Aprime, G, gRadius, isOn, gLine, gCircle };
  }

  /** Applet moves: drag O, R, C or A. C stays on t; the other points stay on the board. */
  function move(s, name, q) {
    if (!legalMoves(s).includes(name)) return s;
    if (name === "C") return Object.assign({}, s, { C: projectToCircle(s, q) });
    const p = clampPoint(q);
    // A at the centre of inversion has no image; keep a hair's breadth away.
    if (name === "A" && dist(s.O, p) < EPS) {
      p.x += EPS * 2;
    }
    return Object.assign({}, s, { [name]: p });
  }

  function legalMoves() {
    return ["O", "R", "C", "A"];
  }

  function option(s, name, value) {
    if (name !== "showNames") return s;
    return Object.assign({}, s, { showNames: !!value });
  }

  /** An illustration: there is no win, loss or finish. */
  function result() {
    return null;
  }

  /** The status line, describing what the figure shows right now. */
  function describe(f) {
    if (!f.Aprime) return "A is at O, the centre. There is no partner point there: move A away.";
    if (f.gLine) return "A, O and C line up, so the circle through A has become a straight line through them.";
    if (!f.G) return "A, O and C line up: the circle through A and C has no finite centre.";
    const product = f.dOA * dist(f.O, f.Aprime);
    return "A is " + f.dOA.toFixed(1) + " from O and its partner A′ is " + dist(f.O, f.Aprime).toFixed(1) +
      " from O. Their product is " + product.toFixed(0) + ", the radius squared. Drag C: A′ stays put.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, EPS, TOL_IS_ON,
    start, compute, move, legalMoves, option, result, describe,
    radius, projectToCircle, intersect, dist, cross, midpoint, clampPoint,
  };
})();
