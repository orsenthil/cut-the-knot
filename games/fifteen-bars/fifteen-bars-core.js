"use strict";

/*
 * Fifteen Bars, from Alexander Bogomolny's applet FifteenBars: the
 * Clifford-Cayley "fundamental theorem of three-bar motion".
 *
 * Through a point 7 of triangle ABC draw the parallels to the three sides.
 * They cut off three small triangles 127, 347 and 567, each a copy of ABC,
 * and leave three parallelograms. The 15 sides are rods and the 10 corners
 * are swivel joints. Turn the small triangles about 7, let the
 * parallelograms follow, and ABC keeps its shape.
 *
 * The code keeps the ten joints as they are. A swivel turns one small
 * triangle rigidly about 7 and rebuilds the two parallelograms beside it:
 * the corner of a parallelogram is the sum of its two sides from 7.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. A position is plain data and no function changes its argument.
 */
const FifteenBarsCore = (() => {
  /** Board units. */
  const SIZE = 400;
  /** Twice the area under which ABC counts as flat. */
  const FLAT = 100;
  const NAMES = ["A", "B", "C", "1", "2", "3", "4", "5", "6", "7"];
  const SETUP_POINTS = ["A", "B", "C", "7"];
  const SWIVEL_POINTS = ["1", "2", "3", "4", "5", "6"];
  const BARS = [
    ["B", "1"], ["B", "6"], ["1", "2"], ["1", "7"], ["6", "7"],
    ["6", "5"], ["2", "C"], ["2", "7"], ["C", "3"], ["3", "7"],
    ["3", "4"], ["4", "7"], ["4", "A"], ["A", "5"], ["5", "7"],
  ];
  const TRIANGLES = [["7", "1", "2"], ["7", "3", "4"], ["7", "5", "6"]];
  const FLAGS = ["color", "colorABC", "outline", "names"];

  /*
   * What follows when joint k is swung: its mate in the same small triangle
   * lies at the signed angle `turn * angle[at]` from it, and the two
   * parallelograms k-7-q-v and mate-7-s-w get new far corners v and w.
   * (The applet turns joint 6's mate by angle A; it has to be angle C.)
   */
  const SWING = {
    1: { mate: "2", q: "6", v: "B", s: "3", w: "C", at: "A", turn: 1 },
    2: { mate: "1", q: "3", v: "C", s: "6", w: "B", at: "A", turn: -1 },
    3: { mate: "4", q: "2", v: "C", s: "5", w: "A", at: "B", turn: 1 },
    4: { mate: "3", q: "5", v: "A", s: "2", w: "C", at: "B", turn: -1 },
    5: { mate: "6", q: "4", v: "A", s: "1", w: "B", at: "C", turn: 1 },
    6: { mate: "5", q: "1", v: "B", s: "4", w: "A", at: "C", turn: -1 },
  };

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const len = (p) => Math.hypot(p.x, p.y);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const mid = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const rotate = (p, a) =>
    pt(p.x * Math.cos(a) - p.y * Math.sin(a), p.x * Math.sin(a) + p.y * Math.cos(a));
  const signedAngle = (v, p, q) =>
    Math.atan2(cross(sub(p, v), sub(q, v)), dot(sub(p, v), sub(q, v)));

  /** Twice the signed area of the triangle pqr. */
  const area2 = (p, q, r) => cross(sub(q, p), sub(r, p));

  /** The weights of o on the corners of ABC, or null if ABC is flat. */
  function weights(p) {
    const whole = area2(p.A, p.B, p.C);
    if (Math.abs(whole) < FLAT) return null;
    const o = p["7"];
    return [
      area2(o, p.B, p.C) / whole,
      area2(o, p.C, p.A) / whole,
      area2(o, p.A, p.B) / whole,
    ];
  }

  /** The ten joints with 1..6 where the parallels through 7 cut the sides. */
  function parallels(A, B, C, O) {
    const p = { A: { ...A }, B: { ...B }, C: { ...C }, 7: { ...O } };
    const [a, b, c] = weights(p);
    p["1"] = add(O, mul(sub(B, A), a));
    p["2"] = add(O, mul(sub(C, A), a));
    p["3"] = add(O, mul(sub(C, B), b));
    p["4"] = add(O, mul(sub(A, B), b));
    p["5"] = add(O, mul(sub(A, C), c));
    p["6"] = add(O, mul(sub(B, C), c));
    return p;
  }

  /** The position set up from corners A, B, C and the point 7. */
  function setUp(state, A, B, C, O) {
    return {
      ...state,
      points: parallels(A, B, C, O),
      angles: { A: signedAngle(A, B, C), B: signedAngle(B, C, A), C: signedAngle(C, A, B) },
      base: sub(B, A),
    };
  }

  /** The applet's opening: three points of a circle, 7 weighted 1 : 2 : 3. */
  function start() {
    const mm = SIZE / 2, r = Math.floor(SIZE / 3);
    const on = (a) => pt(mm + r * Math.cos(a), mm + r * Math.sin(a));
    const A = on(-1.6), B = on(-4.0), C = on(-0.2);
    const O = mul(add(add(A, mul(B, 2)), mul(C, 3)), 1 / 6);
    return setUp(
      { mode: "swivel", color: false, colorABC: false, outline: false, names: true, last: null },
      A, B, C, O);
  }

  /** The joints that can be dragged in this mode. */
  const draggable = (state) => (state.mode === "setup" ? SETUP_POINTS : SWIVEL_POINTS);

  function setMode(state, mode) {
    if (mode !== "setup" && mode !== "swivel") return null;
    return { ...state, mode, last: null };
  }

  function setFlag(state, flag, on) {
    if (!FLAGS.includes(flag)) return null;
    return { ...state, [flag]: Boolean(on) };
  }

  /** Swings joint k towards `target`, keeping it at its distance from 7. */
  function swing(state, k, target) {
    const rule = SWING[k];
    const p = state.points, O = p["7"];
    const radius = len(sub(p[k], O));
    const towards = sub(target, O);
    if (radius < 1e-6 || len(towards) < 1e-9) return null;
    const spoke = mul(towards, radius / len(towards));
    const next = {};
    for (const n of NAMES) next[n] = { ...p[n] };
    next[k] = add(O, spoke);
    const turned = rotate(spoke, rule.turn * state.angles[rule.at]);
    const mateRadius = len(sub(p[rule.mate], O));
    next[rule.mate] = add(O, mul(turned, mateRadius / radius));
    next[rule.v] = sub(add(next[k], next[rule.q]), O);
    next[rule.w] = sub(add(next[rule.mate], next[rule.s]), O);
    return { ...state, points: next, last: k };
  }

  /** The position after dragging joint `name` to `to`, or null if refused. */
  function move(state, name, to) {
    if (!draggable(state).includes(name)) return null;
    if (!to || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return null;
    if (state.mode === "swivel") return swing(state, name, to);

    const p = state.points;
    const corners = { A: p.A, B: p.B, C: p.C };
    let O = p["7"];
    if (name === "7") {
      O = to;
    } else {
      // A dragged corner takes 7 with it: same weights as before.
      const w = weights(p);
      corners[name] = to;
      if (w) {
        O = add(add(mul(corners.A, w[0]), mul(corners.B, w[1])), mul(corners.C, w[2]));
      }
    }
    if (Math.abs(area2(corners.A, corners.B, corners.C)) < FLAT) return null;
    return { ...setUp(state, corners.A, corners.B, corners.C, O), last: name };
  }

  /** Swivel mode: turns joint k about 7 by `radians` (clockwise on screen). */
  function turn(state, k, radians) {
    if (state.mode !== "swivel" || !SWIVEL_POINTS.includes(k)) return null;
    const O = state.points["7"];
    return swing(state, k, add(O, rotate(sub(state.points[k], O), radians)));
  }

  /**
   * What the picture shows: ABC's size against the last set up (1 = as set
   * up), how far it has turned since then in degrees, and the triangle on
   * the midpoints of 23, 45 and 61.
   */
  function measure(state) {
    const p = state.points;
    const side = sub(p.B, p.A);
    const scale = len(side) / len(state.base);
    const turned = scale < 1e-6 ? 0
      : (Math.atan2(cross(state.base, side), dot(state.base, side)) * 180) / Math.PI;
    return {
      scale,
      turn: turned,
      midpoints: [mid(p["2"], p["3"]), mid(p["4"], p["5"]), mid(p["6"], p["1"])],
      flat: weights(p) === null,
    };
  }

  /** Nothing is won or lost here. */
  const result = () => null;

  return {
    SIZE, FLAT, NAMES, BARS, TRIANGLES, SETUP_POINTS, SWIVEL_POINTS, FLAGS,
    start, draggable, setMode, setFlag, move, turn, measure, weights, signedAngle, result,
  };
})();
