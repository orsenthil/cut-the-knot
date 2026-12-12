"use strict";

/*
 * Pyth361 - Böttcher's dissection of the squares on a right triangle's sides.
 * This is the variant of proof #36 that S. K. Stein gives in Mathematics:
 * The Man-Made Universe, p. 74; the other variant (Nelsen's) is Pyth36.
 *
 * A triangle ABC is drawn together with a square on each side. A slides
 * horizontally and C vertically while B is free, so only the opening
 * position has a right angle at B - there CA is the hypotenuse. The two leg
 * squares are cut into eight coloured triangles, and the square on CA is cut
 * into eight triangles of the same four colours. When the angle at B is
 * right, the coloured pieces of the CA square have exactly the areas of the
 * pieces cut from the leg squares, which is Böttcher's proof that
 * BC² + AB² = CA². When B is dragged off the right angle the colour areas no
 * longer match, so the picture shows the theorem, not just a decoration.
 *
 * The construction is transcribed from Pyth361Canvas.DrawPythagoras and the
 * GeoSDoub helpers it calls: Rotate(p,q,angle,flag) turns q about p by
 * flag*angle; GetParallelTo(p,q,r) = p + 100(q-r); Intersect returns NaN when
 * the determinant is below 1 in absolute value. The applet has no options,
 * no messages and no win or loss; the illustration is "done" once explored.
 *
 * This file is the geometry only: no document, no window, no storage, one
 * global. Positions are plain data, so the page and the tutor share them.
 */

