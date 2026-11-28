#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallelogram-illusion/parallelogram-illusion-core.js.
 *
 *   node porting/check-parallelogram-illusion.mjs
 *
 * Four things are checked:
 *  1. the applet's opening scrollbars, its two checkboxes, Reset and the
 *     clamps at both ends of every scrollbar;
 *  2. a second, literal transcription of ComputePoints, GetParallelTo,
 *     Intersect and Draw, compared with the core over a fine sweep of the
 *     complete 401 x 461 x 81 scrollbar space and over thousands of random
 *     settings;
 *  3. every claim on the cut-the-knot page, checked over the same sweep:
 *     BE = CE, the two parallelograms, the effect of the hint and of the
 *     "Show line" box, and which of the two parallelograms is bigger;
 *  4. the drawing branches at the exact edges (shift 0, width 40, height 20
 *     and the maximum of each) and the status line the player sees.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallelogram-illusion/parallelogram-illusion-core.js", "ParallelogramIllusionCore");

const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const nearPt = (a, b, eps = 1e-7) => finite(a) && finite(b) && near(a.x, b.x, eps) && near(a.y, b.y, eps);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* --------------------------------------- a second transcription of the applet */

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), from javap -c -p. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/** GeoSDoub.GetParallelTo(E,A,B) = E + 100*(A-B). */
function appletParallel(p, q, r) {
  return pt(p.x + 100 * (q.x - r.x), p.y + 100 * (q.y - r.y));
}

/** ParallelogramIllusionCanvas.ComputePoints(), with the applet's 500x350 tag. */
function appletCompute(s, w = 500, h = 350) {
  const maxW = w * 7 / 10, maxH = h * 4 / 5;
  const x0 = (w - maxW * 13 / 10) / 2;
  const y0 = (h - maxH) / 2;
  const l6 = maxW * (s.shift / 1000);
  let l8 = maxW * (s.width / 500);
  const l10 = maxH * (s.height / 100);
  if (l6 > l8) l8 = l6;
  const A = pt(x0, y0);
  const B = pt(A.x + l6, A.y + l10);
  const Cc = pt(B.x + l8, B.y);
  const D = pt(Cc.x - l6, Cc.y - l10);
  const E = pt((B.x + Cc.x) / 2, A.y);
  const far = appletParallel(E, A, B);
  const F = appletIntersect(E, far, B, Cc);
  return { A, B, C: Cc, D, E, F, far, l6, l8, l10, branch: E.x > D.x };
}

/** Draw(), as the same plain segment list the core exposes. */
function appletDraw(s, g) {
  const out = [];
  const frame = (from, to) => out.push({ kind: "frame", from, to });
  if (g.E.x > g.D.x) {
    frame(g.A, g.B);
    frame(g.B, g.F);
    if (s.showLine) frame(g.F, g.E);
    frame(g.F, g.E); // the unconditional second FatLine(F,E,1)
    frame(g.E, g.A);
  } else {
    frame(g.A, g.B);
    frame(g.B, g.C);
    frame(g.C, g.D);
    frame(g.D, g.A);
    if (s.showLine) frame(g.F, g.E);
  }
  if (s.showHint) out.push({ kind: "hint", from: g.E, to: pt(g.E.x, g.B.y) });
  out.push({ kind: "red", from: g.B, to: g.E });
  out.push({ kind: "red", from: g.C, to: g.E });
  return out;
}

const sameList = (a, b) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].kind !== b[i].kind || !nearPt(a[i].from, b[i].from) || !nearPt(a[i].to, b[i].to)) return false;
  }
  return true;
};

/* ------------------------------------------------------ 1. the opening picture */

