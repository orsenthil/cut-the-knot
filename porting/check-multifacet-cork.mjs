#!/usr/bin/env node
"use strict";

/*
 * Logic test for multifacet-cork/multifacet-cork-core.js.
 *
 *   node porting/check-multifacet-cork.mjs
 *
 * The cut-the-knot page claims: a plug fits circular, square and triangular
 * holes; for a circular base of radius 1, height 2 and a straight top edge of
 * length 2 above a diameter, every upright slice perpendicular to that edge is
 * a triangle of half the area of the cylinder's rectangle, so by Cavalieri the
 * volume is half of 2*pi, namely pi.
 *
 * 1. The options: N = 25 by default, spinner 5..200 step 5, frame only at the
 *    start, the two checkboxes enabled only in Solid mode, the view and slice
 *    limits, and purity.
 * 2. A second, literal transcription of the applet's GetGeoData(int) run over
 *    every N from 5 to 200: all 3N+1 points (Java float rounding included),
 *    all 4N face rows, both triangulations, step and ring step.
 * 3. The page's claims checked directly: the 2:1 slice ratio at 1,001 stations
 *    for the page's sizes and for the applet's half-size drawing, integration
 *    of those slices to pi and pi/8, and the three hole shapes (circle, square
 *    and triangle) read off the projected vertices.
 * 4. The polygonal mesh's own volume, compared with an independent integration
 *    of the ruled surface's Jacobian: it tends to 4*h*r^2/e, not the ideal
 *    pi*r^2*h/2. The math section reports this difference from the page.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("multifacet-cork/multifacet-cork-core.js", "MultifacetCorkCore");
const f = Math.fround;
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

/* ---------------------------------------------------------- 1. the options */

{
  const s = C.start({});
  equal("the applet opens at n=25", s.n, 25);
  equal("the applet opens in Frame only mode", s.mode, "frame");
  check("the two checkboxes start off and disabled", !s.generators && !s.transparent &&
    !C.rendering(s).generatorsEnabled && !C.rendering(s).transparentEnabled);
  equal("the opening view and slice", [s.yaw, s.pitch, s.sliceX], [35, 25, 0]);
  equal("the spinner's lower end", C.start({ n: 2 }).n, 5);
  equal("the spinner's upper end", C.start({ n: 999 }).n, 200);
  equal("bad n falls back to 25", C.start({ n: "lots" }).n, 25);
  equal("one arrow step adds five", C.stepN(s, 1).n, 30);
  equal("one arrow step subtracts five", C.stepN(s, -1).n, 20);
  equal("an arrow step clamps at the top", C.stepN(C.start({ n: 200 }), 1).n, 200);
  equal("an arrow step clamps at the bottom", C.stepN(C.start({ n: 5 }), -1).n, 5);
  check("bad input keeps the old n", C.setN(s, NaN).n === s.n && C.setN(s, undefined).n === s.n);

  const solid = C.setMode(s, "solid");
  check("Solid mode is a new position", solid !== s && solid.mode === "solid");
  check("Solid mode enables both checkboxes", C.rendering(solid).generatorsEnabled &&
    C.rendering(solid).transparentEnabled);
  check("an unknown mode is refused", C.setMode(solid, "other") === solid);
  const both = C.setTransparent(C.setGenerators(solid, true), true);
  check("both checkboxes take effect in Solid mode", C.rendering(both).frame && C.rendering(both).transparent);
  check("the checkboxes toggle both ways",
    !C.rendering(C.setGenerators(C.setTransparent(both, false), false)).frame &&
    !C.rendering(C.setGenerators(C.setTransparent(both, false), false)).transparent);
  check("toggling the checkboxes leaves n and the view alone",
    both.n === s.n && both.yaw === s.yaw && both.pitch === s.pitch);

  equal("the slice clamps at the right edge", C.setSlice(s, 99).sliceX, C.R);
  equal("the slice clamps at the left edge", C.setSlice(s, -99).sliceX, -C.R);
  check("a bad slice keeps the old one", C.setSlice(s, "x").sliceX === s.sliceX);
  equal("yaw is clamped to a full turn", C.setView(s, { yaw: 400 }).yaw, 360);
  equal("pitch is clamped to the applet's useful range", C.setView(s, { pitch: 100 }).pitch, C.MAX_PITCH);
  check("a bad view keeps the old one", C.setView(s, { pitch: NaN }).pitch === s.pitch);
  equal("Reset restores the opening position", C.reset(C.setN(both, 100)), C.start({}));

  const before = JSON.stringify(both);
  C.setN(both, 100); C.setSlice(both, 0.1); C.setView(both, { yaw: 10 });
  C.setMode(both, "frame"); C.setGenerators(both, false);
  check("no helper mutates the position it is given", JSON.stringify(both) === before);
}

