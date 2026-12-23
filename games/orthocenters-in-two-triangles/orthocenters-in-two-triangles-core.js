"use strict";

/*
 * Orthocenters of Two Triangles Sharing Circumcenter and Base — the geometry of
 * Alexander Bogomolny's applet OrthocentersInTwoTriangles. Its page is at
 * cut-the-knot.org/Curriculum/Geometry/OrthocentersInTwoTriangles.shtml and
 * states: "The line joining the orthocenters of two triangles that share a base
 * and the circumcenter, is equal and parallel to the line joining their apexes."
 *
 * ABC and ABD have the common base AB and lie on one circle about O. Writing
 * the corners as vectors from O, the orthocenter of a triangle is the sum of
 * its three corners, so H = A + B + C and K = A + B + D. Therefore H -> K is
 * exactly C -> D: the two orthocenters are joined by a segment equal and
 * parallel to the one joining the apexes. Also C -> H = A + B = 2 OM, where M
 * is the midpoint of AB, which is the page's homothety proof.
 *
 * Every routine below follows the applet's own bytecode: GeoSDoub.NearestPoint
 * and Intersect (including their guards), FindCircumcenter and GetCircle, the
 * Canvas.init() starting points and its radial projection of a dragged point
 * back onto the fixed circle, and Compute()'s distance guards. The position is
 * plain data in SVG user units. This file has no document, no window and no
 * storage; it defines one global, OrthocentersInTwoTrianglesCore.
 */
