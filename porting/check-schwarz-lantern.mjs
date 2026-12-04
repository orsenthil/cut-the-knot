#!/usr/bin/env node
"use strict";

/*
 * Logic test for schwarz-lantern/schwarz-lantern-core.js.
 *
 *   node porting/check-schwarz-lantern.mjs
 *
 * The first part is a second transcription of the applet, made from the
 * bytecode of SchwarzLantern, PGeometry, PRenderer and PRenderCanvas, in the
 * applet's own terms (a mutable point array turned in place, the same loops);
 * the core is compared with it. The second part tests what the two
 * cut-the-knot pages and the page's maths section claim, measuring areas,
 * distances, angles and volumes on the actual triangles of the transcription
 * rather than with the core's formulas.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("schwarz-lantern/schwarz-lantern-core.js", "SchwarzLanternCore");

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const PI = Math.PI;

/* ------------------------------------------------- the applet, again */

/** SchwarzLantern.GetGeoData: fields R, Rd, L, Nx, Ny; the last point is the centre. */
function getGeoData(Nx, Ny, R = 0.5, L = 1, L10 = 4.39822971502571) {
  const Rd = 0;
  const L3 = Ny + 1, L4 = L3 * Nx;
  const points = [];
  for (let i = 0; i <= L4; i++) points.push([0, 0, 0]);
  const L5 = Math.fround(6.2831855) / Nx;
  const L9 = L / Ny;
  for (let L12 = 0; L12 < L3; L12++) {
    const L13 = (PI * L12) / Nx;
    const L15 = L12 % 2 === 0 ? 1 : -1;
    for (let L17 = 0; L17 < Nx; L17++) {
      const L18 = R + Rd * L15;
      const L20 = L18 * Math.cos(L5 * L17 + L13);
      const L21 = L18 * Math.sin(L5 * L17 + L13);
      const L22 = -L / 2 + L9 * L12;
      const p = points[L12 * Nx + L17];
      p[0] = L20 * Math.cos(L10) + L22 * Math.sin(L10);
      p[1] = L21;
      p[2] = -L20 * Math.sin(L10) + L22 * Math.cos(L10);
    }
  }
  const pointIndices = new Array(2 * Nx * Ny);
  for (let L12 = 0; L12 < Ny; L12++) {
    for (let L13 = 0; L13 < Nx; L13++) {
      const L14 = (L13 + 1) % Nx;
      let L15 = 2 * Nx * L12 + L13;
      const L16 = L12 + 1;
      pointIndices[L15] = [L12 * Nx + L13, L12 * Nx + L14, L16 * Nx + L13];
      L15 += Nx;
      pointIndices[L15] = [L16 * Nx + L13, L12 * Nx + L14, L16 * Nx + L14];
    }
  }
  return { points, pointIndices };
}

/** PGeometry.rot: build rotM from the three angles and turn every point but the centre in place. */
function rot(geom, a) {
  const [s0, c0, s1, c1, s2, c2] = [Math.sin(a[0]), Math.cos(a[0]), Math.sin(a[1]), Math.cos(a[1]), Math.sin(a[2]), Math.cos(a[2])];
  const X = [[1, 0, 0], [0, c0, -s0], [0, s0, c0]];
  const Y = [[c1, 0, -s1], [0, 1, 0], [s1, 0, c1]];
  const Z = [[c2, -s2, 0], [s2, c2, 0], [0, 0, 1]];
  const mul = (P, Q) => P.map((row) => [0, 1, 2].map((j) => row.reduce((t, v, k) => t + v * Q[k][j], 0)));
  const M = mul(mul(X, Y), Z);
  for (let i = 0; i < geom.points.length - 1; i++) {
    const p = geom.points[i];
    const q = [0, 1, 2].map((j) => p[0] * M[0][j] + p[1] * M[1][j] + p[2] * M[2][j]);
    p[0] = q[0]; p[1] = q[1]; p[2] = q[2];
  }
}

