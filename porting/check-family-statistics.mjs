#!/usr/bin/env node
"use strict";

/*
 * Logic test for family-statistics/family-statistics-core.js.
 *
 *   node porting/check-family-statistics.mjs
 *
 * Sections: (1) the start position, the buttons and the draws at every
 * boundary; (2) the core against a second, literal transcription of the
 * applet's collector on the same random stream; (3) the page's claims, over
 * every family of up to 20 children; (4) the long-run figures the maths
 * section quotes, and the two cases where the equality fails; (5) the
 * rounding of the printed averages.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("family-statistics/family-statistics-core.js", "FamilyStatisticsCore");

const near = (a, b, tol = 1e-12) => Math.abs(a - b) <= tol;

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("rows hold 0 to n boys", s.rows.map((r) => r.length), [1, 2, 3, 4, 5, 6]);
  equal("start is empty", C.totals(s).families, 0);
  equal("start averages are zero", Object.values(C.averages(s)), [0, 0, 0, 0, 0]);
  equal("start last family", s.last, { b: 0, g: 0 });
  check("a new experiment is not over", C.result(s) === null);
  equal("the applet's buttons", C.BATCHES, [1, 10, 100, 1000, 10000]);
  check("other counts are refused", [0, 2, -1, 5000, 1.5].every((n) => C.run(s, n) === null));

  const before = JSON.stringify(s);
  const t = C.run(s, 100, rng(7));
  check("run does not change what it is given", JSON.stringify(s) === before);
  equal("run adds exactly that many", C.totals(t).families, 100);
  check("not done at 100", C.result(t) === null);
  let u = t;
  for (let i = 0; i < 9; i++) u = C.run(u, 100, rng(8 + i));
  equal("done at 1000", [C.totals(u).families, C.result(u)], [1000, "done"]);

  // Both sides of every boundary of the size table.
  let ok = true;
  C.SIZE_CUM.forEach((c, k) => {
    const u0 = c / 76.9;
    if (C.sizeFor(u0 - 1e-9) !== k) ok = false;
    if (k < 5 && C.sizeFor(u0 + 1e-9) !== k + 1) ok = false;
  });
  check("each size boundary", ok);
  equal("lowest and highest draw", [C.sizeFor(0), C.sizeFor(1 - 2 ** -53)], [0, 5]);
  equal("boy or girl", [C.isBoy(0), C.isBoy(0.5 - 1e-12), C.isBoy(0.5), C.isBoy(1 - 2 ** -53)],
    [false, false, true, true]);
}

/* ----------------------------- 2. the same answers as the applet's own method */

class Bins {
  constructor(n) { this.N = new Array(n).fill(0); }
  add(i) {
    if (i > this.N.length - 1) i = this.N.length - 1;
    else if (i < 0) i = 0;
    this.N[i] += 1;
  }
  total() { return this.N.reduce((a, v) => a + v, 0); }
  totalTotal() {
    let s = 0;
    for (let i = 1; i < this.N.length; i++) s += this.N[i] * i;
    return s;
  }
}
class Collector {
  constructor(random) {
    this.random = random;
    this.NBSisters = 0; this.NGSisters = 0; this.NTrials = 0;
    this.Nums = [25, 51, 66, 73, 75.5, 76.9];
    this.NSize = new Bins(6); this.NBoys = new Bins(6); this.NGirls = new Bins(6);
    this.FamilyLayout = [];
    for (let i = 0; i < 6; i++) this.FamilyLayout.push(new Bins(i + 1));
    this.LastFamily = { B: 0, G: 0 };
  }
  makeTrial() {
    const x = this.random() * this.Nums[this.Nums.length - 1];
    let n;
    if (!(x > this.Nums[0])) n = 0;
    else if (!(x > this.Nums[1])) n = 1;
    else if (!(x > this.Nums[2])) n = 2;
    else if (!(x > this.Nums[3])) n = 3;
    else if (!(x > this.Nums[4])) n = 4;
    else if (!(x > this.Nums[5])) n = 5;
    else n = 6;
    this.LastFamily.B = 0; this.LastFamily.G = 0;
    for (let i = 0; i < n; i++) {
      const boy = Math.floor(this.random() * 2) === 1;
      if (boy) this.LastFamily.B += 1; else this.LastFamily.G += 1;
    }
    this.NTrials += 1;
    const { B, G } = this.LastFamily;
    this.NBoys.add(B); this.NGirls.add(G); this.NSize.add(n);
    this.NBSisters += B * G;
    this.NGSisters += G * (G - 1);
    this.FamilyLayout[n].add(B);
  }
}

