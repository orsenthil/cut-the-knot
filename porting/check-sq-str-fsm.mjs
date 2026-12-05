#!/usr/bin/env node
"use strict";

/*
 * Logic test for sq-str-fsm/sq-str-fsm-core.js.
 *
 *   node porting/check-sq-str-fsm.mjs
 *
 * Three kinds of evidence: golden values printed by running the applet's own
 * classes (classes/SqStrFSM.zip) once under a JVM; a second, literal
 * transcription of its bytecode compared with the core over every split, every
 * permutation, every turn of every arrow and every trema string where the sizes
 * allow; and a test of each claim on the original page.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sq-str-fsm/sq-str-fsm-core.js", "SqStrFsmCore");

/* ------------------------------------- 1. values from the applet's classes */

// For flips 0..23 of one piece: the order in use after each successive arrow
// click (every cycle clicked once per element of the cycle).
const JVM_TURNS = [
  "1234 1234 1234 1234",
  "1243 1243 1234 1243",
  "1423 1342 1234 1423",
  "3412 2341 1234 4123",
  "2431 1234 4132 4132",
  "1432 1234 1432 1432",
  "1342 1423 1234 1342",
  "1324 1234 1324 1324",
  "2314 1234 3124 3124",
  "4321 2413 1234 3142",
  "1432 3412 3214 3412",
  "2143 3421 1234 4312",
  "1324 4321 4231 4321",
  "2143 4312 1234 3421",
  "4213 1234 3241 3241",
  "1234 3214 3214 3214",
  "3124 1234 2314 2314",
  "3412 4123 1234 2341",
  "4132 1234 2431 2431",
  "1234 4231 4231 4231",
  "3241 1234 4213 4213",
  "4321 3142 1234 2413",
  "1243 2143 2134 2143",
  "1234 2134 2134 2134"
];

// Grandchildren of a skew quadrilateral, place i flipped (5i+1) mod 24 times:
// [split, address, x0, y0, ... x3, y3].
const JVM_PIECES = [[3,"02",178.75,236.25,185.0,240.0,152.5,77.5,60.0,90.0],
  [3,"12",395.625,301.875,392.5,300.0,376.25,218.75,475.0,210.0],
  [3,"22",356.875,135.625,360.0,137.5,337.5,52.5,245.0,65.0],
  [4,"02",80.0,245.0,178.75,236.25,195.0,317.5,191.875,315.625],
  [4,"11",293.75,308.75,395.625,301.875,277.5,227.5,398.75,303.75],
  [4,"20",430.0,40.0,337.5,52.5,353.75,133.75,356.875,135.625],
  [4,"23",376.25,218.75,353.75,133.75,356.875,135.625,277.5,227.5],
  [4,"32",277.5,227.5,168.75,158.75,178.75,236.25,165.625,156.875],
  [5,"01",205.0,395.0,196.25,342.083333,310.0,390.0,198.333333,343.333333],
  [5,"04",193.333333,324.444444,162.777778,360.555556,225.555556,321.111111,199.166667,359.722222],
  [5,"12",520.0,380.0,497.5,295.0,398.75,303.75,395.625,301.875],
  [5,"20",430.0,40.0,337.5,52.5,379.166667,102.5,350.416667,107.916667],
  [5,"23",376.25,218.75,328.333333,165.0,363.333333,163.333333,277.5,227.5],
  [5,"31",159.166667,129.166667,161.25,130.416667,73.333333,193.333333,170.0,183.333333],
  [9,"00",100.0,400.0,146.666667,397.777778,140.37037,362.222222,156.54321,361.851852],
  [9,"03",137.777778,328.888889,172.716049,361.481481,188.888889,361.111111,152.098765,327.407407],
  [9,"06",180.740741,324.444444,176.296296,290.0,166.419753,325.925926,221.111111,286.666667],
  [9,"10",240.0,393.333333,233.703704,357.777778,278.518519,354.444444,277.037037,342.962963],
  [9,"13",327.037037,353.333333,275.555556,331.481481,274.074074,320.0,323.703704,340.740741],
  [9,"16",317.037037,315.555556,363.703704,313.333333,320.37037,328.148148,355.555556,276.666667]];

