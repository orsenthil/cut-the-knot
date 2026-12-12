#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-72-pww/pyth-72-pww-core.js.
 *
 *   node porting/check-pyth-72-pww.mjs
 *
 * Three kinds of check, in the order the porting card asks for them:
 *
 * 1. A second, independent transcription of the applet's bytecode (Rotate,
 *    Intersect, NearestPoint, GetParallelTo, ComputeC and both Collect
 *    routines, written in the disassembly's own L1..L15 style), compared
 *    with the core over a dense grid of right triangles and free triangles.
 * 2. Golden values computed by running the original 2006 Java applet itself
 *    (headless AWT) at eight positions, including all its polygons: the
 *    core must reproduce the original's doubles.
 * 3. The proof's claims: the pieces really are translations, they tile the
 *    two leg squares and the hypotenuse square, their areas are a^2+b^2 and
 *    c^2, C stays on the circumcircle while dragged, A and B swap when the
 *    triangle turns over, and equal legs draw nothing (the applet's
 *    CollectEqual is empty).
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-72-pww/pyth-72-pww-core.js", "Pyth72PwwCore");
const R = rng(722006);
const HALF = Math.PI / 2;

/* ======================================================================
 * 1. A second transcription, following the bytecode
 * ====================================================================== */

/*
 * GeoSDoub.Intersect, rewritten from the line equations: with directions
 * d1 = q-p and d2 = s-r the bytecode's determinant is exactly d1 x d2, and
 * |det| < 1 gives (NaN, NaN). The intersection is p + t*d1 with
 * t = ((r-p) x d2) / (d1 x d2).
 */
function refIntersect(p, q, r, s) {
  const d1 = { x: q.x - p.x, y: q.y - p.y };
  const d2 = { x: s.x - r.x, y: s.y - r.y };
  const det = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  const w = { x: r.x - p.x, y: r.y - p.y };
  const t = (w.x * d2.y - w.y * d2.x) / det;
  return { x: p.x + t * d1.x, y: p.y + t * d1.y };
}

/* GeoSDoub.Rotate as a 2x2 matrix times (q-p), with dir folded into sin. */
function refRotate(p, q, theta, dir) {
  const co = Math.cos(theta), si = Math.sin(theta) * dir;
  const vx = q.x - p.x, vy = q.y - p.y;
  return { x: p.x + co * vx - si * vy, y: p.y + si * vx + co * vy };
}

function refNearest(p, a, b) {
  const d = { x: b.x - a.x, y: b.y - a.y };
  if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const t = (d.x * (p.x - a.x) + d.y * (p.y - a.y)) / (d.x * d.x + d.y * d.y);
  return { x: a.x + t * d.x, y: a.y + t * d.y };
}

function refParallel(anchor, p, q) {
  return { x: anchor.x + 100 * (p.x - q.x), y: anchor.y + 100 * (p.y - q.y) };
}

function refDist(p, q) { return Math.hypot(p.x - q.x, p.y - q.y); }

/*
 * Compute(), with the applet's own order: the early return when C is NaN,
 * then aIsGreater (dcmpl: strictly greater), LegsAreEqual (dcmpg:
 * |a-b| < 0.5), then every derived point.
 */
function refCompute(A, B, Cc) {
  if (Number.isNaN(Cc.x) || Number.isNaN(Cc.y)) return null;
  const d_B_C = refDist(B, Cc);
  const d_A_C = refDist(A, Cc);
  const aIsGreater = d_B_C - d_A_C > 0;
  const LegsAreEqual = !(Math.abs(d_B_C - d_A_C) >= 0.5);
  const Cq = refRotate(B, Cc, HALF, 1);
  const Aq = refRotate(Cc, B, HALF, -1);
  const Bq = refRotate(Cc, A, HALF, 1);
  const Cp = refRotate(A, Cc, HALF, -1);
  const Ap = refRotate(B, A, HALF, -1);
  const Bp = refRotate(A, B, HALF, 1);
  const M = refNearest(Cc, A, B);
  const Mp = refNearest(Cc, Ap, Bp);
  const Mq = refIntersect(Cp, Bq, Aq, Cq);
  const S5 = refParallel(Cc, A, B);
  const Ma = refIntersect(B, Ap, Cc, S5);
  const Mb = refIntersect(A, Bp, Cc, S5);
  return { A, B, C: Cc, Cq, Aq, Bq, Cp, Ap, Bp, M, Mp, Mq, Ma, Mb, aIsGreater, LegsAreEqual };
}

function refGather(...pts) { return pts.map((p) => ({ x: p.x, y: p.y })); }
function refTranslate(poly, dx, dy) { return poly.map((p) => ({ x: p.x + dx, y: p.y + dy })); }

/* The two Collect methods, written from the bytecode stack: L1..L15 are the
 * disassembly's own local slots, kept in its order. */
