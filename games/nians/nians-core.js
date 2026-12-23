"use strict";

/*
 * Nians, from Alexander Bogomolny's applet Nians.
 *
 * On each side of a triangle mark the point 1/N of the way round from one
 * vertex and join it to the opposite vertex. The three new lines enclose a
 * middle triangle; for N = 3 its area is exactly 1/7 of the whole triangle.
 * The key idea in the code is affine invariance: all the construction points
 * come from the two-point combination LinComb(A,B,t) = t*A + (1-t)*B and from
 * line intersections, so the area ratio does not depend on the triangle's
 * shape. This is the Routh triangle (Routh's theorem, from Ceva and Van Obel).
 *
 * The formulas, the starting vertices and the option range are taken from
 * NiansCanvas.init/draw and NiansPanel: N runs from 2 to 20 and starts at 3,
 * with "Show grid" and "Add Color" off. No document, no window, no storage:
 * the file defines one global, NiansCore.
 */

const NiansCore = (() => {
  // The applet suggested a 400x250 canvas; those are also our SVG user units.
  const WIDTH = 400;
  const HEIGHT = 250;
  const RADIUS = 30; // the applet's local variable L4
  const MIN_N = 2; // PVNumeric.setMinValue(2.0)
  const MAX_N = 20; // PVNumeric.setMaxValue(20.0)
  const DEFAULT_N = 3; // the applet's "Num" fallback
  const SIXTH_PI = Math.PI / 6; // 0.5235987755982988 in the bytecode

  const copy = (p) => ({ x: p.x, y: p.y });
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  /** GeoSDoub.Intersect: line(p,q) with line(r,s), NaN if nearly parallel. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN }; // the applet's guard is 1
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** NiansCanvas.LinComb: t*p + (1-t)*q (note the order of the weights). */
  function linComb(p, q, t) {
    return { x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y };
  }

  /** The panel's number field: integer, 2 to 20, replacing junk with 3. */
  function normalizeN(n) {
    if (n === null || n === undefined || n === "") return DEFAULT_N;
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.max(MIN_N, Math.min(MAX_N, v)) : DEFAULT_N;
  }

  /** NiansCanvas.init: A at (30,H/2), B and C at 30 units from d = 4/5 min(W,H). */
  function start(options) {
    const o = options || {};
    const d = Math.min((WIDTH * 4) / 5, (HEIGHT * 4) / 5);
    const y = HEIGHT / 2;
    return {
      A: { x: RADIUS, y: y },
      B: { x: d + RADIUS * Math.cos(SIXTH_PI), y: y - RADIUS * Math.sin(SIXTH_PI) },
      C: { x: d + RADIUS * Math.cos(SIXTH_PI), y: y + RADIUS * Math.sin(SIXTH_PI) },
      N: normalizeN(o.N === undefined ? DEFAULT_N : o.N),
      showGrid: !!o.showGrid,
      addColor: !!o.addColor,
    };
  }

  function setN(state, n) {
    return Object.assign({}, state, { N: normalizeN(n) });
  }

  function setOption(state, key, on) {
    if (key !== "showGrid" && key !== "addColor") return state;
    return Object.assign({}, state, { [key]: !!on });
  }

  /** PointIsEligible refused pointer positions outside the canvas. */
  function movePoint(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "C") return state;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    const q = {
      x: Math.max(1, Math.min(WIDTH - 1, p.x)),
      y: Math.max(1, Math.min(HEIGHT - 1, p.y)),
    };
    return Object.assign({}, state, { [name]: q });
  }

  /* The three marked side points: each is 1/N from the named end. */
  function marks(state) {
    const t = (state.N - 1) / state.N;
    return {
      t: t,
      P: linComb(state.B, state.C, t), // near B on BC
      Q: linComb(state.C, state.A, t), // near C on CA
      R: linComb(state.A, state.B, t), // near A on AB
    };
  }

  function cevians(state) {
    const m = marks(state);
    return [
      { from: copy(state.A), to: m.P },
      { from: copy(state.B), to: m.Q },
      { from: copy(state.C), to: m.R },
    ];
  }

  /*
   * PaintOneParalellogram(g,i,A,B,C) and DrawOneExtension(g,A,B,C) both
   * build the same pair of points: X is the crossing of C->LinComb(A,B,t)
   * with B->LinComb(C,A,t), and D is X reflected in the midpoint of BC.
   */
  function corner(A, B, C, n) {
    const t = (n - 1) / n;
    const p = linComb(A, B, t);
    const q = linComb(C, A, t);
    const x = intersect(p, C, q, B);
    const D = { x: C.x + B.x - x.x, y: C.y + B.y - x.y };
    return { p: p, q: q, x: x, B: copy(B), C: copy(C), D: D };
  }

  function corners(state) {
    const n = state.N;
    return [
      corner(state.A, state.B, state.C, n),
      corner(state.B, state.C, state.A, n),
      corner(state.C, state.A, state.B, n),
    ];
  }

  /** The three vertices of the Routh triangle, in bytecode cycle order. */
  function routh(state) {
    return corners(state).map((c) => c.x);
  }

  /* DrawParallels(X,Y,Z,count): count-1 segments, cutting XY and XZ alike. */
  function parallels(X, Y, Z, count) {
    const out = [];
    for (let i = 1; i < count; i++) {
      const t = i / count;
      out.push({ from: linComb(X, Y, t), to: linComb(X, Z, t) });
    }
    return out;
  }

  /** DrawTransversals: six fans of parallels, repeated twice in the applet. */
  function gridLines(state) {
    const m = marks(state), n = state.N, big = n * (n - 1);
    const A = state.A, B = state.B, C = state.C;
    return [].concat(
      parallels(A, B, m.Q, big), parallels(C, B, m.Q, n),
      parallels(C, A, m.P, big), parallels(B, A, m.P, n),
      parallels(B, C, m.R, big), parallels(A, C, m.R, n),
    );
  }

  /** DrawOneExtension: the grid drawn on one parallelogram outside a side. */
  function oneExtension(A, B, C, n) {
    const c = corner(A, B, C, n);
    const t = (n - 1) / n;
    const fromSide = linComb(B, C, t);
    const mirrorSide = linComb(C, B, t);
    const lines = [{ from: copy(C), to: c.D }, { from: c.D, to: copy(B) }].concat(
      parallels(C, B, c.D, n),
      parallels(B, C, c.D, n * (n - 1)),
      parallels(C, fromSide, c.D, n),
      parallels(B, mirrorSide, c.D, n * (n - 1)),
      [{ from: fromSide, to: c.D }],
    );
    return { x: c.x, D: c.D, lines: lines };
  }

  function extensions(state) {
    const n = state.N, A = state.A, B = state.B, C = state.C;
    return [oneExtension(A, B, C, n), oneExtension(B, C, A, n), oneExtension(C, A, B, n)];
  }

  /** DrawMedianTriangle, used only when N = 2 and "Show grid" is on. */
  function medianTriangle(state) {
    const A = state.A, B = state.B, C = state.C;
    const G = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    const outer = [
      linComb(G, A, 2), // 2G - A
      linComb(G, B, 2), // 2G - B
      linComb(G, C, 2), // 2G - C
    ];
    return {
      G: G,
      outer: outer,
      red: [
        linComb(outer[0], B, 0.5),
        linComb(outer[1], C, 0.5),
        linComb(outer[2], A, 0.5),
      ],
    };
  }

  /** Twice the signed area, positive or negative with the winding. */
  function twiceArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += p.x * q.y - p.y * q.x;
    }
    return sum;
  }

  function area(points) {
    return Math.abs(twiceArea(points)) / 2;
  }

  /** Routh's theorem with x=y=z=1/(N-1): (N-2)^2 / (N^2-N+1). */
  function ratioFraction(n) {
    const N = normalizeN(n);
    const raw = (N - 2) * (N - 2), den = N * N - N + 1;
    const g = gcd(raw, den) || 1;
    return { num: raw / g, den: den / g, rawNum: raw, rawDen: den, value: raw / den };
  }

  function compute(state) {
    const cs = corners(state);
    const medi = medianTriangle(state);
    return {
      marks: marks(state),
      cevians: cevians(state),
      routh: cs.map((c) => c.x),
      parallelograms: cs.map((c, i) => ({
        index: i,
        points: [c.C, c.x, c.B, c.D],
      })),
      grid: gridLines(state),
      extensions: extensions(state),
      median: medi,
      fraction: ratioFraction(state.N),
      ratio: area(routh(state)) / area([state.A, state.B, state.C]),
    };
  }

  /** The live reading below the drawing; an illustration has no winner. */
  function describe(state) {
    const f = ratioFraction(state.N);
    const core = state.N === 2
      ? "the medians meet at one point, so the middle triangle has area 0"
      : `the middle triangle is ${f.num}/${f.den} of the whole`;
    const options = [
      state.showGrid ? "grid lines shown" : "",
      state.addColor ? "parallelograms coloured" : "",
    ].filter(Boolean).join(", ");
    return `N = ${state.N}: ${core}${options ? " (" + options + ")" : ""}. Drag A, B or C, or focus a dot and use the arrow keys.`;
  }

  /** Nothing to win or lose: the illustration is finished once explored. */
  function result() {
    return null;
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, RADIUS: RADIUS,
    MIN_N: MIN_N, MAX_N: MAX_N, DEFAULT_N: DEFAULT_N,
    copy: copy, gcd: gcd, intersect: intersect, linComb: linComb,
    normalizeN: normalizeN, start: start, setN: setN, setOption: setOption,
    movePoint: movePoint, marks: marks, cevians: cevians, corner: corner,
    corners: corners, routh: routh, parallels: parallels, gridLines: gridLines,
    oneExtension: oneExtension, extensions: extensions,
    medianTriangle: medianTriangle, twiceArea: twiceArea, area: area,
    ratioFraction: ratioFraction, compute: compute, describe: describe,
    result: result,
  };
})();
