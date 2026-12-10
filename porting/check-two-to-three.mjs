#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-to-three/two-to-three-core.js.
 *
 *   node porting/check-two-to-three.mjs
 *
 * The construction is affine, so the core (which intersects lines in pixel
 * coordinates, in the applet's Compute order) is compared with a second,
 * independent transcription in the basis AB, AC: with t the fraction from
 * A to C of P, the explicit coordinates are
 *   E = ((1-t)/2, (1+t)/2), F = (t/2, 0), O = (1/3, 1/3),
 *   M = F + (E-F)/3, N = F + 2(E-F)/3, Q = (t/3, t/3),
 *   R = ((1-t)/3, (1+2t)/3),
 * over an enumerated grid of triangles and t values (including t outside
 * [0, 1] and the endpoints t = 0, 1). The page's claims (centroid 2:1,
 * the similar-triangle proportions, PR/ER = FN/NE = 2, and the trisection
 * of EF) are checked on every non-degenerate case with 0 < t < 1, and the
 * endpoints are checked separately because there the trisection fails.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("two-to-three/two-to-three-core.js", "TwoToThreeCore");

const near = (a, b, tol = 1e-6) =>
  a && b && Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Point with affine coordinates (alpha, beta) in the basis AB, AC. */
function aff(s, alpha, beta) {
  return {
    x: s.A.x + alpha * (s.B.x - s.A.x) + beta * (s.C.x - s.A.x),
    y: s.A.y + alpha * (s.B.y - s.A.y) + beta * (s.C.y - s.A.y),
  };
}

/** The second transcription: explicit affine coordinates, no intersections. */
function second(s) {
  const t = 1 - s.coef;
  const F = [t / 2, 0];
  const E = [(1 - t) / 2, (1 + t) / 2];
  const at = (a, b) => aff(s, a, b);
  return {
    t,
    K: at(1 / 2, 1 / 2),
    L: at(1 / 2, 0),
    E: at(E[0], E[1]),
    F: at(F[0], F[1]),
    O: at(1 / 3, 1 / 3),
    M: at(F[0] + (E[0] - F[0]) / 3, F[1] + (E[1] - F[1]) / 3),
    N: at(F[0] + (2 * (E[0] - F[0])) / 3, F[1] + (2 * (E[1] - F[1]) / 3)),
    Q: at(t / 3, t / 3),
    R: at((1 - t) / 3, (1 + 2 * t) / 3),
  };
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("start position", { A: s.A, B: s.B, C: s.C, coef: s.coef }, {
    A: { x: 70, y: 240 }, B: { x: 185, y: 55 }, C: { x: 335, y: 240 }, coef: 0.4,
  });
  check("P starts at Coef*A + (1-Coef)*C", near(s.P, { x: 0.4 * 70 + 0.6 * 335, y: 240 }));
  check("start shows names only", s.showNames === true && !s.showStatement && !s.showHint);
  check("a demo has no result", C.result(s) === null);
  const cl = C.claims(s);
  check("start claims all hold", Object.values(cl).every(Boolean), JSON.stringify(cl));

  // Moving A or C keeps the same fraction of AC; moving B leaves P alone.
  const movedA = C.withPoint(s, "A", { x: 40, y: 200 });
  check("moving A keeps coef and slides P along AC",
    movedA.coef === s.coef && near(movedA.P, C.pointOnAC(movedA.A, movedA.C, movedA.coef)));
  const movedC = C.withPoint(s, "C", { x: 380, y: 260 });
  check("moving C keeps coef and slides P along AC",
    movedC.coef === s.coef && near(movedC.P, C.pointOnAC(movedC.A, movedC.C, movedC.coef)));
  const movedB = C.withPoint(s, "B", { x: 260, y: 30 });
  check("moving B leaves P unchanged", near(movedB.P, s.P) && movedB.coef === s.coef);
  check("withPoint does not mutate its input",
    near(s.A, { x: 70, y: 240 }) && near(s.P, { x: 229, y: 240 }));

  // Moving P projects onto AC and recomputes coef by the applet's formula.
  const movedP = C.withPoint(s, "P", { x: 200, y: 100 });
  const proj = C.projectOnSegment({ x: 200, y: 100 }, s.A, s.C);
  check("moving P lands on segment AC", near(movedP.P, proj));
  check("moving P updates coef by the projection formula",
    Math.abs(movedP.coef - C.coefOfP(s.A, s.C, proj)) < 1e-12);
  const beyond = C.withPoint(s, "P", { x: 900, y: 240 });
  check("moving P past C stops at C (slides on the segment)", near(beyond.P, s.C) && beyond.coef === 0);
  const beforeA = C.withPoint(s, "P", { x: -500, y: 240 });
  check("moving P past A stops at A", near(beforeA.P, s.A) && beforeA.coef === 1);
  check("an unknown point name changes nothing",
    near(C.withPoint(s, "Z", { x: 1, y: 1 }).A, s.A));

  // The viewpoint options change nothing geometric.
  const toggled = C.withOptions(s, { showHint: true, showStatement: true, showNames: false });
  check("options toggle without moving points",
    toggled.showHint && toggled.showStatement && !toggled.showNames && near(toggled.P, s.P));
}

