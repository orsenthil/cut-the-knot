#!/usr/bin/env node
"use strict";

/*
 * Logic test for sard-construction/sard-construction-core.js.
 *
 *   node porting/check-sard-construction.mjs
 *
 * 1. A second transcription of the applet's methods, written straight from the
 *    bytecode (SardConstructionCanvas, GeoSDoub, LineID), compared with the
 *    core for every N from 1 to 20 over every position of A under the opening
 *    segment, and over a grid of other segments.
 * 2. Every claim made on the page, in exact integer arithmetic (BigInt), on
 *    level segments and on slanted ones: the cut is BC / (N + 1); N copies give
 *    N + 1 parts, not N; the claims of the "Explanation" page the applet's page
 *    links to; and the link with Al-Nayrizi's construction.
 * 3. The degenerate cases and the moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sard-construction/sard-construction-core.js", "SardConstructionCore");

/* ------------------------------------------------ the applet, a second time */

// GeoSDoub.Intersect, local variable for local variable. NaN, as the applet.
function Intersect(a, b, c, d) {
  const d4 = a.y - b.y, d6 = b.x - a.x, d8 = a.x * b.y - a.y * b.x;
  const d10 = c.y - d.y, d12 = d.x - c.x, d14 = c.x * d.y - c.y * d.x;
  const d16 = d6 * d14 - d12 * d8, d18 = d8 * d10 - d14 * d4, d20 = d4 * d12 - d10 * d6;
  if (Math.abs(d20) < 1) return { x: NaN, y: NaN };
  return { x: d16 / d20, y: d18 / d20 };
}

// DrawLineThroughC followed by the rest of Draw.
function Draw(A, B, Cp, N) {
  const Q = { x: Cp.x, y: Cp.y };
  let at = { x: Q.x, y: Q.y };
  const copies = [], twoTicks = [];
  for (let i = 0; i < N; i++) {
    const nx = { x: at.x + (B.x - A.x), y: at.y + (B.y - A.y) };
    copies.push(nx);
    twoTicks.push([at, nx]);
    at = nx;
  }
  Q.x = at.x;
  Q.y = at.y;
  const M = Intersect(A, Q, B, Cp);
  const hint = [], threeTicks = [];
  let prev = M;
  for (let i = 1; i < N; i++) {
    const p = { x: M.x + ((Cp.x - M.x) * i) / N, y: M.y + ((Cp.y - M.y) * i) / N };
    hint.push(p);
    threeTicks.push([prev, p]);
    prev = p;
  }
  threeTicks.push([prev, Cp], [B, M]);
  twoTicks.push([A, B]);
  return { Q, M, copies, hint, twoTicks, threeTicks };
}

// LineID(2, 4, 4).Mark(g, n, p, q)
function Mark(n, p, q) {
  const d = Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  const l6 = (p.y - q.y) / d, l8 = (q.x - p.x) / d, l10 = (p.x - q.x) / d, l12 = (p.y - q.y) / d;
  let l14 = (p.x + q.x) / 2, l16 = (p.y + q.y) / 2;
  l14 = l14 - 4 * Math.trunc(n / 2) * l10;
  l16 = l16 - 4 * Math.trunc(n / 2) * l12;
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push([{ x: l14 + l6 * 4, y: l16 + l8 * 4 }, { x: l14 - l6 * 4, y: l16 - l8 * 4 }]);
    l14 += l10 * 4;
    l16 += l12 * 4;
  }
  return out;
}

const near = (p, q, eps = 1e-7) => Math.abs(p.x - q.x) < eps && Math.abs(p.y - q.y) < eps;
const allNear = (a, b) => a.length === b.length && a.every((p, i) => near(p, b[i]));

function agrees(A, B, Cp, n) {
  const g = C.construct({ A, B, C: Cp, n });
  const j = Draw(A, B, Cp, n);
  if (!near(g.Q, j.Q) || !allNear(g.chain.slice(1), j.copies)) return false;
  if (Number.isNaN(j.M.x)) return g.M === null && g.marks.length === 0 && g.cuts.length === 0;
  return g.M !== null && near(g.M, j.M) && allNear(g.marks, j.hint);
}

/* --------------------------------------- exact arithmetic for the claims */

