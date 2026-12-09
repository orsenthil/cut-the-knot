"use strict";

/*
 * Triangulation Dual, from Alexander Bogomolny's applet TriangulationDual.
 *
 * A polygon with n corners is cut into triangles by n - 3 diagonals that do
 * not cross. Put a node in every triangle and join two nodes when their
 * triangles share a diagonal: this is the dual of the triangulation. It is a
 * tree whose nodes have at most three neighbours, so (once there are at least
 * two triangles) it has at least two leaves, and a leaf is a triangle with two
 * sides on the polygon: an "ear". That is the proof of Meisters' Two Ears
 * Theorem that the applet illustrates.
 *
 * This file is the logic and nothing else: no document, no window. It defines
 * one global, TriangulationDualCore. The position is plain data:
 *   { n, pts: [{x, y}, ...], drawn: [[a, b], ...] }
 * with a < b in every drawn diagonal, in the order the player drew them.
 * Functions return new positions and never change what they are given.
 *
 * What follows the applet (TriangulationDualCanvas and its inner classes):
 *  - n runs from 4 to 40 (the applet's spinner), 5 at the start.
 *  - New corners sit on a circle, each shifted along it by a random amount in
 *    (-step/4.4, +step/4.4), step = 2*PI/n, and cut to whole pixels.
 *  - A drawn diagonal is refused, with the applet's own words, when it has
 *    zero length, crosses a diagonal, joins neighbours, or lies outside the
 *    polygon. "Crosses" is SegmentsCross: the two lines meet at a point that
 *    is within 2 pixels of both segments (|d(A,B) - d(A,P) - d(P,B)| < 2),
 *    and segments that share an end never count.
 *  - FullTest, run after a corner is moved, looks for crossings (diagonal with
 *    diagonal, side with side, side with diagonal) and for a diagonal whose
 *    midpoint is outside the polygon (java.awt.Polygon.contains, even-odd).
 *  - The triangulation is complete when n - 3 diagonals are drawn; it is then
 *    found by Populate: start from side 0-1, find the third corner of its
 *    triangle, and go on from the other two sides of that triangle.
 *
 * On purpose different: the applet lets a player draw a diagonal twice and
 * lets more than n - 3 be drawn (it then fails or miscounts); here a repeated
 * diagonal and a diagonal after the triangulation is complete are refused.
 */
