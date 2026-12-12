"use strict";

/*
 * Orthic Hex, from Alexander Bogomolny's applet OrthicHex, "Fagnano's problem
 * in reverse".
 *
 * Roll the triangle ABC over its sides, five times, in the applet's order:
 * over CA, then the new BC, then AB, CA, BC. The six copies form a stripe.
 * After the fifth roll the side AB is parallel to where it started, with the
 * same direction, and a point P on the original AB has travelled to an image
 * P' = P + v, where v = A' - A = B' - B (A' and B' are the fifth-roll images of
 * A and B). So the segment PP' is parallel and equal to AA' and BB'.
 *
 * The straight segment PP' runs through the stripe (for a P that keeps it
 * inside) and folding the stripe back onto ABC, last triangle first, repeats
 * those five reflections backwards: the segment becomes a closed hexagon whose
 * six corners lie on the sides of ABC. The direction of v is always parallel
 * to a side of the orthic triangle (the feet of the altitudes) of ABC, and of
 * each of the six copies.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, OrthicHexCore, so the page loads it with a
 * plain <script> and porting/check-orthic-hex.mjs loads it in Node. It works in
 * the applet's canvas units (550 by 400 as the cut-the-knot page embeds it).
 * The position is plain data
 *   { A, B, C, t, showAltitudes, showReflections }     (points are {x, y})
 * and every function returns a new position instead of changing its input.
 */
