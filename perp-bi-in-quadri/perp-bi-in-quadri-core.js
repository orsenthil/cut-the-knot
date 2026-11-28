"use strict";

/*
 * Angle Bisectors and Perpendiculars in a Quadrilateral — the geometry of
 * Alexander Bogomolny's Java applet PerpBiInQuadri. The live page
 * cut-the-knot.org/Curriculum/Geometry/PerpBiInQuadri.shtml still embeds it;
 * its explanation is on PerpBiInQuadriSolution.shtml.
 *
 * The four corners A, B, C, D of a quadrilateral can be dragged. At each
 * corner the applet takes the bisector of the angle made by the two sides
 * there, or (in its default "External" setting) the line at right angles to
 * that bisector. Adjacent lines meet at X, Y, Z, W. The page claims XYZW is
 * cyclic, that the perpendiculars from X, Y, Z, W to AB, BC, CD, DA bound a
 * quadrilateral with an incircle, and that the circumcenter M of XYZW is also
 * the centre of that incircle. All three are checked in the logic test.
 *
 * The arithmetic is transcribed from the bytecode: GeoSDoub.ComputeAngle is
 * the law of cosines with acos, FindOrientation returns -1 for a non-positive
 * cross product, Rotate turns by orientation * angle / 2, Perp(p,q) is
 * (p.x + q.y - p.y, p.y - (q.x - p.x)), GeoSDoub.Intersect returns NaN when
 * |det| < 1, and both circle radii are averages (three distances for the
 * circumcircle, four for the "incircle") rather than a solved radius.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them.
 */