/** PRenderCanvas's mouse handlers and run loop, PRenderer's size factor. */
function canvas() {
  return {
    rotM: [0.01, 0.01, 0.01],
    sizef: 0.3,
    pressLeft() { this.rotM = [0, 0, 0]; },
    drag(dx, dy) {
      this.rotM[1] = dx * 0.008 + this.rotM[0] / 10;
      this.rotM[0] = dy * 0.008 + this.rotM[1] / 10;
    },
    zoomDrag(prevY, y) { this.sizef += (prevY - y) / 100; },
  };
}

/** PRenderer.makePerspective: eye = 3. */
const perspective = (p) => {
  const f = -3 / (p[2] - 3);
  return [p[0] * f, p[1] * f, p[2] * f];
};

function frontFacing(geom, k) {
  const [a, b, c] = geom.pointIndices[k].map((i) => perspective(geom.points[i]));
  return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
}

/** PRenderer.setFaceOff's test, in units of size * sizef and without rounding to pixels. */
function hits(geom, k, x, y) {
  if (!frontFacing(geom, k)) return false;
  const q = geom.pointIndices[k].map((i) => perspective(geom.points[i]));
  let inside = true;
  for (let e = 0; e < 3; e++) {
    inside = inside && 0 < (y - q[e][1]) * (q[(e + 1) % 3][0] - q[e][0]) - (x - q[e][0]) * (q[(e + 1) % 3][1] - q[e][1]);
  }
  return inside;
}

/* ------------------------------------------- measuring real triangles */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => Math.hypot(...a);
const corners = (g, k) => g.pointIndices[k].map((i) => g.points[i]);
const triArea = ([a, b, c]) => norm(cross(sub(b, a), sub(c, a))) / 2;
const totalArea = (g) => g.pointIndices.reduce((t, _, k) => t + triArea(corners(g, k)), 0);
/** An upright lantern: no tilt, so the axis is z. */
const upright = (n, m, R = 0.5, L = 1) => getGeoData(n, m, R, L, 0);

const pairs = [];
for (let n = 5; n <= 50; n++) for (let m = 1; m <= 50; m++) pairs.push([n, m]);

/* ------------------------------------------------------ 1. the applet */

check("ranges and starting values are the spinners'",
  C.N_MIN === 5 && C.N_MAX === 50 && C.M_MIN === 1 && C.M_MAX === 50 && C.start().n === 10 && C.start().m === 15);
{
  const s = C.start();
  check("starts solid, no generators, not transparent, nothing removed, zoom 0.3",
    s.mode === "solid" && !s.generators && !s.transparent && s.removed.length === 0 && s.zoom === 0.3);
  check("starts spinning 0.01 rad a frame about all three axes", s.spin.every((v) => v === 0.01));
}

{
  let bad = null;
  for (const [n, m] of pairs) {
    const mine = C.buildMesh(n, m), theirs = getGeoData(n, m);
    const ok = mine.vertices.length === (m + 1) * n && theirs.points.length === (m + 1) * n + 1 &&
      mine.faces.length === theirs.pointIndices.length &&
      mine.faces.every((f, k) => f.every((v, j) => v === theirs.pointIndices[k][j])) &&
      mine.vertices.every((p, i) => p.every((v, j) => near(v, theirs.points[i][j], 2e-5)));
    if (!ok) { bad = [n, m]; break; }
  }
  check("every vertex and face equals GetGeoData for all 2300 (N, M)", bad === null, String(bad));
}

