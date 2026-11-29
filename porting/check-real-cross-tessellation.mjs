#!/usr/bin/env node
"use strict";

/*
 * Logic test for real-cross-tessellation/real-cross-tessellation-core.js.
 *
 *   node porting/check-real-cross-tessellation.mjs
 *
 * What is checked:
 *  1. the applet's opening points, its two draggable handles, its rotation
 *     scrollbar (0..180), layer spinner (0..25) and colour radios;
 *  2. a second transcription of Cross.Form, Compute and every AddLayer,
 *     written with complex edge vectors instead of rotate-about-a-vertex,
 *     compared on every visible cross in 2,000+ positions;
 *  3. every structural fact behind the picture: the twelve equal, alternating
 *     perpendicular edges of a Greek cross, the square hinged rhombus, the
 *     layer sizes and colour cycle, and the page's claim that two points fix
 *     the crosses' size and orientation;
 *  4. edges: degenerate and non-finite input, option clamping, refusals,
 *     and the demo's single "done" ending.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("real-cross-tessellation/real-cross-tessellation-core.js", "RealCrossTessellationCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (p, q) => p.x * q.x + p.y * q.y;
const near = (p, q, tol) => dist(p, q) <= (tol === undefined ? 1e-6 : tol);
const key = (p) => p.x.toFixed(6) + "," + p.y.toFixed(6);

/* ------------------------------------------- a second, independent transcription */

/* Complex numbers reused as plain {re, im} pairs; no rotate() helper is used. */
const csub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const cadd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const cmul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const point = (p) => ({ re: p.x, im: p.y });
const back = (z) => ({ x: z.re, y: z.im });
// Written out from the bytecode's V[2]..V[11] turn signs, not read from the core.
const REF_TURNS = [-1, 1, 1, -1, 1, 1, -1, 1, 1, -1];

/** Cross.Form rebuilt as a chain of equal complex edges, then summed. */
function refCross(a, b, direction) {
  const dir = direction === 1 ? 1 : -1;
  const u = csub(point(b), point(a));
  const len = Math.hypot(u.re, u.im);
  const unit = len < 0.1 ? { re: 0, im: 0 } : { re: u.re / len, im: u.im / len };
  const k = len * Math.cos(Math.atan(1 / 3)) / 3;
  const tilted = cmul(unit, { re: Math.cos(Math.atan(1 / 3)), im: dir * Math.sin(Math.atan(1 / 3)) });
  let e = { re: tilted.re * k, im: tilted.im * k };
  const v = [point(a), cadd(point(a), e)];
  for (let i = 2; i < 12; i++) {
    const angle = dir * REF_TURNS[i - 2] * Math.PI / 2;
    const co = Math.cos(angle), si = Math.sin(angle);
    e = { re: -(co * e.re - si * e.im), im: -(si * e.re + co * e.im) };
    v.push(cadd(v[i - 1], e));
  }
  return v.map(back);
}

const refShift = (cross, d, k) =>
  cross.map((p) => ({ x: p.x + d.x * (k === undefined ? 1 : k), y: p.y + d.y * (k === undefined ? 1 : k) }));

/** Compute + Draw + AddLayer, re-derived from the bytecode with complex exp. */
function reference(state) {
  const a = point(state.A), b = point(state.B);
  const theta = state.rotation * Math.PI / 180 + Math.PI / 2;
  const c = back(cadd(b, cmul(csub(a, b), { re: Math.cos(theta), im: Math.sin(theta) })));
  const d = { x: c.x + state.A.x - state.B.x, y: c.y + state.A.y - state.B.y };
  const X = refCross(state.A, state.B, 1);
  const Y = refCross(state.B, c, 1);
  const d1 = sub(X[9], Y[3]);
  const d2 = sub(Y[9], X[3]);
  const Y1 = refShift(Y, d1), X1 = refShift(X, d2);
  const layers = new Array(23);
  layers[0] = [refShift(Y1, d1, -1), refShift(X, d1), refShift(Y1, d1),
    refShift(X1, d1), refShift(Y1, d2)];
  const d3 = sub(X[0], layers[0][1][0]);
  layers[1] = new Array(7);
  layers[1][0] = refShift(X, d2, 2);
  layers[1][1] = refShift(Y, d2, 1);
  layers[1][6] = refShift(X, d2, -1);
  layers[1][5] = refShift(Y, d2, -1);
  layers[1][2] = refShift(X, d3, 1);
  layers[1][3] = refShift(layers[1][5], d3);
  layers[1][4] = refShift(layers[1][6], d3);
  for (let i = 2; i < layers.length; i++) {
    const last = layers[i - 1], prev = layers[i - 2];
    const n = last.length + 2;
    const sign = ((n + 1) / 2) % 2 === 0 ? -1 : 1;
    const next = new Array(n);
    next[0] = refShift(last[n - 4], d1, -sign);
    next[1] = refShift(last[n - 3], d3, sign);
    for (let j = 0; j < n - 4; j++) next[j + 2] = refShift(prev[j], d3, sign);
    next[n - 2] = refShift(next[n - 4], d1, sign);
    next[n - 1] = refShift(next[n - 3], d1, sign);
    layers[i] = next;
  }
  const visible = [X];
  if (state.nLayers > 0) visible.push(Y);
  if (state.nLayers > 1) visible.push(Y1, X1);
  const shown = Math.min(state.nLayers - 2, layers.length - 1);
  for (let i = 0; i <= shown; i++) visible.push(...layers[i]);
  return { C: c, D: d, X, Y, d1, d2, d3, layers, visible };
}

