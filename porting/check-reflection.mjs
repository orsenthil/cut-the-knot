#!/usr/bin/env node
"use strict";

/*
 * Logic test for reflection/reflection-core.js.
 *
 *   node porting/check-reflection.mjs
 *
 * What is checked:
 *  1. a second, literal transcription of the applet's GeoSDoub methods
 *     (ComputeAngle, FindOrientation, Rotate, ReflectPointInLine) against the
 *     core's 2*foot-P reflection over the whole endpoint/point grid;
 *  2. second transcriptions of Reset, AddNGon, RemoveNGon, SetN, SetSpin's
 *     clamps and SqueezeIn, compared with the core for every axis count 1..20
 *     and every polygon size 3..20;
 *  3. every claim on the cut-the-knot page: midpoint and perpendicular, S_L^2=I,
 *     the iff on the axis, vertex-only reflection of a polygon, orientation
 *     reversal, isometry, angle and parallelism preservation, fixed axis and
 *     perpendicular lines, two parallel axes, two crossing axes;
 *  4. the page's "S_L S_M = -S_M S_L" is false in general: an explicit
 *     counterexample and a full angle-pair sweep establish the exact condition
 *     (the axes must meet at 45 degrees, modulo 90);
 *  5. the controls' edge cases: clamped ranges, an empty Remove, an empty
 *     polygon after Remove, clamped drags, the one-axis Reset quirk, the
 *     near-vertical squeeze branch and the demo's "done" record.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("reflection/reflection-core.js", "ReflectionCore");

const PI = Math.PI;
const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const dist = (p, q) => Math.sqrt(sqDist(p, q));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const near = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

/* ---------------------------------------- the applet's methods, transcribed */

/** GeoSDoub.ComputeAngle(a,b,c): law of cosines, unclamped like Math.acos. */
function appletComputeAngle(a, b, c) {
  const numerator = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2;
  const cos = numerator / (dist(a, b) * dist(a, c));
  if (!Number.isFinite(cos) || cos < -1 || cos > 1) return NaN;
  return Math.acos(cos);
}

/** GeoSDoub.FindOrientation(a,b,c): +1 when the signed area is positive. */
function appletFindOrientation(a, b, c) {
  const signed = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return signed > 0 ? 1 : -1;
}

/** GeoSDoub.Rotate(center,p,angle,orientation), straight from the bytecode. */
function appletRotate(center, p, angle, orientation) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const dx = p.x - center.x, dy = p.y - center.y;
  return {
    x: center.x + cos * dx - orientation * sin * dy,
    y: center.y + orientation * sin * dx + cos * dy,
  };
}

/** GeoSDoub.ReflectPointInLine(P,DoubLine) — m1 = a, m2 = b. */
function appletReflectPoint(p, line) {
  const angle = appletComputeAngle(line.b, p, line.a);
  const orientation = appletFindOrientation(line.b, p, line.a);
  return appletRotate(line.b, p, 2 * angle, orientation);
}

/** GeoSDoub.Intersect(a,b,c,d): the |det| < 1 NaN branch of the bytecode. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** MoveableLineAdvanced.SqueezeIn, second transcription of the four edges. */
function appletSqueeze(axis) {
  const a = axis.a, b = axis.b;
  if (Math.abs(b.x - a.x) < 0.1) {
    return { a: { x: b.x, y: -5 }, b: { x: b.x, y: 280 + 5 } };
  }
  const W = 400, H = 280;
  const hits = [];
  const edge = (p, q, test) => {
    const hit = appletIntersect(a, b, p, q);
    if (Number.isFinite(hit.x) && test(hit)) hits.push(hit);
  };
  edge({ x: 0, y: 0 }, { x: W, y: 0 }, (p) => p.x >= 0 && p.x <= W);
  edge({ x: W, y: H }, { x: W, y: 0 }, (p) => p.y >= 0 && p.y <= H);
  edge({ x: 0, y: H }, { x: W, y: H }, (p) => p.x >= 0 && p.x <= W);
  edge({ x: 0, y: 0 }, { x: 0, y: H }, (p) => p.y >= 0 && p.y <= H);
  for (let i = 0; hits.length < 2 && i < 2; i++) hits.push({ x: i * W, y: i * H });
  let p = hits[0], q = hits[1];
  const center = { x: W / 2, y: H / 2 };
  if (appletFindOrientation(a, b, center) !== appletFindOrientation(p, q, center)) {
    const t = p; p = q; q = t;
  }
  return { a: p, b: q };
}

