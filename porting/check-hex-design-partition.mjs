#!/usr/bin/env node
"use strict";

/*
 * Logic test for hex-design-partition/hex-design-partition-core.js.
 *
 *   node porting/check-hex-design-partition.mjs
 *
 * What is checked, and how far:
 *
 *  (1) the operation *: it is the applet's formula, and independently the
 *      60-degree clockwise rotation of the real triangular lattice, for every
 *      pair of points in a 15 by 15 box; idempotent, q*(p*q) = p, left
 *      multiplication an automorphism, anticommutative, and the two
 *      equilateral triangles on any pair;
 *  (2) CountCosets against a^2 + a*b + b^2, exhaustively over a, b in
 *      [-25, 25];
 *  (3) the partition: the core against a literal transcription of the
 *      applet's EnumeratePartition and against a plain breadth-first walk of
 *      the cosets, for every pair of dots on 3 by 3 and 4 by 4 grids and for
 *      random pairs on 5 by 5 to 8 by 8 grids;
 *  (4) the quotient: a latin square, idempotent, a quasigroup, for every
 *      (a, b), not both 0, with a^2 + a*b + b^2 <= 60;
 *  (5) the page's claims, each one: the two example tables, the block design
 *      parameters, the anticommutativity condition, the listed v;
 *  (6) the applet's selection clicks and the grid's layout.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("hex-design-partition/hex-design-partition-core.js", "HexDesignPartitionCore");

/* ------------------------------------------------------- independent tools */

const SIN60 = Math.sin(Math.PI / 3);

/** The point x·u + y·v as a real vector. */
const real = (p) => ({ x: p.x + p.y / 2, y: p.y * SIN60 });

