#!/usr/bin/env node
"use strict";

/*
 * Logic test for square-in-chair/square-in-chair-core.js.
 *
 *   node porting/check-square-in-chair.mjs
 *
 * A second transcription of the applet's own methods (ComputeC, Compute,
 * FindShift, UpgradePoints and the GeoSDoub routines they call) is written
 * here straight from the bytecode and compared with the core over a grid of
 * hypotenuses and angles, over every degree of the C circle, and over a sweep
 * of horizontal positions. Then each claim on the applet's page is tested,
 * including the one that is false (which triangles are similar) and the slip
 * in McWorter's last sentence. Degenerate shapes must give no NaN.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("square-in-chair/square-in-chair-core.js", "SquareInChairCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (p, q, e = 1e-6) => dist(p, q) <= e;
const HALF = Math.PI / 2;
const finite = (o) => Object.values(o).every((v) =>
  v === null || typeof v === "boolean" || (typeof v === "number" ? Number.isFinite(v) : finite(v)));

/* --------------------------------------------- the applet's methods, literally */

const J = {
  rotate(a, b, t, d) {
    const co = Math.cos(t), si = Math.sin(t);
    return P(a.x + co * (b.x - a.x) - d * si * (b.y - a.y), a.y + d * si * (b.x - a.x) + co * (b.y - a.y));
  },
  intersect(p0, p1, p2, p3) {
    const l4 = p0.y - p1.y, l6 = p1.x - p0.x, l8 = p0.x * p1.y - p0.y * p1.x;
    const l10 = p2.y - p3.y, l12 = p3.x - p2.x, l14 = p2.x * p3.y - p2.y * p3.x;
    const l16 = l6 * l14 - l12 * l8, l18 = l8 * l10 - l14 * l4, l20 = l4 * l12 - l10 * l6;
    if (Math.abs(l20) < 1) return P(NaN, NaN);
    return P(l16 / l20, l18 / l20);
  },
  sq: (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2,
  angle(v, p, q) {
    const l = J.sq(v, p) + J.sq(v, q) - J.sq(p, q);
    return Math.acos(l / 2 / dist(v, p) / dist(v, q));
  },
  orient: (a, b, c) => (c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y) > 0 ? 1 : -1),
  bisector(v, p, q) { return J.intersect(v, J.rotate(v, p, J.angle(v, p, q) / 2, J.orient(v, p, q)), p, q); },
  parallel: (a, b, c) => P(a.x + 100 * (b.x - c.x), a.y + 100 * (b.y - c.y)),
  computeC(A, B, t) { return J.intersect(A, J.rotate(A, B, t, -1), B, J.rotate(B, A, HALF - t, 1)); },
  compute(A, B, Cc) {
    const o = {
      K: J.rotate(B, Cc, HALF, 1), E: J.rotate(Cc, B, HALF, -1), X: J.rotate(Cc, A, HALF, 1),
      F: J.rotate(A, Cc, HALF, -1), P: J.rotate(B, A, HALF, -1), Q: J.rotate(A, B, HALF, 1),
    };
    o.M = J.bisector(Cc, A, B);
    o.R = J.intersect(o.M, J.parallel(o.M, Cc, B), A, Cc);
    o.S = J.intersect(o.M, J.parallel(o.M, A, Cc), B, Cc);
    return o;
  },
  shift(A, B, Cc, width) {
    const g = (A.x + B.x + Cc.x) / 3;
    const s = width - 2 * g;
    return Math.abs(s) < 4 ? 0 : s;
  },
  circle(A, B, Cc) {
    const m1 = P((A.x + B.x) / 2, (A.y + B.y) / 2), m2 = P((B.x + Cc.x) / 2, (B.y + Cc.y) / 2);
    const n1 = P(m1.x + (B.y - A.y), m1.y - (B.x - A.x)), n2 = P(m2.x + (Cc.y - B.y), m2.y - (Cc.x - B.x));
    const o = J.intersect(m1, n1, m2, n2);
    return { o, r: (dist(o, A) + dist(o, B) + dist(o, Cc)) / 3 };
  },
};

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  check("A starts at (w/8, 9h/15)", s.A.x === 75 && s.A.y === 216);
  check("B starts at (w/2 - w/8 - 20, 9h/15)", s.B.x === 205 && s.B.y === 216);
  check("angle at A is 30 degrees", s.angle === Math.PI / 6 && Math.abs(J.angle(s.A, s.B, s.C) - Math.PI / 6) < 1e-12);
  check("C starts where the applet's ComputeC puts it", near(s.C, J.computeC(s.A, s.B, Math.PI / 6), 1e-9));
  check("C is above AB and A, B keep their names", s.C.y < 216 && J.orient(s.A, s.B, s.C) === -1);
  check("at the start the two drawings are apart", C.result(s) === null && C.shift(s) > 200);
}