const SKEW = [{ x: 100, y: 400 }, { x: 520, y: 380 }, { x: 430, y: 40 }, { x: 60, y: 90 }];

{
  let bad = 0;
  JVM_TURNS.forEach((line, flip) => {
    let q = C.newPiece(0);
    let s = C.start({ rng: rng(1) });
    for (let k = 0; k < flip; k++) s = C.flipPiece(s, 0);
    const got = [];
    C.cyclesOf(C.FOURS[flip]).forEach((c, n) => {
      for (let r = 0; r < c.length; r++) {
        s = C.turnCycle(s, 0, n);
        q = s.pieces[0];
        got.push(C.effective(q).join(""));
      }
    });
    if (got.join(" ") !== line) bad++;
  });
  equal("arrow clicks give the orders the applet's classes give, all 24 flips", bad, 0);
  equal("24 flip lines", JVM_TURNS.length, 24);

  let miss = 0;
  for (const [M, id, ...xy] of JVM_PIECES) {
    let s = Object.assign(C.start({ split: M, rng: rng(2) }), { quad: SKEW });
    for (let i = 0; i < M; i++) for (let k = 0; k < (i * 5 + 1) % 24; k++) s = C.flipPiece(s, i);
    let V = SKEW;
    for (const d of id) V = C.children(V, s)[Number(d)];
    V.forEach((p, k) => {
      if (Math.abs(p.x - xy[2 * k]) > 1e-5 || Math.abs(p.y - xy[2 * k + 1]) > 1e-5) miss++;
    });
  }
  equal("pieces match those of the applet's classes, splits 3, 4, 5, 9", miss, 0);
}

/* ------------------------------------------ 2. the applet's methods, again */

