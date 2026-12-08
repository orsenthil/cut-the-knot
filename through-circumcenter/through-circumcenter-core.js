"use strict";

/*
 * A Line in a Triangle Through the Circumcenter, from Alexander Bogomolny's
 * applet ThroughCircumcenter (cut-the-knot.org).
 *
 * Let O be the circumcenter of triangle ABC. A line through O meets lines AB
 * and AC at M and N, respectively. Let R be the midpoint of BN and S be the
 * midpoint of CM. (Note: the cut-the-knot page's opening statement swaps the
 * letters S and R, while both the applet and the page's own proof use
 * R = midpoint(B, N) and S = midpoint(C, M).)
 *
 * Key geometric properties:
 *   1. Let BB_t and CC_t be diameters of the circumcircle of ABC. Homothety
 *      at B with factor 2 sends O -> B_t and R -> N, so OR = (1/2)(N - B_t)
 *      is parallel to NB_t. Similarly OS = (1/2)(M - C_t) is parallel to MC_t.
 *   2. Let K be the intersection of lines NB_t and MC_t. Because M, O, N are
 *      collinear, the converse of Pascal's theorem on A, B, B_t, K, C_t, C
 *      places K on the circumcircle of ABC.
 *   3. Consequently, the angle between lines OR and OS equals the inscribed
 *      angle subtending chord B_t C_t (congruent to BC):
 *        - When M and N lie on the sides AB and AC (which requires angle BAC
 *          to be acute), angle ROS = angle BAC exactly.
 *        - In general (when angle BAC > 90 deg or M, N lie on extended sides),
 *          angle ROS equals either angle BAC or its supplement 180 deg - BAC.
 *
 * This file is the pure logic and nothing else: no document, no window, no
 * storage. It defines one global, ThroughCircumcenterCore, so the page loads
 * it with a plain <script> and porting/check-through-circumcenter.mjs loads
 * it in Node.
 */