function refCollect(g) {
  const { A, B, C: Cc, Aq, Bq, Cp, Cq, Ap, Bp, M, Mp, Ma, Mb } = g;
  const Poly = [], TransPoly = [];
  let L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11, L12, L13, L14, L15;
  if (g.LegsAreEqual) return { Poly, TransPoly, stale: true };

  if (g.aIsGreater) {
    L1 = refIntersect(B, Ap, Cq, Aq);
    Poly.push(refGather(B, Cq, L1));
    TransPoly.push(refTranslate(Poly[0], Mp.x - B.x, Mp.y - B.y));
    Poly.push(refGather(L1, Aq, Cc, Ma));
    TransPoly.push(refTranslate(Poly[1], Ap.x - Ma.x, Ap.y - Ma.y));
    Poly.push(refGather(B, Ma, Cc));
    TransPoly.push(refTranslate(Poly[2], B.x - Ma.x, B.y - Ma.y));
    L2 = refIntersect(Cc, Bq, A, Bp);
    Poly.push(refGather(Cc, Mb, A));
    TransPoly.push(refTranslate(Poly[3], A.x - Mb.x, A.y - Mb.y));
    Poly.push(refGather(Cc, L2, Mb));
    TransPoly.push(refTranslate(Poly[4], Bp.x - Mb.x, Bp.y - Mb.y));
  } else {
    L1 = refIntersect(A, Bp, Cp, Bq);
    Poly.push(refGather(A, Cp, L1));
    TransPoly.push(refTranslate(Poly[0], Mp.x - A.x, Mp.y - A.y));
    Poly.push(refGather(L1, Bq, Cc, Mb));
    TransPoly.push(refTranslate(Poly[1], Bp.x - Mb.x, Bp.y - Mb.y));
    Poly.push(refGather(A, Mb, Cc));
    TransPoly.push(refTranslate(Poly[2], A.x - Mb.x, A.y - Mb.y));
    L2 = refIntersect(Cc, Aq, B, Ap);
    Poly.push(refGather(Cc, Ma, B));
    TransPoly.push(refTranslate(Poly[3], B.x - Ma.x, B.y - Ma.y));
    Poly.push(refGather(Cc, L2, Ma));
    TransPoly.push(refTranslate(Poly[4], Bp.x - Mb.x, Bp.y - Mb.y));
  }

  // The strip loop: L3 is the step, L4 its length, L7 the square's side,
  // L9 = (int)(L7/L4), L10 accumulates the translation.
  L3 = { x: L2.x - Cc.x, y: L2.y - Cc.y };
  L4 = Math.sqrt(L3.x * L3.x + L3.y * L3.y);
  L6 = g.aIsGreater
    ? { x: Cp.x - A.x, y: Cp.y - A.y }
    : { x: Cq.x - B.x, y: Cq.y - B.y };
  L7 = Math.sqrt(L6.x * L6.x + L6.y * L6.y);
  L9 = Math.min(C.MAX_STRIPS, Number.isFinite(L7 / L4) ? Math.trunc(L7 / L4) : 0);
  L10 = { x: 0, y: 0 };
  const base = g.aIsGreater ? A : B;
  for (L11 = 0; L11 < L9 - 1; L11++) {
    const p1 = { x: base.x + L11 * L3.x, y: base.y + L11 * L3.y };
    const p2 = { x: base.x + (L11 + 1) * L3.x, y: base.y + (L11 + 1) * L3.y };
    const p3 = { x: Cc.x + (L11 + 2) * L3.x, y: Cc.y + (L11 + 2) * L3.y };
    const p4 = { x: Cc.x + (L11 + 1) * L3.x, y: Cc.y + (L11 + 1) * L3.y };
    L12 = refGather(p1, p2, p3, p4);
    Poly.push(L12);
    L13 = refTranslate(L12, Mp.x - base.x + L10.x, Mp.y - base.y + L10.y);
    TransPoly.push(L13);
    L10.x += Cc.x - base.x;
    L10.y += Cc.y - base.y;
  }
  L11 = { x: base.x + (L9 - 1) * L3.x, y: base.y + (L9 - 1) * L3.y };
  L12 = { x: base.x + L9 * L3.x, y: base.y + L9 * L3.y };
  L13 = { x: L12.x + base.x - (g.aIsGreater ? Bp.x : Ap.x),
          y: L12.y + base.y - (g.aIsGreater ? Bp.y : Ap.y) };
  L14 = g.aIsGreater ? refIntersect(L12, L13, Cp, Bq) : refIntersect(L12, L13, Cq, Aq);
  L15 = refGather(L11, L12, L14, g.aIsGreater ? Bq : Aq, { x: Cc.x + L9 * L3.x, y: Cc.y + L9 * L3.y });
  Poly.push(L15);
  TransPoly.push(refTranslate(L15,
    M.x - L14.x + (g.aIsGreater ? Cp.x - Bq.x : Cq.x - Aq.x),
    M.y - L14.y + (g.aIsGreater ? Cp.y - Bq.y : Cq.y - Aq.y)));
  L15 = refGather(L14, g.aIsGreater ? Cp : Cq, L12);
  Poly.push(L15);
  TransPoly.push(refTranslate(L15, M.x - L14.x, M.y - L14.y));
  return { Poly, TransPoly, stale: false };
}

/* -------------------------------- comparison helpers -------------------- */

const same = (u, v) => (Number.isNaN(u) && Number.isNaN(v)) || u === v;
const pointError = (p, q) =>
  Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y) ? 0
  : same(p.x, q.x) && same(p.y, q.y) ? 0
  : Number.isNaN(p.x) || Number.isNaN(p.y) || Number.isNaN(q.x) || Number.isNaN(q.y) ? Infinity
  : Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
function polyError(got, want) {
  if (got.length !== want.length) return Infinity;
  let worst = 0;
  for (let i = 0; i < got.length; i++) {
    if (got[i].length !== want[i].length) return Infinity;
    for (let j = 0; j < got[i].length; j++) worst = Math.max(worst, pointError(got[i][j], want[i][j]));
  }
  return worst;
}
const POINTS = ["Ap", "Aq", "Bp", "Bq", "Cp", "Cq", "M", "Mp", "Mq", "Ma", "Mb"];

/* ======================================================================
 * 2. Golden values from the original Java applet (Pyth72PWWCanvas, run
 *    headless at 400x300; poly/trans are MoveablePoly.Vertex lists).
 * ====================================================================== */

