"use strict";

/*
 * Tangent and Equilateral Triangle, from Alexander Bogomolny's applet
 * TangentAndEquilateralTriangle. An equilateral triangle ABC and a line l
 * through C determine two circles: one touching l, AC and the line AB to the
 * left of A, the other touching l, BC and AB to the right of B. The sangaku
 * asks for the sum of their radii as the line turns about C.
 *
 * The key idea the code uses is the applet's own construction: each centre is
 * the intersection of two angle bisectors, one at A or B, the other at C, and
 * the radius is the mean distance from that centre to the three lines it
 * touches (exactly GetIncircle in the Java source). The draggable point P
 * defines l; the applet reflects P in C to keep a point on each ray of l, so
 * this file does too, in the same order and with the same comparison.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentAndEquilateralTriangleCore, so the
 * page loads it with a plain <script> and
 * porting/check-tangent-and-equilateral-triangle.mjs loads it in Node. The
 * position is plain data and every function returns a new position.
 */
const TangentAndEquilateralTriangleCore = (() => {
  // The applet was embedded at WIDTH=500, HEIGHT=300; its canvas computed the
  // same triangle from those numbers: centre (250,200), radius 60,
  // angles 150, 30 and -90 degrees (screen y points down).
  const WIDTH = 500;
  const HEIGHT = 300;
  const A150 = 2.6179938779914944;
  const A120 = 2.0943951023931953;
  const EPS = 1e-12;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect: line(a,b) with line(c,d), null when parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < EPS) return null;
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }

  /** GeoSDoub.NearestPoint: the foot of the perpendicular onto line(a,b). */
  function nearestPoint(p, a, b) {
    const d = sub(b, a);
    if (d.x * d.x + d.y * d.y < 0.1) return { x: p.x, y: p.y };
    const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y);
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }

  /** GeoSDoub.FindOrientation(p,v,q), in screen coordinates. */
  function orientation(p, v, q) {
    const s = q.x * (p.y - v.y) + q.y * (v.x - p.x) + p.x * v.y - p.y * v.x;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle(p,v,q): the angle at p, between v and q. */
  function angle(p, v, q) {
    const a = sub(v, p), b = sub(q, p);
    const cos = (a.x * b.x + a.y * b.y) / (len(a) * len(b));
    return Math.acos(clamp(cos, -1, 1));
  }

  /** GeoSDoub.Rotate: rotate v about p by t, with the orientation sign. */
  function rotate(p, v, t, sign) {
    const c = Math.cos(t), s = Math.sin(t);
    const dx = v.x - p.x, dy = v.y - p.y;
    return { x: p.x + c * dx - sign * s * dy, y: p.y + sign * s * dx + c * dy };
  }

  /** GeoSDoub.FindAngleBisector(p,v,q): the internal bisector at p. */
  function bisector(p, v, q) {
    const turned = rotate(p, v, angle(p, v, q) / 2, orientation(p, v, q));
    return intersect(p, turned, v, q);
  }

  /** The applet's GetIncircle: bisectors at V and W, then the mean distance. */
  function incircle(V, W, onLine, onSide) {
    const bV = bisector(W, V, onLine); // bisector at W, between V and the line l
    const bW = bisector(V, W, onSide); // bisector at V, between W and AB
    if (!bV || !bW) return null;
    const I = intersect(V, bW, W, bV);
    if (!I || !Number.isFinite(I.x) || !Number.isFinite(I.y)) return null;
    const r = (dist(I, nearestPoint(I, V, W)) +
      dist(I, nearestPoint(I, W, onLine)) +
      dist(I, nearestPoint(I, onSide, V))) / 3;
    return { x: I.x, y: I.y, r };
  }

  /** The position the applet opens with. The second embedding on the page has
   *  ShowNames=1, and sets ShowHint from it; ShowStatement starts unchecked. */
  function start() {
    const radius = Math.floor(Math.min(WIDTH, HEIGHT) / 5);
    const cx = WIDTH / 2, cy = (HEIGHT * 2) / 3;
    return {
      A: { x: cx + radius * Math.cos(A150), y: cy + radius * Math.sin(A150) },
      B: { x: cx + radius * Math.cos(A150 - A120), y: cy + radius * Math.sin(A150 - A120) },
      C: { x: cx + radius * Math.cos(A150 - 2 * A120), y: cy + radius * Math.sin(A150 - 2 * A120) },
      P: { x: WIDTH - 20, y: Math.floor(HEIGHT / 7) },
      showNames: true,
      showHint: true,
      showStatement: false,
    };
  }

  /** Reflect q in p, as the applet's Reflect(q,p) does. */
  function reflect(q, p) {
    return { x: 2 * p.x - q.x, y: 2 * p.y - q.y };
  }

  /** PointIsEligible kept the dragged point just inside the canvas. */
  function clampPoint(q) {
    return { x: clamp(q.x, 3, WIDTH - 1), y: clamp(q.y, 1, HEIGHT - 2) };
  }

  function move(state, name, q) {
    if (name !== "P") return state;
    return Object.assign({}, state, { P: clampPoint(q) });
  }

  function option(state, name, value) {
    if (!["showNames", "showHint", "showStatement"].includes(name)) return state;
    return Object.assign({}, state, { [name]: !!value });
  }

  /** Where l cuts the horizontal line AB, or null when l is parallel to it. */
  function baseCrossing(C, P, baseY) {
    if (Math.abs(P.y - C.y) < EPS) return null;
    return C.x + ((baseY - C.y) * (P.x - C.x)) / (P.y - C.y);
  }

  /**
   * Everything the applet's Compute() and Draw() work out. `valid` is false
   * when P is within 2 pixels of C: Compute() then returns without touching
   * either circle, so the page keeps the last drawing it had.
   */
  function compute(state) {
    const { A, B, C, P } = state;
    const out = Object.assign({}, state, {
      valid: false, CircleA: null, CircleB: null, inside: false,
      s: dist(A, B), h: Math.abs(C.y - A.y),
    });
    if (dist(C, P) < 2) return out;

    // Compute() compares P.x with C.x twice, choosing opposite points on l.
    const pRight = P.x > C.x ? P : reflect(P, C);
    const pLeft = P.x > C.x ? reflect(P, C) : P;
    const circleA = incircle(A, C, pLeft, { x: 0, y: A.y });
    const circleB = incircle(B, C, pRight, { x: WIDTH, y: A.y });
    Object.assign(out, {
      valid: !!(circleA && circleB),
      CircleA: circleA, CircleB: circleB,
      pLeft, pRight,
    });
    if (!out.valid) return out;

    const a = circleA, b = circleB;
    // Ba, Bb are the tangencies on AB; Pa, Pb on AC and BC; Ta, Tb on l.
    const Ba = { x: a.x, y: A.y }, Bb = { x: b.x, y: B.y };
    const Pa = nearestPoint(a, A, C), Pb = nearestPoint(b, B, C);
    const Ta = nearestPoint(a, P, C), Tb = nearestPoint(b, P, C);
    Object.assign(out, {
      Ba, Bb, Pa, Pb, Ta, Tb,
      x: dist(A, Pa), y: dist(B, Pb),
      ra: a.r, rb: b.r, sum: a.r + b.r,
      lineAy: a.y < A.y ? a.y - a.r : a.y + a.r,
      lineBy: b.y < B.y ? b.y - b.r : b.y + b.r,
      Ma: { x: 30, y: a.y < A.y ? a.y - a.r : a.y + a.r },
      Mb: { x: 30, y: b.y < B.y ? b.y - b.r : b.y + b.r },
      Mc: { x: 30, y: C.y },
      crossing: baseCrossing(C, P, A.y),
    });
    out.inside = out.crossing !== null && out.crossing > A.x && out.crossing < B.x;
    return out;
  }

  const fmt = (n) => n.toFixed(1);

  /** The status line: it describes the figure, since a demo never ends. */
  function describe(f) {
    if (!f || !f.valid) {
      return "Move the grey point away from the top corner: the line needs two different points.";
    }
    const common = " r_a = " + fmt(f.ra) + ", r_b = " + fmt(f.rb) + ".";
    if (f.inside) {
      return "The line cuts the base of the triangle, so the sangaku sum fails: r_a + r_b = " +
        fmt(f.sum) + ", not the height " + fmt(f.h) + "." + common;
    }
    return "r_a + r_b = " + fmt(f.sum) + ", the height of the triangle (" + fmt(f.h) +
      "). x + y = " + fmt(f.x + f.y) + " = half a side." + common;
  }

  /** Demos have no win or loss. Kept for the shared page pattern. */
  function result() { return null; }

  return {
    WIDTH, HEIGHT, start, compute, describe, result,
    move, option, clampPoint, incircle, bisector, angle, orientation, rotate,
    intersect, nearestPoint, reflect, baseCrossing, dist,
  };
})();
