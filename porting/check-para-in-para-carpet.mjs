#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-in-para-carpet/para-in-para-carpet-core.js.
 *
 *   node porting/check-para-in-para-carpet.mjs
 *
 * The applet has no opponent and no win. Four checks are made:
 *  1. its opening picture, its five handles, its two checkboxes, Reset, and
 *     the refusal and hidden-picture edges, straight from init()/UpgradePoints;
 *  2. a second, literal transcription of GeoSDoub.GetParallelTo,
 *     GeoSDoub.Intersect, InsideTest.IsInside, Compute() and UpgradePoints,
 *     compared over a lattice and thousands of random drags and positions;
 *  3. every claim on the cut-the-knot page, over a dense grid of positions of
 *     M: blue sum = red triangle, the two ratio identities, the half-parallelogram
 *     conclusion, and the trapezoid step of the proof;
 *  4. the wider claim the page makes for M off BD (a dart or a kite), using the
 *     proof's intersections AN∩BM and AP∩DM rather than the applet's fixed BD.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-in-para-carpet/para-in-para-carpet-core.js", "ParaInParaCarpetCore");
const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const nearPt = (a, b, eps = 1e-7) => finite(a) && finite(b) && near(a.x, b.x, eps) && near(a.y, b.y, eps);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const at = (a, b, t) => pt((1 - t) * a.x + t * b.x, (1 - t) * a.y + t * b.y);
const area = C.area;

/* --------------------------------------------------- 1. the opening picture */

{
  const s = C.start();
  equal("init's four corner handles, from W/5 and H/5",
    [s.Am, s.Bm, s.Cm, s.Dm], [pt(90, 320), pt(270, 320), pt(360, 80), pt(180, 80)]);
  equal("the applet's coef field starts at 0.6", s.coef, 0.6);
  nearPt(C.compute(s).M, pt(216, 176));
  check("M starts 0.6 of the way from B to D", near(C.compute(s).bmBd, 0.6) && near(C.compute(s).dmLd, 0.4));
  check("both checkboxes start off, as in the panel", !s.showNames && !s.showHint);
  check("an illustration has no winner", C.result(s) === null);
  check("the two options can be set and cleared, and mark it explored", (() => {
    const t = C.setOption(C.setOption(s, "showHint", true), "showNames", true);
    return t.showHint && t.showNames && C.result(t) === "done" &&
      !C.setOption(t, "showHint", false).showHint;
  })());
  check("an unknown option is refused", C.setOption(s, "nonesuch", true) === s);
  check("Reset restores the picture but keeps the checkboxes", (() => {
    const t = C.setOption(C.movePoint(s, "COEF", { x: 1, y: 1 }), "showHint", true);
    const r = C.reset(C.movePoint(t, "M", pt(250, 250)));
    return r.Am.x === 90 && r.Cm.x === 360 && r.coef === 0.6 &&
      r.showHint && !r.showNames && !r.explored;
  })());
  check("unknown, NaN and null drags are refused",
    C.movePoint(s, "X", pt(1, 1)) === s && C.movePoint(s, "A", pt(NaN, 1)) === s &&
    C.movePoint(s, "M", null) === s);
  check("a corner drag has its y fixed and moves the opposite corner too", (() => {
    const m = C.movePoint(s, "A", pt(140, 999));
    return m.Am.y === 320 && m.Am.x === 140 && m.Dm.x === 230 &&
      m.Bm.x === s.Bm.x && m.Cm.x === s.Cm.x && C.result(m) === "done";
  })());
  check("a side that would collapse is refused",
    C.movePoint(s, "A", pt(266, 320)) === s && C.movePoint(s, "B", pt(92, 320)) === s);
  check("a handle dragged off the board is clamped", (() => {
    const m = C.movePoint(s, "C", pt(9999, 80));
    return m.Cm.x === C.WIDTH - C.MARGIN && m.Dm.x === C.WIDTH - C.MARGIN - 180;
  })());
  check("the initial picture is drawn and reports equal areas",
    !C.compute(s).noDraw && /Blue triangles 4860 \+ 2469 = 7329/.test(C.describe(s)) &&
    /red triangle AEF is 7329/.test(C.describe(s)));
  check("M beyond the end of BD hides the coloured pieces", (() => {
    const m = C.movePoint(s, "M", pt(500, -200));
    return C.compute(m).noDraw && /hidden/.test(C.describe(m)) && C.result(m) === "done";
  })());
}

/* ----------------------- 2. a second transcription of the applet's bytecode */

/** GeoSDoub.Intersect, javap -c -p: |a1*b2-a2*b1| < 1 gives NaN. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / d, (c1 * a2 - c2 * a1) / d);
}

/** GeoSDoub.GetParallelTo(p,q,r) = p + 100*(q-r). */
function appletParallel(p, q, r) {
  return pt(p.x + 100 * (q.x - r.x), p.y + 100 * (q.y - r.y));
}

