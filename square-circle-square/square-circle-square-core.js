"use strict";

/*
 * Square in a Circle in a Square, from Alexander Bogomolny's applet
 * SquareCircleSquare.
 *
 * A circle is inscribed in a fixed square and a second square is inscribed in
 * the circle. A scroll bar turns the inner square from 0 to 45 degrees; the
 * circle fades as it turns, and at 45 degrees the two lines joining the
 * midpoints of the big square's opposite sides appear. That is the diagram of
 * Plato's Meno. The one idea: every square inscribed in a circle of radius R
 * has its corners R from the centre and 90 degrees apart, so all of them are
 * the same size, side R*sqrt(2), half the area of the square around the circle.
 *
 * The numbers follow the applet's init() and Compute(): a 500 by 500 canvas,
 * integer halving for the centre and min(width, height) / 3 (integer) for half
 * the side of the big square. Screen coordinates: y grows downwards, so a
 * growing angle turns the square clockwise.
 *
 * No document, no window. One global, SquareCircleSquareCore. The position is
 * plain data, { angle } in whole degrees.
 */
const SquareCircleSquareCore = (() => {
  const SIZE = 500;
  const MIN_ANGLE = 0;
  // JScrollBar(value 0, extent 5, min 0, max 50): the largest value is 45.
  const MAX_ANGLE = 45;
  const START_ANGLE = 0;

  /** A whole number of degrees in the scroll bar's range. */
  function clampAngle(value) {
    const v = Number(value);
    if (Number.isNaN(v)) return START_ANGLE;
    return Math.min(MAX_ANGLE, Math.max(MIN_ANGLE, Math.round(v))) + 0;
  }

  function start(options) {
    const o = options || {};
    return { angle: o.angle === undefined ? START_ANGLE : clampAngle(o.angle) };
  }

  /** m is { angle } (set) or { by } (step). Null if it changes nothing. */
  function move(state, m) {
    if (!m) return null;
    let next;
    if (m.angle !== undefined) next = clampAngle(m.angle);
    else if (m.by !== undefined) next = clampAngle(state.angle + Number(m.by));
    else return null;
    return next === state.angle ? null : { angle: next };
  }

  /** A picture with nothing to win: "done" once the Meno position is reached. */
  function result(state) {
    return state.angle === MAX_ANGLE ? "done" : null;
  }

  /** The point at angle theta (radians) on the circle about (x, y). */
  function corner(x, y, r, theta) {
    return { x: x + r * Math.cos(theta), y: y + r * Math.sin(theta) };
  }

  /** Everything the applet draws, on a canvas of the given size. */
  function geometry(angle, width, height) {
    const w = width === undefined ? SIZE : width;
    const h = height === undefined ? SIZE : height;
    const cx = Math.trunc(w / 2);
    const cy = Math.trunc(h / 2);
    const half = Math.trunc(Math.min(w, h) / 3);
    const A = [
      { x: cx - half, y: cy - half },
      { x: cx - half, y: cy + half },
      { x: cx + half, y: cy + half },
      { x: cx + half, y: cy - half },
    ];
    // Midpoints of the big square's sides: left, top, right, bottom.
    const M = [
      { x: cx - half, y: cy },
      { x: cx, y: cy - half },
      { x: cx + half, y: cy },
      { x: cx, y: cy + half },
    ];
    const turn = (Math.PI * angle) / 180;
    const B = [0, 1, 2, 3].map((i) => corner(cx, cy, half, turn + (i * Math.PI) / 2 + Math.PI / 4));
    return {
      centre: { x: cx, y: cy },
      half,
      radius: half,
      A,
      M,
      B,
      midlines: angle === MAX_ANGLE,
      circleOpacity: circleOpacity(angle),
    };
  }

  /** The applet blends the circle's colour from the ink to the background. */
  function circleOpacity(angle) {
    return Math.max(0, Math.min(1, 1 - angle / MAX_ANGLE));
  }

  /** The angle whose first corner is nearest to the point p (for dragging). */
  function angleFromPoint(p, centre) {
    const dx = p.x - centre.x;
    const dy = p.y - centre.y;
    if (!dx && !dy) return START_ANGLE;
    let raw = (Math.atan2(dy, dx) * 180) / Math.PI - 45;
    while (raw <= -180) raw += 360;
    while (raw > 180) raw -= 360;
    if (raw >= MIN_ANGLE && raw <= MAX_ANGLE) return clampAngle(raw);
    const gap = (a) => Math.abs(((raw - a + 540) % 360) - 180);
    return gap(MIN_ANGLE) <= gap(MAX_ANGLE) ? MIN_ANGLE : MAX_ANGLE;
  }

  /** Area of a polygon (shoelace). */
  function area(points) {
    let twice = 0;
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      twice += p.x * q.y - q.x * p.y;
    });
    return Math.abs(twice) / 2;
  }

  /** What the status line says. The applet itself had no messages. */
  function describe(state) {
    const a = state.angle;
    if (a === MAX_ANGLE) {
      return "Turned 45°. The small square's corners are at the midpoints of the big square's sides, " +
        "and the circle has faded away. The two dashed lines cut the big square into 8 equal triangles: " +
        "4 of them make the small square, so it has half the area.";
    }
    if (a === MIN_ANGLE) {
      return "Turned 0°. The small square stands straight, with its corners on the circle. " +
        "How big is it next to the big square? Turn it to 45°.";
    }
    const left = MAX_ANGLE - a;
    return "Turned " + a + "°. Same small square, corners still on the circle: " +
      left + (left === 1 ? " degree" : " degrees") +
      " to go before they reach the midpoints of the big square's sides.";
  }

  return {
    SIZE,
    MIN_ANGLE,
    MAX_ANGLE,
    START_ANGLE,
    clampAngle,
    start,
    move,
    result,
    corner,
    geometry,
    circleOpacity,
    angleFromPoint,
    area,
    describe,
  };
})();