// The same intersection in BigInt: the point is (nx / den, ny / den).
function exactMeet(a, b, c, d) {
  const [ax, ay, bx, by, cx, cy, dx, dy] = [a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y].map(BigInt);
  const p = ay - by, q = bx - ax, r = ax * by - ay * bx;
  const s = cy - dy, t = dx - cx, u = cx * dy - cy * dx;
  const den = p * t - s * q;
  if (den === 0n) return null;
  return { nx: q * u - t * r, ny: r * s - u * p, den };
}
/** Is the meeting point exactly b + (num/den) (c - b)? */
function isAt(m, b, c, num, den) {
  const N = BigInt(num), D = BigInt(den);
  return m !== null &&
    m.nx * D === m.den * (BigInt(b.x) * D + N * BigInt(c.x - b.x)) &&
    m.ny * D === m.den * (BigInt(b.y) * D + N * BigInt(c.y - b.y));
}
const along = (p, v, k) => ({ x: p.x + k * v.x, y: p.y + k * v.y });
const minus = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const crossOf = (u, v) => u.x * v.y - u.y * v.x;

/* ------------------------------------------------------- 1. the opening */

{
  const s = C.start();
  // init() for a 400 by 350 canvas, integer divisions as in the bytecode.
  const w = 400, h = 350, y = Math.trunc((h * 2) / 3);
  equal("the opening points are init()'s", [s.A, s.B, s.C], [
    { x: w / 2 - Math.trunc(w / 5), y: y + Math.trunc(h / 6) },
    { x: w / 2 - Math.trunc(w / 4), y },
    { x: w / 2 + Math.trunc((w * 2) / 7), y },
  ]);
  equal("N starts at 3, ranges over 1..20, both boxes unticked",
    [s.n, C.MIN_N, C.MAX_N, s.names, s.hint], [3, 1, 20, false, false]);
  check("a new picture is not finished", C.result(s) === null);
  const g = C.construct(s);
  check("at the start every copy is on the board", g.offBoard === 0 && g.parts === 4);
}

/* ---------------------------------------- 2. core against the transcription */

