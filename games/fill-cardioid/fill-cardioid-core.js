"use strict";

/*
 * Fill Cardioid: a heart shape painted with circles, from Alexander
 * Bogomolny's applet FillCardioid ("Cardioid as envelope of circles").
 *
 * A black circle has a fixed point A on it. A dot is dragged round the black
 * circle, and at every place it stops a filled circle is painted, centred on
 * the dot and passing through A. All such circles together fill a cardioid
 * with its cusp at A: seen from A, the circle whose centre is at angle t
 * reaches 2R(cos(t - f) - cos f) in the direction f, which is largest, namely
 * 2R(1 - cos f), when t = f.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, FillCardioidCore.
 *
 * The arithmetic is the applet's, in whole units on its 400 by 370 canvas:
 *  - a drag counts only while the pointer is more than half and less than
 *    twice the black circle's radius from its centre;
 *  - the dot is the pointer pulled radially on to the circle, each
 *    coordinate cut to a whole number;
 *  - the painted radius is the distance from the dot to A, cut likewise;
 *  - a press farther than one and a half radii from the centre wipes the
 *    picture, and the first drag step after any press is ignored.
 *
 * The position is plain data: the dots painted so far, oldest first, with a
 * repeated dot moved to the end (painting the same circle again covers the
 * earlier copy completely, so the picture is the same).
 */
const FillCardioidCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 370;
  const R = Math.trunc(Math.min(WIDTH, HEIGHT) / 6);              // 61
  const CENTER = { x: Math.trunc(WIDTH / 2), y: Math.trunc(HEIGHT / 2) };
  const A = { x: CENTER.x + R, y: CENTER.y };
  const WIPE_BEYOND = Math.trunc((3 * R) / 2);                    // 91
  const SECTORS = 8;                // "all the way round" = a dot in each eighth
  const ALL = (1 << SECTORS) - 1;

  /** A fresh picture: nothing painted, the dot resting on A. */
  function start() {
    return { dots: [], dot: { x: A.x, y: A.y }, angle: 0, seen: 0, fresh: true };
  }

  /** The radius of the circle painted at a dot. */
  function radiusAt(x, y) {
    return Math.trunc(Math.hypot(x - A.x, y - A.y));
  }

  /** Angle of a point about the centre, in degrees, anticlockwise from A. */
  function angleOf(x, y) {
    const d = (Math.atan2(CENTER.y - y, x - CENTER.x) * 180) / Math.PI;
    return (Math.round(d) + 360) % 360;
  }

  /** The dot a pointer at (mx, my) gives, or null if it is out of range. */
  function dotFor(mx, my) {
    const dx = CENTER.x - Math.floor(mx);
    const dy = CENTER.y - Math.floor(my);
    const t = Math.sqrt(dx * dx + dy * dy) / R;
    if (!(t > 0.5 && t < 2)) return null;
    return { x: Math.trunc(CENTER.x - dx / t), y: Math.trunc(CENTER.y - dy / t) };
  }

  function paint(state, dot, angle) {
    const dots = state.dots.filter((d) => d[0] !== dot.x || d[1] !== dot.y);
    dots.push([dot.x, dot.y]);
    const sector = Math.floor(angle / (360 / SECTORS)) % SECTORS;
    return { dots, dot, angle, seen: state.seen | (1 << sector), fresh: false };
  }

  /** Does a press at (mx, my) wipe the picture? */
  function wipes(mx, my) {
    const dx = CENTER.x - Math.floor(mx);
    const dy = CENTER.y - Math.floor(my);
    return Math.trunc(Math.sqrt(dx * dx + dy * dy)) > WIPE_BEYOND;
  }

  /** The button goes down at (mx, my). */
  function press(state, mx, my) {
    const s = wipes(mx, my) ? start() : { ...state };
    s.fresh = true;
    return s;
  }

  /** The pointer moves to (mx, my) with the button down. */
  function drag(state, mx, my) {
    if (state.fresh) return { ...state, fresh: false };
    const dot = dotFor(mx, my);
    return dot ? paint(state, dot, angleOf(dot.x, dot.y)) : { ...state };
  }

  /** Keyboard: turn the dot by some degrees (anticlockwise is positive). */
  function turn(state, degrees) {
    const angle = (((state.angle + degrees) % 360) + 360) % 360;
    const t = (angle * Math.PI) / 180;
    const dot = dotFor(Math.round(CENTER.x + R * Math.cos(t)),
                       Math.round(CENTER.y - R * Math.sin(t)));
    return paint(state, dot, angle);
  }

  /** The painted circles, oldest first. */
  function circles(state) {
    return state.dots.map(([x, y]) => ({ x, y, r: radiusAt(x, y) }));
  }

  /** How many of the eighths of the black circle have had a dot. */
  function eighths(state) {
    let n = 0;
    for (let i = 0; i < SECTORS; i++) if (state.seen & (1 << i)) n++;
    return n;
  }

  /** "done" once the dot has been all the way round. */
  function result(state) {
    return state.seen === ALL ? "done" : null;
  }

  /** The point of the ideal cardioid seen from A in the direction f (radians). */
  function cardioidPoint(f) {
    const rho = 2 * R * (1 - Math.cos(f));
    return { x: A.x + rho * Math.cos(f), y: A.y - rho * Math.sin(f) };
  }

  return {
    WIDTH, HEIGHT, R, CENTER, A, WIPE_BEYOND, SECTORS,
    start, radiusAt, angleOf, dotFor, wipes, press, drag, turn,
    circles, eighths, result, cardioidPoint,
  };
})();
