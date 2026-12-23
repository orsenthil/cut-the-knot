"use strict";

/*
 * Pappus Dual — the geometry behind Alexander Bogomolny's Java applet
 * PappusDual (cut-the-knot.org/Curriculum/Geometry/PappusDual.shtml; the page
 * still embeds the applet).
 *
 * The applet starts from a 3 by 3 grid of draggable points. In Canvas.init()
 * the three x positions are W/5, 2W/5 and 4W/5, and the three y positions are
 * H-H/5-20, H-2H/5 and H-4H/5. The point in column i and row j is called
 * Names[3*i+j]: A B C on the bottom row, D E F in the middle, G H I on top.
 * Dragging one point sets the x of its whole column and the y of its whole
 * row (mouseDragged copies coordinates through Other[][] = [[1,2],[0,2],
 * [0,1]]), so the picture stays a grid of three upright and three sideways
 * lines. Six joins are always drawn: three red (m_Line2[0]) and three blue
 * (m_Line2[1]), each triple meeting in one point.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data (three x's, three y's, a name view), so
 * the page and the tutor can share them.
 */

const PappusDualCore = (() => {
  // The applet's getParameterInfo says 400 by 300 will do; Canvas.init uses
  // size.width/5 and size.height/5 for its starting grid.
  const WIDTH = 400;
  const HEIGHT = 300;
  const EDGE = 2;               // keeps a handle fully inside the viewBox
  const PARALLEL_EPS = 1e-12;   // Geom.lineIntersection's parallel test
  const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
  const MODES = ["points", "lines"];
  const GROUPS = ["red", "blue"];

  /** Point Names[3*i+j] sits in column i, row j. */
  const GRID = NAMES.map((name, k) => ({ name: name, col: Math.floor(k / 3), row: k % 3 }));
  const BY_NAME = {};
  for (const g of GRID) BY_NAME[g.name] = g;

  /*
   * Canvas.init() builds m_Line2 in this order. The names use the page's
   * notation: an uppercase letter is an upright line, a lowercase letter a
   * sideways one, and Xy is their crossing. The first triple is red, the
   * second blue in Draw().
   */
  const JOINS = [
    { group: "red", name: "Ac·Cb", row: 2, col: 0, otherRow: 1, otherCol: 2 },
    { group: "red", name: "Aa·Bb", row: 0, col: 0, otherRow: 1, otherCol: 1 },
    { group: "red", name: "Bc·Ca", row: 2, col: 1, otherRow: 0, otherCol: 2 },
    { group: "blue", name: "Ab·Bc", row: 1, col: 0, otherRow: 2, otherCol: 1 },
    { group: "blue", name: "Aa·Cc", row: 0, col: 0, otherRow: 2, otherCol: 2 },
    { group: "blue", name: "Ba·Cb", row: 0, col: 1, otherRow: 1, otherCol: 2 },
  ];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => finite(p)
    ? { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) }
    : null;

  /** Starting x's and y's, straight from Canvas.init() at 400 by 300. */
  function start(options) {
    const o = options || {};
    const dx = WIDTH / 5, dy = HEIGHT / 5;
    const xs = [dx + dx * 0, dx + dx * 1, dx + dx * 3];
    const ys = [
      HEIGHT - dy - dy * 0 - 20,
      HEIGHT - dy - dy * 1,
      HEIGHT - dy - dy * 3,
    ];
    if (Array.isArray(o.xs) && o.xs.length === 3) {
      for (let k = 0; k < 3; k++) if (Number.isFinite(o.xs[k])) xs[k] = clamp(o.xs[k], EDGE, WIDTH - EDGE);
    }
    if (Array.isArray(o.ys) && o.ys.length === 3) {
      for (let k = 0; k < 3; k++) if (Number.isFinite(o.ys[k])) ys[k] = clamp(o.ys[k], EDGE, HEIGHT - EDGE);
    }
    return {
      xs: xs,
      ys: ys,
      mode: MODES.includes(o.mode) ? o.mode : MODES[0],
      moves: 0,
      explored: false,
    };
  }

  /** The nine crossings of the upright and sideways grid lines. */
  function points(s) {
    return GRID.map((g) => ({
      name: g.name, row: g.row, col: g.col,
      x: s.xs[g.col], y: s.ys[g.row],
    }));
  }

  /** m_Line2[0] (red) and m_Line2[1] (blue), in the applet's drawing order. */
  function joins(s) {
    return JOINS.map((j) => ({
      group: j.group,
      name: j.name,
      a: { x: s.xs[j.col], y: s.ys[j.row] },
      b: { x: s.xs[j.otherCol], y: s.ys[j.otherRow] },
    }));
  }

  /** The three upright and three sideways lines, as the pairs Draw() uses. */
  function gridLines(s) {
    const upright = [0, 1, 2].map((col) => ({
      a: { x: s.xs[col], y: s.ys[0] }, b: { x: s.xs[col], y: s.ys[2] },
    }));
    const sideways = [0, 1, 2].map((row) => ({
      a: { x: s.xs[0], y: s.ys[row] }, b: { x: s.xs[2], y: s.ys[row] },
    }));
    return { upright: upright, sideways: sideways };
  }

  /** Intersection of two infinite lines, or null when they are parallel. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < PARALLEL_EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** Where a triple of joins meets, and how far its three pairwise meets are. */
  function meet(s, group) {
    const lines = joins(s).filter((l) => l.group === group);
    if (lines.length !== 3) return null;
    const p01 = intersect(lines[0].a, lines[0].b, lines[1].a, lines[1].b);
    const p02 = intersect(lines[0].a, lines[0].b, lines[2].a, lines[2].b);
    const p12 = intersect(lines[1].a, lines[1].b, lines[2].a, lines[2].b);
    if (!p01 || !p02 || !p12) return null;
    const residual = Math.max(
      Math.hypot(p01.x - p02.x, p01.y - p02.y),
      Math.hypot(p01.x - p12.x, p01.y - p12.y),
      Math.hypot(p02.x - p12.x, p02.y - p12.y));
    return { point: p01, residual: residual };
  }

  /** Everything the page needs to draw, in board units. */
  function compute(s) {
    return {
      points: points(s),
      gridLines: gridLines(s),
      joins: joins(s),
      meets: { red: meet(s, "red"), blue: meet(s, "blue") },
    };
  }

  /** Moves a player can make: nine handles, two name views, a new grid. */
  function legalMoves(state) {
    return [
      ...GRID.map((g) => ({
        type: "point", name: g.name,
        point: { x: state.xs[g.col], y: state.ys[g.row] },
      })),
      ...MODES.map((mode) => ({ type: "mode", mode: mode })),
      { type: "reset" },
    ];
  }

  /**
   * Apply one move. A point drag sets one x and one y, and every point on
   * that column or row follows, exactly as mouseDragged does in the applet.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      const g = BY_NAME[m.name];
      const p = clampPoint(m.point);
      if (!g || !p) return null;
      next = { ...state, xs: state.xs.slice(), ys: state.ys.slice() };
      next.xs[g.col] = p.x;
      next.ys[g.row] = p.y;
    } else if (m.type === "mode") {
      if (!MODES.includes(m.mode)) return null;
      next = { ...state, mode: m.mode };
    } else if (m.type === "reset") {
      next = { ...start(), mode: state.mode };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing is won or lost: the picture counts as explored after a change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, PARALLEL_EPS, NAMES, MODES, GROUPS, GRID, BY_NAME, JOINS,
    start, points, joins, gridLines, intersect, meet, compute,
    legalMoves, move, result, clampPoint, finite, clamp,
  };
})();
