#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-in-equilateral-2/right-in-equilateral-2-core.js.
 *
 *   node porting/check-right-in-equilateral-2.mjs
 *
 * 1. The applet's fixed triangle, opening point and two checkboxes.
 * 2. A second transcription of the applet's methods from the bytecode
 *    (VerifyPoint, GeoSDoub.NearestPoint, GetParallelTo, Intersect, the two
 *    Midpoints, ComputeConfiguration), compared with the core for every pixel
 *    of the canvas and a margin around it, and for u from -3 to 4.
 *    A few rows recorded by running the applet's own classes in a JVM.
 * 3. A derivation that shares nothing with the applet: the points as fixed
 *    combinations of the vectors from B.
 * 4. Every claim of the page, over the whole sweep, including the ones that
 *    only hold on part of it.
 * 5. Moves, endings and the saved position.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const Core = loadCore("right-in-equilateral-2/right-in-equilateral-2-core.js", "RightInEquilateral2Core");

const NAMES = ["P", "M", "E", "D", "Q", "N", "F"];
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const minus = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dotp = (p, q) => p.x * q.x + p.y * q.y;
const deg = (v, p, q) => {
  const a = minus(p, v), b = minus(q, v);
  return Math.acos(Math.max(-1, Math.min(1, dotp(a, b) / Math.hypot(a.x, a.y) / Math.hypot(b.x, b.y)))) * 180 / Math.PI;
};
const near = (x, y, tol = 1e-7) => Math.abs(x - y) < tol;

/* ------------------------------------------- the applet, transcribed again */

const W = 500, H = 500;

/* init(): int radius = min(w,h)/4, int centre, three angles 120 degrees apart */
const T = [];
for (let i = 0; i < 3; i++) {
  const t = 2.0943951023931953 * i + 0.5235987755982988;
  T.push({ x: ((W / 2) | 0) + ((Math.min(W, H) / 4) | 0) * Math.cos(t), y: ((H / 2) | 0) + ((Math.min(W, H) / 4) | 0) * Math.sin(t) });
}
/* DoubLine(A0, A1).CreateMidPoint(0.3) */
const P0 = { x: T[0].x * 0.3 + T[1].x * (1 - 0.3), y: T[0].y * 0.3 + T[1].y * (1 - 0.3) };

function VerifyPoint(x, y) {
  if (x < 3) x = 3; else if (x >= W - 3) x = W - 3;
  if (y < 3) y = 3; else if (y > H - 3) y = H - 3;
  return { x, y };
}
function NearestPoint(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
const GetParallelTo = (p, a, b) => ({ x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) });
function Intersect(p0, p1, p2, p3) {
  const l4 = p0.y - p1.y, l6 = p1.x - p0.x, l8 = p0.x * p1.y - p0.y * p1.x;
  const l10 = p2.y - p3.y, l12 = p3.x - p2.x, l14 = p2.x * p3.y - p2.y * p3.x;
  const l16 = l6 * l14 - l12 * l8, l18 = l8 * l10 - l14 * l4, l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1) return { x: NaN, y: NaN };
  return { x: l16 / l20, y: l18 / l20 };
}
const Mid2 = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const Mid3 = (a, b, c) => ({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 });
function ComputeConfiguration(P) {
  let M = GetParallelTo(P, T[0], T[2]);
  M = Intersect(T[1], T[2], P, M);
  const E = Mid2(T[2], P);
  const D = Mid3(T[1], P, M);
  const L1 = GetParallelTo(T[2], T[0], T[1]);
  const Q = { x: T[2].x + (P.x - M.x), y: T[2].y + (P.y - M.y) };
  const L2 = GetParallelTo(Q, T[1], T[2]);
  const N = Intersect(T[2], L1, Q, L2);
  const F = Mid3(Q, N, T[2]);
  return { P, M, E, D, Q, N, F };
}

/* ------------------------------------------------------------ sample space */

const us = [];
for (let i = -3000; i <= 4000; i++) us.push(i / 1000);
const pics = us.map((u) => Core.compute({ u }));
const worstOver = (fn, list = pics) => list.reduce((w, g) => Math.max(w, fn(g)), 0);
const { A, B, C } = pics[0];
const s = d(A, B);

/* -------------------------------------------- 1. the triangle and options */

