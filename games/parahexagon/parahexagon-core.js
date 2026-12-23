"use strict";

/*
 * Parahexagon — the construction in Alexander Bogomolny's Java applet
 * (cut-the-knot.org/Curriculum/Geometry/Parahexagon.shtml; the page used to
 * embed Parahexagon.class and now embeds a GeoGebra model instead).
 *
 * The applet starts from any hexagon P[0..5]. For each vertex it computes the
 * centroid Q[i] of the three consecutive corners P[i-1], P[i], P[i+1] — the
 * method BaryCenter(int) adds (k + N) % N for k = i-1 .. i+1 and divides by 3.
 * Joining Q[0]..Q[5] in order gives a hexagon whose opposite sides are
 * parallel and equal: Q[i+1] - Q[i] = (P[i+2] - P[i-1])/3 and the opposite
 * side is its negative, since P[i+5] = P[i-1] when the indices wrap.
 *
 * The canvas has two more controls. "Cycle" walks 0..6 (seven positions);
 * at Cycle = n+1 it paints the medians of the triangle P[n-1], P[n], P[n+1]
 * and their intersection, the centroid Q[n]. "Hint" paints the three lines
 * joining opposite corners P[j] to P[j+3], plus, when Cycle > 0, the two
 * medians from P[n-1] and P[n+2] to the midpoint M of P[n]P[n+1] — the two
 * segments the page's proof uses. Neither control changes the construction.
 *
 * This file is DOM-free: one global, plain-data positions, no side effects.
 * The intersection helper follows GeoSDoub.Intersect, including its
 * |determinant| < 1 parallel cut-off, so even the degenerate cases match.
 */

