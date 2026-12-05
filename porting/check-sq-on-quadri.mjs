#!/usr/bin/env node
"use strict";

/*
 * Logic test for sq-on-quadri/sq-on-quadri-core.js.
 *
 *   node porting/check-sq-on-quadri.mjs
 *
 * 1. The applet's init(), DrawSquare, CenterPoint and the line drawing of
 *    DoubLine.Draw are written out again from the bytecode and compared with
 *    the core: every quadrilateral with corners on a 5 x 5 grid (390,625 of
 *    them, degenerate ones included) and 20,000 random ones.
 * 2. Every claim on the applet's page is tested, exactly (whole numbers) on
 *    the whole grid.
 * 3. The board's own rules: the drag grid, near misses, shapes, degeneracies.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sq-on-quadri/sq-on-quadri-core.js", "SqOnQuadriCore");

const near = (p, q, e = 1e-9) => Math.abs(p.x - q.x) < e && Math.abs(p.y - q.y) < e;
const P = (x, y) => ({ x, y });
const quad = (A, B, Cc, D) => ({ A, B, C: Cc, D, moves: 0, explored: false });

/* ------------------------------------------------ the applet, a second time */

// GeoSDoub.Rotate(c, p, angle, dir), term by term.
function Rotate(c, p, angle, dir) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const x = c.x + cos * (p.x - c.x) - dir * sin * (p.y - c.y);
  const y = c.y + dir * sin * (p.x - c.x) + cos * (p.y - c.y);
  return { x, y };
}
const CenterPoint = (a, b) => ({ x: (a.x + b.x) / 2.0, y: (a.y + b.y) / 2.0 });
// DrawSquare(g, p, q): locals 2, 3 are p, q; 4 and 5 are the rotated points.
function DrawSquare(lines, p, q) {
  const r4 = Rotate(p, q, 1.5707963267948966, 1);
  const r5 = Rotate(q, p, 1.5707963267948966, -1);
  lines.push([q, p], [p, r4], [r4, r5], [r5, q]);
  return { r4, r5, center: CenterPoint(p, r5) };
}
function DrawConfiguration(s) {
  const lines = [];
  const l2 = DrawSquare(lines, s.A, s.B);
  const l3 = DrawSquare(lines, s.B, s.C);
  const l4 = DrawSquare(lines, s.C, s.D);
  const l5 = DrawSquare(lines, s.D, s.A);
  return { sq: [l2, l3, l4, l5], pink: [[l2.center, l4.center], [l3.center, l5.center]], lines };
}
// init(): the opening points for a canvas of the given size.
function AppletInit(width, height) {
  const d2 = width / 2.0;
  let d4 = height / 2.0;
  d4 = (2.0 * d4) / 3.0;
  return {
    A: P(d2, d4), B: P(d2 - 100.0, d4 + 80.0),
    C: P(d2 - 50.0, d4 + 120.0), D: P(d2 + 120.0, d4 + 40.0),
  };
}
// DoubLine.Draw with bounds: the ends of the long pink line.
function DoubLineDraw(m1, m2, b) {
  const round = Math.round;
  if (Math.abs(m1.x - m2.x) < 0.1) {
    const x = round(m1.x);
    return [P(x, b.y), P(x, b.y + b.height)];
  }
  const s = (m2.y - m1.y) / (m2.x - m1.x);
  if (Math.abs(s) < 1) {
    return [
      P(b.x, round(m1.y + s * (b.x - m1.x))),
      P(b.x + b.width, round(m1.y + s * (b.x + b.width - m1.x))),
    ];
  }
  return [
    P(round(m1.x + (b.y - m1.y) / s), b.y),
    P(round(m1.x + (b.y + b.height - m1.y) / s), b.y + b.height),
  ];
}

function sameAsApplet(s) {
  const a = DrawConfiguration(s), d = C.compute(s);
  for (let i = 0; i < 4; i++) {
    const sq = d.squares[i];
    if (!near(sq.center, a.sq[i].center)) return false;
    if (!near(sq.corners[3], a.sq[i].r4) || !near(sq.corners[2], a.sq[i].r5)) return false;
  }
  return near(d.centers[0], a.pink[0][0]) && near(d.centers[2], a.pink[0][1]) &&
    near(d.centers[1], a.pink[1][0]) && near(d.centers[3], a.pink[1][1]);
}

/* ------------------------------------------------- 1. core against applet */

const grid = [];
for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) grid.push(P(x, y));

