"use strict";

/*
 * Three Tangents Theorem II, from Alexander Bogomolny's applet ThreeTangents2.
 *
 * Three draggable points A, B, X determine a unique circle (their circumcircle
 * with center O). The tangents to the circle at A, B, X form triangle EFW:
 *   E = T_A ∩ T_X,   F = T_B ∩ T_X,   W = T_A ∩ T_B.
 * Then the three lines AF, BE, and WX are always concurrent at a point G.
 *
 * When O lies inside triangle ABX (all three arcs between A, B, X are under
 * 180 degrees), the circle is the incircle of triangle EFW and G is its
 * Gergonne point. When A, B, X lie on one semicircle, the circle is an
 * excircle of triangle EFW and G is the corresponding external Gergonne point.
 * When two points are diametrically opposite, their tangents are parallel
 * (one vertex of EFW moves to infinity — the See-Saw Lemma) and the line
 * through the remaining touchpoint parallel to those tangents still passes
 * through G.
 *
 * This file is pure logic: no document, no window, no storage. It defines one
 * global, ThreeTangents2Core, so the page loads it with a plain <script> and
 * porting/check-three-tangents-2.mjs loads it in Node.
 */
const ThreeTangents2Core = (() => {
  // From ThreeTangents2.getParameterInfo(): "(400 will do)" and "(300 will do)".
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 8 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Twice the signed area of triangle (a, b, c). */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** GeoSDoub.FindCircumcenter in determinant form. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!(Math.abs(d) >= EPS)) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return pt(
      (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    );
  }

  /** ThreeTangents2Canvas.GetCircle: circumcenter and average of the three radii. */
  function getCircle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    if (!Number.isFinite(radius) || radius < 1e-6 || radius > 1e6) return null;
    return { center, radius };
  }

  /**
   * ThreeTangents2Canvas.Perp(p, o): tangent line to the circle centered at o
   * through point p on the circle, returned as a pair of points [p, q].
   */
  function tangentLine(p, o) {
    return [p, pt(p.x + (o.y - p.y) * 10, p.y - (o.x - p.x) * 10)];
  }

  /** GeoSDoub.Intersect: intersection of line(a, b) with line(c, d), or null if parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    const scale = Math.hypot(rx, ry) * Math.hypot(sx, sy);
    if (!(scale > EPS) || Math.abs(cross) < 1e-9 * scale) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return pt(a.x + rx * t, a.y + ry * t);
  }

  /** Perpendicular distance from point p to the infinite line through a and b. */
  function pointLineDistance(p, a, b) {
    const len = distance(a, b);
    if (len < EPS) return NaN;
    return Math.abs(signedArea2(a, b, p)) / len;
  }

  /**
   * Starting positions for A, B, X.
   * Centered in the 400 x 300 board (the applet's Reset() placed the circle
   * around x = W/3 with its lower arc extending slightly past y = H, and
   * placed A, B, X symmetrically) so the full circle and triangle EFW fit
   * inside the frame and the concurrency at G is visibly non-trivial.
   * Starts in the excircle configuration (as in Reset()), with showNames on.
   */
  function start() {
    return {
      A: pt(144, 158),
      B: pt(261, 168),
      X: pt(217, 127),
      showNames: true,
    };
  }

  /** Exact starting coordinates from ThreeTangents2Canvas.Reset() for a W x H canvas. */
  function appletResetPoints(width, height) {
    const w = width || APPLET.width;
    const h = height || APPLET.height;
    const r = Math.floor(w / 7);
    const cx = Math.floor(w / 3);
    const cy = Math.floor((h * 3) / 4);
    const ang = Math.PI / 2;
    return {
      X: pt(cx + r * Math.cos(ang), cy - r * Math.sin(ang)),
      A: pt(cx - r, (h * 3) / 4 - 30),
      B: pt(cx + r, (h * 3) / 4 - 30),
    };
  }

  /** Drag one of A, B, X inside the canvas bounds. */
  function withPoint(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "X") return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    return { ...state, [name]: q };
  }

  /** Toggle the Show names checkbox (ThreeTangents2Panel). */
  function withFlag(state, flag, on) {
    if (flag !== "showNames") return state;
    return { ...state, showNames: Boolean(on) };
  }

  /** Test whether point p lies strictly inside triangle (u, v, w). */
  function pointInTriangle(p, u, v, w) {
    const a1 = signedArea2(u, v, p);
    const a2 = signedArea2(v, w, p);
    const a3 = signedArea2(w, u, p);
    const pos = a1 > EPS && a2 > EPS && a3 > EPS;
    const neg = a1 < -EPS && a2 < -EPS && a3 < -EPS;
    return pos || neg;
  }

  /**
   * Compute the circle, the three tangents, triangle EFW, the concurrency
   * point G, the three concurrent lines (even when one vertex is at infinity),
   * and geometric diagnostics.
   */
  function compute(state) {
    const { A, B, X } = state;
    const circle = getCircle(A, B, X);
    if (!circle) {
      return {
        A, B, X,
        valid: false,
        circle: null,
        tangents: null,
        E: null, F: null, W: null, G: null,
        lines: null,
        role: "degenerate",
        concurrencyError: NaN,
      };
    }

    const O = circle.center;
    const tA = tangentLine(A, O);
    const tB = tangentLine(B, O);
    const tX = tangentLine(X, O);

    const E = lineIntersection(tA[0], tA[1], tX[0], tX[1]);
    const F = lineIntersection(tB[0], tB[1], tX[0], tX[1]);
    const W = lineIntersection(tA[0], tA[1], tB[0], tB[1]);

    // Direction of each line through a touchpoint and opposite vertex;
    // when that vertex is at infinity (two tangents parallel), the line
    // passes through the touchpoint parallel to those two tangents.
    const lineAF = F
      ? [A, F]
      : [A, pt(A.x + (tB[1].x - tB[0].x), A.y + (tB[1].y - tB[0].y))];
    const lineBE = E
      ? [B, E]
      : [B, pt(B.x + (tA[1].x - tA[0].x), B.y + (tA[1].y - tA[0].y))];
    const lineWX = W
      ? [W, X]
      : [X, pt(X.x + (tA[1].x - tA[0].x), X.y + (tA[1].y - tA[0].y))];

    const G = lineIntersection(lineAF[0], lineAF[1], lineBE[0], lineBE[1])
      || lineIntersection(lineAF[0], lineAF[1], lineWX[0], lineWX[1])
      || lineIntersection(lineBE[0], lineBE[1], lineWX[0], lineWX[1]);

    // Concurrency residual: max distance from G to the three lines AF, BE, WX.
    const concurrencyError = G
      ? Math.max(
          pointLineDistance(G, lineAF[0], lineAF[1]),
          pointLineDistance(G, lineBE[0], lineBE[1]),
          pointLineDistance(G, lineWX[0], lineWX[1])
        )
      : NaN;

    let role;
    if (!E || !F || !W) {
      role = "parallel";
    } else if (pointInTriangle(O, E, F, W)) {
      role = "incircle";
    } else {
      role = "excircle";
    }

    return {
      A, B, X,
      valid: true,
      circle,
      tangents: { A: tA, B: tB, X: tX },
      E, F, W, G,
      lines: { AF: lineAF, BE: lineBE, WX: lineWX },
      role,
      concurrencyError,
    };
  }

  return {
    APPLET,
    start,
    appletResetPoints,
    withPoint,
    withFlag,
    compute,
    circumcenter,
    getCircle,
    tangentLine,
    lineIntersection,
    pointLineDistance,
    distance,
    signedArea2,
  };
})();