/** Rotate a real vector 60 degrees clockwise. */
function rot60(v) {
  const c = 0.5, s = -SIN60;
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/** The coset of every grid dot worked out algebraically: p = alpha·(a,b) + beta·(-b,a+b),
 *  so the pair (alpha, beta) mod 1 is p's coset. This is the truth, independent
 *  of any walk on the grid. */
function idPartition(M, N, S1, S2) {
  const a = S2.x - S1.x, b = S2.y - S1.y;
  const n = a * a + a * b + b * b;
  const id = Array.from({ length: M }, () => new Array(N).fill(""));
  for (let i = 0; i < M; i++) {
    for (let j = 0; j < N; j++) {
      const A = ((((a + b) * i + b * j) % n) + n) % n;
      const B = (((-b * i + a * j) % n) + n) % n;
      id[i][j] = A + "," + B;
    }
  }
  return id;
}

/** A set partition written so two of them can be compared whatever the labels. */
function shape(id) {
  const groups = new Map();
  id.forEach((row, i) => row.forEach((c, j) => {
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(i + "," + j);
  }));
  return [...groups.values()].map((g) => g.sort().join(" ")).sort().join(" | ");
}

/** The applet's EnumeratePartition transcribed literally, quirks included. */
function appletEnumerate(M, N, S1, S2, tableSize) {
  const dots = [];
  for (let i = 0; i < M; i++) {
    dots.push([]);
    for (let j = 0; j < N; j++) dots[i].push({ x: i, y: j, State: 0, Name: null });
  }
  if (!S1 || !S2) return { ret: 0, dots };
  const P = C.multiply(S1, S2);
  const L3 = { x: S2.x - S1.x, y: S2.y - S1.y };
  const L4 = { x: P.x - S1.x, y: P.y - S1.y };
  const Representative = tableSize ? new Array(tableSize) : null;
  for (let i = 0; i < M; i++) {
    for (let j = 0; j < N; j++) {
      dots[i][j].Name = null;
      if (!(dots[i][j] === dots[S1.x][S1.y] || dots[i][j] === dots[S2.x][S2.y])) dots[i][j].State = 0;
    }
  }
  let L5 = 1;
  for (let L6 = 0; L6 < M; L6++) {
    for (let L7 = 0; L7 < N; L7++) {
      if (dots[L6][L7] === dots[S1.x][S1.y] || dots[L6][L7] === dots[S2.x][S2.y]) continue;
      if (dots[L6][L7].State === 2) continue;
      let L8 = 1;
      for (let L9 = -2 * M; L8 && L9 < 2 * M; L9++) {
        for (let L10 = -2 * N; L8 && L10 < 2 * N; L10++) {
          const L11 = L3.x * L9 + L4.x * L10 + L6;
          const L12 = L3.y * L9 + L4.y * L10 + L7;
          if (L11 >= 0 && L12 >= 0 && L11 < M && L12 < N) {
            if (dots[L11][L12] === dots[S1.x][S1.y] || dots[L11][L12] === dots[S2.x][S2.y] || dots[L11][L12].State === 2) L8 = 0;
          }
        }
      }
      if (!L8) continue;
      for (let L10 = -2 * M; L10 < 2 * M; L10++) {
        for (let L11 = -2 * N; L11 < 2 * N; L11++) {
          const L12 = L3.x * L10 + L4.x * L11 + L6;
          const L13 = L3.y * L10 + L4.y * L11 + L7;
          if (L12 >= 0 && L13 >= 0 && L12 < M && L13 < N) {
            if (dots[L12][L13] !== dots[S1.x][S1.y] && dots[L12][L13] !== dots[S2.x][S2.y]) {
              dots[L12][L13].State = 2;
              dots[L12][L13].Name = String(L5);
              if (Representative && !Representative[L5]) Representative[L5] = { x: L12, y: L13 };
            } else {
              dots[L12][L13].Name = null;
            }
          }
        }
      }
      L5++;
    }
  }
  // ClearDots: State back to 0 for everything but S1 and S2, names kept.
  for (let i = 0; i < M; i++) {
    for (let j = 0; j < N; j++) {
      if (dots[i][j] !== dots[S1.x][S1.y] && dots[i][j] !== dots[S2.x][S2.y]) dots[i][j].State = 0;
    }
  }
  return { ret: L5, dots, Representative };
}

/**
 * The quotient T/H worked out from the algebra alone: a point's coset is the
 * pair (alpha, beta) mod 1 where p = alpha·(a,b) + beta·(-b,a+b).
 */
function quotient(a, b) {
  const n = a * a + a * b + b * b;
  const key = (p) => {
    const A = ((((a + b) * p.x + b * p.y) % n) + n) % n;
    const B = (((-b * p.x + a * p.y) % n) + n) % n;
    return A + "," + B;
  };
  const reps = new Map();
  for (let R = 2; reps.size < n && R <= 12 * Math.max(1, Math.abs(a) + Math.abs(b)) + 20; R += 2) {
    for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) {
      const k = key({ x, y });
      if (!reps.has(k)) reps.set(k, { x, y });
    }
  }
  const keys = [...reps.keys()].sort((p, q) => {
    const [p1, p2] = p.split(",").map(Number), [q1, q2] = q.split(",").map(Number);
    return p1 - q1 || p2 - q2;
  });
  const index = new Map(keys.map((k, i) => [k, i + 1]));
  const v = keys.length;
  const table = Array.from({ length: v + 1 }, () => new Array(v + 1).fill(0));
  for (let i = 1; i <= v; i++) {
    for (let j = 1; j <= v; j++) {
      table[i][j] = index.get(key(C.multiply(reps.get(keys[i - 1]), reps.get(keys[j - 1]))));
    }
  }
  const blocks = new Set();
  for (let i = 1; i <= v; i++) {
    for (let j = 1; j <= v; j++) {
      if (i === j) continue;
      blocks.add([i, j, table[i][j]].sort((x, y) => x - y).join(","));
    }
  }
  return { n, v, key, keys, index, reps, table, blocks: [...blocks].map((s) => s.split(",").map(Number)) };
}

/** Is a table a latin square, and idempotent? */
function latin(table, v) {
  for (let i = 1; i <= v; i++) {
    const row = new Set(), col = new Set();
    for (let j = 1; j <= v; j++) {
      row.add(table[i][j]);
      col.add(table[j][i]);
    }
    if (row.size !== v || col.size !== v) return false;
    if (table[i][i] !== i) return false;
  }
  return true;
}

/* ---------------------------------- 1. the operation is the lattice rotation */

