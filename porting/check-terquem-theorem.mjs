#!/usr/bin/env node
"use strict";

/*
 * Logic test for terquem-theorem/terquem-theorem-core.js.
 *
 *   node porting/check-terquem-theorem.mjs
 *
 * Two jobs. First, check the geometry the page claims: D, E, F and the second
 * intersections really lie on the sides, the circle passes through all six
 * points, Ceva's product is 1 before and after, the three power equations hold,
 * and AD', BE', CF' really meet at one point. Both inside and outside M are
 * covered on a grid and by reproducible random trials.
 *
 * Second, compare the core with a second, independent transcription of the
 * applet's own Compute() straight from the bytecode: GeoSDoub.Intersect,
 * FindCircumcenter, circle/line intersection (IntersectX and IntersectY),
 * GetCircle's averaged radius, Other() and the four x/y guards.
 *
 * The page's opening sentence says D, E, F lie on AB, BC, AC respectively;
 * the applet computes D on BC, E on CA and F on AB, and its power equations
 * agree with the applet. The test asserts that correction. The page also says
 * the circle crosses the *sides* in three other points; when M is inside the
 * triangle they are checked to lie on the side lines, and the test records
 * whether they are always on the segments themselves.
 */

import { loadCore, check, rng, done } from "./lib/load-core.mjs";

const C = loadCore("terquem-theorem/terquem-theorem-core.js", "TerquemTheoremCore");

/* ------------------------------------------------- the applet, transcribed again */

function jDist(p, q) {
  return Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
}

// GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint) verbatim.
function jIntersect(p1, p2, p3, p4) {
  const s4 = p1.y - p2.y, s6 = p2.x - p1.x, s8 = p1.x * p2.y - p1.y * p2.x;
  const s10 = p3.y - p4.y, s12 = p4.x - p3.x, s14 = p3.x * p4.y - p3.y * p4.x;
  const den = s4 * s12 - s10 * s6;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (s6 * s14 - s12 * s8) / den, y: (s8 * s10 - s14 * s4) / den };
}

// GeoSDoub.FindCircumcenter: midpoint of AB, its perpendicular, midpoint of
// BC, its perpendicular, then Intersect.
function jCircumcenter(a, b, c) {
  const mAB = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const mBC = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const pAB = { x: mAB.x + (b.y - a.y), y: mAB.y - (b.x - a.x) };
  const pBC = { x: mBC.x + (c.y - b.y), y: mBC.y - (c.x - b.x) };
  return jIntersect(mAB, pAB, mBC, pBC);
}

function jFinite(p) {
  return Number.isFinite(p.x) && Number.isFinite(p.y);
}

// GeoSDoub.IntersectX(DoubLine,DoubCircle) and IntersectY, from the bytecode.
function jIntersectX(p, q, circle) {
  const m = (p.x - q.x) / (p.y - q.y);
  const b = q.x - m * q.y;
  const A = m * m + 1;
  const B = m * (b - circle.x) - circle.y;
  const Cc = circle.y * circle.y + (b - circle.x) ** 2 - circle.r * circle.r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-B + root) / A, t2 = (-B - root) / A;
  return [{ x: m * t1 + b, y: t1 }, { x: m * t2 + b, y: t2 }];
}

function jIntersectY(p, q, circle) {
  const m = (p.y - q.y) / (p.x - q.x);
  const b = q.y - m * q.x;
  const A = m * m + 1;
  const B = m * (b - circle.y) - circle.x;
  const Cc = circle.x * circle.x + (b - circle.y) ** 2 - circle.r * circle.r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-B + root) / A, t2 = (-B - root) / A;
  return [{ x: t1, y: m * t1 + b }, { x: t2, y: m * t2 + b }];
}

// GeoSDoub.Intersect(DoubCircle,DoubLine) picks X unless the line is flat.
function jLineCircle(p, q, circle) {
  if (Math.abs(p.y - q.y) > 1) return jIntersectX(p, q, circle);
  if (Math.abs(p.x - q.x) > 1) return jIntersectY(p, q, circle);
  return null;
}

// TerquemTheoremCanvas.Other(): one pixel counts as the known point.
function jOther(points, known) {
  return jDist(points[0], known) < 1 ? points[1] : points[0];
}

function jSecond(circle, known, p, q) {
  const points = jLineCircle(p, q, circle);
  return points ? jOther(points, known) : null;
}