const TriangulationDualCore = (() => {
  const MIN_N = 4;
  const MAX_N = 40;
  const START_N = 5;
  const WIDTH = 460;
  const HEIGHT = 340;

  /** The applet's m_Results, in its order. */
  const MESSAGES = [
    "A diagonal of zero length? Indeed!",
    "Diagonals should not cross.",
    "Diagonals should not cross sides.",
    "Please reset the board.",
    "Sides should not cross.",
    "Outside diagonals make no sense.",
  ];
  const REPEATED = "That diagonal is already drawn.";

  /* ---------------------------------------------------------------- corners */

  /** MakeDots: corners on a circle, each nudged along it, in whole pixels. */
  function makeDots(n, rng, w = WIDTH, h = HEIGHT) {
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) / 2 - 26;
    const step = (2 * Math.PI) / n;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const jitter = (rng() * step) / 2.2 - step / 4.4;
      const a = i * step + jitter;
      pts.push({ x: Math.trunc(cx + r * Math.cos(a)), y: Math.trunc(cy + r * Math.sin(a)) });
    }
    return pts;
  }

  function clampN(n) {
    const v = Math.round(Number(n));
    if (!Number.isFinite(v)) return START_N;
    return Math.max(MIN_N, Math.min(MAX_N, v));
  }

  /** A fresh board: options { n, rng }. */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? START_N : o.n);
    return { n, pts: makeDots(n, o.rng || Math.random), drawn: [] };
  }

  /** Reset with the same number of corners (the applet's Reset button). */
  function reset(state, rng) {
    return start({ n: state.n, rng });
  }

  /** Move one corner. Nothing else changes: the diagonals stay where they are. */
  function withPoint(state, i, p) {
    const pts = state.pts.map((q, k) => (k === i ? { x: p.x, y: p.y } : q));
    return { n: state.n, pts, drawn: state.drawn };
  }

  /* -------------------------------------------------------------- crossings */

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** InsideSegment: is P on the segment AB, give or take two pixels of slack? */
  function insideSegment(p, a, b) {
    return Math.abs(dist(a, b) - dist(a, p) - dist(p, b)) < 2;
  }

  /** The meeting point of the lines p1p2 and p3p4, or null if parallel. */
  function lineMeet(p1, p2, p3, p4) {
    const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
    const d2x = p4.x - p3.x, d2y = p4.y - p3.y;
    const det = d1x * d2y - d1y * d2x;
    if (det === 0) return null;
    const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / det;
    return { x: p1.x + t * d1x, y: p1.y + t * d1y };
  }

  /** SegmentsCross: the crossing point of two segments, or null. */
  function segmentsCross(p1, p2, p3, p4) {
    const m = lineMeet(p1, p2, p3, p4);
    if (!m || Number.isNaN(m.x)) return null;
    return insideSegment(m, p1, p2) && insideSegment(m, p3, p4) ? m : null;
  }

  const shares = (a, b, c, d) => a === c || a === d || b === c || b === d;

  /** Crosses(a, b): the first drawn diagonal that the segment a-b crosses. */
  function crosses(state, a, b, upTo) {
    const end = upTo === undefined ? state.drawn.length : upTo;
    for (let k = 0; k < end; k++) {
      const [x, y] = state.drawn[k];
      if (shares(a, b, x, y)) continue;
      const m = segmentsCross(state.pts[x], state.pts[y], state.pts[a], state.pts[b]);
      if (m) return m;
    }
    return null;
  }

  /** java.awt.Polygon.contains(x, y) for the corners rounded to integers. */
  function polygonContains(pts, x, y) {
    const n = pts.length;
    const px = pts.map((p) => Math.round(p.x));
    const py = pts.map((p) => Math.round(p.y));
    let hits = 0;
    let lastx = px[n - 1], lasty = py[n - 1];
    for (let i = 0; i < n; i++) {
      const curx = px[i], cury = py[i];
      if (cury === lasty) { lastx = curx; lasty = cury; continue; }
      let leftx;
      if (curx < lastx) {
        if (x >= lastx) { lastx = curx; lasty = cury; continue; }
        leftx = curx;
      } else {
        if (x >= curx) { lastx = curx; lasty = cury; continue; }
        leftx = lastx;
      }
      let t1, t2;
      if (cury < lasty) {
        if (y < cury || y >= lasty) { lastx = curx; lasty = cury; continue; }
        if (x < leftx) { hits++; lastx = curx; lasty = cury; continue; }
        t1 = x - curx;
        t2 = y - cury;
      } else {
        if (y < lasty || y >= cury) { lastx = curx; lasty = cury; continue; }
        if (x < leftx) { hits++; lastx = curx; lasty = cury; continue; }
        t1 = x - lastx;
        t2 = y - lasty;
      }
      if (t1 < (t2 / (lasty - cury)) * (lastx - curx)) hits++;
      lastx = curx;
      lasty = cury;
    }
    return (hits & 1) !== 0;
  }

  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** DiagonalIsInside(a, b): is the midpoint of a-b inside the polygon? */
  function diagonalIsInside(state, a, b) {
    const m = midpoint(state.pts[a], state.pts[b]);
    return polygonContains(state.pts, m.x, m.y);
  }

  /** IsNext: are a and b neighbouring corners? */
  function isNext(state, a, b) {
    const d = Math.abs(b - a);
    return d === 1 || d === state.n - 1;
  }

  /**
   * FullTest: every check the applet makes after a corner has moved.
   * Returns { ok, alarm, bad, message }: `alarm` is where something crosses,
   * `bad` the index of a drawn diagonal that is outside, `message` the words.
   */
  function fullTest(state) {
    const { n, pts, drawn } = state;
    // DiagonalsCross
    for (let i = 0; i < drawn.length; i++) {
      for (let j = i + 1; j < drawn.length; j++) {
        if (shares(drawn[i][0], drawn[i][1], drawn[j][0], drawn[j][1])) continue;
        const m = segmentsCross(pts[drawn[i][0]], pts[drawn[i][1]], pts[drawn[j][0]], pts[drawn[j][1]]);
        if (m) return { ok: false, alarm: m, bad: -1, message: MESSAGES[1] };
      }
    }
    // SidesCross
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      for (let j = i + 2; j < n; j++) {
        const j2 = (j + 1) % n;
        if (j2 === i || j2 === i2) continue;
        const m = segmentsCross(pts[i], pts[i2], pts[j], pts[j2]);
        if (m) return { ok: false, alarm: m, bad: -1, message: MESSAGES[4] };
      }
    }
    // SidesCrossDiagonals
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      for (let k = 0; k < drawn.length; k++) {
        if (shares(i, i2, drawn[k][0], drawn[k][1])) continue;
        const m = segmentsCross(pts[i], pts[i2], pts[drawn[k][0]], pts[drawn[k][1]]);
        if (m) return { ok: false, alarm: m, bad: -1, message: MESSAGES[2] };
      }
    }
    // DiagonalsAreInside
    for (let k = 0; k < drawn.length; k++) {
      const m = midpoint(pts[drawn[k][0]], pts[drawn[k][1]]);
      if (!polygonContains(pts, m.x, m.y)) return { ok: false, alarm: null, bad: k, message: MESSAGES[5] };
    }
    return { ok: true, alarm: null, bad: -1, message: null };
  }

  /* --------------------------------------------------------------- drawing */

  /** Is every diagonal that a triangulation needs drawn? */
  function finished(state) {
    return state.drawn.length >= state.n - 3;
  }

  /**
   * The player drags from corner a to corner b. Returns
   * { state, message, alarm }: state is null when the diagonal is refused.
   */
  function addDiagonal(state, a, b) {
    if (finished(state)) return { state: null, message: MESSAGES[3], alarm: null };
    if (a === b) return { state: null, message: MESSAGES[0], alarm: null };
    const m = crosses(state, a, b);
    if (m) return { state: null, message: MESSAGES[1], alarm: m };
    if (isNext(state, a, b)) return { state: null, message: MESSAGES[2], alarm: null };
    if (!diagonalIsInside(state, a, b)) return { state: null, message: MESSAGES[5], alarm: null };
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (state.drawn.some((d) => d[0] === lo && d[1] === hi)) {
      return { state: null, message: REPEATED, alarm: null };
    }
    return {
      state: { n: state.n, pts: state.pts, drawn: state.drawn.concat([[lo, hi]]) },
      message: null,
      alarm: null,
    };
  }

  /** Pop diagonal: take back the last one, or null if none is drawn. */
  function pop(state) {
    if (!state.drawn.length) return null;
    return { n: state.n, pts: state.pts, drawn: state.drawn.slice(0, -1) };
  }

  /** The corner nearest (Manhattan distance) to a point; the first on a tie. */
  function findNearest(state, x, y) {
    let best = -1;
    let bestD = 10000;
    for (let i = 0; i < state.n; i++) {
      const d = Math.trunc(Math.abs(state.pts[i].x - x)) + Math.trunc(Math.abs(state.pts[i].y - y));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /* --------------------------------------------------------- triangulation */

  /**
   * The triangulation the drawn diagonals make, or null while it is not
   * complete or not valid. Returns
   *   triangles: [[a, b, c], ...]   corners in increasing order, in Populate order
   *   colors:    corner -> 0, 1 or 2, so that every triangle has all three
   *   dual:      [[i, j], ...]      triangles i < j sharing a diagonal
   *   degree:    triangle -> number of neighbours
   *   ears:      [{ tri, tip }, ...] the leaves, with the corner of the ear
   */
  function triangulate(state) {
    if (!finished(state) || !fullTest(state).ok) return null;
    const n = state.n;
    // Sides[i]: the edges at corner i, keyed by the other end, shared objects.
    const sides = Array.from({ length: n }, () => new Map());
    const link = (a, b) => {
      const e = [Math.min(a, b), Math.max(a, b)];
      sides[a].set(b, e);
      sides[b].set(a, e);
    };
    for (let i = 0; i < n; i++) link(i, (i + 1) % n);
    for (const [a, b] of state.drawn) link(a, b);

    const colors = new Array(n).fill(-1);
    colors[0] = 0;
    colors[1] = 1;
    const triangles = [];

    function populate(a, b) {
      const e1 = sides[a].get(b);
      if (!e1) return;
      sides[a].delete(b);
      const e2 = sides[b].get(a);
      if (!e2) return;
      sides[b].delete(a);
      if (e1 !== e2) return;
      let c = -1;
      let found = false;
      for (const ea of sides[a].values()) {
        for (const eb of sides[b].values()) {
          if (c !== -1) break;
          if (ea[1] === eb[1] || ea[1] === eb[0]) c = ea[1];
          else if (ea[0] === eb[1] || ea[0] === eb[0]) c = ea[0];
          if (c !== -1) {
            triangles.push([a, b, c].sort((x, y) => x - y));
            colors[c] = 3 - colors[a] - colors[b];
            found = true;
          }
        }
        if (c !== -1) break;
      }
      if (!found) return;
      populate(a, c);
      populate(b, c);
    }
    populate(0, 1);

    const edgeKey = (a, b) => a + "," + b;
    const owners = new Map();
    triangles.forEach((t, i) => {
      for (const k of [edgeKey(t[0], t[1]), edgeKey(t[0], t[2]), edgeKey(t[1], t[2])]) {
        if (!owners.has(k)) owners.set(k, []);
        owners.get(k).push(i);
      }
    });
    const dual = [];
    for (const list of owners.values()) if (list.length === 2) dual.push([list[0], list[1]].sort((x, y) => x - y));
    dual.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const degree = new Array(triangles.length).fill(0);
    for (const [i, j] of dual) { degree[i]++; degree[j]++; }

    const ears = [];
    triangles.forEach((t, i) => {
      if (degree[i] > 1) return;
      const tip = t.find((v) => {
        const others = t.filter((u) => u !== v);
        return others.every((u) => isNext(state, v, u));
      });
      ears.push({ tri: i, tip: tip === undefined ? -1 : tip });
    });
    return { triangles, colors, dual, degree, ears };
  }

  return {
    MIN_N, MAX_N, START_N, WIDTH, HEIGHT, MESSAGES, REPEATED,
    makeDots, clampN, start, reset, withPoint,
    segmentsCross, crosses, polygonContains, diagonalIsInside, isNext, fullTest,
    finished, addDiagonal, pop, findNearest, triangulate,
  };
})();
