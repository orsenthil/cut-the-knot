"use strict";

/*
 * Thebault 3, from Alexander Bogomolny's applet Thebault3.
 *
 * A, B and C are a triangle; M lies on the side BC. The applet fits two small
 * circles into the angles AMB and AMC: each one touches the two sides of its
 * angle (one of them is the base BC, the other is the cevian AM) and also
 * touches the circumcircle of ABC from inside. The surprising fact is that
 * their centres P and Q and the incenter I of ABC are always on one line.
 *
 * GetTouchyCircle in the applet writes the centre as M + t*u, where u is the
 * internal angle-bisector direction at M. A circle of radius rho = t*sin(theta)
 * centred there touches both sides of the 2*theta angle, so requiring internal
 * tangency to the circumcircle, |M + t*u - O| = R - rho, gives a quadratic in
 * t: cos^2(theta)*t^2 + 2*b*t + (|M-O|^2 - R^2) = 0, with
 * b = (M-O).u + R*sin(theta). The applet takes the root with the plus sign. This file is that construction in plain data: no document,
 * no window, no storage. porting/check-thebault-3.mjs compares it against a
 * second, literal transcription of the applet's own bytecode.
 */
const Thebault3Core = (() => {
  // The Java canvas was 400 by 300. init() used min(400,300)/5 = 60, then
  // B = (width/4, 240), C = (4*width/5, 240), M = (2*width/3, 240) with
  // integer division, A = (width/3, 60/2). Only B, C and M were restricted to
  // the horizontal base line.
  const WIDTH = 400;
  const HEIGHT = 300;
  const BASE_Y = 240;
  const MARGIN = 6;
  const HANDLES = ["A", "B", "C", "M"];
  const OPTIONS = ["showCircles", "showLine", "showNames"];
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The perpendicular distance from p to the infinite line through a and b. */
  function lineDistance(p, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y;
    const len2 = vx * vx + vy * vy;
    if (len2 <= EPS) return dist(p, a);
    const t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2;
    return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
  }

  /** GeoSDoub.ComputeAngle: the angle at v between the rays to p and q. */
  function angleAt(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    if (a <= EPS || b <= EPS) return NaN;
    const c = sqDist(p, q);
    const cosine = clamp((a * a + b * b - c) / (2 * a * b), -1, 1);
    return Math.acos(cosine);
  }

  /**
   * The direction of the internal bisector at v. Adding the two unit rays is
   * the same point GeoSDoub.FindAngleBisector gets by rotating one ray by half
   * the angle and intersecting it with the opposite side.
   */
  function bisectorUnit(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    if (a <= EPS || b <= EPS) return null;
    const u = { x: (p.x - v.x) / a + (q.x - v.x) / b, y: (p.y - v.y) / a + (q.y - v.y) / b };
    const len = Math.hypot(u.x, u.y);
    if (len <= EPS) return null; // the two rays point in opposite directions
    return { x: u.x / len, y: u.y / len };
  }

  /** Circumcentre from the two perpendicular bisectors, plus the applet's radius. */
  function circumcircle(A, B, C) {
    const m1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const m2 = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
    const d1 = { x: B.y - A.y, y: A.x - B.x };
    const d2 = { x: C.y - B.y, y: B.x - C.x };
    const den = cross(d1, d2);
    // A sub-pixel residue from a pointer drag counts as collinear: there is no
    // triangle to draw, so return no circles instead of a huge near-degenerate one.
    if (!Number.isFinite(den) || Math.abs(den) <= 1e-4 * dist(A, B) * dist(B, C)) return null;
    const t = cross({ x: m2.x - m1.x, y: m2.y - m1.y }, d2) / den;
    const center = { x: m1.x + t * d1.x, y: m1.y + t * d1.y };
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
    const r = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
    return { center, r };
  }

  /** Incenter by the side-length weights; radius is the mean of three distances. */
  function incircle(A, B, C) {
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const sum = a + b + c;
    if (!(sum > EPS)) return null;
    const center = {
      x: (a * A.x + b * B.x + c * C.x) / sum,
      y: (a * A.y + b * B.y + c * C.y) / sum,
    };
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
    const r = (lineDistance(center, A, B) + lineDistance(center, B, C) +
      lineDistance(center, C, A)) / 3;
    if (!Number.isFinite(r)) return null;
    return { center, r };
  }

  /** One of the two circles, fitted into the angle at M between P and Q. */
  function touch(M, P, Q, circum) {
    if (!circum) return null;
    const u = bisectorUnit(M, P, Q);
    const angle = angleAt(M, P, Q);
    if (!u || !Number.isFinite(angle)) return null;
    const theta = angle / 2;
    const cos2 = Math.cos(theta) ** 2;
    if (cos2 <= EPS) return null;
    const sinTheta = Math.sin(theta);
    const power = sqDist(M, circum.center) - circum.r * circum.r;
    const b = dot({ x: M.x - circum.center.x, y: M.y - circum.center.y }, u) +
      circum.r * sinTheta;
    const disc = b * b - cos2 * power;
    if (disc < 0) return null; // the applet returns null here too
    const t = (-b + Math.sqrt(disc)) / cos2;
    const center = { x: M.x + t * u.x, y: M.y + t * u.y };
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
    const r = lineDistance(center, M, P);
    if (!Number.isFinite(r)) return null;
    return { center, r, t, theta, u };
  }

  /** The opening figure, straight from the applet's canvas init(). */
  function start() {
    const step = Math.floor(Math.min(WIDTH, HEIGHT) / 5);
    return {
      A: { x: Math.floor(WIDTH / 3), y: step / 2 },
      B: { x: Math.floor(WIDTH / 4), y: HEIGHT - step },
      C: { x: Math.floor(4 * WIDTH / 5), y: HEIGHT - step },
      M: { x: Math.floor(2 * WIDTH / 3), y: HEIGHT - step },
      showCircles: false,
      showLine: false,
      showNames: false,
    };
  }

  /** B, C and M slide only along the base; A is free. */
  function clampPoint(s, name, q) {
    if (name === "A") {
      return {
        x: clamp(q.x, MARGIN, WIDTH - MARGIN),
        y: clamp(q.y, MARGIN, HEIGHT - MARGIN),
      };
    }
    return {
      x: clamp(q.x, 60, WIDTH - 60),
      y: BASE_Y,
    };
  }

  /** Move one handle. Never mutate the given position. */
  function move(s, name, q) {
    if (!HANDLES.includes(name)) return s;
    return { ...s, [name]: clampPoint(s, name, q) };
  }

  /** The three checkboxes of the applet's south panel. */
  function option(s, name, value) {
    if (!OPTIONS.includes(name)) return s;
    return { ...s, [name]: !!value };
  }

  /** Everything Draw() works out. P fits angle AMB, Q fits angle AMC. */
  function compute(s) {
    const { A, B, C, M } = s;
    const circum = circumcircle(A, B, C);
    const inc = incircle(A, B, C);
    const P = touch(M, A, B, circum);
    const Q = touch(M, A, C, circum);
    const f = {
      A, B, C, M, circum, inc, P, Q,
      degenerate: !circum || !inc,
      both: !!P && !!Q,
      collinear: null,
    };
    if (f.both) {
      // Scale-free test: the area of the triangle IPQ divided by PQ^2.
      const pq = dist(P.center, Q.center);
      f.collinear = pq > EPS
        ? Math.abs(cross({ x: inc.center.x - P.center.x, y: inc.center.y - P.center.y },
          { x: Q.center.x - P.center.x, y: Q.center.y - P.center.y })) / (pq * pq)
        : null;
    }
    return f;
  }

  /** A plain-language sentence for the live status line. */
  function describe(f, s) {
    if (f.degenerate) {
      return "The three corners of the triangle must not lie on one line. Move A to make a triangle.";
    }
    if (!f.both) {
      return "One of the two small circles cannot fit here. Move M between B and C.";
    }
    const line = f.collinear !== null && f.collinear < 1e-6
      ? "The centres P and Q and the incenter I lie on one straight line."
      : "The centres P and Q are drawn; move M to line them up with I.";
    const options = [];
    if (s.showCircles) options.push("circles");
    if (s.showLine) options.push("the line through P and Q");
    if (s.showNames) options.push("names");
    return line + (options.length ? " Showing " + options.join(", ") + "." : "");
  }

  return {
    WIDTH, HEIGHT, BASE_Y, MARGIN, HANDLES, OPTIONS,
    start, clampPoint, move, option, compute, describe,
    dist, sqDist, dot, cross, angleAt, bisectorUnit, lineDistance,
    circumcircle, incircle, touch,
  };
})();
