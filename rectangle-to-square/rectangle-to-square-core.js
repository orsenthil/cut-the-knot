"use strict";

/*
 * Squaring a Rectangle — the geometry behind Alexander Bogomolny's Java
 * applet RectangleToSquare (cut-the-knot.org/Curriculum/Geometry/
 * RectangleToSquare.shtml; the live page still embeds the applet).
 *
 * Three draggable points lie on one horizontal line. RectangleToSquareCanvas.
 * UpgradePoints() keeps their y coordinates equal; Compute() makes the
 * middle one B, the left one A and the right one C. D and E close the
 * rectangle ABDE below the line, the semicircle on diameter AC rises above
 * it, F is its intersection with the vertical through B, and BF G H is the
 * square. The altitude BF of the right triangle AFC is the geometric mean
 * of AB and BC, so BF² = AB·BC.
 *
 * Faithful details from the bytecode: D is one unit (one applet pixel) lower
 * than BC, so the drawn rectangle has height BC+1 — the page's BC = BD and
 * AB·BD claims are one unit off for the drawn picture, as the maths section
 * says. A side is drawn only when both AB and BC are at least 1; otherwise
 * Compute() uses side 0. ShowNames starts off because the page supplies no
 * ShowNames parameter.
 *
 * This file is logic only: no document, no window, no storage, one global.
 * A position is plain data, so the page and the tutor can share it.
 */
const RectangleToSquareCore = (() => {
  // RectangleToSquareCanvas.init(), scaled from the applet's 450-pixel-wide
  // canvas to a 420 by 300 SVG board: Ap = (W/4, 2H/3), Cp = (W-Ap.x, Ap.y),
  // Bp = (Ap.x + 2*Cp.x)/3.  SetPoint() gives each handle a 5-pixel hit
  // radius in the applet; the SVG handles have their own visual radius.
  const WIDTH = 420;
  const HEIGHT = 300;
  const PAD = 12; // keep the dragged handles and their labels on the board
  const HANDLES = ["P", "Q", "R"]; // identities: Ap, Bp, Cp in the bytecode

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampPoint = (p) => ({
    x: clamp(p.x, PAD, WIDTH - PAD),
    y: clamp(p.y, PAD, HEIGHT - PAD),
  });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const round = Math.round; // applet's a(double) helper

  /** InsideTest.IsInside(p,q,r): (p-q)·(p-r) <= 0, i.e. p between q and r. */
  function inside(p, q, r) {
    return (p.x - q.x) * (p.x - r.x) + (p.y - q.y) * (p.y - r.y) <= 0;
  }

  /** The opening picture, straight from init(). */
  function start(options) {
    const o = options || {};
    const base = {
      P: { x: WIDTH / 4, y: (2 * HEIGHT) / 3 },
      R: { x: (3 * WIDTH) / 4, y: (2 * HEIGHT) / 3 },
    };
    base.Q = { x: (base.P.x + 2 * base.R.x) / 3, y: base.P.y };
    const s = {
      P: base.P, Q: base.Q, R: base.R,
      showNames: o.showNames === true,
      moves: 0,
      explored: false,
    };
    if (o.showNames !== undefined) s.showNames = !!o.showNames;
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
      if (finite(s[name]) && name !== "P") s[name] = { x: s[name].x, y: s.P.y };
    }
    return s;
  }

  /**
   * RectangleToSquareCanvas.Compute(): role assignment, rectangle, arc,
   * square and the numbers behind the page's formula, in board units.
   */
  function geometry(s) {
    let A, B, C;
    // The applet checks these three tests in this exact order, so ties keep
    // the first matching branch.
    if (inside(s.Q, s.P, s.R)) {
      B = s.Q;
      if (s.P.x < s.R.x) { A = s.P; C = s.R; } else { A = s.R; C = s.P; }
    } else if (inside(s.R, s.Q, s.P)) {
      B = s.R;
      if (s.Q.x < s.P.x) { A = s.Q; C = s.P; } else { A = s.P; C = s.Q; }
    } else if (inside(s.P, s.Q, s.R)) {
      B = s.P;
      if (s.Q.x < s.R.x) { A = s.Q; C = s.R; } else { A = s.R; C = s.Q; }
    } else {
      // Unreachable while UpgradePoints keeps all three y values equal.
      [A, B, C] = [s.P, s.Q, s.R].slice().sort((a, b) => a.x - b.x);
    }

    const O = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
    const D = { x: B.x, y: B.y + (C.x - B.x) + 1 };
    const E = { x: A.x, y: D.y };
    const ab = dist(A, B);
    const bc = dist(B, C);
    const side = ab < 1 || bc < 1 ? 0 : Math.sqrt((B.x - A.x) * (C.x - B.x));
    const F = { x: B.x, y: B.y - side };
    const H = { x: B.x + side, y: A.y };
    const G = { x: H.x, y: F.y };

    // ShowNames() suppresses H when it is within 10 applet pixels of C or
    // B, and O when it is within 10 of H or B (the same units on this board).
    const Hnamed = dist(C, H) > 10 && dist(H, B) > 10;
    const Onamed = dist(O, H) > 10 && dist(O, B) > 10;
    // The applet always draws A, B and C labels; hide them here only when two
    // dots coincide so the text stays readable on a phone.
    const named = {
      A: dist(A, B) > 12 && dist(A, C) > 12,
      B: dist(B, A) > 12 && dist(B, C) > 12,
      C: dist(C, A) > 12 && dist(C, B) > 12,
    };

    return {
      A, B, C, D, E, F, G, H, O,
      ab, bc, side,
      squareArea: side * side,
      rectangleArea: ab * (bc + 1),
      idealRectangleArea: ab * bc,
      semicircle: { center: O, radius: (C.x - A.x) / 2 },
      guideArc: { center: B, radius: Math.max(0, C.x - B.x) },
      Hnamed, Onamed, named,
      // The applet rounds only screen pixels, never the geometry itself.
      pixel: { O: { x: round(O.x), y: round(O.y) } },
    };
  }

  /** The moves a player can make: the three handles, the checkbox, Reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "toggle", key: "names" },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const q = clampPoint(m.point);
      next = { ...state };
      // UpgradePoints(): dragging one handle puts all three on its y line.
      for (const name of HANDLES) next[name] = { x: next[name].x, y: q.y };
      next[m.name] = q;
    } else if (m.type === "toggle") {
      if (m.key === "names") {
        next = { ...state, showNames: m.value === undefined ? !state.showNames : !!m.value };
      } else return null;
    } else if (m.type === "reset") {
      // The applet has no Reset; this one restores its opening picture and
      // keeps the checkbox, as the other illustrated ports do.
      next = start({ showNames: state.showNames });
    } else return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** There is no win or loss: the picture is done once it has been explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, PAD, HANDLES,
    clamp, clampPoint, finite, dist, inside, start, geometry,
    legalMoves, move, result,
  };
})();
