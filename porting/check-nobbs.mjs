#!/usr/bin/env node
"use strict";

/*
 * Logic test for nobbs/nobbs-core.js.
 *
 *   node porting/check-nobbs.mjs
 *
 * First it re-transcribes the applet's own arithmetic from the bytecode
 * (NobbsCanvas.GetTangent, DrawConfiguration, GeoSDoub.Intersect) and compares
 * it with the core on every ordered triple of contact angles on a 10-degree
 * grid, with several circle centres and radii. Then it checks the three
 * claims on the cut-the-knot page — collinear Nobbs points, concurrent
 * cevians at the Gergonne point, and the Gergonne line as the polar of that
 * point — with exact crossings over the whole corpus, plus the equilateral
 * exception and the applet's drags and checkboxes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nobbs/nobbs-core.js", "NobbsCore");

/* --------------- a second, literal transcription of the Java bytecode ------ */

const nanPoint = { x: NaN, y: NaN };
function near(p, q, tol = 1e-7) {
  if (!p || !q) return !p && !q;
  if (Number.isNaN(p.x) || Number.isNaN(q.x)) return Number.isNaN(p.x) && Number.isNaN(q.x) &&
    Number.isNaN(p.y) && Number.isNaN(q.y);
  return Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
}

/** NobbsCanvas.GetTangent(P): P.x - (P.y - C.y), P.y + (P.x - C.x). */
function appletTangent(P, circle) {
  return {
    a: P,
    b: { x: P.x - (P.y - circle.y), y: P.y + (P.x - circle.x) },
  };
}

/** GeoSDoub.Intersect(a,b,c,d) with its |det| < 1 parallel test. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { ...nanPoint };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
const appletLines = (l, m) => appletIntersect(l.a, l.b, m.a, m.b);

/** NobbsCanvas.DrawConfiguration, in the bytecode's own order and names. */
function appletDrawing(s) {
  const O = s.O;
  const LA = appletTangent(s.A, O), LB = appletTangent(s.B, O), LC = appletTangent(s.C, O);
  const AP = appletLines(LB, LC);
  const BP = appletLines(LC, LA);
  const CP = appletLines(LA, LB);
  // The method's guard: if any outer corner is NaN or infinite, no drawing.
  const usable = [AP, BP, CP].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!usable) return { drawn: false, AP, BP, CP };
  const AQ = appletIntersect(s.C, s.A, CP, AP);
  const BQ = appletIntersect(s.A, s.B, AP, BP);
  const CQ = appletIntersect(s.B, s.C, BP, CP);
  const G = appletIntersect(s.A, AP, s.B, BP); // computed only if GergonnePoint
  const dAQBQ = Math.hypot(AQ.x - BQ.x, AQ.y - BQ.y);
  const axis = dAQBQ > 5 ? [AQ, BQ] : [AQ, CQ];
  const axisUsable = axis.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  return { drawn: true, LA, LB, LC, AP, BP, CP, AQ, BQ, CQ, G, axis, axisUsable };
}

/* ------------------------------------------------------ the test corpus --- */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const onCircle = (O, r, a) => ({ x: O.x + r * Math.cos(a), y: O.y + r * Math.sin(a) });

function configuration(O, r, angles, flags) {
  const s = C.start({ ...flags });
  s.O = { ...O };
  s.R = { x: O.x - r, y: O.y };
  // Set the contact points directly on the requested circle.
  s.A = onCircle(O, r, angles[0]);
  s.B = onCircle(O, r, angles[1]);
  s.C = onCircle(O, r, angles[2]);
  return s;
}

const centres = [
  { x: 170, y: 210 }, { x: 260, y: 225 }, { x: 60, y: 40 }, { x: 400, y: 350 },
];
const radii = [12, 45, 80];
const corpus = [];
const step = Math.PI / 18; // 10 degrees
for (let i = 0; i < 36; i++) {
  for (let j = i + 1; j < 36; j++) {
    for (let k = j + 1; k < 36; k++) {
      const t = i * step, u = j * step, v = k * step;
      // Skip exactly parallel tangents and exactly collinear contact points:
      // the applet declares them NaN, and they are tested separately below.
      if (Math.abs(i - j - 18) < 1 || Math.abs(j - k - 18) < 1 ||
          Math.abs(k - i - 18) < 1 || (j - i === 18 && k - j === 18)) continue;
      const O = centres[(i + j + k) % centres.length];
      const r = radii[(i + 2 * j + 3 * k) % radii.length];
      corpus.push(configuration(O, r, [t, u, v], {
        showNames: (i % 2) === 0,
        magicAxis: (j % 2) === 0,
        gergonnePoint: (k % 2) === 0,
      }));
    }
  }
}
// Random permutations of the labels and non-grid angles, so AP/BP/CP are
// exercised in both cyclic orders as well.
for (let n = 0; n < 2000; n++) {
  const O = { x: rnd(40, 480), y: rnd(40, 410) };
  const r = rnd(12, 100);
  const a = [rnd(0, Math.PI * 2), rnd(0, Math.PI * 2), rnd(0, Math.PI * 2)];
  corpus.push(configuration(O, r, a, {
    showNames: n % 2 === 0, magicAxis: n % 3 === 0, gergonnePoint: n % 4 === 0,
  }));
}