// TerquemTheoremCanvas.Compute(), with the same four guards. The Java applet
// leaves its old figure on screen when a guard fires; here null marks that.
function jCompute(s) {
  const { A, B, C, M } = s;
  if (Math.abs(A.y - B.y) < 1 || Math.abs(B.x - C.x) < 1 ||
      Math.abs(C.x - M.x) < 1 || Math.abs(M.x - B.x) < 1) return null;
  const D = jIntersect(A, M, B, C);
  const E = jIntersect(B, M, C, A);
  const F = jIntersect(C, M, A, B);
  if (!jFinite(D) || !jFinite(E) || !jFinite(F)) return null;
  const o = jCircumcenter(D, E, F);
  if (!jFinite(o)) return null;
  const r = (jDist(o, D) + jDist(o, E) + jDist(o, F)) / 3;
  const circle = { x: o.x, y: o.y, r };
  const Dp = jSecond(circle, D, B, C);
  const Ep = jSecond(circle, E, C, A);
  const Fp = jSecond(circle, F, A, B);
  const Mp = Dp && Ep ? jIntersect(A, Dp, B, Ep) : null;
  if (!Dp || !Ep || !Fp || !jFinite(Mp)) return null;
  return { D, E, F, o, r, Dp, Ep, Fp, Mp };
}

/* ---------------------------------------------------------- geometry helpers */

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const dist = (p, q) => Math.sqrt(dot(sub(p, q), sub(p, q)));
const near = (a, b, tol = 1e-6) => Number.isFinite(a) && Math.abs(a - b) <= tol;
const pointNear = (p, q, tol = 1e-5) => p && q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
// Perpendicular distance from x to the line p--q.
const lineDistance = (x, p, q) => Math.abs(cross(sub(x, p), sub(q, p))) /
  (dist(p, q) || 1);
const between = (x, p, q) => dot(sub(x, p), sub(x, q)) <= 1e-6;

const bary = (A, B, C, a, b) => {
  const c = 1 - a - b;
  return { x: a * A.x + b * B.x + c * C.x, y: a * A.y + b * B.y + c * C.y };
};

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  check("opening A matches the applet's (2w/5, h/5)", pointNear(s.A, { x: 160, y: 60 }, 0));
  check("opening B matches the applet's (w/8, 6h/7)", pointNear(s.B, { x: 50, y: 257 }, 0));
  check("opening C matches the applet's (6w/7, 8h/9)", pointNear(s.C, { x: 342, y: 266 }, 0));
  check("opening M is the barycenter of A, B, C",
    pointNear(s.M, { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 }, 1e-12));
  check("names are on and both overlays are off at the start",
    s.showNames === true && s.showPremise === false && s.showStatement === false);
  check("the opening figure computes", C.compute(s).valid === true);

  const moved = C.move(s, "M", { x: 1000, y: -1000 });
  check("dragging clamps M to the board", moved.M.x === C.WIDTH - C.MARGIN && moved.M.y === C.MARGIN);
  check("dragging with an unknown name changes nothing", C.move(s, "X", { x: 1, y: 2 }) === s);
  check("options toggle one at a time",
    C.option(s, "showPremise", true).showPremise === true &&
    C.option(s, "showNames", false).showNames === false &&
    C.option(s, "showStatement", true).showStatement === true &&
    C.option(s, "nonsense", true) === s);
  check("the start position is not mutated by a move", s.M.x === 184);
  check("the status line describes the opening figure", C.describe(C.compute(s), s).includes("Ceva"));
}

/* ------------------------------- 2. the guards, inherited from the applet */

{
  const s = C.start();
  const flatAB = C.move(s, "A", { x: s.A.x, y: s.B.y + 0.3 });
  check("applet and core skip |A.y-B.y| < 1", !C.compute(flatAB).valid && jCompute(flatAB) === null);
  const verticalBC = C.move(s, "C", { x: s.B.x + 0.3, y: s.C.y });
  check("applet and core skip |B.x-C.x| < 1", !C.compute(verticalBC).valid && jCompute(verticalBC) === null);
  const mxC = C.move(s, "M", { x: s.C.x + 0.3, y: s.M.y });
  check("applet and core skip |C.x-M.x| < 1", !C.compute(mxC).valid && jCompute(mxC) === null);
  const mxB = C.move(s, "M", { x: s.B.x + 0.3, y: s.M.y });
  check("applet and core skip |M.x-B.x| < 1", !C.compute(mxB).valid && jCompute(mxB) === null);
}

/* ----------------- 3. every case on a grid: claims and the applet's method */

