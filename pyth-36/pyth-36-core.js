"use strict";

/*
 * Pyth36 — the "Pythagorean Theorem By Dissection III" applet by
 * Alexander Bogomolny (cut-the-knot.org/Curriculum/Geometry/Pyth36.shtml).
 * The live page still embeds the Java applet, and its explanation links to
 * proof #36 on the Pythagorean theorem page: Böttcher's dissection, quoted
 * by Nelsen in Proofs Without Words II, p. 6.
 *
 * The picture starts with a right angle at B: A slides horizontally and C
 * vertically while B is free. Squares are erected outwards on AB, BC and CA.
 * Two lines through a point that divides CA in the ratio |BC|:|AB| cut the
 * two leg squares into eight triangles; copies of those triangles fill the
 * square on CA. When B is dragged off the right angle the pieces stop
 * filling it — that is the "mathematical droodle" the page asks you to crack.
 *
 * Every construction step is transcribed from Pyth36Canvas.DrawPythagoras and
 * the GeoSDoub helpers it calls: Rotate(p,q,angle,flag) turns q about p by
 * flag*angle; GetParallelTo(p,q,r) = p + 100(q-r); Intersect returns NaN when
 * |determinant| < 1. The applet has no switches, no messages and no win or
 * loss; the illustration is "done" once the player moves something.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data, so the page and the tutor share them.
 */

