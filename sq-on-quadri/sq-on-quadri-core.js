"use strict";

/*
 * Squares on Sides of a Quadrilateral: the geometry of Alexander Bogomolny's
 * applet SqOnQuadri, transcribed from its bytecode.
 *
 * Four draggable points A, B, C, D make a quadrilateral. A square is built on
 * each side, all on the same hand of the direction of travel A, B, C, D, A.
 * Their centres are O1 (on AB), O2 (BC), O3 (CD) and O4 (DA), and the applet
 * joins O1 to O3 and O2 to O4.
 *
 * The key idea is the quarter turn. The centre of the square on PQ is the
 * midpoint of PQ moved by half of PQ turned a quarter. Adding those up shows
 * that the segment O2O4 is the segment O1O3 turned a quarter (Van Aubel), and
 * that both vanish exactly when the diagonal BD is AC turned a quarter.
 *
 * No document, no window, no storage: one global. A position is plain data in
 * the applet's screen coordinates (y grows downwards).
 */
const SqOnQuadriCore = (() => {
  // The applet's tag is gone from the page; its parameter notes say
  // "(400 seems optimal)" for the width and "(250 seems optimal)" for height.
  const WIDTH = 400;
  const HEIGHT = 250;
  // The page's board: larger than the applet's canvas, so that the opening
  // squares, which run off a 400 x 250 canvas, can be seen whole.
  const VIEW = { x: -10, y: -50, width: 440, height: 440 };
  const MARGIN = 6;           // a corner stays this far inside the board
  const ZERO = 1e-6;          // shorter than this is "no length" (rounding)
  const NAMES = ["A", "B", "C", "D"];

  const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** init(): the four opening points, placed about the middle of the canvas. */
  function initialPoints(width, height) {
    const x = width / 2;
    const y = (2 * (height / 2)) / 3;
    return {
      A: { x: x, y: y },
      B: { x: x - 100, y: y + 80 },
      C: { x: x - 50, y: y + 120 },
      D: { x: x + 120, y: y + 40 },
    };
  }

  function start() {
    return Object.assign(initialPoints(WIDTH, HEIGHT), { moves: 0, explored: false });
  }

  /*
   * The applet drags in whole pixels, adding them to a point that started at
   * a whole x and a y ending in a third (A is at 200, 83.33...). The port
   * keeps every point on that same grid, inside the board.
   */
  const OFFSET = initialPoints(WIDTH, HEIGHT).A.y % 1;

  function snap(p) {
    const lo = { x: VIEW.x + MARGIN, y: VIEW.y + MARGIN };
    const hi = { x: VIEW.x + VIEW.width - MARGIN, y: VIEW.y + VIEW.height - MARGIN };
    const x = Math.max(lo.x, Math.min(hi.x, Math.round(p.x)));
    const j = Math.max(Math.ceil(lo.y - OFFSET),
      Math.min(Math.floor(hi.y - OFFSET), Math.round(p.y - OFFSET)));
    return { x: x, y: j + OFFSET };
  }

  /** The position with one corner moved, or null if there is no such move. */
  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !isPoint(p)) return null;
    const q = snap(p);
    const old = state[name];
    if (Math.abs(old.x - q.x) < ZERO && Math.abs(old.y - q.y) < ZERO) return state;
    return Object.assign({}, state, { [name]: q, moves: state.moves + 1, explored: true });
  }

  /*
   * DrawSquare(P, Q): the two far corners are Q turned about P by +90 degrees
   * and P turned about Q by -90 degrees (GeoSDoub.Rotate), and the centre is
   * the midpoint of the diagonal from P to the second of these.
   */
  function square(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const nearP = { x: p.x - dy, y: p.y + dx };
    const nearQ = { x: q.x - dy, y: q.y + dx };
    return { corners: [p, q, nearQ, nearP], center: midpoint(p, nearQ) };
  }

  /** Twice the signed area of ABC; positive is clockwise on the screen. */
  const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  /** Do the segments ab and cd cross at a point inside both? */
  function cross(a, b, c, d) {
    return turn(a, b, c) * turn(a, b, d) < -ZERO && turn(c, d, a) * turn(c, d, b) < -ZERO;
  }

  /*
   * Which way the squares point, for the words under the picture: "outward" or
   * "inward" for a quadrilateral that does not cross itself, "crossed" for one
   * that does, "flat" when it has no area (or only touches itself).
   */
  function shape(s) {
    const { A, B, C, D } = s;
    if (cross(A, B, C, D) || cross(B, C, D, A)) return "crossed";
    const twice = turn(A, B, C) + turn(A, C, D);
    if (Math.abs(twice) < ZERO) return "flat";
    // Touching boundaries (a corner on a far side) have no clear inside.
    const on = (p, a, b) => Math.abs(turn(a, b, p)) < ZERO &&
      (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) < -ZERO;
    const pts = [A, B, C, D];
    for (let i = 0; i < 4; i++) {
      for (let k = 1; k <= 2; k++) {
        if (on(pts[i], pts[(i + k) % 4], pts[(i + k + 1) % 4])) return "flat";
      }
    }
    // The squares lie to the clockwise side of each side (on the screen), which
    // is inside when the corners themselves run clockwise.
    return twice > 0 ? "inward" : "outward";
  }

  /** Everything the picture and the words need. */
  function compute(s) {
    const squares = [square(s.A, s.B), square(s.B, s.C), square(s.C, s.D), square(s.D, s.A)];
    const O = squares.map((q) => q.center);
    const len13 = dist(O[0], O[2]);
    const len24 = dist(O[1], O[3]);
    const flat13 = len13 < ZERO, flat24 = len24 < ZERO;
    let angle = null; // degrees between the two lines, in [0, 90]
    if (!flat13 && !flat24) {
      const u = { x: O[2].x - O[0].x, y: O[2].y - O[0].y };
      const v = { x: O[3].x - O[1].x, y: O[3].y - O[1].y };
      angle = (Math.atan2(Math.abs(u.x * v.y - u.y * v.x), Math.abs(u.x * v.x + u.y * v.y)) *
        180) / Math.PI;
    }
    const inView = (p) => p.x >= VIEW.x && p.x <= VIEW.x + VIEW.width &&
      p.y >= VIEW.y && p.y <= VIEW.y + VIEW.height;
    return {
      squares: squares,
      centers: O,
      len13: flat13 ? 0 : len13,
      len24: flat24 ? 0 : len24,
      collapsed: flat13 && flat24,
      angle: angle,
      diagAC: dist(s.A, s.C),
      diagBD: dist(s.B, s.D),
      shape: shape(s),
      cut: squares.some((q) => !q.corners.every(inView)),
    };
  }

  /** A drawing, not a game: it counts as finished once a corner has moved. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, VIEW, MARGIN, ZERO, NAMES,
    initialPoints, start, snap, withPoint, square, shape, compute, result,
  };
})();
