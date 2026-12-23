"use strict";

/*
 * Toothpick Construction of a Square, from Alexander Bogomolny's applet
 * ToothpickConstruction (illustrating G. E. Martin, Geometric Constructions,
 * Chapter 8: toothpicks of unit length with one marked point on the first
 * toothpick suffice to construct a right angle and a square).
 *
 * Starting from toothpick AB of length R with a marked point C on line AB:
 *   1. Place toothpicks AD, CD meeting above AB at D, and AE, CE meeting below
 *      AB at E (the two intersections of circles (A, R) and (C, R)).
 *   2. Build three equilateral triangles AEF, AFG, AGH in sequence, so E, A, H
 *      lie on a straight line (180 degrees).
 *   3. Build equilateral triangle ADI on the same rotational side, and mark J
 *      where line GH meets line DI.
 *   4. Because D and H are symmetric across the perpendicular to AB at A, and
 *      G and I are likewise symmetric across that same perpendicular, J always
 *      lies on the perpendicular to AB at A — independent of C!
 *   5. Lay toothpick AK from A through J, then join B and K with two more
 *      toothpicks KL and LB meeting at L to complete square BAKL.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ToothpickConstructionCore, so the page loads it with
 * a plain <script> and porting/check-toothpick-construction.mjs loads it in Node.
 */
