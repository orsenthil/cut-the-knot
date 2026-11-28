"use strict";

/*
 * Collinearity with the Orthocenter — the geometry behind Alexander
 * Bogomolny's Java applet PHQCollinearity (cut-the-knot.org/Curriculum/
 * Geometry/PHQCollinearity.shtml; the live page still embeds PHQCollinearity).
 *
 * A, B, C are the triangle's corners; M rides on AB and N rides on AC. The
 * circles with diameters BN and CM meet at P and Q. The applet's construction
 * puts the orthocenter H at the average of the three pairwise intersections of
 * the altitudes, and draws P, Q and H: they lie on one line. The key identity
 * is that the power of H in each diameter circle is the same,
 * (H-B)·(H-N) = (H-C)·(H-M), because B and C have altitudes perpendicular to
 * AC and AB. That common power is the intersecting-chords product BH·HH_b.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data. The routines `nearest`, `lineIntersection`,
 * `circleFromDiameter`, `circleIntersections` and `circumcircle` follow the
 * applet's GeoSDoub bytecode, including its pixel-scale parallel test and its
 * choice of branch for circle intersections; `exactCircleIntersections` and
 * `residuals` are the independent measurements used by the logic test.
 */

const PhqCollinearityCore = (() => {
  // The page embeds the applet at 650 by 600 and sets Show=0 in the problem
  // picture and Show=1 in the explanation picture.
  const WIDTH = 650;
  const HEIGHT = 600;
  const EDGE = 4;                 // keep a handle inside the applet's canvas
  const PARALLEL_EPS = 1;         // GeoSDoub.Intersect: |det| < 1 means parallel
  const NEAR_EPS2 = 0.1;          // GeoSDoub.NearestPoint: squared-distance test
  const HANDLES = ["A", "B", "C", "M", "N"];
  const OPTIONS = ["names", "premise", "statement", "hint"];
  // The applet divides integers: 650*7/30 truncates to 151, 650/6 to 108,
  // 600*15/22 to 409 and 650*5/6 to 541.
  const START = {
    A: { x: Math.floor((7 * WIDTH) / 30), y: Math.floor(HEIGHT / 6) },
    B: { x: Math.floor(WIDTH / 6), y: Math.floor((15 * HEIGHT) / 22) },
    C: { x: Math.floor((5 * WIDTH) / 6), y: Math.floor((15 * HEIGHT) / 22) },
  };
  // DoubLine.CreateMidPoint(1 - CoefB): CoefB = 0.6, CoefC = 0.5.
  const T = { M: 1 - 0.6, N: 1 - 0.5 };

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const sqDist = (p, q) => dot(sub(p, q), sub(p, q));

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.NearestPoint(p, a, b): the foot of the perpendicular to ab. */
  function nearest(p, a, b) {
    const d = sub(b, a);
    if (sqDist(a, p) < NEAR_EPS2) return { x: p.x, y: p.y };
    const t = dot(d, sub(p, a)) / dot(d, d);
    return { x: a.x + t * d.x, y: a.y + t * d.y };
  }

  /** GeoSDoub.Intersect of two lines, with the applet's |det| < 1 test. */
  function lineIntersection(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** Exact line intersection, without the applet's pixel-scale cut-off. */
  function exactIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** DoubLine.CreateMidPoint(t): t*p + (1-t)*q. */
  function along(p, q, t) {
    return { x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y };
  }

  /** DoubLine.UpdateMidPoint(p): the parameter of p's projection onto ab. */
  function projectParameter(p, a, b) {
    const d = sub(a, b);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    return -dot(d, sub(b, p)) / len2;
  }

  /** GetCircleD(p,q): the circle whose diameter is pq. */
  function circleFromDiameter(p, q) {
    return { c: midpoint(p, q), r: dist(p, q) / 2 };
  }

  /**
   * GeoSDoub.IntersectCirclesX, transcribed from the bytecode. If the two
   * centres are close in both coordinates the applet returns two copies of
   * the first centre; that quirk lives here too, and the UI hides the result.
   */
  function intersectCirclesX(a, b) {
    if (Math.abs(a.c.x - b.c.x) > 1) {
      const m = -(a.c.y - b.c.y) / (a.c.x - b.c.x);
      const intercept =
        (a.c.x * a.c.x - b.c.x * b.c.x + a.c.y * a.c.y - b.c.y * b.c.y -
          a.r * a.r + b.r * b.r) / (2 * (a.c.x - b.c.x));
      const d = intercept - a.c.x;
      const A = m * m + 1;
      const B = m * d - a.c.y;
      const C = d * d + a.c.y * a.c.y - a.r * a.r;
      const disc = B * B - A * C;
      if (disc < 0) return null;
      const s = Math.sqrt(disc);
      const y1 = (-B + s) / A, y2 = (-B - s) / A;
      return [{ x: m * y1 + intercept, y: y1 }, { x: m * y2 + intercept, y: y2 }];
    }
    if (Math.abs(a.c.y - b.c.y) > 1) {
      const m = -(a.c.x - b.c.x) / (a.c.y - b.c.y);
      const intercept =
        (a.c.y * a.c.y - b.c.y * b.c.y + a.c.x * a.c.x - b.c.x * b.c.x -
          a.r * a.r + b.r * b.r) / (2 * (a.c.y - b.c.y));
      const d = intercept - a.c.y;
      const A = m * m + 1;
      const B = m * d - a.c.x;
      const C = d * d + a.c.x * a.c.x - a.r * a.r;
      const disc = B * B - A * C;
      if (disc < 0) return null;
      const s = Math.sqrt(disc);
      const x1 = (-B + s) / A, x2 = (-B - s) / A;
      return [{ x: x1, y: m * x1 + intercept }, { x: x2, y: m * x2 + intercept }];
    }
    return [{ x: a.c.x, y: a.c.y }, { x: a.c.x, y: a.c.y }];
  }

  /** Circumcircle from GeoSDoub.FindCircumcenter and GetCircle. */
  function circumcircle(p, q, r) {
    const m1 = midpoint(p, q), m2 = midpoint(q, r);
    const v1 = { x: m1.x + q.y - p.y, y: m1.y - (q.x - p.x) };
    const v2 = { x: m2.x + r.y - q.y, y: m2.y - (r.x - q.x) };
    const c = lineIntersection(m1, v1, m2, v2);
    const radius = (dist(c, p) + dist(c, q) + dist(c, r)) / 3;
    return { c, r: radius };
  }

  /** Keep the two riders where their stored parameters put them. */
  function riders(s) {
    return {
      M: along(s.A, s.B, s.tM),
      N: along(s.A, s.C, s.tN),
    };
  }

  function start(options) {
    const o = options || {};
    const s = {
      A: { ...START.A }, B: { ...START.B }, C: { ...START.C },
      tM: T.M, tN: T.N,
      opts: { names: false, premise: false, statement: false, hint: false },
      explored: false, moves: 0,
    };
    for (const name of ["A", "B", "C"]) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (Number.isFinite(o.tM)) s.tM = o.tM;
    if (Number.isFinite(o.tN)) s.tN = o.tN;
    if (o.opts) {
      for (const key of OPTIONS) {
        if (typeof o.opts[key] === "boolean") s.opts[key] = o.opts[key];
      }
    }
    Object.assign(s, riders(s));
    return s;
  }

  /** The whole construction, in board units, at one position. */
  function compute(s) {
    const Ha = nearest(s.A, s.B, s.C);
    const Hb = nearest(s.B, s.C, s.A);
    const Hc = nearest(s.C, s.A, s.B);
    const h1 = lineIntersection(s.A, Ha, s.B, Hb);
    const h2 = lineIntersection(s.B, Hb, s.C, Hc);
    const h3 = lineIntersection(s.C, Hc, s.A, Ha);
    const H = {
      x: (h1.x + h2.x + h3.x) / 3,
      y: (h1.y + h2.y + h3.y) / 3,
    };

    const circleBN = circleFromDiameter(s.B, s.N);
    const circleCM = circleFromDiameter(s.C, s.M);
    const hits = intersectCirclesX(circleBN, circleCM);
    let P = { x: NaN, y: NaN }, Q = { x: NaN, y: NaN };
    if (hits && hits.length === 2) {
      // Compute(): the crossing with the smaller y is named P.
      if (hits[0].y < hits[1].y) { P = hits[0]; Q = hits[1]; }
      else { P = hits[1]; Q = hits[0]; }
    }

    // Compute() chooses the feet circle by comparing these two distances.
    const circle = dist(s.B, Hc) < dist(s.C, Hb)
      ? circumcircle(s.B, s.C, Hb)
      : circumcircle(s.B, s.C, Hc);

    return {
      A: s.A, B: s.B, C: s.C, M: s.M, N: s.N,
      Ha, Hb, Hc, H, P, Q,
      circleBN, circleCM, circle,
      hits, opts: s.opts,
      lines: [
        { name: "BC", a: s.B, b: s.C },
        { name: "AB", a: s.A, b: s.B },
        { name: "AC", a: s.A, b: s.C },
        { name: "BN", a: s.B, b: s.N },
        { name: "CM", a: s.C, b: s.M },
        { name: "BH_b", a: s.B, b: Hb },
        { name: "CH_c", a: s.C, b: Hc },
        { name: "H_cAB", a: Hc, b: s.B },
        { name: "H_bAC", a: Hb, b: s.C },
        { name: "PQ", a: P, b: Q },
      ],
    };
  }

  /** Exact circle intersections, independent of the applet's branch choice. */
  function exactCircleIntersections(a, b) {
    const dvec = sub(b.c, a.c);
    const d = Math.hypot(dvec.x, dvec.y);
    if (!(d > 1e-9)) return null;
    const t = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
    const h2 = a.r * a.r - t * t;
    if (h2 < 0) return null;
    const base = add(a.c, mul(dvec, t / d));
    const n = { x: -dvec.y / d, y: dvec.x / d };
    const h = Math.sqrt(h2);
    return [add(base, mul(n, h)), add(base, mul(n, -h))];
  }

  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * Independent checks of the page's claims: powers of H in the two diameter
   * circles, the intersecting-chords products, and the distance from H to the
   * exact line PQ, all normalised by the picture's scale.
   */
  function residuals(s) {
    const g = compute(s);
    const powerBN = dot(sub(g.H, s.B), sub(g.H, s.N));
    const powerCM = dot(sub(g.H, s.C), sub(g.H, s.M));
    const chordsB = dist(s.B, g.H) * dist(g.H, g.Hb);
    const chordsC = dist(s.C, g.H) * dist(g.H, g.Hc);
    const hits = exactCircleIntersections(g.circleBN, g.circleCM);
    const scale = Math.max(1, ...[s.A, s.B, s.C, s.M, s.N].map((p) =>
      Math.max(Math.abs(p.x), Math.abs(p.y))));
    return {
      powerBN, powerCM, chordsB, chordsC,
      powerGap: Math.abs(powerBN - powerCM) / (scale * scale),
      chordGap: Math.abs(chordsB - chordsC) / (scale * scale),
      points: hits,
      collinearity: hits ? distanceToLine(g.H, hits[0], hits[1]) / scale : Infinity,
      scale,
    };
  }

  /** Moves: five draggable points, four checkboxes, and a fresh picture. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((option) => ({ type: "option", option, value: !state.opts[option] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, opts: { ...state.opts } };
      if (m.name === "M" || m.name === "N") {
        // UpdateMidPoint projects the dragged rider onto its side, then
        // UpdateM/UpdateN rebuild it from the stored coefficient.
        const a = m.name === "M" ? next.A : next.A;
        const b = m.name === "M" ? next.B : next.C;
        const t = projectParameter(p, a, b);
        if (t === null) return null;
        // RestrictToSegment(false) leaves the coefficient unclamped: riding
        // M or N past an end is a harmless quirk of the Java applet.
        if (m.name === "M") next.tM = t;
        else next.tN = t;
        Object.assign(next, riders(next));
      } else {
        next[m.name] = p;
        // Upgrading A, B or C keeps each rider at its stored fraction.
        Object.assign(next, riders(next));
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.option) || typeof m.value !== "boolean") return null;
      next = { ...state, opts: { ...state.opts, [m.option]: m.value } };
    } else if (m.type === "reset") {
      next = start({ opts: state.opts });
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, PARALLEL_EPS, NEAR_EPS2, HANDLES, OPTIONS, START, T,
    start, compute, residuals, legalMoves, move, result,
    nearest, lineIntersection, exactIntersection, along, projectParameter,
    circleFromDiameter, intersectCirclesX, circumcircle, exactCircleIntersections,
    riders, clampPoint, distanceToLine,
    add, sub, mul, dot, cross, dist, finite, midpoint, sqDist,
  };
})();
