#!/usr/bin/env node
"use strict";

/*
 * Logic test for constructible/constructible-core.js.
 *
 *   node porting/check-constructible.mjs
 *
 * Checked exhaustively over the whole option space (every n from 2 to 124,
 * every accuracy exponent 0..5, both label states):
 *   - the opening picture and the stepper bounds;
 *   - the step lengths for the n = 4 and n = 5 examples, including the
 *     labels 5.0, 6.24, 5.5, 4.34, 3.08 shown in the n = 5 picture;
 *   - that the finished nested radical sqrt(1+sqrt(2+...+sqrt(n))) is
 *     recoverable from the last step length, and is less than 2 for every
 *     n (also spot-checked far past the applet's range);
 *   - the backward bound behind "less than 2": every tail T_k (2 <= k <= n)
 *     is less than k+1;
 *   - the geometric-mean step: each semicircle's diameter is split by an
 *     axis into lengths 1 and d, and the semicircle meets that axis at
 *     distance sqrt(d) from the origin;
 *   - that the arcs turn south, west, north, east and that their centres,
 *     radii and ends match a literal transcription of the drawing code.
 *
 * The last group transcribes the drawing method a second time, straight
 * from its bytecode: the recurrence d -> sqrt(d) + n - i - 1, the integer
 * pixel unit, the four bounding boxes, the Math.round label at the chosen
 * accuracy, labels only below n = 32, and the panel's constants
 * (n from 2 to 124, default 5; accuracy exponent 0 to 5, default 2).
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("constructible/constructible-core.js", "ConstructibleCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

/* ------------------------------------------- a literal second transcription */

// The drawing loop, transcribed operation by operation (math units where
// the original used pixels, with the pixel truncation kept separately).
function appletSteps(n) {
  const out = [];
  let d = n;
  for (let i = 0; i < n; i++) {
    out.push(d);
    d = Math.sqrt(d) + n - i - 1;
  }
  return out;
}

// The label: Math.round(d * accuracy) / accuracy, as a 32-bit float.
function appletLabelFloat(v, exp) {
  const acc = Math.pow(10, exp);
  const rounded = Math.round(v * acc);
  return Math.fround(Math.fround(rounded) / Math.fround(acc));
}

function appletLabelText(v, exp) {
  let s = appletLabelFloat(v, exp).toFixed(exp);
  if (exp > 0) s = s.replace(/0+$/, "").replace(/\.$/, ".0");
  else s += ".0";
  return s;
}

// The four arc bounding boxes on a 400x400 canvas, in pixels, transcribed
// from the four switch cases.  Returns centre and radius in math units
// (dividing pixel offsets from the origin by the integer pixel unit),
// plus that unit, so truncation can be allowed for.
function appletArcMath(n, i, d) {
  const W = 400, H = 400;
  const span = 4 * n;
  const u = Math.min(Math.trunc(W / span), Math.trunc(H / span));
  const left = Math.trunc((W - u * span) / 2);
  const top = Math.trunc((H - u * span) / 2);
  const ox = left + 2 * n * u;
  const oy = top + 2 * n * u;
  const D = Math.trunc((d + 1) * u);
  let bx, by;
  const q = i % 4;
  if (q === 0) { bx = ox - u; by = oy - Math.trunc(D / 2); }
  else if (q === 1) { bx = ox - Math.trunc(D / 2); by = oy - (D - u); }
  else if (q === 2) { bx = ox - (D - u); by = oy - Math.trunc(D / 2); }
  else { bx = ox - Math.trunc(D / 2); by = oy - u; }
  return {
    u: u,
    centreMath: { x: (bx + D / 2 - ox) / u, y: -(by + D / 2 - oy) / u },
    radiusMath: D / 2 / u,
  };
}

/* ------------------------------------------------------- 1. the start picture */

