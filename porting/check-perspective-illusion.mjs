#!/usr/bin/env node
"use strict";

/*
 * Logic test for perspective-illusion/perspective-illusion-core.js.
 *
 *   node porting/check-perspective-illusion.mjs
 *
 * Section 2 is a literal second transcription of PerspectiveIllusionCanvas,
 * written straight from `javap -c -p`: the constructor's starting values, and
 * reset() and Draw() with their integer divisions and their four -1..1 loops.
 * It is compared with the core over the WHOLE parameter space of both
 * scrollbars (N = 5..30, Diff = 0..400) at four canvas sizes.
 *
 * The page at cut-the-knot.org says this is "very much the Ponzo illusion"
 * and that "same size objects may appear as different if placed on a
 * perspective drawing". What a person sees cannot be checked by a program.
 * What can be measured - and is measured here in every one of those 10,426
 * settings - is the geometry that produces the illusion: the fan lines are
 * straight and evenly spaced, they converge to the right exactly when Diff is
 * positive, and the red square has four equal sides, right angles and the
 * same size and position in every setting.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("perspective-illusion/perspective-illusion-core.js", "PerspectiveIllusionCore");

const N_VALUES = [];
for (let n = C.N_MIN; n <= C.N_MAX; n++) N_VALUES.push(n);
const D_VALUES = [];
for (let d = C.DIFF_MIN; d <= C.DIFF_MAX; d++) D_VALUES.push(d);

/* ------------------------------ the applet's own computation, transcribed */

/*
 * PerspectiveIllusionCanvas, as javap prints it. The canvas size is the
 * applet's (WIDTH, HEIGHT); the two scrollbars set N and Diff.
 *
 *   PerspectiveIllusionCanvas(PerspectiveIllusion parent) {
 *     m_bInitialized = false;
 *     N = 25; Diff = 400;
 *     ... BCOLOR / FCOLOR ...
 *   }
 *
 *   public void reset() {
 *     Dimension d = getSize();
 *     LSide = 3 * d.height / 2 / (N - 1);
 *     YL0 = (d.height - LSide * (N - 1)) / 2;
 *     RSide = (3 * d.height / 2 - Diff) / (N - 1);
 *     YR0 = (d.height - RSide * (N - 1)) / 2;
 *   }
 *
 *   private void Draw(Graphics g) {
 *     Dimension d = getSize();
 *     g.setColor(getForeground());
 *     for (int i = 0; i < N; i++)
 *       g.drawLine(0, YL0 + LSide * i, d.width, YR0 + RSide * i);
 *     int size = 3 * Math.min(d.width, d.height) / 5;
 *     int cx = (d.width - size) / 2;
 *     int cy = (d.height - size) / 2;
 *     g.setColor(Color.red);
 *     for (int i = -1; i < 2; i++)
 *       g.drawLine(cx - 1, cy + i, cx + 1 + size, cy + i);
 *     for (int i = -1; i < 2; i++)
 *       g.drawLine(cx + i + size, cy - 1, cx + i + size, cy + 1 + size);
 *     for (int i = -1; i < 2; i++)
 *       g.drawLine(cx + 1 + size, cy + i + size, cx - 1, cy + i + size);
 *     for (int i = -1; i < 2; i++)
 *       g.drawLine(cx + i, cy + 1 + size, cx + i, cy - 1);
 *   }
 */