{
  const s = C.start();
  equal("the three scrollbars open at the applet's built-in values",
    [s.shift, s.width, s.height], [285, 425, 50]);
  check("Show line starts checked and Show hint unchecked", s.showLine === true && s.showHint === false);
  check("an unexplored illustration has no outcome", C.result(s) === null);

  const g = C.compute(s);
  nearPt(g.A, pt(22.5, 35));
  nearPt(g.B, pt(122.25, 175));
  nearPt(g.C, pt(419.75, 175));
  nearPt(g.D, pt(320, 35));
  nearPt(g.E, pt(271, 35));
  nearPt(g.F, pt(370.75, 175));
  check("the opening points match the applet's ComputePoints on its 500x350 tag",
    [g.A, g.B, g.C, g.D, g.E, g.F].every((p, i) =>
      nearPt(p, [pt(22.5, 35), pt(122.25, 175), pt(419.75, 175), pt(320, 35), pt(271, 35), pt(370.75, 175)][i])));
  check("the opening status reports the two equal red lengths",
    /Red lines: BE 204\.3 and CE 204\.3 units — the same length/.test(C.describe(s)));

  const changed = C.setOption(C.setOption(s, "shift", 400), "showHint", true);
  check("changing a control marks the picture explored, and ends it as done",
    changed.shift === 400 && changed.showHint && !s.explored && C.result(changed) === "done");
  check("Reset restores the three scrollbars but keeps the checkboxes",
    (() => {
      const r = C.reset(changed);
      return r.shift === 285 && r.width === 425 && r.height === 50 &&
        r.showHint === true && r.showLine === true && r.explored === false;
    })());
  check("scrollbars clamp at both ends and round like java.awt.Scrollbar",
    C.setOption(s, "shift", -30).shift === 0 && C.setOption(s, "shift", 9999).shift === 400 &&
    C.setOption(s, "width", 0).width === 40 && C.setOption(s, "width", 9999).width === 500 &&
    C.setOption(s, "height", 0).height === 20 && C.setOption(s, "height", 9999).height === 100 &&
    C.setOption(s, "shift", 284.6).shift === 285);
  check("unknown keys, NaN and null do not change the position",
    C.setOption(s, "nonesuch", true) === s && C.setOption(s, "shift", NaN) === s &&
    C.setOption(s, "width", null) === s);
  check("each scrollbar keeps its applet scale",
    C.scaled("shift", 285) === 0.285 && C.scaled("width", 425) === 0.85 &&
    C.scaled("height", 50) === 0.5);
  check("GetParallelTo uses the applet's 100-fold step",
    nearPt(C.parallel(pt(10, 20), pt(3, 4), pt(1, 2)), pt(210, 220)));
  check("Intersect returns NaN below the applet's |det| < 1 cut-off",
    Number.isNaN(C.intersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x) &&
    Number.isNaN(appletIntersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x));
}

/* -------------------------- 2. the core against a second transcription of the applet */

/* A fine grid over the whole scrollbar space: 101 x 116 x 21 settings. */
const settings = [];
for (let shift = 0; shift <= 400; shift += 4) {
  for (let width = 40; width <= 500; width += 4) {
    for (let height = 20; height <= 100; height += 4) {
      settings.push({ shift, width, height, showLine: true, showHint: false, explored: true });
    }
  }
}
const rnd = rng(20051128);
for (let i = 0; i < 4000; i++) {
  settings.push({
    shift: Math.floor(rnd() * 401),
    width: 40 + Math.floor(rnd() * 461),
    height: 20 + Math.floor(rnd() * 81),
    showLine: rnd() < 0.5,
    showHint: rnd() < 0.5,
    explored: true,
  });
}
check("the sweep covers the full scrollbar ranges, including both drawing branches",
  settings.length > 200000 &&
  settings.some((s) => C.compute(s).branch) && settings.some((s) => !C.compute(s).branch),
  `${settings.length} settings`);

{
  let wrong = 0, wrongBranch = 0, wrongDraw = 0, nonFinite = 0;
  for (const s of settings) {
    const core = C.compute(s);
    const app = appletCompute(s);
    for (const name of ["A", "B", "C", "D", "E", "F", "far"]) {
      if (!nearPt(core[name], app[name], 1e-8) &&
          !(Number.isNaN(core[name].x) && Number.isNaN(app[name].x))) wrong++;
    }
    if (!near(core.dx, app.l6, 1e-8) || !near(core.side, app.l8, 1e-8) ||
        !near(core.drop, app.l10, 1e-8)) wrong++;
    if (core.branch !== app.branch) wrongBranch++;
    if (!finite(core.F)) nonFinite++;
    // The duplicate FE and the pink hint depend on the two checkboxes: check
    // them on a random subset rather than on every one of 250k settings.
    if (s.showHint || !s.showLine) {
      if (!sameList(C.drawList(s, core), appletDraw(s, app))) wrongDraw++;
    }
  }
  check(`${settings.length} settings match a second transcription of ComputePoints`, wrong === 0,
    `${wrong} coordinates wrong`);
  check("every x-order branch matches the applet's E.x > D.x test", wrongBranch === 0,
    `${wrongBranch} branches wrong`);
  check("the hint and Show-line segments match a second transcription of Draw", wrongDraw === 0,
    `${wrongDraw} lists wrong`);
  check("Intersect is finite everywhere inside the applet's scrollbar ranges", nonFinite === 0,
    `${nonFinite} non-finite F points`);
}

/* ------------------------------------------------------- 3. the page's claims */

