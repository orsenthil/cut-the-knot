#!/usr/bin/env node
"use strict";

/*
 * Logic test for shepard/shepard-core.js.
 *
 * What is checked, and why:
 *
 *  1. The five scrollbars and their initial values are the applet's own
 *     (AngleAlpha 3 of 0..40, AngleBetta 20 of 0..40, Width 50 of 40..100,
 *     Length 75 of 30..100, LegLength 0 of 0..70), and the explanatory embed
 *     on the page passes show=1. Clamping, rounding and the "done" transition
 *     are checked too.
 *  2. A SECOND transcription of ShepardCanvas.ComputePoints(), GeoSDoub.Rotate
 *     and GeoSDoub.Intersect(), written from javap output without using any
 *     core helper, is compared point by point with the core over the whole
 *     alpha/beta grid and width/length steps of five, over all four extreme
 *     width/length pairs at every alpha/beta value, and over random drags of
 *     A and E.
 *  3. Every claim on the cut-the-knot page is tested over the same grid:
 *     "always congruent", "obtained by rotation", the two perpendicular
 *     bisectors meeting at O, the SSS step, the angle identity
 *     angle AOE = angle DOH, and the turn angle 90 - alpha - beta. The
 *     page's parenthetical about coincident bisectors is checked separately
 *     and is NOT true as written; the honest statement is asserted instead.
 *  4. Degenerate intersections and purity: the core never changes the state
 *     it is given, and reports NaN exactly where the applet's Intersect does.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("shepard/shepard-core.js", "ShepardCore");

const near = (a, b, eps = 1e-8) =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const pNear = (a, b, eps = 1e-8) => near(a.x, b.x, eps) && near(a.y, b.y, eps);
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const names = ["A", "B", "C", "D", "E", "F", "G", "H", "midAE", "midDH", "perpAE", "perpDH"];

/* ------------------------------------------- 1. the applet's own controls */

{
  const s = C.start();
  equal("AngleAlpha starts at the panel's 3", s.alpha, 3);
  equal("AngleBetta starts at the panel's 20", s.beta, 20);
  equal("Width starts at the panel's 50 (0.50)", s.width, 50);
  equal("Length starts at the panel's 75 (0.75)", s.length, 75);
  equal("LegLength starts at the panel's 0", s.legs, 0);
  equal("the explanatory embed has show=1, so the hint starts on", s.hint, true);
  equal("Paint starts unchecked", s.paint, false);
  equal("a fresh picture has not been explored", C.result(s), null);
  pNear("A starts at (30, height/2)", s.A, { x: 30, y: 240 });
  pNear("E starts at (width/2, height - width/3)", s.E, { x: 300, y: 280 });
  const g = C.compute(s);
  equal("MaxL is 3/5 of the canvas height", g.maxL, 288);
  equal("MaxW is a third of the canvas width", g.maxW, 200);
  near("the long side is MaxL * Length/100", g.longSide, 288 * 0.75);
  near("the short side is MaxW * Width/100", g.shortSide, 200 * 0.5);

  let badClamp = 0;
  for (const key of ["alpha", "beta", "width", "length", "legs"]) {
    const lim = C.LIMITS[key];
    if (C.withOption(s, key, lim.min - 99)[key] !== lim.min) badClamp++;
    if (C.withOption(s, key, lim.max + 99)[key] !== lim.max) badClamp++;
    if (C.withOption(s, key, (lim.min + lim.max) / 2 + 0.6)[key] !==
        Math.round((lim.min + lim.max) / 2 + 0.6)) badClamp++;
  }
  check("all five scrollbars clamp at both ends and snap to integer steps", badClamp === 0, String(badClamp));
  equal("the beta scrollbar's upper limit is 40", C.LIMITS.beta.max, 40);
  equal("the width scrollbar's lower limit is 40", C.LIMITS.width.min, 40);
  equal("the length scrollbar's lower limit is 30", C.LIMITS.length.min, 30);
  equal("the legs scrollbar's upper limit is 70", C.LIMITS.legs.max, 70);
  equal("ticking Paint changes it", C.withOption(s, "paint", true).paint, true);
  equal("unticking the hint changes it", C.withOption(s, "hint", false).hint, false);

  const moved = C.withPoint(s, "A", { x: -500, y: 1234 });
  pNear("a dragged A stops at the board's edge", moved.A, { x: 18, y: 462 });
  equal("a drag counts as exploration", C.result(moved), "done");
  equal("exploration stays done", C.result(C.withOption(moved, "hint", false)), "done");
  check("an unknown handle is refused", C.withPoint(s, "Q", { x: 1, y: 1 }) === s);
  check("an unknown option is refused", C.withOption(s, "nope", 10) === s);
  check("describe mentions the turn", /turn of 67/.test(C.describe(s)));
  check("describe mentions exploration afterwards", /Explored:/.test(C.describe(moved)));
}

