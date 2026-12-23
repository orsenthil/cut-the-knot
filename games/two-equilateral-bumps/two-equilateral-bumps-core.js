"use strict";

/*
 * Two Equilateral Bumps — Alexander Bogomolny's illustration of a problem
 * suggested by Bui Quang Tuan.
 *
 * Point B lies on the segment AC.  On the same side of AC build the two
 * equilateral triangles XAB and YBC.  Ten named points then lie on one
 * circle: B itself, M = AY ∩ CX, the midpoints Q of AC, L of CX, K of AY,
 * N of BX and P of BY, the centre U of triangle ACD (where D = AX ∩ CY),
 * and V = S′Q ∩ SP, W = T′Q ∩ TN, with S′ the midpoint of AX and T′ the
 * midpoint of CY.
 *
 * This file is the geometry and nothing else: no document, no window.  It
 * defines one global, TwoEquilateralBumpsCore.  A and C are fixed; B is the
 * one draggable point and, as in the original, its second coordinate is
 * fixed (Fix(2)), so it slides along AC and stops 10 units short of each
 * end (PointIsEligible).  X is B rotated about A by −60° and Y is B rotated
 * about C by +60°, using the rotation formula
 *   (cx + cos·dx − dir·sin·dy,  cy + dir·sin·dx + cos·dy)
 * with dx, dy measured from the centre.  Every other point is a midpoint
 * or a line intersection, taken in the order the original computes them;
 * U in particular is the intersection of the two medians C–(midpoint of
 * AD) and D–Q of triangle ACD, and X′, Y′ are the second meetings of the
 * perpendiculars to AC at A and C with the circumcircles of ABX and BCY.
 * The circle through B, K and P uses the original's radius: the mean of
 * the three centre-to-point distances.
 */