const JAVA_GOLDEN = [
  { name: "initial", act: [],
    A: [133.33333333333334,168.75], B: [266.66666666666663,168.75], C: [233.33333333333331,111.01497308103747],
    angle: 0.5235987755982988,
    pts: { Ap: [266.66666666666663,302.08333333333326], Aq: [291.06836025229586,77.68163974770415], Bp: [133.33333333333334,302.08333333333326], Bq: [175.59830641437077,11.0149730810375], Cp: [75.59830641437081,68.75000000000003], Cq: [324.4016935856292,135.41666666666669],
           M: [233.33333333333331,168.75], Mp: [233.33333333333331,302.08333333333326], Mq: [233.33333333333334,-22.318360252295832], Ma: [266.6666666666666,111.01497308103747], Mb: [133.33333333333337,111.01497308103747] },
    aIsGreater: false, legsAreEqual: false,
    poly: [[[133.33333333333334,168.75],[75.59830641437081,68.75000000000003],[133.33333333333337,35.416666666666714]],[[133.33333333333337,35.416666666666714],[175.59830641437077,11.0149730810375],[233.33333333333331,111.01497308103747],[133.33333333333337,111.01497308103747]],[[133.33333333333334,168.75],[133.33333333333337,111.01497308103747],[233.33333333333331,111.01497308103747]],[[233.33333333333331,111.01497308103747],[266.6666666666666,111.01497308103747],[266.66666666666663,168.75]],[[233.33333333333331,111.01497308103747],[266.6666666666666,91.76996410804993],[266.6666666666666,111.01497308103747]],[[266.66666666666663,168.75],[299.9999999999999,149.50499102701247],[299.9999999999999,93.15169358562913],[291.06836025229586,77.68163974770415],[266.6666666666666,91.76996410804993]],[[299.9999999999999,93.15169358562913],[324.4016935856292,135.41666666666669],[299.9999999999999,149.50499102701247]]],
    trans: [[[233.33333333333331,302.08333333333326],[175.59830641437077,202.0833333333333],[233.33333333333334,168.74999999999997]],[[133.33333333333334,226.48502691896252],[175.59830641437074,202.08333333333331],[233.3333333333333,302.08333333333326],[133.33333333333334,302.08333333333326]],[[133.33333333333331,226.48502691896255],[133.33333333333334,168.75],[233.3333333333333,168.75]],[[233.33333333333337,168.75],[266.66666666666663,168.75],[266.6666666666667,226.48502691896255]],[[233.3333333333333,302.08333333333326],[266.6666666666665,282.8383243603457],[266.6666666666665,302.08333333333326]],[[233.33333333333337,302.0833333333334],[266.66666666666663,282.8383243603459],[266.66666666666663,226.48502691896255],[257.7350269189626,211.01497308103757],[233.33333333333331,225.10329744138335]],[[233.33333333333331,168.75],[257.7350269189626,211.01497308103757],[233.33333333333331,225.10329744138335]]] },
  { name: "drag C to 250,130", act: [{ type: "point", name: "C", point: [252.83293479575,128.09135460553966] }],
    A: [133.33333333333334,168.75], B: [266.66666666666663,168.75], C: [252.83293479575,128.09135460553966],
    angle: 0.3279543793608821,
    pts: { Ap: [266.66666666666663,302.08333333333326], Aq: [293.49158019021036,114.25762273462303], Bp: [133.33333333333334,302.08333333333326], Bq: [212.17428940128966,8.591753143123016], Cp: [92.674687938873,49.25039853758335], Cq: [307.32531206112697,154.91626812908336],
           M: [252.83293479575,168.75], Mp: [252.83293479575,302.08333333333326], Mq: [252.8329347957501,-5.241978727793685], Ma: [266.6666666666666,128.09135460553966], Mb: [133.33333333333337,128.09135460553966] },
    aIsGreater: false, legsAreEqual: false,
    poly: [[[133.33333333333334,168.75],[92.674687938873,49.25039853758335],[133.33333333333337,35.416666666666686]],[[133.33333333333337,35.416666666666686],[212.17428940128966,8.591753143123016],[252.83293479575,128.09135460553966],[133.33333333333337,128.09135460553966]],[[133.33333333333334,168.75],[133.33333333333337,128.09135460553966],[252.83293479575,128.09135460553966]],[[252.83293479575,128.09135460553966],[266.6666666666666,128.09135460553966],[266.66666666666663,168.75]],[[252.83293479575,128.09135460553966],[266.66666666666663,123.38455398245524],[266.6666666666666,128.09135460553966]],[[266.66666666666663,168.75],[280.50039853758324,164.0431993769156],[280.50039853758324,118.67775335937083],[266.66666666666663,123.38455398245524]],[[280.50039853758324,164.0431993769156],[294.3341304084999,159.33639875383116],[294.33413040849996,116.73395745558733],[293.49158019021036,114.25762273462303],[280.50039853758324,118.67775335937083]],[[294.33413040849996,116.73395745558733],[307.32531206112697,154.91626812908336],[294.3341304084999,159.33639875383116]]],
    trans: [[[252.83293479575,302.08333333333326],[212.17428940128966,182.5837318709166],[252.83293479575002,168.74999999999994]],[[133.33333333333334,209.40864539446028],[212.17428940128963,182.5837318709166],[252.83293479574996,302.08333333333326],[133.33333333333334,302.08333333333326]],[[133.33333333333331,209.40864539446034],[133.33333333333334,168.75],[252.83293479574996,168.75]],[[252.83293479575005,168.75],[266.66666666666663,168.75],[266.6666666666667,209.40864539446034]],[[252.83293479574996,302.08333333333326],[266.66666666666663,297.37653271024885],[266.6666666666665,302.08333333333326]],[[252.83293479575,302.08333333333326],[266.66666666666663,297.37653271024885],[266.66666666666663,252.01108669270408],[252.83293479575,256.7178873157885]],[[252.8329347957499,256.71788731578863],[266.6666666666666,252.01108669270417],[266.66666666666663,209.40864539446034],[265.824116448377,206.93231067349603],[252.8329347957499,211.35244129824383]],[[252.83293479575,168.75],[265.824116448377,206.93231067349603],[252.83293479574994,211.35244129824383]]] },
  { name: "drag A to 100,220", act: [{ type: "point", name: "A", point: [100.33333333333334,219.75] }],
    A: [100.33333333333334,219.75], B: [266.66666666666663,168.75], C: [202.99968553683016,109.47555391859423],
    angle: 0.5235987755982988,
    pts: { Ap: [317.66666666666663,335.08333333333326], Aq: [262.2741316182359,45.808572788757765], Bp: [151.33333333333337,386.08333333333326], Bq: [92.72523945542439,6.809201715097423], Cp: [-9.941112748072428,117.08364779650319], Cq: [325.9411127480724,105.08301887016353],
           M: [225.08333333333334,181.5], Mp: [276.0833333333333,347.83333333333326], Mq: [151.9996855368301,-56.857779414738985], Ma: [244.58301887016344,96.72555391859426], Mb: [78.24968553683017,147.72555391859427] },
    aIsGreater: false, legsAreEqual: false,
    poly: [[[100.33333333333334,219.75],[-9.941112748072428,117.08364779650319],[49.33333333333332,53.41666666666675]],[[49.33333333333332,53.41666666666675],[92.72523945542439,6.809201715097423],[202.99968553683016,109.47555391859423],[78.24968553683017,147.72555391859427]],[[100.33333333333334,219.75],[78.24968553683017,147.72555391859427],[202.99968553683016,109.47555391859423]],[[202.99968553683016,109.47555391859423],[244.58301887016344,96.72555391859426],[266.66666666666663,168.75]],[[202.99968553683016,109.47555391859423],[237.22180293799573,72.71740522479232],[244.58301887016344,96.72555391859426]],[[266.66666666666663,168.75],[300.8887840678322,131.9918513061981],[279.33364779650316,61.691112748072584],[262.2741316182359,45.808572788757765],[237.22180293799573,72.71740522479232]],[[279.33364779650316,61.691112748072584],[325.9411127480724,105.08301887016353],[300.8887840678322,131.9918513061981]]],
    trans: [[[276.0833333333333,347.83333333333326],[165.80888725192756,245.16698112983644],[225.0833333333333,181.5]],[[122.41698112983653,291.77444608140576],[165.8088872519276,245.16698112983642],[276.08333333333337,347.8333333333332],[151.33333333333337,386.08333333333326]],[[122.41698112983651,291.7744460814057],[100.33333333333334,219.75],[225.08333333333331,181.49999999999994]],[[225.08333333333334,181.49999999999997],[266.66666666666663,168.75],[288.75031446316984,240.77444608140576]],[[276.08333333333337,347.8333333333332],[310.30545073449895,311.0751846395313],[317.66666666666663,335.08333333333326]],[[276.0833333333333,347.83333333333314],[310.3054507344989,311.07518463953124],[288.75031446316984,240.77444608140576],[271.6907982849026,224.89190612209094],[246.63846960466242,251.8007385581255]],[[225.08333333333334,181.5],[271.6907982849026,224.89190612209094],[246.6384696046624,251.80073855812552]]] },
  { name: "drag B to 300,240", act: [{ type: "point", name: "B", point: [299.66666666666663,239.75] }],
    A: [133.33333333333334,168.75], B: [299.66666666666663,239.75], C: [288.82723516768084,149.97555391859422],
    angle: 0.5235987755982988,
    pts: { Ap: [228.66666666666663,406.08333333333326], Aq: [378.6016812490866,139.13612241960843], Bp: [62.33333333333334,335.08333333333326], Bq: [270.0527890862751,-5.518347915753281], Cp: [114.55888725192756,13.256098165652501], Cq: [389.44111274807244,228.9105685010142],
           M: [258.08333333333326,222.0], Mp: [187.08333333333326,388.33333333333326], Mq: [359.82723516768067,-16.357779414738996], Ma: [330.41056850101427,167.72555391859427], Mb: [164.07723516768093,96.72555391859426] },
    aIsGreater: false, legsAreEqual: false,
    poly: [[[133.33333333333334,168.75],[114.55888725192756,13.256098165652501],[204.33333333333334,2.416666666666755]],[[204.33333333333334,2.416666666666755],[270.0527890862751,-5.518347915753281],[288.82723516768084,149.97555391859422],[164.07723516768093,96.72555391859426]],[[133.33333333333334,168.75],[164.07723516768093,96.72555391859426],[288.82723516768084,149.97555391859422]],[[288.82723516768084,149.97555391859422],[330.41056850101427,167.72555391859427],[299.66666666666663,239.75]],[[288.82723516768084,149.97555391859422],[340.65853577913003,143.7174052247923],[330.41056850101427,167.72555391859427]],[[299.66666666666663,239.75],[351.4979672781158,233.49185130619807],[381.5060981656524,163.19111274807267],[378.6016812490866,139.13612241960843],[340.65853577913003,143.7174052247923]],[[381.5060981656524,163.19111274807267],[389.44111274807244,228.9105685010142],[351.4979672781158,233.49185130619807]]],
    trans: [[[187.08333333333326,388.33333333333326],[168.30888725192747,232.83943149898576],[258.08333333333326,222.0]],[[102.58943149898576,240.77444608140576],[168.3088872519275,232.83943149898573],[187.08333333333326,388.33333333333326],[62.33333333333334,335.08333333333326]],[[102.58943149898576,240.77444608140576],[133.33333333333334,168.75],[258.08333333333326,221.99999999999994]],[[258.0833333333332,221.99999999999994],[299.66666666666663,239.75],[268.922764832319,311.7744460814057]],[[187.08333333333326,388.33333333333326],[238.91463394478245,382.0751846395313],[228.66666666666669,406.08333333333326]],[[187.08333333333331,388.33333333333314],[238.9146339447825,382.0751846395312],[268.9227648323191,311.7744460814058],[266.0183479157533,287.71945575294154],[228.07520244579672,292.30073855812543]],[[258.08333333333326,222.0],[266.0183479157533,287.71945575294154],[228.07520244579666,292.30073855812543]]] },
  { name: "drag the triangle by 20,-15", act: [{ type: "shape", dx: 20, dy: -15 }],
    A: [153.33333333333334,153.75], B: [286.66666666666663,153.75], C: [253.33333333333331,96.01497308103747],
    angle: 0.5235987755982988,
    pts: { Ap: [286.66666666666663,287.08333333333326], Aq: [311.06836025229586,62.68163974770415], Bp: [153.33333333333334,287.08333333333326], Bq: [195.59830641437077,-3.9850269189625003], Cp: [95.59830641437081,53.75000000000003], Cq: [344.4016935856292,120.41666666666669],
           M: [253.33333333333331,153.75], Mp: [253.33333333333331,287.08333333333326], Mq: [253.3333333333333,-37.31836025229578], Ma: [286.66666666666663,96.01497308103747], Mb: [153.33333333333337,96.01497308103747] },
    aIsGreater: false, legsAreEqual: false,
    poly: [[[153.33333333333334,153.75],[95.59830641437081,53.75000000000003],[153.33333333333337,20.416666666666707]],[[153.33333333333337,20.416666666666707],[195.59830641437077,-3.9850269189625003],[253.33333333333331,96.01497308103747],[153.33333333333337,96.01497308103747]],[[153.33333333333334,153.75],[153.33333333333337,96.01497308103747],[253.33333333333331,96.01497308103747]],[[253.33333333333331,96.01497308103747],[286.66666666666663,96.01497308103747],[286.66666666666663,153.75]],[[253.33333333333331,96.01497308103747],[286.66666666666663,76.76996410804998],[286.66666666666663,96.01497308103747]],[[286.66666666666663,153.75],[319.99999999999994,134.50499102701252],[319.99999999999994,78.15169358562933],[311.06836025229586,62.68163974770415],[286.66666666666663,76.76996410804998]],[[319.99999999999994,78.15169358562933],[344.4016935856292,120.41666666666669],[319.99999999999994,134.50499102701252]]],
    trans: [[[253.33333333333331,287.08333333333326],[195.59830641437077,187.0833333333333],[253.33333333333334,153.74999999999997]],[[153.33333333333334,211.48502691896252],[195.59830641437074,187.08333333333331],[253.3333333333333,287.08333333333326],[153.33333333333334,287.08333333333326]],[[153.33333333333331,211.48502691896255],[153.33333333333334,153.75],[253.3333333333333,153.75]],[[253.33333333333331,153.75],[286.66666666666663,153.75],[286.6666666666667,211.48502691896255]],[[253.3333333333333,287.08333333333326],[286.66666666666663,267.8383243603458],[286.66666666666663,287.08333333333326]],[[253.33333333333331,287.0833333333332],[286.66666666666663,267.8383243603457],[286.66666666666663,211.48502691896255],[277.73502691896255,196.01497308103734],[253.33333333333331,210.10329744138318]],[[253.33333333333331,153.75],[277.73502691896255,196.01497308103734],[253.33333333333331,210.10329744138318]]] },
  { name: "drag C to 180,120", act: [{ type: "point", name: "C", point: [175.05192470936535,106.9273667356585] }],
    A: [133.33333333333334,168.75], B: [266.66666666666663,168.75], C: [175.05192470936535,106.9273667356585],
    angle: 0.9771765303771143,
    pts: { Ap: [266.66666666666663,302.08333333333326], Aq: [236.87455797370686,15.312624778357222], Bp: [133.33333333333334,302.08333333333326], Bq: [113.22929144502385,65.20877535962649], Cp: [71.51070006899184,127.03140862396799], Cq: [328.48929993100813,77.13525804269872],
           M: [175.05192470936535,168.75], Mp: [175.05192470936538,302.08333333333326], Mq: [175.05192470936538,-26.405966597674745], Ma: [266.6666666666666,106.9273667356585], Mb: [133.33333333333337,106.9273667356585] },
    aIsGreater: true, legsAreEqual: false,
    poly: [[[266.66666666666663,168.75],[328.48929993100813,77.13525804269872],[266.6666666666666,35.41666666666675]],[[266.6666666666666,35.41666666666675],[236.87455797370686,15.312624778357222],[175.05192470936535,106.9273667356585],[266.6666666666666,106.9273667356585]],[[266.66666666666663,168.75],[266.6666666666666,106.9273667356585],[175.05192470936535,106.9273667356585]],[[175.05192470936535,106.9273667356585],[133.33333333333337,106.9273667356585],[133.33333333333334,168.75]],[[175.05192470936535,106.9273667356585],[133.33333333333337,78.77520345010988],[133.33333333333337,106.9273667356585]],[[133.33333333333334,168.75],[91.61474195730136,140.59783671445138],[91.61474195730138,97.23929993100826],[113.22929144502385,65.20877535962649],[133.33333333333337,78.77520345010988]],[[91.61474195730138,97.23929993100826],[71.51070006899184,127.03140862396799],[91.61474195730136,140.59783671445138]]],
    trans: [[[175.05192470936538,302.08333333333326],[236.87455797370689,210.46859137603198],[175.05192470936532,168.75]],[[266.66666666666663,230.5726332643415],[236.8745579737069,210.46859137603198],[175.0519247093654,302.08333333333326],[266.66666666666663,302.08333333333326]],[[266.6666666666667,230.5726332643415],[266.66666666666663,168.75],[175.0519247093654,168.75]],[[175.05192470936532,168.75],[133.33333333333334,168.75],[133.33333333333331,230.5726332643415]],[[175.05192470936532,302.08333333333326],[133.33333333333334,273.93117004778463],[133.33333333333334,302.08333333333326]],[[175.05192470936532,302.08333333333326],[133.33333333333334,273.93117004778463],[133.33333333333337,230.5726332643415],[154.94788282105583,198.54210869295974],[175.05192470936535,212.10853678344313]],[[175.05192470936535,168.75],[154.94788282105583,198.54210869295974],[175.05192470936532,212.10853678344313]]] },
  { name: "drag C below AB", act: [{ type: "point", name: "C", point: [236.34106418003364,224.6407103077704] }],
    A: [266.66666666666663,168.75], B: [133.33333333333334,168.75], C: [236.34106418003364,224.6407103077704],
    angle: 1.0736618780464569,
    pts: { Ap: [133.33333333333334,35.416666666666714], Aq: [180.45035387226324,327.6484411544707], Bp: [266.66666666666663,35.416666666666714], Bq: [292.23177448780405,254.9663127944034], Cp: [322.55737697443703,199.075602486633], Cq: [77.44262302556294,271.75773084670027],
           M: [236.34106418003364,168.75], Mp: [236.34106418003364,35.416666666666714], Mq: [236.34106418003358,357.97404364110355], Ma: [133.33333333333331,224.64071030777038], Mb: [266.6666666666666,224.64071030777038] },
    aIsGreater: true, legsAreEqual: false,
    poly: [[[133.33333333333334,168.75],[77.44262302556294,271.75773084670027],[133.33333333333331,302.0833333333332]],[[133.33333333333331,302.0833333333332],[180.45035387226324,327.6484411544707],[236.34106418003364,224.6407103077704],[133.33333333333331,224.64071030777038]],[[133.33333333333334,168.75],[133.33333333333331,224.64071030777038],[236.34106418003364,224.6407103077704]],[[236.34106418003364,224.6407103077704],[266.6666666666666,224.64071030777038],[266.66666666666663,168.75]],[[236.34106418003364,224.6407103077704],[266.66666666666663,241.0950040734629],[266.6666666666666,224.64071030777038]],[[266.66666666666663,168.75],[296.9922691532996,185.20429376569248],[296.99226915329956,246.1926230255628],[292.23177448780405,254.9663127944034],[266.66666666666663,241.0950040734629]],[[296.99226915329956,246.1926230255628],[322.55737697443703,199.075602486633],[296.9922691532996,185.20429376569248]]],
    trans: [[[236.34106418003364,35.416666666666714],[180.45035387226324,138.42439751336698],[236.3410641800336,168.74999999999991]],[[133.33333333333334,112.85928969222954],[180.45035387226326,138.424397513367],[236.34106418003367,35.41666666666674],[133.33333333333334,35.416666666666714]],[[133.33333333333337,112.85928969222962],[133.33333333333334,168.75],[236.34106418003367,168.75000000000003]],[[236.3410641800337,168.75000000000003],[266.66666666666663,168.75],[266.6666666666667,112.85928969222962]],[[236.3410641800337,35.41666666666674],[266.6666666666667,51.870960432359226],[266.66666666666663,35.416666666666714]],[[236.3410641800337,35.4166666666668],[266.6666666666667,51.87096043235928],[266.66666666666663,112.8592896922296],[261.9061720011711,121.63297946107019],[236.3410641800337,107.76167074012969]],[[236.34106418003364,168.75],[261.9061720011711,121.63297946107019],[236.3410641800337,107.76167074012969]]] },
  { name: "drag C to equal legs", act: [{ type: "point", name: "C", point: [200.33298772839947,102.08416494472469] }],
    A: [133.33333333333334,168.75], B: [266.66666666666663,168.75], C: [200.33298772839947,102.08416494472469],
    angle: 0.7829007450500355,
    pts: { Ap: [266.66666666666663,302.08333333333326], Aq: [266.99882278367477,35.75048600645754], Bp: [133.33333333333334,302.08333333333326], Bq: [133.66715267312418,35.08451054965857], Cp: [66.66749827805803,101.75034560493387], Cq: [333.3325017219419,102.41632106173284],
           M: [200.33298772839947,168.75], Mp: [200.33298772839947,302.08333333333326], Mq: [200.3329877283995,-31.249168388608545], Ma: [266.6666666666666,102.08416494472468], Mb: [133.33333333333337,102.08416494472468] },
    aIsGreater: false, legsAreEqual: true, stale: true },
];

