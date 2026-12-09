#!/usr/bin/env node
"use strict";

/*
 * Logic test for tricky/tricky-core.js, the Eye Opener 99 = 100 applet.
 *
 *   node porting/check-tricky.mjs
 *
 * The first section is a second, independent transcription of the applet's
 * own methods (reset, DefinePolygons, CheatHere, UpdatePos) and compares it
 * with the core at EVERY integer drag position inside the board, for every
 * size the options offer.  The second section checks every claim on the
 * cut-the-knot page: the area formula, the distributive split, the three
 * example identities, the staircase step height and the missing square.
 * The last section checks the edge cases a player can reach (size clamps,
 * drag clamps, exact fitting, no loss state).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("tricky/tricky-core.js", "TrickyCore");

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const pt = (p) => `${p.x},${p.y}`;
const samePoints = (a, b) => a.length === b.length && a.every((p, i) => pt(p) === pt(b[i]));

/* ------------------------------------------------- 1. the starting layout */

equal("size range is the applet's", [C.MIN_N, C.MAX_N], [5, 25]);
equal("applet canvas is 400 by 350", [C.WIDTH, C.HEIGHT], [400, 350]);

for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  const st = C.start({ n });
  const g = C.geometry(st);
  check(`n=${n}: the rectangle is (n+1) by (n-1) cells`,
    g.rectS.width === g.s * (n + 1) && g.rectS.height === g.s * (n - 1));
  check(`n=${n}: the square is n by n cells, one right and one up`,
    g.rectE.width === g.s * n && g.rectE.height === g.s * n &&
    g.rectE.x === g.rectS.x + g.s && g.rectE.y === g.rectS.y - g.s);
  equal(`n=${n}: the piece starts resting on the rectangle`, [st.dx, st.dy], [0, 0]);
}

equal("default size is 10 (9 by 11 = 99)", C.start({}).n, 10);

/* ------------------ 2. a second transcription of the applet's own methods */

/*
 * Written straight from javap, without using the core's helpers: integer
 * divisions use `| 0`, the polygons use their own loops, and the finished
 * test uses the Java two-branch CheatHere with u and v.
 */
function javaApplet(n, dx, dy, width, height) {
  const dim = { width, height };
  const s0 = Math.min(dim.width / n, dim.height / n) / 5;
  const s = (Math.ceil(s0) + 0.5 | 0) * 3;
  const wide = s * (n + 1);
  const high = s * (n - 1);
  const half = (v) => v / 2 | 0; // Java int division happens before +40
  const rectS = { x: half(dim.width - wide), y: half(dim.height - high) + 40, w: wide, h: high };
  const rectE = { x: half(dim.width - wide) + s, y: half(dim.height - high) + 40 - s, w: wide - s, h: high + s };

  let cheatValue;
  {
    const t = s / 3 | 0;
    const q = s - high * 1.0 / n | 0;
    const upperLeft = { x: rectS.x + dx, y: rectS.y + dy };
    const u = upperLeft.y - (rectE.y + t);
    const v = rectS.y - t - upperLeft.y;
    if (u > 0) cheatValue = q;
    else if (v > 0) cheatValue = 0;
    else cheatValue = v / t + 0.5 | 0;
  }

  const lower = [];
  {
    let level = rectS.y + rectS.h;
    for (let i = 0; i < n; i++) {
      const px = rectS.x + (i + 1) * s;
      lower.push([px, level]);
      level = rectS.y + (rectS.h - rectS.h * (i + 1) / n | 0);
      lower.push([px, level]);
    }
    lower.push([rectS.x + rectS.w, level], [rectS.x + rectS.w, rectS.y + rectS.h], [rectS.x + s, rectS.y + rectS.h]);
  }
  const upper = [];
  {
    const ux = rectS.x + dx, uy = rectS.y + dy;
    for (let i = 0; i < n; i++) {
      const level = uy + (rectS.h - rectS.h * i / n | 0);
      upper.push([ux + i * s, level], [ux + (i + 1) * s, level]);
    }
    upper.push([ux + s * n, uy - cheatValue], [ux, uy - cheatValue], [ux, uy + rectS.h]);
  }
  const upperLeft = { x: rectS.x + dx, y: rectS.y + dy };
  const finished = upperLeft.x === rectS.x + s && upperLeft.y - cheatValue === rectS.y - s;
  const asPoints = (arr) => arr.map(([x, y]) => ({ x, y }));
  return { s, rectS, rectE, cheatValue, lower: asPoints(lower), upper: asPoints(upper), finished };
}

for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  const s = C.cellSize(n);
  const zero = C.start({ n });
  let allCheat = true, allLower = true, allUpper = true, allFinish = true, allLayout = true;
  let cases = 0;
  for (let dx = -s; dx <= 2 * s; dx++) {
    for (let dy = -2 * s; dy <= s; dy++) {
      const state = C.dragTo(zero, dx, dy);
      const g = C.geometry(state);
      const a = javaApplet(n, state.dx, state.dy, C.WIDTH, C.HEIGHT);
      cases++;
      if (a.s !== g.s || a.rectS.x !== g.rectS.x || a.rectS.y !== g.rectS.y ||
          a.rectE.x !== g.rectE.x || a.rectE.y !== g.rectE.y) allLayout = false;
      if (a.cheatValue !== g.cheater) allCheat = false;
      if (!samePoints(a.lower, g.lower)) allLower = false;
      if (!samePoints(a.upper, g.upper)) allUpper = false;
      if (a.finished !== g.finished) allFinish = false;
    }
  }
  check(`n=${n}: core matches the applet's reset/layout at all ${cases} drags`, allLayout);
  check(`n=${n}: core matches CheatHere at all ${cases} drags`, allCheat);
  check(`n=${n}: core matches DefinePolygons' lower piece at all ${cases} drags`, allLower);
  check(`n=${n}: core matches DefinePolygons' upper piece at all ${cases} drags`, allUpper);
  check(`n=${n}: core matches UpdatePos' finished test at all ${cases} drags`, allFinish);
}

