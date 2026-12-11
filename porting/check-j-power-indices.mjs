#!/usr/bin/env node
"use strict";

/*
 * Logic test for j-power-indices/j-power-indices-core.js.
 *
 *   node porting/check-j-power-indices.mjs
 *
 * 1. The six voting bodies of the applet's page parameters and the applet's
 *    data-file parser (PowerIndicesDataFile).
 * 2. The applet's own method, transcribed a second time as literally as the
 *    bytecode allows (JIntPoly / JIndexedJIntPoly), against the core over
 *    every system of 1..5 players with weights 0..4, every player and every
 *    quota.
 * 3. Plain counting of coalitions and of orders against both indices over
 *    every system of 1..5 players with weights 0..3, every quota: the true
 *    Banzhaf critical counts and the true Shapley-Shubik pivotal counts.
 * 4. Known values for the UN Security Council, and the shares of every data
 *    set adding up to 100% (Shapley-Shubik pivotal counts add up to n!).
 * 5. The applet's messages and the position moves.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("j-power-indices/j-power-indices-core.js", "JPowerIndicesCore");

/* -------------------------------------------------------- 1. the data sets */

{
  equal("the six voting bodies of the page parameters", C.SAMPLES.map((s) => s.name), [
    "Electoral College (1990)",
    "Electoral College (2000)",
    "European Union (1995)",
    "European Union (2004)",
    "European Union (2007)",
    "Security Council",
  ]);
  const ec90 = C.start({ set: "Electoral College (1990)" });
  check("Electoral College (1990): 51 players, quota 270 of 538 votes", ec90.players.length === 51 && ec90.quota === 270 && C.total(ec90) === 538);
  check("Electoral College (2000): 51 players, quota 270 of 538 votes", C.start({ set: "Electoral College (2000)" }).players.length === 51 && C.total(C.start({ set: "Electoral College (2000)" })) === 538);
  check("European Union 1995: 15 members, quota 62 of 87", C.total(C.start({ set: "European Union (1995)" })) === 87 && C.start({ set: "European Union (1995)" }).quota === 62);
  check("European Union 2004: 25 members, quota 232 of 320", C.start({ set: "European Union (2004)" }).players.length === 25 && C.total(C.start({ set: "European Union (2004)" })) === 320);
  check("European Union 2007: 27 members, quota 255 of 345", C.start({ set: "European Union (2007)" }).players.length === 27 && C.total(C.start({ set: "European Union (2007)" })) === 345);
  const sc = C.start({ set: "Security Council" });
  check("Security Council: 5 permanent members with 7 votes, 10 with 1, quota 39 of 45", sc.quota === 39 && sc.players.filter((p) => p[1] === 7).length === 5 && sc.players.filter((p) => p[1] === 1).length === 10);

  equal("the parser reads name/value pairs", C.parseData("quota,5,A,2,B,3"), { quota: 5, players: [["A", 2], ["B", 3]] });
  equal("QUOTA is the quota too, and an empty file is one player P_1 of weight 0", [C.parseData("QUOTA,7").quota, C.parseData("").quota, C.parseData("").players], [7, 0, [["P_1", 0]]]);
  check("a custom table starts empty: P_1, weight 0, quota 0", (() => { const s = C.start({ set: C.CUSTOM }); return s.players.length === 1 && s.players[0][1] === 0 && s.quota === 0; })());
}

/* --------------------------------------------------------- 2. the applet's method */

