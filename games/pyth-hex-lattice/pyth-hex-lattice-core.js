"use strict";

/*
 * Pyth Hex Lattice — the geometry in Alexander Bogomolny's Java applet
 * PythHexLattice (cut-the-knot.org/pythagoras/PythHexLattice.shtml; Proof #38
 * on the Pythagorean theorem page). The live page still carries the original
 * <applet code="PythHexLattice" width=400 height=400> tag, but browsers no
 * longer run Java, so this is read off the class files in classes.zip.
 *
 * The applet keeps a right triangle with legs a, b (initially 50 and 90) and
 * builds two tessellations from the same pair of lattice vectors
 *
 *     u = (-a, b),   v = (a + b, a).
 *
 * One cell of the "straight" tessellation is the parahexagon with vertices
 * (x,y), (x-a,y), (x-a-b,y-a), (x-a-b,y-a-b), (x-b,y-a-b), (x,y-b); one cell
 * of the "skewed" tessellation is the L-shaped hexagon with vertices
 * (x,y+a), (x-a,y+a), (x-a,y), (x-a-b,y), (x-a-b,y-b), (x,y-b). Both have
 * area a^2 + ab + b^2, the area of the lattice parallelogram. The straight
 * hexagon is a c-square plus two ab/2 triangles; the skewed one is an
 * a-square, a b-square and the same two triangles. Equal areas therefore
 * give c^2 = a^2 + b^2, which is Proof #38.
 *
 * Faithful details from the bytecode: Java integer division for b*b/a and
 * a*a/b in the lattice count, Math.round for the count and for the two legs
 * read back after a triangle drag, nearest-vertex selection with ties going
 * to the lower index, UpdateRef's corner-specific shifts, the even parity
 * fill, and the skewed overlay being drawn over three times the span. The
 * applet throws when a leg reaches zero; here an empty lattice is returned
 * instead so the page keeps working.
 *
 * This file touches no DOM, window or storage. It defines one global,
 * PythHexLatticeCore, and every position is plain data.
 */

