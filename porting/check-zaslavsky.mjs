#!/usr/bin/env node
"use strict";

/*
 * Logic test for zaslavsky/zaslavsky-core.js.
 *
 *   node porting/check-zaslavsky.mjs
 *
 * The applet is the Zaslavsky figure: reflect ABC in P to A'B'C', draw lines
 * through A', B', C' in one chosen direction, and meet the sidelines BC, CA,
 * AB at X, Y, Z. Checks:
 *  - the opening figure and one hand-worked example with exact fractions;
 *  - an exhaustive grid (every ordered triangle from a 3x3 grid, every centre
 *    on the grid, eight directions): reflection midpoints, collinearity of
 *    X, Y, Z, and Menelaus' product (BX/CX)(CY/AY)(AZ/BZ) = 1;
 *  - the ordinate proof: with t measured across the parallels from P,
 *    t_X = -t_A etc., t_A' = -t_A, and XB/XC = (t_B+t_A)/(t_C+t_A) cyclically.
 *    The Cabart factors as printed on the page give the first factor the
 *    denominator (t_B+t_C) instead of (t_C+t_A); that version is tested too
 *    and fails on most cases, while the correct cyclic factors hold;
 *  - the helper points of the page proof: Z' is the reflection of Z in P,
 *    (2) B'Z'/A'Z' = BZ/AZ holds, and the first chain equality
 *    BX/CX * CY/AY = (BA'/NA') * (B'K/B'A) holds. The printed chain's step
 *    "-B'K/NA' = B'Z'/A'Z'" has the wrong sign under one consistent directed
 *    orientation (the two sides are negatives); that is tested as well;
 *  - the stronger remark: a conic tangent to all six sidelines and to the
 *    line XYZ exists (the seven dual points lie on one dual conic), checked
 *    by matrix rank, with a control line showing the rank test discriminates;
 *  - degenerate directions: a direction parallel to a sideline makes the
 *    corresponding point vanish, which the status line reports;
 *  - a second, independent transcription of the applet's construction
 *    (GetReflection with factor 1, GetParallelTo far points, GenerateIntersection
 *    via Cramer's rule), compared with the core on the whole grid.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("zaslavsky/zaslavsky-core.js", "ZaslavskyCore");
const TOL = 1e-8;
const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
const closePoint = (a, b, tol = 1e-7) => !!a && !!b && C.dist(a, b) <= tol * Math.max(1, C.dist(a, b));

const mkState = (A, B, Cp, P, R, dirCentre = { x: 0, y: 0 }) =>
  Object.assign(C.start(), { A, B, C: Cp, P, R, dirCentre });

/* -------------------------------------------- 1. the opening figure */

{
  const s = C.start();
  equal("the opening direction point is due west of its circle centre (horizontal parallels)",
    [s.R.x - s.dirCentre.x, s.R.y - s.dirCentre.y], [-C.DIR_RADIUS, 0]);
  check("the opening boxes match the applet's second figure: names, parallels and line on, extras off",
    s.showNames && s.showParallels && s.showLine && !s.showExtras);
  const f = C.compute(s);
  check("P is the midpoint of AA', BB' and CC'",
    closePoint(C.mul(C.add(f.A, f.Ap), 0.5), f.P) &&
    closePoint(C.mul(C.add(f.B, f.Bp), 0.5), f.P) &&
    closePoint(C.mul(C.add(f.C, f.Cp), 0.5), f.P));
  check("A'B'C' is ABC turned by a half turn: each side vector is negated",
    near(f.Bp.x - f.Ap.x, -(f.B.x - f.A.x)) && near(f.Cp.x - f.Bp.x, -(f.C.x - f.B.x)) &&
    near(f.Ap.x - f.Cp.x, -(f.A.x - f.C.x)));
  check("the opening X, Y, Z are all in the picture and collinear",
    !!f.X && !!f.Y && !!f.Z && Math.abs(C.collinearCross(f)) < 1e-7,
    `cross ${C.collinearCross(f)}`);
  check("the opening Menelaus product is 1", near(C.menelaus(f), 1, 1e-8));
  check("a demo never produces a win, loss or done result", C.result(s) === null);
}

