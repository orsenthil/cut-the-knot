#!/usr/bin/env node
"use strict";

/*
 * Logic test for ring-necklace/ring-necklace-core.js.
 *
 *   node porting/check-ring-necklace.mjs
 *
 * 1. mul is the ring Z[x]/(x^n + 1): it matches a second transcription
 *    (multiply as polynomials, then replace x^n by -1) on random inputs, is
 *    commutative and associative, and x^n acts as -1, so x^(2n) is 1.
 * 2. a * s is the sum of the turned copies listed by rows().
 * 3. Every puzzle has exactly one secret with beads in {-1, 0, 1}, found by
 *    trying all 3^n (81 or 6561), and that secret is the stored one.
 * 4. toggle cycles 0, 1, -1; the start is not a win; the stored secret is.
 * 5. Multiplying by x is a rotation of the n-dimensional lattice: it keeps
 *    the length (sum of squares) of every vector.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("ring-necklace/ring-necklace-core.js", "RingNecklaceCore");

function mulByReduction(a, s) {
  const n = a.length, full = new Array(2 * n).fill(0);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) full[i + j] += a[i] * s[j];
  for (let k = 2 * n - 1; k >= n; k--) { full[k - n] -= full[k]; full[k] = 0; } // x^n = -1
  return full.slice(0, n);
}

let seed = 9;
const rnd = (m) => ((seed = (seed * 1103515245 + 12345) >>> 0) % (2 * m + 1)) - m;
const vec = (n, m = 5) => Array.from({ length: n }, () => rnd(m));

{
  let agree = true, comm = true, assoc = true;
  for (const n of [2, 4, 8, 16]) for (let k = 0; k < 50; k++) {
    const a = vec(n), b = vec(n), c = vec(n);
    if (!C.same(C.mul(a, b), mulByReduction(a, b))) agree = false;
    if (!C.same(C.mul(a, b), C.mul(b, a))) comm = false;
    if (!C.same(C.mul(C.mul(a, b), c), C.mul(a, C.mul(b, c)))) assoc = false;
  }
  check("mul matches polynomial product with x^n replaced by -1 (n = 2..16)", agree);
  check("mul is commutative", comm);
  check("mul is associative", assoc);
  const a = [1, 2, 3, 4, 5, 6, 7, 8];
  check("x^n * a = -a and x^(2n) * a = a", C.same(C.turnBy(a, 8), a.map((v) => -v)) && C.same(C.turnBy(a, 16), a));
  const x = [0, 1, 0, 0, 0, 0, 0, 0];
  check("turn is the same as multiplying by x", C.same(C.turn(a), C.mul(a, x)));
}
{
  let ok = true;
  for (let k = 0; k < 200; k++) {
    const n = [4, 8][k % 2], a = vec(n), s = Array.from({ length: n }, () => rnd(1));
    const sum = new Array(n).fill(0);
    for (const r of C.rows(a, s)) r.row.forEach((v, i) => { sum[i] += v; });
    if (!C.same(sum, C.mul(a, s))) ok = false;
  }
  check("a * s is the sum of the turned copies rows() lists", ok);
}
{
  const tern = (n) => { const out = []; const go = (p) => { if (p.length === n) { out.push(p.slice()); return; } for (const v of [0, 1, -1]) { p.push(v); go(p); p.pop(); } }; go([]); return out; };
  const counts = C.PUZZLES.map((p) => { const t = C.target(p); const sols = tern(p.a.length).filter((q) => C.same(C.mul(p.a, q), t)); return sols.length === 1 && C.same(sols[0], p.s) ? 1 : sols.length; });
  equal("each puzzle has exactly one secret in {-1,0,1}^n, the stored one", counts.join(" "), C.PUZZLES.map(() => 1).join(" "));
}
{
  let st = C.start({ puzzle: 0 });
  check("the start is not a win", C.PUZZLES.every((p, n) => C.result(C.start({ puzzle: n })) === null));
  st = C.toggle(st, 1);
  equal("toggle: 0 -> 1, and puzzle 1 (x * a) is then won", `${st.s[1]} ${C.result(st)}`, "1 win");
  st = C.toggle(C.toggle(st, 1), 1);
  equal("toggle cycles 1 -> -1 -> 0", st.s[1], 0);
  check("a bad bead is refused; the stored secret wins every puzzle", C.toggle(st, 9) === null && C.PUZZLES.every((p, n) => C.result(C.start({ puzzle: n, s: p.s })) === "win"));
}
{
  let ok = true;
  for (let k = 0; k < 100; k++) { const a = vec(8); const L = (v) => v.reduce((t, x) => t + x * x, 0); if (L(C.turn(a)) !== L(a)) ok = false; }
  check("turning keeps the length: it is a symmetry of the lattice", ok);
}
done("ring-necklace");