/** InsideTest.IsInside, from javap -c -p. */
function appletInside(p, a, b) {
  return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
}

/** GeoSDoub.NearestPoint(p,a,b) on the infinite line. */
function appletProject(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 0.1) return pt(a.x, a.y);
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return pt(a.x + t * dx, a.y + t * dy);
}

const clampX = (x) => Math.max(C.MARGIN, Math.min(C.WIDTH - C.MARGIN, x));
const clampP = (p) => pt(clampX(p.x), Math.max(C.MARGIN, Math.min(C.HEIGHT - C.MARGIN, p.y)));

/** UpgradePoints, from the canvas class. Corners have Y_FIXED (=2). */
function appletDrag(s, name, p) {
  const next = Object.assign({}, s);
  if (name === "M") {
    const g = appletCompute(s);
    const q = clampP(appletProject(p, s.Bm, s.Dm));
    next.coef = dist(q, g.B) / dist(g.B, g.D);
  } else {
    const x = clampX(p.x);
    if (name === "A") { next.Am = pt(x, s.Am.y); next.Dm = pt(s.Cm.x - (s.Bm.x - x), s.Dm.y); }
    if (name === "B") { next.Bm = pt(x, s.Bm.y); next.Cm = pt(s.Dm.x + (x - s.Am.x), s.Cm.y); }
    if (name === "C") { next.Cm = pt(x, s.Cm.y); next.Dm = pt(x - (s.Bm.x - s.Am.x), s.Dm.y); }
    if (name === "D") { next.Dm = pt(x, s.Dm.y); next.Cm = pt(x + (s.Bm.x - s.Am.x), s.Cm.y); }
    const xs = [next.Am.x, next.Bm.x, next.Cm.x, next.Dm.x];
    if (Math.abs(next.Bm.x - next.Am.x) < C.MIN_SIDE ||
        xs.some((v) => v < C.MARGIN - 1e-9 || v > C.WIDTH - C.MARGIN + 1e-9)) return s;
  }
  return next;
}

/** Compute(), with the swapped-x branch, then Draw()'s two parallels. */
function appletCompute(s) {
  const swapped = s.Am.x >= s.Bm.x;
  const A = pt(swapped ? s.Bm.x : s.Am.x, s.Am.y);
  const B = pt(swapped ? s.Am.x : s.Bm.x, s.Bm.y);
  const D0 = pt(s.Dm.x, s.Dm.y), C0 = pt(s.Cm.x, s.Cm.y);
  const Cpt = swapped ? D0 : C0, D = swapped ? C0 : D0;
  const M = at(s.Bm, s.Dm, s.coef);
  const Q1 = appletParallel(M, B, Cpt);
  const P = appletIntersect(M, Q1, Cpt, D);
  const Q2 = appletParallel(M, A, B);
  const N = appletIntersect(M, Q2, B, Cpt);
  const E = appletIntersect(A, N, B, D);
  const F = appletIntersect(A, P, B, D);
  return { A, B, C: Cpt, D, M, P, N, E, F,
    noDraw: !finite(P) || !finite(N) || !finite(E) || !finite(F) || !appletInside(M, B, D) };
}

/* A lattice of shapes plus random ones, covering both corner orders. */
const shapes = [C.start()];
const addShape = (ax, bx, cx, dx, coef) => {
  if ([ax, bx, cx, dx].some((x) => x < C.MARGIN || x > C.WIDTH - C.MARGIN)) return;
  const s = C.start({ Am: pt(ax, 320), Bm: pt(bx, 320), Cm: pt(cx, 80), Dm: pt(dx, 80), coef });
  shapes.push(s);
};
for (const ax of [40, 90, 150]) {
  for (const side of [80, 130, 200]) {
    for (const skew of [-10, 40, 90]) {
      for (const coef of [0.05, 0.3, 0.6, 0.85, 0.98, -0.2, 1.2]) {
        addShape(ax, ax + side, ax + skew + side, ax + skew, coef);
      }
    }
  }
}
/* Am has crossed Bm: Compute() swaps the labels A<->B and C<->D. */
for (const coef of [0.1, 0.6, 0.9]) addShape(200, 120, 220, 300, coef);
const rnd = rng(20261128);
for (let i = 0; i < 1400; i++) {
  const ax = 30 + rnd() * 110, side = 50 + rnd() * 130, skew = -40 + rnd() * 130;
  addShape(ax, ax + side, ax + skew + side, ax + skew, -0.5 + rnd() * 2);
}
check("the sample includes normal and swapped corner orders",
  shapes.some((s) => !C.compute(s).swapped) && shapes.some((s) => C.compute(s).swapped),
  `${shapes.length} pictures`);

