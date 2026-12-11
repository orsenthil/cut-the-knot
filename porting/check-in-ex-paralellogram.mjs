#!/usr/bin/env node
"use strict";

/*
 * Logic test for in-ex-paralellogram/in-ex-paralellogram-core.js.
 *
 *   node porting/check-in-ex-paralellogram.mjs
 *
 * Checked: the starting triangle against InExParalellogramCanvas.init(); the
 * two-unit rule and the parallel-line quirk; every claim on the cut-the-knot
 * page (H-I-V-N is a parallelogram; O is the midpoint of IV; HN = 2 IO; S is
 * the midpoint of IN, HV and OU; G trisects OH and IN; G is the centroid of
 * IOU; U is the midpoint of HN; F is the midpoint of OH) on fixed
 * acute/right/obtuse/thin triangles, on every triangle of a 5x5 lattice, and
 * on over a thousand random ones. A second, literal transcription of the
 * applet's own GeoSDoub geometry (half-angle rays intersected, foot of a
 * perpendicular with its early return, lines intersected with the NaN quirk,
 * plain averages) is compared with the core over the same triangles. The
 * named points are also checked against independent formulas: the Nagel
 * point from its barycentrics (s-a : s-b : s-c), the Bevan point as the
 * reflection of I in O, and the orthocenter as A+B+C-2O.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("in-ex-paralellogram/in-ex-paralellogram-core.js", "InExParalellogramCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => Boolean(p && q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const tri = (A, B, Cc) => ({ A: { ...A }, B: { ...B }, C: { ...Cc } });

/* ------------------------------------------------ the applet's own methods */

/* GeoSDoub.SqDist / Dist / ComputeAngle: the angle at the first argument. */
function apSq(P, Q) {
  return (P.x - Q.x) ** 2 + (P.y - Q.y) ** 2;
}
function apDist(P, Q) {
  return Math.sqrt(apSq(P, Q));
}
function apAngle(P, Q, R) {
  const cos = (apSq(P, Q) + apSq(P, R) - apSq(Q, R)) / (2 * apDist(P, Q) * apDist(P, R));
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

/* GeoSDoub.FindOrientation: +1 for a positive cross product, else -1. */
function apOrientation(A, B, D) {
  const s = D.x * (A.y - B.y) + D.y * (B.x - A.x) + A.x * B.y - B.x * A.y;
  return s > 0 ? 1 : -1;
}

/* GeoSDoub.Rotate: turn Q about P by angle, using the applet's sign. */
function apRotate(P, Q, angle, orientation) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: P.x + cs * (Q.x - P.x) - orientation * sn * (Q.y - P.y),
    y: P.y + orientation * sn * (Q.x - P.x) + cs * (Q.y - P.y),
  };
}

/* GeoSDoub.Intersect(P1,P2,P3,P4) in ax+by+c=0 form; |det| < 1 is NaN. */
function apIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - b2 * c1) / det,
    y: (c1 * a2 - c2 * a1) / det,
  };
}

/* GeoSDoub.FindIncenter(A,B,C): intersect the two half-angle rays at A and B. */
function apIncenter(A, B, Cc) {
  const halfA = apAngle(A, B, Cc) / 2;
  const halfB = apAngle(B, Cc, A) / 2;
  const orient = apOrientation(A, B, Cc);
  return apIntersect(A, apRotate(A, B, halfA, orient), B, apRotate(B, Cc, halfB, orient));
}

/* GeoSDoub.FindExcenter(A,B,C): the excentre opposite A, with opposite signs. */
function apExcenter(A, B, Cc) {
  const halfB = (Math.PI - apAngle(B, A, Cc)) / 2;
  const halfC = (Math.PI - apAngle(Cc, A, B)) / 2;
  const orient = apOrientation(B, A, Cc);
  return apIntersect(B, apRotate(B, Cc, halfB, orient), Cc, apRotate(Cc, B, halfC, -orient));
}

