"use strict";

/*
 * Touching Circles and Concurrency, from Alexander Bogomolny's applet
 * TouchingCirclesAndConcurrency (problem by Ionut Onisor, Bucharest, Romania).
 *
 * Let Ha, Hb, Hc be the feet of the altitudes of an acute triangle ABC.
 * For each pair of altitude feet (Hb, Hc), (Hc, Ha), (Ha, Hb), draw a circle
 * through the pair that is internally tangent to the circumcircle of ABC at
 * A', B', C' respectively, choosing the circle on the side where line HbHc
 * separates A and A' (equivalently, for acute triangles, line BC separates A
 * and A'). Then:
 *   1. The lines AA', BB', CC' concur at a point P.
 *   2. The lines HaA', HbB', HcC' concur at a point K on the Euler line of ABC
 *      — in fact, K is the pole of the radical axis of the circumcircle and
 *      the nine-point circle with respect to the circumcircle, and lies on
 *      HaA', HbB', HcC' for either choice of tangent circle.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TouchingCirclesAndConcurrencyCore, so the
 * page loads it with a plain <script> and
 * porting/check-touching-circles-and-concurrency.mjs loads it in Node.
 */
const TouchingCirclesAndConcurrencyCore = (() => {
  // From TouchingCirclesAndConcurrency.getParameterInfo(): "(400 will do)" and "(300 will do)".
  const APPLET = { width: 400, height: 300, margin: 6, touchTol: 1 };
  const EPS = 1e-9;
  const RAD2DEG = 180 / Math.PI;

  // Initial angles on the circumcircle from TouchingCirclesAndConcurrencyCanvas.init().
  const INIT_ANGLES = [0.39269908169872414, 1.8849555921538759, 4.537856055185257];
  // Initial CoefA, CoefB, CoefC from TouchingCirclesAndConcurrencyCanvas constructor.
  const INIT_COEFS = [0.6, 0.3, 0.5];

  const pt = (x, y) => ({ x, y });
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const centroid3 = (a, b, c) => pt((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (p, q, t) => pt(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);

  /** Twice the signed area of triangle (a, b, c). */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** GeoSDoub.FindOrientation: -1, 0, or +1. */
  function orientation(a, b, c) {
    const s = signedArea2(a, b, c);
    if (Math.abs(s) < EPS) return 0;
    return s > 0 ? 1 : -1;
  }

  /** Unsigned angle P-V-Q in degrees, in [0, 180]. */
  function angleDeg(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const vx = q.x - v.x, vy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (nu < EPS || nv < EPS) return NaN;
    return Math.acos(clamp((ux * vx + uy * vy) / (nu * nv), -1, 1)) * RAD2DEG;
  }

  /** GeoSDoub.FindAltitude: foot of perpendicular from p to line qr. */
  function foot(p, q, r) {
    const dx = r.x - q.x, dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    return pt(q.x + dx * t, q.y + dy * t);
  }

  /** GeoSDoub.Intersect: intersection of line(a, b) with line(c, d). */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return pt(a.x + rx * t, a.y + ry * t);
  }

  /** GeoSDoub.FindCircumcenter + GetCircle: circumcircle of (a, b, c). */
  function circumcircle(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < EPS) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    const center = pt(
      (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    );
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    return { center, radius };
  }

  /** Applet's GetCircleThrough(p1, p2, center). */
  function circleThrough(p1, p2, center) {
    return { center: pt(center.x, center.y), radius: (distance(center, p1) + distance(center, p2)) / 2 };
  }

  /**
   * Applet's GetLine(p1, p2, mid): perpendicular bisector of p1-p2,
   * anchored at mid with direction vector of length 200.
   */
  function perpBisectorLine(p1, p2, mid) {
    const d = distance(p1, p2);
    if (d < EPS) return null;
    const scale = 200 / d;
    return {
      a: mid,
      b: pt(mid.x + (p1.y - p2.y) * scale, mid.y - (p1.x - p2.x) * scale),
    };
  }

  /** Project point p onto line {a, b}, returning parameter t in a + t*(b - a). */
  function projectParam(line, p) {
    const dx = line.b.x - line.a.x;
    const dy = line.b.y - line.a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return 0;
    return ((p.x - line.a.x) * dx + (p.y - line.a.y) * dy) / len2;
  }

  /** Applet's Prorate(p1, p2, d): point at signed distance d from p1 toward p2. */
  function prorate(p1, p2, d) {
    const dist = distance(p1, p2);
    if (dist < EPS) return null;
    const s = d / dist;
    return pt(p1.x + s * (p2.x - p1.x), p1.y + s * (p2.y - p1.y));
  }

  /**
   * Applet's CheckCircleTouching(c1, c2, p3, p4, p5).
   * Returns the tangency point when c1 and c2 are internally tangent within
   * APPLET.touchTol (1 unit) and line(p3, p4) separates p5 and the tangency
   * point; otherwise returns null.
   */
  function checkCircleTouching(c1, c2, p3, p4, p5) {
    const r1 = c1.radius;
    const r2 = c2.radius;
    const pt1 = prorate(c1.center, c2.center, r1 * (r1 < r2 ? -1 : 1));
    const pt2 = prorate(c2.center, c1.center, r2 * (r2 < r1 ? -1 : 1));
    if (!pt1 || !pt2) return null;
    if (distance(pt1, pt2) >= APPLET.touchTol) return null;
    const m = midpoint(pt1, pt2);
    const oRef = orientation(p3, p4, p5);
    const oM = orientation(p3, p4, m);
    if (oRef === 0 || oM === 0 || oRef === oM) return null;
    return m;
  }

  /**
   * Analytical solver: find all circles passing through (p1, p2) that are
   * tangent to `outerCircle`. Returns an array of 0, 1, or 2 solutions:
   * { center, radius, tangencyPoint, coef, internal }.
   */
  function findTangentCircles(p1, p2, outerCircle) {
    const mid = midpoint(p1, p2);
    const line = perpBisectorLine(p1, p2, mid);
    if (!line || !outerCircle) return [];
    const O = outerCircle.center;
    const R = outerCircle.radius;
    const d = distance(p1, p2) / 2;
    const ux = (line.b.x - line.a.x) / 200;
    const uy = (line.b.y - line.a.y) / 200;
    const vx = mid.x - O.x;
    const vy = mid.y - O.y;

    const c0 = vx * vx + vy * vy - R * R - d * d;
    const c1 = 2 * (vx * ux + vy * uy);
    const qa = c1 * c1 - 4 * R * R;
    const qb = 2 * c0 * c1;
    const qc = c0 * c0 - 4 * R * R * d * d;

    const roots = [];
    if (Math.abs(qa) < EPS) {
      if (Math.abs(qb) > EPS) roots.push(-qc / qb);
    } else {
      const disc = qb * qb - 4 * qa * qc;
      if (disc < -1e-6) return [];
      const s = Math.sqrt(Math.max(0, disc));
      roots.push((-qb - s) / (2 * qa));
      if (s > EPS) roots.push((-qb + s) / (2 * qa));
    }

    const out = [];
    for (const t of roots) {
      const center = pt(mid.x + t * ux, mid.y + t * uy);
      const radius = Math.hypot(t, d);
      const dOC = distance(O, center);
      if (dOC < EPS) continue;
      const internal = (c0 + c1 * t) <= 0;
      const dir = internal ? (R >= radius ? 1 : -1) : 1;
      const tangencyPoint = pt(
        O.x + (dir * R * (center.x - O.x)) / dOC,
        O.y + (dir * R * (center.y - O.y)) / dOC
      );
      out.push({
        center,
        radius,
        tangencyPoint,
        coef: t / 200,
        internal,
      });
    }
    return out;
  }

  /** Pick the tangent circle whose tangency point is separated from `ref` by line(q1, q2). */
  function pickOppositeTangent(solutions, q1, q2, ref) {
    const oRef = orientation(q1, q2, ref);
    if (oRef === 0) return null;
    for (const sol of solutions) {
      if (!sol.internal) continue;
      if (orientation(q1, q2, sol.tangencyPoint) === -oRef) return sol;
    }
    return null;
  }

  /** Applet's average of three pairwise intersections of three lines. */
  function tripleIntersection(a1, a2, b1, b2, c1, c2) {
    const p1 = lineIntersection(a1, a2, b1, b2);
    const p2 = lineIntersection(b1, b2, c1, c2);
    const p3 = lineIntersection(c1, c2, a1, a2);
    if (!p1 || !p2 || !p3) return null;
    const point = centroid3(p1, p2, p3);
    const spread = Math.max(distance(p1, p2), distance(p2, p3), distance(p3, p1));
    return { point, spread };
  }

  /** Starting position, matching TouchingCirclesAndConcurrencyCanvas.init(). */
  function start() {
    const cx = APPLET.width / 2;
    const cy = Math.floor((APPLET.height * 11) / 20);
    const r = Math.min(APPLET.width, APPLET.height) / 2.7;
    const V = INIT_ANGLES.map((ang) => pt(cx + r * Math.cos(ang), cy + r * Math.sin(ang)));
    return {
      V,
      coefs: INIT_COEFS.slice(),
      showNames: true,
      showPremises: false,
      showExtra: false,
    };
  }

  /** Move vertex A (0), B (1), or C (2) to p (clamped inside the board). */
  function withVertex(state, name, p) {
    const idx = typeof name === "number" ? name : "ABC".indexOf(name);
    if (idx < 0 || idx > 2) return state;
    const m = APPLET.margin;
    const nextV = state.V.map((v, i) =>
      i === idx ? pt(clamp(p.x, m, APPLET.width - m), clamp(p.y, m, APPLET.height - m)) : pt(v.x, v.y)
    );
    return { ...state, V: nextV, coefs: state.coefs.slice() };
  }

  /** Move circle center Oa (0), Ob (1), or Oc (2) along its perpendicular bisector. */
  function withCenter(state, idx, p) {
    if (idx < 0 || idx > 2) return state;
    const g = compute(state);
    if (!g.valid) return state;
    const line = g.bisectors[idx];
    if (!line) return state;
    const t = clamp(projectParam(line, p), -3, 3);
    const coefs = state.coefs.slice();
    coefs[idx] = t;
    return { ...state, V: state.V.map((v) => pt(v.x, v.y)), coefs };
  }

  /** Toggle one of showNames, showPremises, showExtra. */
  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showPremises" && flag !== "showExtra") return state;
    return { ...state, V: state.V.map((v) => pt(v.x, v.y)), coefs: state.coefs.slice(), [flag]: Boolean(value) };
  }

  /** Move Oa, Ob, Oc to their exact opposite-side tangent circle positions (if they exist). */
  function snapTangent(state) {
    const g = compute(state);
    if (!g.valid || !g.targets) return state;
    const coefs = state.coefs.slice();
    for (let i = 0; i < 3; i++) {
      if (g.targets[i]) coefs[i] = g.targets[i].coef;
    }
    return { ...state, V: state.V.map((v) => pt(v.x, v.y)), coefs };
  }

  /** Compute every geometric object from `state`, mirroring Compute(). */
  function compute(state) {
    const [A, B, C] = state.V;
    const area2 = Math.abs(signedArea2(A, B, C));
    if (area2 < 1e-3) {
      return { valid: false, A, B, C };
    }

    const alpha = angleDeg(A, B, C);
    const beta = angleDeg(B, C, A);
    const gamma = angleDeg(C, A, B);
    const isAcute = alpha < 90 - 1e-5 && beta < 90 - 1e-5 && gamma < 90 - 1e-5;

    const Ha = foot(A, B, C);
    const Hb = foot(B, C, A);
    const Hc = foot(C, A, B);
    if (!Ha || !Hb || !Hc) return { valid: false, A, B, C };

    const Ma = midpoint(Hb, Hc);
    const Mb = midpoint(Hc, Ha);
    const Mc = midpoint(Ha, Hb);

    const OA = perpBisectorLine(Hb, Hc, Ma);
    const OB = perpBisectorLine(Hc, Ha, Mb);
    const OC = perpBisectorLine(Ha, Hb, Mc);

    const circle = circumcircle(A, B, C);
    if (!circle) return { valid: false, A, B, C };

    const Oa = OA ? lerp(OA.a, OA.b, state.coefs[0]) : Ma;
    const Ob = OB ? lerp(OB.a, OB.b, state.coefs[1]) : Mb;
    const Oc = OC ? lerp(OC.a, OC.b, state.coefs[2]) : Mc;

    const circleA = OA ? circleThrough(Hb, Hc, Oa) : null;
    const circleB = OB ? circleThrough(Hc, Ha, Ob) : null;
    const circleC = OC ? circleThrough(Ha, Hb, Oc) : null;
    const circleN = circumcircle(Ha, Hb, Hc);

    const Ap = circleA ? checkCircleTouching(circle, circleA, B, C, A) : null;
    const Bp = circleB ? checkCircleTouching(circle, circleB, C, A, B) : null;
    const Cp = circleC ? checkCircleTouching(circle, circleC, A, B, C) : null;

    const allTouching = Boolean(Ap && Bp && Cp);
    const finished = Boolean(allTouching && !state.showPremises);
    const effectiveShowExtra = Boolean(finished && state.showExtra);

    let P = null, pSpread = null;
    let K = null, kSpread = null;
    if (finished) {
      const pRes = tripleIntersection(A, Ap, B, Bp, C, Cp);
      if (pRes) { P = pRes.point; pSpread = pRes.spread; }
      const kRes = tripleIntersection(Ha, Ap, Hb, Bp, Hc, Cp);
      if (kRes) { K = kRes.point; kSpread = kRes.spread; }
    }

    const G = centroid3(A, B, C);
    const hRes = tripleIntersection(A, Ha, B, Hb, C, Hc);
    const H = hRes ? hRes.point : null;

    // Exact tangent targets (used by Snap circles and verification).
    const solA = OA ? findTangentCircles(Hb, Hc, circle) : [];
    const solB = OB ? findTangentCircles(Hc, Ha, circle) : [];
    const solC = OC ? findTangentCircles(Ha, Hb, circle) : [];
    const targets = [
      pickOppositeTangent(solA, B, C, A),
      pickOppositeTangent(solB, C, A, B),
      pickOppositeTangent(solC, A, B, C),
    ];

    return {
      valid: true,
      A, B, C,
      angles: { alpha, beta, gamma },
      isAcute,
      Ha, Hb, Hc,
      Ma, Mb, Mc,
      bisectors: [OA, OB, OC],
      centers: [Oa, Ob, Oc],
      circle,
      circles: [circleA, circleB, circleC],
      circleN,
      Ap, Bp, Cp,
      touchCount: (Ap ? 1 : 0) + (Bp ? 1 : 0) + (Cp ? 1 : 0),
      allTouching,
      finished,
      effectiveShowExtra,
      P, pSpread,
      K, kSpread,
      G, H,
      targets,
      solutions: [solA, solB, solC],
    };
  }

  return {
    APPLET,
    INIT_ANGLES,
    INIT_COEFS,
    start,
    withVertex,
    withCenter,
    withFlag,
    snapTangent,
    compute,
    findTangentCircles,
    checkCircleTouching,
    orientation,
    distance,
    foot,
    lineIntersection,
    circumcircle,
  };
})();