const PythHexLatticeCore = (() => {
  const WIDTH = 400;                 // the applet tag's WIDTH
  const HEIGHT = 340;                // 400 less the applet's South control panel
  const INITIAL_A = 50;              // PythHexLatticeCanvas constructor
  const INITIAL_B = 90;
  const MODES = ["triangle", "demo", "stationary", "moving"];
  const MODE_CODES = { triangle: 0, demo: 1, stationary: 2, moving: 3 };
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const javaDiv = (n, d) => Math.trunc(n / d);   // int division truncates toward zero
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const near = (a, b, tol = 1e-9) =>
    Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  const nearPoint = (p, q, tol = 1e-9) => near(p.x, q.x, tol) && near(p.y, q.y, tol);

  /** RightHexTriangle's constructor: right angle at P[1], legs a and b. */
  function triangleFromLegs(a, b, width, height) {
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    return [
      { x: javaDiv(w - a, 2), y: javaDiv(h + b, 2) },
      { x: javaDiv(w + a, 2), y: javaDiv(h + b, 2) },
      { x: javaDiv(w + a, 2), y: javaDiv(h - b, 2) },
    ];
  }

  /** GetA() = round(|P0 P1|), GetB() = round(|P2 P1|), as integer pixels. */
  function legsFromTriangle(T) {
    if (!Array.isArray(T) || T.length !== 3 || !T.every(finite)) return null;
    return { a: Math.round(distance(T[0], T[1])), b: Math.round(distance(T[2], T[1])) };
  }

  /** RightHexTriangle.Select: nearest vertex, earliest wins a tie. */
  function selectVertex(T, x, y) {
    let best = distance(T[0], { x, y });
    let index = 0;
    for (let i = 1; i < 3; i++) {
      const d = distance(T[i], { x, y });
      if (d < best) { best = d; index = i; }
    }
    return index;
  }

  /** RightHexTriangle.UpdateRef: a corner drag also moves the right-angle
   *  corner, so the figure stays a right triangle with axis-parallel legs. */
  function updateTriangle(T, index, dx, dy) {
    if (!Array.isArray(T) || T.length !== 3 || !T.every(finite)) return null;
    if (index !== 0 && index !== 1 && index !== 2) return null;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    const P = T.map(copy);
    if (index === 0) {
      P[0].x += dx; P[0].y += dy;
      P[1].y += dy;
    } else if (index === 1) {
      for (const p of P) { p.x += dx; p.y += dy; }
    } else {
      P[2].x += dx; P[2].y += dy;
      P[1].x += dx;
    }
    return P;
  }

  /** Mouse coordinates are integer pixels in the applet; moving a handle to
   *  target applies the accumulated integer delta at mouse release. A one
   *  pixel minimum leg keeps the lattice count from dividing by zero. */
  function dragVertex(T, index, target) {
    if (!finite(target) || (index !== 0 && index !== 1 && index !== 2)) return null;
    const dx = Math.round(target.x - T[index].x);
    const dy = Math.round(target.y - T[index].y);
    const P = updateTriangle(T, index, dx, dy);
    if (!P) return null;
    const legs = legsFromTriangle(P);
    if (!legs || legs.a < 1 || legs.b < 1) return null;
    return P;
  }

  /** The straight cell: the parahexagon of Proof #38. */
  function straightHex(x, y, a, b) {
    return [
      { x, y },
      { x: x - a, y },
      { x: x - a - b, y: y - a },
      { x: x - a - b, y: y - a - b },
      { x: x - b, y: y - a - b },
      { x, y: y - b },
    ];
  }

  /** The skewed cell: an L-shaped hexagon, drawn over a larger span. */
  function skewedHex(x, y, a, b) {
    return [
      { x, y: y + a },
      { x: x - a, y: y + a },
      { x: x - a, y },
      { x: x - a - b, y },
      { x: x - a - b, y: y - b },
      { x, y: y - b },
    ];
  }

  /** PythHexLatticeCanvas.CreateStraightImage / MoveableHexLattice.Draw:
   *  the loop bound, then 2N x 2N cells (or 6N x 6N for the overlay). */
  function latticeSpan(a, b, width) {
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) return 0;
    const w = width === undefined ? WIDTH : width;
    const s1 = a + javaDiv(b * b, a);
    const s2 = b + javaDiv(a * a, b);
    let n = Math.round(2 / (w / s1)) + 1;
    const n2 = Math.round(2 / (w / s2)) + 1;
    if (n < n2) n = n2;
    return n;
  }

  function lattice(a, b, kind, origin, width, height) {
    const name = kind === "skewed" ? "skewed" : "straight";
    const w = width === undefined ? WIDTH : width;
    const originPoint = origin || { x: 0, y: 0 };
    const basis = { u: { x: -a, y: b }, v: { x: a + b, y: a } };
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1 || w <= 0) {
      return { kind: name, N: 0, basis, origin: copy(originPoint), cells: [] };
    }
    const N = latticeSpan(a, b, w) * (name === "skewed" ? 3 : 1);
    const cells = [];
    for (let i = -N; i < N; i++) {
      for (let j = -N; j < N; j++) {
        const x = originPoint.x + i * basis.u.x + j * basis.v.x;
        const y = originPoint.y + i * basis.u.y + j * basis.v.y;
        cells.push({
          i, j, x, y,
          even: ((i + j) % 2) === 0,
          hex: name === "skewed" ? skewedHex(x, y, a, b) : straightHex(x, y, a, b),
        });
      }
    }
    return { kind: name, N, basis, origin: copy(originPoint), cells };
  }

  /** Shoelace area, always non-negative. */
  function polygonArea(points) {
    let twice = 0;
    for (let i = 0; i < points.length; i++) {
      twice += cross(points[i], points[(i + 1) % points.length]);
    }
    return Math.abs(twice) / 2;
  }

  /**
   * Proof #38's dissection, spelled out as polygons: the straight hexagon is
   * a square on the hypotenuse plus two half-ab triangles; the skewed one is
   * the a-square, the b-square and two congruent half-ab triangles.
   */
  function decomposition(kind, a, b) {
    const S = kind === "skewed" ? skewedHex(0, 0, a, b) : straightHex(0, 0, a, b);
    if (kind === "skewed") {
      const originPoint = { x: 0, y: 0 };
      const inner = { x: -a, y: -b };
      return {
        hex: S,
        squares: [[S[0], S[1], S[2], originPoint], [S[3], S[4], inner, S[2]]],
        triangles: [[S[2], inner, S[5]], [S[2], S[5], originPoint]],
      };
    }
    return {
      hex: S,
      squares: [[S[1], S[2], S[4], S[5]]],
      triangles: [[S[0], S[1], S[5]], [S[2], S[3], S[4]]],
    };
  }

  /** Every numeric claim made by the page and by Proof #38. */
  function claims(state) {
    const a = state && Number.isInteger(state.a) ? state.a : INITIAL_A;
    const b = state && Number.isInteger(state.b) ? state.b : INITIAL_B;
    const straight = polygonArea(straightHex(0, 0, a, b));
    const skewed = polygonArea(skewedHex(0, 0, a, b));
    const cell = Math.abs(-a * a - b * (a + b));
    const dStraight = decomposition("straight", a, b);
    const dSkewed = decomposition("skewed", a, b);
    const squareArea = (poly) => polygonArea(poly);
    const triArea = (poly) => polygonArea(poly);
    const sum = (d) => d.squares.reduce((s, p) => s + squareArea(p), 0) +
      d.triangles.reduce((s, p) => s + triArea(p), 0);
    const edge = (poly, k) => sub(poly[(k + 1) % poly.length], poly[k]);
    const straightEdges = [0, 1, 2].map((k) => edge(dStraight.hex, k));
    const skewedEdges = [0, 1, 2, 3, 4, 5].map((k) => edge(dSkewed.hex, k));
    const opposite = (e, f) => nearPoint(add(e, f), { x: 0, y: 0 });
    return {
      a, b,
      straight, skewed, cell,
      a2: a * a, b2: b * b, c2: a * a + b * b,
      triangles: a * b,
      straightSquare: squareArea(dStraight.squares[0]),
      skewedSquares: dSkewed.squares.map(squareArea),
      straightDecomposition: sum(dStraight),
      skewedDecomposition: sum(dSkewed),
      straightParahexagon: straightEdges.every((e, k) =>
        opposite(e, edge(dStraight.hex, k + 3))),
      skewedParahexagon: [0, 1, 2].every((k) =>
        opposite(skewedEdges[k], skewedEdges[k + 3])),
      straightSideLengths: straightEdges.map((e) => Math.hypot(e.x, e.y)),
      skewedSideLengths: skewedEdges.map((e) => Math.hypot(e.x, e.y)),
    };
  }

  /** The position a new illustration opens with. */
  function start(options) {
    const o = options || {};
    const a = Number.isInteger(o.a) && o.a >= 1 ? o.a : INITIAL_A;
    const b = Number.isInteger(o.b) && o.b >= 1 ? o.b : INITIAL_B;
    const mode = MODES.includes(o.mode) ? o.mode : MODES[0];
    const visited = { triangle: mode === "triangle", demo: false, stationary: false, moving: false };
    return {
      a, b, mode,
      triangle: triangleFromLegs(a, b),
      offset: { x: 0, y: 0 },
      visits: visited,
      adjustments: 0,
      moves: 0,
      explored: false,
    };
  }

  function legalMoves(state) {
    if (!state) return [];
    return [
      ...MODES.map((mode) => ({ type: "mode", value: mode })),
      ...[0, 1, 2].map((index) => ({ type: "vertex", index })),
      { type: "pan" },
      { type: "reset" },
    ];
  }

  /** All changes are plain-data moves. No move changes what it is given. */
  function move(state, m) {
    if (!state || !m) return null;
    let next;
    if (m.type === "mode") {
      if (!MODES.includes(m.value) || m.value === state.mode) return null;
      next = {
        ...state, mode: m.value,
        visits: { ...state.visits, [m.value]: true },
      };
    } else if (m.type === "vertex") {
      const T = dragVertex(state.triangle, m.index, m.point);
      if (!T) return null;
      const legs = legsFromTriangle(T);
      next = { ...state, triangle: T, a: legs.a, b: legs.b, adjustments: state.adjustments + 1 };
    } else if (m.type === "pan") {
      if (!finite(m.point)) return null;
      next = {
        ...state,
        offset: { x: Math.round(m.point.x - CENTER.x), y: Math.round(m.point.y - CENTER.y) },
        adjustments: state.adjustments + 1,
      };
    } else if (m.type === "reset") {
      next = {
        ...start({ mode: state.mode }),
        visits: { ...state.visits, triangle: state.visits.triangle || state.mode === "triangle" },
      };
    } else {
      return null;
    }
    const seen = Object.values(next.visits).filter(Boolean).length;
    return {
      ...next,
      moves: state.moves + 1,
      explored: seen >= 2 || next.adjustments >= 1,
    };
  }

  /** A picture cannot be won or lost: one change, or two views, explores it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, INITIAL_A, INITIAL_B, MODES, MODE_CODES, CENTER,
    start, legalMoves, move, result,
    triangleFromLegs, legsFromTriangle, selectVertex, updateTriangle, dragVertex,
    straightHex, skewedHex, latticeSpan, lattice, polygonArea, decomposition, claims,
    add, sub, mul, cross, distance, javaDiv, finite, near, nearPoint, copy,
  };
})();
