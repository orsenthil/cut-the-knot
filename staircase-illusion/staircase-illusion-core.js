"use strict";

/*
 * Staircase Illusion, after Alexander Bogomolny's applet StaircaseIlluson.
 *
 * The picture is a ribbon of 2N parallelograms joined along their long edges.
 * Every face has the same long side (C, -E); the short side alternates between
 * the two steps (A1, B1) and (A2, B2). The ribbon therefore marches down-right
 * while all its long edges point up-right, exactly like a staircase drawn in an
 * oblique projection. With no right angles, no overlapping faces and no other
 * depth clue, the same outline can be read as stairs seen from above or from
 * below: reading the ribbon from the far end swaps the roles of the two short
 * sides. Darkening one set of faces or the other tips which reading the eye
 * prefers.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, StaircaseIllusionCore, so the page loads it
 * with a plain <script> and porting/check-staircase-illusion.mjs loads it in
 * Node. The position is plain data (numbers and a flag), so it can be saved
 * and handed to the tutor as it is.
 */
const StaircaseIllusionCore = (() => {
  /* The six scroll bars are 0..200 in the applet and divided by 100; the
   * spinner N is 1..10; the three shading checkboxes are exclusive. */
  const LIMITS = {
    A1: { min: 0, max: 2, step: 0.01, start: 1 },
    B1: { min: 0, max: 2, step: 0.01, start: 1 },
    A2: { min: 0, max: 2, step: 0.01, start: 1 },
    B2: { min: 0, max: 2, step: 0.01, start: 1 },
    C: { min: 0, max: 2, step: 0.01, start: 1 },
    E: { min: 0, max: 2, step: 0.01, start: 1 },
    N: { min: 1, max: 10, step: 1, start: 5 },
    shade: { values: [0, 1, 2], start: 0 },
  };
  const SLIDERS = ["A1", "B1", "A2", "B2", "C", "E"];

  function clampOption(name, value) {
    const lim = LIMITS[name];
    if (!lim || lim.values) return value;
    let n = Number(value);
    if (!Number.isFinite(n)) return lim.start;
    n = Math.max(lim.min, Math.min(lim.max, n));
    if (name === "N") return Math.floor(n);
    return Math.round(n * 100) / 100;
  }

  function clampShade(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return LIMITS.shade.start;
    return Math.max(0, Math.min(2, n));
  }

  /** The position a picture starts from. */
  function start(options) {
    const o = options || {};
    const state = { explored: !!o.explored };
    for (const name of SLIDERS) {
      state[name] = clampOption(name, o[name] === undefined ? LIMITS[name].start : o[name]);
    }
    state.N = clampOption("N", o.N === undefined ? LIMITS.N.start : o.N);
    state.shade = o.shade === undefined ? LIMITS.shade.start : clampShade(o.shade);
    return state;
  }

  /** Back to the starting picture, keeping whether it has been explored. */
  function reset(state) {
    return start({ explored: state.explored });
  }

  /** The position after changing one option, or the same position if it is not one. */
  function withOption(state, name, value) {
    if (!(name in LIMITS)) return state;
    const next = Object.assign({}, state);
    next[name] = name === "shade" ? clampShade(value) : clampOption(name, value);
    next.explored = true;
    return next;
  }

  /* The applet's integer quantities, from Draw():
   *   a1 = (int)(m*A1/80)   b1 = (int)(m*B1/20)   a2 = (int)(m*A2/40)
   *   b2 = (int)(m*B2/20)   c  = (int)(w*C/2)     e  = (int)(w*E/10)
   *   x0 = (w - N*(b2+a1) - c) / 2   y0 = (h - N*(b1+a2) + e) / 2
   * with m = min(w, h) and Java's truncation toward zero, which Math.trunc
   * reproduces. */
  function metrics(state, width, height) {
    const w = Math.trunc(Number(width));
    const h = Math.trunc(Number(height));
    const m = Math.min(w, h);
    const a1 = Math.trunc((m * state.A1) / 80);
    const b1 = Math.trunc((m * state.B1) / 20);
    const a2 = Math.trunc((m * state.A2) / 40);
    const b2 = Math.trunc((m * state.B2) / 20);
    const c = Math.trunc((w * state.C) / 2);
    const e = Math.trunc((w * state.E) / 10);
    const x0 = Math.trunc((w - state.N * (b2 + a1) - c) / 2);
    const y0 = Math.trunc((h - state.N * (b1 + a2) + e) / 2);
    return { width: w, height: h, m, a1, b1, a2, b2, c, e, x0, y0 };
  }

  /* Which faces are filled. The applet fills every face once a shading is
   * picked, with gray on one of the two faces of each step and lightGray on
   * the other; Shade #1 and Shade #2 swap them. "dark" stands for gray and
   * "light" for lightGray. */
  function tone(shade, index) {
    if (shade === 0) return "none";
    const dark = shade === 1 ? index % 2 === 0 : index % 2 === 1;
    return dark ? "dark" : "light";
  }

  /** The faces of the picture, in the order the applet draws them. */
  function layout(state, width, height) {
    const m = metrics(state, width, height);
    const quads = [];
    let x = m.x0;
    let y = m.y0;
    for (let step = 0; step < state.N; step++) {
      for (let kind = 0; kind < 2; kind++) {
        const dx = kind === 0 ? m.a1 : m.b2;
        const dy = kind === 0 ? m.b1 : m.a2;
        quads.push({
          index: quads.length,
          step: step,
          kind: kind,
          points: [
            { x: x, y: y },
            { x: x + dx, y: y + dy },
            { x: x + dx + m.c, y: y + dy - m.e },
            { x: x + m.c, y: y - m.e },
          ],
          tone: tone(state.shade, quads.length),
        });
        x += dx;
        y += dy;
      }
    }
    return { metrics: m, quads: quads, end: { x: x, y: y } };
  }

  /** "done" once the picture has been changed, else null: nothing is won. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /** One plain sentence about the current picture. */
  function describe(state, width, height) {
    const m = metrics(state, width, height);
    const across = m.a1 + m.b2;
    const down = m.b1 + m.a2;
    let shade;
    if (state.shade === 0) shade = "No faces are shaded.";
    else if (state.shade === 1) shade = "Shade #1 darkens the first face of each step.";
    else shade = "Shade #2 darkens the second face of each step.";
    const steps = state.N === 1 ? "1 step" : state.N + " steps";
    return steps + ", each " + across + " across and " + down + " down; every long edge is " +
      m.c + " across and rises " + m.e + ". " + shade;
  }

  return {
    LIMITS: LIMITS,
    SLIDERS: SLIDERS,
    start: start,
    reset: reset,
    withOption: withOption,
    metrics: metrics,
    layout: layout,
    tone: tone,
    result: result,
    describe: describe,
  };
})();
