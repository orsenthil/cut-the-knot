"use strict";

/*
 * Fibonacci Dissection (Fibonacci Bamboozlement): Alexander Bogomolny's applet
 * FibonacciDissection.
 *
 * A square of side F(N+1) is cut into two right triangles and two trapezoids,
 * and the four pieces seem to fit a rectangle F(N) wide and F(N+2) tall. By
 * Cassini's identity F(N) F(N+2) = F(N+1)^2 - (-1)^N, so the rectangle is one
 * cell bigger (N odd) or one cell smaller (N even): along the diagonal the
 * pieces leave a gap, or overlap, in a thin parallelogram of area exactly 1.
 *
 * Transcribed from FibonacciDissectionCanvas.Reset and the MoveablePoly and
 * RotatingPoly classes. Coordinates are the applet's pixels (y downwards),
 * with its integer division, on a 520 by 360 board (the page shows x from 38 to 482). The trapezoids only
 * slide. The triangles turn as they go: the angle is a quarter turn times
 * (distance from home) / (distance from home to goal). A piece is drawn in its
 * place once its middle is within SNAP of the goal (the applet's 4 pixels,
 * widened to 10 here for fingertips and arrow keys).
 *
 * The position is plain data: {n, at: [{dx, dy} x 4], order, moves}, where
 * (dx, dy) is how far each piece's middle is from where it was cut.
 * One global, FibonacciDissectionCore; no DOM.
 */