const PerpBiInQuadriCore = (() => {
  // The live applet is 560 by 500; getParameterInfo says 400 by 300 will do.
  const WIDTH = 560;
  const HEIGHT = 500;
  const EDGE = 2;              // keep a draggable corner on the board
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect: |det| < 1 gives NaN
  const NEAR_EPS = 0.1;        // GeoSDoub.NearestPoint: SqDist < 0.1 returns p
  const HANDLES = ["A", "B", "C", "D"];
  const CROSSINGS = ["X", "Y", "Z", "W"];
  const SIDES = { X: ["A", "B"], Y: ["B", "C"], Z: ["C", "D"], W: ["D", "A"] };
  const NEIGHBOURS = { A: ["D", "B"], B: ["A", "C"], C: ["B", "D"], D: ["C", "A"] };
  const OPTIONS = ["internal", "names", "angles", "incircle"];

  const point = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  function clampPoint(p, width = WIDTH, height = HEIGHT) {
    if (!finite(p)) return null;
    return {
      x: Math.min(width - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(height - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.ComputeAngle(p,q,r): the angle at p, by the law of cosines. */
  function computeAngle(p, q, r) {
    const num = sqDist(p, q) + sqDist(p, r) - sqDist(q, r);
    return Math.acos(num / (2 * dist(p, q) * dist(p, r)));
  }

  /** GeoSDoub.FindOrientation(p,q,r): +1 for a left turn, -1 otherwise. */
  function findOrientation(p, q, r) {
    const ux = q.x - p.x, uy = q.y - p.y;
    const vx = r.x - p.x, vy = r.y - p.y;
    return ux * vy - uy * vx > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(p,q,angle,orientation), with screen y pointing down. */
  function rotate(p, q, angle, orientation) {
    const co = Math.cos(angle), si = Math.sin(angle);
    const dx = q.x - p.x, dy = q.y - p.y;
    return {
      x: p.x + co * dx - orientation * si * dy,
      y: p.y + orientation * si * dx + co * dy,
    };
  }

  /** PerpBiInQuadriCanvas.FindAngleBisector(p,q,r). */
  function angleBisector(p, q, r) {
    const angle = computeAngle(p, q, r) / 2;
    return rotate(p, q, angle, findOrientation(p, q, r));
  }

  /** PerpBiInQuadriCanvas.Perp(p,q): a right turn of q - p, based at p. */
  function perp(p, q) {
    return { x: p.x + q.y - p.y, y: p.y - (q.x - p.x) };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return { x: NaN, y: NaN };
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p,a,b), including the SqDist < 0.1 short cut. */
  function nearestPoint(p, a, b) {
    if (![p, a, b].every(finite)) return { x: NaN, y: NaN };
    if (sqDist(a, b) < NEAR_EPS) return point(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /** GeoSDoub.FindCircumcenter(X,Y,Z), as two perpendicular bisectors. */
  function circumcenter(X, Y, Z) {
    if (![X, Y, Z].every(finite)) return { x: NaN, y: NaN };
    const mXY = mid(X, Y), mYZ = mid(Y, Z);
    return intersect(mXY, perp(mXY, Y), mYZ, perp(mYZ, Z));
  }

  /** The Reset() layout: w/2 and h/3 are Java integer divisions. */
  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? Math.floor(o.width) : WIDTH;
    const h = Number.isFinite(o.height) ? Math.floor(o.height) : HEIGHT;
    const s = 40, t = 60;
    const halfW = Math.floor(w / 2), thirdH = Math.floor(h / 3);
    const A = { x: halfW - 2 * s, y: thirdH + t };
    const B = { x: halfW + 1.8 * s, y: thirdH + 1.5 * s + t };
    const C = { x: halfW + 3 * s, y: thirdH - 2 * s + t };
    const D = { x: (A.x + C.x) / 2 - 40, y: (A.y + C.y) / 2 - 40 };
    const state = {
      width: w,
      height: h,
      A: clampPoint(A, w, h),
      B: clampPoint(B, w, h),
      C: clampPoint(C, w, h),
      D: clampPoint(D, w, h),
      // The applet's checkbox group starts on External; ShowNames is only
      // on with the ShowNames=1 applet parameter. Names are on by default
      // here so that the figure can be read without setting a parameter.
      internal: o.internal === true,
      names: o.names !== false,
      angles: o.angles === true,
      incircle: o.incircle === true,
      moves: 0,
      explored: false,
    };
    return state;
  }

  /**
   * The whole construction at one position, in board units. `rays` are the
   * bisectors or their perpendiculars; `crossings` are X, Y, Z, W; `feet` are
   * their perpendicular feet X', Y', Z', W' on the four sides; `inFeet` are
   * the feet from M onto those perpendiculars (the applet's X1, Y1, Z1, W1).
   */
  function compute(state) {
    const v = { A: state.A, B: state.B, C: state.C, D: state.D };
    const internal = {
      A: angleBisector(v.A, v.D, v.B),
      B: angleBisector(v.B, v.A, v.C),
      C: angleBisector(v.C, v.B, v.D),
      D: angleBisector(v.D, v.C, v.A),
    };
    const rays = {};
    for (const name of HANDLES) {
      rays[name] = state.internal ? internal[name] : perp(v[name], internal[name]);
    }
    const crossings = {
      X: intersect(v.A, rays.A, v.B, rays.B),
      Y: intersect(v.B, rays.B, v.C, rays.C),
      Z: intersect(v.C, rays.C, v.D, rays.D),
      W: intersect(v.D, rays.D, v.A, rays.A),
    };
    const M = circumcenter(crossings.X, crossings.Y, crossings.Z);
    const radius = (dist(M, crossings.X) + dist(M, crossings.Y) + dist(M, crossings.Z)) / 3;
    const feet = {};
    const perpLines = {};
    for (const name of CROSSINGS) {
      const [p, q] = SIDES[name];
      feet[name] = nearestPoint(crossings[name], v[p], v[q]);
      perpLines[name] = { a: crossings[name], b: feet[name] };
    }
    const inFeet = {
      X1: nearestPoint(M, perpLines.X.a, perpLines.X.b),
      Y1: nearestPoint(M, perpLines.Y.a, perpLines.Y.b),
      Z1: nearestPoint(M, perpLines.Z.a, perpLines.Z.b),
      W1: nearestPoint(M, perpLines.W.a, perpLines.W.b),
    };
    const inradius = (dist(M, inFeet.X1) + dist(M, inFeet.Y1) +
      dist(M, inFeet.Z1) + dist(M, inFeet.W1)) / 4;
    const nan = {};
    for (const name of CROSSINGS) nan[name] = !finite(crossings[name]);
    nan.M = !finite(M);
    nan.circle = nan.M || nan.X || nan.Y || nan.Z;
    nan.incircle = nan.circle || CROSSINGS.some((name) => !finite(feet[name]));
    return {
      vertices: v, internal, rays, crossings, M, radius, circle: { c: M, r: radius },
      feet, perpLines, inFeet, inradius, nan,
    };
  }

  /* ------------------------- exact measurements for the page's claims ----- */

  /** Line intersection without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (![a, b, c, d].every(finite) || Math.abs(den) < 1e-10) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  function circumcenterExact(a, b, c) {
    if (![a, b, c].every(finite)) return null;
    const m1 = mid(a, b), m2 = mid(b, c);
    // perp(m,b) is already a point: the line through m and that point is
    // perpendicular to b - a, exactly as in GeoSDoub.FindCircumcenter.
    return intersectExact(m1, perp(m1, b), m2, perp(m2, c));
  }

  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * Independent checks of the explanation's three claims, using atan2-based
   * angles and intersections that have no |det| < 1 cut-off. All errors are
   * divided by the board scale; null means this particular shape is too
   * close to degenerate to measure.
   */
  function measurements(state) {
    const { A, B, C, D } = state;
    const vertices = { A, B, C, D };
    const half = (p, q, r) => {
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      const b = Math.atan2(r.y - p.y, r.x - p.x);
      const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
      return a + diff / 2;
    };
    const angleOf = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
    const internal = {
      A: angleBisector(A, D, B), B: angleBisector(B, A, C),
      C: angleBisector(C, B, D), D: angleBisector(D, C, A),
    };
    const rays = {};
    for (const name of HANDLES) {
      rays[name] = state.internal ? internal[name] : perp(vertices[name], internal[name]);
    }
    const X = intersectExact(A, rays.A, B, rays.B);
    const Y = intersectExact(B, rays.B, C, rays.C);
    const Z = intersectExact(C, rays.C, D, rays.D);
    const W = intersectExact(D, rays.D, A, rays.A);
    const O = X && Y && Z && circumcenterExact(X, Y, Z);
    const scale = Math.max(1, Math.max(...[A, B, C, D].map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))));
    const lines = X && Y && Z && W ? CROSSINGS.map((name) => {
      const [s, t] = SIDES[name];
      const p = { X, Y, Z, W }[name];
      return [p, nearestPoint(p, vertices[s], vertices[t])];
    }) : null;
    // Nearly parallel rays put a crossing far outside the board; there the
    // floating-point errors are not a fair test of the page's exact claim.
    const far = (p) => !finite(p) || Math.max(Math.abs(p.x), Math.abs(p.y)) > 100 * scale;
    // A straight or zero angle has no unique bisector, and the applet's
    // |det| < 1 test can call a crossing parallel where exact arithmetic
    // finds one; neither is a fair test of a claim about ordinary figures.
    const straightAngle = HANDLES.some((name) => {
      const [u, w] = NEIGHBOURS[name].map((n) => sub(vertices[n], vertices[name]));
      const size = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
      return size === 0 || Math.abs(cross(u, w)) < 1e-9 * size;
    });
    const g = compute(state);
    if (!X || !Y || !Z || !W || !O || !finite(O) || !lines || straightAngle || !finite(g.M) ||
        [X, Y, Z, W, O].some(far) || lines.some(([p, q]) => dist(p, q) < 1e-6) ||
        dist(O, X) > 100 * scale) {
      return { degenerate: true, bisectError: null, cyclicError: null, tangentError: null,
        sharedCentreError: null, feetError: null, scale };
    }
    let bisectError = 0;
    for (const name of HANDLES) {
      const v = vertices[name];
      const [u, w] = NEIGHBOURS[name].map((n) => vertices[n]);
      const wanted = half(v, u, w);
      const got = angleOf(v, rays[name]);
      const delta = Math.atan2(Math.sin(got - wanted), Math.cos(got - wanted));
      bisectError = Math.max(bisectError,
        state.internal ? Math.abs(delta) : Math.abs(Math.abs(delta) - Math.PI / 2));
    }
    const r = dist(O, X);
    const cyclicError = Math.max(...[X, Y, Z, W].map((p) => Math.abs(dist(O, p) - r))) / scale;
    const ds = lines.map(([p, q]) => distanceToLine(O, p, q));
    const tangentError = (Math.max(...ds) - Math.min(...ds)) / scale;
    // The applet's M should be the same common centre; measured without
    // dividing by a possibly tiny radius.
    const sharedCentreError = dist(g.M, O) / scale;
    const feetError = Math.max(...lines.map(([p, q], i) => {
      const [s, t] = SIDES[CROSSINGS[i]];
      const d = sub(vertices[t], vertices[s]);
      const diff = sub(q, p);
      const parallel = Math.abs(dot(d, diff)) / ((Math.hypot(d.x, d.y) * Math.hypot(diff.x, diff.y)) || 1);
      const onSide = distanceToLine(q, vertices[s], vertices[t]);
      return Math.max(parallel, onSide);
    })) / scale;
    return { degenerate: false, bisectError, cyclicError, tangentError,
      sharedCentreError, feetError, scale };
  }

  /** The moves a player can make: four corners, four options and reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "option", name, value: !state[name] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point, state.width, state.height);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "reset") {
      // Reset() rebuilds the four corners; the checkbox group keeps its
      // settings, as it does when the applet's Reset() is called.
      next = { ...start({ width: state.width, height: state.height }) };
      for (const name of OPTIONS) next[name] = state[name];
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has nothing to win: it counts as done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, PARALLEL_EPS, NEAR_EPS,
    HANDLES, CROSSINGS, SIDES, OPTIONS,
    point, add, sub, mul, dot, cross, dist, sqDist, mid, finite, clampPoint,
    computeAngle, findOrientation, rotate, angleBisector, perp, intersect,
    nearestPoint, circumcenter, intersectExact, circumcenterExact, distanceToLine,
    start, compute, measurements, legalMoves, move, result,
  };
})();
