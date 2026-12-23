"use strict";

/*
 * Pyth72PWW: proof 72 of Bogomolny's Pythagorean collection (Loomis'
 * geometric proof 25, after Versluys 1914), as an interactive picture.
 *
 * A right triangle ABC has its right angle at C. A square is stood on each
 * side. The two leg squares are cut, along lines parallel to AB and to the
 * sides of the big square, into pieces; each piece is drawn twice: where it
 * was cut from, and moved by a pure translation into the square on AB. The
 * picture is the proof: the same pieces fill the two leg squares and the
 * hypotenuse square, so a^2 + b^2 = c^2.
 *
 * This is a faithful transcription of Pyth72PWWCanvas.Compute,
 * CollectAIsGreater, CollectBIsGreater, ComputeC and UpgradePoints from the
 * 2006 applet, using GeoSDoub.Rotate/Intersect/NearestPoint/GetParallelTo/
 * ComputeAngle/FindOrientation. CollectEqual is an empty method in the
 * applet; this port draws no pieces when the legs are within half a unit of
 * each other (the applet kept the previous picture on screen instead).
 *
 * This file is the logic only: no document, no window, no storage. It
 * defines one global, Pyth72PwwCore, so the page loads it with a plain
 * <script> and porting/check-pyth-72-pww.mjs loads it in Node. Positions are
 * plain data: {x, y} objects and arrays.
 */
