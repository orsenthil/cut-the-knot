#!/usr/bin/env node
"use strict";

/*
 * Logic test for square-and-trapezoid/square-and-trapezoid-core.js.
 *
 *   node porting/check-square-and-trapezoid.mjs
 *
 * The core uses closed formulas. This file writes the applet's own methods a
 * second time, from the bytecode (GeoSDoub.Intersect, InsideTest.IsInside,
 * CTKGeometryPlus.DrawLine, Compute, ShowExtra, RightAngle.Mark), and compares
 * the two with E at every half unit across a wide range and the square in many
 * places. Then it tests each claim of the page in all three configurations.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("square-and-trapezoid/square-and-trapezoid-core.js", "SquareAndTrapezoidCore");
const S = C.SIDE;

/* ------------------------------------------- the applet's methods, literally */

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

function intersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const nx = b1 * c2 - b2 * c1;
  const ny = c1 * a2 - c2 * a1;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: nx / det, y: ny / det };
}

const isInside = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
function drawLine3(p1, p2, p3) {
  if (isInside(p2, p1, p3)) return [p1, p3];
  if (isInside(p3, p1, p2)) return [p1, p2];
  return [p2, p3];
}

function appletInit(w, h) {
  const w2 = Math.trunc(w / 2), h2 = Math.trunc(h / 2);
  const x0 = Math.trunc(w / 8);
  const s = Math.min(w2, h2) / 2.2;
  const y0 = (w - s) / 2;
  const A = { x: x0, y: y0 + s };
  const B = { x: A.x + s, y: A.y };
  const Cc = { x: B.x, y: B.y - s };
  const D = { x: A.x, y: Cc.y };
  const E = { x: B.x + (s * 2) / 3, y: B.y };
  return { s, A, B, C: Cc, D, E };
}

function appletCompute(P) {
  if (dist(P.A, P.E) < 1 || dist(P.B, P.E) < 1) return null;
  const F = intersect(P.D, P.E, P.B, P.C);
  const G = intersect(P.A, F, P.C, P.E);
  const H = intersect(P.B, G, P.D, P.E);
  const L = intersect(P.A, G, P.D, P.C);
  const M = intersect(P.B, G, P.D, P.C);
  return { F, G, H, L, M };
}

function appletExtra(A, B, E) {
  if (E.x > B.x) return ["CL", "GL", "EL", "GM"];
  if (A.x < E.x && E.x < B.x) return ["CM", "AL", "EL", "BM", "LD"];
  return ["HM", "EL", "DM"];
}

const close = (p, q, tol) => Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;

/** Every position of the sweep: the square in nine places, d in half units. */
const positions = [];
for (const x of [8, 62.5, 200, 384]) {
  for (const y of [S + C.TOP, 304, C.HEIGHT - C.TOP]) {
    for (let d = -1500; d <= 1500; d += 0.5) positions.push({ x, y, d, names: true, statement: true, extra: true });
  }
}
// Slivers: E just outside the one-unit zones, and very far away.
for (const d of [-1.0001, -1, 1, 1.0001, S - 1.0001, S - 1, S + 1, S + 1.0001, -1e5, 1e5]) {
  positions.push({ x: 62.5, y: 304, d, names: true, statement: true, extra: true });
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("the opening position", s, { x: 62.5, y: 304, d: 180, names: true, statement: false, extra: false });
  // The applet's own init for a 500 x 475 canvas gives the same figure to within
  // its rounding of the side (107.7 against 108) and of the integer x = 62.
  const a = appletInit(500, 475);
  check("the opening figure matches the applet's init", Math.abs(a.s - S) < 0.5 &&
    Math.abs(a.A.x - s.x) <= 0.5 && Math.abs(a.A.y - s.y) <= 0.5 &&
    Math.abs((a.E.x - a.A.x) / a.s - C.ratio(s)) < 1e-12);
  let same = true;
  for (let w = 200; w <= 900; w += 7) {
    for (let h = 200; h <= 900; h += 11) {
      const b = appletInit(w, h);
      same = same && Math.abs((b.E.x - b.A.x) / b.s - 5 / 3) < 1e-9 && b.E.y === b.A.y;
    }
  }
  check("at every applet size E starts at AE = 5/3 of AB", same);
}