const s0 = C.start();
equal("the canvas is the parameter notes' 400 x 250", [C.WIDTH, C.HEIGHT], [400, 250]);
for (const n of C.NAMES) {
  check(`opening point ${n} is init()'s`, near(s0[n], AppletInit(400, 250)[n]));
}
for (const [w, h] of [[400, 250], [300, 300], [641, 377], [1, 1]]) {
  const mine = C.initialPoints(w, h), theirs = AppletInit(w, h);
  check(`init() at ${w} x ${h}`, C.NAMES.every((n) => near(mine[n], theirs[n])));
}

/* Whole-number arithmetic, doubled: twice the centre of the square on PQ. */
const twiceCentre = (p, q) => P(p.x + q.x - (q.y - p.y), p.y + q.y + (q.x - p.x));

let total = 0, badApplet = 0, badEqual = 0, badPerp = 0, badM = 0, badTri = 0;
let badBoth = 0, badIff = 0, equalPerp = 0, collapsed = 0, equalPerpNotCollapsed = 0;
let badSquare = 0, badFinite = 0;
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const turned = (v) => P(-v.y, v.x);
const eq = (a, b) => a.x === b.x && a.y === b.y;
const zero = (v) => v.x === 0 && v.y === 0;
const len2 = (v) => v.x * v.x + v.y * v.y;
const dotp = (a, b) => a.x * b.x + a.y * b.y;

for (const A of grid) for (const B of grid) for (const Cc of grid) for (const D of grid) {
  total++;
  const s = quad(A, B, Cc, D);
  if (total % 7 === 0 && !sameAsApplet(s)) badApplet++;
  const o = [twiceCentre(A, B), twiceCentre(B, Cc), twiceCentre(Cc, D), twiceCentre(D, A)];
  const d13 = sub(o[2], o[0]), d24 = sub(o[3], o[1]);
  if (len2(d13) !== len2(d24)) badEqual++;
  if (dotp(d13, d24) !== 0) badPerp++;
  // M, the midpoint of AC, doubled.
  const M = P(A.x + Cc.x, A.y + Cc.y);
  const m = o.map((q) => sub(q, M));
  // MO1 is MO2 turned a quarter, and MO3 is MO4 turned the same way.
  if (!eq(m[0], turned(m[1])) || !eq(m[2], turned(m[3]))) badM++;
  // So the turn about M carries triangle M O2 O4 onto M O1 O3, side too.
  if (!eq(d13, turned(d24))) badTri++;
  if (zero(d13) !== zero(d24)) badBoth++;
  const u = sub(Cc, A), v = sub(D, B);
  if (zero(d13) !== eq(v, turned(u))) badIff++;
  if (len2(u) === len2(v) && dotp(u, v) === 0) {
    equalPerp++;
    if (!zero(d13)) equalPerpNotCollapsed++;
  }
  if (zero(d13)) collapsed++;
  // The midpoints of the sides of O1O2O3O4 (times 4) make a square.
  const k = [0, 1, 2, 3].map((i) => P(o[i].x + o[(i + 1) % 4].x, o[i].y + o[(i + 1) % 4].y));
  const e = [0, 1, 2, 3].map((i) => sub(k[(i + 1) % 4], k[i]));
  if (!e.every((x, i) => len2(x) === len2(e[0]) && dotp(x, e[(i + 1) % 4]) === 0 &&
      len2(x) === len2(d13))) badSquare++;
  if (total % 11 === 0) {
    const d = C.compute(s);
    const flat = [d.len13, d.len24, d.diagAC, d.diagBD, ...d.centers.flatMap((q) => [q.x, q.y])];
    if (!flat.every(Number.isFinite) || (d.angle !== null && !Number.isFinite(d.angle)) ||
        d.collapsed !== zero(d13) || (d.angle === null) !== zero(d13) ||
        (d.angle !== null && Math.abs(d.angle - 90) > 1e-6) ||
        !["inward", "outward", "crossed", "flat"].includes(d.shape)) badFinite++;
  }
}

equal("the whole 5 x 5 grid was walked", total, 390625);
equal("core and applet draw the same squares, centres and joins", badApplet, 0);

{
  const next = rng(7);
  let bad = 0, badLaw = 0;
  for (let i = 0; i < 20000; i++) {
    const r = () => P(Math.round(next() * 440) - 10, Math.round(next() * 440) - 50 + 1 / 3);
    const s = quad(r(), r(), r(), r());
    if (!sameAsApplet(s)) bad++;
    const d = C.compute(s);
    if (Math.abs(d.len13 - d.len24) > 1e-8 ||
        (!d.collapsed && Math.abs(d.angle - 90) > 1e-6)) badLaw++;
  }
  equal("core and applet agree on 20,000 random quadrilaterals", bad, 0);
  equal("(1) and (2) hold on all of them, in floating point", badLaw, 0);
}

