"use strict";

/*
 * Two Parallels in a Triangle — the geometry of Alexander Bogomolny's Java
 * applet ParallelsInTriangle (cut-the-knot.org/Curriculum/Geometry/
 * ParallelsInTriangle.shtml). The live page still embeds the applet twice,
 * at 500 x 400, with Show=0 and Show=1.
 *
 * Four draggable points: A, B, C and X on the (infinite) line BC. The line
 * through X parallel to AB meets AC at V; the line through X parallel to AC
 * meets AB at W; D = BV n XW and E = CW n XV. The applet then draws DE,
 * which is parallel to BC, and the third intersection line P,Q (shown when
 * the "statement" checkbox is on). The page claims
 *      1 / DE = 1 / BX + 1 / CX
 * which is true exactly when X lies on the segment BC.
 *
 * This file follows ParallelsInTriangleCanvas: init() for the opening points,
 * RestrictToLine/UpgradePoints for dragging, Compute() for the six
 * intersections and its degenerate guards, Statement()/Draw() for what is
 * drawn, and the panel's two checkboxes ("names" and "statement"). Two
 * harmless leftovers are kept: init() calculates three unused local numbers,
 * and Compute()'s collinearity guard only compares y coordinates.
 *
 * No document, no window, no storage: one global, plain-data positions.
 */

