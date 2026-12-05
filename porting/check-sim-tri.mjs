#!/usr/bin/env node
"use strict";

/*
 * Logic test for sim-tri/sim-tri-core.js.
 *
 *   node porting/check-sim-tri.mjs
 *
 * (1) SimTriCanvas.init(), UpdatePoint (acos, FindOrientation, Rotate, ratio,
 * as the bytecode has them) and mouseDragged are transcribed a second time and
 * compared with the core: the opening figure over a sweep of canvas sizes, the
 * motion rule over a whole lattice of triangles, and every drag of every point
 * in both highlight modes, including long random sessions. (2) Every claim on
 * the cut-the-knot page is tried with complex arithmetic of the test's own,
 * including the cases where one fails. (3) Degenerate drags: coincident,
 * collinear, off-board and absurd positions never produce NaN.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sim-tri/sim-tri-core.js", "SimTriCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, b) => P(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
const quo = (a, b) => {
  const d = b.x * b.x + b.y * b.y;
  return P((a.x * b.x + a.y * b.y) / d, (a.y * b.x - a.x * b.y) / d);
};
const abs = (a) => Math.hypot(a.x, a.y);
const gap = (a, b) => abs(sub(a, b));
const one = P(1, 0);
const gridGap = (g, h) => Math.max(...g.flatMap((r, i) => r.map((p, j) => gap(p, h[i][j]))));
const allFinite = (g) => g.every((r) => r.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
const clone = (g) => g.map((r) => r.map((p) => P(p.x, p.y)));

/* -------------------------------------- the applet, transcribed a second time */

const sqDist = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
const dist = (a, b) => Math.sqrt(sqDist(a, b));
const findOrientation = (a, b, c) =>
  c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
function computeSignedAngle(a, b, c) {
  const cos = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2.0 / dist(a, b) / dist(a, c);
  const turn = findOrientation(a, b, c);
  const t = Math.acos(cos);
  // (A branch returning PI needs a sum of two squares below zero: dead code.)
  return turn === 1 ? t : -t;
}
function rotate(c, p, t, s) {
  const co = Math.cos(t), si = Math.sin(t);
  return P(c.x + co * (p.x - c.x) - s * si * (p.y - c.y),
    c.y + s * si * (p.x - c.x) + co * (p.y - c.y));
}
function updatePoint(a, b, c, d, e, f, sign = -1) {
  const ab = dist(b, a), bc = dist(b, c);
  const t = computeSignedAngle(b, a, c);
  const r = rotate(e, f, t, sign);
  const k = ab / bc;
  d.x = e.x + (r.x - e.x) * k;
  d.y = e.y + (r.y - e.y) * k;
}
function appletInit(w, h) {
  const i = Math.trunc;
  const mid = P(i(w / 2), i(h / 2));
  const V = [[], [], []];
  const dbl = (p) => { p.x = 2.0 * p.x - mid.x; p.y = 2.0 * p.y - mid.y; };
  V[0][0] = P(i(w / 2), i(i(h * 6) / 11));
  V[0][1] = P(i(i(w * 3) / 4), i(i(h * 2) / 5)); dbl(V[0][1]);
  V[0][2] = P(i(i(w * 5) / 6), i(i(h * 19) / 35)); dbl(V[0][2]);
  V[1][0] = P(i(w / 6), i(i(h * 5) / 11)); dbl(V[1][0]);
  V[1][1] = P(i(w / 3), i(i(h * 6) / 11));
  V[1][2] = P(0, 0);
  { // UpdateBasicKind(0, 1, 2)
    const s = 0, t = 1, k = 2, n = (k + 1) % 3, m = (n + 1) % 3;
    updatePoint(V[s][k], V[s][n], V[s][m], V[t][k], V[t][n], V[t][m], -1);
  }
  V[2][0] = P(i(w / 6), i(h / 7));
  V[2][1] = P(0, 0);
  V[2][2] = P(0, 0);
  updatePoint(V[2][0], V[1][0], V[0][0], V[2][1], V[1][1], V[0][1]);
  updatePoint(V[2][0], V[1][0], V[0][0], V[2][2], V[1][2], V[0][2]);
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    V[a][b].x = (V[a][b].x + mid.x) / 2.0;
    V[a][b].y = (V[a][b].y + mid.y) / 2.0;
  }
  return V;
}
function appletDrag(V, which, i, j, p) {
  V[i][j].x = p.x; V[i][j].y = p.y;
  const i1 = (i + 1) % 3, i2 = (i + 2) % 3, j1 = (j + 1) % 3, j2 = (j + 2) % 3;
  if (which === 0) {
    updatePoint(V[i][j], V[i][j1], V[i][j2], V[i1][j], V[i1][j1], V[i1][j2]);
    updatePoint(V[i][j], V[i][j1], V[i][j2], V[i2][j], V[i2][j1], V[i2][j2]);
  } else {
    updatePoint(V[i][j], V[i1][j], V[i2][j], V[i][j1], V[i1][j1], V[i2][j1]);
    updatePoint(V[i][j], V[i1][j], V[i2][j], V[i][j2], V[i1][j2], V[i2][j2]);
  }
}

