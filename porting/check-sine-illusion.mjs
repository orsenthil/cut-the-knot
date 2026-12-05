#!/usr/bin/env node
"use strict";

/*
 * Logic test for sine-illusion/sine-illusion-core.js.
 *
 *   node porting/check-sine-illusion.mjs
 *
 * The applet has three scrollbars, so its whole parameter space is small:
 * 101 x 101 x 38 settings. Every one of them is drawn twice, by the core and
 * by a second, literal transcription of SineIllusionCanvas.Draw's bytecode,
 * and compared line by line. The same sweep tests the page's claim that all
 * the vertical lines are exactly the same length (true of the lines drawn;
 * false of what can be seen once lines run off the canvas), and the geometry
 * behind the other claim, that they look longer where the wave is flat. Other
 * canvas sizes, including degenerate ones, are swept with coarser steps.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sine-illusion/sine-illusion-core.js", "SineIllusionCore");

/* Java's Math.round(double) since Java 7: nearest, ties upward. (Plain
 * floor(v + 0.5) is wrong for 0.49999999999999994, which tiny canvases hit.) */
const jround = (v) => Math.floor(v) + (v - Math.floor(v) >= 0.5 ? 1 : 0);

/* SineIllusionCanvas.Draw, local variable by local variable. */
function draw(width, height, A, B, a) {
  const calls = [];
  const i3 = (height / 2) | 0;                    // istore_3
  const d4 = 6.283185307179586 / (width - 3);     // dstore 4
  const d6 = A * i3 / 100.0;                      // dstore 6
  const d8 = B * i3 / 100.0;                      // dstore 8
  const d10 = i3 - d6 - d8;                       // dstore 10
  let i12 = 1;
  while (!(i12 >= width - 2)) {                   // if_icmpge 156
    const d13 = i12 * d4;
    const d15 = Math.sin(d13);
    const i17 = jround(d10 * (1 - d15) + d8) | 0;
    const i18 = jround(i17 + 2.0 * d6) | 0;
    calls.push([i12, i17, i12, i18]);             // drawLine
    i12 = i12 + a;                                // field a
  }
  return calls;
}

function same(d, calls) {
  if (d.lines.length !== calls.length) return false;
  for (let i = 0; i < calls.length; i++) {
    const l = d.lines[i], c = calls[i];
    if (l.x !== c[0] || l.y1 !== c[1] || l.x !== c[2] || l.y2 !== c[3]) return false;
  }
  return true;
}

/* ------------------------------------------------------- 1. the sliders */

{
  const s = C.start();
  equal("opening values are the canvas fields A=10, B=10, a=5",
    [s.length, s.margin, s.spacing], [10, 10, 5]);
  equal("ranges are the scrollbars' (maximum minus thumb)",
    C.NAMES.map((n) => [C.RANGES[n].min, C.RANGES[n].max]), [[0, 100], [0, 100], [1, 38]]);
  equal("canvas is 500 x (400 - 60 - 10)", C.VIEW, { width: 500, height: 330 });
  check("a new picture is not explored", C.result(s) === null);
  const t = C.withSetting(s, "length", 40);
  check("moving a slider explores and leaves the old position alone",
    t.length === 40 && t.moves === 1 && C.result(t) === "done" && s.length === 10 && !s.explored);
  check("values are clamped, rounded, and junk is ignored",
    C.withSetting(s, "length", 999).length === 100 &&
    C.withSetting(s, "margin", -4).margin === 0 &&
    C.withSetting(s, "spacing", 0).spacing === 1 &&
    C.withSetting(s, "spacing", 99).spacing === 38 &&
    C.withSetting(s, "length", 12.6).length === 13 &&
    C.withSetting(s, "length", NaN) === s &&
    C.withSetting(s, "length", "") === s &&
    C.withSetting(s, "colour", 3) === s &&
    C.withSetting(s, "length", 10) === s);
  check("start() accepts and clamps settings",
    C.start({ length: 500, margin: "7", spacing: null }).length === 100 &&
    C.start({ margin: "7" }).margin === 7 && C.start({ spacing: null }).spacing === 5);
  const d = C.compute(s);
  equal("opening picture: 100 lines of 33, first and last columns",
    [d.lines.length, d.lineLength, d.lines[0].x, d.lines[99].x, d.cut], [100, 33, 1, 496, 0]);
}

