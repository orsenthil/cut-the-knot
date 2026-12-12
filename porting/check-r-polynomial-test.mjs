#!/usr/bin/env node
"use strict";

/*
 * Logic test for r-polynomial-test/r-polynomial-test-core.js.
 *
 *   node porting/check-r-polynomial-test.mjs
 *
 * 1. The opening position: N = 3 and the window x = -6..6, y = -4..4 for a
 *    600 x 380 picture (init() computes 4 * width / height with integer
 *    division), and the limits N = 1..11.
 * 2. The coefficients of Tk, written a second time from the bytecode of
 *    RPolynomialTestCanvas.Reset: a long[] holds (2j)!, even powers get
 *    (-1)^j/(2j)!, odd powers stay 0. Compared for every k the applet can
 *    draw (0..10), and Tk's values against the plain power sum.
 * 3. The scales and the drawing loops (RPolynomial.Value/Draw, DrawCosine),
 *    transcribed again with direct arithmetic instead of the applet's
 *    Scale.Inverse/Reverse chain, over every N and several windows.
 * 4. Every click: the hit test, the up/down side, N clamped at 1 and 11, the
 *    four bounds unlimited, and a drag as a run of presses.
 * 5. The page's claims (TaylorSeries.shtml): more terms are better near 0 but
 *    not everywhere; for large |x| the constant term 1 is the best of the
 *    drawn partial sums; the numbers are clickable and right raises.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("r-polynomial-test/r-polynomial-test-core.js", "RPolynomialTestCore");

/* ------------------------------------------------------- 1. the opening */

{
  const s = C.start({ width: 600, height: 380 });
  equal("a new picture draws N = 3 polynomials", s.n, 3);
  equal("the window is x = -6..6, y = -4..4 (600 x 380)", [s.minX, s.maxX, s.minY, s.maxY], [-6, 6, -4, 4]);
  const t = C.start({ width: 400, height: 300 });
  equal("the x extent is (4 * width) / height, integer-divided", [t.minX, t.maxX], [-5, 5]);
  check("the half width truncates: 4 * 601 / 380 = 6", C.halfX(601, 380) === 6);
  equal("N starts at 3 and stays in 1..11", [C.start({ n: 0 }).n, C.start({ n: 99 }).n, C.start({ n: 7 }).n], [1, 11, 7]);
  equal("the largest N draws degree 20", [C.degree({ n: 11 }), C.MAX_DEGREE], [20, 20]);
  equal("resetView puts the window back and keeps N", C.resetView({ ...s, n: 9, minX: -20, maxX: 3, minY: -1, maxY: 8 }, 600, 380), { n: 9, minX: -6, maxX: 6, minY: -4, maxY: 4 });
}

/* ------------------------- 2. the coefficients, from the applet's Reset */

/**
 * RPolynomialTestCanvas.Reset(boolean), as literal as the bytecode allows:
 * L3 is a long[] with L3[k] = (2k)!; each Poly[i] is a double[2i+1] whose even
 * entries are L8 / L3[j/2] with L8 = -1 when (j/2) is odd and +1 otherwise.
 * BigInt stands in for the Java long so nothing is lost to rounding.
 */
function appletReset(N) {
  const fact = [1n];
  for (let i = 1; i < N; i++) fact[i] = fact[i - 1] * BigInt(2 * i - 1) * BigInt(2 * i);
  const polys = [];
  for (let i = 0; i < N; i++) {
    const coef = new Array(2 * i + 1).fill(0);
    for (let j = 0; j < 2 * i + 1; j += 2) {
      const k = j / 2;
      coef[j] = (k % 2 === 1 ? -1 : 1) / Number(fact[k]);
    }
    polys.push(coef);
  }
  return polys;
}