{
  let wrong = 0, wrongNoDraw = 0;
  for (const s of shapes) {
    const core = C.compute(s), app = appletCompute(s);
    for (const k of ["A", "B", "C", "D", "M", "N", "P", "E", "F"]) {
      if (!nearPt(core[k], app[k]) &&
          !(Number.isNaN(core[k].x) && Number.isNaN(app[k].x))) wrong++;
    }
    if (core.noDraw !== app.noDraw) wrongNoDraw++;
  }
  check(`${shapes.length} pictures match a second transcription of Compute`, wrong === 0, `${wrong} points wrong`);
  check(`${shapes.length} NoDraw flags match InsideTest and the NaN guard`, wrongNoDraw === 0,
    `${wrongNoDraw} flags wrong`);

  let dragWrong = 0, mWrong = 0;
  for (let i = 0; i < shapes.length; i++) {
    const s = shapes[i];
    const name = C.HANDLES[i % 5];
    const target = pt(20 + rnd() * (C.WIDTH - 40), 20 + rnd() * (C.HEIGHT - 40));
    const want = appletDrag(s, name, target);
    const got = C.movePoint(s, name, target);
    for (const k of ["Am", "Bm", "Cm", "Dm"]) {
      if (Math.abs(got[k].x - want[k].x) > 1e-9 || Math.abs(got[k].y - want[k].y) > 1e-9) dragWrong++;
    }
    if (!near(got.coef, want.coef, 1e-9)) dragWrong++;
    const cg = C.compute(got), ag = appletCompute(want);
    if (!nearPt(cg.M, ag.M, 1e-8)) mWrong++;
  }
  check("every drag matches a second transcription of UpgradePoints", dragWrong === 0,
    `${dragWrong} coordinates wrong`);
  check("the M handle follows the recomputed diagonal point", mWrong === 0, `${mWrong} wrong`);
}

{
  check("Intersect returns NaN below the applet's |d| < 1 cut-off",
    Number.isNaN(C.intersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x) &&
    Number.isNaN(appletIntersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x));
  check("GetParallelTo uses the applet's 100-fold step",
    nearPt(C.parallel(pt(10, 20), pt(3, 4), pt(1, 2)), pt(210, 220)));
  check("InsideTest accepts the ends and rejects points beyond them",
    C.inside(pt(0, 0), pt(0, 0), pt(10, 0)) && C.inside(pt(10, 0), pt(0, 0), pt(10, 0)) &&
    !C.inside(pt(11, 0), pt(0, 0), pt(10, 0)));
  check("NearestPoint projects onto the whole line, not just the segment",
    nearPt(C.project(pt(300, 300), pt(0, 0), pt(10, 0)), pt(300, 0)));
}

/* ------------------------------------------- 3. every claim on the page */

{
  let badMain = 0, badRatio1 = 0, badRatio2 = 0, badRatio3 = 0, badRatio4 = 0;
  let badTrap = 0, badHalf = 0, drawn = 0, hidden = 0;
  const coefs = [];
  for (let i = 0; i <= 100; i++) coefs.push(i / 100);
  for (const base of shapes) {
    // The page (and the equality) assumes M sits on BD. In the applet's
    // crossed-corner quirk Compute() swaps labels and M rides AC instead.
    if (base.coef < 0 || base.coef > 1 || C.compute(base).swapped) continue;
    for (const coef of coefs) {
      const s = Object.assign({}, base, { coef });
      const g = C.compute(s);
      if (g.noDraw) { hidden++; continue; }
      drawn++;
      const eps = 1e-7 * Math.max(1, g.para);
      if (!near(g.blue, g.redTriangle, eps)) badMain++;
      if (!near(g.ratioABN, g.bnBc, 1e-9) || !near(g.bnBc, g.bmBd, 1e-9)) badRatio1++;
      if (!near(g.ratioADP, g.dpCd, 1e-9) || !near(g.dpCd, g.dmLd, 1e-9)) badRatio2++;
      if (!near(g.abn + g.adp, g.half, eps)) badRatio3++;
      if (!near(g.abn / g.abc + g.adp / g.acd, 1, 1e-9)) badRatio4++;
      if (!near(g.trap1, 0, eps) || !near(g.trap2, 0, eps)) badTrap++;
      if (!near(g.redTriangle, g.half * (1 - coef + coef * coef) /
                ((1 + coef) * (2 - coef)), eps)) badHalf++;
    }
  }
  check("blue triangles always equal the red triangle AEF", badMain === 0,
    `${drawn} drawn, ${badMain} wrong`);
  check("page (1): area(ABN)/area(ABC) = BN/BC = BM/BD", badRatio1 === 0, `${badRatio1} wrong`);
  check("page (2): area(ADP)/area(ACD) = DP/CD = DM/BD", badRatio2 === 0, `${badRatio2} wrong`);
  check("the two carpets ABN and ADP add to half the parallelogram", badRatio3 === 0, `${badRatio3} wrong`);
  check("the page's final ratio (BM+DM)/BD = 1", badRatio4 === 0, `${badRatio4} wrong`);
  check("the trapezoid step: area(BEN)=area(AEM) and area(DFP)=area(AMF)", badTrap === 0,
    `${badTrap} wrong`);
  check("the red area has the closed form derived from the two ratios", badHalf === 0,
    `${badHalf} wrong`);
  check("enough configurations were checked exhaustively", drawn > 8000, `${drawn} drawn`);

  /* The applet's crossed-corner branch keeps M on Bm-Dm (now AC), so the
     equality fails there. This is a quirk, not a count against the page: the
     page's claim assumes the usual corner order with M on BD. */
  const crossed = C.start({ Am: pt(200, 320), Bm: pt(120, 320), Cm: pt(220, 80), Dm: pt(300, 80), coef: 0.6 });
  const cg = C.compute(crossed);
  check("crossed corners keep M on AC and break the equality, as in the applet",
    cg.swapped && !cg.noDraw && !near(cg.blue, cg.redTriangle, 1),
    `blue ${cg.blue.toFixed(1)}, red ${cg.redTriangle.toFixed(1)}`);
}

