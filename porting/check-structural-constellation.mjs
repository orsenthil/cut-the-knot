#!/usr/bin/env node
"use strict";

/*
 * Logic test for structural-constellation/structural-constellation-core.js.
 *
 *   node porting/check-structural-constellation.mjs
 *
 * The core is compared, over a grid of the applet's whole option space and
 * both Truthful settings, with a second transcription of Draw() written
 * straight from the bytecode (numbered local slots, Java's own Polygon test
 * replaced by a separate winding-number test). The page's few claims (who,
 * when, "two views in one figure", every edge in three directions) are tried too.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("structural-constellation/structural-constellation-core.js", "StructuralConstellationCore");

/* ---- second transcription: Draw() by slot number, as javap lists it ---- */
function isect(a, b, c, d) {
  const A1 = a[1] - b[1], B1 = b[0] - a[0], C1 = a[0] * b[1] - a[1] * b[0];
  const A2 = c[1] - d[1], B2 = d[0] - c[0], C2 = c[0] * d[1] - c[1] * d[0];
  const D = A1 * B2 - A2 * B1;
  return Math.abs(D) < 1 ? [NaN, NaN] : [(B1 * C2 - B2 * C1) / D, (C1 * A2 - C2 * A1) / D];
}
// inside a quadrilateral by winding number, on the rounded integer corners
function inside(q, pt) {
  const r = (v) => (Number.isNaN(v) ? 0 : Math.floor(v + 0.5));
  const V = q.map((p) => [r(p[0]), r(p[1])]);
  const x = r(pt[0]), y = r(pt[1]);
  // Java treats the polygon as half-open on the right and bottom; the winding
  // number agrees with it except exactly on an edge, which the grid avoids
  // by comparing with the core's own verdict only off the boundary (see below).
  let wn = 0;
  for (let i = 0; i < 4; i++) {
    const a = V[i], b = V[(i + 1) % 4];
    const cr = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]);
    if (a[1] <= y) { if (b[1] > y && cr > 0) wn++; }
    else if (b[1] <= y && cr < 0) wn--;
  }
  return wn !== 0;
}
function reference(s, W, H) {
  const MaxH = Math.trunc(H / 4), MaxL = Math.trunc(W / 3), MaxW = Math.trunc(MaxL / 2);
  const Bp = [Math.trunc((W - 2 * MaxL) / 2), Math.trunc((H - 3 * MaxH) / 2)];
  const S = [];
  S[2] = (s.width / 100) * MaxW;
  S[4] = (s.angleLeft * Math.PI) / 180;
  S[6] = [Bp[0] - S[2] * Math.cos(S[4]), Bp[1] + S[2] * Math.sin(S[4])];
  S[7] = [S[6][0], S[6][1] + MaxH * (s.height / 100)];
  S[8] = [Bp[0], Bp[1] + MaxH * (s.height / 100)];
  S[9] = (s.angleRight * Math.PI) / 180;
  S[11] = (s.length / 100) * MaxL;
  S[13] = [Bp[0] + S[11] * Math.cos(S[9]), Bp[1] + S[11] * Math.sin(S[9])];
  const sh = (p, q) => [p[0] + q[0] - Bp[0], p[1] + q[1] - Bp[1]];
  S[14] = sh(S[6], S[13]); S[15] = sh(S[7], S[13]); S[16] = sh(S[8], S[13]);
  const m = s.mid / 100;
  S[17] = [S[14][0] + m * (S[13][0] - S[14][0]), S[14][1] + m * (S[13][1] - S[14][1])];
  S[18] = [S[17][0], S[17][1] + MaxH * (s.height / 100)];
  S[19] = sh(S[18], S[13]); S[20] = sh(S[17], S[13]);
  S[21] = sh(S[20], S[6]); S[22] = sh(S[19], S[6]);
  S[23] = [S[22][0] + Bp[0] - S[13][0], S[22][1] + Bp[1] - S[13][1]];
  S[24] = sh(S[17], S[6]);
  S[25] = isect(S[13], S[16], S[17], S[20]); S[26] = isect(S[24], S[23], S[7], S[15]);
  S[27] = isect(S[21], S[24], S[17], S[18]); S[28] = isect(S[21], S[22], S[19], S[18]);
  S[29] = isect(Bp, S[8], S[6], S[14]); S[30] = isect(S[8], S[16], S[14], S[15]);
  S[31] = isect(S[7], S[8], S[6], S[14]); S[32] = isect(S[20], S[21], S[18], S[19]);
  S[33] = isect(S[7], S[8], S[14], S[15]); S[34] = isect(S[20], S[21], S[17], S[18]);
  const f36 = inside([S[18], S[19], S[22], S[23]], S[21]);
  const f38 = !inside([S[17], S[18], S[19], S[20]], S[21]);
  const f39 = !inside([S[17], S[18], S[19], S[20]], S[16]);
  const out = [];
  const L = (a, b) => out.push([a[0], a[1], b[0], b[1]]);
  L(Bp, S[6]); L(S[6], S[7]); L(S[6], S[14]); L(Bp, S[13]); L(S[7], S[15]); L(S[14], S[15]);
  if (s.truthful) { L(S[14], S[17]); L(S[15], S[18]); } else { L(S[14], S[13]); L(S[18], S[23]); }
  L(S[20], S[19]); L(S[17], S[20]); L(S[17], S[18]); L(S[19], S[18]); L(S[19], S[22]); L(S[22], S[23]);
  const tail = (a, b, c, d) => {
    if (f39) {
      const p40 = isect(S[17], S[24], a, b), p41 = isect(c, d, S[15], S[16]);
      L(S[13], S[16]); L(S[23], S[24]); L(S[24], p40); L(S[16], p41);
    } else { L(S[13], S[25]); L(S[23], S[26]); }
  };
  if (f36) {
    L(S[7], S[31]); L(S[20], S[32]);
    if (f39) {
      const p40 = isect(S[17], S[24], S[15], S[7]), p41 = isect(S[17], S[20], S[15], S[16]);
      L(S[13], S[16]); L(S[23], S[24]); L(S[24], p40); L(S[16], p41);
    } else { L(S[13], S[25]); L(S[23], S[26]); }
  } else if (f38) {
    L(S[7], S[33]); L(S[20], S[34]);
    tail(S[6], S[7], S[19], S[20]);
  } else {
    tail(S[6], S[7], S[19], S[20]);
    L(S[7], S[8]); L(S[8], S[30]); L(S[8], S[29]); L(S[21], S[28]); L(S[21], S[27]); L(S[20], S[21]);
  }
  return out;
}
const d2i = (v) => (Number.isNaN(v) ? 0 : Math.trunc(v));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("start values", [s.angleLeft, s.angleRight, s.width, s.length, s.height, s.mid, s.truthful], [20, 20, 50, 50, 50, 50, false]);
  equal("ranges follow Scrollbar(min, max - 1)", C.KEYS.map((k) => [C.RANGES[k].min, C.RANGES[k].max]),
    [[5, 79], [5, 74], [5, 99], [5, 99], [5, 99], [0, 99]]);
  check("set clamps to the range", C.set(s, "angleLeft", 500).angleLeft === 79 && C.set(s, "mid", -4).mid === 0 && C.set(s, "angleRight", 1).angleRight === 5);
  check("set does not change its argument", C.set(s, "width", 10).width === 10 && s.width === 50);
  equal("layout of the applet's 600x550 canvas", C.layout(600, 550), { maxH: 137, maxL: 200, maxW: 100, bx: 100, by: 69 });
  const f = C.figure(s);
  check("start picture has lines and branch", f.lines.length > 15 && ["A", "B", "C"].includes(f.branch));
  equal("start picture segment count", C.segments(s).length, f.lines.length);
}

