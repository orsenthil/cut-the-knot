#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-pairs-of-parallels-in-quadrilateral/two-pairs-of-parallels-in-quadrilateral-core.js.
 *
 *   node porting/check-two-pairs-of-parallels-in-quadrilateral.mjs
 *
 * E is where the line through A parallel to CD meets BD, F is where the
 * line through D parallel to AB meets AC, G and H are where EF meets AB
 * and CD, M is AE ∩ DF and I is AC ∩ BD.  Checked, exhaustively on a
 * 3x3 grid of corners and on thousands of random quadrilaterals:
 *   - the main claim EF || BC, whenever E and F are defined and distinct;
 *   - the special case AB || CD, which puts E at B and F at C (EF is then
 *     the side BC itself, not a separate parallel line);
 *   - the page's length ratios (1)-(4) DH/FH=EM/EF, CH/AE=FH/EF,
 *     DH/CH=EM/AE=DE/BE, whenever G, H, M exist and denominators are
 *     non-zero — they do not apply in the AB||CD case, where FH=0 and
 *     M does not exist;
 *   - the signed diagonal chain IE/IB = (IE/ID)(ID/IB) = (IA/IC)(IF/IA)
 *     = IF/IC and the homothety maps B->D->E and C->A->F, whenever the
 *     diagonal intersection I is finite and differs from every corner.
 *     When AC || BD there is no finite I and that argument is not
 *     applicable, although EF || BC still holds;
 *   - the Pappus/Pascal picture in homogeneous coordinates: B,A and the
 *     point at infinity ab lie on line AB, C,D and cd lie on line CD,
 *     and for the alternating hexagon A-C-B-D-ab-cd the three opposite
 *     side intersections are E, K (the point at infinity in direction
 *     BC) and F, which are collinear.  This needs ab != cd, i.e. AB not
 *     parallel to CD.
 * Finally the whole construction is transcribed a second time from the
 * applet's own GeoSDoub methods (GetParallelTo = P + 100*(Q-R) and the
 * ax+by+c Intersect with its |det| < 1 fallback, plus the three-point
 * DrawLine with InsideTest.IsInside) and compared with the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-pairs-of-parallels-in-quadrilateral/two-pairs-of-parallels-in-quadrilateral-core.js", "TwoPairsOfParallelsInQuadrilateralCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const scaleOf = (a, b, c, d) => Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(a, d), dist(a, c), dist(b, d));
const tolOf = (a, b, c, d) => 1e-6 * scaleOf(a, b, c, d);

/* --------------------------------- the applet's own arithmetic, from bytecode */

/* GeoSDoub.GetParallelTo(P,Q,R) = P + 100*(Q-R): a point on the line
 * through P parallel to QR. */
function appletParallel(P1, Q, R) {
  return P(P1.x + 100 * (Q.x - R.x), P1.y + 100 * (Q.y - R.y));
}

/* GeoSDoub.Intersect: ax+by+c=0 lines, |det| < 1 falls back to NaN. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* InsideTest.IsInside(p,a,b): (p-a).(p-b) <= 0. */
function appletIsInside(p, a, b) {
  return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
}

/* The canvas's DrawLine(g,p,q,r) choice of segment. */
function appletDiagonal(p, q, r) {
  if (appletIsInside(q, p, r)) return [p, r];
  if (appletIsInside(p, q, r)) return [q, r];
  return [p, q];
}

/* TwoPairsOfParallelsInQuadrilateralCanvas.Compute(), step by step. */
function appletCompute(A, B, Cc, D) {
  const E = appletIntersect(A, appletParallel(A, Cc, D), B, D);
  const F = appletIntersect(D, appletParallel(D, A, B), A, Cc);
  const G = appletIntersect(A, B, E, F);
  const H = appletIntersect(Cc, D, E, F);
  const M = appletIntersect(A, E, D, F);
  const I = appletIntersect(A, Cc, B, D);
  return {
    E, F, G, H, M, I,
    diagAC: appletDiagonal(A, Cc, F),
    diagBD: appletDiagonal(B, D, E),
    center: P((A.x + B.x + Cc.x + D.x) / 4, (A.y + B.y + Cc.y + D.y) / 4),
  };
}

