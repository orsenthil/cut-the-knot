"use strict";

/*
 * Triangles, from Alexander Bogomolny's applet Triangles.
 *
 * Three corners A, B, C can be dragged around a 400 x 250 board. The applet
 * names the triangle twice: by its sides (scalene, isosceles, equilateral)
 * and by its angles (acute, right, obtuse). Nothing is won or lost: it is a
 * picture to explore, so the game is a "demo".
 *
 * The key idea the code relies on is that the applet decides by measuring,
 * with the same tolerances it uses on screen: two sides count as equal when
 * their lengths differ by less than 1 unit, and an angle counts as right
 * when |2*angle - PI| < 0.02 radians. Side i is opposite corner i, and the
 * angle at corner i is angle i, so two equal sides mark the two angles
 * opposite them (the base angles).
 *
 * This file is the game's logic and nothing else: no document, no window.
 * It defines one global, TrianglesCore. The position is plain data
 * { pts: [A, B, C], selected: 0 | 1 | 2 | null }.
 */
const TrianglesCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 250;
  const EPS = 0.02; // the applet's tolerance for a right angle, in radians
  const SIDE_TOL = 1; // the applet's tolerance for equal sides, in board units
  const SIDE_NAMES = ["Scalene", "Isosceles", "Equilateral"];
  const ANGLE_NAMES = ["Acute", "Right", "Obtuse"];
  const CORNERS = ["A", "B", "C"];

  /** The starting position: the applet's own, from the integer divisions of its canvas. */
  function start() {
    const a = { x: Math.floor(WIDTH / 1.8), y: Math.floor(HEIGHT / 5) };
    const b = { x: Math.floor(WIDTH / 6), y: Math.floor((HEIGHT * 5) / 6) };
    const c = { x: Math.floor((WIDTH * 5) / 6), y: b.y };
    return { pts: [a, b, c], selected: null };
  }

  const dist = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));

  /** Angle at v between the rays to p and q, in [0, PI]. */
  function angleAt(v, p, q) {
    const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
    const na = Math.hypot(ax, ay), nb = Math.hypot(bx, by);
    if (!na || !nb) return 0;
    const c = (ax * bx + ay * by) / (na * nb);
    return Math.acos(Math.max(-1, Math.min(1, c)));
  }

  /**
   * What the applet's Compute() works out: lengths, angles, which sides and
   * angles are marked, and the two names.
   */
  function classify(state) {
    const P = state.pts;
    // side i is opposite corner i
    const side = [dist(P[1], P[2]), dist(P[0], P[2]), dist(P[0], P[1])];
    const angle = [0, 1, 2].map((i) => angleAt(P[i], P[(i + 1) % 3], P[(i + 2) % 3]));
    const sideMark = [false, false, false];
    const angleMark = [false, false, false];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (Math.abs(side[i] - side[j]) < SIDE_TOL) {
        sideMark[i] = sideMark[j] = true;
        angleMark[i] = angleMark[j] = true;
      }
      if (angle[i] > Math.PI / 2 || Math.abs(2 * angle[i] - Math.PI) < EPS) angleMark[i] = true;
    }
    let count = 0;
    let angleType = 0;
    for (let i = 0; i < 3; i++) {
      count += sideMark[i] ? 1 : 0;
      if (Math.abs(Math.PI - 2 * angle[i]) < EPS) angleType = 1;
      else if (angle[i] > Math.PI / 2) angleType = 2;
    }
    const sideType = count === 0 ? 0 : count === 2 ? 1 : 2;
    return {
      side, angle, sideMark, angleMark, sideType, angleType,
      sideName: SIDE_NAMES[sideType], angleName: ANGLE_NAMES[angleType],
    };
  }

  /** The position with corner i moved to p, kept on the board (the applet's PointIsEligible). */
  function withPoint(state, i, p) {
    const x = Math.max(3, Math.min(WIDTH - 1, p.x));
    const y = Math.max(1, Math.min(HEIGHT - 3, p.y));
    const pts = state.pts.map((q, k) => (k === i ? { x, y } : { x: q.x, y: q.y }));
    return { pts, selected: i };
  }

  /** The position with corner i chosen as the one the guide lines belong to. */
  function select(state, i) {
    return { pts: state.pts.map((q) => ({ x: q.x, y: q.y })), selected: i };
  }

  /** Line through p perpendicular to the segment pq, as two points (applet's Perp). */
  function perp(p, q) {
    return [{ x: p.x, y: p.y }, { x: p.x - (q.y - p.y), y: p.y + (q.x - p.x) }];
  }

  /**
   * The applet's guide lines for the selected corner s: the perpendiculars to
   * the opposite side at its two ends (put s on one and its angle is right)
   * and that side's perpendicular bisector (put s on it and the triangle is
   * isosceles). Empty when nothing is selected.
   */
  function guides(state) {
    const s = state.selected;
    if (s === null || s === undefined) return [];
    const p = state.pts[(s + 1) % 3], q = state.pts[(s + 2) % 3];
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    return [
      { kind: "perp", line: perp(p, q) },
      { kind: "perp", line: perp(q, p) },
      { kind: "bisector", line: perp(mid, p) },
    ];
  }

  /**
   * Exact classification of a triangle given by the SQUARES of its side
   * lengths (whole numbers, so nothing is rounded): sides by equality, angles
   * by the sign of x + y - z for the two shorter squares x, y and the longest
   * z. Returns null when the three lengths cannot make a triangle.
   */
  function exactClass(a2, b2, c2) {
    const [x, y, z] = [a2, b2, c2].sort((u, v) => u - v);
    // sqrt x + sqrt y > sqrt z  <=>  x + y > z, or (z - x - y)^2 < 4xy
    const gap = z - x - y;
    if (gap >= 0 && gap * gap >= 4 * x * y) return null;
    const sideType = x === y && y === z ? 2 : x === y || y === z ? 1 : 0;
    const d = x + y - z;
    return { sideType, angleType: d === 0 ? 1 : d < 0 ? 2 : 0 };
  }

  return {
    WIDTH, HEIGHT, EPS, SIDE_TOL, SIDE_NAMES, ANGLE_NAMES, CORNERS,
    start, classify, withPoint, select, guides, exactClass,
  };
})();