/* ======================================================================
 * 3. The checks
 * ====================================================================== */

// ---- second transcription against the core, over a grid of triangles ----
{
  let worstState = 0, worstPieces = 0, cases = 0, pieceCases = 0;
  const compare = (A, B, Cc) => {
    const g = C.geometry({ A, B, C: Cc });
    const ref = refCompute(A, B, Cc);
    cases++;
    for (const name of POINTS) worstState = Math.max(worstState, pointError(g[name], ref[name]));
    worstState = Math.max(worstState, g.aIsGreater === ref.aIsGreater ? 0 : Infinity);
    worstState = Math.max(worstState, g.legsAreEqual === ref.LegsAreEqual ? 0 : Infinity);
    const got = C.pieces({ A, B, C: Cc });
    const want = refCollect(ref);
    if (!want.stale) {
      pieceCases++;
      worstPieces = Math.max(worstPieces, polyError(got.poly, want.Poly));
      worstPieces = Math.max(worstPieces, polyError(got.transPoly, want.TransPoly));
    }
  };
  // Right triangles from ComputeC, over angles, hypotenuse lengths and A.
  for (const angle of [0.05, 0.2, 0.35, HALF / 3, 0.65, 0.9, 1.15, 1.4, 1.5]) {
    for (const len of [30, 60, 100, 160, 240, 320]) {
      for (const [ax, ay] of [[60, 80], [200, 150], [340, 240]]) {
        const A = { x: ax, y: ay };
        const B = { x: ax + len, y: ay };
        compare(A, B, C.computeC(A, B, angle));
        compare(B, A, C.computeC(B, A, angle)); // the other orientation
      }
    }
  }
  // Free triangles, not right-angled: the applet draws these after a shape drag.
  for (let i = 0; i < 400; i++) {
    compare(
      { x: 20 + R() * 360, y: 20 + R() * 260 },
      { x: 20 + R() * 360, y: 20 + R() * 260 },
      { x: 20 + R() * 360, y: 20 + R() * 260 });
  }
  check("second transcription: all points on the grid", worstState < 1e-9, `worst error ${worstState}`);
  check("second transcription: all polygons on the grid", worstPieces < 1e-8, `worst error ${worstPieces}`);
  check("the grid visits both cut branches and the equal-legs gap", (() => {
    const g1 = C.geometry({ A: { x: 60, y: 80 }, B: { x: 160, y: 80 }, C: C.computeC({ x: 60, y: 80 }, { x: 160, y: 80 }, 0.3) });
    const g2 = C.geometry({ A: { x: 160, y: 80 }, B: { x: 60, y: 80 }, C: C.computeC({ x: 160, y: 80 }, { x: 60, y: 80 }, 1.2) });
    return g1.aIsGreater !== g2.aIsGreater;
  })());
  console.log(`     compared ${cases} triangles, ${pieceCases} with polygons`);
}