const OrthocentersInTwoTrianglesCore = (() => {
  /** The viewBox, the board margins, and the four draggable point names. */
  const VIEW = { width: 480, height: 360 };
  const MARGIN = 12;
  const NAMES = ["A", "B", "C", "D"];
  const OPTION_KEYS = ["onePoint", "showNames", "showStatement", "showPremise", "showHint"];

  /* Canvas.init(): w = 480, h = 360 (the applet's 480x400 with its lower
     control strip). A = (w/3, 4h/5), B = (11w/15, 2h/3), C = (w/4, h/4),
     D = O + R(cos 3pi/2, sin 3pi/2), the top of the circumcircle. */
  const W = VIEW.width;
  const H = VIEW.height;
  const SEED = {
    A: { x: W / 3, y: (4 * H) / 5 },
    B: { x: (11 * W) / 15, y: (2 * H) / 3 },
    C: { x: W / 4, y: H / 4 },
  };

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const scale = (a, k) => ({ x: a.x * k, y: a.y * k });
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => ({
    x: clamp(p.x, MARGIN, VIEW.width - MARGIN),
    y: clamp(p.y, MARGIN, VIEW.height - MARGIN),
  });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const average = (a, b, c) => ({
    x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3,
  });

  /** GeoSDoub.Intersect(a,b,c,d): |den| < 1 gives NaN, as in the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** GeoSDoub.NearestPoint(p,a,b): SqDist(a,p) < 0.1 returns p itself. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.FindCircumcenter, transcribed from its two bisectors. */
  function findCircumcenter(a, b, c) {
    const ab = midpoint(a, b), bc = midpoint(b, c);
    const p = { x: ab.x + b.y - a.y, y: ab.y - b.x + a.x };
    const q = { x: bc.x + c.y - b.y, y: bc.y - c.x + b.x };
    return intersect(ab, p, bc, q);
  }

  /** Canvas.GetCircle: FindCircumcenter, then the mean of the three radii. */
  function getCircle(a, b, c) {
    const centre = findCircumcenter(a, b, c);
    if (!finite(centre)) return null;
    return { c: centre, r: (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3 };
  }

  /** CTKMoveableDoub.UpdateLocation: radial projection onto the fixed circle. */
  function project(q, centre, radius, fallback) {
    if (!finite(q) || !finite(centre) || !Number.isFinite(radius) || radius <= 0) return copy(fallback);
    const local = clampPoint(q);
    const d = dist(local, centre);
    if (d < 1e-9) return copy(fallback);
    const k = radius / d;
    return { x: centre.x + (local.x - centre.x) * k, y: centre.y + (local.y - centre.y) * k };
  }

  const openingCircle = getCircle(SEED.A, SEED.B, SEED.C);
  const START = {
    A: SEED.A, B: SEED.B, C: SEED.C,
    D: { x: openingCircle.c.x, y: openingCircle.c.y - openingCircle.r },
    centre: openingCircle.c, radius: openingCircle.r,
  };
  /** cos(3pi/2) = 0 and sin(3pi/2) = -1; kept for a literal second reading. */
  const D_ANGLE = 3 * Math.PI / 2;
  const D_FROM_ANGLE = {
    x: START.centre.x + START.radius * Math.cos(D_ANGLE),
    y: START.centre.y + START.radius * Math.sin(D_ANGLE),
  };

  /** A point of the fixed circle by angle (SVG y grows downwards). */
  function onCircle(angle, centre, radius) {
    const c = centre || START.centre, r = radius === undefined ? START.radius : radius;
    return { x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle) };
  }

  /** The opening picture, with the applet's panel defaults. */
  function start(options) {
    const o = options || {};
    const centre = finite(o.centre) ? copy(o.centre) : copy(START.centre);
    const radius = Number.isFinite(o.radius) && o.radius > 0 ? o.radius : START.radius;
    const base = {
      A: START.A, B: START.B, C: START.C, D: START.D,
    };
    const points = {};
    for (const name of NAMES) {
      const q = finite(o[name]) ? o[name] : base[name];
      points[name] = project(q, centre, radius, base[name]);
    }
    return {
      ...points,
      centre, radius,
      onePoint: o.onePoint === true,
      showNames: o.showNames === true,
      showStatement: o.showStatement === true,
      showPremise: o.showPremise === true,
      showHint: o.showHint === true,
      moves: 0,
      explored: false,
    };
  }

  /** Drag one of the four points; like the applet it stays on the circle. */
  function movePoint(state, name, point) {
    if (!state || !NAMES.includes(name) || !finite(point)) return state;
    if (name === "D" && state.onePoint) return state; // D is not draggable there
    const q = project(point, state.centre, state.radius, state[name]);
    if (dist(q, state[name]) < 1e-9) return state;
    return { ...state, [name]: q, moves: state.moves + 1, explored: true };
  }

  /** The panel's five switches. */
  function setOption(state, name, value) {
    if (!state || !OPTION_KEYS.includes(name)) return state;
    const on = Boolean(value);
    if (state[name] === on) return state;
    return { ...state, [name]: on, moves: state.moves + 1, explored: true };
  }

  /** An illustration has no win or loss. Exploring it ends as "done". */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Canvas.Compute(), in the bytecode's order and with its exact guards. */
  function compute(state) {
    if (!state || !NAMES.every((name) => finite(state[name]))) return { valid: false, reason: "corners" };
    const A = state.A, B = state.B, C = state.C, D = state.D;
    // The duplicate Dist(A,C) test is in the applet too; it is harmless.
    if (dist(A, C) < 10 || dist(A, C) < 10 || dist(A, B) < 5) return { valid: false, reason: "close-base" };
    if (!state.onePoint && dist(A, D) < 10) return { valid: false, reason: "close-apex" };

    const M = midpoint(A, B);
    const footA = nearestPoint(A, B, C);   // local 1 in Compute()
    const P = nearestPoint(C, A, B);
    const H = intersect(A, footA, C, P);
    const Q = midpoint(C, H);
    const N = midpoint(A, C);
    const S = midpoint(B, C);
    const G = average(A, B, C);
    const footB = nearestPoint(B, C, A);
    const footA2 = nearestPoint(A, B, D);  // local 2
    const footB2 = nearestPoint(B, A, D);  // local 3
    const footD = nearestPoint(D, A, B);
    const K = intersect(A, footA2, B, footB2);
    const R = midpoint(K, D);
    const O = state.centre;
    if (![M, footA, footB, P, H, Q, N, S, G, footA2, footB2, footD, K, R, O].every(finite)) {
      return { valid: false, reason: "intersection" };
    }
    return {
      valid: true, reason: null,
      A, B, C, D, O, radius: state.radius,
      M, P, H, Q, N, S, G, K, R,
      footA, footB, footA2, footB2, footD,
      triABC: [A, B, C], triABD: [A, B, D],
      medial: [M, N, S],
      CH: sub(H, C), DK: sub(K, D), HK: sub(K, H), CD: sub(D, C), OM: sub(M, O),
    };
  }

  /** The number under the picture: the measured invariant, not a game result. */
  function describe(state, g) {
    const geo = g || compute(state);
    if (!geo.valid) return "Move the points apart so the two triangles have room.";
    const two = !state.onePoint;
    const half = dist(geo.O, geo.M);
    if (!two) {
      return `CH is ${dist(geo.C, geo.H).toFixed(1)} board units, twice OM's ${half.toFixed(1)}. ` +
        `CQ and QH are ${half.toFixed(1)} each; OQ and MH are ${dist(geo.O, geo.Q).toFixed(1)} each.`;
    }
    return `HK and CD are both ${dist(geo.H, geo.K).toFixed(1)} board units and point the same way. ` +
      `CH and DK are ${dist(geo.C, geo.H).toFixed(1)} units each.`;
  }

  return {
    VIEW, MARGIN, NAMES, OPTION_KEYS, START, SEED, D_ANGLE, D_FROM_ANGLE,
    start, onCircle, movePoint, setOption, result, compute, describe,
    intersect, nearestPoint, findCircumcenter, getCircle, project,
    finite, copy, dist, sqDist, dot, sub, add, scale, cross, clamp, clampPoint,
    midpoint, average,
  };
})();