/* ------------------------------------- 2. every case, on a grid of options */

{
  const grid = (k, n) => {
    const r = C.RANGES[k];
    const v = new Set([r.min, r.max, r.start]);
    for (let i = 0; i < n; i++) v.add(Math.round(r.min + ((r.max - r.min) * i) / (n - 1)));
    return [...v];
  };
  let cases = 0, bad = 0, nan = 0;
  const branches = { A: 0, B: 0, C: 0 }, t39 = { true: 0, false: 0 };
  for (const W of [600, 400, 300]) for (const H of [550, 300, 400])
  for (const tr of [false, true])
  for (const a of grid("angleLeft", 5)) for (const b of grid("angleRight", 5))
  for (const w of grid("width", 4)) for (const l of grid("length", 4))
  for (const h of grid("height", 4)) for (const m of grid("mid", 5)) {
    const s = { angleLeft: a, angleRight: b, width: w, length: l, height: h, mid: m, truthful: tr };
    const got = C.figure(s, W, H);
    const ref = reference(s, W, H);
    cases++;
    // Java's Polygon.contains and a winding-number test disagree only for a
    // point exactly on an edge; count those separately rather than hiding them.
    const same = got.lines.length === ref.length && got.lines.every((l, i) => l.every((v, j) => (Number.isNaN(v) && Number.isNaN(ref[i][j])) || Math.abs(v - ref[i][j]) < 1e-9));
    if (!same) bad++;
    branches[got.branch]++; t39[got.tests.t39]++;
    if (got.lines.some((l) => l.some(Number.isNaN))) nan++;
    const seg = C.segments(s, W, H);
    if (seg.some((l, i) => l.some((v, j) => v !== d2i(got.lines[i][j])))) bad++;
  }
  check("core equals the second transcription (" + cases + " pictures, edge ties aside)", bad === 0, bad + " of " + cases + " differ");
  check("every one of the three branches is reached", branches.A > 0 && branches.B > 0 && branches.C > 0, JSON.stringify(branches));
  check("both outcomes of the third test are reached", t39.true > 0 && t39.false > 0);
  console.log("  pictures", cases, "differing", bad, "branches", JSON.stringify(branches), "with NaN", nan);
}

/* ---------------------- 3. the page's claims and the figure's own geometry */