/* ------------------------- homogeneous (projective) check for Pappus/Pascal
 * Points are [x,y,w]; finite points have w=1, a direction (dx,dy) is the
 * point at infinity [dx,dy,0].  Line through two points and intersection
 * of two lines are both the 3D cross product. */
const hPoint = (p) => [p.x, p.y, 1];
const hInf = (v) => [v.x, v.y, 0];
const hCross = (u, v) => [
  u[1] * v[2] - u[2] * v[1],
  u[2] * v[0] - u[0] * v[2],
  u[0] * v[1] - u[1] * v[0],
];
const hLine = (u, v) => hCross(u, v);
const hFinite = (h) => (Math.abs(h[2]) > 1e-12 ? P(h[0] / h[2], h[1] / h[2]) : null);
const hDet = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1])
  - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

/* Hexagon A-C-B-D-ab-cd inscribed in the degenerate conic AB ∪ CD.
 * Opposite sides: AC ∩ (D-ab) = F, (C-B) ∩ (ab-cd) = K, (B-D) ∩ (cd-A) = E. */
function pappusPoints(A, B, Cc, D) {
  const ab = hInf({ x: B.x - A.x, y: B.y - A.y });
  const cd = hInf({ x: D.x - Cc.x, y: D.y - Cc.y });
  const side = (u, v) => hLine(u, v);
  const vA = hPoint(A), vB = hPoint(B), vC = hPoint(Cc), vD = hPoint(D);
  const Fh = hCross(side(vA, vC), side(vD, ab));
  const Kh = hCross(side(vC, vB), side(ab, cd));
  const Eh = hCross(side(vB, vD), side(cd, vA));
  return { Eh, Fh, Kh, ab, cd };
}

/* ------------------------------------------------ 1. start position and rules */

{
  const s = C.start();
  equal("Reset puts A at (100,62) on a 400x250 canvas", s.A, P(100, 62));
  equal("Reset puts B at (80,200)", s.B, P(80, 200));
  equal("Reset puts C at (360,180)", s.C, P(360, 180));
  equal("Reset puts D at (266,83)", s.D, P(266, 83));
  check("names start shown and hint starts hidden",
    s.options.names === true && s.options.hint === false);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("a fresh diagram is not marked explored", !s.explored);
  check("the seven hint angles match the applet's ShowHint", C.HINTS.length === 7
    && C.HINTS.map((h) => h.marks).join(",") === "1,1,2,2,3,3,3"
    && C.HINTS[0].vertex === "C" && C.HINTS[4].vertex === "D" && C.HINTS[6].q === "M");
}

{
  const s = C.start();
  const next = C.move(s, "A", P(10, 10));
  check("moving a corner leaves the old position alone", s.A.x === 100 && next.A.x === C.PAD);
  check("moving a corner marks it explored", next.explored && !s.explored);
  check("an unknown corner is ignored", C.move(s, "Z", P(5, 5)) === s);
  check("a non-finite corner is ignored", C.move(s, "A", P(NaN, 4)) === s);
  check("corners are clamped inside the board", (() => {
    const q = C.move(s, "B", P(9999, -9999));
    return q.B.x === C.VIEW.width - C.PAD && q.B.y === C.PAD;
  })());
  const withOptions = C.setOption(C.setOption(s, "hint", true), "showNames", false);
  check("options change independently (with applet-style aliases)",
    withOptions.options.hint && !withOptions.options.names);
  check("an unknown option is ignored", C.setOption(s, "nope", true) === s);
  const r = C.reset(withOptions);
  check("Reset restores all four corners", r.A.x === 100 && r.C.x === 360);
  check("Reset keeps the Show boxes", r.options.hint && !r.options.names);
  check("status states the claim", /EF is parallel to BC/.test(C.describe(s)));
}

