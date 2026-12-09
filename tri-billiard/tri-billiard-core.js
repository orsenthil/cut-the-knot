"use strict";

/*
 * Triangular Billiard, from Alexander Bogomolny's applet TriBilliard
 * (cut-the-knot.org/Curriculum/Geometry/TriBilliard.shtml).
 *
 * A ball starts on side P0P1 of a triangle P0P1P2 and rolls parallel to the
 * side F2F0 of the orthic triangle F0F1F2 (F_i is the foot of the altitude
 * from P_i, on side i, the side opposite P_i). When it meets a side it bounces
 * by the law of reflection: the new direction is the old one mirrored in the
 * normal of that side. The applet draws at most `n` legs (1..100) and stops
 * earlier when the ball reaches a point it has visited before (positions are
 * compared in 2-pixel bins), or, with "Stop at beginning" on, ignores such
 * visits and stops only when the ball is back within 3 pixels of its start.
 *
 * The key idea in the code is the one the applet uses: each leg is a straight
 * line through the ball, intersected with the two other side lines; the hit
 * that lies on its side segment (to within 2 pixels) is the next point. The
 * direction is found with the reflection of the previous point in the normal
 * of the side. Lengths are in board units (400 x 250 board, the applet's
 * default size), so the tolerances (2 and 3) are the applet's pixels.
 *
 * This file has no DOM. It defines one global, TriBilliardCore.
 */