function applet(N, Diff, width, height) {
  // Java's int division: truncation towards zero, also for negative values.
  const jdiv = (a, b) => Math.trunc(a / b);

  const LSide = jdiv(jdiv(3 * height, 2), N - 1);
  const YL0 = jdiv(height - LSide * (N - 1), 2);
  const RSide = jdiv(jdiv(3 * height, 2) - Diff, N - 1);
  const YR0 = jdiv(height - RSide * (N - 1), 2);

  const fan = [];
  for (let i = 0; i < N; i++) {
    fan.push([0, YL0 + LSide * i, width, YR0 + RSide * i]);
  }

  const size = jdiv(3 * Math.min(width, height), 5);
  const cx = jdiv(width - size, 2);
  const cy = jdiv(height - size, 2);
  const square = [];
  for (let i = -1; i < 2; i++) square.push([cx - 1, cy + i, cx + 1 + size, cy + i]);
  for (let i = -1; i < 2; i++) square.push([cx + i + size, cy - 1, cx + i + size, cy + 1 + size]);
  for (let i = -1; i < 2; i++) square.push([cx + 1 + size, cy + i + size, cx - 1, cy + i + size]);
  for (let i = -1; i < 2; i++) square.push([cx + i, cy + 1 + size, cx + i, cy - 1]);

  return { LSide, YL0, RSide, YR0, size, cx, cy, fan, square };
}

/** Everything the applet paints, stripped of names, for an exact comparison. */
function corePicture(state, canvas) {
  const L = C.layout(state, canvas);
  const sq = L.square;
  return {
    LSide: L.LSide, YL0: L.YL0, RSide: L.RSide, YR0: L.YR0,
    size: sq.side, cx: sq.cx, cy: sq.cy,
    fan: L.fan.map((ln) => [ln.x1, ln.y1, ln.x2, ln.y2]),
    square: sq.lines.map((ln) => [ln.x1, ln.y1, ln.x2, ln.y2]),
  };
}

const samePicture = (state, canvas) =>
  JSON.stringify(corePicture(state, canvas)) ===
  JSON.stringify(applet(state.N, state.Diff, canvas.width, canvas.height));

/* ------------------------------------------------- 1. the sliders and ranges */

{
  equal("a new picture is N=25 lines and Diff=400", C.start(), { N: 25, Diff: 400 });
  check("the scrollbar ranges are the applet's: N 5..30, Diff 0..400",
    C.N_MIN === 5 && C.N_MAX === 30 && C.DIFF_MIN === 0 && C.DIFF_MAX === 400 &&
    C.N_DEFAULT === 25 && C.DIFF_DEFAULT === 400);
  check("the canvas is the applet's default 400x300", C.WIDTH === 400 && C.HEIGHT === 300);
  equal("values outside a scrollbar's range are clamped, never used",
    C.start({ N: 99, Diff: -5 }), { N: 30, Diff: 0 });
  equal("N=1 is impossible, so reset() never divides by zero", C.start({ N: 1 }), { N: 5, Diff: 400 });
  equal("fractional and string values become integers",
    C.start({ N: 12.9, Diff: "123" }), { N: 12, Diff: 123 });
  check("withSetting returns a new position and leaves the old one alone", (() => {
    const s = C.start();
    const t = C.withSetting(s, "Diff", 0);
    return s.Diff === 400 && t.Diff === 0 && t.N === s.N && s !== t;
  })());
  check("an illustration has no win and no loss", C.result(C.start()) === null);
}

/* ------- 2. the whole drawing, against the bytecode second, exhaustively --- */

{
  const sizes = [
    { width: 400, height: 300 }, // the applet's default canvas
    { width: 500, height: 400 },
    { width: 320, height: 240 },
    { width: 375, height: 281 }, // phone-ish aspect
  ];
  let compared = 0;
  let ok = true;
  let firstMismatch = null;
  for (const size of sizes) {
    for (const N of N_VALUES) {
      for (const Diff of D_VALUES) {
        const state = { N, Diff };
        if (!samePicture(state, size)) {
          ok = false;
          if (!firstMismatch) firstMismatch = { N, Diff, size };
        }
        compared++;
      }
    }
  }
  check(`core and bytecode agree on all ${compared} (N, Diff, canvas) cases`, ok,
    firstMismatch ? `first mismatch at ${JSON.stringify(firstMismatch)}` : "");
  check("the comparison really covered both scrollbars completely",
    compared === sizes.length * (C.N_MAX - C.N_MIN + 1) * (C.DIFF_MAX - C.DIFF_MIN + 1));
}

/* ------------------------------- 3. the page's claims, measured numerically */

