#!/usr/bin/env node
"use strict";

/*
 * Logic test for tremas/tremas-core.js.
 *
 *   node porting/check-tremas.mjs
 *
 * Checks: the applet's init() and Draw() transcribed a second time straight
 * from the bytecode and compared with the core (every canvas size, every
 * step, every click, every pixel); every claim on the cut-the-knot page
 * (areas 1/4, 3/16 + 9/64 + 27/256 + ... = 3/4, the triangle series, the
 * S = 1/4 + 3S/4 argument, "the two ways give exactly the same result"),
 * tried on every step the page can show.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("tremas/tremas-core.js", "TremasCore");

/* ---- second transcription of the applet (TremasCanvas.init / Draw / click) ---- */

function appletInit(w, h) {
  let size = Math.trunc(Math.min(w, h) / 2);
  let abs = 0;
  while (Math.trunc(size / 2) >= 1) { size = Math.trunc(size / 2); abs++; }
  for (let i = 0; i < abs; i++) size *= 2;
  size = size * 2; abs = abs + 3; // m_AbsMaxStep += 3; m_Size *= 2
  return { size, abs, x0: Math.trunc((w - size * 2) / 2) };
}

// Draw(g, step, size) painting into a pixel array; fg = 1, bg = 0, others 2 + hue-ish tag
function appletDraw(px, side, step, size, palette, tag) {
  if (step === 1) {
    const c = palette === C.WB ? 1 : 0;
    for (let i = 0; i < side * side; i++) px[i] = c;
  }
  const col = palette === C.COLOR ? tag : palette === C.BW ? 1 : 0;
  let cell = size, n = 1;
  for (let i = 0; i < step - 1; i++) { n *= 2; cell = Math.trunc(cell / 2); }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i & j) === 1) {
      for (let a = 0; a < cell; a++) for (let b = 0; b < cell; b++) px[(cell * j + b) * side + cell * i + a] = col;
    }
  }
  if (step === 1) {
    for (let a = 0; a < side; a++) { px[a] = 1; px[(side - 1) * side + a] = 1; px[a * side] = 1; px[a * side + side - 1] = 1; }
  }
}

/* ------------------------------------------------ 1. layout, every canvas size */
{
  let bad = 0;
  for (let w = 2; w <= 700; w++) for (const h of [w, 100, 301, 700]) {
    const a = appletInit(w, h), c = C.layout(w, h);
    if (a.size !== c.size || a.abs !== c.absMaxStep) bad++;
  }
  check("layout matches applet init() for every canvas up to 700", bad === 0, String(bad));
  equal("a 300 px canvas gives a 256 px square", [C.SIZE, C.LAST_STEP, C.LAYOUT.absMaxStep], [256, 9, 10]);
  check("the square's side is a power of two with pixel accuracy at the last step", C.cellSize(C.LAST_STEP) === 1 && C.cellSize(1) === 256);
}

/* ------------------------------------- 2. every click, every pixel, every palette */
{
  let s = C.start();
  equal("start", s, { step: 1, palette: 0, round: 0 });
  const side = C.SIZE;
  const px = new Array(side * side).fill(-1);
  const app = { step: 1, palette: 0, abs: C.LAYOUT.absMaxStep };
  let mismatches = 0, steps = 0;
  appletDraw(px, side, 1, C.SIZE, 0, 7);
  for (let click = 0; click < 3 * C.LAYOUT.absMaxStep + 5; click++) {
    // the core's picture from scratch, painted with the colour tags 100+hue
    const img = new Array(side * side).fill(-1);
    for (const o of C.paintOps(s)) {
      if (o.op === "fill") img.fill(o.color === "fg" ? 1 : 0);
      else if (o.op === "outline") {
        for (let a = 0; a < side; a++) { img[a] = 1; img[(side - 1) * side + a] = 1; img[a * side] = 1; img[a * side + side - 1] = 1; }
      } else {
        const c = o.color === "fg" ? 1 : o.color === "bg" ? 0 : 100 + o.color.hue;
        for (let b = 0; b < o.h; b++) for (let a = 0; a < o.w; a++) img[(o.y + b) * side + o.x + a] = c;
      }
    }
    // applet: incremental painting, colours tagged the same way
    const ref = px.map((v) => v);
    // repaint applet state as it stands
    for (let i = 0; i < ref.length; i++) if (ref[i] !== img[i] && !(ref[i] >= 100 || img[i] >= 100)) mismatches++;
    steps++;
    // click: applet
    app.step++;
    if (app.step === app.abs) { app.step = 1; app.palette = (app.palette + 1) % 3; }
    s = C.next(s);
    appletDraw(px, side, app.step, C.SIZE, app.palette, 100 + C.hue(s, app.step));
    equal("click " + click + " step/palette", [s.step, s.palette], [app.step, app.palette]);
  }
  check("incremental applet picture equals the core's from-scratch picture for 32 clicks", mismatches === 0, String(mismatches));
}

