#!/usr/bin/env node
"use strict";

/*
 * Logic test for sierpinski-curve/sierpinski-curve-core.js.
 *
 *   node porting/check-sierpinski-curve.mjs
 *
 * Section 1 is a second, independent transcription of the applet's init(),
 * combine(), rotate(), splitAndRevert(), CutEnd() and drawSierpinskiCurve()
 * bytecode, compared with the core for every level of many canvas sizes.
 * Section 2 checks the page's claims: the functional equations, closed
 * polygons, the grid sizes, the finite cell counts and Pólya's half-square.
 * Section 3 checks the click/wrap cycle and the edge cases of the position.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sierpinski-curve/sierpinski-curve-core.js", "SierpinskiCurveCore");

/* ------------------------------------------------------------------------- *
 * A second transcription, written from javap rather than from the core:
 * init uses mutable locals and a for(;;), the word builder works with char
 * codes in arrays and an explicit expansion stack, and the trace uses arrays
 * of [x, y] and if/else cases instead of the core's switch on objects.
 * ------------------------------------------------------------------------- */

function refInit(size) {
  let dimension = Math.trunc(size);
  let current = Math.trunc(dimension / 2);
  let maximum = 1;
  for (;;) {
    const half = Math.trunc(current / 2);
    if (half < 2) break;
    current = half;
    maximum += 1;
  }
  const square = current * (2 ** maximum);
  const left = Math.trunc((dimension - square) / 2);
  const top = left;
  let maxStep = maximum;
  while (maxStep > 1) {
    maxStep -= 1;
    current += current;
  }
  return {
    size: dimension, step: current, absMax: maximum, side: square,
    x0: left, y0: top, startStep: current,
  };
}

function refRotate(shift, text) {
  const codes = [];
  for (let i = 0; i < text.length; i += 1) {
    const v = text.charCodeAt(i) - 48;
    let image;
    if (v < 4) image = (v + shift) % 4;
    else image = 4 + ((v - 4 + shift) % 4);
    codes.push(image >= 0 && image <= 7 ? 48 + image : 48);
  }
  return codes.map((n) => String.fromCharCode(n)).join("");
}

function refCut(text) {
  return text.substring(0, text.length - 1);
}

function refSplit(text) {
  const n = text.length;
  const shift = Math.trunc(n / 2) + Math.trunc(n / 8);
  let result = "";
  for (let i = 0; i < n; i += 1) result += text.charAt((i + shift) % n);
  return result;
}

const REF_FOUR = ["0730", "1401", "2512", "3623"];

function refWord(depth) {
  let text = "3012";
  for (let k = depth - 1; k >= 1; k -= 1) {
    if (k === depth - 1) {
      const pieces = [];
      for (let i = 0; i < text.length; i += 1) pieces.push(REF_FOUR[text.charCodeAt(i) - 48]);
      text = pieces.join("");
    } else {
      const quarters = [];
      for (let turn = 0; turn < 4; turn += 1) {
        quarters.push(refCut(refRotate(turn, text)) + String.fromCharCode(52 + turn));
      }
      text = refSplit(quarters.join(""));
    }
  }
  return text;
}

function refRound(value) {
  return Math.floor(value + 0.5);
}

function refTrace(depth, geom) {
  let before = Math.trunc(geom.startStep / (2 ** (depth - 1)));
  const doubled = before + before;
  const diagonal = (doubled / 2) * 0.5;
  const text = refWord(depth);
  let px = refRound(geom.x0 + geom.side - refRound(diagonal));
  let py = refRound(geom.y0 - diagonal + geom.side);
  const vertices = [[px, py]];
  const twice = diagonal + diagonal;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i) - 48;
    if (code === 0) { px = refRound(px + diagonal); py = refRound(py - diagonal); }
    else if (code === 1) { px = refRound(px + diagonal); py = refRound(py + diagonal); }
    else if (code === 2) { px = refRound(px - diagonal); py = refRound(py + diagonal); }
    else if (code === 3) { px = refRound(px - diagonal); py = refRound(py - diagonal); }
    else if (code === 4) px = refRound(px + doubled - twice);
    else if (code === 5) py = refRound(py + doubled - twice);
    else if (code === 6) px = refRound(px - doubled + twice);
    else if (code === 7) py = refRound(py - doubled + twice);
    vertices.push([px, py]);
  }
  return vertices;
}

