"use strict";

/*
 * Parallel Chords in Ellipse — the geometry of Alexander Bogomolny's Java
 * applet ParallelChordsInEllipse (cut-the-knot.org/Curriculum/Geometry/
 * ParallelChordsInEllipse.shtml; the live page still embeds the applet).
 *
 * The applet shows an ellipse inside a rectangle whose four corners can be
 * dragged, and two parallel blue lines across it. Each line cuts the ellipse
 * in two points (A,B and C,D); the midpoints M,N of those chords lie on a
 * line through the ellipse's centre O. A second pair of parallel chords in
 * another direction gives a second midline, and the two midlines meet at O.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data so the page and the tutor can share them.
 * The construction follows the bytecode closely, including its quirks:
 * the ellipse centre is fixed when a rectangle corner is dragged (only the
 * half-axes change), a corner drag is refused within 10 px of the centre,
 * dragging one blue line gives the other line exactly the same direction
 * vector and then squeezes it back inside the canvas, chord ends come from
 * CTKEllipse.Intersect's 1000-pixel circle transform, and a midline closer
 * than 2 px to the other one leaves the previous red line on screen.
 */

const ParallelChordsInEllipseCore = (() => {
  // The page embeds the applet with WIDTH=560 HEIGHT=500. getParameterInfo
  // mentions 400 by 300 as an alternative; those are only suggested values.
  const WIDTH = 560;
  const HEIGHT = 500;
  const SQUEEZE_PAD = 5;       // MoveableLineAdvanced.SqueezeIn
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect
  const MIDLINE_MIN = 2;       // Compute(): Dist(M[0], M[1]) > 2
  const CENTRE_GUARD = 10;     // PointIsGood
  const CIRCLE_R = 1000;       // CTKEllipse.Intersect

  const CORNERS = ["V0", "V1", "V2", "V3"];
  const LINE_HANDLES = ["P1", "P2", "M1", "Q1", "Q2", "M2"];
  const HANDLES = [...CORNERS, ...LINE_HANDLES];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const clampPoint = (p) => finite(p)
    ? { x: clamp(p.x, 0, WIDTH), y: clamp(p.y, 0, HEIGHT) }
    : null;

  /** GeoSDoub.Intersect(a,b,c,d): NaN when the determinant is under 1. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < PARALLEL_EPS) return { x: NaN, y: NaN };
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise. */
  function orientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Intersect(DoubLine,DoubCircle), with the applet's 1-px cutoff. */
  function lineCircle(p, q, radius) {
    if (Math.abs(p.y - q.y) > PARALLEL_EPS) {
      const m = (p.x - q.x) / (p.y - q.y);
      const b = q.x - m * q.y;
      if (!Number.isFinite(m) || !Number.isFinite(b)) return null;
      const aa = m * m + 1;
      const bb = m * b;
      const cc = b * b - radius * radius;
      const disc = bb * bb - aa * cc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const y1 = (-bb + root) / aa, y2 = (-bb - root) / aa;
      return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
    }
    if (Math.abs(p.x - q.x) > PARALLEL_EPS) {
      const m = (p.y - q.y) / (p.x - q.x);
      const b = q.y - m * q.x;
      if (!Number.isFinite(m) || !Number.isFinite(b)) return null;
      const aa = m * m + 1;
      const bb = m * b;
      const cc = b * b - radius * radius;
      const disc = bb * bb - aa * cc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const x1 = (-bb + root) / aa, x2 = (-bb - root) / aa;
      return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
    }
    return null;
  }

  /** GetLineCoefs(P1,P2): (y2-y1)x - (x2-x1)y + (x1*y2-y1*x2). */
  function lineCoefs(p1, p2) {
    const a = p2.y - p1.y;
    const b = p2.x - p1.x;
    return [a, -b, -p1.x * a + p1.y * b];
  }

  /**
   * CTKEllipse.Intersect(a,b,c): scale the ellipse to a radius-1000 circle,
   * cut that circle, then scale the two points back to board coordinates.
   * Returning null is the applet's answer when the line misses the ellipse.
   */
  function ellipseIntersect(line, ellipse) {
    const g = line[0] * ellipse.center.x + line[1] * ellipse.center.y + line[2];
    const alpha = line[0] * ellipse.a;
    const beta = line[1] * ellipse.b;
    // alpha === 0 is the applet's 0/0 divide-by-zero for a vertical chord;
    // beta === 0 is fine (its intercept goes to infinity and the x-cut works).
    if (!Number.isFinite(alpha) || alpha === 0) return null;
    const p = { x: 0, y: (-g / beta) * CIRCLE_R };
    const q = { x: (-g / alpha) * CIRCLE_R, y: 0 };
    const hits = lineCircle(p, q, CIRCLE_R);
    if (!hits) return null;
    return hits.map((h) => ({
      x: ellipse.center.x + (h.x * ellipse.a) / CIRCLE_R,
      y: ellipse.center.y + (h.y * ellipse.b) / CIRCLE_R,
    }));
  }

  /**
   * MoveableLineAdvanced.SqueezeIn: cut the line where it crosses the four
   * sides of the canvas, choosing crossings that actually lie on that side.
   */
  function squeezeLine(p, q, width, height) {
    const x0 = 0, y0 = 0, x1 = width, y1 = height;
    const out = [];
    const addHit = (hit, ok) => {
      if (out.length < 2 && finite(hit) && ok(hit)) out.push(hit);
    };
    if (Math.abs(q.x - p.x) < 0.1) {
      // The vertical special case uses P2's x, not P1's.
      return [{ x: q.x, y: y0 - SQUEEZE_PAD }, { x: q.x, y: y1 + SQUEEZE_PAD }];
    }
    addHit(intersect(p, q, { x: x0, y: y0 }, { x: x1, y: y0 }),
      (h) => h.x >= x0 && h.x <= x1);
    addHit(intersect(p, q, { x: x1, y: y0 }, { x: x1, y: y1 }),
      (h) => h.y >= y0 && h.y <= y1);
    addHit(intersect(p, q, { x: x1, y: y1 }, { x: x0, y: y1 }),
      (h) => h.x >= x0 && h.x <= x1);
    addHit(intersect(p, q, { x: x0, y: y1 }, { x: x0, y: y0 }),
      (h) => h.y >= y0 && h.y <= y1);
    for (let i = out.length; i < 2; i++) out.push({ x: x0 + i * width, y: y0 + i * height });
    const mid = { x: x0 + width / 2, y: y0 + height / 2 };
    if (orientation(p, q, mid) !== orientation(out[0], out[1], mid)) out.reverse();
    return out;
  }

  /** Perpendicular distance from p to the infinite line ab, in board units. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  function ellipseFromCorners(V) {
    return {
      center: midpoint(V[0], V[2]),
      a: (V[1].x - V[0].x) / 2,
      b: (V[1].y - V[2].y) / 2,
    };
  }

  /** MaintainRect: one corner dragged, the other three mirror about O. */
  function maintainRect(V, which, point, center) {
    const out = V.map(copy);
    const dx = center.x - point.x;
    const dy = center.y - point.y;
    out[which] = copy(point);
    if (which === 0) {
      out[1] = { x: center.x + dx, y: center.y - dy };
      out[2] = { x: center.x + dx, y: center.y + dy };
      out[3] = { x: center.x - dx, y: center.y + dy };
    } else if (which === 1) {
      out[0] = { x: center.x + dx, y: center.y - dy };
      out[2] = { x: center.x - dx, y: center.y + dy };
      out[3] = { x: center.x + dx, y: center.y + dy };
    } else if (which === 2) {
      out[0] = { x: center.x + dx, y: center.y + dy };
      out[1] = { x: center.x - dx, y: center.y + dy };
      out[3] = { x: center.x + dx, y: center.y - dy };
    } else {
      out[0] = { x: center.x - dx, y: center.y + dy };
      out[1] = { x: center.x + dx, y: center.y + dy };
      out[2] = { x: center.x + dx, y: center.y - dy };
    }
    return out;
  }

  /**
   * The whole picture: ellipse, the two chords, their midpoints and the red
   * midline. `previous` is the last midline, because Compute() leaves the old
   * one on screen when two midpoints come within 2 px of each other.
   */
  function geometry(state, previous) {
    const ellipse = { center: copy(state.center), a: state.a, b: state.b };
    const A = ellipseIntersect(lineCoefs(state.L1.p1, state.L1.p2), ellipse);
    const B = ellipseIntersect(lineCoefs(state.L2.p1, state.L2.p2), ellipse);
    const M = [A ? midpoint(A[0], A[1]) : null, B ? midpoint(B[0], B[1]) : null];
    let fresh = null;
    if (M[0] && M[1] && dist(M[0], M[1]) > MIDLINE_MIN) fresh = { a: M[0], b: M[1] };
    // Java's `if (M[0] != null && M[1] != null) { if (d > 2) Midline = ...; }`
    // falls through without clearing Midline when d <= 2.
    const midline = fresh || (M[0] && M[1] ? previous || null : null);
    return {
      ellipse, A, B, M, midline, freshMidline: fresh,
      L1: { p1: copy(state.L1.p1), p2: copy(state.L1.p2) },
      L2: { p1: copy(state.L2.p1), p2: copy(state.L2.p2) },
      V: state.V.map(copy),
    };
  }

  /** The position a new illustration starts from. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const cx = finite(o.center) ? o.center.x : width / 2;
    const cy = finite(o.center) ? o.center.y : height / 2;
    const a = Number.isFinite(o.a) ? o.a : Math.trunc(width / 3);   // Java int / 3
    const b = Number.isFinite(o.b) ? o.b : Math.trunc(height / 3);
    const V = [
      { x: cx - a, y: cy + b }, { x: cx + a, y: cy + b },
      { x: cx + a, y: cy - b }, { x: cx - a, y: cy - b },
    ];
    const first = squeezeLine(o.L1 ? copy(o.L1.p1) : { x: 10, y: 20 },
      o.L1 ? copy(o.L1.p2) : { x: 200, y: 100 }, width, height);
    const second = squeezeLine(o.L2 ? copy(o.L2.p1) : { x: 10, y: 70 },
      o.L2 ? copy(o.L2.p2) : { x: 200, y: 150 }, width, height);
    const s = {
      center: { x: cx, y: cy }, a, b, V,
      L1: { p1: first[0], p2: first[1] },
      L2: { p1: second[0], p2: second[1] },
      showNames: o.showNames !== false,
      moves: 0,
      lastMidline: null,
    };
    s.lastMidline = geometry(s, null).midline;
    return s;
  }

  /** The moves the illustration accepts: ten handles, a toggle and reset. */
  function legalMoves(state) {
    return [
      ...CORNERS.map((name) => ({ type: "corner", name, point: state.V[CORNERS.indexOf(name)] })),
      ...LINE_HANDLES.map((name) => ({ type: "line", name, point: { x: state.center.x, y: state.center.y } })),
      { type: "showNames", value: !state.showNames },
      { type: "reset" },
    ];
  }

  /** Handle spot for a blue-line handle, used by the page's SVG handles. */
  function handlePoint(state, name) {
    if (CORNERS.includes(name)) return state.V[CORNERS.indexOf(name)];
    if (name === "P1") return state.L1.p1;
    if (name === "P2") return state.L1.p2;
    if (name === "Q1") return state.L2.p1;
    if (name === "Q2") return state.L2.p2;
    if (name === "M1") return midpoint(state.L1.p1, state.L1.p2);
    if (name === "M2") return midpoint(state.L2.p1, state.L2.p2);
    return null;
  }

  /** Apply one move, returning a new position or null when it is not allowed. */
  function move(state, m) {
    if (!m) return null;
    const next = {
      center: copy(state.center), a: state.a, b: state.b,
      V: state.V.map(copy),
      L1: { p1: copy(state.L1.p1), p2: copy(state.L1.p2) },
      L2: { p1: copy(state.L2.p1), p2: copy(state.L2.p2) },
      showNames: state.showNames, moves: state.moves + 1, lastMidline: null,
    };
    if (m.type === "reset") {
      const fresh = start({ showNames: state.showNames });
      fresh.moves = state.moves + 1;
      return fresh;
    }
    if (m.type === "showNames") {
      next.showNames = typeof m.value === "boolean" ? m.value : !state.showNames;
    } else if (m.type === "corner") {
      const i = CORNERS.indexOf(m.name);
      if (i < 0 || !finite(m.point)) return null;
      // PointIsGood refuses a corner drag whose mouse point is near O.
      if (Math.abs(m.point.x - state.center.x) <= CENTRE_GUARD &&
          Math.abs(m.point.y - state.center.y) <= CENTRE_GUARD) return null;
      next.V = maintainRect(state.V, i, copy(m.point), state.center);
      const e = ellipseFromCorners(next.V);
      next.a = e.a;
      next.b = e.b;
    } else if (m.type === "line") {
      if (!LINE_HANDLES.includes(m.name) || !finite(m.point)) return null;
      const first = m.name.startsWith("P") || m.name === "M1";
      const key = first ? "L1" : "L2";
      const other = first ? "L2" : "L1";
      const p = copy(m.point);
      if (m.name === "P1" || m.name === "Q1") {
        next[key].p1 = p;
      } else if (m.name === "P2" || m.name === "Q2") {
        next[key].p2 = p;
      } else {
        const delta = sub(p, midpoint(state[key].p1, state[key].p2));
        next[key].p1 = add(state[key].p1, delta);
        next[key].p2 = add(state[key].p2, delta);
      }
      // KeepLinesParallel copies the dragged line's direction vector into
      // the other line, then squeezes that other line into the canvas.
      const direction = sub(next[key].p2, next[key].p1);
      next[other].p2 = add(next[other].p1, direction);
      const squeezed = squeezeLine(next[other].p1, next[other].p2, WIDTH, HEIGHT);
      next[other].p1 = squeezed[0];
      next[other].p2 = squeezed[1];
    } else {
      return null;
    }
    next.lastMidline = geometry(next, state.lastMidline).midline;
    return next;
  }

  /** Nothing to win: the picture counts as explored after the first change. */
  function result(state) {
    return state.moves > 0 ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, SQUEEZE_PAD, PARALLEL_EPS, MIDLINE_MIN, CENTRE_GUARD,
    CIRCLE_R, CORNERS, LINE_HANDLES, HANDLES,
    start, move, legalMoves, result, geometry, handlePoint,
    lineCoefs, ellipseIntersect, squeezeLine, intersect, lineCircle,
    distanceToLine, midpoint, dist, finite, clampPoint, copy,
  };
})();