{
  equal("T0 is the constant 1", C.taylor(0), [1]);
  equal("T1 is 1 - x^2/2", C.taylor(1), [1, 0, -0.5]);
  equal("T2 has x^4/24 as its leading term", C.taylor(2)[4], 1 / 24);

  const applet = appletReset(11);
  const mine = Array.from({ length: 11 }, (_, k) => C.taylor(k));
  check("Reset's long[] transcription equals taylor(k) for every k = 0..10", JSON.stringify(applet) === JSON.stringify(mine));

  let shapeOk = true;
  for (let k = 0; k <= 10; k++) {
    const c = C.taylor(k);
    if (c.length !== 2 * k + 1 || c[2 * k] === 0) shapeOk = false;
    for (let i = 1; i < c.length; i += 2) if (c[i] !== 0) shapeOk = false;
  }
  check("Tk has degree 2k and only even powers", shapeOk);

  // The plain definition: sum of (-1)^j x^(2j) / (2j)!, by powers, not Horner.
  const fact = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
  const powerSum = (k, x) => {
    let sum = 0, p = 1;
    for (let j = 0; j <= k; j++) {
      if (j > 0) p *= x * x;
      sum += (j % 2 ? -1 : 1) * p / fact(2 * j);
    }
    return sum;
  };
  let cases = 0, same = 0;
  for (let k = 0; k <= 10; k++) {
    for (const x of [-5, -2.5, -1, -0.25, 0, 0.5, 1, 3.5, 6]) {
      cases++;
      const a = C.value(C.taylor(k), x), b = powerSum(k, x);
      if (Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b))) same++;
    }
  }
  check(`Horner equals the power-sum definition in all ${cases} cases`, same === cases);

  let even = true, atZero = true;
  for (let k = 0; k <= 10; k++) {
    for (const x of [0.3, 1, 2.5, 5]) {
      if (C.value(C.taylor(k), -x) !== C.value(C.taylor(k), x)) even = false;
    }
    if (C.value(C.taylor(k), 0) !== 1) atZero = false;
  }
  check("every Tk is even, like cos", even);
  check("every Tk agrees with cos at 0: Tk(0) = 1", atZero);
}

/* The pixel of a math point, written directly from the scales' definition. */
function directValue(state, coef, px, width, height) {
  const x = state.minX + ((state.maxX - state.minX) * px) / width;
  let y = 0, p = 1;
  for (let i = 0; i < coef.length; i++) { y += coef[i] * p; p *= x; }
  return (height * (state.maxY - y)) / (state.maxY - state.minY);
}

function directCos(state, px, width, height) {
  const x = state.minX + ((state.maxX - state.minX) * px) / width;
  return (height * (state.maxY - Math.cos(x))) / (state.maxY - state.minY);
}

/** Java's (int) Math.round(double), copied here so the transcription is independent. */
function javaRound(v) {
  if (Number.isNaN(v)) return 0;
  if (v === Infinity) return -1;
  if (v === -Infinity) return 0;
  return Math.round(v);
}

/* --------------------------------- 3. the scales and the drawing loops */

{
  const extents = [-16, -10, -1, 0, 1, 10, 16];
  let pairs = 0, ends = 0, roundTrip = 0, flip = 0;
  for (const lo of extents) for (const hi of extents) {
    if (lo === hi) continue;
    for (const len of [380, 600]) {
      pairs++;
      const s = C.getScale(lo, hi, 0, len);
      if (Math.abs(C.apply(s, lo)) < 1e-9 && Math.abs(C.apply(s, hi) - len) < 1e-9) ends++;
      const inv = C.inverse(s);
      if ([lo, hi, (lo + hi) / 2].every((v) => Math.abs(C.reverse(s, C.apply(s, v)) - v) < 1e-9 && Math.abs(C.apply(inv, C.apply(s, v)) - v) < 1e-9)) roundTrip++;
      // Reset passes Point(MaxY, MinY) for y: the top is MaxY.
      const sy = C.getScale(Math.max(lo, hi), Math.min(lo, hi), 0, len);
      if (Math.abs(C.apply(sy, Math.max(lo, hi))) < 1e-9 && Math.abs(C.apply(sy, Math.min(lo, hi)) - len) < 1e-9) flip++;
    }
  }
  check(`GetScale puts lo at 0 and hi at the length in all ${pairs} extents`, ends === pairs);
  check("Scale.Reverse and Scale.Inverse undo GetScale everywhere", roundTrip === pairs);
  check("the y scale is upside down: MaxY is the top, MinY the bottom", flip === pairs);
}