{
  let badRed = 0, badHint = 0, badMid = 0, badPara1 = 0, badPara2 = 0;
  let badArea = 0, badBranch = 0, badText = 0, badDraw = 0, cases = 0;
  let smaller = 0, bigger = 0, equalAreas = 0, linesKept = 0;
  for (const s of settings) {
    const g = C.compute(s);
    cases++;
    /* Page: "The red lines do not appear to be of equal lengths, but they are." */
    if (!near(g.be, g.ce, 1e-7 * Math.max(1, g.be))) badRed++;
    if (!g.equal || !/the same length/.test(C.describe(s))) badText++;
    /* Page: "Checking the Show hint box helps with overcoming doubts." */
    if (!g.hintPerp) badHint++;
    if (!g.hintAtMid) badMid++;
    /* Page: two parallelograms are there even without the extra line. */
    if (!g.paraABCD) badPara1++;
    if (!g.paraABFE) badPara2++;
    if (g.branch ? !(g.areaABFE >= g.areaABCD) : !(g.areaABFE <= g.areaABCD)) badArea++;
    /* At dx = side/2 the two tests differ only by floating-point rounding,
       so that measure-zero boundary is left to the equality check above. */
    if (Math.abs(g.dx - g.side / 2) > 1e-6 && g.branch === g.fOnBC) badBranch++;
    /* Draw's segment list, checked by position in the list so that the
       boundary case (where CD happens to be the same segment as FE) is not
       mistaken for an extra EF. */
    const list = C.drawList(s, g);
    if (!sameList(list, appletDraw(s, appletCompute(s)))) badDraw++;
    const frames = list.filter((seg) => seg.kind === "frame");
    const feAt = (i) => i < frames.length && nearPt(frames[i].from, g.F, 1e-8) &&
      nearPt(frames[i].to, g.E, 1e-8);
    const feKept = g.branch
      ? feAt(2) && (s.showLine ? feAt(3) : frames.length === 4)
      : (s.showLine ? feAt(4) : frames.length === 4);
    if (!feKept) linesKept++;
    if (g.areaABFE < g.areaABCD) smaller++;
    else if (g.areaABFE > g.areaABCD) bigger++;
    else equalAreas++;
  }
  check(`the page's equal-red-lines claim holds at all ${cases} settings`, badRed === 0, `${badRed} wrong`);
  check("the status tells the player the red lines match at every setting", badText === 0, `${badText} wrong`);
  check("the hint is perpendicular to BC at every setting", badHint === 0, `${badHint} wrong`);
  check("the hint drops E onto the midpoint of BC at every setting", badMid === 0, `${badMid} wrong`);
  check("ABCD is a parallelogram at every setting", badPara1 === 0, `${badPara1} wrong`);
  check("ABFE is a parallelogram at every setting", badPara2 === 0, `${badPara2} wrong`);
  check("ABFE is the smaller parallelogram exactly when F lies on BC", badArea === 0,
    `${badArea} wrong; ${smaller} smaller, ${bigger} bigger, ${equalAreas} equal`);
  check("the x-order branch agrees with F landing on or past C", badBranch === 0, `${badBranch} wrong`);
  check("Draw's frame, hint and red segments match the applet at every setting", badDraw === 0,
    `${badDraw} lists wrong`);
  check("EF is always drawn in the far-F branch and only with Show line otherwise", linesKept === 0,
    `${linesKept} wrong`);
  check("the sweep contains smaller, bigger and exactly equal ABFE pictures",
    smaller > 1000 && bigger > 1000 && equalAreas > 0,
    `${smaller} smaller, ${bigger} bigger, ${equalAreas} equal`);
}

/* ------------------------------------------------------------ 4. exact edges */

{
  const edges = [
    { shift: 0, width: 40, height: 20 },
    { shift: 0, width: 500, height: 100 },
    { shift: 400, width: 40, height: 20 },
    { shift: 400, width: 500, height: 100 },
    { shift: 400, width: 40, height: 100 },
    { shift: 285, width: 40, height: 50 },
  ];
  let badWidth = 0, badEqual = 0, badClip = 0;
  for (const e of edges) {
    const s = C.start(Object.assign({}, e, { explored: true }));
    const g = C.compute(s);
    if (e.width < e.shift / 2 && !near(g.side, g.dx, 1e-8)) badWidth++;
    if (!g.equal) badEqual++;
    if (g.A.x < 0 || g.A.y < 0 || g.B.y > C.HEIGHT || g.C.x > C.WIDTH + 140) badClip++;
  }
  check("the width is raised to the shift at the narrow-width edges", badWidth === 0, `${badWidth} wrong`);
  check("the two red lines stay equal at every corner of the scrollbar space", badEqual === 0,
    `${badEqual} wrong`);
  check("the figure stays on the board except for the applet's max-slider bleed", badClip === 0,
    `${badClip} outside`);
  const wide = C.compute(C.start({ shift: 400, width: 500, height: 100 }));
  check("max shift plus max width bleeds 12.5 units past the board, as in the applet",
    near(wide.C.x, 512.5) && near(wide.C.x - C.WIDTH, 12.5),
    `C.x = ${wide.C.x}`);

  const hinted = C.setOption(C.start(), "showHint", true);
  check("ticking Show hint adds the pink perpendicular and says what it shows", (() => {
    const g = C.compute(hinted);
    return C.drawList(hinted, g).some((seg) => seg.kind === "hint") &&
      /pink line drops from E to the middle of BC/.test(C.describe(hinted));
  })());
  check("the unchecked hint is absent from the drawing and the status", (() => {
    const s = C.start();
    return !C.drawList(s, C.compute(s)).some((seg) => seg.kind === "hint") &&
      !/pink line/.test(C.describe(s));
  })());
}

done("parallelogram-illusion");