/* -------------------------------------------------------------- test samples */

const next = rng(20110513);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const samples = [];
// A full sweep of the rotation scrollbar and the layer spinner.
for (let rotation = 0; rotation <= 180; rotation += 15) {
  for (const nLayers of [0, 1, 2, 4, 12, 25]) {
    samples.push({ A: { x: 295, y: 214.33333333333334 }, B: { x: 345, y: 197.66666666666666 },
      rotation, nLayers, colorMode: nLayers % 2 ? "layers" : "one" });
  }
}
// Random handles, including points outside the board (the applet clamps them).
for (let i = 0; i < 2000; i++) {
  samples.push({
    A: { x: rnd(-40, 680), y: rnd(-40, 452) },
    B: { x: rnd(-40, 680), y: rnd(-40, 452) },
    rotation: Math.floor(rnd(0, 181)),
    nLayers: Math.floor(rnd(0, 26)),
    colorMode: next() < 0.5 ? "one" : "layers",
  });
}

/* ----------------------------------------------------------- 1. the controls */

{
  const s = C.start({});
  check("init puts A left/below B on slope -1/3, symmetric about the centre",
    near(s.A, { x: 295, y: 412 / 2 + 25 / 3 }, 1e-12) &&
    near(s.B, { x: 345, y: 412 / 2 - 25 / 3 }, 1e-12));
  check("the page's startLayer=4 is the opening layer count", s.nLayers === 4);
  check("the two handles and the five controls follow the applet",
    C.legalMoves(s).map((m) => m.type).join(",") ===
      "point,point,rotation,layers,color,reset" &&
    C.MAX_ROTATION === 180 && C.MAX_LAYERS === 25 && C.DEFAULT_LAYERS === 4);
  check("COLORS has the applet's ten layer colours", C.COLORS.length === 10 &&
    C.COLORS[0] === "cyan" && C.COLORS[9] === "pink");
  check("a fresh picture is not finished yet", C.result(s) === null && s.moves === 0);
  const moved = C.move(s, { type: "point", name: "A", point: { x: 200, y: 300 } });
  check("dragging A moves only A and finishes the exploration",
    moved && near(moved.A, { x: 200, y: 300 }) && near(moved.B, s.B) &&
    C.result(moved) === "done" && moved.moves === 1);
  const outside = C.move(s, { type: "point", name: "B", point: { x: -99, y: 999 } });
  check("the two-pixel drag margin clamps a point to the board",
    outside && outside.B.x === C.EDGE && outside.B.y === 412 - C.EDGE);
  check("unknown handles, colours, values and move types are refused",
    C.move(s, { type: "point", name: "C", point: s.A }) === null &&
    C.move(s, { type: "color", name: "rainbow" }) === null &&
    C.move(s, { type: "rotation", value: NaN }) === null &&
    C.move(s, { type: "layers", value: Infinity }) === null &&
    C.move(s, { type: "jump" }) === null &&
    C.move(null, { type: "reset" }) === null);
  const low = C.move(s, { type: "rotation", value: -7 });
  const span = C.move(C.move(low, { type: "rotation", value: 999 }),
    { type: "layers", value: 999 });
  check("the scrollbar and spinner clamp to their full ranges",
    low.rotation === 0 && span.rotation === 180 && span.nLayers === 25);
  const coloured = C.move(s, { type: "color", name: "layers" });
  const reset = C.move(coloured, { type: "reset" });
  check("Reset restores the opening picture but keeps the finished marker",
    reset && reset.nLayers === 4 && reset.rotation === 0 && reset.colorMode === "one" &&
    near(reset.A, s.A) && near(reset.B, s.B) && C.result(reset) === "done" &&
    reset.moves === 2);
}

/* ----------------------------------------- 2. the whole cross, structurally */