// ---- golden values from the Java applet ----
{
  let worst = 0, staleCase = false;
  for (const gold of JAVA_GOLDEN) {
    let state = C.start();
    let ok = true;
    for (const act of gold.act) {
      // A Java drag fires mouseDragged then mouseReleased, and UpgradePoints
      // runs on both; the second run sees the swapped A and B. The port's
      // move is one event, so a point drag is replayed twice. A shape drag
      // is incremental here, so its one total offset is applied once.
      const times = act.type === "point" ? 2 : 1;
      for (let k = 0; k < times; k++) {
        const m = act.type === "point"
          ? { type: "point", name: act.name, point: { x: act.point[0], y: act.point[1] } }
          : { ...act };
        state = C.move(state, m);
        if (!state) ok = false;
      }
    }
    check(`golden ${gold.name}: the moves are accepted`, ok);
    const g = C.geometry(state);
    const pairs = [["A", gold.A], ["B", gold.B], ["C", gold.C]];
    for (const [name, want] of pairs) {
      worst = Math.max(worst, pointError(state[name], { x: want[0], y: want[1] }));
    }
    worst = Math.max(worst, Math.abs(state.angle - gold.angle));
    for (const name of POINTS) {
      worst = Math.max(worst, pointError(g[name], { x: gold.pts[name][0], y: gold.pts[name][1] }));
    }
    check(`golden ${gold.name}: aIsGreater and LegsAreEqual`,
      g.aIsGreater === gold.aIsGreater && g.legsAreEqual === gold.legsAreEqual);
    if (gold.stale) {
      staleCase = true;
      check(`golden ${gold.name}: the applet's CollectEqual is empty`,
        g.legsAreEqual && C.pieces(state).poly.length === 0);
    } else {
      const got = C.pieces(state);
      const asPoints = (list) => list.map((poly) => poly.map(([x, y]) => ({ x, y })));
      worst = Math.max(worst, polyError(got.poly, asPoints(gold.poly)));
      worst = Math.max(worst, polyError(got.transPoly, asPoints(gold.trans)));
    }
  }
  check("golden values from the Java applet: every double matches", worst < 1e-9,
    `worst error ${worst}`);
  check("a golden case exercises the applet's stale-vector gap", staleCase);
}