{
  // JIntPoly: Coefs[0] = 1; for each power p, for s from length-p-1 down to 0,
  // if Coefs[s] != 0 then Coefs[s+p] += Coefs[s]; then sum s from max(0, q-w) to
  // q-1 (and below the array's length).
  function appletIntPoly(powers, skip, quota) {
    const own = powers[skip];
    let othersTotal = 0;
    for (let j = 0; j < powers.length; j++) if (j !== skip) othersTotal += powers[j];
    const coefs = new Array(othersTotal + 1).fill(0n);
    coefs[0] = 1n;
    for (let j = 0; j < powers.length; j++) {
      if (j === skip) continue;
      const p = powers[j];
      for (let s = coefs.length - p - 1; s >= 0; s--) {
        if (coefs[s] !== 0n) coefs[s + p] += coefs[s];
      }
    }
    const lo = Math.max(0, quota - own);
    let sum = 0n;
    for (let s = lo; s < quota && s < coefs.length; s++) sum += coefs[s];
    return { coefs, sum };
  }

  // JIndexedJIntPoly: the same with a row per coalition size; rows are
  // Powers.length+1 long, each row own+1 wide, and read from max(0, q-w) to q-1.
  function appletIndexedPoly(powers, skip, quota) {
    const own = powers[skip];
    const others = powers.filter((_, i) => i !== skip);
    const othersTotal = others.reduce((a, b) => a + b, 0);
    const rows = Array.from({ length: others.length + 1 }, () => new Array(othersTotal + 1).fill(0n));
    rows[0][0] = 1n;
    for (const p of others) {
      for (let k = rows.length - 1; k >= 0; k--) {
        for (let s = 0; s < rows[k].length - p; s++) {
          if (rows[k][s] !== 0n) rows[k + 1][s + p] += rows[k][s];
        }
      }
    }
    const lo = Math.max(0, quota - own);
    return rows.map((row) => {
      let sum = 0n;
      for (let s = lo; s < quota && s < row.length; s++) sum += row[s];
      return sum;
    });
  }

  let systems = 0, coefsOk = 0, indexOk = 0;
  const list = (n) => (n === 0 ? [[]] : list(n - 1).flatMap((l) => [0, 1, 2, 3, 4].map((v) => [...l, v])));
  for (let n = 1; n <= 5; n++) {
    for (const w of list(n)) {
      const sum = w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < n; i++) {
        for (let q = 1; q <= sum + 1; q++) {
          systems++;
          const lit = appletIntPoly(w, i, q);
          const mine = C.poly(w, i, q);
          if (mine.every((c, d) => c === lit.coefs[d]) && mine.length === Math.min(q, lit.coefs.length)) coefsOk++;
          const lit2 = appletIndexedPoly(w, i, q);
          const mine2 = C.indexedPoly(w, i, q);
          if (mine2.length === lit2.length && mine2.every((v, k) => v === lit2[k])) indexOk++;
        }
      }
    }
  }
  check(`JIntPoly's coefficients match the core on ${systems} systems`, coefsOk === systems);
  check(`JIndexedJIntPoly's sums match the core on ${systems} systems`, indexOk === systems);
}

/* --------------------------------------- 3. against plain counting of coalitions and orders */

{
  const factB = (k) => { let r = 1n; for (let i = 2; i <= k; i++) r *= BigInt(i); return r; };

  function bruteBanzhaf(weights, quota) {
    const n = weights.length, counts = new Array(n).fill(0n);
    for (let mask = 0; mask < 2 ** n; mask++) {
      let sum = 0;
      for (let i = 0; i < n; i++) if (mask & (1 << i)) sum += weights[i];
      if (sum < quota) continue;
      for (let i = 0; i < n; i++) if ((mask & (1 << i)) && sum - weights[i] < quota) counts[i]++;
    }
    return counts;
  }

  // Every order is fixed by the set S in front of i and the orders inside S and
  // after i: k! (n-1-k)!. Summing over S gives i's pivotal count.
  function bruteShapley(weights, quota) {
    const n = weights.length, counts = new Array(n).fill(0n);
    for (let mask = 0; mask < 2 ** n; mask++) {
      let sum = 0, k = 0;
      for (let i = 0; i < n; i++) if (mask & (1 << i)) { sum += weights[i]; k++; }
      for (let i = 0; i < n; i++) {
        if (mask & (1 << i)) continue;
        if (sum < quota && sum + weights[i] >= quota) counts[i] += factB(k) * factB(n - 1 - k);
      }
    }
    return counts;
  }

  let systems = 0, bOk = 0, sOk = 0;
  const list = (n) => (n === 0 ? [[]] : list(n - 1).flatMap((l) => [0, 1, 2, 3].map((v) => [...l, v])));
  for (let n = 1; n <= 5; n++) {
    for (const w of list(n)) {
      const sum = w.reduce((a, b) => a + b, 0);
      for (let q = 1; q <= sum + 1; q++) {
        systems++;
        const b = C.banzhaf(w, q).counts, bs = bruteBanzhaf(w, q);
        if (b.every((c, i) => c === bs[i])) bOk++;
        const s = C.shapley(w, q).counts, ss = bruteShapley(w, q);
        if (s.every((c, i) => c === ss[i])) sOk++;
      }
    }
  }
  check(`Banzhaf critical counts match plain coalition counting on ${systems} systems`, bOk === systems);
  check(`Shapley-Shubik pivotal counts match plain order counting on ${systems} systems`, sOk === systems);
}

