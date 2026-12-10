#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-parallelograms/two-parallelograms-core.js.
 *
 *   node porting/check-two-parallelograms.mjs
 *
 * The grid is every combination of A.x, B.x, D.x and E.x from a set of
 * nine values spanning the board (9^4 = 6561 positions, base rows and
 * top rows fixed as the drags keep them), including A left of, level
 * with and right of B, and every leaning of the two tops. Over that
 * grid: the derived corners C and F, the L/U ordering, both staircase
 * chains and the Colorful fills are compared with a second, literal
 * transcription of the applet's Compute/Draw written below (the same
 * cross-product intersection, |det| < 1 guard and no-progress stop --
 * a crossing that lands exactly on a top corner is decided by the
 * floating-point arithmetic, so the transcription keeps the applet's
 * own operation order); both parallelograms
 * are shown to have area |AB| times the row distance; every rung is
 * shown to be one base vector wide; the two staircases are shown to
 * make steps together (neither is empty alone, and their counts
 * differ by at most one); the coloured strips are shown to have equal
 * total area, piece by matching piece; and a missing staircase is
 * shown to happen only when the first crossing falls past the top
 * edge or the slanted sides run parallel.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("two-parallelograms/two-parallelograms-core.js", "TwoParallelogramsCore");
const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const ptEq = (p, q) => {
  const fp = Number.isFinite(p.x) && Number.isFinite(p.y);
  const fq = Number.isFinite(q.x) && Number.isFinite(q.y);
  if (!fp || !fq) return fp === fq;
  return near(p.x, q.x, 1e-6) && near(p.y, q.y, 1e-6);
};
const vecEq = (p, q, r, s) => near((p.x - q.x) - (r.x - s.x), 0, 1e-6) && near((p.y - q.y) - (r.y - s.y), 0, 1e-6);

/* --------------------------------------------- draggable point rules */

{
  const s = C.start({});
  equal("the opening picture is as on a 400x300 canvas",
    [s.A, s.B, s.D, s.E, s.colorful, s.explored],
    [pt(180, 263), pt(220, 263), pt(340, 37), pt(120, 37), false, false]);

  const movedA = C.movePoint(s, "A", pt(95, 12));
  check("dragging A is Fix(2): only x changes",
    movedA.A.x === 95 && movedA.A.y === s.A.y && movedA.explored === true &&
    ptEq(movedA.B, s.B) && ptEq(movedA.D, s.D) && ptEq(movedA.E, s.E));
  check("dragging D or E keeps their top row",
    (() => {
      const mD = C.movePoint(s, "D", pt(10, 200));
      const mE = C.movePoint(s, "E", pt(390, 5));
      return mD.D.y === 37 && mE.E.y === 37 && mD.D.x === C.MARGIN && mE.E.x === C.WIDTH - C.MARGIN;
    })());
  check("an unknown point or a NaN drag changes nothing",
    C.movePoint(s, "C", pt(1, 1)) === s && C.movePoint(s, "A", pt(NaN, 3)) === s);
  check("Colorful toggles without moving points, and reset keeps it",
    (() => {
      const on = C.setColorful(s, true);
      const back = C.setColorful(on, false);
      const rst = C.reset(on);
      return on.colorful === true && on.explored === true && back.colorful === false &&
        ptEq(on.A, s.A) && ptEq(rst.D, s.D) && rst.colorful === true && rst.explored === false;
    })());
  check("an illustration never ends in a win or loss", C.result(s) === null && C.result(movedA) === null);
}

/* --------------------------------- second transcription of Compute */

function par(p, q, r) { return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) }; }
function inter(p1, p2, p3, p4) {
  /* GeoSDoub.Intersect, literally: cross-product form, |det| < 1 is NaN. */
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / d, y: (c1 * a2 - c2 * a1) / d };
}
const inside = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
const isRow = (p1, p2, p3) => p1.y === p2.y && p2.y === p3.y && p2.x < p1.x && p1.x < p3.x;
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const same = (p, q) => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9;
const dist2 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

