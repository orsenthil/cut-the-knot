"use strict";

/*
 * Two Lines Two Circles, from Alexander Bogomolny's applet TwoLinesTwoCircles.
 * Two circles meet at X and Y. The circle through X, Y and R has centre E;
 * the circle through X, Y and P has centre F. The line through P and E meets
 * the second circle again at Q, and the line through R and F meets the first
 * circle again at S. The applet draws the circumcircles of P R Q and P R S
 * (dashed) and reports "finished" when their centres are less than 0.6 units
 * apart: then the two circles are the same circle, P, Q, R and S are
 * concyclic, and (the 2009 USA Mathematical Olympiad problem) its centre lies
 * on line XY.
 *
 * Every method here is a transcription of the applet's own computation:
 * GeoSDoub.FindCircumcenter (two perpendicular bisectors) inside
 * Canvas.GetCircle (centre, then the mean of the three distances),
 * GeoSDoub.Intersect for a line and a circle through IntersectX/IntersectY,
 * Canvas.Other for the second intersection, the guard that stops the drawing
 * when P, R, X or Y come within 2 units of each other, and the 0.6 finished
 * test on the two dashed centres. Two extra points are kept for the hint:
 * U, V and W are the applet's intersections of PQ with the line joining the
 * P R S centre to F, of RS with the line joining it to E, and of XY with EF.
 *
 * The mode matters only while P or R is dragged. In "Move points" (the
 * applet's default) P slides on the fixed circle through X, Y, P and R
 * slides on the fixed circle through X, Y, R, by radial projection from the
 * centre. In "Adjust circles" P and R move freely and their circles follow.
 * X and Y are always free and move both circles.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TwoLinesTwoCirclesCore, so the page loads
 * it with a plain <script> and porting/check-two-lines-two-circles.mjs loads
 * it in Node. Positions are plain data, in SVG user units; functions never
 * mutate them.
 */