/* -------------------------------- 2. PRenderer.SetRendering, bit for bit */

{
  // Literal transcription: !solid -> FRAMEONLY(0); else SOLID(1) + FRAME(2)
  // + TRANSPARENT(4). The checkbox flags are passed even when disabled.
  const appletRendering = (solid, frame, transparent) =>
    !solid ? 0 : 1 + (frame ? 2 : 0) + (transparent ? 4 : 0);
  let matches = 0;
  let cases = 0;
  for (const mode of ["frame", "solid"]) {
    for (const generators of [false, true]) {
      for (const transparent of [false, true]) {
        const state = C.setTransparent(C.setGenerators(C.setMode(C.start({}), mode), generators), transparent);
        if (C.rendering(state).code === appletRendering(mode === "solid", generators, transparent)) matches++;
        cases++;
      }
    }
  }
  equal("all eight rendering combinations match the applet", matches, cases);
  equal("the opening frame-only rendering", C.rendering(C.start({})).code, 0);
  equal("solid with generators and transparency", C.rendering(C.setTransparent(
    C.setGenerators(C.setMode(C.start({}), "solid"), true), true)).code, 7);
}

/* --------------- 3. a second transcription of GetGeoData(int), every N */

function appletGetGeoData(N) {
  // Straight from the bytecode: fields R=0.5f, H=1, locals step and ringStep.
  const R = 0.5;
  const H = 1;
  const points = Array.from({ length: 3 * N + 1 }, () => [0, 0, 0]);
  const indices = Array.from({ length: 4 * N }, () => null);
  const step = f(f(3.1415927) / f(N - 1)); // 3.1415927f / (N-1)
  const ringStep = f(f(2 * R) / f(N - 1));
  points[N] = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    points[i] = [f(R - f(f(i) * ringStep)), 0, f(f(H) / 2)];
  }
  for (let i = 0; i < N; i++) {
    const theta = f(step * f(i));
    points[N + i] = [f(R * f(Math.cos(theta))), f(R * f(Math.sin(theta))), f(-f(H) / 2)];
    const other = 6.283185307179586 - theta;
    points[2 * N + i] = [f(R * f(Math.cos(other))), f(R * f(Math.sin(other))), f(-f(H) / 2)];
  }
  for (let k = 0; k < Math.floor(N / 2); k++) {
    indices[k] = [k, k + 1, N + k + 1];
    indices[N + k] = [k, N + k, N + k + 1];
    indices[2 * N + k] = [k, 2 * N + k, 2 * N + k + 1];
    indices[3 * N + k] = [k, k + 1, 2 * N + k + 1];
  }
  for (let k = Math.floor(N / 2); k < N - 1; k++) {
    indices[k] = [k, k + 1, N + k];
    indices[N + k] = [k + 1, N + k, N + k + 1];
    indices[2 * N + k] = [k + 1, 2 * N + k, 2 * N + k + 1];
    indices[3 * N + k] = [k, k + 1, 2 * N + k];
  }
  return { n: N, step, ringStep, points, faces: indices };
}

