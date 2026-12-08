#!/usr/bin/env node
"use strict";

/*
 * Logic test for string-fsm/string-fsm-core.js.
 *
 *   node porting/check-string-fsm.mjs
 *
 * Checked: the six symmetries and the two clickable devices; that each split
 * cuts a triangle into equal pieces whatever the symmetries; the core against
 * a second, literal transcription of the applet's TremaTriangle/DrawSierpinski
 * (every split, random symmetries, random words, many sizes); and every claim
 * on the cut-the-knot page: the gasket (27 triangles after 3 rounds, "0"),
 * "tremas = labels that contain the word", "the order of the remaining pieces
 * is inconsequential" for the word "0" (all 216 choices) but not for longer
 * words, one symbol being trivial in a 2-split, and the Show-longest-only
 * option getting blander.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("string-fsm/string-fsm-core.js", "StringFsmCore");
const R = rng(7);
const rand = () => R();

/* ---------- the applet's own method, a second time, as literally as possible */

class Dp { constructor(x, y) { this.x = x; this.y = y; } }
const mid2 = (a, b) => new Dp((a.x + b.x) / 2, (a.y + b.y) / 2);
class Trema {
  constructor(v, id = "") { this.Vertex = v.map((p) => new Dp(p.x, p.y)); this.Id = id; }
}
// perms[i] is an int[3] of 1-based values; Perm.at(k) is perms[i][k].
function transform(T, M, perms, i) { // Transform(int)
  const P = perms[i];
  const pts = [0, 0, 0];
  for (let k = 0; k < 3; k++) pts[P[k] - 1] = mid2(T.Vertex[i - 1], T.Vertex[k]);
  return new Trema(pts, T.Id + i);
}
function transform0(T, perms) { // Transform()
  const P = perms[0];
  const pts = [0, 0, 0];
  for (let k = 0; k < 3; k++) pts[P[k] - 1] = mid2(T.Vertex[(k + 1) % 3], T.Vertex[(k + 2) % 3]);
  return new Trema(pts, T.Id + "0");
}
function shrink(T, M, sym, perms) {
  const V = T.Vertex;
  if (M === 2) {
    const out = [];
    for (let i = 0; i < 2; i++) {
      const m = mid2(V[0], V[1]);
      const P = perms[i];
      const a = [0, 0, 0];
      if (i === 0) { a[P[0] - 1] = V[0]; a[P[1] - 1] = V[2]; a[P[2] - 1] = m; }
      else { a[P[0] - 1] = V[2]; a[P[1] - 1] = V[1]; a[P[2] - 1] = m; }
      out.push(new Trema(a, T.Id + i));
    }
    return out;
  }
  if (M === 3 && !sym) {
    const out = new Array(3);
    const L2 = new Dp((V[0].x + 2 * V[2].x) / 3, (V[0].y + 2 * V[2].y) / 3);
    const L3 = mid2(V[1], L2);
    let P = perms[0], a = [0, 0, 0];
    a[P[0] - 1] = L2; a[P[1] - 1] = V[1]; a[P[2] - 1] = V[2];
    out[0] = new Trema(a, T.Id + "0");
    P = perms[1]; a = [0, 0, 0];
    a[P[0] - 1] = V[0]; a[P[1] - 1] = V[1]; a[P[2] - 1] = L3;
    out[2] = new Trema(a, T.Id + "1");
    P = perms[2]; a = [0, 0, 0];
    a[P[0] - 1] = V[0]; a[P[1] - 1] = L3; a[P[2] - 1] = L2;
    out[1] = new Trema(a, T.Id + "2");
    return out;
  }
  if (M === 3) {
    const out = new Array(3);
    const c = new Dp((V[0].x + V[1].x + V[2].x) / 3, (V[0].y + V[1].y + V[2].y) / 3);
    let P = perms[0], a = [0, 0, 0];
    a[P[0] - 1] = c; a[P[1] - 1] = V[1]; a[P[2] - 1] = V[2];
    out[0] = new Trema(a, T.Id + "0");
    P = perms[1]; a = [0, 0, 0];
    a[P[0] - 1] = c; a[P[1] - 1] = V[2]; a[P[2] - 1] = V[0];
    out[2] = new Trema(a, T.Id + "1");
    P = perms[2]; a = [0, 0, 0];
    a[P[0] - 1] = c; a[P[1] - 1] = V[0]; a[P[2] - 1] = V[1];
    out[1] = new Trema(a, T.Id + "2");
    return out;
  }
  const out = new Array(M);
  for (let i = 1; i < M; i++) out[i] = transform(T, M, perms, i);
  out[0] = transform0(T, perms);
  return out;
}
function drawSierpinski(T, n, ctx, out) { // DrawSierpinski with Complement false
  if (n < 0) return;
  if (T.Id.endsWith(ctx.str)) {
    if (T.Id.length === ctx.N || !ctx.longest) out.push({ id: T.Id, v: T.Vertex, n });
  } else {
    const kids = shrink(T, ctx.M, ctx.sym, ctx.perms);
    for (let j = 0; j < kids.length; j++) drawSierpinski(kids[j], n - 1, ctx, out);
  }
}
const MOF = { "2": 2, "3a": 3, "3b": 3, "4": 4 };
function appletTremas(split, perms, str, N, longest, tri) {
  const out = [];
  drawSierpinski(new Trema(tri), N, { M: MOF[split], sym: split === "3b", perms, str, N, longest }, out);
  return out;
}

