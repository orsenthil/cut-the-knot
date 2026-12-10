"use strict";

/*
 * Zollner — the geometry behind the Zollner illusion.
 *
 * Long stationary lines are crossed by a grid of short lines. The short
 * lines all turn together (with the same steps, or with a flipped step on
 * alternate rows, columns or squares), and as they turn the long lines can
 * look tilted. The long lines never tilt in the drawing itself: in every
 * setting they are all horizontal, all vertical, or all parallel diagonal,
 * while the picture around them changes.
 *
 * This file is the picture's logic and nothing else: no document, no window,
 * no storage. It defines one global, ZollnerCore, so the page loads it with
 * a plain <script> and porting/check-zollner.mjs loads it in Node. The
 * position is plain data: the line settings, the current step of the turn,
 * and the two ends of a movable test line a player can lay over the picture.
 * Functions take a position and return a new one; they do not change what
 * they are given.
 */
const ZollnerCore = (() => {
  /* Canvas size used throughout; a 400 by 300 canvas suits the applet. */
  const DEFAULT_CANVAS = Object.freeze({ width: 400, height: 300 });

  /* The short lines turn through 100 steps (I = 0..99, N = 100). */
  const STEPS = 100;

  /* Scrollbar ranges: a scrollbar made with visible amount v over
     min..max can be set from min to max - v. So:
       Side:     Scrollbar(0, 20, 5, 0, 40)  -> 0..35,  value 20
       NX, NY:   Scrollbar(0, 6, 2, 0, 20)   -> 0..18,  value 6
       Interval: Scrollbar(0, 160, 5, 0, 200) -> 0..195, value 160,
                 and the delay used is 200 - value, so 5..200 ms, value 40. */
  const SIDE_MIN = 0, SIDE_MAX = 35;
  const GRID_MIN = 0, GRID_MAX = 18;
  const DELAY_MIN = 5, DELAY_MAX = 200;
  const INTERVAL_SLIDER_MAX = 195;

  const DIRS = Object.freeze(["horizontal", "vertical", "slanted"]);
  const ROT_DIRS = Object.freeze(["same", "alternate", "checker"]);

  const DEFAULTS = Object.freeze({
    dir: "horizontal",
    rotDir: "same",
    nx: 6, ny: 6,
    side: 20,
    frame: 0,
    running: true,
    delay: 40,
  });

  const trunc = (v) => Math.trunc(Number(v) || 0);
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, trunc(v)));
{}
  function canvasOf(canvas) {
    const c = canvas || DEFAULT_CANVAS;
    return { width: Math.max(1, trunc(c.width) || DEFAULT_CANVAS.width),
             height: Math.max(1, trunc(c.height) || DEFAULT_CANVAS.height) };
  }

  /** The grid the applet lays out: cell sizes and margins for a canvas. */
  function metrics(state, canvas) {
    const c = canvasOf(canvas);
    const nx = clampInt(state && state.nx, GRID_MIN, GRID_MAX);
    const ny = clampInt(state && state.ny, GRID_MIN, GRID_MAX);
    const cellW = trunc(c.width / (nx + 1));
    const cellH = trunc(c.height / (ny + 1));
    return {
      width: c.width, height: c.height, nx, ny,
      cellW, cellH,
      xMargin: trunc((c.width - cellW * (nx - 1)) / 2),
      yMargin: trunc((c.height - cellH * (ny - 1)) / 2),
    };
  }

  /** The direction every stationary line points in, for these settings. */
  function familyDirection(state, canvas) {
    const s = { ...DEFAULTS, ...(state || {}) };
    if (s.dir === "vertical") return { x: 0, y: 1 };
    if (s.dir === "slanted") {
      const m = metrics(s, canvas);
      const dx = m.cellW * (m.ny + 4);
      const dy = -m.cellH * (m.ny + 4);
      return dx || dy ? { x: dx, y: dy } : { x: 1, y: -1 };
    }
    return { x: 1, y: 0 };
  }

  /** Clip a segment to a rectangle; returns the clipped ends, or null. */
  function clipSegment(a, b, rect) {
    let lo = 0, hi = 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    const soak = (start, delta, min, max) => {
      if (delta === 0) return start >= min && start <= max;
      let t0 = (min - start) / delta, t1 = (max - start) / delta;
      if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
      lo = Math.max(lo, t0); hi = Math.min(hi, t1);
      return lo <= hi;
    };
    if (!soak(a.x, dx, rect.x, rect.x + rect.width)) return null;
    if (!soak(a.y, dy, rect.y, rect.y + rect.height)) return null;
    return [
      { x: a.x + dx * lo, y: a.y + dy * lo },
      { x: a.x + dx * hi, y: a.y + dy * hi },
    ];
  }

  /**
   * The long stationary lines, as centre-line segments {x1,y1,x2,y2}.
   * In the drawing each is stroked a few pixels thick, which does not
   * change any direction tested here.
   */
  function stationaryLines(state, canvas) {
    const s = { ...DEFAULTS, ...(state || {}) };
    const m = metrics(s, canvas);
    const lines = [];
    if (s.dir === "vertical") {
      for (let i = 0; i < m.nx; i++) {
        const x = m.xMargin + i * m.cellW;
        lines.push({ x1: x, y1: 0, x2: x, y2: m.height });
      }
    } else if (s.dir === "slanted") {
      const startX = m.xMargin - (m.ny + 2) * m.cellW;
      const startY = m.yMargin + (m.ny + 2) * m.cellH;
      const runX = m.cellW * (m.ny + 4);
      const runY = m.cellH * (m.ny + 4);
      const step = m.cellW > 0 ? m.cellW : 1;
      for (let t = 0; t < m.width; t += step) {
        lines.push({ x1: startX + t, y1: startY, x2: startX + t + runX, y2: startY - runY });
      }
    } else {
      for (let j = 0; j < m.ny; j++) {
        const y = m.yMargin + j * m.cellH;
        lines.push({ x1: 0, y1: y, x2: m.width, y2: y });
      }
    }
    return lines;
  }

  /* The end offsets of one short line at a turn step. */
  function turnOffsets(state) {
    const s = { ...DEFAULTS, ...(state || {}) };
    const side = clampInt(s.side, SIDE_MIN, SIDE_MAX);
    const frame = ((trunc(s.frame) % STEPS) + STEPS) % STEPS;
    const angle = (frame * 2 * Math.PI) / STEPS;
    return {
      angle,
      dx: Math.round(Math.cos(angle) * side) + 0,
      dy: Math.round(Math.sin(angle) * side) + 0,
    };
  }

  /**
   * One short line about the centre (cx, cy) of grid point (ix, iy).
   * The line normally runs from (cx-dx, cy-dy) to (cx+dx, cy+dy). A flipped
   * one mirrors the dy ends. The swapped form, used on one diagonal of the
   * "alternate" slanted setting, swaps dx and dy as well.
   */
  function shortSegment(cx, cy, ix, iy, dx, dy, dir, rotDir) {
    let mode = "normal";
    if (rotDir === "alternate") {
      if (dir === "vertical") mode = ix % 2 === 0 ? "normal" : "flipped";
      else if (dir === "slanted") mode = (ix + iy) % 2 === 0 ? "swapped" : "flipped";
      else mode = iy % 2 === 0 ? "normal" : "flipped";
    } else if (rotDir === "checker") {
      mode = (ix + iy) % 2 === 0 ? "normal" : "flipped";
    } else if (rotDir !== "same") {
      return null;
    }
    if (mode === "flipped") return { x1: cx - dx, y1: cy + dy, x2: cx + dx, y2: cy - dy };
    if (mode === "swapped") return { x1: cx - dy, y1: cy + dx, x2: cx + dy, y2: cy - dx };
    return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
  }

  /** All the short turning lines, as centre-line segments. */
  function shortLines(state, canvas) {
    const s = { ...DEFAULTS, ...(state || {}) };
    const m = metrics(s, canvas);
    const { dx, dy } = turnOffsets(s);
    const lines = [];
    for (let iy = 0; iy < m.ny; iy++) {
      for (let ix = 0; ix < m.nx; ix++) {
        const cx = m.xMargin + ix * m.cellW;
        const cy = m.yMargin + iy * m.cellH;
        const seg = shortSegment(cx, cy, ix, iy, dx, dy, s.dir, s.rotDir);
        if (seg) lines.push({ ix, iy, ...seg });
      }
    }
    return lines;
  }

  /** Everything the page paints for one setting on one canvas. */
  function layout(state, canvas) {
    const s = { ...DEFAULTS, ...(state || {}) };
    const m = metrics(s, canvas);
    const turn = turnOffsets(s);
    return {
      ...m,
      dir: DIRS.includes(s.dir) ? s.dir : DEFAULTS.dir,
      rotDir: ROT_DIRS.includes(s.rotDir) ? s.rotDir : DEFAULTS.rotDir,
      side: clampInt(s.side, SIDE_MIN, SIDE_MAX),
      frame: ((trunc(s.frame) % STEPS) + STEPS) % STEPS,
      angle: turn.angle, dx: turn.dx, dy: turn.dy,
      stationary: stationaryLines(s, canvas),
      short: shortLines(s, canvas),
    };
  }

  /**
   * A test line lying on the first stationary line, clipped a little inside
   * the canvas. With no stationary line it runs through the centre in the
   * family direction.
   */
  function probeOnStationary(state, canvas) {
    const c = canvasOf(canvas);
    const lines = stationaryLines(state, canvas);
    const inset = { x: 16, y: 16, width: Math.max(1, c.width - 32), height: Math.max(1, c.height - 32) };
    for (const seg of lines) {
      const clipped = clipSegment({ x: seg.x1, y: seg.y1 }, { x: seg.x2, y: seg.y2 }, inset);
      if (clipped) {
        const a = clipped[0], b = clipped[1];
        if (a.x !== b.x || a.y !== b.y) return { a, b };
      }
    }
    const dir = familyDirection(state, canvas);
    const len = Math.hypot(dir.x, dir.y) || 1;
    const half = Math.min(c.width, c.height) * 0.4;
    const ux = (dir.x / len) * half, uy = (dir.y / len) * half;
    return {
      a: { x: c.width / 2 - ux, y: c.height / 2 - uy },
      b: { x: c.width / 2 + ux, y: c.height / 2 + uy },
    };
  }

  function cleanProbe(probe) {
    if (!probe || !probe.a || !probe.b) return null;
    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(-10000, Math.min(10000, n)) : 0;
    };
    return {
      a: { x: num(probe.a.x), y: num(probe.a.y) },
      b: { x: num(probe.b.x), y: num(probe.b.y) },
    };
  }

  function cleanState(state) {
    const s = { ...DEFAULTS, ...(state || {}) };
    return {
      dir: DIRS.includes(s.dir) ? s.dir : DEFAULTS.dir,
      rotDir: ROT_DIRS.includes(s.rotDir) ? s.rotDir : DEFAULTS.rotDir,
      nx: clampInt(s.nx, GRID_MIN, GRID_MAX),
      ny: clampInt(s.ny, GRID_MIN, GRID_MAX),
      side: clampInt(s.side, SIDE_MIN, SIDE_MAX),
      frame: ((trunc(s.frame) % STEPS) + STEPS) % STEPS,
      running: Boolean(s.running),
      delay: clampInt(s.delay, DELAY_MIN, DELAY_MAX),
      probe: cleanProbe(s.probe) || probeOnStationary(s, DEFAULT_CANVAS),
    };
  }

  /** The position a new picture starts from. */
  function start(options) {
    const s = cleanState({ ...DEFAULTS, ...(options || {}) });
    if (!options || options.probe === undefined) {
      s.probe = probeOnStationary(s, DEFAULT_CANVAS);
    }
    return s;
  }

  /** A copy with one setting changed; the input position is not modified. */
  function withSetting(state, name, value) {
    const next = cleanState(state);
    if (name === "probe") {
      const p = cleanProbe(value);
      if (p) next.probe = p;
      return next;
    }
    const merged = { ...next, [name]: value };
    const cleaned = cleanState(merged);
    if (name === "dir" || name === "nx" || name === "ny") {
      cleaned.probe = probeOnStationary(cleaned, DEFAULT_CANVAS);
    }
    return cleaned;
  }

  /** One step of the turn: the frame advances by one, wrapping at 100. */
  function advance(state) {
    const next = cleanState(state);
    next.frame = (next.frame + 1) % STEPS;
    return next;
  }

  /**
   * How the movable test line stands against the stationary family:
   * the (acute) angle between them in degrees, whether they are parallel
   * at all, and whether the test line lies on one of the stationary lines.
   * A test line of no length has no direction and is never parallel.
   */
  function probeReport(state, canvas) {
    const s = cleanState(state);
    const dir = familyDirection(s, canvas);
    const vx = s.probe.b.x - s.probe.a.x;
    const vy = s.probe.b.y - s.probe.a.y;
    const vlen = Math.hypot(vx, vy);
    const dlen = Math.hypot(dir.x, dir.y) || 1;
    const cross = Math.abs(vx * dir.y - vy * dir.x) / (vlen * dlen || 1);
    const dot = Math.abs(vx * dir.x + vy * dir.y) / (vlen * dlen || 1);
    const angleDeg = vlen === 0 ? 90 : (Math.atan2(cross, dot) * 180) / Math.PI;
    const parallel = vlen > 0 && cross < 1e-9;
    let coincident = false;
    if (parallel) {
      for (const ln of stationaryLines(s, canvas)) {
        const lx = ln.x2 - ln.x1, ly = ln.y2 - ln.y1;
        const llen = Math.hypot(lx, ly);
        if (!llen) continue;
        const dist = Math.abs((s.probe.a.x - ln.x1) * ly - (s.probe.a.y - ln.y1) * lx) / llen;
        if (dist < 1e-9) { coincident = true; break; }
      }
    }
    return { angleDeg, parallel, coincident, length: vlen };
  }

  /** An illustration has no win and no loss. */
  function result(/* state */) {
    return null;
  }

  return {
    DEFAULT_CANVAS, STEPS,
    SIDE_MIN, SIDE_MAX, GRID_MIN, GRID_MAX,
    DELAY_MIN, DELAY_MAX, INTERVAL_SLIDER_MAX,
    DIRS, ROT_DIRS, DEFAULTS,
    start, withSetting, advance, result,
    metrics, familyDirection, stationaryLines, turnOffsets,
    shortSegment, shortLines, layout, probeOnStationary, probeReport,
  };
})();
