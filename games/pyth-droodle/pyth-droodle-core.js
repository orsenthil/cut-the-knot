"use strict";

/*
 * PythDroodle — Alexander Bogomolny's "Pythagorean Droodle" applet
 * (https://www.cut-the-knot.org/pythagoras/PythDroodle.shtml). The live page
 * still embeds the Java applet at 550 x 500; its only text asks "What is it?"
 * and says the gadget demonstrates (but does not prove) a famous theorem. Its
 * Explanation link goes to the Pythagorean theorem proof index, and the
 * October 2000 Mathematical Droodles column says Bogomolny saw a working
 * model at the ICME-9 math fair. An early Wayback snapshot (2006) has exactly
 * the same short text, so the behaviour below comes from the bytecode.
 *
 * The gadget is a right triangle with a square erected outwards on each side.
 * It turns about the midpoint of its hypotenuse, the circumcentre of a right
 * triangle. "Hint" paints the part of each square below the horizontal line
 * through that pivot. The three squares keep their areas a², b² and c², and a
 * right triangle has a² + b² = c². The water is a hint, not a proof: its total
 * is not conserved as the wheel turns (the logic test checks this honestly).
 *
 * Every step is transcribed from PythDroodleCanvas / RightTrianglePD /
 * RotatingTrianglePD / SquarePD in classes/PythDroodle.zip, with
 * GeoSDoub.NearestPoint and Dist from CTKGeometry.zip. The applet has three
 * mutually exclusive checkboxes (Triangle / Go / Stop), a Hint checkbox that
 * is disabled while Triangle is selected, and no messages. It has no win or
 * loss; the illustration counts as explored after any change.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, PythDroodleCore, and positions are plain data so the page and the
 * tutor can share them.
 */

