#!/usr/bin/env node
"use strict";

/*
 * Logic test for sierpinski-gasket-addressing/sierpinski-gasket-addressing-core.js.
 *
 *   node porting/check-sierpinski-gasket-addressing.mjs
 *
 * 1. A second transcription of the applet's own methods (GetMidpoints,
 *    Shrink, Shrink1, Triangle.Transform, DrawTriangle, DrawTransform,
 *    DrawFrame, DrawVector and the A/B/C/Back/Reset actions), written as
 *    literally as the bytecode and compared with the core on every address
 *    up to length six, for four different triangles and all option settings.
 * 2. Every claim on the cut-the-knot page: the three half-size maps, the
 *    reverse-order address formula, same final triangle from both views,
 *    different intermediate triangles, where an iterate may start, random
 *    letters appearing almost surely, and the footnote about nine maps of
 *    coefficient 1/4. Two of the page's "regardless/always" claims need a
 *    qualification; the test asserts what is actually true and says so.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sierpinski-gasket-addressing/sierpinski-gasket-addressing-core.js", "SierpinskiGasketAddressingCore");

/* ------------------------------------------------- the applet's own methods */

/* Independent copy: arrays are mutated exactly as the Java code mutates
   them; the address is a vector of strings, and DrawTransform reads it
   from the end. */
function javaStart(w, h) {
  const A = { x: w / 12, y: h - h / 12 };
  const B = { x: w - w / 12, y: h - h / 12 };
  return { P: [A, B, { x: (A.x + 2 * B.x) / 3, y: h / 12 }], Address: [], Trema: true, Digits: false };
}
function javaAdd(st, k) { st.Address.push("" + k); }
function javaRemoveLast(st) { if (st.Address.length) st.Address.splice(st.Address.length - 1, 1); }
function javaReset(st) { st.Address = []; }
function javaMid(p, q) { return { x: (p.x + q.x) / 2.0, y: (p.y + q.y) / 2.0 }; }
function javaGetMidpoints(t) {
  const m = new Array(3);
  for (let i = 0; i < 3; i++) m[i] = javaMid(t[i], t[(i + 1) % 3]);
  return m;
}
function javaShrink(t, m, s) {
  if (s === 0) { t[1] = m[0]; t[2] = m[2]; }
  else if (s === 1) { t[0] = m[0]; t[2] = m[1]; }
  else { t[0] = m[2]; t[1] = m[1]; }
  return t;
}
function javaShrink1(t, m, s) {
  const r = new Array(3);
  if (s === 0) { r[0] = t[0]; r[1] = m[0]; r[2] = m[2]; }
  else if (s === 1) { r[0] = m[0]; r[1] = t[1]; r[2] = m[1]; }
  else { r[0] = m[2]; r[1] = m[1]; r[2] = t[2]; }
  return r;
}
function javaTransform(t, P, s) {
  const r = new Array(3);
  for (let i = 0; i < 3; i++) r[i] = javaMid(P[s], t[i]);
  return r;
}
function javaDrawTriangle(st) {
  let tri = st.P.map((p) => ({ x: p.x, y: p.y }));
  const rows = [];
  for (let i = 0; i < st.Address.length; i++) {
    const m = javaGetMidpoints(tri);
    tri = javaShrink(tri, m, parseInt(st.Address[i], 10));
    rows.push({ guide: m.map((p) => ({ x: p.x, y: p.y })), fill: tri.map((p) => ({ x: p.x, y: p.y })),
      color: (st.Address.length - 1 - i) % 7 });
  }
  return rows;
}
function javaDrawTransform(st) {
  const n = st.Address.length;
  let tri = st.P.map((p) => ({ x: p.x, y: p.y }));
  const rows = [];
  for (let i = 0; i < n; i++) {
    tri = javaTransform(tri, st.P, parseInt(st.Address[n - i - 1], 10));
    rows.push({ fill: tri.map((p) => ({ x: p.x, y: p.y })), color: (n - i - 1) % 7 });
  }
  return rows;
}
function javaDrawFrame(st, tri, depth) {
  if (depth <= 0) return [];
  const m = javaGetMidpoints(tri);
  if (depth - 1 >= 0) parseInt(st.Address[depth - 1], 10); // read, but unused by the applet
  let out = [m.map((p) => ({ x: p.x, y: p.y }))];
  for (let j = 0; j < 3; j++) out = out.concat(javaDrawFrame(st, javaShrink1(tri, m, j), depth - 1));
  return out;
}
function javaDrawVector(st) {
  let text = "";
  for (let i = 0; i < st.Address.length; i++) {
    const k = parseInt(st.Address[i], 10);
    text += st.Digits ? ["1", "2", "3"][k] : ["A", "B", "C"][k];
  }
  if (st.Trema && st.Address.length) text += " ...";
  return text;
}
function javaItemState(st, trema, digits) { st.Trema = trema; st.Digits = digits; }