{
  // "same size objects may appear as different if placed on a persective
  // drawing": the square's size and place are the same in EVERY setting,
  // while the fan around it changes. These are the 10,426 settings of both
  // scrollbars at the applet's 400x300 canvas.
  const canvas = { width: 400, height: 300 };
  let allClaims = true;
  let squareFixed = true;
  let noNaN = true;
  let vanishingOk = true;
  const firstSquare = JSON.stringify(C.square({ N: C.N_MIN, Diff: C.DIFF_MIN }, canvas));
  const firstFan = JSON.stringify(C.fan({ N: C.N_MIN, Diff: C.DIFF_MIN }, canvas));
  let fanEverChanged = false;
  for (const N of N_VALUES) {
    for (const Diff of D_VALUES) {
      const state = { N, Diff };
      const cl = C.claims(state, canvas);
      if (!Object.values(cl).every(Boolean)) allClaims = false;
      if (JSON.stringify(C.square(state, canvas)) !== firstSquare) squareFixed = false;
      const m = C.metrics(state, canvas);
      if (![m.LSide, m.YL0, m.RSide, m.YR0].every(Number.isFinite)) noNaN = false;
      // Where do neighbouring fan lines meet? The gap at x is
      // (LSide - RSide) * (1 - x / width), so all lines meet at
      // x = width * LSide / (LSide - RSide), unless the lines are parallel.
      if (m.RSide < m.LSide) {
        const xv = m.width * m.LSide / (m.LSide - m.RSide);
        const yAt = (ln) => ln.y1 + (ln.y2 - ln.y1) * (xv / m.width);
        const top = C.fan(state, canvas)[0];
        const bottom = C.fan(state, canvas)[m.N - 1];
        if (xv <= m.width || Math.abs(yAt(top) - yAt(bottom)) > 1e-9) vanishingOk = false;
      }
      if (JSON.stringify(C.fan(state, canvas)) !== firstFan) fanEverChanged = true;
    }
  }
  check("every claim holds in all 10,426 settings: straight, evenly spaced lines and a true square",
    allClaims);
  check("the red square is identical in all 10,426 settings (size 180 at (110, 60))",
    squareFixed && firstSquare === JSON.stringify(C.square(C.start(), canvas)));
  check("the fan does change with the sliders while the square does not", fanEverChanged);
  check("no setting produces NaN or Infinity", noNaN);
  check("with H=300 every pair of fan lines meets beyond the right edge", vanishingOk);
}

{
  // "this is very much the Ponzo illusion": converging lines are the depth
  // cue. With Diff=0 the two spacings are equal, so the lines are exactly
  // horizontal; with Diff>0 the right spacing is never wider than the left.
  const canvas = { width: 400, height: 300 };
  let horizontal = true;
  let narrowerRight = true;
  let monotone = true;
  let leftIndependent = true;
  for (const N of N_VALUES) {
    const leftGap = C.metrics({ N, Diff: 0 }, canvas).LSide;
    let previous = Infinity;
    for (const Diff of D_VALUES) {
      const m = C.metrics({ N, Diff }, canvas);
      if (Diff === 0 && !C.fan({ N, Diff: 0 }, canvas).every((ln) => ln.y1 === ln.y2)) horizontal = false;
      if (m.RSide * (m.N - 1) > m.LSide * (m.N - 1)) narrowerRight = false;
      if (m.RSide > previous) monotone = false;
      if (m.LSide !== leftGap) leftIndependent = false;
      previous = m.RSide;
    }
  }
  check("Diff=0 makes every line horizontal, for every N", horizontal);
  check("the right-hand spread is never wider than the left-hand spread", narrowerRight);
  check("increasing Diff never widens the right gap (it is monotone)", monotone);
  check("the left gap depends on N and the height only, never on Diff", leftIndependent);
}