function appletCompute(A, B, D, E) {
  const Cc = pt(D.x + B.x - A.x, D.y);
  const Ff = pt(E.x + A.x - B.x, E.y);
  let L1, L2, U;
  if (A.x < B.x) {
    L1 = A; L2 = B;
    U = Ff.x < D.x ? [Ff, E, D, Cc] : [D, Cc, Ff, E];
  } else {
    L1 = B; L2 = A;
    U = Ff.x < D.x ? [E, Ff, Cc, D] : [Cc, D, E, Ff];
  }
  const [U1, U2, U3, U4] = U;
  const P1 = [], P2 = [], P3 = [], P4 = [];
  let cur = L1;
  for (let n = 0; n < 500; n++) {
    const p2 = par(cur, L1, U3);
    const hit = inter(cur, p2, U2, L2);
    if (inside(hit, U2, L2)) {
      const nxt = inter(hit, par(hit, L1, L2), L1, U1);
      if (!finite(nxt) || same(nxt, cur)) break;
      P1.push(nxt); P2.push(hit); cur = nxt;
    } else { P2.push(inter(cur, p2, U1, U2)); break; }
  }
  cur = L2;
  for (let n = 0; n < 500; n++) {
    const p2 = par(cur, L2, U2);
    const hit = inter(cur, p2, L1, U3);
    if (inside(hit, L1, U3)) {
      const nxt = inter(hit, par(hit, L1, L2), L2, U4);
      if (!finite(nxt) || same(nxt, cur)) break;
      P4.push(nxt); P3.push(hit); cur = nxt;
    } else { P3.push(inter(cur, p2, U3, U4)); break; }
  }
  const fills = [];
  const add = (strip, color, pts) => { if (pts.every(finite)) fills.push({ strip, color, points: pts }); };
  if (P1.length === 0) {
    if (P2.length) add(1, 0, [L1, U1, P2[0]]);
    if (P3.length) add(2, 0, [L2, U4, P3[0]]);
  } else {
    let idx = 0;
    for (let i = 0; i < P1.length; i++) {
      const p6 = P1[i], p5 = P2[i];
      add(1, idx, [i === 0 ? L1 : P1[i - 1], p5, p6]); idx += 1;
      const p4 = P2[i + 1];
      if (p4 === undefined) break;
      if (isRow(p4, U1, U2) && dist2(p4, U2) > 1) {
        if (dist2(p6, U1) > 1) { add(1, idx, [p5, p6, p4, U2]); idx += 1; }
        add(1, idx, [p6, p4, U1]); idx += 1;
      } else {
        add(1, idx, [p4, p6, p5]); idx += 1;
        if (i === P1.length - 1 && i === P2.length - 2) add(1, idx, [U1, U2, p6]);
      }
    }
    idx = 0;
    for (let i = 0; i < P4.length; i++) {
      const p6 = P4[i], p5 = P3[i];
      add(2, idx, [i === 0 ? L2 : P4[i - 1], p5, p6]); idx += 1;
      const p4 = P3[i + 1];
      if (p4 === undefined) break;
      if (isRow(p4, U3, U4) && dist2(p4, U3) > 1) {
        if (dist2(p6, U4) > 2) { add(2, idx, [p5, p6, p4, U3]); idx += 1; }
        add(2, idx, [p6, p4, U4]); idx += 1;
      } else {
        add(2, idx, [p4, p6, p5]); idx += 1;
        if (i === P4.length - 1 && i === P3.length - 2) { add(2, idx, [U4, U3, p6]); idx += 1; }
      }
    }
  }
  return { C: Cc, F: Ff, L1, L2, U, P1, P2, P3, P4, fills };
}

/* ------------------------------------------------- the exhaustive grid */

const XS = [30, 55, 90, 140, 190, 240, 290, 340, 370];
const BOT = 263, TOP = 37;
let nStates = 0;
let badCF = 0, badLU = 0, badChains = 0, badFills = 0, badArea = 0, badMid = 0;
let badRungs = 0, badConnectors = 0, badStepCounts = 0, badNoStep = 0, badStripSums = 0, badPieceAreas = 0;
let badParallel = 0;

