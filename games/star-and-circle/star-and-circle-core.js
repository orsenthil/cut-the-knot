"use strict";

/*
 * Star And Circle, from Alexander Bogomolny's applet StarAndCircle (the page
 * "5-Star and A Circle").
 *
 * Five draggable tips P0..P4 make a five-pointed star: the lines P(i-1)P(i+1)
 * are its sides. The star cuts off a middle pentagon with corners
 * V(i) = line P(i-1)P(i+1) meet line P(i)P(i+2), and a triangle at each tip,
 * P(i) V(i-1) V(i). Neighbouring triangles' circumcircles both pass through
 * V(i); their other common point X(i) is what the picture is about: all five
 * X(i) lie on one circle (Miquel's five circles theorem).
 *
 * The one idea the code relies on: two circles are mirror images of themselves
 * in the line of their centres, so their second common point is the reflection
 * of the first one in that line. That needs no root picking.
 *
 * This file is DOM-free and defines one global, StarAndCircleCore.
 */
const StarAndCircleCore = (() => {
  const N = 5;
  const WIDTH = 480;
  const HEIGHT = 440;
  const MARGIN = 10;
  /* The applet: centre of the canvas, radius min(width, height) / 3 in whole
   * pixels, tip i at angle 2*pi*i/5. */
  const RADIUS = Math.floor(Math.min(WIDTH, HEIGHT) / 3);
  const SAME = 1e-6;        // two points closer than this are one point
  const FLAT = 1e-9;        // relative size of a vanishing cross product
  const TOUCH = 0.5;        // "the other point" this near the corner
  const HUGE_RADIUS = 1e5;  // a circle this big cannot be told from a line
  const BUNCHED = 8;        // a sixth circle this small hides under the dots
  const ON = 1e-6;          // relative miss still counted as rounding

  const mod = (i) => ((i % N) + N) % N;
  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

  function initialPoints() {
    const out = [];
    for (let i = 0; i < N; i++) {
      const a = (2 * Math.PI * i) / N;
      out.push({ x: WIDTH / 2 + RADIUS * Math.cos(a), y: HEIGHT / 2 + RADIUS * Math.sin(a) });
    }
    return out;
  }

  function start() {
    return { points: initialPoints(), explored: false };
  }

  function clampPoint(p) {
    const c = (v, hi) => Math.max(MARGIN, Math.min(hi - MARGIN, v));
    return { x: c(p.x, WIDTH), y: c(p.y, HEIGHT) };
  }

  /** The position with tip i moved to p, or null for a move that is not one. */
  function movePoint(state, i, p) {
    if (!Number.isInteger(i) || i < 0 || i >= N || !p || !finite(p)) return null;
    const points = state.points.map(copy);
    points[i] = clampPoint(p);
    const moved = dist(points[i], state.points[i]) > 0;
    return { points, explored: state.explored || moved };
  }

  /** Where line ab meets line cd; null if a line is undefined or they are parallel. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const lr = Math.hypot(rx, ry), ls = Math.hypot(sx, sy);
    if (lr < SAME || ls < SAME) return null;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) <= FLAT * lr * ls) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    const p = { x: a.x + rx * t, y: a.y + ry * t };
    return finite(p) ? p : null;
  }

  /** The circle through three points; null if two coincide or all are in line. */
  function circumcircle(a, b, c) {
    const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
    const side = Math.max(Math.hypot(bx, by), Math.hypot(cx, cy), dist(b, c));
    if (Math.min(Math.hypot(bx, by), Math.hypot(cx, cy), dist(b, c)) < SAME) return null;
    const d = 2 * (bx * cy - by * cx);
    if (Math.abs(d) <= FLAT * side * side) return null;
    const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    const ux = (cy * b2 - by * c2) / d, uy = (bx * c2 - cx * b2) / d;
    const o = { x: a.x + ux, y: a.y + uy };
    const r = Math.hypot(ux, uy);
    return finite(o) && Number.isFinite(r) ? { c: o, r } : null;
  }

  /** The other common point of two circles that both pass through v. */
  function otherPoint(first, second, v) {
    const dx = second.c.x - first.c.x, dy = second.c.y - first.c.y;
    const len = Math.hypot(dx, dy);
    if (len <= FLAT * Math.max(first.r, second.r)) return null; // one and the same circle
    const ux = dx / len, uy = dy / len;
    const t = (v.x - first.c.x) * ux + (v.y - first.c.y) * uy;
    const fx = first.c.x + ux * t, fy = first.c.y + uy * t;
    const p = { x: 2 * fx - v.x, y: 2 * fy - v.y };
    return finite(p) ? p : null;
  }

  /**
   * What the five second points make: a "circle", a straight "line", a single
   * "point", or "undetermined" when some of them do not exist. residual is the
   * largest distance of a point from the circle or line.
   */
  function fit(points) {
    const have = points.filter(Boolean);
    const none = { kind: "undetermined", count: have.length, circle: null, line: null, point: null, residual: null };
    if (have.length < points.length || have.length < 3) return none;
    let a = 0, b = 0, span = 0;
    for (let i = 0; i < have.length; i++) {
      for (let j = i + 1; j < have.length; j++) {
        const d = dist(have[i], have[j]);
        if (d > span) { span = d; a = i; b = j; }
      }
    }
    if (span < 1e-5) return Object.assign(none, { kind: "point", point: copy(have[0]), residual: span });
    const A = have[a], B = have[b];
    const off = (p) => Math.abs((B.x - A.x) * (p.y - A.y) - (B.y - A.y) * (p.x - A.x)) / span;
    let far = 0;
    for (let i = 1; i < have.length; i++) if (off(have[i]) > off(have[far])) far = i;
    const circle = off(have[far]) > 1e-7 * span ? circumcircle(A, B, have[far]) : null;
    if (!circle || circle.r > HUGE_RADIUS) {
      return Object.assign(none, { kind: "line", line: [copy(A), copy(B)], residual: off(have[far]) });
    }
    const residual = Math.max(...have.map((p) => Math.abs(dist(p, circle.c) - circle.r)));
    return Object.assign(none, { kind: "circle", circle, residual });
  }

  /** True when the tips, taken in order, are the corners of a convex pentagon. */
  function isCommonStar(P) {
    let sign = 0, turn = 0;
    for (let i = 0; i < N; i++) {
      const a = P[i], b = P[mod(i + 1)], c = P[mod(i + 2)];
      const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y;
      const cross = ux * vy - uy * vx;
      if (Math.abs(cross) <= FLAT * Math.hypot(ux, uy) * Math.hypot(vx, vy)) return false;
      if (sign && Math.sign(cross) !== sign) return false;
      sign = Math.sign(cross);
      turn += Math.atan2(cross, ux * vx + uy * vy);
    }
    return Math.abs(Math.abs(turn) - 2 * Math.PI) < 1e-6;
  }

  /** Why the circle at tip i does not exist. */
  function flaw(P, inner, i) {
    const used = [i - 2, i - 1, i, i + 1, i + 2].map(mod);
    for (let a = 0; a < used.length; a++) {
      for (let b = a + 1; b < used.length; b++) {
        if (dist(P[used[a]], P[used[b]]) < SAME) return "two tips sit on the same spot";
      }
    }
    if (!inner[mod(i - 1)] || !inner[i]) return "two of the star's lines run parallel and never meet";
    return "a tip triangle has shrunk flat, so no single circle goes round it";
  }

  /** Everything the picture needs, from the five tips. */
  function geometry(state) {
    const P = state.points;
    const inner = [], circles = [], others = [], problems = [];
    for (let i = 0; i < N; i++) {
      inner.push(intersect(P[mod(i - 1)], P[mod(i + 1)], P[i], P[mod(i + 2)]));
    }
    for (let i = 0; i < N; i++) {
      const u = inner[mod(i - 1)], v = inner[i];
      const c = u && v ? circumcircle(P[i], u, v) : null;
      circles.push(c);
      if (!c) problems.push(flaw(P, inner, i));
    }
    const touching = [];
    for (let i = 0; i < N; i++) {
      const a = circles[i], b = circles[mod(i + 1)];
      const x = a && b ? otherPoint(a, b, inner[i]) : null;
      if (a && b && !x) problems.push("two neighbouring circles have become one circle");
      others.push(x);
      touching.push(Boolean(x) && dist(x, inner[i]) < TOUCH);
    }
    return { inner, circles, others, touching, problems, six: fit(others), common: isCommonStar(P) };
  }

  /**
   * The five straight lines of the star: line k joins tips k-1 and k+1. Each
   * entry gives the side itself and, when a triangle needs it, how far the
   * line has to be extended to reach the corners lying on it.
   */
  function starLines(state, g) {
    const P = state.points;
    const out = [];
    for (let k = 0; k < N; k++) {
      const a = P[mod(k - 1)], b = P[mod(k + 1)];
      const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
      let lo = 0, hi = 1;
      if (len2 > SAME * SAME) {
        for (const v of [g.inner[mod(k - 1)], g.inner[k]]) {
          if (!v) continue;
          const t = ((v.x - a.x) * (b.x - a.x) + (v.y - a.y) * (b.y - a.y)) / len2;
          lo = Math.min(lo, t);
          hi = Math.max(hi, t);
        }
      }
      const at = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push({ a: copy(a), b: copy(b), extensions: [
        lo < -1e-9 ? [at(lo), copy(a)] : null,
        hi > 1 + 1e-9 ? [copy(b), at(hi)] : null,
      ].filter(Boolean) });
    }
    return out;
  }

  const onBoard = (p) => p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT;
  const WORDS = ["none", "one", "two", "three", "four", "five"];

  /** The status line. showSix says whether the sixth circle is being drawn. */
  function describe(state, showSix = true) {
    const g = geometry(state);
    const six = g.six;
    const parts = [];
    if (six.kind === "undetermined") {
      const why = g.problems[0] || "the figure has collapsed";
      parts.push(`Only ${WORDS[six.count]} of the five new points can be found, because ${why}.`);
      parts.push("There is nothing to test until all five exist. Move a tip.");
      return parts.join(" ");
    }
    const scale = six.circle ? Math.max(1, six.circle.r) : 1;
    if (six.kind === "point") {
      parts.push("All five new points have landed on one spot: the five tip circles share a point.");
    } else if (six.residual > ON * scale) {
      parts.push("The figure is so close to collapsing that the computer cannot measure it reliably. Move a tip.");
    } else if (six.kind === "line") {
      parts.push("The five new points lie on a straight line, or on a circle too big to tell from one.");
    } else if (showSix && six.circle.r < BUNCHED) {
      parts.push("All five new points lie on one circle, a tiny one: they are bunched so close that it hides among the dots.");
    } else if (showSix) {
      parts.push("All five new points lie on one circle.");
    } else {
      parts.push("The sixth circle is hidden. Do the five new points look as if one circle goes through them all?");
    }
    const off = g.others.filter((p) => !onBoard(p)).length;
    if (off) parts.push(off === 1 ? "One new point is off the board." : `${WORDS[off][0].toUpperCase()}${WORDS[off].slice(1)} new points are off the board.`);
    if (state.points.some((p, i) => state.points.some((q, j) => j > i && dist(p, q) < 1))) {
      parts.push("Two tips sit almost on the same spot, so some points hide under one another.");
    }
    if (g.touching.some(Boolean)) {
      parts.push("Somewhere two neighbouring circles all but touch: their new point is right at the pentagon corner.");
    }
    if (!g.common) parts.push("The tips no longer make an ordinary five-pointed star, so the lines are extended (dashed) where needed.");
    return parts.join(" ");
  }

  /** "done" once a tip has been moved; a picture cannot be won or lost. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    N, WIDTH, HEIGHT, MARGIN, RADIUS,
    initialPoints, start, clampPoint, movePoint, intersect, circumcircle, otherPoint,
    fit, isCommonStar, geometry, starLines, onBoard, describe, result,
  };
})();