const Pyth36Core = (() => {
  // Pyth36.init: m_a = 50, m_b = 90. The page embeds the applet at 500x380.
  const WIDTH = 500;
  const HEIGHT = 380;
  const A_OFFSET = 50;
  const B_OFFSET = 90;
  const EDGE = 12;                  // presentation clamp for the handles
  const COLOR_NAMES = ["red", "blue", "green", "yellow"];

  // init(): P0 = ((W-a)/2, (H+b)/2), P1 = ((W+a)/2, (H+b)/2),
  //         P2 = ((W+a)/2, (H-b)/2)  with integer division as in Java.
  const START = {
    A: { x: (WIDTH - A_OFFSET) / 2, y: (HEIGHT + B_OFFSET) / 2 },
    B: { x: (WIDTH + A_OFFSET) / 2, y: (HEIGHT + B_OFFSET) / 2 },
    C: { x: (WIDTH + A_OFFSET) / 2, y: (HEIGHT - B_OFFSET) / 2 },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.FindOrientation: positive cross counts as +1, else -1. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(p,q,angle,flag): q turns about p by flag*angle. */
  function rotate(p, q, angle, flag) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle) * flag;
    return {
      x: p.x + cs * (q.x - p.x) - sn * (q.y - p.y),
      y: p.y + sn * (q.x - p.x) + cs * (q.y - p.y),
    };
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

  /** The three draggable points and the added Reset button. */
  function legalMoves(state) {
    if (!state) return [];
    return ["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] }))
      .concat([{ type: "reset" }]);
  }

  /**
   * One move. Pyth36Canvas$HMoveable calls Fix(2) (y fixed), VMoveable calls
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
    const angle = -Math.PI / 2 * orientation;
    // Pyth36Canvas locals L3..L8: the far corners of the three squares.
    const L3 = rotate(B, C, angle, -orientation);
    const L4 = rotate(C, B, angle, orientation);
    const L5 = rotate(C, A, angle, -orientation);
    const L6 = rotate(A, C, angle, orientation);
    const L7 = rotate(A, B, angle, -orientation);
    const L8 = rotate(B, A, angle, orientation);

    // S9, S10 lie on the line L7-L4; S12 and S13 are the parallel
    // constructions on the same line.
    const S9 = intersect(L7, L4, L5, C);
    const S10 = intersect(L7, L4, L6, A);
    const S12 = intersect(L7, L4, L3, getParallelTo(L3, L5, S9));
    const S13 = intersect(L7, L4, L8, getParallelTo(L8, L6, S10));

    // Copies of those cut points translated into the square on CA.
    const S14 = add(sub(L6, A), S10);
    const S15 = add(sub(L5, C), S9);
    const S16 = add(sub(L5, C), B);
    const S17 = add(sub(A, B), C);

    // L18 is the *mean* of two lengths; it equals each one only when the
    // angle at B is right. This is the applet's own quirk, kept as it is.
    const meanLength = (dist(C, S9) + dist(L3, S12)) / 2;
    const t = meanLength / dist(C, A);
    const S24 = add(A, mul(sub(C, A), t));
    const S25 = add(L5, mul(sub(L6, L5), t));

    // FillTri called four times per colour, in the bytecode's order.
    const triangles = {
      red: [[L3, L4, S12], [B, S9, C], [L5, S16, S15], [A, S17, S14]],
      blue: [[B, L3, S12], [C, S9, L4], [S17, A, S24], [L5, S25, S16]],
      green: [[A, S10, L7], [B, S13, L8], [S17, C, S24], [L6, S25, S16]],
      yellow: [[A, B, S10], [L7, L8, S13], [C, S17, S15], [L6, S14, S16]],
    };

    // GeoSDoub.DrawLine calls at the end of DrawPythagoras.
    const lines = [
      [C, L4], [L4, L3], [L3, B],
      [A, L6], [L6, L5], [L5, C],
      [B, L8], [L8, L7], [L7, A],
      [L7, L4],
      [A, S10], [C, S9], [L3, S12], [L8, S13],
      [S14, S15], [L6, S16], [L5, S16],
      [A, S17], [C, S17], [S24, S17], [S25, S16],
    ];

    const names = {
      A, B, C, L3, L4, L5, L6, L7, L8,
      S9, S10, S12, S13, S14, S15, S16, S17, S24, S25,
    };
    const nan = Object.values(names).some((p) => !finite(p));

    return {
      A, B, C, ...names, orientation, angle, t, meanLength, triangles, lines, nan,
      squares: {
        BC: [B, C, L4, L3],
        CA: [C, A, L6, L5],
        AB: [A, B, L8, L7],
      },
    };
  }

  /** Measurements used by the status line and checked in the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g || g.nan) return null;
    const a = dist(g.B, g.C);     // |BC|
    const b = dist(g.A, g.C);     // |CA|, the slanted side
    const c = dist(g.A, g.B);     // |AB|
    const rightDot = dot(sub(g.A, g.B), sub(g.C, g.B));
    const right = Math.abs(rightDot) <= 1e-9 * Math.max(1, a * c);
    const area = (tri) => triangleArea(...tri);
    const areas = {};
    for (const name of COLOR_NAMES) areas[name] = g.triangles[name].map(area);
    const legBC = areas.red[0] + areas.red[1] + areas.blue[0] + areas.blue[1];
    const legAB = areas.green[0] + areas.green[1] + areas.yellow[0] + areas.yellow[1];
    const hypCA = areas.red[2] + areas.red[3] + areas.blue[2] + areas.blue[3] +
      areas.green[2] + areas.green[3] + areas.yellow[2] + areas.yellow[3];
    return {
      a, b, c, rightDot, right, t: g.t,
      meanLength: g.meanLength,
      segmentFromC: dist(g.C, g.S9),
      segmentFromL3: dist(g.L3, g.S12),
      hypRatio: dist(g.A, g.S24) / dist(g.S24, g.C),
      squareAreas: { BC: a * a, CA: b * b, AB: c * c },
      areas,
      legBC, legAB, hypCA,
      coversLegs: Math.abs(legBC - a * a) <= 1e-6 * Math.max(1, a * a) &&
        Math.abs(legAB - c * c) <= 1e-6 * Math.max(1, c * c),
      fillsHyp: Math.abs(hypCA - b * b) <= 1e-6 * Math.max(1, b * b),
    };
  }

  return {
    WIDTH, HEIGHT, A_OFFSET, B_OFFSET, EDGE, START, COLOR_NAMES,
    add, sub, mul, dot, cross, dist, copy, finite, midpoint, triangleArea,
    findOrientation, rotate, getParallelTo, intersect,
    clampPoint, start, legalMoves, move, result, compute, facts,
  };
})();
