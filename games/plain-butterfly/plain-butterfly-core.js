"use strict";

/*
 * Plain Butterfly — the geometry in Alexander Bogomolny's applet PlainButterfly
 * (cut-the-knot.org/Curriculum/Geometry/PlainButterfly.shtml).
 *
 * The applet draws a circle, four points A, B, C, D on it and the two
 * diagonals AB and CD. Their crossing M is forced onto the vertical diameter
 * through the centre O: dragging A or B re-places C on the circle so that C,
 * D and M stay in line; dragging C or D re-places B so that A, B and M stay
 * in line. PQ is the horizontal line through M. AD meets PQ at X and BC
 * meets PQ at Y. The theorem on the page says MX = MY, even when M lies
 * outside the circle. The second pair of opposite sides, AC and BD, meets
 * PQ at U and V with MU = MV as well.
 *
 * The key idea is that M is a diagonal point of a cyclic quadrangle and PQ
 * is perpendicular to OM; the involution cut out on that line by the pencil
 * of conics through A, B, C, D has M as one fixed point, so both pairs of
 * opposite sides are symmetric about M. This file is the logic and nothing
 * else: no document, no window, no storage. It defines one global,
 * PlainButterflyCore, so the page loads it with a plain <script> and
 * porting/check-plain-butterfly.mjs loads it in Node. The position is plain
 * data; every function returns a new position and leaves its input alone.
 */