{
  let pointMatches = 0;
  let faceMatches = 0;
  let scalarMatches = 0;
  let structural = 0;
  let cases = 0;
  for (let N = C.MIN_N; N <= C.MAX_N; N++) {
    const expected = appletGetGeoData(N);
    const actual = C.geometry(N);
    if (JSON.stringify(actual.points) === JSON.stringify(expected.points)) pointMatches++;
    if (JSON.stringify(actual.faces) === JSON.stringify(expected.faces)) faceMatches++;
    if (actual.step === expected.step && actual.ringStep === expected.ringStep) scalarMatches++;
    const filled = expected.faces.filter(Boolean);
    const indicesOK = filled.every((t) => t.every((i) => Number.isInteger(i) && i >= 0 && i < 3 * N + 1));
    // The bytecode's initial points[N] = (0,0,0) is overwritten by its own
    // base-circle loop, so row N really holds (R,0,-H/2).
    const edgeOK = expected.points[0][0] === C.R && near(expected.points[N - 1][0], -C.R, 1e-6) &&
      expected.points[N][0] === C.R && expected.points[N][2] === -C.H / 2;
    const circleOK = expected.points.slice(N, 3 * N).every((p) =>
      near(Math.hypot(p[0], p[1]), C.R, 1e-6) && p[2] === -C.H / 2);
    const emptyRows = [N - 1, 2 * N - 1, 3 * N - 1, 4 * N - 1];
    const gapsOK = emptyRows.every((i) => expected.faces[i] === null) &&
      expected.faces.every((face, i) => (face === null) === (emptyRows.indexOf(i) >= 0));
    if (indicesOK && edgeOK && circleOK && filled.length === 4 * (N - 1) && gapsOK) structural++;
    cases++;
  }
  equal("the copied points match for every N=5..200", pointMatches, cases);
  equal("the copied triangulation matches for every N", faceMatches, cases);
  equal("both float step factors match for every N", scalarMatches, cases);
  equal("the vertices, index range and unused rows are right for every N", structural, cases);
  check("the transcribed odd-N split uses floor(N/2)",
    C.geometry(25).faces[12] !== null && C.geometry(25).faces[48] !== null &&
    C.geometry(25).faces[0].join() === "0,1,26" && C.geometry(25).faces[12].join() === "12,13,37");
  check("the higher N spinner values still build a mesh",
    C.geometry(200).points.length === 601 && C.geometry(200).faces.filter(Boolean).length === 796);
}

/* ------------------------------------------ 4. the page's claims, checked */

{
  const PI = Math.PI;
  equal("the page's cylinder volume for R=1, H=2", C.cylinderVolume(1, 2), 2 * PI);
  equal("the page's cork volume is half of that", C.idealVolume(1, 2), PI);
  equal("the same shape at the applet's half scale", C.idealVolume(C.R, C.H), PI / 8);

  let ratioOK = 0;
  let sliceCount = 0;
  for (const [r, h] of [[1, 2], [C.R, C.H], [3, 4]]) {
    for (let i = 0; i <= 1000; i++) {
      const x = -r + (2 * r * i) / 1000;
      const cut = C.section(x, r, h);
      if (!cut) continue;
      if (near(cut.triangleArea, h * Math.sqrt(r * r - x * x)) &&
          near(cut.rectangleArea, 2 * cut.triangleArea) &&
          cut.ratio === 2 && near(cut.rectangleArea, 2 * h * Math.sqrt(r * r - x * x))) ratioOK++;
      sliceCount++;
    }
  }
  equal("each of the 3,003 slices has half the rectangle's area", ratioOK, sliceCount);
  check("a slice exactly at the rim has zero area", C.section(1, 1, 2).triangleArea === 0);
  check("a slice outside the base does not exist", C.section(1.01, 1, 2) === null);
  check("a bad slice does not exist", C.section(NaN, 1, 2) === null);

  // Integrate the triangle areas directly; no closed form is used here.
  function simpson(fn, low, high, steps) {
    const dx = (high - low) / steps;
    let sum = fn(low) + fn(high);
    for (let i = 1; i < steps; i++) sum += (i % 2 ? 4 : 2) * fn(low + i * dx);
    return (sum * dx) / 3;
  }
  const pageIntegral = simpson((x) => C.section(x, 1, 2).triangleArea, -1, 1, 20000);
  const appletIntegral = simpson((x) => C.section(x, C.R, C.H).triangleArea, -C.R, C.R, 20000);
  check("the page's slices integrate to pi", near(pageIntegral, PI, 1e-6));
  check("the applet's slices integrate to pi/8", near(appletIntegral, PI / 8, 1e-6));
  check("two copies of the cork make one cylinder",
    near(2 * C.idealVolume(1, 2), C.cylinderVolume(1, 2)));

  // The three holes: look straight down each of the three axes of the mesh.
  const g = C.geometry(25);
  const xs = g.points.map((p) => p[0]);
  const ys = g.points.map((p) => p[1]);
  const zs = g.points.map((p) => p[2]);
  const apexRows = zs.map((z, i) => (z === C.H / 2 ? i : -1)).filter((i) => i >= 0);
  check("viewed along the top edge, the outline is a triangle of base 2R and height H",
    near(Math.max(...ys) - Math.min(...ys), 2 * C.R, 1e-6) &&
    near(Math.max(...zs) - Math.min(...zs), C.H, 1e-6) &&
    apexRows.length === C.DEFAULT_N && apexRows.every((i) => ys[i] === 0));
  check("viewed from above the base is a circle of radius R",
    g.points.slice(C.DEFAULT_N, 3 * C.DEFAULT_N).every((p) => near(Math.hypot(p[0], p[1]), C.R, 1e-6)));
  check("viewed from the side the outline is a square of side 2R = H = 1",
    near(Math.max(...xs) - Math.min(...xs), 1, 1e-6) &&
    near(Math.max(...zs) - Math.min(...zs), 1, 1e-6));
  check("the top edge is exactly above and parallel to a base diameter",
    g.points.slice(0, C.DEFAULT_N).every((p) => p[1] === 0 && p[2] === C.H / 2) &&
    g.points[0][0] === C.R && g.points[C.DEFAULT_N - 1][0] === -C.R);
}

