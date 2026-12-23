"use strict";

/*
 * Reflection — the geometry behind Alexander Bogomolny's Java applet
 * Reflection (cut-the-knot.org/Curriculum/Geometry/Reflection.shtml). The live
 * page still embeds that applet.
 *
 * The applet keeps a list of mirror lines (axes) and a list of polygons. On
 * every repaint it walks the axes in order, reflecting the current polygons in
 * each one by reflecting their vertices, so the last picture is the image of
 * the polygon under the whole chain. ReflectPointInLine in the applet is
 * GeoSDoub.Rotate(m2, P, 2 * ComputeAngle(m2, P, m1), FindOrientation(...));
 * here the identical point is computed as 2 * foot - P, which the logic test
 * checks against a second, literal transcription over a whole integer grid.
 *
 * The option ranges, the opening bands for the axes, the squeeze-to-the-border
 * rule, AddNGon's centre/radius/angle step and the one-axis Reset quirk all
 * come from the bytecode. Random choices use a seeded generator (the applet
 * uses Math.random) so the opening picture and the tests are reproducible.
 * No document, no window, no storage: one plain-data global for page and tutor.
 */
const ReflectionCore = (() => {
  // ReflectionCanvas.init()/reset() work in applet pixels. The SVG board uses
  // the same proportions: 400 by 280, with the 40-pixel top/bottom bands.
  const WIDTH = 400;
  const HEIGHT = 280;
  const BAND = 40;
  const BOUNDS = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
  // ReflectionPanel.SetSpin(NSpin, NEdit, 1, 20, 1) and
  // SetSpin(PSpin, PEdit, 3, 20, 5).
  const AXIS_MIN = 1;
  const AXIS_MAX = 20;
  const AXIS_DEFAULT = 1;
  const VERTEX_MIN = 3;
  const VERTEX_MAX = 20;
  const VERTEX_DEFAULT = 5;
  const POLY_CENTER = { x: (2 * WIDTH) / 3, y: HEIGHT / 2 };
  const POLY_RADIUS = 30;
  // MoveableLineAdvanced.SqueezeIn treats |dx| < 0.1 as a vertical line.
  const VERTICAL_EPS = 0.1;
  const PARALLEL_EPS = 1; // GeoSDoub.Intersect: |det| >= 1
  const DEFAULT_SEED = 0x5eed1234;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampInt(value, lo, hi, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return clamp(Math.round(n), lo, hi);
  }

  function inside(p) {
    return {
      x: clamp(p.x, BOUNDS.x, BOUNDS.x + BOUNDS.width),
      y: clamp(p.y, BOUNDS.y, BOUNDS.y + BOUNDS.height),
    };
  }

  /* xorshift32; same stream as the test's transcription of the applet. */
  function nextRandom(seed) {
    let s = seed >>> 0;
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return { value: s / 4294967296, seed: s };
  }

  function takeRandom(seed, count) {
    const values = [];
    let s = seed >>> 0;
    for (let i = 0; i < count; i++) {
      const r = nextRandom(s);
      values.push(r.value);
      s = r.seed;
    }
    return { values, seed: s };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its |det| < 1 NaN branch. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindOrientation(c,a,b): +1 iff the signed area is positive. */
  function orientation(c, a, b) {
    // GeoSDoub.FindOrientation(a,b,c): c.x(a.y-b.y) + a.x(b.y-c.y) +
    // b.x(c.y-a.y), +1 when positive and -1 otherwise (zero included).
    const signed = c.x * (a.y - b.y) + a.x * (b.y - c.y) + b.x * (c.y - a.y);
    return signed > 0 ? 1 : -1;
  }

  /**
   * MoveableLineAdvanced.SqueezeIn: extend a line to the canvas border. The
   * near-vertical branch, the four edges in the applet's order, the 1-unit
   * intersection guard and the corner fallbacks are all kept.
   */
  function squeezeAxis(axis) {
    const a = axis.a, b = axis.b;
    if (Math.abs(b.x - a.x) < VERTICAL_EPS) {
      return { a: { x: b.x, y: BOUNDS.y - 5 }, b: { x: b.x, y: BOUNDS.y + BOUNDS.height + 5 } };
    }
    const candidates = [];
    const addEdge = (p, q, test) => {
      const hit = intersect(a, b, p, q);
      if (finite(hit) && test(hit)) candidates.push(hit);
    };
    // top: x between left and right
    addEdge({ x: BOUNDS.x, y: BOUNDS.y }, { x: BOUNDS.x + BOUNDS.width, y: BOUNDS.y },
      (p) => p.x >= BOUNDS.x && p.x <= BOUNDS.x + BOUNDS.width);
    // right: y between top and bottom
    addEdge({ x: BOUNDS.x + BOUNDS.width, y: BOUNDS.y + BOUNDS.height },
      { x: BOUNDS.x + BOUNDS.width, y: BOUNDS.y },
      (p) => p.y >= BOUNDS.y && p.y <= BOUNDS.y + BOUNDS.height);
    // bottom: x between left and right
    addEdge({ x: BOUNDS.x, y: BOUNDS.y + BOUNDS.height },
      { x: BOUNDS.x + BOUNDS.width, y: BOUNDS.y + BOUNDS.height },
      (p) => p.x >= BOUNDS.x && p.x <= BOUNDS.x + BOUNDS.width);
    // left: y between top and bottom
    addEdge({ x: BOUNDS.x, y: BOUNDS.y },
      { x: BOUNDS.x, y: BOUNDS.y + BOUNDS.height },
      (p) => p.y >= BOUNDS.y && p.y <= BOUNDS.y + BOUNDS.height);
    const center = { x: BOUNDS.x + BOUNDS.width / 2, y: BOUNDS.y + BOUNDS.height / 2 };
    let i = 0;
    while (candidates.length < 2 && i < 2) {
      candidates.push({ x: BOUNDS.x + i * BOUNDS.width, y: BOUNDS.y + i * BOUNDS.height });
      i++;
    }
    let p = candidates[0] || { ...a };
    let q = candidates[1] || { ...b };
    if (orientation(a, b, center) !== orientation(p, q, center)) {
      const swap = p; p = q; q = swap;
    }
    return { a: p, b: q };
  }

  /** One axis exactly as Reset() builds it: a top-band and a bottom-band dot. */
  function randomAxis(seed) {
    const r = takeRandom(seed, 4);
    const a = { x: r.values[0] * WIDTH, y: r.values[1] * BAND };
    const b = {
      x: r.values[2] * WIDTH,
      y: r.values[3] * BAND + HEIGHT - BAND,
    };
    return { axis: squeezeAxis({ a, b }), seed: r.seed };
  }

  /**
   * ReflectionCanvas.Reset(): if there is exactly one axis and N is also 1,
   * Clear() first; then add or remove axes until the count equals N.
   */
  function resetAxes(state, target) {
    const n = clampInt(target, AXIS_MIN, AXIS_MAX, AXIS_DEFAULT);
    let axes = state.axes.slice();
    let seed = state.seed >>> 0;
    if (axes.length === 1 && n === 1) axes = [];
    while (axes.length < n) {
      const made = randomAxis(seed);
      axes.push(made.axis);
      seed = made.seed;
    }
    while (axes.length > n) axes.pop();
    return { ...state, axes, axisCount: n, seed };
  }

  /** Reflection of a point in the line through a and b (2*foot - P). */
  function reflectPoint(p, axis) {
    if (!finite(p) || !finite(axis && axis.a) || !finite(axis && axis.b)) {
      return { x: NaN, y: NaN };
    }
    const dx = axis.b.x - axis.a.x, dy = axis.b.y - axis.a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return { x: NaN, y: NaN };
    const t = ((p.x - axis.a.x) * dx + (p.y - axis.a.y) * dy) / len2;
    return {
      x: 2 * (axis.a.x + t * dx) - p.x,
      y: 2 * (axis.a.y + t * dy) - p.y,
    };
  }

  /** ReflectInLine(): a new polygon whose every vertex has been reflected. */
  function reflectShape(shape, axis) {
    return {
      vertices: shape.vertices.map((p) => reflectPoint(p, axis)),
      color: shape.color.slice(),
    };
  }

  /**
   * DrawReflections(): one list of images per axis. Each list is the current
   * set of polygons after that reflection; the last one is the final image.
   */
  function images(state) {
    const stages = [];
    let current = state.shapes.map((s) => ({
      vertices: s.vertices.map((p) => ({ x: p.x, y: p.y })),
      color: s.color.slice(),
    }));
    for (const axis of state.axes) {
      current = current.map((shape) => reflectShape(shape, axis));
      stages.push(current.map((shape) => ({
        vertices: shape.vertices.map((p) => ({ x: p.x, y: p.y })),
        color: shape.color.slice(),
      })));
    }
    return stages;
  }

  /** AddNGon(p): centre (2W/3, H/2), radius 30, first vertex at angle 0. */
  function addShape(state, count) {
    const p = clampInt(count === undefined ? state.vertexCount : count,
      VERTEX_MIN, VERTEX_MAX, VERTEX_DEFAULT);
    const r = takeRandom(state.seed, 3);
    const vertices = [];
    const step = (2 * Math.PI) / p;
    for (let i = 0; i < p; i++) {
      const angle = step * i;
      vertices.push({
        x: POLY_CENTER.x + POLY_RADIUS * Math.cos(angle),
        y: POLY_CENTER.y + POLY_RADIUS * Math.sin(angle),
      });
    }
    const shape = { vertices, color: r.values };
    return {
      ...state,
      vertexCount: p,
      shapes: state.shapes.concat([shape]),
      seed: r.seed,
    };
  }

  /** The position a new picture starts from: one axis, no polygons. */
  function start(options) {
    const o = options || {};
    let state = {
      axes: [],
      shapes: [],
      axisCount: clampInt(o.axisCount, AXIS_MIN, AXIS_MAX, AXIS_DEFAULT),
      vertexCount: clampInt(o.vertexCount, VERTEX_MIN, VERTEX_MAX, VERTEX_DEFAULT),
      showHandles: o.showHandles !== false,
      seed: Number.isFinite(o.seed) ? o.seed >>> 0 : DEFAULT_SEED,
      originSeed: Number.isFinite(o.seed) ? o.seed >>> 0 : DEFAULT_SEED,
      moves: 0,
      explored: false,
    };
    state = resetAxes(state, state.axisCount);
    if (o.addShape) state = addShape(state, o.vertexCount);
    return state;
  }

  /** Every move the player can make from this position. */
  function legalMoves(state) {
    const moves = [
      { type: "add" }, { type: "remove" }, { type: "squeeze" },
      { type: "handles" }, { type: "reset" },
    ];
    for (let n = AXIS_MIN; n <= AXIS_MAX; n++) moves.push({ type: "axisCount", value: n });
    for (let p = VERTEX_MIN; p <= VERTEX_MAX; p++) moves.push({ type: "vertexCount", value: p });
    for (let i = 0; i < state.axes.length; i++) {
      const axis = state.axes[i];
      for (const end of ["a", "b", "mid"]) {
        moves.push({
          type: "axis", axis: i, end,
          point: end === "mid"
            ? { x: (axis.a.x + axis.b.x) / 2, y: (axis.a.y + axis.b.y) / 2 }
            : axis[end],
        });
      }
    }
    for (let i = 0; i < state.shapes.length; i++) {
      for (let j = 0; j < state.shapes[i].vertices.length; j++) {
        moves.push({ type: "vertex", shape: i, vertex: j, point: state.shapes[i].vertices[j] });
      }
    }
    return moves;
  }

  /** Apply one move; return null when the move is not legal. Never mutates. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "axis") {
      const i = m.axis, end = m.end;
      if (!Number.isInteger(i) || i < 0 || i >= state.axes.length ||
          (end !== "a" && end !== "b" && end !== "mid") || !finite(m.point)) return null;
      let axes;
      if (end === "mid") {
        // The applet's PARALLEL drag shifts both endpoints by the same delta.
        const axis = state.axes[i];
        const old = { x: (axis.a.x + axis.b.x) / 2, y: (axis.a.y + axis.b.y) / 2 };
        const target = inside(m.point);
        const dx = target.x - old.x, dy = target.y - old.y;
        axes = state.axes.map((line, k) => k === i ? {
          a: inside({ x: axis.a.x + dx, y: axis.a.y + dy }),
          b: inside({ x: axis.b.x + dx, y: axis.b.y + dy }),
        } : line);
      } else {
        axes = state.axes.map((axis, k) => k === i
          ? { ...axis, [end]: inside(m.point) } : axis);
      }
      next = { ...state, axes };
    } else if (m.type === "vertex") {
      const i = m.shape, j = m.vertex;
      if (!Number.isInteger(i) || i < 0 || i >= state.shapes.length ||
          !Number.isInteger(j) || j < 0 || j >= state.shapes[i].vertices.length ||
          !finite(m.point)) return null;
      next = {
        ...state,
        shapes: state.shapes.map((shape, k) => k === i
          ? { ...shape, vertices: shape.vertices.map((p, v) => v === j ? inside(m.point) : p) }
          : shape),
      };
    } else if (m.type === "axisCount") {
      next = resetAxes(state, m.value);
    } else if (m.type === "vertexCount") {
      const p = clampInt(m.value, VERTEX_MIN, VERTEX_MAX, state.vertexCount);
      next = { ...state, vertexCount: p };
    } else if (m.type === "handles") {
      next = { ...state, showHandles: m.value === undefined ? !state.showHandles : !!m.value };
    } else if (m.type === "add") {
      next = addShape(state, state.vertexCount);
    } else if (m.type === "remove") {
      if (state.shapes.length === 0) return null; // the applet disables Remove
      next = { ...state, shapes: state.shapes.slice(0, -1) };
    } else if (m.type === "squeeze") {
      next = { ...state, axes: state.axes.map(squeezeAxis) };
    } else if (m.type === "reset") {
      // There is no Reset in the applet; this restores its opening picture
      // while keeping the option choices, as in the other illustrated ports.
      next = start({
        axisCount: state.axisCount, vertexCount: state.vertexCount,
        showHandles: state.showHandles, seed: state.originSeed,
      });
    } else return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing can be won: the picture counts as explored after the first move. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The plain-data snapshot saved for the player's record and the tutor. */
  function position(state) {
    return {
      axes: state.axes.map((axis) => ({ a: { ...axis.a }, b: { ...axis.b } })),
      shapes: state.shapes.map((shape) => ({
        vertices: shape.vertices.map((p) => ({ ...p })), color: shape.color.slice(),
      })),
      axisCount: state.axisCount,
      vertexCount: state.vertexCount,
      showHandles: state.showHandles,
    };
  }

  return {
    WIDTH, HEIGHT, BAND, BOUNDS, AXIS_MIN, AXIS_MAX, AXIS_DEFAULT,
    VERTEX_MIN, VERTEX_MAX, VERTEX_DEFAULT, POLY_CENTER, POLY_RADIUS,
    VERTICAL_EPS, PARALLEL_EPS, DEFAULT_SEED,
    clamp, clampInt, finite, inside, nextRandom, takeRandom,
    intersect, orientation, squeezeAxis, randomAxis, resetAxes,
    reflectPoint, reflectShape, images, addShape, start, legalMoves, move, result, position,
  };
})();