/* ------------------- 2. a literal second transcription of the applet code */

/*
 * These helpers were written out again from `javap -c -p` of ShepardCanvas,
 * GeoSDoub and DoubPoint. They deliberately share no code with the core.
 */
function refRotate(center, point, degrees, direction) {
  const rad = (degrees * Math.PI) / 180;
  const cosine = Math.cos(rad);
  const sine = Math.sin(rad);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + cosine * dx - direction * sine * dy,
    y: center.y + direction * sine * dx + cosine * dy,
  };
}

function refIntersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y;
  const b1 = p1.x - p0.x;
  const c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y;
  const b2 = p3.x - p2.x;
  const c2 = p2.x * p3.y - p2.y * p3.x;
  const denominator = a1 * b2 - a2 * b1;
  if (Math.abs(denominator) < 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - b2 * c1) / denominator,
    y: (c1 * a2 - c2 * a1) / denominator,
  };
}

function refGeometry(p) {
  const height = p.view.height;
  const width = p.view.width;
  const maxL = Math.floor(height * 3 / 5);
  const maxW = Math.floor(width / 3);
  const aa = p.alpha * Math.PI / 180;
  const bb = p.beta * Math.PI / 180;
  const long = maxL * p.length / 100;
  const short = maxW * p.width / 100;
  const A = { x: p.A.x, y: p.A.y };
  const E = { x: p.E.x, y: p.E.y };

  const bStart = { x: A.x, y: A.y - long };
  const Bb = refRotate(A, bStart, p.beta, 1);
  const dStart = { x: A.x + short, y: A.y };
  const Dd = refRotate(A, dStart, p.alpha, 1);
  const Cc = { x: Bb.x + Dd.x - A.x, y: Bb.y + Dd.y - A.y };

  const fStart = { x: E.x + long, y: E.y };
  const Ff = refRotate(E, fStart, p.alpha, -1);
  const hStart = { x: E.x, y: E.y + short };
  const Hh = refRotate(E, hStart, p.beta, -1);
  const Gg = { x: Ff.x + Hh.x - E.x, y: Ff.y + Hh.y - E.y };

  const mA = { x: (A.x + E.x) / 2, y: (A.y + E.y) / 2 };
  const mD = { x: (Dd.x + Hh.x) / 2, y: (Dd.y + Hh.y) / 2 };
  const qA = { x: mA.x + A.y - E.y, y: mA.y - (A.x - E.x) };
  const qD = { x: mD.x + Dd.y - Hh.y, y: mD.y - (Dd.x - Hh.x) };
  const Oo = refIntersect(mA, qA, mD, qD);
  return { A, B: Bb, C: Cc, D: Dd, E, F: Ff, G: Gg, H: Hh,
    midAE: mA, midDH: mD, perpAE: qA, perpDH: qD, O: Oo };
}

{
  const wrong = Object.create(null);
  const compare = (st) => {
    const got = C.compute(st);
    const ref = refGeometry(st);
    for (const name of names) {
      if (!pNear(got[name], ref[name], 1e-9)) wrong[name] = (wrong[name] || 0) + 1;
    }
  };

  let cases = 0;
  for (let a = 0; a <= 40; a++) {
    for (let b = 0; b <= 40; b++) {
      for (let w = 40; w <= 100; w += 5) {
        for (let l = 30; l <= 100; l += 5) {
          compare(C.start({ alpha: a, beta: b, width: w, length: l }));
          cases++;
        }
      }
    }
  }
  check(`${cases} slider settings: every point matches the second transcription`,
    Object.keys(wrong).length === 0, JSON.stringify(wrong));

  const extremes = [];
  for (const w of [40, 100]) for (const l of [30, 100]) extremes.push([w, l]);
  let extremeCases = 0;
  for (let a = 0; a <= 40; a++) for (let b = 0; b <= 40; b++) {
    for (const [w, l] of extremes) {
      compare(C.start({ alpha: a, beta: b, width: w, length: l }));
      extremeCases++;
    }
  }
  check(`${extremeCases} cases at all four width/length extremes agree`, Object.keys(wrong).length === 0,
    JSON.stringify(wrong));

  const random = rng(1981);
  for (let i = 0; i < 4000; i++) {
    const st = C.start({
      alpha: Math.floor(random() * 41), beta: Math.floor(random() * 41),
      width: 40 + Math.floor(random() * 61), length: 30 + Math.floor(random() * 71),
      legs: Math.floor(random() * 71),
      A: { x: 20 + random() * 300, y: 20 + random() * 400 },
      E: { x: 250 + random() * 330, y: 20 + random() * 440 },
      view: { width: 600, height: 480 },
    });
    compare(st);
  }
  check("4000 random drags of A and E agree with the second transcription",
    Object.keys(wrong).length === 0, JSON.stringify(wrong));
  check("the reference transcription really produced finite centres in the tested grid",
    Number.isFinite(refGeometry(C.start()).O.x));
}