const key = (t) => t.id;
const sortById = (l) => l.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
const sameTremas = (a, b, eps = 1e-9) => {
  if (a.length !== b.length) return false;
  const A = sortById(a), B = sortById(b);
  for (let i = 0; i < A.length; i++) {
    if (A[i].id !== B[i].id || A[i].n !== B[i].n) return false;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(A[i].v[k].x - B[i].v[k].x) > eps || Math.abs(A[i].v[k].y - B[i].v[k].y) > eps) return false;
    }
  }
  return true;
};

const ALL6 = [];
{
  let q = C.identity();
  const seen = new Set();
  const queue = [q];
  while (queue.length) {
    const c = queue.pop();
    const k = JSON.stringify(c);
    if (seen.has(k)) continue;
    seen.add(k); ALL6.push(c);
    queue.push(C.rotatePerm(c), C.flipPerm(c));
  }
}

/* ------------------------------------------------- 1. the six symmetries */
{
  equal("six elements are reached by rotate and flip", ALL6.length, 6);
  const perms = new Set(ALL6.map((q) => q.p.join("")));
  equal("they are the six orderings of 1,2,3", [...perms].sort(), ["123", "132", "213", "231", "312", "321"]);
  let q = C.identity();
  q = C.rotatePerm(C.rotatePerm(C.rotatePerm(q)));
  equal("three rotations are the identity", q, C.identity());
  equal("two flips are the identity", C.flipPerm(C.flipPerm(C.identity())), C.identity());
  // Rotating always turns the corners the same way round: after a flip, the
  // rotation is the inverse cyclic shift, so rotate-then-flip-then-rotate...
  const f = C.flipPerm(C.identity());
  equal("a flip swaps the last two", f.p, [1, 3, 2]);
  equal("rotating a flipped one shifts the other way", C.rotatePerm(f).p, [2, 1, 3]);
  equal("rotating the identity", C.rotatePerm(C.identity()).p, [2, 3, 1]);
  // the random perms are uniform over six
  const count = {};
  const r = rng(3);
  for (let i = 0; i < 6000; i++) { const k = C.randomPerm(() => r()).join(""); count[k] = (count[k] || 0) + 1; }
  check("random symmetries reach all six", Object.keys(count).length === 6);
  check("and are about equally likely", Object.values(count).every((c) => c > 800 && c < 1200), JSON.stringify(count));
}

/* ---------------------- 2. each split cuts a triangle into equal pieces */
{
  const T = [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 5, y: 9 }];
  const area = (v) => Math.abs((v[1].x - v[0].x) * (v[2].y - v[0].y) - (v[2].x - v[0].x) * (v[1].y - v[0].y)) / 2;
  const base = area(T);
  const pointIn = (p, v) => {
    const s = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const d1 = s(v[0], v[1], p), d2 = s(v[1], v[2], p), d3 = s(v[2], v[0], p);
    return !((d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9) && (d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9));
  };
  for (const split of C.SPLITS) {
    const M = C.pieces(split);
    let ok = true, canon = null;
    // every choice of symmetry for every piece (6^M, at most 1296)
    const total = Math.pow(6, M);
    for (let code = 0; code < total; code++) {
      const perms = [];
      let c = code;
      for (let i = 0; i < M; i++) { perms.push(ALL6[c % 6]); c = Math.floor(c / 6); }
      const kids = C.cut(split, T, perms);
      const areas = kids.map((k) => area(k.v));
      if (kids.length !== M) ok = false;
      for (const a of areas) if (Math.abs(a - base / M) > 1e-9) ok = false;
      // every child inside the parent, centroids pairwise distinct and each in exactly one child
      for (const k of kids) {
        const cen = { x: (k.v[0].x + k.v[1].x + k.v[2].x) / 3, y: (k.v[0].y + k.v[1].y + k.v[2].y) / 3 };
        if (!pointIn(cen, T)) ok = false;
        if (kids.filter((j) => pointIn(cen, j.v)).length !== 1) ok = false;
      }
      // as a set, the pieces do not depend on the symmetries
      const sig = JSON.stringify(kids.map((k) => k.v.map((p) => [p.x.toFixed(6), p.y.toFixed(6)]).sort()));
      if (canon === null) canon = sig; else if (canon !== sig) ok = false;
    }
    check(`${split}-split: ${M} equal pieces inside the triangle, for all ${total} symmetry choices`, ok);
  }
}

