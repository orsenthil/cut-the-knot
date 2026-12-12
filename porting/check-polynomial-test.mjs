#!/usr/bin/env node
"use strict";

/*
 * Logic test for polynomial-test/polynomial-test-core.js.
 *
 *   node porting/check-polynomial-test.mjs
 *
 * 1. The opening position: degree 3, four coefficients in -5..5, the window
 *    x = -15..15, y = -10..10 for a 600 x 380 picture (10 * 600 / 380 is an
 *    integer division in the applet, so 15, not 16).
 * 2. Every click: the hit test, the up/down side and the new value, for every
 *    pixel of a number box, and the degree limits 1..10.
 * 3. The applet's own methods written a second time, independently:
 *    DisplayPolynomial.Value as a power sum, GetScale/Scale.Inverse directly,
 *    and Draw as its loop over points; compared over the whole coefficient
 *    grid the sizes allow.
 * 4. The page's claims (PolynomialGraph.shtml): every number is clickable;
 *    right of the middle line raises, left lowers; dragging repeats the step.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("polynomial-test/polynomial-test-core.js", "PolynomialTestCore");

/* ------------------------------------------------------- 1. the opening */

{
  const s = C.start({ random: () => 0.5, width: 600, height: 380 });
  check("a new picture is the applet's: degree 3", C.degree(s) === 3 && s.coef.length === 4);
  equal("the random coefficients are (int)(0.5 * 11 - 5)", s.coef, [0, 0, 0, 0]);
  equal("the window is x = -15..15, y = -10..10 (600 x 380)", [s.minX, s.maxX, s.minY, s.maxY], [-15, 15, -10, 10]);
  const t = C.start({ random: () => 0.5, width: 400, height: 300 });
  equal("x extent is 10 * width / height, integer-divided", [t.minX, t.maxX], [-13, 13]);

  // Math.random() is in [0, 1): the coefficients are exactly -5..5.
  let min = Infinity, max = -Infinity;
  const r = rng(7);
  for (let i = 0; i < 5000; i++) {
    const v = C.randomCoef(r);
    min = Math.min(min, v);
    max = Math.max(max, v);
    if (!Number.isInteger(v)) check("a coefficient is an integer", false);
  }
  check("random coefficients span -4..5: (int) truncates towards zero, so -5 only at exactly 0", min === -4 && max === 5);
  check("random at 0 is -5 and just below 1 is 5", C.randomCoef(() => 0) === -5 && C.randomCoef(() => 0.999999) === 5);
  check("a given coefficient list is kept", C.start({ coef: [3, -2, 0, 1] }).coef.join() === "3,-2,0,1");
  const z = C.start({ random: () => 0.5 });
  equal("resetView puts the window back", [C.resetView({ ...z, minX: -3, maxX: 8, minY: -1, maxY: 4 }, 600, 380).minX, C.resetView({ ...z, maxY: 4 }, 600, 380).maxY], [-15, 10]);
}

/* ----------------------------------------------- 2. every click, every value */

