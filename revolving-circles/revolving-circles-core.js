"use strict";

/*
 * Revolving Circles — the geometry behind Alexander Bogomolny's Java applet
 * RevolvingCircles (cut-the-knot.org/Curriculum/Geometry/RevolvingCircles.shtml;
 * the live page still embeds the applet).
 *
 * The picture is two concentric rings of four-sided tiles. Reset() builds one
 * rhombus for each ring from the side A = 12: the small one uses A/4 and
 * A*sqrt(3)/4 as half-diagonals, the larger, two-tone one uses
 * (A + ShadeW)/4 and (A + ShadeW)*sqrt(3)/4. DrawIShape/DrawEShape rotate
 * copies of those rhombi about the centre by 2*pi*i/N and paint the two
 * triangles of the larger rhombus in contrasting shades, then cover the
 * middle with the small rhombus. A black 10-by-10 dot marks the centre.
 * Inner rhombi sit at radius R + DR - DF, outer ones at R + DR, with
 * R = min(width,height)*7/20 and integer division throughout. The two rings
 * have opposite slants, which is the Pinna-Brelstaff rotation illusion.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data, so the page and the tutor can share it. The five
 * slider ranges come from java.awt.Scrollbar(orientation, value, visible,
 * minimum, maximum) and its setValues clamp; the four checkboxes and their
 * enabled/disabled rule come from RevolvingCirclesVPanel.itemStateChanged.
 */