{
  let same = true;
  for (let seed = 1; seed <= 60; seed++) {
    const old = new Collector(rng(seed));
    const mine = rng(seed), pick = rng(seed + 1000);
    let s = C.start();
    for (let press = 0; press < 12; press++) {
      const count = C.BATCHES[Math.floor(pick() * (seed <= 5 ? 5 : 4))];
      for (let i = 0; i < count; i++) old.makeTrial();
      s = C.run(s, count, mine);
      const t = C.totals(s), a = C.averages(s);
      const boys = old.NBoys.totalTotal(), girls = old.NGirls.totalTotal();
      const want = [old.NTrials, boys + girls, boys, girls, old.NBSisters, old.NGSisters,
        old.NSize.N, old.FamilyLayout.map((b) => b.N), old.LastFamily.B, old.LastFamily.G,
        (boys + girls) / old.NTrials, boys / old.NTrials, girls / old.NTrials,
        boys === 0 ? 0 : old.NBSisters / boys, girls === 0 ? 0 : old.NGSisters / girls];
      const got = [t.families, t.children, t.boys, t.girls, t.boySisters, t.girlSisters,
        t.sizes, s.rows, s.last.b, s.last.g,
        a.children, a.boys, a.girls, a.sistersPerBoy, a.sistersPerGirl];
      if (JSON.stringify(want) !== JSON.stringify(got)) same = false;
    }
    if (old.NSize.total() !== old.NTrials) same = false;
  }
  check("table, totals and averages match the applet over 60 streams", same);
}

/* ------------------------------------------------------ 3. the page's claims */

/** Every family of n children in birth order; 1 bits are girls. */
function sistersOf(n) {
  let boys = 0, girls = 0, boySis = 0, girlSis = 0;
  for (let m = 0; m < 2 ** n; m++) {
    const kids = Array.from({ length: n }, (_, i) => (m >> i) & 1);
    kids.forEach((k, i) => {
      const sis = kids.filter((x, j) => j !== i && x === 1).length;
      if (k) { girls++; girlSis += sis; } else { boys++; boySis += sis; }
    });
  }
  return { boys, girls, boySis, girlSis };
}

{
  let totalsOk = true, perFamily = true, perChild = true;
  for (let n = 1; n <= 20; n++) {
    const r = sistersOf(n);
    const claim = n * (n - 1) * 2 ** (n - 2);
    if (r.boySis !== claim || r.girlSis !== claim) totalsOk = false;
    if (!near(r.boySis / 2 ** n, (n * (n - 1)) / 4)) perFamily = false;
    if (!near(r.boySis / r.boys, (n - 1) / 2) || !near(r.girlSis / r.girls, (n - 1) / 2)) perChild = false;
  }
  check("n(n-1)2^(n-2) sisters to boys and to girls, n up to 20", totalsOk);
  check("n(n-1)/4 per family for both", perFamily);
  check("(n-1)/2 sisters per boy and per girl", perChild);
  equal("two children: 2 and 2", [sistersOf(2).boySis, sistersOf(2).girlSis], [2, 2]);
  equal("three children: 12 and 12", [sistersOf(3).boySis, sistersOf(3).girlSis], [12, 12]);

  // The rows of the page's three-child table: [combinations, boys' sisters, girls' sisters].
  const rows = [0, 1, 2, 3].map((g) => {
    let combos = 0;
    for (let m = 0; m < 8; m++) if ([0, 1, 2].filter((i) => (m >> i) & 1).length === g) combos++;
    return [combos, combos * g * (3 - g), combos * g * (g - 1)];
  });
  equal("the three-child table", rows, [[1, 0, 0], [3, 6, 0], [3, 6, 6], [1, 0, 6]]);

  // The binomial sums B_n and G_n.
  let sums = true;
  for (let n = 0; n <= 30; n++) {
    let choose = 1, b = 0, g = 0;
    for (let s = 0; s <= n; s++) {
      b += choose * s * (n - s);
      g += choose * s * (s - 1);
      choose = (choose * (n - s)) / (s + 1);
    }
    if (!near(b / 2 ** n, (n * (n - 1)) / 4, 1e-9) || !near(g / 2 ** n, (n * (n - 1)) / 4, 1e-9)) sums = false;
  }
  check("both binomial sums equal n(n-1)/4", sums);
}