const ParahexagonCore = (() => {
  const N = 6;                    // ParahexagonCanvas.N
  const WIDTH = 400;              // the page's WIDTH parameter, "(400 will do)"
  const HEIGHT = 300;             // the page's HEIGHT parameter, "(300 will do)"
  const RADIUS = Math.min(WIDTH, HEIGHT) / 4;   // init(): min(w, h) / 4
  const WEDGE = Math.PI / (N / 2);              // init(): PI / (N/2)
  const CYCLES = N + 1;           // the button takes (Cycle + 1) % 7
  const EDGE = 1e-6;              // keep dragged points just inside the canvas
  const PARALLEL_EPS = 1;         // GeoSDoub.Intersect

  // init() picks one random angle in each 60-degree wedge; the middle of each
  // wedge is the reproducible opening picture. A "new picture" draws fresh
  // jitters the same way; the check can pass any jitters explicitly.
  const MIDDLE = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  const NAMES = ["P1", "P2", "P3", "P4", "P5", "P6"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mod = (i) => ((i % N) + N) % N;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), instruction by instruction. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** BaryCenter(int): centroid of P[i-1], P[i], P[i+1] with wrapped indices. */
  function centroid(P, i) {
    const half = Math.floor(N / 2);   // 3
    const inner = Math.floor(half / 2); // 1
    const outer = half - inner;       // 2
    let sx = 0, sy = 0;
    for (let k = i - inner; k < i + outer; k++) {
      const p = P[mod(k)];
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / half, y: sy / half };
  }

  /** The same centroid for any window of `size` consecutive vertices. */
  function windowCentroid(P, i, size) {
    let sx = 0, sy = 0;
    for (let k = 0; k < size; k++) {
      const p = P[(((i - Math.floor(size / 2) + k) % P.length) + P.length) % P.length];
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / size, y: sy / size };
  }

  /** Points on the circle used by init(), for a given set of six jitters. */
  function fromJitters(jitters) {
    return (jitters || MIDDLE).map((u, i) => {
      const wedge = Math.PI / (N / 2);
      const a = wedge * i + wedge * Math.max(0, Math.min(1, u));
      return { x: WIDTH / 2 + RADIUS * Math.cos(a), y: HEIGHT / 2 + RADIUS * Math.sin(a) };
    });
  }

  /** Fresh jitters, as init() draws one Math.random() per vertex. */
  function randomJitters(random) {
    const rnd = typeof random === "function" ? random : Math.random;
    return Array.from({ length: N }, () => rnd());
  }

  function start(options) {
    const o = options || {};
    const jitters = Array.isArray(o.jitters) && o.jitters.length === N
      ? o.jitters.slice() : MIDDLE.slice();
    return {
      P: fromJitters(jitters),
      jitters,
      cycle: 0,
      hint: false,
      moves: 0,
      explored: false,
    };
  }

  /** The state reached by one of the player's controls, or null if refused. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!Number.isInteger(m.index) || m.index < 0 || m.index >= N) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      const P = state.P.slice();
      P[m.index] = p;
      next = { ...state, P };
    } else if (m.type === "cycle") {
      next = { ...state, cycle: (state.cycle + 1) % CYCLES };
    } else if (m.type === "hint") {
      const hint = m.value === undefined ? !state.hint : !!m.value;
      next = { ...state, hint };
    } else if (m.type === "reset") {
      next = { ...start({ jitters: randomJitters(m.random) }),
        cycle: state.cycle, hint: state.hint };
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  function legalMoves(state) {
    return [
      ...state.P.map((p, index) => ({ type: "point", index, point: p })),
      { type: "cycle" },
      { type: "hint" },
      { type: "reset" },
    ];
  }

  /**
   * Everything the picture draws, in board units. Q[i] is the centroid of
   * P[i-1], P[i], P[i+1]; paraEdges join Q[i] to Q[i+1] in the applet's order.
   */
  function compute(state) {
    const n = state.cycle > 0 ? state.cycle - 1 : -1;
    const Q = state.P.map((_, i) => centroid(state.P, i));
    const polygonEdges = state.P.map((p, i) => ({ name: NAMES[i], a: p, b: state.P[mod(i + 1)] }));
    const paraEdges = Q.map((q, i) => ({ name: "Q" + (i + 1), a: q, b: Q[mod(i + 1)] }));
    const diagonals = [];
    const medians = [];
    let triangle = null;
    let marker = null;
    if (state.hint) {
      for (let j = 0; j < N / 2; j++) diagonals.push({ a: state.P[j], b: state.P[mod(j + N / 2)] });
      if (n >= 0) {
        const M = midpoint(state.P[n], state.P[mod(n + 1)]);
        medians.push({ a: state.P[mod(n - 1)], b: M });
        medians.push({ a: state.P[mod(n + 2)], b: M });
      }
    }
    if (n >= 0) {
      const left = state.P[mod(n - 1)], here = state.P[n], right = state.P[mod(n + 1)];
      const opposite = midpoint(left, right);
      const mHere = midpoint(here, right);
      const mLeft = midpoint(here, left);
      triangle = {
        vertices: [left, here, right],
        sides: [
          { a: right, b: left },
          { a: mLeft, b: right },
          { a: opposite, b: here },
          { a: mHere, b: left },
        ],
      };
      // BaryCenter draws the medians from `here` and from `left`.
      const at = intersect(opposite, here, mHere, left);
      marker = { point: at, nan: !finite(at) };
    }
    return { n, P: state.P, Q, polygonEdges, paraEdges, diagonals, medians, triangle, marker };
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * Independent measurements of the page's claims: the three opposite-side
   * pairs of Q, the 1/3 displacement of each centroid, and the 2:1 median
   * division. All are relative to the picture's scale.
   */
  function residuals(state) {
    const Q = state.P.map((_, i) => centroid(state.P, i));
    const scale = Math.max(1, ...state.P.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    let para = 0, third = 0, median = 0;
    for (let i = 0; i < N; i++) {
      const side = sub(Q[mod(i + 1)], Q[i]);
      const opposite = sub(Q[mod(i + 4)], Q[mod(i + 3)]);
      para = Math.max(para, Math.hypot(side.x + opposite.x, side.y + opposite.y) / scale);
      const want = mul(sub(state.P[mod(i + 2)], state.P[mod(i - 1)]), 1 / 3);
      third = Math.max(third, Math.hypot(side.x - want.x, side.y - want.y) / scale);
      const M = midpoint(state.P[mod(i - 1)], state.P[mod(i + 1)]);
      const expect = add(state.P[i], mul(sub(M, state.P[i]), 2 / 3));
      median = Math.max(median, Math.hypot(Q[i].x - expect.x, Q[i].y - expect.y) / scale);
    }
    return { para, third, median, scale };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    N, WIDTH, HEIGHT, RADIUS, WEDGE, CYCLES, EDGE, PARALLEL_EPS, MIDDLE, NAMES,
    start, move, legalMoves, result, compute, centroid, windowCentroid,
    fromJitters, randomJitters, intersect, intersectExact, residuals,
    clampPoint, distanceToLine, add, sub, mul, dot, cross, dist, mod, midpoint, finite,
  };
})();