{
  // A long session of spinning, throwing and zooming, compared frame by frame.
  const g = getGeoData(7, 3), cv = canvas();
  let s = C.move(C.move(C.start(), { type: "setN", n: 7 }), { type: "setM", m: 3 });
  s = C.move(s, { type: "spin" });
  let seed = 7;
  const rnd = (k) => { seed = (seed * 48271) % 2147483647; return seed % k; };
  let worst = 0, spinOk = true, zoomOk = true;
  for (let step = 0; step < 600; step++) {
    const what = rnd(10);
    if (what === 0) { cv.pressLeft(); s = C.move(s, { type: "stop" }); }
    else if (what < 4) {
      const dx = rnd(41) - 20, dy = rnd(41) - 20;
      cv.drag(dx, dy);
      s = C.move(s, { type: "drag", dx, dy });
    } else if (what === 4) {
      const y = rnd(7) - 3;
      const z = C.move(s, { type: "zoom", dy: -y });
      if (z && z.zoom > C.ZOOM_MIN && z.zoom < C.ZOOM_MAX) { cv.zoomDrag(0, y); s = z; }
    } else {
      rot(g, cv.rotM);
      s = C.move(s, { type: "tick" }) || s;
    }
    spinOk = spinOk && cv.rotM.every((v, i) => near(v, s.spin[i], 1e-12));
    zoomOk = zoomOk && near(cv.sizef, s.zoom, 1e-9);
  }
  const v = s.view;
  C.buildMesh(7, 3).vertices.forEach((p, i) => {
    for (let j = 0; j < 3; j++) worst = Math.max(worst, Math.abs(p[0] * v[j] + p[1] * v[3 + j] + p[2] * v[6 + j] - g.points[i][j]));
  });
  check("drag gives the applet's spin velocity", spinOk);
  check("alt-drag changes the size factor by the pixels / 100", zoomOk);
  check("600 mixed frames leave every corner where PGeometry.rot puts it", worst < 1e-4, String(worst));

  // The picture and the right-click test, on that turned lantern.
  const picture = C.project(s);
  check("front and back faces agree with PRenderer's perspective normals",
    picture.every((f) => f.front === frontFacing(g, f.index)));
  const lastBack = picture.map((f) => f.front).lastIndexOf(false);
  check("back faces are painted before front faces, each group far to near",
    picture.every((f, i) => i === 0 || (f.front === picture[i - 1].front ? f.depth >= picture[i - 1].depth : i === lastBack + 1)));

  let agree = true, some = 0, none = 0, backOnly = true;
  for (let gx = -30; gx <= 30; gx++) {
    for (let gy = -30; gy <= 30; gy++) {
      const x = gx / 50, y = gy / 50;
      const under = g.pointIndices.map((_, k) => k).filter((k) => hits(g, k, x, y));
      const got = C.faceAt(s, x * s.zoom, y * s.zoom);
      if (!under.length) { none++; agree = agree && got === -1; continue; }
      some++;
      const depth = (k) => corners(g, k).reduce((t, p) => t + p[2], 0);
      agree = agree && under.includes(got) && under.every((k) => depth(k) <= depth(got) + 1e-6);
      backOnly = backOnly && frontFacing(g, got);
    }
  }
  check("right click picks the nearest triangle that passes setFaceOff's test", agree && some > 200 && none > 200, `${some} ${none}`);
  check("only front sides can be clicked", backOnly);
}