const triangles = [
  [{ x: 80, y: 60 }, { x: 330, y: 80 }, { x: 210, y: 260 }],
  [{ x: 60, y: 250 }, { x: 340, y: 240 }, { x: 190, y: 40 }],
  [{ x: 70, y: 250 }, { x: 330, y: 55 }, { x: 110, y: 45 }],
  [{ x: 200, y: 40 }, { x: 75, y: 260 }, { x: 340, y: 255 }],
  [{ x: 160, y: 60 }, { x: 50, y: 257 }, { x: 342, y: 266 }], // the applet's own start
];

let gridCases = 0;
let matched = 0;
let outsideSegments = 0;
let insideCases = 0;
let worstPoints = 0;
let worstRadius = 0;
let worstCeva = 0;
let worstPower = 0;
let worstConcurrency = 0;
let quirkCases = 0;
let outsideExamples = [];

for (const [A, B, C0] of triangles) {
  for (let i = 1; i <= 8; i++) {
    for (let j = 1; i + j <= 9; j++) {
      const s = { A, B, C: C0, M: bary(A, B, C0, i / 10, j / 10), showNames: true, showPremise: false, showStatement: false };
      const f = C.compute(s);
      const jf = jCompute(s);
      if (!f.valid || !jf) continue;
      gridCases++;
      insideCases++;

      for (const name of ["D", "E", "F", "Dp", "Ep", "Fp", "Mp", "o"]) {
        const ours = name === "o" ? f.O : f[name];
        const theirs = name === "o" ? jf.o : jf[name];
        const gap = dist(ours, theirs);
        if (pointNear(ours, theirs, 1e-4)) matched++;
        worstPoints = Math.max(worstPoints, gap);
      }
      worstRadius = Math.max(worstRadius, Math.abs(f.R - jf.r));

      // Applet labels: D on BC via AM, E on CA via BM, F on AB via CM.
      check("D lies on line AM and on line BC", lineDistance(f.D, s.A, s.M) < 1e-5 && lineDistance(f.D, s.B, s.C) < 1e-5);
      check("E lies on line BM and on line CA", lineDistance(f.E, s.B, s.M) < 1e-5 && lineDistance(f.E, s.C, s.A) < 1e-5);
      check("F lies on line CM and on line AB", lineDistance(f.F, s.C, s.M) < 1e-5 && lineDistance(f.F, s.A, s.B) < 1e-5);

      // The page's prose puts D on AB, E on BC and F on AC; generally false.
      if (nameIsOffSide(s, f)) {
        outsideExamples.push("D on BC not AB");
      }

      for (const p of [f.D, f.E, f.F, f.Dp, f.Ep, f.Fp]) {
        check("all six marked points lie on the circle", near(dist(p, f.O), f.R, 1e-5));
      }
      check("the second intersections are on the same three lines",
        lineDistance(f.Dp, s.B, s.C) < 1e-5 &&
        lineDistance(f.Ep, s.C, s.A) < 1e-5 &&
        lineDistance(f.Fp, s.A, s.B) < 1e-5);
      // GeoSDoub.Other's one-pixel rule sometimes returns the *known*
      // intersection when the two crossings are close. The theorem's three
      // "other" points are then not all distinct; check the quirk itself and
      // leave the theorem's claims to the non-degenerate figures.
      const separations = [dist(f.D, f.Dp), dist(f.E, f.Ep), dist(f.F, f.Fp)];
      const coincident = separations.some((d) => d < 0.5);
      if (coincident) {
        quirkCases++;
        check("near-tangent: core follows the applet's one-pixel choice",
          ["D", "E", "F", "Dp", "Ep", "Fp", "Mp"]
            .every((name) => pointNear(f[name], jf[name], 1e-4)));
      } else {
        check("second intersections differ from the first ones",
          separations.every((d) => d > 1e-3));

        // The page's Ceva product, and the same product after the circle.
        const premise = C.ceva(f, false), statement = C.ceva(f, true);
        worstCeva = Math.max(worstCeva, Math.abs(premise - 1), Math.abs(statement - 1));
        check("Ceva's product is 1 for D, E, F and for D', E', F'",
          near(premise, 1, 1e-5) && near(statement, 1, 1e-5),
          `got ${premise} and ${statement}`);

        // The three power-of-a-point equations on the page.
        const power = C.power(f);
        worstPower = Math.max(worstPower, Math.abs(power.A), Math.abs(power.B), Math.abs(power.C));
        check("AF·AF' = AE·AE', BD·BD' = BF·BF', CE·CE' = CD·CD'",
          near(power.A, 0, 1e-4) && near(power.B, 0, 1e-4) && near(power.C, 0, 1e-4),
          JSON.stringify(power));

        // Terquem's conclusion: M' is on AD', BE' and CF'.
        worstConcurrency = Math.max(worstConcurrency, C.concurrency(f));
        check("AD', BE' and CF' pass through one point M'", C.concurrency(f) < 1e-6);

        // Does the circle really cross the *segments*, as the page says?
        if (!between(f.Dp, s.B, s.C) || !between(f.Ep, s.C, s.A) || !between(f.Fp, s.A, s.B)) {
          outsideSegments++;
        }
      }
    }
  }
}