/* ------------------------------ 2. core against the transcription, on a grid */

const shapes = [];
{
  let bad = 0, n = 0;
  for (const len of [20, 80, 130, 250, 400]) {
    for (let turn = 0; turn < 360; turn += 15) {
      for (let deg = 3; deg <= 87; deg += 3) {
        const A = P(300 - len / 2 * Math.cos(turn * Math.PI / 180), 180 - len / 2 * Math.sin(turn * Math.PI / 180));
        const B = P(600 - A.x, 360 - A.y);
        const t = deg * Math.PI / 180;
        const s = { A, B, C: C.computeC(A, B, t), angle: t };
        const jc = J.computeC(A, B, t);
        const o = J.compute(A, B, jc);
        const f = C.figure(s);
        n++;
        if (!near(s.C, jc) || ["K", "E", "X", "F", "P", "Q", "M", "R", "S"].some((k) => !near(f[k], o[k], 1e-5))) bad++;
        if (Math.abs(C.shift(s) - J.shift(A, B, jc, 600)) > 1e-9) bad++;
        shapes.push({ s, f });
      }
    }
  }
  check(`ComputeC, Compute and FindShift agree on ${n} triangles`, bad === 0, `${bad} differ`);
}

{
  // FindShift across every quarter unit of horizontal position.
  let bad = 0, together = 0;
  const s0 = C.start();
  for (let dx = -150; dx <= 450; dx += 0.25) {
    const s = C.translate(s0, dx, 0);
    if (Math.abs(C.shift(s) - J.shift(s.A, s.B, s.C, 600)) > 1e-9) bad++;
    if (C.shift(s) === 0) together++;
  }
  check("the snap to the middle matches the applet at every position", bad === 0);
  check("the drawings meet over a window of centroids 4 units wide", together >= 15 && together <= 16, String(together));
  const t = C.bringTogether(s0);
  check("bringTogether lays the copy on the original", C.shift(t) === 0 && C.result(t) === "done");
  check("a keyboard step of 3 cannot jump over the window", 3 < C.SNAP);
  const g = C.centroid(s0), copyAt = g.x + C.shift(s0);
  check("the copy's centroid mirrors the original's", Math.abs(copyAt - (600 - g.x)) < 1e-9);
}

{
  // Dragging A or B: C follows with the same angle at A.
  const rand = rng(7);
  let bad = 0;
  let s = C.start();
  for (let i = 0; i < 4000; i++) {
    const name = rand() < 0.5 ? "A" : "B";
    const p = P(6 + rand() * 588, 6 + rand() * 348);
    s = C.dragVertex(s, name, p);
    if (!near(s[name], p)) bad++;
    if (dist(s.A, s.B) > 2 && !near(s.C, J.computeC(s.A, s.B, s.angle), 1e-6)) bad++;
    if (Math.abs(s.angle - Math.PI / 6) > 1e-12) bad++;
  }
  check("4000 random drags of A and B follow the applet's ComputeC", bad === 0, String(bad));
}