{
  const s = C.start({});
  check("the opening picture is n=5, accuracy 10^2, labels on",
    s.n === 5 && s.accuracyExp === 2 && C.accuracyOf(s) === 100 && s.labels === true);
  check("a fresh picture is not yet explored", s.explored === false);
  check("a picture is not a game: no result", C.result(s) === null);
  check("the option ranges match the panel limits",
    C.MIN_N === 2 && C.MAX_N === 124 && C.MIN_ACC_EXP === 0 && C.MAX_ACC_EXP === 5
    && C.DEFAULT_N === 5 && C.DEFAULT_ACC_EXP === 2);
  check("start() clamps out-of-range options into range",
    C.start({ n: 999 }).n === 124 && C.start({ n: 1 }).n === 2
    && C.start({ accuracyExp: 9 }).accuracyExp === 5);
}

/* ------------------------------------------ 2. steppers, typed entry, labels */

{
  const atMin = C.start({ n: 2, accuracyExp: 0, labels: false });
  check("the n stepper refuses to go below 2", C.changeN(atMin, -1) === atMin);
  check("the accuracy stepper refuses to go below 0", C.changeAccuracy(atMin, -1) === atMin);
  const atMax = C.start({ n: 124, accuracyExp: 5 });
  check("the n stepper refuses to go above 124", C.changeN(atMax, 1) === atMax);
  check("the accuracy stepper refuses to go above 5", C.changeAccuracy(atMax, 1) === atMax);
  check("steppers move by one and mark the picture explored",
    (() => { const t = C.changeN(C.start({}), 1); return t.n === 6 && t.explored === true; })());
  check("typed entries outside the range are refused",
    C.setOption(atMin, "n", 1) === atMin && C.setOption(atMin, "n", 125) === atMin
    && C.setOption(atMin, "n", 2.5) === atMin && C.setOption(atMin, "n", NaN) === atMin
    && C.setOption(atMin, "accuracyExp", -1) === atMin
    && C.setOption(atMin, "accuracyExp", 6) === atMin);
  check("typed entries inside the range are accepted",
    C.setOption(atMin, "n", 17).n === 17 && C.setOption(atMin, "accuracyExp", 4).accuracyExp === 4);
  check("setting an option leaves the old state alone",
    (() => { const a = C.start({}); C.setOption(a, "n", 9); return a.n === 5 && a.explored === false; })());
  check("reset returns to the opening picture",
    (() => { const r = C.reset(C.setOption(C.start({}), "n", 40)); return r.n === 5 && r.accuracyExp === 2 && r.labels === true; })());
  check("labels show below n=32 and not at or above it",
    C.labelsVisible(C.start({ n: 31 })) === true && C.labelsVisible(C.start({ n: 32 })) === false
    && C.labelsVisible(C.start({ n: 5, labels: false })) === false
    && C.labelsVisible(C.start({ n: 124 })) === false);
}

/* ------------------------------------- 3. the two worked examples, in labels */

{
  const five = C.steps(5);
  check("n=5 step lengths are 5, 3+sqrt5-style steps ending at 3.0843...",
    five.length === 5 && five[0] === 5 && near(five[1], Math.sqrt(5) + 4, 1e-12)
    && near(five[4], 3.084373625265516, 1e-12));
  check("n=5 labels at accuracy 100 read 5.0, 6.24, 5.5, 4.34, 3.08",
    JSON.stringify(five.map((d) => C.formatLabel(d, 2))) === JSON.stringify(["5.0", "6.24", "5.5", "4.34", "3.08"]));
  const four = C.steps(4);
  check("n=4 steps are 4, 3+sqrt(4), 2+sqrt(3+sqrt(4)), 1+sqrt(2+sqrt(3+sqrt(4)))",
    four[0] === 4 && near(four[1], 5, 1e-12) && near(four[2], 2 + Math.sqrt(5), 1e-12)
    && near(four[3], 1 + Math.sqrt(2 + Math.sqrt(5)), 1e-12));
  check("n=4 finished value is sqrt(1+sqrt(2+sqrt(3+sqrt(4))))",
    near(C.nestedRadical(4), Math.sqrt(1 + Math.sqrt(2 + Math.sqrt(3 + Math.sqrt(4)))), 1e-12));
  check("the first semicircle meets the axis at (0, sqrt(4)) = (0, 2) for n=4",
    (() => {
      const a = C.geometry(C.start({ n: 4 })).arcs[0];
      return near(Math.abs(a.interceptMath.y), 2, 1e-12) && a.interceptMath.x === 0;
    })());
  check("extending that intercept by 3 gives the second length, 5, for n=4",
    near(C.steps(4)[1], Math.sqrt(4) + 3, 1e-12));
}

