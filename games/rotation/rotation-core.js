"use strict";

/*
 * Rotation: the logic of Alexander Bogomolny's applet Rotation
 * (classes/Rotation.zip; embedded at 600 x 550 on
 * cut-the-knot.org/Curriculum/Geometry/Rotation.shtml before the page moved to
 * GeoGebra).
 *
 * The player adds regular polygons and carries them through a chain of 1 to 20
 * rotations: the picture after rotation 1 is turned by rotation 2, and so on.
 * Each rotation has a centre that can be dragged and a dial whose point rides
 * on a circle of radius 30 and sets the angle.
 *
 * The key idea is the applet's own arithmetic (RotationCanvas$Transform
 * .PerformTransform and GeoSDoub.Rotate): the centre is cut to whole pixels,
 * the dial's angle is rounded to whole degrees, and every vertex p goes to
 *   c + (cos a (px-cx) - sin a (py-cy), sin a (px-cx) + cos a (py-cy)).
 * The y axis points down the screen, so a positive angle turns clockwise.
 *
 * Math.random is replaced by a counted, seeded stream, so that a position is
 * plain data. This file is the logic only: no document, no window, no
 * storage, one global. Functions take a position and return a new one.
 */
const RotationCore = (() => {
  const WIDTH = 600;                     // <applet width=600 height=550>
  const HEIGHT = 500;                    // the height left above the control rows
  const MIN_N = 1, MAX_N = 20;           // RotationPanel: NSpin(1, 20, 1)
  const MIN_SIDES = 3, MAX_SIDES = 20;   // RotationPanel: PSpin(3, 20, 5)
  const DEFAULT_SIDES = 5;
  const DIAL_RADIUS = 30;                // Reset: 40 - 10
  const GON_RADIUS = 30;                 // AddNGon
  const HIT_RADIUS = 5;                  // SetDrawingParams(5, blue)
  const DEG = Math.PI / 180;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const onBoard = (p) => ({ x: clamp(p.x, 0, WIDTH), y: clamp(p.y, 0, HEIGHT) });
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const isIndex = (i, n) => Number.isInteger(i) && i >= 0 && i < n;
  const inRange = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

  /** The k-th number in [0, 1) of the stream with this seed. */
  function random(seed, k) {
    let h = (Math.imul(seed ^ 0x5bd1e995, 0x27d4eb2d) + Math.imul(k + 1, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /** GeoSDoub.Rotate(centre, point, degrees * PI / 180, 1). */
  function rotate(c, p, degrees) {
    const t = degrees * DEG, co = Math.cos(t), si = Math.sin(t);
    return {
      x: c.x + co * (p.x - c.x) - si * (p.y - c.y),
      y: c.y + si * (p.x - c.x) + co * (p.y - c.y),
    };
  }

  /**
   * The angle of a dial whose point is dragged towards (dx, dy), measured from
   * the dial's middle: GeoSDoub.ComputeSignedAngle against the eastward arm, in
   * degrees between -180 and 180. Null at the very middle, which has no
   * direction.
   */
  function dialAngle(dx, dy) {
    const d = Math.hypot(dx, dy);
    if (!(d > 0) || !Number.isFinite(d)) return null;
    const a = Math.acos(clamp(dx / d, -1, 1)) / DEG;
    return dy > 0 ? a : -a;
  }

  /** Where the dial's point sits, relative to the dial's middle. */
  function dialPoint(degrees) {
    return { x: DIAL_RADIUS * Math.cos(degrees * DEG), y: DIAL_RADIUS * Math.sin(degrees * DEG) };
  }

  /** The same direction, written between -180 (excluded) and 180. */
  function wrapDegrees(a) {
    let w = a % 360;
    if (w > 180) w -= 360;
    if (w <= -180) w += 360;
    return w + 0; // never -0
  }

  // The dial's constructor puts the point at (r sin 60, r cos 60): 30 degrees.
  const START_ANGLE = dialAngle(DIAL_RADIUS * Math.sin(60 * DEG), DIAL_RADIUS * Math.cos(60 * DEG));

  /** Reset's new rotation: a centre in the middle half of the picture. */
  function newRotation(seed, draws) {
    const x = (random(seed, draws) - 0.5) / 2 * WIDTH + Math.floor(WIDTH / 2);
    const y = (random(seed, draws + 1) - 0.5) / 2 * HEIGHT + Math.floor(HEIGHT / 2);
    return { rotation: { centre: { x, y }, angle: START_ANGLE }, draws: draws + 2 };
  }

  /** AddNGon: a regular polygon of radius 30, right of the middle, in a random colour. */
  function newShape(sides, seed, draws) {
    const cx = Math.trunc(Math.floor(WIDTH * 2 / 3) + random(seed, draws) * 30 - 15);
    const cy = Math.trunc(Math.floor(HEIGHT / 2) + random(seed, draws + 1) * 30 - 15);
    const step = 2 * Math.PI / sides;
    const points = [];
    for (let j = 0; j < sides; j++) {
      points.push({ x: cx + GON_RADIUS * Math.cos(step * j), y: cy + GON_RADIUS * Math.sin(step * j) });
    }
    const byte = (f) => Math.floor(Math.fround(f) * 255 + 0.5);
    const color = [
      byte(random(seed, draws + 2)),
      byte((random(seed, draws + 3) + 1) / 2),
      byte(random(seed, draws + 4)),
    ];
    return { shape: { color, points }, draws: draws + 5 };
  }

  /** The applet's opening picture: one rotation and no shape. */
  function start(options) {
    const o = options || {};
    const seed = Number.isInteger(o.seed) ? o.seed >>> 0 : 1;
    const first = newRotation(seed, 0);
    return {
      seed,
      draws: first.draws,
      sides: DEFAULT_SIDES,
      rotations: [first.rotation],
      shapes: [],
      lines: false,
      showDrags: true,
      moves: 0,
    };
  }

  /** What a rotation really does: whole-pixel centre, whole-degree angle. */
  function effective(r) {
    return {
      centre: { x: Math.trunc(r.centre.x), y: Math.trunc(r.centre.y) },
      degrees: Math.round(r.angle) + 0,
    };
  }

  /** stages[0] is the shapes themselves, stages[i] their image after i rotations. */
  function compute(state) {
    const rotations = state.rotations.map(effective);
    const stages = [state.shapes.map((s) => s.points)];
    for (const r of rotations) {
      stages.push(stages[stages.length - 1].map((pts) => pts.map((p) => rotate(r.centre, p, r.degrees))));
    }
    return { rotations, stages };
  }

  /**
   * The whole chain as one motion. Angles are whole degrees, so whether the
   * turns cancel is decided exactly. The map is z -> R(total) z + t.
   */
  function composition(state) {
    const rotations = state.rotations.map(effective);
    let total = 0, t = { x: 0, y: 0 };
    for (const r of rotations) {
      t = rotate(r.centre, t, r.degrees);
      total += r.degrees;
    }
    const turn = wrapDegrees(total);
    if (turn === 0) {
      if (Math.hypot(t.x, t.y) < 1e-7) return { kind: "identity", turn, total, shift: { x: 0, y: 0 } };
      return { kind: "translation", turn, total, shift: t };
    }
    // Solve (I - R) c = t for the one point that stays put.
    const co = Math.cos(turn * DEG), si = Math.sin(turn * DEG);
    const a = 1 - co, det = a * a + si * si;
    return {
      kind: "rotation", turn, total, shift: t,
      centre: { x: (a * t.x - si * t.y) / det, y: (si * t.x + a * t.y) / det },
    };
  }

  /** java.awt.Polygon.inside on the vertices rounded to whole pixels. */
  function inside(points, p) {
    let odd = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const ax = Math.round(points[i].x), ay = Math.round(points[i].y);
      const bx = Math.round(points[j].x), by = Math.round(points[j].y);
      if ((ay > p.y) !== (by > p.y) && p.x < ax + (p.y - ay) * (bx - ax) / (by - ay)) odd = !odd;
    }
    return odd;
  }

  const middle = (points) => ({
    x: points.reduce((s, p) => s + p.x, 0) / points.length,
    y: points.reduce((s, p) => s + p.y, 0) / points.length,
  });

  /**
   * What a press at p takes hold of (mousePressed): a centre, else a corner,
   * else a whole shape; among equals the one added last. Corners answer even
   * when "drag controls" is off, as in the applet. `slack`, if larger than the
   * applet's 5 pixels, is extra reach for a finger: it only applies when the
   * applet's own rule finds no point, and it leaves the middle of a shape to
   * the shape.
   */
  function pick(state, p, slack) {
    const points = [];
    for (let i = state.rotations.length - 1; i >= 0; i--) {
      points.push({ hit: { kind: "centre", index: i }, at: state.rotations[i].centre });
    }
    for (let s = state.shapes.length - 1; s >= 0; s--) {
      for (let v = state.shapes[s].points.length - 1; v >= 0; v--) {
        points.push({ hit: { kind: "vertex", shape: s, index: v }, at: state.shapes[s].points[v], owner: s });
      }
    }
    const exact = points.find((c) => sqDist(c.at, p) < HIT_RADIUS * HIT_RADIUS);
    if (exact) return exact.hit;
    let shape = -1;
    for (let s = state.shapes.length - 1; s >= 0 && shape < 0; s--) {
      if (inside(state.shapes[s].points, p)) shape = s;
    }
    if (slack > HIT_RADIUS) {
      let best = null;
      for (const c of points) {
        const d = sqDist(c.at, p);
        if (d < slack * slack && (!best || d < best.d)) best = { d, c };
      }
      if (best && (shape < 0 || best.d < sqDist(middle(state.shapes[shape].points), p))) return best.c.hit;
    }
    return shape < 0 ? null : { kind: "shape", shape };
  }

  /** The next position, or null for a move that is refused or changes nothing. */
  function move(state, m) {
    if (!state || !m) return null;
    const next = (patch) => Object.assign({}, state, patch, { moves: state.moves + 1 });
    const withRotation = (i, patch) => state.rotations.map((r, k) => (k === i ? Object.assign({}, r, patch) : r));
    const withShape = (s, points) => state.shapes.map((sh, k) => (k === s ? { color: sh.color, points } : sh));

    switch (m.type) {
      case "n": {
        if (!inRange(m.value, MIN_N, MAX_N) || m.value === state.rotations.length) return null;
        const rotations = state.rotations.slice(0, m.value);
        let draws = state.draws;
        while (rotations.length < m.value) {
          const made = newRotation(state.seed, draws);
          rotations.push(made.rotation);
          draws = made.draws;
        }
        return next({ rotations, draws });
      }
      case "sides":
        if (!inRange(m.value, MIN_SIDES, MAX_SIDES) || m.value === state.sides) return null;
        return next({ sides: m.value });
      case "add": {
        const made = newShape(state.sides, state.seed, state.draws);
        return next({ shapes: state.shapes.concat([made.shape]), draws: made.draws });
      }
      case "remove":
        if (!state.shapes.length) return null;
        return next({ shapes: state.shapes.slice(0, -1) });
      case "toggle":
        if (m.name !== "lines" && m.name !== "showDrags") return null;
        return next({ [m.name]: !state[m.name] });
      case "centre":
        if (!isIndex(m.index, state.rotations.length) || !isPoint(m.point)) return null;
        return next({ rotations: withRotation(m.index, { centre: onBoard(m.point) }) });
      case "dial": { // the dial's point dragged towards m.point, relative to the dial's middle
        if (!isIndex(m.index, state.rotations.length) || !isPoint(m.point)) return null;
        const angle = dialAngle(m.point.x, m.point.y);
        if (angle === null) return null;
        return next({ rotations: withRotation(m.index, { angle }) });
      }
      case "angle": // the keyboard's way of putting the dial's point somewhere
        if (!isIndex(m.index, state.rotations.length) || !Number.isFinite(m.value)) return null;
        return next({ rotations: withRotation(m.index, { angle: wrapDegrees(m.value) }) });
      case "vertex": {
        const sh = isIndex(m.shape, state.shapes.length) ? state.shapes[m.shape] : null;
        if (!sh || !isIndex(m.index, sh.points.length) || !isPoint(m.point)) return null;
        return next({ shapes: withShape(m.shape, sh.points.map((p, k) => (k === m.index ? onBoard(m.point) : p))) });
      }
      case "shape": { // a whole polygon slid by (dx, dy), stopping at the edge
        const sh = isIndex(m.shape, state.shapes.length) ? state.shapes[m.shape] : null;
        if (!sh || !Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
        const limit = (d, values, size) => clamp(d,
          Math.min(0, -Math.min(...values)), Math.max(0, size - Math.max(...values)));
        const dx = limit(m.dx, sh.points.map((p) => p.x), WIDTH);
        const dy = limit(m.dy, sh.points.map((p) => p.y), HEIGHT);
        if (!dx && !dy) return null;
        return next({ shapes: withShape(m.shape, sh.points.map((p) => ({ x: p.x + dx, y: p.y + dy }))) });
      }
      case "reset": {
        // A fresh opening picture; the stream runs on, so the centre is new.
        const first = newRotation(state.seed, state.draws);
        return next({ draws: first.draws, sides: DEFAULT_SIDES, rotations: [first.rotation],
          shapes: [], lines: false, showDrags: true });
      }
      default:
        return null;
    }
  }

  /**
   * The position as saved for the player's record: coordinates to two places,
   * and no more shapes than fit in the record's 8,000 characters (the applet
   * puts no limit on Add). `shapeCount` is always the true number.
   */
  function snapshot(state, limit) {
    const max = limit || 7500;
    const round = (v) => Math.round(v * 100) / 100;
    const point = (p) => [round(p.x), round(p.y)];
    const out = {
      sides: state.sides,
      lines: state.lines,
      showDrags: state.showDrags,
      moves: state.moves,
      rotations: state.rotations.map((r) => {
        const e = effective(r);
        return { centre: point(r.centre), degrees: e.degrees };
      }),
      shapeCount: state.shapes.length,
      shapes: [],
    };
    let size = JSON.stringify(out).length;
    for (const s of state.shapes) {
      const points = s.points.map(point);
      size += JSON.stringify(points).length + 1;
      if (size > max) break;
      out.shapes.push(points);
    }
    return out;
  }

  return {
    WIDTH, HEIGHT, MIN_N, MAX_N, MIN_SIDES, MAX_SIDES, DEFAULT_SIDES,
    DIAL_RADIUS, GON_RADIUS, HIT_RADIUS, START_ANGLE,
    random, rotate, dialAngle, dialPoint, wrapDegrees, newRotation, newShape,
    start, effective, compute, composition, inside, pick, move, snapshot,
  };
})();
