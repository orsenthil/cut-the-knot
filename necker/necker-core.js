"use strict";

/*
 * Necker cube, from Alexander Bogomolny's applet Necker.
 *
 * The applet draws one flat wireframe cube in an orthographic (oblique)
 * projection and offers three radio buttons labelled 0, 1 and 2. Button 1
 * draws all twelve edges as plain black lines. Buttons 0 and 2 add shading to
 * opposite faces, so the same drawing can be read with the upper square or the
 * lower square nearest to you. There is no move, score or win condition.
 *
 * This file is the whole of the picture's logic and nothing else: no document,
 * no window, no storage. It defines one global, NeckerCore. Its position is
 * plain data, so it can be saved by Track.state and handed to the tutor.
 *
 * The vertex positions, the order of the edges and the order of the fills and
 * lines follow NeckerCanvas.init(), Draw(), Draw0(), Draw1() and Draw2()
 * directly: the same formulas, the same rounding and the same paint order.
 */
const NeckerCore = (() => {
  const MARGIN = 20; // the applet's local variable 2
  const MODES = [0, 1, 2];
  const START_MODE = 1; // Checkbox("1", group, true) in NeckerPanel
  const WIDTH = 400; // WIDTH parameter "(400 will do)"
  const HEIGHT = 300; // HEIGHT parameter "(300 will do)"

  // Draw1(): all twelve edges of the cube, in the applet's own order.
  const EDGES = [
    [0, 1], [0, 4], [1, 2], [6, 2], [6, 7], [4, 7],
    [1, 5], [4, 5], [6, 5], [0, 3], [2, 3], [7, 3],
  ];

  // The six quadrilaterals built in NeckerCanvas.init().
  const FACES = {
    L: [0, 1, 5, 4],  // PolyL: left side wall
    R: [3, 2, 6, 7],  // PolyR: right side wall
    B: [0, 1, 2, 3],  // PolyB: the upper square
    T: [4, 5, 6, 7],  // PolyT: the lower square
    W1: [1, 2, 6, 5], // PolyW1: the wall joining the upper long edges
    W2: [0, 3, 7, 4], // PolyW2: the wall joining the lower long edges
  };

  /*
   * Paint orders transcribed from the bytecode. `fill` is a Polygon filled in
   * the named colour; `edge` is a fat line (DrawFatLine with thickness 1).
   * Colours are Java's Color.gray, Color.lightGray and Color.black.
   */
  const PLANS = {
    0: [
      { fill: "W1", color: "gray" },
      { edge: [1, 5], color: "gray" }, { edge: [4, 5], color: "gray" }, { edge: [6, 5], color: "gray" },
      { fill: "L", color: "lightGray" }, { fill: "R", color: "lightGray" },
      { edge: [0, 4], color: "black" }, { edge: [6, 2], color: "black" },
      { edge: [6, 7], color: "black" }, { edge: [4, 7], color: "black" }, { edge: [7, 3], color: "black" },
      { fill: "B", color: "lightGray" },
      { edge: [0, 1], color: "black" }, { edge: [1, 2], color: "black" },
      { edge: [0, 3], color: "black" }, { edge: [2, 3], color: "black" },
    ],
    1: EDGES.map((e) => ({ edge: e.slice(), color: "black" })),
    2: [
      { fill: "W2", color: "gray" },
      { edge: [0, 3], color: "gray" }, { edge: [2, 3], color: "gray" }, { edge: [7, 3], color: "gray" },
      { fill: "L", color: "lightGray" }, { fill: "R", color: "lightGray" },
      { edge: [0, 1], color: "black" }, { edge: [0, 4], color: "black" },
      { edge: [1, 2], color: "black" }, { edge: [6, 2], color: "black" }, { edge: [1, 5], color: "black" },
      { fill: "T", color: "lightGray" },
      { edge: [4, 5], color: "black" }, { edge: [6, 5], color: "black" },
      { edge: [6, 7], color: "black" }, { edge: [4, 7], color: "black" },
    ],
  };

  const MODE_TEXT = {
    0: "Mode 0: the upper square is the near face; the wall under it is shaded.",
    1: "Mode 1: a plain wireframe. Both cubes fit the same twelve lines.",
    2: "Mode 2: the lower square is the near face; the wall above it is shaded.",
  };

  const validMode = (m) => MODES.includes(m);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** The position a new drawing starts from, as NeckerPanel sets it. */
  function start(options) {
    const o = options || {};
    return {
      mode: validMode(o.mode) ? o.mode : START_MODE,
      width: Number.isFinite(o.width) ? o.width : WIDTH,
      height: Number.isFinite(o.height) ? o.height : HEIGHT,
      vertex: 0,
    };
  }

  /** Pressing one of the three radio buttons; an unknown button changes nothing. */
  function setMode(state, mode) {
    if (!validMode(mode)) return Object.assign({}, state);
    return Object.assign({}, state, { mode });
  }

  /** All the buttons the applet offers. A demo has no winning move. */
  function legalMoves() {
    return MODES.slice();
  }

  function move(state, m) {
    return setMode(state, m);
  }

  /* NeckerPanel.itemStateChanged(): N wins, then U, then L, else unchanged. */
  function radioMode(u, n, l, current) {
    if (n) return 1;
    if (u) return 0;
    if (l) return 2;
    return validMode(current) ? current : START_MODE;
  }

  /* DrawFatLine(g, w, ...): k runs from -w to +w, with one x and one y shift. */
  function fatLine(thickness) {
    const out = [];
    for (let k = -thickness; k <= thickness; k++) {
      out.push({ x: k, y: 0 });
      out.push({ x: 0, y: k });
    }
    return out;
  }

  /** There is nothing to win or lose in an illustration. */
  function result() {
    return null;
  }

  /*
   * NeckerCanvas.init() verbatim: side = min(w,h) - 40, r2 = sqrt(2),
   * u = 1 + r2/2, a = round(side/u), b = round(side/u/r2)/2,
   * x0 = (w-a-b)/2, y0 = (h-a-b)/2 + b. Java's / on ints truncates to zero.
   */
  function layout(width, height) {
    const side = Math.min(width, height) - 2 * MARGIN;
    const r2 = Math.sqrt(2);
    const u = 1 + r2 / 2;
    const a = Math.round(side / u);
    const b = Math.trunc(Math.round(side / u / r2) / 2);
    const x0 = Math.trunc((width - a - b) / 2);
    const y0 = Math.trunc((height - a - b) / 2) + b;
    const V = [
      { x: x0, y: y0 },
      { x: x0 + b, y: y0 - b },
      { x: x0 + b + a, y: y0 - b },
      { x: x0 + a, y: y0 },
      { x: x0, y: y0 + a },
      { x: x0 + b, y: y0 - b + a },
      { x: x0 + b + a, y: y0 - b + a },
      { x: x0 + a, y: y0 + a },
    ];
    const faces = {};
    for (const name in FACES) faces[name] = FACES[name].map((i) => copy(V[i]));
    return { width, height, side, a, b, x0, y0, V, faces };
  }

  /** The twelve edge pairs, as Join(g, i, j) receives them. */
  function edges() {
    return EDGES.map((e) => e.slice());
  }

  /** The six face polygons, as the fields PolyL, PolyR, PolyB, ... hold them. */
  function facePolygons() {
    const out = {};
    for (const name in FACES) out[name] = FACES[name].slice();
    return out;
  }

  /** Draw(): exactly the fills and lines the applet paints, in paint order. */
  function drawing(mode) {
    const plan = PLANS[validMode(mode) ? mode : START_MODE];
    return plan.map((op) => ({ fill: op.fill, edge: op.edge ? op.edge.slice() : undefined, color: op.color }));
  }

  /** The status sentence for a mode, wording our own, facts the applet's. */
  function description(state) {
    const base = MODE_TEXT[validMode(state.mode) ? state.mode : START_MODE];
    const i = state.vertex;
    const meets = EDGES.filter((e) => e[0] === i || e[1] === i).length;
    return `${base} Point ${i}: ${meets} edges meet here.`;
  }

  /** The nearest vertex to a dragged or arrow-stepped point (tie: lowest index). */
  function nearestVertex(V, p) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < V.length; i++) {
      const d = (V[i].x - p.x) ** 2 + (V[i].y - p.y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  /** Moving the inspection dot from one vertex to the nearest one. */
  function inspect(state, V, p) {
    const vertex = nearestVertex(V, p);
    return vertex === state.vertex ? Object.assign({}, state) : Object.assign({}, state, { vertex });
  }

  /** Compact, JSON-safe position for Track.state: board units, not pixels. */
  function snapshot(state) {
    const plate = layout(state.width, state.height);
    return { mode: state.mode, vertex: state.vertex, width: state.width, height: state.height, V: plate.V };
  }

  return {
    MARGIN, MODES, START_MODE, WIDTH, HEIGHT,
    start, setMode, legalMoves, move, radioMode, fatLine, result, layout,
    edges, facePolygons, drawing, description, nearestVertex, inspect, snapshot,
  };
})();