/* -------------------------------------------------------- the opening figure */

{
  let worst = 0, n = 0;
  for (let w = 100; w <= 900; w += 20) for (let h = 100; h <= 700; h += 20) {
    worst = Math.max(worst, gridGap(C.start({ width: w, height: h }).points, appletInit(w, h)));
    n++;
  }
  check(`init matches the applet on ${n} canvas sizes`, worst < 1e-8, String(worst));
  const s = C.start();
  equal("the 600 by 420 opening figure's fixed points",
    [s.points[0][0], s.points[0][1], s.points[0][2], s.points[1][0], s.points[1][1], s.points[2][0]],
    [P(300, 219.5), P(450, 168), P(500, 228), P(100, 190), P(250, 219.5), P(200, 135)]);
  equal("ABC is highlighted at the start", s.mode, "abc");
  const a = C.analyse(s);
  check("rows and columns match at the start", a.rows.mismatch < 1e-9 && a.columns.mismatch < 1e-9);
  check("the opening figure is whole and on the board",
    a.rows.shape === "triangle" && a.columns.shape === "triangle" && !a.offBoard.length);
  check("a demo never ends", C.result(s) === null);
}

/* ------------------------------------------------------------- UpdatePoint */

{
  const L = [];
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) L.push(P(40 * x + 3, 40 * y + 7));
  const e = P(300, 100), f = P(370, 130);
  let worst = 0, n = 0, nan = 0, side = 0, coreBad = 0;
  for (const a of L) for (const b of L) for (const c of L) {
    const got = C.follow(a, b, c, e, f);
    if (gap(b, c) === 0) { if (got === null) side++; continue; }
    if (!got || !Number.isFinite(got.x + got.y)) { coreBad++; continue; }
    const d = P(0, 0);
    updatePoint(a, b, c, d, e, f);
    if (!Number.isFinite(d.x + d.y)) { nan++; continue; }
    n++;
    // acos near 0 and pi keeps only about half the digits.
    worst = Math.max(worst, gap(d, got));
  }
  check(`UpdatePoint matches on ${n} lattice triangles`, worst < 1e-4, String(worst));
  equal("no third side to copy exactly when b = c", side, 625);
  equal("the core is finite on every other triple", coreBad, 0);
  check(`the applet's formula gives NaN on some flat or doubled triples (${nan}); the core does not`, nan > 0);
}

/* ------------------------------------------------------------------- drags */