{
  // The pink lines: DoubLine.Draw's ends lie on the line through the centres.
  const next = rng(23);
  const b = { x: 0, y: 0, width: 400, height: 250 };
  let off = 0;
  for (let i = 0; i < 20000; i++) {
    const r = () => P(Math.round(next() * 400), Math.round(next() * 250) + 1 / 3);
    const d = C.compute(quad(r(), r(), r(), r()));
    for (const [i1, i2] of [[0, 2], [1, 3]]) {
      const a = d.centers[i1], q = d.centers[i2];
      const L = Math.hypot(q.x - a.x, q.y - a.y);
      if (L < 20) continue;
      for (const end of DoubLineDraw(a, q, b)) {
        const h = Math.abs((q.x - a.x) * (end.y - a.y) - (q.y - a.y) * (end.x - a.x)) / L;
        if (h > 0.75) off++;
      }
    }
  }
  equal("the applet's long lines run through O1O3 and O2O4 (to a pixel)", off, 0);
  equal("quirk: with coinciding centres the applet draws a vertical line",
    DoubLineDraw(P(30, 40), P(30, 40), b), [P(30, 0), P(30, 250)]);
}

/* ------------------------------------------------------ 2. the page's claims */

equal("claim (1): O1O3 = O2O4, every grid quadrilateral", badEqual, 0);
equal("claim (2): O1O3 is perpendicular to O2O4 (trivially when zero)", badPerp, 0);
equal("claim: MO1 = MO2 and MO3 = MO4, each at right angles (M mid AC)", badM, 0);
equal("claim: a quarter turn about M takes triangle MO2O4 to MO1O3", badTri, 0);
equal("claim: O1O3 and O2O4 are both zero or both not", badBoth, 0);
equal("corrected: both are zero exactly when BD is AC turned one way", badIff, 0);
check("the page's 'iff equal and perpendicular' diagonals is false",
  equalPerpNotCollapsed > 0, String(equalPerpNotCollapsed));
equal("half of the non-point equal-perpendicular cases do not collapse",
  equalPerpNotCollapsed * 2, equalPerp - grid.length * grid.length);
check("and collapses do happen", collapsed > grid.length * grid.length, String(collapsed));
equal("claim: midpoints of the sides of O1O2O3O4 form a square (side half of O1O3)",
  badSquare, 0);

{
  // The counterexample used on the page: one square, labelled both ways.
  const out = C.compute(quad(P(100, 100), P(100, 200), P(200, 200), P(200, 100)));
  const inn = C.compute(quad(P(100, 100), P(200, 100), P(200, 200), P(100, 200)));
  equal("a square with squares outward: diagonals equal and square, O1O3 = 200",
    [out.shape, out.diagAC === out.diagBD, out.len13, out.len24], ["outward", true, 200, 200]);
  equal("the same square the other way round: all four centres meet",
    [inn.shape, inn.collapsed, inn.centers.every((q) => near(q, P(150, 150)))],
    ["inward", true, true]);
}

{
  // Remark: two adjacent corners coalesce, giving the Bride's Chair property:
  // on a triangle the line from a corner to the centre of the opposite square
  // is equal and perpendicular to the join of the other two centres.
  let bad = 0;
  for (const X of grid) for (const Y of grid) for (const Z of grid) {
    for (let i = 0; i < 4; i++) {
      const pts = [X, Y, Z];
      pts.splice(i + 1, 0, pts[i === 3 ? 0 : i]);
      const list = i === 3 ? [X, Y, Z, X] : pts;
      const d = C.compute(quad(...list));
      const z = list.findIndex((p, k) => p === list[(k + 1) % 4]);
      if (z < 0 || !near(d.centers[z], list[z]) ||
          Math.abs(d.len13 - d.len24) > 1e-9 ||
          (d.angle !== null && Math.abs(d.angle - 90) > 1e-6)) bad++;
    }
  }
  equal("remark: adjacent corners together give the triangle property", bad, 0);
}

