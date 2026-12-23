"use strict";

/*
 * Para From Tri — the geometry behind Alexander Bogomolny's Java applet
 * ParaFromTri (cut-the-knot.org/Curriculum/Geometry/ParaFromTri.shtml;
 * the live page still embeds the applet with WIDTH=600 HEIGHT=450).
 *
 * An arbitrary quadrilateral ABCD gets four equilateral triangles on its
 * sides: ABP and CDR with one orientation, BCQ and DAS with the other.
 * The applet stores only A, B, C and D as draggable points; the apexes
 * P, Q, R, S are reconstructed by GeoSDoub.Rotate every time a base point
 * (or the whole quadrilateral) moves. That reconstruction is the whole
 * "logic" here: P = rotate B about A by +60°, Q = rotate C about B by -60°,
 * R = rotate D about C by +60°, S = rotate A about D by -60°, with the
 * applet's own sign convention (screen y grows down).
 *
 * Faithful quirks: the apexes are not independently draggable in the
 * applet (its SetPoint marks them neither drawable nor draggable), and
 * clicking inside the quadrilateral drags all four corners at once
 * (a MoveablePoly is registered ahead of the four points). Neither the
 * applet nor the page offers a reset; the page here adds one that puts the
 * corners back without changing the two checkbox settings.
 *
 * This file touches no DOM, window or storage. It defines one global,
 * ParaFromTriCore, and every position is plain data so the page and the
 * tutor can share it.
 */

