"use strict";

/*
 * Three Circles in a Circular Segment, from Alexander Bogomolny's applet
 * ThreeCirclesInCircularSegment (cut-the-knot.org).
 *
 * A triangle ABC is inscribed in a circle O(R) with horizontal chord AB.
 * Drop the altitude CK to the line AB. Circle I(r) is the incircle of ABC,
 * while circles P(r1) and Q(r2) are each tangent to AB, to the altitude CK,
 * and to the circumcircle O(R). When K lies on segment AB, both P(r1) and
 * Q(r2) touch O(R) internally, r1 + r2 = 2r (a 1901 Fukushima sangaku), and
 * in fact I is the midpoint of PQ.
 *
 * The construction transcribes ThreeCirclesInCircularSegmentCanvas.Compute(),
 * GetIncircle(), GetMongrelCircle(), and UpgradePoint(). A, B, C stay on O(R),
 * and dragging A or B moves the other horizontally so AB stays a horizontal
 * chord.
 *
 * This file is pure logic with no DOM or storage access. It defines one
 * global, ThreeCirclesInCircularSegmentCore, so the page loads it with a
 * plain <script> and porting/check-three-circles-in-circular-segment.mjs
 * loads it in Node. State is plain JSON data.
 */
const ThreeCirclesInCircularSegmentCore = (() => {
  // Applet Reset() sets R = min(w/3, h/3), O = (w/2, h/2), alpha = -3*PI/8.
  // On a 400x300 viewBox this gives O = (200, 150) and R = 100.
  const APPLET = {
    width: 400,
    height: 300,
    center: { x: 200, y: 150 },
    radius: 100,
    startAlpha: -3 * Math.PI / 8,
    hitRadius: 5,
  };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** GeoSDoub.NearestPoint: foot of perpendicular from p to line(a, b). */
  function foot(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return pt(a.x + dx * t, a.y + dy * t);
  }

  /** Point on ray from q through p at parameter t: q + t * (p - q). */
  function extendLine(t, p, q) {
    return pt(q.x + t * (p.x - q.x), q.y + t * (p.y - q.y));
  }

  /** Project a point onto the circumcircle O(R) (RestrictToCircle). */
  function projectToCircle(p, fallback) {
    const { center: O, radius: R } = APPLET;
    const dx = p.x - O.x;
    const dy = p.y - O.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return fallback ? pt(fallback.x, fallback.y) : pt(O.x + R, O.y);
    return pt(O.x + (dx / d) * R, O.y + (dy / d) * R);
  }

  /** Starting configuration from Reset(). */
  function start() {
    const { center: O, radius: R, startAlpha: alpha } = APPLET;
    return {
      A: pt(O.x - R, O.y),
      B: pt(O.x + R, O.y),
      C: pt(O.x + R * Math.cos(alpha), O.y + R * Math.sin(alpha)),
      showNames: false,
      showHint: false,
    };
  }

  /**
   * Drag A, B, or C onto O(R). Following UpgradePoint(), dragging A or B
   * reflects the other across the vertical diameter so AB stays horizontal.
   */
  function withPoint(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "C") return state;
    const { center: O } = APPLET;
    const q = projectToCircle(p, state[name]);
    if (name === "A") {
      return { ...state, A: q, B: pt(2 * O.x - q.x, q.y) };
    }
    if (name === "B") {
      return { ...state, A: pt(2 * O.x - q.x, q.y), B: q };
    }
    return { ...state, C: q };
  }

  /** Toggle one of the two checkboxes from ThreeCirclesInCircularSegmentPanel. */
  function withFlag(state, flag, on) {
    if (flag !== "showNames" && flag !== "showHint") return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /** GetIncircle(A, B, C): incenter and average distance to the three sides. */
  function getIncircle(A, B, C) {
    const a = distance(B, C);
    const b = distance(A, C);
    const c = distance(A, B);
    const perim = a + b + c;
    if (perim < EPS) return null;
    const center = pt(
      (a * A.x + b * B.x + c * C.x) / perim,
      (a * A.y + b * B.y + c * C.y) / perim
    );
    const fAB = foot(center, A, B);
    const fBC = foot(center, B, C);
    const fCA = foot(center, C, A);
    if (!fAB || !fBC || !fCA) return null;
    const radius = (distance(center, fAB) + distance(center, fBC) + distance(center, fCA)) / 3;
    return { center, radius };
  }

  /**
   * GetMongrelCircle(side): circle tangent to vertical line CK, horizontal
   * line AB, and circumcircle O(R). side = -1 gives P (left), +1 gives Q (right).
   *
   * Solves (L2 + rho)^2 + (L4 + rho)^2 = (R - rho)^2 for the root
   * rho = -L8 + sqrt(L10), where L8 = R + L2 + L4. When K lies outside AB,
   * one root becomes negative: the circle crosses to the opposite side of AB
   * and touches O(R) externally, with radius |rho|.
   */
  function getMongrelCircle(K, C, O, R, side) {
    const L2 = side * (K.x - O.x);
    const sgn = C.y < K.y ? 1 : -1;
    const L4 = (O.y - K.y) * sgn;
    const L8 = R + L2 + L4;
    const L10 = L8 * L8 - L2 * L2 - L4 * L4 + R * R;
    if (L10 < 0) return null;
    const rho = -L8 + Math.sqrt(L10);
    const cx = K.x + side * rho;
    const cy = K.y + (C.y < K.y ? -1 : 1) * rho;
    return {
      center: pt(cx, cy),
      radius: Math.abs(rho),
      signedRadius: rho,
      internal: rho >= 0,
    };
  }

  /** Transcribes Compute() and the hint geometry from ShowHint(). */
  function compute(state) {
    const { center: O, radius: R } = APPLET;
    const { A, B, C } = state;

    const ab = distance(A, B);
    const ac = distance(A, C);
    const bc = distance(B, C);
    const area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
    const K = ab >= EPS ? foot(C, A, B) : pt(C.x, A.y);

    if (ab < 1e-4 || ac < 1e-4 || bc < 1e-4 || area2 < 1e-3 || !K) {
      return {
        O, R, A, B, C, K,
        degenerate: true,
        incircle: null,
        circleL: null,
        circleR: null,
        U: null, V: null, W: null, S: null, T: null,
        touchL: null, touchR: null,
        kInside: false,
        bothInternal: false,
        sameSideOfDiam: false,
        midPQ: null,
        midpointError: null,
        isMidpoint: false,
        sumRadii: null,
        signedSumRadii: null,
        showWName: false,
      };
    }

    const incircle = getIncircle(A, B, C);
    const circleL = getMongrelCircle(K, C, O, R, -1);
    const circleR = getMongrelCircle(K, C, O, R, 1);

    if (!incircle || !circleL || !circleR) {
      return {
        O, R, A, B, C, K,
        degenerate: true,
        incircle, circleL, circleR,
        U: null, V: null, W: null, S: null, T: null,
        touchL: null, touchR: null,
        kInside: false,
        bothInternal: false,
        sameSideOfDiam: false,
        midPQ: null,
        midpointError: null,
        isMidpoint: false,
        sumRadii: null,
        signedSumRadii: null,
        showWName: false,
      };
    }

    const I = incircle.center;
    const r = incircle.radius;
    const P = circleL.center;
    const Q = circleR.center;

    const U = pt(I.x - r, I.y);
    const V = pt(I.x + r, I.y);
    const W = pt(I.x, A.y);
    const S = pt(P.x, A.y);
    const T = pt(Q.x, A.y);

    // Tangency points on O(R). When tangent internally, d(O, P) + r1 = R so
    // R / d(O, P) matches the applet's (r1 + d(O, P)) / d(O, P).
    const dL = distance(O, P);
    const dR = distance(O, Q);
    const touchL = dL > EPS ? extendLine(R / dL, P, O) : null;
    const touchR = dR > EPS ? extendLine(R / dR, Q, O) : null;

    const minX = Math.min(A.x, B.x);
    const maxX = Math.max(A.x, B.x);
    const kInside = C.x > minX + 1e-6 && C.x < maxX - 1e-6;
    const bothInternal = circleL.signedRadius > 0 && circleR.signedRadius > 0;
    const sameSideOfDiam = (C.y - O.y) * (A.y - O.y) > 1e-6;
    const midPQ = pt((P.x + Q.x) / 2, (P.y + Q.y) / 2);
    const midpointError = distance(midPQ, I);
    const isMidpoint = midpointError < 1e-5 * R;
    const sumRadii = circleL.radius + circleR.radius;
    const signedSumRadii = circleL.signedRadius + circleR.signedRadius;
    const showWName = distance(K, W) > 10;

    return {
      O, R, A, B, C, K,
      degenerate: false,
      incircle, circleL, circleR,
      U, V, W, S, T,
      touchL, touchR,
      kInside,
      bothInternal,
      sameSideOfDiam,
      midPQ,
      midpointError,
      isMidpoint,
      sumRadii,
      signedSumRadii,
      showWName,
    };
  }

  return {
    APPLET,
    start,
    withPoint,
    withFlag,
    compute,
    foot,
    extendLine,
    projectToCircle,
    getIncircle,
    getMongrelCircle,
    distance,
  };
})();