const clone = (p) => ({ x: p.x, y: p.y });
const key = (obj) => JSON.stringify(obj);
const shapeKey = (tri) => key(tri.map((p) => [p.x, p.y]));
const unorderedKey = (tri) => JSON.stringify(tri.map((p) => [Number(p.x.toFixed(6)), Number(p.y.toFixed(6))]).sort());
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
function addresses(maxLen) {
  const out = [[]];
  let prev = [[]];
  for (let n = 1; n <= maxLen; n++) {
    const next = [];
    for (const a of prev) for (let k = 0; k < 3; k++) next.push(a.concat(k));
    out.push(...next);
    prev = next;
  }
  return out;
}

/* ----------------------------- 1. the core against the applet's own methods */

{
  const all = addresses(6);
  const dimensions = [[360, 264], [400, 300], [121, 307], [600, 240]];
  let chainOK = true, transformOK = true, textOK = true, actionOK = true, n = 0;
  for (const [w, h] of dimensions) {
    const jt = javaStart(w, h);
    for (const a of all) {
      javaReset(jt);
      javaItemState(jt, true, false);
      const s0 = C.start({ width: w, height: h });
      let s = Object.assign({}, s0, { A: clone(jt.P[0]), B: clone(jt.P[1]), C: clone(jt.P[2]) });
      for (const k of a) { s = C.add(s, k); javaAdd(jt, k); }
      for (const mode of ["address", "transform"]) {
        for (const digits of [false, true]) {
          const sm = C.setMode(C.setDigits(s, digits), mode);
          javaItemState(jt, mode === "address", digits);
          if (C.addressText(sm) !== javaDrawVector(jt)) textOK = false;
        }
      }
      if (key(C.addressChain(s)) !== key(javaDrawTriangle(jt))) chainOK = false;
      if (key(C.transformChain(s, false).triangles) !== key(javaDrawTransform(jt))) transformOK = false;
      // The Back and Reset actions: same address vector as Java's Vector.
      const backS = C.back(s), backJ = Object.assign({}, jt, { Address: jt.Address.slice() });
      javaRemoveLast(backJ);
      if (key(backS.address.map(String)) !== key(backJ.Address)) actionOK = false;
      const resetS = C.reset(s), resetJ = Object.assign({}, jt, { Address: [] });
      javaReset(resetJ);
      if (resetS.address.length !== resetJ.Address.length) actionOK = false;
      n++;
    }
  }
  check(`${n} address chains match the applet's DrawTriangle`, chainOK);
  check(`${n} transform chains match the applet's DrawTransform`, transformOK);
  check(`${n * 4} address strings match the applet's DrawVector`, textOK);
  check(`${n} Back and Reset results match the applet's Vector`, actionOK);
  check("Back is disabled exactly when the address vector is empty",
    !C.backEnabled(C.start({})) && C.backEnabled(C.add(C.start({}), 0)) &&
    !C.backEnabled(C.back(C.add(C.start({}), 0))) && !C.back(C.start({})).seen.back);
}

{
  let ok = true, n = 0;
  for (const [w, h] of [[360, 264], [400, 300], [121, 307]]) {
    const jt = javaStart(w, h);
    for (const a of addresses(4)) {
      for (const k of a) javaAdd(jt, k);
      const s = C.start({ width: w, height: h });
      let sm = s;
      for (const k of a) sm = C.add(sm, k);
      const cFrames = C.frameTriangles(sm, a.length);
      const jFrames = javaDrawFrame(jt, jt.P, a.length);
      if (key(cFrames) !== key(jFrames)) ok = false;
      n++;
    }
  }
  check(`${n} address-frame recursions match the applet's DrawFrame`, ok);
}