check("A, B, C are where init() puts them", [A, B, C].every((p, i) => d(p, T[i]) < 1e-12));
check("ABC is equilateral", near(d(A, B), d(B, C)) && near(d(B, C), d(C, A)));
check("A is lower right, B lower left, C on top, AB level",
  A.x > C.x && C.x > B.x && C.y < B.y && near(A.y, B.y));
const first = Core.start();
check("the opening P is CreateMidPoint(0.3): BP = 0.3 BA",
  d(Core.pointAt(first.u), P0) < 1e-9 && near(first.u, 0.3));
equal("first embed: names ticked, hint clear", [first.showNames, first.showHint], [true, false]);
equal("second embed (ShowHint=1) is the same picture with the hint ticked",
  Core.start({ showHint: true }).showHint, true);

/* --------------------------------------------- 2. against the applet's code */

{
  let worst = 0, skipped = 0;
  for (let x = -20; x <= 520; x++) {
    for (let y = -20; y <= 520; y++) {
      const q = VerifyPoint(x, y);
      const want = NearestPoint(q, T[0], T[1]);
      // NearestPoint would leave a pointer within sqrt(0.1) px of A where it is.
      if (want === q) skipped++;
      worst = Math.max(worst, d(Core.drag({ x, y }), want));
    }
  }
  check("drag matches VerifyPoint + NearestPoint on every pixel in and around the canvas", worst < 1e-9, `worst ${worst}`);
  equal("no whole pixel falls in NearestPoint's unprojected disc round A", skipped, 0);
  check("the drag range is the 3 px margin on the level line AB",
    near(Core.pointAt(Core.MIN_U).x, 3) && near(Core.pointAt(Core.MAX_U).x, 497) &&
    Core.MIN_U < -0.6 && Core.MAX_U > 1.6 && Core.MAX_U < 2);
}
{
  let worst = 0;
  for (const g of pics) {
    const ref = ComputeConfiguration(g.P);
    for (const n of NAMES) worst = Math.max(worst, d(g[n], ref[n]));
  }
  check(`${us.length} values of u: every point matches ComputeConfiguration`, worst < 1e-7, `worst ${worst}`);
}
{
  // Recorded from the applet's own classes (VerifyPoint, UpdateLocation, ComputeConfiguration).
  const rows = [
    { q: [-50, 10], P: [3, 312.5], M: [72.373412, 432.658275], E: [126.5, 218.75], D: [72.373412, 352.552758], Q: [180.626588, 4.841725], N: [111.253175, 125], F: [180.626588, 84.947242] },
    { q: [100, 312], P: [100, 312.5], M: [120.873412, 348.653811], E: [175, 218.75], D: [120.873412, 324.55127], Q: [229.126588, 88.846189], N: [208.253175, 125], F: [229.126588, 112.94873] },
    { q: [142, 100], P: [142, 312.5], M: [141.873412, 312.280744], E: [196, 218.75], D: [141.873412, 312.426915], Q: [250.126588, 125.219256], N: [250.253175, 125], F: [250.126588, 125.073085] },
    { q: [400, 312], P: [400, 312.5], M: [270.873412, 88.846189], E: [325, 218.75], D: [270.873412, 237.94873], Q: [379.126588, 348.653811], N: [508.253175, 125], F: [379.126588, 199.55127] },
    { q: [497, 300], P: [497, 312.5], M: [319.373412, 4.841725], E: [373.5, 218.75], D: [319.373412, 209.947242], Q: [427.626588, 432.658275], N: [605.253175, 125], F: [427.626588, 227.552758] },
  ];
  let worst = 0;
  for (const r of rows) {
    const g = Core.construct(Core.fraction(Core.drag({ x: r.q[0], y: r.q[1] })));
    for (const n of NAMES) worst = Math.max(worst, d(g[n], { x: r[n][0], y: r[n][1] }));
  }
  check("five drags give the points the applet's classes give in a JVM", worst < 2e-6, `worst ${worst}`);
}

/* ----------------------------------------------- 3. an independent route */

{
  const a = minus(A, B), c = minus(C, B);
  const comb = (i, j) => ({ x: B.x + i * a.x + j * c.x, y: B.y + i * a.y + j * c.y });
  let worst = 0;
  for (const g of pics) {
    const u = g.u;
    const want = {
      P: comb(u, 0), M: comb(0, u), D: comb(u / 3, u / 3), E: comb(u / 2, 1 / 2),
      Q: comb(u, 1 - u), N: comb(u, 1), F: comb(2 * u / 3, 1 - u / 3),
    };
    for (const n of NAMES) worst = Math.max(worst, d(g[n], want[n]));
  }
  check("every point is the expected combination of BA and BC", worst < 1e-7, `worst ${worst}`);
}