{
  // RPolynomial.Value against direct arithmetic, for every N and a spread of
  // windows and pixels.
  const windows = [[-6, 6, -4, 4], [-15, 15, -10, 10], [-4, 9, -3, 2], [2, -6, 7, -1]];
  let cases = 0, same = 0, cosSame = 0;
  for (let n = 1; n <= 11; n++) {
    for (const [minX, maxX, minY, maxY] of windows) {
      const s = { n, minX, maxX, minY, maxY };
      for (const px of [0, 1, 37, 150, 300, 451, 599, 600]) {
        cases++;
        const coef = C.taylor(n - 1);
        const a = C.valueAtPixel(s, coef, px, 600, 380), b = directValue(s, coef, px, 600, 380);
        if (Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))) same++;
        const c = C.cosAtPixel(s, px, 600, 380), d = directCos(s, px, 600, 380);
        if (Math.abs(c - d) <= 1e-9 * Math.max(1, Math.abs(d))) cosSame++;
      }
    }
  }
  check(`Value equals the direct transcription in all ${cases} pixels`, same === cases);
  check(`the cosine equals the direct transcription in all ${cases} pixels`, cosSame === cases);
}

{
  // RPolynomial.Draw and DrawCosine, transcribed as their loops over points.
  function appletDraw(state, coef, width, height) {
    const out = [];
    let x = 0;
    let y1 = javaRound(directValue(state, coef, x, width, height));
    while (x < width) {
      x += 4;
      const y2 = javaRound(directValue(state, coef, x, width, height));
      if (Math.abs(y1) <= 30000 && Math.abs(y2) <= 30000) out.push([x - 4, y1, x, y2]);
      y1 = y2;
    }
    return out;
  }
  function appletCos(state, width, height) {
    const out = [];
    let x = 0, prevX = 0, prevY = 0;
    while (x <= width) {
      const y = javaRound(directCos(state, x, width, height));
      if (x > 0) out.push([prevX, prevY, x, y]);
      prevX = x;
      prevY = y;
      x += 4;
    }
    return out;
  }

  // The core follows the applet's own chain (Inverse, then Horner, then the
  // y scale); the transcription above uses the closed form. They can round a
  // pixel differently when the value lands exactly on .5, so compare the
  // segment structure exactly and the y values to within one pixel.
  function samePicture(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const [x1, y1, x2, y2] = a[i], [u1, v1, u2, v2] = b[i];
      if (x1 !== u1 || x2 !== u2 || Math.abs(y1 - v1) > 1 || Math.abs(y2 - v2) > 1) return false;
    }
    return true;
  }

  const windows = [[-6, 6, -4, 4], [-15, 15, -10, 10], [4, -6, 3, -2], [-1, 1, -1, 1]];
  let cases = 0, same = 0, exact = 0, cosSame = 0, cosLength = 0;
  for (let n = 1; n <= 11; n++) {
    for (const [minX, maxX, minY, maxY] of windows) {
      const s = { n, minX, maxX, minY, maxY };
      cases++;
      const mine = C.sample(s, 600, 380);
      const theirs = C.polys(s).map((coef) => appletDraw(s, coef, 600, 380));
      if (mine.every((segs, i) => samePicture(segs, theirs[i]))) same++;
      if (JSON.stringify(mine) === JSON.stringify(theirs)) exact++;
      const mc = C.sampleCos(s, 600, 380), tc = appletCos(s, 600, 380);
      if (samePicture(mc, tc)) cosSame++;
      if (tc.length === 150 && tc[149][2] === 600) cosLength++;
    }
  }
  check(`sample equals Draw's loop in all ${cases} pictures (${exact} exactly, the rest within a rounding pixel)`, same === cases);
  check(`sampleCos equals DrawCosine's loop for all N and windows`, cosSame === cases);
  check("the cosine is drawn from 0 to 600 in 150 segments", cosLength === cases);

  // A steep polynomial loses segments past 30000 pixels, as in the applet.
  const steep = { n: 11, minX: -15, maxX: 15, minY: -10, maxY: 10 };
  const drawn = C.sample(steep, 600, 380);
  const skipped = drawn.some((segs, i) => segs.length < Math.ceil(600 / 4) && i > 0);
  const within = drawn.every((segs) => segs.every(([, y1, , y2]) => Math.abs(y1) <= 30000 && Math.abs(y2) <= 30000));
  check("a curve past 30000 pixels loses segments, as RPolynomial.Draw does", skipped && within);

  // An empty x range divides by zero. The math x is NaN, so T1.. collapse to
  // y = 0 (Java's Math.round(NaN) is 0); T0 is the constant 1 and does not
  // read x at all: it stays at 190 - 47.5 = 142.5, rounded to 143.
  const flat = C.sample({ n: 3, minX: 3, maxX: 3, minY: -4, maxY: 4 }, 600, 380);
  check("an empty x range: T0 stays at 143 and the others collapse to 0, as Java rounds NaN to 0",
    flat[0].length === 150 && flat[0].every(([, y1, , y2]) => y1 === 143 && y2 === 143) &&
    flat.slice(1).every((segs) => segs.length === 150 && segs.every(([, y1, , y2]) => y1 === 0 && y2 === 0)));
  check("a 2D point outside the window is still a finite pixel", Number.isFinite(C.valueAtPixel({ n: 2, minX: -6, maxX: 6, minY: -4, maxY: 4 }, C.taylor(2), 600, 600, 380)));
}

