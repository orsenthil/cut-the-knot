"use strict";

/*
 * Parabola Mesh — the geometry behind Alexander Bogomolny's Java applet
 * ParabolaMesh (cut-the-knot.org/Curriculum/Geometry/ParabolaMesh.shtml; the
 * live page still embeds the applet).
 *
 * The applet keeps one draggable centre S (its field O) and a stack of
 * draggable points; it starts with two, A and B. For every neighbouring pair
 * P,Q of stacked points it draws n lines: the k-th joins the k/n point on the
 * ray S->P (counting from S) to the (n+1-k)/n point on the ray S->Q (counting
 * from B, i.e. from the far end). Those lines envelope a parabola. The k-th
 * line has affine intercepts k/n and (n+1-k)/n, whose sum is (n+1)/n, so in
 * the limit n -> infinity the envelope touches the two rays at A and B.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, ParabolaMeshCore, so the page loads it with a plain <script> and
 * porting/check-parabola-mesh.mjs loads it in Node. The position is plain
 * data (numbers, strings, arrays, plain objects), so the page and the tutor
 * can share it. Functions take a position and return a new one.
 */

const ParabolaMeshCore = (() => {
  // ParabolaMeshCanvas is 600 by about 500 in the live page. NEdit is created
  // with setLong(5), setMinValue(2), setMaxValue(100), setDelta(1) and no
  // decimals; reset() puts S at (W/2,H/2), A at (W/3,H/4), B at (2W/3,H/4).
  const WIDTH = 600;
  const HEIGHT = 500;
  const MIN_N = 2;
  const MAX_N = 100;
  const DEFAULT_N = 5;
  const START = {
    O: { x: WIDTH / 2, y: HEIGHT / 2 },
    A: { x: Math.trunc(WIDTH / 3), y: Math.trunc(HEIGHT / 4) },
    B: { x: Math.trunc((2 * WIDTH) / 3), y: Math.trunc(HEIGHT / 4) },
  };

  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** The applet lets a point be dragged off the canvas; here it stays in view. */
  function clampPoint(p) {
    if (!finitePoint(p)) return null;
    return {
      x: Math.min(WIDTH, Math.max(0, p.x)),
      y: Math.min(HEIGHT, Math.max(0, p.y)),
    };
  }

  /** PVNumeric's integer range, applied to the spin box and to typed values. */
  function clampN(n) {
    if (!Number.isFinite(n)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, Math.round(n)));
  }

  /** Stack labels: A, B, ... Z, then P27, P28, ... */
  function pointName(i) {
    return i < 26 ? String.fromCharCode(65 + i) : "P" + (i + 1);
  }

  function pointIndex(name) {
    if (typeof name !== "string") return -1;
    if (name.length === 1 && name >= "A" && name <= "Z") return name.charCodeAt(0) - 65;
    const m = /^P(\d+)$/.exec(name);
    return m ? Number(m[1]) - 1 : -1;
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const s = {
      n: o.n === undefined ? DEFAULT_N : clampN(o.n),
      O: clampPoint(o.O || START.O) || { ...START.O },
      points: [],
      alternate1: o.alternate1 === true,
      alternate2: o.alternate2 === true,
      moves: 0,
      explored: false,
    };
    const given = Array.isArray(o.points) && o.points.length ? o.points : [START.A, START.B];
    s.points = given.map((p, i) => clampPoint(p) || { ...[START.A, START.B][i % 2] });
    return s;
  }

  /** The moves a player can make: drag a point, change n, add, pop, toggle, reset. */
  function legalMoves(state) {
    return [
      { type: "point", name: "O" },
      ...state.points.map((_, i) => ({ type: "point", name: pointName(i) })),
      { type: "n" },
      { type: "add" },
      { type: "remove" },
      { type: "toggle1" },
      { type: "toggle2" },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      const p = clampPoint(m.point);
      if (!p) return null;
      if (m.name === "O") next = { ...state, O: p };
      else {
        const i = pointIndex(m.name);
        if (i < 0 || i >= state.points.length) return null;
        next = { ...state, points: state.points.map((q, j) => (j === i ? p : q)) };
      }
    } else if (m.type === "n") {
      next = { ...state, n: clampN(m.n) };
    } else if (m.type === "add") {
      // ParabolaMeshCanvas.AddPoint(): random x*width, random y*height.
      const r = typeof m.rng === "function" ? m.rng : Math.random;
      const x = r() * WIDTH, y = r() * HEIGHT;
      next = { ...state, points: [...state.points, clampPoint({ x, y }) || { x: 0, y: 0 }] };
    } else if (m.type === "remove") {
      // RemovePoint() refuses to leave fewer than the original two points.
      if (state.points.length <= 2) return null;
      next = { ...state, points: state.points.slice(0, -1) };
    } else if (m.type === "toggle1") {
      next = { ...state, alternate1: m.on === undefined ? !state.alternate1 : !!m.on };
    } else if (m.type === "toggle2") {
      next = { ...state, alternate2: m.on === undefined ? !state.alternate2 : !!m.on };
    } else if (m.type === "reset") {
      // The applet has no reset control; this restores its opening spots and
      // keeps the options the player chose, like the neighbouring ports do.
      next = { ...start({ n: state.n, alternate1: state.alternate1, alternate2: state.alternate2 }),
        moves: state.moves + 1 };
    } else return null;
    if (next === null) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture cannot be won or lost: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* -------------------------------------------------------- the construction */

  /**
   * The pairs in ParabolaMeshCanvas.Draw(): consecutive stack entries, plus
   * the wrap-around pair; with exactly two points it stops after the first
   * pair so the pair is not repeated backwards.
   */
  function pairs(state) {
    const out = [];
    const size = state.points.length;
    if (size < 2) return out;
    for (let i = 0; i < size; i++) {
      out.push({ first: i, second: (i + 1) % size });
      if (size === 2) break;
    }
    return out;
  }

  const offset = (p, o) => ({ x: p.x - o.x, y: p.y - o.y });
  const along = (o, v, t) => ({ x: o.x + v.x * t, y: o.y + v.y * t });

  /**
   * One mesh, exactly as DrawOneMesh() computes it: the two endpoints of
   * line k (k = 0..n-1) are rounded to integer pixels by Math.round.
   */
  function meshLines(state, pairIndex, round) {
    const pair = pairs(state)[pairIndex];
    if (!pair) return [];
    const O = state.O, P = state.points[pair.first], Q = state.points[pair.second];
    const a = offset(P, O), b = offset(Q, O);
    const px = (v) => (round === false ? v : Math.round(v));
    const lines = [];
    for (let k = 0; k < state.n; k++) {
      const t = (k + 1) / state.n;        // count from S on SP
      const u = (state.n - k) / state.n;  // count from Q on SQ
      lines.push({
        k,
        from: { x: px(O.x + a.x * t), y: px(O.y + a.y * t) },
        to: { x: px(O.x + b.x * u), y: px(O.y + b.y * u) },
        color: state.alternate1 && k % 2 ? "green" : "base",
      });
    }
    return lines;
  }

  /**
   * The whole picture: one colour per consecutive mesh, as in Draw(). The
   * second checkbox swaps the blue/red pair after each mesh; the first
   * checkbox alternates every second line with dark green. The applet's
   * DrawOneMesh never uses its last colour argument — only the swapped
   * colour reaches the lines, so that quirk is kept here too.
   */
  function compute(state) {
    const ps = pairs(state);
    const lines = [];
    ps.forEach((pair, i) => {
      const swapped = state.alternate2 && i % 2 === 1;
      const color = swapped ? "red" : "base";
      for (const line of meshLines(state, i)) {
        lines.push({ ...line, pair: i, color: line.color === "green" ? "green" : color });
      }
    });
    return {
      lines,
      pairs: ps,
      spokes: state.points.map((p) => ({ a: state.O, b: p })),
    };
  }

  /* ------------------------------------------------- the claims, as geometry */

  /** Affine coordinates of p in the basis (S->P, S->Q); null if collinear. */
  function affine(state, pairIndex, p) {
    const pair = pairs(state)[pairIndex];
    if (!pair || !finitePoint(p)) return null;
    const a = offset(state.points[pair.first], state.O);
    const b = offset(state.points[pair.second], state.O);
    const r = offset(p, state.O);
    const det = a.x * b.y - a.y * b.x;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
    return {
      u: (r.x * b.y - r.y * b.x) / det,
      v: (a.x * r.y - a.y * r.x) / det,
    };
  }

  /** (u,v) -> board point. */
  function fromAffine(state, pairIndex, uv) {
    const pair = pairs(state)[pairIndex];
    if (!pair || !uv) return null;
    const a = offset(state.points[pair.first], state.O);
    const b = offset(state.points[pair.second], state.O);
    return { x: state.O.x + a.x * uv.u + b.x * uv.v, y: state.O.y + a.y * uv.u + b.y * uv.v };
  }

  /** Intercepts of line k in affine coordinates: k/n and (n+1-k)/n. */
  function intercepts(state, k) {
    return { u: (k + 1) / state.n, v: (state.n - k) / state.n };
  }

  /** Their common sum. The page's implicit claim is that it is 1. */
  function interceptSum(state) {
    return (state.n + 1) / state.n;
  }

  /**
   * Tangency point of line k with the envelope, in affine coordinates. The
   * lines are tangents to u = c*t*t, v = c*(1-t)*(1-t) with c = (n+1)/n at
   * t = (k+1)/(n+1); the envelope is sqrt(u)+sqrt(v) = sqrt(c), an affine
   * image of a parabola.
   */
  function tangentAffine(state, k) {
    const t = (k + 1) / (state.n + 1);
    const c = interceptSum(state);
    return { u: c * t * t, v: c * (1 - t) * (1 - t), t };
  }

  /** Crossing of consecutive lines k and k+1, in affine coordinates. */
  function crossingAffine(state, k) {
    const t1 = (k + 1) / (state.n + 1), t2 = (k + 2) / (state.n + 1);
    const c = interceptSum(state);
    return { u: c * t1 * t2, v: c * (1 - t1) * (1 - t2) };
  }

  /** Perpendicular distance from p to the infinite line through a,b. */
  function distanceToLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (!len) return Infinity;
    return Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / len;
  }

  return {
    WIDTH, HEIGHT, MIN_N, MAX_N, DEFAULT_N, START,
    start, legalMoves, move, result, pairs, meshLines, compute,
    clampPoint, clampN, pointName, pointIndex,
    affine, fromAffine, intercepts, interceptSum, tangentAffine, crossingAffine,
    distanceToLine, offset, along,
  };
})();