/* --------------------------------------- 2. the core against the applet */

{
  let bad = 0, nan = 0, segBad = 0, extraBad = 0, markBad = 0, compared = 0, skipped = 0;
  for (const st of positions) {
    const p = C.points(st);
    const a = appletCompute(p);
    if (!a) {
      skipped++;
      if (!C.degenerate(st) || p.F || p.G || p.H || p.L || p.M) bad++;
      continue;
    }
    if (C.degenerate(st)) { bad++; continue; }
    compared++;
    for (const n of ["F", "G", "H", "L", "M"]) {
      if (!Number.isFinite(p[n].x) || !Number.isFinite(p[n].y)) nan++;
      const tol = 1e-7 * (1 + Math.abs(p[n].x) + Math.abs(p[n].y));
      if (!close(p[n], a[n], tol)) bad++;
    }
    const q = Object.assign({}, p, a);
    const want = [drawLine3(q.A, q.B, q.E), drawLine3(q.B, q.C, q.F), [q.C, q.D], [q.D, q.A],
      [q.C, q.E], drawLine3(q.A, q.F, q.G), drawLine3(q.D, q.E, q.F), drawLine3(q.B, q.G, q.H)];
    C.segments(st).forEach((seg, i) => {
      const tol = 1e-6 * (1 + Math.abs(want[i][0].x) + Math.abs(want[i][1].x));
      const ok = (close(seg[0], want[i][0], tol) && close(seg[1], want[i][1], tol)) ||
        (close(seg[0], want[i][1], tol) && close(seg[1], want[i][0], tol));
      if (!ok) segBad++;
    });
    if (C.extraSegments(st).join() !== appletExtra(p.A, p.B, p.E).join()) extraBad++;
    const mark = !(dist(a.H, p.B) < 2 || dist(a.H, p.E) < 2);
    if (mark !== C.canMark(st)) markBad++;
  }
  check(`F, G, H, L, M agree with the applet's intersections (${compared} positions)`, bad === 0 && compared > 70000, bad);
  check("no NaN or infinity anywhere outside the corner zones", nan === 0, nan);
  check("the applet stops computing exactly where the core calls E degenerate", skipped > 0 && bad === 0);
  check("the eight solid segments are the applet's", segBad === 0, segBad);
  check("the dashed 'extra' segments follow the applet's three branches", extraBad === 0, extraBad);
  check("the right-angle mark is skipped exactly when the applet skips it", markBad === 0, markBad);
}

/* ------------------------------------------------- 3. the claims of the page */

const live = positions.filter((s) => !C.degenerate(s));

{
  let worst = 0;
  for (const st of live) worst = Math.max(worst, Math.abs(C.angle(st) - 90));
  // And with the applet's own points.
  let applet = 0;
  for (const st of live) {
    const p = C.points(st), a = appletCompute(p);
    const u = { x: a.G.x - p.B.x, y: a.G.y - p.B.y }, v = { x: p.E.x - p.D.x, y: p.E.y - p.D.y };
    applet = Math.max(applet, Math.abs(u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)));
  }
  check("claim: BG is perpendicular to DE, for E anywhere off A and B", worst < 1e-6 && applet < 1e-7, [worst, applet]);
}

{
  // Exact rational check of the dot product for e = n/m: in integers,
  // G - B is ((e-1)/k)(1, e) and E - D is (e, -1).
  let ok = true;
  for (let m = 1; m <= 40; m++) {
    for (let n = -200; n <= 200; n++) {
      if (n === 0 || n === m) continue;
      const N = BigInt(n), Mm = BigInt(m);
      const K = N * N - N * Mm + Mm * Mm;                   // k * m^2
      const gx = N * N - K, gy = N * (N - Mm);              // (G - B) * K
      ok = ok && gx * N - gy * Mm === 0n;                   // dot with (e, -1) * m
    }
  }
  check("claim, exactly: (G-B).(E-D) = 0 for every rational e tried", ok);
}