/* ------------------------------- 2. every slider setting, both ways, claims */

let settings = 0, total = 0;
let differ = 0, unequal = 0, bad = 0, cutLow = 0, uneven = 0, cutSettings = 0;
let offEdge = 0, cutEven = 0, flatSpread = 0, wrongWay = 0, wide = 0, notSine = 0;
for (let A = 0; A <= 100; A++) {
  for (let B = 0; B <= 100; B++) {
    for (let sp = 1; sp <= 38; sp++) {
      const state = { length: A, margin: B, spacing: sp };
      const d = C.compute(state);
      settings++;
      total += d.lines.length;
      if (!same(d, draw(500, 330, A, B, sp))) differ++;
      let lo = Infinity, hi = -Infinity;
      for (const l of d.lines) {
        if (l.y2 - l.y1 !== d.lineLength) unequal++;
        if (!Number.isInteger(l.y1) || !Number.isInteger(l.y2)) bad++;
        lo = Math.min(lo, l.y1);
        hi = Math.max(hi, l.y1);
        // The middles of the lines lie on one sine wave, to within rounding.
        const mid = d.half - d.amplitude * Math.sin(l.x * d.step);
        if (Math.abs((l.y1 + l.y2) / 2 - mid) > 0.7501) notSine++;
      }
      if (d.cut) {
        cutSettings++;
        if (!(d.longestVisible - d.shortestVisible > C.SLACK)) cutEven++;
        if (!(2 * A + B > 200)) cutLow++;
      } else {
        if (d.longestVisible - d.shortestVisible > C.SLACK) uneven++;
        if (d.lines.some((l) => l.y1 < -1 || l.y2 > 331)) offEdge++;
      }
      if (d.flat && hi !== lo) flatSpread++;
      if (A + B === 100 !== d.flat) wrongWay++;
      if (!(d.narrowest > 0 && d.narrowest <= 1)) wide++;
    }
  }
}
equal("every setting was drawn", settings, 101 * 101 * 38);
check(`core matches the bytecode transcription on all ${settings} settings (${total} lines)`, differ === 0, differ);
check("claim: all the vertical lines drawn have exactly the same length", unequal === 0, unequal);
check("all coordinates are whole numbers (no NaN)", bad === 0, bad);
check("the lines' middles follow a sine wave", notSine === 0, notSine);
check("lines run off the picture only when 2*length + margin > 200", cutLow === 0, cutLow);
check("some settings do run lines off the picture", cutSettings > 0, cutSettings);
check("whenever lines are cut, the visible lengths really do differ", cutEven === 0, cutEven);
check("with no line cut, visible lengths differ by at most a rounding unit", uneven === 0 && offEdge === 0, [uneven, offEdge]);
check("the wave is flat exactly when length + margin = 100", wrongWay === 0, wrongWay);
check("a flat wave is exactly level on the applet's canvas", flatSpread === 0, flatSpread);
check("band narrowing is always in (0, 1]", wide === 0, wide);

/* ------------------------------------------------ 3. the exceptional cases */

{
  const d = C.compute(C.start({ length: 100, margin: 100, spacing: 1 }));
  equal("both sliders full: lines of 330 whose visible parts run from 165 to 330",
    [d.lineLength, d.shortestVisible, d.longestVisible], [330, 165, 330]);
  check("so what can be seen is not all one length", d.cut > 0);

  const z = C.compute(C.start({ length: 0 }));
  check("length 0 leaves dots", z.lineLength === 0 && z.lines.every((l) => l.y1 === l.y2));

  const f = C.compute(C.start({ length: 40, margin: 60 }));
  check("length 40, margin 60 is flat: no slope, no narrowing",
    f.flat && f.narrowest === 1 && new Set(f.lines.map((l) => l.y1)).size === 1);

  const up = C.compute(C.start({ length: 10, margin: 10, spacing: 1 }));
  const down = C.compute(C.start({ length: 50, margin: 80, spacing: 1 }));
  const quarter = (d2) => d2.lines.find((l) => l.x === 124);
  check("past length + margin = 100 the wave turns upside down",
    up.amplitude > 0 && down.amplitude < 0 && down.cut === 0 &&
    quarter(up).y1 < up.lines[0].y1 && quarter(down).y1 > down.lines[0].y1);

  const few = C.compute(C.start({ spacing: 38 }));
  equal("widest spacing: 14 lines", few.lines.length, 14);
}

