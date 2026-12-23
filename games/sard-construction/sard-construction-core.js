"use strict";

/*
 * The SaRD construction, from Alexander Bogomolny's applet SardConstruction
 * (cut-the-knot.org/Curriculum/Geometry/SardConstruction.shtml).
 *
 * To cut a piece off a segment BC: take any point A off its line, draw the
 * line through C parallel to AB, and lay the length AB off on it N times,
 * from C towards the other side of BC, ending at Q. The line AQ meets BC at M.
 * Triangles ABM and QCM are similar and CQ = N * AB, so BM : MC = 1 : N and
 * BM is exactly BC / (N + 1). Stepping BM along MC then gives N + 1 equal
 * parts.
 *
 * As in the applet, B and C always stay level: moving one takes the other to
 * the same height. Coordinates are whole board units (the applet's pixels), so
 * "A is on the line BC" is an exact test.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SardConstructionCore. The position is plain data and
 * every function returns a new one.
 */
const SardConstructionCore = (() => {
  // The applet is 400 by 400 on its page; the strip of controls under the
  // canvas leaves about 400 by 350 for the picture.
  const WIDTH = 400;
  const HEIGHT = 350;
  const MARGIN = 8;       // points are kept this far inside the board
  const MIN_N = 1;        // PVNumeric.setMinValue(1)
  const MAX_N = 20;       // PVNumeric.setMaxValue(20)
  const DEFAULT_N = 3;    // PVNumeric.setLong(3)
  const TICK_GAP = 4;     // LineID(2, 4, 4)
  const TICK_HALF = 4;

  // SardConstructionCanvas.init(), with its integer divisions.
  const LEVEL = Math.floor((HEIGHT * 2) / 3);
  const START = {
    A: { x: WIDTH / 2 - Math.floor(WIDTH / 5), y: LEVEL + Math.floor(HEIGHT / 6) },
    B: { x: WIDTH / 2 - Math.floor(WIDTH / 4), y: LEVEL },
    C: { x: WIDTH / 2 + Math.floor((WIDTH * 2) / 7), y: LEVEL },
  };
  const NAMES = ["A", "B", "C"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const clampTo = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  const clampPoint = (p) => ({
    x: clampTo(p.x, MARGIN, WIDTH - MARGIN),
    y: clampTo(p.y, MARGIN, HEIGHT - MARGIN),
  });
  const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const isN = (n) => Number.isInteger(n) && n >= MIN_N && n <= MAX_N;
  const same = (p, q) => p.x === q.x && p.y === q.y;

  /** A new picture, as the applet opens it. Options may override the defaults. */
  function start(options) {
    const o = options || {};
    const state = {
      A: copy(START.A), B: copy(START.B), C: copy(START.C),
      n: DEFAULT_N, names: false, hint: false,
      moves: 0, explored: false,
    };
    for (const name of NAMES) if (isPoint(o[name])) state[name] = clampPoint(o[name]);
    // BC is level; when only one of B and C is given, the other follows it.
    if (isPoint(o.B)) state.C.y = state.B.y;
    else if (isPoint(o.C)) state.B.y = state.C.y;
    if (isN(o.n)) state.n = o.n;
    if (o.names === true) state.names = true;
    if (o.hint === true) state.hint = true;
    return state;
  }

  /** Examples of every kind of move. */
  function legalMoves(state) {
    const s = state || start();
    const moves = NAMES.map((name) => ({ type: "point", name, x: s[name].x, y: s[name].y > MARGIN ? s[name].y - 1 : s[name].y + 1 }));
    if (s.n > MIN_N) moves.push({ type: "n", value: s.n - 1 });
    if (s.n < MAX_N) moves.push({ type: "n", value: s.n + 1 });
    moves.push({ type: "names", value: !s.names }, { type: "hint", value: !s.hint }, { type: "reset" });
    return moves;
  }

  /** The position after a move, or null when it is not allowed or changes nothing. */
  function move(state, m) {
    if (!state || !m) return null;
    let next;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !isPoint(m)) return null;
      const q = clampPoint(m);
      if (same(q, state[m.name])) return null;
      next = { ...state, [m.name]: q };
      if (m.name === "B") next.C = { x: state.C.x, y: q.y }; // applet: C.y = B.y
      if (m.name === "C") next.B = { x: state.B.x, y: q.y }; // applet: B.y = C.y
    } else if (m.type === "n") {
      if (!isN(m.value) || m.value === state.n) return null;
      next = { ...state, n: m.value };
    } else if (m.type === "names" || m.type === "hint") {
      if (typeof m.value !== "boolean" || m.value === state[m.type]) return null;
      next = { ...state, [m.type]: m.value };
    } else if (m.type === "reset") {
      // The opening points and number; the ticked boxes stay as they are.
      next = { ...start(), names: state.names, hint: state.hint };
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A demonstration: nothing to win; "done" once the player has changed it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** GeoSDoub.Intersect: where line pq meets line rs; null when |det| < 1. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** True when p lies on the board. */
  function onBoard(p) {
    return p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT;
  }

  /** The whole picture: what Draw() and DrawLineThroughC() compute. */
  function construct(state) {
    const { A, B, C, n } = state;
    // C, then the end of each of the n copies of AB laid off from C.
    const chain = [copy(C)];
    for (let i = 0; i < n; i++) {
      const last = chain[chain.length - 1];
      chain.push({ x: last.x + B.x - A.x, y: last.y + B.y - A.y });
    }
    const Q = chain[n];
    const problem = same(B, C) ? "no-segment" : A.y === B.y ? "level" : null;
    // The applet gets "not a number" here in both problem cases.
    const M = intersect(A, Q, B, C);
    // The hint divides MC into n equal parts.
    const marks = [];
    if (M) {
      for (let i = 1; i < n; i++) {
        marks.push({ x: M.x + ((C.x - M.x) * i) / n, y: M.y + ((C.y - M.y) * i) / n });
      }
    }
    return {
      A: copy(A), B: copy(B), C: copy(C), n, chain, Q, M, marks, problem,
      cuts: M ? [copy(B), copy(M), ...marks.map(copy), copy(C)] : [],
      parts: n + 1,
      offBoard: chain.slice(1).filter((p) => !onBoard(p)).length,
    };
  }

  /** LineID.Mark: `count` short strokes across the middle of the segment pq. */
  function ticks(p, q, count) {
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (!d) return [];
    const nx = (p.y - q.y) / d, ny = (q.x - p.x) / d;
    const ax = (p.x - q.x) / d, ay = (p.y - q.y) / d;
    const back = TICK_GAP * Math.floor(count / 2);
    // The first stroke is `back` before the middle; the rest step on towards p.
    let x = (p.x + q.x) / 2 - back * ax;
    let y = (p.y + q.y) / 2 - back * ay;
    const out = [];
    for (let i = 0; i < count; i++) {
      out.push([
        { x: x + nx * TICK_HALF, y: y + ny * TICK_HALF },
        { x: x - nx * TICK_HALF, y: y - ny * TICK_HALF },
      ]);
      x += ax * TICK_GAP;
      y += ay * TICK_GAP;
    }
    return out;
  }

  /** The hint's equal-length marks: two strokes on AB and its copies, three on BC. */
  function hintTicks(g) {
    const two = [[g.A, g.B]];
    for (let i = 0; i < g.n; i++) two.push([g.chain[i], g.chain[i + 1]]);
    const three = [];
    for (let i = 0; i + 1 < g.cuts.length; i++) three.push([g.cuts[i], g.cuts[i + 1]]);
    return { two, three };
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_N, MAX_N, DEFAULT_N, START,
    start, legalMoves, move, result, intersect, onBoard, construct, ticks, hintTicks, clampPoint,
  };
})();
