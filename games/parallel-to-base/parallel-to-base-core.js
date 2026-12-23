"use strict";

/*
 * Two Circles on Angle Bisector — the geometry behind Alexander Bogomolny's
 * Java applet ParallelToBase (cut-the-knot.org/Curriculum/Geometry/ParallelToBase.shtml).
 *
 * Triangle ABC has incircle (I). A second circle (P) touches the sides AB and
 * AC, so its centre P lies on the bisector of angle A. Through B and C pass two
 * more circles: Circle is tangent to the incircle internally, and Ecircle is
 * tangent to (P) externally. Alexander Bogomolny's page states J. M. Unger's
 * theorem: those two circles are one and the same exactly when one of the two
 * internal tangents of (I) and (P) is parallel to BC.
 *
 * The code is the geometry only: no document, no window, no storage, one
 * global. Positions are plain data so the page and the tutor can share them.
 * The formulas follow the applet's bytecode: GeoSDoub.FindIncenter/NearestPoint/
 * ReflectPointInLine, CTKGeometryPlus.Perp/Prorate and the two GetMongrel...
 * methods, including their 0.5 unit side-choice test. Geometrically the two
 * constructions are the two solutions of R - k = (h^2 - u^2)/(2r) for internal
 * tangency to (I) and d*k + r*R = (uP^2 + d^2 - h^2 - rP^2)/2 for external
 * tangency to (P), with R^2 = h^2 + k^2; the check script solves those
 * equations independently and compares.
 */

