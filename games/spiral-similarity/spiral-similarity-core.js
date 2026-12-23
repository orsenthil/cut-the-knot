"use strict";

/*
 * Spiral Similarity, from Alexander Bogomolny's applet SpiralSimilarity.
 *
 * A spiral similarity turns the plane about a centre and stretches it away
 * from the same centre. The applet holds a list of 1 to 20 of them, applied
 * one after another: shapes you draw are sent through the first, the result
 * through the second, and so on, and every intermediate image is shown.
 *
 * The one idea the code relies on: writing a point as a complex number z, a
 * spiral similarity is z -> c + a(z - c) with a = k * e^(i*turn), so a chain of
 * them is again z -> A*z + B. It is a spiral similarity with centre B/(1-A)
 * unless A = 1, when it is a slide by B.
 *
 * As in the applet, the turn actually applied is the dial's angle rounded to a
 * whole degree; the stretch is not rounded. Angles are positive clockwise on
 * the screen (y points down).
 *
 * DOM-free: one global, SpiralSimilarityCore. A state is plain data and the
 * functions return a new one. Random numbers are passed in as a function.
 */
const SpiralSimilarityCore = (() => {
  const W = 480;
  const H = 440;
  const MIN_SIDES = 3;
  const MAX_SIDES = 20;
  const DEFAULT_SIDES = 5;
  const MIN_SIMS = 1;
  const MAX_SIMS = 20;
  const MAX_SHAPES = 10;
  const SHAPE_RADIUS = 30;
  const MAX_RATIO = 3;
  const TONES = 5;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (v, other) => (Number.isFinite(v) ? v : other);
  const round2 = (v) => Math.round(v * 100) / 100;
  const round4 = (v) => Math.round(v * 10000) / 10000;

  function whole(v, lo, hi, other) {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) ? clamp(n, lo, hi) : other;
  }

  /** The dial reading: -180 (included) to 180 (excluded) degrees. */
  function normDeg(d) {
    let a = ((finite(d, 0) % 360) + 360) % 360;
    if (a >= 180) a -= 360;
    return a;
  }

  /** The angle and ratio set by a knob at (dx, dy) from a dial of radius r. */
  function fromKnob(dx, dy, r) {
    const dist = Math.hypot(dx, dy);
    if (!(dist > 0)) return { deg: 0, k: 0 };
    return { deg: normDeg((Math.atan2(dy, dx) * 180) / Math.PI), k: dist / r };
  }

  /** Where the knob sits, from the dial's centre. */
  function knobOf(sim, r) {
    const t = (sim.deg * Math.PI) / 180;
    return { x: sim.k * r * Math.cos(t), y: sim.k * r * Math.sin(t) };
  }

  /** A new similarity: centre in the middle half of the board, dial 30 degrees, ratio 1. */
  function randomSim(rnd) {
    const x = ((rnd() - 0.5) / 2) * W + Math.trunc(W / 2);
    const y = ((rnd() - 0.5) / 2) * H + Math.trunc(H / 2);
    return { x: Math.round(x), y: Math.round(y), deg: 30, k: 1 };
  }

  function start(rnd) {
    return {
      sides: DEFAULT_SIDES, lines: false, drags: true, sel: 0, made: 0,
      sims: [randomSim(rnd)], shapes: [],
    };
  }

  function copy(s) {
    return {
      sides: s.sides, lines: s.lines, drags: s.drags, sel: s.sel, made: s.made,
      sims: s.sims.map((m) => ({ x: m.x, y: m.y, deg: m.deg, k: m.k })),
      shapes: s.shapes.map((p) => ({ tone: p.tone, pts: p.pts.map((q) => [q[0], q[1]]) })),
    };
  }

  /** The "# Similarities" spinner: new ones are added at the end, old ones dropped from it. */
  function setCount(state, n, rnd) {
    const s = copy(state);
    const count = whole(n, MIN_SIMS, MAX_SIMS, s.sims.length);
    while (s.sims.length < count) s.sims.push(randomSim(rnd));
    s.sims.length = count;
    s.sel = Math.min(s.sel, count - 1);
    return s;
  }

  function setSides(state, n) {
    const s = copy(state);
    s.sides = whole(n, MIN_SIDES, MAX_SIDES, s.sides);
    return s;
  }

  /** The "Add" button: a regular polygon of radius 30, right of the middle. */
  function addShape(state, rnd) {
    if (state.shapes.length >= MAX_SHAPES) return null;
    const s = copy(state);
    const step = 6.283185307179586 / s.sides;
    const cx = Math.trunc(Math.trunc((W * 2) / 3) + rnd() * 30 - 15);
    const cy = Math.trunc(Math.trunc(H / 2) + rnd() * 30 - 15);
    const pts = [];
    for (let i = 0; i < s.sides; i++) {
      pts.push([round2(cx + SHAPE_RADIUS * Math.cos(step * i)), round2(cy + SHAPE_RADIUS * Math.sin(step * i))]);
    }
    s.shapes.push({ tone: s.made % TONES, pts });
    s.made = (s.made + 1) % TONES;
    return s;
  }

  /** The "Remove last" button. */
  function removeShape(state) {
    if (!state.shapes.length) return null;
    const s = copy(state);
    s.shapes.pop();
    return s;
  }

  function select(state, i) {
    const s = copy(state);
    s.sel = whole(i, 0, s.sims.length - 1, s.sel);
    return s;
  }

  function setFlag(state, name, on) {
    if (name !== "lines" && name !== "drags") return null;
    const s = copy(state);
    s[name] = !!on;
    return s;
  }

  function moveCenter(state, i, x, y) {
    if (!state.sims[i]) return null;
    const s = copy(state);
    s.sims[i].x = Math.round(clamp(finite(x, s.sims[i].x), 0, W));
    s.sims[i].y = Math.round(clamp(finite(y, s.sims[i].y), 0, H));
    return s;
  }

  function setDial(state, i, deg, k) {
    if (!state.sims[i]) return null;
    const s = copy(state);
    s.sims[i].deg = normDeg(round4(finite(deg, s.sims[i].deg)));
    s.sims[i].k = clamp(round4(finite(k, s.sims[i].k)), 0, MAX_RATIO);
    return s;
  }

  function moveVertex(state, shape, vertex, x, y) {
    if (!state.shapes[shape] || !state.shapes[shape].pts[vertex]) return null;
    const s = copy(state);
    const p = s.shapes[shape].pts[vertex];
    p[0] = round2(clamp(finite(x, p[0]), 0, W));
    p[1] = round2(clamp(finite(y, p[1]), 0, H));
    return s;
  }

  /** Drag a whole shape; it stops at the edge of the board. */
  function moveShape(state, shape, dx, dy) {
    if (!state.shapes[shape]) return null;
    const s = copy(state);
    const pts = s.shapes[shape].pts;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const mx = clamp(finite(dx, 0), -Math.min(...xs), W - Math.max(...xs));
    const my = clamp(finite(dy, 0), -Math.min(...ys), H - Math.max(...ys));
    for (const p of pts) {
      p[0] = round2(p[0] + mx);
      p[1] = round2(p[1] + my);
    }
    return s;
  }

  /** The whole number of degrees a similarity really turns by. */
  const turnOf = (sim) => Math.floor(sim.deg + 0.5);

  /** One point through one similarity: turn about the centre, then stretch from it. */
  function apply(sim, p) {
    const t = (turnOf(sim) * Math.PI) / 180;
    const c = Math.cos(t), n = Math.sin(t);
    const dx = p[0] - sim.x, dy = p[1] - sim.y;
    return [sim.x + sim.k * (c * dx - n * dy), sim.y + sim.k * (n * dx + c * dy)];
  }

  /** stages(s)[0] are your shapes; stages(s)[i] their images after i similarities. */
  function stages(state) {
    const out = [state.shapes.map((p) => p.pts)];
    for (const sim of state.sims) {
      out.push(out[out.length - 1].map((pts) => pts.map((p) => apply(sim, p))));
    }
    return out;
  }

  /**
   * The chain as one map z -> A z + B.
   * kind: "identity", "slide", "point" (ratio 0: everything lands on one
   * point) or "spiral" (with its single fixed point `center`).
   */
  function composite(sims) {
    let ar = 1, ai = 0, br = 0, bi = 0, turn = 0, k = 1;
    for (const m of sims) {
      const t = (turnOf(m) * Math.PI) / 180;
      const pr = m.k * Math.cos(t), pi = m.k * Math.sin(t);
      const qr = m.x - (pr * m.x - pi * m.y), qi = m.y - (pr * m.y + pi * m.x);
      [ar, ai, br, bi] = [
        pr * ar - pi * ai, pr * ai + pi * ar,
        pr * br - pi * bi + qr, pr * bi + pi * br + qi,
      ];
      turn += turnOf(m);
      k *= m.k;
    }
    turn = normDeg(turn);
    const A = [ar, ai], B = [br, bi];
    if (turn === 0 && Math.abs(k - 1) < 1e-9) {
      const length = Math.hypot(br, bi);
      return { kind: length < 1e-6 ? "identity" : "slide", turn: 0, k: 1, A, B, shift: [br, bi], length, center: null };
    }
    const er = 1 - ar, ei = -ai, d = er * er + ei * ei;
    const center = [(br * er + bi * ei) / d, (bi * er - br * ei) / d];
    return { kind: k === 0 ? "point" : "spiral", turn, k, A, B, shift: null, length: 0, center };
  }

  /** How many images reach outside the board. */
  function outside(state) {
    let n = 0;
    const all = stages(state);
    for (let i = 1; i < all.length; i++) {
      for (const pts of all[i]) {
        if (pts.some((p) => p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H)) n++;
      }
    }
    return n;
  }

  /** A demonstration: nothing is won or lost. */
  const result = () => null;

  return {
    W, H, MIN_SIDES, MAX_SIDES, DEFAULT_SIDES, MIN_SIMS, MAX_SIMS, MAX_SHAPES,
    SHAPE_RADIUS, MAX_RATIO, TONES,
    normDeg, fromKnob, knobOf, randomSim, start, setCount, setSides, addShape,
    removeShape, select, setFlag, moveCenter, setDial, moveVertex, moveShape,
    turnOf, apply, stages, composite, outside, result,
  };
})();