const RevolvingCirclesCore = (() => {
  // RevolvingCirclesCanvas.init/Reset: a 400 by 300 applet, A = 12.
  const WIDTH = 400;
  const HEIGHT = 300;
  const A = 12;
  const DOT_HALF = 5;                       // Draw(): S2 = 5, a 10x10 oval
  const APPLET_INFO = "Name: RevolvingCircles CTK Applet\r\nAuthor: Alexander Bogomolny";

  // RevolvingCirclesPanel: Scrollbar(HORIZONTAL, value, visible, minimum,
  // maximum). A scrollbar's usable top value is maximum - visible.
  const SCROLLBARS = {
    niShapes: { value: 30, visible: 5, minimum: 20, maximum: 50 },
    neShapes: { value: 40, visible: 5, minimum: 20, maximum: 70 },
    shadeW:   { value: 4,  visible: 1, minimum: 4,  maximum: 12 },
    dr:       { value: 20, visible: 2, minimum: 0,  maximum: 40 },
    df:       { value: 40, visible: 5, minimum: 30, maximum: 80 },
  };
  const NUMBERS = Object.keys(SCROLLBARS);
  const FLAGS = ["showI", "internal", "showE", "external"];

  /** java.awt.Scrollbar.setValues(value, visible, minimum, maximum). */
  function scrollbarRange(key) {
    const s = SCROLLBARS[key];
    const minimum = s.minimum;
    const maximum = s.maximum <= minimum ? minimum + 1 : s.maximum;
    let visible = s.visible;
    if (visible > maximum - minimum) visible = maximum - minimum;
    if (visible < 1) visible = 1;
    let value = s.value;
    if (value < minimum) value = minimum;
    if (value > maximum - visible) value = maximum - visible;
    return { minimum, maximum: maximum - visible, visible, value };
  }

  const RANGES = {};
  for (const key of NUMBERS) {
    const r = scrollbarRange(key);
    RANGES[key] = { min: r.minimum, max: r.maximum };
  }

  /** The centre handle stays on the board far enough in for both dots to show. */
  const CENTER_LIMIT = { minX: 80, maxX: 240, minY: 90, maxY: 210 };

  const DEFAULTS = {
    niShapes: SCROLLBARS.niShapes.value,
    neShapes: SCROLLBARS.neShapes.value,
    shadeW: SCROLLBARS.shadeW.value,
    dr: SCROLLBARS.dr.value,
    df: SCROLLBARS.df.value,
    showI: true,     // Checkbox("Inner", true)
    internal: false, // Checkbox("light"), unchecked
    showE: true,     // Checkbox("Outer", true)
    external: false, // Checkbox("light"), unchecked
  };

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function clampOption(key, value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return SCROLLBARS[key].value;
    return clamp(Math.round(n), RANGES[key].min, RANGES[key].max);
  }

  function clampCenter(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      return { x: WIDTH / 2, y: HEIGHT / 2 };
    }
    return {
      x: clamp(Math.round(p.x), CENTER_LIMIT.minX, CENTER_LIMIT.maxX),
      y: clamp(Math.round(p.y), CENTER_LIMIT.minY, CENTER_LIMIT.maxY),
    };
  }

  /** The position a new picture starts from. */
  function start(options = {}) {
    const state = { ...DEFAULTS, center: { x: WIDTH / 2, y: HEIGHT / 2 }, explored: false };
    for (const key of NUMBERS) {
      if (options[key] !== undefined) state[key] = clampOption(key, options[key]);
    }
    for (const key of FLAGS) {
      if (options[key] !== undefined) state[key] = Boolean(options[key]);
    }
    if (options.center) state.center = clampCenter(options.center);
    return state;
  }

  /** RevolvingCirclesCanvas.init(): int arithmetic, min(width,height)*7/20. */
  function radius(state) {
    return Math.floor(Math.min(WIDTH, HEIGHT) * 7 / 20);
  }

  /** Reset()'s four intermediate doubles, with Java's integer division first. */
  function sizes(state) {
    const total = A + state.shadeW;
    return {
      smallU: Math.trunc(A / 4),
      smallV: A * Math.sqrt(3) / 4,
      bigU: Math.trunc(total / 4),
      bigV: total * Math.sqrt(3) / 4,
      R: radius(state),
    };
  }

  /** The four vertices Reset() stores in IiShape/IShape/EiShape/EShape. */
  function baseRhombus(state, ring, big) {
    const s = sizes(state);
    const u = big ? s.bigU : s.smallU;
    const v = big ? s.bigV : s.smallV;
    const c = s.R + state.dr - (ring === "inner" ? state.df : 0);
    if (ring === "inner") {
      return [
        { x: -3 * u, y: v + c }, { x: -u, y: -v + c },
        { x: 3 * u, y: -v + c }, { x: u, y: v + c },
      ];
    }
    return [
      { x: -3 * u, y: -v + c }, { x: u, y: -v + c },
      { x: 3 * u, y: v + c }, { x: -u, y: v + c },
    ];
  }

  /** RevolvingCirclesCanvas.Rotate(points, cos, sin). */
  function rotate(points, cos, sin) {
    return points.map((p) => ({
      x: p.x * cos - p.y * sin,
      y: p.x * sin + p.y * cos,
    }));
  }

  function rotateBy(points, angle) {
    return rotate(points, Math.cos(angle), Math.sin(angle));
  }

  /**
   * Every rhombus in paint order: all inner ones first, then all outer ones.
   * DrawIShape/DrawEShape fill the triangles (0,1,2) and (2,3,0) of the big
   * rhombus in opposite shades, then fill the small rhombus in a third shade.
   */
  function shapes(state) {
    const out = [];
    const add = (ring, count, light) => {
      const bigBase = baseRhombus(state, ring, true);
      const smallBase = baseRhombus(state, ring, false);
      for (let i = 0; i < count; i++) {
        const angle = 2 * Math.PI * i / count;
        const big = rotateBy(bigBase, angle);
        out.push({
          ring,
          index: i,
          count,
          angle,
          halves: [[big[0], big[1], big[2]], [big[2], big[3], big[0]]],
          core: rotateBy(smallBase, angle),
          light,
        });
      }
    };
    if (state.showI) add("inner", state.niShapes, state.internal);
    if (state.showE) add("outer", state.neShapes, state.external);
    return out;
  }

  /** FillPoly rounds each point to an integer and adds the picture centre. */
  function pixel(points, center) {
    return points.map((p) => ({
      x: Math.round(p.x) + center.x,
      y: Math.round(p.y) + center.y,
    }));
  }

  /** Exactly the polygons Draw() would fill, in order, in board units. */
  function drawList(state) {
    return shapes(state).map((s) => ({
      ring: s.ring,
      index: s.index,
      halves: [pixel(s.halves[0], state.center), pixel(s.halves[1], state.center)],
      core: pixel(s.core, state.center),
      light: s.light,
    }));
  }

  /** The black spot at (cx, cy) that the page asks you to fix your gaze on. */
  function centerDot(state) {
    return { x: state.center.x - DOT_HALF, y: state.center.y - DOT_HALF,
      size: 2 * DOT_HALF };
  }

  /** RevolvingCirclesVPanel.itemStateChanged: the two "light" boxes follow
   *  their "Inner"/"Outer" boxes and are disabled while those are unchecked. */
  function enabled(state) {
    return { internal: state.showI, external: state.showE };
  }

  function geometry(state) {
    const base = radius(state);
    return {
      R: base,
      innerRadius: base + state.dr - state.df,
      outerRadius: base + state.dr,
      sizes: sizes(state),
    };
  }

  /** Any applied change counts as exploring the illustration. */
  function changed(state, patch) {
    const next = start({ ...state, ...patch });
    next.explored = true;
    return next;
  }

  function setOption(state, key, value) {
    if (!RANGES[key] || !Number.isFinite(Number(value))) return null;
    return changed(state, { [key]: clampOption(key, value) });
  }

  function toggle(state, key) {
    if (!FLAGS.includes(key)) return null;
    return changed(state, { [key]: !state[key] });
  }

  /** A move is an option change, a checkbox, a handle drag or Reset. */
  function move(state, m) {
    if (!m || !state) return null;
    if (m.type === "option") return setOption(state, m.key, m.value);
    if (m.type === "toggle") return toggle(state, m.key);
    if (m.type === "center") {
      return changed(state, { center: clampCenter(m.point) });
    }
    if (m.type === "radius") {
      const g = geometry(state);
      if (m.ring === "inner") {
        return setOption(state, "df", g.R + state.dr - Number(m.radius));
      }
      if (m.ring === "outer") {
        return setOption(state, "dr", Number(m.radius) - g.R);
      }
      return null;
    }
    if (m.type === "reset") {
      const fresh = start();
      fresh.explored = state.explored;
      return fresh;
    }
    return null;
  }

  /** An illustration has no win and no loss: it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Plain words for the status line under the picture. */
  function status(state) {
    if (!state.showI && !state.showE) {
      return "Both rings are hidden. Tick Inner or Outer to bring a circle of rhombi back.";
    }
    const parts = [];
    if (state.showI) parts.push(state.niShapes + " inner rhombi");
    if (state.showE) parts.push(state.neShapes + " outer rhombi");
    let text = parts.join(" and ") + " around the middle dot.";
    if (state.explored) {
      text += " Keep your eyes on the dot and move your head: do the rings seem to turn?";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, A, APPLET_INFO, SCROLLBARS, RANGES, NUMBERS, FLAGS,
    CENTER_LIMIT, DEFAULTS,
    scrollbarRange, clampOption, clampCenter, start, radius, sizes,
    baseRhombus, rotate, rotateBy, shapes, pixel, drawList, centerDot,
    enabled, geometry, setOption, toggle, move, result, status,
  };
})();