const ParallelToBaseCore = (() => {
  // The applet's getParameterInfo calls 560 by 500 on its live page (400 by 250
  // "seems optimal"). The board here uses the live page's proportions.
  const WIDTH = 560;
  const HEIGHT = 500;
  const MIN_X = 2;                    // PointIsEligible keeps points off the edge
  const MIN_BOTTOM = 2;
  const EDGE = 1e-6;
  const START_ANGLE = -1.1780972450961724; // -3*pi/8 in Reset()
  const START_COEF = 0.3;
  const HIT = 0.1;                    // applet's "GotIt" radius comparison
  const SIDE_TEST = 0.5;              // the two Prorate side-choice tests
  const PARALLEL_EPS = 1;             // GeoSDoub.Intersect's parallel cut-off

  const HANDLES = ["A", "B", "C", "P"];
  const OPTIONS = ["showNames", "showHint"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqdist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - MIN_X - EDGE, Math.max(MIN_X + EDGE, p.x)),
      y: Math.min(HEIGHT - MIN_BOTTOM - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /* ------------------------------------------------- the applet's primitives */

  /** GeoSDoub.NearestPoint(p, a, b): the foot of p on line ab. */
  function foot(p, a, b) {
    if (sqdist(a, p) < HIT) return { x: p.x, y: p.y };
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return { x: NaN, y: NaN };
    const t = dot(d, sub(p, a)) / len2;
    return add(a, mul(d, t));
  }

  /** Perpendicular distance from p to the line ab. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** GeoSDoub.Intersect: NaN when |determinant| < 1, as in the applet. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.ReflectPointInLine(p, a, b), independent of orientation. */
  function reflect(p, a, b) {
    const f = foot(p, a, b);
    if (!finite(f)) return { x: NaN, y: NaN };
    return { x: 2 * f.x - p.x, y: 2 * f.y - p.y };
  }

  /** CTKGeometryPlus.Prorate(p, q, k): p plus k units toward q. */
  function prorate(p, q, k) {
    const d = dist(p, q);
    if (d < HIT) return { x: p.x, y: p.y };
    const t = k / d;
    return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) };
  }

  /** CTKGeometryPlus.Perp(b, c, at) as a unit vector in its own orientation. */
  function perpUnit(b, c, at) {
    const v = { x: at.x + (b.y - c.y) * 10, y: at.y - (b.x - c.x) * 10 };
    const d = dist(at, v);
    if (!d) return { x: 0, y: 0 };
    return { x: (v.x - at.x) / d, y: (v.y - at.y) / d };
  }

  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.FindIncenter(B, C, A), the intersection of two angle bisectors. */
  function incenter(A, B, C) {
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const sum = a + b + c;
    if (!Number.isFinite(sum) || sum === 0) return { x: NaN, y: NaN };
    // The barycentric formula is the same point as FindIncenter's
    // Rotate(angle/2) / Intersect construction; the check tests that equality.
    return {
      x: (a * A.x + b * B.x + c * C.x) / sum,
      y: (a * A.y + b * B.y + c * C.y) / sum,
    };
  }

  /** Both circles the applet computes are through B and C: R^2 = h^2 + k^2. */
  function alongPerp(M, unit, k) {
    return { x: M.x + unit.x * k, y: M.y + unit.y * k };
  }

  /** The applet's QuadraticEquation.Solve2(a, b, c): a*x^2 + 2*b*x + c = 0. */
  function solve2(a, b, c) {
    if (Math.abs(a) < 0.01) return null;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    return [(-b + s) / a, (-b - s) / a];
  }

  /** Circle through B, C internally tangent to (I) — GetMongrelCircle(). */
  function mongrelCircle(B, C, M, L, radius, I) {
    const h = dist(B, M);
    const h2 = h * h;
    const u2 = sqdist(M, L);
    const s = (u2 - h2) / (2 * radius);
    if (!Number.isFinite(s) || Math.abs(s) < 1e-12) return null;
    const R = -(h2 + s * s) / (2 * s);
    const k = R + s;
    if (!(R > 0)) return null;
    let O = alongPerp(M, perpUnit(B, C, M), k);
    let T = prorate(I, O, R);
    const other = prorate(I, O, -radius);
    if (dist(T, other) > SIDE_TEST) {
      O = reflect(O, B, C);
      T = prorate(I, O, R);
    }
    return { center: O, radius: R, tangent: T };
  }

  /** Circle through B, C externally tangent to (P) — GetMongrelestCircle(). */
  function mongrelestCircle(B, C, M, up, BC) {
    const pFoot = foot(up.center, BC.a, BC.b);
    const d = dist(pFoot, up.center);
    const h = dist(B, M), h2 = h * h;
    const r = up.radius, r2 = r * r;
    const u2 = sqdist(M, pFoot);
    if (!Number.isFinite(d) || d === 0 || !Number.isFinite(r)) return null;
    const alpha = r / d;
    const beta = (r2 - u2 - d * d + h2) / (2 * d);
    const roots = solve2(alpha * alpha - 1, alpha * beta, beta * beta + h2);
    if (!roots) return null;
    const R = roots[0] > 0 ? roots[0] : (roots[1] > 0 ? roots[1] : null);
    if (R === null) return null;
    const k = -alpha * R - beta;
    let O = alongPerp(M, perpUnit(B, C, M), k);
    let S = prorate(up.center, O, R);
    const touch = prorate(up.center, O, r);
    if (dist(S, touch) > SIDE_TEST) {
      O = reflect(O, B, C);
      S = prorate(up.center, O, R);
    }
    return { center: O, radius: R, tangent: S };
  }

  /** GeoSDoub.Intersect(DoubLine, DoubCircle), then Other(points, reference). */
  function otherOnCircle(line, circle, reference) {
    const d = sub(line.b, line.a);
    const f = sub(line.a, circle.center);
    const A = dot(d, d), B = 2 * dot(f, d);
    const C = dot(f, f) - circle.radius * circle.radius;
    if (!A || !Number.isFinite(A)) return { x: NaN, y: NaN };
    const disc = B * B - 4 * A * C;
    if (disc < 0) return { x: NaN, y: NaN };
    const s = Math.sqrt(disc);
    const points = [
      { x: line.a.x + ((-B + s) / (2 * A)) * d.x, y: line.a.y + ((-B + s) / (2 * A)) * d.y },
      { x: line.a.x + ((-B - s) / (2 * A)) * d.x, y: line.a.y + ((-B - s) / (2 * A)) * d.y },
    ];
    // Other(): pick points[0] when it is more than one unit from the reference,
    // otherwise the second point (which is usually the second crossing).
    return dist(points[0], reference) >= 1 ? points[0] : points[1];
  }

  /** GetTangent(D, E): the tangent to the incircle along the chord DE. */
  function incircleTangent(I, radius, p, q) {
    const base = foot(I, p, q);
    const touch = prorate(I, base, radius);
    const u = perpUnit(I, touch, touch);
    return { a: touch, b: { x: touch.x + u.x * 10, y: touch.y + u.y * 10 } };
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    // The applet's unit is `Math.min(w, h) / 3` in integer arithmetic.
    const unit = Math.floor(Math.min(o.width || WIDTH, o.height || HEIGHT) / 3);
    const cx = Math.floor((o.width || WIDTH) / 2);
    const cy = Math.floor((o.height || HEIGHT) / 2);
    const initial = {
      A: {
        x: cx + Math.cos(START_ANGLE) * 1.3 * unit,
        y: cy + Math.sin(START_ANGLE) * 1.3 * unit,
      },
      B: { x: cx - unit, y: Math.floor((4 * cy) / 3) },
    };
    initial.C = { x: cx + unit, y: initial.B.y };
    const s = {
      A: clampPoint(initial.A),
      B: clampPoint(initial.B),
      C: clampPoint(initial.C),
      P: { x: 0, y: 0 },
      coef: START_COEF,
      showNames: !!o.showNames,
      showHint: !!o.showHint,
      explored: false,
      moves: 0,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    const g = construct(s, { onlyBase: true });
    s.P = along(g.I, s.A, Number.isFinite(o.coef) ? o.coef : START_COEF);
    s.coef = Number.isFinite(o.coef) ? o.coef : START_COEF;
    return s;
  }

  /** Recompute the triangle's circles, keeping P's parameter on the bisector. */
  function construct(s, opts) {
    const onlyBase = !!(opts && opts.onlyBase);
    const I = incenter(s.B, s.C, s.A);
    const rI = (distanceToLine(I, s.B, s.C) +
                distanceToLine(I, s.C, s.A) +
                distanceToLine(I, s.A, s.B)) / 3;
    const incircle = { center: I, radius: rI };
    const bisector = { a: I, b: s.A };
    const upRadius = (distanceToLine(s.P, s.C, s.A) +
                      distanceToLine(s.P, s.A, s.B)) / 2;
    const up = { center: { x: s.P.x, y: s.P.y }, radius: upRadius };
    const M = midpoint(s.B, s.C);
    const BC = { a: s.B, b: s.C };
    // Compute() only refreshes L when B and A are at least one board unit
    // apart; otherwise the applet keeps the previous foot. Positions here are
    // recomputed from scratch, so the foot is always current.
    const L = foot(I, s.B, s.C);
    if (onlyBase) return { I, incircle, bisector, up, M, L, BC };

    const Circle = mongrelCircle(s.B, s.C, M, L, rI, I);
    const Ecircle = mongrelestCircle(s.B, s.C, M, up, BC);
    const gotIt = !!(Circle && Ecircle &&
      Math.abs(Circle.radius - Ecircle.radius) < HIT);

    const lineAB = { a: s.B, b: s.A };
    const lineAC = { a: s.C, b: s.A };
    const D = Circle ? otherOnCircle(lineAC, Circle, s.C) : { x: NaN, y: NaN };
    const E = Circle ? otherOnCircle(lineAB, Circle, s.B) : { x: NaN, y: NaN };
    const F = reflect(D, I, s.A);
    const G = reflect(E, I, s.A);
    const tangents = Circle
      ? [incircleTangent(I, rI, D, E), incircleTangent(I, rI, F, G)]
      : [null, null];
    return {
      I, incircle, bisector, up, M, L, BC, P: s.P,
      Circle, Ecircle, gotIt, D, E, F, G, tangents,
      T: Circle ? Circle.tangent : null, S: Ecircle ? Ecircle.tangent : null,
      chord: { a: E, b: D }, mirrorChord: { a: G, b: F },
      lineAB, lineAC,
    };
  }

  /** P = t*I + (1-t)*A, or its projection back onto that line after a drag. */
  function along(I, A, t) {
    return { x: t * I.x + (1 - t) * A.x, y: t * I.y + (1 - t) * A.y };
  }

  function projectCoef(p, I, A) {
    const d = sub(I, A);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    return -dot(d, sub(A, p)) / len2;
  }

  /* ------------------------------ independent measurements of the page's text */

  /** The two internal tangents of circles c1 and c2, or [] when they overlap. */
  function internalTangents(c1, c2) {
    const delta = sub(c2.center, c1.center);
    const d = Math.hypot(delta.x, delta.y);
    const sum = c1.radius + c2.radius;
    if (!d || sum > d) return [];
    const n = { x: delta.x / d, y: delta.y / d };
    const m = { x: -n.y, y: n.x };
    const c = sum / d;
    const h = Math.sqrt(Math.max(0, 1 - c * c));
    return [1, -1].map((sign) => {
      const w = { x: n.x * c + m.x * h * sign, y: n.y * c + m.y * h * sign };
      return {
        a: add(c1.center, mul(w, c1.radius)),
        b: sub(c2.center, mul(w, c2.radius)),
        normal: w,
      };
    });
  }

  const normalized = (v) => {
    const len = Math.hypot(v.x, v.y);
    return len ? { x: v.x / len, y: v.y / len } : { x: NaN, y: NaN };
  };

  /** Is line pq parallel to line rs, up to the given relative tolerance? */
  function parallel(p, q, r, s, eps) {
    const u = normalized(sub(q, p)), v = normalized(sub(s, r));
    const scale = Math.max(1, dist(p, q), dist(r, s));
    return Math.abs(cross(u, v)) * scale < (eps === undefined ? HIT : eps);
  }

  /** Reflect the direction of BC in the bisector of A: "antiparallel". */
  function antiparallelDirection(s, g) {
    const u = normalized(sub(s.A, g.I));
    const v = normalized(sub(s.C, s.B));
    if (!finite(u)) return { x: NaN, y: NaN };
    const dotUV = dot(u, v);
    return normalized({ x: 2 * dotUV * u.x - v.x, y: 2 * dotUV * u.y - v.y });
  }

  /** How close the two computed circles are, in radii and centres. */
  function circleGap(g) {
    if (!g.Circle || !g.Ecircle) return null;
    return {
      radius: Math.abs(g.Circle.radius - g.Ecircle.radius),
      center: dist(g.Circle.center, g.Ecircle.center),
    };
  }

  /**
   * Independently solve the two tangency equations for a circle through B and
   * C. Used by the logic test as a second transcription of the applet's two
   * GetMongrel... methods. `kind` is "incircle" (internal) or "up" (external).
   */
  function solveTangentCircle(s, g, kind) {
    const M = g.M;
    const B = s.B, C = s.C;
    const h = dist(B, M), h2 = h * h;
    const u = perpUnit(B, C, M);
    if (kind === "incircle") {
      const r = g.incircle.radius;
      const f = foot(g.I, B, C);
      const u2 = sqdist(M, f);
      const c = (h2 - u2) / (2 * r);
      if (!(r > 0) || !c) return null;
      const R = (c + h2 / c) / 2;
      const k = R - c;
      // The applet's side test always reflects the first guess across BC.
      return { center: reflect(alongPerp(M, u, k), B, C), radius: R };
    }
    const r = g.up.radius;
    const f = foot(g.up.center, B, C);
    const d = dist(f, g.up.center);
    const u2 = sqdist(M, f);
    if (!(d > 0) || !(r > 0)) return null;
    const c = (u2 + d * d - h2 - r * r) / (2 * d);
    // d*k + r*R = d*c and R^2 = h^2 + k^2, so
    // (d^2 - r^2) R^2 + 2*c*d*r*R - d^2*(c^2 + h^2) = 0.
    const roots = solve2(d * d - r * r, c * d * r, -d * d * (c * c + h2));
    if (!roots) return null;
    const R = roots.find((x) => x > 0);
    if (R === undefined) return null;
    const k = c - (r * R) / d;
    return { center: reflect(alongPerp(M, u, k), B, C), radius: R };
  }

  /* ------------------------------------------------------------ game moves */

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /**
   * Move one handle, flip one option, or reset. Moving A, B or C rebuilds the
   * incircle and bisector and carries P to the same parameter on the new line
   * (GetUpcircle(null) in the applet); moving P updates that parameter.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
      const base = construct(next, { onlyBase: true });
      if (m.name === "P") {
        const t = projectCoef(p, base.I, next.A);
        if (t === null) return null;
        next.coef = t;
        next.P = along(base.I, next.A, t);
      } else {
        next.P = along(base.I, next.A, next.coef);
      }
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.name)) return null;
      next = { ...state, [m.name]: !state[m.name] };
    } else if (m.type === "reset") {
      const fresh = start();
      next = { ...fresh, showNames: state.showNames, showHint: state.showHint };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss: the first change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MIN_X, MIN_BOTTOM, EDGE, START_ANGLE, START_COEF,
    HIT, SIDE_TEST, PARALLEL_EPS, HANDLES, OPTIONS,
    add, sub, mul, dot, cross, dist, sqdist, finite, clampPoint, midpoint,
    foot, distanceToLine, intersect, reflect, prorate, perpUnit, along,
    projectCoef, incenter, solve2, alongPerp, otherOnCircle, incircleTangent,
    start, construct, mongrelCircle, mongrelestCircle,
    internalTangents, normalized, parallel, antiparallelDirection, circleGap,
    solveTangentCircle, legalMoves, move, result,
  };
})();