/* ------------------------------------- 2. one exact example, worked by hand */

{
  // A=(0,0), B=(5,0), C=(2,4), P=(1,1), direction (2,1) (slope 1/2).
  // A'=(2,2), B'=(-3,2), C'=(0,-2); X=(34/11,28/11), Y=(7/3,14/3), Z=(4,0).
  const f = C.compute(mkState({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 2, y: 4 },
    { x: 1, y: 1 }, { x: 2, y: 1 }));
  check("hand example: A', B', C' are the reflections in P",
    closePoint(f.Ap, { x: 2, y: 2 }) && closePoint(f.Bp, { x: -3, y: 2 }) &&
    closePoint(f.Cp, { x: 0, y: -2 }));
  check("hand example: X = (34/11, 28/11)", closePoint(f.X, { x: 34 / 11, y: 28 / 11 }));
  check("hand example: Y = (7/3, 14/3)", closePoint(f.Y, { x: 7 / 3, y: 14 / 3 }));
  check("hand example: Z = (4, 0)", closePoint(f.Z, { x: 4, y: 0 }));
  check("hand example: X, Y, Z collinear (slope XZ = slope XY = -14/5)",
    near((f.Z.y - f.X.y) / (f.Z.x - f.X.x), -2.8) &&
    near((f.Y.y - f.X.y) / (f.Y.x - f.X.x), -2.8));
}

/* ------------- 3. an independent transcription of the applet's construction */

// Straight from the bytecode: GetReflection(p, c) with factor 1 gives
// c + 1*(c - p); GetParallelTo(p, O, R) gives a far point on the line through
// p parallel to OR, p + 100*(O - R); GenerateIntersection intersects two such
// lines. Solved here by Cramer's rule, independently of the core's formula.
function appletFigure(s) {
  const refl = (p, c) => ({ x: c.x + 1 * (c.x - p.x), y: c.y + 1 * (c.y - p.y) });
  const far = (p, O, R) => ({ x: p.x + 100 * (O.x - R.x), y: p.y + 100 * (O.y - R.y) });
  const meet = (a, b, c, d) => {
    const m11 = b.x - a.x, m12 = -(d.x - c.x), m21 = b.y - a.y, m22 = -(d.y - c.y);
    const det = m11 * m22 - m12 * m21;
    if (Math.abs(det) < 1e-9) return null;
    const t = ((c.x - a.x) * m22 - m12 * (c.y - a.y)) / det;
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  };
  const Ap = refl(s.A, s.P), Bp = refl(s.B, s.P), Cp = refl(s.C, s.P);
  const X = meet(Ap, far(Ap, s.dirCentre, s.R), s.B, s.C);
  const Y = meet(Bp, far(Bp, s.dirCentre, s.R), s.C, s.A);
  const Z = meet(Cp, far(Cp, s.dirCentre, s.R), s.A, s.B);
  const cFar = far(s.C, s.dirCentre, s.R);
  return {
    Ap, Bp, Cp, X, Y, Z,
    N: meet(s.C, cFar, s.B, Ap),
    K: meet(s.C, cFar, s.A, Bp),
    Zp: meet(Ap, Bp, s.C, cFar),
  };
}

/* ----------------------------------- 4. the whole grid, every claim */