const P = (x, y) => ({ x, y });
const LComb = (a, t, b) => P(a.x * (1 - t) + b.x * t, a.y * (1 - t) + b.y * t);
const Mid2 = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
const Mid4 = (a, b, c, d) => P((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);

/** Permutation.toCyclesNonSpec in mode 2, re-parsed as CreateCycles does. */
function appletCycles(values) {
  let text = "";
  const used = [false, false, false, false];
  let i = 0;
  while (i !== -1) {
    text += "(";
    let first = true;
    do {
      text += (first ? "" : "  ") + (i + 1);
      first = false;
      used[i] = true;
      i = values[i] - 1;
      if (used[i]) text += ") ";
    } while (!used[i]);
    i = used.indexOf(false);
  }
  return text.split(/[()]/).filter((s) => s.trim()).map((s) => ({ Indices: s.trim().split(/\s+/).map(Number), Rotation: 0 }));
}
const at = (c, i) => c.Indices[(i + c.Rotation) % c.Indices.length];
const rotate = (c) => { c.Rotation = (c.Rotation - 1 + c.Indices.length) % c.Indices.length; };
function indexArray(cycles) {
  const out = [0, 0, 0, 0];
  for (const c of cycles) {
    const n = c.Indices.length;
    for (let i = 0; i < n; i++) out[at(c, i) - 1] = at(c, i + n - c.Rotation + 1);
  }
  return out;
}

function FormTremaSq(perm, A, B, Cc, D) {
  const v = [];
  v[perm[0] - 1] = A; v[perm[1] - 1] = B; v[perm[2] - 1] = Cc; v[perm[3] - 1] = D;
  return v;
}
const Shrink = {
  3(V, p) {
    const m = [0, 1, 2, 3].map((i) => Mid2(V[i], V[(i + 1) % 4]));
    const o = Mid4(V[0], V[1], V[2], V[3]);
    return [FormTremaSq(p[0], V[0], m[0], m[2], V[3]), FormTremaSq(p[1], V[1], m[1], o, m[0]),
      FormTremaSq(p[2], V[2], m[2], o, m[1])];
  },
  4(V, p) {
    const m = [0, 1, 2, 3].map((i) => Mid2(V[i], V[(i + 1) % 4]));
    const o = Mid4(V[0], V[1], V[2], V[3]);
    return [FormTremaSq(p[0], V[0], m[0], o, m[3]), FormTremaSq(p[1], m[0], V[1], m[1], o),
      FormTremaSq(p[2], o, m[1], V[2], m[2]), FormTremaSq(p[3], m[3], o, m[2], V[3])];
  },
  5(V, p) {
    const m = [0, 1, 2, 3].map((i) => Mid2(V[i], V[(i + 1) % 4]));
    const a = LComb(V[0], 1 / 3, V[3]), b = LComb(V[0], 2 / 3, V[3]);
    const c = LComb(m[0], 1 / 3, m[2]), d = LComb(m[0], 2 / 3, m[2]);
    const o = Mid2(m[0], m[2]);
    return [FormTremaSq(p[0], V[0], m[0], c, a), FormTremaSq(p[1], m[0], V[1], m[1], o),
      FormTremaSq(p[2], o, m[1], V[2], m[2]), FormTremaSq(p[3], b, d, m[2], V[3]),
      FormTremaSq(p[4], a, c, d, b)];
  },
  9(V, p) {
    const L2 = LComb(V[0], 1 / 3, V[1]), L3 = LComb(V[0], 2 / 3, V[1]);
    const L4 = LComb(V[1], 1 / 3, V[2]), L5 = LComb(V[1], 2 / 3, V[2]);
    const L6 = LComb(V[2], 1 / 3, V[3]), L7 = LComb(V[2], 2 / 3, V[3]);
    const L8 = LComb(V[3], 1 / 3, V[0]), L9 = LComb(V[3], 2 / 3, V[0]);
    const L10 = LComb(L9, 1 / 3, L4), L11 = LComb(L9, 2 / 3, L4);
    const L12 = LComb(L8, 2 / 3, L5), L13 = LComb(L8, 1 / 3, L5);
    return [
      FormTremaSq(p[0], V[0], L2, L10, L9), FormTremaSq(p[1], L2, L3, L11, L10),
      FormTremaSq(p[2], L3, V[1], L4, L11), FormTremaSq(p[3], L11, L4, L5, L12),
      FormTremaSq(p[4], L12, L5, V[2], L6), FormTremaSq(p[5], L13, L12, L6, L7),
      FormTremaSq(p[6], L8, L13, L7, V[3]), FormTremaSq(p[7], L9, L10, L13, L8),
      FormTremaSq(p[8], L10, L11, L12, L13)];
  },
};

function appletDraw(quad, M, orders, StrToCheck, N, longest) {
  const out = [];
  const go = (V, id, level) => {
    if (level < 0) return;
    if (id.endsWith(StrToCheck)) {
      if (id.length === N || !longest) out.push({ id, level, V });
    } else {
      if (level === 0) return; // the children return at once
      Shrink[M](V, orders).forEach((k, i) => go(k, id + i, level - 1));
    }
  };
  go(quad, "", N);
  return out;
}

const flat = (V) => V.map((p) => p.x.toFixed(6) + "," + p.y.toFixed(6)).join(" ");

{
  // The permutation table is the applet's, and it is cyclesOf-consistent.
  let bad = 0, arrowBad = 0, total = 0;
  for (let flip = 0; flip < 24; flip++) {
    const base = appletCycles(C.FOURS[flip]);
    equal("cycles of flip " + flip, base.map((c) => c.Indices), C.cyclesOf(C.FOURS[flip]));
    // every combination of rotations of every cycle
    const lens = base.map((c) => c.Indices.length);
    const combos = lens.reduce((a, b) => a * b, 1);
    for (let k = 0; k < combos; k++) {
      const cyc = appletCycles(C.FOURS[flip]);
      const piece = C.newPiece(flip);
      let s = Object.assign(C.start({ rng: rng(3) }), { pieces: [piece, piece, piece, piece] });
      let rest = k;
      cyc.forEach((c, n) => {
        const times = rest % lens[n]; rest = Math.floor(rest / lens[n]);
        for (let t = 0; t < times; t++) { rotate(c); s = C.turnCycle(s, 0, n); }
      });
      total++;
      if (indexArray(cyc).join("") !== C.effective(s.pieces[0]).join("")) bad++;
      // CreateArrows: swap -> one arrow, longer cycle -> one per element
      const want = [];
      cyc.forEach((c, n) => {
        const len = c.Indices.length;
        if (len === 2) want.push([n, at(c, 0), at(c, 1)]);
        else if (len > 1) for (let i = 0; i < len; i++) want.push([n, at(c, i), at(c, i + 1)]);
      });
      if (JSON.stringify(want) !== JSON.stringify(C.arrows(s.pieces[0]).map((a) => [a.cycle, a.from, a.to]))) arrowBad++;
    }
  }
  check("orders agree for every flip and rotation combination", bad === 0 && total > 50, bad + " of " + total);
  equal("arrows agree for every flip and rotation combination", arrowBad, 0);
}

{
  // Whole drawings: every split, every trema of length 1 and 2, random orders
  // and turns, both settings of ShowLongestOnly, plus longer tremas.
  const rand = rng(11);
  let runs = 0, bad = 0, countBad = 0;
  for (const M of C.SPLITS) {
    const tremas = [];
    for (let a = 0; a < M; a++) { tremas.push("" + a); for (let b = 0; b < M; b++) tremas.push("" + a + b); }
    for (let k = 0; k < 20; k++) {
      let t = "";
      const L = 3 + (k % 3);
      for (let i = 0; i < L; i++) t += Math.floor(rand() * (k % 2 ? 2 : M));
      tremas.push(t);
    }
    for (const trema of tremas) {
      let s = Object.assign(C.start({ split: M, rng: rand }), { trema, quad: SKEW });
      for (let i = 0; i < M; i++) {
        const f = Math.floor(rand() * 24);
        for (let n = 0; n < f; n++) s = C.flipPiece(s, i);
        for (let n = 0; n < 3; n++) if (rand() < 0.3) s = C.turnCycle(s, i, n);
      }
      const N = M === 9 ? (trema.length > 2 ? 5 : 3) : trema.length > 2 ? 6 : 4;
      for (const longest of [false, true]) {
        const orders = s.pieces.map((q) => {
          const cyc = appletCycles(C.FOURS[q.flip]);
          cyc.forEach((c, n) => { c.Rotation = q.rot[n]; });
          return indexArray(cyc);
        });
        const st = Object.assign({}, s, { longestOnly: longest, steps: N });
        const want = appletDraw(SKEW, M, orders, trema, N, longest);
        const got = [];
        C.walk(st, N, (V, id) => got.push({ id, V }));
        runs++;
        if (got.length !== want.length || got.some((g, i) => g.id !== want[i].id || flat(g.V) !== flat(want[i].V))) bad++;
        if (C.drawnCount(st, N) !== want.length) countBad++;
      }
    }
  }
  check("walk() draws exactly what DrawSierpinski draws", bad === 0, bad + " of " + runs);
  check("the state machine counts exactly the pieces drawn", countBad === 0, countBad + " of " + runs);
}

/* --------------------------------------------- 3. options and their ranges */

{
  const rand = rng(5);
  const s = C.start({ rng: rand });
  check("opens as the applet does but at 4 steps", s.split === 4 && s.mode === "draw" && !s.colorful &&
    !s.longestOnly && s.steps === 4 && s.trema.length === 1);
  let nonzero = true, inRange = true;
  for (const M of C.SPLITS) for (let k = 0; k < 400; k++) {
    const t = C.append("", 5, M, rand);
    if (t[0] === "0") nonzero = false;
    if (![...t].every((d) => Number(d) < M)) inRange = false;
  }
  check("a new random trema never starts with 0", nonzero);
  check("its digits are below the split", inRange);
  equal("a random number of 0 and almost 1 give the end digits", [C.append("", 2, 9, () => 0), C.append("", 2, 9, () => 0.999999)], ["10", "88"]);
  const long = C.setLength(s, 5, rand);
  check("lengthening keeps the start", long.trema.length === 5 && long.trema.startsWith(s.trema));
  equal("shortening cuts the end", C.setLength(long, 2, rand).trema, long.trema.slice(0, 2));
  equal("length clamps to 1..5", [C.setLength(s, 0, rand).trema.length, C.setLength(s, 99, rand).trema.length], [1, 5]);
  equal("steps clamp to 0..12", [C.setSteps(s, -1).steps, C.setSteps(s, 50).steps, C.setSteps(s, "x").steps], [0, 12, 4]);
  const z = Object.assign({}, s, { trema: "03" });
  equal("a digit wraps down and up without carry", [C.bumpDigit(z, 0, -1).trema, C.bumpDigit(z, 1, 1).trema], ["33", "00"]);
  const nine = C.setSplit(long, 9, rand);
  check("a new split resets the orders, keeps length, makes a new trema",
    nine.pieces.length === 9 && nine.pieces.every((q) => q.flip === 0) && nine.trema.length === 5 && nine.trema[0] !== "0");
  check("there is no 2-split on the panel", C.setSplit(s, 2, rand) === s);
  let f = C.turnCycle(C.flipPiece(s, 1), 1, 2);
  f = C.flipPiece(f, 1);
  equal("the next click on a piece forgets the turns and goes on in the list", f.pieces[1], C.newPiece(2));
  let r = s;
  for (let k = 0; k < 24; k++) r = C.flipPiece(r, 0);
  equal("24 clicks come round", r.pieces[0].flip, 0);
  check("the old position is not changed", s.pieces[0].flip === 0 && s.steps === 4);
}

/* ------------------------------------------------- 4. the page's claims */

{
  // "split into 3, 4, 5, or 9 parts": the places tile a square exactly.
  for (const M of C.SPLITS) {
    const parts = C.places(C.defaultQuad(), M);
    const total = C.area(C.defaultQuad());
    check("split " + M + " has " + M + " places that tile the square", parts.length === M &&
      parts.every((V, i) => Math.abs(C.area(V) / total - C.AREA[M][i]) < 1e-12) &&
      Math.abs(C.AREA[M].reduce((a, b) => a + b) - 1) < 1e-12);
  }

  // "ordered according to the Johnson-Trotter algorithm"
  const jt = [];
  const a = [1, 2, 3, 4], dir = [-1, -1, -1, -1];
  for (;;) {
    jt.push(a.join(""));
    let m = -1;
    for (let i = 0; i < 4; i++) {
      const j = i + dir[a[i] - 1];
      if (j >= 0 && j < 4 && a[j] < a[i] && (m < 0 || a[i] > a[m])) m = i;
    }
    if (m < 0) break;
    const v = a[m], j = m + dir[v - 1];
    [a[m], a[j]] = [a[j], a[m]];
    for (let w = v + 1; w <= 4; w++) dir[w - 1] *= -1;
  }
  equal("the list is the Johnson-Trotter order", C.FOURS.map((p) => p.join("")), jt);
  equal("all 24 are different", new Set(jt).size, 24);

  // "Clicking on the arrows causes a rotation of vertices involved in the cycle"
  // What it really does: that cycle acts as c, c^2, ..., identity, c.
  let powers = true;
  for (let flip = 0; flip < 24; flip++) {
    C.cyclesOf(C.FOURS[flip]).forEach((c, n) => {
      if (c.length < 2) return;
      let s = C.start({ rng: rng(1) });
      for (let k = 0; k < flip; k++) s = C.flipPiece(s, 0);
      for (let click = 1; click <= c.length; click++) {
        s = C.turnCycle(s, 0, n);
        const e = C.effective(s.pieces[0]);
        for (let x = 1; x <= 4; x++) {
          let want = C.FOURS[flip][x - 1];
          if (c.includes(x)) { want = x; for (let t = 0; t < (click + 1) % c.length; t++) want = C.FOURS[flip][want - 1]; }
          if (e[x - 1] !== want) powers = false;
        }
      }
    });
  }
  check("after j arrow clicks the cycle acts as its (j+1)th power", powers);
  const swap = C.turnCycle(C.flipPiece(C.start({ rng: rng(1) }), 0), 0, 2);
  equal("one click on a swap switches the swap off", C.effective(swap.pieces[0]), [1, 2, 3, 4]);
  equal("while its arrow only turns round", C.arrows(swap.pieces[0]).map((x) => [x.from, x.to]), [[4, 3]]);

  // "Unmodified 9-split with the central square (#8) removed leads to the Sierpinski carpet"
  const carpet = C.preset(C.start({ rng: rng(1) }), "carpet");
  const k = 5, n = 3 ** k;
  const covered = new Uint8Array(n * n);
  let overlap = false;
  C.walk(carpet, k, (V) => {
    const xs = V.map((p) => Math.round((p.x - 50) / 300 * n)), ys = V.map((p) => Math.round((350 - p.y) / 300 * n));
    for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      if (covered[y * n + x]) overlap = true;
      covered[y * n + x] = 1;
    }
  });
  let wrong = 0;
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
    let hole = false;
    for (let p = n / 3; p >= 1; p /= 3) if (Math.floor(x / p) % 3 === 1 && Math.floor(y / p) % 3 === 1) hole = true;
    if (hole !== !!covered[y * n + x]) wrong++;
  }
  check("9-split, trema 8, orders untouched: the holes are exactly the carpet's", wrong === 0 && !overlap, wrong + " cells");
  equal("8^k cells of 9^k are left", n * n - covered.reduce((a, b) => a + b, 0), 8 ** k);
  check("share of the carpet's holes is 1-(8/9)^k", Math.abs(C.tremaShare(carpet, k) - (1 - (8 / 9) ** k)) < 1e-12);

  // "The Sierpinski triangle can be obtained by removing ... square tremas"
  const gas = C.preset(C.start({ rng: rng(1) }), "gasket");
  const g = 2 ** 7, cells = new Uint8Array(g * g).fill(1);
  C.walk(gas, 7, (V) => {
    const xs = V.map((p) => Math.round((p.x - 50) / 300 * g)), ys = V.map((p) => Math.round((350 - p.y) / 300 * g));
    for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let y = Math.min(...ys); y < Math.max(...ys); y++) cells[y * g + x] = 0;
  });
  let off = 0;
  for (let x = 0; x < g; x++) for (let y = 0; y < g; y++) if (!!cells[y * g + x] !== ((x & y) === 0)) off++;
  equal("4-split without piece 2 leaves Pascal's triangle mod 2", off, 0);

  // "other appealing fractals, like the square dragon": the preset's pieces.
  const dragon = C.preset(C.start({ rng: rng(1) }), "dragon");
  equal("square dragon orders", dragon.pieces.map((q) => C.effective(q).join("")), ["3412", "4123", "1234", "4123"]);
  equal("square dragon has 3^(N-1) pieces at step N", [dragon.steps, C.drawnCount(dragon, 8), C.drawnCount(dragon, 9)], [8, 3 ** 7, 3 ** 8]);
}