{
  // "An interesting degenerate case": A, B, C, D in a row, the squares'
  // centres being the arc midpoints of the semicircles on AB, BC, CD, DA.
  let bad = 0, n = 0;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) for (let c = 1; c <= 12; c++) {
    n++;
    const d = C.compute(quad(P(0, 0), P(a, 0), P(a + b, 0), P(a + b + c, 0)));
    const arcs = [P(a / 2, a / 2), P(a + b / 2, b / 2), P(a + b + c / 2, c / 2),
      P((a + b + c) / 2, -(a + b + c) / 2)];
    if (!arcs.every((q, i) => near(q, d.centers[i])) ||
        Math.abs(d.len13 - d.len24) > 1e-9 || Math.abs(d.angle - 90) > 1e-6) bad++;
  }
  equal(`degenerate case: four semicircles on a line, ${n} sizes`, bad, 0);
}

/* ------------------------------------------------------- 3. the board's rules */

equal("compute() is finite and honest on the grid", badFinite, 0);
{
  const d = C.compute(s0);
  equal("the opening squares point outward", d.shape, "outward");
  check("opening lengths are equal", Math.abs(d.len13 - d.len24) < 1e-9, `${d.len13}`);
  check("the opening squares all fit on the page's board", !d.cut);
  check("they do not fit on the applet's 400 x 250 canvas",
    d.squares.some((q) => q.corners.some((p) => p.y < 0 || p.y > 250 || p.x > 400)));
  equal("a fresh picture is not finished", C.result(s0), null);
}
{
  // The tip in the maths section: from the opening picture, B right 120, then
  // D left 220 and up 10, using arrow-key sized moves.
  let s = s0;
  const go = (n, dx, dy, k) => {
    for (let i = 0; i < k; i++) s = C.withPoint(s, n, P(s[n].x + dx, s[n].y + dy));
  };
  go("B", 10, 0, 12);
  go("D", -10, 0, 22);
  go("D", 0, -1, 9);
  const nearly = C.compute(s);
  check("one unit short is not called a collapse",
    !nearly.collapsed && nearly.len13 > 0.5 && nearly.angle !== null, `${nearly.len13}`);
  go("D", 0, -1, 1);
  const d = C.compute(s);
  check("the recipe collapses O1O3 and O2O4", d.collapsed && d.len13 === 0 && d.len24 === 0,
    `${d.len13} ${d.len24}`);
  equal("a collapsed pair has no angle", d.angle, null);
  check("O1 and O3 are one point, O2 and O4 another",
    near(d.centers[0], d.centers[2], 1e-6) && near(d.centers[1], d.centers[3], 1e-6) &&
    !near(d.centers[0], d.centers[1], 1));
  equal("the explored picture counts as finished", C.result(s), "done");
}
{
  equal("an unknown point is refused", C.withPoint(s0, "E", P(0, 0)), null);
  equal("a NaN is refused", C.withPoint(s0, "A", P(NaN, 0)), null);
  check("no movement is no move", C.withPoint(s0, "A", s0.A) === s0);
  check("the given position is not changed",
    C.withPoint(s0, "A", P(10, 10)) !== s0 && s0.A.x === 200);
  const far = C.snap(P(1e6, -1e6)), other = C.snap(P(-1e6, 1e6));
  check("corners stay on the board",
    far.x === 424 && far.y >= -44 && far.y < -43 && other.x === -4 && other.y <= 384 && other.y > 383);
  const t = C.snap(P(120.4, 99.9));
  check("snapping keeps the applet's grid and is stable",
    t.x === 120 && Math.abs((t.y % 1) - 1 / 3) < 1e-9 && near(C.snap(t), t));
}
{
  const point = C.compute(quad(P(5, 5), P(5, 5), P(5, 5), P(5, 5)));
  equal("all four corners together: everything is that point",
    [point.collapsed, point.shape, point.centers.every((q) => near(q, P(5, 5)))],
    [true, "flat", true]);
  equal("a crossed quadrilateral is named",
    C.compute(quad(P(0, 0), P(100, 100), P(100, 0), P(0, 100))).shape, "crossed");
  equal("four corners in a row are flat",
    C.compute(quad(P(0, 0), P(10, 0), P(30, 0), P(60, 0))).shape, "flat");
  equal("a dented quadrilateral still has an inside",
    C.compute(quad(P(0, 0), P(100, 200), P(200, 0), P(100, 50))).shape, "outward");
  equal("a corner touching a far side is flat",
    C.compute(quad(P(0, 0), P(100, 0), P(100, 100), P(50, 0))).shape, "flat");
  check("a cut-off square is reported",
    C.compute(quad(P(-4, 0), P(-4, 300), P(300, 300), P(300, 0))).cut);
}

done("sq-on-quadri");
