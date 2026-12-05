"use strict";

/*
 * Unfolding Spirals Illusion, from Alexander Bogomolny's applet SpiralIllusion
 * (the idea is Akiyoshi Kitaoka's).
 *
 * The picture is made of bands of thin concentric rings. Every ring is cut
 * into 2N equal arcs coloured black, white, grey, black, white, grey ...,
 * and each ring is turned by 0.92 of an arc against the ring outside it, one
 * way in the first band, the other way in the second, and so on. The turned
 * arcs line up into slanting stripes, and the true circles look like spirals.
 *
 * The geometry is the applet's: SpiralIllusionCanvas.Reset, the Ring
 * constructor and the polygon that Lacuna's path iterator walks. The number
 * N is three times the first scrollbar, so the three colours always close up.
 * When there are more rings than room, radii go below zero; the applet then
 * draws a ring flipped through the middle while its iterator still has at
 * least one step, draws nothing at zero or minus one steps, and below that
 * its iterator never finishes. This core simply leaves those rings out.
 *
 * No document and no window: porting/check-spiral-illusion.mjs runs it in Node.
 */
const SpiralIllusionCore = (() => {
  // The applet's canvas on its page: 640 wide, 460 high less the 72px panel
  // of scrollbars and the 10px imprint line.
  const WIDTH = 640, HEIGHT = 378;
  const CX = Math.trunc(WIDTH / 2), CY = Math.trunc(HEIGHT / 2);
  const RADIUS = Math.round(Math.min(WIDTH, HEIGHT) / 2.5 - 20); // 131
  const TURN = 0.92; // how far each ring is turned, in arcs
  const COLOURS = ["black", "white", "grey"];

  // java.awt.Scrollbar(value, visible, min, max) reaches min .. max - visible.
  const OPTIONS = {
    pieces: { min: 1, max: 25 }, // N = 3 * pieces; a ring has 2N arcs
    rings: { min: 2, max: 25 },  // rings in a band (M)
    width: { min: 1, max: 25 },  // width of a ring (W)
    bands: { min: 1, max: 9 },   // bands (S)
    gap: { min: 0, max: 5 },     // space between bands, in ring widths (G)
  };
  // The applet's canvas starts with W = 4 (its scrollbar shows 3).
  const DEFAULTS = { pieces: 15, rings: 12, width: 4, bands: 2, gap: 2 };

  function clampOption(key, value) {
    const o = OPTIONS[key];
    const v = Math.round(Number(value));
    if (!Number.isFinite(v)) return DEFAULTS[key];
    return Math.max(o.min, Math.min(o.max, v));
  }

  function start(options) {
    const state = { edges: false, changes: 0 };
    for (const key of Object.keys(OPTIONS)) {
      state[key] = options && options[key] !== undefined
        ? clampOption(key, options[key]) : DEFAULTS[key];
    }
    return state;
  }

  /** {type:"option", key, value}, {type:"edges"} or {type:"reset"}. */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "option") {
      if (!Object.prototype.hasOwnProperty.call(OPTIONS, m.key)) return null;
      const value = clampOption(m.key, m.value);
      if (value === state[m.key]) return null;
      return { ...state, [m.key]: value, changes: state.changes + 1 };
    }
    if (m.type === "edges") {
      return { ...state, edges: !state.edges, changes: state.changes + 1 };
    }
    if (m.type === "reset") {
      return { ...start(), changes: state.changes + 1 };
    }
    return null;
  }

  /** A picture has nothing to win; it counts as explored after one change. */
  function result(state) {
    return state.changes > 0 ? "done" : null;
  }

  /** The rings in the order the applet paints them. */
  function rings(state) {
    const N = 3 * state.pieces;
    const list = [];
    let r = RADIUS;
    for (let band = 0; band < state.bands; band++) {
      for (let k = 0; k < state.rings; k++) {
        list.push({
          band, k, N,
          outer: r - k * state.width,
          inner: r - (k + 1) * state.width,
          turn: k * TURN * (band % 2 === 0 ? 1 : -1),
        });
      }
      r -= (state.rings + state.gap) * state.width;
    }
    return list;
  }

  /** Arc i of a ring: its two end angles (radians, clockwise on screen). */
  function arcAngles(ring, i) {
    const step = Math.PI / ring.N;
    return [(ring.turn + i) * step, (ring.turn + i + 1) * step];
  }

  const colourOf = (i) => COLOURS[i % 3];

  /** The applet's number of straight steps along each curved side of an arc. */
  function steps(ring, i) {
    const [a, b] = arcAngles(ring, i);
    return Math.round(180 * (b - a) / Math.PI * ring.inner / 400) + 1;
  }

  /**
   * The polygon the applet fills for arc i, in canvas coordinates: along the
   * inner radius one way, back along the outer. null where the applet draws
   * nothing (no steps, or fewer, which only happens past the middle).
   */
  function arcPolygon(ring, i) {
    const n = steps(ring, i);
    if (n < 1) return null;
    const [a, b] = arcAngles(ring, i);
    const points = [];
    for (let j = 0; j < 2 * n + 2; j++) {
      let angle, r;
      if (j < n + 1) {
        angle = a + j * (b - a) / n;
        r = ring.inner;
      } else {
        angle = b - (j - n - 1) * (b - a) / n;
        r = ring.outer;
      }
      points.push({
        x: Math.fround(CX + r * Math.cos(angle)),
        y: Math.fround(CY + r * Math.sin(angle)),
      });
    }
    return points;
  }

  /** "whole", "crossing" (over the middle), "flipped" (past it) or "left-out". */
  function ringKind(ring) {
    if (ring.inner >= 0) return "whole";
    let drawn = false;
    for (let i = 0; i < 2 * ring.N && !drawn; i++) drawn = steps(ring, i) >= 1;
    if (!drawn) return "left-out";
    return ring.outer > 0 ? "crossing" : "flipped";
  }

  function summary(state) {
    const count = { whole: 0, crossing: 0, flipped: 0, "left-out": 0 };
    const list = rings(state);
    for (const ring of list) count[ringKind(ring)]++;
    const last = list[list.length - 1];
    return {
      total: list.length,
      arcs: 2 * 3 * state.pieces,
      whole: count.whole,
      crossing: count.crossing,
      flipped: count.flipped,
      leftOut: count["left-out"],
      hole: Math.max(0, last.inner),
    };
  }

  const many = (n, word) => n + " " + word + (n === 1 ? "" : "s");

  /** What is in the picture, in words. */
  function status(state) {
    const s = summary(state);
    let text = many(state.bands, "band") + " of " + state.rings + " rings, " +
      s.arcs + " pieces in each ring. ";
    if (s.whole === s.total) {
      text += "All " + s.total + " rings are true circles around one centre.";
    } else {
      text += "Only " + s.whole + " of the " + s.total + " rings fit outside the middle";
      const rest = [];
      if (s.crossing) rest.push(s.crossing + " drawn across it");
      if (s.flipped) rest.push(s.flipped + " drawn flipped through it");
      if (s.leftOut) rest.push(s.leftOut + " left out");
      text += "; of the others, " + rest.join(", ") + ".";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, CX, CY, RADIUS, TURN, COLOURS, OPTIONS, DEFAULTS,
    clampOption, start, move, result, rings, arcAngles, colourOf, steps,
    arcPolygon, ringKind, summary, status,
  };
})();