/* --------------------------------------------- 2. the page's claims, checked */

const base = C.start({});
const V = C.vertices(base);

/* For the empty address the applet has applied no map and draws no small
   triangle: both views still show the whole triangle T0. T0 is therefore the
   "final triangle" of the depth-0 address, so the claim loops below can include
   it instead of crashing on addressChain([]) === []. */
const finalTriangle = (rows) => rows.length ? rows[rows.length - 1].fill : V;

/* Page: three contractions of coefficient 1/2 with fixed points at A, B, C. */
{
  let fixed = true, ratio = true;
  for (let i = 0; i < 3; i++) {
    const image = C.transform([clone(base.A), clone(base.B), clone(base.C)], V, i);
    if (!C.same(image[i], V[i])) fixed = false;
    for (let j = 0; j < 3; j++) {
      const d0 = distance(image[j], image[(j + 1) % 3]);
      if (Math.abs(d0 - distance(V[j], V[(j + 1) % 3]) / 2) > 1e-9) ratio = false;
    }
  }
  check("each F_A, F_B, F_C fixes its own corner", fixed);
  check("each of the three maps halves every side", ratio);
}

/* Page: T_i = F_i(T0), and F_j(F_i(T0)) = T_{ji} (indices read backwards). */
{
  let once = true;
  for (let i = 0; i < 3; i++) {
    const target = C.addressChain(C.add(C.start({}), i))[0].fill;
    const image = C.transform(V.map(clone), V, i);
    if (unorderedKey(target) !== unorderedKey(image)) once = false;
  }
  check("all three first-step trema triangles are the images F_i(T0)", once);
  let twice = true;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let s = C.add(C.add(C.start({}), i), j); // address i then j
    const target = C.addressChain(s).slice(-1)[0].fill;
    const image = C.transform(C.transform(V.map(clone), V, j), V, i);
    if (unorderedKey(target) !== unorderedKey(image)) twice = false;
  }
  check("all nine F_j(F_i(T0)) equal the addressed triangle T_{ji}", twice);
}

/* Page: the general reverse-order formula. Both views end at the same
   triangle, although their intermediate triangles differ. */
{
  let finalSame = true, middleDiffers = true, n = 0;
  for (const a of addresses(6)) {
    let s = C.start({});
    for (const k of a) s = C.add(s, k);
    const viaAddress = finalTriangle(C.addressChain(s));
    const viaTransform = finalTriangle(C.transformChain(s, false).triangles);
    if (unorderedKey(viaAddress) !== unorderedKey(viaTransform)) finalSame = false;
    if (a.length >= 2 && a.length <= 4) {
      // The address view starts at the corner named by the FIRST letter a[0];
      // DrawTransform reads the address backwards, so the transform view's
      // first triangle is the corner named by the LAST letter a[n-1]. The two
      // first triangles differ exactly when those two letters differ. (For a
      // length-2 address a[n-1] is a[1], but for longer ones it is not: this
      // is why the condition must use the last letter, not the second.)
      const firstA = C.addressChain(s)[0].fill;
      const firstT = C.transformChain(s, false).triangles[0].fill;
      if (a[0] !== a[a.length - 1] && unorderedKey(firstA) === unorderedKey(firstT)) middleDiffers = false;
      n++;
    }
  }
  check("all 1,093 addressed triangles of depth <= 6 end at the same triangle in both views", finalSame);
  check(`${n} shorter addresses: the transform view starts from the last letter, so the first triangles differ when the first and last letters differ`, middleDiffers);
}

/* Page: "regardless of the selection of x0" the nth iterate lies in T. */
function samplePoints(t) {
  const out = [];
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4 - i; j++) {
    const a = i / 4, b = j / 4, c = 1 - a - b;
    out.push({ x: t[0].x * a + t[1].x * b + t[2].x * c, y: t[0].y * a + t[1].y * b + t[2].y * c });
  }
  return out;
}
{
  let insideOK = true, n = 0;
  for (const a of addresses(5)) {
    let s = C.start({});
    for (const k of a) s = C.add(s, k);
    const target = finalTriangle(C.addressChain(s));
    for (const x0 of samplePoints(V)) {
      if (!C.inside(target, C.iterate(s, a, x0))) insideOK = false;
      n++;
    }
  }
  check(`${n} iterates from points inside T0 land in the addressed triangle`, insideOK);

  // Correction: "regardless of x0" is false for points outside T0.
  const outside = { x: V[0].x + 2 * (V[1].x - V[0].x), y: V[0].y + 2 * (V[1].y - V[0].y) };
  const targetA = C.addressChain(C.add(C.start({}), 0))[0].fill;
  check("CORRECTION: a start outside T0 can stay outside after one map",
    !C.inside(targetA, C.iterate(base, [0], outside)));
  check("from inside T0 the same map does land in the corner", C.inside(targetA, C.iterate(base, [0], V[2])));
}