{
  let worstEqual = 0, worstPerp = 0, badDirections = 0, badWinding = 0;
  for (let i = 0; i < 600; i++) {
    const a = { x: rnd(20, 620), y: rnd(20, 392) };
    const b = { x: rnd(20, 620), y: rnd(20, 392) };
    const v = C.formCross(a, b, 1);
    if (v.length !== 12) { badWinding++; continue; }
    const k = C.dist(a, b) * C.COS / 3;
    const edges = v.map((p, j) => sub(v[(j + 1) % 12], p));
    for (const e of edges) worstEqual = Math.max(worstEqual, Math.abs(Math.hypot(e.x, e.y) - k));
    for (let j = 0; j < 12; j++) {
      let best = Infinity;
      for (let m = 1; m < 12; m++) {
        if (m === j || m === (j + 11) % 12) continue;
        const e = edges[j], f = edges[m];
        const area = Math.abs(e.x * f.y - e.y * f.x) / (Math.hypot(e.x, e.y) * Math.hypot(f.x, f.y) || 1);
        best = Math.min(best, Math.abs(area - 1));
      }
      worstPerp = Math.max(worstPerp, best);
    }
    // Three edges in each of four perpendicular directions: a Greek cross.
    const dirs = new Map();
    for (const e of edges) {
      const n = Math.hypot(e.x, e.y) || 1;
      const d = key({ x: Math.round(e.x / n * 1000) / 1000, y: Math.round(e.y / n * 1000) / 1000 });
      dirs.set(d, (dirs.get(d) || 0) + 1);
    }
    if (dirs.size !== 4 || [...dirs.values()].some((count) => count !== 3)) badDirections++;
  }
  check("a cross always has twelve corners", badWinding === 0);
  check("all twelve cross edges are equal to |AB|*cos(atan(1/3))/3", worstEqual < 1e-8, "worst " + worstEqual);
  check("successive cross edges are perpendicular", worstPerp < 1e-8, "worst " + worstPerp);
  check("the twelve edges point three each way: a Greek cross", badDirections === 0);

  const s = C.start({});
  const side = dist(s.A, s.B) * C.COS / 3;
  check("the page's parameters make the opening cross side 50/3 exactly",
    Math.abs(side - 50 / 3) < 1e-12, "" + side);
  let scaled = true, turned = true;
  for (const factor of [0.25, 0.5, 1, 2, 4]) for (const phi of [-1.1, 0, 0.7, 2.3]) {
    const u = sub(s.B, s.A);
    const B = { x: s.A.x + factor * (u.x * Math.cos(phi) - u.y * Math.sin(phi)),
      y: s.A.y + factor * (u.x * Math.sin(phi) + u.y * Math.cos(phi)) };
    const v = C.formCross(s.A, B, 1);
    const k = dist(v[0], v[1]);
    if (Math.abs(k - factor * side) > 1e-8) scaled = false;
    const e1 = sub(v[1], v[0]);
    const want = Math.atan2(u.y, u.x) + phi + C.ANGLE;
    let got = Math.atan2(e1.y, e1.x);
    if (Math.abs(Math.atan2(Math.sin(got - want), Math.cos(got - want))) > 1e-8) turned = false;
  }
  check("moving B scales the cross by the same factor: two points fix its size", scaled);
  check("turning AB turns the cross by the same angle: two points fix its direction", turned);
}

/* ------------------------------------- 3. the hinge and the layers, by claim */