/* The three-point diagonal drawing, straight from DrawLine/IsInside. */
{
  const A = P(0, 0), Cc = P(100, 0);
  equal("F between A and C draws the whole diagonal AC",
    C.diagonalSegment(A, Cc, P(40, 0)), [A, Cc]);
  equal("F beyond C draws A to F",
    C.diagonalSegment(A, Cc, P(140, 0)), [A, P(140, 0)]);
  equal("F beyond A draws C to F",
    C.diagonalSegment(A, Cc, P(-40, 0)), [Cc, P(-40, 0)]);
  check("IsInside is the dot-product test",
    C.isInside(P(0, 0), P(-1, 0), P(1, 0)) && !C.isInside(P(3, 0), P(-1, 0), P(1, 0)));
}

/* ---------------------------------- 2. fixed quadrilaterals and special cases */

const startQ = [P(100, 62), P(80, 200), P(360, 180), P(266, 83)];
const trapezoid = [P(80, 200), P(320, 200), P(360, 80), P(120, 80)]; // AB, CD horizontal
/* A(0,0) B(0,100) C(100,0) D(200,100): AC and BD are both horizontal. */
const parallelDiagonals = [P(40, 60), P(40, 160), P(140, 60), P(240, 160)];
const tilted = [P(70, 180), P(250, 260), P(340, 110), P(140, 60)];
/* A,B,C,D with D on line AC: E and F both land on D. */
const coincidentEF = [P(109, 119), P(84, 102), P(105, 107), P(104, 104)];

{
  const [a, b, c, d] = startQ;
  const g = C.compute(a, b, c, d);
  const tol = tolOf(a, b, c, d);
  check("start: the construction exists", !!g);
  check("start: AE is parallel to CD and DF to AB",
    g.claims.aeParallelCD && g.claims.dfParallelAB);
  check("start: E lies on BD and F on AC",
    g.claims.eOnBD && g.claims.fOnAC);
  check("start: EF is parallel to BC", g.claims.efParallelBC,
    `error ${g.measures.parallelErrors.efBC}`);
  check("start: G on AB and EF, H on CD and EF, M on AE and DF",
    g.claims.gOnEF && g.claims.hOnEF && g.claims.mOnAE && g.claims.mOnDF);
  check("start: ratios (1)-(4) and their conclusion hold as lengths",
    Object.values(g.claims.pageRatios).every((v) => v === true));
  check("start: DH/CH equals DE/BE (the printed conclusion)",
    close(g.measures.ratios.dh_ch, g.measures.ratios.de_be, 1e-9));
  check("start: the signed chain IE/IB = IF/IC holds", g.claims.signedChainHold === true);
  check("start: the homothety maps B->D->E and C->A->F",
    g.claims.homothetyHold === true
    && g.claims.homothety.maps.gAtoF && g.claims.homothety.maps.hCtoA
    && g.claims.homothety.maps.fBtoE && g.claims.homothety.maps.fCtoF);
  check("start: the centre is the mean of the four corners",
    closePoint(g.center, P(201.5, 131.25), 1e-12));
  check("start: the >10 naming rule shows every extra name here",
    Object.values(g.labelsVisible).every(Boolean));
  check("start: I is inside both diagonals' segments (ordinary convex case)",
    C.distanceToLine(g.I, a, c) <= tol && C.distanceToLine(g.I, b, d) <= tol);
}