function dualLine(p, q) {
  const u = q.y - p.y, v = p.x - q.x, w = -(u * p.x + v * p.y);
  const n = Math.hypot(u, v);
  return [u / n, v / n, w / n];
}
function featureRow(line) {
  const [u, v, w] = line;
  const row = [u * u, u * v, v * v, u * w, v * w, w * w];
  const n = Math.hypot(...row) || 1;
  return row.map((x) => x / n);
}
function rankOf(rows) {
  const A = rows.map((r) => r.slice());
  const nRows = A.length, nCols = 6;
  let rank = 0;
  for (let c = 0; c < nCols && rank < nRows; c++) {
    let piv = -1, best = 1e-9;
    for (let r = rank; r < nRows; r++) if (Math.abs(A[r][c]) > best) { best = Math.abs(A[r][c]); piv = r; }
    if (piv < 0) continue;
    [A[rank], A[piv]] = [A[piv], A[rank]];
    const d = A[rank][c];
    for (let j = c; j < nCols; j++) A[rank][j] /= d;
    for (let r = 0; r < nRows; r++) {
      if (r !== rank && Math.abs(A[r][c]) > 1e-12) {
        const f = A[r][c];
        for (let j = c; j < nCols; j++) A[r][j] -= f * A[rank][j];
      }
    }
    rank++;
  }
  return rank;
}