{
  let s = C.start();
  const face = C.faceAt(s, 0, 0);
  const off = C.move(s, { type: "remove", x: 0, y: 0 });
  const back = C.move(off, { type: "remove", x: 0, y: 0 });
  check("a right click removes a triangle and a second one returns it",
    face >= 0 && off.removed.join() === String(face) && back.removed.length === 0);
  check("a click beside the lantern does nothing", C.move(s, { type: "remove", x: 0.49, y: 0.49 }) === null);
  let dirty = C.move(C.move(C.move(off, { type: "zoom", dy: 10 }), { type: "mode", mode: "frame" }), { type: "tick" });
  const fresh = C.move(dirty, { type: "setM", m: 16 });
  check("a new N or M stops the spin and rebuilds: starting view, zoom, all triangles",
    fresh.spin.every((v) => v === 0) && fresh.view.join() === "1,0,0,0,1,0,0,0,1" && fresh.zoom === 0.3 &&
    fresh.removed.length === 0 && fresh.mode === "frame" && fresh.m === 16);
  check("an unchanged or out-of-range spinner value does nothing",
    [["setN", "n", 10], ["setN", "n", 4], ["setN", "n", 51], ["setN", "n", 7.5], ["setM", "m", 0], ["setM", "m", 51], ["setM", "m", 15]]
      .every(([type, key, v]) => C.move(s, { type, [key]: v }) === null));
  const frame = C.move(s, { type: "mode", mode: "frame" });
  check("Generators and Transparent are switched off in Frame only",
    C.move(frame, { type: "generators", value: true }) === null && C.move(frame, { type: "transparent", value: true }) === null &&
    C.move(s, { type: "generators", value: true }).generators && C.move(s, { type: "transparent", value: true }).transparent);
  const frozen = JSON.stringify(s);
  check("every legal move is accepted and leaves its input alone",
    C.legalMoves(s).every((m) => C.move(s, m) !== null) && JSON.stringify(s) === frozen);
  check("there is nothing to win", C.result(s) === null);
}

/* --------------------------------------------- 2. what the pages claim */

{
  let rim = true, congruent = true, areas = true, count = true;
  for (const [n, m] of pairs) {
    const g = upright(n, m);
    count = count && g.pointIndices.length === 2 * n * m;
    rim = rim && g.points.slice(0, -1).every((p) => near(Math.hypot(p[0], p[1]), 0.5, 1e-9));
    const sides = (k) => {
      const [a, b, c] = corners(g, k);
      return [norm(sub(a, b)), norm(sub(b, c)), norm(sub(c, a))].sort((x, y) => x - y);
    };
    const first = sides(0);
    congruent = congruent && (near(first[0], first[1], 1e-6) || near(first[1], first[2], 1e-6)) &&
      g.pointIndices.every((_, k) => sides(k).every((v, i) => near(v, first[i], 1e-6)));
    areas = areas && near(totalArea(g), C.lanternArea(n, m), 2e-5) && near(totalArea(getGeoData(n, m)), C.lanternArea(n, m), 2e-5);
  }
  check("each of the M rings has 2N triangles", count);
  check("all corners lie on the cylinder", rim);
  check("all 2MN triangles are congruent and isosceles", congruent);
  check("lanternArea equals the sum of the real triangle areas for all 2300 (N, M)", areas);
  check("and for the page's cylinder of radius 1, height 1",
    [[5, 1], [9, 40], [50, 50], [17, 3]].every(([n, m]) => near(totalArea(upright(n, m, 1, 1)), C.lanternArea(n, m, 1, 1), 1e-4)));
}

{
  // The steps of the Outline page: triangle ABC, D mid-base, E on the rim above A.
  let steps = true;
  for (const [n, m] of [[5, 1], [8, 6], [13, 4], [50, 50]]) {
    const g = upright(n, m, 1, 1);
    const [A, Bn, Cn] = [g.points[0], g.points[n + n - 1], g.points[n]]; // apex below, base on the rim above
    const D = [0, 1, 2].map((i) => (Bn[i] + Cn[i]) / 2);
    const E = [A[0], A[1], A[2] + 1 / m];
    const BD = norm(sub(Bn, D)), OD = Math.hypot(D[0], D[1]), AE = norm(sub(A, E)), DE = norm(sub(D, E)), AD = norm(sub(A, D));
    steps = steps && near(BD, Math.sin(PI / n), 1e-6) && near(OD, Math.cos(PI / n), 1e-6) && near(AE, 1 / m, 1e-9) &&
      near(DE, 2 * Math.sin(PI / (2 * n)) ** 2, 1e-6) && near(AD * AD, DE * DE + AE * AE, 1e-9) &&
      near(triArea([A, Bn, Cn]), AD * BD, 1e-6);
  }
  check("the page's BD, OD, AE, DE, AD and area of ABC hold on the triangles", steps);
  check("approxArea is the large-N form: above the exact area, and ever closer",
    pairs.every(([n, m]) => C.approxArea(n, m) > C.lanternArea(n, m, 1, 1)) &&
    [10, 100, 1000].map((n) => C.approxArea(n, n) / C.lanternArea(n, n, 1, 1) - 1).every((e, i, a) => i === 0 || e < a[i - 1] / 50));
}