/* --------------------------------------- 3. every claim on the applet's page */

check("(n-1)(n+1) = n^2 - 1 for every n from 2 to 1000", (() => {
  for (let n = 2; n <= 1000; n++) if ((n - 1) * (n + 1) !== n * n - 1) return false;
  return true;
})());

for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  const rectArea = (n - 1) * (n + 1);
  const squareArea = n * n;
  check(`n=${n}: the rectangle has ${rectArea} squares, one fewer than ${squareArea}`,
    rectArea === squareArea - 1);
  check(`n=${n}: distributive split N1=(n-1)+(n-1)n`,
    (n - 1) + (n - 1) * n === rectArea);
  check(`n=${n}: distributive split N2=n+n(n-1)`,
    n + n * (n - 1) === squareArea);
  check(`n=${n}: the row of n beats the column of n-1 by exactly one`,
    n - (n - 1) === squareArea - rectArea);
  check(`n=${n}: n staircase steps of (n-1)/n cells cover n-1 cells`,
    near(n * ((n - 1) / n), n - 1));
}

equal("the page's 24 = 25 is n=5", [4 * 6, 5 * 5], [24, 25]);
equal("the page's 48 = 49 is n=7", [6 * 8, 7 * 7], [48, 49]);
equal("the page's 99 = 100 is n=10", [9 * 11, 10 * 10], [99, 100]);

for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  const zero = C.start({ n });
  const g = C.geometry(zero);
  const fitted = C.geometry(C.dragTo(zero, g.s, -g.s));
  const pieces = C.polygonArea(fitted.lower) + C.polygonArea(fitted.upper);
  check(`n=${n}: at the fit the pieces still cover only n^2-1 squares`,
    near(pieces, g.s * g.s * (n * n - 1)));
  check(`n=${n}: the square outline is exactly one cell bigger than the pieces`,
    near(g.s * g.s * n * n - pieces, g.s * g.s));
  // The page's ideal strip is n cells wide and 1/n cell tall = one cell.
  // The applet draws a whole-pixel strip instead; m <= round(s/n), and for
  // n=25 (s=9) m=0, so the page's "always" is only true in the algebra.
  const idealPixels = g.s / n;
  const drawnPixels = g.cheater;
  check(`n=${n}: the pixel cheat is floor(s/n), never more than the ideal s/n`,
    drawnPixels === Math.floor(idealPixels + 1e-9) && drawnPixels <= idealPixels);
  check(`n=${n}: the ideal hidden strip n*(s/n) is one cell`,
    near(n * idealPixels, g.s));
  check(`n=${n}: the cheat is full until the piece is lifted two thirds of a cell, then zero`,
    C.cheat(n, g.s, -Math.floor(2 * g.s / 3) + 1) === drawnPixels &&
    C.cheat(n, g.s, -Math.ceil(2 * g.s / 3) - 1) === 0);
}

equal("at n=25 the pixel strip is zero, though the algebra still gives one square",
  [C.cellSize(25), C.cheat(25, C.cellSize(25), 0), 25 * 25 - 24 * 26], [9, 0, 1]);

/* ------------------------------------------ 4. rules, edges and the ending */

equal("small sizes below 5 clamp to 5", C.clampN(1), 5);
equal("large sizes above 25 clamp to 25", C.clampN(999), 25);
equal("a non-numeric size falls back to 10", C.clampN(NaN), 10);
equal("drag clamp keeps the piece on the board",
  C.dragTo(C.start({}), -999, 999), { n: 10, width: 400, height: 350, dx: -21, dy: 21 });

for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  const zero = C.start({ n });
  const g = C.geometry(zero);
  const fits = C.dragTo(zero, g.s, -g.s);
  equal(`n=${n}: exactly one drag fits the piece`, C.result(fits), "done");
  check(`n=${n}: fitting is the only result, there is no loss`,
    C.result(zero) === null && C.result(C.dragTo(zero, g.s, -g.s + 1)) === null &&
    C.result(C.dragTo(zero, g.s - 1, -g.s)) === null);
  check(`n=${n}: arrow nudges reach the fit one pixel at a time`, (() => {
    let st = zero;
    for (let i = 0; i < g.s; i++) st = C.move(st, { dx: 1, dy: 0 });
    for (let i = 0; i < g.s; i++) st = C.move(st, { dx: 0, dy: -1 });
    return st.dx === g.s && st.dy === -g.s && C.result(st) === "done";
  })());
}

equal("the core never changes the position it is given", (() => {
  const st = C.start({ n: 10 });
  const before = JSON.stringify(st);
  C.move(st, { dx: 5, dy: -5 });
  C.dragTo(st, 21, -21);
  return JSON.stringify(st) === before;
})(), true);

done("check-tricky");
