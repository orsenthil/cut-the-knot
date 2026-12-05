"use strict";

/*
 * Sine Illusion: "Day's Sine Illusion", from Alexander Bogomolny's applet
 * SineIllusion. A row of vertical lines hangs along a sine wave. Every line
 * has the same length, yet they look longer where the wave is flat (its top
 * and bottom) and shorter where it is steep. Three sliders set the length of
 * the lines, the margin left above and below, and the space between lines.
 *
 * The one idea the code relies on is SineIllusionCanvas.Draw: with half the
 * canvas height H, half a line a = A*H/100, margin b = B*H/100 and wave
 * height c = H - a - b, the line at column x runs from
 *   y1 = round(c * (1 - sin(x * 2*PI / (width - 3))) + b)
 * down to y2 = round(y1 + 2a). So y2 - y1 never depends on x.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SineIllusionCore, so the page loads it with
 * a plain <script> and porting/check-sine-illusion.mjs loads it in Node.
 * Positions are plain data, and functions return a new position without
 * changing what they were given.
 */
const SineIllusionCore = (() => {
  // The page embeds the applet at 500x400; the slider panel takes 60 pixels
  // and CTK's imprint 10, which leaves this canvas.
  const VIEW = { width: 500, height: 330 };

  // The applet's three AWT scrollbars. A Scrollbar's largest value is its
  // maximum minus the size of its thumb: 110 - 10, 110 - 10 and 40 - 2.
  const RANGES = {
    length: { min: 0, max: 100, start: 10 },  // field A
    margin: { min: 0, max: 100, start: 10 },  // field B
    spacing: { min: 1, max: 38, start: 5 },   // field a
  };
  const NAMES = ["length", "margin", "spacing"];

  // Rounding to whole pixels can push an end one unit past the edge; only
  // more than that counts as a line running off the picture.
  const SLACK = 1;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** A whole number in the slider's range, or `fallback` if v is no number. */
  function setting(name, v, fallback) {
    const r = RANGES[name];
    if (v === null || v === "" || !Number.isFinite(Number(v))) return fallback;
    return clamp(Math.round(Number(v)), r.min, r.max);
  }

  /** The opening picture; options may set any of the three sliders. */
  function start(options) {
    const o = options || {};
    const state = { moves: 0, explored: false };
    for (const name of NAMES) state[name] = setting(name, o[name], RANGES[name].start);
    return state;
  }

  /** A new position with one slider moved; the same one if nothing changes. */
  function withSetting(state, name, value) {
    if (!NAMES.includes(name)) return state;
    const v = setting(name, value, state[name]);
    if (v === state[name]) return state;
    return { ...state, [name]: v, moves: state.moves + 1, explored: true };
  }

  /**
   * The picture: SineIllusionCanvas.Draw for a canvas of the given size.
   * `lines` holds {x, y1, y2} in canvas pixels, y downwards.
   */
  function compute(state, size) {
    const width = size ? size.width : VIEW.width;
    const height = size ? size.height : VIEW.height;
    const half = Math.trunc(height / 2); // Java integer division
    const step = 2 * Math.PI / (width - 3);
    const a = state.length * half / 100;
    const b = state.margin * half / 100;
    const amplitude = half - a - b;
    const lines = [];
    for (let x = 1; x < width - 2; x += state.spacing) {
      const s = Math.sin(x * step);
      const y1 = Math.round(amplitude * (1 - s) + b) + 0; // + 0 turns -0 into 0
      const y2 = Math.round(y1 + 2 * a) + 0;
      lines.push({ x, y1, y2 });
    }
    const cut = lines.filter((l) => l.y1 < -SLACK || l.y2 > height + SLACK).length;
    const visible = lines.map((l) => Math.max(0, Math.min(height, l.y2) - Math.max(0, l.y1)));
    return {
      width, height, half, step, a, b, amplitude, lines,
      lineLength: Math.round(2 * a),
      flat: Math.abs(amplitude) < 1e-9,
      cut,
      shortestVisible: visible.length ? Math.min(...visible) : 0,
      longestVisible: visible.length ? Math.max(...visible) : 0,
      // The band's width at right angles to the wave, where it is steepest, as
      // a fraction of the line length (1 where the wave is flat).
      narrowest: narrowing(amplitude * step),
    };
  }

  /** cos of the angle of a slope: 1 / sqrt(1 + m^2). */
  function narrowing(slope) {
    return 1 / Math.sqrt(1 + slope * slope);
  }

  /** Slope of the wave (screen units, y downwards) at column x. */
  function slopeAt(d, x) {
    return -d.amplitude * d.step * Math.cos(x * d.step);
  }

  /**
   * How far apart the two edges of the band are at column x, measured at right
   * angles to them: the distance between the two parallel tangent lines.
   */
  function bandWidth(d, x) {
    return 2 * d.a * narrowing(slopeAt(d, x));
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, RANGES, NAMES, SLACK,
    start, withSetting, compute, slopeAt, bandWidth, narrowing, result,
  };
})();
