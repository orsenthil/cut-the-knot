"use strict";

/*
 * Three Equal Circles (Inversion in the Incircle), from Alexander Bogomolny's
 * applet ThreeEqualCircles.
 *
 * For a triangle ABC with incenter I and inradius r, invert the three side
 * lines AB, BC, AC and the circumcircle in the incircle. Each side line is
 * tangent to the incircle at C', A', B' respectively, so it inverts to a circle
 * with diameter IC', IA', IB' — three circles of equal radius r/2 meeting at I.
 * Their second points of intersection A*, B*, C* are the inverses of the
 * vertices A, B, C (and also the midpoints of the intouch triangle A'B'C').
 * The circumcircle inverts to the circle through A*, B*, C*, which is the
 * nine-point circle of A'B'C' and has the very same radius r/2.
 *
 * The construction transcribes ThreeEqualCirclesCanvas:
 * GetIncircle() finds I via GeoSDoub.FindIncenter, drops perpendiculars AP,
 * BP, CP to BC, AC, AB, and averages their three distances from I.
 * GetCircumcircle() finds the circumcenter via the determinant formula and
 * averages the three vertex distances. ShowSideInversion() and
 * ShowCircleInversion() invert AB, BC, AC and the circumcircle in the incircle.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeEqualCirclesCore, so the page loads it with a
 * plain <script> and the logic test loads it in Node. The position is plain
 * data, so it can be saved and handed to the tutor as it is.
 */
const ThreeEqualCirclesCore = (() => {
  // From ThreeEqualCircles.getParameterInfo(): "(400 will do)" and "(300 will do)".
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Twice the signed area of triangle (a, b, c). */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** GeoSDoub.NearestPoint: foot of perpendicular from p to line qr. */
  function foot(p, q, r) {
    const dx = r.x - q.x, dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    return pt(q.x + dx * t, q.y + dy * t);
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

  /** ThreeEqualCirclesCanvas.GetCircumcircle: circumcenter and average radius. */
  function getCircumcircle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    return { center, radius };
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

  /**
   * ThreeEqualCirclesCanvas.GetIncircle: incenter I, touchpoints AP (on BC),
   * BP (on AC), CP (on AB), and the average of the three radii.
   */
  function getIncircle(a, b, c) {
    const I = incenter(a, b, c);
    if (!I) return null;
    const CP = foot(I, a, b);
    const BP = foot(I, a, c);
    const AP = foot(I, b, c);
    if (!AP || !BP || !CP) return null;
    const radius = (distance(I, CP) + distance(I, BP) + distance(I, AP)) / 3;
    if (!(radius > 1e-6)) return null;
    return { center: I, radius, touch: [AP, BP, CP] };
  }

  /** Inversion of point p in invCircle = { center, radius }. */
  function invertPoint(p, invCircle) {
    const dx = p.x - invCircle.center.x;
    const dy = p.y - invCircle.center.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < EPS) return null;
    const s = (invCircle.radius * invCircle.radius) / d2;
    return pt(invCircle.center.x + dx * s, invCircle.center.y + dy * s);
  }

  /**
   * InvLine.Invert for a line through p and q in invCircle.
   * A line not passing through the inversion center C inverts to the circle
   * whose diameter is CF', where F is the foot of C on pq and F' is the
   * inverse of F.
   */
  function invertLine(p, q, invCircle) {
    const F = foot(invCircle.center, p, q);
    if (!F) return null;
    const d = distance(invCircle.center, F);
    if (d < EPS) return null;
    const Fp = invertPoint(F, invCircle);
    if (!Fp) return null;
    return {
      center: midpoint(invCircle.center, Fp),
      radius: distance(invCircle.center, Fp) / 2,
    };
  }

  /**
   * InvLine.Invert for a circle (O, R) in invCircle (C, r).
   * When C does not lie on the circle, the inverse is a circle with
   * s = r^2 / (|O - C|^2 - R^2), center C + s(O - C), radius |s| * R.
   */
  function invertCircle(circle, invCircle) {
    const dx = circle.center.x - invCircle.center.x;
    const dy = circle.center.y - invCircle.center.y;
    const power = dx * dx + dy * dy - circle.radius * circle.radius;
    if (Math.abs(power) < EPS) return null;
    const s = (invCircle.radius * invCircle.radius) / power;
    return {
      center: pt(invCircle.center.x + s * dx, invCircle.center.y + s * dy),
      radius: Math.abs(s) * circle.radius,
    };
  }

  /**
   * The triangle the applet builds in init() for WIDTH=400, HEIGHT=300:
   * A, B, C on the circle centered at (W/2, H/2) of radius min(W, H)/3 at
   * angles -1.6, -4.0 and -0.2 radians. All three Show checkboxes start on
   * (matching the applet's ShowNames=1 parameter so the theorem is visible
   * immediately on open).
   */
  function start() {
    const cx = Math.floor(APPLET.width / 2);
    const cy = Math.floor(APPLET.height / 2);
    const rad = Math.floor(Math.min(APPLET.width, APPLET.height) / 3);
    const angles = [-1.6, -4.0, -0.2];
    return {
      V: angles.map((a) => pt(cx + rad * Math.cos(a), cy + rad * Math.sin(a))),
      showNames: true,
      showSideInversion: true,
      showCircleInversion: true,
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

  /** The three checkboxes of ThreeEqualCirclesPanel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /** Compute all geometric objects for the current triangle. */
  function compute(state) {
    const [A, B, C] = state.V;
    const incircle = getIncircle(A, B, C);
    const circumcircle = getCircumcircle(A, B, C);
    if (!incircle || !circumcircle) {
      return {
        A, B, C, valid: false,
        incircle: null, circumcircle: null,
        sideCircles: [null, null, null],
        circumInverse: null,
        vertexInverses: [null, null, null],
        euler: null,
      };
    }

    // Order matches ThreeEqualCirclesCanvas.ShowSideInversion: AB, BC, AC.
    const sideCircles = [
      invertLine(A, B, incircle),
      invertLine(B, C, incircle),
      invertLine(A, C, incircle),
    ];
    const circumInverse = invertCircle(circumcircle, incircle);
    const vertexInverses = [
      invertPoint(A, incircle),
      invertPoint(B, incircle),
      invertPoint(C, incircle),
    ];
    const oi = distance(circumcircle.center, incircle.center);
    const R = circumcircle.radius;
    const r = incircle.radius;
    const euler = { oi, R, r, lhs: oi * oi, rhs: R * R - 2 * R * r };

    return {
      A, B, C, valid: true,
      incircle, circumcircle,
      sideCircles, circumInverse,
      vertexInverses, euler,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    foot, circumcenter, getCircumcircle, incenter, getIncircle,
    invertPoint, invertLine, invertCircle, distance, midpoint,
  };
})();