{
  // The page's similar triangles and ratios, unsigned, in all three cases.
  const count = { "beyond-B": 0, between: 0, "beyond-A": 0 };
  let ratios = 0, slopes = 0, final = 0, sum = { "beyond-B": 0, between: 0, "beyond-A": 0 }, other = 0;
  const near = (a, b) => Math.abs(a - b) <= 1e-6 * (1 + Math.abs(a) + Math.abs(b));
  for (const st of live) {
    const p = C.points(st), where = C.placeOfE(st);
    count[where]++;
    const AB = S, AE = dist(p.A, p.E), BE = dist(p.B, p.E), BG = dist(p.B, p.G), GM = dist(p.G, p.M);
    const CM = dist(p.C, p.M), LM = dist(p.L, p.M), CL = dist(p.C, p.L), CF = dist(p.C, p.F), BF = dist(p.B, p.F);
    if (near(CM / BE, GM / BG) && near(CM / BE, LM / AB) && near(CL / AB, CF / BF) && near(CL / AB, S / BE)) ratios++;
    const slope = (a, b) => (a.y - b.y) / (b.x - a.x); // y upwards
    const sDE = slope(p.D, p.E);
    const sBG = Math.abs(p.G.x - p.B.x) > 1e-9 ? slope(p.B, p.G) : NaN;
    if (near(Math.abs(sDE), S / AE) && near(Math.abs(sBG), S / CM) && near(sDE * sBG, -1)) slopes++;
    if (near(AB * AB, CM * AE)) final++;
    // CL = CM + LM holds only in the case the page treats.
    const want = where === "beyond-B" ? near(CL, CM + LM) : where === "between" ? near(LM, CL + CM) : near(CM, CL + LM);
    if (want) sum[where]++;
    if (where !== "beyond-B" && near(CL, CM + LM)) other++;
  }
  const all = live.length;
  check("all three configurations are swept", Object.values(count).every((n) => n > 1000), count);
  check("claim: CM/BE = GM/BG = LM/AB and CL/AB = CF/BF = CD/BE", ratios === all, [ratios, all]);
  check("claim: |slope DE| = AD/AE, |slope BG| = BC/CM, product -1", slopes === all, [slopes, all]);
  check("claim: AB^2 = CM x AE, in all three configurations", final === all, [final, all]);
  check("CL = CM + LM beyond B; LM = CL + CM between; CM = CL + LM beyond A",
    sum["beyond-B"] === count["beyond-B"] && sum.between === count.between && sum["beyond-A"] === count["beyond-A"], sum);
  check("so the page's sum CL = CM + LM does not carry over unchanged", other === 0, other);
}

{
  // The statement needs E off both corners.
  const at = (d) => C.points({ x: 62.5, y: 304, d });
  const pa = at(0), pb = at(S);
  check("E = A: DE is parallel to BC, so F does not exist",
    Number.isNaN(intersect(pa.D, pa.E, pa.B, pa.C).x) && pa.F === null);
  const F = intersect(pb.D, pb.E, pb.B, pb.C);
  const G = intersect(pb.A, F, pb.C, pb.E);
  check("E = B: F and G are both B, so BG is not a line", dist(F, pb.B) < 1e-9 && dist(G, pb.B) < 1e-9 && pb.G === null);
}

/* --------------------------------------------- 4. what the maths section adds */