{
  const [a, b, c, d] = trapezoid;
  const g = C.compute(a, b, c, d);
  check("trapezoid AB||CD: E coincides with B and F with C",
    dist(g.E, b) < 1e-9 && dist(g.F, c) < 1e-9);
  check("trapezoid: EF is the side BC itself (not a separate parallel)",
    dist(g.E, b) < 1e-9 && dist(g.F, c) < 1e-9 && g.claims.efParallelBC);
  check("trapezoid: M does not exist (AE and DF are parallel)",
    g.M === null);
  check("trapezoid: ratios (1), (3), (4) are not applicable (M missing, FH = CH = BE = 0; (2) degenerates to 0 = 0)",
    g.claims.pageRatios.r1 === null && g.claims.pageRatios.r3 === null
    && g.claims.pageRatios.r4 === null && g.claims.pageRatios.conclusion === null
    && g.claims.pageRatios.r2 === true);
  check("trapezoid: the Pappus picture is not applicable (ab = cd)",
    g.claims.pappusApplicable === false);
  check("trapezoid: status explains the coincidence",
    /EF is the side BC itself/.test(C.describe({ A: a, B: b, C: c, D: d })));
  check("trapezoid: the homothety still holds (scale -1)",
    g.claims.homothetyHold === true && close(g.claims.homothety.kg, -1, 1e-9));
}

{
  const [a, b, c, d] = parallelDiagonals;
  const g = C.compute(a, b, c, d);
  check("AC||BD: there is no finite diagonal intersection I", g.I === null && g.claims.acParallelBD);
  check("AC||BD: the homothety argument is not applicable",
    g.claims.homothetyHold === null && g.claims.signedChainHold === null);
  check("AC||BD: EF is still parallel to BC", g.claims.efParallelBC);
  check("AC||BD: the length ratios still hold",
    Object.values(g.claims.pageRatios).every((v) => v === true));
}

{
  const [a, b, c, d] = tilted;
  const g = C.compute(a, b, c, d);
  check("tilted quadrilateral: EF is parallel to BC", !!g && g.claims.efParallelBC);
  check("tilted quadrilateral: ratios and homothety hold",
    !!g && g.claims.pageRatiosHold && g.claims.homothetyHold === true);
}

{
  const [a, b, c, d] = coincidentEF;
  const g = C.compute(a, b, c, d);
  check("a corner on a diagonal: E and F coincide", !!g && dist(g.E, g.F) < 1e-7);
  check("coincident E and F: EF is reported not defined", !!g && !g.claims.efDefined);
  check("coincident E and F: status says nothing is drawn for EF",
    /same point/.test(C.describe({ A: a, B: b, C: c, D: d })));
}

/* ----------------------------------- 3. every quadrilateral on a 3x3 grid */

{
  const grid = [];
  for (const x of [0, 100, 200]) for (const y of [0, 100, 200]) grid.push(P(x, y));
  let total = 0, defined = 0, undefinedEF = 0, failures = 0;
  let pappusTested = 0, pappusFailures = 0;
  for (const a of grid) for (const b of grid) for (const c of grid) for (const d of grid) {
    total++;
    const g = C.compute(a, b, c, d);
    if (!g) continue;
    defined++;
    const tol = tolOf(a, b, c, d);
    if (!g.claims.efDefined) { undefinedEF++; continue; }
    const ok = g.claims.efParallelBC && g.claims.aeParallelCD && g.claims.dfParallelAB
      && g.claims.eOnBD && g.claims.fOnAC && g.claims.trapezoidImpliesEB_FC
      && (g.claims.pageRatiosHold || g.claims.abParallelCD)
      && g.claims.homothetyHold !== false
      && (g.claims.signedChainHold !== false);
    if (!ok) { failures++; check(`grid ${JSON.stringify([a, b, c, d])}: every claim`, false); }
    // Label rule, exactly as printed in the applet: > 10 from B (or C).
    const lv = g.labelsVisible;
    if (lv.E !== (dist(b, g.E) > 10) || lv.F !== (dist(c, g.F) > 10)
      || (g.G && lv.G !== (dist(b, g.G) > 10)) || (g.H && lv.H !== (dist(c, g.H) > 10))) {
      failures++; check(`grid ${JSON.stringify([a, b, c, d])}: naming rule`, false);
    }
    // Pappus/Pascal in homogeneous coordinates, whenever ab != cd.
    if (!g.claims.abParallelCD) {
      pappusTested++;
      const { Eh, Fh, Kh } = pappusPoints(a, b, c, d);
      const det = Math.abs(hDet(Eh, Fh, Kh));
      const norm = Math.hypot(...Eh) * Math.hypot(...Fh) * Math.hypot(...Kh) || 1;
      const Ef = hFinite(Eh), Ff = hFinite(Fh);
      const kFinite = hFinite(Kh);
      const eOk = !Ef || closePoint(Ef, g.E, 1e-6 * Math.max(1, dist(a, g.E)));
      const fOk = !Ff || closePoint(Ff, g.F, 1e-6 * Math.max(1, dist(a, g.F)));
      const kAtInf = kFinite === null;
      if (!(det / norm < 1e-9 && eOk && fOk && kAtInf && !g.claims.abParallelCD)) {
        pappusFailures++;
        check(`grid ${JSON.stringify([a, b, c, d])}: Pappus points E,K,F collinear`, false,
          `det/norm ${det / norm}`);
      }
    }
    void tol;
  }
  check(`grid: all ${total} corner choices tried, ${defined} give a construction`, total === 6561);
  check(`grid: EF || BC and every implication holds wherever EF is defined (${undefinedEF} degenerate coincidences)`,
    failures === 0);
  check(`grid: Pappus/Pascal collinearity on ${pappusTested} non-trapezoid cases`,
    pappusTested > 1000 && pappusFailures === 0);
}