{
  const grid = [];
  for (const x of [0, 4, 8]) for (const y of [0, 4, 8]) grid.push({ x, y });
  const angles = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI,
    5 * Math.PI / 4, 3 * Math.PI / 2, 7 * Math.PI / 4];

  let total = 0, finite = 0, conicCases = 0;
  let worstCollinear = 0, worstMenelaus = 0, worstOrdinate = 0, worstCabart = 0;
  let worstEq2 = 0, worstChain1 = 0, worstZpRefl = 0, worstSignStep = 0;
  let printedCabartMisses = 0, printedCabartTried = 0;
  let transcriptionMisses = 0, conicMisses = 0, conicRankBad = 0;
  let controlCases = 0;

  for (const A of grid) for (const B of grid) for (const Cp of grid) {
    if (C.dist(A, B) < 1 || C.dist(B, Cp) < 1 || C.dist(Cp, A) < 1) continue;
    if (Math.abs(C.cross(C.sub(B, A), C.sub(Cp, A))) < 1e-9) continue; // degenerate triangle
    for (const P of grid) for (const th of angles) {
      const R = { x: C.DIR_RADIUS * Math.cos(th), y: C.DIR_RADIUS * Math.sin(th) };
      const s = mkState(A, B, Cp, P, R);
      const f = C.compute(s);
      total++;

      // Second transcription agrees everywhere (points and helper points).
      const g = appletFigure(s);
      for (const key of ["Ap", "Bp", "Cp", "X", "Y", "Z", "N", "K", "Zp"]) {
        const a = f[key], b = g[key];
        if (!a || !b) { if (a !== b && !(a == null && b == null)) transcriptionMisses++; continue; }
        if (!closePoint(a, b, 1e-6)) transcriptionMisses++;
      }
      if (!f.X || !f.Y || !f.Z) continue;
      finite++;

      const scale = Math.max(1, C.dist(f.X, f.Y) * C.dist(f.X, f.Z));
      worstCollinear = Math.max(worstCollinear, Math.abs(C.collinearCross(f)) / scale);

      const tX = C.paramAlong(f.X, f.B, f.C), tY = C.paramAlong(f.Y, f.C, f.A), tZ = C.paramAlong(f.Z, f.A, f.B);
      // Skip vertex coincidences (a parameter at 0 or 1): the product is a
      // 0-times-infinity limit there, not a number either way.
      const awayFromVertices = [tX, tY, tZ].every((t) =>
        Number.isFinite(t) && Math.abs(t) > 1e-7 && Math.abs(t - 1) > 1e-7);
      if (awayFromVertices) {
        worstMenelaus = Math.max(worstMenelaus, Math.abs(C.menelaus(f) - 1));
      }

      // Ordinates across the parallels, measured from P.
      const o = C.ordinates(f);
      worstOrdinate = Math.max(worstOrdinate,
        Math.abs(o.tX + o.tA), Math.abs(o.tY + o.tB), Math.abs(o.tZ + o.tC),
        Math.abs(o.tAp + o.tA), Math.abs(o.tBp + o.tB), Math.abs(o.tCp + o.tC));

      // Correct Cabart factors, and the factors exactly as printed.
      const xb = tX / (tX - 1); // XB/XC directed
      if (Math.abs(o.tC + o.tA) > 1e-9) {
        worstCabart = Math.max(worstCabart, Math.abs(xb - (o.tB + o.tA) / (o.tC + o.tA)));
      }
      if (Math.abs(o.tB + o.tC) > 1e-9 && Number.isFinite(xb)) {
        printedCabartTried++;
        if (Math.abs(xb - (o.tB + o.tA) / (o.tB + o.tC)) > 0.05) printedCabartMisses++;
      }

      // Helper points: Z' is the reflection of Z, so (2) holds.
      if (f.Zp && f.N && f.K) {
        worstZpRefl = Math.max(worstZpRefl, C.dist(C.reflect(f.Z, f.P), f.Zp));
        const tZp = C.paramAlong(f.Zp, f.Ap, f.Bp);
        if (Math.abs(tZ) > 1e-9 && Math.abs(tZp) > 1e-9 && tZ !== 1) {
          worstEq2 = Math.max(worstEq2, Math.abs((tZp - 1) / tZp - (tZ - 1) / tZ));
        }
        // First chain equality: BX/CX * CY/AY = (BA'/NA') * (B'K/B'A).
        const tN = C.paramAlong(f.N, f.B, f.Ap), tK = C.paramAlong(f.K, f.Bp, f.A);
        if (Math.abs(1 - tN) > 1e-9 && Number.isFinite(tX + tY)) {
          const lhs = (tX / (tX - 1)) * (tY / (tY - 1));
          worstChain1 = Math.max(worstChain1, Math.abs(lhs - tK / (1 - tN)));
          // The printed sign step: -B'K/NA' is the negative of B'Z'/A'Z'.
          if (Math.abs(tZp) > 1e-9) {
            worstSignStep = Math.max(worstSignStep,
              Math.abs(-tK / (1 - tN) + (tZp - 1) / tZp));
          }
        }
      }

      // Stronger remark: one conic touches all six sidelines and line XYZ.
      // In dual coordinates that conic is a conic through the seven dual
      // points, i.e. the 7x6 feature matrix has rank at most 5.
      const lines = [
        dualLine(f.A, f.B), dualLine(f.B, f.C), dualLine(f.C, f.A),
        dualLine(f.Ap, f.Bp), dualLine(f.Bp, f.Cp), dualLine(f.Cp, f.Ap),
        dualLine(f.X, f.Y),
      ];
      conicCases++;
      if (rankOf(lines.map(featureRow)) > 5) conicRankBad++;
      // Control, on the generic cases where the six sidelines determine the
      // conic uniquely (rank exactly 5): a varying unrelated seventh line
      // should usually break it. (In rank-deficient symmetric cases a whole
      // pencil of conics fits, so they are left out of the control.)
      if (rankOf(lines.slice(0, 6).map(featureRow)) === 5) {
        controlCases++;
        const ctrl = lines.slice();
        const p1 = { x: ((total * 37) % 13) - 6, y: ((total * 53) % 11) - 5 };
        const p2 = { x: ((total * 91) % 17) - 8, y: ((total * 29) % 7) - 3 };
        if (C.dist(p1, p2) > 1) {
          ctrl[6] = dualLine(p1, p2);
          if (rankOf(ctrl.map(featureRow)) <= 5) conicMisses++;
        }
      }
    }
  }

  check(`grid ran ${total} configurations, ${finite} with X, Y, Z all finite`, total > 20000 && finite > 10000,
    `${total}/${finite}`);
  check(`second transcription matches the core on the whole grid (${transcriptionMisses} mismatches)`,
    transcriptionMisses === 0);
  check(`grid: X, Y, Z collinear (worst scaled cross ${worstCollinear})`, worstCollinear < 1e-8);
  check(`grid: Menelaus product (BX/CX)(CY/AY)(AZ/BZ) = 1 (worst ${worstMenelaus})`, worstMenelaus < 1e-8);
  check(`grid: t_X=-t_A, t_Y=-t_B, t_Z=-t_C and reflected ordinates negate (worst ${worstOrdinate})`,
    worstOrdinate < 1e-8);
  check(`grid: correct Cabart factor XB/XC=(t_B+t_A)/(t_C+t_A) (worst ${worstCabart})`, worstCabart < 1e-8);
  check(`grid: the printed Cabart denominator (t_B+t_C) fails most of the time (${printedCabartMisses}/${printedCabartTried})`,
    printedCabartTried > 5000 && printedCabartMisses > printedCabartTried * 0.8);
  check(`grid: Z' is the reflection of Z in P (worst ${worstZpRefl})`, worstZpRefl < 1e-8);
  check(`grid: (B'Z'/A'Z') = (BZ/AZ) (worst ${worstEq2})`, worstEq2 < 1e-8);
  check(`grid: BX/CX*CY/AY = (BA'/NA')*(B'K/B'A) (worst ${worstChain1})`, worstChain1 < 1e-8);
  check(`grid: -B'K/NA' is the negative of B'Z'/A'Z' under one orientation (worst ${worstSignStep})`,
    worstSignStep < 1e-8);
  check(`grid: a conic touches all six sidelines and line XYZ (${conicCases} cases, ${conicRankBad} failures)`,
    conicCases > 10000 && conicRankBad === 0);
  check(`control: an unrelated seventh line usually breaks the dual conic (${conicMisses} accidental fits in ${controlCases} generic cases)`,
    controlCases > 1000 && conicMisses < controlCases * 0.05);
}

