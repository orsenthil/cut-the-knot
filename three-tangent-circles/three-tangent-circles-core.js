"use strict";

/*
 * Three Tangent Circles — DOM-free geometry core.
 *
 * Port of Alexander Bogomolny's ThreeTangentCircles applet
 * (cut-the-knot.org/Curriculum/Geometry/ThreeTangentCircles.shtml).
 *
 * Given three non-collinear centers O1, O2, O3, there is a unique triple of
 * pairwise externally tangent circles C1, C2, C3 centered at O1, O2, O3:
 * their radii are
 *   r1 = (-d1 + d2 + d3) / 2,
 *   r2 = ( d1 - d2 + d3) / 2,
 *   r3 = ( d1 + d2 - d3) / 2,
 * where d1 = |O2 O3|, d2 = |O3 O1|, d3 = |O1 O2|.
 *
 * For each cyclic permutation (i, j, k) of (1, 2, 3), let Pk be the point of
 * tangency of Ci and Cj. Extending line Pi Pj meets Ci again at Qk and Cj
 * again at Rk. Because Pj is the center of negative homothety of Ck and Ci,
 * Oi Qk is parallel to Ok Oj; similarly Oj Rk is parallel to Ok Oi. Their
 * intersection Ak completes parallelogram Oi Ok Oj Ak (so Ak = Oi + Oj - Ok),
 * and the circle (Ak) internally tangent to Ci at Qk and to Cj at Rk has
 * radius Ak Qk = Ak Oi + Oi Qk = (rj + rk) + ri = r1 + r2 + r3 — the
 * semiperimeter of triangle O1 O2 O3, independent of k. Thus all three
 * circles (A1), (A2), (A3) are congruent.
 */

const ThreeTangentCirclesCore = (() => {
  const APPLET = Object.freeze({ width: 520, height: 420, margin: 14 });
  const EPS = 1e-6;

  // Cyclic triples (k, i, j) in 0-based indexing matching ThreeTangentCirclesCanvas.Compute:
  // k=0 -> (i=1, j=2), k=1 -> (i=2, j=0), k=2 -> (i=0, j=1).
  const CYCLIC = Object.freeze([
    Object.freeze([0, 1, 2]),
    Object.freeze([1, 2, 0]),
    Object.freeze([2, 0, 1]),
  ]);

  function distance(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /** Intersection of infinite lines (a,b) and (c,d), or null if parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /**
   * Applet's CommonPoint(c1, c2): external point of tangency of two externally
   * tangent circles c1, c2.
   */
  function commonPointExternal(c1, c2) {
    const sum = c1.r + c2.r;
    const w1 = c1.r / sum;
    const w2 = c2.r / sum;
    return {
      x: w2 * c1.center.x + w1 * c2.center.x,
      y: w2 * c1.center.y + w1 * c2.center.y,
    };
  }

  /**
   * Applet's CommonPointI(outer, inner): internal point of tangency where
   * `inner` lies inside `outer` (outer.r > inner.r).
   */
  function commonPointInternal(outer, inner) {
    const r1 = outer.r;
    const r2 = -inner.r;
    const sum = r1 + r2;
    const w1 = r1 / sum;
    const w2 = r2 / sum;
    return {
      x: w2 * outer.center.x + w1 * inner.center.x,
      y: w2 * outer.center.y + w1 * inner.center.y,
    };
  }

  /**
   * Applet's GetCircle(Ok, Oi, Oj, radius): center Ak at the intersection of
   * the line through Oi parallel to Ok Oj and the line through Oj parallel to
   * Ok Oi (completing parallelogram Oi Ok Oj Ak, so Ak = Oi + Oj - Ok).
   */
  function getCircle(ok, oi, oj, radius) {
    const pThroughOi = { x: oi.x + (oj.x - ok.x), y: oi.y + (oj.y - ok.y) };
    const pThroughOj = { x: oj.x + (oi.x - ok.x), y: oj.y + (oi.y - ok.y) };
    const center = lineIntersection(oi, pThroughOi, oj, pThroughOj) || {
      x: oi.x + oj.x - ok.x,
      y: oi.y + oj.y - ok.y,
    };
    return { center, r: radius };
  }

  /**
   * Initial configuration matching ThreeTangentCirclesCanvas.init() proportions:
   * O1 = (cx - L6, cy + L8), O2 = (cx + L6, cy + L8),
   * O3 = (cx + L6*cos(pi/3), cy - L6*sin(pi/3) - L8/2),
   * scaled gently into the 520x420 viewBox so all three circles A1, A2, A3
   * stay inside the frame when toggled on.
   */
  function start() {
    const cx = APPLET.width / 2;
    const cy = APPLET.height / 2;
    const L6 = 40;
    const L8 = 16;
    const a = Math.PI / 3;
    return {
      O: [
        { x: cx - L6, y: cy + L8 },
        { x: cx + L6, y: cy + L8 },
        { x: cx + L6 * Math.cos(a), y: cy - L6 * Math.sin(a) - L8 / 2 },
      ],
      showNames: true,
      showA1: true,
      showA2: false,
      showA3: false,
    };
  }

  function withPoint(state, index, pt) {
    if (index < 0 || index > 2) return state;
    const nextO = state.O.map((p, i) => (
      i === index
        ? {
            x: clamp(pt.x, APPLET.margin, APPLET.width - APPLET.margin),
            y: clamp(pt.y, APPLET.margin, APPLET.height - APPLET.margin),
          }
        : { x: p.x, y: p.y }
    ));
    return { ...state, O: nextO };
  }

  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showA1" && flag !== "showA2" && flag !== "showA3") {
      return state;
    }
    return { ...state, [flag]: Boolean(value) };
  }

  function compute(state) {
    const O = state.O;
    const d0 = distance(O[1], O[2]);
    const d1 = distance(O[2], O[0]);
    const d2 = distance(O[0], O[1]);
    const r0 = (-d0 + d1 + d2) / 2;
    const r1 = (d0 - d1 + d2) / 2;
    const r2 = (d0 + d1 - d2) / 2;
    const d = [d0, d1, d2];
    const r = [r0, r1, r2];

    if (!(r0 > EPS && r1 > EPS && r2 > EPS)) {
      return { valid: false, reason: "collinear", O, d, r };
    }

    const C = [
      { center: O[0], r: r0 },
      { center: O[1], r: r1 },
      { center: O[2], r: r2 },
    ];
    const R = r0 + r1 + r2;

    const A = CYCLIC.map(([k, i, j]) => getCircle(O[k], O[i], O[j], R));
    const P = CYCLIC.map(([, i, j]) => commonPointExternal(C[i], C[j]));
    const Q = CYCLIC.map(([k, i]) => commonPointInternal(A[k], C[i]));
    const Rpts = CYCLIC.map(([k, , j]) => commonPointInternal(A[k], C[j]));

    return { valid: true, O, d, r, R, C, A, P, Q, Rpts };
  }

  return Object.freeze({
    APPLET,
    CYCLIC,
    distance,
    lineIntersection,
    commonPointExternal,
    commonPointInternal,
    getCircle,
    start,
    withPoint,
    withFlag,
    compute,
  });
})();
