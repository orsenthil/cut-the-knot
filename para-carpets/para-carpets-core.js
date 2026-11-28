"use strict";

/*
 * Para Carpets — the geometry of Alexander Bogomolny's Java applet
 * ParaCarpets (cut-the-knot.org/Outline/Geometry/ParaCarpets.shtml; the live
 * page still embeds CODE="ParaCarpets" in its <APPLET> tag).
 *
 * The applet draws a parallelogram ABCD with A,B on its lower row and C,D on
 * its upper row. Its four corner handles are Fix(2), so a drag changes only
 * their x coordinate; the y rows stay where init() put them. M is a point on
 * the diagonal BD: dragging it projects the pointer onto that line and
 * changes `coef`, the fraction of the way from B to D. Dragging a corner
 * keeps `coef` and rebuilds M as (1-coef)*B + coef*D, and also adjusts one
 * other corner's x so AB and DC stay equal. Compute() swaps the x of A/B and
 * C/D when A.x >= B.x, and projects A and C onto the diagonal to get E and F
 * (with GeoSDoub.NearestPoint's squared-distance < 0.1 short cut). Draw()
 * fills AMD and CMB blue and AMB and CMD red: those are the two carpets with
 * equal *total* area. The equal single triangles are the same-base pairs
 * AMB/CMB and AMD/CMD. When M leaves the segment BD (InsideTest dot product
 * > 0) all four fills are suppressed.
 *
 * This file is logic only: no document, no window, no storage, one global.
 * A position is plain board-unit data so a page or a tutor can share it.
 */

const ParaCarpetsCore = (() => {
  const WIDTH = 400;                 // applet getParameterInfo: "(400 will do)"
  const HEIGHT = 300;                // applet getParameterInfo: "(300 will do)"
  const HANDLES = ["A", "B", "C", "D", "M"];
  const OPTIONS = ["showNames", "showHint"];
  const NEAR = 0.1;                  // GeoSDoub.NearestPoint's len2 cut-off
  const EPS = 1e-9;                  // guard against the applet's /0 at B = D

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const along = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });

  /** GeoSDoub.NearestPoint(p,a,b): perpendicular foot on the whole line. */
  function nearest(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < NEAR) return { x: p.x, y: p.y };   // the applet's short cut
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** InsideTest.IsInside(p,a,b): dot(p-a, p-b) <= 0. */
  function inside(p, a, b) {
    return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
  }

  function triangleArea(a, b, c) {
    return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
  }

  /** Compute(): A/B and C/D exchange x when A.x >= B.x (the dcmpg branch). */
  function display(s) {
    const swap = s.A.x >= s.B.x;
    return {
      A: { x: swap ? s.B.x : s.A.x, y: s.A.y },
      B: { x: swap ? s.A.x : s.B.x, y: s.B.y },
      C: { x: swap ? s.D.x : s.C.x, y: s.C.y },
      D: { x: swap ? s.C.x : s.D.x, y: s.D.y },
    };
  }

  /** UpgradePoints' last branch: |M-B| / |B-D|, with B,D in display order. */
  function coefficient(s, m) {
    const d = display(s);
    const len = dist(d.B, d.D);
    if (len < EPS) return s.coef;                 // applet would produce NaN
    return dist(m, d.B) / len;
  }

  /** The whole construction at one position, in board units. */
  function compute(s) {
    const d = display(s);
    const E = nearest(s.A, s.B, s.D);
    const F = nearest(s.C, s.B, s.D);
    const m = { x: s.M.x, y: s.M.y };
    // The applet's two carpet colours. `pair` names the same-base pair that
    // this triangle belongs to; the two members of a pair have equal areas.
    const triangles = [
      { name: "AMB", color: "red", pair: "MB", points: [m, d.A, d.B] },
      { name: "CMD", color: "red", pair: "MD", points: [m, d.C, d.D] },
      { name: "AMD", color: "blue", pair: "MD", points: [m, d.A, d.D] },
      { name: "CMB", color: "blue", pair: "MB", points: [m, d.C, d.B] },
    ];
    return {
      ...d, M: m, E, F, coef: s.coef,
      inside: inside(m, d.B, d.D),
      triangles,
    };
  }

  /** The four triangle areas the page compares, in square board units. */
  function areas(s) {
    const g = compute(s);
    return {
      AMB: triangleArea(g.M, g.A, g.B),
      CMD: triangleArea(g.M, g.C, g.D),
      AMD: triangleArea(g.M, g.A, g.D),
      CMB: triangleArea(g.M, g.C, g.B),
    };
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : WIDTH;
    const h = Number.isFinite(o.height) ? o.height : HEIGHT;
    const u = w / 5, v = h / 5;
    const s = {
      width: w,
      height: h,
      A: { x: u, y: h - v },
      B: { x: 3 * u, y: h - v },
      C: { x: w - u, y: v },
      D: { x: w - u - (3 * u - u), y: v },
      coef: Number.isFinite(o.coef) ? o.coef : 0.6,
      showNames: !!o.showNames,
      showHint: !!o.showHint,
      explored: false,
      moves: 0,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) {
        s[name] = { x: clamp(o[name].x, 0, w), y: clamp(o[name].y, 0, h) };
      }
    }
    if (finite(o.M)) s.coef = coefficient(s, s.M);
    else s.M = along(s.B, s.D, 1 - s.coef);   // CreateMidPoint(1-coef)
    return s;
  }

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "option", name })),
      { type: "reset" },
    ];
  }

  /**
   * Apply one move. Corner drags are horizontal-only (Fix(2)); M's drag is
   * projected onto BD and resets `coef`. A refused move leaves the picture
   * untouched, as a click outside the applet's handles did.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = {
        x: clamp(m.point.x, 0, state.width),
        y: clamp(m.point.y, 0, state.height),
      };
      next = {};
      for (const name of HANDLES) next[name] = { ...state[name] };
      next.width = state.width;
      next.height = state.height;
      next.coef = state.coef;
      next.showNames = state.showNames;
      next.showHint = state.showHint;
      if (m.name === "M") {
        const dx = next.B.x - next.D.x, dy = next.B.y - next.D.y;
        const len2 = dx * dx + dy * dy;
        if (len2 < EPS) return null;
        const projected = len2 < NEAR ? p : nearest(p, next.B, next.D);
        next.M = projected;
        next.coef = coefficient(next, projected);
      } else {
        const q = { x: p.x, y: next[m.name].y };  // fixed row
        next[m.name] = q;
        if (m.name === "A" || m.name === "C") {
          next.D = { x: next.C.x - (next.B.x - next.A.x), y: next.D.y };
        } else {
          next.C = { x: next.D.x + (next.B.x - next.A.x), y: next.C.y };
        }
        next.M = along(next.B, next.D, 1 - next.coef);
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name)) return null;
      next = { ...state, [m.name]: !state[m.name] };
    } else if (m.type === "reset") {
      next = start({ width: state.width, height: state.height,
        showNames: state.showNames, showHint: state.showHint });
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win; the first change finishes it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, HANDLES, OPTIONS, NEAR, EPS,
    clamp, finite, dist, along, nearest, inside, triangleArea,
    display, coefficient, compute, areas, start, legalMoves, move, result,
  };
})();