/* ---------------------------- 4. why they look longer where the wave is flat */

{
  const d = C.compute(C.start());
  const w = d.width - 3;
  const crest = w / 4, trough = 3 * w / 4;
  check("at crest and trough the band is as wide as the line is long",
    Math.abs(C.bandWidth(d, crest) - 2 * d.a) < 1e-9 && Math.abs(C.bandWidth(d, trough) - 2 * d.a) < 1e-9);
  let monotone = true;
  for (let x = 0; x < crest - 1; x += 1) if (!(C.bandWidth(d, x + 1) > C.bandWidth(d, x))) monotone = false;
  check("the band widens steadily from the steepest point to the flattest", monotone);
  check("opening picture: steepest band is 51% of the line length",
    Math.round(100 * d.narrowest) === 51 && Math.abs(C.bandWidth(d, 0) - d.narrowest * 2 * d.a) < 1e-9, d.narrowest);

  // Distance between the two parallel tangent lines, measured independently.
  let worst = 0;
  for (let x = 0; x <= w; x += 0.5) {
    const m = (Math.sin((x + 1e-5) * d.step) - Math.sin((x - 1e-5) * d.step)) / 2e-5 * -d.amplitude;
    const len = Math.hypot(1, m);
    const dist = Math.abs(1 * (2 * d.a) - 0 * m) / len;
    worst = Math.max(worst, Math.abs(dist - C.bandWidth(d, x)));
  }
  check("band width = distance between the parallel tangents", worst < 1e-6, worst);

  // The real nearest distance from a point of the upper edge to the lower edge.
  const top = (x) => d.half - d.a - d.amplitude * Math.sin(x * d.step);
  const nearest = (x0) => {
    let best = Infinity;
    for (let x = x0 - 80; x <= x0 + 80; x += 0.01) {
      best = Math.min(best, Math.hypot(x - x0, top(x) + 2 * d.a - top(x0)));
    }
    return best;
  };
  check("from the top of the upper edge, the lower edge is one line length away",
    Math.abs(nearest(crest) - 2 * d.a) < 1e-6);
  check("from a steep part of the upper edge it is much nearer",
    nearest(w / 2) < 0.65 * 2 * d.a && nearest(w / 2) > 0.4 * 2 * d.a, nearest(w / 2) / (2 * d.a));
}

/* --------------------------------------------------- 5. other canvas sizes */

{
  let off = 0, uneq = 0, n = 0;
  for (const width of [1, 2, 3, 4, 5, 10, 101, 400, 494, 500, 777]) {
    for (const height of [1, 2, 3, 99, 300, 324, 330, 401]) {
      for (let A = 0; A <= 100; A += 5) {
        for (let B = 0; B <= 100; B += 5) {
          for (const sp of [1, 2, 5, 17, 38]) {
            const d = C.compute({ length: A, margin: B, spacing: sp }, { width, height });
            n++;
            if (!same(d, draw(width, height, A, B, sp))) off++;
            if (d.lines.some((l) => l.y2 - l.y1 !== d.lineLength || !Number.isFinite(l.y1))) uneq++;
          }
        }
      }
    }
  }
  check(`other canvas sizes (${n} drawings) match too`, off === 0, off);
  check("and keep every line the same length, with no NaN", uneq === 0, uneq);
  equal("a canvas 3 wide or less has no lines", C.compute(C.start(), { width: 3, height: 330 }).lines.length, 0);
}

done("sine-illusion");