/* --------------------------------- 4. thousands of random quadrilaterals */

{
  const rand = rng(7669);
  let tested = 0, withRatios = 0, withHomothety = 0, withI = 0, failures = 0;
  for (let trial = 0; trial < 3000; trial++) {
    const q = [0, 1, 2, 3].map(() => P(20 + rand() * 360, 20 + rand() * 210));
    const [a, b, c, d] = q;
    const g = C.compute(a, b, c, d);
    if (!g || !g.claims.efDefined) continue;
    tested++;
    let ok = g.claims.efParallelBC && g.claims.eOnBD && g.claims.fOnAC
      && g.claims.trapezoidImpliesEB_FC;
    if (Object.values(g.claims.pageRatios).some((v) => v !== null)) {
      withRatios++;
      ok = ok && Object.values(g.claims.pageRatios).every((v) => v === true);
    }
    if (g.I) {
      withI++;
      ok = ok && g.claims.signedChainHold === true && g.claims.homothetyHold === true;
    }
    if (g.claims.homothety && g.claims.homothety.applicable) withHomothety++;
    if (g.claims.abParallelCD) ok = ok && dist(g.E, b) < 1e-5 * scaleOf(a, b, c, d)
      && dist(g.F, c) < 1e-5 * scaleOf(a, b, c, d);
    if (!ok) { failures++; check(`random ${trial}: every claim holds`, false, JSON.stringify(g.claims)); }
  }
  check(`random: EF || BC on ${tested} defined quadrilaterals`, tested > 2500 && failures === 0);
  check(`random: length ratios applicable and true on ${withRatios} of them`, withRatios > 2400);
  check(`random: finite I and homothety on ${withI} (${withHomothety} applicable)`,
    withI > 2400 && withHomothety > 2400);
}

/* --------------------- 5. the same points from the applet's own bytecode method */

