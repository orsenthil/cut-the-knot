"use strict";

/*
 * 6 to 9 Point Circle, from Alexander Bogomolny's applet SixTo9PointCircle.
 *
 * In triangle ABC with orthocenter H, the side midpoints Ma, Mb, Mc, the feet
 * of the altitudes Ha, Hb, Hc and the midpoints Ah, Bh, Ch of AH, BH, CH lie
 * on one circle, centre N. The applet shows Bui Quang Tuan's way in: the three
 * circles through H, Ha, Ma (and so on) have centres Oa, Ob, Oc halfway from H
 * to Ma, Mb, Mc, and meet again in pairs at points Aa, Bb, Cc on the
 * altitudes. The theorem of six concyclic points then puts Ha, Hb, Hc, Ma, Mb,
 * Mc on a circle.
 *
 * Since the angle H-Ha-Ma is a right angle, circle (Oa) has diameter H-Ma, and
 * the second meeting point of (Ob) and (Oc) is the midpoint of A-Ha. The code
 * uses those two facts, which stay exact where the applet's own formulas
 * break down (porting/check-six-to-9-point-circle.mjs compares them).
 *
 * This file is DOM-free and defines one global, SixTo9PointCircleCore. The
 * position is plain data and every function returns new data. Units are the
 * applet's pixels (500 by 450), with y growing downwards.
 */
const SixTo9PointCircleCore = (() => {
  const WIDTH = 500, HEIGHT = 450, MARGIN = 12;
  /* Below this height (board units) the triangle is treated as a line. */
  const FLAT = 0.5;
  /* Points closer than this are the same point; closer than NEAR look it. */
  const SAME = 1e-6, NEAR = 4;
  const NAMES = ["A", "B", "C"];

  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** The applet's opening triangle on its 500 by 450 canvas (names and hint off). */
  function start() {
    const t = Math.trunc;
    return {
      A: { x: t(WIDTH / 10), y: t((HEIGHT * 9) / 10) },
      B: { x: t((WIDTH * 9) / 10), y: t((HEIGHT * 5) / 6) },
      C: { x: t(WIDTH / 6), y: t(HEIGHT / 10) },
      names: false,
      hint: false,
    };
  }

  const clampPoint = (p) => ({
    x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, p.x)),
    y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, p.y)),
  });

  /** The position with corner "A", "B" or "C" moved (kept on the board), or null. */
  function setVertex(state, name, p) {
    if (!NAMES.includes(name) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    return Object.assign({}, state, { [name]: clampPoint(p) });
  }

  /** The position with the "names" or "hint" box set, or null. */
  function option(state, key, value) {
    if (key !== "names" && key !== "hint") return null;
    return Object.assign({}, state, { [key]: !!value });
  }

  /** Foot of the perpendicular from p to the line through a and b (a != b). */
  function foot(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /** Circle through three points that are not in line. */
  function circumcircle(p, q, r) {
    const bx = q.x - p.x, by = q.y - p.y, cx = r.x - p.x, cy = r.y - p.y;
    const d = 2 * (bx * cy - by * cx);
    const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    const c = { x: p.x + (cy * b2 - by * c2) / d, y: p.y + (bx * c2 - cx * b2) / d };
    return { c: c, r: dist(c, p) };
  }

  /** Twice the area over the longest side: the smallest height of the triangle. */
  function smallestHeight(A, B, C) {
    const longest = Math.max(dist(A, B), dist(B, C), dist(C, A));
    if (!longest) return 0;
    return Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / longest;
  }

  /** The angle at v between the rays to p and q, in degrees. */
  function angleAt(v, p, q) {
    const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
    return (Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180) / Math.PI;
  }

  /**
   * Everything the picture shows. Arrays are in the order a, b, c. For a flat
   * triangle only the side midpoints exist: there is no orthocenter to draw.
   */
  function figure(state) {
    const V = [state.A, state.B, state.C];
    const M = [mid(V[1], V[2]), mid(V[2], V[0]), mid(V[0], V[1])];
    if (smallestHeight(V[0], V[1], V[2]) < FLAT) return { flat: true, V: V, M: M };
    const F = [0, 1, 2].map((i) => foot(V[i], V[(i + 1) % 3], V[(i + 2) % 3]));
    /* H = A + B + C - 2 * circumcentre (Euler). */
    const O = circumcircle(V[0], V[1], V[2]);
    const H = {
      x: V[0].x + V[1].x + V[2].x - 2 * O.c.x,
      y: V[0].y + V[1].y + V[2].y - 2 * O.c.y,
    };
    const E = V.map((v) => mid(v, H));
    const circles = M.map((m) => ({ c: mid(H, m), r: dist(H, m) / 2 }));
    const second = V.map((v, i) => mid(v, F[i])); // Aa, Bb, Cc
    const N = circumcircle(M[0], M[1], M[2]);
    const angles = [0, 1, 2].map((i) => angleAt(V[i], V[(i + 1) % 3], V[(i + 2) % 3]));
    return { flat: false, V: V, M: M, F: F, H: H, E: E, circles: circles, second: second, N: N, angles: angles };
  }

  /** The nine points, named, in the page's order. */
  function ninePoints(f) {
    const list = [];
    ["Ma", "Mb", "Mc"].forEach((name, i) => list.push({ name: name, p: f.M[i] }));
    ["Ha", "Hb", "Hc"].forEach((name, i) => list.push({ name: name, p: f.F[i] }));
    ["Ah", "Bh", "Ch"].forEach((name, i) => list.push({ name: name, p: f.E[i] }));
    return list;
  }

  /** How many different places a list of points occupies, within tol. */
  function places(points, tol) {
    const group = points.map((_, i) => i);
    const root = (i) => (group[i] === i ? i : (group[i] = root(group[i])));
    for (let i = 0; i < points.length; i++) {
      for (let j = 0; j < i; j++) if (dist(points[i], points[j]) <= tol) group[root(i)] = root(j);
    }
    return new Set(points.map((_, i) => root(i))).size;
  }

  /** The status line: how many of the nine are different, and what is special. */
  function describe(state) {
    const f = figure(state);
    if (f.flat) {
      return "The three corners are in a line (or nearly), so there is no triangle to draw a circle for. " +
        "Move a corner off the line.";
    }
    const pts = ninePoints(f).map((n) => n.p);
    const size = Math.max(1, f.N.r);
    const exact = places(pts, SAME * size), seen = places(pts, NEAR);
    const parts = ["One circle, centre N, passes through all nine points."];
    const right = f.angles.findIndex((a) => Math.abs(a - 90) < 1e-7);
    if (right >= 0) parts.push(`The angle at ${NAMES[right]} is a right angle, so H sits on ${NAMES[right]}.`);
    else if (f.angles.some((a) => a > 90)) {
      const i = f.angles.findIndex((a) => a > 90);
      parts.push(`The angle at ${NAMES[i]} is wider than a right angle, so H is outside the triangle.`);
    }
    if (exact < 9) parts.push(`Some of the nine sit exactly on top of each other: ${exact} different points.`);
    if (seen < exact) parts.push("Some are so close that they look like one.");
    const off = f.H.x < 0 || f.H.x > WIDTH || f.H.y < 0 || f.H.y > HEIGHT;
    if (off) parts.push("H is off the board.");
    return parts.join(" ");
  }

  return {
    WIDTH, HEIGHT, MARGIN, FLAT, NEAR, NAMES,
    start, setVertex, option, clampPoint, figure, ninePoints, places, describe,
    foot, circumcircle, smallestHeight, angleAt, mid, dist,
  };
})();