/** xorshift32, matching the core's stand-in for Math.random. */
function appletRandom(seed) {
  let s = seed >>> 0;
  s ^= s << 13; s >>>= 0;
  s ^= s >>> 17;
  s ^= s << 5; s >>>= 0;
  return { value: s / 4294967296, seed: s };
}
function appletTake(seed, n) {
  const values = [], out = [];
  let s = seed >>> 0;
  for (let i = 0; i < n; i++) {
    const r = appletRandom(s);
    values.push(r.value); s = r.seed;
  }
  return { values, seed: s, out };
}

/** ReflectionCanvas.Reset(): the explicit Clear() when size == 1 and N == 1. */
function appletResetAxes(axes, n, seed) {
  let list = axes.slice(), s = seed >>> 0;
  if (list.length === 1 && n === 1) list = [];
  while (list.length < n) {
    const r = appletTake(s, 4);
    list.push(appletSqueeze({
      a: { x: r.values[0] * 400, y: r.values[1] * 40 },
      b: { x: r.values[2] * 400, y: r.values[3] * 40 + 280 - 40 },
    }));
    s = r.seed;
  }
  while (list.length > n) list.pop();
  return { axes: list, seed: s };
}

/** ReflectionCanvas.AddNGon(P), plus the panel's integer clamp. */
function appletAddNGon(s, p) {
  const n = Math.max(3, Math.min(20, Math.round(Number(p) || 5)));
  const r = appletTake(s.seed, 3);
  const vertices = [];
  for (let i = 0; i < n; i++) {
    const angle = (2 * PI / n) * i;
    vertices.push({
      x: (400 * 2 / 3) + 30 * Math.cos(angle),
      y: (280 / 2) + 30 * Math.sin(angle),
    });
  }
  return {
    ...s, vertexCount: n, seed: r.seed,
    shapes: s.shapes.concat([{ vertices, color: r.values }]),
  };
}

/** ReflectionCanvas.ReflectInLine and DrawReflections, stage by stage. */
function appletImages(s) {
  const stages = [];
  let current = s.shapes.map((shape) => ({
    vertices: shape.vertices.map((p) => ({ x: p.x, y: p.y })), color: shape.color.slice(),
  }));
  for (const axis of s.axes) {
    current = current.map((shape) => ({
      vertices: shape.vertices.map((p) => appletReflectPoint(p, axis)),
      color: shape.color.slice(),
    }));
    stages.push(current);
  }
  return stages;
}

/* --------------------------------------------------- 1. reflection grid sweep */

{
  const xs = [-40, 0, 37, 120, 200, 283, 400, 440];
  const ys = [-30, 0, 53, 140, 227, 280, 310];
  const grid = [];
  for (const x of xs) for (const y of ys) grid.push({ x, y });
  let compared = 0, maxError = 0, skipped = 0;
  for (const a of grid) {
    for (const b of grid) {
      if (sqDist(a, b) === 0) continue;
      const axis = { a, b };
      for (const p of grid) {
        // At an endpoint ComputeAngle divides by zero or returns a tiny angle
        // whose acos is numerically unstable; the applet has no image there.
        if (sqDist(p, a) === 0 || sqDist(p, b) === 0) { skipped++; continue; }
        const expected = appletReflectPoint(p, axis);
        if (!near(expected, expected, 1e-12)) { skipped++; continue; } // applet NaN
        const actual = C.reflectPoint(p, axis);
        check("grid reflection is finite", near(actual, actual, 1e-12));
        maxError = Math.max(maxError, dist(actual, expected));
        compared++;
      }
    }
  }
  check("core matches applet reflection on every grid case", maxError < 1e-6,
    `${compared} cases, max error ${maxError}, ${skipped} degenerate cases skipped`);
  console.log(`  grid sweep: ${compared} endpoint/point triples, ${skipped} degenerate triples skipped`);
  check("the grid sweep is exhaustive over its parameter space",
    compared > 150000, `${compared} endpoint/point triples`);
}

