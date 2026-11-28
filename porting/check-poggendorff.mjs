#!/usr/bin/env node
"use strict";

/*
 * Logic test for poggendorff/poggendorff-core.js.
 *
 *   node porting/check-poggendorff.mjs
 *
 * Four things are checked:
 *  1. the applet's opening scrollbars, its four checkboxes, Reset, and the
 *     clamps at both ends of every control, including bad values;
 *  2. a second, literal transcription of PoggendorffCanvas.Draw()/DrawPara()
 *     from javap bytecode, compared with the core at all 91 x 91 x 91 x 4 =
 *     3,011,164 settings of the complete scrollbar-and-checkbox space, plus
 *     5,000 random settings on random board sizes;
 *  3. every checkable claim on the cut-the-knot page: one white bar and four
 *     coloured bars, each a parallelogram with vertical ends, spaced by the
 *     Gap value, with the Nth coloured bar the exact continuation of the white
 *     bar's top edge;
 *  4. the exact edges, the perceptual claim the test deliberately does not
 *     measure, and the status line the player sees.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("poggendorff/poggendorff-core.js", "PoggendorffCore");

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const nearPt = (a, b, eps = 1e-9) => near(a[0], b[0], eps) && near(a[1], b[1], eps);

/* -------------------------- a second transcription, straight from the bytecode */

/*
 * PoggendorffCanvas.Draw(): L4 = round(W*Length/200), L5 = round(W*Height/1000),
 * L6 = round(W*Gap/1000), L7 = 10, L8 = (H - N*(L5+L6) - L6)/(W - 2*L7).
 * Then five DrawPara calls: white (10,L6,L4,L5), green (W-10,H-L6,-L4,-L5),
 * yellow (W-10,H-L6-(L6+L5),-L4,-L5), red ...-2(L6+L5), blue ...-3(L6+L5).
 * DrawPara adds (x,y), (x,y+dy), (x+dx,y+dy+round(dx*L8)), (x+dx,y+round(dx*L8)).
 * JS Math.round matches Java's Math.round here (halves go towards +infinity).
 */
function appletDraw(length, height, gap, n, w = 500, h = 450) {
  const L4 = Math.round((w * length) / 200);
  const L5 = Math.round((w * height) / 1000);
  const L6 = Math.round((w * gap) / 1000);
  const L7 = 10;
  const L8 = (h - n * (L5 + L6) - L6) / (w - 2 * L7);
  const para = (color, x, y, dx, dy) => {
    const sh = Math.round(dx * L8);
    return { color, pts: [[x, y], [x, y + dy], [x + dx, y + dy + sh], [x + dx, y + sh]] };
  };
  return {
    slope: L8,
    bars: [
      para("white", L7, L6, L4, L5),
      para("green", w - L7, h - L6, -L4, -L5),
      para("yellow", w - L7, h - L6 - (L6 + L5), -L4, -L5),
      para("red", w - L7, h - L6 - 2 * (L6 + L5), -L4, -L5),
      para("blue", w - L7, h - L6 - 3 * (L6 + L5), -L4, -L5),
    ],
  };
}

const sameBars = (core, app) => {
  if (core.bars.length !== app.bars.length) return false;
  for (let i = 0; i < core.bars.length; i++) {
    if (core.bars[i].name !== app.bars[i].color) return false;
    for (let j = 0; j < 4; j++) {
      const a = core.bars[i].points[j], b = app.bars[i].pts[j];
      if (!near(a.x, b[0], 1e-9) || !near(a.y, b[1], 1e-9)) return false;
    }
  }
  return near(core.slope, app.slope, 1e-12);
};

/* ----------------------------------------------- 1. the opening picture */

