"use strict";

/*
 * Two Circles in a Parallelogram — the geometry behind Alexander Bogomolny's
 * Java applet TwoCirclesInParallelogram (a "Mathematical Droodle").
 *
 * ABCD is a parallelogram (in that order). O is the centre of a circle
 * inscribed in angle BAD: O lies on the bisector at A and the radius (the
 * applet's Compute) is the distance from O to the line AB, which therefore
 * also equals the distance to AD. Q is the same at the opposite corner C,
 * with radius the distance to CD. Each circle meets the diagonal AC twice;
 * the applet keeps, for each circle, the intersection farther from its own
 * corner (S for O's circle, T for Q's) — equivalently the intersection that
 * is closer to the centre than to the corner. Those are the yellow dots.
 * When S and T coincide (the applet's test is dist(S,T) < 1) the applet
 * draws the line of centres and enables its "hint" checkbox, which draws
 * the dashed bisectors AO and CQ.
 *
 * Centres are stored the applet's way: a coefficient with
 * centre = coef * vertex + (1 - coef) * (meet of the bisector with the
 * opposite side DB). The applet starts with CoefO = 0.3 and CoefQ = 0.2.
 * Dragging a corner reflects the opposite corner through the fixed canvas
 * centre and levels the neighbouring corners' heights (UpdatePoints);
 * dragging O or Q is restricted to its bisector line and re-derives the
 * coefficient (ComputeCoefs). One deliberate difference: the applet's
 * ComputeCoef uses unsigned distances, so a centre dragged beyond the
 * meet point would jump back inside when a corner next moves. Here the
 * coefficient is signed, so such a centre stays where it was put; inside
 * the segment vertex-to-meet the two agree exactly.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoCirclesInParallelogramCore. Positions
 * are plain data; functions return new positions and never change theirs.
 */
const TwoCirclesInParallelogramCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const PAD = 8;
  const TOL = 1; // the applet's coincidence test: dist(S, T) < 1
  const COEF_O0 = 0.3;
  const COEF_Q0 = 0.2;
  const COEF_MIN = -0.35; // centre dragged a little past the meet point
  const COEF_MAX = 0.98; // centre nearly at the corner (applet allows 1)
  const HANDLES = ["A", "B", "C", "D", "O", "Q"];
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const reflect = (p, center) => ({ x: 2 * center.x - p.x, y: 2 * center.y - p.y });

  function unit(p) {
    const n = Math.hypot(p.x, p.y);
    return n < EPS ? null : { x: p.x / n, y: p.y / n };
  }

  const clampPoint = (p) => {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, PAD, WIDTH - PAD),
      y: clamp(p.y, PAD, HEIGHT - PAD),
    };
  };

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** Foot of the perpendicular from p to the infinite line ab. */
  function foot(p, a, b) {
    const d = sub(b, a), len2 = dot(d, d);
    if (!len2) return { x: p.x, y: p.y };
    const t = dot(sub(p, a), d) / len2;
    return add(a, mul(d, t));
  }

  function distToLine(p, a, b) {
    const f = foot(p, a, b);
    return dist(p, f);
  }

  /** GeoSDoub.FindAngleBisector(vertex, p, q): where the bisector at
   *  `vertex` meets the line pq. Null for a degenerate angle. */
  function bisectorMeet(vertex, p, q) {
    const u = unit(sub(p, vertex)), v = unit(sub(q, vertex));
    if (!u || !v) return null;
    const dir = add(u, v);
    if (Math.hypot(dir.x, dir.y) < EPS) return null;
    return lineIntersection(vertex, add(vertex, dir), p, q);
  }

  /** The applet's ComputeOnBisector: coef*vertex + (1-coef)*meet. */
  function centreAt(vertex, meet, coef) {
    if (!meet || !Number.isFinite(coef)) return null;
    return {
      x: coef * vertex.x + (1 - coef) * meet.x,
      y: coef * vertex.y + (1 - coef) * meet.y,
    };
  }

  /**
   * The coefficient of the point `p` on the bisector at `vertex` whose meet
   * with the opposite side is `meet`, signed: 0 at the meet, 1 at the
   * vertex (the applet's unsigned ComputeCoef agrees on the segment).
   */
  function coefForPoint(vertex, meet, p) {
    if (!meet || !finite(p)) return NaN;
    const d = sub(meet, vertex), len2 = dot(d, d);
    if (!len2) return NaN;
    const s = dot(sub(p, vertex), d) / len2; // 0 at vertex, 1 at meet
    return 1 - s;
  }

  /** Intersections of a circle with the infinite line ab: 0, 1 or 2 points. */
  function circleLineIntersections(center, r, a, b) {
    if (!center || !(r > 0)) return [];
    const f = foot(center, a, b);
    const d = dist(center, f);
    if (d > r + 1e-9) return [];
    const h = Math.sqrt(Math.max(0, r * r - d * d));
    const dir = unit(sub(b, a));
    if (!dir || h < 1e-9) return [f];
    return [add(f, mul(dir, h)), sub(f, mul(dir, h))];
  }

  /** Where p lies on line a-b: a is 0, b is 1. */
  function paramOn(p, a, b) {
    const d = sub(b, a), len2 = dot(d, d);
    return len2 ? dot(sub(p, a), d) / len2 : NaN;
  }

  /** Clamp the point V + t*dir into the (extended) board rectangle. */
  function clampAlongLine(v, dir, p) {
    let tLo = -Infinity, tHi = Infinity;
    const slab = (start, delta, lo, hi) => {
      if (Math.abs(delta) < 1e-12) return start >= lo && start <= hi;
      let x = (lo - start) / delta, y = (hi - start) / delta;
      if (x > y) { const tmp = x; x = y; y = tmp; }
      tLo = Math.max(tLo, x); tHi = Math.min(tHi, y);
      return true;
    };
    if (!slab(p.x, dir.x, -16, WIDTH + 16) || !slab(p.y, dir.y, -16, HEIGHT + 16)) return p;
    if (tHi < tLo || !Number.isFinite(tLo) || !Number.isFinite(tHi)) return p;
    const len2 = dot(dir, dir);
    const t = dot(sub(p, v), dir) / len2;
    return add(v, mul(dir, clamp(t, tLo, tHi)));
  }

  /** The centre nearest to `raw` on the chosen bisector, and its coefficient. */
  function centreFromPoint(s, name, raw) {
    if (!finite(raw)) return null;
    const vertex = name === "O" ? s.A : s.C;
    const p = name === "O" ? s.D : s.B;
    const q = name === "O" ? s.B : s.D;
    const u = unit(sub(p, vertex)), v = unit(sub(q, vertex));
    const meet = bisectorMeet(vertex, p, q);
    if (!u || !v || !meet) return null;
    const dir = add(u, v);
    const proj = add(vertex, mul(dir, dot(sub(raw, vertex), dir) / dot(dir, dir)));
    const onBoard = clampAlongLine(vertex, dir, proj);
    const coef = clamp(coefForPoint(vertex, meet, onBoard), COEF_MIN, COEF_MAX);
    return { centre: centreAt(vertex, meet, coef), coef: coef };
  }

  /** Every derived point of the drawing, in board units. */
  function compute(s) {
    const empty = {
      ok: false, A: s.A, B: s.B, C: s.C, D: s.D,
      O: null, Q: null, meetO: null, meetQ: null,
      rO: NaN, rQ: NaN, footO: null, footQ: null,
      intsO: [], intsQ: [], S: null, T: null, Snear: null, Tnear: null,
      distST: NaN, coincident: false, hintEnabled: false, showHint: false,
      dOQ: NaN, sumR: NaN, diffR: NaN, paramS: NaN, paramT: NaN,
    };
    if (!finite(s.A) || !finite(s.B) || !finite(s.C) || !finite(s.D)) return empty;
    const meetO = bisectorMeet(s.A, s.D, s.B);
    const meetQ = bisectorMeet(s.C, s.B, s.D);
    const O = centreAt(s.A, meetO, s.coefO);
    const Q = centreAt(s.C, meetQ, s.coefQ);
    if (!O || !Q) return empty;
    // The applet's Compute: radius is the distance to AB (resp. CD).
    const footO = foot(O, s.A, s.B);
    const footQ = foot(Q, s.C, s.D);
    const rO = dist(O, footO);
    const rQ = dist(Q, footQ);
    const intsO = circleLineIntersections(O, rO, s.A, s.C);
    const intsQ = circleLineIntersections(Q, rQ, s.A, s.C);
    // The applet keeps the intersection farther from its own corner: with
    // d0, d1 the two distances it loads index 0 when d0 >= d1, else index 1.
    const farthest = (pts, corner) =>
      pts.length ? pts.reduce((best, p) => (dist(p, corner) > dist(best, corner) ? p : best)) : null;
    const nearest = (pts, corner) =>
      pts.length ? pts.reduce((best, p) => (dist(p, corner) < dist(best, corner) ? p : best)) : null;
    const S = dist(O, s.A) > 1 ? farthest(intsO, s.A) : null;
    const T = dist(Q, s.C) > 1 ? farthest(intsQ, s.C) : null;
    const distST = S && T ? dist(S, T) : NaN;
    const coincident = !!S && !!T && distST < TOL;
    return {
      ok: !!S && !!T,
      A: s.A, B: s.B, C: s.C, D: s.D,
      O: O, Q: Q, meetO: meetO, meetQ: meetQ,
      rO: rO, rQ: rQ, footO: footO, footQ: footQ,
      intsO: intsO, intsQ: intsQ, S: S, T: T,
      Snear: nearest(intsO, s.A), Tnear: nearest(intsQ, s.C),
      distST: distST, coincident: coincident,
      hintEnabled: coincident, showHint: coincident && !!s.hintWanted,
      dOQ: dist(O, Q), sumR: rO + rQ, diffR: Math.abs(rO - rQ),
      paramS: S ? paramOn(S, s.A, s.C) : NaN,
      paramT: T ? paramOn(T, s.A, s.C) : NaN,
    };
  }

  /** The opening picture, placed as the applet's init() places it on a
   *  400x300 canvas: L = floor(min(200,150)/2) = 75, A bottom-left,
   *  B = A + (188, 0), C top-right, D = A + (-38, -150), coefs 0.3 and 0.2. */
  function start(options) {
    const o = options || {};
    const L = Math.floor(Math.min(CENTER.x, CENTER.y) / 2);
    const round15 = Math.round(1.5 * L);
    const given = (name, fallback) => {
      const p = clampPoint(o[name]);
      return p || { x: fallback.x, y: fallback.y };
    };
    return {
      A: given("A", { x: CENTER.x - L, y: CENTER.y + L }),
      B: given("B", { x: CENTER.x + round15, y: CENTER.y + L }),
      C: given("C", { x: CENTER.x + L, y: CENTER.y - L }),
      D: given("D", { x: CENTER.x - round15, y: CENTER.y - L }),
      coefO: Number.isFinite(o.coefO) ? clamp(o.coefO, COEF_MIN, COEF_MAX) : COEF_O0,
      coefQ: Number.isFinite(o.coefQ) ? clamp(o.coefQ, COEF_MIN, COEF_MAX) : COEF_Q0,
      showNames: o.showNames === undefined ? true : !!o.showNames,
      hintWanted: !!o.hintWanted,
      moves: 0,
      explored: false,
    };
  }

  /** The applet's dragging: a corner reflects its opposite through the
   *  fixed centre and levels the side corners; O and Q slide on their
   *  bisectors. Returns a new position, or null for an unknown handle. */
  function place(s, name, raw) {
    const next = {
      A: { x: s.A.x, y: s.A.y }, B: { x: s.B.x, y: s.B.y },
      C: { x: s.C.x, y: s.C.y }, D: { x: s.D.x, y: s.D.y },
      coefO: s.coefO, coefQ: s.coefQ,
      showNames: s.showNames, hintWanted: s.hintWanted,
      moves: s.moves, explored: s.explored,
    };
    if (name === "O" || name === "Q") {
      const got = centreFromPoint(s, name, raw);
      if (!got) return null;
      if (name === "O") next.coefO = got.coef; else next.coefQ = got.coef;
      return next;
    }
    const p = clampPoint(raw);
    if (!p) return null;
    if (name === "A") {
      next.A = p;
      next.C = reflect(p, CENTER);
      next.B = { x: s.B.x, y: p.y };
      next.D = { x: s.D.x, y: next.C.y };
    } else if (name === "B") {
      next.B = p;
      next.D = reflect(p, CENTER);
      next.A = { x: s.A.x, y: p.y };
      next.C = { x: s.C.x, y: next.D.y };
    } else if (name === "C") {
      next.C = p;
      next.A = reflect(p, CENTER);
      next.D = { x: s.D.x, y: p.y };
      next.B = { x: s.B.x, y: next.A.y };
    } else if (name === "D") {
      next.D = p;
      next.B = reflect(p, CENTER);
      next.C = { x: s.C.x, y: p.y };
      next.A = { x: s.A.x, y: next.B.y };
    } else {
      return null;
    }
    return next;
  }

  /** The moves a player can make in this illustration. */
  function legalMoves(state) {
    const c = compute(state);
    const moves = ["A", "B", "C", "D"].map((name) => ({ type: "point", name: name, point: state[name] }));
    if (c.O) moves.push({ type: "point", name: "O", point: c.O });
    if (c.Q) moves.push({ type: "point", name: "Q", point: c.Q });
    moves.push({ type: "names" });
    if (c.coincident) moves.push({ type: "hint" });
    moves.push({ type: "reset" });
    return moves;
  }

  /** The position after a move, or null when the applet would refuse it. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = place(state, m.name, m.point);
    } else if (m.type === "names") {
      next = { ...state, showNames: !state.showNames };
    } else if (m.type === "hint") {
      // The applet's hint checkbox stays disabled until the dots coincide.
      if (!compute(state).coincident) return null;
      next = { ...state, hintWanted: !state.hintWanted };
    } else if (m.type === "reset") {
      next = start({ showNames: state.showNames, hintWanted: state.hintWanted });
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A picture cannot be won or lost: it counts as done once explored,
   *  and in particular when the yellow dots coincide. */
  function result(state) {
    if (!state) return null;
    return compute(state).coincident || state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, PAD, TOL, COEF_O0, COEF_Q0, COEF_MIN, COEF_MAX, HANDLES,
    dist, finite, midpoint, reflect, clampPoint, lineIntersection, foot, distToLine,
    bisectorMeet, centreAt, coefForPoint, circleLineIntersections, paramOn,
    centreFromPoint, compute, start, place, legalMoves, move, result,
  };
})();
