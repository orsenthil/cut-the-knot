"use strict";

/*
 * Same Grid, Different Arrows: an original game for the Lattice
 * Cryptography path.
 *
 * Two arrows a and b (integer vectors in the plane) make a lattice: every
 * point i*a + j*b with whole numbers i and j. The only move is to add one
 * arrow to the other or take one from the other (a := a + b, a := a - b,
 * b := b + a, b := b - a). A move never changes the lattice, because it can
 * be undone, and it never changes the area of the parallelogram the two
 * arrows span (the determinant, |ax*by - ay*bx|).
 *
 * The goal is a "reduced" basis: two arrows as short as the lattice allows,
 * the shortest nonzero lattice vector and the shortest one not parallel to
 * it (the successive minima). Lagrange and Gauss found the way in 2D: keep
 * taking the shorter arrow from the longer one, like Euclid's algorithm for
 * the gcd. In hundreds of dimensions nobody knows a fast way, and lattice
 * cryptography rests on that.
 *
 * Each puzzle stores its par, the fewest moves to a reduced basis, which
 * porting/check-lattice-basis.mjs confirms by breadth-first search.
 * This file defines one global, LatticeBasisCore. The position is plain data.
 */
const LatticeBasisCore = (() => {
  const PUZZLES = [
    { a: [1, 0], b: [3, 1], par: 3 },
    { a: [2, 1], b: [5, 3], par: 4 },
    { a: [2, 0], b: [7, 2], par: 3 },
    { a: [4, 1], b: [11, 3], par: 6 },
    { a: [3, 1], b: [13, 5], par: 6 },
    { a: [5, 1], b: [13, 2], par: 4 },
    { a: [9, 4], b: [11, 5], par: 7 },
    { a: [8, 3], b: [19, 7], par: 7 },
  ];
  const MOVES = ["a+b", "a-b", "b+a", "b-a"];

  const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
  const len2 = (u) => dot(u, u);
  const det = (a, b) => a[0] * b[1] - a[1] * b[0];
  const add = (u, v, k = 1) => [u[0] + k * v[0], u[1] + k * v[1]];

  /** Lagrange-Gauss reduction: returns [u, v] with |u| <= |v| the successive minima. */
  function gauss(a, b) {
    let u = a.slice(), v = b.slice();
    if (len2(u) > len2(v)) [u, v] = [v, u];
    for (;;) {
      const k = Math.round(dot(u, v) / len2(u));
      v = add(v, u, -k);
      if (len2(v) >= len2(u)) return [u, v];
      [u, v] = [v, u];
    }
  }

  /** The two squared lengths of a reduced basis, smallest first. */
  const minima = (a, b) => gauss(a, b).map(len2);

  const isReduced = (a, b) => {
    const m = minima(a, b), l = [len2(a), len2(b)].sort((x, y) => x - y);
    return l[0] === m[0] && l[1] === m[1];
  };

  function start(options = {}) {
    const n = Number.isInteger(options.puzzle) && options.puzzle >= 0 && options.puzzle < PUZZLES.length ? options.puzzle : 0;
    return { puzzle: n, a: PUZZLES[n].a.slice(), b: PUZZLES[n].b.slice(), moves: 0, history: [] };
  }

  /** A move by name; returns the new position, or null for an unknown move. */
  function move(s, name) {
    let a = s.a, b = s.b;
    if (name === "a+b") a = add(a, b);
    else if (name === "a-b") a = add(a, b, -1);
    else if (name === "b+a") b = add(b, a);
    else if (name === "b-a") b = add(b, a, -1);
    else return null;
    return { ...s, a, b, moves: s.moves + 1, history: s.history.concat(name) };
  }

  function undo(s) {
    if (!s.history.length) return null;
    const last = s.history[s.history.length - 1];
    const back = { "a+b": "a-b", "a-b": "a+b", "b+a": "b-a", "b-a": "b+a" }[last];
    const t = move(s, back);
    return { ...t, moves: s.moves - 1, history: s.history.slice(0, -1) };
  }

  /** The move Gauss's method makes next: take the shorter arrow from the longer one, or add it. */
  function hint(s) {
    if (isReduced(s.a, s.b)) return null;
    const d = dot(s.a, s.b);
    if (len2(s.b) >= len2(s.a)) return d > 0 ? "b-a" : "b+a";
    return d > 0 ? "a-b" : "a+b";
  }

  const result = (s) => (isReduced(s.a, s.b) ? "win" : null);

  /** Lattice points i*u + j*v inside the box |x|, |y| <= r, from a reduced basis. */
  function points(a, b, r) {
    const [u, v] = gauss(a, b), out = [];
    const span = Math.ceil(r * Math.sqrt(len2(u) + len2(v)) / Math.abs(det(u, v)) * 2) + 2;
    for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) {
      const p = [i * u[0] + j * v[0], i * u[1] + j * v[1]];
      if (Math.abs(p[0]) <= r && Math.abs(p[1]) <= r) out.push(p);
    }
    return out;
  }

  return { PUZZLES, MOVES, dot, len2, det, gauss, minima, isReduced, start, move, undo, hint, result, points };
})();