{
  const box = { x: 10, y: 20, width: 31, height: 9 }; // odd width: the middle is 25.5
  let hitOk = 0, upOk = 0, valueOk = 0, total = 0;
  for (let x = 5; x <= 45; x++) {
    for (let y = 15; y <= 35; y++) {
      total++;
      const hit = x > 10 && y > 20 && x < 41 && y < 29;
      if (C.isHit(box, x, y) === hit) hitOk++;
      if (C.isUp(box, x) === (x > 25.5)) upOk++;
      // CTKNumber.UpdateFast: one more on the right, one less on the left.
      const p = C.press({ coef: [5, 5, 5, 5], minX: 0, maxX: 10, minY: 0, maxY: 10 }, { kind: "coef", index: 2 }, box, x, y);
      const want = hit ? (x > 25.5 ? 6 : 4) : 5;
      if (p.state.coef[2] === want && p.hit === hit && p.up === (hit && x > 25.5)) valueOk++;
    }
  }
  check(`IsHit is the strict inside test in all ${total} pixels`, hitOk === total);
  check(`IsUp is x > the middle line in all ${total} pixels`, upOk === total);
  check(`a click changes the coefficient by one, up or down, in all ${total} pixels`, valueOk === total);

  // The degree number is CTKNumberLim(1, 10): clamped at both ends, and a
  // press at a limit still redraws the coefficients, as Reset does.
  const degBox = { x: 0, y: 0, width: 20, height: 10 };
  const at = (v) => ({ coef: Array.from({ length: v + 1 }, () => 1), minX: -10, maxX: 10, minY: -10, maxY: 10 });
  const up = C.press(at(10), { kind: "degree" }, degBox, 19, 5, { random: () => 0.5 });
  check("the degree cannot go above 10", up.state.coef.length === 11 && C.degree(up.state) === 10);
  check("a press at the top still redraws the coefficients", up.state.coef.every((v) => v === C.randomCoef(() => 0.5)));
  const down = C.press(at(1), { kind: "degree" }, degBox, 1, 5, { random: () => 0.5 });
  check("the degree cannot go below 1", C.degree(down.state) === 1 && down.state.coef.every((v) => v === C.randomCoef(() => 0.5)));
  const mid = C.press(at(5), { kind: "degree" }, degBox, 19, 5, { random: () => 0.25 });
  check("a degree change regenerates the coefficients", C.degree(mid.state) === 6 && mid.state.coef.every((v) => v === C.randomCoef(() => 0.25)));
  check("a degree change keeps the window", mid.state.minX === -10 && mid.state.maxY === 10);

  // The four bounds have no limit: any integer, one step per click.
  let boundsOk = true;
  for (const which of ["minX", "maxX", "minY", "maxY"]) {
    const s0 = { coef: [1, 2], minX: -3, maxX: 4, minY: -5, maxY: 6 };
    const s1 = C.press(s0, { kind: "bound", which }, { x: 0, y: 0, width: 8, height: 8 }, 7, 4).state;
    const s2 = C.press(s1, { kind: "bound", which }, { x: 0, y: 0, width: 8, height: 8 }, 1, 4).state;
    if (s1[which] !== s0[which] + 1 || s2[which] !== s0[which]) boundsOk = false;
  }
  check("each bound goes one up and one down, with no limit", boundsOk);

  // A click outside, or on no number, does nothing.
  check("a click outside a number does nothing", C.degree(C.press(at(3), { kind: "degree" }, degBox, 30, 5).state) === 3);
  check("an unknown target is refused", C.change(at(3), { kind: "nope" }).coef.length === 4);
}

/* ------------------------- 3. the applet's methods, written a second time */

/** DisplayPolynomial.Value's polynomial part as a power sum, not Horner. */
function powerSum(coef, x) {
  let sum = 0, p = 1;
  for (let i = 0; i < coef.length; i++) {
    sum += coef[i] * p;
    p *= x;
  }
  return sum;
}

{
  // Every coefficient list of degree 1..4 over -5..5, and degree 5..10 over
  // {-5, 0, 5} (11^4 and 3^10 cases), at a spread of x values.
  const xs = [-7.5, -2, -0.25, 0, 1, 3.5];
  let cases = 0, same = 0;
  const walk = (n, coef, values, visit) => {
    if (coef.length === n) { visit(coef); return; }
    for (const v of values) walk(n, coef.concat([v]), values, visit);
  };
  const test = (coef) => {
    for (const x of xs) {
      cases++;
      if (C.value(coef, x) === powerSum(coef, x)) same++;
    }
  };
  for (let n = 2; n <= 5; n++) walk(n, [], [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5], test);
  for (let n = 6; n <= 11; n++) walk(n, [], [-5, 0, 5], test);
  check(`Horner equals the power sum in all ${cases} coefficient/x cases`, same === cases);
}

/** GetScale and Reverse written directly, without Inverse. */
function directPixel(state, px, width, height) {
  const kx = width / (state.maxX - state.minX), bx = -kx * state.minX;
  const t = (px - bx) / kx;
  const ky = height / (state.minY - state.maxY), by = -ky * state.maxY;
  let y = 0, p = 1;
  for (let i = 0; i < state.coef.length; i++) { y += state.coef[i] * p; p *= t; }
  return ky * y + by;
}