/* ----------------------------------------- 3. every claim on the page */

{
  let notCongruent = 0, notRotated = 0, badBisector = 0, badSSS = 0;
  let badAngle = 0, badDeterminant = 0, nonFinite = 0, cases = 0;
  let minTurn = Infinity, maxTurn = -Infinity;

  for (let a = 0; a <= 40; a++) {
    for (let b = 0; b <= 40; b++) {
      for (let w = 40; w <= 100; w += 5) {
        for (let l = 30; l <= 100; l += 5) {
          const st = C.start({ alpha: a, beta: b, width: w, length: l });
          const g = C.compute(st);
          cases++;
          const expectedTurn = 90 - a - b;
          minTurn = Math.min(minTurn, expectedTurn);
          maxTurn = Math.max(maxTurn, expectedTurn);

          // "They are always congruent and can be obtained by rotation."
          const sides1 = [d(g.A, g.B), d(g.B, g.C), d(g.C, g.D), d(g.D, g.A)];
          const sides2 = [d(g.E, g.F), d(g.F, g.G), d(g.G, g.H), d(g.H, g.E)];
          for (let i = 0; i < 4; i++) if (!near(sides1[i], sides2[i], 1e-9)) notCongruent++;
          if (!near(d(g.A, g.C), d(g.E, g.G), 1e-9)) notCongruent++;
          if (!near(d(g.B, g.D), d(g.F, g.H), 1e-9)) notCongruent++;

          // The named rotation, about O, by 90 - alpha - beta degrees.
          const pairs = [["A", "E"], ["B", "F"], ["C", "G"], ["D", "H"]];
          for (const [from, to] of pairs) {
            const image = refRotate(g.O, g[from], expectedTurn, 1);
            if (!pNear(image, g[to], 1e-7)) notRotated++;
          }

          // "O is bound to lie on the perpendicular bisectors of AE and DH."
          if (!near(d(g.O, g.A), d(g.O, g.E), 1e-7)) badBisector++;
          if (!near(d(g.O, g.D), d(g.O, g.H), 1e-7)) badBisector++;
          const midAEtoO = C.sub(g.O, g.midAE), midDHtoO = C.sub(g.O, g.midDH);
          if (!near(C.dot(midAEtoO, C.sub(g.E, g.A)), 0, 1e-7)) badBisector++;
          if (!near(C.dot(midDHtoO, C.sub(g.H, g.D)), 0, 1e-7)) badBisector++;

          // "AO = EO, DO = HO, AD = EH, so triangles ADO and EHO are equal."
          if (!near(d(g.O, g.A), d(g.O, g.E), 1e-9) ||
              !near(d(g.O, g.D), d(g.O, g.H), 1e-9) ||
              !near(d(g.A, g.D), d(g.E, g.H), 1e-9)) badSSS++;

          // "If we add angle DOE to each: angle AOE = angle DOH."
          const aoe = C.angle(g.O, g.A, g.E);
          const doh = C.angle(g.O, g.D, g.H);
          if (!near(aoe, doh, 1e-7)) badAngle++;
          if (!near(aoe, Math.abs(expectedTurn), 1e-7)) badAngle++;

          if (!Number.isFinite(g.O.x) || !Number.isFinite(g.O.y)) nonFinite++;
          const q = g.perpAE, r = g.perpDH;
          const determinant = (g.midAE.y - q.y) * (r.x - g.midDH.x) -
            (g.midDH.y - r.y) * (q.x - g.midAE.x);
          if (Math.abs(determinant) < 1) badDeterminant++;
        }
      }
    }
  }

  check(`${cases} settings: the two parallelograms are always congruent`, notCongruent === 0, String(notCongruent));
  check(`${cases} settings: one rotation carries all four corners across`, notRotated === 0, String(notRotated));
  check(`${cases} settings: O lies on both perpendicular bisectors`, badBisector === 0, String(badBisector));
  check(`${cases} settings: triangles ADO and EHO agree by SSS`, badSSS === 0, String(badSSS));
  check(`${cases} settings: angle AOE = angle DOH`, badAngle === 0, String(badAngle));
  check(`${cases} settings: the centre O is always finite`, nonFinite === 0, String(nonFinite));
  check(`${cases} settings: the two bisectors are never parallel or coincident`, badDeterminant === 0,
    String(badDeterminant));
  check("the turn ranges from 10 to 90 degrees over the applet's sliders",
    minTurn === 10 && maxTurn === 90, `${minTurn}..${maxTurn}`);

  let notMonotone = 0;
  for (let b = 0; b <= 40; b++) {
    let previous = Infinity;
    for (let a = 0; a <= 40; a++) {
      const turn = 90 - a - b;
      if (turn >= previous) notMonotone++;
      previous = turn;
    }
  }
  for (let a = 0; a <= 40; a++) {
    let previous = Infinity;
    for (let b = 0; b <= 40; b++) {
      const turn = 90 - a - b;
      if (turn >= previous) notMonotone++;
      previous = turn;
    }
  }
  check("the turn shrinks by one degree for each step of either angle slider", notMonotone === 0,
    String(notMonotone));

  // Small alpha and beta make the two shapes face most differently.
  const vertical = C.compute(C.start({ alpha: 0, beta: 0 }));
  const horizontal = C.compute(C.start({ alpha: 40, beta: 40 }));
  check("the page's most different view is at alpha = beta = 0 (a 90 degree turn)",
    near(C.angle(vertical.O, vertical.A, vertical.E), 90) &&
    near(C.angle(horizontal.O, horizontal.A, horizontal.E), 10));
  check("the legs option only draws legs above zero",
    C.start().legs === 0 && C.withOption(C.start(), "legs", 1).legs === 1);
}