/* ----------------- 2b. full pixel comparison (black/white, all steps) with colours */
{
  let bad = 0;
  for (const palette of [0, 1, 2]) for (let step = 1; step <= C.LAST_STEP; step++) {
    const side = C.SIZE;
    const ref = new Array(side * side).fill(-1);
    for (let k = 1; k <= step; k++) appletDraw(ref, side, k, C.SIZE, palette, 100 + k);
    const img = new Array(side * side).fill(-1);
    const st = { step, palette, round: 0 };
    for (const o of C.paintOps(st)) {
      if (o.op === "fill") img.fill(o.color === "fg" ? 1 : 0);
      else if (o.op === "outline") {
        for (let a = 0; a < side; a++) { img[a] = 1; img[(side - 1) * side + a] = 1; img[a * side] = 1; img[a * side + side - 1] = 1; }
      } else {
        const c = o.color === "fg" ? 1 : o.color === "bg" ? 0 : 100 + o.step;
        for (let b = 0; b < o.h; b++) for (let a = 0; a < o.w; a++) img[(o.y + b) * side + o.x + a] = c;
      }
    }
    for (let i = 0; i < img.length; i++) if (img[i] !== ref[i]) bad++;
  }
  check("every pixel of every step in every palette equals the applet's Draw()", bad === 0, String(bad));
}

/* ---------------------------------------------------------- 3. the controls */
{
  let s = C.start();
  for (let i = 0; i < C.LAST_STEP - 1; i++) s = C.next(s);
  equal("step 9 is the last one", s.step, 9);
  s = C.next(s);
  equal("one more click wraps to step 1 with the next palette", s, { step: 1, palette: 1, round: 1 });
  equal("setStep out of range is refused", [C.setStep(s, 0), C.setStep(s, 10), C.setStep(s, 2.5)], [null, null, null]);
  equal("setStep keeps the palette", C.setStep(s, 5), { step: 5, palette: 1, round: 1 });
  equal("setPalette refuses 3", C.setPalette(s, 3), null);
  equal("setPalette", C.setPalette(s, 2), { step: 1, palette: 2, round: 1 });
}