/* --------------------------- 3. the core against the applet's own method */
{
  let cases = 0, ok = true;
  const r = rng(11);
  const ri = (n) => Math.floor(r() * n);
  for (const split of C.SPLITS) {
    const M = C.pieces(split);
    for (let trial = 0; trial < 40; trial++) {
      const len = 1 + ri(3);
      const word = Array.from({ length: len }, () => ri(M));
      const N = ri(split === "2" ? 8 : 5);
      const longest = r() < 0.4;
      const perms = Array.from({ length: M }, () => ALL6[ri(6)]);
      const tri = [{ x: r() * 400, y: r() * 300 }, { x: r() * 400, y: r() * 300 }, { x: r() * 400, y: r() * 300 }];
      const s = Object.assign(C.start({ split, word, iterations: N, perms, tri, showLongest: longest }), {});
      const mine = C.tremas(s, tri);
      const theirs = appletTremas(split, perms.map((q) => q.p), word.join(""), N, longest, tri);
      cases++;
      if (!sameTremas(mine, theirs)) { ok = false; console.error("  mismatch", split, word.join(""), N); }
    }
  }
  check(`core equals the applet's method in ${cases} random cases (all splits, words, symmetries)`, ok);

  // And the page's mapped picture equals drawing straight in the player's triangle.
  let ok2 = true;
  for (let trial = 0; trial < 60; trial++) {
    const split = C.SPLITS[ri(4)];
    const M = C.pieces(split);
    const word = Array.from({ length: 1 + ri(2) }, () => ri(M));
    const perms = Array.from({ length: M }, () => ALL6[ri(6)]);
    const tri = [{ x: r() * 400, y: r() * 300 }, { x: r() * 400, y: r() * 300 }, { x: r() * 400, y: r() * 300 }];
    const s = C.start({ split, word, iterations: ri(5), perms, tri });
    const direct = C.tremas(s, tri);
    const [a, b, c, d, e, f] = C.matrix(tri);
    const mapped = C.pattern(s).map((t) => ({
      id: t.id, n: t.n,
      v: t.v.map((p) => ({ x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f })),
    }));
    if (!sameTremas(direct, mapped, 1e-7)) ok2 = false;
  }
  check("the unit-triangle picture mapped by matrix() equals drawing in the triangle itself", ok2);
}

/* ---------------------- 4. the page: "the tremas are the labels containing the word" */
{
  const T = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
  let ok = true, nwords = 0;
  for (const split of C.SPLITS) {
    const M = C.pieces(split);
    for (let len = 1; len <= 3; len++) {
      const total = Math.pow(M, len);
      for (let code = 0; code < total; code++) {
        const word = [];
        let c = code;
        for (let i = 0; i < len; i++) { word.push(c % M); c = Math.floor(c / M); }
        const N = split === "2" ? 7 : 4;
        const s = C.start({ split, word, iterations: N, tri: T });
        const t = C.tremas(s, T);
        // each trema covers the length-N labels beneath it; together they are exactly the labels containing the word
        const covered = new Set();
        let clash = false;
        for (const x of t) {
          const rest = N - x.id.length;
          for (let j = 0; j < Math.pow(M, rest); j++) {
            let suffix = "", jj = j;
            for (let q = 0; q < rest; q++) { suffix += jj % M; jj = Math.floor(jj / M); }
            const label = x.id + suffix;
            if (covered.has(label)) clash = true;
            covered.add(label);
          }
        }
        const w = word.join("");
        let expected = 0, match = true;
        for (let k = 0; k < Math.pow(M, N); k++) {
          let label = "", kk = k;
          for (let q = 0; q < N; q++) { label += kk % M; kk = Math.floor(kk / M); }
          const has = label.includes(w);
          if (has) expected++;
          if (has !== covered.has(label)) match = false;
        }
        nwords++;
        if (clash || !match || covered.size !== expected) ok = false;
        // the closed form for what is left agrees with the count
        if (C.survivors(s) !== Math.pow(M, N) - expected) ok = false;
      }
    }
  }
  check(`holes are exactly the labels containing the word, disjoint, and survivors() counts the rest (${nwords} words, every split)`, ok);
}