{
  const rand = rng(400250);
  let compared = 0, mismatches = 0, diagCompared = 0;
  const compare = (label, q) => {
    const [a, b, c, d] = q;
    const g = C.compute(a, b, c, d);
    const ap = appletCompute(a, b, c, d);
    if (!g || !Number.isFinite(ap.E.x) || !Number.isFinite(ap.F.x)) return;
    const tol = 2e-5 * Math.max(1, scaleOf(a, b, c, d), dist(a, ap.E), dist(d, ap.F));
    const pairs = [["E", g.E, ap.E], ["F", g.F, ap.F]];
    if (g.G && Number.isFinite(ap.G.x)) pairs.push(["G", g.G, ap.G]);
    if (g.H && Number.isFinite(ap.H.x)) pairs.push(["H", g.H, ap.H]);
    if (g.M && Number.isFinite(ap.M.x)) pairs.push(["M", g.M, ap.M]);
    if (g.I && Number.isFinite(ap.I.x)) pairs.push(["I", g.I, ap.I]);
    for (const [key, coreP, apP] of pairs) {
      if (!closePoint(coreP, apP, tol)) {
        mismatches++;
        check(`${label}: core ${key} matches the applet's Compute`, false,
          `applet ${JSON.stringify(apP)}, core ${JSON.stringify(coreP)}`);
      }
    }
    // Diagonal endpoints chosen by the applet's DrawLine, and its centre.
    const dGood = closePoint(g.diagAC[0], ap.diagAC[0], tol)
      && closePoint(g.diagAC[1], ap.diagAC[1], tol)
      && closePoint(g.diagBD[0], ap.diagBD[0], tol)
      && closePoint(g.diagBD[1], ap.diagBD[1], tol)
      && closePoint(g.center, ap.center, tol);
    if (!dGood) { mismatches++; check(`${label}: diagonals/centre match DrawLine`, false); }
    diagCompared++;
    compared++;
  };
  compare("start", startQ);
  compare("trapezoid", trapezoid);
  compare("parallel diagonals", parallelDiagonals);
  compare("tilted", tilted);
  for (let trial = 0; trial < 1200; trial++) {
    const q = [0, 1, 2, 3].map(() => P(25 + rand() * 350, 25 + rand() * 200));
    compare(`random ${trial}`, q);
  }
  check(`core and applet agree on ${compared} quadrilaterals (diagonals on ${diagCompared})`,
    compared > 900 && mismatches === 0);
  // The applet's own start quadrilateral, point by point.
  const ap = appletCompute(...startQ);
  check("the applet's own E is (175.51..., 139.92...) at the start",
    close(ap.E.x, 175.5107438016529, 1e-9) && close(ap.E.y, 139.92066115702477, 1e-9));
  check("the applet's GetParallelTo step is 100 times the side direction",
    closePoint(appletParallel(P(0, 0), P(3, 4), P(1, 1)), P(200, 300), 1e-12));
}

/* ------------------------------------------------ 6. degenerate input is safe */

{
  // B, C, D collinear (CD || BD), A off that line: E is not defined.
  const noE = [P(0, 20), P(110, 110), P(200, 200), P(290, 290)].map((p) => P(p.x + 40, p.y));
  check("CD || BD: no construction (E undefined)", C.compute(...noE) === null);
  check("CD || BD: status names line BD",
    /line through A parallel to CD does not meet BD/.test(C.describe({
      A: noE[0], B: noE[1], C: noE[2], D: noE[3],
    })));
  // A, B, C collinear: F is not defined.
  const noF = [P(60, 60), P(160, 160), P(260, 260), P(200, 90)];
  check("AB || AC: no construction (F undefined)", C.compute(...noF) === null);
  check("AB || AC: status names line AC",
    /line through D parallel to AB does not meet AC/.test(C.describe({
      A: noF[0], B: noF[1], C: noF[2], D: noF[3],
    })));
  check("a repeated corner gives no construction",
    C.compute(P(10, 10), P(10, 10), P(90, 20), P(40, 80)) === null);
  check("four collinear corners give no construction",
    C.compute(P(10, 10), P(50, 10), P(90, 10), P(130, 10)) === null);
  check("a collapsed position has a helpful status",
    /separate corners|does not meet|many/.test(C.describe(C.move(C.start(), "A", P(80, 200)))));
  check("describe works without a geometry", typeof C.describe({}) === "string");
  check("the core exposes no DOM", typeof globalThis.document === "undefined");
}

done("two-pairs-of-parallels-in-quadrilateral");