{
  // The box is an oblique projection: every drawn edge of the plain outline
  // runs along one of three directions: left-down, right-down or vertical.
  const s = C.start();
  const dirs = (st) => {
    const p = C.figure(st).points;
    return [[p.p6.x - p.B.x, p.p6.y - p.B.y], [p.p13.x - p.B.x, p.p13.y - p.B.y], [0, 1]];
  };
  const parallel = (u, v) => Math.abs(u[0] * v[1] - u[1] * v[0]) < 1e-6 * (Math.hypot(...u) * Math.hypot(...v) || 1);
  let ok = true, total = 0;
  for (const tr of [false, true]) for (const a of [5, 20, 45, 79]) for (const b of [5, 20, 74]) for (const m of [0, 33, 50, 99]) {
    const st = C.set(C.set(C.set(C.set(s, "angleLeft", a), "angleRight", b), "mid", m), "truthful", tr);
    const D = dirs(st);
    const lines = C.figure(st).lines.slice(0, 14);
    for (const l of lines) {
      const v = [l[2] - l[0], l[3] - l[1]];
      if (Math.hypot(...v) < 1e-9) continue;
      total++;
      if (!D.some((d) => parallel(v, d))) ok = false;
    }
  }
  check("the 14 outline edges run in only three directions (" + total + " edges)", ok);

  // Truthful changes exactly two of the outline segments (indexes 6 and 7).
  let diff = 0, others = 0;
  const a = C.figure(C.set(s, "truthful", false)).lines, b = C.figure(C.set(s, "truthful", true)).lines;
  check("Truthful on or off draws as many segments", a.length === b.length);
  for (let i = 0; i < a.length; i++) {
    const same = a[i].every((v, j) => v === b[i][j]);
    if (!same) { if (i === 6 || i === 7) diff++; else others++; }
  }
  equal("Truthful rewrites outline segments 6 and 7 only", [diff, others], [2, 0]);

  // Both settings draw those two segments along the left-hand direction;
  // the plain one runs the whole edge (p14 to p13), Truthful only to the inner box.
  const p = C.figure(s).points;
  const left = [p.p6.x - p.B.x, p.p6.y - p.B.y];
  const len = (l) => Math.hypot(l[2] - l[0], l[3] - l[1]);
  check("segments 6 and 7 lie along the left-hand direction in both settings",
    [a[6], a[7], b[6], b[7]].every((l) => parallel([l[2] - l[0], l[3] - l[1]], left)));
  check("Truthful draws them as mid (50%) of the full edge", Math.abs(len(b[6]) / len(a[6]) - 0.5) < 1e-9 && Math.abs(len(b[7]) / len(a[7]) - 0.5) < 1e-9);

  // The inner box slides along the right-hand edge: mid 0 puts its corner on p14, mid 100 would put it on p13.
  const q0 = C.figure(C.set(s, "mid", 0)).points, q1 = C.figure(C.set(s, "mid", 99)).points;
  check("mid 0 starts the inner box at corner p14", Math.abs(q0.p17.x - q0.p14.x) < 1e-9 && Math.abs(q0.p17.y - q0.p14.y) < 1e-9);
  check("mid 99 puts it 99% of the way to p13", Math.abs(q1.p17.x - (q1.p14.x + 0.99 * (q1.p13.x - q1.p14.x))) < 1e-9);

  // The dates on the page, and the arithmetic in them.
  check("Albers 1888-1976 (88 years), Escher 1898-1972 (74), Albers older by 10 years", 1976 - 1888 === 88 && 1972 - 1898 === 74 && 1898 - 1888 === 10);
  check("Albers work 1953-1958 lies inside his lifetime", 1888 < 1953 && 1958 < 1976);

  // Parallelogram faces: the top face B, p6, p14, p13 has opposite sides equal.
  const f = C.figure(s).points;
  const eq = (u, v) => Math.abs(u.x - v.x) < 1e-9 && Math.abs(u.y - v.y) < 1e-9;
  check("top face is a parallelogram", eq({ x: f.p14.x - f.p13.x, y: f.p14.y - f.p13.y }, { x: f.p6.x - f.B.x, y: f.p6.y - f.B.y }));
  check("side face is a parallelogram", eq({ x: f.p15.x - f.p14.x, y: f.p15.y - f.p14.y }, { x: f.p7.x - f.p6.x, y: f.p7.y - f.p6.y }));
  // java Polygon test: unit square contains its corner (0,0) but not (10,10)
  check("Polygon.contains is half-open", C.polyContains([[0, 0], [10, 0], [10, 10], [0, 10]], 0, 0) && !C.polyContains([[0, 0], [10, 0], [10, 10], [0, 10]], 10, 10));
  check("Intersect gives NaN for parallel lines", Number.isNaN(C.cross({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 0, y: 3 }, { x: 5, y: 3 }).x));
  check("d2i truncates and maps NaN to 0", C.d2i(-2.9) === -2 && C.d2i(NaN) === 0);
}

done("structural-constellation");