// ---- the proof's claims ----
{
  // Claim (proof 72): the dissection works for every right triangle.
  // a^2+b^2 = c^2 is built into ComputeC; check it and the right angle.
  let worstPyth = 0, worstDot = 0, worstCircle = 0, rightTriangles = 0;
  for (const angle of [0.02, 0.1, 0.3, 0.5, HALF / 2, 1.0, 1.3, 1.55]) {
    for (const len of [25, 50, 90, 140, 210, 300, 380]) {
      const A = { x: 40, y: 160 };
      const B = { x: 40 + len, y: 160 };
      const Cc = C.computeC(A, B, angle);
      const a = C.dist(B, Cc), b = C.dist(A, Cc), c = C.dist(A, B);
      worstPyth = Math.max(worstPyth, Math.abs(a * a + b * b - c * c) / (c * c));
      worstDot = Math.max(worstDot, Math.abs(C.dot(C.sub(A, Cc), C.sub(B, Cc))) / (c * c));
      // and C dragged onto its circumcircle stays there
      const started = C.start({ A, B, angle });
      const circle = C.circumcircle(started.A, started.B, started.C);
      const moved = C.move(started, { type: "point", name: "C", point: { x: Cc.x + 17, y: Cc.y - 11 } });
      const on = C.dist(moved.C, circle.centre) - circle.radius;
      worstCircle = Math.max(worstCircle, Math.abs(on) / circle.radius);
      rightTriangles++;
    }
  }
  check(`Pythagoras: a^2+b^2=c^2 on ${rightTriangles} constructed triangles`, worstPyth < 1e-12, `worst ${worstPyth}`);
  check("the angle at C is right (dot product zero)", worstDot < 1e-12, `worst ${worstDot}`);
  check("dragging C keeps it on the circumcircle", worstCircle < 1e-12, `worst ${worstCircle}`);

  // Each translated piece is the same shape, moved: one offset for all its vertices.
  let worstRigid = 0, translated = 0;
  for (let i = 0; i < 60; i++) {
    const A = { x: 30 + R() * 340, y: 30 + R() * 240 };
    const B = { x: 30 + R() * 340, y: 30 + R() * 240 };
    const angle = 0.05 + R() * 1.45;
    const state = { A, B, C: C.computeC(A, B, angle) };
    const p = C.pieces(state);
    for (let k = 0; k < p.poly.length && k < p.transPoly.length; k++) {
      const dx = p.transPoly[k][0].x - p.poly[k][0].x;
      const dy = p.transPoly[k][0].y - p.poly[k][0].y;
      for (let j = 0; j < p.poly[k].length; j++) {
        worstRigid = Math.max(worstRigid,
          Math.abs(p.transPoly[k][j].x - p.poly[k][j].x - dx),
          Math.abs(p.transPoly[k][j].y - p.poly[k][j].y - dy));
      }
      translated++;
    }
  }
  check(`every copy is a pure translation (${translated} pieces)`, worstRigid < 1e-9, `worst ${worstRigid}`);

  // Areas: the pieces' total is a^2+b^2 and c^2.
  let worstArea = 0, areaCases = 0, areaSkipped = 0;
  for (let i = 0; i < 60; i++) {
    const A = { x: 40 + R() * 320, y: 40 + R() * 220 };
    const B = { x: 40 + R() * 320, y: 40 + R() * 220 };
    const angle = 0.1 + R() * 1.3;
    const state = { A, B, C: C.computeC(A, B, angle) };
    const f = C.facts(state);
    if (f.legsAreEqual || !Number.isFinite(f.polySum)) { areaSkipped++; continue; }
    worstArea = Math.max(worstArea,
      Math.abs(f.polySum - f.legSquares) / f.legSquares,
      Math.abs(f.transSum - f.hypSquare) / f.hypSquare);
    areaCases++;
  }
  check(`the pieces' areas add to a^2+b^2 and to c^2 (${areaCases} triangles, ${areaSkipped} near-equal skipped)`, worstArea < 1e-9, `worst ${worstArea}`);

  // The tiling itself, rasterised: Poly covers the two leg squares and
  // TransPoly covers the hypotenuse square, with no overlaps.
  const inside = (poly, p) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const pi = poly[i], pj = poly[j];
      if ((pi.y > p.y) !== (pj.y > p.y) &&
          p.x < ((pj.x - pi.x) * (p.y - pi.y)) / (pj.y - pi.y) + pi.x) hit = !hit;
    }
    return hit;
  };
  const coverage = (polys, square, n) => {
    const u = C.sub(square[1], square[0]), v = C.sub(square[3], square[0]);
    let any = 0, twice = 0, total = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const p = C.add(C.add(square[0], C.mul(u, (i + 0.5) / n)), C.mul(v, (j + 0.5) / n));
        total++;
        let count = 0;
        for (const poly of polys) if (poly.length >= 3 && inside(poly, p)) count++;
        if (count > 0) any++;
        if (count > 1) twice++;
      }
    }
    return { cover: any / total, overlap: twice / total };
  };
  let worstCover = 1, worstOverlap = 0, tiled = 0;
  for (const [ax, ay, bx, by, angle] of [
    [133.33, 168.75, 266.67, 168.75, Math.PI / 6],
    [133.33, 168.75, 266.67, 168.75, 1.2],
    [80, 240, 300, 200, 0.4],
    [320, 60, 60, 260, 1.35],
  ]) {
    const A = { x: ax, y: ay }, B = { x: bx, y: by };
    const state = { A, B, C: C.computeC(A, B, angle) };
    const g = C.geometry(state);
    const p = C.pieces(state);
    if (g.legsAreEqual) continue;
    const legA = coverage(p.poly, [B, g.C, g.Aq, g.Cq], 120);
    const legB = coverage(p.poly, [A, g.C, g.Bq, g.Cp], 120);
    const hyp = coverage(p.transPoly, [A, B, g.Ap, g.Bp], 120);
    worstCover = Math.min(worstCover, legA.cover, legB.cover, hyp.cover);
    worstOverlap = Math.max(worstOverlap, legA.overlap, legB.overlap, hyp.overlap);
    tiled++;
  }
  check(`the pieces tile the two leg squares and the hypotenuse square (${tiled} triangles)`,
    worstCover > 0.97 && worstOverlap < 0.03, `worst cover ${worstCover}, worst overlap ${worstOverlap}`);
}