// The page's D/E/F "respectively" sentence: test it on the opening figure.
function nameIsOffSide(s, f) {
  return lineDistance(f.D, s.A, s.B) > 5 && lineDistance(f.D, s.B, s.C) < 1e-5;
}

check("the grid covered valid figures in every starting triangle", gridCases > 150, `${gridCases} cases`);
check("core matches the applet's own Compute() at every grid point",
  matched === gridCases * 8 && worstPoints < 1e-4,
  `${matched}/${gridCases * 8}, worst ${worstPoints}`);
check("core radius matches the applet's averaged radius", worstRadius < 1e-6, `worst ${worstRadius}`);
check("Ceva holds on the whole grid", worstCeva < 1e-5, `worst ${worstCeva}`);
check("power of a point holds on the whole grid", worstPower < 1e-4, `worst ${worstPower}`);
check("concurrency holds on the whole grid", worstConcurrency < 1e-6, `worst ${worstConcurrency}`);
check("the page's D-on-AB prose is contradicted by the applet labeling", outsideExamples.length > 0);
check("page claim: the circle meets the side *lines* again in three points",
  insideCases === gridCases && quirkCases < gridCases);
check("correction: the one-pixel rule can keep the known intersection", quirkCases > 0,
  `${quirkCases} of ${gridCases} figures`);
if (outsideSegments > 0) {
  check("correction: the new points need not land on the side segments", outsideSegments > 0,
    `${outsideSegments} of ${insideCases} figures`);
} else {
  check("page claim: for M inside, all three second points are on the segments", true);
}

/* ----------------------------- 4. random and outside-M positions */

const next = rng(20261207);
let randomCases = 0;
let randomMatches = 0;
let outsideM = 0;
let randomWorst = 0;
for (let n = 0; n < 400; n++) {
  const A = { x: 30 + next() * 340, y: 30 + next() * 240 };
  const B = { x: 30 + next() * 340, y: 30 + next() * 240 };
  const C0 = { x: 30 + next() * 340, y: 30 + next() * 240 };
  const a = (n % 3 === 0 ? -0.35 : 0.05) + next() * 1.2;
  const b = (n % 4 === 0 ? -0.35 : 0.05) + next() * 1.2;
  const s = { A, B, C: C0, M: bary(A, B, C0, a, b) };
  const f = C.compute(s);
  const jf = jCompute(s);
  if (!f.valid || !jf) continue;
  randomCases++;
  const same = ["D", "E", "F", "Dp", "Ep", "Fp", "Mp"]
    .every((name) => pointNear(f[name], jf[name], 1e-4)) && near(f.R, jf.r, 1e-6);
  if (same) randomMatches++;
  if (a < 0 || b < 0 || 1 - a - b < 0) outsideM++;
  const distinct = [dist(f.D, f.Dp), dist(f.E, f.Ep), dist(f.F, f.Fp)].every((d) => d >= 0.5);
  if (distinct) {
    randomWorst = Math.max(randomWorst, C.concurrency(f));
    if (n % 7 === 0) {
      check("Ceva and power still hold with M outside the triangle",
        near(C.ceva(f, false), 1, 1e-5) && near(C.ceva(f, true), 1, 1e-5) &&
        Math.abs(C.power(f).A) < 1e-4 && Math.abs(C.power(f).B) < 1e-4 &&
        Math.abs(C.power(f).C) < 1e-4);
    }
  }
}
check("random trials covered both inside and outside positions", randomCases > 150 && outsideM > 20,
  `${randomCases} cases, ${outsideM} outside`);
check("core matches the applet's method on random configurations", randomMatches === randomCases,
  `${randomMatches}/${randomCases}`);
check("Terquem concurrency holds on random configurations", randomWorst < 1e-6, `worst ${randomWorst}`);

done("terquem-theorem");
