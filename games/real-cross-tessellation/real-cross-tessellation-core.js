"use strict";

/*
 * Real Cross Tessellation — the geometry behind Alexander Bogomolny's applet
 * RealCrossTessellation (cut-the-knot.org/Curriculum/Geometry/RealCrossTessellation.shtml,
 * "Hinged Greek Cross Tessellation"). The live page still embeds the Java applet
 * and its short description is intact; it makes no formula claims. John Sharp is
 * credited there only with locating the video the applet was based on, not with
 * the applet's rights.
 *
 * The applet keeps two draggable points A and B. Its Compute method puts
 * C = rotate(A about B by Rotation degrees + 90 degrees) and D = C + A - B, so
 * ABCD is a square when Rotation is 0 and a hinged rhombus afterwards. A Greek
 * cross is formed on each of the segments A->B and B->C: its twelve corners are
 * a chain of unit-length edges that turn alternately by +90 and -90 degrees,
 * with edge length |AB| * cos(atan(1/3)) / 3 = |AB| / sqrt(10). Copies are
 * translated by the diagonals V9-V3 of the two crosses and a third vector that
 * joins the first corners of neighbouring copies, building layer after layer.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data so the page and the tutor can share it. Functions
 * take a position and return a new one; they never change what they are given.
 */
const RealCrossTessellationCore = (() => {
  const WIDTH = 640;              // the applet's 640x460 minus its 48px control row
  const HEIGHT = 412;
  const EDGE = 2;                 // the applet's drag margin
  const OFFSET = 25;              // init()'s fixed half-separation of A and B
  const ANGLE = Math.atan(1 / 3); // the applet's static Angle
  const COS = Math.cos(ANGLE);    // the applet's static Cos
  const N = 12;                   // V[0..11] / W[0..11] in Cross.Form
  const HALF_PI = Math.PI / 2;
  const MAX_ROTATION = 180;       // JScrollBar max 185 minus extent 5
  const MAX_LAYERS = 25;          // SpinnerNumberModel(4, 0, 25, 1)
  const DEFAULT_LAYERS = 4;       // the page's <param name="startLayer" value="4">
  const EXTRA_LAYERS = 21;        // Draw's fixed AddLayer loop
  const COLORS = ["cyan", "blue", "green", "red", "yellow",
    "magenta", "gray", "lightgray", "orange", "pink"];
  // The turn sign used for V[2], V[3], ... in Cross.Form with direction 1.
  const TURNS = [-1, 1, 1, -1, 1, 1, -1, 1, 1, -1];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampInt = (v, lo, hi) => clamp(Math.round(Number(v) || 0), lo, hi);

  function clampPoint(p, width, height) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, width - EDGE), y: clamp(p.y, EDGE, height - EDGE) };
  }

  /** GeoSDoub.Rotate(centre, point, angle, direction), dir = 1 in this applet. */
  function rotate(centre, point, angle, direction) {
    const dir = direction === undefined ? 1 : direction;
    const co = Math.cos(angle), si = Math.sin(angle);
    const dx = point.x - centre.x, dy = point.y - centre.y;
    return {
      x: centre.x + co * dx - dir * si * dy,
      y: centre.y + dir * si * dx + co * dy,
    };
  }

  /** CTKGeometryPlus.Prorate: put point b at distance k from a, or stay at a. */
  function prorate(a, b, k) {
    const d = dist(a, b);
    if (d < 0.1) return { x: a.x, y: a.y };
    const t = k / d;
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  }

  /** The applet's init(): A and B symmetric about the centre, on slope 1/3. */
  function initialPoints(width, height, offset) {
    const off = Number.isFinite(offset) ? offset : OFFSET;
    return {
      A: { x: width / 2 - off, y: height / 2 + off * Math.tan(ANGLE) },
      B: { x: width / 2 + off, y: height / 2 - off * Math.tan(ANGLE) },
    };
  }

  /** A fresh illustration; the page's startLayer parameter supplies nLayers. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const seed = initialPoints(width, height, o.offset);
    return {
      width, height,
      A: o.A && finite(o.A) ? clampPoint(o.A, width, height) : seed.A,
      B: o.B && finite(o.B) ? clampPoint(o.B, width, height) : seed.B,
      rotation: clampInt(o.rotation === undefined ? 0 : o.rotation, 0, MAX_ROTATION),
      nLayers: clampInt(o.nLayers === undefined ? DEFAULT_LAYERS : o.nLayers, 0, MAX_LAYERS),
      colorMode: o.colorMode === "layers" ? "layers" : "one",
      moves: 0,
      explored: false,
    };
  }

  /** Cross.Form(a, b, direction): the twelve corners of one Greek cross. */
  function formCross(a, b, direction) {
    const dir = direction === 1 ? 1 : -1;
    const k = dist(a, b) * COS / 3;
    const v = new Array(N);
    v[0] = { x: a.x, y: a.y };
    v[1] = prorate(a, rotate(a, b, ANGLE, dir), k);
    for (let i = 2; i < N; i++) {
      v[i] = rotate(v[i - 1], v[i - 2], HALF_PI, dir * TURNS[i - 2]);
    }
    return v;
  }

  /** Cross.Translate: every corner moves by k times the translation vector. */
  function translateCross(cross, d, k) {
    const step = k === undefined ? 1 : k;
    return cross.map((p) => ({ x: p.x + d.x * step, y: p.y + d.y * step }));
  }

  /** Cross.Diagonal: V[9] - V[3], the step between neighbouring crosses. */
  const diagonal = (cross) => sub(cross[9], cross[3]);

  /** The applet's AddLayer: grow one more ring from the last two layers. */
  function addLayer(last, previous, stepA, stepB) {
    const n = last.length + 2;
    const sign = ((n + 1) / 2) % 2 === 0 ? -1 : 1;
    const next = new Array(n);
    next[0] = translateCross(last[n - 4], stepA, -sign);
    next[1] = translateCross(last[n - 3], stepB, sign);
    for (let i = 0; i < n - 4; i++) {
      next[i + 2] = translateCross(previous[i], stepB, sign);
    }
    next[n - 2] = translateCross(next[n - 4], stepA, sign);
    next[n - 1] = translateCross(next[n - 3], stepA, sign);
    return next;
  }

  /**
   * The whole drawing, in board units. `layers[0]` has 5 crosses, `layers[1]`
   * 7, then each AddLayer grows the ring by two, exactly as in Draw().
   * `visible` is the ordered list actually shown at this layer count, each
   * entry carrying the palette index the applet's Colors array would use.
   */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) ||
        !Number.isFinite(state.rotation) || !Number.isFinite(state.nLayers)) return null;
    const A = state.A, B = state.B;
    const C = rotate(B, A, state.rotation * Math.PI / 180 + HALF_PI, 1);
    const D = { x: C.x + A.x - B.x, y: C.y + A.y - B.y };
    const X = formCross(A, B, 1);
    const Y = formCross(B, C, 1);
    const d1 = sub(X[9], Y[3]);
    const d2 = sub(Y[9], X[3]);
    const Y1 = translateCross(Y, d1);
    const X1 = translateCross(X, d2);
    const layers = new Array(2 + EXTRA_LAYERS);
    layers[0] = [
      translateCross(Y1, d1, -1),
      translateCross(X, d1),
      translateCross(Y1, d1),
      translateCross(X1, d1),
      translateCross(Y1, d2),
    ];
    const d3 = sub(X[0], layers[0][1][0]);
    layers[1] = new Array(7);
    layers[1][0] = translateCross(X, d2, 2);
    layers[1][1] = translateCross(Y, d2, 1);
    layers[1][6] = translateCross(X, d2, -1);
    layers[1][5] = translateCross(Y, d2, -1);
    layers[1][2] = translateCross(X, d3, 1);
    layers[1][3] = translateCross(layers[1][5], d3);
    layers[1][4] = translateCross(layers[1][6], d3);
    for (let i = 2; i < layers.length; i++) {
      layers[i] = addLayer(layers[i - 1], layers[i - 2], d1, d3);
    }
    if (![...layers.flat().flat(), C, D].every(finite)) return null;

    const one = state.colorMode !== "layers";
    const visible = [];
    const push = (cross, index) => visible.push({ pts: cross, color: one ? 0 : index });
    push(X, 0);
    if (state.nLayers > 0) push(Y, 1);
    if (state.nLayers > 1) { push(Y1, 2); push(X1, 3); }
    // ShowLayers draws layers 0 .. nLayers-2; only 23 layers were built, so
    // the applet's 24 and 25 settings are clamped here instead of throwing.
    const shown = Math.min(state.nLayers - 2, layers.length - 1);
    for (let i = 0; i <= shown; i++) {
      for (const cross of layers[i]) push(cross, (i + 4) % 10);
    }
    return { A, B, C, D, X, Y, X1, Y1, d1, d2, d3, layers, visible };
  }

  /** The moves the player can make on the illustration. */
  function legalMoves(state) {
    return [
      { type: "point", name: "A" }, { type: "point", name: "B" },
      { type: "rotation" }, { type: "layers" }, { type: "color" },
      { type: "reset" },
    ];
  }

  /** The next position, or null for a move the illustration cannot make. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (m.name !== "A" && m.name !== "B") return null;
      const p = clampPoint(m.point, state.width, state.height);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "rotation") {
      if (!Number.isFinite(Number(m.value))) return null;
      next = { ...state, rotation: clampInt(m.value, 0, MAX_ROTATION) };
    } else if (m.type === "layers") {
      if (!Number.isFinite(Number(m.value))) return null;
      next = { ...state, nLayers: clampInt(m.value, 0, MAX_LAYERS) };
    } else if (m.type === "color") {
      if (m.name !== "one" && m.name !== "layers") return null;
      next = { ...state, colorMode: m.name };
    } else if (m.type === "reset") {
      return { ...start({ width: state.width, height: state.height }),
        moves: state.moves + 1, explored: state.explored };
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A demo has no winner: it is finished once the player has moved it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, OFFSET, ANGLE, COS, N, HALF_PI,
    MAX_ROTATION, MAX_LAYERS, DEFAULT_LAYERS, EXTRA_LAYERS, COLORS, TURNS,
    finite, add, sub, mul, dist, clamp, clampPoint, rotate, prorate,
    initialPoints, start, formCross, translateCross, diagonal, addLayer,
    compute, legalMoves, move, result,
  };
})();
