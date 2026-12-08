"use strict";

/*
 * Antiparallel via Three Reflections, from Alexander Bogomolny's applet
 * ThreeReflections (illustrating College Mathematics Journal problem #909 by
 * Francisco Javier Garcia Capitan).
 *
 * Let ABC be a triangle with incenter I. Let the internal angle bisector AI
 * meet side BC at L, and let X be the contact point of the incircle with BC.
 * Reflect L across X to get D on line BC, then reflect D across the angle
 * bisectors BI and CI to get B' (on line AB) and C' (on line AC).
 *
 * Then:
 *   1. IL = ID = IB' = IC', so L, D, B', C' are equidistant from I.
 *   2. Quadrilateral AB'IC' is cyclic (its circumcircle is ECircle).
 *   3. Line B'C' is antiparallel to BC with respect to angle BAC.
 *   4. Quadrilateral BCC'B' is cyclic (its circumcircle is Circle).
 *
 * The construction transcribes ThreeReflectionsCanvas.Compute():
 *   L = FindAngleBisector(A, B, C), Incircle = GetIncircle(A, B, C),
 *   X = NearestPoint(I, B, C), D = 2*X - L,
 *   Bp = ReflectPointInLine(D, line(B, I)),
 *   Cp = ReflectPointInLine(D, line(C, I)),
 *   Circle = average of GetCircumcircle(B, C, Bp) and GetCircumcircle(B, C, Cp),
 *   Bq = Intersect(D, Bp, I, B), Cq = Intersect(D, Cp, I, C),
 *   ECircle = GetCircumcircle(A, Bp, Cp).
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeReflectionsCore, so the page loads it with a
 * plain <script> and porting/check-three-reflections.mjs loads it in Node.
 */