const PlainButterflyCore = (() => {
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

  /*
   * GeoSDoub.Intersect(P1,P2,P3,P4), transcribed from the bytecode: write
   * each line as a*x + b*y + c = 0, then divide by the determinant. The
   * applet treats |det| <= 1 as parallel and returns a NaN point, so lines
   * that are almost parallel silently keep the old X/Y after a drag.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) <= 1) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** The same intersection with a mathematical (not pixel-clipped) tolerance. */
  function intersectExact(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /* GeoSDoub.IntersectX(DoubLine,DoubCircle): x = k*y + b. */
  function intersectX(p, q, circle) {
    const k = (p.x - q.x) / (p.y - q.y);
    const b = q.x - k * q.y;
    const A = k * k + 1;
    const B = k * (b - circle.x) - circle.y;
    const C = circle.y * circle.y + (b - circle.x) ** 2 - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const s = Math.sqrt(Math.max(0, disc));
    const t1 = (-B + s) / A, t2 = (-B - s) / A;
    return [
      { x: k * t1 + b, y: t1 },
      { x: k * t2 + b, y: t2 },
    ];
  }

  /* GeoSDoub.IntersectY(DoubLine,DoubCircle): y = k*x + b. */
  function intersectY(p, q, circle) {
    const k = (p.y - q.y) / (p.x - q.x);
    const b = q.y - k * q.x;
    const A = k * k + 1;
    const B = k * (b - circle.y) - circle.x;
    const C = circle.x * circle.x + (b - circle.y) ** 2 - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const s = Math.sqrt(Math.max(0, disc));
    const t1 = (-B + s) / A, t2 = (-B - s) / A;
    return [
      { x: t1, y: k * t1 + b },
      { x: t2, y: k * t2 + b },
    ];
  }

  /** GeoSDoub.Intersect(DoubLine,DoubCircle), with the applet's 1-unit switch. */
  function lineCircle(p, q, circle) {
    if (Math.abs(p.y - q.y) > 1) return intersectX(p, q, circle);
    if (Math.abs(p.x - q.x) > 1) return intersectY(p, q, circle);
    return null;
  }

  /** Compute()'s Axis: the vertical diameter, from y = 0 to canvas height. */
  function verticalAxis(s) {
    return { p: { x: s.center.x, y: 0 }, q: { x: s.center.x, y: s.height } };
  }

  /** CTKMoveableDoub.RestrictToCircle(3) during a drag: project onto the circle. */
  function onCircle(circle, p) {
    const dx = p.x - circle.x, dy = p.y - circle.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return { x: circle.x + circle.r, y: circle.y };
    return { x: circle.x + circle.r * dx / d, y: circle.y + circle.r * dy / d };
  }

  /** PointOnCircle(circle, angle); RestrictToCircle only sets a drag constraint. */
  function pointOnCircle(circle, angle) {
    return {
      x: circle.x + circle.r * Math.cos(angle),
      y: circle.y + circle.r * Math.sin(angle),
    };
  }

  /** Other(pair, reference): the applet's 1-pixel test, not "the farther one". */
  function other(pair, reference) {
    if (!pair || !pair.length) return null;
    return dist(pair[0], reference) < 1 ? pair[1] : pair[0];
  }

  /** The horizontal PQ the applet builds through M (M to M + 200 in x). */
  function horizontalThrough(m) {
    return { p: { x: m.x, y: m.y }, q: { x: m.x + 200, y: m.y } };
  }

  /** Circle crossings with PQ; the applet's two assignment branches are equal. */
  function circleCrossings(pq, circle) {
    const pair = lineCircle(pq.p, pq.q, circle);
    if (!pair) return { P: null, Q: null };
    /* Deliberately not sorted by x: init() assigns P = pair[0], Q = pair[1]
     * in both branches of its dcmpg test, a harmless leftover. */
    return { P: pair[0], Q: pair[1] };
  }

  /** AdjustPoint(A,B,C,D): the initial construction (and the port's Reset). */
  function adjustInitial(s) {
    const axis = verticalAxis(s);
    const m = intersect(axis.p, axis.q, s.A, s.B);
    if (!finite(m)) return s;
    const M = { x: m.x, y: m.y };
    const PQ = horizontalThrough(M);
    const { P, Q } = circleCrossings(PQ, s.circle);
    const Dpoint = other(lineCircle(s.C, M, s.circle), s.C);
    if (!Dpoint) return { ...s, M, PQ, P, Q };
    const D = { x: Dpoint.x, y: Dpoint.y };
    return {
      ...s, M, PQ, P, Q, D,
      X: intersect(PQ.p, PQ.q, s.A, D),
      Y: intersect(PQ.p, PQ.q, s.B, s.C),
    };
  }

  /**
   * AdjustPointWithMove: the argument order depends on which diagonal was
   * dragged. Moving A or B calls it (D,C,B,A); moving C or D calls it
   * (A,B,C,D). In every case M is Axis ∩ the diagonal that was NOT dragged,
   * the other vertex on the dragged diagonal is replaced, and X/Y come from
   * the two opposite sides AD and BC. A failed intersection leaves the old
   * X or Y in place, exactly as the applet does.
   */
  function adjustAfterMove(s, moved) {
    const upper = moved === "A" || moved === "B";
    const p1 = upper ? s.D : s.A;
    const replacedName = upper ? "C" : "B";
    const p2 = s[replacedName];
    const p3 = upper ? s.B : s.C;
    const p4 = upper ? s.A : s.D;
    const axis = verticalAxis(s);
    const m = intersect(axis.p, axis.q, p3, p4);
    if (!finite(m)) return s;
    const M = { x: m.x, y: m.y };
    const PQ = horizontalThrough(M);
    const { P, Q } = circleCrossings(PQ, s.circle);
    const sec = lineCircle(p1, M, s.circle);
    const far = other(sec, p1);
    const replaced = far ? { x: far.x, y: far.y } : p2;
    let X = intersect(PQ.p, PQ.q, p1, p4);
    let Y = intersect(PQ.p, PQ.q, replaced, p3);
    if (!finite(X)) X = s.X;
    if (!finite(Y)) Y = s.Y;
    return { ...s, M, PQ, P, Q, X, Y, [replacedName]: replaced };
  }

  /** init(): int width/2, int height/2, r = int(min(w,h)/2) - 2*50. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 640 : o.width;
    const height = o.height === undefined ? 414 : o.height;
    const radius = Math.trunc(Math.min(width, height) / 2) - 100;
    const center = { x: Math.trunc(width / 2), y: Math.trunc(height / 2) };
    const circle = { x: center.x, y: center.y, r: radius };
    const base = {
      width, height, center, radius, circle,
      A: o.A ? { x: o.A.x, y: o.A.y } : pointOnCircle(circle, 3.5342917352885173),
      B: o.B ? { x: o.B.x, y: o.B.y } : pointOnCircle(circle, 0.7853981633974483),
      C: o.C ? { x: o.C.x, y: o.C.y } : pointOnCircle(circle, -1.0471975511965976),
      D: o.D ? { x: o.D.x, y: o.D.y } : { x: 0, y: 0 },
      M: { x: 0, y: 0 }, P: null, Q: null, PQ: null, X: null, Y: null,
      flags: {
        showNames: Boolean(o.flags && o.flags.showNames),
        showAxis: Boolean(o.flags && o.flags.showAxis),
        showStatement: Boolean(o.flags && o.flags.showStatement),
        addColor: Boolean(o.flags && o.flags.addColor),
      },
    };
    return adjustInitial(base);
  }

  /** WhatToKeepOnCircle + ActOnMove for one dragged vertex. */
  function withPoint(s, name, p) {
    if (!["A", "B", "C", "D"].includes(name)) return s;
    const placed = onCircle(s.circle, p);
    return adjustAfterMove({ ...s, [name]: placed }, name);
  }

  /** The panel's four checkboxes change drawing only, never the geometry. */
  function withOption(s, name, value) {
    if (!Object.prototype.hasOwnProperty.call(s.flags, name)) return s;
    return { ...s, flags: { ...s.flags, [name]: Boolean(value) } };
  }

  /** The applet had no reset button; this restores its fixed opening figure. */
  function reset(s) {
    return start({ width: s.width, height: s.height, flags: s.flags });
  }

  /** The second pair of opposite sides, AC and BD, on the same line PQ. */
  function measurements(s) {
    const line = s.PQ || { p: { x: s.M.x, y: s.M.y - 1 }, q: { x: s.M.x, y: s.M.y + 1 } };
    const U = intersect(line.p, line.q, s.A, s.C);
    const V = intersect(line.p, line.q, s.B, s.D);
    const X = s.X, Y = s.Y;
    const direction = sub(line.q, line.p);
    const om = sub(s.M, s.center);
    const tol = 1e-6 * Math.max(1, Math.abs(s.radius));
    return {
      X, Y, U, V,
      mx: finite(X) ? dist(s.M, X) : NaN,
      my: finite(Y) ? dist(s.M, Y) : NaN,
      mu: finite(U) ? dist(s.M, U) : NaN,
      mv: finite(V) ? dist(s.M, V) : NaN,
      cx: finite(X) ? dist(s.center, X) : NaN,
      cy: finite(Y) ? dist(s.center, Y) : NaN,
      /* The applet's starting condition: M on the vertical diameter, PQ flat. */
      onAxis: Math.abs(s.M.x - s.center.x) <= tol &&
        Math.abs(direction.y) <= tol * Math.max(1, Math.abs(direction.x)),
      /* Does PQ cut the segment between the two named vertices? */
      crossesAD: finite(X) && segmentContains(X, s.A, s.D),
      crossesBC: finite(Y) && segmentContains(Y, s.B, s.C),
      crossesAC: finite(U) && segmentContains(U, s.A, s.C),
      crossesBD: finite(V) && segmentContains(V, s.B, s.D),
    };
  }

  function segmentContains(p, a, b) {
    const d = sub(b, a);
    const len2 = d.x * d.x + d.y * d.y;
    if (len2 < EPS) return false;
    const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / len2;
    return t > 1e-9 && t < 1 - 1e-9;
  }

  /** The page's plain claim MX = MY for the current figure. */
  function plainClaim(s) {
    const m = measurements(s);
    const tol = 1e-6 * Math.max(1, Math.abs(s.radius));
    return {
      defined: finite(m.X) && finite(m.Y),
      mx: m.mx, my: m.my,
      equal: finite(m.X) && finite(m.Y) && Math.abs(m.mx - m.my) <= tol,
      onAxis: m.onAxis,
      measurements: m,
    };
  }

  /** The page's "two pairs of points equidistant from M" claim. */
  function bothPairs(s) {
    const m = measurements(s);
    const tol = 1e-6 * Math.max(1, Math.abs(s.radius));
    const ready = [m.X, m.Y, m.U, m.V].every(finite);
    return {
      defined: ready,
      mx: m.mx, my: m.my, mu: m.mu, mv: m.mv,
      first: ready && Math.abs(m.mx - m.my) <= tol,
      second: ready && Math.abs(m.mu - m.mv) <= tol,
      /* "one pair crossed by L, the other not" — true of the illustration. */
      illustration: m.crossesAD && m.crossesBC && !m.crossesAC && !m.crossesBD,
      bothCrossed: m.crossesAD && m.crossesBC && m.crossesAC && m.crossesBD,
      measurements: m,
    };
  }

  /** Foot of the perpendicular from O onto the line p-q (Theorem 2's T). */
  function footOnLine(circle, p, q) {
    const d = sub(q, p);
    const len2 = d.x * d.x + d.y * d.y;
    if (len2 < EPS) return null;
    const t = ((circle.x - p.x) * d.x + (circle.y - p.y) * d.y) / len2;
    return { x: p.x + t * d.x, y: p.y + t * d.y };
  }

  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /**
   * Theorem 1 on the page: for each of the three diagonal points M of a
   * cyclic quadrangle, the line through M perpendicular to OM cuts every
   * pair of opposite sides at points symmetric about M.
   */
  function theoremOne(circle, A, B, C, D) {
    const pts = { A, B, C, D };
    const diagonals = [
      ["AB", "CD", intersectExact(A, B, C, D)],
      ["AC", "BD", intersectExact(A, C, B, D)],
      ["AD", "BC", intersectExact(A, D, B, C)],
    ];
    const pairs = [["AB", "CD"], ["AD", "BC"], ["AC", "BD"]];
    return diagonals.map(([name, , M]) => {
      if (!finite(M)) return { M: null, name, defined: false, equal: false };
      const om = sub(M, circle);
      const len = Math.hypot(om.x, om.y);
      if (len < EPS) return { M, name, defined: false, equal: false };
      const u = { x: -om.y / len, y: om.x / len };
      const line = { p: { x: M.x - 1000 * u.x, y: M.y - 1000 * u.y },
                     q: { x: M.x + 1000 * u.x, y: M.y + 1000 * u.y } };
      const sides = pairs.map(([s1, s2]) => {
        const [a1, b1] = s1.split(""), [a2, b2] = s2.split("");
        const P = intersectExact(line.p, line.q, pts[a1], pts[b1]);
        const Q = intersectExact(line.p, line.q, pts[a2], pts[b2]);
        if (!finite(P) || !finite(Q)) return { d1: NaN, d2: NaN, equal: false };
        const d1 = dist(M, P), d2 = dist(M, Q);
        return { d1, d2, equal: Math.abs(d1 - d2) <= 1e-5 * (1 + d1) };
      });
      return { M, name, defined: true, sides, equal: sides.every((s) => s.equal) };
    });
  }

  /**
   * Theorem 2 on the page: if the pedal point T of O on any line L is the
   * midpoint of L∩CD and L∩AB, then T also bisects the other two pairs.
   */
  function theoremTwo(circle, A, B, C, D, line) {
    const T = footOnLine(circle, line.p, line.q);
    if (!T) return { defined: false, hypothesis: false, equal: false };
    const on = (X, Y) => intersectExact(line.p, line.q, X, Y);
    const P = on(C, D), Q = on(A, B);
    if (!finite(P) || !finite(Q)) return { defined: false, hypothesis: false, equal: false };
    const mid = midpoint(P, Q);
    const tol = 1e-5 * (1 + dist(P, Q));
    const hypothesis = dist(T, mid) <= tol;
    const pairs = [[B, C, A, D], [A, C, B, D]].map(([a, b, c, d]) => {
      const X = on(a, b), Y = on(c, d);
      if (!finite(X) || !finite(Y)) return { equal: false, d1: NaN, d2: NaN };
      const d1 = dist(T, X), d2 = dist(T, Y);
      return { d1, d2, equal: Math.abs(d1 - d2) <= tol };
    });
    return { defined: true, T, hypothesis, pairs, equal: hypothesis && pairs.every((p) => p.equal) };
  }

  /** An illustration has no win and no loss. */
  function result(/* state */) {
    return null;
  }

  return {
    EPS, dist, finite, sub, intersect, intersectExact, intersectX, intersectY,
    lineCircle, verticalAxis, onCircle, pointOnCircle, other, horizontalThrough,
    circleCrossings, adjustInitial, adjustAfterMove, start, withPoint, withOption,
    reset, measurements, segmentContains, plainClaim, bothPairs, footOnLine,
    theoremOne, theoremTwo, result,
  };
})();