{
  // The integer divisions quantize: the slider moves by 1 but the picture
  // only changes when a gap crosses a whole pixel. With 25 lines the right
  // gap stays 18 for Diff 0..18 and first drops at 19.
  const canvas = { width: 400, height: 300 };
  const gaps = [];
  for (let d = 0; d <= 18; d++) gaps.push(C.metrics({ N: 25, Diff: d }, canvas).RSide);
  check("with 25 lines the right gap is still 18 for Diff 0..18",
    gaps.every((g) => g === 18));
  check("with 25 lines the right gap first drops to 17 at Diff=19",
    C.metrics({ N: 25, Diff: 18 }, canvas).RSide === 18 &&
    C.metrics({ N: 25, Diff: 19 }, canvas).RSide === 17);
  const distinct = new Set(D_VALUES.map((d) => C.metrics({ N: 25, Diff: d }, canvas).RSide));
  check("with 25 lines the right gap takes exactly 17 values, 18 down to 2", (() => {
    const sorted = [...distinct].sort((a, b) => b - a);
    return sorted.length === 17 && sorted[0] === 18 && sorted[16] === 2;
  })());
}

{
  // reset() reads only the height; the width is used only when drawing the
  // fan to the right edge. That is a quirk of the applet, kept faithfully.
  const narrow = C.metrics(C.start(), { width: 320, height: 300 });
  const wide = C.metrics(C.start(), { width: 500, height: 300 });
  check("a wider canvas leaves the spacings and starting heights unchanged",
    narrow.LSide === wide.LSide && narrow.YL0 === wide.YL0 &&
    narrow.RSide === wide.RSide && narrow.YR0 === wide.YR0);
  check("the fan always runs the full width, whatever the width is", (() => {
    const fan = C.fan(C.start(), { width: 500, height: 300 });
    return fan.every((ln) => ln.x1 === 0 && ln.x2 === 500);
  })());
}

{
  // The numbers the page shows at its defaults, pinned.
  const m = C.metrics(C.start(), { width: 400, height: 300 });
  const sq = C.square(C.start(), { width: 400, height: 300 });
  equal("the default spacings are 18 on the left and 2 on the right",
    [m.LSide, m.YL0, m.RSide, m.YR0], [18, -66, 2, 126]);
  equal("the default square is 180 wide at (110, 60)", [sq.side, sq.cx, sq.cy], [180, 110, 60]);
  check("the default fan meets at x=450, 50 beyond the right edge",
    400 * m.LSide / (m.LSide - m.RSide) === 450);
  equal("the default fan has 25 lines and the square outline 12 segments",
    [C.fan(C.start(), { width: 400, height: 300 }).length, sq.lines.length], [25, 12]);
}

{
  // The 12 red segments: 3 per side, at offsets -1, 0, 1, on the square's
  // four boundary lines. This is what the four Draw() loops produce.
  const sq = C.square(C.start(), { width: 400, height: 300 });
  const bySide = (name) => sq.lines.filter((ln) => ln.side === name);
  check("each side of the red square is drawn three times, at offsets -1, 0, 1", (() => {
    for (const name of ["top", "right", "bottom", "left"]) {
      const lines = bySide(name);
      if (lines.length !== 3) return false;
      if (lines.map((ln) => ln.i).sort().join(",") !== "-1,0,1") return false;
    }
    return true;
  })());
  check("the three copies of every side lie on the square's boundary lines", (() => {
    const on = (v, edge) => Math.abs(v - edge) <= 1;
    return bySide("top").every((ln) => on(ln.y1, sq.cy) && ln.y1 === ln.y2) &&
      bySide("bottom").every((ln) => on(ln.y1, sq.cy + sq.side) && ln.y1 === ln.y2) &&
      bySide("left").every((ln) => on(ln.x1, sq.cx) && ln.x1 === ln.x2) &&
      bySide("right").every((ln) => on(ln.x1, sq.cx + sq.side) && ln.x1 === ln.x2);
  })());
  let insideEverySize = true;
  for (const size of [400, 375, 320, 200, 100].map((w) => ({ width: w, height: Math.round(w * 0.75) }))) {
    const cl = C.claims(C.start(), size);
    if (!cl.squareInside || !cl.squareSidesEqual) insideEverySize = false;
  }
  check("the square fits inside the canvas and stays square at every canvas size",
    insideEverySize);
}

done("perspective-illusion");
