"use strict";

/*
 * Unexpected Median — two tangent circles and a surprisingly equal pair
 * of segments.
 *
 * A is the point of tangency. The small circle has diameter AE, the big
 * circle has diameter AB, both lying on one horizontal line, and E
 * trisects AB. P is a point of the small circle, the line AP meets the
 * big circle again at C, and D is where BC meets OP, O being the centre
 * of the big circle. The claim is BC = CD.
 *
 * The construction here is closed-form. Put A at one end of a horizontal
 * diameter and write P = A + (dx, dy). The centre of a circle through A
 * and P whose centre also lies on the horizontal line through A is at
 * A + (q, 0) with q = (dx*dx + dy*dy) / (2*dx), which needs dx != 0.
 * Its radius is |q|. The big circle then has radius 3|q|/2, centre
 * A - (3|q|/2, 0) and far end B = A - (3|q|, 0); E = A - (2|q|, 0) is
 * the far end of the small circle's diameter only when q < 0, that is,
 * when P is to the left of A. Line AP meets the big circle again at
 * C = A - (3/2)sign(dx)(P - A): the signed ratio along AP is +3/2 when
 * P is left of A and -3/2 when P is right of A, so the length ratio
 * AC/AP is 3/2 either way but P trisects the segment AC only on the
 * left. D is the intersection of lines BC and OP.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, UnexpectedMedianCore. The position is
 * plain data, {A, P}; functions take a position and return new objects.
 */