// ---- the applet's rules and the port's API ----
{
  const s0 = C.start();
  check("the triangle opens with a right angle at C",
    Math.abs(C.dot(C.sub(s0.A, s0.C), C.sub(s0.B, s0.C))) < 1e-9);
  check("result is null until something happens, then done",
    C.result(s0) === null && C.result(C.move(s0, { type: "toggle", option: "showNames" })) === "done");
  const toggled = C.move(s0, { type: "toggle", option: "showNames" });
  check("Show names toggles", toggled.showNames === true && s0.showNames === false);
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the opening picture and keeps the switch",
    reset.showNames === true && Math.abs(reset.A.x - s0.A.x) < 1e-12 && Math.abs(reset.C.y - s0.C.y) < 1e-12);

  const acts = C.legalMoves(s0);
  check("legalMoves lists the three handles, the shape, the switch and Reset",
    acts.length === 6 &&
    ["A", "B", "C"].every((n) => acts.some((m) => m.type === "point" && m.name === n)) &&
    acts.some((m) => m.type === "shape") &&
    acts.some((m) => m.type === "toggle" && m.option === "showNames") &&
    acts.some((m) => m.type === "reset"));

  check("bad moves are refused",
    C.move(s0, { type: "point", name: "D", point: { x: 1, y: 2 } }) === null &&
    C.move(s0, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null &&
    C.move(s0, { type: "toggle", option: "complete" }) === null &&
    C.move(s0, { type: "nonsense" }) === null &&
    C.move(s0, null) === null);

  // A swap in the applet happens after a point drag, never a shape drag.
  let sawSwap = false;
  let badOrientation = 0;
  for (let i = 0; i < 200; i++) {
    const target = { x: 20 + R() * 360, y: 20 + R() * 260 };
    const next = C.move(s0, { type: "point", name: "C", point: target });
    if (C.orientation(next.A, next.B, next.C) === 1) badOrientation++;
    if (C.dist(next.A, s0.A) > 1e-9) sawSwap = true;
  }
  check("after a point drag A,B,C never keep the swapped orientation", badOrientation === 0);
  check("dragging C past AB really swaps A and B", sawSwap);

  const shaped = C.move(s0, { type: "shape", dx: 20, dy: -15 });
  check("a shape drag translates A, B and C by the same vector and keeps the angle",
    Math.abs(shaped.A.x - s0.A.x - 20) < 1e-12 && Math.abs(shaped.B.y - s0.B.y + 15) < 1e-12 &&
    Math.abs(shaped.C.x - s0.C.x - 20) < 1e-12 && shaped.angle === s0.angle);

  // Equal legs: the applet's CollectEqual does nothing (its vectors go stale).
  const eq = C.start();
  const onCircle = C.onCircle({ x: 200, y: 102 }, C.circumcircle(eq.A, eq.B, eq.C));
  const equalState = C.move(eq, { type: "point", name: "C", point: onCircle });
  check("equal legs: no pieces are drawn", equalState.C && C.geometry(equalState).legsAreEqual &&
    C.pieces(equalState).poly.length === 0 && C.pieces(equalState).transPoly.length === 0);

  // A degenerate triangle can make the strip count enormous; the port caps it.
  const thin = { A: { x: 100, y: 150 }, B: { x: 101, y: 150 }, C: { x: 100, y: 150.3 } };
  const t0 = Date.now();
  const thinPieces = C.pieces(thin);
  check("a degenerate triangle returns promptly with the strip cap",
    Date.now() - t0 < 500 && thinPieces.poly.length <= 5 + C.MAX_STRIPS + 2,
    `${thinPieces.poly.length} pieces`);

  // The applet's Intersect treats |det| < 1 as parallel: a check that the
  // port keeps that exact cut-off.
  const nanHit = C.intersect({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 2 });
  const okHit = C.intersect({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 });
  check("Intersect: |det| < 1 gives NaN, a real crossing gives the point",
    Number.isNaN(nanHit.x) && Math.abs(okHit.x - 0.5) < 1e-12 && Math.abs(okHit.y - 0.5) < 1e-12);
}

done("pyth-72-pww");
