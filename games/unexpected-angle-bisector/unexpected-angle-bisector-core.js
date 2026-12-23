"use strict";

/*
 * UnexpectedAngleBisector — two circles tangent internally at T, and a chord
 * of the outer circle that touches the inner circle at P. The claim on the
 * page is that TP always bisects angle ATB.
 *
 * The applet lets the player drag three points: the touching point T and one
 * point on each circle. A circle is rebuilt from T and its draggable point:
 * its centre must lie on the vertical through T (so the tangent at T is the
 * same horizontal line for both circles) and be equidistant from T and the
 * draggable point. The larger circle is the outer one, the smaller the inner
 * one, whichever draggable point defines it. The chord is the tangent to the
 * inner circle at its draggable point P (called RS in the applet); A and B
 * are where it meets the outer circle, A the higher of the two. Q is where
 * the chord meets the common tangent at T, when it is not parallel to it.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, UnexpectedAngleBisectorCore, so the page
 * loads it with a plain <script> and porting/check-unexpected-angle-
 * bisector.mjs loads it in Node. All functions take plain data and return
 * new objects; nothing passed in is changed.
 */
const UnexpectedAngleBisectorCore = (() => {
  const EPS = 1e-9;

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;

  /** Angle at v between the rays to p and q, in radians, in [0, PI]. */
  function angleAt(v, p, q) {
    const u = { x: p.x - v.x, y: p.y - v.y };
    const w = { x: q.x - v.x, y: q.y - v.y };
    const norm = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
    if (norm < EPS) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / norm)));
  }

  /**
   * The circle through T and D whose tangent at T is horizontal: its centre
   * lies on the vertical line x = T.x and is equidistant from T and D.
   * Returns null when there is no such circle (D level with T, or D = T).
   */
  function circleThrough(T, D) {
    const dy = D.y - T.y;
    if (Math.abs(dy) < EPS || distance(T, D) < EPS) return null;
    const cy = ((D.x - T.x) * (D.x - T.x) + D.y * D.y - T.y * T.y) / (2 * dy);
    const center = { x: T.x, y: cy };
    const radius = Math.abs(cy - T.y);
    if (radius < EPS) return null;
    return { center, radius };
  }

  /** The starting diagram: T at the top, one circle inside the other. */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return {
        T: { ...o.points.T },
        RBp: { ...o.points.RBp },
        RSp: { ...o.points.RSp },
      };
    }
    const onCircle = (c, r, deg) => {
      const a = (deg * Math.PI) / 180;
      return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
    };
    const T = { x: 200, y: 40 };
    const big = { center: { x: 200, y: 140 }, radius: 100 };
    const small = { center: { x: 200, y: 85 }, radius: 45 };
    return {
      T,
      RBp: onCircle(big.center, big.radius, 145),
      RSp: onCircle(small.center, small.radius, 55),
    };
  }

  /** A new position with one draggable point moved. */
  function withPoint(s, name, p) {
    const next = { T: { ...s.T }, RBp: { ...s.RBp }, RSp: { ...s.RSp } };
    if (!next[name]) return next;
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /**
   * Everything the page needs: the two circles (larger first), the chord's
   * ends A (higher) and B, the touching point P on the inner circle, Q where
   * the chord crosses the tangent at T (null when parallel), and the angles
   * x = ATP, y = PTB, z = BTQ together with angle TAB.
   * `degenerate` is true when a circle cannot be built at all.
   */
  function compute(s) {
    const cB = circleThrough(s.T, s.RBp);
    const cS = circleThrough(s.T, s.RSp);
    if (!cB || !cS) {
      return { degenerate: true, T: s.T, P: null, A: null, B: null, Q: null,
        big: null, small: null, RB: null, RS: null, angles: null };
    }
    // The applet keeps the point on the larger circle as RB and the point on
    // the smaller as RS (= P); on a tie the second point wins both roles.
    let big, small, RB, RS;
    if (cB.radius > cS.radius) {
      big = cB; small = cS; RB = s.RBp; RS = s.RSp;
    } else {
      big = cS; small = cB; RB = s.RSp; RS = s.RBp;
    }
    const P = RS;
    // Chord direction: perpendicular to the radius of the inner circle at P.
    let dir = { x: P.y - small.center.y, y: -(P.x - small.center.x) };
    const dl = Math.hypot(dir.x, dir.y) || 1;
    dir = { x: dir.x / dl, y: dir.y / dl };
    // Where that line meets the outer circle: solve |P + t*dir - C|^2 = R^2.
    const fx = P.x - big.center.x, fy = P.y - big.center.y;
    const bq = 2 * (fx * dir.x + fy * dir.y);
    const cq = fx * fx + fy * fy - big.radius * big.radius;
    const disc = Math.max(0, bq * bq - 4 * cq);
    const sq = Math.sqrt(disc);
    const p1 = { x: P.x + dir.x * ((-bq + sq) / 2), y: P.y + dir.y * ((-bq + sq) / 2) };
    const p2 = { x: P.x + dir.x * ((-bq - sq) / 2), y: P.y + dir.y * ((-bq - sq) / 2) };
    // A is the higher point (the smaller y), as the applet orders them.
    const A = p1.y <= p2.y ? p1 : p2;
    const B = p1.y <= p2.y ? p2 : p1;
    // Q: the chord line meets the horizontal tangent y = T.y.
    let Q = null;
    if (Math.abs(dir.y) > EPS) {
      const t = (s.T.y - P.y) / dir.y;
      Q = { x: P.x + dir.x * t, y: s.T.y };
    }
    const angles = {
      x: angleAt(s.T, A, P),
      y: angleAt(s.T, P, B),
      total: angleAt(s.T, A, B),
      tab: angleAt(A, s.T, B),
      btq: Q ? angleAt(s.T, B, Q) : null,
      atq: Q ? angleAt(s.T, A, Q) : null,
      tpq: Q ? angleAt(P, s.T, Q) : null,
      ptq: Q ? angleAt(s.T, P, Q) : null,
      bpt: angleAt(P, B, s.T),
    };
    return { degenerate: false, T: s.T, P, A, B, Q, big, small, RB, RS,
      chordDir: dir, angles };
  }

  /** True when P lies strictly inside the larger disc (the stated puzzle). */
  function nested(s) {
    const m = compute(s);
    if (m.degenerate) return false;
    return distance(m.P, m.big.center) < m.big.radius - EPS &&
      sameSide(s.T, m.big.center, m.small.center);
  }

  function sameSide(T, c1, c2) {
    return Math.sign(c1.y - T.y) === Math.sign(c2.y - T.y);
  }

  /**
   * Each claim from the proof, measured at this position. The tangent
   * claims need Q; the bisector claim is the one the page sets out to prove.
   * The angle-chase steps are stated for ordinary unsigned angles: in that
   * form eq1 reads TPQ = y + ATQ, eq2 reads BPT = TAB + x (the exterior
   * angle at P), and eq3 reads TAB + BTQ = 180 degrees. The directed-angle
   * versions of the same steps, and the literal unsigned equalities, hold
   * only in some positions, as the check script verifies.
   */
  function claims(s) {
    const m = compute(s);
    if (m.degenerate) {
      return { bisects: false, tangentsEqual: false, isosceles: false,
        eq1: false, eq2: false, eq3: false, homothetyMidpoint: false };
    }
    const tol = 1e-7;
    const a = m.angles;
    const scale = Math.max(m.big.radius, m.small.radius, 1);
    let homothetyMidpoint = false;
    {
      // K is where ray T->P meets the outer circle again; the claim is that
      // K is the midpoint of arc AB, in particular KA = KB.
      const dirx = m.P.x - m.T.x, diry = m.P.y - m.T.y;
      const len = Math.hypot(dirx, diry);
      if (len > EPS) {
        const ux = dirx / len, uy = diry / len;
        const fx = m.T.x - m.big.center.x, fy = m.T.y - m.big.center.y;
        const bq = 2 * (fx * ux + fy * uy);
        const cq = fx * fx + fy * fy - m.big.radius * m.big.radius;
        const t = (-bq + Math.sqrt(Math.max(0, bq * bq - 4 * cq))) / 2;
        const K = { x: m.T.x + ux * t, y: m.T.y + uy * t };
        homothetyMidpoint = Math.abs(distance(K, m.A) - distance(K, m.B)) < tol * scale;
      }
    }
    return {
      bisects: Math.abs(a.x - a.y) < tol,
      tangentsEqual: m.Q !== null &&
        Math.abs(distance(m.Q, m.P) - distance(m.Q, m.T)) < tol * scale,
      isosceles: m.Q !== null && Math.abs(a.ptq - a.tpq) < tol,
      eq1: m.Q !== null && a.atq !== null && Math.abs(a.tpq - (a.y + a.atq)) < tol,
      eq2: Math.abs(a.bpt - (a.tab + a.x)) < tol,
      eq3: m.Q !== null && a.btq !== null && Math.abs(a.tab + a.btq - Math.PI) < tol,
      homothetyMidpoint,
    };
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return { start, withPoint, circleThrough, compute, angleAt, nested, claims, result };
})();