const Pyth72PwwCore = (() => {
  // The applet has no live page any more; getParameterInfo says 400 x 300
  // "will do" for WIDTH and HEIGHT, and these are those values.
  const WIDTH = 400;
  const HEIGHT = 300;
  const ANGLE_A = 0.5235987755982988;   // Java's 30 degrees: PI/6 as a double
  const HALF_PI = Math.PI / 2;
  const PARALLEL_EPS = 1;               // GeoSDoub.Intersect: |det| < 1 is NaN
  const EDGE = 2;                      // presentation: keep handles on the board
  const COLORS = 8;                    // the applet's eight palette entries
  const HANDLES = ["A", "B", "C"];
  // The applet casts |L7|/|L3| straight to int; when the two cutting lines are
  // nearly parallel that is millions of strips and the applet hangs. A port
  // must not hang, so the count is capped (a deviation, only in that corner).
  const MAX_STRIPS = 200;

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** GeoSDoub.Rotate(p,q,theta,dir): q turns about p; screen y points down. */
  function rotate(p, q, theta, dir) {
    const co = Math.cos(theta), si = Math.sin(theta);
    return {
      x: p.x + co * (q.x - p.x) - dir * si * (q.y - p.y),
      y: p.y + dir * si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /** GeoSDoub.Intersect: two lines by two points each; |det| < 1 means NaN. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p,a,b): the foot of the perpendicular, unclamped. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const d = sub(b, a);
    const t = dot(sub(p, a), d) / dot(d, d);
    return add(a, mul(d, t));
  }

  /** GeoSDoub.GetParallelTo(anchor,p,q): anchor + 100*(p-q). */
  function parallel(anchor, p, q) {
    return { x: anchor.x + 100 * (p.x - q.x), y: anchor.y + 100 * (p.y - q.y) };
  }

  /** GeoSDoub.ComputeAngle(p,q,r): the angle at p, by the law of cosines. */
  function computeAngle(p, q, r) {
    const num = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / 2;
    return Math.acos(num / (dist(p, q) * dist(p, r)));
  }

  /** GeoSDoub.FindOrientation: 1 when A-B-C turns one way, -1 otherwise. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.FindCircumcenter, including its |det| < 1 parallel cut-off. */
  function circumcenter(a, b, c) {
    const ab = midpoint(a, b);
    const bc = midpoint(b, c);
    const p = { x: ab.x + (b.y - a.y), y: ab.y - (b.x - a.x) };
    const q = { x: bc.x + (c.y - b.y), y: bc.y - (c.x - b.x) };
    return intersect(ab, p, bc, q);
  }

  /** GetCircle(A,B,C): the circumcircle and the mean of the three radii. */
  function circumcircle(a, b, c) {
    const centre = circumcenter(a, b, c);
    if (!finite(centre)) return null;
    const radius = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
    return { centre, radius };
  }

  /** CTKMoveableDoub.RestrictToCircle: put p on the circle about its centre. */
  function onCircle(p, circle) {
    if (!circle || !(circle.radius > 0) || !finite(p)) return null;
    const u = sub(p, circle.centre);
    const len = Math.hypot(u.x, u.y);
    if (!(len > 0)) return null;
    return add(circle.centre, mul(u, circle.radius / len));
  }

  /** ComputeC: C is where the two rays from A (30 degrees) and B meet. */
  function computeC(a, b, angle) {
    const rayA = rotate(a, b, angle, -1);
    const rayB = rotate(b, a, HALF_PI - angle, 1);
    const c = intersect(a, rayA, b, rayB);
    return { x: c.x, y: c.y };
  }

  /** Presentation only: keep a dragged handle inside the applet's canvas. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, EDGE, WIDTH - EDGE),
      y: clamp(p.y, EDGE, HEIGHT - EDGE),
    };
  }

  /** GatherPoly: a copy of the given vertices. */
  function gather(...points) {
    return points.map(copy);
  }

  /** Translate(MoveablePoly,dx,dy): every vertex shifted by the same offset. */
  function translate(poly, dx, dy) {
    return poly.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  }

  /** Java's (int) cast of the strip count, capped so the loop always ends. */
  function stripCount(length, step) {
    const raw = length / step;
    // Java casts NaN to 0 and Infinity to Integer.MAX_VALUE, then loops
    // forever; a non-finite count draws no strips here.
    if (!Number.isFinite(raw)) return 0;
    return Math.min(MAX_STRIPS, Math.trunc(raw));
  }

  /** Signed area of a polygon: its sign records the winding direction. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      sum += cross(points[i], points[(i + 1) % points.length]);
    }
    return sum / 2;
  }

  /**
   * Everything Compute() derives from A, B and C. The three squares stand on
   * AB (A-B-Ap-Bp), BC (B-C-Aq-Cq) and CA (A-C-Bq-Cp), each listed in cyclic
   * order; M and Mp are the feet of C on AB and on the far side of the AB
   * square, Mq is where the far sides of the leg squares cross, and Ma, Mb
   * are where the line through C parallel to AB meets the side lines of the
   * AB square.
   */
  function geometry(state) {
    if (!state || !finite(state.C)) {
      return { noDraw: true, a: NaN, b: NaN, c: NaN, aIsGreater: false, legsAreEqual: false };
    }
    const { A, B, C } = state;
    const Cq = rotate(B, C, HALF_PI, 1);
    const Aq = rotate(C, B, HALF_PI, -1);
    const Bq = rotate(C, A, HALF_PI, 1);
    const Cp = rotate(A, C, HALF_PI, -1);
    const Ap = rotate(B, A, HALF_PI, -1);
    const Bp = rotate(A, B, HALF_PI, 1);
    const M = nearestPoint(C, A, B);
    const Mp = nearestPoint(C, Ap, Bp);
    const Mq = intersect(Cp, Bq, Aq, Cq);
    const par = parallel(C, A, B);
    const Ma = intersect(B, Ap, C, par);
    const Mb = intersect(A, Bp, C, par);
    const a = dist(B, C), b = dist(A, C), c = dist(A, B);
    return {
      A, B, C, Ap, Aq, Bp, Bq, Cp, Cq, M, Mp, Mq, Ma, Mb,
      a, b, c,
      aIsGreater: a > b,
      legsAreEqual: Math.abs(a - b) < 0.5,
      noDraw: false,
    };
  }

  /**
   * CollectAIsGreater: the five pieces cut from the two leg squares when
   * |BC| > |AC|, then the parallel strips that finish the b-square, each one
   * translated into the AB square. Every vector entry is a polygon; the
   * translation carries the piece from its cut place to its new home.
   */
  function collectA(g) {
    const { A, B, C, Aq, Bq, Cp, Cq, Ap, Bp, M, Mp, Ma, Mb } = g;
    const poly = [], transPoly = [];
    const S1 = intersect(B, Ap, Cq, Aq);
    let P = gather(B, Cq, S1);
    poly.push(P); transPoly.push(translate(P, Mp.x - B.x, Mp.y - B.y));
    P = gather(S1, Aq, C, Ma);
    poly.push(P); transPoly.push(translate(P, Ap.x - Ma.x, Ap.y - Ma.y));
    P = gather(B, Ma, C);
    poly.push(P); transPoly.push(translate(P, B.x - Ma.x, B.y - Ma.y));
    const S2 = intersect(C, Bq, A, Bp);
    P = gather(C, Mb, A);
    poly.push(P); transPoly.push(translate(P, A.x - Mb.x, A.y - Mb.y));
    P = gather(C, S2, Mb);
    poly.push(P); transPoly.push(translate(P, Bp.x - Mb.x, Bp.y - Mb.y));

    const L3 = sub(S2, C);
    const L4 = Math.hypot(L3.x, L3.y);
    const L7 = Math.hypot(Cp.x - A.x, Cp.y - A.y);
    const L9 = stripCount(L7, L4);            // Java's (int) cast, capped
    const L10 = { x: 0, y: 0 };
    for (let i = 0; i < L9 - 1; i++) {
      const p1 = add(A, mul(L3, i));
      const p2 = add(A, mul(L3, i + 1));
      const p3 = add(C, mul(L3, i + 2));
      const p4 = add(C, mul(L3, i + 1));
      const strip = gather(p1, p2, p3, p4);
      poly.push(strip);
      transPoly.push(translate(strip, Mp.x - A.x + L10.x, Mp.y - A.y + L10.y));
      L10.x += C.x - A.x;
      L10.y += C.y - A.y;
    }
    const q1 = add(A, mul(L3, L9 - 1));
    const q2 = add(A, mul(L3, L9));
    const q3 = { x: q2.x + A.x - Bp.x, y: q2.y + A.y - Bp.y };
    const q4 = intersect(q2, q3, Cp, Bq);
    let last = gather(q1, q2, q4, Bq, add(C, mul(L3, L9)));
    poly.push(last);
    transPoly.push(translate(last, M.x - q4.x + Cp.x - Bq.x, M.y - q4.y + Cp.y - Bq.y));
    last = gather(q4, Cp, q2);
    poly.push(last);
    transPoly.push(translate(last, M.x - q4.x, M.y - q4.y));
    return { poly, transPoly };
  }

  /** CollectBIsGreater: the same construction with A and B exchanged. */
  function collectB(g) {
    const { A, B, C, Aq, Bq, Cp, Cq, Ap, Bp, M, Mp, Ma, Mb } = g;
    const poly = [], transPoly = [];
    const S1 = intersect(A, Bp, Cp, Bq);
    let P = gather(A, Cp, S1);
    poly.push(P); transPoly.push(translate(P, Mp.x - A.x, Mp.y - A.y));
    P = gather(S1, Bq, C, Mb);
    poly.push(P); transPoly.push(translate(P, Bp.x - Mb.x, Bp.y - Mb.y));
    P = gather(A, Mb, C);
    poly.push(P); transPoly.push(translate(P, A.x - Mb.x, A.y - Mb.y));
    const S2 = intersect(C, Aq, B, Ap);
    P = gather(C, Ma, B);
    poly.push(P); transPoly.push(translate(P, B.x - Ma.x, B.y - Ma.y));
    P = gather(C, S2, Ma);
    poly.push(P); transPoly.push(translate(P, Bp.x - Mb.x, Bp.y - Mb.y));

    const L3 = sub(S2, C);
    const L4 = Math.hypot(L3.x, L3.y);
    const L7 = Math.hypot(Cq.x - B.x, Cq.y - B.y);
    const L9 = stripCount(L7, L4);
    const L10 = { x: 0, y: 0 };
    for (let i = 0; i < L9 - 1; i++) {
      const p1 = add(B, mul(L3, i));
      const p2 = add(B, mul(L3, i + 1));
      const p3 = add(C, mul(L3, i + 2));
      const p4 = add(C, mul(L3, i + 1));
      const strip = gather(p1, p2, p3, p4);
      poly.push(strip);
      transPoly.push(translate(strip, Mp.x - B.x + L10.x, Mp.y - B.y + L10.y));
      L10.x += C.x - B.x;
      L10.y += C.y - B.y;
    }
    const q1 = add(B, mul(L3, L9 - 1));
    const q2 = add(B, mul(L3, L9));
    const q3 = { x: q2.x + B.x - Ap.x, y: q2.y + B.y - Ap.y };
    const q4 = intersect(q2, q3, Cq, Aq);
    let last = gather(q1, q2, q4, Aq, add(C, mul(L3, L9)));
    poly.push(last);
    transPoly.push(translate(last, M.x - q4.x + Cq.x - Aq.x, M.y - q4.y + Cq.y - Aq.y));
    last = gather(q4, Cq, q2);
    poly.push(last);
    transPoly.push(translate(last, M.x - q4.x, M.y - q4.y));
    return { poly, transPoly };
  }

  /**
   * The pieces of Compute(): the polygons in the leg squares and their
   * translated copies in the AB square, with the applet's cyclic colours
   * (each vector runs through its own colour cycle, so matching pieces of the
   * two lists share a colour).
   */
  function pieces(state) {
    const g = geometry(state);
    if (g.noDraw || g.legsAreEqual) return { poly: [], transPoly: [], colors: [], transColors: [] };
    const { poly, transPoly } = g.aIsGreater ? collectA(g) : collectB(g);
    return {
      poly, transPoly,
      colors: poly.map((_, i) => i % COLORS),
      transColors: transPoly.map((_, i) => i % COLORS),
    };
  }

  /** The opening picture, from Pyth72PWWCanvas.init(). */
  function start(options) {
    const o = options || {};
    const A = clampPoint(finite(o.A) ? o.A : { x: WIDTH / 3, y: (HEIGHT * 9) / 16 });
    const B = clampPoint(finite(o.B) ? o.B : { x: WIDTH - WIDTH / 3, y: (HEIGHT * 9) / 16 });
    const angle = Number.isFinite(o.angle) ? o.angle : ANGLE_A;
    return {
      A, B,
      C: computeC(A, B, angle),
      angle,
      showNames: o.showNames === true,
      moves: 0,
      explored: false,
    };
  }

  /** The three handles, the names switch and the added Reset button. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "shape", dx: 0, dy: 0 },
      { type: "toggle", option: "showNames" },
      { type: "reset" },
    ];
  }

  /**
   * Apply one move and return a new position, or null when it is refused.
   * A drag of C puts C on the circumcircle (taken before the move, as the
   * applet does) and remembers the angle at A; a drag of A or B rebuilds C
   * from that angle. After any point drag A and B swap when the triangle has
   * been turned over. Dragging the whole triangle moves all three points and
   * does none of this, exactly like the applet's MoShapes mover.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state };
      if (m.name === "C") {
        const circle = circumcircle(state.A, state.B, state.C);
        const q = circle ? onCircle(p, circle) : null;
        next.C = q || p;
        next.angle = computeAngle(next.A, next.B, next.C);
      } else {
        next[m.name] = p;
        next.C = computeC(next.A, next.B, next.angle);
      }
      if (orientation(next.A, next.B, next.C) === 1) {
        const oldA = next.A;
        next.A = next.B;
        next.B = oldA;
      }
    } else if (m.type === "shape") {
      const dx = Number(m.dx), dy = Number(m.dy);
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
      next = { ...state };
      for (const name of HANDLES) {
        const p = clampPoint({ x: state[name].x + dx, y: state[name].y + dy });
        if (!p) return null;
        next[name] = p;
      }
    } else if (m.type === "toggle") {
      if (m.option !== "showNames") return null;
      next = { ...state, showNames: m.value === undefined ? !state.showNames : !!m.value };
    } else if (m.type === "reset") {
      next = start({ showNames: state.showNames });
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has no win or loss: it is done once it is explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Measurements for the status line and the logic test. */
  function facts(state) {
    const g = geometry(state);
    if (g.noDraw) return { noDraw: true };
    const { poly, transPoly } = pieces(state);
    const sum = (list) => list.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
    return {
      noDraw: false,
      a: g.a, b: g.b, c: g.c,
      aIsGreater: g.aIsGreater,
      legsAreEqual: g.legsAreEqual,
      rightDot: dot(sub(state.A, state.C), sub(state.B, state.C)),
      legSquares: g.a * g.a + g.b * g.b,
      hypSquare: g.c * g.c,
      polySum: sum(poly),
      transSum: sum(transPoly),
      pieces: poly.length,
    };
  }

  return {
    WIDTH, HEIGHT, ANGLE_A, HALF_PI, PARALLEL_EPS, EDGE, COLORS, HANDLES, MAX_STRIPS,
    copy, add, sub, mul, dot, cross, sqDist, dist, finite, midpoint, clamp,
    rotate, intersect, nearestPoint, parallel, computeAngle, orientation,
    circumcenter, circumcircle, onCircle, computeC, clampPoint,
    gather, translate, stripCount, signedArea, geometry, pieces, start, legalMoves, move,
    result, facts,
  };
})();
