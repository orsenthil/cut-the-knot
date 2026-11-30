"use strict";

/*
 * Lattice Secret Message: an original demo for the Lattice Cryptography path.
 *
 * One lattice, two bases. The private basis G is short and nearly square;
 * the public basis P = G*U (U a whole-number matrix with determinant 1) makes
 * exactly the same dots but its arrows are long and skinny.
 *
 * A message is a list of lattice dots, each sent with a small random nudge
 * (the noise), as in the GGH scheme and, in spirit, Learning With Errors.
 * To read a nudged point c you round it to a dot. Babai's rounding with a
 * basis B writes c = B*t, rounds t to whole numbers and returns B*round(t).
 * The points that round to one dot fill a parallelogram cell of B centred on
 * it. With G that cell is fat, so any nudge shorter than half its smallest
 * height is undone. With P the cell is a thin sliver and rounding usually
 * lands on a wrong dot. In 2D you can see the nearest dot anyway; in 500
 * dimensions you cannot, and that is the lock.
 *
 * Every random choice comes from a seed, so a saved position is replayable.
 * This file defines one global, LatticeSecretCore. The position is plain data.
 */
const LatticeSecretCore = (() => {
  // A basis is a list of two arrows (rows). Private: g1 = (5, 1), g2 = (-1, 4), area 21.
  const G = [[5, 1], [-1, 4]];
  // Public: p1 = 3*g1 + 4*g2 = (11, 19), p2 = 5*g1 + 7*g2 = (18, 33). det U = 3*7 - 4*5 = 1.
  const U = [[3, 4], [5, 7]];
  const P = U.map((r) => [r[0] * G[0][0] + r[1] * G[1][0], r[0] * G[0][1] + r[1] * G[1][1]]);
  const BASES = { good: G, bad: P };
  const COUNT = 6, VIEW = 15;

  const det = (B) => B[0][0] * B[1][1] - B[0][1] * B[1][0];
  const len = (v) => Math.hypot(v[0], v[1]);
  const combo = (B, t) => [t[0] * B[0][0] + t[1] * B[1][0], t[0] * B[0][1] + t[1] * B[1][1]];

  /** Coordinates t with c = t[0]*B[0] + t[1]*B[1] (Cramer's rule). */
  function coords(B, c) {
    const d = det(B);
    return [(c[0] * B[1][1] - c[1] * B[1][0]) / d, (B[0][0] * c[1] - B[0][1] * c[0]) / d];
  }

  /** Babai's rounding: the dot whose cell (for basis B) holds c. */
  function babai(B, c) {
    const t = coords(B, c).map(Math.round);
    return combo(B, t);
  }

  /** The true nearest dot, by searching around the good basis's rounding. */
  function nearest(c) {
    const t0 = coords(G, c).map(Math.round);
    let best = null, bd = Infinity;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const p = combo(G, [t0[0] + i, t0[1] + j]), d = len([p[0] - c[0], p[1] - c[1]]);
      if (d < bd - 1e-12) { bd = d; best = p; }
    }
    return best;
  }

  /** The cell of basis B around dot v: the four corners of v + B*[-1/2, 1/2]^2. */
  const cell = (B, v) => [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map((t) => { const p = combo(B, t); return [v[0] + p[0], v[1] + p[1]]; });

  /** Half the smallest height of B's parallelogram: nudges shorter than this are always undone. */
  const safeRadius = (B) => Math.min(Math.abs(det(B)) / len(B[0]), Math.abs(det(B)) / len(B[1])) / 2;

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  /** COUNT dots inside the view, each with a nudge of length at most noise. */
  function message(seed, noise) {
    const r = rng(seed), out = [];
    while (out.length < COUNT) {
      const v = combo(G, [Math.floor(r() * 9) - 4, Math.floor(r() * 9) - 4]);
      if (Math.abs(v[0]) > VIEW - 4 || Math.abs(v[1]) > VIEW - 4 || out.some((o) => o.v[0] === v[0] && o.v[1] === v[1])) { r(); r(); continue; }
      const ang = r() * 2 * Math.PI, rad = noise * Math.sqrt(r());
      out.push({ v, c: [v[0] + rad * Math.cos(ang), v[1] + rad * Math.sin(ang)] });
    }
    return out;
  }

  const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) < 1e-9;

  /** How many of the message's points basis `which` reads back right. */
  const score = (msg, which) => msg.filter((m) => same(babai(BASES[which], m.c), m.v)).length;

  const clampNoise = (x) => Math.min(3, Math.max(0, Math.round(Number(x) * 2) / 2 || 0));

  function start(options = {}) {
    return {
      seed: Number.isInteger(options.seed) ? options.seed : 1,
      noise: options.noise === undefined ? 1.5 : clampNoise(options.noise),
      basis: options.basis === "bad" ? "bad" : "good",
      pick: Number.isInteger(options.pick) && options.pick >= 0 && options.pick < COUNT ? options.pick : 0,
    };
  }

  return { G, U, P, BASES, COUNT, VIEW, det, len, combo, coords, babai, nearest, cell, safeRadius, message, same, score, clampNoise, start };
})();