/* ------------------------------- 5. degenerate directions and moves */

{
  // Direction parallel to BC: the line through A' meets BC only at infinity.
  const A = { x: 0, y: 0 }, B = { x: 5, y: 0 }, Cp = { x: 2, y: 4 }, P = { x: 1, y: 1 };
  const dirBC = C.sub(Cp, B);
  const f1 = C.compute(mkState(A, B, Cp, P, dirBC));
  check("direction parallel to BC: X vanishes", f1.X === null);
  check("the status line reports the missing point instead of claiming collinearity",
    /not in the picture/.test(C.describe(f1)));
  const dirAB = C.sub(B, A);
  const f2 = C.compute(mkState(A, B, Cp, P, dirAB));
  check("direction parallel to AB: Z vanishes", f2.Z === null);

  const s = C.start();
  const moved = C.move(s, "R", { x: s.dirCentre.x + 100, y: s.dirCentre.y });
  check("dragging R far away puts it on its circle, due east",
    closePoint(moved.R, { x: s.dirCentre.x + C.DIR_RADIUS, y: s.dirCentre.y }));
  check("dragging R to its centre keeps the previous direction point",
    closePoint(C.move(s, "R", s.dirCentre).R, s.R));
  const clamped = C.move(s, "A", { x: -500, y: 9999 });
  check("dragging A outside the board clamps it inside",
    clamped.A.x === C.MARGIN && clamped.A.y === C.HEIGHT - C.MARGIN);
  check("move does not change the position it was given",
    s.A.x === 95 && s.R.x === s.dirCentre.x - C.DIR_RADIUS);
  check("an unknown point name leaves the position alone", C.move(s, "Q", { x: 1, y: 1 }) === s);
  const opt = C.option(s, "showExtras", true);
  check("the extras checkbox flips only its own flag", opt.showExtras && !s.showExtras && opt.showNames === s.showNames);
  check("an unknown option leaves the position alone", C.option(s, "showAll", true) === s);
  const gp = C.goodPair(C.compute(s));
  check("the good line joins X to the farther of Y, Z (the applet's DrawGoodLine rule)",
    !!gp && gp[0].x === C.compute(s).X.x);
}

done("zaslavsky");