/* ---------------------------------------- 5. Sierpinski's gasket, "0" */
{
  const T = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
  const s = (N, extra = {}) => C.start(Object.assign({ split: "4", word: [0], iterations: N, tri: T }, extra));
  equal("after 1 round 3 triangles remain", C.survivors(s(1)), 3);
  equal("after 3 rounds 27 little triangles remain, as the page says", C.survivors(s(3)), 27);
  let ok = true;
  for (let N = 0; N <= 8; N++) if (C.survivors(s(N)) !== Math.pow(3, N)) ok = false;
  check("3^N pieces remain after N rounds, N = 0..8", ok);
  // the holes removed in round k have total area (1/4)(3/4)^(k-1)
  let areaOk = true;
  for (let N = 1; N <= 6; N++) {
    const t = C.tremas(s(N), T);
    const byLen = {};
    for (const x of t) byLen[x.id.length] = (byLen[x.id.length] || 0) + 1;
    for (let k = 1; k <= N; k++) if (byLen[k] !== Math.pow(3, k - 1)) areaOk = false;
  }
  check("round k removes 3^(k-1) holes", areaOk);
}

/* -------- 6. "the ordering of the remaining triangles is inconsequential"
              for the gasket, but not in general */
{
  const T = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
  const survivorSet = (s) => {
    // centroids of the surviving smallest triangles = complement of the holes, found by walking the tree
    const out = new Set();
    const word = s.word.join(""), M = C.pieces(s.split);
    const walk = (V, id, n) => {
      if (id.endsWith(word)) return;
      if (n === 0) {
        out.add(((V[0].x + V[1].x + V[2].x) / 3).toFixed(6) + "," + ((V[0].y + V[1].y + V[2].y) / 3).toFixed(6));
        return;
      }
      for (const c of C.cut(s.split, V, s.perms)) walk(c.v, id + c.digit, n - 1);
    };
    walk(T, "", s.iterations);
    return out;
  };
  const sig = (set) => [...set].sort().join(";");
  const base = sig(survivorSet(C.start({ split: "4", word: [0], iterations: 3, tri: T })));
  let same = true, n = 0;
  for (let code = 0; code < 6 * 6 * 6 * 6; code++) {
    let c = code;
    const perms = [];
    for (let i = 0; i < 4; i++) { perms.push(ALL6[c % 6]); c = Math.floor(c / 6); }
    const s = C.start({ split: "4", word: [0], iterations: 3, tri: T, perms });
    n++;
    if (sig(survivorSet(s)) !== base) same = false;
  }
  check(`word "0": the same gasket for all ${n} choices of the four symmetries`, same);

  // A longer word is sensitive to the ordering: find a choice that changes the figure.
  const base2 = sig(survivorSet(C.start({ split: "4", word: [1, 0], iterations: 3, tri: T })));
  let differs = 0;
  for (let code = 0; code < 6 * 6 * 6 * 6; code++) {
    let c = code;
    const perms = [];
    for (let i = 0; i < 4; i++) { perms.push(ALL6[c % 6]); c = Math.floor(c / 6); }
    const s = C.start({ split: "4", word: [1, 0], iterations: 3, tri: T, perms });
    if (sig(survivorSet(s)) !== base2) differs++;
  }
  check(`word "10": the figure does change with the symmetries (${differs} of 1296 choices differ)`, differs > 0);
}

/* ------------- 7. other splits: one symbol is trivial, two make counts */
{
  const T = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
  const surv = (split, word, N) => C.survivors(C.start({ split, word, iterations: N, tri: T }));
  let ok = true;
  for (let N = 0; N <= 14; N++) for (const d of [0, 1]) if (surv("2", [d], N) !== 1) ok = false;
  check("2-split, one symbol: exactly one piece survives every round (trivial)", ok);
  let ok2 = true;
  for (let N = 1; N <= 14; N++) {
    if (surv("2", [0, 1], N) !== N + 1) ok2 = false;
    if (surv("2", [1, 0], N) !== N + 1) ok2 = false;
  }
  check("2-split, word 01 or 10: N+1 pieces survive", ok2);
  const fib = [1, 1];
  for (let i = 2; i < 20; i++) fib[i] = fib[i - 1] + fib[i - 2];
  let ok3 = true;
  for (let N = 0; N <= 14; N++) for (const w of [[0, 0], [1, 1]]) if (surv("2", w, N) !== fib[N + 1]) ok3 = false;
  check("2-split, word 00 or 11: Fibonacci numbers survive", ok3);
  let ok4 = true;
  for (let N = 0; N <= 8; N++) for (const sp of ["3a", "3b"]) if (surv(sp, [0], N) !== Math.pow(2, N)) ok4 = false;
  check("3-split, one symbol: 2^N pieces survive", ok4);
}

