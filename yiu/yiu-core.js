"use strict";

/*
 * Yiu's theorem, from Alexander Bogomolny's applet Yiu ("Yiu Theorem",
 * cut-the-knot.org). Drag the three corners A, B, C of a triangle.
 *
 *   I     the incenter of ABC
 *   I_A   the incenter of triangle IBC        (and I_B, I_C by cycling)
 *   O_A   the circumcenter of triangle IBC    (and O_B, O_C by cycling)
 *   O     the circumcenter of ABC, R its circumradius
 *
 * The applet draws the three lines I_A O_A, I_B O_B, I_C O_C, the circumcircle
 * of ABC, and two numbers:
 *
 *   Dist = | |O O_A| - R | + | |O O_B| - R | + | |O O_C| - R |
 *   Area = area of the triangle formed by the three pairwise intersections
 *          of those lines, by Heron's formula
 *
 * Dist is always 0: O_A, O_B, O_C are the midpoints of the arcs BC, CA, AB of
 * the circumcircle (the incenter-excenter lemma), a claim that can be proved.
 * Area is 0 exactly when the three lines are concurrent; the interesting
 * fact, which the test in porting/check-yiu.mjs pins down, is that this is
 * NOT always so -- for an isosceles ABC symmetry forces it, and a scalene
 * triangle shows a small positive area.
 *
 * This is the applet's own construction, in its own order (DrawAddOns in
 * YiuCanvas): I = FindIncenter(A,B,C); I_A = FindIncenter(I,B,C) and so on;
 * O_A = FindCircumcenter(I,B,C) and so on; the pairwise Intersect()s; then
 * O = FindCircumcenter(A,B,C), R = Dist(O,A); then GetDist and GetArea.
 *
 * No DOM, no storage: the position is plain data (three points and the
 * display options), so it can be saved and handed to the tutor as it is.
 */
const YiuCore = (() => {
  /** The applet's canvas is 400 x 300 by default; the page's viewBox matches. */
  const VIEW = { width: 400, height: 300 };
  const MARGIN = 12;

  /** Reset() in YiuCanvas puts the vertices at these places on a 400x300 board. */
  const START = {
    A: { x: 40, y: 150 },
    B: { x: 280, y: 230 },
    C: { x: 200, y: 70 },
  };

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampToBoard(p) {
    return {
      x: Math.max(MARGIN, Math.min(VIEW.width - MARGIN, p.x)),
      y: Math.max(MARGIN, Math.min(VIEW.height - MARGIN, p.y)),
    };
  }

  /** Incenter by side-length weights: I = (a A + b B + c C) / (a + b + c). */
  function incenter(A, B, C) {
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const sum = a + b + c;
    if (!(sum > 0)) return null;
    return {
      x: (a * A.x + b * B.x + c * C.x) / sum,
      y: (a * A.y + b * B.y + c * C.y) / sum,
    };
  }

  /** Circumcenter: meet the perpendicular bisectors; null for a flat triangle. */
  function circumcenter(A, B, C) {
    const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    if (Math.abs(d) < 1e-9) return null;
    const A2 = A.x * A.x + A.y * A.y;
    const B2 = B.x * B.x + B.y * B.y;
    const C2 = C.x * C.x + C.y * C.y;
    return {
      x: (A2 * (B.y - C.y) + B2 * (C.y - A.y) + C2 * (A.y - B.y)) / d,
      y: (A2 * (C.x - B.x) + B2 * (A.x - C.x) + C2 * (B.x - A.x)) / d,
    };
  }

  /** Intersection of line(a,b) with line(c,d); null when they are parallel. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const det = rx * sy - ry * sx;
    if (Math.abs(det) < 1e-9) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** The applet's GetDist: how far q is from the circle (p, r). */
  const getDist = (p, q, r) => Math.abs(dist(p, q) - r);

  /** Heron's formula on three points (the applet's GetArea). */
  function heronArea(p, q, r) {
    const a = dist(q, r), b = dist(r, p), c = dist(p, q);
    const s = (a + b + c) / 2;
    return Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
  }

  /**
   * Everything the applet draws, from a position. `valid` is false for a
   * collapsed triangle or a pair of parallel lines, when there is no picture;
   * no caller ever sees NaN coordinates in that case.
   */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C;
    if (!finite(A) || !finite(B) || !finite(C)) return { valid: false };

    const I = incenter(A, B, C);
    if (!I) return { valid: false };
    const IA = incenter(I, B, C);
    const IB = incenter(I, C, A);
    const IC = incenter(I, A, B);
    const OA = circumcenter(I, B, C);
    const OB = circumcenter(I, C, A);
    const OC = circumcenter(I, A, B);
    const O = circumcenter(A, B, C);
    if (!IA || !IB || !IC || !OA || !OB || !OC || !O) return { valid: false };

    const R = dist(O, A);
    const P1 = intersect(IA, OA, IB, OB);
    const P2 = intersect(IB, OB, IC, OC);
    const P3 = intersect(IC, OC, IA, OA);
    if (!P1 || !P2 || !P3) return { valid: false };

    const distSum = getDist(O, OA, R) + getDist(O, OB, R) + getDist(O, OC, R);
    const area = heronArea(P1, P2, P3);
    const spread = Math.max(dist(P1, P2), dist(P2, P3), dist(P3, P1));
    const onCircle = Math.max(
      Math.abs(dist(O, OA) - R),
      Math.abs(dist(O, OB) - R),
      Math.abs(dist(O, OC) - R));

    return {
      valid: true, A, B, C, I, IA, IB, IC, OA, OB, OC, O, R,
      P1, P2, P3, dist: distSum, area, spread, onCircle,
    };
  }

  function defaultOptions() {
    return { calculations: false };
  }

  /** A fresh position. */
  function start(options) {
    const opts = defaultOptions();
    if (options) for (const k in opts) if (k in options) opts[k] = Boolean(options[k]);
    return {
      A: { ...START.A }, B: { ...START.B }, C: { ...START.C },
      options: opts,
    };
  }

  /** Move one vertex; the old position is not changed. */
  function moveVertex(state, name, point) {
    if (!["A", "B", "C"].includes(name) || !finite(point)) return state;
    return { ...state, [name]: clampToBoard(point) };
  }

  function setOption(state, name, on) {
    if (!(name in state.options)) return state;
    return { ...state, options: { ...state.options, [name]: Boolean(on) } };
  }

  /** An illustration has no win or loss: it is explored, which Track handles. */
  function result() {
    return null;
  }

  return {
    VIEW, START, start, moveVertex, setOption, compute, result,
    dist, incenter, circumcenter, intersect, getDist, heronArea, clampToBoard,
  };
})();