const Pyth361Core = (() => {
  // Pyth361Canvas: m_a = 50, m_b = 90; the page embeds the applet 500x380.
  const WIDTH = 500;
  const HEIGHT = 380;
  const A_OFFSET = 50;
  const B_OFFSET = 90;
  const EDGE = 12;                  // presentation clamp for the handles
  // FillTri order in DrawPythagoras, and the same four colours in BigSquare.
  const COLOR_NAMES = ["blue", "red", "green", "yellow"];

  // init(): P0 = ((W-a)/2, (H+b)/2), P1 = ((W+a)/2, (H+b)/2),
  //         P2 = ((W+a)/2, (H-b)/2)  with integer division as in Java.
  const START = {
    A: { x: (WIDTH - A_OFFSET) / 2, y: (HEIGHT + B_OFFSET) / 2 },
    B: { x: (WIDTH + A_OFFSET) / 2, y: (HEIGHT + B_OFFSET) / 2 },
    C: { x: (WIDTH + A_OFFSET) / 2, y: (HEIGHT - B_OFFSET) / 2 },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.Rotate(p,q,angle,flag): q turns about p by flag*angle. */
  function rotate(p, q, angle, flag) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle) * flag;
    return {
      x: p.x + cs * (q.x - p.x) - sn * (q.y - p.y),
      y: p.y + sn * (q.x - p.x) + cs * (q.y - p.y),
    };
  }

  /** GeoSDoub.FindOrientation: positive cross counts as +1, else -1. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.GetParallelTo(p,q,r) = p + 100(q-r). */
  function getParallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /** GeoSDoub.Intersect of two lines, with its |determinant| < 1 cutoff. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** Unsigned area of a three-point polygon. */
  function triangleArea(a, b, c) {
    return Math.abs(cross(sub(b, a), sub(c, a))) / 2;
  }

  /** Presentation only: keep a dragged handle inside the board. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** A fresh picture; explicit corners are accepted for the logic test. */
  function start(options) {
    const o = options || {};
    const s = {
      A: finite(o.A) ? copy(o.A) : copy(START.A),
      B: finite(o.B) ? copy(o.B) : copy(START.B),
      C: finite(o.C) ? copy(o.C) : copy(START.C),
      moves: 0,
      explored: false,
      last: "",
    };
    return s;
  }

  /** The three draggable points and the Reset button. */
  function legalMoves(state) {
    if (!state) return [];
    return ["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] }))
      .concat([{ type: "reset" }]);
  }

  /**
   * One move. Pyth361Canvas$HMoveable calls Fix(2) (y fixed), VMoveable calls
   * Fix(1) (x fixed), and MoveableDude ("the Dude") is free.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      const p = copy(m.point);
      next = { ...state };
      if (m.name === "A") next.A = { x: p.x, y: state.A.y };
      else if (m.name === "C") next.C = { x: state.C.x, y: p.y };
      else next.B = p;
      next.last = m.name;
    } else if (m.type === "reset") {
      next = start();
      next.last = "reset";
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss; it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The complete construction for one position, in board units. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const { A, B, C } = state;

    const orientation = findOrientation(A, B, C);
    const HALF = Math.PI / 2;
    // Pyth361Canvas locals L3..L8: the far corners of the three squares.
    const L3 = rotate(B, C, HALF, -orientation);
    const L4 = rotate(C, B, HALF, orientation);
    const L5 = rotate(C, A, HALF, -orientation);
    const L6 = rotate(A, C, HALF, orientation);
    const L7 = rotate(A, B, HALF, -orientation);
    const L8 = rotate(B, A, HALF, orientation);

    const L9 = getParallelTo(B, A, C);
    const L10 = intersect(B, L9, C, L3);
    const L11 = intersect(B, L9, A, L8);

    const L13 = intersect(C, L3, L4, getParallelTo(C, B, L3));
    const L14 = intersect(A, L8, L7, getParallelTo(L7, B, L9));

    // L15 and L16 are the translates of L5 and A by B-C and C-B: the two
    // corners of a rectangle (for a right angle) cut out of the CA square.
    const L15 = { x: L5.x + B.x - C.x, y: L5.y + B.y - C.y };
    const L16 = { x: A.x + C.x - B.x, y: A.y + C.y - B.y };
    const L17 = intersect(A, C, L16, getParallelTo(L16, C, L3));
    const L18 = intersect(L6, L5, L15, getParallelTo(L15, C, L3));
    const cut = getParallelTo(L16, L7, L4);
    const L19 = intersect(L16, cut, L6, A);
    const L20 = intersect(L16, cut, L5, C);

    // FillTri calls in bytecode order; indices 0,1 are cut from the leg
    // squares, 2,3 are drawn inside the square on CA by BigSquare.
    const triangles = {
      blue: [[L3, L4, L13], [B, L10, C], [L16, A, L17], [L5, L18, L15]],
      red: [[B, L3, L10], [C, L13, L4], [A, L19, L16], [L5, L20, L15]],
      green: [[A, L14, L7], [B, L11, L8], [C, L16, L20], [L6, L19, L15]],
      yellow: [[A, B, L11], [L7, L8, L14], [L16, C, L17], [L6, L18, L15]],
    };

    // The three squares, in the order the applet outlines them.
    const squares = {
      BC: [B, C, L4, L3],
      CA: [C, A, L6, L5],
      AB: [A, B, L8, L7],
    };

    // The lines drawn inside the squares, after the outlines: C-L3 and the
    // cuts that divide the leg squares (DrawPythagoras), then BigSquare's.
    const cuts = [
      [C, L3], [A, L8], [B, L11], [B, L10], [L4, L13], [L7, L14],
      [L19, L20], [L6, L15], [L5, L15], [A, L16], [C, L16], [L17, L16], [L18, L15],
    ];

    const named = {
      A, B, C, L3, L4, L5, L6, L7, L8, L9, L10, L11, L13, L14, L15, L16,
      L17, L18, L19, L20,
    };
    const nan = Object.values(named).some((p) => !finite(p)) ||
      Object.values(triangles).some((ts) => ts.some((t) => t.some((p) => !finite(p)))) ||
      Object.values(squares).some((s) => s.some((p) => !finite(p))) ||
      cuts.some(([p, q]) => !finite(p) || !finite(q));

    return {
      A, B, C, ...named, orientation, triangles, squares, cuts, nan,
    };
  }

  /** Measurements used by the status line and checked in the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g || g.nan) return null;
    const a = dist(g.B, g.C);     // |BC|
    const c = dist(g.A, g.B);     // |AB|
    const b = dist(g.A, g.C);     // |CA|, the slanted side
    const rightDot = dot(sub(g.A, g.B), sub(g.C, g.B));
    const right = Math.abs(rightDot) <= 1e-9 * Math.max(1, a * c);
    const area = (t) => triangleArea(t[0], t[1], t[2]);
    const piece = {};
    for (const name of COLOR_NAMES) piece[name] = g.triangles[name].map(area);
    const sum = (xs) => xs.reduce((u, v) => u + v, 0);
    const smallTotals = {};
    const bigTotals = {};
    for (const name of COLOR_NAMES) {
      smallTotals[name] = sum(piece[name].slice(0, 2));
      bigTotals[name] = sum(piece[name].slice(2, 4));
    }
    const smallTotal = sum(Object.values(smallTotals));
    const bigTotal = sum(Object.values(bigTotals));
    const tolerance = (v) => 1e-9 * Math.max(1, v);
    // The colour identities that hold exactly when the angle at B is right:
    // the blue+red part of the CA square is the BC square, and the green and
    // the yellow parts separately match their counterparts from the AB square.
    const blueRed = bigTotals.blue + bigTotals.red;
    const greenYellow = bigTotals.green + bigTotals.yellow;
    const blueRedGap = Math.abs(blueRed - a * a);
    const greenYellowGap = Math.abs(greenYellow - c * c);
    const greenGap = Math.abs(bigTotals.green - smallTotals.green);
    const yellowGap = Math.abs(bigTotals.yellow - smallTotals.yellow);
    const match = right &&
      blueRedGap <= tolerance(a * a) && greenYellowGap <= tolerance(c * c) &&
      greenGap <= tolerance(c * c) && yellowGap <= tolerance(c * c);
    return {
      a, b, c, rightDot, right,
      squareAreas: { BC: a * a, CA: b * b, AB: c * c },
      piece, smallTotals, bigTotals, smallTotal, bigTotal,
      blueRed, greenYellow, blueRedGap, greenYellowGap, greenGap, yellowGap, match,
      cutsFillLegs: Math.abs(smallTotal - (a * a + c * c)) <= tolerance(smallTotal),
      cutsFillHyp: Math.abs(bigTotal - b * b) <= tolerance(bigTotal),
    };
  }

  return {
    WIDTH, HEIGHT, A_OFFSET, B_OFFSET, EDGE, START, COLOR_NAMES,
    add, sub, dot, cross, dist, copy, finite, triangleArea,
    findOrientation, rotate, getParallelTo, intersect,
    clampPoint, start, legalMoves, move, result, compute, facts,
  };
})();