for (const ax of XS) for (const bx of XS) for (const dx of XS) for (const ex of XS) {
  const s = { A: pt(ax, BOT), B: pt(bx, BOT), D: pt(dx, TOP), E: pt(ex, TOP), colorful: true, explored: true };
  const g = C.compute(s);
  const h = appletCompute(s.A, s.B, s.D, s.E);
  nStates++;

  if (!ptEq(g.C, h.C) || !ptEq(g.F, h.F)) badCF++;
  if (!ptEq(g.L1, h.L1) || !ptEq(g.L2, h.L2) ||
      !ptEq(g.U1, h.U[0]) || !ptEq(g.U2, h.U[1]) || !ptEq(g.U3, h.U[2]) || !ptEq(g.U4, h.U[3])) badLU++;
  const chainEq = (p, q) => p.length === q.length && p.every((v, i) => ptEq(v, q[i]));
  if (!chainEq(g.P1, h.P1) || !chainEq(g.P2, h.P2) || !chainEq(g.P3, h.P3) || !chainEq(g.P4, h.P4)) badChains++;
  const fillsEq = g.fills.length === h.fills.length && g.fills.every((f, i) =>
    f.strip === h.fills[i].strip && f.color === h.fills[i].color &&
    f.points.length === h.fills[i].points.length && f.points.every((v, j) => ptEq(v, h.fills[i].points[j])));
  if (!fillsEq) badFills++;

  /* Both parallelograms: area = |AB| x row distance, and the diagonals
     of each bisect each other. */
  const expectArea = Math.abs(bx - ax) * (BOT - TOP);
  if (!near(g.outerArea, expectArea, 1e-5) || !near(g.innerArea, expectArea, 1e-5)) badArea++;
  const mid = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  if (!ptEq(mid(g.A, g.C), mid(g.B, g.D)) || !ptEq(mid(g.A, g.E), mid(g.B, g.F))) badMid++;

  if (ax !== bx) {
    for (let i = 0; i < g.P1.length; i++) {
      if (!finite(g.P1[i]) || !finite(g.P2[i]) || !vecEq(g.P2[i], g.P1[i], g.L2, g.L1)) badRungs++;
    }
    for (let i = 0; i < g.P4.length; i++) {
      if (!finite(g.P4[i]) || !finite(g.P3[i]) || !vecEq(g.P4[i], g.P3[i], g.L2, g.L1)) badRungs++;
    }
    for (let i = 0; i + 1 < g.P2.length; i++) {
      const v = { x: g.P2[i + 1].x - g.P1[i].x, y: g.P2[i + 1].y - g.P1[i].y };
      const w = { x: g.U3.x - g.L1.x, y: g.U3.y - g.L1.y };
      if (!finite(v) || Math.abs(v.x * w.y - v.y * w.x) > 1e-5) badConnectors++;
    }
    for (let i = 0; i + 1 < g.P3.length; i++) {
      const v = { x: g.P3[i + 1].x - g.P4[i].x, y: g.P3[i + 1].y - g.P4[i].y };
      const w = { x: g.U2.x - g.L2.x, y: g.U2.y - g.L2.y };
      if (!finite(v) || Math.abs(v.x * w.y - v.y * w.x) > 1e-5) badConnectors++;
    }

    /* The two staircases take steps together. */
    const a = g.P1.length, b = g.P4.length;
    if ((a === 0) !== (b === 0) || Math.abs(a - b) > 1) badStepCounts++;

    /* No step at all only when the first crossing runs past the top
       edge or the slanted sides are parallel. */
    if (a === 0) {
      const hit = inter(g.L1, par(g.L1, g.L1, g.U3), g.U2, g.L2);
      if (finite(hit) && hit.y >= TOP - 1e-9) badNoStep++;
    }

    /* Equal slant vectors make the two parallelograms identical. */
    if (dx - ax === ex - bx) {
      if (!ptEq(g.C, g.E) || !ptEq(g.F, g.D)) badParallel++;
    }

    /* The coloured strips have equal total area, and matching pieces
       (same colour counter in each strip) have equal area. */
    const s1 = g.fills.filter((f) => f.strip === 1).reduce((t, f) => t + C.areaOf(f.points), 0);
    const s2 = g.fills.filter((f) => f.strip === 2).reduce((t, f) => t + C.areaOf(f.points), 0);
    if (!near(s1, s2, 1e-5)) badStripSums++;
    const byStrip = [new Map(), new Map()];
    for (const f of g.fills) byStrip[f.strip - 1].set(f.color, C.areaOf(f.points));
    for (const [k, v] of byStrip[0]) {
      if (byStrip[1].has(k) && !near(v, byStrip[1].get(k), 1e-5)) badPieceAreas++;
    }
  }
}

check(`derived corners C and F match everywhere (${nStates} positions)`, badCF === 0, `${badCF} bad`);
check("the L/U ordering matches the applet's branching everywhere", badLU === 0, `${badLU} bad`);
check("both staircase chains match the second transcription everywhere", badChains === 0, `${badChains} bad`);
check("the Colorful fills match the applet's drawing order everywhere", badFills === 0, `${badFills} bad`);
check("both areas equal base times height everywhere", badArea === 0, `${badArea} bad`);
check("each pair of vertices makes a parallelogram (diagonals bisect) everywhere", badMid === 0, `${badMid} bad`);
check("every rung is exactly one base vector wide everywhere", badRungs === 0, `${badRungs} bad`);
check("every connector runs parallel to the opposite slant everywhere", badConnectors === 0, `${badConnectors} bad`);
check("the two staircases step together (counts differ by at most one)", badStepCounts === 0, `${badStepCounts} bad`);
check("no staircase only when the first crossing passes the top edge", badNoStep === 0, `${badNoStep} bad`);
check("parallel slants make the two parallelograms identical", badParallel === 0, `${badParallel} bad`);
check("the two coloured strips have equal total area everywhere", badStripSums === 0, `${badStripSums} bad`);
check("matching coloured pieces have equal area everywhere", badPieceAreas === 0, `${badPieceAreas} bad`);

/* ------------------------------------------------------- the opening */

{
  const g = C.compute(C.start({}));
  check("the opening staircase takes six steps on each side",
    g.P1.length === 6 && g.P4.length === 6 && g.P2.length === 7 && g.P3.length === 7);
  check("the opening areas are 9040 (base 40 by height 226)",
    g.outerArea === 9040 && g.innerArea === 9040 && g.base === 40 && g.height === 226);
  const flat = C.compute({ A: pt(200, BOT), B: pt(200, BOT), D: pt(340, TOP), E: pt(120, TOP) });
  check("a zero base gives zero area and a status that says so",
    flat.outerArea === 0 && flat.innerArea === 0 &&
    /shrunk to a dot/.test(C.describe({ A: pt(200, BOT), B: pt(200, BOT), D: pt(340, TOP), E: pt(120, TOP) })));
  check("the status line states the equal areas",
    /area 9040: base 40 times height 226/.test(C.describe(C.start({}))));
}

done("two-parallelograms");