/* --------------------------- 4. the recurrence and the finished number < 2 */

{
  let recurrenceBad = 0, radicalBad = 0, boundBad = 0, tailBoundBad = 0, monoBad = 0;
  let prev = -Infinity;
  for (let n = 2; n <= 124; n++) {
    const ds = C.steps(n);
    if (ds.length !== n || ds[0] !== n) recurrenceBad++;
    for (let i = 0; i + 1 < n; i++) {
      if (!near(ds[i + 1], Math.sqrt(ds[i]) + (n - i - 1), 1e-12)) recurrenceBad++;
    }
    // Independent backward evaluation of the nested radical.
    let t = Math.sqrt(n);
    for (let k = n - 1; k >= 1; k--) t = Math.sqrt(k + t);
    if (!near(C.nestedRadical(n), t, 1e-12)) radicalBad++;
    if (!near(Math.sqrt(ds[ds.length - 1]), t, 1e-12)) radicalBad++;
    if (!(t < 2)) boundBad++;
    if (!(t >= prev)) monoBad++;
    prev = t;
    // The backward bound used in the explanation: T_k < k+1 for 2 <= k <= n.
    for (let k = 2; k <= n; k++) {
      if (!(C.tail(n, k) < k + 1)) tailBoundBad++;
    }
    if (!near(C.tail(n, 1), t, 1e-12)) tailBoundBad++;
  }
  check("every step length follows d -> sqrt(d) + (counting down), n=2..124", recurrenceBad === 0, `${recurrenceBad}`);
  check("sqrt(last step) is the backward nested radical for every n=2..124", radicalBad === 0, `${radicalBad}`);
  check("the finished nested radical is less than 2 for every n=2..124", boundBad === 0, `${boundBad}`);
  check("the finished value does not decrease as n grows, n=2..124", monoBad === 0, `${monoBad}`);
  check("every tail T_k is less than k+1, and T_1 is the finished value", tailBoundBad === 0, `${tailBoundBad}`);
  check("the bound step sqrt(2k+2) < k+1 holds for 2 <= k <= 2000",
    (() => { for (let k = 2; k <= 2000; k++) if (!(Math.sqrt(2 * k + 2) < k + 1)) return false; return true; })());
  check("the finished value stays below 2 far past the panel range (n up to 2000)",
    (() => { for (let n = 125; n <= 2000; n++) if (!(C.nestedRadical(n) < 2)) return false; return true; })());
  check("the value has settled by n=124: value(124)-value(17) is under 1e-9",
    C.nestedRadical(124) - C.nestedRadical(17) < 1e-9
    && near(C.nestedRadical(124), 1.7579327566180045, 1e-12));
}

/* ------------------------------- 5. the geometric-mean step, every semicircle */

