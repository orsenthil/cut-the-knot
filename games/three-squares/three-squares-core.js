"use strict";

/*
 * Three Squares, from Alexander Bogomolny's applet ThreeSquares
 * (cut-the-knot.org/Curriculum/Geometry/ThreeSquares.shtml).
 *
 * Place three equal squares side by side (top row ABCD, with bottom dividers F
 * and E) and draw diagonals from the top-right corner B to D, F and E. The
 * puzzle asks how the three angles ∠BDC, ∠BFC and ∠BEC are related:
 *   ∠BDC + ∠BFC = ∠BEC = 45°,  i.e.  arctan(1/3) + arctan(1/2) = arctan(1).
 *
 * Adding a second row of three squares below (the Hint) reveals point K directly
 * below E. Triangle BKD has legs BK = DK = √5 and (B − K)·(D − K) = 0, so it is
 * a right isosceles triangle with ∠BDK = ∠DBK = 45°. Since △DEK ≅ △FCB, we have
 * ∠CDK = ∠BFC, and therefore ∠BDC + ∠BFC = ∠BDC + ∠CDK = ∠BDK = 45° = ∠BEC.
 *
 * This file is pure geometry and state with no DOM, no window and no storage.
 * It defines one global, ThreeSquaresCore.
 */
const ThreeSquaresCore = (() => {
  const WIDTH = 520;
  const HEIGHT = 380;
  const DEFAULT_SIDE = 136;
  const DEFAULT_X0 = 56;
  const DEFAULT_Y0 = 54;
  const RAD2DEG = 180 / Math.PI;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function dist(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  /** Unsigned angle at vertex v between rays v->p and v->q, in radians [0, PI]. */
  function angleRad(v, p, q) {
    const ax = p.x - v.x;
    const ay = p.y - v.y;
    const bx = q.x - v.x;
    const by = q.y - v.y;
    const na = Math.hypot(ax, ay);
    const nb = Math.hypot(bx, by);
    if (!na || !nb) return 0;
    return Math.acos(clamp((ax * bx + ay * by) / (na * nb), -1, 1));
  }

  /**
   * The applet's exact layout from canvas dimensions (ThreeSquaresCanvas.init):
   *   s = min(floor(w / 4), floor(h / 3))
   *   x0 = floor((w - 3*s) / 2),  y0 = floor((h - 2*s) / 2) + 1
   */
  function layoutFromSize(w, h) {
    const s = Math.min(Math.floor(w / 4), Math.floor(h / 3));
    const x0 = Math.floor((w - 3 * s) / 2);
    const y0 = Math.floor((h - 2 * s) / 2) + 1;
    return { x0, y0, s };
  }

  /** Initial state: all three checkboxes off unless options override them. */
  function start(options) {
    const o = options || {};
    return {
      showNames: Boolean(o.showNames),
      showAngles: Boolean(o.showAngles),
      hint: Boolean(o.hint),
    };
  }

  /** Return a new state with one boolean flag updated. */
  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showAngles" && flag !== "hint") {
      return state;
    }
    return {
      showNames: flag === "showNames" ? Boolean(value) : Boolean(state.showNames),
      showAngles: flag === "showAngles" ? Boolean(value) : Boolean(state.showAngles),
      hint: flag === "hint" ? Boolean(value) : Boolean(state.hint),
    };
  }

  /**
   * Compute all points, segments, angles, right-angle marker and side lengths
   * for the three-squares configuration (and its lower-row hint).
   */
  function compute(state, layout) {
    const x0 = layout && layout.x0 !== undefined ? layout.x0 : DEFAULT_X0;
    const y0 = layout && layout.y0 !== undefined ? layout.y0 : DEFAULT_Y0;
    const s = layout && layout.s !== undefined ? layout.s : DEFAULT_SIDE;

    // Upper row vertices U[0..5]: A, B, C, D, E, F (matching applet order)
    const A = { x: x0, y: y0 };
    const B = { x: x0 + 3 * s, y: y0 };
    const C = { x: x0 + 3 * s, y: y0 + s };
    const D = { x: x0, y: y0 + s };
    const E = { x: x0 + 2 * s, y: y0 + s };
    const F = { x: x0 + s, y: y0 + s };

    // Lower row vertices L[0..2]: K, G, H (matching applet order)
    const K = { x: x0 + 2 * s, y: y0 + 2 * s };
    const G = { x: x0 + 3 * s, y: y0 + 2 * s };
    const H = { x: x0, y: y0 + 2 * s };

    const U = [A, B, C, D, E, F];
    const L = [K, G, H];

    const alphaRad = angleRad(D, B, C);   // ∠BDC = arctan(1/3)
    const betaRad = angleRad(F, B, C);    // ∠BFC = arctan(1/2)
    const gammaRad = angleRad(E, B, C);   // ∠BEC = arctan(1) = 45°
    const cdkRad = angleRad(D, C, K);     // ∠CDK = ∠KDE = arctan(1/2) = β
    const dbkRad = angleRad(B, D, K);     // ∠DBK = 45° = γ
    const bdkRad = angleRad(D, B, K);     // ∠BDK = α + β = 45°
    const bkdRad = angleRad(K, B, D);     // ∠BKD = 90°

    // Right-angle square marker at K (MakeSquare in applet: step = 7 at ~100px side)
    const u = Math.max(4, (7 / 100) * s);
    const rightAngleSquare = [
      { x: K.x, y: K.y },
      { x: K.x + u, y: K.y - 2 * u },
      { x: K.x - u, y: K.y - 3 * u },
      { x: K.x - 2 * u, y: K.y - u },
    ];

    const lengths = {
      BK: dist(B, K) / s,
      DK: dist(D, K) / s,
      BD: dist(B, D) / s,
      BF: dist(B, F) / s,
      BE: dist(B, E) / s,
      DE: dist(D, E) / s,
      EF: dist(E, F) / s,
      BC: dist(B, C) / s,
      FC: dist(F, C) / s,
      EK: dist(E, K) / s,
    };

    const angles = {
      alpha: alphaRad * RAD2DEG,
      beta: betaRad * RAD2DEG,
      gamma: gammaRad * RAD2DEG,
      CDK: cdkRad * RAD2DEG,
      DBK: dbkRad * RAD2DEG,
      BDK: bdkRad * RAD2DEG,
      BKD: bkdRad * RAD2DEG,
      alphaPlusBeta: (alphaRad + betaRad) * RAD2DEG,
      sumAllThree: (alphaRad + betaRad + gammaRad) * RAD2DEG,
      rad: {
        alpha: alphaRad,
        beta: betaRad,
        gamma: gammaRad,
        CDK: cdkRad,
        DBK: dbkRad,
        BDK: bdkRad,
        BKD: bkdRad,
      },
    };

    return {
      layout: { x0, y0, s },
      points: { A, B, C, D, E, F, K, G, H },
      U,
      L,
      angles,
      lengths,
      rightAngleSquare,
      showNames: Boolean(state && state.showNames),
      showAngles: Boolean(state && state.showAngles),
      hint: Boolean(state && state.hint),
    };
  }

  /** Tangent addition formula helper: (tanA + tanB) / (1 - tanA * tanB). */
  function tanSum(tanA, tanB) {
    return (tanA + tanB) / (1 - tanA * tanB);
  }

  /** Hasan Unal's generalization: arctan((1 - x) / y) + arctan((1 - y) / x) for x² + y² = 1. */
  function unalSum(x, y) {
    return Math.atan((1 - x) / y) + Math.atan((1 - y) / x);
  }

  return {
    WIDTH,
    HEIGHT,
    DEFAULT_SIDE,
    DEFAULT_X0,
    DEFAULT_Y0,
    layoutFromSize,
    start,
    withFlag,
    compute,
    tanSum,
    unalSum,
  };
})();