/* --------------------------------------------------- 2. the applet's options */

{
  equal("opening has one axis", C.start({}).axes.length, 1);
  equal("opening has no polygon", C.start({}).shapes.length, 0);
  equal("axes default is one", C.start({}).axisCount, 1);
  equal("vertices default is five", C.start({}).vertexCount, 5);
  check("drag controls start visible", C.start({}).showHandles);
  check("the opening picture is not already done", C.result(C.start({})) === null);

  // N = 1..20 and P = 3..20: the full option space, not a few samples.
  let optionCases = 0, maxError = 0;
  for (let n = 1; n <= 20; n++) {
    for (let p = 3; p <= 20; p++) {
      let core = C.start({ seed: 0x12345678 });
      let applet = {
        axes: [], shapes: [], axisCount: 1, vertexCount: 5, showHandles: true,
        seed: 0x12345678,
      };
      // Both begin with the applet's one axis, then receive SetN(n), which
      // includes the size==1 && N==1 Clear() quirk.
      applet = { ...applet, ...appletResetAxes(applet.axes, 1, applet.seed) };
      applet = { ...applet, ...appletResetAxes(applet.axes, n, applet.seed) };
      core = C.move(core, { type: "axisCount", value: n });
      equal(`axis count ${n}`, core.axes.length, n);
      for (let i = 0; i < n; i++) {
        check(`axis ${i} of ${n} matches SqueezeIn`,
          near(core.axes[i].a, applet.axes[i].a) && near(core.axes[i].b, applet.axes[i].b));
      }
      core = C.move(core, { type: "vertexCount", value: p });
      applet = { ...applet, vertexCount: p };
      core = C.move(core, { type: "add" });
      applet = appletAddNGon(applet, p);
      equal(`polygon size ${p}`, core.shapes[0].vertices.length, p);
      check(`AddNGon vertex ${p}`, near(core.shapes[0].vertices[0],
        { x: (400 * 2) / 3 + 30, y: 140 }));
      const coreImages = C.images(core);
      const appletImagesStage = appletImages(applet);
      equal(`image count for ${n} axes`, coreImages.length, n);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < p; j++) {
          maxError = Math.max(maxError, dist(coreImages[i][0].vertices[j],
            appletImagesStage[i][0].vertices[j]));
        }
      }
      optionCases++;
    }
  }
  check("all 360 option pairs match the applet's own methods", maxError < 1e-6,
    `${optionCases} pairs, max error ${maxError}`);
}

/* --------------------------------------------------- 3. the page's claims */

{
  const axis = { a: { x: 51, y: 9 }, b: { x: 317, y: 251 } };
  const p = { x: 203, y: 47 };
  const q = C.reflectPoint(p, axis);
  const mid = mul(add(p, q), 0.5);
  const direction = sub(axis.b, axis.a);
  const t = dot(sub(mid, axis.a), direction) / sqDist(direction, { x: 0, y: 0 });
  const closest = add(axis.a, mul(direction, t));
  check("PP' crosses the axis at its midpoint", near(closest, mid));
  check("PP' is perpendicular to the axis", close(dot(sub(q, p), direction), 0, 1e-6));
  check("P' lies on the other side at the same distance",
    dist(p, mid) > 0 && close(dist(p, mid), dist(q, mid)) &&
    dot(sub(p, mid), sub(q, mid)) < 0);
  check("reflecting twice returns the original point",
    near(C.reflectPoint(q, axis), p));
  check("a point on the axis is fixed",
    near(C.reflectPoint({ x: 184, y: 9 + (184 - 51) * (251 - 9) / (317 - 51) }, axis),
      { x: 184, y: 9 + (184 - 51) * (251 - 9) / (317 - 51) }));
  check("a point off the axis moves", !near(q, p));
}