{
  let meanBad = 0, arcBad = 0, countBad = 0;
  const dirs = ["south", "west", "north", "east"];
  for (let n = 2; n <= 124; n++) {
    const g = C.geometry(C.start({ n: n }));
    if (g.arcs.length !== n) countBad++;
    if (!near(g.unit, 100 / n, 1e-12)) countBad++;
    for (const a of g.arcs) {
      const d = a.d;
      const radiusMath = (d + 1) / 2;
      // Diameter ends, centre and radius in math units.
      if (!near(C.dist(a.endsMath[0], a.centreMath), radiusMath, 1e-9)) arcBad++;
      if (!near(C.dist(a.endsMath[1], a.centreMath), radiusMath, 1e-9)) arcBad++;
      if (!near(C.dist(a.endsMath[0], a.endsMath[1]), d + 1, 1e-9)) arcBad++;
      // The diameter is split by the origin into lengths 1 and d.
      const seg = [C.dist(a.endsMath[0], { x: 0, y: 0 }), C.dist(a.endsMath[1], { x: 0, y: 0 })].sort((x, y) => x - y);
      if (!near(seg[0], 1, 1e-12) || !near(seg[1], d, 1e-9)) meanBad++;
      // The intercept lies on an axis, on the circle, at distance sqrt(d),
      // and 1 * d = sqrt(d)^2.
      const im = a.interceptMath;
      if (!(im.x === 0 || im.y === 0)) meanBad++;
      if (!near(C.dist(im, a.centreMath), radiusMath, 1e-9)) meanBad++;
      if (!near(Math.hypot(im.x, im.y), Math.sqrt(d), 1e-12)) meanBad++;
      if (!near(seg[0] * seg[1], Math.hypot(im.x, im.y) ** 2, 1e-9)) meanBad++;
      // The midpoint of the drawn arc points in the rotating direction.
      const mid = (a.startAngle + a.endAngle) / 2;
      const mx = a.centre.x + a.radius * Math.cos(mid);
      const my = a.centre.y + a.radius * Math.sin(mid);
      const want = dirs[a.i % 4];
      if (a.direction !== want) arcBad++;
      if (want === "south" && !(my > a.centre.y + a.radius * 0.99)) arcBad++;
      if (want === "north" && !(my < a.centre.y - a.radius * 0.99)) arcBad++;
      if (want === "west" && !(mx < a.centre.x - a.radius * 0.99)) arcBad++;
      if (want === "east" && !(mx > a.centre.x + a.radius * 0.99)) arcBad++;
      // Screen geometry matches the math geometry at the board's unit.
      if (!near(a.radius, radiusMath * g.unit, 1e-9)) arcBad++;
    }
  }
  check("there is one semicircle per step and the unit is 100/n, n=2..124", countBad === 0, `${countBad}`);
  check("every diameter is split 1 and d, meeting the axis at sqrt(d), n=2..124", meanBad === 0, `${meanBad}`);
  check("arcs turn south, west, north, east with matching centres and radii", arcBad === 0, `${arcBad}`);
}

/* ----------------------- 6. the whole space against the literal transcription */

{
  let stepsBad = 0, centreBad = 0, radiusBad = 0, labelBad = 0, label5Bad = 0;
  for (let n = 2; n <= 124; n++) {
    const mine = C.steps(n);
    const theirs = appletSteps(n);
    const g = C.geometry(C.start({ n: n }));
    for (let i = 0; i < n; i++) {
      if (!near(mine[i], theirs[i], 1e-12)) stepsBad++;
      const ap = appletArcMath(n, i, theirs[i]);
      const tol = 1 / ap.u + 1e-9;
      if (Math.abs(g.arcs[i].centreMath.x - ap.centreMath.x) > tol) centreBad++;
      if (Math.abs(g.arcs[i].centreMath.y - ap.centreMath.y) > tol) centreBad++;
      if (Math.abs((g.arcs[i].d + 1) / 2 - ap.radiusMath) > tol) radiusBad++;
      for (let e = 0; e <= 5; e++) {
        if (e <= 4) {
          if (C.formatLabel(theirs[i], e) !== appletLabelText(theirs[i], e)) labelBad++;
        } else if (Math.abs(C.labelValue(theirs[i], e) - appletLabelFloat(theirs[i], e)) > 2 / Math.pow(10, e)) {
          // At five places on the largest lengths the 32-bit float label can
          // wobble in its last digit; the decimal rounding is the intended one.
          label5Bad++;
        }
      }
    }
  }
  check("step lengths match the literal transcription for every n=2..124", stepsBad === 0, `${stepsBad}`);
  check("arc centres match the transcription (within its pixel truncation)", centreBad === 0, `${centreBad}`);
  check("arc radii match the transcription (within its pixel truncation)", radiusBad === 0, `${radiusBad}`);
  check("labels match the transcription exactly at accuracies 1..10^4", labelBad === 0, `${labelBad}`);
  check("labels at accuracy 10^5 agree within two last-place units", label5Bad === 0, `${label5Bad}`);
  check("accuracy 1 = 10^0 labels whole lengths with one decimal kept",
    C.formatLabel(5, 0) === "5.0" && C.formatLabel(6.236, 0) === "6.0");
  check("the status line quotes the value and the n=32 label cut-off",
    /less than 2/.test(C.describe(C.start({ n: 5 })))
    && /n = 32/.test(C.describe(C.start({ n: 40 }))));
}

done("constructible");