const UnexpectedMedianCore = (() => {
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  /** Angle at v between the rays to p and q, in radians. */
  function angleAt(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const wx = q.x - v.x, wy = q.y - v.y;
    const n = Math.hypot(ux, uy) * Math.hypot(wx, wy);
    if (n < EPS) return 0;
    const c = Math.max(-1, Math.min(1, (ux * wx + uy * wy) / n));
    return Math.acos(c);
  }

  /**
   * The starting position: A and P placed so the whole figure fits the
   * board and the small circle lies inside the big one, tangent at A
   * (P is to the left of A, off the diameter line).
   */
  function start(options) {
    const o = options || {};
    if (o.points) return { A: { ...o.points.A }, P: { ...o.points.P } };
    return { A: { x: 305, y: 155 }, P: { x: 196, y: 121 } };
  }

  /** A new position with A or P moved; anything else leaves it alone. */
  function withPoint(state, name, p) {
    const next = { A: { ...state.A }, P: { ...state.P } };
    if (name !== "A" && name !== "P") return next;
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** Intersection of lines (p1,p2) and (p3,p4), or null if parallel/coincident. */
  function lineIntersection(p1, p2, p3, p4) {
    const rx = p2.x - p1.x, ry = p2.y - p1.y;
    const sx = p4.x - p3.x, sy = p4.y - p3.y;
    const det = rx * sy - ry * sx;
    const scale = Math.hypot(rx, ry) * Math.hypot(sx, sy);
    if (!scale || Math.abs(det) <= 1e-12 * scale) return null;
    const t = ((p3.x - p1.x) * sy - (p3.y - p1.y) * sx) / det;
    return { x: p1.x + rx * t, y: p1.y + ry * t };
  }

  /**
   * Everything derived from {A, P}: both circles, the points B, C, D, E,
   * and the lengths, ratios and angles the picture makes claims about.
   * Points that do not exist in a degenerate position are null.
   */
  function compute(state) {
    const A = { x: state.A.x, y: state.A.y };
    const P = { x: state.P.x, y: state.P.y };
    const dx = P.x - A.x;
    const dy = P.y - A.y;
    const ap = Math.hypot(dx, dy);

    const coincident = ap <= EPS;
    const vertical = !coincident && Math.abs(dx) <= EPS;
    const onDiameter = !coincident && !vertical && Math.abs(dy) <= EPS;

    let Q = null, O = null, B = null, E = null, C = null, D = null;
    let smallRadius = null, bigRadius = null;

    if (!coincident && !vertical) {
      const q = (dx * dx + dy * dy) / (2 * dx);
      smallRadius = Math.abs(q);
      bigRadius = (3 * smallRadius) / 2;
      Q = { x: A.x + q, y: A.y };
      O = { x: A.x - bigRadius, y: A.y };
      B = { x: A.x - 2 * bigRadius, y: A.y };
      E = { x: A.x - 2 * smallRadius, y: A.y };
      const t = dx < 0 ? 1.5 : -1.5;
      C = { x: A.x + t * dx, y: A.y + t * dy };
      if (!onDiameter) {
        D = lineIntersection(B, C, O, P);
      }
    }

    const len = (p, q2) => (p && q2 ? dist(p, q2) : null);
    const lengths = {
      AE: len(A, E), EB: len(E, B), AB: len(A, B),
      AP: ap, AC: len(A, C), PC: len(P, C),
      BC: len(B, C), CD: len(C, D), BD: len(B, D),
      OP: len(O, P), OD: len(O, D), PD: len(P, D),
      OE: len(O, E), OB: len(O, B), EP: len(E, P),
    };
    const ratio = (a, b) => (a !== null && b !== null && b > EPS ? a / b : null);
    const ratios = {
      AC_AP: ratio(lengths.AC, lengths.AP),
      OP_OD: ratio(lengths.OP, lengths.OD),
      OP_PD: ratio(lengths.OP, lengths.PD),
      OE_BE: ratio(lengths.OE, lengths.EB),
      OE_OB: ratio(lengths.OE, lengths.OB),
      BC_CD: ratio(lengths.BC, lengths.CD),
    };
    const anglesDeg = {
      ACB: C && dist(C, A) > EPS && dist(C, B) > EPS
        ? (angleAt(C, A, B) * 180) / Math.PI : null,
      APE: dist(P, A) > EPS && longEnough(P, E)
        ? (angleAt(P, A, E) * 180) / Math.PI : null,
    };

    function longEnough(p, q2) { return q2 && dist(p, q2) > EPS; }

    const degenerate = coincident || vertical || onDiameter || !D;
    const internalTangency = Boolean(Q && qLeft(dx));
    function qLeft(v) { return v < -EPS; }

    return {
      A, P, Q, O, B, C, D, E,
      smallRadius, bigRadius,
      coincident, vertical, onDiameter, degenerate,
      internalTangency,
      lengths, ratios, anglesDeg,
      dx, dy,
    };
  }

  /** Tolerance-scaled comparisons used by claims(). */
  function close(a, b, tol) {
    return a !== null && a !== undefined && b !== null && b !== undefined &&
      Math.abs(a - b) <= tol;
  }

  /** Each claim the picture makes, tested numerically at this position. */
  function claims(state) {
    const m = compute(state);
    const none = {
      internalTangency: false, eTrisectsAB: false, homothety32: false,
      acLength32: false, pTrisectsAC: false, angleACBRight: false,
      angleAPERight: false, bcParallelEP: false, doMedian: false,
      pCentroidABD: false, acMedianABD: false, opOdOneThird: false,
      opPdOneHalf: false, oeObOneThird: false, printedProportion: false,
      bcEqualsCd: false, theorem: false,
    };
    if (m.degenerate || !m.D || !m.C || !m.B || !m.E || !m.O || !m.Q) return none;

    const scale = Math.max(1, m.smallRadius || 1, m.lengths.AB || 1);
    const tol = 1e-7 * scale;
    const { A, P, B, C, D, E, O, Q } = m;
    const L = m.lengths;

    const eTrisectsAB =
      close(L.AE, 2 * L.EB, tol) && close(L.AB, 3 * L.EB, tol) &&
      Math.abs(cross(A, E, B)) <= tol * scale &&
      dist(A, E) + dist(E, B) <= dist(A, B) + tol;

    const homothety32 =
      close(C.x, A.x + 1.5 * (P.x - A.x), tol) &&
      close(C.y, A.y + 1.5 * (P.y - A.y), tol);
    const acLength32 = close(L.AC, 1.5 * L.AP, tol);
    const pBetweenAC =
      dist(A, P) + dist(P, C) <= dist(A, C) + tol &&
      Math.abs(cross(A, P, C)) <= tol * scale;
    const pTrisectsAC = acLength32 && pBetweenAC && close(L.AP, 2 * L.PC, tol);

    const epDir = { x: P.x - E.x, y: P.y - E.y };
    const bcDir = { x: C.x - B.x, y: C.y - B.y };
    const bcParallelEP =
      Math.abs(epDir.x * bcDir.y - epDir.y * bcDir.x) <=
      1e-7 * Math.hypot(epDir.x, epDir.y) * Math.hypot(bcDir.x, bcDir.y) * scale;

    const centroid = {
      x: (A.x + B.x + D.x) / 3,
      y: (A.y + B.y + D.y) / 3,
    };
    const pCentroidABD = dist(P, centroid) <= tol;
    const cMidpointBD =
      close(dist(B, C), dist(C, D), tol) &&
      dist(B, C) + dist(C, D) <= dist(B, D) + tol &&
      Math.abs(cross(B, C, D)) <= tol * scale;
    const acMedianABD = cMidpointBD && Math.abs(cross(A, P, C)) <= tol * scale;

    const printedProportion =
      close(m.ratios.OP_OD, 0.5, 1e-7) && close(m.ratios.OE_BE, 0.5, 1e-7) &&
      close(m.ratios.OP_OD, m.ratios.OE_BE, 1e-7);

    const rightAngle = (deg) => deg !== null && Math.abs(deg - 90) <= 1e-5;

    return {
      internalTangency: m.internalTangency &&
        close(dist(O, Q) + m.smallRadius, m.bigRadius, tol),
      eTrisectsAB,
      homothety32,
      acLength32,
      pTrisectsAC,
      angleACBRight: rightAngle(m.anglesDeg.ACB),
      angleAPERight: rightAngle(m.anglesDeg.APE),
      bcParallelEP,
      doMedian:
        Math.abs(cross(A, B, D)) > tol * scale &&
        close(dist(A, O), dist(O, B), tol),
      pCentroidABD,
      acMedianABD,
      opOdOneThird: close(m.ratios.OP_OD, 1 / 3, 1e-7),
      opPdOneHalf: close(m.ratios.OP_PD, 1 / 2, 1e-7),
      oeObOneThird: close(m.ratios.OE_OB, 1 / 3, 1e-7),
      printedProportion,
      bcEqualsCd: close(L.BC, L.CD, tol),
      theorem: m.internalTangency && close(L.BC, L.CD, tol),
    };
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    start, withPoint, compute, claims, angleAt, result,
    distance: dist, midpoint,
  };
})();