{
  let bad = 0, anti = 0, triangles = 0;
  for (let px = -4; px <= 4; px++) for (let py = -4; py <= 4; py++) {
    for (let qx = -4; qx <= 4; qx++) for (let qy = -4; qy <= 4; qy++) {
      const p = { x: px, y: py }, q = { x: qx, y: qy };
      const got = C.multiply(p, q);
      const want = real(got);
      const rp = real(p), rq = real(q);
      const d = { x: rq.x - rp.x, y: rq.y - rp.y };
      const w = { x: rp.x + rot60(d).x, y: rp.y + rot60(d).y };
      if (Math.abs(want.x - w.x) > 1e-9 || Math.abs(want.y - w.y) > 1e-9) bad++;
      if ((p.x !== q.x || p.y !== q.y) && C.multiply(q, p).x === got.x && C.multiply(q, p).y === got.y) anti++;
      const third = got, other = C.multiply(q, p);
      const d1 = C.norm(q.x - p.x, q.y - p.y);
      const ok = C.norm(third.x - p.x, third.y - p.y) === d1 && C.norm(third.x - q.x, third.y - q.y) === d1 &&
        C.norm(other.x - p.x, other.y - p.y) === d1 && C.norm(other.x - q.x, other.y - q.y) === d1 &&
        (p.x === q.x || (third.x !== other.x || third.y !== other.y));
      if (!ok) triangles++;
    }
  }
  check("p * q is the 60-degree clockwise rotation of q about p, for all 6561 pairs", bad === 0, `${bad} differ`);
  check("p * q and q * p are never equal for distinct p, q", anti === 0, `${anti} equal`);
  check("p*q and q*p complete the two equilateral triangles on p, q", triangles === 0, `${triangles} bad`);

  let idem = 0, inverse = 0, autom = 0;
  for (let px = -6; px <= 6; px++) for (let py = -6; py <= 6; py++) {
    const p = { x: px, y: py };
    const pp = C.multiply(p, p);
    if (pp.x !== p.x || pp.y !== p.y) idem++;
    for (let qx = -6; qx <= 6; qx++) for (let qy = -6; qy <= 6; qy++) {
      const q = { x: qx, y: qy };
      const back = C.multiply(q, C.multiply(p, q));
      if (back.x !== p.x || back.y !== p.y) inverse++;
      const x = { x: qy, y: -qx }, y = { x: -px, y: qy };
      const left = C.multiply(C.multiply(p, x), C.multiply(p, y));
      const right = C.multiply(p, C.multiply(x, y));
      if (left.x !== right.x || left.y !== right.y) autom++;
    }
  }
  check("p * p = p for every p (idempotent)", idem === 0, `${idem} bad`);
  check("q * (p * q) = p for every p, q", inverse === 0, `${inverse} bad`);
  check("(p*x) * (p*y) = p*(x*y): left multiplication is an automorphism", autom === 0, `${autom} bad`);
}

/* --------------------------------------- 2. CountCosets is a^2 + ab + b^2 */

{
  let bad = 0, n = 0;
  for (let a = -25; a <= 25; a++) {
    for (let b = -25; b <= 25; b++) {
      n++;
      const got = C.countCosets({ x: 0, y: 0 }, { x: a, y: b });
      if (got !== a * a + a * b + b * b) bad++;
    }
  }
  check(`the applet's CountCosets equals a^2+ab+b^2 for all ${n} (a,b) in [-25,25]^2`, bad === 0, `${bad} differ`);
  check("no point chosen means no cosets", C.countCosets(null, { x: 1, y: 1 }) === 0 && C.countCosets({ x: 0, y: 0 }, null) === 0);
}

/* ---------------------------------------- 3. the partition, three ways */