const ParaFromTriCore = (() => {
  // ParaFromTriCanvas.init(): the four literal angles, centre and radius.
  const WIDTH = 600;
  const HEIGHT = 420;             // 450 from the applet tag, less its South panel
  const ANGLES = [
    0.5235987755982988,           // π/6  = 30°
    2.0943951023931953,           // 2π/3 = 120°
    2.9670597283903604,           // 17π/18 = 170°
    5.235987755982989,            // 5π/3 = 300°
  ];
  const ALPHA = 1.0471975511965976; // π/3 = 60°
  const SIGNS = [1, -1, 1, -1];
  const BASE = ["A", "B", "C", "D"];
  const APEX = ["P", "Q", "R", "S"];
  const HANDLES = BASE;
  const OPTIONS = ["names", "para"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /**
   * GeoSDoub.Rotate(pivot, point, angle, sign), line for line from the
   * bytecode. sign = +1 is the ordinary rotation in coordinates whose y
   * axis points down the screen; sign = -1 reverses it.
   */
  function rotate(pivot, point, angle, sign) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const dx = point.x - pivot.x, dy = point.y - pivot.y;
    return {
      x: pivot.x + cs * dx - sign * sn * dy,
      y: pivot.y + sign * sn * dx + cs * dy,
    };
  }

  /** ParaFromTriCanvas.AdjustApexes(): the four equilateral apices. */
  function apexes(s) {
    return {
      P: rotate(s.A, s.B, ALPHA, 1),
      Q: rotate(s.B, s.C, ALPHA, -1),
      R: rotate(s.C, s.D, ALPHA, 1),
      S: rotate(s.D, s.A, ALPHA, -1),
    };
  }

  /** Corners at the applet's opening angles, centred in its canvas. */
  function openingCorners(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : WIDTH;
    const h = Number.isFinite(o.height) ? o.height : HEIGHT;
    const cx = w / 2, cy = h / 2;
    const r = Math.floor(Math.min(w, h) / 3); // Java integer division
    const corners = {};
    BASE.forEach((name, i) => {
      corners[name] = {
        x: cx + r * Math.cos(ANGLES[i]),
        y: cy + r * Math.sin(ANGLES[i]),
      };
    });
    return corners;
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const s = openingCorners(o);
    for (const name of BASE) {
      if (finite(o[name])) s[name] = copy(o[name]);
    }
    Object.assign(s, apexes(s));
    s.showNames = !!o.showNames;
    s.showPara = !!o.showPara;
    s.explored = false;
    s.moves = 0;
    return s;
  }

  /** The whole construction at one position, in board units. */
  function compute(s) {
    const apex = apexes(s);
    const triangles = [
      { name: "ABP", a: s.A, b: s.B, apex: apex.P, sign: 1 },
      { name: "BCQ", a: s.B, b: s.C, apex: apex.Q, sign: -1 },
      { name: "CDR", a: s.C, b: s.D, apex: apex.R, sign: 1 },
      { name: "DAS", a: s.D, b: s.A, apex: apex.S, sign: -1 },
    ];
    // ParaFromTriCanvas.Draw(): eight triangle sides, then (if checked)
    // the four sides of PQRS.
    const sides = [];
    triangles.forEach((t) => sides.push({ a: t.a, b: t.apex }, { a: t.b, b: t.apex }));
    const parallelogram = [
      { a: apex.P, b: apex.Q }, { a: apex.Q, b: apex.R },
      { a: apex.R, b: apex.S }, { a: apex.S, b: apex.P },
    ];
    return { corners: BASE.map((n) => s[n]), apex, triangles, sides, parallelogram };
  }

  /**
   * Independent measurements of the page's claims, not taken from the
   * applet's drawing code: a parallelogram needs P + R = Q + S; an
   * equilateral triangle needs three equal sides and a fixed orientation.
   */
  function residuals(s) {
    const apex = apexes(s);
    const centreError = Math.hypot(
      apex.P.x + apex.R.x - apex.Q.x - apex.S.x,
      apex.P.y + apex.R.y - apex.Q.y - apex.S.y,
    );
    const triangles = compute(s).triangles.map((t) => {
      const lens = [dist(t.a, t.b), dist(t.b, t.apex), dist(t.apex, t.a)];
      const scale = Math.max(1, ...lens);
      return {
        name: t.name,
        sideError: (Math.max(...lens) - Math.min(...lens)) / scale,
        orientation: Math.sign(cross(sub(t.b, t.a), sub(t.apex, t.a))),
      };
    });
    // The page's rotations T_P=(P,+60°), T_Q=(Q,-60°), ... carry
    // A→B→C→D→A. Check each leg separately.
    const chain = [
      rotate(apex.P, s.A, ALPHA, 1),
      rotate(apex.Q, s.B, ALPHA, -1),
      rotate(apex.R, s.C, ALPHA, 1),
      rotate(apex.S, s.D, ALPHA, -1),
    ];
    const targets = [s.B, s.C, s.D, s.A];
    const chainError = Math.max(...chain.map((p, i) => dist(p, targets[i])));
    const scale = Math.max(1, ...BASE.map((n) => Math.max(Math.abs(s[n].x), Math.abs(s[n].y))));
    return { centreError, centreErrorScaled: centreError / scale, triangles, chain, chainError, chainErrorScaled: chainError / scale, scale };
  }

  /** The moves a player can make: four corners, two checkboxes, a reset. */
  function legalMoves(state) {
    return [
      ...BASE.map((name) => ({ type: "point", name, point: copy(state[name]) })),
      { type: "translate", by: { x: 10, y: 0 } },
      { type: "toggle", option: "names" },
      { type: "toggle", option: "para" },
      { type: "reset" },
    ];
  }

  /**
   * Apply one move. A point drag follows MoveablePoint.UpdateLocation;
   * a drag inside the shape follows MoveablePoly.UpdateLocation (all four
   * corners shift by the same offset); both then call AdjustApexes.
   */
  function move(state, m) {
    if (!state || !m || !BASE.every((n) => finite(state[n]))) return null;
    let next = null;
    if (m.type === "point") {
      if (!BASE.includes(m.name) || !finite(m.point)) return null;
      next = { ...state, [m.name]: copy(m.point) };
    } else if (m.type === "translate") {
      if (!finite(m.by)) return null;
      next = { ...state };
      for (const name of BASE) next[name] = add(state[name], m.by);
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.option)) return null;
      const key = m.option === "names" ? "showNames" : "showPara";
      next = { ...state, [key]: !state[key] };
    } else if (m.type === "reset") {
      next = { ...start(), showNames: state.showNames, showPara: state.showPara };
    }
    if (!next) return null;
    Object.assign(next, apexes(next));
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture cannot be won or lost: it counts as explored after a change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, ANGLES, ALPHA, SIGNS, BASE, APEX, HANDLES, OPTIONS,
    start, compute, apexes, openingCorners, residuals, legalMoves, move, result,
    rotate, add, sub, mul, cross, dist, finite, copy,
  };
})();
