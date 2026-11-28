"use strict";

/*
 * Ortho System In Rect, from Alexander Bogomolny's applet OrthoSystemInRect
 * (a problem in Andreescu and Gelca, Mathematical Olympiad Challenges 1.3.3).
 *
 * ABCD is a rectangle whose four corners lie on one circle and P is a point
 * on that circle, not a corner. Dropping P onto the four side lines gives X on
 * AB, Y on BC, Z on CD and W on DA. They form an orthocentric system: XZ is
 * perpendicular to YW, XY to ZW, and XW to YZ. The key idea is that the
 * rectangle's circumcircle has BD as a diameter, so angle BPD is a right
 * angle; in the two small rectangles BXPY and DZPW the angles at P and at the
 * projections reproduce that right angle as a pair of complementary angles.
 *
 * This is the logic only: no document, no window, no storage. It defines one
 * global, OrthoSystemInRectCore, and the position is plain data so the page
 * can hand it to the player's record and to the tutor. All the constructions
 * below mirror the applet's own CTKGeometry calls, including its 2-pixel
 * degeneracy guard and its choice of the "other" circle intersection.
 */
const OrthoSystemInRectCore = (() => {
  const EPS = 1e-9;
  const MIN_SIDE = 2;          // Canvas.Compute() refuses sides under 2 px
  const P_ANGLE = 0.15707963267948966; // FromCircle(circle, pi/20): 9 degrees

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.Intersect of two lines through point pairs (its |det| < 1 test). */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter, on the three points in the applet's order. */
  function circumcenter(A, B, C) {
    const m12 = mid(A, B), m23 = mid(B, C);
    const q1 = { x: m12.x + (B.y - A.y), y: m12.y - (B.x - A.x) };
    const q2 = { x: m23.x + (C.y - B.y), y: m23.y - (C.x - B.x) };
    return intersect(m12, q1, m23, q2);
  }

  /** Canvas.GetCircle: circumcenter and the mean of the three distances. */
  function circleOf(A, B, C) {
    const o = circumcenter(A, B, C);
    return { x: o.x, y: o.y, r: (dist(o, A) + dist(o, B) + dist(o, C)) / 3 };
  }

  /** Canvas.FromCircle: a point at an angle on the circle (screen y grows down). */
  function fromCircle(c, angle) {
    return { x: c.x + c.r * Math.cos(angle), y: c.y + c.r * Math.sin(angle) };
  }

  /** CTKMoveableDoub's radial snap onto its circle. Null only if p is the centre. */
  function snapToCircle(c, p) {
    const d = dist(p, c);
    if (!(d > EPS)) return null;
    return { x: c.x + (p.x - c.x) * c.r / d, y: c.y + (p.y - c.y) * c.r / d };
  }

  /** GeoSDoub.NearestPoint(p, a, b): the foot on the whole line, not the segment. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, b) < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /*
   * GeoSDoub.Intersect(DoubLine, DoubCircle), with the applet's own ordering:
   * for a steep line the first point has the larger y, for a shallow one the
   * first has the larger x. Canvas.Other() depends on that order.
   */
  function circleLineIntersections(c, p, q) {
    if (Math.abs(p.y - q.y) > 1) {
      const m = (p.x - q.x) / (p.y - q.y); // line x = m*y + b
      const b = q.x - m * q.y;
      const a = 1 + m * m;
      const g = m * (b - c.x) - c.y;
      const rest = c.y * c.y + (b - c.x) ** 2 - c.r * c.r;
      const disc = g * g - a * rest;
      if (disc < -1e-7 * c.r * c.r) return null;
      const s = Math.sqrt(Math.max(0, disc));
      const y1 = (-g + s) / a, y2 = (-g - s) / a;
      return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
    }
    if (Math.abs(p.x - q.x) > 1) {
      const m = (p.y - q.y) / (p.x - q.x); // line y = m*x + b
      const b = q.y - m * q.x;
      const a = 1 + m * m;
      const g = m * (b - c.y) - c.x;
      const rest = c.x * c.x + (b - c.y) ** 2 - c.r * c.r;
      const disc = g * g - a * rest;
      if (disc < -1e-7 * c.r * c.r) return null;
      const s = Math.sqrt(Math.max(0, disc));
      const x1 = (-g + s) / a, x2 = (-g - s) / a;
      return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
    }
    return null;
  }

  /** Canvas.Other: the first intersection unless it is within 1 px of the moved point. */
  function other(pts, moved) {
    if (!pts) return null;
    return dist(pts[0], moved) < 1 ? pts[1] : pts[0];
  }

  const clone = (s) => ({
    circle: { ...s.circle },
    A: { ...s.A }, B: { ...s.B }, C: { ...s.C }, D: { ...s.D }, P: { ...s.P },
  });

  /** Canvas.KeepH / KeepV / KeepD, on a copy of the position. */
  function keepH(s, circle, movedName, partnerName) {
    const moved = s[movedName];
    const point = other(
      circleLineIntersections(circle, moved, { x: moved.x + 200, y: moved.y }), moved);
    if (point) s[partnerName] = { x: point.x, y: point.y };
  }

  function keepV(s, circle, movedName, partnerName) {
    const moved = s[movedName];
    const point = other(
      circleLineIntersections(circle, moved, { x: moved.x, y: moved.y + 200 }), moved);
    if (point) s[partnerName] = { x: point.x, y: point.y };
  }

  function keepD(s, circle, movedName, partnerName) {
    const moved = s[movedName];
    s[partnerName] = { x: 2 * circle.x - moved.x, y: 2 * circle.y - moved.y };
  }

  /** The starting diagram: Canvas.init on a canvas of the given pixel size. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 450 : o.width;
    const height = o.height === undefined ? 400 : o.height;
    const cx = Math.trunc(width / 2), cy = Math.trunc(height / 2);
    const dx = Math.trunc(width / 6), dy = Math.trunc(height / 3);
    const A = { x: cx - dx, y: cy - dy };
    const B = { x: cx - dx, y: cy + dy };
    const C = { x: cx + dx, y: cy + dy };
    const D = { x: cx + dx, y: cy - dy };
    const circle = circleOf(A, B, C);
    const P = fromCircle(circle, P_ANGLE);
    return { circle, A, B, C, D, P };
  }

  /*
   * A position with one named point moved. Every dragged point first snaps
   * radially onto the circle, as CTKMoveableDoub.UpdateLocation does. Then
   * Canvas.UpgradePoints applies KeepH, KeepD and KeepV in the applet's exact
   * order to the other corners; P alone has no rectangle constraints.
   */
  function withPoint(s, name, p) {
    const next = clone(s);
    if (!"ABCDP".includes(name) || name.length !== 1) return next;
    const snapped = snapToCircle(s.circle, p);
    if (!snapped) return next;
    next[name] = snapped;
    const c = s.circle;
    if (name === "A") { keepH(next, c, "A", "D"); keepD(next, c, "A", "C"); keepV(next, c, "A", "B"); }
    if (name === "B") { keepH(next, c, "B", "C"); keepD(next, c, "B", "D"); keepV(next, c, "B", "A"); }
    if (name === "C") { keepH(next, c, "C", "B"); keepD(next, c, "C", "A"); keepV(next, c, "C", "D"); }
    if (name === "D") { keepH(next, c, "D", "A"); keepD(next, c, "D", "B"); keepV(next, c, "D", "C"); }
    return next;
  }

  /** Canvas.Compute(), including its two small-shape guards. */
  function construct(s) {
    const none = {
      circle: s.circle, valid: false, X: null, Y: null, Z: null, W: null,
      XY: null, ZW: null, K: null, concurrent: false,
    };
    const { A, B, C, D, P } = s;
    if (dist(A, B) < MIN_SIDE || dist(A, D) < MIN_SIDE) return none;
    for (const v of [A, B, C, D]) if (dist(P, v) < MIN_SIDE) return none;
    const X = nearestPoint(P, A, B);
    const Y = nearestPoint(P, B, C);
    const Z = nearestPoint(P, C, D);
    const W = nearestPoint(P, D, A);
    const XY = { a: X, b: Y }, ZW = { a: Z, b: W };
    const K = intersect(X, Y, Z, W);
    return { circle: s.circle, valid: true, X, Y, Z, W, XY, ZW, K, concurrent: finite(K) };
  }

  /** The smaller angle between two directions, in radians. */
  function acuteAngle(u, v) {
    const norm = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
    if (!(norm > EPS)) return NaN;
    const c = Math.abs(u.x * v.x + u.y * v.y) / norm;
    return Math.acos(Math.max(-1, Math.min(1, c)));
  }

  const vec = (from, to) => ({ x: to.x - from.x, y: to.y - from.y });
  const perp = (u, v) => Math.abs(u.x * v.x + u.y * v.y) <=
    EPS * Math.max(1, Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
  const eq = (a, b, tol) => Math.abs(a - b) <= (tol === undefined ? EPS : tol) *
    Math.max(1, Math.abs(a), Math.abs(b));

  /** The page's claims, measured at this diagram. */
  function claims(s) {
    const g = construct(s);
    const { A, B, C, D, P, circle } = s;
    const out = {
      valid: g.valid, concurrent: g.concurrent,
      onCircle: eq(dist(P, circle), circle.r, 1e-9),
      rectangle: eq(A.x, B.x) && eq(B.y, C.y) && eq(C.x, D.x) && eq(D.y, A.y),
      BDdiameter: eq(dist(B, D), 2 * circle.r, 1e-9),
      XZperpYW: false, XYperpZW: false, XWperpYZ: false,
      orthocentric: false, rightAtK: false, rightAtProjections: false,
      angleBPD: NaN, angleBPXplusDWZ: NaN,
      angleBPXequalsBYX: false, angleDWZequalsDPZ: false,
    };
    if (!g.valid) return out;
    const { X, Y, Z, W, K } = g;
    const XZ = vec(X, Z), YW = vec(Y, W), XY = vec(X, Y), ZW = vec(Z, W);
    const XW = vec(X, W), YZ = vec(Y, Z);
    out.XZperpYW = perp(XZ, YW);
    out.XYperpZW = perp(XY, ZW);
    out.XWperpYZ = perp(XW, YZ);
    out.orthocentric = out.XZperpYW && out.XYperpZW && out.XWperpYZ;

    out.rightAtProjections = perp(vec(P, X), vec(A, B)) && perp(vec(P, Y), vec(B, C)) &&
      perp(vec(P, Z), vec(C, D)) && perp(vec(P, W), vec(D, A));
    // ShowStatement marks the right angle at K between KX (line XY) and KZ
    // (line ZW); Z and W lie on the same ray through K.
    out.rightAtK = g.concurrent && perp(vec(K, X), vec(K, Z)) && perp(vec(K, X), vec(K, W));

    out.angleBPD = acuteAngle(vec(P, B), vec(P, D));
    const bpx = acuteAngle(vec(P, B), vec(P, X));
    const byx = acuteAngle(vec(Y, B), vec(Y, X));
    const dwz = acuteAngle(vec(W, D), vec(W, Z));
    const dpz = acuteAngle(vec(P, D), vec(P, Z));
    out.angleBPXplusDWZ = bpx + dwz;
    out.angleBPXequalsBYX = Math.abs(bpx - byx) < 1e-8;
    out.angleDWZequalsDPZ = Math.abs(dwz - dpz) < 1e-8;
    return out;
  }

  /** An illustration has nothing to win or lose. */
  function result(/* state */) {
    return null;
  }

  return {
    start, circleOf, circumcenter, fromCircle, snapToCircle, nearestPoint,
    circleLineIntersections, other, withPoint, construct, claims, result,
    dist, intersect, acuteAngle, MIN_SIDE, P_ANGLE,
  };
})();