const ThroughCircumcenterCore = (() => {
  // From ThroughCircumcenter.getParameterInfo(): "(400 will do)", "(300 will do)".
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const INITIAL_COEF_B = 0.6;
  const EPS = 1e-9;
  const RAD2DEG = 180 / Math.PI;
  const PARAM_MIN = -3;
  const PARAM_MAX = 4;

  const pt = (x, y) => ({ x, y });
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const lerp = (p, q, t) => pt(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Twice the signed area of triangle (a, b, c). */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** Unsigned angle P-V-Q in degrees, in [0, 180]. */
  function angleDeg(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const vx = q.x - v.x, vy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (nu < EPS || nv < EPS) return NaN;
    const c = clamp((ux * vx + uy * vy) / (nu * nv), -1, 1);
    return Math.acos(c) * RAD2DEG;
  }

  /** Parameter t of the perpendicular projection of p onto line(a, b). */
  function lineParam(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return 0.5;
    return ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  }

  /** GeoSDoub.Intersect: intersection of line(a, b) with line(c, d). */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return pt(a.x + rx * t, a.y + ry * t);
  }

  /** GeoSDoub.FindCircumcenter + ThroughCircumcenterCanvas.GetCircle. */
  function getCircumcircle(a, b, c) {
    const ax = a.x, ay = a.y, bx = b.x, by = b.y, cx = c.x, cy = c.y;
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-6) return null;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const center = pt(
      (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d,
      (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d
    );
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    if (!Number.isFinite(radius) || radius < 1e-4) return null;
    return { center, radius };
  }

  /**
   * Intersections of a line through the circle center O and point p with the
   * circle (returns two antipodal points [q0, q1], or null if p == O).
   */
  function diameterThrough(circle, p) {
    const O = circle.center;
    const dx = p.x - O.x, dy = p.y - O.y;
    const len = Math.hypot(dx, dy);
    if (len < EPS) return null;
    const ux = (dx / len) * circle.radius;
    const uy = (dy / len) * circle.radius;
    return [pt(O.x + ux, O.y + uy), pt(O.x - ux, O.y - uy)];
  }

  /**
   * ThroughCircumcenterCanvas.ExtendLine(g, P, A, B):
   * Returns the dashed extension segment [P, A] or [P, B] when P lies outside
   * segment AB, or null when P already lies on segment AB.
   */
  function extensionSegment(p, a, b) {
    const t = lineParam(p, a, b);
    if (t < -1e-6) return [p, a];
    if (t > 1 + 1e-6) return [p, b];
    return null;
  }

  /** Initial vertices from ThroughCircumcenterCanvas.init() at 400 x 300. */
  function initialVertices() {
    const w = APPLET.width, h = APPLET.height;
    return [
      pt(Math.floor((w * 7) / 30), Math.floor(h / 6)),       // A (93, 50)
      pt(Math.floor(w / 6), Math.floor((h * 15) / 22)),      // B (66, 204)
      pt(Math.floor((w * 5) / 6), Math.floor((h * 15) / 22)),// C (333, 204)
    ];
  }

  /** Recompute (coefB, coefC) so M on AB, O, and N on AC stay collinear. */
  function syncLineParams(V, coefB, coefC, anchor) {
    const [A, B, C] = V;
    const circle = getCircumcircle(A, B, C);
    if (!circle) return { coefB, coefC, anchor };
    const O = circle.center;

    if (anchor === "N") {
      const N = lerp(A, C, coefC);
      if (distance(N, O) > EPS) {
        const M = lineIntersection(N, O, A, B);
        if (M) return { coefB: lineParam(M, A, B), coefC, anchor: "N" };
      }
      // Fallback to M if NO || AB
      const M = lerp(A, B, coefB);
      if (distance(M, O) > EPS) {
        const N2 = lineIntersection(M, O, A, C);
        if (N2) return { coefB, coefC: lineParam(N2, A, C), anchor: "M" };
      }
      return { coefB, coefC, anchor };
    }

    const M = lerp(A, B, coefB);
    if (distance(M, O) > EPS) {
      const N = lineIntersection(M, O, A, C);
      if (N) return { coefB, coefC: lineParam(N, A, C), anchor: "M" };
    }
    // Fallback to N if MO || AC
    const N = lerp(A, C, coefC);
    if (distance(N, O) > EPS) {
      const M2 = lineIntersection(N, O, A, B);
      if (M2) return { coefB: lineParam(M2, A, B), coefC, anchor: "N" };
    }
    return { coefB, coefC, anchor };
  }

  /** Starting state matching ThroughCircumcenterCanvas.init(). */
  function start(overrides) {
    const V = initialVertices();
    const synced = syncLineParams(V, INITIAL_COEF_B, 0.7, "M");
    const base = {
      V,
      coefB: synced.coefB,
      coefC: synced.coefC,
      anchor: "M",
      showPremise: false,
      showStatement: true,
      showHint: false,
      showNames: true,
    };
    return overrides ? Object.assign({}, base, overrides) : base;
  }

  /** Clamp a free vertex to the applet canvas bounds. */
  function clampPoint(p) {
    return pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
  }

  /**
   * Move one of the five draggable points ("A", "B", "C", "M", "N"), matching
   * ThroughCircumcenterCanvas.UpgradePoints().
   */
  function withPoint(state, name, rawPoint) {
    const V = state.V.map((p) => pt(p.x, p.y));
    const idx = name === "A" ? 0 : name === "B" ? 1 : name === "C" ? 2 : -1;

    if (idx >= 0) {
      V[idx] = clampPoint(rawPoint);
      // B anchors M (UpdateM -> RedefineN); C anchors N (UpdateN -> RedefineM);
      // A deterministically anchors M (with automatic fallback to N if MO || AC).
      const anchor = name === "C" ? "N" : "M";
      const synced = syncLineParams(V, state.coefB, state.coefC, anchor);
      return Object.assign({}, state, {
        V,
        coefB: synced.coefB,
        coefC: synced.coefC,
        anchor: synced.anchor,
      });
    }

    if (name === "M") {
      const t = clamp(lineParam(rawPoint, V[0], V[1]), PARAM_MIN, PARAM_MAX);
      const synced = syncLineParams(V, t, state.coefC, "M");
      return Object.assign({}, state, {
        V,
        coefB: synced.coefB,
        coefC: synced.coefC,
        anchor: "M",
      });
    }

    if (name === "N") {
      const t = clamp(lineParam(rawPoint, V[0], V[2]), PARAM_MIN, PARAM_MAX);
      const synced = syncLineParams(V, state.coefB, t, "N");
      return Object.assign({}, state, {
        V,
        coefB: synced.coefB,
        coefC: synced.coefC,
        anchor: "N",
      });
    }

    return state;
  }

  /** Toggle one of the four panel checkboxes. */
  function withFlag(state, key, value) {
    if (key !== "showPremise" && key !== "showStatement" && key !== "showHint" && key !== "showNames") {
      return state;
    }
    return Object.assign({}, state, { [key]: Boolean(value) });
  }

  /**
   * Full geometric computation matching ThroughCircumcenterCanvas.Compute().
   */
  function compute(state) {
    const [A, B, C] = state.V;
    const area2 = Math.abs(signedArea2(A, B, C));
    const circle = area2 >= 200 ? getCircumcircle(A, B, C) : null;
    if (!circle || circle.radius > 15000) {
      return { valid: false, lineValid: false, A, B, C };
    }

    const O = circle.center;
    const r = circle.radius;

    let M, N;
    if (state.anchor === "N") {
      N = lerp(A, C, state.coefC);
      M = distance(N, O) > EPS ? lineIntersection(N, O, A, B) : null;
    } else {
      M = lerp(A, B, state.coefB);
      N = distance(M, O) > EPS ? lineIntersection(M, O, A, C) : null;
    }

    const Ap = midpoint(B, C);
    const Bp = midpoint(A, C);
    const Cp = midpoint(A, B);
    const Bt = pt(2 * O.x - B.x, 2 * O.y - B.y);
    const Ct = pt(2 * O.x - C.x, 2 * O.y - C.y);
    const angleBAC = angleDeg(A, B, C);
    const angleBOC = angleDeg(O, B, C);

    if (!M || !N || distance(M, N) < EPS) {
      return {
        valid: true,
        lineValid: false,
        A, B, C, O, circle, Ap, Bp, Cp, Bt, Ct,
        M: M || lerp(A, B, state.coefB),
        N: N || lerp(A, C, state.coefC),
        angleBAC, angleBOC,
      };
    }

    const S = midpoint(C, M);
    const R = midpoint(B, N);

    // Exact intersection of NB_t and MC_t (without projecting onto the circle,
    // so tests can genuinely verify that K lies on the circumcircle).
    const K = lineIntersection(Bt, N, Ct, M);
    const kOnCircleError = K ? Math.abs(distance(K, O) - r) : null;

    // Intersections of line MN (through O) with the circumcircle: Mt, Nt.
    const diam = diameterThrough(circle, distance(M, O) > EPS ? M : N);
    let Mt = null, Nt = null;
    if (diam) {
      const sN = Math.sign(signedArea2(A, B, N));
      const s0 = Math.sign(signedArea2(A, B, diam[0]));
      if (sN !== 0 && sN === s0) {
        Mt = diam[1];
        Nt = diam[0];
      } else {
        Mt = diam[0];
        Nt = diam[1];
      }
    }

    const angleROS = angleDeg(O, R, S);
    const angleBOR = angleDeg(O, B, R);
    const angleCOS = angleDeg(O, C, S);

    const tM = lineParam(M, A, B);
    const tN = lineParam(N, A, C);
    const mOnSegment = tM >= -1e-6 && tM <= 1 + 1e-6;
    const nOnSegment = tN >= -1e-6 && tN <= 1 + 1e-6;

    const equalAngles = Number.isFinite(angleROS) && Math.abs(angleROS - angleBAC) < 1e-5;
    const supplementaryAngles = Number.isFinite(angleROS) && Math.abs(angleROS + angleBAC - 180) < 1e-5;

    return {
      valid: true,
      lineValid: true,
      A, B, C, O, circle,
      M, N, S, R,
      Ap, Bp, Cp,
      Bt, Ct, K, Mt, Nt,
      tM, tN,
      mOnSegment, nOnSegment,
      angleBAC, angleROS, angleBOC, angleBOR, angleCOS,
      equalAngles, supplementaryAngles,
      kOnCircleError,
      showMain: !state.showHint || state.showPremise || state.showStatement,
      showLabelM: distance(B, M) > 10 && distance(A, M) > 10,
      showLabelN: distance(C, N) > 10 && distance(A, N) > 10,
    };
  }

  return {
    APPLET,
    INITIAL_COEF_B,
    pt,
    midpoint,
    lerp,
    distance,
    signedArea2,
    angleDeg,
    lineParam,
    lineIntersection,
    getCircumcircle,
    extensionSegment,
    start,
    withPoint,
    withFlag,
    compute,
  };
})();
