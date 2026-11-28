"use strict";

/*
 * Parallelogram Law — the geometry behind Alexander Bogomolny's Java applet
 * ParallelogramLaw (cut-the-knot.org/Curriculum/Geometry/ParallelogramLaw.shtml;
 * the live page still embeds the applet).
 *
 * The player can move A, B and C, the three blue corners of one parallelogram,
 * or drag the whole triangle; the fourth corner is A + C - B. The applet draws
 * a square on two of the segments and fills a 6-by-6 lattice of translated
 * copies with five transparent colours, alternating two decompositions of an
 * octagon. It counts as explored after the first change; nothing is won.
 *
 * The key identity is the parallelogram law: the squares on the two diagonals
 * have the same total area as the squares on all four sides. With side vectors
 * u = B-A and v = C-B the two diagonals are u+v and v-u, so their squared
 * lengths add to 2(|u|²+|v|²), which is exactly the four side squares.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data. Every point formula follows the bytecode:
 * Translate is p+q-r, Perp is (p.x+q.y-r.y, p.y-q.x+r.x), and Rotate uses
 * GeoSDoub.Rotate with an angle of PI/2 and direction +-1.
 */
const ParallelogramLawCore = (() => {
  // The page embeds the applet as WIDTH=500 HEIGHT=450. init() puts C at
  // (w/2, h*3/7), A at (w/2-50, h*3/7+30) and B at (w/2+40, h*3/7+10).
  const WIDTH = 500;
  const HEIGHT = 450;
  const EDGE = 2;                 // keep every draggable corner on the board
  const HANDLES = ["A", "B", "C"];
  const LATTICE_I = [-3, -2, -1, 0, 1, 2]; // the applet's i and j loops, -3..2
  const LATTICE_J = [-3, -2, -1, 0, 1, 2];
  const COLOR_NAMES = ["red", "yellow", "blue", "darkOrange", "cyan"];

  const START = (() => {
    const cx = WIDTH / 2;
    const cy = (HEIGHT * 3) / 7;
    return {
      C: { x: cx, y: cy },
      A: { x: cx - 50, y: cy + 30 },
      B: { x: cx + 40, y: cy + 10 },
    };
  })();

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist2 = (p) => dot(p, p);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** ParallelogramLawCanvas.Translate(p,q,r) = p + q - r. */
  function translate(p, q, r) {
    return { x: p.x + q.x - r.x, y: p.y + q.y - r.y };
  }

  /** ParallelogramLawCanvas.Translate(p,q,int k) = p + k*q. */
  function translateBy(p, q, k) {
    return { x: p.x + k * q.x, y: p.y + k * q.y };
  }

  /** ParallelogramLawCanvas.Perp(p,q,r). */
  function perp(p, q, r) {
    return { x: p.x + q.y - r.y, y: p.y - q.x + r.x };
  }

  /** GeoSDoub.Rotate(centre, point, PI/2, direction), as in the bytecode. */
  function rotate(centre, point, direction) {
    const cos = Math.cos(Math.PI / 2);
    const sin = Math.sin(Math.PI / 2) * direction;
    return {
      x: centre.x + cos * (point.x - centre.x) - sin * (point.y - centre.y),
      y: centre.y + sin * (point.x - centre.x) + cos * (point.y - centre.y),
    };
  }

  /* ------------------------------------------------------------ positions */

  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of HANDLES) s[name] = { ...START[name] };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /* ------------------------------------------------------- the construction */

  /**
   * Every named point the applet computes in Compute(), Draw() and
   * ExtraDraw(). Draw and ExtraDraw use exactly the same point formulas; only
   * the coloured pieces and the extra outline segments differ.
   */
  function geometry(a, b, c) {
    // Compute(): J for the fourth corner, U and Q for one lattice step.
    const J = translate(a, c, b);
    const U = perp(b, c, J);
    const Q = rotate(b, c, 1);
    // Draw()/ExtraDraw(): the local names are kept distinct here: K and L are
    // fields m_K and m_L, Dp is the rotated point stored in m_D.
    const S = rotate(a, c, -1);
    const T = rotate(c, a, 1);
    const K = rotate(b, c, 1);
    const R = rotate(c, b, -1);
    const E = rotate(a, b, 1);
    const Dp = rotate(b, a, -1);
    const P = translate(T, c, R);
    const M = translate(a, c, P);
    const N = translate(b, c, P);
    const F = translate(a, P, T);
    const G = translate(b, P, R);
    const H = translate(E, c, b);
    // m_K and m_L (not to be confused with the rotated local point K above).
    const K2 = translate(H, T, P);
    const L = translate(H, R, P);
    const X = perp(b, c, J);
    const Y = translate(Dp, b, X);
    const Z = perp(Dp, X, b);
    const V = translate(M, X, b);
    const W = translate(M, Z, Dp);
    const V2 = translate(V, M, W);
    const W2 = translate(Y, Dp, Z);
    return {
      A: a, B: b, C: c, D: J, J, U, Q,
      S, T, K, R, E, Dp, P, M, N, F, G, H, K2, L,
      X, Y, Z, V, W, V2, W2,
    };
  }

  /** One coloured tile, transcribed call by call from Draw and ExtraDraw. */
  function tile(a, b, c) {
    const p = geometry(a, b, c);
    const { A: a0, B: b0, C: c0, D, S, T, K, R, E, Dp, P, M, N,
      F, G, H, K2, L, X, Y, Z, V, W, V2, W2 } = p;
    const tri = (x, y, z, color) => ({ points: [x, y, z], color });
    const quad = (x, y, z, w, color) => ({ points: [x, y, z, w], color });
    const draw = [
      tri(P, c0, R, 0), tri(P, c0, T, 0), tri(H, K2, S, 0), tri(H, L, S, 0),
      tri(a0, b0, c0, 2), tri(a0, c0, S, 2), tri(b0, K, X, 2), tri(b0, G, X, 2),
      tri(D, Y, G, 2), tri(D, H, Z, 2), tri(M, V, S, 2), tri(M, W, P, 2),
      quad(M, S, T, P, 3), quad(N, K, R, P, 3), quad(H, D, G, K2, 3),
      quad(H, E, F, L, 3), quad(a0, F, L, D, 1), quad(b0, D, K2, G, 1),
      quad(a0, c0, T, S, 1), quad(b0, c0, R, K, 1),
      quad(M, V, V2, W, 4), quad(D, Y, W2, Z, 4),
    ];
    const extra = [
      quad(a0, c0, Dp, E, 4), quad(M, S, T, P, 3), quad(N, K, R, P, 3),
      quad(a0, c0, T, S, 1), quad(b0, c0, R, K, 1),
      tri(P, c0, R, 0), tri(P, c0, T, 0), tri(a0, b0, c0, 0),
      tri(a0, E, F, 0), tri(E, Dp, H, 0), tri(b0, Dp, G, 0),
      tri(b0, K, X, 2), tri(b0, G, X, 2), tri(D, Y, G, 2), tri(D, H, Z, 2),
      tri(M, V, S, 2), tri(M, W, P, 2),
      quad(M, V, V2, W, 4), quad(D, Y, W2, Z, 4),
    ];
    // GeoSDoub.DrawLine calls after the fills; the two DrawSquare outlines,
    // each stored in the order passed to DrawSquare(p,q,r,s).
    const squares = [[c0, a0, S, T], [c0, b0, K, R]];
    const commonLines = [
      [a0, b0], [T, P], [P, R], [c0, P], [M, P], [N, P], [S, M], [N, K],
      [b0, X], [D, Y], [D, Z], [M, V], [M, W],
    ];
    const drawLines = [
      ...commonLines.slice(0, 9),
      [a0, F], [E, F], [b0, G], [D, G], [E, H], [D, H],
      [a0, D], [b0, D], [H, D], [G, K2], [H, K2], [D, K2],
      [F, L], [H, L], [D, L],
    ];
    const extraLines = [
      ...commonLines,
      [a0, F], [F, E], [E, H], [H, D], [D, G], [G, b0],
      [b0, D], [D, E], [E, a0],
    ];
    return { points: p, fills: { draw, extra }, lines: { draw: drawLines, extra: extraLines }, squares };
  }

  /** The two translation steps Q-S and H-P used by update(). */
  function steps(state) {
    const g = geometry(state.A, state.B, state.C);
    return { u: sub(g.Q, g.S), v: sub(g.H, g.P) };
  }

  /** The whole 6-by-6 tessellation (minus its middle cell), as plain data. */
  function picture(state) {
    const { u, v } = steps(state);
    const tiles = [];
    for (const i of LATTICE_I) {
      for (const j of LATTICE_J) {
        if (i === 0 && j === 0) continue;
        const offset = add(mul(u, i), mul(v, j));
        const shifted = tile(add(state.A, offset), add(state.B, offset), add(state.C, offset));
        tiles.push({
          i, j,
          variant: (i + j + 9) % 3 === 1 ? "extra" : "draw",
          ...shifted,
        });
      }
    }
    return { u, v, tiles };
  }

  /* -------------------------------------------------------- the page's claim */

  /** The parallelogram and the two lengths the page compares. */
  function lengths(state) {
    const a = sub(state.B, state.A);   // side AB
    const b = sub(state.C, state.B);   // side BC
    const J = translate(state.A, state.C, state.B);
    return {
      a, b,
      sidesOnePair: dist2(a) + dist2(b),
      sides: 2 * (dist2(a) + dist2(b)),  // all four sides: AB, BC, CD, DA
      diagonals: dist2(sub(state.C, state.A)) + dist2(sub(J, state.B)),
      diagonalLengths: [Math.sqrt(dist2(sub(state.C, state.A))), Math.sqrt(dist2(sub(J, state.B)))],
      sideLengths: [Math.sqrt(dist2(a)), Math.sqrt(dist2(b))],
    };
  }

  /** Independent check of the law-of-cosines step behind the identity. */
  function lawOfCosines(state) {
    const a = sub(state.B, state.A);
    const b = sub(state.C, state.B);
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (!la || !lb) return null;
    const cos = dot(a, b) / (la * lb);
    // Triangle A-B-C has the interior angle between A-B = -a and C-B = b.
    const interiorCos = dot(mul(a, -1), b) / (la * lb);
    return {
      plus: la * la + lb * lb + 2 * la * lb * cos,   // diagonal AC
      minus: la * la + lb * lb - 2 * la * lb * cos,  // diagonal BD
      triangle: la * la + lb * lb - 2 * la * lb * interiorCos,
      cos, interiorCos,
    };
  }

  /* --------------------------------------------------------------- moves */

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "shape", dx: 5, dy: 0 },
      { type: "reset" },
    ];
  }

  /** A rigid move of the three corners, clamped so none leaves the board. */
  function clampDelta(state, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    let lo = -Infinity, hi = Infinity, loY = -Infinity, hiY = Infinity;
    for (const name of HANDLES) {
      lo = Math.max(lo, EDGE - state[name].x);
      hi = Math.min(hi, WIDTH - EDGE - state[name].x);
      loY = Math.max(loY, EDGE - state[name].y);
      hiY = Math.min(hiY, HEIGHT - EDGE - state[name].y);
    }
    return { dx: Math.min(hi, Math.max(lo, dx)), dy: Math.min(hiY, Math.max(loY, dy)) };
  }

  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "shape") {
      const d = clampDelta(state, m.dx, m.dy);
      if (!d) return null;
      next = { ...state };
      for (const name of HANDLES) {
        next[name] = clampPoint({ x: state[name].x + d.dx, y: state[name].y + d.dy });
      }
    } else if (m.type === "reset") {
      next = { ...start() };
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing can be won or lost: the picture counts as explored after a change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, HANDLES, COLOR_NAMES, START, LATTICE_I, LATTICE_J,
    start, geometry, tile, steps, picture, lengths, lawOfCosines,
    legalMoves, move, result, clampPoint, clampDelta,
    add, sub, mul, dot, dist2, finite, translate, translateBy, perp, rotate,
  };
})();