/* Page: in a random infinite sequence each symbol, and each block, appears
   with probability 1. Test the finite probability of never seeing it. */
/** Probability that n iid draws from {0,1,2} never contain the whole block. */
function absentProbability(pattern, n) {
  const m = pattern.length, keep = m - 1;
  const start = [];
  const keyOf = (suffix) => suffix.join(",");
  let states = new Map([[keyOf(start), 1]]);
  for (let step = 0; step < n; step++) {
    const next = new Map();
    for (const [state, prob] of states) {
      const past = state ? state.split(",").map(Number) : [];
      for (let c = 0; c < 3; c++) {
        const full = past.concat(c);
        if (full.length >= m && full.slice(-m).every((v, i) => v === pattern[i])) continue;
        const tail = full.slice(-keep);
        const k = keyOf(tail);
        next.set(k, (next.get(k) || 0) + prob / 3);
      }
    }
    states = next;
  }
  return [...states.values()].reduce((a, b) => a + b, 0);
}
{
  const ps = [60, 30, 10, 1].map((n) => (2 / 3) ** n);
  check("probability of missing one symbol after n draws is (2/3)^n, tending to 0",
    ps.every((v, i) => v >= 0) && (2 / 3) ** 60 < 1e-10 && (2 / 3) ** 30 < (2 / 3) ** 10 &&
    Math.abs(ps[3] - 2 / 3) < 1e-12);
  // The page claims each block appears "with probability 1", i.e. the chance
  // of NEVER seeing it tends to 0 as the (infinite) random sequence grows.
  // At only 100 draws a three-letter block has about 98/27 ~ 3.6 expected
  // occurrences, so P(never) is a few percent (0.03-0.07), not < 1e-6: that
  // finite bound was wrong. Assert the monotone decay and the actual limit.
  let decreasing = true, tendsToZero = true, worst100 = 0, worst1000 = 0, n = 0;
  for (const m of [2, 3]) {
    for (let code = 0; code < 3 ** m; code++) {
      const pattern = [];
      let c = code;
      for (let k = 0; k < m; k++) { pattern.push(c % 3); c = Math.floor(c / 3); }
      const p10 = absentProbability(pattern, 10);
      const p100 = absentProbability(pattern, 100);
      const p1000 = absentProbability(pattern, 1000);
      if (!(p100 < p10 && p1000 < p100)) decreasing = false;
      if (p1000 >= 1e-6) tendsToZero = false;
      worst100 = Math.max(worst100, p100);
      worst1000 = Math.max(worst1000, p1000);
      n++;
    }
  }
  check(`${n} two- and three-letter blocks: chance of never appearing decreases with n`,
    decreasing, `worst at 100 draws ${worst100.toExponential(3)}`);
  check("each block appears with probability 1: P(never) < 1e-6 after 1000 draws",
    tendsToZero, `worst at 1000 draws ${worst1000.toExponential(3)}`);
}