{
  const rand = rng(7);
  const rp = () => P(14 + rand() * 572, 14 + rand() * 392);
  let worst = 0, compared = 0, others = 0;
  for (let which = 0; which < 2; which++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    for (let t = 0; t < 600; t++) {
      const s = C.withMode(C.start(), C.MODES[which]);
      const p = rp();
      const got = C.withPoint(s, i, j, p);
      const V = clone(s.points);
      appletDrag(V, which, i, j, p);
      worst = Math.max(worst, gridGap(got.points, V));
      compared++;
      // Exactly the dragged point and its two copies may move.
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const may = which === 0 ? b === j : a === i;
        if (!may && gap(got.points[a][b], s.points[a][b]) !== 0) others++;
      }
    }
  }
  check(`mouseDragged matches for all 18 point/mode pairs (${compared} drags)`, worst < 1e-5, String(worst));
  equal("nothing else moves", others, 0);

  let drift = 0, rel = 0, steps = 0, vs = 0, refused = 0;
  for (let session = 0; session < 300; session++) {
    let s = C.start();
    for (let t = 0; t < 60; t++) {
      if (rand() < 0.2) s = C.withMode(s, s.mode === "abc" ? "123" : "abc");
      const i = Math.floor(rand() * 3), j = Math.floor(rand() * 3);
      // Small moves, as a real drag makes them.
      const q = s.points[i][j];
      const p = P(q.x + rand() * 8 - 4, q.y + rand() * 8 - 4);
      const next = C.withPoint(s, i, j, p);
      if (next.refused) { refused++; s = next; continue; }
      const V = clone(s.points);
      appletDrag(V, s.mode === "abc" ? 0 : 1, i, j, p);
      const size = Math.max(600, ...next.points.flat().map(abs));
      if (allFinite(V)) vs = Math.max(vs, gridGap(next.points, V) / size);
      s = next;
      const a = C.analyse(s);
      const m = Math.max(a.rows.mismatch, a.columns.mismatch);
      if (size === 600) drift = Math.max(drift, m); else rel = Math.max(rel, m / size);
      steps++;
    }
  }
  check(`${steps} dragging steps agree with the applet`, vs < 1e-5, String(vs));
  check("both shapes survive long sessions of small drags", drift < 1e-6 && rel < 1e-6, `${drift} ${rel}`);

  // Big jumps: each single drag from a clean figure keeps both families.
  let jump = 0;
  for (let t = 0; t < 4000; t++) {
    let s = C.withMode(C.start(), C.MODES[t % 2]);
    s = C.withPoint(s, t % 3, Math.floor(t / 3) % 3, rp());
    s = C.withPoint(C.withMode(s, C.MODES[(t >> 1) % 2]), Math.floor(rand() * 3), Math.floor(rand() * 3), rp());
    if (s.refused) continue;
    const a = C.analyse(s);
    const size = Math.max(600, ...s.points.flat().map(abs));
    jump = Math.max(jump, Math.max(a.rows.mismatch, a.columns.mismatch) / size);
  }
  check("both shapes survive arbitrary jumps in either mode", jump < 1e-7, String(jump));

  const s = C.start();
  const t = C.transpose(C.transpose(s.points));
  equal("transposing twice changes nothing", t, s.points);
}

/* --------------------------------------------------------- the page's claims */

const spiralFree = rng(99);
const num = (k = 200) => P((spiralFree() - 0.5) * k, (spiralFree() - 0.5) * k);
const shape = (t) => quo(sub(t[2], t[0]), sub(t[1], t[0]));
const erect = (u, v, m) => add(u, mul(m, sub(v, u)));