const ParallelsInTriangleCore = (() => {
  // The live page uses WIDTH=500 HEIGHT=400. The Java canvas computed its
  // starting points from its actual pixel size with integer division.
  const WIDTH = 500;
  const HEIGHT = 400;
  const EDGE = 6;              // keep handles a fingertip from the SVG edge
  const RAY = 100;             // GeoSDoub.GetParallelTo: p + 100*(q-r)
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect: |det| < 1 gives NaN
  const MIN_DIST = 1;          // Compute(): six strict "distance >= 1" guards
  const HANDLES = ["A", "B", "C", "X"];
  const OPTIONS = ["names", "statement"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  // java.lang.Math.round(NaN) is 0; JS Math.round(NaN) is NaN.
  const javaRound = (v) => (Number.isFinite(v) ? Math.round(v) : 0);

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** Canvas.init(): integer-division coordinates, A only 30 units from the top. */
  function startingPoints() {
    const B = { x: Math.trunc(WIDTH / 5), y: Math.trunc((HEIGHT * 5) / 6) };
    const C = { x: Math.trunc((WIDTH * 4) / 5), y: B.y };
    const A = { x: 0.3 * B.x + 0.7 * C.x, y: 30 };
    const X = { x: Math.trunc((WIDTH * 2) / 3), y: B.y };
    return { A, B, C, X };
  }

  /** GeoSDoub.GetParallelTo(p, q, r) = p + 100*(q-r). */
  function parallelThrough(p, q, r) {
    return { x: p.x + RAY * (q.x - r.x), y: p.y + RAY * (q.y - r.y) };
  }

  /** GeoSDoub.Intersect, including its pixel-scale |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** Canvas.IsOnLine(): a y-only test, kept as the applet has it. */
  function isOnLine(a, b, c) {
    return Math.abs(a.y - b.y) + Math.abs(a.y - c.y) < MIN_DIST;
  }

  /** Canvas.Compute()'s six guards. A failed guard leaves the old picture. */
  function guardsPass(s) {
    return dist(s.B, s.X) >= MIN_DIST &&
      dist(s.C, s.X) >= MIN_DIST &&
      dist(s.B, s.C) >= MIN_DIST &&
      dist(s.A, s.B) >= MIN_DIST &&
      dist(s.A, s.C) >= MIN_DIST &&
      !isOnLine(s.A, s.B, s.C);
  }

  /** SetCenter(): the label helper's centre averages A, D, B and C, not just ABC. */
  function center(s) {
    return {
      x: javaRound((s.A.x + s.D.x + s.B.x + s.C.x) / 4),
      y: javaRound((s.A.y + s.D.y + s.B.y + s.C.y) / 4),
    };
  }

  /** Canvas.Compute(): V, W, D, E, P, Q and the third line, in bytecode order. */
  function derive(s) {
    if (!guardsPass(s)) return s; // the applet returns early, keeping old values
    const alongAB = parallelThrough(s.X, s.A, s.B);
    const V = intersect(s.X, alongAB, s.A, s.C);
    const alongAC = parallelThrough(s.X, s.A, s.C);
    const W = intersect(s.X, alongAC, s.A, s.B);
    const D = intersect(s.B, V, s.X, W);
    const E = intersect(s.C, W, s.X, V);
    const P = intersect(D, E, s.A, s.B);
    const Q = intersect(D, E, s.A, s.C);
    const next = { ...s, V, W, D, E, P, Q, valid: true };
    next.T = center(next);
    next.lengths = {
      BX: dist(s.B, s.X), CX: dist(s.C, s.X), BC: dist(s.B, s.C), DE: dist(D, E),
    };
    return next;
  }

  /** Recompute from the four handles after a drag; derived points stay plain. */
  function withDerived(s) {
    return derive({ ...s });
  }

  /** The opening picture, with optional plain-data overrides for the test. */
  function start(options) {
    const o = options || {};
    const s = {
      ...startingPoints(),
      names: o.names !== false,      // the page's second copy uses Show=1
      statement: o.statement === true,
      moves: 0,
      explored: false,
      V: null, W: null, D: null, E: null, P: null, Q: null, T: null,
      valid: false,
      lengths: null,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    // UpgradePoints: B, C and X always share one y coordinate (BC is horizontal).
    if (finite(o.B)) {
      s.C = { ...s.C, y: s.B.y };
      s.X = { ...s.X, y: s.B.y };
    } else if (finite(o.C)) {
      s.B = { ...s.B, y: s.C.y };
      s.X = { ...s.X, y: s.C.y };
    } else if (finite(o.X)) {
      s.X = { ...s.X, y: s.B.y };
    }
    return withDerived(s);
  }

  /** Everything the page draws, ready for the UI; nothing here touches DOM. */
  function compute(s) {
    const shown = {};
    for (const name of ["V", "W", "D", "E", "P", "Q"]) shown[name] = s.valid && finite(s[name]);
    const bx = s.B.x, cx = s.C.x, xx = s.X.x;
    const onSegment = (xx - bx) * (xx - cx) <= 0;
    const L = s.lengths;
    const identity = !!(L && onSegment && Number.isFinite(L.DE) && L.DE > 0 &&
      Math.abs(1 / L.DE - 1 / L.BX - 1 / L.CX) < 1e-9);
    return {
      A: s.A, B: s.B, C: s.C, X: s.X,
      V: s.V, W: s.W, D: s.D, E: s.E, P: s.P, Q: s.Q, T: s.T,
      valid: s.valid, shown, onSegment, identity,
      lengths: L || { BX: NaN, CX: NaN, BC: NaN, DE: NaN },
      names: s.names, statement: s.statement,
    };
  }

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "option", name: "names", value: !state.names },
      { type: "option", name: "statement", value: !state.statement },
      { type: "reset" },
    ];
  }

  /** Apply a move: drag a handle, tick a checkbox or reset the diagram. */
  function move(state, m) {
    if (!state || !m) return null;
    let s;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      s = { ...state };
      if (m.name === "X") {
        // RestrictToLine(BC): only the position along BC is free.
        s.X = { x: p.x, y: s.B.y };
      } else if (m.name === "B") {
        s.B = p;
        s.C = { ...s.C, y: p.y };
        s.X = { ...s.X, y: p.y };
      } else if (m.name === "C") {
        s.C = p;
        s.B = { ...s.B, y: p.y };
        s.X = { ...s.X, y: p.y };
      } else {
        s.A = p;
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name)) return null;
      s = { ...state, [m.name]: !!m.value };
    } else if (m.type === "reset") {
      const fresh = start({ names: state.names, statement: state.statement });
      return { ...fresh, moves: (state.moves || 0) + 1, explored: true };
    } else {
      return null;
    }
    return { ...withDerived(s), moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no winner: the first change marks it explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  function describe(s) {
    const g = compute(s);
    if (!g.valid || !g.shown.D || !g.shown.E || !g.shown.V || !g.shown.W) {
      return "The points are too close together to draw the lines. Drag them apart.";
    }
    const f = (v) => (Number.isFinite(v) ? v.toFixed(1) : "?");
    if (!g.onSegment) {
      return "DE stays parallel to BC, but X is past B or C, so 1/DE = 1/BX + 1/CX is false there.";
    }
    return `DE is parallel to BC. BX = ${f(g.lengths.BX)}, CX = ${f(g.lengths.CX)}, ` +
      `DE = ${f(g.lengths.DE)}: 1/DE = 1/BX + 1/CX.`;
  }

  return {
    WIDTH, HEIGHT, EDGE, RAY, PARALLEL_EPS, MIN_DIST, HANDLES, OPTIONS,
    start, compute, legalMoves, move, result, describe,
    add, sub, mul, cross, dist, finite, javaRound, clampPoint,
    parallelThrough, intersect, isOnLine, guardsPass, center, derive, withDerived,
    startingPoints,
  };
})();