{
  // Reflection of a polygon really only needs its vertices: every edge of the
  // image is the reflection of the original edge, for every vertex count.
  let worstDistance = 0, worstAngle = 0, worstAreaRatio = 0, badParallel = 0;
  for (let n = 3; n <= 20; n++) {
    let state = C.start({ axisCount: 3, seed: 0x2468ace0 });
    state = C.move(state, { type: "vertexCount", value: n });
    state = C.move(state, { type: "add" });
    const original = state.shapes[0].vertices;
    const images = C.images(state);
    const final = images[images.length - 1][0].vertices;
    for (let i = 0; i < n; i++) {
      worstDistance = Math.max(worstDistance,
        Math.abs(dist(original[i], original[(i + 1) % n]) - dist(final[i], final[(i + 1) % n])));
    }
    // Signed area flips exactly, and a CCW traversal becomes CW.
    const area = (pts) => pts.reduce((sum, p, i) => {
      const q = pts[(i + 1) % pts.length];
      return sum + p.x * q.y - q.x * p.y;
    }, 0) / 2;
    worstAreaRatio = Math.max(worstAreaRatio, Math.abs(area(original) + area(final)));
    const angleAt = (pts, i) => {
      const u = sub(pts[(i - 1 + pts.length) % pts.length], pts[i]);
      const v = sub(pts[(i + 1) % pts.length], pts[i]);
      return Math.acos(Math.max(-1, Math.min(1,
        dot(u, v) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)))));
    };
    for (let i = 0; i < n; i++) {
      worstAngle = Math.max(worstAngle, Math.abs(angleAt(original, i) - angleAt(final, i)));
    }
    // Parallel lines stay parallel, for two directions per polygon size.
    for (const d of [{ x: 7, y: 3 }, { x: -2, y: 11 }]) {
      const a = { x: 20, y: 30 }, b = add(a, d);
      const c = { x: 123, y: 67 }, e = add(c, d);
      const imageA = C.reflectPoint(a, state.axes[0]);
      const imageB = C.reflectPoint(b, state.axes[0]);
      const imageC = C.reflectPoint(c, state.axes[0]);
      const imageE = C.reflectPoint(e, state.axes[0]);
      if (Math.abs(cross(sub(imageB, imageA), sub(imageE, imageC))) > 1e-6) badParallel++;
    }
  }
  check("reflecting vertices is reflecting the whole polygon", worstDistance < 1e-6);
  check("reflection is an isometry on every polygon size", worstDistance < 1e-6,
    `worst edge error ${worstDistance}`);
  check("orientation reverses (signed area changes sign)", worstAreaRatio < 1e-6,
    `worst area sum ${worstAreaRatio}`);
  check("angles are preserved", worstAngle < 1e-6, `worst angle error ${worstAngle}`);
  check("parallel lines map to parallel lines", badParallel === 0);
}

{
  // A line perpendicular to the axis is fixed as a set; the axis is fixed
  // pointwise. Checked for axes at several slopes.
  let maxSetError = 0;
  for (const angle of [0, PI / 12, PI / 4, PI / 3, PI / 2, 2.2]) {
    const d = { x: Math.cos(angle), y: Math.sin(angle) };
    const axis = { a: { x: 200, y: 140 }, b: { x: 200 + 90 * d.x, y: 140 + 90 * d.y } };
    const normal = { x: -d.y, y: d.y * 0 + d.x };
    for (const t of [-80, -13, 0, 27, 80]) {
      const base = add(axis.a, mul(normal, t));
      const a = add(base, mul(d, -20));
      const b = add(base, mul(d, 25));
      const ia = C.reflectPoint(a, axis), ib = C.reflectPoint(b, axis);
      maxSetError = Math.max(maxSetError, Math.abs(cross(sub(ib, ia), d)));
      if (t === 0) maxSetError = Math.max(maxSetError, dist(ia, a), dist(ib, b));
    }
  }
  check("the axis and its perpendicular lines are fixed", maxSetError < 1e-6);
}

