"use strict";

/*
 * Symmedian and the Tangents, from Alexander Bogomolny's applet Symmedian.
 *
 * Take a triangle ABC and its circumcircle. The tangents to the circle at A
 * and B meet at a point S. The line CS is the symmedian from C: the mirror
 * image of the median CM in the angle bisector CL. The applet draws the
 * circle, the three lines CM, CL and CS (L is the point of the circle nearest
 * S, T is the opposite end of that diameter), and, on request ("hint"), the
 * antiparallel to AB through S, which meets the lines CA and CB at U and V.
 * The page's proof: SU = SA, SV = SB and SA = SB, so S is the midpoint of UV;
 * the midpoints of all antiparallels to AB lie on the symmedian, so CS is it.
 *
 * The applet builds every point as the intersection of two lines (tangent at
 * A with tangent at B; the parallel to the tangent at C through S with CA and
 * CB), and so does this file. The tangent at P is the line through P
 * perpendicular to OP, which is how the applet's Perp() draws it.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SymmedianCore, so the page loads it with a
 * plain <script> and porting/check-symmedian.mjs loads it in Node. The
 * position is plain data (three points and two checkbox booleans); every
 * function returns a new position and leaves the one it was given untouched.
 */
const SymmedianCore = (() => {
  // The Java canvas was 400 by 300 and the circle may leave it; the SVG board
  // is 400 wide and 340 tall so the opening circle fits.
  const WIDTH = 400;
  const HEIGHT = 340;
  const MARGIN = 14;
  const EPS = 1e-9;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;

  /** Intersection of line(a,b) with line(c,d); null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < EPS * (len(r) * len(s) + 1)) return null;
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }

  /** GeoSDoub.FindCircumcenter: null for three points on a line. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
    return {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
  }

  /** The applet's Perp(P, O): a second point on the line through P that is perpendicular to PO. */
  function perpEnd(p, o) {
    return { x: p.x + (o.y - p.y) * 10, y: p.y - (o.x - p.x) * 10 };
  }

  /** The opening triangle, from the applet's Reset() on a 400 by 300 canvas. */
  function start() {
    const w = 400, h = 300, r = 80;
    const cx = w / 2, cy = Math.floor((h * 2) / 3) + 25;
    const a30 = 0.5235987755982988;
    return {
      A: { x: cx - r, y: cy - 40 },
      B: { x: cx + r + 10, y: cy - 80 },
      C: { x: cx + r * Math.cos(a30) + 10, y: cy + r * Math.sin(a30) + 30 },
      showNames: true,
      showHint: false,
    };
  }

  /**
   * Everything the applet's Draw() works out. S, L, T, U and V are null when
   * they do not exist: S when the tangents are parallel (a right angle at C),
   * everything when the corners lie on one line.
   */
  function compute(s) {
    const { A, B, C } = s;
    const O = circumcenter(A, B, C);
    if (!O) return { A, B, C, O: null, R: 0, S: null, M: null, L: null, T: null, U: null, V: null };
    const R = (dist(O, A) + dist(O, B) + dist(O, C)) / 3;
    const S = intersect(A, perpEnd(A, O), B, perpEnd(B, O));
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    let L = null, T = null, U = null, V = null;
    if (S) {
      const d = dist(S, O);
      L = { x: O.x + (R * (S.x - O.x)) / d, y: O.y + (R * (S.y - O.y)) / d };
      T = { x: 2 * O.x - L.x, y: 2 * O.y - L.y };
      // The antiparallel: the parallel to the tangent at C, through S.
      const tc = perpEnd(C, O);
      const through = { x: S.x + (tc.x - C.x), y: S.y + (tc.y - C.y) };
      U = intersect(S, through, C, A);
      V = intersect(S, through, C, B);
    }
    return { A, B, C, O, R, S, M, L, T, U, V };
  }

  /** Where a dragged corner may go. */
  function clampPoint(s, name, q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  function move(s, name, q) {
    if (!["A", "B", "C"].includes(name)) return s;
    return Object.assign({}, s, { [name]: clampPoint(s, name, q) });
  }

  function option(s, name, value) {
    if (!["showNames", "showHint"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** Direction of the line pq as an angle in [0, PI). */
  function lineAngle(p, q) {
    let a = Math.atan2(q.y - p.y, q.x - p.x);
    if (a < 0) a += Math.PI;
    if (a >= Math.PI - 1e-12) a = 0;
    return a;
  }

  /** The angle (degrees, 0 to 90) between the lines CA and CS, and between CM and CB. */
  function mirrorAngles(f) {
    if (!f.S) return null;
    const deg = (v) => (v * 180) / Math.PI;
    const between = (a, b) => {
      let d = Math.abs(a - b) % Math.PI;
      if (d > Math.PI / 2) d = Math.PI - d;
      return deg(d);
    };
    return {
      ACS: between(lineAngle(f.C, f.A), lineAngle(f.C, f.S)),
      MCB: between(lineAngle(f.C, f.M), lineAngle(f.C, f.B)),
    };
  }

  /** The status line. */
  function describe(f, state) {
    if (!f.O) return "The three corners lie on one line, so there is no circle.";
    if (!f.S) return "The angle at C is a right angle, so the two tangents are parallel and never meet: the symmedian from C is then the altitude.";
    const m = mirrorAngles(f);
    const text = "Angle ACS = " + m.ACS.toFixed(1) + " degrees and angle MCB = " + m.MCB.toFixed(1) +
      " degrees: the symmedian CS is the mirror image of the median CM in the bisector CL.";
    if (state && state.showHint && f.U && f.V) {
      return text + " SU = " + dist(f.S, f.U).toFixed(1) + ", SA = " + dist(f.S, f.A).toFixed(1) +
        ", SV = " + dist(f.S, f.V).toFixed(1) + ", SB = " + dist(f.S, f.B).toFixed(1) + ".";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, start, compute, clampPoint, move, option, describe,
    circumcenter, intersect, dist, lineAngle, mirrorAngles,
  };
})();