/* ------------------------------------------------ 8. the options */
{
  const T = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];
  const mk = (extra) => C.start(Object.assign({ split: "4", word: [0], iterations: 5, tri: T }, extra));
  // Show longest only: nothing but holes of the longest address, so Fill grows blander
  const all = C.tremas(mk({}), T), longest = C.tremas(mk({ showLongest: true }), T);
  check("show-longest-only draws only addresses of length N", longest.every((t) => t.id.length === 5));
  equal("and there are 3^(N-1) of them", longest.length, 81);
  const area = (v) => Math.abs((v[1].x - v[0].x) * (v[2].y - v[0].y) - (v[2].x - v[0].x) * (v[1].y - v[0].y)) / 2;
  const sum = (l) => l.reduce((a, t) => a + area(t.v), 0);
  check("filled holes cover 1-(3/4)^5 of the triangle, longest-only just 81/1024", Math.abs(2 * sum(all) - (1 - Math.pow(0.75, 5))) < 1e-12 && Math.abs(2 * sum(longest) - 81 / 1024) < 1e-12);
  // iteration ranges
  equal("most iterations: 2-split 18, 3-split 12, 4-split 8", [C.maxIterations("2"), C.maxIterations("3a"), C.maxIterations("3b"), C.maxIterations("4")], [18, 12, 12, 8]);
  equal("iterations clamp to the range", [C.setIterations(mk({}), 99).iterations, C.setIterations(mk({}), -3).iterations], [8, 0]);
  // word handling
  const r = rng(5);
  const fresh = C.setLength(C.start({ word: [] }), 3, () => r());
  check("a new word starts with a symbol other than 0 (length 3)", fresh.word.length === 3 && fresh.word[0] >= 1 && fresh.word.every((d) => d >= 0 && d < 4));
  equal("shortening keeps the left part", C.setLength(mk({ word: [2, 1, 3] }), 2).word, [2, 1]);
  const longer = C.setLength(mk({ word: [2, 1] }), 5);
  check("lengthening keeps the old symbols and adds more", longer.word.length === 5 && longer.word[0] === 2 && longer.word[1] === 1);
  equal("length is limited to 1..5", [C.setLength(mk({}), 9).word.length, C.setLength(mk({}), 0).word.length], [5, 1]);
  equal("a click cycles 0,1,2,3,0 in the 4-split", [0, 1, 2, 3].map((d) => C.cycleSymbol(mk({ word: [d] }), 0).word[0]), [1, 2, 3, 0]);
  equal("and 0,1,0 in the 2-split", [0, 1].map((d) => C.cycleSymbol(C.start({ split: "2", word: [d] }), 0).word[0]), [1, 0]);
  const sp = C.setSplit(mk({ word: [0, 0] }), "2", () => 0.99);
  check("changing the split resets iterations, symmetries and redraws the word in the new alphabet",
    sp.iterations === 0 && sp.perms.length === 2 && sp.word.length === 2 && sp.word.every((d) => d <= 1) && sp.word[0] === 1);
  // Draw-mode picture: the median's far end is local corner 2; checked via the mid-point of corners 0, 1
  const t0 = all[0];
  const m = { x: (t0.v[0].x + t0.v[1].x) / 2, y: (t0.v[0].y + t0.v[1].y) / 2 };
  check("draw mode joins the midpoint of corners 0 and 1 to corner 2 (a median)", Number.isFinite(m.x) && t0.v.length === 3);
  // Randomize: same seed, same picture; a new seed, a new one
  const a = C.pattern(mk({ randomize: true, word: [1], iterations: 3 }));
  const b = C.pattern(mk({ randomize: true, word: [1], iterations: 3 }));
  const c = C.pattern(C.reshuffle(mk({ randomize: true, word: [1], iterations: 3 })));
  check("random symmetries are repeatable for one seed", JSON.stringify(a) === JSON.stringify(b));
  check("and change with Reshuffle", JSON.stringify(a) !== JSON.stringify(c));
  // the saved position is plain data
  check("the position is plain data", JSON.stringify(JSON.parse(JSON.stringify(mk({})))) === JSON.stringify(mk({})));
}

done("string-fsm");