{
  // Dragging C: onto the circumcircle of the press, then angle, then the swap.
  let bad = 0, swaps = 0, n = 0;
  const base = C.start();
  for (let deg = 0; deg < 360; deg++) {
    for (const reach of [0.3, 1, 2.5]) {
      const mid = P(140, 216), t = (deg + 0.37) * Math.PI / 180;
      const p = P(mid.x + 65 * reach * Math.cos(t), mid.y + 65 * reach * Math.sin(t));
      const circ = J.circle(base.A, base.B, base.C);
      const d = dist(p, circ.o);
      const jc = P((p.x - circ.o.x) * circ.r / d + circ.o.x, (p.y - circ.o.y) * circ.r / d + circ.o.y);
      if (dist(jc, base.A) < 1.01 || dist(jc, base.B) < 1.01) continue;
      let jA = base.A, jB = base.B;
      let jt = J.angle(jA, jB, jc);
      if (J.orient(jA, jB, jc) === 1) { [jA, jB] = [jB, jA]; swaps++; jt = J.angle(jA, jB, jc); /* the release event */ }
      const s = C.dragVertex(base, "C", p);
      n++;
      if (!near(s.C, jc) || !near(s.A, jA) || !near(s.B, jB) || Math.abs(s.angle - jt) > 1e-6) bad++;
      if (J.orient(s.A, s.B, s.C) !== -1) bad++;
    }
  }
  check(`C dragged all round the circle (${n} places) matches the applet`, bad === 0, String(bad));
  check("half of those places swap the names A and B", swaps > n * 0.45 && swaps < n * 0.55);
}

/* ---------------------------------------------------- 3. the page's claims */

{
  let rafters = 0, equal = 0, onAB = 0, formula = 0, bis = 0, perp = 0, ratio = 0, square = 0;
  for (const { s, f } of shapes) {
    const S = f.crossS, R = f.crossR;
    if (!S || !R || !near(S, f.S, 1e-6) || !near(R, f.R, 1e-6)) rafters++;
    if (Math.abs(dist(s.C, R) - dist(s.C, S)) > 1e-6) equal++;
    if (Math.abs(dist(s.C, R) - f.a * f.b / (f.a + f.b)) > 1e-6) formula++;
    const M = P(R.x + S.x - s.C.x, R.y + S.y - s.C.y); // fourth corner of the square
    const off = (M.x - s.A.x) * (s.B.y - s.A.y) - (M.y - s.A.y) * (s.B.x - s.A.x);
    if (Math.abs(off) / f.c > 1e-6 || dist(s.A, M) + dist(M, s.B) - f.c > 1e-6) onAB++;
    if (Math.abs(J.angle(s.C, s.A, M) - Math.PI / 4) > 1e-6) bis++;
    if (Math.abs(dist(M, R) - dist(s.C, S)) > 1e-6 || Math.abs(dist(M, S) - dist(s.C, R)) > 1e-6) square++;
    const bs = dist(s.B, S);
    if (Math.abs(bs / f.a - dist(S, s.C) / f.b) > 1e-8 || Math.abs(bs / dist(M, S) - f.a / f.b) > 1e-6) ratio++;
    // R on line BF and S on line AK (McWorter).
    const line = (p, q, x) => Math.abs((x.x - p.x) * (q.y - p.y) - (x.y - p.y) * (q.x - p.x)) / dist(p, q);
    if (line(s.B, f.F, f.R) > 1e-6 || line(s.A, f.K, f.S) > 1e-6) perp++;
  }
  check("claim: AK and BF cross BC and AC at S and R", rafters === 0, String(rafters));
  check("claim: CR = CS", equal === 0);
  check("claim: CR = CS = ab/(a+b)", formula === 0);
  check("claim: the fourth corner M of CRMS lies on AB", onAB === 0, String(onAB));
  check("claim: M is the foot of the bisector of the right angle", bis === 0);
  check("claim: CRMS is a square, MR = MS = ab/(a+b)", square === 0);
  check("claim: the proportions (1) hold", ratio === 0, String(ratio));
  check("claim (McWorter): R lies on BF and S lies on AK", perp === 0);
}