/* GeoSDoub.FindCircumcenter: intersect two perpendicular bisectors. */
function apCircumcenter(P, Q, R) {
  const m1 = { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 };
  const m2 = { x: (Q.x + R.x) / 2, y: (Q.y + R.y) / 2 };
  const v1 = { x: m1.x + (Q.y - P.y), y: m1.y - (Q.x - P.x) };
  const v2 = { x: m2.x + (R.y - Q.y), y: m2.y - (R.x - Q.x) };
  return apIntersect(m1, v1, m2, v2);
}

/* GeoSDoub.NearestPoint(P,A,B), with the sqrt(0.1) early return. */
function apNearest(P, A, B) {
  const dx = B.x - A.x, dy = B.y - A.y;
  if (apSq(P, A) < 0.1) return { x: P.x, y: P.y };
  const t = (dx * (P.x - A.x) + dy * (P.y - A.y)) / (dx * dx + dy * dy);
  return { x: A.x + dx * t, y: A.y + dy * t };
}

/* InExParalellogramCanvas.GetInTouchFrom: radius is a mean distance. */
function apTouch(D, s) {
  return {
    center: { x: D.x, y: D.y },
    radius: (
      apDist(D, apNearest(D, s.B, s.C)) +
      apDist(D, apNearest(D, s.C, s.A)) +
      apDist(D, apNearest(D, s.A, s.B))
    ) / 3,
  };
}
const apMid = (P, Q) => ({ x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 });
const apBary = (P, Q, R) => ({ x: (P.x + Q.x + R.x) / 3, y: (P.y + Q.y + R.y) / 3 });

/* One run of InExParalellogramCanvas.Compute(), in the applet's own order. */
function apDiagram(s) {
  const I = apIncenter(s.A, s.B, s.C);
  const Ia = apExcenter(s.A, s.B, s.C);
  const Ib = apExcenter(s.B, s.C, s.A);
  const Ic = apExcenter(s.C, s.A, s.B);
  const Ap = apNearest(I, s.B, s.C), Bp = apNearest(I, s.C, s.A), Cp = apNearest(I, s.A, s.B);
  const Aq = apNearest(Ia, s.B, s.C), Bq = apNearest(Ib, s.C, s.A), Cq = apNearest(Ic, s.A, s.B);
  const circles = { in: apTouch(I, s), a: apTouch(Ia, s), b: apTouch(Ib, s), c: apTouch(Ic, s) };
  const Ha = apNearest(s.A, s.B, s.C), Hb = apNearest(s.B, s.C, s.A), Hc = apNearest(s.C, s.A, s.B);
  const H = apBary(
    apIntersect(s.A, Ha, s.B, Hb),
    apIntersect(s.B, Hb, s.C, Hc),
    apIntersect(s.C, Hc, s.A, Ha),
  );
  const G = apBary(s.A, s.B, s.C);
  const N = apBary(
    apIntersect(s.A, Aq, s.B, Bq),
    apIntersect(s.B, Bq, s.C, Cq),
    apIntersect(s.C, Cq, s.A, Aq),
  );
  const V = apBary(
    apIntersect(Ia, Aq, Ib, Bq),
    apIntersect(Ib, Bq, Ic, Cq),
    apIntersect(Ic, Cq, Ia, Aq),
  );
  const O = apCircumcenter(s.A, s.B, s.C);
  return {
    I, Ia, Ib, Ic, Ap, Bp, Cp, Aq, Bq, Cq, circles, Ha, Hb, Hc, H, G, N, V, O,
    U: apMid(N, H), F: apMid(O, H), S: apMid(N, I),
  };
}

