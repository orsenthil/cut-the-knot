"use strict";

/*
 * Orthic Mirror In Circle, from Alexander Bogomolny's applet
 * OrthicMirrorInCircle.  A circle has a vertical diameter CP; two points Q and
 * R on that diameter carry horizontal chords KN and ST.  The second crossing
 * of SQ with the circle is V, and X is where PV meets the chord through Q.
 * The page's claim is that CT goes through the same X: PV, CT and KN concur.
 * The reason is that CV and PT are altitudes of triangle CPX, so the line
 * through Q perpendicular to CP is its third altitude; Q is the foot of that
 * altitude because QN bisects the angle between QT and QV.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, OrthicMirrorInCircleCore, so the page loads
 * it with a plain <script> and porting/check-orthic-mirror-in-circle.mjs loads
 * it in Node.  A position is plain data: four points constrained to the
 * vertical x = WIDTH/3 and two checkbox booleans.
 */

const OrthicMirrorInCircleCore = (() => {
  // The Java canvas was 400 by 300; the SVG board uses the same coordinates.
  // The applet's init() uses integer division for all four starting points
  // and calls Fix(1) on them (x fixed, only y can be dragged).
  const WIDTH = 400;
  const HEIGHT = 300;
  const AXIS_X = Math.floor(WIDTH / 3); // 133 in the applet
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

  /** InsideTest.IsInside(R,P,C): (R-P)·(R-C) <= 0, i.e. R between P and C. */
  function between(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** Intersection of two infinite lines, by cross products. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    // GeoSDoub.Intersect refuses a determinant below one pixel (returns NaN).
    if (Math.abs(den) < 1) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** The two crossings of line(a,b) with a circle; t = 0 is at a. */
  function lineCircle(a, b, circle) {
    const d = sub(b, a);
    const f = sub(a, circle.c);
    const A = dot(d, d);
    if (A < EPS) return [];
    const B = 2 * dot(f, d);
    const Cc = dot(f, f) - circle.r * circle.r;
    const disc = B * B - 4 * A * Cc;
    if (disc < 0) return [];
    const root = Math.sqrt(disc);
    return [add(a, mul(d, (-B - root) / (2 * A))),
            add(a, mul(d, (-B + root) / (2 * A)))];
  }

  /** GeoSDoub's Other(): the crossing at least one pixel from `known`. */
  function other(points, known) {
    if (!points || !points.length) return null;
    return dist(points[0], known) >= 1 ? points[0] : points[1];
  }

  /** Extend() in the applet: start + k units along the ray from start to end. */
  function extend(start, end, k) {
    const length = dist(start, end);
    if (length < EPS) return pt(start.x, start.y);
    return pt(start.x + (end.x - start.x) * k / length,
              start.y + (end.y - start.y) * k / length);
  }

  /** Law-of-cosines angle at the first point, as in GeoSDoub.ComputeAngle. */
  function angle(v, p, q) {
    const a = dist(v, p), b = dist(v, q), c = dist(p, q);
    if (a < EPS || b < EPS) return 0;
    return Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b))));
  }

  /**
   * Foot of the internal angle bisector at v on the segment pq.  The applet
   * rotates one ray by half the angle; the angle-bisector theorem gives the
   * same point and is better conditioned here.
   */
  function bisectorFoot(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    if (a + b < EPS) return pt(v.x, v.y);
    const t = a / (a + b); // |p-foot| / |p-q| = |v-p| / (|v-p| + |v-q|)
    return add(p, mul(sub(q, p), t));
  }

  /** The smaller angle between the lines vp and vq, in [0, PI/2]. */
  function lineAngle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    return Math.atan2(Math.abs(cross(a, b)), Math.abs(dot(a, b)));
  }

  function byX(a, b) {
    return a.x <= b.x ? [a, b] : [b, a];
  }

  /** The opening position, straight from OrthicMirrorInCircleCanvas.init(). */
  function start() {
    return {
      O: pt(AXIS_X, Math.floor(HEIGHT * 27 / 52)), // 133, 155
      P: pt(AXIS_X, Math.floor(HEIGHT / 5)),       // 133, 60
      Q: pt(AXIS_X, Math.floor(HEIGHT * 13 / 30)), // 133, 130
      R: pt(AXIS_X, Math.floor(HEIGHT * 2 / 3)),   // 133, 200
      showNames: true,
      showHint: false,
    };
  }

  /**
   * Every point the applet's Compute() makes.  Returns null exactly when the
   * applet sets NoDraw: Q and R closer than one pixel, or R outside the
   * diameter segment PC.  The unused A/B/W/CircleM are still computed, just
   * as the applet computes them before drawing only the lines it needs.
   */
  function compute(s) {
    const circle = { c: s.O, r: dist(s.O, s.P) };
    const C = pt(s.O.x, s.O.y + circle.r);
    if (dist(s.Q, s.R) < 1 || !between(s.R, s.P, C)) return null;

    // Q is the upper of the two points on the diameter, R the lower one.
    const swap = s.Q.y > s.R.y;
    const Q = swap ? s.R : s.Q;
    const R = swap ? s.Q : s.R;

    const [S, T] = byX(...lineCircle(R, pt(R.x + 200, R.y), circle));
    const [K, N] = byX(...lineCircle(Q, pt(Q.x + 200, Q.y), circle));
    const V = other(lineCircle(S, Q, circle), S);
    const U = pt(2 * s.O.x - V.x, V.y);

    const foot = bisectorFoot(Q, V, T);
    const atQ = angle(Q, V, foot);
    const PQ = dist(s.P, Q), RQ = dist(R, Q);
    const harmonic = PQ * RQ / (PQ + RQ);
    const scale = harmonic / Math.sin(atQ);
    const M = extend(Q, foot, scale);          // centre of the applet's CircleM
    const circleM = { c: M, r: harmonic };
    const W = extend(s.O, M, circle.r);
    const A = pt(circleM.c.x - circleM.r, circleM.c.y);
    const B = pt(circleM.c.x + circleM.r, circleM.c.y);

    // The applet's X is PV ∩ KN; the page's claim is that CT passes there too.
    const X = intersect(s.P, V, K, N);
    if (!X || !Number.isFinite(X.x) || !Number.isFinite(X.y) ||
        !Number.isFinite(M.x) || !Number.isFinite(M.y)) return null;
    return {
      O: s.O, P: s.P, circle, C, Q, R, S, T, K, N, V, U, W, A, B,
      circleM, foot, atQ, X,
      noDraw: false,
    };
  }

  /** Residuals for the page's claims, in board units or radians. */
  function claims(f) {
    if (!f || !f.X) return null;
    const distanceToLine = (p, a, b) => {
      const d = sub(b, a);
      return Math.abs(cross(sub(p, a), d)) / Math.max(dist(a, b), EPS);
    };
    const right = (v, p, q) => {
      const a = sub(p, v), b = sub(q, v);
      return Math.abs(dot(a, b)) / Math.max(Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y), EPS);
    };
    return {
      // X on KN (horizontal chord through Q), X on CT, and X above Q.
      kN: distanceToLine(f.X, f.K, f.N),
      cT: distanceToLine(f.X, f.C, f.T),
      pV: distanceToLine(f.X, f.P, f.V),
      axis: Math.abs(f.X.y - f.Q.y), // X sits on the horizontal chord through Q
      svQ: distanceToLine(f.Q, f.S, f.V),
      rightCVP: right(f.V, f.C, f.P),
      rightCTP: right(f.T, f.C, f.P),
      // S is the mirror of T in the vertical diameter.
      mirrorST: dist(f.S, pt(2 * f.circle.c.x - f.T.x, f.T.y)),
      // QN bisects the angle TQV.
      bisect: Math.abs(angle(f.Q, f.T, f.N) - angle(f.Q, f.N, f.V)),
      // The chord lengths ST and UT agree: U is V reflected in the diameter.
      mirrorUT: Math.abs(dist(f.U, f.T) - dist(pt(2 * f.circle.c.x - f.V.x, f.V.y), f.T)),
    };
  }

  /** Keep a dragged handle on its vertical line and inside the board. */
  function clampPoint(s, name, q) {
    if (!["O", "P", "Q", "R"].includes(name)) return q;
    return pt(s[name].x, Math.max(0, Math.min(HEIGHT, q.y)));
  }

  /** Move one of the four handles; nothing else can be dragged in the applet. */
  function move(s, name, q) {
    if (!["O", "P", "Q", "R"].includes(name) || !q) return s;
    return Object.assign({}, s, { [name]: clampPoint(s, name, q) });
  }

  /** The applet's two checkboxes. */
  function option(s, name, value) {
    if (name !== "showNames" && name !== "showHint") return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** Reset the four draggable points, keeping the chosen options. */
  function reset(s) {
    const fresh = start();
    return Object.assign({}, s, {
      O: fresh.O, P: fresh.P, Q: fresh.Q, R: fresh.R,
    });
  }

  /** The status line: the page's concurrency claim, measured live. */
  function describe(s, f) {
    if (!f || !f.X) {
      return "This setup has no drawing: put Q and R at least one pixel apart and both between P and C.";
    }
    const cl = claims(f);
    const err = Math.max(cl.kN, cl.cT, cl.svQ, cl.axis);
    const digits = err < 0.01 ? "less than 0.01" : err.toFixed(1);
    return `X is ${digits} board units from KN, CT and SV: the three lines meet at one point.`;
  }

  return {
    WIDTH, HEIGHT, AXIS_X, EPS,
    pt, sub, add, mul, dot, cross, dist, sqDist, between,
    intersect, lineCircle, other, extend, angle, bisectorFoot, lineAngle,
    start, compute, claims, clampPoint, move, option, reset, describe,
  };
})();
