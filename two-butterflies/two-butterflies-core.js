"use strict";

/*
 * Two Butterflies — Alexander Bogomolny's applet TwoButterflies
 * (cut-the-knot.org/Curriculum/Geometry/TwoButterflies.shtml).
 *
 * A circle carries ten draggable points. The black points A and B are the
 * ends of a chord. Four blue points P0..P3 and four red points Q0..Q3 are
 * joined, in the applet's order, as crossed quadrilaterals
 *
 *     P0-P1,  P1-P3,  P3-P2,  P2-P0          (and likewise for Q)
 *
 * Each side, extended as a line, meets the line AB in a dot; the applet
 * draws a blue dot for every blue side and a red dot for every red side
 * and says "Try to overlay blue and red dots on black line". Its
 * Finished() test looks only at the first three blue dots: each must have
 * a distinct red dot within 1.3 pixels (Vector VP/VQ, FindMatch). When it
 * passes, all eight dots are drawn orange. The theorem on the page says
 * that if three corresponding dots coincide, the fourth pair must too.
 *
 * The key idea the code relies on is that construction in reverse: given
 * the blue butterfly, a red vertex, and the first three blue dots, the
 * second red vertex is where the line through the first red vertex and
 * the first blue dot meets the circle again, and so on around the chain.
 * The fourth side is never used in the construction, so its dot lining
 * up is the theorem, not a tautology. `lineUp` does that build; it is
 * this port's "Line up the first three dots" button. (The applet had no
 * such button and no reset: you dragged all ten points by hand, and the
 * points were randomised, in their four quadrants, when the applet
 * loaded. Both additions are documented on the page.)
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoButterfliesCore. The position is
 * plain data — { width, height, seed, center, radius, circle, P, Q, A, B }
 * with points as { x, y } — and no function changes what it is given.
 */