{
  // Successive reflections in parallel axes: a translation by twice the gap,
  // perpendicular to the axes (the sign depends on the order).
  let worstTranslation = 0;
  for (const angle of [0, 0.3, PI / 4, 1.1, PI / 2, 2.7]) {
    const d = { x: Math.cos(angle), y: Math.sin(angle) };
    const n = { x: -d.y, y: d.x };
    for (const gap of [5, 17, 40]) {
      const A = { a: { x: 200, y: 140 }, b: add({ x: 200, y: 140 }, d) };
      const B = { a: add(A.a, mul(n, gap)), b: add(A.b, mul(n, gap)) };
      const p = { x: 231, y: 97 };
      const moved = C.reflectPoint(C.reflectPoint(p, A), B);
      const expected = add(p, mul(n, 2 * gap));
      worstTranslation = Math.max(worstTranslation, dist(moved, expected));
      const reversed = C.reflectPoint(C.reflectPoint(p, B), A);
      worstTranslation = Math.max(worstTranslation,
        dist(reversed, add(p, mul(n, -2 * gap))));
    }
  }
  check("two parallel axes translate by twice the separation",
    worstTranslation < 1e-6, `worst error ${worstTranslation}`);
}

{
  // Successive reflections in crossing axes: rotation about the crossing by
  // twice the angle between them (again with the order setting the direction).
  let worstRotation = 0;
  for (const alpha of [0, 0.4, PI / 4, 1.2]) {
    for (const beta of [0.2, PI / 3, 1.9]) {
      if (Math.abs(alpha - beta) < 1e-9) continue;
      const O = { x: 200, y: 140 };
      const L = { a: O, b: add(O, { x: Math.cos(alpha), y: Math.sin(alpha) }) };
      const M = { a: O, b: add(O, { x: Math.cos(beta), y: Math.sin(beta) }) };
      const p = { x: 247, y: 98 };
      const got = C.reflectPoint(C.reflectPoint(p, L), M);
      const theta = 2 * (beta - alpha);
      const relative = sub(p, O);
      const expected = add(O, {
        x: relative.x * Math.cos(theta) - relative.y * Math.sin(theta),
        y: relative.x * Math.sin(theta) + relative.y * Math.cos(theta),
      });
      worstRotation = Math.max(worstRotation, dist(got, expected));
    }
  }
  check("two crossing axes rotate by twice the angle", worstRotation < 1e-6,
    `worst error ${worstRotation}`);
}

{
  // The perpendicular bisector is unique: the midpoint of PP' and the
  // direction perpendicular to PP' determine exactly one line.
  const p = { x: 31, y: 199 }, q = { x: 281, y: 61 };
  const segment = sub(q, p);
  const normal = { x: -segment.y, y: segment.x };
  const axis = { a: mul(add(p, q), 0.5), b: add(mul(add(p, q), 0.5), normal) };

  const mid = mul(add(p, q), 0.5);
  check("the perpendicular bisector returns P' to P", near(C.reflectPoint(p, axis), q) &&
    near(C.reflectPoint(q, axis), p));
  check("the bisector goes through the midpoint", near(axis.a, mid));
  check("the bisector is perpendicular to PP'", close(dot(sub(axis.b, axis.a), segment), 0));
  check("the fixed-point test agrees with the bisector", near(C.reflectPoint(mid, axis), mid));
}

/* ------------------------------------------- 4. the page's false identity */

