"use strict";

/*
 * Mixtilinear Like, from Alexander Bogomolny's applet MixtilinearLike.
 *
 * The picture has a big circle whose diameter is CP, two chords KN and ST
 * perpendicular to that diameter at Q and R, and a small circle inscribed in
 * the curvilinear triangle TQV. The page claims
 *
 *     1/q = 1/PQ + 1/QR,  i.e.  q = PQ*QR/(PQ + QR) = PQ*QR/PR.
 *
 * The applet computes q from PQ and QR, puts the small circle's centre M on
 * the bisector of angle TQV at distance q/sin(theta), and checks nothing: the
 * proof on the page shows OM = r - q, so the two circles touch. This file
 * transcribes that Compute method literally: the same GeoSDoub primitives
 * (line/circle intersections, angle, bisector, nearest point), the same
 * ordering of Q and R, and the same guard that stops drawing when Q and R are
 * less than a pixel apart or R is not between P and the bottom C of the circle.
 *
 * There is no win or loss. A player can mark the identity as checked, which
 * the shared record sees as a finished illustration ("done").
 *
 * No document, no window, no storage: this file defines one global so the
 * page loads it with a plain <script> and Node loads it in the logic test.
 * Every state is plain data; functions return new states and never mutate
 * the one they were given.
 */
