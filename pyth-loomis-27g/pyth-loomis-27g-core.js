"use strict";

/*
 * Adams' dissection proof (Loomis #27) — the geometry behind Alexander
 * Bogomolny's Java applet PythLoomis27G. The live cut-the-knot page
 * (https://www.cut-the-knot.org/pythagoras/PythLoomis27G.shtml) still embeds
 * the applet and says it is proof 76 of the Pythagorean proposition, sent to
 * Loomis by J. Adams in 1933. Loomis' remark is that every line of the
 * dissection is parallel or perpendicular to a side of the triangle.
 *
 * A, B are the ends of the hypotenuse and C is the right-angle corner. The
 * applet erects squares on all three sides, cuts the two leg squares along
 * lines through the angle bisector at C, and shows the same pieces packed
 * inside the square on the hypotenuse. Its two checkboxes are Show colors
 * and Show hint; there is no score, message or win condition.
 *
 * Every construction step follows PythLoomis27GCanvas.Compute and the
 * GeoSDoub helpers in CTKGeometry.zip, including the |determinant| < 1
 * parallel test and the 0.1 squared-distance test in NearestPoint. One
 * deliberate correction: the applet's ComputeC rotates AB by -AngleA with
 * flag -1, which puts C outside the Thales circle and gives a 30-degree
 * angle at C at the start instead of a right angle; the page promises a
 * dissection proof for a right triangle, so computeC here uses +AngleA and
 * keeps C on the circle with diameter AB. rawComputeC preserves the
 * applet's own formula so the difference can be tested, and the maths
 * section says plainly what was changed.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data so the page and the tutor can share them.
 */