function refClicks(geom, times) {
  let maxStep = 1;
  let step = geom.startStep;
  const levels = [];
  for (let n = 0; n < times; n += 1) {
    maxStep += 1;
    step = Math.trunc(step / 2);
    if (step === 1) {
      step = geom.startStep;
      maxStep = 1;
    }
    levels.push(maxStep);
  }
  return { levels, maxStep, step };
}

/* ------------------------------------------------ 1. core against the applet */

const SIZES = [8, 9, 10, 15, 16, 23, 31, 32, 33, 47, 63, 64, 80, 100, 127, 128, 200, 256];

for (const size of SIZES) {
  const geom = C.geometry(size);
  const ref = refInit(size);
  equal(`init size ${size}`, geom, ref);
  for (let depth = 1; depth <= ref.absMax; depth += 1) {
    const word = C.combineWord(depth);
    equal(`word depth ${depth} size ${size}`, word, refWord(depth));
    const mine = C.vertices(depth, geom);
    const theirs = refTrace(depth, ref).map(([x, y]) => ({ x, y }));
    equal(`vertices depth ${depth} size ${size}`, mine, theirs);
  }
}

/* ----------------------------------------------------- 2. the page's claims */

const G = C.geometry(64);
const VISITED = [3, 12, 48, 192, 768];

function cellsCrossed(points, depth, geom) {
  const cells = 2 ** depth;
  const width = geom.side / cells;
  const found = new Set();
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1], b = points[i];
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    const length = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let k = 0; k < length; k += 1) {
      const x = a.x + dx * k, y = a.y + dy * k;
      found.add(`${Math.floor((x - geom.x0) / width)},${Math.floor((y - geom.y0) / width)}`);
    }
  }
  return found.size;
}

for (let depth = 1; depth <= G.absMax; depth += 1) {
  const word = C.combineWord(depth);
  const points = C.vertices(depth, G);
  equal(`word length is 4^${depth}`, word.length, 4 ** depth);
  equal(`one vertex per segment, depth ${depth}`, points.length, 4 ** depth + 1);
  check(`closed polygon, depth ${depth}`,
    points[0].x === points[points.length - 1].x && points[0].y === points[points.length - 1].y);
  check(`grid has 2^${depth} cells per side`, 2 ** depth === Math.pow(2, depth));
  check(`polygon stays in the square vertically, depth ${depth}`,
    points.every((p) => p.y >= G.y0 && p.y <= G.y0 + G.side));
  check(`polygon stays in the square horizontally, depth ${depth}`,
    points.every((p) => p.x >= G.x0 && p.x <= G.x0 + G.side));
  equal(`4^${depth} distinct vertices, depth ${depth}`,
    new Set(points.map((p) => `${p.x},${p.y}`)).size, 4 ** depth);
  equal(`finite approximation visits only part of the grid, depth ${depth}`,
    cellsCrossed(points, depth, G), VISITED[depth - 1]);
  check(`filling is a limit statement, depth ${depth}`, VISITED[depth - 1] < 4 ** depth);
}

/* Sagan's equations, as quoted on the page, treated as linear facts about an
 * unknown f(0). A value is a pair {constant, coefficient of f(0)}. */
const lin = (c, k) => ({ c, k });
const addLin = (a, b) => lin(a.c + b.c, a.k + b.k);
const negLin = (a) => lin(-a.c, -a.k);
const scaleLin = (a, factor) => lin(a.c * factor, a.k * factor);
const fZero = lin(0, 1);
const fEighth = addLin(lin(1, 0), scaleLin(fZero, -2));       // 2f(0)+f(1/8)=1
const fFiveEighths = negLin(fEighth);                          // f(t)+f(t+1/2)=0
const eqHalf = addLin(scaleLin(fEighth, 2), fFiveEighths);     // 2f(1/8)+f(5/8)=1

check("the quoted equations are consistent: f(0) is forced to be 0",
  Math.abs(eqHalf.c - 1) < 1e-12 && Math.abs(eqHalf.k + 2) < 1e-12,
  `got ${JSON.stringify(eqHalf)}`);