{
  // The trapezoids ABXF and MBCR are homothetic from B.
  let bad = 0;
  for (const { s, f } of shapes) {
    const k = f.a / (f.a + f.b);
    const h = (p) => P(s.B.x + k * (p.x - s.B.x), s.B.y + k * (p.y - s.B.y));
    if (!near(h(s.A), f.M) || !near(h(f.X), s.C) || !near(h(f.F), f.R) || !near(h(s.B), s.B)) bad++;
  }
  check("claim (McWorter): ABXF shrinks from B onto MBCR with ratio a/(a+b)", bad === 0, String(bad));
}

{
  // "ACS is similar to both KBS and M'SB": true for KBS, false for M'SB.
  const sides = (a, b, c) => { const l = [dist(a, b), dist(b, c), dist(c, a)].sort((x, y) => x - y); return [l[0] / l[2], l[1] / l[2]]; };
  const similar = (u, v) => Math.abs(u[0] - v[0]) < 1e-6 && Math.abs(u[1] - v[1]) < 1e-6;
  let kbs = 0, msb = 0, abc = 0;
  for (const { s, f } of shapes) {
    const acs = sides(s.A, s.C, f.S);
    if (!similar(acs, sides(f.K, s.B, f.S))) kbs++;
    if (similar(acs, sides(f.M, f.S, s.B))) msb++;
    if (!similar(sides(s.A, s.C, s.B), sides(f.M, f.S, s.B))) abc++;
  }
  check("ACS is similar to KBS", kbs === 0);
  check("false claim: ACS is not similar to M'SB in general", msb < shapes.length * 0.1, `${msb}/${shapes.length}`);
  check("what M'SB is similar to is ACB", abc === 0);
  // The only exception is the golden ratio between the legs.
  const phi = (1 + Math.sqrt(5)) / 2;
  const t = Math.atan(phi);
  const s = { A: P(100, 200), B: P(400, 200), angle: t };
  s.C = C.computeC(s.A, s.B, t);
  const f = C.figure(s);
  check("at a : b = golden ratio the two happen to be similar", Math.abs(f.a / f.b - phi) < 1e-9 && similar(sides(s.A, s.C, f.S), sides(f.M, f.S, s.B)));
}

{
  // "AK and BF meet on the altitude from C ... even where the angle at C is not right."
  const rand = rng(11);
  let n = 0, bad = 0, ortho = 0;
  for (let i = 0; i < 20000; i++) {
    const A = P(rand() * 600, rand() * 360), B = P(rand() * 600, rand() * 360), Cc = P(rand() * 600, rand() * 360);
    const area = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
    if (Math.abs(area) < 2000) continue;
    const side = area < 0 ? 1 : -1; // squares outward, whichever way round
    const q = (c, p, d) => J.rotate(c, p, HALF, d);
    const K = q(B, Cc, side), F = q(A, Cc, -side);
    const N = C.cross(A, K, B, F);
    if (!N) continue;
    n++;
    const dot = ((N.x - Cc.x) * (B.x - A.x) + (N.y - Cc.y) * (B.y - A.y)) / dist(A, B);
    if (Math.abs(dot) > 1e-5) bad++;
    // The proof: go AB beyond C along the altitude to H'; then H'B is perpendicular to AK.
    const up = J.rotate(P(0, 0), P(B.x - A.x, B.y - A.y), HALF, -side);
    const H = P(Cc.x + up.x, Cc.y + up.y);
    const d1 = (H.x - B.x) * (K.x - A.x) + (H.y - B.y) * (K.y - A.y);
    const d2 = (H.x - A.x) * (F.x - B.x) + (H.y - A.y) * (F.y - B.y);
    if (Math.abs(d1) > 1e-4 || Math.abs(d2) > 1e-4) ortho++;
  }
  check(`claim: AK and BF meet on the altitude from C in ${n} random triangles`, n > 10000 && bad === 0, String(bad));
  check("the proof's point H' makes AK, BF and the altitude altitudes of ABH'", ortho === 0, String(ortho));
  let hyp = 0;
  for (const { s, f } of shapes) {
    const N = C.cross(s.A, f.K, s.B, f.F);
    const h = f.a * f.b / f.c;
    if (!N || Math.abs(dist(s.C, N) - h * f.c / (h + f.c)) > 1e-6) hyp++;
  }
  check("in a right triangle the meeting point is hc/(h+c) below C", hyp === 0, String(hyp));
}