/* ------------------------------- 2. the core against the second transcription */

const As = [{ x: 0, y: 0 }, { x: 30, y: 10 }, { x: 10, y: 70 }];
const Bs = [{ x: 120, y: 20 }, { x: 90, y: 110 }, { x: 200, y: 40 }, { x: 40, y: 130 }];
const Cs = [{ x: 20, y: 150 }, { x: 160, y: 160 }, { x: 70, y: 190 }, { x: 190, y: 120 }];
const ts = [-0.5, -0.25, 0, 1 / 8, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 7 / 8, 1, 5 / 4, 3 / 2];

let cases = 0;
let interior = 0;
let allPointsMatch = true;
let allInteriorClaims = true;
let allParams = true;
let similarBad = "";
for (const A of As) for (const B of Bs) for (const Cc of Cs) {
  const base = C.start({ A, B, C: Cc });
  if (C.isDegenerate(base)) continue;
  for (const t of ts) {
    cases++;
    const s = C.withCoef(base, 1 - t);
    const core = C.compute(s);
    const exp = second(s);
    // K, L, E, F, O are defined for every t.
    for (const name of ["K", "L", "E", "F", "O"]) {
      if (!near(core[name], exp[name], 1e-6)) allPointsMatch = false;
    }
    // M, N (and the interior claims) only when EF crosses the medians properly.
    if (t !== 0 && t !== 1) {
      for (const name of ["M", "N", "Q", "R"]) {
        if (name === "Q" && t === 0) continue;
        if (name === "R" && t === 1) continue;
        if (!near(core[name], exp[name], 1e-6)) allPointsMatch = false;
      }
    }
    if (t > 0 && t < 1) {
      interior++;
      const cl = C.claims(s);
      if (!Object.values(cl).every(Boolean)) allInteriorClaims = false;
      const m = C.measurements(s);
      if (!(Math.abs(m.params.M_on_EF - 1 / 3) < 1e-9 && Math.abs(m.params.N_on_EF - 2 / 3) < 1e-9)) {
        allParams = false;
      }
      const r = m.ratios;
      if (!(Math.abs(r.ER_KO - r.CR_CO) < 1e-9 && Math.abs(r.CR_CO - r.PR_AO) < 1e-9)) {
        similarBad = `ER/KO=${r.ER_KO} CR/CO=${r.CR_CO} PR/AO=${r.PR_AO} at t=${t}`;
        allPointsMatch = false;
      }
    }
  }
}
check(`second transcription matches the core over the grid (${cases} cases)`, allPointsMatch, similarBad);
check(`trisection and every page claim hold for 0<t<1 (${interior} cases)`, allInteriorClaims && interior > 200);
check("M and N sit at 1/3 and 2/3 along EF in every interior case", allParams);

/* --------------------------------------------- 3. the page's claims, exactly */