{
  // The scale maps the extent's ends to the window's ends, and Inverse undoes it.
  const extents = [-16, -10, -1, 0, 1, 10, 16];
  let pairs = 0, ends = 0, roundTrip = 0, flip = 0;
  for (const lo of extents) for (const hi of extents) {
    if (lo === hi) continue;
    for (const len of [380, 600]) {
      pairs++;
      const s = C.getScale(lo, hi, 0, len);
      if (Math.abs(C.apply(s, lo)) < 1e-9 && Math.abs(C.apply(s, hi) - len) < 1e-9) ends++;
      const inv = C.inverse(s);
      if ([lo, hi, (lo + hi) / 2].every((v) => Math.abs(C.reverse(s, C.apply(s, v)) - v) < 1e-9 && Math.abs(inv.a * (s.a * v + s.b) + inv.b - v) < 1e-9)) roundTrip++;
      // On the y axis the applet passes (MaxY, MinY): the top is MaxY.
      const sy = C.getScale(Math.max(lo, hi), Math.min(lo, hi), 0, len);
      if (Math.abs(C.apply(sy, Math.max(lo, hi))) < 1e-9 && Math.abs(C.apply(sy, Math.min(lo, hi)) - len) < 1e-9) flip++;
    }
  }
  check(`GetScale puts lo at 0 and hi at the length in all ${pairs} extents`, ends === pairs);
  check("Scale.Reverse and Scale.Inverse undo GetScale everywhere", roundTrip === pairs);
  check("the y scale is upside down: MaxY is the top, MinY the bottom", flip === pairs);
}

{
  // valueAtPixel against the direct transcription, on a grid of positions.
  const states = [];
  for (const coef of [[0, 0, 0, 0], [-5, 4, -3, 2], [1, -2], [5, 0, -1, 0, 3, -2, 1], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5]]) {
    for (const win of [[-15, 15, -10, 10], [-4, 9, -3, 2], [2, -6, 7, -1]]) {
      states.push({ coef, minX: win[0], maxX: win[1], minY: win[2], maxY: win[3] });
    }
  }
  let cases = 0, same = 0;
  for (const s of states) for (let px = 0; px <= 600; px += 25) {
    cases++;
    const a = C.valueAtPixel(s, px, 600, 380);
    const b = directPixel(s, px, 600, 380);
    if (Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))) same++;
  }
  check(`Value equals the direct transcription in all ${cases} pixels`, same === cases);
}

{
  // Draw's loop, transcribed again: sample every 4 px, skip a segment when
  // either end is past 30000, and the last x may pass the width.
  function appletDraw(state, width, height) {
    const out = [];
    let x = 0;
    let y1 = Math.round(directPixel(state, x, width, height));
    while (x < width) {
      x += 4;
      const y2 = Math.round(directPixel(state, x, width, height));
      if (Math.abs(y1) <= 30000 && Math.abs(y2) <= 30000) out.push([x - 4, y1, x, y2]);
      y1 = y2;
    }
    return out;
  }
  const states = [
    { coef: [0, 0, 0, 1], minX: -15, maxX: 15, minY: -10, maxY: 10 },
    { coef: [3, -2, 1, -4, 2], minX: -15, maxX: 15, minY: -10, maxY: 10 },
    { coef: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5], minX: -15, maxX: 15, minY: -10, maxY: 10 },
    { coef: [-1, 2], minX: 4, maxX: -6, minY: 3, maxY: -2 },
    { coef: [1, 1, 1], minX: -1, maxX: 1, minY: -1, maxY: 1 },
  ];
  let cases = 0, same = 0, skipped = 0;
  for (const s of states) for (const [w, h] of [[600, 380], [541, 300]]) {
    cases++;
    const a = C.sample(s, w, h);
    const b = appletDraw(s, w, h);
    if (JSON.stringify(a) === JSON.stringify(b)) same++;
    if (b.length < Math.ceil(w / 4)) skipped++;
  }
  check(`sample equals Draw's loop in all ${cases} pictures`, same === cases);
  check("a steep curve past 30000 pixels loses segments, as in the applet", skipped > 0);
  const flat = C.sample({ coef: [0], minX: -15, maxX: 15, minY: -10, maxY: 10 }, 600, 380);
  check("a constant polynomial is one horizontal line at its value", flat.every(([x1, y1, x2, y2]) => y1 === y2 && x2 === x1 + 4) && flat.length === 150);
}

/* ------------------------------------------------- 4. the page's claims */

