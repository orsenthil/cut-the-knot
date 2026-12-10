"use strict";

/*
 * Viviani in an isosceles triangle — the illustration behind Bogomolny's
 * "Viviani in Isosceles Triangle".
 *
 * ABC is isosceles with AB = AC, and P lies on the base BC. Drop
 * perpendiculars from P to the two equal sides, meeting AB at S and AC at T.
 * The lengths PS and PT change as P slides along the base, but their sum
 * does not: PS + PT is always BT', the altitude from B to AC.
 *
 * The one idea the code relies on is the area split of the whole triangle
 * by the segment AP: area(ABP) + area(ACP) = area(ABC), that is
 * AB*PS/2 + AC*PT/2 = AC*BT'/2. Because AB = AC, the side lengths cancel
 * and PS + PT = BT'. The hint construction (A' the point where the parallel
 * through P to AC meets AB, T' the foot from B on AC, and S' where BT'
 * meets PA') splits the same altitude as PS = BS' and PT = S'T'.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, VivianiIsoscelesCore, so the page loads
 * it with a plain <script> and porting/check-viviani-isosceles.mjs loads
 * it in Node. Positions are plain data {A, B, C, P} in board units; every
 * function returns new objects and never changes what it is given.
 */
const VivianiIsoscelesCore = (() => {
  const EPS = 1e-9;

  const clonePoint = (p) => ({ x: p.x, y: p.y });
  const cloneState = (s) => ({
    A: clonePoint(s.A), B: clonePoint(s.B), C: clonePoint(s.C), P: clonePoint(s.P),
  });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const cross = (a, b, c) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  /** Foot of the perpendicular from p to the infinite line through a, b. */
  function footOnLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return clonePoint(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** Shortest distance from p to the infinite line through a and b. */
  function distToLine(p, a, b) {
    const len = distance(a, b);
    if (len <= EPS) return distance(p, a);
    return Math.abs(cross(a, b, p)) / len;
  }

  /** The point of the segment xy nearest to p. */
  function projectOnSegment(p, x, y) {
    const dx = y.x - x.x, dy = y.y - x.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return clonePoint(x);
    const t = Math.max(0, Math.min(1, ((p.x - x.x) * dx + (p.y - x.y) * dy) / len2));
    return { x: x.x + dx * t, y: y.y + dy * t };
  }

  /** Parameter of p along a->b (0 at a, 1 at b); null for apoint segment. */
  function segmentParameter(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return null;
    return ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  }

  /**
   * Intersection of the lines through (a, b) and (c, d), or null when they
   * are parallel. Computed in the ax + by + c = 0 form, as the applet's
   * Intersect does.
   */
  function lineIntersection(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - b.x * a.y;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - d.x * c.y;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1e-12) return null;
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /**
   * The starting diagram: an isosceles triangle with A at the top and the
   * base BC horizontal, and P a quarter of the way from B to C, at
   * (3*B.x + C.x)/4 on the base — the same relative place P starts in.
   */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return {
        A: clonePoint(o.points.A), B: clonePoint(o.points.B),
        C: clonePoint(o.points.C), P: clonePoint(o.points.P),
      };
    }
    const A = { x: 200, y: 42 };
    const B = { x: 338, y: 258 };
    const C = { x: 62, y: 258 };
    const P = { x: (3 * B.x + C.x) / 4, y: B.y };
    return { A, B, C, P };
  }

  function sides(s) {
    return {
      AB: distance(s.A, s.B),
      AC: distance(s.A, s.C),
      BC: distance(s.B, s.C),
    };
  }

  function isDegenerate(s) {
    const lens = sides(s);
    return (
      Math.abs(cross(s.A, s.B, s.C)) <= 1e-7 ||
      Math.min(lens.AB, lens.AC, lens.BC) <= EPS
    );
  }

  /** Reflect p across the line through A perpendicular to BC. */
  function reflectAcrossAltitude(p, s) {
    const base = sub(s.C, s.B);
    const len = Math.hypot(base.x, base.y);
    if (len <= EPS) return clonePoint(p);
    const u = { x: -base.y / len, y: base.x / len };
    const w = sub(p, s.A);
    const along = dot(w, u);
    return {
      x: s.A.x + 2 * along * u.x - w.x,
      y: s.A.y + 2 * along * u.y - w.y,
    };
  }

  /**
   * A new position with one point moved, under the diagram's constraints:
   * A slides on the horizontal line through A, carrying B, C and P with it
   * so the triangle stays isosceles; B and C slide on the base line, the
   * other end of the base being mirrored in the altitude from A (on a
   * horizontal base this is C.x = 2*A.x - B.x); P slides on the base and
   * is held between B and C. Moving a base end also pulls P back onto the
   * base segment. An unknown name returns the position unchanged.
   */
  function withPoint(s, name, p) {
    const next = cloneState(s);
    if (name === "A") {
      const moved = { x: p.x, y: s.A.y };
      const dx = moved.x - s.A.x;
      next.A = moved;
      next.B = { x: s.B.x + dx, y: s.B.y };
      next.C = { x: s.C.x + dx, y: s.C.y };
      next.P = { x: s.P.x + dx, y: s.P.y };
      return next;
    }
    if (name === "B") {
      next.B = footOnLine(p, s.B, s.C);
      next.C = reflectAcrossAltitude(next.B, s);
      next.P = projectOnSegment(next.P, next.B, next.C);
      return next;
    }
    if (name === "C") {
      next.C = footOnLine(p, s.B, s.C);
      next.B = reflectAcrossAltitude(next.C, s);
      next.P = projectOnSegment(next.P, next.B, next.C);
      return next;
    }
    if (name === "P") {
      next.P = projectOnSegment(footOnLine(p, s.B, s.C), s.B, s.C);
      return next;
    }
    return next;
  }

  /** Everything the page draws and describes, for one position. */
  function measurements(s) {
    const lens = sides(s);
    const scale = Math.max(lens.AB, lens.AC, lens.BC);
    const degenerate = isDegenerate(s);
    const S = footOnLine(s.P, s.A, s.B);
    const T = footOnLine(s.P, s.A, s.C);
    const Tp = footOnLine(s.B, s.A, s.C);

    // The hint: A' where the parallel through P to AC meets AB, and S'
    // where BT' meets PA'. Too close to B the second line is meaningless,
    // so the hint points are null there.
    let Ap = null;
    let Sp = null;
    if (!degenerate && distance(s.P, s.B) >= 1) {
      const throughP = { x: s.P.x + (s.C.x - s.A.x), y: s.P.y + (s.C.y - s.A.y) };
      Ap = lineIntersection(s.P, throughP, s.A, s.B);
      if (Ap) Sp = lineIntersection(s.B, Tp, s.P, Ap);
    }

    const baseParam = segmentParameter(s.P, s.B, s.C);
    const onBase =
      baseParam !== null &&
      baseParam >= -1e-9 && baseParam <= 1 + 1e-9 &&
      distToLine(s.P, s.B, s.C) <= 1e-7 * Math.max(1, scale);
    const isosceles = Math.abs(lens.AB - lens.AC) <= 1e-7 * Math.max(1, scale);

    const len = {
      PS: distance(s.P, S),
      PT: distance(s.P, T),
      BTp: distance(s.B, Tp),
      BSprime: Sp ? distance(s.B, Sp) : null,
      SpTp: Sp ? distance(Sp, Tp) : null,
      ApP: Ap ? distance(Ap, s.P) : null,
      BAp: Ap ? distance(s.B, Ap) : null,
      TpT: distance(Tp, T),
      PSp: Sp ? distance(s.P, Sp) : null,
    };
    len.sum = len.PS + len.PT;

    const area = (p, q, r) => Math.abs(cross(p, q, r)) / 2;
    return {
      A: clonePoint(s.A), B: clonePoint(s.B),
      C: clonePoint(s.C), P: clonePoint(s.P),
      S, T, Tp, Ap, Sp,
      sides: lens,
      lengths: len,
      degenerate,
      isosceles,
      onBase,
      baseParam,
      scale,
      areas: {
        ABC: area(s.A, s.B, s.C),
        ABP: area(s.A, s.B, s.P),
        ACP: area(s.A, s.C, s.P),
      },
      params: {
        SOnAB: segmentParameter(S, s.A, s.B),
        TOnAC: segmentParameter(T, s.A, s.C),
        TpOnAC: segmentParameter(Tp, s.A, s.C),
        ApOnAB: Ap ? segmentParameter(Ap, s.A, s.B) : null,
        SpOnBTp: Sp ? segmentParameter(Sp, s.B, Tp) : null,
      },
    };
  }

  function approx(a, b, tol) {
    return a !== null && b !== null && Number.isFinite(a) && Number.isFinite(b) &&
      Math.abs(a - b) <= tol;
  }

  function perpendicular(u, v, tol) {
    const du = Math.hypot(u.x, u.y), dv = Math.hypot(v.x, v.y);
    if (du <= EPS || dv <= EPS) return true;
    return Math.abs(dot(u, v)) <= tol * du * dv;
  }

  /**
   * Each stated claim at this position, measured honestly: a claim is
   * false here when its configuration is not met (a non-isosceles
   * triangle, or P off the base segment), not merely when the numbers
   * happen to disagree.
   */
  function claims(s) {
    const m = measurements(s);
    if (m.degenerate) {
      return {
        perpendicularFeet: false, sumEqualsAltitude: false,
        areaDecomposition: false, areaEquation: false,
        hintLengths: false, hintRectangle: false, baPrimeIsosceles: false,
        apOnSegment: false, spBetween: false,
      };
    }
    const tol = 1e-7 * Math.max(1, m.scale);
    const dotTol = 1e-7;
    const hasHint = m.Ap && m.Sp;
    const between = (t) => t !== null && t >= -1e-9 && t <= 1 + 1e-9;
    return {
      perpendicularFeet:
        perpendicular(sub(m.S, m.P), sub(s.B, s.A), dotTol) &&
        perpendicular(sub(m.T, m.P), sub(s.C, s.A), dotTol) &&
        perpendicular(sub(m.Tp, s.B), sub(s.C, s.A), dotTol),
      sumEqualsAltitude:
        m.isosceles && m.onBase && approx(m.lengths.sum, m.lengths.BTp, tol),
      areaDecomposition:
        m.onBase &&
        approx(m.areas.ABP + m.areas.ACP, m.areas.ABC, tol),
      areaEquation:
        m.onBase &&
        approx(
          m.sides.AB * m.lengths.PS + m.sides.AC * m.lengths.PT,
          m.sides.AC * m.lengths.BTp,
          tol * Math.max(1, m.scale),
        ),
      hintLengths:
        Boolean(hasHint) &&
        approx(m.lengths.PS, m.lengths.BSprime, tol) &&
        approx(m.lengths.PT, m.lengths.SpTp, tol),
      hintRectangle:
        Boolean(hasHint) &&
        approx(m.lengths.PT, m.lengths.SpTp, tol) &&
        approx(m.lengths.TpT, m.lengths.PSp, tol) &&
        perpendicular(sub(m.Tp, m.T), sub(m.P, m.T), dotTol) &&
        perpendicular(sub(m.Sp, m.Tp), sub(m.T, m.Tp), dotTol),
      baPrimeIsosceles:
        Boolean(hasHint) && approx(m.lengths.BAp, m.lengths.ApP, tol),
      apOnSegment: Boolean(m.Ap) && between(m.params.ApOnAB),
      spBetween: Boolean(m.Sp) && between(m.params.SpOnBTp),
    };
  }

  /** Sum of the distances from q to the three side lines of triangle s. */
  function sideDistanceSum(s, q) {
    return (
      distToLine(q, s.B, s.C) +
      distToLine(q, s.C, s.A) +
      distToLine(q, s.A, s.B)
    );
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    start, withPoint, measurements, claims, sides, isDegenerate,
    footOnLine, distToLine, projectOnSegment, segmentParameter,
    lineIntersection, sideDistanceSum, result,
  };
})();
