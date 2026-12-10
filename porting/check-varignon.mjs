#!/usr/bin/env node
"use strict";

/*
 * Logic test for varignon/varignon-core.js.
 *
 *   node porting/check-varignon.mjs
 *
 * Claims checked (from the page's problem picture and its notes, plus the
 * linked companion page):
 *
 *   1. Joining the side midpoints E, F, G, H of ABCD always gives a
 *      parallelogram; EF and GH are parallel to diagonal AC and half its
 *      length, FG and HE are parallel to BD and half its length.
 *   2. perimeter(EFGH) = AC + BD, for convex, concave and crossed
 *      quadrilaterals alike (the "perimeter result generalizes to
 *      arbitrary quadrilaterals" note).
 *   3. area(EFGH) = half of area(ABCD) for a convex quadrilateral, and
 *      in fact for every simple (convex or concave) quadrilateral; the
 *      signed-area identity behind it holds for ANY four points.  For a
 *      crossed quadrilateral the two lobe areas together are in general
 *      NOT twice the Varignon area, so the unsigned claim needs the
 *      simple/signed reading — the picture proof is for the convex case.
 *   4. The bimedians EG and FH (Varignon's diagonals) bisect each other
 *      at the mean of the four corners.
 *   5. The problem picture prints "diagonals of the given parallelogram";
 *      read literally (EG + FH) that is false — a rectangle counts it.
 *      The true sum is the quadrilateral's own diagonals AC + BD.
 *   6. Letting G be the midpoint of BD gives BG = GD, trivially, for
 *      every quadrilateral.
 *   7. On the companion page: the three lines joining opposite-edge
 *      midpoints of a tetrahedron meet at, and are bisected at, the
 *      centroid of the four vertices.
 *
 * Exhaustive where small: every ordered quadrilateral with corners on the
 * 4x4 lattice {0,1,2,3} x {0,1,2,3} (65,536 of them) is tried against an
 * independent recomputation.  The applet's own arithmetic (its MidPoint
 * and its starting positions) is transcribed a second time below and
 * compared with the core over fixed shapes and 1,200 random ones.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("varignon/varignon-core.js", "VarignonCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const close = (a, b, t) => Number.isFinite(a) && Math.abs(a - b) <= t;
const closePoint = (p, q, t) => !!p && !!q && close(p.x, q.x, t) && close(p.y, q.y, t);
const scaleOf = (a, b, c, d) => Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(d, a), dist(a, c), dist(b, d));

function signedAreaPts(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * q.y - q.x * p.y;
  }
  return s / 2;
}
function perimeterPts(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += dist(pts[i], pts[(i + 1) % pts.length]);
  return s;
}

/* Independent (no core) verdict on claims 1-4 for four corners. */
function independent(a, b, c, d) {
  const E = mid(a, b), F = mid(b, c), G = mid(c, d), H = mid(d, a);
  const tol = 1e-9 * scaleOf(a, b, c, d);
  const scale = scaleOf(a, b, c, d);
  const O = P((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);
  return {
    E, F, G, H, O,
    parallelogram: closePoint(sub(F, E), sub(G, H), tol) && closePoint(sub(G, F), sub(H, E), tol),
    sidesParallelHalf:
      close(dist(E, F), dist(a, c) / 2, tol) && close(dist(F, G), dist(b, d) / 2, tol)
      && close(dist(G, H), dist(a, c) / 2, tol) && close(dist(H, E), dist(b, d) / 2, tol)
      && Math.abs(cross(sub(F, E), sub(c, a))) <= tol * scale
      && Math.abs(cross(sub(G, F), sub(d, b))) <= tol * scale,
    perimeter: close(perimeterPts([E, F, G, H]), dist(a, c) + dist(b, d), tol),
    signedAreaHalf: close(signedAreaPts([E, F, G, H]), signedAreaPts([a, b, c, d]) / 2, tol * scale),
    bimedians: closePoint(mid(E, G), O, tol) && closePoint(mid(F, H), O, tol),
    bgEqualsGd: close(dist(b, mid(b, d)), dist(mid(b, d), d), tol),
  };
}

/* Area of the two lobes of a crossed quadrilateral (independent). */
function segInt(p1, p2, p3, p4) {
  const r = sub(p2, p1), s = sub(p4, p3);
  const den = cross(r, s);
  if (Math.abs(den) < 1e-15) return null;
  const t = cross(sub(p3, p1), s) / den;
  const u = cross(sub(p3, p1), r) / den;
  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null;
  return P(p1.x + t * r.x, p1.y + t * r.y);
}
function lobeAreaSum(a, b, c, d) {
  const x1 = segInt(a, b, c, d);
  if (x1) return Math.abs(signedAreaPts([x1, b, c])) + Math.abs(signedAreaPts([x1, d, a]));
  const x2 = segInt(b, c, d, a);
  if (x2) return Math.abs(signedAreaPts([x2, c, d])) + Math.abs(signedAreaPts([x2, a, b]));
  return null;
}

/* ------------------------------------ the applet's arithmetic, transcribed */

function appletMidPoint(p, q) {
  return P((p.x + q.x) / 2.0, (p.y + q.y) / 2.0);
}
function appletStart(W = 400, H = 300) {
  const cx = W / 2, cy = H / 2, r = Math.min(W, H) / 3;
  return [0, 1, 2.5, 5.0].map((ang) => P(cx + r * Math.cos(ang), cy + r * Math.sin(ang)));
}
function appletDraw(a, b, c, d, diagonals) {
  const E = appletMidPoint(a, b);
  const F = appletMidPoint(b, c);
  const G = appletMidPoint(c, d);
  const H = appletMidPoint(d, a);
  const lines = [
    ["EF", E, F], ["FG", F, G], ["GH", G, H], ["HE", H, E],
  ];
  if (diagonals) lines.push(["AC", a, c], ["BD", b, d]);
  return { E, F, G, H, lines };
}

/* ------------------------------------------------------------ 1. start/rules */

{
  const s = C.start({});
  const ap = appletStart();
  const keys = ["A", "B", "C", "D"];
  for (let i = 0; i < 4; i++) {
    check(`start corner ${keys[i]} is the applet's starting point`,
      closePoint(s[keys[i]], ap[i], 1e-12), `${JSON.stringify(s[keys[i]])} vs ${JSON.stringify(ap[i])}`);
  }
  check("Show Diagonals starts unchecked", !s.options.showDiagonals);
  check("a fresh diagram is not marked explored", !s.explored);
  check("an illustration has no win, loss or finish", C.result(s) === null);

  const moved = C.move(s, "C", P(10, 10));
  check("moving a corner leaves the old position alone", s.C.x === ap[2].x && moved.C.x === C.PAD);
  check("moving a corner marks it explored", moved.explored && !s.explored);
  check("an unknown corner is ignored", C.move(s, "Z", P(5, 5)) === s);
  check("a non-finite corner is ignored", C.move(s, "A", P(NaN, 4)) === s);
  const far = C.move(s, "B", P(9999, -9999));
  check("corners are clamped inside the board",
    far.B.x === C.VIEW.width - C.PAD && far.B.y === C.PAD);
  check("clamp keeps the applet's inside-the-rectangle rule (with handle room)",
    C.clamp(P(-5, -5)).x === C.PAD && C.clamp(P(9999, 9999)).y === C.VIEW.height - C.PAD);

  const dg = C.setOption(s, "showDiagonals", true);
  check("Show Diagonals toggles on and marks it explored",
    dg.options.showDiagonals && dg.explored && !s.options.showDiagonals);
  check("an unknown option is ignored", C.setOption(s, "nope", true) === s);
  const r = C.reset(dg);
  check("Reset restores the four starting corners",
    keys.every((k, i) => closePoint(r[k], ap[i], 1e-12)));
  check("Reset keeps the Show Diagonals box", r.options.showDiagonals && r.explored);
  check("status describes the parallelogram", /parallelogram/.test(C.describe(s)));
  check("status mentions the diagonals when they are shown",
    /parallel to/.test(C.describe(dg)));
}

/* ------------------------------------------- 2. fixed quadrilaterals, claims */

const square = [P(80, 80), P(320, 80), P(320, 320), P(80, 320)];
const rectangle = [P(50, 100), P(350, 100), P(350, 200), P(50, 200)];
const tilted = [P(70, 180), P(260, 260), P(340, 110), P(140, 60)];
const dart = [P(90, 90), P(320, 150), P(200, 160), P(90, 260)];
const crossed = [P(0, 0), P(600, 400), P(0, 400), P(400, 0)]; // scaled-up asymmetric bow-tie
const crossedSym = [P(80, 80), P(320, 240), P(80, 240), P(320, 80)];
const collinear = [P(40, 150), P(140, 150), P(240, 150), P(340, 150)];
const coincident = [P(120, 120), P(120, 120), P(300, 220), P(90, 260)];
const fixed = [
  ["a square", square, "convex"],
  ["a rectangle", rectangle, "convex"],
  ["a tilted quadrilateral", tilted, "convex"],
  ["a dart (concave)", dart, "concave"],
  ["an asymmetric crossed quadrilateral", crossed, "crossed"],
  ["a symmetric crossed quadrilateral", crossedSym, "crossed"],
  ["four collinear corners", collinear, "degenerate"],
  ["two coincident corners", coincident, "degenerate"],
];

for (const [name, q, kind] of fixed) {
  const [a, b, c, d] = q;
  const g = C.compute(a, b, c, d);
  const ind = independent(a, b, c, d);
  check(`${name}: the core builds a construction`, !!g);
  if (!g) continue;
  check(`${name}: classified as ${kind}`, g.kind === kind, `got ${g.kind}`);
  check(`${name}: EFGH is a parallelogram with sides parallel to and half the diagonals`,
    g.claims.parallelogram && g.claims.sidesParallelToDiagonals && g.claims.sidesHalfTheDiagonals
    && ind.parallelogram && ind.sidesParallelHalf);
  check(`${name}: perimeter(EFGH) = AC + BD`, g.claims.perimeterEqualsDiagonalSum && ind.perimeter);
  check(`${name}: signed area(EFGH) = half signed area(ABCD)`,
    g.claims.signedAreaHalf && ind.signedAreaHalf);
  check(`${name}: the bimedians bisect each other at the corner mean`,
    g.claims.bimediansBisectEachOther && ind.bimedians);
  check(`${name}: BG = GD for the midpoint of BD`, ind.bgEqualsGd);
  if (kind === "convex" || kind === "concave") {
    check(`${name}: ordinary areas halve too`, g.claims.areaHalf === true);
  } else {
    check(`${name}: ordinary-area claim is not made by the core`, g.claims.areaHalf === null);
  }
  /* Core midpoints are the applet's MidPoint values, exactly. */
  const ap = appletDraw(a, b, c, d, false);
  check(`${name}: core midpoints equal the applet's MidPoint values`,
    closePoint(g.E, ap.E, 1e-12) && closePoint(g.F, ap.F, 1e-12)
    && closePoint(g.G, ap.G, 1e-12) && closePoint(g.H, ap.H, 1e-12));
}

{
  const g = C.compute(...square);
  check("square: Varignon area is exactly half (28800 of 57600)",
    close(g.varignonArea, 28800, 1e-9) && close(g.quadArea, 57600, 1e-9));
  const r = C.compute(...rectangle);
  check("rectangle: perimeter(EFGH) = AC + BD (the quadrilateral's diagonals)",
    close(r.varignonPerimeter, r.diagonalSum, 1e-9));
  check("rectangle: EG + FH (Varignon's own diagonals) is NOT that sum",
    !close(r.varignonDiagonalSum, r.diagonalSum, 1e-6)
    && !close(r.varignonDiagonalSum, r.varignonPerimeter, 1e-6),
    `EG+FH=${r.varignonDiagonalSum}, AC+BD=${r.diagonalSum}`);
  const lobes = lobeAreaSum(...crossed);
  const cg = C.compute(...crossed);
  check("asymmetric crossed: lobe areas together are not twice the Varignon area",
    lobes !== null && !close(lobes, 2 * cg.varignonArea, 1e-6 * Math.max(1, lobes)),
    `lobes=${lobes}, 2*Varignon=${2 * cg.varignonArea}`);
  check("asymmetric crossed: signed areas still halve",
    close(cg.varignonSignedArea, cg.quadSignedArea / 2, 1e-9 * Math.max(1, Math.abs(cg.quadSignedArea))));
}

/* ------------------------------- 3. exhaustive: every 4x4-lattice quadrilateral */

{
  const lattice = [];
  for (let x = 0; x <= 3; x++) for (let y = 0; y <= 3; y++) lattice.push(P(x, y));
  let total = 0, kinds = { convex: 0, concave: 0, crossed: 0, degenerate: 0 };
  let failPara = 0, failPerim = 0, failSigned = 0, failBimed = 0, failSides = 0, failArea = 0, failCoreClaim = 0;
  let crossedLobeCounterexamples = 0, crossedSeen = 0;
  for (const a of lattice) for (const b of lattice) for (const c of lattice) for (const d of lattice) {
    total++;
    const g = C.compute(a, b, c, d);
    const ind = independent(a, b, c, d);
    if (!g) { failCoreClaim++; continue; }
    kinds[g.kind]++;
    if (!(ind.parallelogram && g.claims.parallelogram)) failPara++;
    if (!(ind.perimeter && g.claims.perimeterEqualsDiagonalSum)) failPerim++;
    if (!(ind.signedAreaHalf && g.claims.signedAreaHalf)) failSigned++;
    if (!(ind.bimedians && g.claims.bimediansBisectEachOther)) failBimed++;
    if (!(ind.sidesParallelHalf && g.claims.sidesParallelToDiagonals && g.claims.sidesHalfTheDiagonals)) failSides++;
    if ((g.kind === "convex" || g.kind === "concave")
      && !(g.claims.areaHalf === true
        && close(Math.abs(signedAreaPts([ind.E, ind.F, ind.G, ind.H])),
          Math.abs(signedAreaPts([a, b, c, d])) / 2,
          1e-9 * Math.max(1, scaleOf(a, b, c, d))))) failArea++;
    if (g.kind === "crossed") {
      crossedSeen++;
      const lobes = lobeAreaSum(a, b, c, d);
      if (lobes !== null && !close(lobes, 2 * g.varignonArea, 1e-9 * Math.max(1, lobes))) {
        crossedLobeCounterexamples++;
      }
    }
  }
  check(`exhaustive lattice: all ${total} ordered quadrilaterals tried`, total === 65536);
  check("exhaustive lattice: EFGH is a parallelogram in every case", failPara === 0, `${failPara} failures`);
  check("exhaustive lattice: sides are parallel to and half the diagonals in every case",
    failSides === 0, `${failSides} failures`);
  check("exhaustive lattice: perimeter = AC + BD in every case, crossed and concave included",
    failPerim === 0, `${failPerim} failures`);
  check("exhaustive lattice: signed area halves in every case", failSigned === 0, `${failSigned} failures`);
  check("exhaustive lattice: bimedians bisect each other in every case", failBimed === 0, `${failBimed} failures`);
  check("exhaustive lattice: ordinary area halves for every convex and concave quadrilateral",
    failArea === 0, `${failArea} failures`);
  check("exhaustive lattice: convex, concave, crossed and degenerate cases all occur",
    kinds.convex > 0 && kinds.concave > 0 && kinds.crossed > 0 && kinds.degenerate > 0, JSON.stringify(kinds));
  check("exhaustive lattice: some crossed quadrilateral breaks the unsigned area claim",
    crossedSeen > 0 && crossedLobeCounterexamples > 0,
    `${crossedLobeCounterexamples} of ${crossedSeen} crossed cases`);
}

/* ------------------------------------------ 4. random quadrilaterals, scaling */

{
  const rand = rng(7685);
  let tested = 0, failures = 0;
  for (let trial = 0; trial < 3000; trial++) {
    const q = [0, 1, 2, 3].map(() => P(20 + rand() * 360, 20 + rand() * 260));
    const g = C.compute(...q);
    const ind = independent(...q);
    if (!g || !g.claims.parallelogram || !g.claims.perimeterEqualsDiagonalSum
      || !g.claims.signedAreaHalf || !ind.parallelogram || !ind.perimeter || !ind.signedAreaHalf) {
      failures++;
      continue;
    }
    tested++;
    if (g.kind === "convex" || g.kind === "concave") {
      if (g.claims.areaHalf !== true) failures++;
    }
  }
  check(`the claims hold on ${tested} random quadrilaterals`, tested > 2500 && failures === 0);

  const t = (p) => P(2 * p.x + 17, 2 * p.y - 9);
  const moved = tilted.map(t);
  const g0 = C.compute(...tilted);
  const g1 = C.compute(...moved);
  check("scaling by 2 and translating keeps the kind and the ratios",
    g1.kind === g0.kind
    && close(g1.varignonPerimeter, 2 * g0.varignonPerimeter, 1e-9 * g0.varignonPerimeter)
    && close(g1.varignonArea, 4 * g0.varignonArea, 1e-9 * Math.max(1, g0.varignonArea))
    && closePoint(g1.O, t(g0.O), 1e-9));
}

/* Tetrahedron claim from the companion page (independent, in 3D). */
{
  const rand = rng(1731);
  const mid3 = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  let tested = 0, failures = 0;
  for (let trial = 0; trial < 500; trial++) {
    const V = [0, 1, 2, 3].map(() => [rand() * 100, rand() * 100, rand() * 100]);
    const centroid = [0, 1, 2].map((k) => (V[0][k] + V[1][k] + V[2][k] + V[3][k]) / 4);
    const segs = [
      [mid3(V[0], V[1]), mid3(V[2], V[3])],
      [mid3(V[0], V[2]), mid3(V[1], V[3])],
      [mid3(V[0], V[3]), mid3(V[1], V[2])],
    ];
    let ok = true;
    for (const [p, q] of segs) {
      const m = mid3(p, q);
      for (let k = 0; k < 3; k++) if (Math.abs(m[k] - centroid[k]) > 1e-9 * 100) ok = false;
    }
    if (!ok) failures++;
    tested++;
  }
  check(`tetrahedron: opposite-edge midpoint lines meet at and are bisected by the centroid (${tested} random tetrahedra)`,
    failures === 0);
}

/* --------------------- 5. the same points and lines as the applet's Draw() */

{
  const rand = rng(1994);
  let compared = 0, mismatches = 0;
  const compare = (label, q, diagonals) => {
    const [a, b, c, d] = q;
    const g = C.compute(a, b, c, d);
    const ap = appletDraw(a, b, c, d, diagonals);
    if (!g) return;
    const tol = 1e-9 * scaleOf(a, b, c, d);
    for (const k of ["E", "F", "G", "H"]) {
      if (!closePoint(g[k], ap[k], tol)) mismatches++;
    }
    const coreLines = {
      EF: [g.E, g.F], FG: [g.F, g.G], GH: [g.G, g.H], HE: [g.H, g.E],
      AC: [g.A, g.C], BD: [g.B, g.D],
    };
    for (const [name, p, qq] of ap.lines) {
      const cl = coreLines[name];
      if (!cl || !closePoint(cl[0], p, tol) || !closePoint(cl[1], qq, tol)) mismatches++;
    }
    compared++;
  };
  for (const [name, q] of fixed) compare(name, q, false);
  compare("applet start with diagonals", appletStart(), true);
  for (let trial = 0; trial < 1200; trial++) {
    const q = [0, 1, 2, 3].map(() => P(25 + rand() * 350, 25 + rand() * 250));
    compare(`random ${trial}`, q, trial % 2 === 0);
  }
  check(`core and the applet's Draw agree on ${compared} quadrilaterals`, compared > 1000 && mismatches === 0);
}

/* ------------------------------------------------------- 6. degenerate input */

{
  check("a non-finite corner gives no construction",
    C.compute(P(NaN, 10), P(50, 10), P(90, 20), P(40, 80)) === null);
  check("a missing corner gives no construction",
    C.compute(null, P(50, 10), P(90, 20), P(40, 80)) === null);
  check("a degenerate position still has no result", C.result(C.start()) === null);
  check("describe works without a geometry", typeof C.describe({}) === "string");
  check("describe flags a crossed figure",
    /crossed/.test(C.describe({ A: crossed[0], B: crossed[1], C: crossed[2], D: crossed[3], options: {} })));
  equal("the core exposes no DOM global of its own", typeof C.document, "undefined");
}

done("varignon");
