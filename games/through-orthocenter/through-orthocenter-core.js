"use strict";

/*
 * Through Orthocenter (Reflections of a Point on the Circumcircle): pure,
 * DOM-free geometry core.
 *
 * Given a triangle ABC inscribed in a fixed circle (center (200, 150),
 * radius 60, matching ThroughOrthocenterCanvas.init()) and a fourth point P
 * on the same circumcircle:
 *   - Ta, Tb, Tc are the feet of the perpendiculars from P to BC, AC, AB
 *     (the Wallace-Simson line).
 *   - Pa, Pb, Pc are the reflections of P across BC, AC, AB (the image of
 *     Ta, Tb, Tc under the homothety centered at P with ratio 2).
 *   - Ha, Hb, Hc are the altitude feet of ABC, H is the orthocenter, and
 *     Ka, Kb, Kc are the reflections of H across BC, AC, AB (all three lie
 *     on the circumcircle).
 *   - T is the midpoint of segment PH.
 *
 * Theorem: Pa, Pb, Pc, and H are always collinear, on a line parallel to the
 * Simson line TaTbTc; and the Simson line always bisects PH at T.
 */

const ThroughOrthocenterCore = (() => {
  const BOARD = Object.freeze({ width: 400, height: 300 });
  const CENTER = Object.freeze({ x: 200, y: 150 });
  const RADIUS = 60; // Math.min(400, 300) / 5 in ThroughOrthocenterCanvas.init()

  const DEFAULT_ANGLES = Object.freeze({
    A: -1.6,
    B: -4.0,
    C: -0.2,
    P: -2.0,
  });

  const FLAGS = Object.freeze([
    "showNames",
    "showAltitudes",
    "showSimson",
    "showHalvedSegment",
    "showHint",
  ]);

  const EPS = 1e-9;

  function pointAt(angle) {
    return {
      x: CENTER.x + RADIUS * Math.cos(angle),
      y: CENTER.y + RADIUS * Math.sin(angle),
    };
  }

  function angleOf(pt) {
    return Math.atan2(pt.y - CENTER.y, pt.x - CENTER.x);
  }

  function projectToCircle(pt) {
    const dx = pt.x - CENTER.x;
    const dy = pt.y - CENTER.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return pointAt(0);
    return {
      x: CENTER.x + (dx / d) * RADIUS,
      y: CENTER.y + (dy / d) * RADIUS,
    };
  }

  function dist(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /** Reflect p across m: matches ThroughOrthocenterCanvas.Extend(p, m) = 2m - p. */
  function extend(p, m) {
    return { x: 2 * m.x - p.x, y: 2 * m.y - p.y };
  }

  /** Foot of perpendicular from p to line ab (GeoSDoub.FindAltitude). */
  function foot(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS * EPS) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** Intersection of lines ab and cd, or null if parallel (GeoSDoub.Intersect). */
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

  /** Signed twice-area of triangle abc. */
  function twiceArea(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** Given collinear points, return the two farthest apart so a segment covers all of them. */
  function extremalPair(pts) {
    let bestA = pts[0];
    let bestB = pts[0];
    let bestD = -1;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = dist(pts[i], pts[j]);
        if (d > bestD) {
          bestD = d;
          bestA = pts[i];
          bestB = pts[j];
        }
      }
    }
    return [bestA, bestB];
  }

  /** Maximum perpendicular distance of pts from the line through span[0], span[1]. */
  function maxLineDeviation(pts, span) {
    const [u, v] = span;
    const len = dist(u, v);
    if (len < EPS) return 0;
    let maxErr = 0;
    for (const p of pts) {
      const err = Math.abs(twiceArea(u, v, p)) / len;
      if (err > maxErr) maxErr = err;
    }
    return maxErr;
  }

  /** Directed angle mod PI from line(v, p) to line(v, q), in [0, 180) degrees. */
  function directedLineAngleDeg(v, p, q) {
    const a1 = Math.atan2(p.y - v.y, p.x - v.x);
    const a2 = Math.atan2(q.y - v.y, q.x - v.x);
    let diff = ((a2 - a1) * 180) / Math.PI;
    diff = ((diff % 180) + 180) % 180;
    return diff;
  }

  /** Undirected acute/obtuse angle at v between rays v->p and v->q, in [0, 180] degrees. */
  function angleDeg(v, p, q) {
    const ax = p.x - v.x, ay = p.y - v.y;
    const bx = q.x - v.x, by = q.y - v.y;
    const na = Math.hypot(ax, ay), nb = Math.hypot(bx, by);
    if (na < EPS || nb < EPS) return 0;
    const c = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (na * nb)));
    return (Math.acos(c) * 180) / Math.PI;
  }

  function start() {
    return {
      angles: { ...DEFAULT_ANGLES },
      showNames: false,
      showAltitudes: false,
      showSimson: false,
      showHalvedSegment: false,
      showHint: false,
    };
  }

  function withAngle(state, name, angle) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_ANGLES, name)) return state;
    return {
      ...state,
      angles: { ...state.angles, [name]: angle },
    };
  }

  function withPoint(state, name, pt) {
    return withAngle(state, name, angleOf(pt));
  }

  function withFlag(state, flag, value) {
    if (!FLAGS.includes(flag)) return state;
    return { ...state, [flag]: Boolean(value) };
  }

  function compute(state) {
    const A = pointAt(state.angles.A);
    const B = pointAt(state.angles.B);
    const C = pointAt(state.angles.C);
    const P = pointAt(state.angles.P);

    const ab = dist(A, B);
    const bc = dist(B, C);
    const ca = dist(C, A);
    const area2 = Math.abs(twiceArea(A, B, C));

    // Degenerate if two triangle vertices coincide or triangle has negligible area.
    const valid = ab > 1 && bc > 1 && ca > 1 && area2 > 1;
    if (!valid) {
      return {
        valid: false,
        circle: { center: CENTER, radius: RADIUS },
        A, B, C, P,
      };
    }

    // Altitudes and orthocenter H (mirroring ThroughOrthocenterCanvas.Draw)
    const Ha = foot(A, B, C);
    const Hb = foot(B, A, C);
    const Hc = foot(C, B, A);

    // If A == Ha (right angle at B or C), A-Ha is degenerate; fall back to the
    // vector identity H = O + (A - O) + (B - O) + (C - O).
    let H = null;
    if (dist(A, Ha) > EPS && dist(B, Hb) > EPS) {
      H = lineIntersection(A, Ha, B, Hb);
    }
    if (!H && dist(B, Hb) > EPS && dist(C, Hc) > EPS) {
      H = lineIntersection(B, Hb, C, Hc);
    }
    if (!H) {
      H = {
        x: A.x + B.x + C.x - 2 * CENTER.x,
        y: A.y + B.y + C.y - 2 * CENTER.y,
      };
    }

    // Reflections of H in the sides (each lies on the circumcircle)
    const Ka = extend(H, Ha);
    const Kb = extend(H, Hb);
    const Kc = extend(H, Hc);

    // Feet of perpendiculars from P to the sides (Simson line points)
    const Ta = foot(P, B, C);
    const Tb = foot(P, A, C);
    const Tc = foot(P, B, A);

    // Reflections of P in the sides (collinear with H)
    const Pa = extend(P, Ta);
    const Pb = extend(P, Tb);
    const Pc = extend(P, Tc);

    // Midpoint of PH (lies on the Simson line)
    const T = midpoint(P, H);

    const simsonSpan = extremalPair([Ta, Tb, Tc, T]);
    const reflectionSpan = extremalPair([Pa, Pb, Pc, H]);
    const reflectionSpanP = extremalPair([Pa, Pb, Pc]);

    const simsonError = maxLineDeviation([Ta, Tb, Tc, T], simsonSpan);
    const reflectionError = maxLineDeviation([Pa, Pb, Pc, H], reflectionSpan);

    const ph = dist(P, H);
    const pt = dist(P, T);
    const th = dist(T, H);

    // Angles of the triangle
    const alpha = angleDeg(A, B, C);
    const beta = angleDeg(B, C, A);
    const gamma = angleDeg(C, A, B);

    return {
      valid: true,
      circle: { center: CENTER, radius: RADIUS },
      A, B, C, P,
      Ha, Hb, Hc, H,
      Ka, Kb, Kc,
      Ta, Tb, Tc,
      Pa, Pb, Pc,
      T,
      simsonSpan,
      reflectionSpan,
      reflectionSpanP,
      simsonError,
      reflectionError,
      distances: { ph, pt, th },
      angles: { alpha, beta, gamma },
      proofAngles: {
        TaTbP: directedLineAngleDeg(Tb, Ta, P),
        TaCP: directedLineAngleDeg(C, Ta, P),
        BKbP: directedLineAngleDeg(Kb, B, P),
        KbHPb: directedLineAngleDeg(H, Pb, Kb),
      },
    };
  }

  return {
    BOARD,
    CENTER,
    RADIUS,
    DEFAULT_ANGLES,
    FLAGS,
    start,
    pointAt,
    angleOf,
    projectToCircle,
    withAngle,
    withPoint,
    withFlag,
    compute,
    // Pure helpers exposed for testing
    dist,
    midpoint,
    extend,
    foot,
    lineIntersection,
    directedLineAngleDeg,
  };
})();
