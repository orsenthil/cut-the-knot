"use strict";

/*
 * Morley's Miracle — Alexander Bogomolny's Morley applet (Doodling and Miracles).
 *
 * At each corner of a triangle take the two rays that cut the corner into n
 * equal parts and lie nearest the two sides.  Rays from neighbouring corners
 * meet in three points.  For n = 3 those three points always form an
 * equilateral triangle; for n = 4, 5, ... they usually do not.  The applet also
 * draws three "spurious" intersections (the other pair of extreme rays) and
 * lets you display three families of concurrent lines.  There is no win and
 * no loss: this is an illustration you can drag.
 *
 * The key idea here is GeoSDoub's exact construction: rotate the ray from one
 * vertex towards another by one n-th of the angle at that vertex, with the
 * sign given by FindOrientation, then intersect the rays in the fixed order
 * used by MorleyCanvas.FormIntersects.  Everything is plain data and this
 * file touches no DOM, no storage and no canvas.  It defines one global,
 * MorleyCore, so the page loads it with a plain <script> and
 * porting/check-morley.mjs loads it in Node.
 */
const MorleyCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 250;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const RADIUS = (2 * Math.min(WIDTH, HEIGHT)) / 5; // 100, as in ResetAngles
  const N_MIN = 3;
  const N_MAX = 30;
  const N_DEFAULT = 3;
  const MODES = ["plain", "diagonals", "cevians", "funny"];

  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* GeoSDoub.FindOrientation: +1 when q turns clockwise from p on screen. */
  function orientation(o, p, q) {
    const cross = (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
    return cross > 0 ? 1 : -1;
  }

  /* GeoSDoub.ComputeAngle: unsigned angle at o, in radians, no clamping. */
  function computeAngle(o, p, q) {
    const numerator =
      sqDist(o, p) + sqDist(o, q) - sqDist(p, q);
    const cos = numerator / 2 / dist(o, p) / dist(o, q);
    return Math.acos(cos);
  }

  const degrees = (rad) => (rad * 180) / Math.PI;

  /* GeoSDoub.Rotate: sign multiplies sin, as in the Java helper. */
  function rotate(o, p, angle, sign) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = p.x - o.x, dy = p.y - o.y;
    return {
      x: o.x + c * dx - sign * s * dy,
      y: o.y + sign * s * dx + c * dy,
    };
  }

  /* GeoSDoub.Intersect: lines, not segments.  |det| < 1 gives NaN,NaN in Java. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = b1 * a2 - b2 * a1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return {
      x: (b2 * c1 - b1 * c2) / det,
      y: (a1 * c2 - a2 * c1) / det,
    };
  }

  /* MorleyCanvas.ResetAngles: three vertices on a circle, jittered by rand. */
  function randomVertices(rng) {
    const r = Math.min(WIDTH, HEIGHT) * 2 / 5;
    const pts = [];
    for (let i = -1; i <= 1; i++) {
      const theta = (2 * Math.PI / 3) * i + (Math.PI / 8) * rng() - 2 * (Math.PI / 8);
      pts.push({ x: CENTER.x + r * Math.cos(theta), y: CENTER.y + r * Math.sin(theta) });
    }
    return pts;
  }

  /* MorleyCanvas.PointIsEligible: strict inside of the 400 by 250 canvas. */
  function eligible(x, y) {
    return x > 0 && y > 0 && x < WIDTH && y < HEIGHT;
  }

  /** The state a new illustration starts from; vertices may be supplied. */
  function start(options) {
    const o = options || {};
    const n = clamp(Math.round(Number(o.n) || N_DEFAULT), N_MIN, N_MAX);
    const vertices = Array.isArray(o.vertices) && o.vertices.length === 3
      ? o.vertices.map(copy)
      : randomVertices(typeof o.rng === "function" ? o.rng : Math.random);
    return {
      n,
      vertices,
      mode: MODES.indexOf(o.mode) >= 0 ? o.mode : "plain",
      showAngles: !!o.showAngles,
      extras: !!o.extras,
    };
  }

  /** MorleyCanvas.FormIntersects, in the applet's exact order. */
  function derive(state) {
    const v = state.vertices;
    const a0 = computeAngle(v[0], v[1], v[2]);
    const a1 = computeAngle(v[1], v[2], v[0]);
    const a2 = computeAngle(v[2], v[0], v[1]);
    const step = 1 / state.n;
    const t0 = a0 * step, t1 = a1 * step, t2 = a2 * step;
    const orient = orientation(v[0], v[1], v[2]);
    const rays = [
      rotate(v[0], v[1], t0, orient),
      rotate(v[0], v[2], t0, -orient),
      rotate(v[1], v[2], t1, orient),
      rotate(v[1], v[0], t1, -orient),
      rotate(v[2], v[0], t2, orient),
      rotate(v[2], v[1], t2, -orient),
    ];
    const morley = [
      intersect(v[0], rays[0], v[1], rays[3]),
      intersect(v[1], rays[2], v[2], rays[5]),
      intersect(v[2], rays[4], v[0], rays[1]),
    ];
    const spurious = [
      intersect(v[0], rays[0], v[2], rays[5]),
      intersect(v[1], rays[2], v[0], rays[1]),
      intersect(v[2], rays[4], v[1], rays[3]),
    ];
    return { rays, morley, spurious, angles: [a0, a1, a2] };
  }

  /** The three angles printed by ShowAngles, in degrees. */
  function displayAngles(state) {
    const m = derive(state).morley;
    return [
      degrees(computeAngle(m[0], m[1], m[2])),
      degrees(computeAngle(m[1], m[2], m[0])),
      degrees(computeAngle(m[2], m[0], m[1])),
    ];
  }

  /** Lengths of the three sides of the Morley triangle. */
  function sideLengths(state) {
    const m = derive(state).morley;
    return [dist(m[0], m[1]), dist(m[1], m[2]), dist(m[2], m[0])];
  }

  /* The three line families drawn by ShowDiagonals, in the same index order.
     diagonals: M0-S1, M1-S2, M2-S0 (page: PU, QV, RW).
     cevians:   M0-V2, M1-V0, M2-V1 (page: AP, BQ, CR).
     funny:     V0-S2, V1-S0, V2-S1 (page: AU, BV, CW). */
  function families(state) {
    const g = derive(state), v = state.vertices, m = g.morley, s = g.spurious;
    return {
      diagonals: [[m[0], s[1]], [m[1], s[2]], [m[2], s[0]]],
      cevians: [[m[0], v[2]], [m[1], v[0]], [m[2], v[1]]],
      funny: [[v[0], s[2]], [v[1], s[0]], [v[2], s[1]]],
    };
  }

  /** The meeting point the applet marks red for one of the three modes. */
  function meetingPoint(state) {
    const mode = state.mode === "plain" ? "diagonals" : state.mode;
    const lines = families(state)[mode];
    return intersect(lines[0][0], lines[0][1], lines[1][0], lines[1][1]);
  }

  /** Set n (the applet keeps the vertices when the spinner changes). */
  function setN(state, n) {
    const value = clamp(Math.round(Number(n) || N_DEFAULT), N_MIN, N_MAX);
    if (value === state.n) return state;
    return Object.assign({}, state, { n: value });
  }

  /** Choose one of the four radio-button modes; vertices stay where they are. */
  function setMode(state, mode) {
    if (MODES.indexOf(mode) < 0 || mode === state.mode) return state;
    return Object.assign({}, state, { mode });
  }

  /** A checkbox toggle; neither changes the triangle. */
  function setOption(state, key, value) {
    if (key !== "showAngles" && key !== "extras") return state;
    const on = !!value;
    return on === state[key] ? state : Object.assign({}, state, { [key]: on });
  }

  /* Dragging in the applet rejects a point outside the canvas and otherwise
     keeps the exact mouse position (with the same click offset). */
  function moveVertex(state, index, p, offset) {
    if (!Number.isInteger(index) || index < 0 || index > 2) return state;
    const d = offset || { x: 0, y: 0 };
    const x = p.x + d.x, y = p.y + d.y;
    if (!eligible(x, y)) return state;
    const vertices = state.vertices.map(copy);
    vertices[index] = { x, y };
    return Object.assign({}, state, { vertices });
  }

  /** Reset in the applet throws away the triangle but keeps n and the mode. */
  function reset(state, rng) {
    const random = typeof rng === "function" ? rng : Math.random;
    return Object.assign({}, state, { vertices: randomVertices(random) });
  }

  /** An illustration cannot end: no win, no loss and no "done". */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, CENTER, RADIUS, N_MIN, N_MAX, N_DEFAULT, MODES,
    eligible, orientation, computeAngle, rotate, intersect,
    start, derive, displayAngles, sideLengths, families, meetingPoint,
    setN, setMode, setOption, moveVertex, reset, result,
  };
})();