{
  // Claim 1: A3B3C3 is similar to ABC. Claim 2: the same with the roles of
  // names and indices exchanged.
  let w1 = 0, w2 = 0, mirrored = 0, n = 0;
  for (let t = 0; t < 20000; t++) {
    const abc = num(4), m = num(4);
    if (abs(abc) < 0.2 || abs(sub(abc, one)) < 0.2 || abs(m) < 0.2 || abs(sub(m, one)) < 0.2) continue;
    const tri = (u, v) => [u, v, erect(u, v, abc)];
    const r1 = tri(num(), num()), r2 = tri(num(), num());
    const r3 = r1.map((p, k) => erect(p, r2[k], m));
    if (abs(sub(r3[1], r3[0])) < 5) continue;
    n++;
    w1 = Math.max(w1, abs(sub(shape(r3), abc)) / (1 + abs(abc)));
    // Columns first: two of shape 123, then ABC erected on their corners.
    const col = (u, v) => [u, v, erect(u, v, m)];
    const c1 = col(num(), num()), c2 = col(num(), num());
    const c3 = c1.map((p, k) => erect(p, c2[k], abc));
    if (abs(sub(c3[1], c3[0])) >= 5) w2 = Math.max(w2, abs(sub(shape(c3), m)) / (1 + abs(m)));
    // "Similarly oriented" matters: mirror the second triangle and it fails.
    const bad = [r2[0], r2[1], add(r2[0], mul(P(abc.x, -abc.y), sub(r2[1], r2[0])))];
    const b3 = r1.map((p, k) => erect(p, bad[k], m));
    if (abs(sub(shape(b3), abc)) > 1e-3) mirrored++;
  }
  check(`claim: A3B3C3 is similar to ABC (${n} random constructions)`, w1 < 1e-7, String(w1));
  check("claim: names and indices can be exchanged", w2 < 1e-7, String(w2));
  check("the orientation condition is needed", mirrored > n / 2);
}

{
  // Claim 3: translations give a translation.
  let worst = 0;
  for (let t = 0; t < 3000; t++) {
    const r1 = [num(), num(), num()], v = num(), m = num(4);
    const r3 = r1.map((p) => erect(p, add(p, v), m));
    for (let k = 0; k < 3; k++) worst = Math.max(worst, gap(r3[k], add(r1[k], mul(m, v))));
  }
  check("claim: if the two are translations, so is the third", worst < 1e-8, String(worst));

  // Claims 4 to 9: the spiral about O.
  let fixed = 0, ratios = 0, tri = 0, map = 0, n = 0;
  for (let t = 0; t < 20000; t++) {
    const a = num(4), b = num(), m = num(4);
    if (abs(sub(a, one)) < 0.2 || abs(a) < 0.2) continue;
    const r1 = [num(), num(), num()];
    const f = (z) => add(mul(a, z), b);
    const O = quo(b, sub(one, a));
    if (r1.some((p) => gap(p, O) < 5)) continue;
    n++;
    const r2 = r1.map(f), r3 = r1.map((p, k) => erect(p, r2[k], m));
    fixed = Math.max(fixed, gap(f(O), O) / (1 + abs(O)));
    for (const other of [r2, r3]) {
      // O X_other / O X1, as a complex number: ratio and directed angle at once.
      const q = r1.map((p, k) => quo(sub(other[k], O), sub(p, O)));
      const e = Math.max(gap(q[0], q[1]), gap(q[0], q[2])) / (1 + abs(q[0]));
      if (other === r2) ratios = Math.max(ratios, e); else tri = Math.max(tri, e);
      // The same similarity carries the whole of triangle 1 across.
      map = Math.max(map, ...r1.map((p, k) => gap(add(O, mul(q[0], sub(p, O))), other[k]) / (1 + abs(other[k]))));
    }
  }
  check(`claim: one spiral about O takes triangle 1 to triangle 2 (${n} cases)`, fixed < 1e-9, String(fixed));
  check("claim: equal ratios and directed angles at O, 1 to 2", ratios < 1e-8, String(ratios));
  check("claim: equal ratios and directed angles at O, 1 to 3", tri < 1e-8, String(tri));
  check("claim: a spiral about O takes triangle 1 to triangle 3", map < 1e-8, String(map));

  // The gap: a shared corner sits at O, where the ratio is 0/0.
  const A = P(10, 10), r1 = [A, P(60, 10), P(20, 50)];
  const r2 = r1.map((p) => add(A, mul(P(0.5, 0.8), sub(p, A))));
  const q = quo(sub(r2[0], A), sub(r1[0], A));
  check("O may be a corner, and then OA2/OA1 is undefined", gap(r2[0], A) === 0 && Number.isNaN(q.x));
}