/* ------------------------------------------------------- 4. degenerate cases */

{
  const base = C.start();
  const onA = C.dragVertex(base, "C", P(75, 216));
  const onB = C.dragVertex(base, "C", P(205, 216));
  for (const [label, s] of [["C on A", onA], ["C on B", onB]]) {
    const f = C.figure(s);
    check(`${label}: flat, finite, side 0, no done`, f.flat && finite(f) && Math.abs(f.side) < 1e-9 && C.result(C.bringTogether(s)) === null);
  }
  check("C on A means 90 degrees at A, so a later drag of B keeps C on A", (() => {
    const s = C.dragVertex(onA, "B", P(300, 100));
    return Math.abs(onA.angle - HALF) < 1e-9 && near(s.C, s.A, 1e-9);
  })());
  check("C on B means 0 degrees at A, so a later drag of A keeps C on B", (() => {
    const s = C.dragVertex(onB, "A", P(30, 100));
    return Math.abs(onB.angle) < 1e-9 && near(s.C, s.B, 1e-9);
  })());
  const point = C.dragVertex(base, "A", base.B);
  check("A on B: all three corners meet, no NaN", near(point.C, point.B, 1e-9) && finite(C.figure(point)) && C.figure(point).flat);
  const moved = C.dragVertex(point, "C", P(10, 10));
  check("C cannot leave a hypotenuse of no length", near(moved.C, point.A) && finite(C.figure(moved)));
  check("dragging A away again restores the triangle", !C.figure(C.dragVertex(point, "A", base.A)).flat);
  const mid = C.dragVertex(base, "C", P(140, 216));
  check("C dropped on the middle of AB stays put", near(mid.C, base.C));
  check("a sliver near A is finite", finite(C.figure(C.dragVertex(base, "C", P(75.5, 200)))));
  check("bad input is refused", C.dragVertex(base, "D", P(1, 1)) === null && C.dragVertex(base, "A", P(NaN, 1)) === null && C.translate(base, NaN, 0) === null);
  const far = C.translate(base, 1e6, -1e6), g = C.centroid(far);
  check("the triangle's centre stays on the board", Math.abs(g.x - 600) < 1e-9 && Math.abs(g.y) < 1e-9);
  const clamped = C.dragVertex(base, "A", P(-50, 900));
  check("A and B stay on the board", clamped.A.x === 6 && clamped.A.y === 354);
  const rand = rng(3);
  let s = base, ok = true;
  for (let i = 0; i < 20000; i++) {
    const k = Math.floor(rand() * 5);
    s = k === 3 ? C.translate(s, rand() * 200 - 100, rand() * 200 - 100) :
      k === 4 ? C.dragVertex(s, "C", s[rand() < 0.5 ? "A" : "B"]) :
        C.dragVertex(s, "ABC"[k], P(rand() * 700 - 50, rand() * 460 - 50));
    const f = C.figure(s);
    const right = Math.abs((s.A.x - s.C.x) * (s.B.x - s.C.x) + (s.A.y - s.C.y) * (s.B.y - s.C.y)) < 1e-5 * Math.max(1, f.c * f.c);
    if (!finite(f) || !right) ok = false;
  }
  check("20000 random moves: no NaN and the angle at C stays right", ok);
}

done("square-in-chair");
