"use strict";

/*
 * Rotating Top Illusion (Benham's Top / Benham's Disk), from Alexander
 * Bogomolny's applet TopIllusion.
 *
 * A black-and-white disk carries 16 concentric black arcs arranged across four
 * angular sectors (of width `opening` degrees each) plus a solid black sector
 * covering the remaining `360 - 4 * opening` degrees. When spun at a few
 * revolutions per second, the alternating black-and-white flashes trigger
 * subjective Fechner colors whose hue depends on each ring's phase relative to
 * the solid black sector.
 *
 * Variant 1 interleaves the four angular sectors radially:
 *   r(i, j) = step * (4 * i + j + 1)
 * Variant 2 (classic Benham's disk) groups four consecutive rings per sector:
 *   r(i, j) = step * (4 * j + i + 1)
 * where step = floor(floor(R / 4) / (N + 1)) with N = 4 (so step = R / 20 when
 * R is a multiple of 20). Each arc is drawn with radial thickness `lineWidth`
 * (1..8 pixels).
 *
 * This file is the pure logic and geometry only: no document, no window, no
 * storage. It defines one global, TopIllusionCore.
 */
const TopIllusionCore = (() => {
  const BOARD_SIZE = 360;
  const CENTER = BOARD_SIZE / 2;
  const N = 4;
  const GROUPS = 4;
  const DEFAULT_RADIUS = 160; // multiple of 4 * (N + 1) = 20

  const MIN_LINE_WIDTH = 1;
  const MAX_LINE_WIDTH = 8;
  const DEFAULT_LINE_WIDTH = 1;

  const MIN_OPENING = 10;
  const MAX_OPENING = 90;
  const OPENING_STEP = 5;
  const DEFAULT_OPENING = 45;

  const SLOW_PERIOD_MS = 20;
  const FAST_PERIOD_MS = 10;
  const SLOW_STEP_RAD = Math.PI / 17;
  const FAST_STEP_RAD = Math.PI / 9;

  const TWO_PI = 2 * Math.PI;

  function clampInt(v, lo, hi, fallback) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  function wrapAngle(rad) {
    const a = Number(rad);
    if (!Number.isFinite(a)) return 0;
    const m = a % TWO_PI;
    return m < 0 ? m + TWO_PI : m;
  }

  /**
   * Mirrors TopIllusionCanvas.init():
   *   R = (int) Math.round(rawRadius);
   *   R = (R / (N + 1) / 4) * (N + 1) * 4;
   */
  function quantizeRadius(rawRadius) {
    const rounded = Math.round(rawRadius);
    if (rounded <= 0) return 0;
    return Math.floor(Math.floor(rounded / (N + 1)) / 4) * (N + 1) * 4;
  }

  /** Angular increment per applet frame, in radians (TopIllusionCanvas.run). */
  function stepAngleRad(fast) {
    return fast ? FAST_STEP_RAD : SLOW_STEP_RAD;
  }

  /** Frame period in milliseconds (TopIllusionPanel.itemStateChanged). */
  function periodMs(fast) {
    return fast ? FAST_PERIOD_MS : SLOW_PERIOD_MS;
  }

  /** Angular speed in radians per second. */
  function angularVelocity(fast) {
    return stepAngleRad(fast) / (periodMs(fast) / 1000);
  }

  /** Rotation frequency in revolutions per second (Hz). */
  function revolutionsPerSecond(fast) {
    return angularVelocity(fast) / TWO_PI;
  }

  /** Initial state matching TopIllusionCanvas and TopIllusionPanel defaults. */
  function start(options) {
    const o = options || {};
    return {
      variant: o.variant === 2 ? 2 : 1,
      fast: Boolean(o.fast),
      running: Boolean(o.running),
      lineWidth: clampInt(o.lineWidth, MIN_LINE_WIDTH, MAX_LINE_WIDTH, DEFAULT_LINE_WIDTH),
      opening: clampInt(o.opening, MIN_OPENING, MAX_OPENING, DEFAULT_OPENING),
      angle: wrapAngle(o.angle || 0),
    };
  }

  function withVariant(state, variant) {
    return Object.assign({}, state, { variant: variant === 2 ? 2 : 1 });
  }

  function withFast(state, fast) {
    return Object.assign({}, state, { fast: Boolean(fast) });
  }

  function withRunning(state, running) {
    return Object.assign({}, state, { running: Boolean(running) });
  }

  function withLineWidth(state, lineWidth) {
    return Object.assign({}, state, {
      lineWidth: clampInt(lineWidth, MIN_LINE_WIDTH, MAX_LINE_WIDTH, state.lineWidth),
    });
  }

  function withOpening(state, opening) {
    return Object.assign({}, state, {
      opening: clampInt(opening, MIN_OPENING, MAX_OPENING, state.opening),
    });
  }

  function withAngle(state, angle) {
    return Object.assign({}, state, { angle: wrapAngle(angle) });
  }

  /** Advance by one (or more) discrete applet frames. */
  function step(state, count) {
    const n = count === undefined ? 1 : Number(count);
    return withAngle(state, state.angle + n * stepAngleRad(state.fast));
  }

  /** Advance continuously by elapsed time dtMs (milliseconds). */
  function advance(state, dtMs) {
    const dt = Number(dtMs);
    if (!Number.isFinite(dt) || dt <= 0) return state;
    const frames = dt / periodMs(state.fast);
    return withAngle(state, state.angle + frames * stepAngleRad(state.fast));
  }

  /**
   * Convert an AWT polar angle (degrees CCW from +x / 3 o'clock) on a circle
   * centered at (cx, cy) with radius r to SVG (y-down) coordinates.
   */
  function awtPoint(cx, cy, r, degAwt) {
    const rad = (degAwt * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy - r * Math.sin(rad),
    };
  }

  /** SVG path for an open AWT arc (CCW from startDeg by extentDeg). */
  function arcPath(cx, cy, r, startDeg, extentDeg) {
    if (r <= 0 || extentDeg <= 0) return "";
    const p0 = awtPoint(cx, cy, r, startDeg);
    const p1 = awtPoint(cx, cy, r, startDeg + extentDeg);
    const largeArc = extentDeg > 180 ? 1 : 0;
    return `M ${p0.x.toFixed(3)} ${p0.y.toFixed(3)} A ${r} ${r} 0 ${largeArc} 0 ${p1.x.toFixed(3)} ${p1.y.toFixed(3)}`;
  }

  /** SVG path for a filled AWT pie sector (CCW from startDeg by extentDeg). */
  function sectorPath(cx, cy, r, startDeg, extentDeg) {
    if (r <= 0 || extentDeg <= 0) return "";
    if (extentDeg >= 360) {
      return (
        `M ${(cx + r).toFixed(3)} ${cy.toFixed(3)} ` +
        `A ${r} ${r} 0 1 0 ${(cx - r).toFixed(3)} ${cy.toFixed(3)} ` +
        `A ${r} ${r} 0 1 0 ${(cx + r).toFixed(3)} ${cy.toFixed(3)} Z`
      );
    }
    const p0 = awtPoint(cx, cy, r, startDeg);
    const p1 = awtPoint(cx, cy, r, startDeg + extentDeg);
    const largeArc = extentDeg > 180 ? 1 : 0;
    return (
      `M ${cx.toFixed(3)} ${cy.toFixed(3)} ` +
      `L ${p0.x.toFixed(3)} ${p0.y.toFixed(3)} ` +
      `A ${r} ${r} 0 ${largeArc} 0 ${p1.x.toFixed(3)} ${p1.y.toFixed(3)} Z`
    );
  }

  /**
   * Compute all 16 arcs and the solid sector for a given state and radius,
   * matching TopIllusionCanvas.DrawTop() exactly.
   */
  function compute(state, rawRadius) {
    const R = quantizeRadius(rawRadius === undefined ? DEFAULT_RADIUS : rawRadius);
    const band = Math.floor(R / 4);
    const ringStep = Math.floor(band / (N + 1));
    const benham = state.variant === 2;
    const W = state.lineWidth;
    const opening = state.opening;

    const arcs = [];
    for (let i = 0; i < GROUPS; i++) {
      for (let j = 0; j < GROUPS; j++) {
        const ringIndex = benham ? (4 * j + i + 1) : (4 * i + j + 1);
        const innerRadius = ringStep * ringIndex;
        const outerRadius = innerRadius + W - 1;
        const midRadius = innerRadius + (W - 1) / 2;
        const startDeg = opening * j;
        const extentDeg = opening;
        arcs.push({
          i,
          j,
          ringIndex,
          innerRadius,
          midRadius,
          outerRadius,
          width: W,
          startDeg,
          extentDeg,
          endDeg: startDeg + extentDeg,
        });
      }
    }

    const sectorStartDeg = 4 * opening;
    const sectorExtentDeg = 360 - 4 * opening;

    return {
      radius: R,
      band,
      ringStep,
      benham,
      arcs,
      sector: {
        radius: R,
        startDeg: sectorStartDeg,
        extentDeg: sectorExtentDeg,
        visible: sectorExtentDeg > 0,
      },
      blackFraction: sectorExtentDeg / 360,
      whiteFraction: (4 * opening) / 360,
      angleDeg: (state.angle * 180) / Math.PI,
      hz: revolutionsPerSecond(state.fast),
      stepsPerRev: Math.round(TWO_PI / stepAngleRad(state.fast)),
    };
  }

  return {
    BOARD_SIZE,
    CENTER,
    N,
    GROUPS,
    DEFAULT_RADIUS,
    MIN_LINE_WIDTH,
    MAX_LINE_WIDTH,
    DEFAULT_LINE_WIDTH,
    MIN_OPENING,
    MAX_OPENING,
    OPENING_STEP,
    DEFAULT_OPENING,
    SLOW_PERIOD_MS,
    FAST_PERIOD_MS,
    SLOW_STEP_RAD,
    FAST_STEP_RAD,
    quantizeRadius,
    stepAngleRad,
    periodMs,
    angularVelocity,
    revolutionsPerSecond,
    start,
    withVariant,
    withFast,
    withRunning,
    withLineWidth,
    withOpening,
    withAngle,
    step,
    advance,
    awtPoint,
    arcPath,
    sectorPath,
    compute,
  };
})();