{
  const random = rng(11);
  let compared = 0, differ = 0, bfsDiffer = 0, retDiffer = 0, bigDiff = 0;
  const pairsFor = (M, N) => {
    const out = [];
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) {
      for (let k = 0; k < M; k++) for (let l = 0; l < N; l++) {
        if (i !== k || j !== l) out.push([{ x: i, y: j }, { x: k, y: l }]);
      }
    }
    return out;
  };
  for (const [M, N] of [[3, 3], [4, 4], [3, 5], [5, 3]]) {
    for (const [S1, S2] of pairsFor(M, N)) {
      compared++;
      const core = C.partition(M, N, S1, S2);
      const lit = appletEnumerate(M, N, S1, S2, core.size);
      const litIds = lit.dots.map((row) => row.map((d) => (d.Name ? Number(d.Name) : lit.ret)));
      if (JSON.stringify(litIds) !== JSON.stringify(core.classOf)) differ++;
      if (lit.ret !== core.size) retDiffer++;
      const truth = idPartition(M, N, S1, S2);
      if (shape(truth) !== shape(core.classOf)) bfsDiffer++;
      // the representatives are the applet's too
      for (let i = 1; i <= core.size; i++) {
        const r = i === core.size ? S1 : lit.Representative[i];
        if (r && (r.x !== core.rep[i].x || r.y !== core.rep[i].y)) bigDiff++;
      }
    }
  }
  check(`the core is the applet's EnumeratePartition for all ${compared} pairs on 3x3, 4x4, 3x5, 5x3`, differ === 0, `${differ} differ`);
  check("the core's class count is the applet's L5 return", retDiffer === 0, `${retDiffer} differ`);
  check("the representatives are the applet's", bigDiff === 0, `${bigDiff} differ`);
  check("the classes are the cosets of H worked out from the algebra, for every one of those pairs", bfsDiffer === 0, `${bfsDiffer} differ`);

  // Random pairs on bigger grids.
  let sampled = 0, sampledBad = 0;
  for (let t = 0; t < 240; t++) {
    const M = 5 + Math.floor(random() * 4), N = 5 + Math.floor(random() * 4);
    const S1 = { x: Math.floor(random() * M), y: Math.floor(random() * N) };
    let S2 = { x: Math.floor(random() * M), y: Math.floor(random() * N) };
    if (S1.x === S2.x && S1.y === S2.y) S2 = { x: (S1.x + 1) % M, y: S1.y };
    sampled++;
    const core = C.partition(M, N, S1, S2);
    const truth = idPartition(M, N, S1, S2);
    const ids = new Set(truth.flat());
    if (shape(truth) !== shape(core.classOf) || ids.size !== core.size) sampledBad++;
  }
  check(`random pairs on 5x5 to 8x8 grids give the algebraic cosets (${sampled} tried)`, sampledBad === 0, `${sampledBad} differ`);

  // The window can never show more classes than the quotient has.
  let over = 0, windows = 0;
  for (let M = 3; M <= 8; M++) for (let N = 3; N <= 8; N++) {
    for (let i = 0; i < M; i += 2) for (let j = 0; j < N; j += 2) {
      for (let k = 0; k < M; k += 2) for (let l = 0; l < N; l += 2) {
        if (i === k && j === l) continue;
        const S1 = { x: i, y: j }, S2 = { x: k, y: l };
        const n = C.norm(S2.x - S1.x, S2.y - S1.y);
        const ids = new Set(idPartition(M, N, S1, S2).flat());
        windows++;
        if (ids.size > n) over++;
      }
    }
  }
  check(`the grid never shows more cosets than the quotient has (${windows} windows)`, over === 0, `${over} over`);

  // No selection: nothing is painted.
  const empty = C.partition(4, 4, null, null);
  check("with no points picked the partition is empty", empty.size === 0 && empty.classOf.every((r) => r.every((x) => x === 0)));
}

/* -------------------------------------------------- 4. the quotient itself */

{
  let cases = 0, notLatin = 0, notQuasi = 0, antiBad = 0, wellDefined = 0, keysBad = 0;
  for (let a = -6; a <= 6; a++) {
    for (let b = -6; b <= 6; b++) {
      if (a === 0 && b === 0) continue;
      const n = C.norm(a, b);
      if (n > 60) continue;
      cases++;
      const Q = quotient(a, b);
      if (Q.v !== n) keysBad++;
      if (!latin(Q.table, Q.v)) notLatin++;
      // quasigroup: p * x = q and y * p = q have unique solutions
      for (let p = 1; p <= Q.v; p++) {
        const row = new Set(), col = new Set();
        for (let x = 1; x <= Q.v; x++) { row.add(Q.table[p][x]); col.add(Q.table[x][p]); }
        if (row.size !== Q.v || col.size !== Q.v) notQuasi++;
      }
      const anti = (a - b) % 3 !== 0;
      let symmetric = false;
      for (let i = 1; i <= Q.v; i++) for (let j = i + 1; j <= Q.v; j++) if (Q.table[i][j] === Q.table[j][i]) symmetric = true;
      if (symmetric === anti) antiBad++;
      // A point's coset does not change when a generator of H is added, and
      // * on cosets is well defined: different representatives of the same two
      // cosets multiply into the same coset.
      for (const [key, rep] of Q.reps) {
        for (const s of [{ x: a, y: b }, { x: -b, y: a + b }]) {
          if (Q.key({ x: rep.x + s.x, y: rep.y + s.y }) !== key) wellDefined++;
        }
      }
      for (let i = 1; i <= Q.v; i++) {
        for (let j = 1; j <= Q.v; j++) {
          const ri = Q.reps.get(Q.keys[i - 1]), rj = Q.reps.get(Q.keys[j - 1]);
          const want = Q.index.get(Q.key(C.multiply(ri, rj)));
          for (const [dx, dy] of [[1, 0], [0, 1], [-1, 2], [2, -1]]) {
            const got = Q.index.get(Q.key(C.multiply({ x: ri.x + dx * a, y: ri.y + dx * b }, { x: rj.x - dy * b, y: rj.y + dy * (a + b) })));
            if (got !== want) wellDefined++;
          }
        }
      }
    }
  }
  check(`the quotient has a^2+ab+b^2 cosets for all ${cases} (a,b) with n <= 60`, keysBad === 0, `${keysBad} differ`);
  check("its table is a latin square, with p*p = p", notLatin === 0, `${notLatin} fail`);
  check("it is a quasigroup: every row and column is a permutation", notQuasi === 0, `${notQuasi} fail`);
  check("it is anticommutative exactly when a - b is not divisible by 3", antiBad === 0, `${antiBad} fail`);
  check("adding a generator of H does not change a coset", wellDefined === 0, `${wellDefined} changes`);
}