{
  // The maths section's tip: on the carpet, 8 orders of one place change nothing.
  const base = C.preset(C.start({ rng: rng(1) }), "carpet");
  const picture = (s) => {
    const out = [];
    C.walk(s, 3, (V) => out.push(V.map((p) => p.x.toFixed(4) + "," + p.y.toFixed(4)).sort().join(" ")));
    return out.sort().join(";");
  };
  const want = picture(base);
  let s = base, same = [];
  for (let flip = 0; flip < 24; flip++) {
    if (picture(s) === want) same.push(flip);
    s = C.flipPiece(s, 7);
  }
  equal("on the carpet exactly the shape-keeping orders of a place change nothing", same,
    C.FOURS.map((p, k) => (C.keepsShape(p) ? k : -1)).filter((k) => k >= 0));
}

/* --------------------------------------------------- 5. counting and areas */

{
  // The tally against brute force over all strings.
  let bad = 0;
  for (const [M, trema] of [[3, "11"], [3, "01"], [3, "121"], [4, "00"], [4, "0101"], [5, "33"], [9, "8"]]) {
    const K = M === 9 ? 4 : 6;
    const t = C.tally(trema, M, K);
    for (let k = 1; k <= K; k++) {
      let hit = 0, free = 0;
      for (let v = 0; v < M ** k; v++) {
        const w = v.toString(M).padStart(k, "0");
        const i = w.indexOf(trema);
        if (i < 0) free++; else if (i === k - trema.length) hit++;
      }
      if (hit !== t.tremas[k] || free !== t.alive[k]) bad++;
    }
  }
  equal("counts match brute force", bad, 0);
  // The maths section's example: 00 and 01 on the 4-split.
  const a = C.tally("00", 4, 6).alive, b = C.tally("01", 4, 6).alive;
  equal("pieces left without 00", a, [1, 4, 15, 57, 216, 819, 3105]);
  equal("pieces left without 01", b, [1, 4, 15, 56, 209, 780, 2911]);
  check("recurrences a=3a'+3a'' and b=4b'-b''", [2, 3, 4, 5, 6].every((k) => a[k] === 3 * a[k - 1] + 3 * a[k - 2] && b[k] === 4 * b[k - 1] - b[k - 2]));

  // Area share equals the real area of the drawn pieces when it is given.
  const rand = rng(9);
  let off = 0, given = 0;
  for (let n = 0; n < 200; n++) {
    const M = C.SPLITS[n % 4];
    let s = C.start({ split: M, rng: rand });
    for (let i = 0; i < M; i++) {
      const good = C.FOURS.map((p, k) => (C.keepsShape(p) ? k : -1)).filter((k) => k >= 0);
      const f = good[Math.floor(rand() * good.length)];
      for (let j = 0; j < f; j++) s = C.flipPiece(s, i);
    }
    s = C.setLength(s, 1 + (n % 2), rand);
    s.longestOnly = n % 3 === 0;
    let sum = 0;
    C.walk(s, 4, (V) => { sum += C.area(V); });
    const share = C.tremaShare(s, 4);
    if (share === null) continue;
    given++;
    if (Math.abs(sum / C.area(s.quad) - share) > 1e-9) off++;
  }
  check("area share matches the drawn area for the 8 shape-keeping orders", off === 0 && given === 200, off + " / " + given);
  equal("8 orders keep the shape", C.FOURS.filter(C.keepsShape).length, 8);
  check("no share for a bow tie", C.tremaShare(C.flipPiece(C.start({ rng: rand }), 0), 4) === null);
}