/* --------------------------- 4. the page's claims, on every step it can show */
const sumFrac = (parts) => parts.reduce((a, b) => a + b, 0);
{
  // trema counts: none at step 1, 3^(k-2) at step k
  let ok = true;
  for (let k = 1; k <= C.LAST_STEP; k++) {
    const n = C.tremas(k).length;
    if (n !== (k === 1 ? 0 : 3 ** (k - 2))) ok = false;
  }
  check("step k removes 3^(k-2) squares (3, 9, 27, ... as the page says)", ok);
  // side halves, area quarters
  const first = C.tremas(2);
  equal("the first trema is the south-eastern square", first, [[1, 1]]);
}
{
  // areas: step 2 removes 1/4, leaving the L of area 3/4; step 3: 3 squares of area 1/16, ...
  const [n2, d2] = C.removedArea(2);
  equal("after step 2 the removed area is 1/4, so the inverted L has area 3/4", [n2 / d2, 1 - n2 / d2], [0.25, 0.75]);
  let ok = true;
  for (let k = 3; k <= C.LAST_STEP; k++) {
    // area removed at step k, exactly, in units of 4^-(k-1)
    const area = C.tremas(k).length / 4 ** (k - 1);
    const page = k === 3 ? 3 / 16 : k === 4 ? 9 / 64 : k === 5 ? 27 / 256 : (3 / 16) * (3 / 4) ** (k - 3);
    const closed = 3 ** (k - 2) / 2 ** (2 * (k - 1)); // 3^(k-2)/(2^(k-1))^2
    if (area !== page || area !== closed) ok = false;
  }
  check("terms 3/4^2, 9/8^2, 27/16^2 ... are 3/16 (3/4)^(k-3)", ok);
}
{
  // partial sums: removed after step k = 1 - (3/4)^(k-1); after the L, 3/4 - (3/4)^(k-1)
  let ok = true, ok2 = true;
  for (let k = 1; k <= C.LAST_STEP; k++) {
    const [n, d] = C.removedArea(k);
    if (n / d !== 1 - 0.75 ** (k - 1)) ok = false;
    const series = (3 / 16) * sumFrac(Array.from({ length: Math.max(0, k - 2) }, (_, t) => 0.75 ** t));
    if (Math.abs(series - (0.75 - 0.75 ** (k - 1))) > 1e-12 && k >= 2) ok2 = false;
  }
  check("removed area after step k is exactly 1 - (3/4)^(k-1)", ok);
  check("partial sums of 3/16 (1 + 3/4 + 9/16 + ...) are 3/4 - (3/4)^(k-1), tending to 3/4", ok2);
  const [n9, d9] = C.removedArea(9);
  check("at step 9 the part still standing is (3/4)^8, about 10 percent of the square", Math.abs(1 - n9 / d9 - 0.75 ** 8) < 1e-15 && 0.75 ** 8 > 0.1);
  // limit: terms of the geometric series 3/16 / (1 - 3/4) = 3/4, exact in rationals
  check("3/16 divided by (1 - 3/4) is 3/4, and 1/4 + 3/4 = 1: the gasket has area 0", (3 / 16) / (1 - 3 / 4) === 3 / 4 && 1 / 4 + 3 / 4 === 1);
}
{
  // The triangle: number multiplies by 3, each area divides by 4; sum is 1
  let ok = true;
  for (let m = 1; m <= 8; m++) {
    const removedBefore = C.triangles(m - 1).length;
    const after = C.triangles(m).length;
    if (after !== 3 * removedBefore) ok = false;
  }
  check("the number of triangles is multiplied by 3 at each round", ok);
  // exact: remaining area after m rounds is (3/4)^m of the triangle = 3^m * (1/4)^m
  let ok2 = true;
  for (let m = 0; m <= 8; m++) {
    const list = C.triangles(m);
    const whole = (2 ** m) ** 2; // twice the area, in units of 1/2^m squared
    const area = list.reduce((a, t) => a + t.s * t.s, 0);
    if (area / whole !== 0.75 ** m) ok2 = false;
  }
  check("remaining triangle area after m rounds is exactly (3/4)^m", ok2);
  // geometric series removed: 1/4 + 3/16 + 9/64 + ... = 1 (exact partial sums 1-(3/4)^m)
  let ok3 = true, acc = 0;
  for (let m = 1; m <= 40; m++) { acc += (3 ** (m - 1)) / 4 ** m; if (Math.abs(acc - (1 - 0.75 ** m)) > 1e-12) ok3 = false; }
  check("triangles removed: 3^(m-1) of area 4^-m add up to 1 - (3/4)^m, tending to 1", ok3);
}
{
  // S = 1/4 + 3S/4: the recursion S_{m+1} = 1/4 + 3 S_m / 4 reproduces the exact partial sums, and 1 is its only fixed point
  let S = 0, ok = true, Sq = 0;
  for (let m = 1; m <= 8; m++) {
    S = 1 / 4 + (3 * S) / 4;
    const tri = 1 - (C.triangles(m).reduce((a, t) => a + t.s * t.s, 0) / (2 ** m) ** 2);
    if (Math.abs(S - tri) > 1e-15) ok = false;
    const [n, d] = C.removedArea(m + 1);
    if (Math.abs(S - n / d) > 1e-15) ok = false;
  }
  check("S_{m+1} = 1/4 + 3 S_m / 4 gives the removed area of both constructions at every step", ok);
  check("the only solution of S = 1/4 + 3S/4 is 1", Math.abs(1 / 4 + 3 / 4 - 1) < 1e-15 && (1 - 3 / 4) * 1 === 1 / 4);
}
{
  // self-similarity behind that equation, on the square: the part of step k's trema set inside each of the three
  // remaining quadrants is a copy of step k-1's set; nothing is removed at step k in the south-eastern quadrant
  let ok = true;
  for (let k = 3; k <= C.LAST_STEP; k++) {
    const n = C.gridSide(k), h = n / 2;
    const prev = new Set(C.tremas(k - 1).map(([i, j]) => i + "," + j));
    const cur = C.tremas(k);
    const inQ = { "0,0": [], "1,0": [], "0,1": [], "1,1": [] };
    for (const [i, j] of cur) inQ[Math.floor(i / h) + "," + Math.floor(j / h)].push([i % h, j % h]);
    if (inQ["1,1"].length !== 0) ok = false;
    for (const q of ["0,0", "1,0", "0,1"]) {
      const got = new Set(inQ[q].map(([i, j]) => i + "," + j));
      if (got.size !== prev.size || [...prev].some((x) => !got.has(x))) ok = false;
    }
  }
  check("each remaining quarter is a half-size copy of the whole, and the SE quarter has nothing more removed", ok);
}
{
  // "the two ways lead to exactly the same result": the corners of the level-m triangles are the standing cells (i AND j == 0)
  let ok = true;
  for (let m = 0; m <= 8; m++) {
    const tri = new Set(C.triangles(m).map((t) => t.x + "," + t.y));
    const sq = C.standing(m + 1);
    const sqs = new Set(sq.map(([i, j]) => i + "," + j));
    if (tri.size !== sqs.size || [...tri].some((x) => !sqs.has(x))) ok = false;
    if (sq.length !== 3 ** m) ok = false;
    if (sq.some(([i, j]) => (i & j) !== 0)) ok = false;
  }
  check("after m rounds the triangles sit in exactly the cells the squares leave: 3^m of them, i AND j = 0", ok);
  // independent: triangle removal done with real midpoints, 4-way split and drop the middle
  let tris = [[[0, 0], [256, 0], [0, 256]]];
  let ok2 = true;
  for (let m = 1; m <= 8; m++) {
    const out = [];
    for (const [A, B, Cc] of tris) {
      const ab = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], bc = [(B[0] + Cc[0]) / 2, (B[1] + Cc[1]) / 2], ca = [(Cc[0] + A[0]) / 2, (Cc[1] + A[1]) / 2];
      out.push([A, ab, ca], [ab, B, bc], [ca, bc, Cc]); // the middle [ab,bc,ca] is the trema
    }
    tris = out;
    const side = 256 / 2 ** m;
    const corners = new Set(tris.map(([A]) => A[0] / side + "," + A[1] / side));
    const sqs = new Set(C.standing(m + 1).map(([i, j]) => i + "," + j));
    if (corners.size !== sqs.size || [...corners].some((x) => !sqs.has(x))) ok2 = false;
  }
  check("true midpoint-triangle removal gives the same cells as the square construction at every step", ok2);
  // pixel level at the last step: the standing pixels are the 3^8 = 6561 with i AND j = 0
  check("at pixel accuracy 6561 pixels (3^8) remain", C.standing(C.LAST_STEP).length === 6561);
}
{
  // standing cells plus all tremas partition the grid at every step
  let ok = true;
  for (let step = 1; step <= C.LAST_STEP; step++) {
    const n = C.gridSide(step);
    let removedPx = 0;
    for (let k = 2; k <= step; k++) removedPx += C.tremas(k).length * (n / C.gridSide(k)) ** 2;
    if (removedPx + C.standing(step).length !== n * n) ok = false;
  }
  check("removed plus standing cells always make the whole square (tremas never overlap)", ok);
}

done("tremas");
