"use strict";

/*
 * Knots on a Torus — the geometry behind Alexander Bogomolny's Java applet
 * PaTorusKnot (cut-the-knot.org/Curriculum/Geometry/PaTorusKnot.shtml; the live
 * page still embeds the JavaView applet).
 *
 * The applet draws a torus with radii R = 2 and r = 1 and a polygonal curve
 * whose sample i sits at u = 2*PI*U*i/(n-1), v = 2*PI*Z*i/(n-1) on a parallel
 * torus of minor radius m_thick + m_tubeThickness*1.01 = 1 + 0.2*1.01.
 * U counts turns around the z axis, Z turns around the central circle.
 * Its inspector offers U and Z from 0 to 20 and "Knot Discr" from 2 to 300,
 * with defaults 5, 4 and 120, plus show/colour torus, tube and knot checkboxes.
 * There is no win or loss: a picture counts as explored after one change.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data (numbers and booleans), so the page and the tutor
 * can share them. The camera angles here are a presentation addition; the
 * construction, its numbers and its quirks follow the applet's bytecode.
 */

const PaTorusKnotCore = (() => {
  const TAU = 2 * Math.PI;

  // PjTorusKnot.init() and its constructor: computeTorus(31, 19, 2, 1),
  // tube thickness 0.2 with 5 segments, and the three inspector defaults.
  const RADIUS = 2;
  const THICK = 1;
  const TUBE_THICKNESS = 0.2;
  const TUBE_SCALE = 1.01;              // computeKnot's extra offset
  const KNOT_RADIUS = THICK + TUBE_THICKNESS * TUBE_SCALE;
  const TORUS_U = 31;
  const TORUS_V = 19;
  const LIMITS = {
    uWindings: { min: 0, max: 20, value: 5 },
    zWindings: { min: 0, max: 20, value: 4 },
    discr: { min: 2, max: 300, value: 120 },
  };
  const OPTIONS = Object.keys(LIMITS);
  const FLAGS = ["showTorus", "colorTorus", "showTube", "showKnot"];
  const VIEW = { width: 380, height: 250, scale: 35, cx: 190, cy: 125 };
  const SPIN_LIMIT = Math.PI;
  const TILT_LIMIT = 1.25;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** PuInteger inspector values are integers inside their setDefBounds. */
  function integer(name, value, fallback) {
    if (!Number.isFinite(value)) return fallback;
    const spec = LIMITS[name];
    return clamp(Math.round(value), spec.min, spec.max);
  }

  /** The position a new project starts from, with optional overrides. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of OPTIONS) s[name] = integer(name, o[name], LIMITS[name].value);
    for (const name of FLAGS) {
      s[name] = typeof o[name] === "boolean" ? o[name] : name === "colorTorus" ? false : true;
    }
    s.tubeThickness = TUBE_THICKNESS;
    s.spin = Number.isFinite(o.spin) ? clamp(o.spin, -SPIN_LIMIT, SPIN_LIMIT) : 0.62;
    s.tilt = Number.isFinite(o.tilt) ? clamp(o.tilt, -TILT_LIMIT, TILT_LIMIT) : 0.58;
    s.explored = false;
    s.moves = 0;
    return s;
  }

  /** evalTorus(v, u, angle): column vector (x, y, z) from the page's formulas. */
  function torus(u, angle, radius = RADIUS, thick = THICK) {
    const su = Math.sin(u), cu = Math.cos(u);
    const sv = Math.sin(angle), cv = Math.cos(angle);
    const ring = radius + thick * cv;
    return { x: cu * ring, y: su * ring, z: thick * sv };
  }

  /** evalTorus at the curve's radius; computeKnot temporarily adds 1.01*tube. */
  function knotPoint(i, count, uWind, zWind, state) {
    const thick = (state && state.tubeThickness != null ? state.tubeThickness : TUBE_THICKNESS) * TUBE_SCALE + THICK;
    const u = (TAU * uWind * i) / (count - 1);
    const angle = (TAU * zWind * i) / (count - 1);
    const p = torus(u, angle, RADIUS, thick);
    return { u, v: angle, x: p.x, y: p.y, z: p.z, hue: Math.floor((255 * i) / (count - 1)) };
  }

  /**
   * computeKnot(discr, U, Z). The bytecode returns immediately when discr is 1
   * without touching the old polygon; a fresh project then has no curve at all.
   */
  function curve(state) {
    if (!state || state.discr === 1) return [];
    const points = [];
    for (let i = 0; i < state.discr; i++) points.push(knotPoint(i, state.discr, state.uWindings, state.zWindings, state));
    return points;
  }

  /** The 31 x 19 lattice that computeTorus(31, 19, R, r) samples. */
  function torusGrid() {
    const rows = [];
    for (let j = 0; j < TORUS_V; j++) {
      const angle = (TAU * j) / (TORUS_V - 1);
      const row = [];
      for (let i = 0; i < TORUS_U; i++) row.push(torus((TAU * i) / (TORUS_U - 1), angle));
      rows.push(row);
    }
    const columns = [];
    for (let i = 0; i < TORUS_U; i++) {
      const u = (TAU * i) / (TORUS_U - 1);
      const col = [];
      for (let j = 0; j < TORUS_V; j++) col.push(torus(u, (TAU * j) / (TORUS_V - 1)));
      columns.push(col);
    }
    return { rows, columns };
  }

  /** A simple orthographic camera: spin about z, then tilt the viewing ray. */
  function project(p, state) {
    const spin = state ? state.spin : 0;
    const tilt = state ? state.tilt : 0;
    const cs = Math.cos(spin), ss = Math.sin(spin);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const x = p.x * cs - p.y * ss;
    const y1 = p.x * ss + p.y * cs;
    const y = y1 * ct - p.z * st;
    const depth = y1 * st + p.z * ct;
    return { x, y, depth };
  }

  /** 3-D board units to SVG user units; y points up in the model. */
  function toBoard(p, state) {
    const q = project(p, state);
    return { x: VIEW.cx + VIEW.scale * q.x, y: VIEW.cy - VIEW.scale * q.y, depth: q.depth };
  }

  /** The moves a player can make: the inspector, the four checkboxes, camera, reset. */
  function legalMoves(state) {
    return [
      ...OPTIONS.map((name) => ({ type: "option", name })),
      ...FLAGS.map((name) => ({ type: "toggle", name })),
      { type: "camera", spin: state.spin, tilt: state.tilt },
      { type: "reset" },
    ];
  }

  /** The colour checkbox is disabled in the applet whenever the torus is hidden. */
  function colorEnabled(state) {
    return !!state.showTorus;
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || !Number.isFinite(m.value)) return null;
      next = { ...state, [m.name]: integer(m.name, m.value, state[m.name]) };
    } else if (m.type === "toggle") {
      if (!FLAGS.includes(m.name) || typeof m.value !== "boolean") return null;
      if (m.name === "colorTorus" && !colorEnabled(state)) return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "camera") {
      if (!Number.isFinite(m.spin) || !Number.isFinite(m.tilt)) return null;
      next = { ...state, spin: clamp(m.spin, -SPIN_LIMIT, SPIN_LIMIT), tilt: clamp(m.tilt, -TILT_LIMIT, TILT_LIMIT) };
    } else if (m.type === "reset") {
      // PjTorusKnot_IP's Reset calls init() then update(): inspector values go
      // back to their defaults, while the checkboxes and the camera stay put.
      next = { ...state };
      for (const name of OPTIONS) next[name] = LIMITS[name].value;
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has nothing to win: it is done once it has been explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    TAU, RADIUS, THICK, TUBE_THICKNESS, TUBE_SCALE, KNOT_RADIUS,
    TORUS_U, TORUS_V, LIMITS, OPTIONS, FLAGS, VIEW, SPIN_LIMIT, TILT_LIMIT,
    start, torus, knotPoint, curve, torusGrid, project, toBoard,
    legalMoves, colorEnabled, move, result, clamp,
  };
})();