/* ------------------------------------------------------------- 1. the start */

{
  const s = C.start();
  equal("applet's opening centre", [C.round(s.O.x), C.round(s.O.y)], [170, 210]);
  equal("applet's radius point", [C.round(s.R.x), C.round(s.R.y)], [125, 210]);
  equal("applet's radius, min(520,450)/10", C.radius(s), 45);
  equal("contact points at 0, 90 and 240 degrees",
    [s.A, s.B, s.C].map((p) => [C.round(p.x), C.round(p.y)]),
    [[215, 210], [170, 255], [147.5, 171.029]]);
  check("the three checkboxes are off on the page with ShowNames=0",
    !s.showNames && !s.magicAxis && !s.gergonnePoint);
  check("a fresh picture is not finished", C.result(s) === null);
  equal("the five points, three checkboxes and reset are available",
    C.legalMoves(s).map((m) => m.name || m.type), ["A", "B", "C", "O", "R", "showNames", "magicAxis", "gergonnePoint", "reset"]);
}

/* -------------------------------- 2. the tangents and the applet's drawing */

let compared = 0, drawn = 0, axisMatches = 0, fallbackCases = 0;
for (const s of corpus) {
  const d = appletDrawing(s);
  const g = C.compute(s);
  if (!near(g.vertices.AP, d.AP) || !near(g.vertices.BP, d.BP) ||
      !near(g.vertices.CP, d.CP)) {
    check("outer corners match the bytecode", false, JSON.stringify(s));
    break;
  }
  compared++;
  if (!d.drawn) {
    check("the core also refuses to draw a degenerate configuration", !g.valid);
    continue;
  }
  drawn++;
  if (!near(g.nobbs.B2, d.AQ) || !near(g.nobbs.C2, d.BQ) || !near(g.nobbs.A2, d.CQ) ||
      !near(g.G, d.G)) {
    check("Nobbs points and G match the bytecode", false, JSON.stringify(s));
    break;
  }
  const axis = g.magicAxis;
  if (!d.axisUsable) {
    check("no usable axis when the bytecode has no usable axis",
      !axis.every(C.finite));
  } else {
    if (!axis || !near(axis[0], d.axis[0]) || !near(axis[1], d.axis[1])) {
      check("the magenta axis uses the applet's two points", false, JSON.stringify(s));
      break;
    }
    axisMatches++;
  }
  if (Number.isFinite(d.AQ.x) && Number.isFinite(d.BQ.x) &&
      Math.hypot(d.AQ.x - d.BQ.x, d.BQ.y - d.AQ.y) <= 5) fallbackCases++;
}
check("every corpus position matches the applet's own construction", compared === corpus.length);
check("the applet draws most of the corpus", drawn > corpus.length * 0.9);
check("the magenta axis matches in every drawn case", axisMatches > 0);
check("the applet's A''-fallback branch is exercised", fallbackCases > 0,
  `fallback cases: ${fallbackCases}`);

/* The tangent really is perpendicular to the radius at every contact point. */
{
  let worst = 0;
  for (const s of corpus) {
    for (const name of C.CONTACT) {
      const t = C.tangentLine(s[name], s.O);
      const radiusVector = C.sub(s[name], s.O);
      const tangentVector = C.sub(t.b, t.a);
      const cos = C.dot(radiusVector, tangentVector) /
        (Math.hypot(radiusVector.x, radiusVector.y) * Math.hypot(tangentVector.x, tangentVector.y));
      worst = Math.max(worst, Math.abs(cos));
    }
  }
  check("all tangents are perpendicular to their radius", worst < 1e-12, `max cos ${worst}`);
}

/* ------------------------------- 3. the page's three claims, exhaustively */