/* ---------------------------- 4. the long run, and where the equality fails */

{
  // The size weights in tenths: 250, 260, 150, 70, 25, 14 out of 769.
  const w = C.SIZE_CUM.map((c, i) => Math.round((c - (i ? C.SIZE_CUM[i - 1] : 0)) * 10));
  equal("size weights", w, [250, 260, 150, 70, 25, 14]);
  const kids = w.reduce((a, v, n) => a + v * n, 0);
  const pairs = w.reduce((a, v, n) => a + v * n * (n - 1), 0);
  equal("expected children and ordered sibling pairs, times 769", [kids, pairs], [940, 1300]);
  check("long-run sisters per child is 65/94", near(pairs / (2 * kids), 65 / 94));

  let s = C.start();
  const r = rng(2026);
  for (let i = 0; i < 100; i++) s = C.run(s, 10000, r);
  const a = C.averages(s);
  check("a million families: children", near(a.children, 940 / 769, 0.005), String(a.children));
  check("a million families: sisters per boy", near(a.sistersPerBoy, 65 / 94, 0.005), String(a.sistersPerBoy));
  check("a million families: sisters per girl", near(a.sistersPerGirl, 65 / 94, 0.005), String(a.sistersPerGirl));
  const shares = C.totals(s).sizes.map((v) => v / 1e6);
  check("a million families: sizes", shares.every((v, n) => near(v, w[n] / 769, 0.002)), String(shares));

  // The same chance p of a girl at every birth, not 1/2: still equal.
  let equalForAll = true;
  for (const p of [0.1, 0.3, 0.49, 0.9]) {
    for (let n = 2; n <= 8; n++) {
      let boys = 0, girls = 0, bs = 0, gs = 0;
      for (let m = 0; m < 2 ** n; m++) {
        let g = 0;
        for (let i = 0; i < n; i++) g += (m >> i) & 1;
        const pr = p ** g * (1 - p) ** (n - g);
        boys += pr * (n - g); girls += pr * g;
        bs += pr * g * (n - g); gs += pr * g * (g - 1);
      }
      if (!near(bs / boys, (n - 1) * p, 1e-9) || !near(gs / girls, (n - 1) * p, 1e-9)) equalForAll = false;
    }
  }
  check("any one chance of a girl gives (n-1)p to both", equalForAll);

  // Parents who stop at the first boy: k girls then a boy, chance 2^-(k+1).
  let boys = 0, girls = 0, bs = 0, gs = 0;
  for (let k = 0; k < 80; k++) {
    const pr = 2 ** -(k + 1);
    boys += pr; girls += pr * k; bs += pr * k; gs += pr * k * (k - 1);
  }
  check("stop at first boy: a boy has 1 sister", near(bs / boys, 1, 1e-9));
  check("stop at first boy: a girl has 2", near(gs / girls, 2, 1e-9));
}

/* ---------------------------------------------------------- 5. the printing */

{
  // Exact half-to-even on the double's own value, with whole numbers.
  function exact(x) {
    const view = new DataView(new ArrayBuffer(8));
    view.setFloat64(0, x);
    const bits = view.getBigUint64(0);
    const e = Number((bits >> 52n) & 0x7ffn);
    let m = bits & 0xfffffffffffffn;
    if (e) m |= 1n << 52n;
    const shift = BigInt(1075 - (e || 1));
    const num = m * 1000n, den = 1n << shift;
    let q = num / den;
    const twice = (num - q * den) * 2n;
    if (twice > den || (twice === den && q % 2n === 1n)) q++;
    return `${q / 1000n}.${String(q % 1000n).padStart(3, "0")}`;
  }
  let ok = true;
  for (let b = 1; b <= 640; b++) {
    for (let a = 0; a <= 5 * b; a++) if (C.format3(a / b) !== exact(a / b)) ok = false;
  }
  check("three decimals, halves to even, for every ratio up to 640ths", ok);
  equal("an exact half goes to even", [C.format3(0.0625), C.format3(0.1875), C.format3(0)], ["0.062", "0.188", "0.000"]);
}

done("family-statistics");