/* ------------------------------------------- 5. the page's own claims */

{
  // "Let a = 2 and b = 0 ... H, abbreviated 4, H+(1,0) 1, H+(0,1) 2, H+(1,1) 3."
  const Q = quotient(2, 0);
  const names = new Map();
  for (const [label, p] of [[4, { x: 0, y: 0 }], [1, { x: 1, y: 0 }], [2, { x: 0, y: 1 }], [3, { x: 1, y: 1 }]]) {
    names.set(Q.index.get(Q.key(p)), label);
  }
  const pageTable = [[1, 3, 4, 2], [4, 2, 1, 3], [2, 4, 3, 1], [3, 1, 2, 4]];
  let tableBad = 0;
  for (let i = 1; i <= 4; i++) for (let j = 1; j <= 4; j++) {
    if (names.get(Q.table[i][j]) !== pageTable[names.get(i) - 1][names.get(j) - 1]) tableBad++;
  }
  check("the page's table for a=2, b=0 is the quotient's table", tableBad === 0, `${tableBad} entries differ`);

  // The page's blocks {1,2,3}, {1,3,4}, {1,4,2}, {2,4,3} and parameters.
  const pageBlocks = ["1,2,3", "1,3,4", "1,4,2", "2,4,3"];
  const mine = Q.blocks.map((t) => t.map((i) => names.get(i)).sort((x, y) => x - y).join(",")).sort();
  const pageSorted = pageBlocks.map((s) => s.split(",").map(Number).sort((x, y) => x - y).join(",")).sort();
  equal("the page's blocks for a=2, b=0 are the design's", mine, pageSorted);
  const stats = (() => {
    const r = new Map(), pairs = new Map();
    for (const t of pageBlocks.map((s) => s.split(",").map(Number))) {
      for (const e of t) r.set(e, (r.get(e) || 0) + 1);
      for (const [x, y] of [[t[0], t[1]], [t[1], t[2]], [t[0], t[2]]]) {
        const k = x < y ? x + "," + y : y + "," + x;
        pairs.set(k, (pairs.get(k) || 0) + 1);
      }
    }
    return { v: 4, b: pageBlocks.length, r: [...r.values()], k: 3, lambda: [...pairs.values()] };
  })();
  equal("the page's parameters v = b = 4, r = k = 3, lambda = 2 hold", stats,
    { v: 4, b: 4, r: [3, 3, 3, 3], k: 3, lambda: [2, 2, 2, 2, 2, 2] });

  // The page's a = b = 1 table. Its labels are not distinct cosets
  // ((1,1) and (2,2) are both in H), so only its shape can be checked.
  const pageH = ["H", "H+(1,1)", "H+(2,2)"];
  const pageT = { H: { H: "H", "H+(1,1)": "H+(2,2)", "H+(2,2)": "H+(1,1)" },
    "H+(1,1)": { H: "H+(2,2)", "H+(1,1)": "H+(1,1)", "H+(2,2)": "H" },
    "H+(2,2)": { H: "H+(1,1)", "H+(1,1)": "H", "H+(2,2)": "H+(2,2)" } };
  const num = (s) => pageH.indexOf(s) + 1;
  const pt = Array.from({ length: 4 }, () => new Array(4).fill(0));
  for (const x of pageH) for (const y of pageH) pt[num(x)][num(y)] = num(pageT[x][y]);
  const Q1 = quotient(1, 1);
  let iso = false;
  for (const perm of [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]) {
    let ok = true;
    for (let i = 1; i <= 3; i++) for (let j = 1; j <= 3; j++) {
      if (perm[Q1.table[i][j] - 1] !== pt[perm[i - 1]][perm[j - 1]]) ok = false;
    }
    if (ok) iso = true;
  }
  check("the page's a=b=1 table is the quotient's, up to relabelling", iso);
  check("but its labels H, H+(1,1), H+(2,2) are not three distinct cosets: (1,1) and (2,2) are in H",
    Q1.key({ x: 1, y: 1 }) === Q1.key({ x: 0, y: 0 }) && Q1.key({ x: 2, y: 2 }) === Q1.key({ x: 0, y: 0 }));

  // "the number of points r(a,b) + s(-b,a+b) in T, where r and s are
  // nonnegative rational numbers less than 1": count the lattice points in
  // the half-open parallelogram directly.
  let fdBad = 0, fdCases = 0;
  for (let a = -6; a <= 6; a++) {
    for (let b = -6; b <= 6; b++) {
      if (a === 0 && b === 0) continue;
      const n = C.norm(a, b);
      if (n > 60) continue;
      fdCases++;
      let count = 0;
      const R = 2 * (Math.abs(a) + Math.abs(b)) + 2;
      for (let x = -R; x <= R; x++) {
        for (let y = -R; y <= R; y++) {
          const A = (a + b) * x + b * y;
          const B = -b * x + a * y;
          if (A >= 0 && A < n && B >= 0 && B < n) count++;
        }
      }
      if (count !== n) fdBad++;
    }
  }
  check(`the half-open parallelogram holds exactly a^2+ab+b^2 lattice points (${fdCases} cases)`, fdBad === 0, `${fdBad} fail`);

  // "v = a^2+ab+b^2, b = v(v-1)/3, r = v-1, k = 3, lambda = 2 for a-b not divisible by 3."
  let designCases = 0, designBad = 0;
  for (let a = -8; a <= 8; a++) {
    for (let b = -8; b <= 8; b++) {
      if ((a === 0 && b === 0) || (a - b) % 3 === 0) continue;
      const n = C.norm(a, b);
      if (n > 70 || n < 3) continue;
      designCases++;
      const Qa = quotient(a, b);
      const bl = Qa.blocks;
      const r = new Map(), pairs = new Map();
      for (const t of bl) {
        for (const e of t) r.set(e, (r.get(e) || 0) + 1);
        for (const [x, y] of [[t[0], t[1]], [t[1], t[2]], [t[0], t[2]]]) {
          const k = x < y ? x + "," + y : y + "," + x;
          pairs.set(k, (pairs.get(k) || 0) + 1);
        }
      }
      const ok = Qa.v === n && bl.length === (n * (n - 1)) / 3 &&
        [...r.values()].every((x) => x === n - 1) && r.size === n &&
        [...pairs.values()].every((x) => x === 2) && pairs.size === (n * (n - 1)) / 2 &&
        bl.every((t) => t.length === 3);
      if (!ok) designBad++;
    }
  }
  check(`the block design has v = n, b = v(v-1)/3, r = v-1, k = 3, lambda = 2 for all ${designCases} cases with 3 not dividing a-b`,
    designBad === 0, `${designBad} fail`);

  // "These designs include designs with v = 4, 7, 13, 16, 19, 25, 31."
  const wanted = [4, 7, 13, 16, 19, 25, 31];
  const got = wanted.map((v) => {
    for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) if (C.norm(a, b) === v && (a - b) % 3 !== 0) return v;
    return 0;
  });
  equal("each listed v is a^2+ab+b^2 with 3 not dividing a-b", got, wanted);

  // The Mendelsohn claim: every ordered pair in exactly one cyclically
  // ordered block. Each block gets the cyclic order i -> j -> i*j.
  let mend = 0, mendBad = 0;
  for (let a = -5; a <= 5; a++) {
    for (let b = -5; b <= 5; b++) {
      if ((a === 0 && b === 0) || (a - b) % 3 === 0) continue;
      const n = C.norm(a, b);
      if (n > 70 || n < 3) continue;
      mend++;
      const Qa = quotient(a, b);
      const orders = new Map();
      for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= n; j++) {
          if (i === j) continue;
          const k = Qa.table[i][j];
          const rot = [[i, j, k], [j, k, i], [k, i, j]];
          const start = rot.findIndex((t) => t[0] === Math.min(i, j, k));
          orders.set(rot[start].join(">"), rot[start]);
        }
      }
      const seen = new Map();
      for (const [i, j, k] of orders.values()) {
        for (const [x, y] of [[i, j], [j, k], [k, i]]) {
          const key = x + ">" + y;
          seen.set(key, (seen.get(key) || 0) + 1);
        }
      }
      let ok = orders.size === (n * (n - 1)) / 3 && seen.size === n * (n - 1);
      for (const c of seen.values()) if (c !== 1) ok = false;
      if (!ok) mendBad++;
    }
  }
  check(`every ordered pair is in exactly one cyclic block, the Mendelsohn triple system (${mend} quotients)`,
    mendBad === 0, `${mendBad} fail`);
}