const PythDroodleCore = (() => {
  // PythDroodleCanvas: m_a = 50, m_b = 90; the page embeds the applet at
  // 550 x 500. Math.trunc reproduces Java's integer division for negative
  // coordinates as well as positive ones.
  const WIDTH = 550;
  const HEIGHT = 500;
  const A_OFFSET = 50;
  const B_OFFSET = 90;
  const EDGE = 12;                    // presentation clamp for dragged handles
  const MODES = ["triangle", "go", "stop"];
  const SQUARE_NAMES = ["AB", "BC", "CA"];

  // RightTrianglePD constructor: P0 = ((W-a)/2, (H+b)/2),
  // P1 = ((W+a)/2, (H+b)/2), P2 = ((W+a)/2, (H-b)/2). Right angle at P1.
  const START = {
    A: { x: Math.trunc((WIDTH - A_OFFSET) / 2), y: Math.trunc((HEIGHT + B_OFFSET) / 2) },
    B: { x: Math.trunc((WIDTH + A_OFFSET) / 2), y: Math.trunc((HEIGHT + B_OFFSET) / 2) },
    C: { x: Math.trunc((WIDTH + A_OFFSET) / 2), y: Math.trunc((HEIGHT - B_OFFSET) / 2) },
  };

  // RotatingTrianglePD: Angle = 0.030500899549415466, Step starts at 0 and
  // is incremented once per repaint (the applet repaints every 100 ms).
  const STEP_ANGLE = 0.030500899549415466;

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampPoint = (p) => (finite(p)
    ? { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) }
    : null);

  /** GeoSDoub.NearestPoint(r,p,q): the foot of the perpendicular from r to pq. */
  function nearestPoint(r, p, q) {
    const d = sub(q, p);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return copy(r);
    return add(p, mul(d, dot(sub(r, p), d) / len2));
  }

  /** GeoSDoub.Dist, written out so a second transcription can be compared. */
  function distSquared(p, q) {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  }

  /**
   * RotatingTrianglePD.AddPoint: turn one stored vertex about the centre by
   * the current angle. Sine is pushed before cosine by Draw, so x uses +sin*dy
   * and y uses -sin*dx (a rotation in screen coordinates, where y grows down).
   */
  function rotatePoint(p, center, sine, cosine) {
    const dx = p.x - center.x, dy = p.y - center.y;
    return {
      x: center.x + cosine * dx + sine * dy,
      y: center.y - sine * dx + cosine * dy,
    };
  }

  /**
   * RotatingTrianglePD.DrawSquare(g,p,q,r,water): a square on side pq,
   * extending away from the third vertex r. The scale makes the offset from
   * pq exactly as long as the side, even if r is not a right-angle vertex.
   */
  function drawSquare(p, q, r) {
    const foot = nearestPoint(r, p, q);
    const ratio = distSquared(p, q) ** 0.5 / distSquared(foot, r) ** 0.5;
    const away = mul(sub(foot, r), ratio);
    return [copy(p), copy(q), add(q, away), add(p, away)];
  }

  /** Unsigned shoelace area of a polygon. */
  function polygonArea(points) {
    if (!points || points.length < 3) return 0;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      sum += cross(points[i], points[(i + 1) % points.length]);
    }
    return Math.abs(sum / 2);
  }

  /** SquarePD.FindTop / FindBottom / FindLeftMost (ties keep the first index). */
  function extremeIndex(square, axis, wantMax) {
    let best = 0;
    for (let i = 1; i < 4; i++) {
      const v = square[i][axis], b = square[best][axis];
      if (wantMax ? v > b : v < b) best = i;
    }
    return best;
  }

  /**
   * SquarePD.Draw's choice of which polygon to fill. Kept separate from the
   * exact clip below so a test can compare a second transcription of the
   * applet's branches over every kind of square/level combination.
   */
  function waterBranch(square, level) {
    const top = extremeIndex(square, "y", false);
    const bottom = extremeIndex(square, "y", true);
    const left = extremeIndex(square, "x", false);
    if (square[bottom].y < level) return "empty";
    if (square[top].y >= level - 1) return "full";
    if (square[left].y > level) return "bottom5";
    if (square[(left + 2) % 4].y > level) return "other4";
    if (square[(top + 1) % 4].y < level) return "bottom3";
    return "bottom4";
  }

  /**
   * The painted water: the part of a square with y >= level. SquarePD clips to
   * that half-plane in one of five branch orders and rounds its vertices to
   * whole pixels. The clip here is exact; it gives the same polygon, without
   * the rounding, and keeps the SVG smooth at any size.
   */
  function clipBelow(square, level) {
    const out = [];
    for (let i = 0; i < square.length; i++) {
      const p = square[i], q = square[(i + 1) % square.length];
      const a = p.y >= level, b = q.y >= level;
      const hit = () => {
        const dy = q.y - p.y;
        if (dy === 0) return copy(q);
        const t = (level - p.y) / dy;
        return { x: p.x + t * (q.x - p.x), y: level };
      };
      if (a && b) out.push(copy(q));
      else if (a && !b) out.push(hit());
      else if (!a && b) out.push(hit(), copy(q));
    }
    return out;
  }

  /** A fresh picture. Explicit corners are accepted for the logic test. */
  function start(options) {
    const o = options || {};
    const mode = MODES.includes(o.mode) ? o.mode : "triangle";
    const startingGo = mode === "go";
    return {
      A: finite(o.A) ? copy(o.A) : copy(START.A),
      B: finite(o.B) ? copy(o.B) : copy(START.B),
      C: finite(o.C) ? copy(o.C) : copy(START.C),
      mode,
      demo: mode !== "triangle",       // PythDroodleCanvas.Demo
      rt: mode !== "triangle",         // whether a RotatingTrianglePD exists
      running: startingGo,             // the 100 ms repaint thread
      water: !!o.water,                // PythDroodleCanvas.Water (Hint)
      step: 0,                         // RotatingTrianglePD.Step
      moves: 0,
      explored: false,
      last: "",
    };
  }

  /** Every control the port offers: three handles, three modes, Hint, Turn, Reset. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] })),
      ...MODES.map((mode) => ({ type: "mode", mode })),
      { type: "water" },
      { type: "step" },
      { type: "reset" },
    ];
  }

  /**
   * One change. RightTrianglePD.UpdateRef moves the three corners: index 0
   * drags A and B's row, index 1 translates the whole triangle, index 2 drags
   * C and B's column. The checkbox group follows itemStateChanged; selecting
   * Stop alone never clears Demo (an applet quirk that is kept).
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    let last = "";
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      const d = sub(m.point, state[m.name]);
      next = { ...state };
      if (m.name === "A") {
        next.A = add(state.A, d);
        next.B = { x: state.B.x, y: state.B.y + d.y };
      } else if (m.name === "B") {
        next.A = add(state.A, d);
        next.B = copy(m.point);
        next.C = add(state.C, d);
      } else {
        next.B = { x: state.B.x + d.x, y: state.B.y };
        next.C = copy(m.point);
      }
      last = m.name;
    } else if (m.type === "mode") {
      if (!MODES.includes(m.mode)) return null;
      next = { ...state, mode: m.mode };
      if (m.mode === "triangle") {
        next.demo = false;
        next.rt = false;
        next.running = false;
        next.step = 0;
      } else if (m.mode === "go") {
        next.demo = true;
        if (!next.rt) { next.rt = true; next.step = 0; }
        next.running = true;
      } else {
        next.running = false;
      }
      last = m.mode;
    } else if (m.type === "water") {
      next = { ...state, water: m.on === undefined ? !state.water : !!m.on };
      last = "water";
    } else if (m.type === "step") {
      const n = m.n === undefined ? 1 : m.n;
      if (!Number.isInteger(n)) return null;
      next = { ...state, step: state.demo && state.rt ? Math.max(0, state.step + n) : 0 };
      last = "step";
    } else if (m.type === "reset") {
      next = {
        ...start({ mode: state.mode, water: state.water }),
        demo: state.demo, rt: state.rt, running: state.running,
      };
      last = "reset";
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true, last };
  }

  /** An illustration has no win or loss; it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The complete rotating construction for one position, in board units. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const { A, B, C } = state;

    // RotatingTrianglePD constructor: centre is the integer midpoint of the
    // hypotenuse P0P2, and the pivot radius is half of that hypotenuse.
    const center = {
      x: Math.trunc((A.x + C.x) / 2),
      y: Math.trunc((A.y + C.y) / 2),
    };
    const step = state.demo && state.rt ? Math.max(0, state.step || 0) : 0;
    const angle = STEP_ANGLE * step;
    const sine = Math.sin(angle);
    const cosine = Math.cos(angle);
    const base = [copy(A), copy(B), copy(C)];
    const rotated = base.map((p) => rotatePoint(p, center, sine, cosine));
    const squares = [0, 1, 2].map((i) =>
      drawSquare(rotated[i], rotated[(i + 1) % 3], rotated[(i + 2) % 3]));
    const water = squares.map((square) => clipBelow(square, center.y));
    const branches = squares.map((square) => waterBranch(square, center.y));
    const finiteGeometry = [...rotated, ...squares.flat()].every(finite);

    return {
      A, B, C, center, angle, step, sine, cosine,
      R: dist(A, C) / 2,
      base, rotated, squares, water, branches, finiteGeometry,
      waterLevel: center.y,
      triangle: [A, B, C],
      demo: !!state.demo,             // whether canvas.update draws the rotor
      showWater: !!state.water,       // whether the water polygons are painted
      // The applet draws three squares in this cyclic order.
      sideNames: SQUARE_NAMES,
    };
  }

  /** Measurements for the status line and the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g || !g.finiteGeometry) return null;
    const a = dist(g.A, g.B);
    const b = dist(g.B, g.C);
    const c = dist(g.A, g.C);
    const squareAreas = g.squares.map(polygonArea);
    const waterAreas = g.water.map(polygonArea);
    return {
      a, b, c,
      squareAreas, waterAreas,
      waterTotal: waterAreas.reduce((s, v) => s + v, 0),
      identity: a * a + b * b - c * c,
      rightDot: dot(sub(g.A, g.B), sub(g.C, g.B)),
      center: g.center,
      waterLevel: g.waterLevel,
      R: g.R,
      angle: g.angle,
      step: g.step,
      branches: g.branches,
      demo: !!state.demo,
      running: !!state.running,
      water: !!state.water,
    };
  }

  return {
    WIDTH, HEIGHT, A_OFFSET, B_OFFSET, EDGE, STEP_ANGLE, START, MODES,
    SQUARE_NAMES, copy, finite, add, sub, mul, dot, cross, dist, distSquared,
    midpoint, clamp, clampPoint, nearestPoint, rotatePoint, drawSquare,
    polygonArea, extremeIndex, waterBranch, clipBelow,
    start, legalMoves, move, result, compute, facts,
  };
})();
