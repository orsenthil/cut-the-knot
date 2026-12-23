"use strict";

/*
 * Two Tangent Circles in a Parallelogram — the geometry behind Alexander
 * Bogomolny's applet TwoTangentCirclesInPara (a "Mathematical Droodle").
 *
 * ABCD is a parallelogram (in that order). O is the centre of a circle
 * inscribed in angle BAD: O lies on the bisector at A and its radius is the
 * distance from O to the line AB (therefore also the distance to AD). The
 * circle meets the diagonal AC twice; T is the meeting point farther from A.
 * Q is then defined as the meeting point of the line OT with the bisector at
 * C, and the second circle has centre Q and radius its distance to CD, so it
 * is inscribed in angle BCD. The surprise is that this second circle passes
 * through T (its radius equals QT), so the two circles are tangent at T, and
 * that as O slides along its bisector the line joining the centres keeps both
 * its direction and its length.
 *
 * Centres are stored the applet's way for O: a coefficient with
 * centre = coef * vertex + (1 - coef) * (meet of the bisector with the
 * opposite side DB). The applet starts with Coef = 0.3. Dragging a corner
 * reflects the opposite corner through the fixed canvas centre and levels
 * the neighbouring corners' heights (UpdatePoints), keeping AB horizontal;
 * dragging O is restricted to the A-bisector line and re-derives the
 * coefficient (ComputeCoef). One deliberate difference, shared with the
 * sibling TwoCirclesInParallelogram port: the applet's ComputeCoef uses
 * unsigned distances, so a centre dragged beyond the meet point would jump
 * back inside when a corner next moves. Here the coefficient is signed, so
 * such a centre stays where it was put; inside the segment from the vertex
 * to the meet point the two agree exactly.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoTangentCirclesInParaCore. Positions are
 * plain data; functions return new positions and never change theirs.
 */
const TwoTangentCirclesInParaCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const PAD = 8;
  const COEF0 = 0.3;
  const COEF_MIN = -0.35; // centre dragged a little past the meet point
  const COEF_MAX = 0.98; // centre nearly at the corner (applet allows 1)
  const HANDLES = ["A", "B", "C", "D", "O"];
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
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
    const det = rx * sy - ry * sx;
    if (Math.abs(det) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** GeoSDoub.NearestPoint(p, a, b): projection of p onto the line ab, with
   *  the applet's 0.1 guard: a point within sqrt(0.1) of a is returned as is. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const d = sub(b, a), len2 = dot(d, d);
    if (!len2) return copy(p);
    const t = dot(sub(p, a), d) / len2;
    return add(a, mul(d, t));
  }

  const foot = nearestPoint;

  function distToLine(p, a, b) {
    return dist(p, nearestPoint(p, a, b));
  }

  /** GeoSDoub.FindAngleBisector(vertex, p, q): the point where the bisector
   *  at `vertex` meets the line pq. Null for a degenerate angle. */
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
   * The signed coefficient of the point `p` on the bisector at `vertex`
   * whose meet with the opposite side is `meet`: 0 at the meet, 1 at the
   * vertex. (The applet's unsigned ComputeCoef agrees on the segment.)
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

  /** Clamp the point V + t*dir into the (slightly extended) board rectangle. */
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

  /** InsideTest.IsInside(p, a, b): (p-a)·(p-b) <= 0 — p between a and b. */
  function isInside(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** The (undirected) inclination of a vector, in [0, PI). */
  function lineAngle(v) {
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return NaN;
    let a = Math.atan2(v.y, v.x);
    if (a < 0) a += Math.PI;
    if (a >= Math.PI) a -= Math.PI;
    return a;
  }

  /** The centre nearest to `raw` on the A-bisector, and its coefficient. */
  function centreFromPoint(s, raw) {
    if (!finite(raw)) return null;
    const vertex = s.A, p = s.D, q = s.B;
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
      O: null, Q: null, T: null, meetO: null, meetQ: null,
      rO: NaN, rQ: NaN, segA: null, segB: null,
      dOQ: NaN, sumR: NaN, diffR: NaN, paramT: NaN,
      AO: NaN, CQ: NaN, signedSum: NaN, kTheory: NaN,
      tangentResidual: NaN, collinearResidual: NaN, centerAngle: NaN,
    };
    if (!finite(s.A) || !finite(s.B) || !finite(s.C) || !finite(s.D)) return empty;
    const meetO = bisectorMeet(s.A, s.D, s.B);
    const meetQ = bisectorMeet(s.C, s.B, s.D);
    const O = centreAt(s.A, meetO, s.coef);
    if (!O) return empty;
    /* The applet's Compute returns at once when O is within 1 of A. */
    if (dist(s.A, O) < 1) return Object.assign({}, empty, { O: O, meetO: meetO, meetQ: meetQ });
    // The applet's Compute: radius is the distance to AB.
    const rO = dist(O, nearestPoint(O, s.A, s.B));
    const ints = circleLineIntersections(O, rO, s.A, s.C);
    if (!ints.length) return Object.assign({}, empty, { O: O, meetO: meetO, meetQ: meetQ, rO: rO });
    // The applet keeps the intersection farther from A.
    const T = ints.reduce((best, p) =>
      (dist(p, s.A) > dist(best, s.A) ? p : best));
    if (!meetQ) return Object.assign({}, empty, { O: O, T: T, meetO: meetO, rO: rO });
    // Q: the meeting of the line through O and T with the C-bisector. For a
    // rhombus the diagonal itself is both bisectors, the two lines coincide
    // and the meeting is undefined; there Q is the image of O under the
    // homothety centred at T that sends A to C, which is the same point the
    // lines would give for a neighbouring non-rhombus parallelogram.
    let Q = lineIntersection(O, T, s.C, meetQ);
    if (Q) {
      const u = sub(T, O), v = sub(meetQ, s.C);
      const sin = Math.abs(u.x * v.y - u.y * v.x) /
        Math.max(EPS, Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
      if (sin < 1e-9) Q = null;
    }
    if (!Q) {
      const lam = paramOn(T, s.A, s.C);
      if (!(Math.abs(lam) > 1e-12)) {
        return Object.assign({}, empty, { O: O, T: T, meetO: meetO, meetQ: meetQ, rO: rO });
      }
      const f = -(1 - lam) / lam;
      Q = { x: T.x + f * (O.x - T.x), y: T.y + f * (O.y - T.y) };
    }
    if (!Q) return Object.assign({}, empty, { O: O, T: T, meetO: meetO, meetQ: meetQ, rO: rO });
    const rQ = dist(Q, nearestPoint(Q, s.C, s.D));

    /* The segment joining the two extreme points among O, Q and T: this is
     * what the applet's DrawLine draws for the line of centres. */
    let segA = O, segB = Q;
    if (isInside(Q, O, T)) { segA = O; segB = T; }
    else if (isInside(T, O, Q)) { segA = O; segB = Q; }
    else { segA = Q; segB = T; }

    /* Signed distances along the two (parallel) bisectors, positive into
     * the angle at each corner, and the closed form their sum must take for
     * a parallelogram of sides a = AB, b = AD and half-angle h at A:
     *   AO_signed + CQ_signed = ((a+b) - 2*sqrt(a*b)*sin(h)) / cos(h). */
    const uA = unit(sub(s.B, s.A)), vA = unit(sub(s.D, s.A));
    const uC = unit(sub(s.B, s.C)), vC = unit(sub(s.D, s.C));
    let signedSum = NaN, kTheory = NaN;
    if (uA && vA && uC && vC) {
      const dirA = unit(add(uA, vA)), dirC = unit(add(uC, vC));
      if (dirA && dirC) {
        signedSum = dot(sub(O, s.A), dirA) + dot(sub(Q, s.C), dirC);
      }
      const cosT = clamp(dot(uA, vA), -1, 1);
      const h = Math.acos(cosT) / 2;
      if (Math.abs(Math.cos(h)) > EPS) {
        kTheory = ((dist(s.A, s.B) + dist(s.A, s.D)) -
          2 * Math.sqrt(dist(s.A, s.B) * dist(s.A, s.D)) * Math.sin(h)) / Math.cos(h);
      }
    }

    return {
      ok: true,
      A: s.A, B: s.B, C: s.C, D: s.D,
      O: O, Q: Q, T: T, meetO: meetO, meetQ: meetQ,
      rO: rO, rQ: rQ, segA: segA, segB: segB,
      dOQ: dist(O, Q), sumR: rO + rQ, diffR: Math.abs(rO - rQ),
      paramT: paramOn(T, s.A, s.C),
      AO: dist(s.A, O), CQ: dist(s.C, Q),
      signedSum: signedSum, kTheory: kTheory,
      tangentResidual: dist(Q, T) - rQ,
      collinearResidual: cross(O, Q, T),
      centerAngle: lineAngle(sub(Q, O)),
    };
  }

  /** The opening picture, placed as the applet's init() places it on a
   *  400x300 canvas: L = floor(min(200,150)/2) = 75, A bottom-left,
   *  B = A + (188, 0), C top-right, D = A + (-38, -150), Coef = 0.3. */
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
      coef: Number.isFinite(o.coef) ? clamp(o.coef, COEF_MIN, COEF_MAX) : COEF0,
      showNames: o.showNames === undefined ? true : !!o.showNames,
      moves: 0,
      explored: false,
    };
  }

  /** The applet's dragging: a corner reflects its opposite through the fixed
   *  centre and levels the neighbouring corners; O slides on the A-bisector.
   *  Returns a new position, or null for an unknown handle. */
  function place(s, name, raw) {
    const next = {
      A: { x: s.A.x, y: s.A.y }, B: { x: s.B.x, y: s.B.y },
      C: { x: s.C.x, y: s.C.y }, D: { x: s.D.x, y: s.D.y },
      coef: s.coef, showNames: s.showNames,
      moves: s.moves, explored: s.explored,
    };
    if (name === "O") {
      const got = centreFromPoint(s, raw);
      if (!got) return null;
      next.coef = got.coef;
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
    const moves = ["A", "B", "C", "D"].map((name) => ({ type: "point", name: name, point: state[name] }));
    const g = compute(state);
    if (g.O) moves.push({ type: "point", name: "O", point: g.O });
    moves.push({ type: "names" });
    moves.push({ type: "reset" });
    return moves;
  }

  /** The position after a move, or null when the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = place(state, m.name, m.point);
    } else if (m.type === "names") {
      next = Object.assign({}, state, { showNames: !state.showNames });
    } else if (m.type === "reset") {
      next = start({ showNames: state.showNames });
    }
    if (!next) return null;
    return Object.assign({}, next, { moves: state.moves + 1, explored: true });
  }

  /** The line under the drawing. An illustration has no winner to announce. */
  function describe(s) {
    const g = compute(s);
    if (!g.ok) {
      return "Drag the centre O away from corner A so both circles can be drawn.";
    }
    const r = (v) => Math.round(v);
    const past = g.paramT < 0 || g.paramT > 1
      ? " T has slid past the end of the diagonal, so the touch is now inside one circle."
      : "";
    return `The circles touch at T on the diagonal AC. The line joining the centres ` +
      `is ${r(g.dOQ)} units long — slide O and it keeps the same length and slant.${past}`;
  }

  /** A picture cannot be won or lost: it counts as done once explored. */
  function result(state) {
    if (!state) return null;
    return state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, PAD, COEF0, COEF_MIN, COEF_MAX, HANDLES,
    dist, sqDist, finite, copy, sub, add, mul, dot, cross, clamp, reflect,
    clampPoint, lineIntersection, nearestPoint, foot, distToLine,
    bisectorMeet, centreAt, coefForPoint, circleLineIntersections, paramOn,
    clampAlongLine, isInside, lineAngle, centreFromPoint,
    compute, start, place, legalMoves, move, describe, result,
  };
})();