const FibonacciDissectionCore = (() => {
  const N_MIN = 2;
  const N_MAX = 10;
  const N_DEFAULT = 5;
  const WIDTH = 520;
  const HEIGHT = 360;
  const EYE_Y = 60;
  const MARGIN = 10;
  const SNAP = 10;
  // The part of the applet's width the page shows; a piece's middle stays in it.
  const VIEW_LEFT = 38;
  const VIEW_RIGHT = 482;

  const NAMES = ["red triangle", "pink triangle", "blue piece", "green piece"];
  const KEYS = ["red", "pink", "blue", "green"];
  const TURNS = [true, true, false, false];

  /** The applet's Fibonacci.GetNum: 1, 1, 2, 3, 5, ... from index 0. */
  function fib(i) {
    let a = 1, b = 1;
    for (let k = 0; k < i; k++) { const t = a + b; a = b; b = t; }
    return a;
  }

  const idiv = (p, q) => Math.trunc(p / q);

  /** The applet's sizes: square side a, rectangle b by d, c the short leg. */
  function layout(n) {
    const a = fib(n), b = fib(n - 1), c = fib(n - 2), d = fib(n + 1);
    const cell = idiv(Math.min(WIDTH - 3 * MARGIN, HEIGHT - EYE_Y - MARGIN), a + b);
    const x = idiv(WIDTH - cell * (a + b), 3);
    const y = EYE_Y + idiv(HEIGHT - EYE_Y - cell * a, 2);
    const rectY = EYE_Y + idiv(HEIGHT - EYE_Y - cell * d, 2);
    const rectX = 2 * x + cell * a;
    return { n, a, b, c, d, cell, x, y, rectX, rectY };
  }

  /** The four pieces: where they are cut, and where they belong. */
  function pieces(n) {
    const L = layout(n);
    const { a, b, c, d, cell } = L;
    const sq = (list) => list.map(([u, v]) => ({ x: L.x + cell * u, y: L.y + cell * v }));
    const re = (list) => list.map(([u, v]) => ({ x: L.rectX + cell * u, y: L.rectY + cell * v }));
    // Corners in grid cells: of the square, and of the rectangle.
    const cut = [
      [[0, 0], [a, 0], [a, c]],
      [[0, 0], [0, c], [a, c]],
      [[0, c], [0, a], [c, a], [b, c]],
      [[b, c], [c, a], [a, a], [a, c]],
    ];
    const goal = [
      [[b, 0], [b, a], [b - c, a]],
      [[0, d], [0, d - a], [c, d - a]],
      [[0, 0], [0, b], [c, b], [b, 0]],
      [[b - c, a], [0, d], [b, d], [b, a]],
    ];
    return cut.map((p, id) => {
      const home = sq(p), target = re(goal[id]);
      return { id, key: KEYS[id], name: NAMES[id], turns: TURNS[id], cells: p, goalCells: goal[id], home, target, from: middle(home), to: middle(target) };
    });
  }

  /** The average of the corners, the point a triangle turns about. */
  function middle(poly) {
    let x = 0, y = 0;
    for (const p of poly) { x += p.x; y += p.y; }
    return { x: x / poly.length, y: y / poly.length };
  }

  /** Area of a simple polygon. */
  function area(poly) {
    let s = 0;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      s += p.x * q.y - q.x * p.y;
    });
    return Math.abs(s) / 2;
  }

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Where the middle of piece `id` is now. */
  function centreOf(state, id) {
    const p = pieces(state.n)[id];
    return { x: p.from.x + state.at[id].dx, y: p.from.y + state.at[id].dy };
  }

  /** The quarter-turn fraction of a triangle whose middle is at `centre`. */
  function turnAngle(piece, centre) {
    return (Math.PI / 2) * (dist(piece.from, centre) / dist(piece.to, piece.from));
  }

  /** True when the piece is drawn in its place in the rectangle. */
  function placed(state, id) {
    const p = pieces(state.n)[id];
    return dist(centreOf(state, id), p.to) < SNAP;
  }

  /** The corners of piece `id` as drawn. */
  function shape(state, id) {
    const p = pieces(state.n)[id];
    const centre = centreOf(state, id);
    if (dist(centre, p.to) < SNAP) return p.target;
    if (!p.turns) return p.home.map((v) => ({ x: v.x + state.at[id].dx, y: v.y + state.at[id].dy }));
    if (dist(centre, p.from) < SNAP) return p.home;
    const t = turnAngle(p, centre), cos = Math.cos(t), sin = Math.sin(t);
    return p.home.map((v) => {
      const u = v.x - p.from.x, w = v.y - p.from.y;
      return { x: centre.x + u * cos - w * sin, y: centre.y + u * sin + w * cos };
    });
  }

  const clampN = (n) => Math.max(N_MIN, Math.min(N_MAX, Math.trunc(Number(n)) || N_DEFAULT));

  /** A fresh cut square. */
  function start(options) {
    const n = clampN(options && options.n !== undefined ? options.n : N_DEFAULT);
    return { n, at: [0, 1, 2, 3].map(() => ({ dx: 0, dy: 0 })), order: [0, 1, 2, 3], moves: 0 };
  }

  const isId = (id) => Number.isInteger(id) && id >= 0 && id < 4;

  /** Piece `id` brought to the front, as the applet does when it is picked up. */
  function raise(state, id) {
    if (!isId(id)) return null;
    return { ...state, order: state.order.filter((v) => v !== id).concat(id) };
  }

  /**
   * Moves: {type:"drag", id, dx, dy} puts piece `id` (dx, dy) from where it was
   * cut, keeping its middle on the board; {type:"place", id} puts it exactly in
   * its place; {type:"n", n} cuts a new square (2 to 10); {type:"reset"}.
   */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "n") {
      return Number.isInteger(m.n) && m.n >= N_MIN && m.n <= N_MAX ? start({ n: m.n }) : null;
    }
    if (m.type === "reset") return start({ n: state.n });
    if (!isId(m.id)) return null;
    const p = pieces(state.n)[m.id];
    let dx, dy;
    if (m.type === "drag") {
      if (!Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
      dx = Math.max(VIEW_LEFT, Math.min(VIEW_RIGHT, p.from.x + m.dx)) - p.from.x;
      dy = Math.max(0, Math.min(HEIGHT, p.from.y + m.dy)) - p.from.y;
    } else if (m.type === "place") {
      dx = p.to.x - p.from.x;
      dy = p.to.y - p.from.y;
    } else return null;
    const next = raise(state, m.id);
    next.at = state.at.map((o, i) => (i === m.id ? { dx, dy } : o));
    next.moves = state.moves + 1;
    return next;
  }

  const placedCount = (state) => [0, 1, 2, 3].filter((id) => placed(state, id)).length;

  /** The moves a button could make from here. */
  const legalMoves = (state) => [0, 1, 2, 3].filter((id) => !placed(state, id)).map((id) => ({ type: "place", id }));

  /** "done" when all four pieces are in the rectangle (the applet's eyes open). */
  const result = (state) => (placedCount(state) === 4 ? "done" : null);

  /**
   * The numbers behind the picture: the two areas in cells, and the sliver:
   * its corners in rectangle cells and whether it is a gap or an overlap.
   */
  function facts(n) {
    const { a, b, c, d } = layout(n);
    const sliver = [[b, 0], [c, b], [0, d], [b - c, a]];
    return { a, b, c, d, square: a * a, rectangle: b * d, kind: b * d > a * a ? "gap" : "overlap", sliver };
  }

  return {
    N_MIN, N_MAX, N_DEFAULT, WIDTH, HEIGHT, EYE_Y, SNAP, VIEW_LEFT, VIEW_RIGHT, NAMES, KEYS,
    fib, layout, pieces, middle, area, centreOf, turnAngle, placed, placedCount, shape,
    start, raise, move, legalMoves, result, facts,
  };
})();