/* Compare the core with the transcription, one check per group of points. */
function compare(s, label) {
  const m = C.measurements(s);
  const a = apDiagram(s);
  const tol = C.tolerance(s, m) * 2;
  const detail = (name, x, y) => `${name}: applet ${JSON.stringify(x)}, core ${JSON.stringify(y)}`;
  check(`${label}: I matches GeoSDoub.FindIncenter`, closePoint(a.I, m.I, tol), detail("I", a.I, m.I));
  check(`${label}: excentres match GeoSDoub.FindExcenter`,
    closePoint(a.Ia, m.ex.Ia, tol) && closePoint(a.Ib, m.ex.Ib, tol) && closePoint(a.Ic, m.ex.Ic, tol),
    detail("Ia", a.Ia, m.ex.Ia));
  check(`${label}: feet match GeoSDoub.NearestPoint`,
    closePoint(a.Ap, m.feet.Ap, tol) && closePoint(a.Bp, m.feet.Bp, tol) && closePoint(a.Cp, m.feet.Cp, tol),
    detail("Ap", a.Ap, m.feet.Ap));
  check(`${label}: excircle touchpoints match GeoSDoub.NearestPoint`,
    closePoint(a.Aq, m.touch.Aq, tol) && closePoint(a.Bq, m.touch.Bq, tol) && closePoint(a.Cq, m.touch.Cq, tol),
    detail("Aq", a.Aq, m.touch.Aq));
  check(`${label}: circle radii match GetInTouchFrom`,
    close(a.circles.in.radius, m.circles.in.radius, tol) &&
    close(a.circles.a.radius, m.circles.a.radius, tol) &&
    close(a.circles.b.radius, m.circles.b.radius, tol) &&
    close(a.circles.c.radius, m.circles.c.radius, tol),
    detail("r", a.circles.in.radius, m.circles.in.radius));
  check(`${label}: H matches the averaged altitude crossings`, closePoint(a.H, m.H, tol), detail("H", a.H, m.H));
  check(`${label}: N matches the averaged Nagel cevian crossings`, closePoint(a.N, m.N, tol), detail("N", a.N, m.N));
  check(`${label}: V matches the averaged Bevan crossings`, closePoint(a.V, m.V, tol), detail("V", a.V, m.V));
  check(`${label}: O matches GeoSDoub.FindCircumcenter`, closePoint(a.O, m.O, tol), detail("O", a.O, m.O));
  check(`${label}: G, U, F and S match the applet's midpoints`,
    closePoint(a.G, m.G, tol) && closePoint(a.U, m.U, tol) &&
    closePoint(a.F, m.F, tol) && closePoint(a.S, m.S, tol),
    detail("S", a.S, m.S));
}

/* Independent formulas for the named points, not the applet's construction. */
function independent(s, label) {
  const m = C.measurements(s);
  const tol = C.tolerance(s, m) * 2;
  const { a, b, c } = C.sides(s);
  const semi = (a + b + c) / 2;
  const nagel = {
    x: ((semi - a) * s.A.x + (semi - b) * s.B.x + (semi - c) * s.C.x) / semi,
    y: ((semi - a) * s.A.y + (semi - b) * s.B.y + (semi - c) * s.C.y) / semi,
  };
  check(`${label}: N matches its barycentrics (s-a : s-b : s-c)`, closePoint(nagel, m.N, tol), `N ${JSON.stringify(m.N)} vs ${JSON.stringify(nagel)}`);
  const bevan = { x: 2 * m.O.x - m.I.x, y: 2 * m.O.y - m.I.y };
  check(`${label}: V is I reflected in O`, closePoint(bevan, m.V, tol), `V ${JSON.stringify(m.V)} vs ${JSON.stringify(bevan)}`);
  const ortho = { x: s.A.x + s.B.x + s.C.x - 2 * m.O.x, y: s.A.y + s.B.y + s.C.y - 2 * m.O.y };
  check(`${label}: H matches A+B+C-2O`, closePoint(ortho, m.H, tol), `H ${JSON.stringify(m.H)} vs ${JSON.stringify(ortho)}`);

  const sideDist = (p) => [
    dist(p, C.nearestPoint(p, s.B, s.C)),
    dist(p, C.nearestPoint(p, s.C, s.A)),
    dist(p, C.nearestPoint(p, s.A, s.B)),
  ];
  const dI = sideDist(m.I);
  check(`${label}: I is equally far from the three sides`, Math.abs(dI[0] - dI[1]) < 1e-6 && Math.abs(dI[1] - dI[2]) < 1e-6, JSON.stringify(dI));
  const dA = sideDist(m.ex.Ia);
  check(`${label}: Ia is equally far from the three sides`, Math.abs(dA[0] - dA[1]) < 1e-6 && Math.abs(dA[1] - dA[2]) < 1e-6, JSON.stringify(dA));
}

/* ---------------------------------------------- 1. the start and the rules */

