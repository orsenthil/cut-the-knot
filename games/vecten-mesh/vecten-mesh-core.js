"use strict";

/*
 * Vecten Mesh: squares built in layers around a triangle.
 *
 * Point A, B, C can be dragged. On each side of triangle ABC a square is
 * built outward. The outer corners of two neighbouring squares are then
 * joined, and a new square is built on that join; repeating gives layers
 * (wreaths) of three squares separated by trapezoids. The first
 * trapezoids degenerate to the three flank triangles between the first
 * squares and ABC.
 *
 * The one idea the code relies on is a quarter turn. A square on PQ has
 * far corners P + R(Q - P) and Q + R(Q - P), where R turns a vector a
 * quarter turn clockwise on screen (y grows downwards); its centre is
 * where the two diagonals meet. Everything else -- equal flank and
 * trapezoid areas, the alternating directions, concurrent van Lamoen
 * lines -- follows from that turn applied layer after layer.
 *
 * This file is only the geometry: no document, no window, no storage.
 * It defines one global, VectenMeshCore, and every position is plain JSON.
 */
const VectenMeshCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const LAYERS_MIN = 0;
  const LAYERS_MAX = 8;
  const QUARTER = Math.PI / 2;
  const NAMES = ["A", "B", "C"];
  const OPTION_KEYS = [
    "showMedians",
    "showQDiagonals",
    "showSDiagonals",
    "showLDiagonals",
    "showMidlines",
  ];

  const pt = (x, y) => ({ x, y });
  const copy = (p) => pt(p.x, p.y);
  const add = (a, b) => pt(a.x + b.x, a.y + b.y);
  const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
  const scale = (a, k) => pt(a.x * k, a.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpoint = (a, b) => pt((a.x + b.x) / 2, (a.y + b.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Quarter turn of a vector, clockwise on screen (y down). */
  function perpCW(v) { return pt(-v.y, v.x); }

  /** GeoSDoub.Rotate(centre, point, angle, dir), screen y down. */
  function rotate(centre, p, angle, dir) {
    const d = dir === undefined ? 1 : dir;
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const dx = p.x - centre.x, dy = p.y - centre.y;
    return pt(
      centre.x + cs * dx - d * sn * dy,
      centre.y + d * sn * dx + cs * dy
    );
  }

  /** GeoSDoub.Intersect: lines a-b and c-d, a NaN point when |det| < 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.GetParallelTo(p, a, b) = p + 100*(a - b). */
  function getParallelTo(p, a, b) {
    return pt(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));
  }

  /*
   * FormSquare(P, Q, R, S, T): the square outward on PQ.
   * R = Rotate(Q, P, pi/2, -1) is the far corner at Q,
   * S = Rotate(P, Q, pi/2, +1) is the far corner at P, and
   * T = Intersect(P, R, Q, S) is where the diagonals cross: the centre.
   * points are kept in the order [P, Q, R, S, T].
   */
  function formSquare(p, q) {
    const r = rotate(q, p, QUARTER, -1);
    const s = rotate(p, q, QUARTER, 1);
    const t = intersect(p, r, q, s);
    return {
      base: [copy(p), copy(q)],
      farAtSecond: copy(r),
      farAtFirst: copy(s),
      centre: copy(t),
      points: [copy(p), copy(q), copy(r), copy(s), copy(t)],
    };
  }

  function squarePoints(sq) { return sq.points; }

  /** Absolute polygon area by the shoelace sum. */
  function polygonArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += p.x * q.y - p.y * q.x;
    }
    return Math.abs(sum) / 2;
  }

  function triangleArea(a, b, c) { return polygonArea([a, b, c]); }

  /** The starting triangle, taken from the applet's init() at 400 x 300. */
  function startPoints() {
    const d = WIDTH / 14;
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    return {
      A: pt(cx - 2 * d, cy + 20),
      B: pt(cx, cy + 20),
      C: pt(cx - d * Math.cos(Math.PI / 3), cy - d * Math.sin(Math.PI / 3) - 10),
    };
  }

  function clampLayers(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return LAYERS_MIN;
    return clamp(n, LAYERS_MIN, LAYERS_MAX);
  }

  /** Which guides the layer count allows (the panel's enabling rules). */
  function optionEnabled(state, key) {
    if (!state) return false;
    if (key === "showMedians") return true;
    if (key === "showSDiagonals" || key === "showMidlines") return state.layers > 0;
    if (key === "showQDiagonals" || key === "showLDiagonals") return state.layers > 1;
    return false;
  }

  function withForcedOptions(state) {
    const out = { ...state };
    for (const key of OPTION_KEYS) {
      if (!optionEnabled(out, key)) out[key] = false;
    }
    return out;
  }

  function start(options) {
    const opts = options || {};
    const home = startPoints();
    const state = {
      A: finite(opts.A) ? copy(opts.A) : copy(home.A),
      B: finite(opts.B) ? copy(opts.B) : copy(home.B),
      C: finite(opts.C) ? copy(opts.C) : copy(home.C),
      layers: opts.layers === undefined ? 1 : clampLayers(opts.layers),
      showMedians: false,
      showQDiagonals: false,
      showSDiagonals: false,
      showLDiagonals: false,
      showMidlines: false,
      explored: false,
      moves: 0,
    };
    for (const key of OPTION_KEYS) {
      if (Object.prototype.hasOwnProperty.call(opts, key)) state[key] = Boolean(opts[key]);
    }
    return withForcedOptions(state);
  }

  /** The whole position as plain JSON, for Track.state and the tutor. */
  function snapshot(state) {
    if (!state) return null;
    return {
      A: copy(state.A), B: copy(state.B), C: copy(state.C),
      layers: state.layers,
      showMedians: !!state.showMedians,
      showQDiagonals: !!state.showQDiagonals,
      showSDiagonals: !!state.showSDiagonals,
      showLDiagonals: !!state.showLDiagonals,
      showMidlines: !!state.showMidlines,
      explored: !!state.explored,
      moves: state.moves || 0,
    };
  }

  function computeLayers(state) {
    const layers = [];
    if (!state || !(state.layers > 0)) return layers;
    let prev = null;
    for (let l = 0; l < state.layers; l++) {
      let bases;
      if (l === 0) {
        bases = [[state.A, state.B], [state.B, state.C], [state.C, state.A]];
      } else {
        bases = [
          [prev[0].points[2], prev[1].points[3]],
          [prev[1].points[2], prev[2].points[3]],
          [prev[2].points[2], prev[0].points[3]],
        ];
      }
      const layer = bases.map(([p, q]) => formSquare(p, q));
      layers.push(layer);
      prev = layer;
    }
    return layers;
  }

  /*
   * The whole figure for one position.
   * Each square is [base0, base1, farAtBase1, farAtBase0, centre].
   * Trapezoids sit between two squares of a layer above the far side of
   * one square of the layer below: for new squares i and i+1 the points
   * are [new_i.base1, new_i.farAtSecond, new_{i+1}.farAtFirst,
   * new_{i+1}.base0]. Their diagonals are the QDiagonals.
   */
  function geometry(state) {
    const A = copy(state.A), B = copy(state.B), C = copy(state.C);
    const layers = computeLayers(state);
    const medians = [
      { from: copy(A), to: midpoint(B, C) },
      { from: copy(B), to: midpoint(C, A) },
      { from: copy(C), to: midpoint(A, B) },
    ];
    const midlines = layers.map((layer) => layer.map((sq) => ({
      from: copy(sq.centre),
      to: getParallelTo(sq.centre, sq.base[0], sq.base[1]),
    })));
    let outerSegments;
    if (layers.length === 0) {
      outerSegments = [
        { from: copy(A), to: copy(B) },
        { from: copy(B), to: copy(C) },
        { from: copy(C), to: copy(A) },
      ];
    } else {
      const last = layers[layers.length - 1];
      outerSegments = [
        { from: copy(last[0].points[2]), to: copy(last[1].points[3]) },
        { from: copy(last[1].points[2]), to: copy(last[2].points[3]) },
        { from: copy(last[2].points[2]), to: copy(last[0].points[3]) },
      ];
    }
    const flanks = [];
    if (layers.length >= 1) {
      const l0 = layers[0];
      flanks.push(
        [copy(B), copy(l0[0].points[2]), copy(l0[1].points[3])],
        [copy(C), copy(l0[1].points[2]), copy(l0[2].points[3])],
        [copy(A), copy(l0[2].points[2]), copy(l0[0].points[3])]
      );
    }
    const trapezoids = [];
    const qDiagonals = [];
    for (let l = 1; l < layers.length; l++) {
      const layer = layers[l];
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3;
        const quad = [
          copy(layer[i].points[1]),
          copy(layer[i].points[2]),
          copy(layer[j].points[3]),
          copy(layer[j].points[0]),
        ];
        trapezoids.push({ layer: l, index: i, points: quad, area: polygonArea(quad) });
        qDiagonals.push(
          { layer: l, index: i, from: copy(quad[0]), to: copy(quad[2]) },
          { layer: l, index: i, from: copy(quad[1]), to: copy(quad[3]) }
        );
      }
    }
    const lSegments = [];
    const lPoints = { last: [], previous: [] };
    if (layers.length >= 2) {
      const last = layers[layers.length - 1];
      const prev = layers[layers.length - 2];
      for (let i = 0; i < 3; i++) {
        const a = copy(last[i].centre);
        const b = copy(prev[(i + 2) % 3].centre);
        lPoints.last.push(a);
        lPoints.previous.push(b);
        lSegments.push({ from: a, to: b });
      }
    }
    const allPoints = [A, B, C];
    for (const layer of layers) for (const sq of layer) allPoints.push(...sq.points);
    const wellFormed = allPoints.every(finite);
    return {
      A, B, C,
      layers,
      medians,
      midlines,
      outerSegments,
      flanks,
      trapezoids,
      qDiagonals,
      lPoints,
      lSegments,
      wellFormed,
      areaABC: triangleArea(A, B, C),
      squareAreas: layers.map((layer) => layer.map((sq) => polygonArea(sq.points.slice(0, 4)))),
    };
  }

  /** Summary numbers the status line can quote. */
  function describe(state) {
    const g = geometry(state);
    let trapezoidRatio = null;
    if (g.trapezoids.length >= 3 && g.areaABC > 0) {
      const t = g.trapezoids[g.trapezoids.length - 3];
      trapezoidRatio = t.area / g.areaABC;
    }
    return {
      layers: state.layers,
      areaABC: g.areaABC,
      flankAreas: g.flanks.map((f) => polygonArea(f)),
      trapezoidAreas: g.trapezoids.map((t) => t.area),
      trapezoidRatio,
      squareAreas: g.squareAreas,
      wellFormed: g.wellFormed,
    };
  }

  function legalMoves(state) {
    const moves = [{ type: "reset" }];
    if (!state) return moves;
    for (const name of NAMES) {
      for (const [x, y] of [[60, 60], [WIDTH - 60, HEIGHT - 60]]) {
        moves.push({ type: "vertex", name, point: pt(x, y) });
      }
    }
    moves.push({ type: "translate", dx: 10, dy: 0 });
    for (const value of [LAYERS_MIN, 1, 2, LAYERS_MAX]) {
      moves.push({ type: "layers", value });
    }
    for (const key of OPTION_KEYS) {
      if (optionEnabled(state, key)) {
        moves.push({ type: "option", key, value: !state[key] });
      }
    }
    return moves;
  }

  function clampPoint(p) {
    return pt(clamp(p.x, 6, WIDTH - 6), clamp(p.y, 6, HEIGHT - 6));
  }

  function move(state, action) {
    if (!state || !action) return null;
    if (action.type === "reset") return start({});
    const next = snapshot(state);
    let changed = true;
    if (action.type === "vertex" || action.type === "point") {
      const name = action.name || NAMES[action.index];
      if (NAMES.indexOf(name) < 0 || !finite(action.point)) return null;
      next[name] = clampPoint(action.point);
    } else if (action.type === "triangle") {
      for (const name of NAMES) {
        if (!finite(action[name])) return null;
        next[name] = clampPoint(action[name]);
      }
    } else if (action.type === "translate") {
      const dx0 = Number(action.dx) || 0, dy0 = Number(action.dy) || 0;
      const xs = NAMES.map((n) => state[n].x), ys = NAMES.map((n) => state[n].y);
      const dx = clamp(dx0, 6 - Math.min(...xs), WIDTH - 6 - Math.max(...xs));
      const dy = clamp(dy0, 6 - Math.min(...ys), HEIGHT - 6 - Math.max(...ys));
      for (const name of NAMES) next[name] = pt(state[name].x + dx, state[name].y + dy);
    } else if (action.type === "layers") {
      next.layers = clampLayers(action.value);
    } else if (action.type === "option") {
      if (OPTION_KEYS.indexOf(action.key) < 0) return null;
      if (!optionEnabled(state, action.key)) return snapshot(state);
      next[action.key] = Boolean(action.value);
    } else {
      return null;
    }
    if (changed) {
      const out = withForcedOptions(next);
      out.explored = true;
      out.moves = (state.moves || 0) + 1;
      return out;
    }
    return snapshot(state);
  }

  /** A demo has no winner: it is "done" once the player has explored it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, LAYERS_MIN, LAYERS_MAX, QUARTER, NAMES, OPTION_KEYS,
    pt, copy, add, sub, scale, dot, cross, dist, midpoint, finite, clamp,
    perpCW, rotate, intersect, getParallelTo,
    polygonArea, triangleArea,
    start, startPoints, snapshot, geometry, computeLayers,
    clampLayers, optionEnabled, legalMoves, move, result, describe,
    squarePoints,
  };
})();