const PythLoomis27GCore = (() => {
  // The page embeds the applet at WIDTH=550, HEIGHT=500.
  const WIDTH = 550;
  const HEIGHT = 500;
  const EDGE = 8;                        // presentation clamp for handles
  const HALF_PI = Math.PI / 2;
  const START_ANGLE = Math.PI / 6;       // the applet's constructor: 30 degrees
  const PARALLEL_EPS = 1;                // GeoSDoub.Intersect
  const NEAR_EPS = 0.1;                  // GeoSDoub.NearestPoint

  // init(): A=(W/3,H*9/16), B=(W-W/3-20,H*9/16), then ComputeC().
  const START = {
    A: { x: WIDTH / 3, y: (HEIGHT * 9) / 16 },
    B: { x: WIDTH - WIDTH / 3 - 20, y: (HEIGHT * 9) / 16 },
    angle: START_ANGLE,
    colors: false,
    hint: false,
  };

  const HANDLES = ["A", "B", "C"];
  const POINTS = [
    "A", "B", "C", "Ap", "Aq", "Bp", "Bq", "Cp", "Cq",
    "L", "U", "V", "W", "P", "Q", "R", "S", "K", "M", "N", "O",
    "Z", "I", "J", "X", "Y",
  ];

  // The twenty FillPoly calls in Draw(), in bytecode order. Colors are
  // blue, red, orange and darker orange, just as in the applet.
  const POLYGONS = [
    { name: "blue-lower", points: ["A", "L", "Z", "U"], color: 0, group: "hypotenuse" },
    { name: "blue-upper", points: ["P", "Q", "R", "S"], color: 0, group: "legs" },
    { name: "red-lower", points: ["Z", "W", "Ap", "V"], color: 1, group: "hypotenuse" },
    { name: "red-upper", points: ["K", "M", "N", "O"], color: 1, group: "legs" },
    { name: "orange-1", points: ["U", "X", "Bp", "V"], color: 2, group: "hypotenuse" },
    { name: "orange-2", points: ["V", "Y", "Z"], color: 2, group: "hypotenuse" },
    { name: "orange-3", points: ["Z", "J", "W"], color: 2, group: "hypotenuse" },
    { name: "orange-4", points: ["L", "B", "I"], color: 2, group: "hypotenuse" },
    { name: "orange-5", points: ["B", "K", "M"], color: 2, group: "legs" },
    { name: "orange-6", points: ["M", "N", "Cq"], color: 2, group: "legs" },
    { name: "orange-7", points: ["N", "O", "Aq"], color: 2, group: "legs" },
    { name: "orange-8", points: ["O", "K", "C"], color: 2, group: "legs" },
    { name: "dark-1", points: ["U", "X", "Z"], color: 3, group: "hypotenuse" },
    { name: "dark-2", points: ["Bp", "V", "Y"], color: 3, group: "hypotenuse" },
    { name: "dark-3", points: ["Z", "J", "L"], color: 3, group: "hypotenuse" },
    { name: "dark-4", points: ["B", "I", "W"], color: 3, group: "hypotenuse" },
    { name: "dark-5", points: ["S", "P", "C"], color: 3, group: "legs" },
    { name: "dark-6", points: ["P", "Q", "Bq"], color: 3, group: "legs" },
    { name: "dark-7", points: ["Q", "R", "Cp"], color: 3, group: "legs" },
    { name: "dark-8", points: ["R", "S", "A"], color: 3, group: "legs" },
  ];

  // The 28 GeoSDoub.DrawLine calls in Draw(): three sides, nine square
  // edges, then the sixteen cut lines. ShowHint adds C-L and two angle arcs.
  const LINES = [
    ["A", "B"], ["B", "C"], ["C", "A"],
    ["A", "Cp"], ["Cp", "Bq"], ["Bq", "C"],
    ["C", "Aq"], ["Aq", "Cq"], ["Cq", "B"],
    ["B", "Ap"], ["Ap", "Bp"], ["Bp", "A"],
    ["L", "V"], ["U", "W"], ["S", "P"], ["P", "Q"], ["Q", "R"], ["R", "S"],
    ["K", "M"], ["M", "N"], ["N", "O"], ["O", "K"],
    ["W", "S"], ["L", "K"], ["Bp", "J"], ["B", "I"], ["U", "X"], ["V", "Y"],
  ];

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.Rotate: turn q about p by flag * angle (screen y grows down). */
  function rotate(p, q, angle, flag) {
    const co = Math.cos(angle);
    const si = flag * Math.sin(angle);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    return { x: p.x + co * dx - si * dy, y: p.y + si * dx + co * dy };
  }

  /** GeoSDoub.Intersect, with its pixel-scale test for parallel lines. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.GetParallelTo: a long segment through p, parallel to q-r. */
  function parallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /** GeoSDoub.FindOrientation: +1 for one winding, -1 for the other. */
  function findOrientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - a.y * b.x;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle: the angle at a, in [0,PI]. */
  function computeAngle(a, b, c) {
    const v = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * dist(a, b) * dist(a, c));
    return Math.acos(v);
  }

  /** GeoSDoub.FindAngleBisector(a,b,c): where the bisector at a meets BC. */
  function findAngleBisector(a, b, c) {
    const half = computeAngle(a, b, c) / 2;
    const tip = rotate(a, b, half, findOrientation(a, b, c));
    return intersect(a, tip, b, c);
  }

  /** GeoSDoub.NearestPoint(p,a,b): orthogonal projection onto AB. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < NEAR_EPS) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /**
   * The applet's own ComputeC(), kept verbatim for comparison. Its first
   * rotation uses -angle and flag -1, so the intersection is NOT a right
   * triangle: at angle=PI/6 the corner C has a 30-degree angle.
   */
  function rawComputeC(A, B, angle) {
    const a = rotate(A, B, -angle, -1);
    const b = rotate(B, A, HALF_PI - angle, 1);
    return intersect(A, a, B, b);
  }

  /**
   * The page's right triangle: the ray from A turns by +angle, the ray from
   * B by PI/2-angle, so the angle at C is always a right angle.
   */
  function computeC(A, B, angle) {
    const a = rotate(A, B, angle, -1);
    const b = rotate(B, A, HALF_PI - angle, 1);
    return intersect(A, a, B, b);
  }

  /** C dragged along the circle with diameter AB (the applet's circumcircle). */
  function projectOnCircle(p, A, B) {
    const center = midpoint(A, B);
    const radius = dist(A, B) / 2;
    const dx = p.x - center.x, dy = p.y - center.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (!(len > 1)) return null;
    return { x: center.x + (dx / len) * radius, y: center.y + (dy / len) * radius };
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** A fresh picture. The right angle at C and the applet's 30-degree start. */
  function start(options) {
    const o = options || {};
    const A = finite(o.A) ? copy(o.A) : copy(START.A);
    const B = finite(o.B) ? copy(o.B) : copy(START.B);
    const angle = Number.isFinite(o.angle) ? o.angle : START.angle;
    const s = {
      A, B,
      C: computeC(A, B, angle),
      angle,
      colors: typeof o.colors === "boolean" ? o.colors : START.colors,
      hint: typeof o.hint === "boolean" ? o.hint : START.hint,
      moves: 0,
      explored: false,
    };
    return s;
  }

  /** Every point and cut of the applet, in PythLoomis27GCanvas.Compute order. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const A = state.A, B = state.B, C = state.C;
    if (dist(A, C) < 1 || dist(B, C) < 1) return null;

    const p = { A, B, C };
    p.Cq = rotate(B, C, HALF_PI, 1);
    p.Aq = rotate(C, B, HALF_PI, -1);
    p.Bq = rotate(C, A, HALF_PI, 1);
    p.Cp = rotate(A, C, HALF_PI, -1);
    p.Ap = rotate(B, A, HALF_PI, -1);
    p.Bp = rotate(A, B, HALF_PI, 1);
    p.L = findAngleBisector(C, A, B);

    const dCB = parallelTo(p.L, C, B);
    p.W = intersect(p.L, dCB, B, p.Ap);
    const dAB = parallelTo(p.W, A, B);
    p.U = intersect(p.W, dAB, A, p.Bp);
    const dApB = parallelTo(p.L, p.Ap, B);
    p.V = intersect(p.L, dApB, p.Ap, p.Bp);
    p.S = intersect(p.L, dCB, A, C);
    const dLV = parallelTo(p.S, p.L, p.V);
    p.P = intersect(p.S, dLV, C, p.Bq);
    p.Q = intersect(p.P, parallelTo(p.P, A, B), p.Bq, p.Cp);
    p.R = intersect(p.Q, parallelTo(p.Q, p.L, p.V), A, p.Cp);
    const dAC = parallelTo(p.L, A, C);
    p.K = intersect(p.L, dAC, B, C);
    p.M = intersect(p.K, parallelTo(p.K, A, B), B, p.Cq);
    p.N = intersect(p.M, parallelTo(p.M, p.L, p.V), p.Aq, p.Cq);
    p.O = intersect(p.N, parallelTo(p.N, A, B), C, p.Aq);
    p.Z = intersect(p.L, p.V, p.U, p.W);
    p.J = nearestPoint(p.Bp, p.S, p.W);
    p.I = nearestPoint(B, p.S, p.W);
    p.X = nearestPoint(p.U, p.Bp, p.J);
    p.Y = nearestPoint(p.V, p.Bp, p.J);
    return p;
  }

  /** Signed area, used by the dissection checks and by the page's status. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      sum += cross(points[i], points[(i + 1) % points.length]);
    }
    return sum / 2;
  }

  /**
   * One move. Dragging A or B rebuilds C at the same angle at A (the applet's
   * UpgradePoints/ComputeC pair); dragging C keeps it on the circle with
   * diameter AB. Toggles mirror the two checkboxes; Reset restores the start
   * but keeps their settings. Nothing here can win or lose.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let s;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      s = { ...state, [m.name]: p };
      if (m.name === "C") {
        const projected = projectOnCircle(p, s.A, s.B);
        if (!projected) return null;
        s.C = projected;
        s.angle = computeAngle(s.A, s.B, s.C);
      } else {
        s.C = computeC(s.A, s.B, state.angle);
      }
      if (!finite(s.C) || dist(s.A, s.B) < 2) return null;
      // UpgradePoints swaps the names when the winding turns over.
      if (findOrientation(s.A, s.B, s.C) === 1) {
        s.A = state.B;
        s.B = state.A;
        s.angle = computeAngle(s.A, s.B, s.C);
      }
    } else if (m.type === "toggle") {
      if (m.option !== "colors" && m.option !== "hint") return null;
      s = { ...state, [m.option]: !state[m.option] };
    } else if (m.type === "reset") {
      s = start({ colors: state.colors, hint: state.hint });
    } else {
      return null;
    }
    if (!compute(s)) return null;
    return { ...s, moves: state.moves + 1, explored: true };
  }

  /** An illustration has no winner; one change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, HALF_PI, START_ANGLE, PARALLEL_EPS, NEAR_EPS,
    START, HANDLES, POINTS, POLYGONS, LINES,
    start, compute, move, result,
    rawComputeC, computeC, projectOnCircle, clampPoint,
    rotate, intersect, parallelTo, findOrientation, computeAngle,
    findAngleBisector, nearestPoint, dist, sqDist, signedArea,
    midpoint, copy, finite, dot, cross, sub,
  };
})();