{
  // The exception: A3B3C3 collapses to a point exactly when (1-m) + ma = 0.
  const r1 = [P(100, 0), P(180, 10), P(120, 70)];
  for (const [label, a, m] of [["quarter turn, half-square 123", P(0, 1), P(0.5, 0.5)],
    ["half turn, 3 at the midpoint", P(-1, 0), P(0.5, 0)]]) {
    const r2 = r1.map((p) => mul(a, p));
    const r3 = r1.map((p, k) => erect(p, r2[k], m));
    check(`counterexample (${label}): the third triangle is one point`,
      r3.every((p) => abs(p) < 1e-9) && abs(sub(r1[1], r1[0])) > 50);
  }
  const h = P(0.5, 0.5);
  check("that 123 has its right angle at 3 and equal legs",
    Math.abs(abs(h) - abs(sub(h, one))) < 1e-12 && Math.abs(h.x * (h.x - 1) + h.y * h.y) < 1e-12);
  let exact = true;
  for (let t = 0; t < 5000; t++) {
    const a = num(4), m = num(4);
    const r2 = r1.map((p) => mul(a, p));
    const r3 = r1.map((p, k) => erect(p, r2[k], m));
    const factor = abs(add(sub(one, m), mul(m, a)));
    const size = gap(r3[0], r3[1]);
    if (Math.abs(size - factor * gap(r1[0], r1[1])) > 1e-7 * (1 + size)) exact = false;
  }
  check("the third triangle's size is |(1-m) + ma| times the first", exact);

  // The same collapse, reached by a drag in the page: 123 mode, point A2.
  let s = C.withMode(C.start(), "123");
  const g = s.points;
  const q1 = sub(g[0][1], g[0][0]), q3 = sub(g[2][1], g[2][0]);
  const nu = quo(q3, sub(q3, q1)); // A2 = A3 + nu (A1 - A3)
  s = C.withPoint(s, 1, 0, erect(g[2][0], g[0][0], nu));
  equal("a drag can shrink a blue triangle to a dot", C.analyse(s).rows.dots, ["A2B2C2"]);
  check("and the status says so", C.describe(s).includes("A2B2C2 has shrunk to a dot"));

  // Flat 123 is the Fundamental Theorem of Directly Similar Figures.
  let w = 0;
  for (let t = 0; t < 3000; t++) {
    const a = num(4), b = num(), k = (spiralFree() - 0.5) * 4;
    const quad = [num(), num(), num(), num()];
    const mix = quad.map((p) => erect(p, add(mul(a, p), b), P(k, 0)));
    const want = add(P(1 - k, 0), mul(P(k, 0), a));
    for (let v = 1; v < 4; v++) {
      w = Math.max(w, gap(sub(mix[v], mix[0]), mul(want, sub(quad[v], quad[0]))) / (1 + abs(sub(mix[v], mix[0]))));
    }
  }
  check("real coefficients: the Fundamental Theorem of Directly Similar Figures", w < 1e-8, String(w));
}

/* ------------------------------------------------- degenerate cases and text */