/* ------------------ 5. the mesh's volume versus the ideal and the limit */

{
  // Independent integration of the ruled strips: top point (r(1-2t),0,h/2),
  // base point (r cos(pi t), r sin(pi t), -h/2). The Jacobian of the ruled
  // quadrilateral is linear in its second parameter u; integrating u leaves a
  // one-variable integral in t with closed form h*r^2*(pi/3 + 4/(3*pi)).
  // We integrate t numerically to check that closed form.
  function continuumByIntegration(r, h, steps = 20000) {
    let sum = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sn = Math.sin(Math.PI * t), cs = Math.cos(Math.PI * t);
      const a = -2 * r * r * sn;
      const b = r * r * ((2 - Math.PI * sn) * sn - Math.PI * cs * (cs - 1 + 2 * t));
      const value = -(a / 2 + b / 6);
      const weight = (i === 0 || i === steps) ? 1 : (i % 2 ? 4 : 2);
      sum += weight * value;
    }
    return (2 * h * sum) / (3 * steps);
  }
  const r = C.R, h = C.H;
  const limit = C.continuumVolume(r, h);
  check("the ruled-surface integral matches h*r^2*(pi/3 + 4/(3*pi))",
    near(continuumByIntegration(r, h), limit, 1e-7));
  check("the limit is 2/3*(1 + 4/pi^2) of the page's ideal half-cylinder",
    near(limit / C.idealVolume(r, h), (2 / 3) * (1 + 4 / (Math.PI * Math.PI)), 1e-9));
  check("the fine mesh approaches that limit at the spinner's maximum",
    near(C.meshVolume(200), limit, 0.004));
  check("the finest allowed mesh is still below the ideal pi/8",
    C.meshVolume(200) < C.idealVolume(r, h) &&
    near(C.meshVolume(200) / C.idealVolume(r, h), 0.93895, 1e-3));
  check("the coarsest allowed mesh is smaller than the ideal too",
    C.meshVolume(5) < C.idealVolume(r, h) && C.meshVolume(5) > 0.37);
  check("the mesh volume changes with the panel count",
    C.meshVolume(5) !== C.meshVolume(25) && C.meshVolume(25) !== C.meshVolume(200));
  check("the page's scale multiplies the mesh volume cubically",
    near(C.meshVolume(25) * 8, (() => {
      // A mesh built at radius 1, height 2 has eight times the volume.
      const g = C.geometry(25);
      let v = 0;
      for (const tri of g.faces) {
        if (!tri) continue;
        const a = g.points[tri[0]], b = g.points[tri[1]], c = g.points[tri[2]];
        const P = [a, b, c].map((p) => [2 * p[0], 2 * p[1], 2 * p[2]]);
        const shadow = Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) -
          (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) / 2;
        v += shadow * ((P[0][2] + P[1][2] + P[2][2]) / 3 + 1);
      }
      return v;
    })()));
}

/* --------------------------------------------- 6. the projection and words */

{
  const s = C.start({});
  const g = C.geometry(s.n);
  const front = g.points.map((p) => C.project(p, { yaw: 0, pitch: 25 }));
  check("the projection keeps the top edge straight and horizontal",
    g.points.slice(0, s.n).every((p, i) => near(front[i].y, front[0].y, 1e-9)));
  check("turning the view changes the projected x but not the object",
    C.project([C.R, 0, 0], { yaw: 90, pitch: 25 }).x !== C.project([C.R, 0, 0], s).x);
  check("depth ordering is finite for every point of the mesh",
    front.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.depth)));
  const words = C.describe(s);
  check("the status names the mode, the panel count and both areas",
    /frame only/.test(words) && /25 panels/.test(words) && /rectangle/.test(words));
  check("an outside slice is described honestly",
    /outside/.test(C.describe(Object.assign({}, s, { sliceX: 0.6 }))));
}

done("multifacet-cork");
