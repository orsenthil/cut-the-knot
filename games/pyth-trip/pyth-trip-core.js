"use strict";

/*
 * Pyth Trip - the logic behind Alexander Bogomolny's applet PythTrip
 * (cut-the-knot.org/Curriculum/Algebra/PythagoreanTriples.shtml).
 *
 * A unit circle sits at the origin O. A line through the fixed point
 * P = (-1, 0) cuts the circle again at Q. Because P is already on the circle,
 * Q needs no quadratic formula: substituting y = t(x + 1) into x^2 + y^2 = 1
 * factors as (x + 1)((1 + t^2)x + (t^2 - 1)) = 0, so
 *
 *     t = b/a  =>  Q = ((a^2 - b^2)/(a^2 + b^2), 2ab/(a^2 + b^2)).
 *
 * For whole numbers a and b the point Q is rational and
 * (a^2 - b^2, 2ab, a^2 + b^2) is a Pythagorean triple. Every rational point of
 * the circle except P comes from exactly one reduced slope, and every
 * primitive triple from a slope whose a and b are coprime and of opposite
 * parity. Dragging the dot changes the slope; "Snap to grid" keeps a and b
 * whole; the point (1, 0) sets the scale and the centre moves the axes.
 *
 * The applet computes a and b in two ways, and this file keeps both. With
 * snapping on, a and b are the grid coordinates of the dot plus one and the
 * dot's grid y. With snapping off, they are the dot's pixel offsets from P
 * (x to the right, y upwards), truncated - the cut-the-knot page's Remark
 * explains why that is still rational: the dot lives on the pixel grid.
 *
 * No document, no window, no storage. The position is plain data; every
 * function returns a new one.
 */