/* --------------------------------------------------- 4. the page's claims */

const proper = pics.filter((g) => Math.abs(g.u) > 1e-9);

check("PM is parallel to AC, with M on line BC and P on line AB", worstOver((g) => Math.max(
  Math.abs(cross(minus(g.M, g.P), minus(C, A))) / s / s,
  Math.abs(cross(minus(g.M, B), minus(C, B))) / s / s,
  Math.abs(cross(minus(g.P, B), minus(A, B))) / s / s)) < 1e-9);
check("BMP is equilateral, of side |u| AB", worstOver((g) => Math.max(
  Math.abs(g.lengths.BM - Math.abs(g.u) * s), Math.abs(g.lengths.MP - g.lengths.BM),
  Math.abs(g.lengths.PB - g.lengths.BM))) < 1e-7);
check("D is the centre of BMP and E the midpoint of CP", worstOver((g) => Math.max(
  Math.abs(d(g.D, B) - d(g.D, g.M)), Math.abs(d(g.D, g.M) - d(g.D, g.P)),
  Math.abs(d(g.E, g.C) - d(g.E, g.P)), Math.abs(d(g.E, g.C) + d(g.E, g.P) - d(g.C, g.P)))) < 1e-7);
check("CQN is congruent to BMP, with Q on line AC", worstOver((g) => Math.max(
  Math.abs(g.lengths.CQ - g.lengths.BM), Math.abs(g.lengths.QN - g.lengths.BM),
  Math.abs(g.lengths.NC - g.lengths.BM), Math.abs(cross(minus(g.Q, C), minus(A, C))) / s)) < 1e-7);
check("a half turn about E swaps P with C, M with Q, B with N and D with F", worstOver((g) =>
  Math.max(...[[g.P, C], [g.M, g.Q], [B, g.N], [g.D, g.F]].map(([p, q]) => d(Mid2(p, q), g.E)))) < 1e-7);
check("F is the centre of CQN", worstOver((g) => Math.max(
  Math.abs(d(g.F, C) - d(g.F, g.Q)), Math.abs(d(g.F, g.Q) - d(g.F, g.N)))) < 1e-7);
check("CF equals DP as a vector, so CF is parallel and equal to DP",
  worstOver((g) => d(minus(g.F, C), minus(g.P, g.D))) < 1e-7);
check("E is the midpoint of DF", worstOver((g) => d(Mid2(g.D, g.F), g.E)) < 1e-7);
{
  const flat = pics.filter((g) => Math.abs(cross(minus(g.P, g.D), minus(C, g.D))) < 1e-6).map((g) => g.u);
  equal("CFPD is flat only at P = B and at BP = 2 BA (the page calls it a parallelogram)", flat, [0, 2]);
}
check("AB = AC and BD = CF", near(d(A, B), d(A, C)) &&
  worstOver((g) => Math.abs(g.lengths.BD - g.lengths.CF)) < 1e-7);
check("ANGLES ABD = ACF = 30 degrees whenever P is on A's side of B",
  proper.filter((g) => g.u > 0).every((g) => near(deg(B, A, g.D), 30, 1e-5) && near(deg(C, A, g.F), 30, 1e-5)));
check("beyond B both angles are 150 degrees, so the page's 30 is not true there",
  proper.filter((g) => g.u < 0).every((g) => near(deg(B, A, g.D), 150, 1e-5) && near(deg(C, A, g.F), 150, 1e-5)));
check("at P = B, D is B and F is C: the two angles do not exist",
  (() => { const g = Core.compute({ u: 0 }); return d(g.D, B) < 1e-9 && d(g.F, C) < 1e-9 && g.angles.ABD === null && g.angles.ACF === null; })());