/* --------------------------------------------- 6. budgets and degeneracies */

{
  const rand = rng(21);
  let worst = 0, deeper = true;
  for (const M of C.SPLITS) for (let L = 1; L <= 5; L++) {
    const s = C.setSteps(C.setLength(C.start({ split: M, rng: rand }), L, rand), 12);
    const d = C.depthWithin(s, 130000);
    const a = C.tally(s.trema, M, d).alive;
    const visited = 1 + a.slice(0, d).reduce((x, y) => x + y * M, 0);
    worst = Math.max(worst, visited);
    if (d < 12 && visited + a[d] * M <= 130000) deeper = false;
  }
  check("the depth cap keeps the tree within budget", worst <= 130000, String(worst));
  check("and goes as deep as the budget allows", deeper);
  equal("3-split reaches all 12 steps", C.depthWithin(C.setSteps(Object.assign(C.start({ split: 3, rng: rand }), { trema: "1" }), 12), 130000), 12);
  equal("9-split with one digit stops at 5", C.depthWithin(C.setSteps(Object.assign(C.start({ split: 9, rng: rand }), { trema: "8" }), 12), 130000), 5);

  const shapes = {
    collinear: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }, { x: 300, y: 0 }],
    point: [{ x: 7, y: 7 }, { x: 7, y: 7 }, { x: 7, y: 7 }, { x: 7, y: 7 }],
    crossed: [{ x: 0, y: 0 }, { x: 300, y: 300 }, { x: 300, y: 0 }, { x: 0, y: 300 }],
    sliver: [{ x: 0, y: 0 }, { x: 300, y: 0.001 }, { x: 300, y: 0.002 }, { x: 0, y: 0.001 }],
  };
  for (const name in shapes) {
    let finite = true;
    for (const M of C.SPLITS) {
      const s = Object.assign(C.start({ split: M, rng: rand }), { quad: shapes[name] });
      C.walk(s, 3, (V) => { if (!V.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) finite = false; });
      const share = C.tremaShare(s, 3);
      if (share !== null && !Number.isFinite(share)) finite = false;
    }
    check("no NaN on a " + name + " frame", finite);
  }
  const s = C.start({ rng: rand });
  check("no area share for a flat frame", C.tremaShare(Object.assign({}, s, { quad: shapes.collinear }), 3) === null);
  equal("nothing is drawn when the steps are fewer than the digits",
    C.drawnCount(C.setSteps(C.setLength(s, 5, rand), 4), 4), 0);
  equal("a bad corner is refused", C.setCorner(s, 0, { x: NaN, y: 0 }), s);
}

done("sq-str-fsm");
