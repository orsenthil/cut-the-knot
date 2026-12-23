"use strict";

/*
 * Tangent to Two Circles, from Alexander Bogomolny's applet
 * TangentToTwoCircles (the second applet on the page, with show=1).
 *
 * Two circles touch a line AB at A and B and touch each other at T. A and B
 * slide along the line; C and D, the circle centres, slide up and down. The
 * applet keeps the circles tangent by choosing the second radius as
 * rB = dist(A,B)^2 / (4 rA), which is what (rA + rB)^2 = d^2 + (rA - rB)^2
 * says. It takes their common point T as the point dividing CD in the ratio
 * rA : rB, then cuts the tangent at T with AB to get O. The page's claim is
 * that T always lies on the circle centred at the midpoint of AB with radius
 * d/2, and that OA = OT = OB.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, TangentToTwoCirclesCore, so the page
 * loads it with a plain <script> and porting/check-tangent-to-two-circles.mjs
 * loads it in Node. The position is plain data; every function returns a new
 * position and leaves the one it was given untouched.
 */
const TangentToTwoCirclesCore = (() => {
  // The applet's canvas was 600 by 550. Its opening radius was random in
  // [50, 125); we take the middle, 87.5, so the page opens reproducibly.
  const WIDTH = 600;
  const HEIGHT = 550;
  const MARGIN = 14;
  const POINTS = ["A", "B", "C", "D"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The applet's SecondRadius(): a guard, then d^2 / (4 r). */
  function secondRadius(radius, d) {
    return Math.abs(radius) < 0.1 || d < 0.1 ? 1 : (d * d) / (4 * radius);
  }

  /** The opening figure, from the applet's init() on a 600 by 550 canvas. */
  function start() {
    const q = WIDTH / 4;
    const r = q / 3 + q / 4;
    const A = { x: WIDTH / 2 - q, y: Math.floor((HEIGHT * 5) / 6) };
    const B = { x: WIDTH / 2 + q / 2, y: A.y };
    const C = { x: A.x, y: A.y - r };
    const D = { x: B.x, y: B.y - secondRadius(r, dist(A, B)) };
    return {
      A, B, C, D,
      showNames: true,   // the page's second applet has <param name="show" value="1">
      showHint: true,    // the applet sets both boxes from that same parameter
      tracePoints: false,
      trace: [],
    };
  }

  /**
   * GeoSDoub.Intersect(p1,p2,p3,p4), transcribed literally. The applet treats
   * a determinant below 1 as "no intersection" and draws NaN nowhere.
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (!(Math.abs(det) >= 1)) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** Everything the applet's ComputePoints() works out, as plain data. */
  function compute(s) {
    const rA = dist(s.C, s.A);
    const rB = dist(s.D, s.B);
    const sum = rA + rB;
    const wC = rB / sum; // applet's local3
    const wD = rA / sum; // applet's local1
    const T = {
      x: s.C.x * wC + s.D.x * wD,
      y: s.C.y * wC + s.D.y * wD,
    };
    // The second point on the common tangent at T: a turn of 90 degrees.
    const tangentEnd = { x: T.x - (s.C.y - T.y), y: T.y + (s.C.x - T.x) };
    const O = intersect(T, tangentEnd, s.A, s.B);
    const d = dist(s.A, s.B);
    const M = { x: (s.A.x + s.B.x) / 2, y: (s.A.y + s.B.y) / 2 };
    return {
      A: s.A, B: s.B, C: s.C, D: s.D, rA, rB, T, tangentEnd, O, M, d,
      locus: { center: M, radius: d / 2 },
      trace: s.trace || [],
    };
  }

  /** Where a point may go: A and B along AB, C and D up and down. */
  function clampPoint(s, name, q) {
    const x = clamp(q.x, MARGIN, WIDTH - MARGIN);
    const y = clamp(q.y, MARGIN, HEIGHT - MARGIN);
    if (name === "A" || name === "B") return { x, y: s[name].y };
    if (name === "C" || name === "D") return { x: s[name].x, y };
    return { x, y };
  }

  /**
   * Move one point and restore tangency exactly as the applet's
   * AdjustPoints()/Adjust() do. Dragging A or B wipes the trace; dragging C
   * or D leaves it and adds the new T while tracing is on.
   */
  function move(s, name, q) {
    if (!POINTS.includes(name)) return s;
    const p = clampPoint(s, name, q);
    let next;
    if (name === "A") {
      const A = { x: p.x, y: s.A.y };
      const C = { x: A.x, y: s.C.y };
      const D = { x: s.D.x, y: s.B.y - secondRadius(A.y - C.y, dist(A, s.B)) };
      next = { ...s, A, C, D };
    } else if (name === "B") {
      const B = { x: p.x, y: s.B.y };
      const D = { x: B.x, y: s.D.y };
      const C = { x: s.C.x, y: s.A.y - secondRadius(B.y - D.y, dist(s.A, B)) };
      next = { ...s, B, C, D };
    } else if (name === "C") {
      const C = { x: s.C.x, y: p.y };
      const D = { x: s.D.x, y: s.B.y - secondRadius(s.A.y - C.y, dist(s.A, s.B)) };
      next = { ...s, C, D };
    } else {
      const D = { x: s.D.x, y: p.y };
      const C = { x: s.C.x, y: s.A.y - secondRadius(s.B.y - D.y, dist(s.A, s.B)) };
      next = { ...s, C, D };
    }
    if (name === "A" || name === "B") next.trace = [];
    else if (next.tracePoints) {
      const f = compute(next);
      next.trace = (next.trace || []).concat([f.T]).slice(-200);
    }
    return next;
  }

  function option(s, name, value) {
    if (!["showNames", "showHint", "tracePoints"].includes(name)) return s;
    return { ...s, [name]: !!value };
  }

  /** The status line: what the figure shows, in words a player can check. */
  function describe(f) {
    const { A, B, C, T, O, M, d, rA } = f;
    const one = (v) => v.toFixed(1);
    if (d < 0.1 || Math.abs(rA) < 0.1) {
      return "A and B are too close, or the first circle is too flat. The applet uses a radius of 1 here, so the circles may no longer touch; move the points apart.";
    }
    if (!finite(T) || !finite(O)) {
      return "The tangent at T does not cross AB in a single point here. Move a handle a little to see the equal lengths again.";
    }
    if (!finite(C)) return "The two circles cannot be drawn for this position.";
    return "OA = " + one(dist(O, A)) + ", OT = " + one(dist(O, T)) +
      ", OB = " + one(dist(O, B)) + ". T is " + one(dist(M, T)) +
      " from the middle of AB, so it lies on the circle of radius " + one(d / 2) + ".";
  }

  return {
    WIDTH, HEIGHT, MARGIN, POINTS,
    start, compute, clampPoint, move, option, describe,
    dist, finite, secondRadius, intersect,
  };
})();