check("triangles ABD and ACF are congruent in every position", worstOver((g) => Math.max(
  Math.abs(d(A, B) - d(A, C)), Math.abs(d(B, g.D) - d(C, g.F)), Math.abs(d(A, g.D) - d(A, g.F)))) < 1e-7);
{
  // One fixed 60 degree turn about A takes B to C; it must take D to F.
  const sign = Math.sign(cross(minus(B, A), minus(C, A)));
  const turn = (p) => {
    const t = sign * Math.PI / 3, v = minus(p, A);
    return { x: A.x + v.x * Math.cos(t) - v.y * Math.sin(t), y: A.y + v.x * Math.sin(t) + v.y * Math.cos(t) };
  };
  check("a 60 degree turn about A takes B to C and D to F",
    d(turn(B), C) < 1e-9 && worstOver((g) => d(turn(g.D), g.F)) < 1e-7);
}
check("ADF is equilateral and never shrinks to nothing", worstOver((g) => Math.max(
  Math.abs(g.lengths.AD - g.lengths.DF), Math.abs(g.lengths.DF - g.lengths.AF))) < 1e-7 &&
  pics.every((g) => g.lengths.AD > s / 2 - 1e-7));
check("ADE has 30 degrees at A, 60 at D, 90 at E, for every u from -3 to 4", worstOver((g) => Math.max(
  Math.abs(deg(g.A, g.D, g.E) - 30), Math.abs(deg(g.D, g.A, g.E) - 60), Math.abs(deg(g.E, g.A, g.D) - 90),
  Math.abs(g.angles.DAE - 30), Math.abs(g.angles.ADE - 60), Math.abs(g.angles.AED - 90))) < 1e-5);
{
  const tilt = (u) => deg(A, B, Core.compute({ u }).D);
  const steps = Array.from({ length: 11 }, (_, i) => tilt(i / 10));
  check("ADE is cast obliquely: the angle BAD runs from 0 to 30 degrees as P goes from B to A",
    near(steps[0], 0, 1e-5) && near(steps[10], 30, 1e-5) && steps.every((v, i) => i === 0 || v > steps[i - 1]));
}
check("AD squared is AB squared times (1 - u + u u / 3)",
  worstOver((g) => Math.abs(g.lengths.AD ** 2 / s ** 2 - (1 - g.u + g.u * g.u / 3))) < 1e-9);
{
  const small = pics.reduce((b, g) => (g.lengths.AD < b.lengths.AD ? g : b));
  check("ADE is smallest at BP = 1.5 BA, where AD = AB / 2, and a drag reaches it",
    near(small.u, 1.5) && near(small.lengths.AD, s / 2) && Core.MAX_U > 1.5);
}

/* ------------------------------------------------- 5. moves and the record */

{
  const st = Core.start();
  check("a fresh picture is not finished", Core.result(st) === null && st.moves === 0);
  const moved = Core.move(st, { type: "point", point: { x: 300, y: 40 } });
  check("moving P marks the picture explored and leaves the given state alone",
    near(Core.pointAt(moved.u).x, 300) && Core.result(moved) === "done" && moved.moves === 1 &&
    st.moves === 0 && near(st.u, 0.3));
  check("a pointer far outside stops at the margin",
    near(Core.move(st, { type: "point", point: { x: -1e6, y: 0 } }).u, Core.MIN_U) &&
    near(Core.move(st, { type: "point", point: { x: 1e6, y: 0 } }).u, Core.MAX_U));
  check("a move that changes nothing is no move",
    Core.move(st, { type: "point", point: { x: Core.pointAt(0.3).x, y: 7 } }) === null &&
    Core.move(st, { type: "option", key: "showHint", value: false }) === null);
  const bare = Core.move(st, { type: "option", key: "showNames", value: false });
  const hint = Core.move(st, { type: "option", key: "showHint", value: true });
  check("the hint counts as exploring, hiding the names does not",
    bare.showNames === false && Core.result(bare) === null && hint.showHint && Core.result(hint) === "done");
  const back = Core.move(moved, { type: "reset" });
  check("Reset restores the opening picture and keeps the finished mark",
    near(back.u, 0.3) && back.showNames && !back.showHint && Core.result(back) === "done");
  check("bad moves are refused",
    [null, { type: "win" }, { type: "point" }, { type: "point", point: { x: NaN, y: 1 } },
      { type: "option", key: "u", value: true }, { type: "option", key: "showHint", value: 1 }]
      .every((m) => Core.move(st, m) === null) && Core.move(null, { type: "reset" }) === null);
  const pos = Core.position(moved);
  check("the saved position is small plain data that rebuilds the picture",
    JSON.stringify(pos).length < 300 && Math.abs(Core.start(pos).u - moved.u) < 1e-4 &&
    pos.angles.A === 30 && pos.angles.D === 60 && pos.angles.E === 90);
  check("no construction for a missing or non-finite u",
    Core.compute(null) === null && Core.construct(NaN) === null);
}

done("right-in-equilateral-2");
