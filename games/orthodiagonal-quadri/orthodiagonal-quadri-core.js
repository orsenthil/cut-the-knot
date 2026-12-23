"use strict";

/*
 * Orthodiagonal Quadri: Alexander Bogomolny's illustration of a problem from
 * Andreescu and Gelca. ABCD is a quadrilateral whose diagonals AC and BD meet
 * at right angles at P. X, Y, Z, W are the feet of the perpendiculars from P
 * to the four sides; doubling them about P gives the reflections of P in the
 * sides. The claim is that those four points lie on one circle.
 *
 * This is the geometry and nothing else: no document, no window, no storage.
 * It defines one global, OrthodiagonalQuadriCore, so the page loads it with a
 * plain <script> and porting/check-orthodiagonal-quadri.mjs loads it in Node.
 * The position is plain data, so it can be saved for the tutor as it is.
 *
 * The construction follows the applet's bytecode: OrthodiagonalQuadriCanvas.
 * init places the four handles on the cross through a fixed P (A and C keep
 * their y, B and D keep their x); Compute uses GeoSDoub.NearestPoint and
 * GetCircle uses GeoSDoub.FindCircumcenter. The applet's own radius is the
 * average of the three distances from that centre, kept here as a quirk.
 */
const OrthodiagonalQuadriCore = (() => {
  // The live page embeds the applet twice with WIDTH=500 HEIGHT=450.
  const BOARD = { width: 500, height: 450 };
  // GeoSDoub.NearestPoint: a point within squared distance 0.1 of the start
  // of the segment is returned unchanged.
  const NEAR = 0.1;
  // GeoSDoub.Intersect: a determinant with |det| < 1 gives DoubPoint(NaN,NaN).
  const PARALLEL = 1;
  const FLAGS = ["showNames", "showStatement", "showPremise", "showHint1", "showHint2"];

  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;

  /** GeoSDoub.NearestPoint(p, a, b): the foot of the perpendicular. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (sqDist(a, p) < NEAR) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.Intersect(a,b,c,d): lines through the two pairs of points. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y;
    const b1 = b.x - a.x;
    const c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y;
    const b2 = d.x - c.x;
    const c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter: crossing of two perpendicular bisectors. */
  function findCircumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const u1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const u2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, u1, m2, u2);
  }

  /** DoubCircle from OrthodiagonalQuadriCanvas.GetCircle. */
  function circleFrom3(a, b, c) {
    const center = findCircumcenter(a, b, c);
    // The applet averages the three radii instead of taking just one.
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { center, radius };
  }

  /** The dilation with centre P and coefficient 2: foot -> reflection. */
  function reflect(p, q) {
    return { x: 2 * q.x - p.x, y: 2 * q.y - p.y };
  }

  /** Java integer division, then conversion to double, as in init(). */
  const intDiv = (n, d) => Math.trunc(n / d);

  /** The position a new illustration starts from. */
  function start(width, height) {
    const w = width === undefined ? BOARD.width : width;
    const h = height === undefined ? BOARD.height : height;
    return {
      P: { x: intDiv(w, 2), y: intDiv(h, 2) },
      A: { x: intDiv(w, 5), y: intDiv(h, 2) },
      B: { x: intDiv(w, 2), y: intDiv(7 * h, 8) },
      C: { x: intDiv(2 * w, 3), y: intDiv(h, 2) },
      D: { x: intDiv(w, 2), y: intDiv(h, 4) },
      showNames: false,
      showStatement: false,
      showPremise: false,
      showHint1: false,
      showHint2: false,
    };
  }

  /**
   * A copy with one vertex moved. CTKMoveableDoub.Fix(2) keeps A and C on the
   * horizontal through P; Fix(1) keeps B and D on the vertical through P.
   */
  function withPoint(state, name, q) {
    const fixed = name === "A" || name === "C";
    const p = fixed ? { x: q.x, y: state.P.y } : { x: state.P.x, y: q.y };
    return { ...state, [name]: p };
  }

  /** A copy with one of the applet's checkboxes flipped. */
  function withFlag(state, name, on) {
    if (!FLAGS.includes(name)) return state;
    return { ...state, [name]: !!on };
  }

  /** Compute(): feet X,Y,Z,W, their circle, and the page's reflections. */
  function config(state) {
    const { P, A, B, C, D } = state;
    const X = nearestPoint(P, A, B);
    const Y = nearestPoint(P, B, C);
    const Z = nearestPoint(P, C, D);
    const W = nearestPoint(P, D, A);
    const circle = circleFrom3(X, Y, Z);
    const reflections = {
      A: reflect(P, X), // reflection in AB
      B: reflect(P, Y), // reflection in BC
      C: reflect(P, Z), // reflection in CD
      D: reflect(P, W), // reflection in DA
    };
    const reflectionCircle = circleFrom3(
      reflections.A, reflections.B, reflections.C);
    return {
      P, A, B, C, D, X, Y, Z, W, circle, reflections, reflectionCircle,
      finite: Number.isFinite(circle.center.x) && Number.isFinite(circle.center.y) &&
        Number.isFinite(circle.radius) && circle.radius > 0 &&
        Number.isFinite(reflectionCircle.center.x) && Number.isFinite(reflectionCircle.center.y) &&
        Number.isFinite(reflectionCircle.radius) && reflectionCircle.radius > 0,
    };
  }

  /** The unsigned angle at v between the rays to p and q, in radians. */
  function angleAt(v, p, q) {
    const a = { x: p.x - v.x, y: p.y - v.y };
    const b = { x: q.x - v.x, y: q.y - v.y };
    const na = Math.hypot(a.x, a.y);
    const nb = Math.hypot(b.x, b.y);
    if (!na || !nb) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (na * nb))));
  }

  /** The four angle identities and the two right-angle sums on the page. */
  function angles(state) {
    const g = config(state);
    const { A, B, C, D, P, X, Y, Z, W } = g;
    const v = {
      wap: angleAt(A, W, P), wxp: angleAt(X, W, P),
      pxy: angleAt(X, P, Y), pby: angleAt(B, P, Y),
      yzp: angleAt(Z, Y, P), ycp: angleAt(C, Y, P),
      pzw: angleAt(Z, P, W), pdw: angleAt(D, P, W),
      wxy: angleAt(X, W, Y), wzy: angleAt(Z, W, Y),
    };
    v.firstTriangle = v.wap + v.pdw;
    v.secondTriangle = v.pby + v.ycp;
    v.opposite = v.wxy + v.wzy;
    return v;
  }

  /**
   * Are the four feet (and hence their doubled reflections) on one circle?
   * Returns a relative defect: zero when the page's claim holds exactly.
   */
  function cyclicDefect(state) {
    const g = config(state);
    if (!g.finite) return NaN;
    const feet = Math.abs(dist(g.circle.center, g.W) - g.circle.radius) / g.circle.radius;
    const rc = g.reflectionCircle;
    const reflections = Math.abs(dist(rc.center, g.reflections.D) - rc.radius) / rc.radius;
    return Math.max(feet, reflections);
  }

  /** ABCD is convex exactly when P lies between A,C and between B,D. */
  function convex(state) {
    const { A, B, C, D, P } = state;
    return (A.x - P.x) * (C.x - P.x) < 0 && (B.y - P.y) * (D.y - P.y) < 0;
  }

  /** Diagonals AC and BD are perpendicular because of the fixed lines. */
  function diagonalDot(state) {
    const { A, B, C, D } = state;
    return dot({ x: C.x - A.x, y: C.y - A.y }, { x: D.x - B.x, y: D.y - B.y });
  }

  return {
    BOARD, NEAR, PARALLEL, FLAGS,
    sqDist, dist, dot, cross, nearestPoint, intersect, findCircumcenter,
    circleFrom3, reflect, intDiv, start, withPoint, withFlag, config,
    angleAt, angles, cyclicDefect, convex, diagonalDot,
  };
})();