{
  const s = C.start();
  let bad = 0, count = 0;
  for (let x = C.MARGIN; x <= C.WIDTH - C.MARGIN; x += 2) {
    for (let y = C.MARGIN; y <= C.HEIGHT - C.MARGIN; y++) {
      for (let n = 1; n <= 20; n += (x % 10 === 0 ? 1 : 19)) {
        count++;
        if (!agrees({ x, y }, s.B, s.C, n)) bad++;
      }
    }
  }
  check("every position of A under the opening segment agrees with the applet", bad === 0 && count > 200000,
    `${bad} of ${count}`);

  bad = 0;
  count = 0;
  const xs = [8, 9, 57, 100, 199, 200, 314, 392], ys = [8, 100, 232, 233, 234, 342];
  for (const bx of xs) for (const cx of xs) for (const level of ys) {
    for (const ax of xs) for (const ay of ys) for (let n = 1; n <= 20; n++) {
      count++;
      if (!agrees({ x: ax, y: ay }, { x: bx, y: level }, { x: cx, y: level }, n)) bad++;
    }
  }
  check("a grid of segments, with B = C and A level included, agrees with the applet", bad === 0 && count === 8 * 8 * 6 * 8 * 6 * 20,
    `${bad} of ${count}`);

  bad = 0;
  for (let n = 1; n <= 20; n++) {
    const g = C.construct({ A: s.A, B: s.B, C: s.C, n });
    const j = Draw(s.A, s.B, s.C, n);
    const t = C.hintTicks(g);
    const mine2 = t.two.flatMap(([p, q]) => C.ticks(p, q, 2));
    const mine3 = t.three.flatMap(([p, q]) => C.ticks(p, q, 3));
    // The applet draws the same strokes in another order, so compare sorted.
    const key = (l) => l.map((st) => st.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`).join(" ")).sort();
    const theirs2 = j.twoTicks.flatMap(([p, q]) => Mark(2, p, q));
    const theirs3 = j.threeTicks.flatMap(([p, q]) => Mark(3, p, q));
    if (JSON.stringify(key(mine2)) !== JSON.stringify(key(theirs2))) bad++;
    if (JSON.stringify(key(mine3)) !== JSON.stringify(key(theirs3))) bad++;
  }
  check("the hint's equal-length strokes are LineID's, for every N", bad === 0, `${bad}`);
  equal("a segment of no length gets no strokes", C.ticks({ x: 5, y: 5 }, { x: 5, y: 5 }, 3), []);
}

/* ------------------------------------------- 3. the claims, in exact terms */

// Level segments (all the page can show) and slanted ones.
const triples = [];
{
  for (const bx of [8, 100, 233, 392]) for (const cx of [9, 100, 314, 391]) for (const level of [8, 233, 342]) {
    if (bx === cx) continue;
    for (const ax of [8, 101, 120, 392]) for (const ay of [9, 232, 234, 291, 341]) {
      if (ay !== level) triples.push([{ x: ax, y: ay }, { x: bx, y: level }, { x: cx, y: level }]);
    }
  }
  const r = rng(7);
  const p = () => ({ x: Math.floor(r() * 801) - 400, y: Math.floor(r() * 801) - 400 });
  let slanted = 0;
  while (slanted < 2000) {
    const A = p(), B = p(), Cp = p();
    if (B.y !== Cp.y && crossOf(minus(A, B), minus(Cp, B)) !== 0) { triples.push([A, B, Cp]); slanted++; }
  }
}

{
  let cut = 0, parts = 0, notN = 0, similar = 0, inside = 0, sides = 0, count = 0;
  for (const [A, B, Cp] of triples) {
    for (let n = 1; n <= 20; n++) {
      count++;
      const Q = along(Cp, minus(B, A), n);
      const m = exactMeet(A, Q, B, Cp);
      if (!isAt(m, B, Cp, 1, n + 1)) cut++;
      // N + 1 equal parts: C - M is exactly N times M - B.
      for (let k = 1; k <= n + 1; k++) {
        // M + (C - M)(k - 1)/N = B + k/(N + 1) (C - B)
        const lhsNum = BigInt(n - (k - 1)) * m.nx + BigInt(k - 1) * BigInt(Cp.x) * m.den;
        if (lhsNum * BigInt(n + 1) !== m.den * BigInt(n) * BigInt(B.x * (n + 1) + k * (Cp.x - B.x))) parts++;
      }
      if (isAt(m, B, Cp, 1, n)) notN++;
      // AM : MQ = 1 : N as well, and AB : CQ = 1 : N.
      if (!isAt(m, A, Q, 1, n + 1)) similar++;
      const ab = minus(B, A), cq = minus(Q, Cp);
      if (cq.x !== n * ab.x || cq.y !== n * ab.y) similar++;
      // A and Q lie on opposite sides of line BC.
      if (Math.sign(crossOf(minus(A, B), minus(Cp, B))) !== -Math.sign(crossOf(minus(Q, B), minus(Cp, B)))) sides++;
      if (!(Math.abs(Number(m.nx) / Number(m.den) - (B.x + (Cp.x - B.x) / (n + 1))) < 1e-7)) inside++;
    }
  }
  check("BM is exactly BC / (N + 1), level and slanted, N = 1..20", cut === 0 && count > 50000, `${cut} of ${count}`);
  check("stepping MC into N parts cuts BC into N + 1 equal parts", parts === 0, `${parts}`);
  check("with N copies the cut is never BC / N: the number set is one less than the parts", notN === 0, `${notN}`);
  check("triangles ABM and QCM are similar with ratio 1 : N", similar === 0, `${similar}`);
  check("A and Q are on opposite sides of BC", sides === 0, `${sides}`);
  check("the exact point agrees in decimals, strictly inside BC", inside === 0, `${inside}`);
}

{
  // The core on the page's own level segments, against the same exact fraction.
  let bad = 0;
  for (const [A, B, Cp] of triples.filter((t) => t[1].y === t[2].y)) {
    for (let n = 1; n <= 20; n++) {
      const g = C.construct({ A, B, C: Cp, n });
      const want = (k) => ({ x: B.x + (k * (Cp.x - B.x)) / (n + 1), y: B.y });
      if (g.cuts.length !== n + 2 || g.cuts.some((p, k) => !near(p, want(k)))) bad++;
    }
  }
  check("the core's cuts are k/(N+1) of BC wherever A is", bad === 0, `${bad}`);
}

{
  // The linked explanation: to get n equal parts, make BD = (n - 1) AC.
  let bad = 0, more = 0, frac = 0, count = 0;
  for (const [A, B, Cp] of triples) {
    const u = minus(B, A);
    for (let parts = 2; parts <= 21; parts++) {
      count++;
      if (!isAt(exactMeet(A, along(Cp, u, parts - 1), B, Cp), B, Cp, 1, parts)) bad++;
    }
    // "1/(2.5)": scale by 2 so that the second length is exactly 1.5 times the first.
    for (const [p, q] of [[3, 2], [1, 2], [7, 3], [1, 5]]) {
      const far = { x: Cp.x * q - B.x * (q - 1), y: Cp.y * q - B.y * (q - 1) }; // C stretched q times from B
      const A2 = { x: B.x - u.x * q, y: B.y - u.y * q };                        // AB stretched q times
      const D = along(far, u, p);                                               // CD = (p/q) * (qu)
      if (!isAt(exactMeet(A2, D, B, far), B, far, q, p + q)) frac++;
    }
    // Same side as A, BD = (1 - 1/n) AC: the line meets BC produced at n times BC.
    // In the page's letters: segment from B to C, with the lengths scaled by n.
    for (let n = 2; n <= 20; n++) {
      const nu = { x: n * u.x, y: n * u.y };
      const A3 = minus(B, nu);                  // BA3 is n u long
      const D = minus(Cp, { x: (n - 1) * u.x, y: (n - 1) * u.y }); // same side as A3
      if (!isAt(exactMeet(A3, D, B, Cp), B, Cp, n, 1)) more++;
    }
  }
  check("linked explanation: n - 1 copies give a cut at 1/n, n = 2..21, parallels at any angle", bad === 0 && count > 50000, `${bad}`);
  check("linked explanation: a length p/q times as long gives the cut 1/(1 + p/q), e.g. 1/2.5", frac === 0, `${frac}`);
  check("linked explanation: same side with (1 - 1/n) gives n times the segment", more === 0, `${more}`);
}

{
  // Al-Nayrizi: marks B_i = B + i(A - B), C_j = C - j(A - B), B_i joined to C_(N+1-i).
  let first = 0, rest = 0;
  for (const [A, B, Cp] of triples.slice(0, 1500)) {
    for (let n = 1; n <= 20; n++) {
      const d = minus(A, B);
      const B1 = along(B, d, 1), CN = along(Cp, d, -n);
      const Q = along(Cp, minus(B, A), n);
      if (B1.x !== A.x || B1.y !== A.y || CN.x !== Q.x || CN.y !== Q.y) first++;
      for (let i = 1; i <= n; i++) {
        if (!isAt(exactMeet(along(B, d, i), along(Cp, d, -(n + 1 - i)), B, Cp), B, Cp, i, n + 1)) rest++;
      }
    }
  }
  check("line AQ is exactly the first of Al-Nayrizi's N joining lines", first === 0, `${first}`);
  check("Al-Nayrizi's i-th line makes the i-th cut", rest === 0, `${rest}`);
}

{
  // N = 1: ABQC is a parallelogram and M halves both diagonals.
  let bad = 0;
  for (const [A, B, Cp] of triples) {
    const Q = along(Cp, minus(B, A), 1);
    const m = exactMeet(A, Q, B, Cp);
    if (!isAt(m, B, Cp, 1, 2) || !isAt(m, A, Q, 1, 2)) bad++;
  }
  check("one copy halves BC (and AQ)", bad === 0, `${bad}`);
}

/* ------------------------------------------------------ 4. degenerate cases */

{
  let level = 0, empty = 0, one = 0;
  for (let n = 1; n <= 20; n++) {
    for (let x = 8; x <= 392; x++) {
      const g = C.construct({ A: { x, y: 233 }, B: { x: 100, y: 233 }, C: { x: 314, y: 233 }, n });
      if (g.M !== null || g.problem !== "level" || g.cuts.length || g.marks.length) level++;
      for (const y of [232, 234]) {
        const h = C.construct({ A: { x, y }, B: { x: 100, y: 233 }, C: { x: 314, y: 233 }, n });
        if (!h.M || h.problem || !near(h.M, { x: 100 + 214 / (n + 1), y: 233 })) one++;
      }
      const e = C.construct({ A: { x, y: 100 }, B: { x, y: 233 }, C: { x, y: 233 }, n });
      if (e.M !== null || e.problem !== "no-segment") empty++;
    }
  }
  check("A level with BC: no single crossing point, at every x and N", level === 0, `${level}`);
  check("A one unit off the level: the cut is still exact", one === 0, `${one}`);
  check("B on C: nothing to divide", empty === 0, `${empty}`);
  // The same on a slant, in the applet's own method: collinear gives NaN, one unit off does not.
  let slant = 0;
  const B = { x: 11, y: 17 }, step = { x: 7, y: 3 };
  for (let k = -20; k <= 20; k++) {
    for (let n = 1; n <= 20; n++) {
      const Cp = along(B, step, 9), A = along(B, step, k);
      if (!Number.isNaN(Draw(A, B, Cp, n).M.x)) slant++;
      const off = { x: A.x, y: A.y + 1 };
      if (!near(Draw(off, B, Cp, n).M, along(B, step, 9 / (n + 1)))) slant++;
    }
  }
  check("on a slant too: A on line BC gives no point, one unit off gives BC/(N+1)", slant === 0, `${slant}`);
}

{
  // The tip: a short AB keeps all twenty copies on the board; the opening one does not.
  const open = C.construct(C.start({ n: 20 }));
  equal("at the opening points with N = 20, 16 copies end off the board", open.offBoard, 16);
  const short = C.construct(C.start({ n: 20, A: { x: 100, y: 244 } }));
  equal("with A just under B all 20 copies are on the board", short.offBoard, 0);
  check("and the cut is still exact there", near(short.M, { x: 100 + 214 / 21, y: 233 }));
}

/* ----------------------------------------------------------------- 5. moves */

{
  const s = C.start();
  const b = C.move(s, { type: "point", name: "B", x: 90, y: 200 });
  equal("dragging B takes C to the same height, C keeps its x", [b.B, b.C, b.A], [{ x: 90, y: 200 }, { x: 314, y: 200 }, s.A]);
  const c = C.move(s, { type: "point", name: "C", x: 300, y: 150 });
  equal("dragging C takes B to the same height", [c.B, c.C], [{ x: 100, y: 150 }, { x: 300, y: 150 }]);
  const a = C.move(s, { type: "point", name: "A", x: 50.4, y: 60.6 });
  equal("dragging A moves only A, in whole units", [a.A, a.B, a.C], [{ x: 50, y: 61 }, s.B, s.C]);
  equal("points stay on the board", C.move(s, { type: "point", name: "A", x: -999, y: 999 }).A, { x: 8, y: 342 });
  equal("the given state is not changed", s, C.start());
  check("a change makes the demo explored", C.result(a) === "done" && a.moves === 1);
  const refused = [
    { type: "n", value: 0 }, { type: "n", value: 21 }, { type: "n", value: 2.5 }, { type: "n", value: 3 },
    { type: "point", name: "M", x: 1, y: 1 }, { type: "point", name: "A", x: NaN, y: 1 },
    { type: "point", name: "A", x: s.A.x, y: s.A.y }, { type: "names", value: "yes" }, { type: "hint", value: false },
    { type: "jump" }, null,
  ];
  check("moves out of range or changing nothing are refused", refused.every((m) => C.move(s, m) === null));
  let t = s, ok = true;
  for (let n = 4; n <= 20; n++) { t = C.move(t, { type: "n", value: n }); ok = ok && !!t; }
  for (let n = 19; n >= 1; n--) { t = C.move(t, { type: "n", value: n }); ok = ok && !!t; }
  check("every N from 1 to 20 can be reached", ok && t.n === 1);
  t = C.move(C.move(a, { type: "hint", value: true }), { type: "reset" });
  equal("reset restores points and N, keeps the ticks", [t.A, t.n, t.hint], [s.A, 3, true]);
  check("every listed move is accepted", C.legalMoves(a).every((m) => C.move(a, m) !== null));
  const given = C.start({ C: { x: 300, y: 120 }, n: 7 });
  equal("start keeps BC level", [given.B, given.C, given.n], [{ x: 100, y: 120 }, { x: 300, y: 120 }, 7]);
  const r = rng(3);
  let w = C.start(), broken = 0;
  for (let i = 0; i < 20000; i++) {
    const name = "ABC"[Math.floor(r() * 3)];
    w = C.move(w, { type: "point", name, x: r() * 500 - 50, y: r() * 450 - 50 }) || w;
    if (w.B.y !== w.C.y) broken++;
    if (!agrees(w.A, w.B, w.C, 1 + (i % 20))) broken++;
  }
  check("20000 random drags keep BC level and agree with the applet", broken === 0, `${broken}`);
}

done("sard-construction");