const TwoButterfliesCore = (() => {
  const EPS = 1e-9;

  /** The applet's Finished() matching distance, in its own pixel units. */
  const MATCH_TOL = 1.3;

  /** Side i joins vertices SIDES[i][0] and SIDES[i][1], as in Draw(). */
  const SIDES = [[0, 1], [1, 3], [3, 2], [2, 0]];

  /** The same four vertices as a chain: side i is chain[i] to chain[i+1]. */
  const CHAIN = [0, 1, 3, 2];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clonePoint = (p) => ({ x: p.x, y: p.y });

  /* mulberry32: a small, repeatable stand-in for the applet's Math.random. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pointOnCircle(circle, angle) {
    return {
      x: circle.x + circle.r * Math.cos(angle),
      y: circle.y + circle.r * Math.sin(angle),
    };
  }

  /** CTKMoveableDoub.RestrictToCircle: project a dragged point onto the circle. */
  function onCircle(circle, p) {
    const dx = p.x - circle.x, dy = p.y - circle.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return { x: circle.x + circle.r, y: circle.y };
    return { x: circle.x + circle.r * dx / d, y: circle.y + circle.r * dy / d };
  }

  /** Angle of a point about a centre, in [0, 2*pi). */
  function angleOf(center, p) {
    const a = Math.atan2(p.y - center.y, p.x - center.x);
    return a < 0 ? a + 2 * Math.PI : a;
  }

  /*
   * GeoSDoub.Intersect(P1,P2,P3,P4), transcribed from the bytecode: write
   * each line as a*x + b*y + c = 0, then divide by the determinant. The
   * applet treats |det| <= 1 as parallel and returns a NaN point (which
   * draws nothing); `intersectApplet` returns null for the same cases.
   */
  function intersectApplet(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) <= 1) return null;
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** The same intersection with a mathematical (not pixel-clipped) tolerance. */
  function intersectExact(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    const scale = Math.hypot(a1, b1) * Math.hypot(a2, b2);
    if (!Number.isFinite(det) || Math.abs(det) <= 1e-12 * Math.max(1, scale)) return null;
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /*
   * The second intersection of the line through two points on a circle
   * with that circle, given one point on it and any other point on the
   * line (not necessarily on the circle). The roots of
   * |known + t*d - centre|^2 = r^2 are t = 0 (the known point) and the
   * t returned here, found from the quadratic's sum of roots.
   */
  function otherOnCircle(circle, known, through) {
    const dx = through.x - known.x, dy = through.y - known.y;
    const a = dx * dx + dy * dy;
    if (a < EPS) return null;
    const ex = known.x - circle.x, ey = known.y - circle.y;
    const b = 2 * (dx * ex + dy * ey);
    const c = ex * ex + ey * ey - circle.r * circle.r;
    const disc = b * b - 4 * a * c;
    if (!Number.isFinite(disc) || disc < 0) return null;
    const s = Math.sqrt(disc);
    const t1 = (-b + s) / (2 * a), t2 = (-b - s) / (2 * a);
    /* `known` sits on the circle, so one root is ~0; take the other one. */
    const t = Math.abs(t1) > Math.abs(t2) ? t1 : t2;
    if (Math.abs(t) < EPS) return null;
    return { x: known.x + t * dx, y: known.y + t * dy };
  }

  /*
   * Finished()/FindMatch(), as the applet writes it: greedily, in order.
   * For each of the first three blue dots, take the first still-unused
   * red dot closer than MATCH_TOL and remove it; the first blue dot with
   * no such red dot ends the test. `matched` is how many were matched
   * before it stopped. This is deliberately the applet's greedy scan,
   * not an optimal matching — see porting/check-two-butterflies.mjs.
   */
  function greedyMatches(PP, QQ) {
    const pool = QQ.slice();
    let matched = 0;
    for (let i = 0; i < 3; i++) {
      if (!PP[i]) break;
      let found = -1;
      for (let j = 0; j < pool.length; j++) {
        if (pool[j] && dist(PP[i], pool[j]) < MATCH_TOL) { found = j; break; }
      }
      if (found < 0) break;
      pool.splice(found, 1);
      matched++;
    }
    return { matched, finished: matched === 3 };
  }

  /** Everything the page needs to draw: the eight dots and how they match. */
  function measurements(s) {
    const PP = SIDES.map(([i, j]) => intersectApplet(s.P[i], s.P[j], s.A, s.B));
    const QQ = SIDES.map(([i, j]) => intersectApplet(s.Q[i], s.Q[j], s.A, s.B));
    const corresponding = PP.map((p, i) =>
      (p && QQ[i]) ? dist(p, QQ[i]) : NaN);
    const greedy = greedyMatches(PP, QQ);
    return {
      PP, QQ, corresponding,
      matchedFirstThree: greedy.matched,
      finished: greedy.finished,
      /* The theorem's own pairing, index by index, all four sides. */
      allFourCorresponding: corresponding.every((d) => Number.isFinite(d) && d < MATCH_TOL),
      firstThreeCorresponding: corresponding.slice(0, 3).every((d) => Number.isFinite(d) && d < MATCH_TOL),
      defined: PP.every(Boolean) && QQ.every(Boolean),
    };
  }

  /** The applet's Finished(): true exactly when its test passes. */
  function finished(s) {
    return measurements(s).finished;
  }

  /** "done" when Finished() passes, otherwise null — a demo, never a loss. */
  function result(s) {
    if (!s) return null;
    return measurements(s).finished ? "done" : null;
  }

  /**
   * init(): centre (w/2, h/2), radius int(min(w,h)/3). Blue and red
   * point i sits at angle (pi/2)*(i + random), in quadrant i; A sits at
   * 3*pi/8 + random*pi/4 and B at 11*pi/8 + random*pi/4. The random
   * calls are made in the applet's order (P, then Q, then A, then B).
   * Java's Math.random cannot be reproduced, so a seeded mulberry32
   * stands in; explicit `angles` or points may be given instead.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 300 : o.height;
    const center = { x: Math.trunc(width / 2), y: Math.trunc(height / 2) };
    const radius = Math.trunc(Math.min(width, height) / 3);
    const circle = { x: center.x, y: center.y, r: radius };
    const seed = o.seed === undefined ? 21 : o.seed >>> 0;
    const random = rng(seed);
    const quadrantAngle = (i) => (Math.PI / 2) * (i + random());

    const angles = o.angles || {};
    const P = [];
    const Q = [];
    for (let i = 0; i < 4; i++) {
      const aP = angles.P ? angles.P[i] : quadrantAngle(i);
      P.push(o.P ? clonePoint(o.P[i]) : pointOnCircle(circle, aP));
    }
    for (let i = 0; i < 4; i++) {
      const aQ = angles.Q ? angles.Q[i] : quadrantAngle(i);
      Q.push(o.Q ? clonePoint(o.Q[i]) : pointOnCircle(circle, aQ));
    }
    const angleA = angles.A === undefined ? 3 * Math.PI / 8 + random() * Math.PI / 4 : angles.A;
    const angleB = angles.B === undefined ? 11 * Math.PI / 8 + random() * Math.PI / 4 : angles.B;
    return {
      width, height, seed, center, radius, circle,
      P, Q,
      A: o.A ? clonePoint(o.A) : pointOnCircle(circle, angleA),
      B: o.B ? clonePoint(o.B) : pointOnCircle(circle, angleB),
    };
  }

  /** A fresh random figure, as on loading the applet (seed advances). */
  function reset(s, seed) {
    return start({
      width: s.width, height: s.height,
      seed: seed === undefined ? s.seed + 1 : seed,
    });
  }

  /* Point names the page's handles use: "A", "B", "P0".."P3", "Q0".."Q3". */
  const POINT_NAMES = ["A", "B", "P0", "P1", "P2", "P3", "Q0", "Q1", "Q2", "Q3"];

  function getPoint(s, name) {
    if (name === "A" || name === "B") return s[name];
    const m = /^([PQ])([0-3])$/.exec(name || "");
    return m ? s[m[1]][Number(m[2])] : null;
  }

  /** One dragged point, projected onto the circle; anything else is refused. */
  function withPoint(s, name, p) {
    if (!finite(p) || POINT_NAMES.indexOf(name) < 0) return s;
    const placed = onCircle(s.circle, p);
    if (name === "A" || name === "B") return { ...s, [name]: placed };
    const m = /^([PQ])([0-3])$/.exec(name);
    const arr = s[m[1]].slice();
    arr[Number(m[2])] = placed;
    return { ...s, [m[1]]: arr };
  }

  /*
   * Build the red butterfly that shares the blue butterfly's first three
   * dots, keeping the red point Q0 where it is: the line from Q0 through
   * the first blue dot meets the circle again at Q1, the line from Q1
   * through the second blue dot at Q3, and the line from Q3 through the
   * third blue dot at Q2. If any of those dots is undefined (a side
   * parallel to AB) the position is returned unchanged.
   */
  function lineUp(s) {
    const PP = measurements(s).PP;
    if (!PP[0] || !PP[1] || !PP[2]) return s;
    const v0 = clonePoint(s.Q[CHAIN[0]]);
    const v1 = otherOnCircle(s.circle, v0, PP[0]);
    if (!v1) return s;
    const v2 = otherOnCircle(s.circle, v1, PP[1]);
    if (!v2) return s;
    const v3 = otherOnCircle(s.circle, v2, PP[2]);
    if (!v3) return s;
    const chain = [v0, v1, v2, v3];
    const Q = s.Q.slice();
    CHAIN.forEach((vertex, i) => { Q[vertex] = chain[i]; });
    return { ...s, P: s.P.map(clonePoint), Q, A: clonePoint(s.A), B: clonePoint(s.B) };
  }

  return {
    EPS, MATCH_TOL, SIDES, CHAIN, POINT_NAMES,
    dist, finite, rng, pointOnCircle, onCircle, angleOf,
    intersectApplet, intersectExact, otherOnCircle, greedyMatches,
    measurements, finished, result,
    start, reset, getPoint, withPoint, lineUp,
  };
})();
