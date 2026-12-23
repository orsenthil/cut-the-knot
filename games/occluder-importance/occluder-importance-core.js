"use strict";

/*
 * Occluder Importance — Alexander Bogomolny's OccluderImportance applet
 * (cut-the-knot.org/Curriculum/Geometry/OccluderImportance.shtml).
 *
 * The live page's exact claim is that when the occluders are the colour of
 * the background they practically disappear, the object loses its identity
 * and the observer sees only pieces of a few line segments; in the absence of
 * occluders the segments "appropriate their endpoints" (motion binding).
 * This is a claim about what the eye sees. The geometry behind it is exact:
 * a regular n-gon is *translated* by Inradius*(cos φ, sin φ), φ = 2πI/100,
 * so it wobbles without changing shape, while the m-gon occluders stay still.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. One global, OccluderImportanceCore. The position is plain data;
 * every function takes a position and returns a new one.
 */
const OccluderImportanceCore = (() => {
  /** The live page embeds the applet at WIDTH=400 HEIGHT=300. */
  const VIEW = { width: 400, height: 300 };
  const FRAMES = 100; // canvas N: one wobble cycle has 100 steps

  /*
   * Canvas fields at construction: RotShape=0, OccluderShape=0, hole=13
   * (unused), I=0, Animate=true, Interval=40, Side=40, DarkGreen=green.darker().
   * The page sets FCOLOR=000000 and BCOLOR=ffffff; the constructors' catch
   * falls back to black on lightGray.
   */
  const PAGE_COLORS = { foreground: 0x000000, background: 0xffffff };
  const FALLBACK_COLORS = { foreground: 0x000000, background: 0xc0c0c0 };
  const DARK_GREEN = { r: 0, g: 178, b: 0 }; // java.awt.Color.green.darker()

  /** Applet field codes: 0 square, 1 triangle, 2 hexagon, 3 pentagon. */
  const SHAPE_SIDES = { 0: 4, 1: 3, 2: 6, 3: 5 };
  const SHAPE_CODES = { square: 0, triangle: 1, hexagon: 2, pentagon: 3 };
  const SHAPE_NAMES = ["square", "triangle", "hexagon", "pentagon"];

  /*
   * OccluderPanel's Scrollbar(HORIZONTAL, value, visible, min, max):
   *   Side     (0, 40, 5, 0, 80)
   *   Interval (0, 60, 5, 0, 105)  -> Thread.sleep(100 - value) ms
   *   Colors   (0,  0, 5, 0, 105)  -> fraction = value / 100
   */
  const SCROLLBARS = {
    side: { value: 40, visible: 5, min: 0, max: 80 },
    delay: { value: 60, visible: 5, min: 0, max: 105 },
    shade: { value: 0, visible: 5, min: 0, max: 105 },
  };
  const LIMITS = {
    side: [SCROLLBARS.side.min, SCROLLBARS.side.max],
    delay: [SCROLLBARS.delay.min, SCROLLBARS.delay.max],
    shade: [SCROLLBARS.shade.min, SCROLLBARS.shade.max],
  };
  const START = {
    side: 40, delay: 60, shade: 0,
    rotShape: 0, occluderShape: 0, frame: 0,
    running: false, touches: 0,
  };

  const PAGE_CLAIM_1 = "When the color of the occluders is that of the background, " +
    "i.e., when the occluders practically disappear, the object loses its identity " +
    "and the observer only sees pieces of a few line segments.";
  const PAGE_CLAIM_2 = "In the absence of occluders the line segments appropriate " +
    "their endpoints so that we do not see them extended to the vertices of a coherent object.";
  const WHEEL_CLAIM = "The applet shows a wheel that may rotate and a picket fence that may move " +
    "horizontally. Depending on several parameters, the eye may indeed see the wheel or a " +
    "spider like design. This is known as Roget's \"Palisade\" Illusion.";

  const finite = (v) => typeof v === "number" ? Number.isFinite(v) : Number.isFinite(Number(v));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const trunc = (v) => Math.trunc(v);

  /** Integer scrollbar values only; bad or missing input keeps the old value. */
  function clampParam(name, value) {
    const lim = LIMITS[name];
    if (!lim || !finite(value)) return null;
    return clamp(trunc(Number(value)), lim[0], lim[1]);
  }

  function hexColor(value, fallback) {
    const n = parseInt(value, 16);
    return Number.isFinite(n) ? n : fallback;
  }

  function pageColors(params) {
    const p = params || {};
    return {
      foreground: hexColor(p.fcolor, FALLBACK_COLORS.foreground),
      background: hexColor(p.bcolor, FALLBACK_COLORS.background),
    };
  }

  /** A real AWT scrollbar's fields, straight from its five constructor ints. */
  function scrollbar(args) {
    return { value: args[1], visible: args[2], min: args[3], max: args[4] };
  }

  function start(options) {
    const o = options || {};
    const s = { ...START };
    for (const name of ["side", "delay", "shade"]) {
      if (o[name] !== undefined) {
        const v = clampParam(name, o[name]);
        if (v !== null) s[name] = v;
      }
    }
    if (o.frame !== undefined && finite(o.frame)) {
      s.frame = ((trunc(Number(o.frame)) % FRAMES) + FRAMES) % FRAMES;
    }
    for (const which of ["rotShape", "occluderShape"]) {
      if (o[which] !== undefined) {
        const v = typeof o[which] === "string" ? SHAPE_CODES[o[which]] : trunc(Number(o[which]));
        if (Object.prototype.hasOwnProperty.call(SHAPE_SIDES, v)) s[which] = v;
      }
    }
    if (o.running !== undefined) s.running = Boolean(o.running);
    return s;
  }

  /** One option changes; the old position is not touched. */
  function setParam(state, name, value) {
    let v;
    if (name === "frame" && finite(value)) {
      v = ((trunc(Number(value)) % FRAMES) + FRAMES) % FRAMES;
    } else {
      v = clampParam(name, value);
    }
    if (v === null || !(name in state) || state[name] === v) return state;
    return { ...state, [name]: v, touches: state.touches + 1 };
  }

  /** The two checkbox groups set field codes, then call reset(). */
  function setShape(state, which, name) {
    if (which !== "rotShape" && which !== "occluderShape") return state;
    const code = typeof name === "string" ? SHAPE_CODES[name] : trunc(Number(name));
    if (!Object.prototype.hasOwnProperty.call(SHAPE_SIDES, code) || state[which] === code) return state;
    const next = { ...state, [which]: code, touches: state.touches + 1 };
    // reset() keeps I: only the fixed geometry is rebuilt.
    return next;
  }

  /** run(): I = (I + 1) % N, once per repaint. */
  function step(state, count) {
    const n = count === undefined ? 1 : trunc(Number(count));
    if (!Number.isFinite(n) || n === 0) return state;
    return { ...state, frame: (((state.frame + n) % FRAMES) + FRAMES) % FRAMES };
  }

  function setRunning(state, on) {
    const running = Boolean(on);
    if (state.running === running) return state;
    return { ...state, running, touches: state.touches + 1 };
  }

  /** An illustration has no win and no loss. */
  function result() {
    return null;
  }

  /** java.lang.Thread.sleep(Interval), where Interval = 100 - scrollbar value. */
  function interval(state) {
    return 100 - state.delay;
  }

  /** Convert a hex token such as "#f3f5f8" into channels. */
  function hexChannels(hex) {
    const n = parseInt(String(hex).replace("#", ""), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  /*
   * SetOccludingColor(float): each channel is trunc(f*DarkGreen + (1-f)*bg),
   * then java.awt.Color clamps it into 0..255. Every float operation is
   * rounded to Java's float here.
   */
  function mixChannel(f, dark, background) {
    const a = Math.fround(f * dark);
    const b = Math.fround(Math.fround(1 - f) * background);
    return clamp(trunc(Math.fround(a + b)), 0, 255);
  }

  function occluderColor(state, backgroundHex) {
    const bg = typeof backgroundHex === "string" ? hexChannels(backgroundHex) : backgroundHex;
    const f = Math.fround(state.shade / 100);
    return {
      r: mixChannel(f, DARK_GREEN.r, bg.r),
      g: mixChannel(f, DARK_GREEN.g, bg.g),
      b: mixChannel(f, DARK_GREEN.b, bg.b),
    };
  }

  /** reset(): radius = min(width,height)/3 with Java's int division. */
  function radius() {
    return Math.trunc(Math.min(VIEW.width, VIEW.height) / 3);
  }

  /** reset(): only the triangle's centre is shifted, to (9W/16, H/2). */
  function center(state) {
    if (state.rotShape === 1) {
      return { x: Math.trunc((VIEW.width * 9) / 16), y: Math.trunc(VIEW.height / 2) };
    }
    return { x: Math.trunc(VIEW.width / 2), y: Math.trunc(VIEW.height / 2) };
  }

  /** CreateNGon(n, r) from the applet, with phase = 2π/(2n). */
  function fixedVertices(state) {
    const n = SHAPE_SIDES[state.rotShape];
    const c = center(state);
    const step = (2 * Math.PI) / n;
    const phase = step / 2;
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = phase + step * i;
      out.push({ x: c.x + radius() * Math.cos(a), y: c.y + radius() * Math.sin(a) });
    }
    return out;
  }

  /** CreateNGonOccluder(m, Side): a regular m-gon around every fixed vertex. */
  function occluders(state, fixed) {
    const f = fixed || fixedVertices(state);
    const m = SHAPE_SIDES[state.occluderShape];
    const n = f.length;
    const step = (2 * Math.PI) / m;
    const phase = step / 2;
    const spin = (2 * Math.PI) / n;
    const rows = [];
    for (let i = 0; i < n; i++) {
      const row = [];
      for (let k = 0; k < m; k++) {
        const a = phase + step * k + spin * i;
        row.push({ x: f[i].x + state.side * Math.cos(a), y: f[i].y + state.side * Math.sin(a) });
      }
      rows.push(row);
    }
    return rows;
  }

  /** GeoSDoub.Dist(point, line): distance to the *infinite* line through a,b. */
  function pointLineDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const sq = (a.x - p.x) * (a.x - p.x) + (a.y - p.y) * (a.y - p.y);
    if (sq < 0.1) return 0;
    const dot = dx * (p.x - a.x) + dy * (p.y - a.y);
    const t = dot / (dx * dx + dy * dy);
    return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
  }

  /** Inradius = Dist(Fixed[0], first side of the first occluder) - 5. */
  function inradius(state, fixed, occ) {
    const f = fixed || fixedVertices(state);
    const o = occ || occluders(state, f);
    return pointLineDistance(f[0], o[0][0], o[0][1]) - 5;
  }

  /** DrawObject: Fixed[i] + Inradius*(cos φ, sin φ), φ = 2πI/N. */
  function objectVertices(state, fixed, inr) {
    const f = fixed || fixedVertices(state);
    const r = inr === undefined ? inradius(state, f) : inr;
    const phi = (state.frame * 2 * Math.PI) / FRAMES;
    const dx = r * Math.cos(phi), dy = r * Math.sin(phi);
    return f.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  }

  /** The entire picture, in board units, as the two canvas methods draw it. */
  function geometry(state, backgroundHex) {
    const fixed = fixedVertices(state);
    const occ = occluders(state, fixed);
    const inr = inradius(state, fixed, occ);
    const phi = (state.frame * 2 * Math.PI) / FRAMES;
    return {
      center: center(state),
      radius: radius(),
      fixed: fixed,
      occluders: occ,
      inradius: inr,
      angle: phi,
      offset: { x: inr * Math.cos(phi), y: inr * Math.sin(phi) },
      object: objectVertices(state, fixed, inr),
      objectSides: fixed.length,
      occluderSides: occ[0].length,
      color: occluderColor(state, backgroundHex || "#ffffff"),
      interval: interval(state),
      shadeFraction: Math.fround(state.shade / 100),
    };
  }

  // The pool sizes the SVG UI needs for the largest possible configuration.
  const MAX_OBJECT_SIDES = Math.max(...Object.values(SHAPE_SIDES));
  const MAX_OCCLUDER_POINTS = MAX_OBJECT_SIDES * MAX_OBJECT_SIDES;

  /* ------------------------------------------ accessible draggable points (UI) */

  const frameHandle = (state) => {
    const g = geometry(state);
    return { x: g.center.x + g.offset.x, y: g.center.y + g.offset.y };
  };

  const sideHandle = (state) => occluders(state)[0][0];

  /** The frame whose translation vector points towards p. */
  function frameFromPoint(state, p) {
    const g = geometry(state);
    let a = Math.atan2(p.y - g.center.y, p.x - g.center.x);
    if (g.inradius < 0) a += Math.PI;
    let turns = a / (2 * Math.PI);
    turns -= Math.floor(turns);
    return ((Math.round(turns * FRAMES) % FRAMES) + FRAMES) % FRAMES;
  }

  /** The occluder side whose first vertex is nearest p. */
  function sideFromPoint(state, p) {
    const f = fixedVertices(state);
    const d = Math.hypot(p.x - f[0].x, p.y - f[0].y);
    return clamp(Math.round(d), LIMITS.side[0], LIMITS.side[1]);
  }

  function clampFrameHandle(state, p) {
    return frameHandle(setParam(state, "frame", frameFromPoint(state, p)));
  }

  function clampSideHandle(state, p) {
    return sideHandle(setParam(state, "side", sideFromPoint(state, p)));
  }

  function handles(state) {
    return [
      { name: "frame", point: frameHandle(state) },
      { name: "side", point: sideHandle(state) },
    ];
  }

  function paramFromHandle(state, name, p) {
    if (name === "frame") return { name: "frame", value: frameFromPoint(state, p) };
    if (name === "side") return { name: "side", value: sideFromPoint(state, p) };
    return null;
  }

  /** What the eye cannot compute: the page's two perceptual claims, verbatim. */
  function claims() {
    return { pageClaim1: PAGE_CLAIM_1, pageClaim2: PAGE_CLAIM_2, wheelClaim: WHEEL_CLAIM, perceived: null };
  }

  return {
    VIEW, FRAMES, PAGE_COLORS, FALLBACK_COLORS, DARK_GREEN,
    SHAPE_SIDES, SHAPE_CODES, SHAPE_NAMES, SCROLLBARS, LIMITS, START,
    PAGE_CLAIM_1, PAGE_CLAIM_2, WHEEL_CLAIM,
    clamp, hexColor, pageColors, scrollbar, clampParam,
    start, setParam, setShape, step, setRunning, result, interval,
    hexChannels, mixChannel, occluderColor, radius, center,
    fixedVertices, occluders, pointLineDistance, inradius, objectVertices, geometry,
    MAX_OBJECT_SIDES, MAX_OCCLUDER_POINTS,
    frameHandle, sideHandle, frameFromPoint, sideFromPoint,
    clampFrameHandle, clampSideHandle, handles, paramFromHandle, claims,
  };
})();