const TriBilliardCore = (() => {
  const BOARD = Object.freeze({ width: 400, height: 250, margin: 10 });
  const MIN_N = 1;
  const MAX_N = 100;
  const DEFAULT_N = 8; // the applet's fallback when its NumOfReflections parameter is missing
  const SIDE_TOL = 2; // Between(): how far past a vertex a hit still counts
  const BACK_TOL = 3; // "Stop at beginning": close enough to the start

  // v[s] are the two vertices of side s (the side opposite vertex s).
  const V = [[1, 2], [2, 0], [0, 1]];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isBad = (p) => !p || Number.isNaN(p.x) || Number.isNaN(p.y) || (p.x === 0 && p.y === 0);

  function clampPoint(p) {
    return {
      x: clamp(p.x, BOARD.margin, BOARD.width - BOARD.margin),
      y: clamp(p.y, BOARD.margin, BOARD.height - BOARD.margin),
    };
  }

  /* ---- the applet's GeoSDoub helpers ---- */

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // p + 100 (a - b): a far point on the line through p parallel to ab.
  function parallelTo(p, a, b) {
    return { x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) };
  }

  // Meeting point of line p1p2 and line p3p4; NaN when they are (nearly) parallel.
  function intersect(p1, p2, p3, p4) {
    const a1 = p2.y - p1.y, b1 = p1.x - p2.x, c1 = p2.x * p1.y - p2.y * p1.x;
    const a2 = p4.y - p3.y, b2 = p3.x - p4.x, c2 = p4.x * p3.y - p4.y * p3.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  // Foot of the perpendicular from a to the line bc.
  function foot(a, b, c) {
    const dx = c.x - b.x, dy = c.y - b.y;
    const t = ((a.x - b.x) * dx + (a.y - b.y) * dy) / (dx * dx + dy * dy);
    return { x: b.x + t * dx, y: b.y + t * dy };
  }

  // The mirror image of a in the line bc.
  function reflectPointInLine(a, b, c) {
    const f = foot(a, b, c);
    return { x: 2 * f.x - a.x, y: 2 * f.y - a.y };
  }

  // Is p on the segment ab, to within SIDE_TOL?
  function between(p, a, b) {
    if (Number.isNaN(p.x)) return false;
    return dist(a, p) + dist(b, p) - dist(a, b) < SIDE_TOL;
  }

  /* ---- the position ---- */

  function start() {
    const cx = BOARD.width / 2;
    const cy = (BOARD.height * 2) / 3;
    const R = Math.min(cx, cy) / 2;
    const P = [0, 1, 2].map((i) => {
      const a = (2 * Math.PI / 3) * (i - 1);
      return { x: cx + R * Math.sin(a), y: cy - R * Math.cos(a) };
    });
    // The applet stores point i at index (i + 1) % 3.
    const pts = [P[2], P[0], P[1]];
    return { pts, t: 0.3, n: DEFAULT_N, orthic: false, altitudes: false, stopAtStart: false };
  }

  function copy(s, patch) {
    return Object.assign({}, s, { pts: s.pts.map((p) => ({ x: p.x, y: p.y })) }, patch || {});
  }

  function withVertex(s, i, p) {
    const out = copy(s);
    out.pts[i] = clampPoint(p);
    return out;
  }

  function withT(s, t) {
    return copy(s, { t: clamp(Number(t), 0, 1) });
  }

  // Move the starting point to the place on side P0P1 nearest p.
  function withStartNear(s, p) {
    const a = s.pts[0], b = s.pts[1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return withT(s, t);
  }

  function withN(s, n) {
    const v = Math.round(Number(n));
    return copy(s, { n: Number.isFinite(v) ? clamp(v, MIN_N, MAX_N) : s.n });
  }

  function withFlag(s, name, on) {
    return copy(s, { [name]: !!on });
  }

  function startPoint(s) {
    const a = s.pts[0], b = s.pts[1];
    return { x: a.x + s.t * (b.x - a.x), y: a.y + s.t * (b.y - a.y) };
  }

  // feet[i] is the foot of the altitude from vertex i (on side i).
  function feet(s) {
    const P = s.pts;
    return [foot(P[0], P[1], P[2]), foot(P[1], P[2], P[0]), foot(P[2], P[0], P[1])];
  }

  // "acute", "right", "obtuse" or "flat" (corners in line).
  function kind(s) {
    const P = s.pts;
    const cross = (P[1].x - P[0].x) * (P[2].y - P[0].y) - (P[1].y - P[0].y) * (P[2].x - P[0].x);
    if (Math.abs(cross) < 1e-9) return "flat";
    let best = Infinity, worst = -Infinity;
    for (let i = 0; i < 3; i++) {
      const a = P[i], b = P[(i + 1) % 3], c = P[(i + 2) % 3];
      const d = (b.x - a.x) * (c.x - a.x) + (b.y - a.y) * (c.y - a.y);
      const len = Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - a.x, c.y - a.y);
      const cosA = d / len;
      best = Math.min(best, cosA);
      worst = Math.max(worst, cosA);
    }
    if (Math.abs(best) < 1e-9) return "right";
    return best < 0 ? "obtuse" : "acute";
  }

  /* ---- one leg: the applet's DrawOne ---- */

  // `ball` is { cur, prev, idx } and is updated in place. Returns the new
  // point, or null when the ball finds no side to hit.
  function oneLeg(P, F, ball) {
    const a = ball.idx[0];
    const s1 = (a + 1) % 3;
    const s2 = (a + 2) % 3;
    let next;
    if (!ball.prev) {
      next = parallelTo(ball.cur, F[ball.idx[0]], F[ball.idx[1]]);
    } else {
      const f = foot(ball.prev, P[V[a][0]], P[V[a][1]]);
      const normal = parallelTo(ball.cur, f, ball.prev);
      next = reflectPointInLine(ball.prev, ball.cur, normal);
    }
    const h1 = intersect(ball.cur, next, P[V[s1][0]], P[V[s1][1]]);
    const h2 = intersect(ball.cur, next, P[V[s2][0]], P[V[s2][1]]);
    let hit = null, side = -1;
    if (!isBad(h1) && between(h1, P[V[s1][0]], P[V[s1][1]])) { hit = h1; side = s1; }
    else if (!isBad(h2) && between(h2, P[V[s2][0]], P[V[s2][1]])) { hit = h2; side = s2; }
    else return null;
    ball.prev = ball.cur;
    ball.cur = hit;
    ball.idx = [side, 3 - a - side];
    return hit;
  }

  const binKey = (p) =>
    Math.trunc(Math.floor(p.x + 0.5) / 2) + "," + Math.trunc(Math.floor(p.y + 0.5) / 2);

  /*
   * The whole path, as the applet's DrawReflections draws it.
   *   points: the start and the end of each leg drawn (legs = points.length - 1)
   *   reason: "limit" (n legs drawn), "revisit" (back on a visited spot),
   *           "back" (home again, with Stop at beginning), "stuck" (no side hit)
   */
  function trace(s) {
    const P = s.pts;
    const F = feet(s);
    const origin = startPoint(s);
    const ball = { cur: origin, prev: null, idx: [2, 0] };
    const points = [origin];
    const seen = new Set();
    let reason = "limit";
    for (let i = 0; i < s.n; i++) {
      if (!s.stopAtStart) {
        const k = binKey(ball.cur);
        if (seen.has(k)) { reason = "revisit"; break; }
        seen.add(k);
      }
      const p = oneLeg(P, F, ball);
      if (!p) { reason = "stuck"; break; }
      points.push(p);
      if (s.stopAtStart && dist(origin, p) < BACK_TOL) { reason = "back"; break; }
    }
    return { points, legs: points.length - 1, reason };
  }

  // The number of legs after which the ball is home again (within BACK_TOL), or 0.
  function period(s, maxLegs) {
    const t = trace(Object.assign({}, s, { n: maxLegs || MAX_N, stopAtStart: true }));
    return t.reason === "back" ? t.legs : 0;
  }

  return Object.freeze({
    BOARD, MIN_N, MAX_N, DEFAULT_N, SIDE_TOL, BACK_TOL, V,
    start, withVertex, withT, withStartNear, withN, withFlag,
    startPoint, feet, kind, trace, period,
  });
})();
