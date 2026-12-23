"use strict";

/*
 * Reverse Spokes, from Alexander Bogomolny's applet ReverseSpokes.
 *
 * The wheel is made of N grey circular sectors. Every frame the sectors turn
 * one slot forwards, while the N spokes, their outline circle and the optional
 * dots keep exactly the same angles: the spokes only appear to turn backwards.
 * This file is the whole of that model, with the applet's own formulas,
 * ranges and strings. It has no document, no window and no storage; the page
 * only draws what it returns. The two watch markers are an accessibility
 * addition: they select a spoke and a dot to follow, and change nothing else.
 */
const ReverseSpokesCore = (() => {
  // Applet canvas: R = round(min(width, height)/2 - 50), centre = (w/2, h/2).
  const WIDTH = 400;
  const HEIGHT = 320;
  const Cx = Math.floor(WIDTH / 2);
  const Cy = Math.floor(HEIGHT / 2);
  const R = Math.round(Math.min(WIDTH, HEIGHT) / 2 - 50);

  // ReverseSpokesPanel.SetSpin(spin, edit, min, max, current, delta, length).
  const LIMITS = {
    W: { min: 1, max: 12, delta: 1, initial: 1, label: "Pen width" },
    N: { min: 4, max: 60, delta: 2, initial: 20, label: "# Spokes" },
    speed: { min: 5, max: 200, delta: 5, initial: 100, label: "Speed" },
  };
  const MAX_SPEED = 200;
  const START = "  Start";
  const STOP = "  Stop";
  const DOT_RADIUS = 5;
  const DOT_FRACTION = 2 / 3;

  const DEFAULTS = {
    I: 0, N: 20, W: 1, speed: 100, showDots: false, running: false,
    watchSpoke: 0, watchDot: 5, explored: false,
  };

  /* Java's a(double) is Math.round; drawLine/drawOval take ints by truncation. */
  const round = (x) => Math.round(x);
  const trunc = (x) => Math.trunc(x);

  function clampOption(key, value) {
    const lim = LIMITS[key];
    let v = Number(value);
    if (!Number.isFinite(v)) v = lim.initial;
    v = Math.max(lim.min, Math.min(lim.max, v));
    v = lim.min + Math.round((v - lim.min) / lim.delta) * lim.delta;
    return Math.max(lim.min, Math.min(lim.max, v));
  }

  /** The opening position; options not supplied keep the applet's defaults. */
  function start(options) {
    const s = Object.assign({}, DEFAULTS);
    for (const key of ["W", "N", "speed"]) {
      if (options && Object.prototype.hasOwnProperty.call(options, key)) {
        s[key] = clampOption(key, options[key]);
      }
    }
    if (options && Object.prototype.hasOwnProperty.call(options, "showDots")) {
      s.showDots = !!options.showDots;
    }
    return s;
  }

  /** Change one option as the applet's PVNumeric/PVSpin pair does. */
  function setOption(state, key, value) {
    if (!LIMITS[key]) return state;
    const next = Object.assign({}, state, { [key]: clampOption(key, value), explored: true });
    next.watchSpoke = next.watchSpoke % next.N;
    next.watchDot = next.watchDot % next.N;
    return next;
  }

  function toggleStart(state) {
    return Object.assign({}, state, { running: !state.running, explored: true });
  }

  function toggleDots(state) {
    return Object.assign({}, state, { showDots: !state.showDots, explored: true });
  }

  /** One iteration of ReverseSpokesCanvas.run(): the only thing that moves. */
  function tick(state) {
    return Object.assign({}, state, { I: (state.I + 1) % state.N, explored: true });
  }

  /** Period in milliseconds: MaxSpeed - speed (never less than 1ms of sleep). */
  function period(speed) {
    return MAX_SPEED - clampOption("speed", speed);
  }

  function sleepTime(elapsed, speed) {
    const left = period(speed) - elapsed;
    return left > 0 ? left : 1;
  }

  /** SetN(): grey(k) = new Color(25 + 400*k/N, same, same). */
  function shade(N, j) {
    const n = clampOption("N", N);
    const k = j < n / 2 ? j : n - j - 1;
    return 25 + trunc((400 * k) / n);
  }

  /** DrawSectors(): start = round(360*(I+j)/N), span = round(360/N). */
  function sectorStartDeg(I, j, N) {
    return round((360 * (I + j)) / N);
  }
  function sectorSpanDeg(N) {
    return round(360 / N);
  }

  /** DrawSpokes()/ShowDots(): the angle of spoke k never depends on I. */
  function spokeAngle(N, k) {
    return (2 * Math.PI * k) / N;
  }

  function pointOnWheel(radius, N, k) {
    const a = spokeAngle(N, k);
    return { x: Cx + radius * Math.cos(a), y: Cy + radius * Math.sin(a) };
  }

  function dotCenter(N, k) {
    return pointOnWheel((DOT_FRACTION * R), N, k);
  }

  /** ShowDot(): a 10 by 10 oval at round(x-5), round(y-5). */
  function dotRect(N, k) {
    const p = dotCenter(N, k);
    return { x: round(p.x - DOT_RADIUS), y: round(p.y - DOT_RADIUS),
      width: 2 * DOT_RADIUS, height: 2 * DOT_RADIUS };
  }

  /** SVG wedge corresponding to one Java fillArc, in screen coordinates. */
  function sectorPath(startDeg, spanDeg, radius) {
    const a0 = (startDeg * Math.PI) / 180;
    const a1 = ((startDeg + spanDeg) * Math.PI) / 180;
    const p0 = { x: Cx + radius * Math.cos(a0), y: Cy + radius * Math.sin(a0) };
    const p1 = { x: Cx + radius * Math.cos(a1), y: Cy + radius * Math.sin(a1) };
    return `M ${Cx} ${Cy} L ${p0.x} ${p0.y} A ${radius} ${radius} 0 ${spanDeg > 180 ? 1 : 0} 1 ${p1.x} ${p1.y} Z`;
  }

  /** Nearest spoke to a point on the board, for the two watch handles. */
  function nearestSpokeIndex(N, p, radius) {
    let a = Math.atan2(p.y - Cy, p.x - Cx);
    if (a < 0) a += 2 * Math.PI;
    return ((round(a / spokeAngle(N, 1)) % N) + N) % N;
  }

  function setWatch(state, name, index) {
    const key = name === "dot" ? "watchDot" : "watchSpoke";
    const n = clampOption("N", state.N);
    return Object.assign({}, state, {
      [key]: ((Math.round(Number(index) || 0) % n) + n) % n,
      explored: true,
    });
  }

  /** Plain-data description of one frame: sectors, spokes, dots, markers. */
  function geometry(state) {
    const N = clampOption("N", state.N);
    const span = sectorSpanDeg(N);
    const sectors = [];
    for (let j = 0; j < N; j++) {
      const start = sectorStartDeg(state.I, j, N);
      sectors.push({ j, startDeg: start, spanDeg: span, grey: shade(N, j),
        path: sectorPath(start, span, R) });
    }
    const spokes = [];
    for (let k = 0; k < N; k++) {
      const end = pointOnWheel(R, N, k);
      spokes.push({ k, angle: spokeAngle(N, k),
        end: { x: trunc(end.x), y: trunc(end.y) } });
    }
    const dots = [];
    if (state.showDots) {
      for (let k = 0; k < N; k++) dots.push({ k, rect: dotRect(N, k) });
    }
    return {
      width: WIDTH, height: HEIGHT, Cx, Cy, R, N,
      circle: { center: { x: Cx, y: Cy }, r: R },
      sectors, spokes, dots,
      watchSpoke: pointOnWheel(R, N, state.watchSpoke % N),
      watchDot: pointOnWheel(DOT_FRACTION * R, N, state.watchDot % N),
      period: period(state.speed),
    };
  }

  /** The applet's button labels and option captions, verbatim. */
  const LABELS = Object.freeze({
    start: START, stop: STOP, showDots: "Show dots",
    W: "Pen width", N: "# Spokes", speed: "Speed",
  });

  /** A spoken description of the frame (the UI adds a hint on first opening). */
  function describe(state) {
    const g = geometry(state);
    const where = `Frame ${state.I} of ${g.N}. The sectors start at ${g.sectors[0].startDeg}° ` +
      `and are ${g.sectors[0].spanDeg}° wide; the spokes stay at their fixed angles.`;
    if (state.running) {
      return (state.showDots ? "Wheel running with dots: " : "Wheel running: ") + where +
        ` Speed is locked until you press Stop (${g.period} ms per frame).`;
    }
    return (state.showDots ? "Wheel stopped with dots: " : "Wheel stopped: ") + where +
      " Press Start to watch the wheel turn.";
  }

  function result(state) {
    return state.explored ? "done" : null;
  }

  /** One move for the page; an unknown move leaves the position untouched. */
  function move(state, m) {
    if (!m) return state;
    switch (m.type) {
      case "start": return toggleStart(state);
      case "dots": return toggleDots(state);
      case "tick": return state.running ? tick(state) : state;
      case "option": return setOption(state, m.key, m.value);
      case "watch": return setWatch(state, m.name, m.index);
      case "reset": return Object.assign(start({
        W: state.W, N: state.N, speed: state.speed, showDots: state.showDots,
      }), { explored: state.explored });
      default: return state;
    }
  }

  return {
    WIDTH, HEIGHT, Cx, Cy, R, MAX_SPEED, DOT_RADIUS, DOT_FRACTION,
    LIMITS, LABELS, DEFAULTS,
    start, setOption, toggleStart, toggleDots, tick, period, sleepTime,
    shade, sectorStartDeg, sectorSpanDeg, spokeAngle, pointOnWheel, dotCenter,
    dotRect, sectorPath, nearestSpokeIndex, setWatch, geometry, describe,
    result, move, clampOption, round, trunc,
  };
})();