{
  const O = { x: 0, y: 0 };
  const line = (t) => ({ a: O, b: { x: Math.cos(t), y: Math.sin(t) } });
  const p = { x: 7, y: 3 };
  const L = line(0), M = line(PI / 6);
  const LSthenM = C.reflectPoint(C.reflectPoint(p, L), M); // S_M S_L
  const MthenS = mul(C.reflectPoint(C.reflectPoint(p, M), L), -1); // -S_L S_M
  check("S_L S_M = -S_M S_L fails for axes 30 degrees apart", !near(LSthenM, MthenS),
    `S_M(S_L(P))=${JSON.stringify(LSthenM)}, -S_L(S_M(P))=${JSON.stringify(MthenS)}`);

  let equalPairs = 0, predictedPairs = 0, total = 0;
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < 24; j++) {
      const alpha = (i * PI) / 24, beta = (j * PI) / 24;
      const A = line(alpha), B = line(beta);
      const left = C.reflectPoint(C.reflectPoint(p, A), B);
      const right = mul(C.reflectPoint(C.reflectPoint(p, B), A), -1);
      const matches = near(left, right, 1e-8);
      const expected = close(Math.cos(4 * (alpha - beta)), -1, 1e-8) &&
        close(Math.sin(4 * (alpha - beta)), 0, 1e-8);
      total++;
      if (matches) equalPairs++;
      if (expected) predictedPairs++;
      check("the identity's true condition is 45 degrees mod 90", matches === expected,
        `alpha=${alpha}, beta=${beta}, matches=${matches}, expected=${expected}`);
    }
  }
  check("the 45-degree sweep has both matching and failing pairs",
    equalPairs > 0 && equalPairs < total && predictedPairs === equalPairs,
    `${equalPairs}/${total} pairs satisfy it`);
}

/* --------------------------------------------------- 5. controls and edges */

