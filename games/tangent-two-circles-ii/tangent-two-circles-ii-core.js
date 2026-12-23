"use strict";

/*
 * Tangent to Two Circles II, from Alexander Bogomolny's applet
 * TangentTwoCirclesII.
 *
 * Four handles Om, P, Qm and R lie on one horizontal line: O is the left
 * centre and Q the right one, and P and R fix their radii. A fifth handle M
 * sits on the first circle. The applet builds the common tangents exactly as
 * TangentTwoCirclesI does (an auxiliary circle and the circle on OQ), then
 * uses a point N on the second circle: QN is parallel to OM, with the same
 * or the opposite sense according to whether the tangents drawn are outer
 * or inner. The line MN passes through C, the intersection of those two
 * tangents, which is one of the two centres of similitude of the circles.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentTwoCirclesIICore, so the page loads
 * it with a plain <script> and porting/check-tangent-two-circles-ii.mjs loads
 * it in Node. Every function returns a new position and leaves the one it was
 * given untouched.
 */
const TangentTwoCirclesIICore = (() => {
  // The Java canvas was 400 by 300; the opening points come from its init().
  // step = min(400, 300) / 10 = 30, Om = (3*30, 150 + 30), P = Om + 2*step,
  // R = (400 - 2*step, 180), Qm = R - step. M starts at 120 degrees on
  // circle O: (Om.x + 60*cos(2pi/3), Om.y - 60*sin(2pi/3)).
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 14;
  const HANDLES = ["Om", "P", "Qm", "R", "M"];
  const BASE = ["Om", "P", "Qm", "R"];
  const ANGLE = 2 * Math.PI / 3;
  const EPS = 1e-8;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const ordered = (s) => (s.Om.x < s.Qm.x
    ? { O: s.Om, Q: s.Qm } : { O: s.Qm, Q: s.Om });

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

  /**
   * GeoSDoub.Intersect for two lines. Its Java code rejects a determinant
   * with |det| < 1 and returns a point of NaNs, which Draw() treats as no
   * centre. Here that point is simply null.
   */
  function lineIntersection(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, a2 = p2.x - p1.x;
    const a3 = p1.x * p2.y - p1.y * p2.x;
    const a4 = p3.y - p4.y, a5 = p4.x - p3.x;
    const a6 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * a5 - a4 * a2;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return null;
    return { x: (a2 * a6 - a5 * a3) / det, y: (a3 * a4 - a6 * a1) / det };
  }

  /** The opening figure, from the applet's init() on its 400 by 300 canvas. */
  function start() {
    const step = Math.floor(Math.min(WIDTH, HEIGHT) / 10);
    const Om = { x: 3 * step, y: HEIGHT / 2 + step };
    const P = { x: Om.x + 2 * step, y: Om.y };
    const R = { x: WIDTH - 2 * step, y: Om.y };
    const Qm = { x: R.x - step, y: Om.y };
    const rO = dist(Om, P);
    const M = { x: Om.x + rO * Math.cos(ANGLE), y: Om.y - rO * Math.sin(ANGLE) };
    return { Om, P, Qm, R, M, showNames: true };
  }

  /** Where a dragged handle may go. The applet's four base points share one y. */
  function clampPoint(s, name, q) {
    return {
      x: clamp(q.x, MARGIN, WIDTH - MARGIN),
      y: clamp(q.y, MARGIN, HEIGHT - MARGIN),
    };
  }

  /** UpdateM(): keep M on circle O, or at O when that circle has vanished. */
  function afterBaseMove(next, before) {
    const { O } = ordered(next);
    const rO = dist(O, next.P);
    if (rO <= 1) return { ...O };
    if (dist(O, before.M) <= 1) {
      return { x: O.x + rO * Math.cos(ANGLE), y: O.y - rO * Math.sin(ANGLE) };
    }
    const len = dist(O, before.M);
    return { x: O.x + (rO / len) * (before.M.x - O.x),
      y: O.y + (rO / len) * (before.M.y - O.y) };
  }

  /**
   * Move one handle. UpdatePoints() gives all four base points the dragged
   * point's y, so the centre line stays horizontal; M is then put back onto
   * circle O. Dragging M itself only moves M, restricted to that circle.
   */
  function move(s, name, q) {
    if (!HANDLES.includes(name)) return s;
    const p = clampPoint(s, name, q);
    if (name === "M") {
      const { O } = ordered(s);
      const rO = dist(O, s.P);
      if (rO <= 1) return { ...s, M: { ...O } };
      const len = dist(O, p);
      return { ...s, M: len <= EPS
        ? { x: O.x + rO * Math.cos(ANGLE), y: O.y - rO * Math.sin(ANGLE) }
        : { x: O.x + (rO / len) * (p.x - O.x), y: O.y + (rO / len) * (p.y - O.y) } };
    }
    const next = {};
    for (const key of BASE) next[key] = { x: key === name ? p.x : s[key].x, y: p.y };
    return { ...s, ...next, M: afterBaseMove(next, s) };
  }

  /** Drag the diagram as a whole; every radius and every direction survives. */
  function translate(s, dx, dy) {
    let lo = Infinity, hi = -Infinity;
    for (const key of BASE) { lo = Math.min(lo, s[key].y); hi = Math.max(hi, s[key].y); }
    const y = clamp(s.Om.y + dy, Math.max(MARGIN, lo + dy), Math.min(HEIGHT - MARGIN, hi + dy));
    const shift = y - s.Om.y;
    const next = {};
    for (const key of HANDLES) {
      next[key] = {
        x: clamp(s[key].x + dx, MARGIN, WIDTH - MARGIN),
        y: clamp(s[key].y + (key === "M" ? dy : shift), MARGIN, HEIGHT - MARGIN),
      };
    }
    return { ...s, ...next };
  }

  function option(s, name, value) {
    if (name !== "showNames") return s;
    return { ...s, showNames: !!value };
  }

  /**
   * Everything the applet's Compute() works out, plus the similitude point N
   * from ComputeN() and C, the intersection of the two tangent lines.
   * `noDraw` means the auxiliary circle and Thales' circle never meet, so no
   * tangent can be constructed.
   */
  function compute(s) {
    const { Om, P, Qm, R, M } = s;
    const { O, Q } = ordered(s);
    const rO = dist(O, P), rQ = dist(Q, R);
    const d = dist(O, Q);
    // Outer tangents when the radii point the same way, or whenever the two
    // given circles have a common point.
    const external = (P.x - O.x) * (R.x - Q.x) > 0
      || circleIntersection(O, rO, Q, rQ) !== null;

    const bigIsO = rO > rQ;
    const big = bigIsO ? O : Q;
    const small = bigIsO ? Q : O;       // the applet's field A
    const rAux = external ? Math.abs(rO - rQ) : rO + rQ;
    const mid = midpoint(O, Q);
    const rThales = d / 2;
    const hits = circleIntersection(big, rAux, mid, rThales);

    // K is drawn only at exact external tangency, where |d - (rO + rQ)| < 1.
    const K = Math.abs(d - (rO + rQ)) < 1 && rO + rQ > 0
      ? { x: Math.round((rQ * O.x + rO * Q.x) / (rO + rQ)),
        y: Math.round((rQ * O.y + rO * Q.y) / (rO + rQ)) }
      : null;

    const f = {
      O, Q, P, R, Om, Qm, M, rO, rQ, d, external,
      circleO: { center: O, r: rO }, circleQ: { center: Q, r: rQ },
      aux: { center: big, r: rAux }, small, big,
      thales: { center: mid, r: rThales }, K,
      noDraw: !hits || hits.length === 0,
      U: null, S: null, T1: null, S1: null, T2: null, S2: null,
      pairs: [], C: null, N: null, normal: null,
    };
    if (f.noDraw) return f;

    // The applet names the lower intersection T0 (shown as U) and the upper
    // one S0. At tangency there is only one.
    const U = hits.length === 1 ? hits[0] : (hits[0].y <= hits[1].y ? hits[0] : hits[1]);
    const S0 = hits.length === 1 ? hits[0] : (U === hits[0] ? hits[1] : hits[0]);
    f.U = U;
    f.S = S0;

    // Perp(A, U), with the sign the applet chooses from whether A is Q. It is
    // the unit normal shared by the two parallel tangents.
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
    // C is the intersection of the two lines the applet actually draws.
    f.C = lineIntersection(f.pairs[0][0], f.pairs[0][1], f.pairs[1][0], f.pairs[1][1]);

    // ComputeN(): the image of M on circle Q. Its sign follows the tangents
    // that are being drawn, so M, N and C always line up.
    const mo = dist(M, O);
    if (mo <= 1) return f;
    const ratio = rQ / mo;
    f.N = external
      ? { x: Q.x + ratio * (M.x - O.x), y: Q.y + ratio * (M.y - O.y) }
      : { x: Q.x - ratio * (M.x - O.x), y: Q.y - ratio * (M.y - O.y) };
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
      ? (f.C
        ? "The green lines keep to the same side of the centre line and meet at a point beyond the smaller circle; M and N line up with that point."
        : "The green lines keep to the same side of the centre line and are parallel; M and N point along them.")
      : "The green lines cross between the two circles, and M and N line up with the point where they cross.";
    const howMany = count === 3
      ? "The circles touch, so there is one tangent between them and two around the outside."
      : count === 1
        ? "The circles touch inside, so just one tangent remains."
        : count + " lines just touch both circles.";
    return howMany + " " + where + (state && state.showNames
      ? " O and Q are the centres; P and R set the circle sizes." : "");
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES, BASE, ANGLE,
    start, clampPoint, move, translate, option, compute, tangentCount, describe,
    dist, circleIntersection, lineIntersection, midpoint,
  };
})();