const OrthicHexCore = (() => {
  // The cut-the-knot page embeds the applet as WIDTH=550 HEIGHT=400
  // (getParameterInfo suggests 400 and 250 as defaults, "(400 seems optimal)").
  const WIDTH = 550;
  const HEIGHT = 400;
  // DoubLine.CreateMidPoint(0.3): P starts 0.3 of the way from B to A.
  const START_T = 0.3;
  // OrthicHexCanvas.Draw reflects the triangle six times: Reflect(2), (1),
  // (0), (2), (1), (0). The first five copies plus the original are the
  // stripe; the sixth is only used to find the image of P.
  const ROLL = [2, 1, 0, 2, 1, 0];
  const EPS = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });

  /* ------------------------------------------------------------- position */

  /**
   * The opening picture: OrthicHexCanvas.init() with width 550, height 400.
   * s = min(width, height) / 8 = 50, and the applet puts
   * A = (2s, height - 4s), B = (s, height - s), C = (4s, height - 2s).
   */
  function start() {
    const s = Math.min(WIDTH, HEIGHT) / 8;
    return {
      A: { x: 2 * s, y: HEIGHT - 4 * s },
      B: { x: s, y: HEIGHT - s },
      C: { x: 4 * s, y: HEIGHT - 2 * s },
      t: START_T,
      showAltitudes: false,
      showReflections: true,
    };
  }

  /** PointIsEligible: keep a corner inside the canvas. */
  function withCorner(state, name, p) {
    const q = {
      x: clamp(p.x, 6, WIDTH - 6),
      y: clamp(p.y, 6, HEIGHT - 6),
    };
    if (name !== "A" && name !== "B" && name !== "C") return state;
    return { ...state, [name]: q };
  }

  /** The fraction t of P = t A + (1 - t) B nearest to p (RestrictToSegment). */
  function fractionOf(state, p) {
    const d = sub(state.A, state.B);
    const n = dot(d, d);
    if (n < EPS) return state.t;
    return clamp(dot(d, sub(p, state.B)) / n, 0, 1);
  }

  /** P as the applet keeps it: on the segment from B to A. */
  function pointOnAB(state) {
    const t = state.t;
    return {
      x: state.B.x + (state.A.x - state.B.x) * t,
      y: state.B.y + (state.A.y - state.B.y) * t,
    };
  }

  function withPoint(state, p) {
    return { ...state, t: fractionOf(state, p) };
  }

  function withOption(state, name, on) {
    if (name === "altitudes") return { ...state, showAltitudes: Boolean(on) };
    if (name === "reflections") return { ...state, showReflections: Boolean(on) };
    return state;
  }

  /* ------------------------------------------------------------- geometry */

  /** Reflection of p in the line through a and b. */
  function reflectPoint(p, a, b) {
    const d = sub(b, a);
    const n = dot(d, d);
    if (n < EPS) return copy(p);
    const t = dot(sub(p, a), d) / n;
    return sub(mul(add(a, mul(d, t)), 2), p);
  }

  /** Side k of a triangle: 0 is AB, 1 is BC, 2 is CA (the side opposite k). */
  function side(tri, k) {
    if (k === 0) return [tri.A, tri.B];
    if (k === 1) return [tri.B, tri.C];
    return [tri.C, tri.A];
  }

  /**
   * OrthicHexTriangle.Reflect(int): reflect the vertex opposite side k in
   * side k, keeping the other two.
   */
  function roll(tri, k) {
    if (k === 0) return { A: copy(tri.A), B: copy(tri.B), C: reflectPoint(tri.C, tri.A, tri.B) };
    if (k === 1) return { A: reflectPoint(tri.A, tri.B, tri.C), B: copy(tri.B), C: copy(tri.C) };
    return { A: copy(tri.A), B: reflectPoint(tri.B, tri.C, tri.A), C: copy(tri.C) };
  }

  /** The triangle at a position. */
  function triangle(state) {
    return { A: copy(state.A), B: copy(state.B), C: copy(state.C) };
  }

  /** The original and the six rolled copies: [T1, ..., T7]. */
  function chain(state) {
    const out = [triangle(state)];
    for (const k of ROLL) out.push(roll(out[out.length - 1], k));
    return out;
  }

  /** The crossing of line pq with line uv, as { t, u, p }: p + t(q - p) = u + u(v - u). */
  function crossing(p, q, u, v) {
    const r = sub(q, p);
    const s = sub(v, u);
    const den = cross(r, s);
    if (Math.abs(den) < EPS) return null;
    const t = cross(sub(u, p), s) / den;
    const w = cross(sub(u, p), r) / den;
    return { t, u: w, p: add(p, mul(r, t)) };
  }

  /**
   * GeoSDoub.Intersect(p0, p1, p2, p3): the crossing of the two lines as
   * a x + b y + c = 0, or NaN when the determinant is under 1 (nearly
   * parallel, in canvas units).
   */
  function lineIntersection(p0, p1, p2, p3) {
    const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
    const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** Between(p, u, v): p inside the bounding box of u and v, as the applet tests it. */
  function between(p, u, v) {
    const x = (u.x <= p.x && p.x <= v.x) || (u.x >= p.x && p.x >= v.x);
    const y = (u.y <= p.y && p.y <= v.y) || (u.y >= p.y && p.y >= v.y);
    return x && y;
  }

  /**
   * OrthicHexTriangle.Intersect(DoubPoint, DoubPoint): the part of the line pq
   * inside the triangle, as [r, s], or null when fewer than two of the three
   * sides are met inside their bounding boxes (the applet then draws a
   * degenerate line instead).
   */
  function chord(tri, p, q) {
    const found = [null, null];
    for (const [u, v] of [side(tri, 0), side(tri, 1), side(tri, 2)]) {
      const hit = lineIntersection(u, v, p, q);
      if (!between(hit, u, v)) continue;
      if (found[0] === null) found[0] = hit;
      else found[1] = hit;
    }
    if (found[0] === null || found[1] === null) return null;
    return found;
  }

  /** The three altitude feet of a triangle (they are the orthic triangle). */
  function orthic(tri) {
    const foot = (p, a, b) => {
      const d = sub(b, a);
      const n = dot(d, d);
      if (n < EPS) return copy(a);
      return add(a, mul(d, dot(sub(p, a), d) / n));
    };
    return [foot(tri.A, tri.B, tri.C), foot(tri.B, tri.C, tri.A), foot(tri.C, tri.A, tri.B)];
  }

  /** The three altitudes as [corner, foot] pairs. */
  function altitudes(tri) {
    const f = orthic(tri);
    return [[copy(tri.A), f[0]], [copy(tri.B), f[1]], [copy(tri.C), f[2]]];
  }

  /* ----------------------------------------------------------- the folding */

  /**
   * Fold the stripe back onto ABC, the last triangle first, and read off the
   * hexagon the segment PP' becomes.
   *
   * PP' crosses the five sides the copies share, in order. Each crossing is
   * folded back by repeating the reflections backwards (the crossing between
   * T_k and T_{k+1} is reflected in the shared side of T_j and T_{j+1} for j =
   * k down to 1). Valid only when PP' really stays inside the stripe and the
   * crossings come in order; then `verts` is P and the five folded crossings,
   * and the hexagon closes back on P because the total of the reflections
   * sends P' to P.
   */
  function fold(state) {
    const tris = chain(state);
    const P = pointOnAB(state);
    const v = sub(tris[6].A, tris[0].A); // T7.A is T6.A, the fifth-roll image of A
    const P6 = add(P, v);
    const hits = [];
    for (let i = 1; i <= 5; i++) {
      const [u, w] = side(tris[i - 1], ROLL[i - 1]);
      const hit = crossing(P, P6, u, w);
      const fail = (why) => ({ valid: false, why, P, P6, v, verts: [] });
      if (!hit) return fail("parallel");
      if (hit.t <= EPS || hit.t >= 1 - EPS) return fail("outside");
      if (hit.u < -EPS || hit.u > 1 + EPS) return fail("outside");
      // Equal t is allowed: the segment may pass exactly through a stripe
      // corner, and then two crossings fold to the same hexagon corner.
      if (hits.length && hit.t < hits[hits.length - 1].t - EPS) return fail("order");
      hits.push(hit);
    }
    const verts = [P];
    for (let i = 0; i < hits.length; i++) {
      let q = hits[i].p;
      for (let j = i + 1; j >= 1; j--) {
        const [u, w] = side(tris[j - 1], ROLL[j - 1]);
        q = reflectPoint(q, u, w);
      }
      verts.push(q);
    }
    // The far end folds back to P; checked rather than assumed.
    let back = P6;
    for (let j = 6; j >= 1; j--) {
      const [u, w] = side(tris[j - 1], ROLL[j - 1]);
      back = reflectPoint(back, u, w);
    }
    return { valid: true, why: null, P, P6, v, verts, back, hits };
  }

  /* -------------------------------------------------------------- drawing */

  /** Everything the page draws, from one position. */
  function compute(state) {
    const tri = triangle(state);
    const folds = fold(state);
    return {
      A: tri.A, B: tri.B, C: tri.C,
      P: pointOnAB(state),
      t: state.t,
      stripe: chain(state).slice(0, 6),
      v: folds.v,
      P6: folds.P6,
      fold: folds,
      orthic: orthic(tri),
      altitudes: altitudes(tri),
    };
  }

  return {
    WIDTH, HEIGHT, START_T, ROLL,
    start, withCorner, withPoint, withOption, fractionOf, pointOnAB,
    reflectPoint, roll, side, triangle, chain,
    crossing, lineIntersection, between, chord,
    orthic, altitudes, fold, compute,
  };
})();
