"use strict";

/*
 * Three Circles And Ceva -- the illustration behind R. S. Hu's corollary of
 * Ceva's theorem, from Alexander Bogomolny's applet ThreeCirclesAndCeva.
 *
 * Three circles sit at the corners A, B, C of a triangle. For each pair of
 * circles draw the two internal common tangents: they cross at a point on the
 * segment between the centres -- D for the circles at B and C, E for C and A,
 * F for A and B. The applet joins D to A, E to B and F to C, and those three
 * lines always meet in one point.
 *
 * The one idea: the crossing of the internal tangents is the internal centre of
 * similitude (homothety) of the two circles, so it divides the segment of
 * centres in the ratio of the radii: BD/DC = rB/rC, CE/EA = rC/rA and
 * AF/FB = rA/rB. Their product is (rB/rC)(rC/rA)(rA/rB) = 1, and Ceva's theorem
 * turns that product into the concurrence of AD, BE and CF.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeCirclesAndCevaCore, so the page loads it with a
 * plain <script> and porting/check-three-circles-and-ceva.mjs loads it in Node.
 * The position is plain data (numbers and booleans), so it can be saved and
 * handed to the tutor as it is. Functions take a position and return a new
 * one; they never change what they are given.
 */
const ThreeCirclesAndCevaCore = (() => {
  const EPS = 1e-9;

  /* The applet's canvas on its page (Hu.shtml, WIDTH=580 HEIGHT=460) and the
     local D = 40 in ThreeCirclesAndCevaCanvas.Reset(). */
  const WIDTH = 580;
  const HEIGHT = 460;
  const UNIT = 40;

  const KEYS = ["A", "B", "C"];
  const EDGE = { A: "A2", B: "B2", C: "C2" };

  const copy = (p) => ({ x: p.x, y: p.y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  /* ------------------------------------------------------------- position */

  /**
   * The position a new drawing starts from, exactly as Reset() places it: with
   * the canvas width W, height H and unit d,
   *   A = (W/2 - 4d, H/2),  A' = A + (d, 0)
   *   B = (W/2 + 2d, H/2 + 2d), B' = B + (1.5d, 0)
   *   C = (W/2, H/2 - 2d),  C' = C + (2d, 0)
   * where A' is the second point of circle A, so its radius is |AA'|.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const d = o.unit === undefined ? UNIT : o.unit;
    const A = { x: width / 2 - 4 * d, y: height / 2 };
    const B = { x: width / 2 + 2 * d, y: height / 2 + 2 * d };
    const C = { x: width / 2, y: height / 2 - 2 * d };
    return {
      A, A2: { x: A.x + d, y: A.y },
      B, B2: { x: B.x + 1.5 * d, y: B.y },
      C, C2: { x: C.x + 2 * d, y: C.y },
      showTangents: o.showTangents === undefined ? false : Boolean(o.showTangents),
      showMeeting: o.showMeeting === undefined ? true : Boolean(o.showMeeting),
    };
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  /* ------------------------------------------------------------- circles */

  /** Circle i as { c, r }: its centre and the distance to its second point. */
  function circleOf(s, i) {
    const k = KEYS[i];
    return { c: copy(s[k]), r: distance(s[k], s[EDGE[k]]) };
  }

  function circles(s) {
    return [0, 1, 2].map((i) => circleOf(s, i));
  }

  /**
   * True when every pair of circles is mutually external, as the page's
   * corollary assumes. The applet needs a strict margin too: its tangent code
   * fails (and the drawing disappears) as soon as one circle reaches another.
   */
  function separated(s) {
    const z = circles(s);
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        if (!(distance(z[i].c, z[j].c) > z[i].r + z[j].r)) return false;
      }
    }
    return true;
  }

  /* ------------------------------------------------------------ tangents */

  /**
   * The internal centre of similitude of two circles: the crossing point of
   * their internal common tangents. It divides the centres in the ratio of the
   * radii, (r1*c0 + r0*c1)/(r0 + r1), which is what the applet's tangent
   * construction computes numerically.
   */
  function internalCenter(c0, r0, c1, r1) {
    const sum = r0 + r1;
    if (!(sum > EPS)) return null;
    return {
      x: (r1 * c0.x + r0 * c1.x) / sum,
      y: (r1 * c0.y + r0 * c1.y) / sum,
    };
  }

  /** Intersection of the lines p1p2 and p3p4, or null when they are parallel. */
  function lineIntersection(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < EPS) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The two tangent points from an outside point P to a circle (c, r). */
  function tangentPoints(P, c, r) {
    const d = distance(P, c);
    if (!(d > r) || r <= EPS) return [];
    const a = Math.atan2(P.y - c.y, P.x - c.x);
    const da = Math.acos(clamp(r / d, -1, 1));
    return [a + da, a - da].map((t) => ({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) }));
  }

  /**
   * The two internal tangent lines of a pair, each as { a: crossing, b: a
   * tangent point on the first circle }, for drawing. Null when the circles
   * touch or overlap.
   */
  function tangentLines(c0, r0, c1, r1) {
    if (!(distance(c0, c1) > r0 + r1)) return null;
    const D = internalCenter(c0, r0, c1, r1);
    if (!D) return null;
    const pts = tangentPoints(D, c0, r0);
    if (pts.length !== 2) return null;
    return pts.map((p) => ({ a: D, b: p }));
  }

  /* ------------------------------------------------------------- cevians */

  /**
   * The applet's drawing: D, E, F are the tangent crossings (D of the circles at
   * B and C, E at C and A, F at A and B) and K is where AD and BE meet. Null
   * while the circles are not all mutually external -- the applet's whole
   * tangent block throws then and none of it is drawn.
   */
  function cevians(s) {
    if (!separated(s)) return null;
    const [A, B, C] = circles(s);
    const D = internalCenter(B.c, B.r, C.c, C.r);
    const E = internalCenter(A.c, A.r, C.c, C.r);
    const F = internalCenter(A.c, A.r, B.c, B.r);
    if (!D || !E || !F) return null;
    return { D, E, F, K: lineIntersection(s.A, D, s.B, E) };
  }

  /**
   * Both sides of the page's proportion claim: `measured` is the ratio of the
   * drawn segment lengths, `radius` is the ratio of the circle radii. Null when
   * a circle has no size.
   */
  function ratios(s) {
    const z = circles(s);
    if (z.some((q) => !(q.r > EPS))) return null;
    const c = cevians(s);
    if (!c) return null;
    const [A, B, C] = z;
    return {
      measured: {
        BD_DC: distance(B.c, c.D) / distance(c.D, C.c),
        CE_EA: distance(C.c, c.E) / distance(c.E, A.c),
        AF_FB: distance(A.c, c.F) / distance(c.F, B.c),
      },
      radius: { BD_DC: B.r / C.r, CE_EA: C.r / A.r, AF_FB: A.r / B.r },
    };
  }

  /** Distance from a point to the infinite line through p and q. */
  function distToLine(p, x, y) {
    const len = distance(x, y);
    if (len < EPS) return Infinity;
    return Math.abs(cross(x, y, p)) / len;
  }

  /** Everything the page draws or says about one position. */
  function measurements(s) {
    const z = circles(s);
    const c = cevians(s);
    const r = ratios(s);
    const scale = Math.max(distance(s.A, s.B), distance(s.B, s.C), distance(s.C, s.A), 1);
    const product = r ? r.measured.BD_DC * r.measured.CE_EA * r.measured.AF_FB : null;
    return {
      circles: z,
      separated: separated(s),
      cevians: c,
      ratios: r,
      product,
      concurrent: Boolean(c && c.K &&
        distToLine(c.K, s.C, c.F) <= 1e-6 * scale),
      tangents: [[1, 2], [0, 2], [0, 1]].map(([i, j]) =>
        tangentLines(z[i].c, z[i].r, z[j].c, z[j].r)),
    };
  }

  /* --------------------------------------------------------------- moves */

  /** Move one of the six points ("A", "A2", ...). Unknown keys are ignored. */
  function withPoint(s, key, p) {
    if (!(key in s) || key === "showTangents" || key === "showMeeting") return s;
    return { ...s, [key]: copy(p) };
  }

  /** Flip one of the applet's display switches. */
  function withOption(s, key, value) {
    if (key !== "showTangents" && key !== "showMeeting") return s;
    return { ...s, [key]: Boolean(value) };
  }

  return {
    EPS, WIDTH, HEIGHT, UNIT, KEYS,
    start, result, circleOf, circles, separated,
    internalCenter, lineIntersection, tangentPoints, tangentLines,
    cevians, ratios, distToLine, measurements, withPoint, withOption,
    copy, distance, lerp, clamp, cross,
  };
})();