const MixtilinearLikeCore = (() => {
  const HANDLES = ["O", "P", "Q", "R"];
  const DET_MIN = 1; // GeoSDoub.Intersect: |det| < 1 gives NaN
  const NEAR_MIN = 0.1; // GeoSDoub.NearestPoint: within sqrt(0.1) returns p

  const copy = (p) => ({ x: p.x, y: p.y });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const allFinite = (points) => points.every(finitePoint);

  /* InsideTest.IsInside(q, a, b): (q-a)·(q-b) <= 0, a betweenness test. */
  function inside(q, a, b) {
    return (q.x - a.x) * (q.x - b.x) + (q.y - a.y) * (q.y - b.y) <= 0;
  }

  /* GeoSDoub.Intersect(DoubPoint,P) of two infinite lines. */
  function intersectLines(a, b, c, d) {
    const a1 = a.y - b.y;
    const b1 = b.x - a.x;
    const c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y;
    const b2 = d.x - c.x;
    const c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - b1 * a2;
    if (Math.abs(det) < DET_MIN) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - c1 * b2) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /*
   * GeoSDoub.Intersect(DoubLine, DoubCircle): IntersectX when the line's y
   * difference exceeds 1, IntersectY when its x difference does, else null.
   * Both solve a quadratic in the coordinate that is not fixed by the line.
   */
  function intersectLineCircle(p1, p2, circle) {
    if (Math.abs(p1.y - p2.y) > 1) {
      const a = (p1.x - p2.x) / (p1.y - p2.y);
      const b = p2.x - a * p2.y;
      const aa = 1 + a * a;
      const b0 = a * (b - circle.x) - circle.y;
      const c = circle.y * circle.y + (b - circle.x) ** 2 - circle.r * circle.r;
      const disc = b0 * b0 - aa * c;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const x1 = (-b0 + root) / aa;
      const x2 = (-b0 - root) / aa;
      return [{ x: a * x1 + b, y: x1 }, { x: a * x2 + b, y: x2 }];
    }
    if (Math.abs(p1.x - p2.x) > 1) {
      const a = (p1.y - p2.y) / (p1.x - p2.x);
      const b = p2.y - a * p2.x;
      const aa = 1 + a * a;
      const b0 = a * (b - circle.y) - circle.x;
      const c = circle.x * circle.x + (b - circle.y) ** 2 - circle.r * circle.r;
      const disc = b0 * b0 - aa * c;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const x1 = (-b0 + root) / aa;
      const x2 = (-b0 - root) / aa;
      return [{ x: x1, y: a * x1 + b }, { x: x2, y: a * x2 + b }];
    }
    return null;
  }

  /* GeoSDoub.ComputeAngle(a, b, c): the angle at a, by the law of cosines. */
  function computeAngle(a, b, c) {
    const num = sqDist(a, b) + sqDist(a, c) - sqDist(b, c);
    const cos = num / 2 / (dist(a, b) * dist(a, c));
    return Math.acos(cos);
  }

  /* GeoSDoub.FindOrientation, with y growing downwards. */
  function orientation(a, b, c) {
    const d = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
    return d > 0 ? 1 : -1;
  }

  /* GeoSDoub.Rotate(p, q, angle, sign): rotate q about p. */
  function rotate(p, q, angle, sign) {
    const co = Math.cos(angle);
    const si = Math.sin(angle);
    return {
      x: p.x + co * (q.x - p.x) - sign * si * (q.y - p.y),
      y: p.y + sign * si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /* GeoSDoub.FindAngleBisector: cut the far side with the rotated near side. */
  function angleBisector(p, q, r) {
    const half = computeAngle(p, q, r) / 2;
    const sign = orientation(p, q, r);
    const rotated = rotate(p, q, half, sign);
    return intersectLines(p, rotated, q, r);
  }

  /* GeoSDoub.NearestPoint(p, a, b): foot on the infinite line a-b. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (sqDist(a, p) < NEAR_MIN) return copy(p);
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /* MixtilinearLikeCanvas.Other: the intersection that is not the given one. */
  function other(points, p) {
    return dist(points[0], p) < 1 ? points[1] : points[0];
  }

  /* MixtilinearLikeCanvas.Extend: from a towards b, a given distance. */
  function extend(a, b, length) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    return { x: a.x + (dx * length) / d, y: a.y + (dy * length) / d };
  }

  /* The applet's Compute: all derived points in one plain object. */
  function compute(input) {
    const O = copy(input.O);
    const P = copy(input.P);
    let Q = copy(input.Q);
    let R = copy(input.R);
    const r = dist(O, P);
    const circle = { x: O.x, y: O.y, r };
    const C = { x: circle.x, y: circle.y + r };
    const noDraw = dist(Q, R) < 1 || !inside(R, P, C);

    // The applet's fields Q and R really are exchanged here.
    if (Q.y > R.y) {
      const tmp = Q;
      Q = R;
      R = tmp;
    }

    const st = intersectLineCircle(R, { x: R.x + 200, y: R.y }, circle);
    const kn = intersectLineCircle(Q, { x: Q.x + 200, y: Q.y }, circle);
    if (!st || !kn) {
      return { O, P, Q, R, circle, C, noDraw: true, valid: false };
    }
    const S = st[0].x < st[1].x ? st[0] : st[1];
    const T = st[0].x < st[1].x ? st[1] : st[0];
    const K = kn[0].x < kn[1].x ? kn[0] : kn[1];
    const N = kn[0].x < kn[1].x ? kn[1] : kn[0];

    const sq = intersectLineCircle(S, Q, circle);
    if (!sq) return { O, P, Q, R, circle, C, S, T, K, N, noDraw: true, valid: false };
    const V = other(sq, S);
    const U = { x: 2 * O.x - V.x, y: V.y };

    const bisector = angleBisector(Q, V, T);
    const theta = computeAngle(Q, V, bisector);
    const pq = dist(P, Q);
    const qr = dist(R, Q);
    const pr = dist(P, R);
    const q = (pq * qr) / (pq + qr);
    const M = extend(Q, bisector, q / Math.sin(theta));
    const W = extend(O, M, r);
    const G = nearestPoint(M, S, V);
    const valid = !noDraw && allFinite([S, T, K, N, V, U, bisector, M, W, G]) &&
      Number.isFinite(theta) && Number.isFinite(q);

    return {
      O, P, Q, R, circle, C, S, T, K, N, V, U, bisector, M, W, G,
      noDraw, valid, pq, qr, pr, q, theta,
    };
  }

  /* Apply the applet's Compute to a position, producing a fresh position. */
  function recompute(state) {
    const geo = compute(state);
    return {
      ...state,
      O: geo.O, P: geo.P, Q: geo.Q, R: geo.R,
      geo,
    };
  }

  /* The starting picture: init() with a 500 by 400 canvas (Java int division). */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 500 : o.width;
    const height = o.height === undefined ? 400 : o.height;
    const midX = Math.trunc(width / 2);
    const show = o.show === undefined ? true : !!o.show;
    const state = {
      width,
      height,
      O: { x: midX, y: Math.trunc((height * 33) / 52) },
      P: { x: midX, y: Math.trunc(height / 6) },
      Q: { x: midX, y: Math.trunc((height * 13) / 30) },
      R: { x: midX, y: Math.trunc((height * 3) / 4) },
      showNames: o.showNames === undefined ? show : !!o.showNames,
      showHint: o.showHint === undefined ? show : !!o.showHint,
      checked: false,
      drags: 0,
    };
    return recompute(state);
  }

  function legalMoves(state) {
    return HANDLES.slice();
  }

  /* A drag of one of the four moveable points; the applet imposes no fix-ups. */
  function withPoint(state, name, point) {
    if (!HANDLES.includes(name)) return state;
    return recompute({
      ...state,
      [name]: copy(point),
      checked: false,
      drags: state.drags + 1,
    });
  }

  function move(state, m) {
    return m ? withPoint(state, m.name, m.point) : null;
  }

  /*
   * What can be measured in the current picture. `holds` combines the page's
   * reciprocal identity with the two geometric facts the solution needs: the
   * small circle touches QV (MG is its radius and perpendicular to QV) and
   * OM = r - q (the two circles are internally tangent).
   */
  function measure(state) {
    const g = state.geo;
    if (!g || !g.valid) {
      return {
        valid: false, noDraw: Boolean(g && g.noDraw), tooClose: false,
        pq: NaN, qr: NaN, pr: NaN, q: NaN, r: NaN, om: NaN,
        reciprocal: NaN, expected: NaN, residual: NaN,
        tangencyGap: NaN, perpendicularGap: NaN, radiusGap: NaN,
        holds: false,
      };
    }
    const { O, P, Q, R, M, G, W, S, V, circle } = g;
    const pq = dist(P, Q);
    const qr = dist(R, Q);
    const pr = dist(P, R);
    const q = (pq * qr) / (pq + qr);
    const om = dist(O, M);
    const reciprocal = 1 / q;
    const expected = 1 / pq + 1 / qr;
    const residual = Math.abs(reciprocal - expected);
    const tangencyGap = Math.abs(om - (circle.r - q));
    const radiusGap = Math.abs(dist(M, G) - q);
    const seg = dist(S, V);
    const perpendicularGap = Math.abs((M.x - G.x) * (V.x - S.x) + (M.y - G.y) * (V.y - S.y)) / seg;
    return {
      valid: true,
      noDraw: g.noDraw,
      tooClose: dist(Q, R) < 1,
      pq, qr, pr, q, r: circle.r, om,
      reciprocal, expected, residual,
      tangencyGap, perpendicularGap, radiusGap,
      wOnCircle: Math.abs(dist(O, W) - circle.r),
      holds: residual < 1e-8 && tangencyGap < 1e-7 &&
        perpendicularGap < 1e-7 && radiusGap < 1e-7,
    };
  }

  /** The illustration has no win or loss; checking the identity ends it. */
  function checkClaim(state) {
    const m = measure(state);
    return { ...state, checked: m.holds };
  }

  function result(state) {
    return state.checked ? "done" : null;
  }

  return {
    start, legalMoves, move, result, recompute, withPoint, measure, checkClaim,
    compute, copy, dist, sqDist, inside, intersectLines, intersectLineCircle,
    computeAngle, orientation, rotate, angleBisector, nearestPoint, other, extend,
  };
})();