{
  let checked = 0, maxCol = 0, maxConc = 0, maxPolar = 0;
  for (const s of corpus) {
    const r = C.residuals(s);
    if (!C.compute(s).valid) continue;
    const e = C.exactConfiguration(s);
    const bounded = [e.A2, e.B2, e.C2].every((p) =>
      p && Math.abs(p.x) < 1e6 && Math.abs(p.y) < 1e6);
    if (!bounded || !Number.isFinite(r.collinearity)) continue;
    checked++;
    maxCol = Math.max(maxCol, r.collinearity);
    maxConc = Math.max(maxConc, r.concurrency);
    maxPolar = Math.max(maxPolar, r.polar);
  }
  check("collinearity checked over the whole corpus", checked > corpus.length * 0.8,
    `${checked} of ${corpus.length}`);
  check("A'', B'' and C'' are collinear", maxCol < 1e-6, `max distance ${maxCol}`);
  check("the cevians AA', BB', CC' meet at one point (Gergonne point)",
    maxConc < 1e-6, `max spread ${maxConc}`);
  check("the Gergonne line is the polar of the Gergonne point in the incircle",
    maxPolar < 1e-8, `max relative residual ${maxPolar}`);
  console.log(`     corpus ${corpus.length}, theorem cases ${checked}, ` +
    `max collinearity ${maxCol.toExponential(2)}, concurrency ${maxConc.toExponential(2)}, ` +
    `polar ${maxPolar.toExponential(2)}`);
}

/* ------------------------------- 4. the equilateral exception on the page */

{
  const O = { x: 170, y: 210 };
  for (const base of [0, 0.7, 2.3]) {
    const s = configuration(O, 45, [base, base + 2 * Math.PI / 3, base + 4 * Math.PI / 3], {});
    const d = appletDrawing(s);
    check("an equilateral contact triangle makes its outer triangle equilateral",
      C.equilateral(s));
    const sides = [C.dist(d.AP, d.BP), C.dist(d.BP, d.CP), C.dist(d.CP, d.AP)];
    check("the outer triangle's three sides are equal",
      Math.max(...sides) - Math.min(...sides) < 1e-6);
    check("the applet draws the outer triangle but no Nobbs point when equilateral",
      d.drawn && [d.AQ, d.BQ, d.CQ].every((p) => Number.isNaN(p.x)) && !C.compute(s).valid);
    check("the Gergonne point of an equilateral triangle is its centre",
      near(d.G, O, 1e-6));
  }
  // A tiny perturbation makes the line finite but very far away.
  const nearEq = configuration(O, 45, [0, 2 * Math.PI / 3 + 1e-3, 4 * Math.PI / 3], {});
  const d = appletDrawing(nearEq);
  check("near equilateral the crossings return, far outside the board",
    d.drawn && [d.AQ, d.BQ, d.CQ].every((p) => Number.isFinite(p.x)) &&
    [d.AQ, d.BQ, d.CQ].some((p) => Math.abs(p.x) > 500 || Math.abs(p.y) > 500));
  check("the near-equilateral line is still the polar of G",
    C.residuals(nearEq).polar < 1e-8);
}

/* ------------------------------------------- 5. drags, checkboxes and reset */

{
  const s = C.start();
  const movedO = C.move(s, { type: "point", name: "O", point: { x: 190, y: 230 } });
  check("dragging O translates the circle, radius handle and all contacts",
    movedO.O.x - s.O.x === 20 && movedO.O.y - s.O.y === 20 &&
    C.dist(movedO.A, movedO.B) === C.dist(s.A, s.B) &&
    C.dist(movedO.O, movedO.R) === C.dist(s.O, s.R));
  const movedR = C.move(s, { type: "point", name: "R", point: { x: 80, y: 210 } });
  check("dragging R changes the radius and slides the contacts along the radii",
    C.round(C.radius(movedR)) === 90 &&
    C.CONTACT.every((n) => Math.abs(C.dist(movedR[n], movedR.O) - 90) < 1e-9));
  check("dragging a contact point keeps it on the circle",
    Math.abs(C.dist(C.move(s, { type: "point", name: "A", point: { x: 300, y: 300 } }).A, s.O) - 45) < 1e-9);
  check("a zero or negative radius is refused",
    C.move(s, { type: "point", name: "R", point: { x: 170, y: 210 } }) === null);
  check("unknown names and malformed moves are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 0 } }) === null &&
    C.move(s, { type: "toggle", name: "nope", value: true }) === null &&
    C.move(s, null) === null);
  const checked = C.move(s, { type: "toggle", name: "magicAxis", value: true });
  check("the checkboxes take the applet's absolute checked state",
    checked.magicAxis && !checked.showNames && !checked.gergonnePoint);
  const reset = C.move(checked, { type: "reset" });
  check("reset restores the picture but keeps the checkbox choices",
    reset.magicAxis && !reset.showNames && !reset.gergonnePoint &&
    C.round(C.radius(reset)) === 45 && reset.O.x === 170);
  check("an explored illustration reports 'done', never a win or a loss",
    C.result(reset) === "done" && C.result(s) === null);
  check("a drag is counted only once", reset.moves === 2);
}

done("nobbs");
