"use strict";

/*
 * Tangent to Two Circles I, from Alexander Bogomolny's applet TangentTwoCirclesI.
 *
 * Four handles lie on one horizontal line: Om and Qm are the centres and P and
 * R fix the radii. O is always the left centre and Q the right one. The applet
 * draws the two given circles, Thales' circle on OQ, and an auxiliary circle
 * around the larger centre with radius |rO - rQ| (outer tangents) or rO + rQ
 * (inner tangents). The lower intersection U of the auxiliary and Thales
 * circles makes angle OUQ a right angle, so the radius to U is perpendicular
 * to the tangent from the other centre; turning that radius by 90 degrees
 * gives the common normal, and sliding it out by each radius gives the two
 * points of contact of one common tangent.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentTwoCirclesICore, so the page loads it
 * with a plain <script> and porting/check-tangent-two-circles-i.mjs loads it in
 * Node. The position is plain data; every function returns a new position and
 * leaves the one it was given untouched.
 */
const TangentTwoCirclesICore = (() => {
  // The Java canvas was 400 by 300; the opening points come from its init():
  // step = min(400, 300) / 10 = 30, Om = (3*30, 150 + 30), P = Om + 2*step,
  // R = (400 - 2*step, Om.y), Qm = R - step.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 14;
  const HANDLES = ["Om", "P", "Qm", "R"];
  const EPS = 1e-8;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.Intersect for two circles: 0, 1 or 2 points, never NaN. */
  function circleIntersection(c1, r1, c2, r2) {
    const d = dist(c1, c2);
    if (!Number.isFinite(d) || d <= EPS) return null;
    if (d > r1 + r2 + EPS || d + Math.min(r1, r2) < Math.max(r1, r2) - EPS) return null;
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const ux = (c2.x - c1.x) / d, uy = (c2.y - c1.y) / d;
    const base = { x: c1.x + a * ux, y: c1.y + a * uy };
    if (h <= EPS) return [base];
    return [
      { x: base.x - h * uy, y: base.y + h * ux },
      { x: base.x + h * uy, y: base.y - h * ux },
    ];
  }

  /** The opening figure, from the applet's init() on its 400 by 300 canvas. */
  function start() {
    const step = Math.floor(Math.min(WIDTH, HEIGHT) / 10);
    const Om = { x: 3 * step, y: HEIGHT / 2 + step };
    const P = { x: Om.x + 2 * step, y: Om.y };
    const R = { x: WIDTH - 2 * step, y: Om.y };
    const Qm = { x: R.x - step, y: Om.y };
    return { Om, P, Qm, R, showNames: true };
  }

  /** Where a dragged handle may go. The applet's four points share one y. */
  function clampPoint(s, name, q) {
    return {
      x: clamp(q.x, MARGIN, WIDTH - MARGIN),
      y: clamp(q.y, MARGIN, HEIGHT - MARGIN),
    };
  }

  /**
   * Move one handle. UpdatePoints() in the applet gives all four points the
   * dragged point's y, so the centre line stays horizontal.
   */
  function move(s, name, q) {
    if (!HANDLES.includes(name)) return s;
    const p = clampPoint(s, name, q);
    const next = {};
    for (const key of HANDLES) next[key] = { x: key === name ? p.x : s[key].x, y: p.y };
    return { ...s, ...next };
  }

  /** Drag the diagram as a whole; every handle keeps its place relative to it. */
  function translate(s, dx, dy) {
    let lo = Infinity, hi = -Infinity;
    for (const key of HANDLES) { lo = Math.min(lo, s[key].y); hi = Math.max(hi, s[key].y); }
    const y = clamp(s.Om.y + dy, Math.max(MARGIN, lo + dy), Math.min(HEIGHT - MARGIN, hi + dy));
    const shift = y - s.Om.y;
    const next = {};
    for (const key of HANDLES) {
      next[key] = {
        x: clamp(s[key].x + dx, MARGIN, WIDTH - MARGIN),
        y: clamp(s[key].y + shift, MARGIN, HEIGHT - MARGIN),
      };
    }
    return { ...s, ...next };
  }

  function option(s, name, value) {
    if (name !== "showNames") return s;
    return { ...s, showNames: !!value };
  }

  /**
   * Everything the applet's Compute() works out. `noDraw` means the auxiliary
   * circle and Thales' circle never meet, so no tangent can be constructed.
   */
  function compute(s) {
    const { Om, P, Qm, R } = s;
    const O = Om.x < Qm.x ? Om : Qm;
    const Q = Om.x < Qm.x ? Qm : Om;
    const rO = dist(O, P), rQ = dist(Q, R);
    const d = dist(O, Q);
    // External tangents are possible when the radii point the same way, or
    // whenever the two circles have a common point.
    const external = (P.x - O.x) * (R.x - Q.x) > 0 || circleIntersection(O, rO, Q, rQ) !== null;

    const bigIsO = rO > rQ;
    const big = bigIsO ? O : Q;       // centre of the auxiliary circle
    const small = bigIsO ? Q : O;     // the applet's field A
    const rAux = external ? Math.abs(rO - rQ) : rO + rQ;
    const mid = midpoint(O, Q);
    const rThales = d / 2;
    const hits = circleIntersection(big, rAux, mid, rThales);

    // K is drawn only at exact external tangency, where |d - (rO + rQ)| < 1.
    const K = Math.abs(d - (rO + rQ)) < 1
      ? { x: (rQ * O.x + rO * Q.x) / (rO + rQ), y: (rQ * O.y + rO * Q.y) / (rO + rQ) }
      : null;

    const f = {
      O, Q, P, R, Om, Qm, rO, rQ, d, external,
      circleO: { center: O, r: rO }, circleQ: { center: Q, r: rQ },
      aux: { center: big, r: rAux }, small,
      thales: { center: mid, r: rThales }, K,
      noDraw: !hits || hits.length === 0,
      U: null, S: null, T1: null, S1: null, T2: null, S2: null, pairs: [],
    };
    if (f.noDraw) return f;

    // The applet names the lower intersection T0 (shown as U) and the upper
    // one S0. At tangency there is only one.
    const U = hits.length === 1 ? hits[0] : (hits[0].y <= hits[1].y ? hits[0] : hits[1]);
    const S0 = hits.length === 1 ? hits[0] : (U === hits[0] ? hits[1] : hits[0]);
    f.U = U;
    f.S = S0;

    // Perp(A, U), with the sign the applet chooses from whether A is Q.
    // It is the unit normal shared by the two parallel tangents. The upper
    // intersection has the same x and the opposite y, because O and Q share y.
    const len = dist(small, U);
    if (len <= EPS) { f.noDraw = true; return f; }
    const sign = bigIsO ? 1 : -1;
    const nx = sign * (small.y - U.y) / len;
    const ny = sign * (U.x - small.x) / len;
    const bigR = Math.max(rO, rQ), smallR = Math.min(rO, rQ);
    f.T1 = { x: big.x + bigR * nx, y: big.y + bigR * ny };
    f.S1 = { x: big.x + bigR * nx, y: big.y - bigR * ny };
    f.T2 = external
      ? { x: small.x + smallR * nx, y: small.y + smallR * ny }
      : { x: small.x - smallR * nx, y: small.y + smallR * ny };
    f.S2 = external
      ? { x: small.x + smallR * nx, y: small.y - smallR * ny }
      : { x: small.x - smallR * nx, y: small.y - smallR * ny };
    f.normal = { x: nx, y: ny };
    f.pairs = external ? [[f.T1, f.T2], [f.S1, f.S2]] : [[f.T1, f.S2], [f.S1, f.T2]];
    return f;
  }

  /** The true number of common tangents of the two circles (facts, not the drawing). */
  function tangentCount(f) {
    const { rO, rQ, d } = f;
    if (d < EPS && rO === rQ) return 0;
    if (d > rO + rQ + EPS) return 4;
    if (Math.abs(d - (rO + rQ)) <= EPS) return 3;
    if (d < Math.abs(rO - rQ) - EPS) return 0;
    if (Math.abs(d - Math.abs(rO - rQ)) <= EPS) return 1;
    return 2;
  }

  /** A child-friendly account of the figure, for the aria-live status line. */
  function describe(f, state) {
    if (f.noDraw) {
      return "One circle is inside the other, so no line can just touch both circles. Move a handle to separate them.";
    }
    const count = tangentCount(f);
    const where = f.external
      ? "The blue lines find U on the helper circle; both red tangents keep to the same side of the centre line."
      : "The blue lines find U on the helper circle; the two red tangents cross between the circles.";
    const howMany = count === 3
      ? "The circles touch, so there is one tangent between them and two around the outside."
      : count === 1
        ? "The circles touch inside, so just one tangent remains."
        : count + " lines just touch both circles.";
    return howMany + " " + where + (state && state.showNames
      ? " O and Q are the centres; P and R set the circle sizes." : "");
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES,
    start, clampPoint, move, translate, option, compute, tangentCount, describe,
    dist, circleIntersection, midpoint,
  };
})();