/* --------------------------------------------------- 4. known values and totals */

{
  const sc = C.start({ set: "Security Council" });
  const w = sc.players.map((p) => p[1]);
  const b = C.banzhaf(w, sc.quota);
  const s = C.shapley(w, sc.quota);
  const f15 = C.fact(15);
  check("Security Council Banzhaf: a permanent member 848 swings, a non-permanent 84, 5080 in all", b.counts[0] === 848n && b.counts[5] === 84n && b.total === 5080n);
  check("Security Council Shapley-Shubik: a permanent member 421/2145", s.counts[0] * 2145n === 421n * f15);
  check("Security Council Shapley-Shubik: a non-permanent member 4/2145", s.counts[5] * 2145n === 4n * f15);

  let sums = 0, sharable = 0;
  for (const sample of C.SAMPLES) {
    for (const mode of C.MODES) {
      const r = C.compute({ ...C.start({ set: sample.name }), mode });
      sums++;
      const powerSum = r.powers.reduce((a, b2) => a + b2, 0);
      const countsSum = r.counts.reduce((a, b2) => a + b2, 0n);
      const ok = Math.abs(powerSum - 1) < 1e-12 && (mode === "SS" ? countsSum === C.fact(r.counts.length) : countsSum === r.total);
      if (ok) sharable++;
    }
  }
  check(`in every data set each index's shares add up to 1, and Shapley-Shubik's counts to n! (${sums})`, sharable === sums);

  const above = C.start({ quota: 100, players: [["A", 3], ["B", 2]] });
  const ab = C.compute(above);
  const as = C.compute({ ...above, mode: "SS" });
  check("a quota above the total weight: every count 0, and 0% instead of the applet's NaN", ab.ok && !ab.reached && ab.total === 0n && ab.powers.every((p) => p === 0) && as.counts.every((c) => c === 0n) && as.total === 2n);

  check("factorials are exact", C.fact(0) === 1n && C.fact(5) === 120n && C.fact(10) === 3628800n && C.fact(20) === 2432902008176640000n);
}

/* ---------------------------------------------------- 5. the applet's messages and moves */

{
  const bad = (s) => { const r = C.compute(s); return r.ok ? null : r.errors[0].message; };
  check("a quota below 1: the applet's quota warning", bad(C.start({ quota: 0, players: [["A", 1]] })) === "Quota must be a positive integer");
  check("an empty weight box: the applet's row message", bad(C.start({ quota: 1, players: [["A", 1], ["B", null]] })) === "weight at row 2 is empty");
  check("a fractional weight: the applet's row message", bad(C.start({ quota: 1, players: [["A", 2.5]] })) === "weight at row 1 is inacceptable");

  const sc = C.start({ set: "Security Council" });
  check("choosing a sample loads its quota", C.move(sc, { type: "set", name: "European Union (1995)" }).quota === 62);
  check("the index mode changes", C.move(sc, { type: "mode", mode: "SS" }).mode === "SS" && C.move(sc, { type: "mode", mode: "nonsense" }) === null);
  const w = C.move(sc, { type: "weight", index: 0, value: 9 });
  check("a weight change makes the table Custom", w.players[0][1] === 9 && w.set === C.CUSTOM);
  check("add appends a player and remove takes one away", C.move(sc, { type: "add" }).players.length === 16 && C.move(sc, { type: "remove", index: 0 }).players.length === 14);
  check("an out-of-range row is refused", C.move(sc, { type: "remove", index: 99 }) === null && C.move(sc, { type: "weight", index: 99, value: 1 }) === null);
  const full = C.start({ players: Array.from({ length: C.MAX_PLAYERS }, (_, i) => [`P${i}`, 1]) });
  check(`no more than ${C.MAX_PLAYERS} players fit`, C.move(full, { type: "add" }) === null);
}

done("j-power-indices");