{
  const s = C.start();
  equal("start A matches Canvas.init for a 400x300 canvas", s.A, { x: 160, y: 200 });
  equal("start B matches Canvas.init for a 400x300 canvas", s.B, { x: 280, y: 200 });
  equal("start C matches Canvas.init for a 400x300 canvas", s.C, { x: 180, y: 150 });
  equal("start honours another canvas size", C.start({ width: 500, height: 400 }).B, { x: 350, y: 800 / 3 });
  check("start honours explicit points", closePoint(C.start({ points: s }).C, s.C, 0));
  check("an illustration cannot be won or lost", C.result(s) === null);
  check("the starting triangle is not degenerate", !C.isDegenerate(s));
  check("the three corners are the only moves", JSON.stringify(C.legalMoves(s)) === JSON.stringify(["A", "B", "C"]));
  check("a move returns a new triangle", (() => {
    const next = C.move(s, { name: "A", point: { x: 10, y: 20 } });
    return s.A.x === 160 && next.A.x === 10 && next.B.x === s.B.x;
  })());
  check("an unknown corner is refused", C.move(s, { name: "Z", point: { x: 1, y: 2 } }) === null);
  check("a missing move is refused", C.move(s, null) === null);
  check("a fresh diagram has finite measurements", C.finitePoint(C.measurements(s).V));
  const appletStart = apDiagram(s);
  const tol = C.tolerance(s, C.measurements(s)) * 2;
  check("the start diagram matches the applet transcription",
    closePoint(appletStart.I, C.measurements(s).I, tol) &&
    closePoint(appletStart.N, C.measurements(s).N, tol) &&
    closePoint(appletStart.V, C.measurements(s).V, tol));
}

/* ------------------------- 2. fixed triangles, including obtuse and thin ones */

const fixed = [
  ["equilateral", tri({ x: 200, y: 40 }, { x: 60, y: 280 }, { x: 340, y: 280 })],
  ["right", tri({ x: 60, y: 250 }, { x: 60, y: 40 }, { x: 320, y: 250 })],
  ["obtuse at A", tri({ x: 60, y: 150 }, { x: 340, y: 90 }, { x: 300, y: 240 })],
  ["obtuse at B", tri({ x: 180, y: 40 }, { x: 40, y: 260 }, { x: 360, y: 250 })],
  ["obtuse at C", tri({ x: 40, y: 40 }, { x: 360, y: 60 }, { x: 190, y: 250 })],
  ["very flat", tri({ x: 40, y: 150 }, { x: 360, y: 160 }, { x: 200, y: 175 })],
  ["thin but not flat", tri({ x: 40, y: 60 }, { x: 60, y: 280 }, { x: 380, y: 180 })],
  ["the applet's own start", C.start()],
];

for (const [name, s] of fixed) {
  const cl = C.claims(s);
  check(`${name}: H-I-V-N is a parallelogram`, cl.parallelogram);
  check(`${name}: O is the midpoint of IV`, cl.bevanMidpoint);
  check(`${name}: HN = 2 IO`, cl.ioHalf);
  check(`${name}: S is the midpoint of IN, HV and OU`, cl.spieker);
  check(`${name}: G trisects OH and IN`, cl.eulerTrisect);
  check(`${name}: G is the centroid of IOU`, cl.centroidIOU);
  check(`${name}: U is the midpoint of HN`, cl.fuhrmann);
  check(`${name}: F is the midpoint of OH`, cl.ninePoint);
  check(`${name}: every page claim holds at once`, Object.values(cl).every(Boolean));
  compare(s, name);
  independent(s, name);
}

/* ----------- 3. every triangle of a lattice, then over a thousand random ones */