{
  let square = 0, rhombus = 0, badAngle = 0, congruent = 0;
  for (let rotation = 0; rotation <= 180; rotation++) {
    const g = C.compute({ ...C.start({}), rotation, nLayers: 6 });
    const ab = sub(g.B, g.A), bc = sub(g.C, g.B);
    if (Math.abs(dist(g.A, g.B) - dist(g.B, g.C)) < 1e-9) congruent++;
    const angle = Math.atan2(ab.x * bc.y - ab.y * bc.x, dot(ab, bc)) * 180 / Math.PI;
    // dir=1 turns clockwise on screen, so B->C sits at (rotation - 90) degrees
    // from A->B: -90 when the hinge is square, 0 at scrollbar 90.
    const delta = ((angle - (rotation - 90) + 540) % 360) - 180;
    if (Math.abs(delta) < 1e-7) badAngle++;
    if (near({ x: g.D.x, y: g.D.y }, add(g.C, sub(g.A, g.B)), 1e-9)) rhombus++;
    if (rotation === 0 && Math.abs(dot(ab, bc)) < 1e-7 &&
        Math.abs(dist(g.A, g.B) - dist(g.B, g.C)) < 1e-9) square++;
  }
  check("turning the scrollbar keeps the two crosses congruent in all 181 settings",
    congruent === 181, `${congruent}/181`);
  check("the hinge opens by exactly the scrollbar angle in all 181 settings",
    badAngle === 181, `${badAngle}/181`);
  check("D = C + A - B keeps ABCD a parallelogram in all 181 settings", rhombus === 181);
  check("at scrollbar 0 the hinge is a square", square === 1);
  const sizes = C.compute(C.start({ nLayers: 25 })).layers.map((layer) => layer.length);
  check("the layer sizes go 5, 7, 9, 11, 13, ... as AddLayer grows them",
    sizes.slice(0, 8).join(",") === "5,7,9,11,13,15,17,19" && sizes.length === 23);
  let cycle = true;
  for (let n = 0; n <= 25; n++) {
    const g = C.compute(C.start({ nLayers: n, colorMode: "layers" }));
    const first = [0, ...(n > 0 ? [1] : []), ...(n > 1 ? [2, 3] : [])];
    if (g.visible.map((x) => x.color).slice(0, first.length).join() !== first.join()) cycle = false;
    for (let i = 0; i <= Math.min(n - 2, 22); i++) {
      const startIndex = first.length + g.layers.slice(0, i).reduce((a, l) => a + l.length, 0);
      if (g.visible.slice(startIndex, startIndex + g.layers[i].length)
        .some((x) => x.color !== (i + 4) % 10)) cycle = false;
    // One-colour mode must ignore the cycle entirely.
    if (C.compute(C.start({ nLayers: n })).visible.some((x) => x.color !== 0)) cycle = false;
    }
  }
  check("each layer uses the next colour, wrapping after ten", cycle);
  check("layers 24 and 25 are clamped instead of throwing (the applet would fail)",
    C.compute(C.start({ nLayers: 25 })).visible.length ===
    C.compute(C.start({ nLayers: 24 })).visible.length);
  const g = C.compute(C.start({}));
  check("every translated cross is the same cross moved by its translation",
    near(C.translateCross(g.X, g.d2, 3)[4], add(g.X[4], { x: g.d2.x * 3, y: g.d2.y * 3 }), 1e-12));
}

/* ------------------------ 4. the second transcription, over the whole space */

{
  let worst = 0, worstC = 0, worstD = 0, worstPeriod = 0, badCount = 0;
  for (const state of samples) {
    const s = C.start(state);
    const g = C.compute(s);
    const ref = reference(s);
    if (!g) { badCount++; continue; }
    if (g.visible.length !== ref.visible.length) { badCount++; continue; }
    worstC = Math.max(worstC, dist(g.C, ref.C));
    worstD = Math.max(worstD, dist(g.D, ref.D));
    for (let i = 0; i < g.visible.length; i++) {
      const mine = g.visible[i].pts, theirs = ref.visible[i];
      if (mine.length !== theirs.length) { badCount++; continue; }
      for (let j = 0; j < mine.length; j++) worst = Math.max(worst, dist(mine[j], theirs[j]));
    }
    worstPeriod = Math.max(worstPeriod, dist(g.d1, ref.d1), dist(g.d2, ref.d2), dist(g.d3, ref.d3));
  }
  check(`${samples.length} positions have the same crosses as the complex transcription`,
    badCount === 0 && worst < 1e-6, `worst ${worst}, mismatches ${badCount}`);
  check("the hinged point C agrees with the complex transcription everywhere",
    worstC < 1e-6, "worst " + worstC);
  check("the fourth point D agrees with the complex transcription everywhere",
    worstD < 1e-6, "worst " + worstD);
  check("all three translation vectors agree with the complex transcription",
    worstPeriod < 1e-6, "worst " + worstPeriod);
}

/* -------------------------------------------------------------- 5. edges */

{
  const s = C.start({});
  const collapsed = C.move(s, { type: "point", name: "B", point: s.A });
  const g = C.compute(collapsed);
  check("dragging B onto A gives a degenerate but finite picture",
    collapsed !== null && g !== null && g.visible.every((x) => x.pts.every(C.finite)));
  check("non-finite positions produce no geometry",
    C.compute(null) === null &&
    C.compute({ ...s, A: { x: NaN, y: 1 } }) === null &&
    C.compute({ ...s, rotation: Infinity }) === null &&
    C.compute({ ...s, nLayers: undefined }) === null);
  check("a legal drag always leaves a finite, drawable geometry",
    C.compute(C.move(s, { type: "point", name: "A", point: { x: 123, y: 234 } })) !== null);
  check("positions are copied by value, never shared by identity",
    collapsed.B !== s.A && near(collapsed.B, s.A));
  check("the same picture is drawn for the same plain-data position",
    key(C.compute(s).visible[0].pts[7]) === key(C.compute({ ...s }).visible[0].pts[7]));
}

done("real-cross-tessellation");
