#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circle-families/two-circle-families-core.js.
 *
 *   node porting/check-two-circle-families.mjs
 *
 * The applet is a 400 by 300 canvas (its parameter info says so): foci at
 * x1 = trunc((400 - Dist*Unit)/2) and x2 = x1 + Dist*Unit, on the midline,
 * families of radii Unit, 2*Unit, ... below round(sqrt((400-x1)^2 + y0^2)),
 * and vertical lines every Unit pixels. Section 3 transcribes the three
 * pairing loops from the bytecode a second time (index arithmetic,
 * loop bounds, the parabola loop's break and sign adjustment, and the
 * canvas-rectangle test on a pair's first crossing), computing crossings
 * by subtracting the circle equations instead of the core's projection
 * formula, and compares every pair over the whole option space:
 * Unit 5..25 x Dist 1..50 x Shift -40..40, all three modes (255,300
 * layouts). The same pass checks the page's claims on every crossing.
 *
 * The page says the ellipse pairs satisfy R1 + R2 = 2c with c = Shift and
 * the hyperbola pairs |R1 - R2| = 2|c|. The bytecode says otherwise, in
 * units: ellipse radii add to Dist + Shift and hyperbola radii differ by
 * |Shift| (right minus left is Shift). At the defaults (Dist 20,
 * Shift 5) the ellipse sum is 25, not 10 — 10 units of radii could never
 * meet across foci 20 units apart. The tests below assert the bytecode
 * constants, and the maths section corrects the page.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("two-circle-families/two-circle-families-core.js", "TwoCircleFamiliesCore");
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;

/* ------------------------------------------------------- 1. rules and ranges */

{
  const s = C.start({});
  equal("the defaults are the applet panel's", [s.unit, s.dist, s.shift, s.which],
    [10, 20, 5, "ellipse"]);
  check("a fresh picture is not yet explored", C.result(s) === null && s.explored === false);
  equal("the applet's mode codes", [C.ELLIPSE, C.PARABOLA, C.HYPERBOLA], [0, 1, 2]);
  equal("the suggested canvas is 400 by 300", [C.VIRTUAL_WIDTH, C.VIRTUAL_HEIGHT], [400, 300]);
  check("Unit stops at the panel's ends",
    C.setUnit(s, 1).unit === 5 && C.setUnit(s, 99).unit === 25);
  check("Dist stops at the panel's ends",
    C.setDist(s, 0).dist === 1 && C.setDist(s, 99).dist === 50);
  check("Shift stops at the panel's ends",
    C.setShift(s, -99).shift === -40 && C.setShift(s, 99).shift === 40);
  check("fractional settings round to whole steps, as the panel's edits did",
    C.setUnit(s, 12.6).unit === 13 && C.setShift(s, -3.4).shift === -3);
  check("a non-number leaves the picture alone",
    C.setUnit(s, NaN) === s && C.setDist(s, undefined) === s && C.setShift(s, "x") === s);
  check("an unknown mode leaves the picture alone", C.setWhich(s, "circle") === s);
  check("any real change marks the demo explored, so it can end as done",
    C.result(C.setShift(s, 6)) === "done" && C.result(C.setWhich(s, "parabola")) === "done");
  check("start() clamps the same way the setters do",
    C.start({ unit: 100, dist: 0, shift: 100, which: "hyperbola" }).unit === 25 &&
    C.start({ unit: 100, dist: 0, shift: 100 }).dist === 1 &&
    C.start({ shift: 100 }).shift === 40 &&
    C.start({ which: "hyperbola" }).which === "hyperbola");
  check("the setters return new positions and leave the old one alone",
    (() => { const t = C.setDist(s, 30); return t !== s && s.dist === 20 && t.dist === 30; })());
}

/* ------------------------------------- 2. families rebuilt from the bytecode */

function appletFamilies(unit, dist) {
  const w = 400, h = 300;
  const distPx = unit * dist;
  const x1 = Math.trunc((w - distPx) / 2);
  const y0 = Math.trunc(h / 2);
  const maxR = Math.round(Math.sqrt((w - x1) * (w - x1) + y0 * y0));
  const radii = [];
  for (let r = unit; r < maxR; r += unit) radii.push(r);
  const lines = [];
  for (let x = 0; x < w; x += unit) lines.push(x);
  return {
    x1: x1, x2: x1 + distPx, y0: y0, maxR: maxR, radii: radii, lines: lines,
    focusIndex: Math.round(x1 / unit),
  };
}

{
  let badFoci = 0, badRadii = 0, badLines = 0, wrongShiftMoves = 0, combos = 0;
  for (let unit = 5; unit <= 25; unit++) {
    for (let dist = 1; dist <= 50; dist++) {
      const a = appletFamilies(unit, dist);
      const lay = C.layout(C.start({ unit: unit, dist: dist }));
      combos++;
      if (lay.x1 !== a.x1 || lay.x2 !== a.x2 || lay.y0 !== a.y0 ||
          lay.maxRadiusPx !== a.maxR || lay.focusIndex !== a.focusIndex) badFoci++;
      if (JSON.stringify(lay.radiiPx) !== JSON.stringify(a.radii)) badRadii++;
      if (JSON.stringify(lay.lineXs) !== JSON.stringify(a.lines)) badLines++;
      /* The foci are confocal for every Shift: Shift never moves them. */
      for (let shift = -40; shift <= 40; shift++) {
        const l2 = C.layout(C.start({ unit: unit, dist: dist, shift: shift }));
        if (l2.x1 !== a.x1 || l2.x2 !== a.x2 || l2.y0 !== a.y0) wrongShiftMoves++;
      }
    }
  }
  check(`${combos} Unit/Dist pairs place the foci as the bytecode does`, badFoci === 0, `${badFoci} wrong`);
  check(`${combos} Unit/Dist pairs draw the same radii in pixels`, badRadii === 0, `${badRadii} wrong`);
  check(`${combos} Unit/Dist pairs draw the same vertical lines`, badLines === 0, `${badLines} wrong`);
  check("changing Shift never moves the foci (confocal families)", wrongShiftMoves === 0, `${wrongShiftMoves} wrong`);
}

/* ------------------------------- 3. the pairing loops, transcribed afresh */

function appletIntersectCircles(c1, r1, c2, r2) {
  /* Subtract the two circle equations (the centres share a y in this
     applet, so the radical line is vertical), then solve in the first. */
  const dx = c2.x - c1.x;
  const x = (r1 * r1 - r2 * r2 + c2.x * c2.x - c1.x * c1.x) / (2 * dx);
  let disc = r1 * r1 - (x - c1.x) * (x - c1.x);
  if (disc < -1e-7) return null;
  if (disc < 0) disc = 0;
  const dy = Math.sqrt(disc);
  return [{ x: x, y: c1.y + dy }, { x: x, y: c1.y - dy }];
}

function appletIntersectCircleLine(centre, r, lineX) {
  /* Substitute x = lineX into the circle and solve the quadratic in y. */
  let disc = r * r - (lineX - centre.x) * (lineX - centre.x);
  if (disc < 0) return null;
  const dy = Math.sqrt(disc);
  return [{ x: lineX, y: centre.y + dy }, { x: lineX, y: centre.y - dy }];
}

function appletPairs(state) {
  const a = appletFamilies(state.unit, state.dist);
  const F1 = { x: a.x1, y: a.y0 }, F2 = { x: a.x2, y: a.y0 };
  const n = a.radii.length;
  const inside = (p) => p.x >= 0 && p.x < 400 && p.y >= 0 && p.y < 300;
  const pairs = [];
  if (state.which === "ellipse") {
    for (let i = 0; i < state.dist + state.shift; i++) {
      const j = state.dist - i + state.shift - 2;
      if (i < 0 || i >= n || j < 0 || j >= n) continue;
      const pts = appletIntersectCircles(F1, a.radii[i], F2, a.radii[j]);
      if (!pts || !inside(pts[0])) continue;
      pairs.push({ leftIndex: i, rightIndex: j, lineIndex: null, points: pts });
    }
  } else if (state.which === "hyperbola") {
    for (let i = 0; i < 3 * state.dist + Math.abs(state.shift); i++) {
      const j = i + state.shift;
      if (i < 0 || i >= n || j < 0 || j >= n) continue;
      const pts = appletIntersectCircles(F1, a.radii[i], F2, a.radii[j]);
      if (!pts || !inside(pts[0])) continue;
      pairs.push({ leftIndex: i, rightIndex: j, lineIndex: null, points: pts });
    }
  } else {
    const s = state.shift < 0 ? -1 : 1;
    for (let i = 0; ; i++) {
      let j = a.focusIndex + i * s + s - 2 * state.shift;
      if (s < 0) j -= 2;
      if (j * state.unit > 400) break;
      if (j < 0) break;
      if (j >= a.lines.length - 1 || i >= n - 1) continue;
      const pts = appletIntersectCircleLine(F1, a.radii[i + 1], a.lines[j + 1]);
      if (!pts) continue;
      pairs.push({ leftIndex: i + 1, rightIndex: null, lineIndex: j + 1, points: pts });
    }
  }
  return pairs;
}

/* ------------------------------ 4. the whole space: pairs and page claims */

{
  let layouts = 0, pairMismatch = 0, pointMismatch = 0;
  let ellSumBad = 0, ellEqBad = 0, ellNegPoints = 0, ellZeroOffAxis = 0;
  let hypDiffBad = 0, hypBranchBad = 0, hypZeroOffMid = 0, hypFarPoints = 0;
  let parDistBad = 0, parEqBad = 0, parLineBad = 0;
  let pageEllipseForm = 0, pageHyperbolaForm = 0, crossings = 0;

  for (let unit = 5; unit <= 25; unit++) {
    for (let dist = 1; dist <= 50; dist++) {
      for (let shift = -40; shift <= 40; shift++) {
        for (const which of ["ellipse", "parabola", "hyperbola"]) {
          const state = C.start({ unit: unit, dist: dist, shift: shift, which: which });
          const lay = C.layout(state);
          const alt = appletPairs(state);
          layouts++;
          if (lay.pairs.length !== alt.length) pairMismatch++;
          else {
            for (let k = 0; k < alt.length; k++) {
              const p = lay.pairs[k], q = alt[k];
              if (p.leftIndex !== q.leftIndex || p.rightIndex !== q.rightIndex ||
                  p.lineIndex !== q.lineIndex) pairMismatch++;
              for (let t = 0; t < 2; t++) {
                if (!near(p.points[t].x, q.points[t].x, 1e-6) ||
                    !near(p.points[t].y, q.points[t].y, 1e-6)) pointMismatch++;
              }
            }
          }
          const info = C.curveInfo(state, lay);
          if (which === "ellipse" && info.sumUnits === 2 * shift) pageEllipseForm++;
          if (which === "hyperbola" && info.absDiffUnits === 2 * Math.abs(shift)) pageHyperbolaForm++;

          for (const pair of lay.pairs) {
            if (which === "parabola") {
              if (Math.abs(Math.abs(pair.lineX - lay.directrixX) - pair.leftRadius) > 1e-9) parLineBad++;
            }
            for (const p of pair.points) {
              crossings++;
              const X = (p.x - lay.x1) / unit;         // F1 at 0, F2 at dist
              const Y = (p.y - lay.y0) / unit;
              const d1 = Math.hypot(X, Y);
              const d2 = Math.hypot(X - dist, Y);
              if (which === "ellipse") {
                if (!near(d1 + d2, dist + shift)) ellSumBad++;
                if (shift < 0) ellNegPoints++;
                if (shift === 0 && (Math.abs(Y) > 1e-9 || X < -1e-9 || X > dist + 1e-9)) ellZeroOffAxis++;
                if (shift > 0) {
                  const a2 = (dist + shift) / 2, c2 = dist / 2;
                  const b22 = a2 * a2 - c2 * c2;
                  const mid = dist / 2;
                  if (!near(((X - mid) / a2) ** 2 + (Y * Y) / b22, 1, 1e-7)) ellEqBad++;
                }
              } else if (which === "hyperbola") {
                if (!near(d2 - d1, shift)) hypDiffBad++;
                if (shift > 0 && !(X < dist / 2 - shift / 2 + 1e-7)) hypBranchBad++;
                if (shift < 0 && !(X > dist / 2 + Math.abs(shift) / 2 - 1e-7)) hypBranchBad++;
                if (shift === 0 && !near(X, dist / 2, 1e-7)) hypZeroOffMid++;
                if (Math.abs(shift) >= dist && Math.abs(Y) > 1e-9) hypFarPoints++;
              } else {
                const toDirectrix = Math.abs(p.x - lay.directrixX) / unit;
                if (!near(d1, toDirectrix)) parDistBad++;
                const fdPx = Math.abs(lay.x1 - lay.directrixX);
                if (fdPx > 1e-9 && shift !== 0) {
                  const vertexX = (lay.x1 + lay.directrixX) / 2;
                  const dirSign = lay.x1 >= lay.directrixX ? 1 : -1;
                  const lhs = (p.y - lay.y0) ** 2;
                  const rhs = 2 * fdPx * dirSign * (p.x - vertexX);
                  if (Math.abs(lhs - rhs) > 1e-6 * Math.max(1, Math.abs(rhs))) parEqBad++;
                }
              }
            }
          }
        }
      }
    }
  }

  check(`${layouts} layouts match the second transcription's pairs`, pairMismatch === 0, `${pairMismatch} wrong`);
  check("every crossing point matches the subtraction formula", pointMismatch === 0, `${pointMismatch} wrong`);
  check(`${crossings} ellipse crossings add to Dist + Shift units`, ellSumBad === 0, `${ellSumBad} wrong`);
  check("ellipse crossings satisfy the standard ((x-mid)/a)^2 + y^2/b^2 = 1", ellEqBad === 0, `${ellEqBad} wrong`);
  check("Shift below 0 gives no ellipse crossings at all", ellNegPoints === 0, `${ellNegPoints} wrong`);
  check("Shift 0 ellipse crossings lie on the foci segment", ellZeroOffAxis === 0, `${ellZeroOffAxis} wrong`);
  check("hyperbola crossings differ (right minus left) by exactly Shift units", hypDiffBad === 0, `${hypDiffBad} wrong`);
  check("a fixed Shift sign shows one hyperbola branch only", hypBranchBad === 0, `${hypBranchBad} wrong`);
  check("Shift 0 hyperbola crossings lie halfway between the foci", hypZeroOffMid === 0, `${hypZeroOffMid} wrong`);
  check("|Shift| at least Dist leaves hyperbola crossings only on the axis", hypFarPoints === 0, `${hypFarPoints} wrong`);
  check("parabola crossings are as far from F1 as from the directrix", parDistBad === 0, `${parDistBad} wrong`);
  check("parabola crossings satisfy (y-y0)^2 = 2*FD*(signed x from vertex)", parEqBad === 0, `${parEqBad} wrong`);
  check("each parabola line sits its radius away from the directrix", parLineBad === 0, `${parLineBad} wrong`);
  /* The page's forms, R1+R2 = 2*Shift and |R1-R2| = 2*|Shift|, hold for
     the applet only in degenerate coincidences, never for hyperbola
     with Shift nonzero. */
  check("the page's ellipse form 2*Shift is not the applet's sum (only Dist = Shift cases)",
    pageEllipseForm === 21 * 40, `${pageEllipseForm} combos`);
  check("the page's hyperbola form 2*|Shift| never holds for Shift nonzero",
    pageHyperbolaForm === 21 * 50, `${pageHyperbolaForm} combos (Shift = 0 only)`);
}

/* ------------------------------------------------ 5. pinned defaults and edges */

{
  const layOf = (o) => C.layout(C.start(o));
  const counts = (o) => {
    const lay = layOf(o);
    return [lay.pairs.length, C.distinctPoints(lay).length];
  };
  equal("default ellipse: 20 pairs, 40 dots", counts({}), [20, 40]);
  equal("default hyperbola: 8 pairs, 16 dots, one branch",
    counts({ which: "hyperbola" }), [8, 16]);
  equal("default parabola: 29 pairs, 57 dots (one tangent)",
    counts({ which: "parabola" }), [29, 57]);
  equal("ellipse Shift 0: 19 tangent pairs on the segment",
    counts({ shift: 0 }), [19, 19]);
  equal("hyperbola Shift 0: 9 pairs, 17 dots on the midline",
    counts({ shift: 0, which: "hyperbola" }), [9, 17]);
  equal("parabola Shift 0: 28 tangent pairs",
    counts({ shift: 0, which: "parabola" }), [28, 28]);
  equal("the largest settings draw no pairs at all",
    counts({ unit: 25, dist: 50, shift: 40 }), [0, 0]);
  check("at the defaults the ellipse sum (25) is not the page's 2*Shift (10)",
    C.curveInfo(C.start({})).sumUnits === 25 && 2 * C.DEFAULT_SHIFT === 10);
  check("at the defaults 2*Shift radii could not even meet (10 < Dist 20), yet the applet draws an ellipse",
    2 * C.DEFAULT_SHIFT < C.DEFAULT_DIST && counts({})[1] === 40);
  check("flipping Shift's sign mirrors the hyperbola branch",
    (() => {
      const plus = layOf({ which: "hyperbola", shift: 5 }).points;
      const minus = layOf({ which: "hyperbola", shift: -5 }).points;
      const lay = layOf({});
      const midX = (lay.x1 + lay.x2) / 2;
      return plus.every((p) => p.x < midX) && minus.every((p) => p.x > midX);
    })());
  check("the directrix flips side with Shift and is 2*|Shift| units out (defaults)",
    (() => {
      const a = layOf({ which: "parabola", shift: 5 });
      const b = layOf({ which: "parabola", shift: -5 });
      return a.directrixX === 0 && b.directrixX === 200 &&
        C.curveInfo(C.start({ which: "parabola", shift: 5 }), a).focusDirectrixUnits === 10 &&
        C.curveInfo(C.start({ which: "parabola", shift: -5 }), b).focusDirectrixUnits === 10;
    })());
}

/* ------------------------------------------------------------ 6. status words */

{
  const s = (o) => C.describe(C.start(o), C.layout(C.start(o)));
  check("default status names the ellipse sum and counts the dots",
    s({}).includes("25 units") && s({}).includes("40 dots"));
  check("negative-Shift ellipse status says the circles cannot meet",
    s({ shift: -5 }).includes("cannot") || s({ shift: -5 }).includes("no crossing"));
  check("hyperbola status names its one branch and the sign flip",
    s({ which: "hyperbola" }).includes("one branch") && s({ which: "hyperbola" }).includes("Flip"));
  check("parabola status names focus and directrix",
    s({ which: "parabola" }).includes("focus") && s({ which: "parabola" }).includes("directrix"));
  check("every mode's status is a sentence, never a win or a loss",
    ["ellipse", "parabola", "hyperbola"].every((w) => {
      const t = s({ which: w });
      return t.endsWith(".") && !/won|lose/i.test(t);
    }));
}

done("two-circle-families");
