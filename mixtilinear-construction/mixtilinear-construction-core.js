"use strict";

/*
 * Mixtilinear Construction — the geometry of Bogomolny's applet
 * MixtilinearConstruction.
 *
 * Drag the corners of a triangle. The small circle in angle A touches AB, AC
 * and the circumcircle. Through the incenter I draw the line perpendicular to
 * AI; it hits AB at D and AC at E. Perpendiculars to the sides at D and E meet
 * at K, the centre of that small circle. The applet's own page claims that
 * r = r_A cos²(alpha/2), where r is the inradius and r_A the small circle's
 * radius; its linked explanation page claims AD = AE = bc/p and DE perpendicular
 * to AI through I (there stated for vertex B as BE = BF = ac/p).
 *
 * The one idea the code relies on is that line intersections, projections and
 * the two circle centres are enough: everything in the picture follows from
 * GeoSDoub's angle-bisector incenter, perpendicular-bisector circumcenter and
 * the applet's own PerpAt / CommonPoint steps. The check script transcribes
 * that bytecode a second time and compares every point over hundreds of
 * triangles and several degenerate ones.
 *
 * No document, no window, no storage: one global, plain-data positions, and
 * functions that never change the object they are given.
 */
const MixtilinearConstructionCore = (() => {
  const EPS = 1e-10;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const mid = (p, q) => scale(add(p, q), 0.5);

  /**
   * GeoSDoub.Intersect(P,Q,R,S). The applet returns a point with NaN
   * coordinates when the determinant is below 1, so near-parallel guides
   * vanish rather than blow up; that quirk is kept here.
   */
  function intersection(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const den = a1 * b2 - b1 * a2;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - a1 * c2) / den };
  }

  /** GeoSDoub.NearestPoint(P,A,B): the foot on the infinite line AB. */
  function foot(p, a, b) {
    if (sqDist(p, a) < 0.1) return { ...p };
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.Dist(P,A,B): distance to the infinite line AB. */
  function distToLine(p, a, b) {
    if (sqDist(p, a) < 0.1) return 0;
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return Math.hypot(a.x - p.x + dx * t, a.y - p.y + dy * t);
  }

  /** GeoSDoub.ComputeAngle(P,Q,R), the angle at the first point P. */
  function angle(p, q, r) {
    const cos = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) /
      (2 * dist(p, q) * dist(p, r));
    return Math.acos(cos);
  }

  /** GeoSDoub.FindOrientation(P,Q,R): +1 left of PQ, -1 right. */
  function orientation(p, q, r) {
    const s = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(P,Q,angle,sign): rotate Q about P. */
  function rotate(p, q, a, sign) {
    const cs = Math.cos(a), sn = Math.sin(a);
    return {
      x: p.x + cs * (q.x - p.x) - sign * sn * (q.y - p.y),
      y: p.y + sign * sn * (q.x - p.x) + cs * (q.y - p.y),
    };
  }

  /** GeoSDoub.FindIncenter, using two angle bisectors. */
  function findIncenter(A, B, C) {
    const a = angle(A, B, C) / 2;
    const b = angle(B, C, A) / 2;
    const sign = orientation(A, B, C);
    return intersection(A, rotate(A, B, a, sign), B, rotate(B, C, b, sign));
  }

  /** GeoSDoub.FindCircumcenter, using two perpendicular bisectors. */
  function findCircumcenter(A, B, C) {
    const mAB = mid(A, B), mBC = mid(B, C);
    const pAB = { x: mAB.x + B.y - A.y, y: mAB.y - (B.x - A.x) };
    const pBC = { x: mBC.x + C.y - B.y, y: mBC.y - (C.x - B.x) };
    return intersection(mAB, pAB, mBC, pBC);
  }

  /** The applet's GetIncircle: incenter, radius averaged over the three sides. */
  function incircle(A, B, C) {
    const center = findIncenter(A, B, C);
    const r = (distToLine(center, A, B) + distToLine(center, B, C) +
      distToLine(center, C, A)) / 3;
    return { center, radius: r };
  }

  /** The applet's GetCircumcircle: radius averaged over the three vertices. */
  function circumcircle(A, B, C) {
    const center = findCircumcenter(A, B, C);
    const r = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
    return { center, radius: r };
  }

  /** MixtilinearConstructionCanvas.PerpAt(P,Q): through P, perpendicular to PQ. */
  function perpAt(p, q) {
    return {
      x: p.x - (q.y - p.y) * 10,
      y: p.y + (q.x - p.x) * 10,
    };
  }

  /**
   * MixtilinearConstructionCanvas.CommonPoint(Circle, CircleA): walk one
   * radius from the second centre toward the first centre. For an internally
   * tangent circle that is exactly the shared tangency point.
   */
  function commonPoint(c1, c2) {
    const dx = c2.center.x - c1.center.x, dy = c2.center.y - c1.center.y;
    const factor = Math.hypot(dx, dy) / c2.radius;
    return { x: c2.center.x + dx / factor, y: c2.center.y + dy / factor };
  }

  /** The position a new illustration starts from; 500x400 in the applet. */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return {
        A: { ...o.points.A }, B: { ...o.points.B }, C: { ...o.points.C },
        showNames: o.showNames !== false, hint1: !!o.hint1, hint2: !!o.hint2,
      };
    }
    const width = o.width === undefined ? 500 : o.width;
    const height = o.height === undefined ? 400 : o.height;
    const u = Math.min(width, height) / 10;
    return {
      A: { x: width / 3, y: u / 2 },
      B: { x: width / 4, y: height - 1.2 * u },
      C: { x: (4 * width) / 5, y: height - 2 * u },
      showNames: o.showNames !== false, hint1: !!o.hint1, hint2: !!o.hint2,
    };
  }

  /** Move one corner of the triangle; the applet has no other handles. */
  function move(state, m) {
    if (!m || !["A", "B", "C"].includes(m.point)) return null;
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
    return { ...state, [m.point]: { x: m.x, y: m.y } };
  }

  /**
   * Everything the drawing needs. This is the applet's Compute(), verbatim
   * in its choice and order of constructions, with extra checkable quantities
   * (side lengths, the claimed radius formula) alongside it.
   */
  function figure(state) {
    const { A, B, C } = state;
    const circle = circumcircle(A, B, C);          // (O), the circumcircle
    const inc = incircle(A, B, C);                 // (I), the incircle
    const I = inc.center, O = circle.center;

    // In the applet a DoubCircle extends DoubPoint: its x/y are its centre.
    const throughI = perpAt(I, A);                 // perpendicular to AI at I
    const D = intersection(I, throughI, A, B);     // touch point on AB
    const E = intersection(I, throughI, A, C);     // touch point on AC
    const throughD = perpAt(D, A);                 // perpendicular to AB at D
    const throughE = perpAt(E, A);                 // perpendicular to AC at E
    const K = intersection(D, throughD, E, throughE);
    const mixtilinear = { center: K, radius: dist(K, D) };

    const F = foot(I, A, B);                       // incircle touch on AB
    const G = foot(I, A, C);                       // incircle touch on AC
    const Ap = commonPoint(circle, mixtilinear);   // shared point of (O) and (K)
    const M = foot(O, A, C);                       // foot of O on AC
    const X = foot(O, K, E);                       // foot of O on KE

    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const p = (a + b + c) / 2;
    const alpha = angle(A, B, C);
    const r = distToLine(I, A, B);
    const rA = mixtilinear.radius;
    const valid = finite(I) && finite(O) && finite(D) && finite(E) && finite(K) &&
      finite(Ap) && finite(M) && finite(X) &&
      Number.isFinite(r) && Number.isFinite(rA) && r > EPS && rA > EPS &&
      Number.isFinite(circle.radius) && Number.isFinite(alpha);

    return {
      A, B, C, circumcircle: circle, incircle: inc, mixtilinear,
      I, O, D, E, K, F, G, Ap, M, X,
      throughI, throughD, throughE,
      a, b, c, p, alpha, r, rA, valid,
      // The page's formula, and the linked page's two claims, as numbers.
      radiusRatio: r / rA,
      cos2: Math.cos(alpha / 2) ** 2,
      touchAB: dist(A, D), touchAC: dist(A, E),
      expectedTouch: (b * c) / p,
    };
  }

  /** This is an illustration: no configuration wins or loses, and none ends it. */
  function result(state) {
    return null;
  }

  /** Plain-data position for the player's record and the tutor. */
  function position(state) {
    return {
      A: { ...state.A }, B: { ...state.B }, C: { ...state.C },
      showNames: !!state.showNames, hint1: !!state.hint1, hint2: !!state.hint2,
    };
  }

  return {
    start, move, figure, position, result,
    add, sub, scale, dot, cross, dist, sqDist, mid, finite,
    intersection, foot, distToLine, angle, orientation, rotate,
    findIncenter, findCircumcenter, incircle, circumcircle, perpAt, commonPoint,
  };
})();