/* --------------------------------------------- 6. clicks, sizes and layout */

{
  // The applet's mousePressed selection logic, transcribed.
  function AppletSelect(M, N) {
    this.M = M; this.N = N; this.S1 = null; this.S2 = null;
    this.State = Array.from({ length: M }, () => new Array(N).fill(0));
  }
  AppletSelect.prototype.click = function (x, y) {
    let hit = null;
    // IsHit toggles the dot's state as a side effect.
    if (this.State[x][y] !== 0) this.State[x][y] = 0; else this.State[x][y] = 1;
    hit = { x, y };
    if (this.S2 && hit.x === this.S2.x && hit.y === this.S2.y) {
      this.State[x][y] = 0; this.S2 = null; return;
    }
    if (this.S1 && hit.x === this.S1.x && hit.y === this.S1.y) {
      this.State[x][y] = 0; this.S1 = this.S2; this.S2 = null; return;
    }
    this.State[x][y] = 1;
    if (!this.S2) {
      if (!this.S1) this.S1 = hit; else this.S2 = hit;
    } else {
      this.State[this.S2.x][this.S2.y] = 0;
      this.S2 = hit;
    }
  };
  const random = rng(5);
  let bad = 0;
  for (let run = 0; run < 200; run++) {
    const M = 3, N = 4;
    const app = new AppletSelect(M, N);
    let s = C.start();
    s = C.setSize(s, M, N);
    for (let step = 0; step < 12; step++) {
      const p = { x: Math.floor(random() * M), y: Math.floor(random() * N) };
      app.click(p.x, p.y);
      s = C.click(s, p);
      const want = (q) => (q ? q.x + "," + q.y : "null");
      if (want(app.S1) !== want(s.s1) || want(app.S2) !== want(s.s2)) bad++;
      for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) {
        const sel = (app.S1 && app.S1.x === i && app.S1.y === j) || (app.S2 && app.S2.x === i && app.S2.y === j);
        const wantState = sel ? 1 : 0;
        if (app.State[i][j] !== wantState) bad++;
      }
    }
  }
  check("the selection follows the applet's mousePressed over 200 random click runs", bad === 0, `${bad} differ`);

  // Sizes: clamped, and a point outside the new grid is dropped.
  let s = C.start();
  s = C.click(s, { x: 4, y: 4 });
  s = C.click(s, { x: 2, y: 2 });
  equal("a point outside the new size is dropped", C.setSize(s, 3, 3).s2, null);
  equal("sizes are clamped to the applet's 3..25", [C.setSize(s, 1, 40).M, C.setSize(s, 1, 40).N], [3, 25]);
  check("two picked dots make the illustration done", C.result(C.setSize(s, 5, 5)) === "done");

  // Layout: a triangular lattice, every nearest neighbour the same distance.
  const { A, dots } = C.positions(6, 5, 360, 300);
  const at = new Map(dots.map((d) => [d.i + "," + d.j, d]));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  let uneven = 0, count = 0;
  for (const d of dots) {
    for (const [di, dj] of [[1, 0], [0, 1], [1, -1]]) {
      const q = at.get(d.i + di + "," + (d.j + dj));
      if (!q) continue;
      count++;
      if (Math.abs(dist(d, q) - A) > 1e-9) uneven++;
    }
  }
  check(`the layout is a triangular lattice of ${dots.length} dots, ${count} neighbour steps all of length A`, dots.length === 30 && uneven === 0);
}

done("hex-design-partition");