{
  const cyl = C.cylinderArea();
  check("the drawn cylinder's side area is pi, the page's is 2 pi", near(cyl, PI, 1e-12) && near(C.cylinderArea(1, 1), 2 * PI, 1e-12));
  check("inscribed prisms: area rises to the cylinder's from below",
    [5, 10, 100, 1000].every((n, i, a) => C.prismArea(n) < cyl && (!i || C.prismArea(n) > C.prismArea(a[i - 1]))) &&
    near(C.prismArea(100000), cyl, 1e-8) && near(C.prismArea(6, 1, 1), 6, 1e-12));
  check("M / N^2 -> 0 (M = N): the area tends to the cylinder's",
    near(totalArea(upright(200, 200)), cyl, 5e-4) && near(C.lanternArea(100000, 100000), cyl, 1e-8));
  let limits = true;
  for (const c of [0.1, 0.5, 1, 3]) {
    const n = 20000, got = C.lanternArea(n, Math.round(c * n * n));
    limits = limits && near(got, C.limitArea(c), 1e-5) && C.limitArea(c) > cyl;
  }
  check("M = c N^2: the area tends to limitArea(c), above the cylinder's",
    limits && near(C.limitArea(1, 1, 1), 2 * PI * Math.sqrt(PI ** 4 / 4 + 1), 1e-12));
  let anywhere = true;
  for (const target of [3.2, 5, 20, 1000]) {
    const c = (2 / (PI * PI * 0.5)) * Math.sqrt((target / cyl) ** 2 - 1);
    anywhere = anywhere && near(C.lanternArea(20000, Math.round(c * 4e8)) / target, 1, 1e-5);
  }
  check("any limit from the cylinder's area upward can be had", anywhere);
  check("M = N^3: the area grows without bound",
    [10, 20, 40, 80].map((n) => C.lanternArea(n, n ** 3)).every((a, i, all) => !i || a > 1.9 * all[i - 1]));
  let rises = true, below = 0;
  for (const [n, m] of pairs) {
    if (m > 1) rises = rises && C.lanternArea(n, m) > C.lanternArea(n, m - 1);
    if (C.lanternArea(n, m) < cyl) below++;
    rises = rises && C.lanternArea(n, m) > C.prismArea(n);
  }
  check("for fixed N, more rings always means more area, above the N-prism's", rises);
  check("some lanterns in range have less area than the cylinder (N=5, M=1: 2.95)",
    below > 0 && C.lanternArea(5, 1).toFixed(2) === "2.95" && totalArea(upright(5, 1)) < PI, String(below));
  check("the maths section's count of those lanterns", below === 910, String(below));
}

{
  // Lean of a triangle from the cylinder's wall, from its actual normal.
  let ok = true;
  for (const [n, m] of [[5, 1], [5, 50], [12, 30], [50, 50]]) {
    const g = upright(n, m);
    const [a, b, c] = corners(g, 0);
    const nv = cross(sub(b, a), sub(c, b));
    const theta = PI / n; // the wall behind the middle of the base chord from corner 0 to corner 1
    const angle = Math.acos(dot(nv, [Math.cos(theta), Math.sin(theta), 0]) / norm(nv));
    ok = ok && near(angle, C.lean(n, m), 1e-6);
  }
  check("lean() is the angle between a triangle and the wall", ok);
  const n = 20000;
  check("the lean dies away only when M / N^2 -> 0",
    C.lean(n, n) < 1e-3 && C.lean(n, n * n) > 1 && C.lean(n, n * n * 100) > 1.55);
}

