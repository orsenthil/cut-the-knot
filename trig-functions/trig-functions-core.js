"use strict";

/*
 * Circular definition of the trigonometric functions, from Bogomolny's
 * TrigFunctions applet. A circle of radius r has a point P on it; the legs of
 * the right triangle inside it, and the tangents drawn at P and at the ends of
 * the horizontal diameter, are the six functions times r. The key idea is that
 * every segment is found from sin and cos alone (tan = sin/cos, sec = 1/cos,
 * and so on), so the same picture works for every angle, not just acute ones.
 *
 * This file is the logic and nothing else: no document, no window, no timer.
 * It defines one global, TrigFunctionsCore. The position is plain data, so it
 * can be saved for the player's record and handed to the tutor as it is.
 */
const TrigFunctionsCore = (() => {
  const FUNCTIONS = ["sin", "cos", "tan", "cot", "sec", "csc", "versin"];
  const PERIOD = 360;
  const STEP = 2; // the applet's fixed Angular step, in degrees
  const TICK_MS = 50; // the applet's Thread.sleep(50)

  /* Integer division and the rest of the geometry follow the Java canvas:
     radius = min(width / 5, height / 5), centre = (width / 2, height / 2). */
  function integerDiv(n, d) {
    return Math.trunc(n / d);
  }

  function start(options = {}) {
    const show = {};
    for (const name of FUNCTIONS) show[name] = Boolean(options.show && options.show[name]);
    return {
      angle: options.angle === undefined ? 20 : normaliseAngle(options.angle),
      step: STEP,
      tickMs: TICK_MS,
      plus: options.plus === undefined ? true : Boolean(options.plus),
      running: false,
      show,
    };
  }

  /** Whole degrees in [0, 360), as the applet stores Angle. */
  function normaliseAngle(degrees) {
    if (!Number.isFinite(degrees)) return 0;
    return ((Math.round(degrees) % PERIOD) + PERIOD) % PERIOD;
  }

  /** A copy of the position with its angle set to whole degrees. */
  function setAngle(state, degrees) {
    return Object.assign({}, state, { angle: normaliseAngle(degrees) });
  }

  /** One turn of the applet's run() loop: Angle = (360 +/- Step + Angle) % 360. */
  function turn(state, direction) {
    const forward = direction === undefined ? state.plus : Boolean(direction);
    const angle = normaliseAngle(state.angle + (forward ? STEP : PERIOD - STEP));
    return Object.assign({}, state, { angle });
  }

  function advance(state, ticks) {
    let at = state;
    for (let i = 0; i < ticks; i++) at = turn(at);
    return at;
  }

  function toggle(state, name) {
    if (FUNCTIONS.indexOf(name) < 0) return state;
    const show = Object.assign({}, state.show);
    show[name] = !show[name];
    return Object.assign({}, state, { show });
  }

  function setDirection(state, plus) {
    return Object.assign({}, state, { plus: Boolean(plus) });
  }

  function setRunning(state, running) {
    return Object.assign({}, state, { running: Boolean(running) });
  }

  /** Snap to the nearest point of the circle; used by the draggable radius. */
  function onCircle(center, radius, p) {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const length = Math.hypot(dx, dy);
    if (!length) return { x: center.x + radius, y: center.y };
    return { x: center.x + (radius * dx) / length, y: center.y + (radius * dy) / length };
  }

  /** Degrees of a point of the circle, counted up from the right-hand axis. */
  function angleOf(center, p) {
    return normaliseAngle((Math.atan2(center.y - p.y, p.x - center.x) * 180) / Math.PI);
  }

  function nearZero(v) {
    return Math.abs(v) < 1e-12;
  }

  function clean(v) {
    if (nearZero(v)) return 0;
    if (nearZero(v - 1)) return 1;
    if (nearZero(v + 1)) return -1;
    return v;
  }

  /* The page's formulas, in one place. Undefined values (tan at 90 degrees,
     and so on) stay undefined rather than being given a made-up number. */
  function values(degrees) {
    const t = (degrees * Math.PI) / 180;
    const sin = clean(Math.sin(t));
    const cos = clean(Math.cos(t));
    const tan = nearZero(cos) ? NaN : clean(sin / cos);
    const cot = nearZero(sin) ? NaN : clean(cos / sin);
    const sec = nearZero(cos) ? NaN : 1 / cos;
    const csc = nearZero(sin) ? NaN : 1 / sin;
    const versin = 1 - cos;
    return { sin, cos, tan, cot, sec, csc, versin };
  }

  function nanPoint() {
    return { x: NaN, y: NaN };
  }

  /* The same points the applet's Compute() constructs, here read straight
     from sin and cos. The test builds them a second way, with the original
     line-line intersection calls, and compares every angle and every size. */
  function geometry(state, width, height) {
    const cx = integerDiv(width, 2);
    const cy = integerDiv(height, 2);
    const r = Math.min(integerDiv(height, 5), integerDiv(width, 5));
    const v = values(state.angle);
    const P = { x: cx + r * v.cos, y: cy - r * v.sin };
    const X = { x: P.x, y: cy };
    const Y = { x: cx, y: P.y };
    const A = { x: cx - r, y: cy };
    const B = { x: cx + r, y: cy };
    const T = Number.isNaN(v.tan) ? nanPoint() : { x: cx + r, y: cy - r * v.tan };
    const S = Number.isNaN(v.sec) ? nanPoint() : { x: cx + r * v.sec, y: cy };
    const V = Number.isNaN(v.csc) ? nanPoint() : { x: cx, y: cy - r * v.csc };
    const C = Number.isNaN(v.cot) ? nanPoint() : { x: cx - r, y: cy - r * v.cot };
    const S1 = { x: cx, y: cy + 2 };
    const S2 = { x: S.x, y: S.y + 2 };
    const tangent = { x: P.x + (P.y - cy), y: P.y - (P.x - cx) };
    const cotAim = { x: cx + (P.y - cy), y: cy + (cx - P.x) };
    return { cx, cy, r, angle: state.angle, P, X, Y, A, B, T, S, V, C, S1, S2, tangent, cotAim };
  }

  /** "done" when a player has revealed at least one function; never a win. */
  function result(state) {
    return FUNCTIONS.some((name) => state.show[name]) ? "done" : null;
  }

  function label(state) {
    const value = values(state.angle);
    const shown = FUNCTIONS.filter((name) => state.show[name]);
    const head = `${state.angle}\u00b0 ${state.plus ? "clockwise up" : "clockwise down"}`;
    if (!shown.length) return `${head} - tick a function to draw its line.`;
    return `${head} - ${showText(shown, value)}.`;
  }

  function showText(names, value) {
    const pad = (n) => n.toFixed(3);
    return names
      .map((name) => {
        const x = value[name];
        return `${name} ${Number.isNaN(x) ? "undefined" : pad(x)}`;
      })
      .join(", ");
  }

  return {
    FUNCTIONS, PERIOD, STEP, TICK_MS,
    start, normaliseAngle, setAngle, turn, advance, toggle, setDirection, setRunning,
    onCircle, angleOf, values, geometry, result, label,
  };
})();