{
  // "Most of the numbers - coefficients, the degree of the polynomial, the
  // minimum and maximum bounds on both x- and y-axes - are clickable."
  const s0 = { coef: [1, 2, 3, 4], minX: -15, maxX: 15, minY: -10, maxY: 10 };
  const box = { x: 5, y: 5, width: 30, height: 12 };
  const targets = [
    { kind: "coef", index: 0 }, { kind: "coef", index: 3 },
    { kind: "degree" },
    { kind: "bound", which: "minX" }, { kind: "bound", which: "maxX" },
    { kind: "bound", which: "minY" }, { kind: "bound", which: "maxY" },
  ];
  const changed = targets.filter((t) => {
    const before = JSON.stringify(t.kind === "degree" ? C.degree(s0) : t.kind === "coef" ? s0.coef[t.index] : s0[t.which]);
    const after = C.press(s0, t, box, box.x + box.width - 1, box.y + 1, { random: () => 0.5 }).state;
    const now = JSON.stringify(t.kind === "degree" ? C.degree(after) : t.kind === "coef" ? after.coef[t.index] : after[t.which]);
    return before !== now;
  });
  check("every number on the page is clickable: coefficient, degree, four bounds", changed.length === targets.length);

  // "To change a value up click ... a little to the right of the vertical
  // center line ... Clicking on the left has the opposite effect."
  const widths = [8, 30, 31, 100];
  let right = 0, left = 0, middle = 0;
  for (const w of widths) {
    const b = { x: 0, y: 0, width: w, height: 10 };
    const mid = w / 2;
    const pR = C.press(s0, { kind: "coef", index: 1 }, b, mid + 1, 5);
    const pL = C.press(s0, { kind: "coef", index: 1 }, b, mid - 1, 5);
    const pM = C.press(s0, { kind: "coef", index: 1 }, b, mid, 5);
    if (pR.up && pR.state.coef[1] === s0.coef[1] + 1) right++;
    if (!pL.up && pL.state.coef[1] === s0.coef[1] - 1) left++;
    if (!pM.up && pM.state.coef[1] === s0.coef[1] - 1) middle++;
  }
  check("right of the middle line raises, left lowers, exactly on it lowers", right === widths.length && left === widths.length && middle === widths.length);

  // "or drag the cursor to speed things up": each drag event is one step.
  let dragged = s0;
  for (let i = 0; i < 5; i++) dragged = C.press(dragged, { kind: "coef", index: 2 }, box, box.x + box.width - 1, box.y + 1).state;
  check("five drag events move a coefficient five steps", dragged.coef[2] === s0.coef[2] + 5);
}

/* --------------------------------------------------------- 5. the formula */

{
  equal("the formula lists every coefficient, highest first", C.formula({ coef: [5, 0, -1, 2] }), "P(x) = 2x³ -1x² + 0x + 5");
  equal("a negative leading term has no plus", C.formula({ coef: [-1, -2] }), "P(x) = -2x -1");
  equal("a zero leading coefficient is printed", C.formula({ coef: [1, 2, 0] }), "P(x) = 0x² + 2x + 1");
  equal("the superscript reaches ten", C.formula({ coef: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] }), "P(x) = 1x¹⁰ + 0x⁹ + 0x⁸ + 0x⁷ + 0x⁶ + 0x⁵ + 0x⁴ + 0x³ + 0x² + 0x + 0");
  equal("the terms carry the powers high to low", C.terms({ coef: [7, 8, 9] }).map((t) => t.power).join(), "2,1,0");
}

/* ------------------------------------- 6. the applet's degenerate cases */

{
  const s = { coef: [1, 2], minX: 3, maxX: 3, minY: -10, maxY: 10 };
  check("an empty x range draws nothing (the applet divides by zero here)", C.sample(s, 600, 380).length === 0 && Number.isNaN(C.valueAtPixel(s, 10, 600, 380)));
  // Lower bound above upper: the same window, seen from the other side.
  const normal = C.getScale(-6, 4, 0, 600);
  const flipped = C.getScale(4, -6, 0, 600);
  check("crossing the bounds mirrors the picture", C.apply(normal, -6) === 0 && C.apply(normal, 4) === 600 && C.apply(flipped, 4) === 0 && C.apply(flipped, -6) === 600);
  const f = { coef: [4, 1], minX: -15, maxX: 15, minY: -10, maxY: 10 };
  // At the middle pixel the math x is 0, so the height is that of c0 = 4:
  // the y scale maps 4 to 190 - (380 / 20) * 4 = 114.
  check("the y-intercept is c0, drawn on the y scale", Math.abs(C.valueAtPixel(f, 300, 600, 380) - 114) < 1e-9);
}

done("polynomial-test");