{
  // Sample the lantern and the cylinder: largest distance each way.
  let ok = true;
  for (const [n, m] of [[5, 1], [5, 7], [9, 3], [9, 12]]) {
    const g = upright(n, m);
    let inward = 0, low = Infinity, high = 0;
    const samples = [];
    for (let k = 0; k < g.pointIndices.length; k++) {
      const [a, b, c] = corners(g, k);
      for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24 - i; j++) {
        const p = [0, 1, 2].map((d) => (a[d] * i + b[d] * j + c[d] * (24 - i - j)) / 24);
        const r = Math.hypot(p[0], p[1]);
        low = Math.min(low, r); high = Math.max(high, r);
        inward = Math.max(inward, 0.5 - r);
        samples.push(p);
      }
    }
    // cylinder -> lantern: no point of the wall is further off than the same gap
    let outward = 0;
    for (let t = 0; t < 40; t++) for (let u = 0; u <= 6; u++) {
      const q = [0.5 * Math.cos((2 * PI * t) / 40), 0.5 * Math.sin((2 * PI * t) / 40), -0.5 + u / 6];
      let best = Infinity;
      for (const p of samples) best = Math.min(best, norm(sub(p, q)));
      outward = Math.max(outward, best);
    }
    ok = ok && near(inward, C.gap(n), 1e-6) && outward <= C.gap(n) + 0.02 && high <= 0.5 + 1e-9 && near(low, 0.5 - C.gap(n), 1e-6);
  }
  check("Hausdorff distance is R(1 - cos(pi/N)), whatever M is", ok);
  check("the lantern closes in on the cylinder as N grows", C.gap(50) < C.gap(5) / 50);
}

{
  // Volume by the divergence theorem on the real triangles plus two flat lids.
  let ok = true, between = true;
  for (const [n, m] of [[5, 1], [5, 20], [8, 3], [17, 11], [50, 50]]) {
    const g = upright(n, m);
    const tet = (a, b, c) => dot(a, cross(b, c)) / 6;
    let v = g.pointIndices.reduce((t, _, k) => t + tet(...corners(g, k)), 0);
    for (let j = 0; j < n; j++) {
      v += tet([0, 0, -0.5], g.points[(j + 1) % n], g.points[j]);
      v += tet([0, 0, 0.5], g.points[m * n + j], g.points[m * n + ((j + 1) % n)]);
    }
    ok = ok && near(v, C.lanternVolume(n), 1e-6);
    between = between && v > PI * (0.5 * Math.cos(PI / n)) ** 2 && v < PI * 0.25;
  }
  check("volume is N R^2 sin(pi/N)(1 + 2 cos(pi/N)) H / 3, whatever M is", ok);
  check("volume lies between the inner and outer cylinders", between);
  check("volume tends to the cylinder's", near(C.lanternVolume(100000), PI / 4, 1e-8));
}

{
  const ratio = (n, m) => (C.lanternArea(n, m) / PI).toFixed(2);
  check("the tip's numbers: N=5 M=25 is 2.42 times, N=7 M=49 2.54, limit 2.66",
    ratio(5, 25) === "2.42" && ratio(7, 49) === "2.54" && (C.limitArea(1) / PI).toFixed(2) === "2.66",
    `${ratio(5, 25)} ${ratio(7, 49)} ${(C.limitArea(1) / PI).toFixed(2)}`);
  check("the tip's numbers: N=5 M=50 is 4.56 times, N=50 M=50 is 1.00",
    ratio(5, 50) === "4.56" && ratio(50, 50) === "1.00", `${ratio(5, 50)} ${ratio(50, 50)}`);
}

done("schwarz-lantern");
