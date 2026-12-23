"use strict";

/*
 * Illusion 2 — Alexander Bogomolny's Illusion2 applet (cut-the-knot.org).
 *
 * The applet paints one striped sheet of slanted parallelograms, then paints
 * the same sheet again into an image three fifths of the board's size, centred
 * on the middle, and lays it over the first. With "Same direction" unchecked
 * the small copy is slanted the opposite way; where the two families cross,
 * the eye reads a twist and a bulge that are not in the picture. Every edge of
 * every stripe is straight: nothing is bent, and the two copies are the same
 * drawing at the same scale, one of them clipped.
 *
 * The one idea the code relies on: a stripe is a fixed parallelogram
 *     (x, -H), (x + Width, -H), (x + Width + dx, H), (x + dx, H)
 * with dx = round(2H / tan(angle)), repeated every Dist + Width while
 * x <= W + |dx|. The inner copy uses the same formula with the angle negated
 * (or not), drawn into a 3/5-size window.
 *
 * The applet's own page is gone (the address .../Geometry/Illusion2 answers
 * 404 and the Wayback Machine has no copy), so this port is read from the
 * bytecode in classes/Illusion2.zip. Two harmless leftovers of that bytecode:
 * the canvas's Side field is set to 100 and never used, and reset() computes
 * min(width, height)/3 into a local and throws it away.
 *
 * This file is the picture's logic and nothing else: no document, no window,
 * no storage. It defines one global, Illusion2Core, so the page loads it with a
 * plain <script> and porting/check-illusion-2.mjs loads it in Node.
 *
 * The position is plain data (numbers, booleans, strings), so it can be saved
 * and handed to the tutor as it is. Functions take a position and return a new
 * one; they do not change what they are given.
 */
const Illusion2Core = (() => {
  /** The applet's parameter info: WIDTH "(400 will do)", HEIGHT "(300 will do)". */
  const VIEW = { width: 400, height: 300 };

  /**
   * Illusion2Panel: new Scrollbar(HORIZONTAL, value, visible, minimum, maximum)
   * for Dist, Angle and Width, in that order.
   */
  const SCROLLBARS = {
    dist: { value: 20, visible: 5, min: 1, max: 50 },
    angle: { value: 45, visible: 8, min: 15, max: 95 },
    width: { value: 10, visible: 6, min: 5, max: 50 },
  };

  /**
   * AWT clamps a scrollbar's value to [minimum, maximum - visibleAmount] (the
   * thumb must stay inside its trough), so these are the values a player can
   * really reach by dragging: 1..45, 15..87 and 5..44.
   */
  const LIMITS = {
    dist: [1, 45],
    angle: [15, 87],
    width: [5, 44],
  };

  /** Illusion2Canvas's constructor fields; the two checkboxes start unchecked. */
  const START = { dist: 20, angle: 45, width: 10, fgr: false, dir: false };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** A real AWT scrollbar's fields, straight from its five constructor ints. */
  function scrollbar(args) {
    return { value: args[1], visible: args[2], min: args[3], max: args[4] };
  }

  /** What a scrollbar can actually report: [minimum, maximum - visibleAmount]. */
  function limitOf(sb) {
    return [sb.min, sb.max - sb.visible];
  }

  /** Integer scrollbar values only; bad or missing input keeps the old value. */
  function clampParam(name, value) {
    const lim = LIMITS[name];
    if (!lim || value === null || value === undefined || value === "") return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return clamp(Math.trunc(n), lim[0], lim[1]);
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const state = { ...START, touches: 0 };
    for (const name of ["dist", "angle", "width"]) {
      if (o[name] !== undefined) {
        const v = clampParam(name, o[name]);
        if (v !== null) state[name] = v;
      }
    }
    for (const name of ["fgr", "dir"]) {
      if (o[name] !== undefined) state[name] = Boolean(o[name]);
    }
    return state;
  }

  /** One option changes; the old position is not touched. */
  function setParam(state, name, value) {
    const v = clampParam(name, value);
    if (v === null || !(name in state) || state[name] === v) return state;
    return { ...state, [name]: v, touches: state.touches + 1 };
  }

  /** One checkbox changes ("fgr" is White/Black, "dir" is Same direction). */
  function setFlag(state, name, value) {
    if (name !== "fgr" && name !== "dir") return state;
    const on = Boolean(value);
    if (state[name] === on) return state;
    return { ...state, [name]: on, touches: state.touches + 1 };
  }

  /** An illustration has no win and no loss. */
  function result() {
    return null;
  }

  const theta = (state) => (state.angle * Math.PI) / 180;

  /**
   * DrawLines(g, b): when DIR is off, the b=false pass (the small inner copy)
   * negates the angle; when DIR is on, both passes keep it.
   */
  function passAngle(state, which) {
    const a = theta(state);
    if (state.dir) return a;
    return which === "outer" ? a : -a;
  }

  /** (int)Math.round(2 * height / Math.tan(a)): the shear over the full 2H. */
  function shear(state, which, height) {
    return Math.round((2 * height) / Math.tan(passAngle(state, which)));
  }

  /**
   * One DrawLines call: the stripe is built once at x = -|dx| and translated
   * by Dist + Width until its left edge passes W + |dx|.
   */
  function pass(state, which, size) {
    const s = size || VIEW;
    const dx = shear(state, which, s.height);
    const step = state.dist + state.width;
    const startX = -Math.abs(dx);
    const reach = s.width + Math.abs(dx);
    const stripe = [
      { x: startX, y: -s.height },
      { x: startX + state.width, y: -s.height },
      { x: startX + state.width + dx, y: s.height },
      { x: startX + dx, y: s.height },
    ];
    const polygons = [];
    for (let x = startX; x <= reach; x += step) {
      const shift = x - startX;
      polygons.push(stripe.map((p) => ({ x: p.x + shift, y: p.y })));
    }
    return { dx, step, startX, reach, polygons };
  }

  /**
   * init() makes an image width*3/5 by height*3/5; update() draws it at
   * (W/2 - iw/2, H/2 - ih/2). Java's int division truncates toward zero.
   */
  function innerRect(size) {
    const s = size || VIEW;
    const width = Math.trunc((s.width * 3) / 5);
    const height = Math.trunc((s.height * 3) / 5);
    return {
      x: Math.trunc(s.width / 2) - Math.trunc(width / 2),
      y: Math.trunc(s.height / 2) - Math.trunc(height / 2),
      width,
      height,
    };
  }

  /**
   * DrawLines' colour choice: the big sheet is white and the small one black
   * (or the other way round when FGR is ticked). The port maps white to the
   * site's paper and black to its ink, so both themes keep the contrast.
   */
  function colors(state) {
    return state.fgr
      ? { outer: "ink", inner: "paper" }
      : { outer: "paper", inner: "ink" };
  }

  /** The entire picture, in board units, exactly as the applet's methods draw it. */
  function geometry(state, size) {
    const s = size || VIEW;
    return {
      size: { width: s.width, height: s.height },
      outer: pass(state, "outer", s),
      inner: pass(state, "inner", s),
      rect: innerRect(s),
      border: { x: 0, y: 0, width: s.width - 1, height: s.height - 1 },
      colors: colors(state),
    };
  }

  return {
    VIEW, SCROLLBARS, LIMITS, START,
    clamp, scrollbar, limitOf, clampParam,
    start, setParam, setFlag, result,
    theta, passAngle, shear, pass, innerRect, colors, geometry,
  };
})();
