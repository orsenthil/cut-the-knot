"use strict";

/*
 * Poncelet 3H — the geometry behind Alexander Bogomolny's Java applet
 * Poncelet3H (cut-the-knot.org/Curriculum/Geometry/Poncelet3H.shtml; the live
 * page still embeds the applet at 500 by 450 pixels).
 *
 * A point A slides on the outer circle O(R). For a second circle I(r) whose
 * centre is d pixels to the right of O, with r = (R^2 - d^2)/(2R), the two
 * tangents from A meet the outer circle again at B and C: ABC is inscribed in
 * O and circumscribed about I. K, L, M are the contact points of its sides
 * with I (the "intouch triangle"). The applet drops the three altitudes of
 * KLM, intersects them, and averages the three intersections to get H; it
 * averages K, L, M for G. Neither centre moves as A slides, and nor does the
 * nine-point centre midway between I and H.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, Poncelet3HCore. Positions are plain data (numbers, booleans and
 * plain points), so the page and the tutor can share them. Nothing here
 * mutates a position it is given.
 *
 * The numeric routines follow the applet's bytecode: GeoSDoub.Intersect uses
 * an x- or y-parameterisation chosen by a one-pixel test and declares a line
 * crossing invalid when |determinant| < 1; GeoSDoub.NearestPoint returns the
 * point itself when the line's first end is within 0.1 of it; and the tangent
 * points are sorted by y before the two lines are built.
 */