const TwoEquilateralBumpsCore = (() => {
  const VIEW = { x: 0, y: 0, width: 440, height: 290 };
  const A_HOME = { x: 70, y: 255 };
  const C_HOME = { x: 350, y: 255 };
  const END_GAP = 10; // PointIsEligible: B.x > A.x + 10 and B.x < C.x - 10
  const DEG = 180 / Math.PI;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** Angle at v between the rays v->p and v->q, in radians. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (!n) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / n)));
  }

  /** Unsigned angle, in degrees. */
  function angleDeg(v, p, q) { return angle(v, p, q) * DEG; }

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** The original's rotation of p about centre by angle, in direction dir. */
  function rotate(centre, p, ang, dir) {
    const dx = p.x - centre.x, dy = p.y - centre.y;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    return point(
      centre.x + cos * dx - dir * sin * dy,
      centre.y + dir * sin * dx + cos * dy,
    );
  }

  /** Circumcircle: centre from two perpendicular bisectors, radius the
   * mean of the three distances, as in the original's GetCircle. */
  function circumcircle(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const o = lineIntersection(
      m1, point(m1.x + (b.y - a.y), m1.y - (b.x - a.x)),
      m2, point(m2.x + (c.y - b.y), m2.y - (c.x - b.x)),
    );
    if (!o) return null;
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    return { c: o, r: r };
  }

  /** The original's GetPerp(p, q, circle): form the point obtained by
   * turning the vector p->q through a right angle at p, take the line
   * through p and that point, and return its meeting with the circle
   * other than p itself. */
  function getPerp(p, q, circle) {
    if (!circle) return null;
    const turned = point(p.x + q.y - p.y, p.y - (q.x - p.x));
    const d = sub(turned, p);
    const len2 = dot(d, d);
    if (!len2) return null;
    const f = sub(p, circle.c);
    const bq = 2 * dot(f, d);
    const cq = dot(f, f) - circle.r * circle.r;
    const disc = bq * bq - 4 * len2 * cq;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const t1 = (-bq + root) / (2 * len2);
    const t2 = (-bq - root) / (2 * len2);
    const p1 = add(p, mul(d, t1)), p2 = add(p, mul(d, t2));
    // Other(): the meeting that is not p (p itself is one of them).
    return dist(p1, p) >= dist(p2, p) ? p1 : p2;
  }

  /** B dragged anywhere is put back on AC, 10 units from either end. */
  function clampB(p) {
    return point(
      Math.max(A_HOME.x + END_GAP, Math.min(C_HOME.x - END_GAP, p.x)),
      A_HOME.y,
    );
  }

  function start(options) {
    const o = options || {};
    return {
      A: point(A_HOME.x, A_HOME.y),
      C: point(C_HOME.x, C_HOME.y),
      // 0.3·A.x + 0.7·C.x, on AC: the original's starting position of B.
      B: point(0.3 * A_HOME.x + 0.7 * C_HOME.x, A_HOME.y),
      options: {
        // The instance embedded beside the explanation is asked to show
        // names, and the same flag switches on the first hint's midlines.
        names: o.names === undefined ? true : !!o.names,
        premises: !!o.premises,
        hint1: o.hint1 === undefined ? true : !!o.hint1,
        hint2: !!o.hint2,
        hint3: !!o.hint3,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  function move(state, name, p) {
    if (name !== "B") return state;
    return Object.assign({}, state, { B: clampB(point(p.x, p.y)), explored: true });
  }

  function setOption(state, name, on) {
    if (!(name in state.options)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /** Every point of the drawing, from A, B and C.  Null when a needed
   * line is parallel to another (which cannot happen for B between
   * A and C, but the intersections are still checked). */
  function compute(a, b, c) {
    const X = rotate(a, b, Math.PI / 3, -1);
    const Y = rotate(c, b, Math.PI / 3, 1);
    const K = midpoint(a, Y);          // midpoint of AY
    const L = midpoint(c, X);          // midpoint of CX
    const M = lineIntersection(a, Y, c, X);
    const N = midpoint(b, X);          // midpoint of BX
    const P = midpoint(b, Y);          // midpoint of BY
    const Q = midpoint(a, c);          // midpoint of AC
    const S = midpoint(a, b);          // midpoint of AB
    const T = midpoint(b, c);          // midpoint of BC
    const circle = circumcircle(b, K, P);
    const circleABX = circumcircle(a, b, X);
    const circleBCY = circumcircle(b, c, Y);
    // U: Dtemp = AX ∩ CY, then the medians C–mid(ADtemp) and Dtemp–Q.
    const dTemp = lineIntersection(a, X, c, Y);
    if (!M || !circle || !circleABX || !circleBCY || !dTemp) return null;
    const midAD = midpoint(a, dTemp);
    const U = lineIntersection(c, midAD, dTemp, Q);
    const Sp = midpoint(a, X);         // S′, midpoint of AX
    const Tp = midpoint(c, Y);         // T′, midpoint of CY
    const V = lineIntersection(Sp, Q, S, P);
    const W = lineIntersection(Tp, Q, T, N);
    const D = lineIntersection(a, X, c, Y);
    const Xp = getPerp(a, c, circleABX); // X′
    const Yp = getPerp(c, a, circleBCY); // Y′
    if (!U || !V || !W || !D || !Xp || !Yp) return null;
    return {
      A: a, B: b, C: c, X: X, Y: Y, K: K, L: L, M: M, N: N, P: P, Q: Q,
      S: S, T: T, U: U, V: V, W: W, Sp: Sp, Tp: Tp, D: D, Xp: Xp, Yp: Yp,
      circle: circle, circleABX: circleABX, circleBCY: circleBCY,
      // The ten points named on the page, in the page's order.
      ten: [b, M, Q, L, K, N, P, U, V, W],
    };
  }

  function geometry(state) {
    return compute(state.A, state.B, state.C);
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  /** What the status line says; the text follows the boxes ticked. */
  function describe(state) {
    if (!geometry(state)) return "Drag B along AC, between A and C.";
    if (state.options.hint3) {
      return "Hint 3: X′, M and Y′ are collinear, U is the midpoint of X′Y′, "
        + "and V and W lie on the red circle too.";
    }
    if (state.options.hint2) {
      return "Hint 2: the circles through A, B, X and B, C, Y meet again at M, besides B.";
    }
    if (state.options.hint1) {
      return "Hint 1: midlines join the midpoints, and B, K, L, M, N, P and Q "
        + "all lie on the red circle.";
    }
    if (state.options.premises) {
      return "Premises: equal tick marks show equal lengths, and the arcs "
        + "show the equal angles of the two equilateral triangles.";
    }
    return "All ten named points lie on the red circle. Drag B along AC.";
  }

  return {
    VIEW: VIEW, A_HOME: A_HOME, C_HOME: C_HOME, END_GAP: END_GAP, DEG: DEG,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, angle: angle, angleDeg: angleDeg,
    lineIntersection: lineIntersection, rotate: rotate,
    circumcircle: circumcircle, getPerp: getPerp, clampB: clampB,
    start: start, reset: reset, move: move, setOption: setOption,
    compute: compute, geometry: geometry, result: result, describe: describe,
  };
})();
