"use strict";

/*
 * Semicircles, from Alexander Bogomolny's applet Semicircles.
 *
 * AB and CD are parallel chords of a circle (O) of radius R, both at right
 * angles to a fixed diameter. A half-disc stands on each chord, bulging
 * towards the other, and the two touch at a point P of that diameter. Their
 * areas always add up to half the area of (O).
 *
 * The key idea: the endpoints of the chords are where the two 45-degree lines
 * through P meet the circle (A-P-D and B-P-C). If P is d to the right of O and
 * S = sqrt(2R^2 - d^2), the radii are a = (S + d)/2 on the left chord and
 * b = (S - d)/2 on the right one. The left chord is b to the left of O and the
 * right chord a to its right, so a^2 + b^2 = R^2.
 *
 * The position is p = d/R, from -1 to 1. The applet starts P with
 * CreateMidPoint(0.3): 0.3 of the left end plus 0.7 of the right end, p = 0.4.
 * Dragging anywhere on the applet's canvas shifts P by the sideways movement
 * of the mouse; a click without a drag leaves it where it is.
 *
 * Point names are the ones the applet writes: A bottom left, B top left,
 * C bottom right, D top right, M and N the midpoints of AB and CD.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SemicirclesCore, so the page loads it with a plain
 * <script> and porting/check-semicircles.mjs loads it in Node.
 */
const SemicirclesCore = (() => {
  const SIZE = 320;
  const CENTER = { x: 160, y: 160 };
  const RADIUS = 135;
  const START_P = 0.4;

  /** p kept inside the diameter, and free of binary dust from repeated steps. */
  function snap(p) {
    const q = Math.round(Math.max(-1, Math.min(1, p)) * 1e6) / 1e6;
    return q === 0 ? 0 : q;
  }

  const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

  /** The position a new exploration starts from. */
  function start(options) {
    const o = options || {};
    return {
      p: isNumber(o.p) ? snap(o.p) : START_P,
      showHint: Boolean(o.showHint),
      showNames: Boolean(o.showNames),
      explored: Boolean(o.explored),
    };
  }

  /** Where P is after a drag that began at p0 and has moved dx board units sideways. */
  function dragged(p0, dx) {
    return snap(p0 + dx / RADIUS);
  }

  /**
   * The position after a move, or null if the move is unknown or changes
   * nothing. Moves: {type:"slide", p}, {type:"hint", value},
   * {type:"names", value}, {type:"reset"}.
   */
  function move(state, m) {
    if (!m) return null;
    const next = {
      p: state.p,
      showHint: state.showHint,
      showNames: state.showNames,
      explored: true,
    };
    if (m.type === "slide") {
      if (!isNumber(m.p) || snap(m.p) === state.p) return null;
      next.p = snap(m.p);
    } else if (m.type === "hint" || m.type === "names") {
      const key = m.type === "hint" ? "showHint" : "showNames";
      if (typeof m.value !== "boolean" || m.value === state[key]) return null;
      next[key] = m.value;
    } else if (m.type === "reset") {
      return start();
    } else {
      return null;
    }
    return next;
  }

  /** "done" once the figure has been explored; there is nothing to win. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /** The points, radii and areas of the figure, in board units (y downwards). */
  function geometry(state) {
    const R = RADIUS;
    const d = snap(state.p) * R;
    const S = Math.sqrt(2 * R * R - d * d);
    const a = (S + d) / 2;
    const b = (S - d) / 2;
    const at = (x, y) => ({ x: CENTER.x + x, y: CENTER.y + y });
    const O = at(0, 0);
    const P = at(d, 0);
    const A = at(-b, a);
    const B = at(-b, -a);
    const C = at(a, b);
    const D = at(a, -b);
    const M = at(-b, 0);
    const N = at(a, 0);
    const disc = Math.PI * R * R;
    const left = (Math.PI * a * a) / 2;
    const right = (Math.PI * b * b) / 2;
    return {
      R, O, P, A, B, C, D, M, N, a, b,
      // The applet's hint: the two dashed lines through P and four triangles.
      secants: [[A, D], [B, C]],
      triangles: [[A, M, O], [B, M, O], [D, N, O], [C, N, O]],
      leftShare: left / disc,
      rightShare: right / disc,
      sumShare: (left + right) / disc,
      // What the two whole circles on AB and CD stick out of (O), together.
      lunes: 2 * a * b,
    };
  }

  return { SIZE, CENTER, RADIUS, START_P, start, dragged, move, result, geometry };
})();