{
  // A symmetric case with exact thirds.
  const s = C.start({ A: { x: 0, y: 0 }, B: { x: 10, y: 0 }, C: { x: 0, y: 10 }, coef: 0.5 });
  const m = C.measurements(s);
  check("midpoint P: E, F, M, N at exact grid points",
    near(m.E, { x: 2.5, y: 7.5 }, 1e-9) && near(m.F, { x: 2.5, y: 0 }, 1e-9) &&
    near(m.M, { x: 2.5, y: 2.5 }, 1e-9) && near(m.N, { x: 2.5, y: 5 }, 1e-9));
  check("midpoint P: FM = MN = NE = EF/3 exactly",
    Math.abs(m.lengths.FM - m.lengths.EF / 3) < 1e-9 &&
    Math.abs(m.lengths.MN - m.lengths.EF / 3) < 1e-9 &&
    Math.abs(m.lengths.NE - m.lengths.EF / 3) < 1e-9);
  check("centroid divides each median 2:1",
    Math.abs(m.ratios.AO_KO - 2) < 1e-9 && Math.abs(m.ratios.CO_LO - 2) < 1e-9);
  check("PR/ER = 2 and FN/NE = 2",
    Math.abs(m.ratios.PR_ER - 2) < 1e-9 && Math.abs(m.ratios.FN_NE - 2) < 1e-9);
  check("ER/KO = CR/CO = PR/AO, all equal to t's complement 1/2 here",
    Math.abs(m.ratios.ER_KO - 0.5) < 1e-9 && Math.abs(m.ratios.CR_CO - 0.5) < 1e-9 &&
    Math.abs(m.ratios.PR_AO - 0.5) < 1e-9);
  check("O is the centroid (average of the corners)",
    near(m.O, { x: 10 / 3, y: 10 / 3 }, 1e-9));
}

/* ------------------------------------------ 4. where the statement stops holding */

{
  const tri = { A: { x: 70, y: 240 }, B: { x: 185, y: 55 }, C: { x: 335, y: 240 } };

  // t = 0: P = A. Then F = A and E = K, EF is the median AK itself, M has
  // no single position; only N (= O) divides what is left. No trisection.
  const atA = C.withCoef(C.start(tri), 1); // coef 1 => t 0
  const mA = C.measurements(atA);
  check("P = A: F = A and E = K, M undefined, N = O",
    near(mA.F, mA.A) && near(mA.E, mA.K) && mA.M === null && near(mA.N, mA.O));
  check("P = A: trisection does not hold", C.claims(atA).trisection === false);
  check("P = A: only one divider lies between F and E",
    mA.onSegments.M === false && mA.onSegments.N === true);

  // t = 1: P = C. Then E = C and F = L, EF is the median CL itself.
  const atC = C.withCoef(C.start(tri), 0); // coef 0 => t 1
  const mC = C.measurements(atC);
  check("P = C: E = C and F = L, N undefined, M = O",
    near(mC.E, mC.C) && near(mC.F, mC.L) && mC.N === null && near(mC.M, mC.O));
  check("P = C: trisection does not hold", C.claims(atC).trisection === false);

  // P on the extension of AC: the line intersections still trisect EF as
  // signed pieces, but E and F are no longer on the sides BC and AB.
  const out1 = C.withCoef(C.start(tri), 1.5); // t = -1/2
  const m1 = C.measurements(out1);
  check("P beyond A: EF is still trisected by the lines",
    C.claims(out1).trisection === true && C.claims(out1).dividersBetween === true);
  check("P beyond A: F is off segment AB and P is off segment AC",
    m1.onSegments.F === false && m1.onSegments.P === false && m1.onSegments.E === true);
  const out2 = C.withCoef(C.start(tri), -0.5); // t = 3/2
  const m2 = C.measurements(out2);
  check("P beyond C: EF is still trisected by the lines",
    C.claims(out2).trisection === true);
  check("P beyond C: E is off segment BC",
    m2.onSegments.E === false && m2.onSegments.P === false);

  // A degenerate triangle: the medians coincide and nothing is defined.
  const flat = C.start({ A: { x: 0, y: 0 }, B: { x: 100, y: 0 }, C: { x: 200, y: 0 } });
  check("collinear corners are degenerate", C.isDegenerate(flat) === true);
  const mf = C.measurements(flat);
  check("collinear corners: centroid intersection is undefined", mf.O === null);
  check("collinear corners: no claim holds", !Object.values(C.claims(flat)).some(Boolean));
  const coincident = C.start({ A: { x: 50, y: 50 }, B: { x: 50, y: 50 }, C: { x: 200, y: 50 } });
  check("coincident corners are degenerate", C.isDegenerate(coincident) === true);
  check("result stays null even when degenerate", C.result(flat) === null);
}

done("two-to-three");