/* -------------------- 4. the page's wider claim, with M off the diagonal */

{
  const base = C.start();
  const g = C.compute(base);
  const A = g.A, B = g.B, Cc = g.C, D = g.D;
  const sideOfBD = (m) => C.cross(B, D, m); // negative on the A/B side, positive on D/C
  let badArea = 0, badShape = 0, cases = 0, darts = 0, kites = 0;
  for (let ix = -9; ix <= 9; ix++) {
    for (let iy = -9; iy <= 9; iy++) {
      const m = pt(g.M.x + ix * 8, g.M.y + iy * 8);
      // stay inside the parallelogram: all four oriented edges agree
      const sgn = [C.cross(A, B, m), C.cross(B, Cc, m), C.cross(Cc, D, m), C.cross(D, A, m)];
      if (!(sgn.every((v) => v <= 0) || sgn.every((v) => v >= 0))) continue;
      const N = appletIntersect(m, appletParallel(m, A, B), B, Cc);
      const P = appletIntersect(m, appletParallel(m, B, Cc), Cc, D);
      if (!finite(N) || !finite(P)) continue;
      const E = appletIntersect(A, N, B, m); // the proof, not the applet's BD
      const F = appletIntersect(A, P, D, m);
      if (!finite(E) || !finite(F)) continue;
      cases++;
      const quad = area([A, E, m, F]);
      const blue = area([B, E, N]) + area([D, F, P]);
      if (!near(quad, blue, 1e-7 * Math.max(1, quad))) badArea++;
      const poly = [A, E, m, F];
      const signs = poly.map((p, i) => Math.sign(C.cross(p, poly[(i + 1) % 4], poly[(i + 2) % 4])));
      const convex = signs.every((v) => v === signs[0]);
      const side = sideOfBD(m);
      if (Math.abs(side) > 1e-6 && iy !== 0) {
        if (side < 0 && convex) badShape++; // in ABD the page calls it a dart
        if (side > 0 && !convex) badShape++; // in BCD the page calls it a kite
        if (side < 0) darts++; else kites++;
      }
    }
  }
  check("off BD, the proof's red quadrilateral still equals the blue sum", badArea === 0,
    `${cases} positions, ${badArea} wrong`);
  check("the dart/kite description matches the two halves of the box", badShape === 0,
    `${darts} darts in ABD, ${kites} kites in BCD`);
  check("the general claim was tested on a real grid", cases > 200 && darts > 20 && kites > 20,
    `${cases} positions`);

  /* The applet itself keeps E and F on BD: off the diagonal its own triangle
     AEF no longer matches the blue sum. This confirms the restriction is a
     feature of the applet, not a hidden extra assumption in the equality. */
  let triangleWrong = 0, offCount = 0;
  for (const dy of [-60, -30, 30, 60]) {
    const m = pt(g.M.x, g.M.y + dy);
    // only the applet's fixed-BD construction matters here
    const fixed = C.computeAt(base, m);
    if (!near(fixed.blue, fixed.redTriangle, 1)) triangleWrong++;
    offCount++;
  }
  check("the applet's fixed-BD red triangle differs once M leaves BD",
    triangleWrong === offCount, `${triangleWrong}/${offCount}`);
}

done("para-in-para-carpet");