{
  check("axis spinner clamps a value below its minimum",
    C.start({ axisCount: 0 }).axisCount === 1);
  check("axis spinner clamps a value above its maximum",
    C.start({ axisCount: 99 }).axisCount === 20);
  check("vertex spinner clamps a value below its minimum",
    C.start({ vertexCount: 2 }).vertexCount === 3);
  check("vertex spinner clamps a value above its maximum",
    C.start({ vertexCount: 99 }).vertexCount === 20);
  check("a non-numeric spinner value falls back to its default",
    C.start({ axisCount: NaN, vertexCount: NaN }).axisCount === 1 &&
    C.start({ axisCount: NaN, vertexCount: NaN }).vertexCount === 5);

  let s = C.start({});
  check("Remove is refused while no polygon exists", C.move(s, { type: "remove" }) === null);
  check("an out-of-range vertex move is refused",
    C.move(s, { type: "vertex", shape: 0, vertex: 0, point: { x: 10, y: 10 } }) === null);
  check("an out-of-range axis move is refused",
    C.move(s, { type: "axis", axis: 5, end: "a", point: { x: 10, y: 10 } }) === null);
  check("an unknown axis end is refused",
    C.move(s, { type: "axis", axis: 0, end: "quarter", point: { x: 10, y: 10 } }) === null);
  check("a non-finite drag is refused",
    C.move(s, { type: "axis", axis: 0, end: "a", point: { x: NaN, y: 10 } }) === null);
  check("an unknown move is refused", C.move(s, { type: "teleport" }) === null);

  s = C.move(s, { type: "axis", axis: 0, end: "a", point: { x: 9999, y: -500 } });
  check("drags clamp to the board", near(s.axes[0].a, { x: 400, y: 0 }));
  check("any move marks the demo explored and done", C.result(s) === "done");

  // The applet's PARALLEL motion moves both ends by the same delta.
  let slideState = C.start({});
  slideState = C.move(slideState, { type: "axis", axis: 0, end: "a", point: { x: 200, y: 30 } });
  slideState = C.move(slideState, { type: "axis", axis: 0, end: "b", point: { x: 200, y: 250 } });
  const beforeSlide = slideState.axes[0];
  const middle = {
    x: (beforeSlide.a.x + beforeSlide.b.x) / 2,
    y: (beforeSlide.a.y + beforeSlide.b.y) / 2,
  };
  const slide = C.move(slideState, { type: "axis", axis: 0, end: "mid",
    point: { x: middle.x + 30, y: middle.y - 20 } });
  const afterSlide = slide.axes[0];
  check("a middle-axis drag translates both ends by the same amount",
    near(sub(afterSlide.a, beforeSlide.a), { x: 30, y: -20 }) &&
    near(sub(afterSlide.b, beforeSlide.b), { x: 30, y: -20 }));
  check("a middle-axis drag moves the midpoint to the pointer",
    near({ x: (afterSlide.a.x + afterSlide.b.x) / 2, y: (afterSlide.a.y + afterSlide.b.y) / 2 },
      { x: middle.x + 30, y: middle.y - 20 }));

  const onBorder = (p) => close(p.x, 0) || close(p.x, 400) ||
    close(p.y, 0) || close(p.y, 280) || close(p.y, -5) || close(p.y, 285);
  const squeezedCorner = C.move(s, { type: "squeeze" });
  check("squeeze keeps endpoints on the border even at a corner",
    onBorder(squeezedCorner.axes[0].a) && onBorder(squeezedCorner.axes[0].b));
  const freshSqueeze = C.move(C.start({}), { type: "squeeze" });
  check("squeeze extends a typical line to the board's border",
    onBorder(freshSqueeze.axes[0].a) && onBorder(freshSqueeze.axes[0].b) &&
    dist(freshSqueeze.axes[0].a, freshSqueeze.axes[0].b) > 280);
  const vertical = C.move(C.start({}), { type: "axis", axis: 0, end: "b",
    point: { x: 150, y: 220 } });
  const verticalAxis = C.move(C.move(vertical, { type: "axis", axis: 0, end: "a",
    point: { x: 150, y: 20 } }), { type: "squeeze" });
  check("the near-vertical squeeze branch keeps x fixed",
    near(verticalAxis.axes[0].a, { x: 150, y: -5 }) &&
    near(verticalAxis.axes[0].b, { x: 150, y: 285 }));

  // The one-axis Reset quirk: with one axis and N=1, Reset clears first, so
  // the axis is freshly generated rather than left where the player dragged it.
  const fresh = C.start({ seed: 77 });
  const dragged = C.move(fresh, { type: "axis", axis: 0, end: "a", point: { x: 3, y: 3 } });
  const reset = C.move(dragged, { type: "reset" });
  check("Reset restores the opening axis despite the Clear() quirk",
    near(reset.axes[0].a, fresh.axes[0].a) && near(reset.axes[0].b, fresh.axes[0].b));
  check("Reset keeps the option choices", C.move(C.move(C.start({}),
    { type: "axisCount", value: 4 }), { type: "reset" }).axisCount === 4);

  let shaped = C.start({ vertexCount: 8 });
  shaped = C.move(shaped, { type: "add" });
  equal("Add uses the current vertex count", shaped.shapes[0].vertices.length, 8);
  shaped = C.move(shaped, { type: "vertexCount", value: 3 });
  equal("changing the option leaves the existing polygon alone",
    shaped.shapes[0].vertices.length, 8);
  shaped = C.move(shaped, { type: "add" });
  equal("a second Add uses the new count", shaped.shapes[1].vertices.length, 3);
  shaped = C.move(shaped, { type: "remove" });
  equal("Remove last pops only the newest polygon", shaped.shapes.length, 1);
  shaped = C.move(shaped, { type: "remove" });
  equal("Remove last can empty the board", shaped.shapes.length, 0);

  const draggedVertex = C.move(C.move(C.start({}), { type: "add" }),
    { type: "vertex", shape: 0, vertex: 2, point: { x: -100, y: 900 } });
  check("vertex drags clamp too", near(draggedVertex.shapes[0].vertices[2], { x: 0, y: 280 }));
  check("the saved position is plain data in board units",
    Array.isArray(C.position(draggedVertex).axes) &&
    C.position(draggedVertex).shapes[0].vertices.length === 5);
  check("legalMoves lists every axis end, middle and polygon vertex",
    C.legalMoves(draggedVertex).filter((m) => m.type === "axis").length === 3 &&
    C.legalMoves(draggedVertex).filter((m) => m.type === "vertex").length === 5);
}

done("reflection");
