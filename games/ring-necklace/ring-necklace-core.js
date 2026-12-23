"use strict";

/*
 * Necklace Multiplication: an original game for the Lattice Cryptography
 * path.
 *
 * The ring Z[x]/(x^n + 1), with n a power of two, is where ML-KEM (Kyber)
 * and ML-DSA (Dilithium) do their arithmetic, with n = 256. An element is a
 * list of n whole numbers, the coefficients of a polynomial of degree below
 * n, drawn here as beads on a necklace. Because x^n = -1, multiplying by x
 * turns the necklace one step and the bead that wraps around changes sign:
 *
 *   x * (a0, a1, ..., a(n-1)) = (-a(n-1), a0, ..., a(n-2))
 *
 * So a * s is a sum of turned copies of a, one for each bead of s: the
 * copy turned i steps, times s_i. This is the "negacyclic" product, and it
 * is why a ring element is also an n-dimensional lattice vector that the
 * ring's symmetry turns into n others.
 *
 * The puzzle: given a and the target t = a * s, find the small secret s,
 * each bead -1, 0 or 1. Every puzzle has exactly one such s (checked by
 * trying all 3^n). Real systems add noise to t; without it, as here, the
 * secret can be found by linear algebra, which is why the noise matters.
 *
 * This file defines one global, RingNecklaceCore. The position is plain data.
 */
const RingNecklaceCore = (() => {
  const PUZZLES = [
    { a: [1, 2, 3, 4], s: [0, 1, 0, 0] },
    { a: [1, 2, 3, 4], s: [0, 0, -1, 0] },
    { a: [4, 0, -1, -1], s: [0, -1, -1, 0] },
    { a: [1, 4, 2, 4], s: [1, 0, 0, -1] },
    { a: [5, -1, 5, 3], s: [1, 0, -1, 1] },
    { a: [5, -1, 0, 4, 5, 5, 5, 4], s: [0, 0, 1, 0, 0, 1, -1, 0] },
    { a: [5, 2, -1, -1, 2, 2, 0, -1], s: [0, 0, 1, 0, -1, 0, -1, 1] },
    { a: [3, 0, 2, -1, 1, 3, 1, 5], s: [1, 1, 0, -1, -1, -1, -1, 0] },
  ];

  /** x * a: turn one step, the wrapped bead changes sign. */
  const turn = (a) => [-a[a.length - 1], ...a.slice(0, -1)];

  /** x^k * a */
  function turnBy(a, k) {
    let r = a.slice();
    for (let i = 0; i < k; i++) r = turn(r);
    return r;
  }

  /** a * s in Z[x]/(x^n + 1), straight from the definition. */
  function mul(a, s) {
    const n = a.length, c = new Array(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = i + j;
      if (k < n) c[k] += a[i] * s[j]; else c[k - n] -= a[i] * s[j];
    }
    return c;
  }

  /** The turned copies that add up to a * s: one row per nonzero bead of s. */
  const rows = (a, s) => s.map((v, i) => ({ i, coef: v, row: turnBy(a, i).map((x) => x * v) })).filter((r) => r.coef !== 0);

  const target = (p) => mul(p.a, p.s);
  const same = (u, v) => u.length === v.length && u.every((x, i) => x === v[i]);

  function start(options = {}) {
    const n = Number.isInteger(options.puzzle) && options.puzzle >= 0 && options.puzzle < PUZZLES.length ? options.puzzle : 0;
    const len = PUZZLES[n].a.length;
    const ok = Array.isArray(options.s) && options.s.length === len && options.s.every((v) => v === -1 || v === 0 || v === 1);
    return { puzzle: n, s: ok ? options.s.slice() : new Array(len).fill(0), clicks: 0 };
  }

  /** Click bead i of the secret: 0 -> 1 -> -1 -> 0. */
  function toggle(st, i) {
    if (!Number.isInteger(i) || i < 0 || i >= st.s.length) return null;
    const s = st.s.slice();
    s[i] = s[i] === 0 ? 1 : s[i] === 1 ? -1 : 0;
    return { ...st, s, clicks: st.clicks + 1 };
  }

  const product = (st) => mul(PUZZLES[st.puzzle].a, st.s);
  const result = (st) => (same(product(st), target(PUZZLES[st.puzzle])) ? "win" : null);

  return { PUZZLES, turn, turnBy, mul, rows, target, same, start, toggle, product, result };
})();