/* -------------------------------------------------------- 4. every click */

{
  const box = { x: 10, y: 20, width: 31, height: 9 }; // odd width: the middle is 25.5
  let hitOk = 0, upOk = 0, valueOk = 0, total = 0;
  for (let x = 5; x <= 45; x++) {
    for (let y = 15; y <= 35; y++) {
      total++;
      const hit = x > 10 && y > 20 && x < 41 && y < 29;
      if (C.isHit(box, x, y) === hit) hitOk++;
      if (C.isUp(box, x) === (x > 25.5)) upOk++;
      // CTKNumberLim.UpdateFast: one more on the right, one less on the left.
      const p = C.press({ n: 5, minX: 0, maxX: 10, minY: 0, maxY: 10 }, { kind: "n" }, box, x, y);
      const want = hit ? (x > 25.5 ? 6 : 4) : 5;
      if (p.state.n === want && p.hit === hit && p.up === (hit && x > 25.5)) valueOk++;
    }
  }
  check(`IsHit is the strict inside test in all ${total} pixels`, hitOk === total);
  check(`IsUp is x > the middle line in all ${total} pixels`, upOk === total);
  check(`a click changes N by one, up or down, in all ${total} pixels`, valueOk === total);

  const s0 = { n: 3, minX: -6, maxX: 6, minY: -4, maxY: 4 };
  equal("N cannot go above 11", C.change({ ...s0, n: 11 }, { kind: "n", up: true }).n, 11);
  equal("N cannot go below 1", C.change({ ...s0, n: 1 }, { kind: "n", up: false }).n, 1);
  equal("N goes one step each way", [C.change(s0, { kind: "n", up: true }).n, C.change(s0, { kind: "n", up: false }).n], [4, 2]);

  let boundsOk = true;
  for (const which of ["minX", "maxX", "minY", "maxY"]) {
    const up = C.change(s0, { kind: "bound", which, up: true });
    const down = C.change(up, { kind: "bound", which, up: false });
    const far = C.change({ ...s0, [which]: 1000 }, { kind: "bound", which, up: true });
    if (up[which] !== s0[which] + 1 || down[which] !== s0[which] || far[which] !== 1001) boundsOk = false;
  }
  check("each bound goes one up and one down, with no limit", boundsOk);
  check("a click outside a number does nothing", C.press(s0, { kind: "n" }, box, 50, 25).state.n === 3);
  check("an unknown target is refused", C.change(s0, { kind: "nope" }).n === 3);

  // The page: dragging responds too. A drag is a run of presses, one step each.
  let dragged = s0;
  for (let i = 0; i < 5; i++) dragged = C.press(dragged, { kind: "bound", which: "maxY" }, box, 40, 25).state;
  check("five drag events move a bound five steps", dragged.maxY === s0.maxY + 5);
}

/* -------------------------------------------------- 5. the page's claims */