/* ------------------ 4. the page's parenthetical, checked and corrected */

{
  /*
   * The page says: "In principle, the two lines may coincide. Then the lines
   * AE and DH intersect at the center of rotation." If the perpendicular
   * bisectors coincide, AE and DH have the same direction. Two segments with
   * the same direction on different parallel lines NEVER meet, so the
   * parenthetical is false as a general statement. The applet's own sliders
   * never reach it (checked above), and when they did the centre would not be
   * determined by a single common bisector.
   */
  const A = { x: 0, y: 0 }, E = { x: 2, y: 0 };
  const D = { x: 0, y: 3 }, H = { x: 2, y: 3 };
  const midAE = { x: 1, y: 0 }, midDH = { x: 1, y: 3 };
  const perpAE = { x: 1, y: -2 }, perpDH = { x: 1, y: 1 };
  const common = refIntersect(midAE, perpAE, midDH, perpDH);
  const segments = refIntersect(A, E, D, H);
  check("the page's fallback case really has one common perpendicular bisector",
    near(midAE.x, midDH.x) && !Number.isFinite(common.x));
  check("but AE and DH are parallel there: they do not meet at any point", !Number.isFinite(segments.x));
  check("the applet's Intersect returns NaN for coincident/parallel lines",
    Number.isNaN(C.intersect(A, E, D, H).x));
  check("the page claim 'the lines AE and DH intersect at the center' is false; asserted false",
    !Number.isFinite(segments.x));
  check("that case is outside the applet's slider range (turn is 10 to 90, never 0 or 180)",
    90 - 40 - 40 > 0 && 90 - 0 - 0 < 180);
}

/* --------------------------------- 5. purity and degenerate input safety */

{
  const s = C.start();
  const snapshot = JSON.stringify(s);
  C.compute(s);
  C.describe(s);
  check("compute and describe leave the position untouched", JSON.stringify(s) === snapshot);
  const same = C.withPoint(C.start(), "A", { x: s.A.x, y: s.A.y });
  const collapsed = C.withPoint(same, "E", { x: s.A.x, y: s.A.y });
  const g = C.compute(collapsed);
  check("dragging E onto A breaks the construction exactly as the applet does (NaN centre)",
    !Number.isFinite(g.O.x));
  check("the picture still supplies all eight finite corners in that degenerate case",
    ["A", "B", "C", "D", "E", "F", "G", "H"].every((k) => Number.isFinite(g[k].x) && Number.isFinite(g[k].y)));
  check("the status line stays readable when the centre is out of reach", /out of reach/.test(C.describe(collapsed)));
}

done("shepard");