const PythTripCore = (() => {
  /* The board is the applet's canvas, in SVG units: 480 by 320. */
  const BOARD = { w: 480, h: 320 };
  const MARGIN = 10; // how close a draggable point may get to the edge
  const MIN_SCALE = 15; // the page's MinGridScale: pixels between grid lines
  const MAX_SCALE = 200; // no applet limit; kept on the board
  const START_ORIGIN = { x: 150, y: 210 }; // the page's originX/originY, on our board
  const START_SCALE = 72; // the page's GridScale, enlarged for the smaller canvas
  const START_DOT = { x: 3, y: 2 }; // the applet's m_Slope: slope 2/4

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  /** Java's Math.round: floor(v + 0.5), so halves round up also below zero. */
  const round = (v) => Math.floor(v + 0.5);
  /** Java's (long) cast: truncation toward zero. */
  const trunc = (v) => Math.trunc(v);

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  /* ---------------------------------------------------- the two coordinates */

  /** Grid coordinates (y up) to board units. */
  function toBoard(state, p) {
    return { x: state.origin.x + state.scale * p.x, y: state.origin.y - state.scale * p.y };
  }

  /** Board units to grid coordinates (y up). */
  function toModel(state, p) {
    return { x: (p.x - state.origin.x) / state.scale, y: (state.origin.y - p.y) / state.scale };
  }

  /** P = (-1, 0): the fixed point the line always goes through. */
  function fixedPoint(state) {
    return { x: state.origin.x - state.scale, y: state.origin.y };
  }

  /** (1, 0): the draggable point that sets the scale. */
  function unitPoint(state) {
    return { x: state.origin.x + state.scale, y: state.origin.y };
  }

  /* ------------------------------------------------------------- clamping */

  function clampOrigin(p) {
    return {
      x: clamp(round(p.x), MARGIN, BOARD.w - MARGIN - MIN_SCALE),
      y: clamp(round(p.y), MARGIN, BOARD.h - MARGIN),
    };
  }

  function maxScale(state) {
    return Math.min(MAX_SCALE, BOARD.w - MARGIN - state.origin.x);
  }

  function clampScale(state, v) {
    return clamp(round(v), MIN_SCALE, Math.max(MIN_SCALE, maxScale(state)));
  }

  /** A dot on the board; with snapping on, on the nearest grid point. */
  function clampDot(state, p) {
    const lo = toModel(state, { x: MARGIN, y: BOARD.h - MARGIN });
    const hi = toModel(state, { x: BOARD.w - MARGIN, y: MARGIN });
    let x = clamp(p.x, lo.x, hi.x);
    let y = clamp(p.y, lo.y, hi.y);
    if (state.snap) {
      x = clamp(round(x), Math.ceil(lo.x), Math.floor(hi.x));
      y = clamp(round(y), Math.ceil(lo.y), Math.floor(hi.y));
    }
    return { x, y };
  }

  /** A point kept on the board, without snapping it to the grid. */
  function clampBoardPoint(p) {
    return { x: clamp(p.x, MARGIN, BOARD.w - MARGIN), y: clamp(p.y, MARGIN, BOARD.h - MARGIN) };
  }

  /* --------------------------------------------------------------- the state */

  /** A new position: the page's opening picture (snap on, slope 2/4). */
  function start(options) {
    const o = options || {};
    const state = {
      origin: { x: START_ORIGIN.x, y: START_ORIGIN.y },
      scale: START_SCALE,
      dot: { x: 0, y: 0 },
      snap: o.snap !== false,
      moves: 0,
      explored: false,
    };
    state.dot = toBoard(state, clampDot(state, START_DOT));
    return state;
  }

  /**
   * The position after a move, or null if the move is not allowed.
   *   { type: "dot", x, y }     the dot, in grid coordinates
   *   { type: "origin", x, y }  the centre of the circle, in board units
   *   { type: "unit", x }       the point (1, 0), in board units (only x matters)
   *   { type: "snap", value }
   *   { type: "reset" }
   */
  function move(state, m) {
    if (!state || !m || typeof m.type !== "string") return null;
    let next = null;
    if (m.type === "dot") {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
      const dot = toBoard(state, clampDot(state, { x: m.x, y: m.y }));
      next = { ...state, dot };
    } else if (m.type === "origin") {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
      const model = toModel(state, state.dot);
      const origin = clampOrigin(m);
      const scale = Math.max(MIN_SCALE, Math.min(state.scale, maxScale({ origin })));
      next = { ...state, origin, scale };
      // The dot keeps its slope, as the applet's does, and stays on the board.
      next.dot = clampBoardPoint(toBoard(next, model));
    } else if (m.type === "unit") {
      if (!Number.isFinite(m.x)) return null;
      const model = toModel(state, state.dot);
      const scale = clampScale(state, Math.abs(m.x - state.origin.x));
      next = { ...state, scale };
      next.dot = clampBoardPoint(toBoard(next, model));
    } else if (m.type === "snap") {
      if (typeof m.value !== "boolean") return null;
      next = { ...state, snap: m.value };
      if (m.value) next.dot = toBoard(next, clampDot(next, toModel(next, next.dot)));
    } else if (m.type === "reset") {
      return start({ snap: state.snap });
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A demo: nothing to win; "done" once the player has changed something. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /* ------------------------------------------------------ the mathematics */

  /**
   * The triple of two slope numbers, exactly as PythTripCanvas.DrawTriangle
   * builds m_SolutionX/Y/Z: truncation toward zero of the three squares.
   */
  function triple(a, b) {
    return {
      X: trunc(a * a - b * b),
      Y: trunc(2 * a * b),
      Z: trunc(a * a + b * b),
    };
  }

  /**
   * The slope numbers a and b, the triple, and the second point Q of the
   * circle (in grid coordinates), all as the applet computes them.
   */
  function solution(state) {
    const P = fixedPoint(state);
    let L6, L8;
    if (state.snap) {
      const slope = toModel(state, state.dot);
      L6 = round(slope.x) + 1;
      L8 = round(slope.y);
    } else {
      L6 = state.dot.x - P.x;
      L8 = P.y - state.dot.y;
    }
    const qq = L6 * L6 + L8 * L8;
    return {
      a: L6,
      b: L8,
      ...triple(L6, L8),
      q: qq === 0 ? null : { x: (L6 * L6 - L8 * L8) / qq, y: (2 * L6 * L8) / qq },
      degenerate: qq === 0,
    };
  }

  /** "(n)" for a negative number, plain n otherwise: PythTripSlate.StringEnclose. */
  function enclose(n) {
    return n >= 0 ? String(n) : "(" + n + ")";
  }

  /** The third title as the applet draws it, with the superscripts: (3)² +4² =5². */
  function tripleText(X, Y, Z) {
    return enclose(X) + "\u00b2 +" + enclose(Y) + "\u00b2 =" + Z + "\u00b2";
  }

  /**
   * The slope line "y -2(x + 1) = 0", literally PythTripSlate.Draw's string:
   * the coefficient of y, then y with its sign, then (x + 1). Both numbers are
   * whole (the applet passes them as longs).
   */
  function lineText(dx, dy) {
    let x = dx;
    let y = dy;
    if (x < 0 && y > 0) {
      x = -x;
      y = -y;
    }
    let s = "";
    if (x === -1) s += "-";
    else if (x !== 1) s += enclose(x);
    if (y > 0) {
      s += "y -";
      if (y !== 1) s += String(y);
    } else {
      s += "y +";
      if (y !== -1) s += String(-y);
    }
    return s + "(x + 1) = 0";
  }

  /** The three titled blocks of the applet's text slate. */
  function slate(state) {
    const s = solution(state);
    const dx = trunc(s.a);
    const dy = trunc(s.b);
    const sections = [{ title: "Two Equations", lines: ["x\u00b2 + y\u00b2 = 1", lineText(dx, dy)] }];
    if (s.degenerate) {
      sections.push({ title: "Solution (other than (-1,0))", lines: ["x = ?", "y = ?"] });
      sections.push({ title: "Pythagorean Triple", lines: ["none: the dot is at (-1, 0)"] });
    } else {
      sections.push({
        title: "Solution (other than (-1,0))",
        lines: ["x =" + s.X + " /" + s.Z, "y =" + s.Y + " /" + s.Z],
      });
      sections.push({ title: "Pythagorean Triple", lines: [tripleText(s.X, s.Y, s.Z)] });
    }
    return { ...s, dx, dy, sections };
  }

  /** A short plain sentence about the current picture. */
  function describe(state) {
    const s = solution(state);
    if (s.degenerate) return "The dot is at (-1, 0): the line has no second point. Move it away.";
    if (Math.abs(s.q.x + 1) < 1e-12 && Math.abs(s.q.y) < 1e-12) {
      return "The line is tangent at (-1, 0): there is no second point.";
    }
    const g = gcd(gcd(s.X, s.Y), s.Z);
    const x = Math.round(s.q.x * 1000) / 1000;
    const y = Math.round(s.q.y * 1000) / 1000;
    return (
      "The line cuts the circle at (" + x + ", " + y + "): " + tripleText(s.X, s.Y, s.Z) +
      (g > 1 ? " (" + g + " times a smaller triple)" : "") + "."
    );
  }

  return {
    BOARD, MARGIN, MIN_SCALE, MAX_SCALE, START_ORIGIN, START_SCALE, START_DOT,
    start, move, result,
    toBoard, toModel, fixedPoint, unitPoint,
    triple, solution, enclose, tripleText, lineText, slate, describe, gcd,
  };
})();