function sweep(triangles, label, minArea) {
  let tested = 0;
  let skipped = 0;
  let allClaims = true;
  let allApplet = true;
  let allIndependent = true;
  let bad = "";
  for (const s of triangles) {
    if (C.isDegenerate(s) || C.doubleArea(s) < minArea) continue;
    const m = C.measurements(s);
    // The applet's Intersect gives NaN for nearly parallel lines; such a
    // triangle has no usable diagram, and the applet would draw nothing.
    if (m.degenerate) { skipped++; continue; }
    tested++;
    const cl = C.claims(s);
    if (!Object.values(cl).every(Boolean)) {
      allClaims = false;
      if (!bad) bad = `${label} ${JSON.stringify(s)}: ${JSON.stringify(cl)}`;
    }
    const a = apDiagram(s);
    const tol = C.tolerance(s, m) * 2;
    if (!closePoint(a.I, m.I, tol) || !closePoint(a.Ia, m.ex.Ia, tol) ||
        !closePoint(a.Ib, m.ex.Ib, tol) || !closePoint(a.Ic, m.ex.Ic, tol) ||
        !closePoint(a.H, m.H, tol) || !closePoint(a.N, m.N, tol) ||
        !closePoint(a.V, m.V, tol) || !closePoint(a.O, m.O, tol) ||
        !closePoint(a.U, m.U, tol) || !closePoint(a.S, m.S, tol)) {
      allApplet = false;
      if (!bad) bad = `${label} ${JSON.stringify(s)}: core differs from the applet transcription`;
    }
    const semi = (m.sides.a + m.sides.b + m.sides.c) / 2;
    const nagel = {
      x: ((semi - m.sides.a) * s.A.x + (semi - m.sides.b) * s.B.x + (semi - m.sides.c) * s.C.x) / semi,
      y: ((semi - m.sides.a) * s.A.y + (semi - m.sides.b) * s.B.y + (semi - m.sides.c) * s.C.y) / semi,
    };
    if (!closePoint(nagel, m.N, tol) || !closePoint({ x: 2 * m.O.x - m.I.x, y: 2 * m.O.y - m.I.y }, m.V, tol)) {
      allIndependent = false;
      if (!bad) bad = `${label} ${JSON.stringify(s)}: independent Nagel/Bevan formula differs`;
    }
  }
  check(`${label}: all page claims hold on ${tested} triangles (${skipped} skipped as the applet's Intersect gives NaN)`, tested > 0 && allClaims, bad);
  check(`${label}: the applet transcription agrees on ${tested} triangles`, tested > 0 && allApplet, bad);
  check(`${label}: Nagel and Bevan match independent formulas on ${tested} triangles`, tested > 0 && allIndependent, bad);
  return tested;
}

{
  const xs = [25, 115, 200, 285, 375];
  const ys = [25, 90, 150, 210, 275];
  const pts = [];
  for (const x of xs) for (const y of ys) pts.push({ x, y });
  const triangles = [];
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++)
      for (let k = j + 1; k < pts.length; k++)
        triangles.push(tri(pts[i], pts[j], pts[k]));
  const tested = sweep(triangles, "5x5 lattice", 100);
  check(`the lattice sweep really covered most of the 2300 triples (${tested})`, tested > 1800);
}

{
  const rand = rng(7755);
  const triangles = [];
  for (let trial = 0; trial < 1200; trial++) {
    triangles.push(tri(
      { x: 15 + rand() * 370, y: 15 + rand() * 270 },
      { x: 15 + rand() * 370, y: 15 + rand() * 270 },
      { x: 15 + rand() * 370, y: 15 + rand() * 270 },
    ));
  }
  const tested = sweep(triangles, "random", 100);
  check(`the random sweep really covered most of 1200 triangles (${tested})`, tested > 1000);
}

/* --------------------------------------------- 4. degenerate input is safe */

{
  const flat = tri({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 });
  check("collinear points are degenerate", C.isDegenerate(flat));
  check("no claim passes for collinear points", !Object.values(C.claims(flat)).some(Boolean));
  check("duplicate points are degenerate", C.isDegenerate(tri({ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 100, y: 100 })));
  check("the applet's two-unit side limit is respected", C.isDegenerate(tri({ x: 0, y: 0 }, { x: 1.5, y: 0 }, { x: 0, y: 100 })));
  check("a degenerate diagram has no incenter", C.measurements(flat).I === undefined);
  check("a degenerate diagram draws nothing extra", C.measurements(flat).H === undefined);
  check("the parallel-line quirk returns NaN", !C.finitePoint(C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 })));
  check("a long thin triangle is still computed", C.finitePoint(C.measurements(tri({ x: 0, y: 0 }, { x: 400, y: 1 }, { x: 200, y: 2 })).O));
}

done("in-ex-paralellogram");