{
  // "Minimum and maximum values on the axes ... are clickable": all five
  // numbers change under a press on the right half.
  const s0 = { n: 3, minX: -6, maxX: 6, minY: -4, maxY: 4 };
  const box = { x: 0, y: 0, width: 20, height: 10 };
  const targets = [{ kind: "n" }, { kind: "bound", which: "minX" }, { kind: "bound", which: "maxX" }, { kind: "bound", which: "minY" }, { kind: "bound", which: "maxY" }];
  const changed = targets.filter((t) => {
    const after = C.press(s0, t, box, 19, 5).state;
    return JSON.stringify(after) !== JSON.stringify(s0);
  });
  check("every number on the page is clickable", changed.length === targets.length);

  // "To increase a number, click ... to the right of the central line."
  const widths = [8, 30, 31, 100];
  let right = 0, left = 0;
  for (const w of widths) {
    const b = { x: 0, y: 0, width: w, height: 10 };
    const pR = C.press(s0, { kind: "bound", which: "minY" }, b, w / 2 + 1, 5);
    const pL = C.press(s0, { kind: "bound", which: "minY" }, b, w / 2 - 1, 5);
    if (pR.up && pR.state.minY === s0.minY + 1) right++;
    if (!pL.up && pL.state.minY === s0.minY - 1) left++;
  }
  check("right of the middle line raises, left lowers, for every width", right === widths.length && left === widths.length);

  // "Partial sums with more terms provide a better approximation ... must be
  // qualified": near 0 more is better, but not everywhere.
  const err = (k, x) => Math.abs(C.value(C.taylor(k), x) - Math.cos(x));
  let maxNear = 0;
  for (let x = -2; x <= 2; x += 0.01) maxNear = Math.max(maxNear, err(10, x));
  check("T10 is within 1e-14 of cos on [-2, 2], the level of the arithmetic's rounding", maxNear < 1e-14);
  // The remainder is bounded by the next term, exactly: for T4 the truncation
  // error is far above the rounding, so the bound can be checked as it is.
  let fact10 = 1;
  for (let i = 2; i <= 10; i++) fact10 *= i;
  let boundOk = true;
  for (let x = -2; x <= 2; x += 0.01) {
    if (err(4, x) > Math.pow(Math.abs(x), 10) / fact10 + 1e-15) boundOk = false;
  }
  check("T4's error stays under the next term |x|^10/10! on [-2, 2]", boundOk);
  check("at x = 1, T10 is far better than T0", err(10, 1) < 1e-15 && err(0, 1) > 0.4);
  let worse = null;
  for (let x = 3; x <= 8 && !worse; x += 0.01) {
    for (let k = 0; k < 10; k++) if (err(k + 1, x) > err(k, x)) { worse = [x, k]; break; }
  }
  check("more terms are not always better: some higher Tk is worse than a lower one", worse !== null);

  // "For x large in absolute value ... the best approximation is given by
  // the constant term y = 1." The constant is T0 = 1; find where every drawn
  // higher partial sum is worse, and check it really is a "large x" claim.
  let last = 0;
  for (let x = 0; x <= 20; x += 0.001) {
    const e0 = err(0, x);
    for (let k = 1; k <= 10; k++) if (err(k, x) < e0) { last = x; break; }
  }
  check(`the constant term is the best drawn approximation only past |x| ~ 9.4 (found ${last.toFixed(3)})`, last > 9 && last < 10);
  let bestLarge = true;
  for (let x = 10; x <= 20; x += 0.01) {
    const e0 = err(0, x);
    for (let k = 1; k <= 10; k++) if (err(k, x) < e0) bestLarge = false;
  }
  check("for |x| in 10..20 the constant 1 is the closest of T0..T10", bestLarge);
  check("at the edge of the opening window (x = 6) a higher T is still closer than 1", err(10, 6) < err(0, 6));

  // Roots: cos is 0 exactly at pi/2 (in real arithmetic), and T10 follows it
  // closely enough to change sign there.
  check("T10(pi/2) is 0 to 1e-15", Math.abs(C.value(C.taylor(10), Math.PI / 2)) < 1e-15);
  check("T10 changes sign across pi/2, so it has a root there",
    C.value(C.taylor(10), Math.PI / 2 - 0.1) > 0 && C.value(C.taylor(10), Math.PI / 2 + 0.1) < 0);
  // The series converges to cos for every x, but slowly when |x| is large.
  check("at x = 12, T10 is far from cos while T0 is within 2", Math.abs(C.value(C.taylor(10), 12) - Math.cos(12)) > 100 && err(0, 12) <= 2);
}

done("r-polynomial-test");