const TwoLinesTwoCirclesCore = (() => {
  /** The SVG user-unit rectangle; the page's viewBox must match. */
  const VIEW = { width: 560, height: 400 };
  const MARGIN = 12;
  /** Canvas.Compute stops when any of these pairs is closer than this. */
  const MIN_SEP = 2;
  /** Canvas.Compute: finished when the two dashed centres are closer. */
  const FINISH_EPS = 0.6;
  /** Canvas.Other: an intersection this close to the known point is that point. */
  const OTHER_EPS = 1;
  const OPTION_KEYS = ["showNames", "showHint"];
  const MODES = ["movePoints", "adjustCircles"];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  function clampToBoard(p) {
    return {
      x: round(clamp(p.x, MARGIN, VIEW.width - MARGIN)),
      y: round(clamp(p.y, MARGIN, VIEW.height - MARGIN)),
    };
  }

  /* ------------------------------------------------ GeoSDoub, literally */

  /** GeoSDoub.Intersect(a, b, c, d): lines ab and cd; NaN if nearly parallel. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** GeoSDoub.FindCircumcenter: intersect the perpendicular bisectors of ab, bc. */
  function findCircumcenter(a, b, c) {
    const mab = midpoint(a, b);
    const mbc = midpoint(b, c);
    const p = { x: mab.x + (b.y - a.y), y: mab.y - (b.x - a.x) };
    const q = { x: mbc.x + (c.y - b.y), y: mbc.y - (c.x - b.x) };
    return intersect(mab, p, mbc, q);
  }

  /** Canvas.GetCircle: the circumcenter and the mean of the three radii. */
  function getCircle(a, b, c) {
    const centre = findCircumcenter(a, b, c);
    if (!finite(centre)) return null;
    const r = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
    if (!Number.isFinite(r) || r <= 0) return null;
    return { c: centre, r };
  }

  /** GeoSDoub.IntersectX(line, circle): the line solved as x = slope*y + B. */
  function intersectX(p, q, circle) {
    const slope = (p.x - q.x) / (p.y - q.y);
    const B = q.x - slope * q.y;
    const h = B - circle.c.x;
    const qa = slope * slope + 1;
    const qb = slope * h - circle.c.y;
    const qc = h * h + circle.c.y * circle.c.y - circle.r * circle.r;
    let disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const y0 = (-qb + disc) / qa;
    const y1 = (-qb - disc) / qa;
    return [{ x: slope * y0 + B, y: y0 }, { x: slope * y1 + B, y: y1 }];
  }

  /** GeoSDoub.IntersectY(line, circle): the line solved as y = slope*x + B. */
  function intersectY(p, q, circle) {
    const slope = (p.y - q.y) / (p.x - q.x);
    const B = q.y - slope * q.x;
    const h = B - circle.c.y;
    const qa = slope * slope + 1;
    const qb = slope * h - circle.c.x;
    const qc = h * h + circle.c.x * circle.c.x - circle.r * circle.r;
    let disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const x0 = (-qb + disc) / qa;
    const x1 = (-qb - disc) / qa;
    return [{ x: x0, y: slope * x0 + B }, { x: x1, y: slope * x1 + B }];
  }

  /** GeoSDoub.Intersect(line, circle), choosing X or Y by the line's slope. */
  function intersectCircleLine(p, q, circle) {
    if (!finite(p) || !finite(q) || !circle || !finite(circle.c) ||
        !Number.isFinite(circle.r)) return null;
    if (Math.abs(p.y - q.y) > 1) return intersectX(p, q, circle);
    if (Math.abs(p.x - q.x) > 1) return intersectY(p, q, circle);
    return null;
  }

  /** Canvas.Other: the intersection that is not within 1 unit of `known`. */
  function other(points, known) {
    if (!points || points.length < 2) return null;
    return dist(points[0], known) < OTHER_EPS ? points[1] : points[0];
  }

  /* -------------------------------------------------------- the position */

  /** Canvas.init(), in integer arithmetic on our viewBox. */
  function opening() {
    const W = VIEW.width, H = VIEW.height;
    return {
      X: { x: Math.floor(W / 2), y: Math.floor((H * 2) / 5) + Math.floor(H / 5) },
      Y: { x: Math.floor((W * 6) / 11), y: Math.floor((H * 3) / 5) + Math.floor(H / 5) },
      P: { x: Math.floor((W * 3) / 10), y: Math.floor(H / 2) + Math.floor(H / 5) },
      R: { x: Math.floor((W * 11) / 20), y: Math.floor((H * 2) / 5) },
    };
  }
  const START = opening();

  /**
   * A new diagram. Options may override any of X, Y, P, R (used by the
   * logic test), the mode ("movePoints" is the applet's ticked box), and the
   * two boxes, which start unticked like the applet's.
   */
  function start(options) {
    const o = options || {};
    const base = opening();
    const at = (name) => clampToBoard(finite(o[name]) ? o[name] : base[name]);
    return {
      X: at("X"), Y: at("Y"), P: at("P"), R: at("R"),
      mode: MODES.includes(o.mode) ? o.mode : "movePoints",
      showNames: o.showNames === true,
      showHint: o.showHint === true,
      moves: 0,
    };
  }

  /** The two fixed circles of the Move-points mode, from the state as it is. */
  function fixedCircles(state) {
    return {
      circleE: getCircle(state.R, state.X, state.Y),
      circleF: getCircle(state.P, state.X, state.Y),
    };
  }

  /** Radial projection of p onto `circle` (the applet's STAY_ON_CIRCLE step). */
  function projectOntoCircle(circle, p, fallback) {
    if (!circle || !finite(p)) return copy(fallback);
    const d = dist(circle.c, p);
    if (d < 1e-9) return copy(fallback);
    return {
      x: circle.c.x + ((p.x - circle.c.x) * circle.r) / d,
      y: circle.c.y + ((p.y - circle.c.y) * circle.r) / d,
    };
  }

  /**
   * Where a dragged point may land: inside the board, and in Move-points
   * mode with P on its circle and R on its circle. X and Y are always free;
   * in Adjust-circles mode everything is free. Board clamping is applied
   * last, so a point pushed past the edge of the board stops at the edge.
   */
  function clampForMove(state, name, point) {
    if (!["X", "Y", "P", "R"].includes(name) || !finite(point)) return null;
    let q = copy(point);
    if (state.mode === "movePoints" && (name === "P" || name === "R")) {
      const fixed = fixedCircles(state);
      q = projectOntoCircle(name === "P" ? fixed.circleF : fixed.circleE, q, state[name]);
    }
    return clampToBoard(q);
  }

  /** Drag one of X, Y, P, R. Returns the same state for an unknown name. */
  function movePoint(state, name, point) {
    const q = clampForMove(state, name, point);
    if (!q) return state;
    return { ...state, [name]: q, moves: state.moves + 1 };
  }

  /** The applet's radio pair: "Move points" or "Adjust circles". */
  function setMode(state, mode) {
    if (!MODES.includes(mode) || mode === state.mode) return state;
    return { ...state, mode, moves: state.moves + 1 };
  }

  function setOption(state, name, on) {
    if (!OPTION_KEYS.includes(name)) return state;
    return { ...state, [name]: Boolean(on), moves: state.moves + 1 };
  }

  /* ------------------------------------------------------------ compute */

  /**
   * Canvas.Compute(), in the bytecode's own order. The guard comes first:
   * if P, R, X or Y are within 2 units of a named partner the drawing is
   * unusable (valid: false, reason "too-close"). A collinear triple gives
   * no circumcenter and is refused the same way, as is a line through a
   * centre that misses its circle or has no direction.
   */
  function compute(state) {
    if (!state || !["X", "Y", "P", "R"].every((n) => finite(state[n]))) {
      return { valid: false, reason: "points" };
    }
    const { X, Y, P, R } = state;
    if (dist(P, X) < MIN_SEP || dist(P, Y) < MIN_SEP ||
        dist(R, X) < MIN_SEP || dist(R, Y) < MIN_SEP ||
        dist(X, Y) < MIN_SEP) {
      return { valid: false, reason: "too-close" };
    }
    const circleE = getCircle(R, X, Y);
    const circleF = getCircle(P, X, Y);
    if (!circleE || !circleF) return { valid: false, reason: "no-circle" };
    const E = circleE.c, F = circleF.c;

    const Q = other(intersectCircleLine(P, E, circleF), P);
    const S = other(intersectCircleLine(R, F, circleE), R);
    if (!finite(Q) || !finite(S)) return { valid: false, reason: "no-second-point" };

    const circlePRQ = getCircle(P, R, Q);
    const circlePRS = getCircle(P, R, S);
    if (!circlePRQ || !circlePRS) return { valid: false, reason: "no-circle" };

    const finish = (pt) => (finite(pt) ? pt : null);
    const U = finish(intersect(P, Q, circlePRS.c, F));
    const V = finish(intersect(R, S, circlePRS.c, E));
    const W = finish(intersect(X, Y, E, F));
    const H = finish(intersect(P, Q, R, S));
    const O = midpoint(circlePRQ.c, circlePRS.c);
    const centreDistance = dist(circlePRQ.c, circlePRS.c);

    return {
      valid: true, reason: null,
      X, Y, P, R, Q, S, E, F,
      circleE, circleF, circlePRQ, circlePRS,
      U, V, W, H, O,
      centreDistance,
      finished: centreDistance < FINISH_EPS,
    };
  }
  const geometry = compute;

  /** "done" when the two dashed circles have coalesced, as in the applet. */
  function result(state) {
    const g = compute(state);
    return g.valid && g.finished ? "done" : null;
  }

  /** Distance from a point to the infinite line through X and Y. */
  function distToLineXY(p, X, Y) {
    const d = dist(X, Y);
    if (d < 1e-12) return NaN;
    return Math.abs((Y.x - X.x) * (p.y - X.y) - (Y.y - X.y) * (p.x - X.x)) / d;
  }

  /** The line under the drawing: what to do next, and how far away it is. */
  function describe(g, state) {
    if (!g || !g.valid) {
      if (g && g.reason === "too-close") {
        return "Two of X, Y, P and R are too close together to draw the circles. Move them apart.";
      }
      return "One of the circles cannot be drawn from these points. Move a point a little and try again.";
    }
    if (g.finished) {
      return "The two dashed circles have coalesced into one: P, Q, R and S lie on a single " +
        "circle, and its centre O (their centres are " + g.centreDistance.toFixed(2) +
        " units apart) lies on line XY.";
    }
    const modeText = state && state.mode === "movePoints"
      ? "Drag P and R along their solid circles"
      : "Drag P and R";
    return modeText + " until the two dashed circles coalesce. Their centres are now " +
      g.centreDistance.toFixed(1) + " units apart.";
  }
  const label = describe;

  return {
    VIEW, MARGIN, MIN_SEP, FINISH_EPS, OTHER_EPS, OPTION_KEYS, MODES, START,
    start, fixedCircles, projectOntoCircle, clampForMove, clampToBoard,
    movePoint, setMode, setOption,
    compute, geometry, result, describe, label, distToLineXY,
    intersect, findCircumcenter, getCircle, intersectCircleLine, other,
    finite, round, clamp, copy, dist, sqDist, midpoint,
  };
})();