{
  const s = C.start();
  equal("the three scrollbars open at the applet's built-in values",
    [s.length, s.height, s.gap], [50, 30, 30]);
  check("N2 is checked at the start; the added guide is off", s.n === 2 && s.showGuide === false);
  check("an unexplored illustration has no outcome", C.result(s) === null);

  const g = C.compute(s);
  equal("the opening bar sizes match the live 500x450 applet tag",
    [g.len, g.hgt, g.gp], [125, 15, 15]);
  check("the opening slope is (450 - 2*(15+15) - 15)/(500-20) = 0.78125", near(g.slope, 0.78125));
  check("the white bar opens at (10,15), (10,30), (135,128), (135,113)",
    g.bars[0].points.every((p, i) =>
      nearPt([p.x, p.y], [[10, 15], [10, 30], [135, 128], [135, 113]][i])));
  check("the four right bars open at y = 435, 405, 375, 345",
    g.bars.slice(1).every((b, i) => b.y === 435 - i * 30));
  check("the opening continuation errors are -30, 0, 30, 60: bar 2 aligns",
    g.continuationErrors.every((e, i) => near(e, [-30, 0, 30, 60][i])) && g.alignedIndex === 1);
  check("the opening status names the yellow bar and the three scrollbar values",
    /^Choice 2: the yellow bar lines up with the white bar's top edge\. Length 50, thickness 30, gap 30\./.test(C.describe(s)));

  const changed = C.setOption(C.setOption(s, "gap", 90), "n", 4);
  check("changing a control marks the picture explored, and ends it as done",
    changed.gap === 90 && changed.n === 4 && !s.explored && C.result(changed) === "done");
  check("Reset restores every control to the applet's opening picture",
    (() => {
      const r = C.reset(changed);
      return r.length === 50 && r.height === 30 && r.gap === 30 && r.n === 2 &&
        r.showGuide === false && r.explored === false;
    })());
  check("each scrollbar clamps at both ends and rounds like java.awt.Scrollbar",
    C.setOption(s, "length", -30).length === 10 && C.setOption(s, "length", 9999).length === 100 &&
    C.setOption(s, "height", 0).height === 10 && C.setOption(s, "height", 9999).height === 100 &&
    C.setOption(s, "gap", 0).gap === 10 && C.setOption(s, "gap", 9999).gap === 100 &&
    C.setOption(s, "length", 50.6).length === 51);
  check("N clamps to the applet's four checkboxes",
    C.setOption(s, "n", 0).n === 1 && C.setOption(s, "n", 99).n === 4 &&
    C.setOption(s, "n", 2.6).n === 3);
  check("unknown keys, NaN, null and undefined do not change the position",
    C.setOption(s, "nonesuch", true) === s && C.setOption(s, "n", NaN) === s &&
    C.setOption(s, "length", null) === s && C.setOption(s, "gap", undefined) === s);
  check("Show guide changes the status but not the geometry", (() => {
    const hinted = C.setOption(s, "showGuide", true);
    const a = C.compute(s), b = C.compute(hinted);
    const same = a.slope === b.slope && a.bars.every((bar, i) =>
      bar.points.every((p, j) => p.x === b.bars[i].points[j].x && p.y === b.bars[i].points[j].y));
    return hinted.showGuide && !s.showGuide && same &&
      /dotted guide shows the straight line/.test(C.describe(hinted)) &&
      /Press Show guide/.test(C.describe(s));
  })());
  check("the scrollbar scales are the divisors in Draw()",
    C.scaled("length", 50) === 0.25 && C.scaled("height", 30) === 0.03 &&
    C.scaled("gap", 30) === 0.03);
  check("Java Math.round halves go towards +infinity, as jround does",
    C.jround(2.5) === 3 && C.jround(-2.5) === -2 && C.jround(-97.65625) === -98 &&
    C.jround(97.5) === 98 && Math.round(-97.65625) === -98);
}

/* ----------------- 2. the core against a second transcription of Draw() */

/* Every legal value of all three scrollbars and all four N checkboxes. */
const settings = [];
for (let n = C.N_MIN; n <= C.N_MAX; n++) {
  for (let length = 10; length <= 100; length++) {
    for (let height = 10; height <= 100; height++) {
      for (let gap = 10; gap <= 100; gap++) {
        settings.push({ length, height, gap, n, showGuide: false, explored: true });
      }
    }
  }
}
check("the sweep covers the whole scrollbar-and-checkbox space",
  settings.length === 91 * 91 * 91 * 4, `${settings.length} settings`);

{
  let wrongBars = 0, wrongAlign = 0, wrongChosen = 0;
  let maxRight = 0, minWrong = Infinity, maxDrift = 0;
  for (const s of settings) {
    const core = C.compute(s);
    const app = appletDraw(s.length, s.height, s.gap, s.n);
    if (!sameBars(core, app)) wrongBars++;
    if (core.alignedIndex !== s.n - 1 || core.chosen !== s.n) wrongAlign++;
    if (core.chosenBar !== core.bars[s.n]) wrongChosen++;
    maxRight = Math.max(maxRight, Math.abs(core.continuationErrors[s.n - 1]));
    for (let i = 0; i < C.BARS; i++) {
      if (i !== s.n - 1) minWrong = Math.min(minWrong, Math.abs(core.continuationErrors[i]));
    }
    maxDrift = Math.max(maxDrift, Math.abs(core.drawnDrift));
  }
  check("all five polygons match a second transcription at all 3,011,164 settings",
    wrongBars === 0, `${wrongBars} drawings wrong`);
  check("the exact continuation is always coloured bar N",
    wrongAlign === 0 && wrongChosen === 0, `${wrongAlign} alignments wrong`);
  check("the correct bar's continuation error is only floating-point noise",
    maxRight < 1e-10, `largest error ${maxRight}`);
  check("every other bar is at least one full gap-and-thickness away from the line",
    minWrong >= 10 - 1e-9, `closest wrong bar ${minWrong}`);
  check("the drawn (rounded) line drifts by at most 9.4 board units",
    maxDrift <= 9.4 + 1e-9, `largest drift ${maxDrift}`);
}

/* Random positions, including board sizes other than the live applet tag. */
{
  const rnd = rng(31122005);
  let wrong = 0, wrongAlign = 0;
  for (let i = 0; i < 5000; i++) {
    const s = {
      length: 10 + Math.floor(rnd() * 91),
      height: 10 + Math.floor(rnd() * 91),
      gap: 10 + Math.floor(rnd() * 91),
      n: 1 + Math.floor(rnd() * 4),
      showGuide: rnd() < 0.5, explored: true,
    };
    const size = { width: 300 + Math.floor(rnd() * 400), height: 200 + Math.floor(rnd() * 400) };
    const core = C.compute(s, size);
    const app = appletDraw(s.length, s.height, s.gap, s.n, size.width, size.height);
    if (!sameBars(core, app)) wrong++;
    if (core.alignedIndex !== s.n - 1 || !near(core.continuationErrors[s.n - 1], 0)) wrongAlign++;
  }
  check("5,000 random settings on random board sizes match the applet's Draw()", wrong === 0,
    `${wrong} drawings wrong`);
  check("the Nth bar stays the exact continuation at every random board size", wrongAlign === 0,
    `${wrongAlign} alignments wrong`);
}

/* ------------------------------------------------------ 3. the page's claims */

{
  let badShape = 0, badSpacing = 0, badColors = 0, badThin = 0;
  for (const s of settings) {
    const g = C.compute(s);
    /* The page: a parallelogram on the left and parallelograms on the right. */
    for (const b of g.bars) {
      const [p0, p1, p2, p3] = b.points;
      if (p0.x !== p1.x || p2.x !== p3.x || p2.x - p0.x !== b.dx || p3.x - p1.x !== b.dx ||
          p1.y - p0.y !== b.dy || p2.y - p1.y !== p3.y - p0.y) badShape++;
    }
    for (let i = 1; i < C.BARS; i++) {
      if (g.bars[i + 1].y !== g.bars[i].y - (g.gp + g.hgt)) badSpacing++;
    }
    if (g.bars.map((b) => b.name).join() !== C.COLORS.join()) badColors++;
    /* The page says the effect is strongest when bars are thin, short and the
       gap small. That is perception; what can be checked is that even there
       the Nth bar is still the exact geometric continuation. */
    if (s.length === 10 && s.height === 10 && s.gap === 10 &&
        !near(g.continuationErrors[s.n - 1], 0)) badThin++;
  }
  check("all five figures are parallelograms with vertical ends everywhere", badShape === 0,
    `${badShape} malformed bars`);
  check("the four right bars are spaced by the Gap value everywhere", badSpacing === 0,
    `${badSpacing} wrong spacings`);
  check("the bars keep the applet's white/green/yellow/red/blue order", badColors === 0,
    `${badColors} wrong orders`);
  check("even at the page's thinnest, shortest, smallest-gap setting the geometry is exact",
    badThin === 0 && [1, 2, 3, 4].every((n) => {
      const g = C.compute(C.start({ length: 10, height: 10, gap: 10, n }));
      return near(g.continuationErrors[n - 1], 0) && g.alignedIndex === n - 1;
    }), `${badThin} wrong`);
  check("the page's 'fool our eyes' wording is about perception, not a coordinate",
    C.COLORS.length === 5 && C.BARS === 4 &&
    /lines up with the white bar/.test(C.describe(C.start())));
}

/* ------------------------------------------------------------ 4. exact edges */

{
  const edges = [
    { length: 10, height: 10, gap: 10, n: 1 },
    { length: 10, height: 100, gap: 100, n: 4 },
    { length: 100, height: 10, gap: 100, n: 4 },
    { length: 100, height: 100, gap: 10, n: 1 },
    { length: 100, height: 100, gap: 100, n: 3 },
  ];
  let badEdge = 0;
  for (const e of edges) {
    const g = C.compute(C.start(Object.assign({}, e, { explored: true })));
    if (!Number.isFinite(g.slope) || g.alignedIndex !== e.n - 1 ||
        !g.bars.every((b) => b.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))) badEdge++;
  }
  check("every corner of the control space gives finite bars and the right bar", badEdge === 0,
    `${badEdge} bad edges`);
  check("N=1 aligns green and N=4 aligns blue", (() => {
    const a = C.compute(C.start({ n: 1 })), d = C.compute(C.start({ n: 4 }));
    return a.alignedIndex === 0 && a.chosenBar.name === "green" &&
      d.alignedIndex === 3 && d.chosenBar.name === "blue";
  })());
  check("start accepts and checks explicit values, and refuses bad ones", (() => {
    const s = C.start({ length: 77, height: 44, gap: 21, n: 3, showGuide: true, explored: true });
    return s.length === 77 && s.height === 44 && s.gap === 21 && s.n === 3 &&
      s.showGuide && s.explored && C.result(s) === "done" &&
      C.start({ length: NaN }).length === 50 && C.start({ n: 0 }).n === 1;
  })());
  check("the status still names the chosen bar after the guide is shown", (() => {
    const s = C.setOption(C.start({ n: 3 }), "showGuide", true);
    return /Choice 3: the red bar lines up/.test(C.describe(s)) &&
      /dotted guide/.test(C.describe(s)) && C.result(s) === "done";
  })());
}

done("poggendorff");