const ThreeReflectionsCore = (() => {
  // From ThreeReflections.getParameterInfo(): "(400 will do)" and "(300 will do)".
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;
  const RAD2DEG = 180 / Math.PI;

  const pt = (x, y) => ({ x, y });
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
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

  /** GeoSDoub.NearestPoint: foot of perpendicular from p to line qr. */
  function foot(p, q, r) {
    const dx = r.x - q.x, dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    return pt(q.x + dx * t, q.y + dy * t);
  }

  /** GeoSDoub.ReflectPointInLine: reflection of p across line qr. */
  function reflectInLine(p, q, r) {
    const f = foot(p, q, r);
    if (!f) return null;
    return pt(2 * f.x - p.x, 2 * f.y - p.y);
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

  /** GeoSDoub.FindAngleBisector(A, B, C): where internal bisector of angle A meets BC. */
  function findAngleBisector(a, b, c) {
    const ab = distance(a, b);
    const ac = distance(a, c);
    const sum = ab + ac;
    if (sum < EPS) return null;
    return pt((ac * b.x + ab * c.x) / sum, (ac * b.y + ab * c.y) / sum);
  }

  /** GeoSDoub.FindIncenter: side-length-weighted average of A, B, C. */
  function incenter(a, b, c) {
    if (Math.abs(signedArea2(a, b, c)) < EPS) return null;
    const bc = distance(b, c);
    const ac = distance(a, c);
    const ab = distance(a, b);
    const perim = bc + ac + ab;
    if (perim < EPS) return null;
    return pt(
      (bc * a.x + ac * b.x + ab * c.x) / perim,
      (bc * a.y + ac * b.y + ab * c.y) / perim
    );
  }

  /** ThreeReflectionsCanvas.GetIncircle: incenter I and average of three side distances. */
  function getIncircle(a, b, c) {
    const I = incenter(a, b, c);
    if (!I) return null;
    const fAB = foot(I, a, b);
    const fBC = foot(I, b, c);
    const fCA = foot(I, c, a);
    if (!fAB || !fBC || !fCA) return null;
    const radius = (distance(I, fAB) + distance(I, fBC) + distance(I, fCA)) / 3;
    if (!(radius > 1e-6)) return null;
    return { center: I, radius };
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

  /** ThreeReflectionsCanvas.GetCircumcircle: circumcenter and average radius. */
  function getCircumcircle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    return { center, radius };
  }

  /**
   * The triangle ThreeReflectionsCanvas.init() builds for 400x300:
   *   dx = floor(w / 4) = 100, dy = floor(h / 5) = 60, ax = w * 3 / 5 = 240,
   *   A = (240, 60), B = (100, 240), C = (300, 240).
   * Unlike the original droodle where all four checkboxes start unchecked,
   * names, construction and statement start on so the construction and cyclic
   * circle are visible right away; hint starts off to keep the proof layer
   * one click away.
   */
  function start() {
    const dx = Math.floor(APPLET.width / 4);
    const dy = Math.floor(APPLET.height / 5);
    const ax = (APPLET.width * 3) / 5;
    return {
      V: [
        pt(ax, dy),
        pt(dx, APPLET.height - dy),
        pt(APPLET.width - dx, APPLET.height - dy),
      ],
      showNames: true,
      showConstruction: true,
      showStatement: true,
      showHint: false,
    };
  }

  /** Drag a corner inside the canvas. */
  function withPoint(state, name, p) {
    if (!/^[ABC]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    const V = state.V.slice();
    V[["A", "B", "C"].indexOf(name)] = q;
    return { ...state, V };
  }

  /** The four checkboxes of ThreeReflectionsPanel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /** Compute all geometric objects for the current triangle. */
  function compute(state) {
    const [A, B, C] = state.V;
    const incircle = getIncircle(A, B, C);
    if (!incircle) {
      return {
        A, B, C, valid: false,
        I: null, L: null, X: null, D: null,
        Bp: null, Cp: null, Bq: null, Cq: null,
        incircle: null, circle: null, eCircle: null,
        dParam: NaN, dOnSegment: false,
        angles: null, lengths: null,
        cyclicError: NaN, eCyclicError: NaN,
      };
    }

    const I = incircle.center;
    const L = findAngleBisector(A, B, C);
    const X = foot(I, B, C);
    const D = pt(2 * X.x - L.x, 2 * X.y - L.y);
    const Bp = reflectInLine(D, B, I);
    const Cp = reflectInLine(D, C, I);

    // Midpoints of DB' and DC' on the angle bisectors BI and CI.
    // Using foot(D, B, I) matches Intersect(D, Bp, I, B) and stays defined even if D = B.
    const Bq = foot(D, B, I);
    const Cq = foot(D, C, I);

    // Circumcircle of B, C, C', B' — matches Compute() averaging GetCircumcircle(B,C,Bp) and (B,C,Cp),
    // falling back to the non-degenerate triple when D coincides with B or C.
    const c1 = getCircumcircle(B, C, Bp);
    const c2 = getCircumcircle(B, C, Cp);
    let circle = null;
    if (c1 && c2) {
      circle = {
        center: midpoint(c1.center, c2.center),
        radius: (c1.radius + c2.radius) / 2,
      };
    } else {
      circle = c1 || c2;
    }

    // Circumcircle of A, B', C' (also passes through I).
    const eCircle = getCircumcircle(A, Bp, Cp) || getCircumcircle(A, I, Bp) || getCircumcircle(A, I, Cp);

    // Parameter of D along segment BC: 0 at B, 1 at C.
    const bcx = C.x - B.x, bcy = C.y - B.y;
    const bc2 = bcx * bcx + bcy * bcy;
    const dParam = bc2 > EPS ? ((D.x - B.x) * bcx + (D.y - B.y) * bcy) / bc2 : NaN;
    const dOnSegment = dParam > 1e-6 && dParam < 1 - 1e-6;

    const alpha = angleDeg(A, B, C);
    const beta = angleDeg(B, A, C);
    const gamma = angleDeg(C, A, B);
    const angles = {
      alpha,
      beta,
      gamma,
      alb: angleDeg(L, A, B),
      idl: angleDeg(D, I, L),
      idb: angleDeg(D, I, B),
      idc: angleDeg(D, I, C),
      abpI: angleDeg(Bp, A, I),
      acpI: angleDeg(Cp, A, I),
      bpICp: angleDeg(I, Bp, Cp),
      abpCp: angleDeg(Bp, A, Cp),
      acpBp: angleDeg(Cp, A, Bp),
    };

    const lengths = {
      il: distance(I, L),
      id: distance(I, D),
      ibp: distance(I, Bp),
      icp: distance(I, Cp),
    };

    const cyclicError = circle
      ? Math.max(
          Math.abs(distance(circle.center, B) - circle.radius),
          Math.abs(distance(circle.center, C) - circle.radius),
          Math.abs(distance(circle.center, Bp) - circle.radius),
          Math.abs(distance(circle.center, Cp) - circle.radius)
        )
      : NaN;

    const eCyclicError = eCircle
      ? Math.max(
          Math.abs(distance(eCircle.center, A) - eCircle.radius),
          Math.abs(distance(eCircle.center, Bp) - eCircle.radius),
          Math.abs(distance(eCircle.center, Cp) - eCircle.radius),
          Math.abs(distance(eCircle.center, I) - eCircle.radius)
        )
      : NaN;

    return {
      A, B, C, valid: true,
      I, L, X, D, Bp, Cp, Bq, Cq,
      incircle, circle, eCircle,
      dParam, dOnSegment,
      angles, lengths,
      cyclicError, eCyclicError,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    foot, reflectInLine, lineIntersection, findAngleBisector,
    incenter, getIncircle, circumcenter, getCircumcircle,
    distance, midpoint, angleDeg, signedArea2,
  };
})();