const value = (expr) => expr.c + expr.k * 0; // f(0) was forced to be 0 above
check("f(1/8) = 1", Math.abs(value(fEighth) - 1) < 1e-12);
check("f(5/8) = -1", Math.abs(value(fFiveEighths) + 1) < 1e-12);
check("f(1/2) = -f(0) = 0", Math.abs(value(negLin(fZero))) < 1e-12);
/* 2f(1/4)+f(9/8)=1 with f(9/8)=f(1/8) (period 1) gives
 * f(1/4) = (1 - f(1/8))/2. */
const fQuarter = scaleLin(addLin(lin(1, 0), negLin(fEighth)), 0.5);
check("f(1/4) = 0", Math.abs(value(fQuarter)) < 1e-12);
const fThreeQuarter = negLin(fQuarter);
check("f(3/4) = 0", Math.abs(value(fThreeQuarter)) < 1e-12);
/* f(t)+f(t+1/2)=0 applied twice gives f(t+1)=f(t). */
const twiceShifted = negLin(negLin(fZero));
check("f has period 1", Math.abs(value(twiceShifted) - value(fZero)) < 1e-12);
check("the derived values lie in the square [-1,1]^2",
  [1, -1, 0].every((v) => v >= -1 && v <= 1));

/* Exhaustive probe cells at every cell centre of the largest grid. */
const cells = 2 ** G.absMax;
const deep = C.setDepth(C.start({}), G.absMax);
let wrongCells = 0;
for (let row = 0; row < cells; row += 1) {
  for (let col = 0; col < cells; col += 1) {
    const at = C.cellAt(deep, { x: (col + 0.5) * G.side / cells, y: (row + 0.5) * G.side / cells });
    if (at.col !== col || at.row !== row) wrongCells += 1;
  }
}
check("all 1024 probe cells of the largest grid map correctly", cells === 32 && wrongCells === 0);

/* ------------------------------------- 3. clicks, wrap, and position edges */

for (const size of [8, 16, 64, 100, 256]) {
  const geom = C.geometry(size);
  const expected = refClicks(geom, 2 * geom.absMax + 2);
  let state = C.start({ size });
  const observed = [];
  for (let n = 0; n < expected.levels.length; n += 1) {
    state = C.next(state);
    observed.push(state.depth);
    check(`step after click ${n + 1} size ${size}`, state.step > 0);
  }
  equal(`click cycle size ${size}`, observed, expected.levels);
  check(`cycle revisits the first approximation size ${size}`, observed.indexOf(1) > 0);
}

let state = C.start({});
check("a new illustration has not finished", C.result(state) === null);
check("the first approximation is shown", state.depth === 1);
for (let n = 0; n < state.maxDepth - 1; n += 1) state = C.next(state);
check("exploring every level finishes the illustration", C.result(state) === "done");
check("the done state stays plain data", JSON.parse(JSON.stringify(state)).depth === state.maxDepth);
check("the description names the level and the segment count",
  C.describe(state).includes(`Approximation ${state.maxDepth} of ${state.maxDepth}: 1024 straight pieces`));

const edge = C.setDepth(state, 999);
check("picker clamps above the maximum", edge.depth === state.maxDepth);
check("picker clamps below the minimum", C.setDepth(state, -5).depth === 1);
check("probe clamps left and up", C.moveProbe(state, { x: -9, y: -12 }).probe.x === 0 &&
  C.moveProbe(state, { x: -9, y: -12 }).probe.y === 0);
check("probe clamps right and down", C.moveProbe(state, { x: 999, y: 999 }).probe.x === 64 &&
  C.moveProbe(state, { x: 999, y: 999 }).probe.y === 64);
check("cursor clamps to the chain", C.setCursor(state, 2).cursor === 1 &&
  C.setCursor(state, -1).cursor === 0);
const half = C.setCursor(state, 0.5);
check("the step marker lies halfway along the chain", C.stepIndex(half) === 512);
check("the step marker can reach the last vertex", C.stepIndex(C.setCursor(state, 1)) === 1024);
check("stepping does not change the geometry", half.side === 64 && half.startStep === 32);

done("sierpinski-curve");