const ToothpickConstructionCore = (() => {
  // From ToothpickConstruction.getParameterInfo(): "(400 will do)" and "(300 will do)".
  // From ToothpickConstructionCanvas.init():
  //   Radius = Math.min(W, H) / 2.5 = 120
  //   A = ((W - 0.9 * Radius) / 2, H / 1.8) = (146, 166.6667)
  //   B = (A.x + Radius, A.y) = (266, 166.6667)
  //   CoefC = 0.7  (C = CoefC * A + (1 - CoefC) * B)
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 10 };
  const RADIUS = Math.min(APPLET.width, APPLET.height) / 2.5;
  const A = Object.freeze({
    x: (APPLET.width - 0.9 * RADIUS) / 2,
    y: APPLET.height / 1.8,
  });
  const B = Object.freeze({
    x: A.x + RADIUS,
    y: A.y,
  });
  const DEFAULT_COEF_C = 0.7;
  const MIN_DIST = 2.0; // GeoSDoub.Dist(C, A) < 2.0 || Dist(C, B) < 2.0 => NoDraw
  const PI_OVER_3 = Math.PI / 3;
  const EPS = 1e-9;
  const RAD2DEG = 180 / Math.PI;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Unsigned angle P-V-Q in degrees, in [0, 180]. */
  function angleDeg(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const vx = q.x - v.x, vy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (nu < EPS || nv < EPS) return NaN;
    const c = clamp((ux * vx + uy * vy) / (nu * nv), -1, 1);
    return Math.acos(c) * RAD2DEG;
  }

  /**
   * Exact transcription of GeoSDoub.Rotate(p0, p1, angle, dir):
   * rotates p1 around center p0 by dir * angle (screen y-down coordinates).
   * When |p1 - p0| = R and angle = pi/3, dir = 1, the returned point completes
   * an equilateral triangle on segment p0-p1.
   */
  function rotateAround(center, point, angle, dir) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    return pt(
      center.x + c * dx - dir * s * dy,
      center.y + dir * s * dx + c * dy
    );
  }

  /** Intersection of two circles (c1, r1) and (c2, r2). Returns [] or [p0, p1]. */
  function circleIntersection(c1, r1, c2, r2) {
    const dx = c2.x - c1.x;
    const dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS || d >= r1 + r2 - EPS || d <= Math.abs(r1 - r2) + EPS) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    if (h2 <= EPS * EPS) return [];
    const h = Math.sqrt(h2);
    const mx = c1.x + (a * dx) / d;
    const my = c1.y + (a * dy) / d;
    return [
      pt(mx - (h * dy) / d, my + (h * dx) / d),
      pt(mx + (h * dy) / d, my - (h * dx) / d),
    ];
  }

  /** GeoSDoub.Intersect: intersection of line(a, b) with line(c, d), or null if parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return pt(a.x + rx * t, a.y + ry * t);
  }

  /** True when point p lies strictly inside segment ab (collinear points). */
  function isBetween(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return false;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return t > EPS && t < 1 - EPS;
  }

  /** DoubLine.CreateMidPoint(t): C = t * A + (1 - t) * B. */
  function pointFromCoef(coefC) {
    return pt(
      A.x * coefC + B.x * (1 - coefC),
      A.y * coefC + B.y * (1 - coefC)
    );
  }

  /** ToothpickConstructionCanvas.UpgradePoints: project C onto line AB. */
  function coefFromPoint(p) {
    const x = clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin);
    return (B.x - x) / RADIUS;
  }

  /** Clamp a proposed point onto the horizontal line AB within board margins. */
  function clampPointOnLine(p) {
    return pt(clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin), A.y);
  }

  /** Initial state matching ToothpickConstructionCanvas (CoefC = 0.7). */
  function start(opts) {
    const o = opts || {};
    return {
      coefC: typeof o.coefC === "number" ? o.coefC : DEFAULT_COEF_C,
      showNames: o.showNames !== undefined ? Boolean(o.showNames) : true,
      showHint: o.showHint !== undefined ? Boolean(o.showHint) : false,
    };
  }

  /** Return a new state with C moved to point p (projected onto line AB). */
  function withPoint(state, p) {
    return { ...state, coefC: coefFromPoint(p) };
  }

  /** Return a new state with an explicit CoefC value (unclamped, for testing). */
  function withCoef(state, coefC) {
    return { ...state, coefC };
  }

  /** Return a new state with one display flag toggled. */
  function withFlag(state, name, value) {
    if (name !== "showNames" && name !== "showHint") return state;
    return { ...state, [name]: Boolean(value) };
  }

  /**
   * Compute all points, segments, angles, and auxiliary lines for a state.
   * Mirrors ToothpickConstructionCanvas.Compute().
   */
  function compute(state) {
    const C = pointFromCoef(state.coefC);
    const distCA = distance(C, A);
    const distCB = distance(C, B);

    // DrawExtraLine(C, A, B): pink extension if C lies outside segment AB.
    let extraC = null;
    if (isBetween(A, C, B)) extraC = [C, A];
    else if (isBetween(B, C, A)) extraC = [C, B];

    if (distCA < MIN_DIST) {
      return {
        valid: false,
        reason: "too-close-A",
        radius: RADIUS,
        coefC: state.coefC,
        A, B, C,
        distCA, distCB,
        extraC,
        extraJ: null,
      };
    }
    if (distCB < MIN_DIST) {
      return {
        valid: false,
        reason: "too-close-B",
        radius: RADIUS,
        coefC: state.coefC,
        A, B, C,
        distCA, distCB,
        extraC,
        extraJ: null,
      };
    }

    const hits = circleIntersection(A, RADIUS, C, RADIUS);
    if (hits.length < 2) {
      return {
        valid: false,
        reason: "too-far-A",
        radius: RADIUS,
        coefC: state.coefC,
        A, B, C,
        distCA, distCB,
        extraC,
        extraJ: null,
      };
    }

    // D has smaller y (above AB), E has larger y (below AB).
    const D = hits[0].y < hits[1].y ? hits[0] : hits[1];
    const E = hits[0].y < hits[1].y ? hits[1] : hits[0];

    // Three equilateral triangles AEF, AFG, AGH and fourth equilateral triangle ADI.
    const F = rotateAround(E, A, PI_OVER_3, 1);
    const G = rotateAround(F, A, PI_OVER_3, 1);
    const H = rotateAround(G, A, PI_OVER_3, 1);
    const I = rotateAround(D, A, PI_OVER_3, 1);

    const J = lineIntersection(G, H, D, I);
    if (!J) {
      return {
        valid: false,
        reason: "parallel",
        radius: RADIUS,
        coefC: state.coefC,
        A, B, C, D, E, F, G, H, I,
        distCA, distCB,
        extraC,
        extraJ: null,
      };
    }

    const K = pt(A.x, A.y - RADIUS);
    const L = pt(K.x + RADIUS, K.y);

    // DrawExtraLine(J, A, K): extension when J lies outside segment AK.
    let extraJ = null;
    if (isBetween(A, J, K)) extraJ = [J, A];
    else if (isBetween(K, J, A)) extraJ = [J, K];

    // Key angles in degrees.
    const angles = {
      CAD: angleDeg(A, C, D),
      CAE: angleDeg(A, C, E),
      BAD: angleDeg(A, B, D),
      BAH: angleDeg(A, B, H),
      EAH: angleDeg(A, E, H),
      DAJ: angleDeg(A, D, J),
      HAJ: angleDeg(A, H, J),
      BAJ: angleDeg(A, B, J),
      BAK: angleDeg(A, B, K),
      BAI: angleDeg(A, B, I),
    };

    const points = { A, B, C, D, E, F, G, H, I, J, K, L };

    // All 16 toothpicks of length RADIUS drawn by Draw().
    const toothpicks = [
      ["A", "B"],
      ["A", "E"], ["A", "F"], ["A", "G"], ["A", "D"], ["A", "H"], ["A", "I"],
      ["C", "E"], ["E", "F"], ["F", "G"], ["C", "D"], ["G", "H"], ["D", "I"],
      ["A", "K"], ["K", "L"], ["L", "B"],
    ];

    // The 14 segments ticked with double hash marks by ShowHint().
    const hintTicks = [
      ["A", "E"], ["A", "F"], ["A", "G"], ["A", "D"], ["A", "H"], ["A", "I"],
      ["K", "L"], ["L", "B"],
      ["F", "G"], ["G", "H"], ["D", "I"], ["E", "F"], ["C", "D"], ["C", "E"],
    ];

    const onSegmentAB = C.x > A.x && C.x < B.x;
    const jOnGH = isBetween(J, G, H);
    const jOnDI = isBetween(J, D, I);
    const jOnAK = isBetween(J, A, K);

    return {
      valid: true,
      reason: null,
      radius: RADIUS,
      coefC: state.coefC,
      A, B, C, D, E, F, G, H, I, J, K, L,
      points,
      distCA,
      distCB,
      extraC,
      extraJ,
      angles,
      toothpicks,
      hintTicks,
      onSegmentAB,
      jOnSegments: jOnGH && jOnDI && jOnAK,
    };
  }

  return Object.freeze({
    APPLET,
    RADIUS,
    A,
    B,
    DEFAULT_COEF_C,
    MIN_DIST,
    pointFromCoef,
    coefFromPoint,
    clampPointOnLine,
    start,
    withPoint,
    withCoef,
    withFlag,
    compute,
  });
})();