{
  let circle = 0, ellipse = 0, parallel = 0;
  for (const st of live) {
    const p = C.points(st);
    const centre = { x: (p.B.x + p.D.x) / 2, y: (p.B.y + p.D.y) / 2 };
    if (Math.abs(dist(p.H, centre) - (S * Math.SQRT2) / 2) > 1e-6) circle++;
    const u = (p.G.x - p.A.x) / S, v = (p.A.y - p.G.y) / S;
    if (Math.abs(u * u - u * v + v * v - u) > 1e-8) ellipse++;
    const e = C.ratio(st);
    if (!(Math.abs(e * e - e + 1) >= 0.75)) parallel++;
  }
  check("H is always on the circle through the four corners", circle === 0, circle);
  check("G is always on x^2 - xy + y^2 = x", ellipse === 0, ellipse);
  const f = (u, v) => u * u - u * v + v * v - u;
  check("that ellipse passes through A, B, C but not D", f(0, 0) === 0 && f(1, 0) === 0 && f(1, 1) === 0 && f(0, 1) !== 0);
  let symmetric = true;
  for (let u = -1; u <= 2; u += 0.125) {
    for (let v = -1; v <= 2; v += 0.125) symmetric = symmetric && Math.abs(f(u, v) - f(4 / 3 - u, 2 / 3 - v)) < 1e-9;
  }
  check("its centre is the centroid (2/3, 1/3) of ABC", symmetric);
  check("AF is never parallel to CE (k >= 3/4)", parallel === 0, parallel);
  const far = C.points({ x: 62.5, y: 304, d: 1e8 });
  const west = C.points({ x: 62.5, y: 304, d: -1e8 });
  check("E far away on either side: G approaches C", dist(far.G, far.C) < 1e-3 && dist(west.G, west.C) < 1e-3);
}

/* ------------------------------------------------ 5. moves, boxes and words */

{
  const s = C.start();
  check("E only slides along AB and stays on the board",
    C.dragE(s, -999).d === C.MARGIN - s.x && C.dragE(s, 9999).d === C.WIDTH - C.MARGIN - s.x &&
    C.points(C.dragE(s, 300)).E.y === s.y && C.dragE(s, NaN).d === s.d);
  let inBoard = true;
  for (let d = -54; d <= 420; d += 3) {
    for (const [dx, dy] of [[-999, -999], [999, 999], [-999, 999], [999, -999], [13, -7]]) {
      const t = C.moveSquare(Object.assign({}, s, { d }), dx, dy);
      const p = C.points(t);
      inBoard = inBoard && t.d === d && p.A.x >= 0 && p.B.x <= C.WIDTH && p.C.y >= 0 && p.A.y <= C.HEIGHT &&
        (s.x + d < C.MARGIN || s.x + d > C.WIDTH - C.MARGIN || (p.E.x >= 0 && p.E.x <= C.WIDTH));
    }
  }
  check("moving the square carries E along and keeps both on the board", inBoard);
  check("the keyboard reaches A and B exactly in whole steps",
    C.degenerate(C.dragE(s, s.x + s.d - 180)) === "A" && C.degenerate(C.dragE(s, s.x + s.d - 72)) === "B");
  equal("an unknown box is ignored", C.option(s, "zzz", true), s);
  check("the three boxes switch", C.OPTIONS.every((n) => C.option(s, n, true)[n] === true && C.option(s, n, false)[n] === false));
  equal("the opening status", C.describe(s),
    "E is on AB extended beyond B (AE = 1.67 × AB). BG and DE meet at H at 90.0°.");
  check("the status is honest at the corners", /no point F/.test(C.describe(C.dragE(s, s.x))) &&
    /no line BG/.test(C.describe(C.dragE(s, s.x + S))));
  let words = true;
  for (const st of positions) {
    const t = C.describe(st);
    words = words && !/NaN|Infinity|undefined|AE = 0\.00 /.test(t);
    // "AE = 1.00" may only be said of the point beyond A that really is there.
    if (C.placeOfE(st) !== "beyond-A") words = words && !/AE = 1\.00 /.test(t);
    const off = C.offBoard(st);
    words = words && (off.length > 0) === /Off the board/.test(t);
  }
  check("no status shows NaN, or AE = 0.00 or 1.00, and off-board points are named", words);
  check("the boxes off the board list L and M only with 'extra'",
    C.offBoard({ x: 62.5, y: 304, d: 110, extra: false }).every((n) => n !== "L") &&
    C.offBoard({ x: 62.5, y: 304, d: 110, extra: true }).includes("L"));
}

done("square-and-trapezoid");