/* Page: once a block appears, an iteration lands in its triangle. This is
   true when the block is played from an earlier iterate as the new start;
   it is false for the original orbit when an earlier letter disagrees. */
{
  let restartOK = true, n = 0;
  for (let k = 1; k <= 5; k++) {
    for (const host of addresses(k).filter((a) => a.length === k)) {
      for (let pos = 0; pos < k; pos++) for (let len = 1; len <= 3 && pos + len <= k; len++) {
        const block = host.slice(pos, pos + len);
        let target = C.start({});
        for (const b of block) target = C.add(target, b);
        const tri = C.addressChain(target).slice(-1)[0].fill;
        for (const x0 of samplePoints(V).slice(0, 5)) {
          const before = C.iterate(base, host.slice(0, pos), x0);
          if (!C.inside(tri, C.iterate(base, block, before))) restartOK = false;
          n++;
        }
      }
    }
  }
  check(`${n} blocks: replaying the block from an iterate always lands in its triangle`, restartOK);

  // The literal reading fails: starting at C, then A, the later B's never
  // put the original orbit inside T_B (its B weight stays below 1/2).
  let maxWeight = 0;
  for (let k = 1; k <= 14; k++) {
    const x = C.iterate(base, [0].concat(Array(k - 1).fill(1)), V[2]);
    maxWeight = Math.max(maxWeight, C.barycentric(V, x)[1]);
  }
  check("CORRECTION: an original orbit with prefix A then B never enters T_B", maxWeight < 0.5 - 1e-8,
    `largest B weight ${maxWeight}`);
  check("the limit of that orbit is the boundary point midway from A to B",
    distance(C.iterate(base, [0].concat(Array(40).fill(1)), V[2]), { x: (V[0].x + V[1].x) / 2, y: (V[0].y + V[1].y) / 2 }) < 1e-9);
}

/* Page footnote: nine maps of coefficient 1/4 have the same attractor. */
{
  let ratio = true, sameAtDepth2 = true, sameAtDepth4 = true;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const fixed = C.transform(C.transform(V.map(clone), V, j), V, i);
    const original = C.transform(V.map(clone), V, j);
    for (let k = 0; k < 3; k++) if (Math.abs(distance(fixed[k], fixed[(k + 1) % 3]) -
      distance(original[k], original[(k + 1) % 3]) / 2) > 1e-9) ratio = false;
    let s = C.start({}); s = C.add(s, i); s = C.add(s, j);
    if (unorderedKey(fixed) !== unorderedKey(C.addressChain(s).slice(-1)[0].fill)) sameAtDepth2 = false;
  }
  check("all nine F_i(F_j) shrink by 1/4", ratio);
  check("the nine images are exactly the nine level-2 trema triangles", sameAtDepth2);
  for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) {
    const inner1 = Math.floor(b / 3), inner2 = b % 3;
    const outer1 = Math.floor(a / 3), outer2 = a % 3;
    let s = C.start({});
    for (const k of [outer1, outer2, inner1, inner2]) s = C.add(s, k);
    // Two applications of the applet's nine-map system G_outer(G_inner(T0)).
    let nine = V.map(clone);
    for (const k of [inner2, inner1, outer2, outer1]) nine = javaTransform(nine, V, k);
    if (unorderedKey(nine) !== unorderedKey(C.addressChain(s).slice(-1)[0].fill)) sameAtDepth4 = false;
  }
  check("four steps of three maps are the same 81 triangles as two steps of nine maps", sameAtDepth4);
}

/* Options, labels and the end of an exploration. */
{
  equal("the applet's five buttons, two label choices and two views",
    [C.CORNERS.join(""), C.DIGITS.join(""), "Back", "Reset", "address", "transform"].join("/"),
    "ABC/123/Back/Reset/address/transform");
  let s = C.start({});
  check("a fresh canvas has an empty address, Letters and Address selected",
    s.address.length === 0 && !s.digits && s.mode === "address" && !C.explored(s));
  check("Moving a corner keeps its label but changes the geometry",
    !C.same(C.moveVertex(s, "C", { x: 40, y: 40 }).C, s.C) &&
    C.same(C.moveVertex(s, "Q", { x: 40, y: 40 }).C, s.C));
  check("dragging the whole triangle moves all three corners",
    C.moveTriangle(s, 10, -5).A.x === s.A.x + 10 && C.moveTriangle(s, 10, -5).B.y === s.B.y - 5);
  for (const k of [0, 1, 2]) s = C.add(s, k);
  s = C.back(s); s = C.reset(s); s = C.setMode(s, "transform"); s = C.setMode(s, "address");
  s = C.setDigits(s, true); s = C.setDigits(s, false);
  check("trying every button, view and label finishes the illustration", C.result(s) === "done");
  equal("the drawn string uses digits when asked", C.addressText(C.setDigits(C.add(C.start({}), 2), true)), "3 ...");
}

done("sierpinski-gasket-addressing");
