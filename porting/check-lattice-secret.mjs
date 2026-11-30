#!/usr/bin/env node
"use strict";

/*
 * Logic test for lattice-secret/lattice-secret-core.js.
 *
 *   node porting/check-lattice-secret.mjs
 *
 * 1. The two bases make the same lattice: U has determinant 1, so P = U*G
 *    and G = U^-1 * P both have whole entries; the areas agree (21).
 * 2. Babai's rounding always returns a dot of the lattice, for both bases.
 * 3. The safe radius is right: with the private basis every nudge shorter
 *    than it (a fine grid of nudges, at every dot of a message) is undone,
 *    and just past it some nudge is not. The public basis's safe radius is
 *    far smaller.
 * 4. The page's default noise (1.5) is below the private safe radius, so
 *    the private basis reads every message right; the public basis reads
 *    well under half right on average (over 500 messages).
 * 5. Under the safe radius Babai with G agrees with the true nearest dot.
 * 6. Messages are replayable from their seed and stay inside the view.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("lattice-secret/lattice-secret-core.js", "LatticeSecretCore");
const { G, P, U } = C;

{
  const dU = U[0][0] * U[1][1] - U[0][1] * U[1][0];
  equal("det U", dU, 1);
  const inv = [[U[1][1], -U[0][1]], [-U[1][0], U[0][0]]];
  const back = inv.map((r) => [r[0] * P[0][0] + r[1] * P[1][0], r[0] * P[0][1] + r[1] * P[1][1]]);
  check("the private arrows are whole combinations of the public ones", JSON.stringify(back) === JSON.stringify(G));
  equal("both parallelograms have area 21", `${Math.abs(C.det(G))} ${Math.abs(C.det(P))}`, "21 21");
}

const isDot = (p) => C.coords(G, p).every((x) => Math.abs(x - Math.round(x)) < 1e-9);
{
  let ok = true, s = 3;
  const r = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296) * 30 - 15;
  for (let k = 0; k < 5000; k++) { const c = [r(), r()]; if (!isDot(C.babai(G, c)) || !isDot(C.babai(P, c))) ok = false; }
  check("Babai's rounding lands on a lattice dot for both bases (5000 points)", ok);
}

const rg = C.safeRadius(G), rp = C.safeRadius(P);
console.log(`    safe radius: private ${rg.toFixed(3)}, public ${rp.toFixed(3)}`);
function worst(B, rad) {
  // every nudge on a grid in the disc of radius rad, around the origin (cells are translates)
  let fails = 0;
  for (let i = -60; i <= 60; i++) for (let j = -60; j <= 60; j++) {
    const e = [(i / 60) * rad, (j / 60) * rad];
    if (Math.hypot(e[0], e[1]) > rad) continue;
    const p = C.babai(B, e);
    if (Math.abs(p[0]) > 1e-9 || Math.abs(p[1]) > 1e-9) fails++;
  }
  return fails;
}
equal("private basis: every nudge shorter than its safe radius is undone (fails)", worst(G, rg * 0.999), 0);
check("private basis: just past the safe radius, some nudge is not", worst(G, rg * 1.05) > 0);
check("the public safe radius is under a sixth of the private one", rp < rg / 6);
check("the page's default noise 1.5 is inside the private safe radius", C.start().noise < rg);

{
  let good = 0, bad = 0, n = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const m = C.message(seed, 1.5);
    good += C.score(m, "good"); bad += C.score(m, "bad"); n += m.length;
  }
  console.log(`    at noise 1.5: private reads ${good}/${n}, public ${bad}/${n}`);
  equal("at noise 1.5 the private basis reads every point right", good, n);
  check("at noise 1.5 the public basis reads under half right", bad < n / 2);
}
{
  let ok = true;
  for (let seed = 1; seed <= 300; seed++) for (const m of C.message(seed, 2)) if (!C.same(C.nearest(m.c), C.babai(G, m.c))) ok = false;
  check("below the safe radius, rounding with G gives the true nearest dot", ok);
}
{
  const a = C.message(42, 2.5), b = C.message(42, 2.5);
  check("a message is replayable from its seed", JSON.stringify(a) === JSON.stringify(b) && a.length === C.COUNT);
  let inside = true;
  for (let seed = 1; seed <= 300; seed++) for (const m of C.message(seed, 3)) if (m.c.some((x) => Math.abs(x) > C.VIEW)) inside = false;
  check("every sent point fits inside the view", inside);
  check("noise is clamped to 0..3 in half steps", C.clampNoise(7) === 3 && C.clampNoise(-1) === 0 && C.clampNoise(1.3) === 1.5);
}
done("lattice-secret");