const Poncelet3HCore = (() => {
  // The applet's <APPLET WIDTH=500 HEIGHT=450> and Poncelet3HCanvas.init():
  // R = min(width/2, height/2)/3 with integer arithmetic, IO = 40 at start,
  // and the panel's scrollbar is given a maximum of (int)(0.95 * R).
  const WIDTH = 500;
  const HEIGHT = 450;
  const CX = Math.floor(WIDTH / 2);
  const CY = Math.floor(HEIGHT / 2);
  const R = Math.floor(Math.min(WIDTH, HEIGHT) / 3);
  const D_START = 40;
  const D_MAX = Math.floor(0.95 * R);
  const D_MIN = 0;
  // The original picks Math.random() * PI/2. A fixed opening angle keeps the
  // page (and its screenshots) reproducible; every angle can still be reached
  // by dragging A. Tests pass `angle` explicitly.
  const DEFAULT_ANGLE = Math.PI / 4;
  const FLAGS = ["names", "altitudes", "medians"];
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect
  const NEAR_EPS2 = 0.1;       // GeoSDoub.NearestPoint, compared to squared distance

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const barycenter = (p, q, r) => ({
    x: (p.x + q.x + r.x) / 3,
    y: (p.y + q.y + r.y) / 3,
  });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const nanPoint = () => ({ x: NaN, y: NaN });

  /** CTKMoveableDoub.UpdateLocation for A: project the pointer onto O(R). */
  function onOuterCircle(p) {
    if (!finite(p)) return null;
    const dx = p.x - CX, dy = p.y - CY;
    const len = Math.hypot(dx, dy);
    if (!Number.isFinite(len) || len < 1e-9) return null;
    return { x: CX + (R * dx) / len, y: CY + (R * dy) / len };
  }

  const atAngle = (angle) => ({
    x: CX + R * Math.cos(angle),
    y: CY + R * Math.sin(angle),
  });

  /** The scrollbar is 0..(int)(0.95R); AWT clamps its value to the new max. */
  function clampD(value) {
    if (!Number.isFinite(value)) return D_START;
    return Math.max(D_MIN, Math.min(D_MAX, Math.trunc(value)));
  }

  /** Euler's relation for two internally tangent Poncelet circles. */
  function innerRadius(d) {
    const dd = clampD(d);
    return (R * R - dd * dd) / (2 * R);
  }

  /** GeoSDoub.NearestPoint(p, a, b): project p onto line ab. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < NEAR_EPS2) return { x: p.x, y: p.y };
    const u = sub(b, a);
    const len2 = dot(u, u);
    const t = dot(sub(p, a), u) / len2;
    return { x: a.x + u.x * t, y: a.y + u.y * t };
  }

  /** GeoSDoub.Intersect(a,b,c,d): NaN when the determinant is under a pixel. */
  function intersectLines(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return nanPoint();
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** GeoSDoub.IntersectCirclesX, the x-parameterised branch. */
  function circleRootsX(c1, r1, c2, r2) {
    const m = -(c1.y - c2.y) / (c1.x - c2.x);
    const b = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y
      - r1 * r1 + r2 * r2) / (2 * (c1.x - c2.x));
    const dx = b - c1.x;
    const A = m * m + 1;
    const B = m * dx - c1.y;
    const C = dx * dx + c1.y * c1.y - r1 * r1;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    // The bytecode solves for y and then sets x = m*y + b.
    const y0 = (-B + root) / A, y1 = (-B - root) / A;
    return [{ x: m * y0 + b, y: y0 }, { x: m * y1 + b, y: y1 }];
  }

  /** GeoSDoub.IntersectCirclesY, the y-parameterised branch. */
  function circleRootsY(c1, r1, c2, r2) {
    const m = -(c1.x - c2.x) / (c1.y - c2.y);
    const b = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x
      - r1 * r1 + r2 * r2) / (2 * (c1.y - c2.y));
    const dy = b - c1.y;
    const A = m * m + 1;
    const B = m * dy - c1.x;
    const C = dy * dy + c1.x * c1.x - r1 * r1;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    // Here the bytecode solves for x and sets y = m*x + b.
    const x0 = (-B + root) / A, x1 = (-B - root) / A;
    return [{ x: x0, y: m * x0 + b }, { x: x1, y: m * x1 + b }];
  }

  /** GeoSDoub.Intersect(circle, circle), with its one-pixel axis choice. */
  function intersectCircles(c1, r1, c2, r2) {
    if (Math.abs(c1.x - c2.x) > 1) return circleRootsX(c1, r1, c2, r2);
    if (Math.abs(c1.y - c2.y) > 1) return circleRootsY(c1, r1, c2, r2);
    return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  }

  /** GeoSDoub.IntersectX(line, circle): y = m x + b. */
  function lineCircleX(a, b, circle) {
    const m = (a.x - b.x) / (a.y - b.y);
    const intercept = b.x - m * b.y;
    const A = m * m + 1;
    const B = m * (intercept - circle.x) - circle.y;
    const C = (intercept - circle.x) * (intercept - circle.x)
      + circle.y * circle.y - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y0 = (-B + root) / A, y1 = (-B - root) / A;
    return [{ x: m * y0 + intercept, y: y0 }, { x: m * y1 + intercept, y: y1 }];
  }

  /** GeoSDoub.IntersectY(line, circle): x = m y + b. */
  function lineCircleY(a, b, circle) {
    const m = (a.y - b.y) / (a.x - b.x);
    const intercept = b.y - m * b.x;
    const A = m * m + 1;
    const B = m * (intercept - circle.y) - circle.x;
    const C = (intercept - circle.y) * (intercept - circle.y)
      + circle.x * circle.x - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x0 = (-B + root) / A, x1 = (-B - root) / A;
    return [{ x: x0, y: m * x0 + intercept }, { x: x1, y: m * x1 + intercept }];
  }

  function intersectLineCircle(a, b, circle) {
    if (Math.abs(a.y - b.y) > 1) return lineCircleX(a, b, circle);
    if (Math.abs(a.x - b.x) > 1) return lineCircleY(a, b, circle);
    return null;
  }

  /** ComputeTangents.Other(): keep the hit at least one pixel from A. */
  function other(pair, a) {
    if (!pair) return nanPoint();
    return dist(pair[0], a) >= 1 ? pair[0] : pair[1];
  }

  /* ------------------------------------------------------------- positions */

  /** A fresh picture. Options may fix the angle, d and the three checkboxes. */
  function start(options) {
    const o = options || {};
    const angle = Number.isFinite(o.angle) ? o.angle : DEFAULT_ANGLE;
    const a = Number.isFinite(o.Ax) || Number.isFinite(o.Ay)
      ? onOuterCircle({ x: Number(o.Ax), y: Number(o.Ay) }) : null;
    const s = {
      A: a || atAngle(angle),
      d: clampD(o.d === undefined ? D_START : o.d),
      names: o.names === true,
      altitudes: o.altitudes === true,
      medians: o.medians === true,
      moves: 0,
      explored: false,
    };
    return s;
  }

  /** Every move the page can make: slide A, set d, three toggles, reset, check. */
  function legalMoves(s) {
    return [
      { type: "point", name: "A", point: s.A },
      ...Array.from({ length: D_MAX - D_MIN + 1 }, (_, i) => ({ type: "d", value: D_MIN + i })),
      ...FLAGS.map((flag) => ({ type: "toggle", flag, value: !s[flag] })),
      { type: "reset" },
      { type: "check" },
    ];
  }

  /** The position after a move, or null for a move the applet has no answer to. */
  function move(s, m) {
    if (!s || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (m.name !== "A" || !finite(m.point)) return null;
      const a = onOuterCircle(m.point);
      if (!a) return null;
      next = { ...s, A: a };
    } else if (m.type === "d") {
      next = { ...s, d: clampD(m.value) };
    } else if (m.type === "toggle") {
      if (!FLAGS.includes(m.flag) || typeof m.value !== "boolean") return null;
      next = { ...s, [m.flag]: m.value };
    } else if (m.type === "reset") {
      next = start({
        angle: m.angle,
        d: m.d === undefined ? D_START : m.d,
        names: s.names, altitudes: s.altitudes, medians: s.medians,
      });
    } else if (m.type === "check") {
      next = { ...s };
    } else {
      return null;
    }
    return { ...next, moves: s.moves + 1, explored: true };
  }

  /** An illustration has no win or loss; exploring it marks the play "done". */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  /* ---------------------------------------------------------------- geometry */

  /** The whole construction at one position, in board (pixel) units. */
  function compute(s) {
    const outer = { x: CX, y: CY, r: R };
    const d = clampD(s.d);
    const r = innerRadius(d);
    const I = { x: CX + d, y: CY };
    const inner = { x: I.x, y: I.y, r };
    const A = s.A;

    // ComputeTangents: the tangent points are where the circle about A of
    // radius sqrt(|AI|^2 - r^2) cuts circle I.
    const tangentLen = Math.sqrt(Math.max(0, sqDist(A, I) - r * r));
    const hits = intersectCircles(A, tangentLen, I, r);
    let B = nanPoint(), C = nanPoint(), T1 = nanPoint(), T2 = nanPoint();
    if (hits) {
      // The applet puts the smaller-y tangency point on the line to B.
      T1 = hits[0].y <= hits[1].y ? hits[0] : hits[1];
      T2 = hits[0].y <= hits[1].y ? hits[1] : hits[0];
      B = other(intersectLineCircle(A, T1, outer), A);
      C = other(intersectLineCircle(A, T2, outer), A);
    }

    const K = nearestPoint(I, B, C);
    const L = nearestPoint(I, C, A);
    const M = nearestPoint(I, A, B);

    // Feet of the altitudes of KLM, then the three altitude crossings.
    const Hk = nearestPoint(K, L, M);
    const Hl = nearestPoint(L, M, K);
    const Hm = nearestPoint(M, K, L);
    const a1 = intersectLines(K, Hk, L, Hl);
    const a2 = intersectLines(L, Hl, M, Hm);
    const a3 = intersectLines(M, Hm, K, Hk);
    const H = barycenter(a1, a2, a3);
    const G = barycenter(K, L, M);
    const Mk = midpoint(L, M);
    const Ml = midpoint(M, K);
    const Mm = midpoint(K, L);
    const ninePoint = midpoint(I, H);
    const ok = finite(B) && finite(C) && finite(K) && finite(L) && finite(M)
      && finite(H) && finite(G);

    return {
      outer, inner, I, r, d,
      A, B, C, K, L, M,
      Hk, Hl, Hm, altitudes: [a1, a2, a3], H, G,
      Mk, Ml, Mm, midpoints: [Mk, Ml, Mm], ninePoint,
      tangents: [T1, T2], ok,
    };
  }

  /**
   * Independent measurements of the page's claims: an exact tangent-point
   * construction and exact line intersections, plus how well the three
   * altitude crossings agree and how far G, H and the nine-point centre move
   * when A slides. Only used by the logic test, never by the page.
   */
  function residuals(s) {
    const g = compute(s);
    const O = g.outer, I = g.I, A = g.A;
    const v = sub(I, A), len = Math.hypot(v.x, v.y);
    const t2 = len * len - g.r * g.r;
    let tangentPoints = [];
    if (len > 0 && t2 >= 0) {
      const foot = add(A, mul(v, t2 / (len * len)));
      const offset = mul({ x: -v.y / len, y: v.x / len }, Math.sqrt(t2) * g.r / len);
      tangentPoints = [add(foot, offset), sub(foot, offset)]
        .sort((p, q) => p.y - q.y);
    }
    // The far intersection of line A->T with circle O.
    const second = (T) => {
      const dir = sub(T, A);
      const den = dot(dir, dir);
      const t = den ? -2 * dot(sub(A, O), dir) / den : NaN;
      return add(A, mul(dir, t));
    };
    const Bc = tangentPoints.length === 2 ? second(tangentPoints[0]) : nanPoint();
    const Cc = tangentPoints.length === 2 ? second(tangentPoints[1]) : nanPoint();
    const scale = Math.max(1, R);
    return {
      B: Bc, C: Cc, tangentPoints, scale,
      circumError: Math.max(Math.abs(dist(A, O) - R), Math.abs(dist(Bc, O) - R),
        Math.abs(dist(Cc, O) - R)) / scale,
      tangencyError: Math.max(Math.abs(dist(g.K, I) - g.r), Math.abs(dist(g.L, I) - g.r),
        Math.abs(dist(g.M, I) - g.r)) / scale,
      sideError: Math.max(Math.abs(distLine(I, g.B, g.C) - g.r),
        Math.abs(distLine(I, g.C, g.A) - g.r),
        Math.abs(distLine(I, g.A, g.B) - g.r)) / scale,
      onCircleError: Math.max(Math.abs(dist(g.A, O) - R), Math.abs(dist(g.B, O) - R),
        Math.abs(dist(g.C, O) - R)) / scale,
      altitudeSpread: Math.max(dist(g.altitudes[0], g.altitudes[1]),
        dist(g.altitudes[1], g.altitudes[2]), dist(g.altitudes[0], g.altitudes[2])) / scale,
      eulerError: dist(g.H, add(mul(g.G, 3), mul(I, -2))) / scale,
      nineError: dist(g.ninePoint, midpoint(I, g.H)) / scale,
    };
  }

  function distLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
  }

  /** A short spoken description for the status line. */
  function describe(s) {
    const g = compute(s);
    return `d = ${s.d}, r = ${g.r.toFixed(2)}. Drag A around the big circle: `
      + "the contact triangle KLM changes, but its centre I, centroid G, "
      + "orthocenter H and nine-point centre stay put.";
  }

  return {
    WIDTH, HEIGHT, CX, CY, R, D_START, D_MIN, D_MAX, DEFAULT_ANGLE,
    FLAGS, PARALLEL_EPS, NEAR_EPS2,
    add, sub, mul, dot, cross, sqDist, dist, finite, barycenter, midpoint, nanPoint,
    onOuterCircle, atAngle, clampD, innerRadius,
    nearestPoint, intersectLines, intersectCircles, intersectLineCircle, other,
    start, legalMoves, move, result, compute, residuals, distLine, describe,
  };
})();