{
  const s = C.start();
  // Drop each point exactly on each other point, in both modes, then carry on.
  let bad = 0, refusals = 0, moved = 0, n = 0;
  for (const mode of C.MODES) for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) {
    const u = C.withPoint(C.withMode(s, mode), a / 3 | 0, a % 3, s.points[b / 3 | 0][b % 3]);
    for (let c = 0; c < 9; c++) for (const m2 of C.MODES) {
      const v = C.withPoint(C.withMode(u, m2), c / 3 | 0, c % 3, P(321, 123));
      const w = C.withPoint(v, c / 3 | 0, c % 3, v.points[b / 3 | 0][b % 3]);
      for (const x of [u, v, w]) {
        n++;
        const an = C.analyse(x);
        const text = C.describe(x);
        if (!allFinite(x.points) || /NaN|undefined|Infinity/.test(text + JSON.stringify(an)) || /:null/.test(JSON.stringify(x.points))) bad++;
      }
      if (v.refused === "side") {
        refusals++;
        if (gridGap(v.points, u.points) !== 0) moved++;
      }
    }
  }
  check(`no NaN after dropping points on each other (${n} positions)`, bad === 0, String(bad));
  check(`a move with no side to copy is refused (${refusals})`, refusals > 0 && moved === 0);

  // A1 on B1 (allowed), then C1: the applet would divide by zero.
  let u = C.withPoint(s, 0, 0, s.points[0][1]);
  check("a point may be dropped on a neighbour", !u.refused);
  const v = C.withPoint(u, 0, 2, P(50, 50));
  equal("then the third corner cannot be copied", v.refused, "side");
  check("and the status explains it", C.describe(v).includes("did not move"));
  const V = clone(u.points);
  appletDrag(V, 0, 0, 2, P(50, 50));
  check("where the applet itself gets NaN", !allFinite(V));
  check("one of the doubled pair can still be moved away", !C.withPoint(v, 0, 0, P(80, 80)).refused);

  // A blue triangle shrunk almost to a dot, then pulled open: the other two
  // would have to grow without limit.
  {
    const t = C.withMode(s, "123");
    const g = t.points;
    const q1 = sub(g[0][1], g[0][0]), q3 = sub(g[2][1], g[2][0]);
    const spot = erect(g[2][0], g[0][0], quo(q3, sub(q3, q1)));
    const tiny = C.withMode(C.withPoint(t, 1, 0, add(spot, P(1e-5, 0))), "abc");
    const far = C.withPoint(tiny, 1, 0, P(20, 20));
    equal("an absurdly far copy is refused", far.refused, "far");
    check("and nothing moves", gridGap(far.points, tiny.points) === 0 && C.describe(far).includes("enormously far"));
  }
  const off = C.withPoint(C.withPoint(s, 0, 0, add(s.points[0][1], P(6, 0))), 0, 2, P(20, 400));
  check("copies off the board are named", C.analyse(off).offBoard.length > 0 && C.describe(off).includes("off the board"));

  // Collinear: flatten the blue shape exactly.
  const flat = C.withPoint(s, 0, 0, P((s.points[0][1].x + s.points[0][2].x) / 2, (s.points[0][1].y + s.points[0][2].y) / 2));
  const fa = C.analyse(flat);
  check("a flat blue shape flattens all three rows",
    fa.rows.kinds.every((k) => k === "flat") && fa.columns.mismatch < 1e-8);
  check("and the status says flat", C.describe(flat).includes("blue shape is flat"));
  const nearly = C.withPoint(s, 0, 0, add(P((s.points[0][1].x + s.points[0][2].x) / 2, (s.points[0][1].y + s.points[0][2].y) / 2), P(-4, 5)));
  check("a near miss is not called flat", !C.describe(nearly).includes("flat"));

  // Slid copies: build such a figure and read the sentence.
  const r1 = [P(100, 300), P(200, 300), P(130, 220)];
  const grid = [r1, r1.map((p) => add(p, P(200, 20))), r1.map((p) => add(p, P(60, -150)))];
  check("slid copies are recognised", C.describe({ ...s, points: grid }).includes("slid copy"));
  check("the opening figure is not called slid or flat", !/slid|flat|dot|off the board/.test(C.describe(s)));

  check("bad input is ignored",
    C.withPoint(s, 3, 0, P(1, 1)) === s && C.withPoint(s, 0, 0, P(NaN, 1)) === s && C.withMode(s, "x") === s);
  const frozen = JSON.stringify(s);
  C.withPoint(s, 0, 0, P(1, 1)); C.withMode(s, "123");
  equal("functions leave their argument alone", JSON.stringify(s), frozen);
  const back = C.reset(C.withPoint(s, 0, 0, P(1, 1)));
  check("reset restores the figure and remembers it was explored",
    gridGap(back.points, s.points) === 0 && back.explored && back.mode === "abc");
}

done("sim-tri");
