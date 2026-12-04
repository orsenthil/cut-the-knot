#!/usr/bin/env node
"use strict";

/*
 * Logic test for serendipitous-beauty/serendipitous-beauty-core.js.
 *
 *   node porting/check-serendipitous-beauty.mjs
 *
 * The applet's GetGeoData, makeNormals, rot, mouseDragged, sortFaces,
 * makePerspective, drawPolygon and setFaceOff are written here a second time,
 * from the bytecode, in float arithmetic and with the applet's own mutable
 * arrays, and compared with the core. Geometry is compared for every value of
 * both spinners (complexity 0..10, grid lines 5..200).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("serendipitous-beauty/serendipitous-beauty-core.js", "SerendipitousBeautyCore");
const Moebius = loadCore("moebius/moebius-core.js", "MoebiusCore");

const f = Math.fround;
const HS = Array.from({ length: 11 }, (_, i) => i);
const NS = Array.from({ length: 196 }, (_, i) => i + 5);
const SOME_N = [5, 6, 7, 10, 11, 25, 30, 64, 101, 200];
let seed = 12345;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/* ------------------------------------------------- the applet, a second time */

function appletGeoData(H, nx) {
  const R = f(1), L = f(0.5), Ny = 1;
  const l3 = Ny + 1, l4 = l3 * nx;
  const points = [];
  for (let k = 0; k <= l4; k++) points.push(new Float32Array(3));
  const l5 = f(f(6.2831855) / f(nx));
  const l6 = f(f(f(3.1415927) * f(H)) / f(nx));
  const l7 = f(L / f(Ny));
  for (let a = 0; a < nx; a++) {
    for (let b = 0; b < l3; b++) {
      const l10 = f(Math.sin(f(l6 * a)) * f(f(f(-L) / 2) + f(l7 * b)));
      const x = f(R * Math.cos(f(l5 * a)) * l10);
      const y = f(R * Math.sin(f(l5 * a)) * l10);
      const z = f(f(f(f(f(-L) / 2) + f(l7 * b)) * R) * Math.cos(f(l6 * a)));
      points[a * l3 + b].set([x, y, z]);
    }
  }
  const idx = [];
  for (let k = 0; k < nx * Ny; k++) idx.push([0, 0, 0, 0]);
  for (let a = 0; a < nx; a++) {
    for (let b = 0; b < Ny; b++) {
      const k = Ny * a + b;
      idx[k][0] = a * l3 + b;
      idx[k][1] = a * l3 + b + 1;
      const l11 = (a + 1) % nx;
      if (a === nx - 1 && H % 2 === 1) {
        idx[k][2] = l11 * l3 + Ny - b - 1;
        idx[k][3] = l11 * l3 + Ny - b;
      } else {
        idx[k][2] = l11 * l3 + b + 1;
        idx[k][3] = l11 * l3 + b;
      }
    }
  }
  const geom = { points, idx, normals: [], flips: 0 };
  appletMakeNormals(geom);
  return geom;
}

function appletMakeNormals(g) {
  const sub = (p, q) => new Float32Array([p[0] - q[0], p[1] - q[1], p[2] - q[2]]);
  const cross = (u, v) => new Float32Array([
    f(u[1] * v[2]) - f(u[2] * v[1]),
    f(u[2] * v[0]) - f(u[0] * v[2]),
    f(u[0] * v[1]) - f(u[1] * v[0]),
  ]);
  const dot = (s, n) => f(f(f(s[0] * n[0]) + f(s[1] * n[1])) + f(s[2] * n[2]));
  for (let k = 0; k < g.idx.length; k++) {
    const face = g.idx[k];
    const sum = new Float32Array(3);
    for (const p of face) for (let c = 0; c < 3; c++) sum[c] += g.points[p][c];
    const len = face.length;
    let flag = null;
    let normal;
    for (let i = 0; i < len; i++) {
      const p = g.points[face[i]], q = g.points[face[(i + 1) % len]], r = g.points[face[(i + 2) % len]];
      normal = cross(sub(q, p), sub(r, q));
      // "new Boolean(...)" compared by reference: any second object differs.
      const now = { value: !(dot(sum, normal) < 0) };
      if (flag === null) flag = now;
      else if (flag !== now) {
        const third = Math.round(Math.trunc(len / 3));
        const a = g.points[face[0]], b = g.points[face[third]], c = g.points[face[third * 2]];
        normal = cross(sub(b, a), sub(c, b));
        break;
      }
    }
    if (dot(sum, normal) < 0) {
      normal = normal.map((x) => -x);
      g.idx[k] = face.slice().reverse();
      g.flips++;
    }
    const length = f(Math.sqrt(dot(normal, normal)));
    g.normals.push(normal.map((x) => x / length));
  }
}

function appletMatMul(a, b) {
  const out = [new Float32Array(3), new Float32Array(3), new Float32Array(3)];
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 3; k++) out[row][col] = out[row][col] + f(a[row][k] * b[k][col]);
    }
  }
  return out;
}

function appletRot(g, r) {
  const s = [0, 1, 2].map((i) => f(Math.sin(r[i])));
  const c = [0, 1, 2].map((i) => f(Math.cos(r[i])));
  const m = appletMatMul(appletMatMul(
    [[1, 0, 0], [0, c[0], -s[0]], [0, s[0], c[0]]],
    [[c[1], 0, -s[1]], [0, 1, 0], [s[1], 0, c[1]]]),
  [[c[2], -s[2], 0], [s[2], c[2], 0], [0, 0, 1]]);
  const turn = (p) => [0, 1, 2].map((j) => f(f(f(p[0] * m[0][j]) + f(p[1] * m[1][j])) + f(p[2] * m[2][j])));
  const centre = g.points[g.points.length - 1];
  for (let i = 0; i < g.points.length - 1; i++) {
    const p = g.points[i];
    for (let k = 0; k < 3; k++) p[k] -= centre[k];
    const t = turn(p);
    for (let k = 0; k < 3; k++) p[k] = t[k] + centre[k];
  }
  for (const n of g.normals) n.set(turn(n));
}

class AppletRenderer {
  constructor(geom, w = 640, h = 480) {
    this.wd2 = 200; this.hd2 = 200; this.size = 200; this.sizef = f(0.5);
    const light = [f(-0.2), f(-0.2), f(0.4)];
    const len = f(Math.sqrt(light.reduce((s, x) => f(s + f(x * x)), 0)));
    this.light = light.map((x) => f(x / len));
    this.setNew(geom);
    this.wd2 = Math.trunc(w / 2); this.hd2 = Math.trunc(h / 2); this.size = Math.min(w, h);
    this.sizef = f(0.3);
    this.setNew(geom);
  }
  setNew(g) {
    this.geom = g;
    const n = g.idx.length;
    this.newInd = Array.from({ length: n }, (_, i) => i);
    this.offInd = new Array(n).fill(true);
    this.minZ = new Float32Array(n);
    this.persp = g.points.map(() => new Float32Array(3));
    this.pn = g.idx.map(() => new Float32Array(3));
    this.p2 = g.points.map(() => [0, 0]);
    this.makePerspective();
    this.sortFaces();
  }
  sortFaces() {
    for (let i = 0; i < this.minZ.length; i++) {
      this.minZ[i] = 0;
      const face = this.geom.idx[this.newInd[i]];
      for (const p of face) this.minZ[i] += this.geom.points[p][2];
      this.minZ[i] /= face.length;
    }
    this.sortedKeys = Array.from(this.minZ);
    this.qsort(this.minZ, 0, this.minZ.length - 1);
  }
  qsort(a, lo, hi) {
    if (lo < hi) {
      const m = this.partition(a, lo, hi);
      this.qsort(a, lo, m);
      this.qsort(a, m + 1, hi);
    }
  }
  partition(a, lo, hi) {
    const pivot = a[lo];
    let l5 = hi + 1, l6 = lo - 1;
    while (true) {
      l5--;
      while (a[l5] > pivot) l5--;
      l6++;
      while (a[l6] < pivot) l6++;
      if (l6 < l5) {
        const t = this.newInd[l5]; this.newInd[l5] = this.newInd[l6]; this.newInd[l6] = t;
        const u = a[l6]; a[l6] = a[l5]; a[l5] = u;
      } else return l5;
    }
  }
  makePerspective() {
    const eye = 3;
    this.geom.points.forEach((p, i) => {
      const k = f(f(-eye) / f(p[2] - eye));
      this.persp[i].set([p[0] * k, p[1] * k, p[2] * k]);
    });
    this.geom.idx.forEach((face, i) => {
      const [p, q, r] = [0, 1, 2].map((k) => this.persp[face[k]]);
      const u = new Float32Array([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
      const v = new Float32Array([r[0] - q[0], r[1] - q[1], r[2] - q[2]]);
      const n = this.pn[i];
      n[0] = f(u[1] * v[2]) - f(u[2] * v[1]);
      n[1] = f(u[2] * v[0]) - f(u[0] * v[2]);
      n[2] = f(u[0] * v[1]) - f(u[1] * v[0]);
      const len = f(Math.sqrt(f(f(f(n[0] * n[0]) + f(n[1] * n[1])) + f(n[2] * n[2]))));
      n[0] /= len; n[1] /= len; n[2] /= len;
    });
    const scale = f(this.size * this.sizef);
    for (let i = 0; i < this.geom.points.length - 1; i++) {
      this.p2[i][0] = Math.trunc(this.wd2 + this.persp[i][0] * scale);
      this.p2[i][1] = Math.trunc(this.hd2 + this.persp[i][1] * scale);
    }
  }
  /** What drawPolygon paints, in order. */
  draw() {
    this.sortFaces();
    this.makePerspective();
    const n = this.geom.idx.length;
    const light = new Float32Array(n), z = new Float32Array(n), out = [];
    for (let i = n - 1; i >= 0; i--) {
      const k = this.newInd[i], nn = this.geom.normals[k];
      light[i] = f(f(nn[0] * this.light[0]) + f(nn[1] * this.light[1])) + f(nn[2] * this.light[2]);
      z[i] = this.pn[k][2];
      if (z[i] < 0 && this.offInd[k]) out.push({ index: k, side: "back", light: Math.max(0, Math.min(1, -light[i])) });
    }
    for (let i = 0; i < n; i++) {
      const k = this.newInd[i];
      if (z[i] > 0 && this.offInd[k]) out.push({ index: k, side: "front", light: Math.max(0.15, Math.min(1, light[i])) });
    }
    return out;
  }
  setFaceOff(x, y) {
    for (let i = 0; i < this.geom.idx.length; i++) {
      const k = this.newInd[i];
      if (!(this.pn[k][2] > 0)) continue;
      const face = this.geom.idx[k];
      const xs = face.map((p) => this.p2[p][0]), ys = face.map((p) => this.p2[p][1]);
      let inside = true;
      for (let e = 0; e < 4; e++) {
        const g = (e + 1) % 4;
        inside = inside && 0 < (y - ys[e]) * (xs[g] - xs[e]) - (x - xs[e]) * (ys[g] - ys[e]);
      }
      if (inside) { this.offInd[k] = !this.offInd[k]; return k; }
    }
    return -1;
  }
}

/* ------------------------------------------------- 1. the controls */

{
  const s = C.start();
  check("opens as the applet: complexity 1, 25 grid lines, frame only, nothing ticked, size 0.3",
    s.halfTurns === 1 && s.grid === 25 && s.mode === "frame" && !s.generators && !s.transparent && s.zoom === 0.3);
  equal("opens already turning, 0.01 about each axis", s.velocity, [0.01, 0.01, 0.01]);

  let ok = true;
  for (let v = -20; v <= 230; v++) {
    const h = C.setOption(s, "halfTurns", v).halfTurns;
    const n = C.setOption(s, "grid", v).grid;
    ok = ok && h === (v >= 0 && v <= 10 ? v : 1) && n === (v >= 5 && v <= 200 ? v : 25);
  }
  ok = ok && C.setOption(s, "grid", "7.5") === s && C.setOption(s, "grid", "") === s && C.setOption(s, "halfTurns", "x") === s;
  check("spinner ranges: complexity 0..10, grid lines 5..200, anything else refused", ok);

  let moved = C.zoomBy(C.tick(C.tick(s)), 0.2);
  const rebuilt = C.setOption(moved, "grid", 30);
  check("a new number stands the surface still, unturned, at the first size",
    !C.moving(rebuilt) && rebuilt.zoom === 0.3 && rebuilt.orientation.join() === "1,0,0,0,1,0,0,0,1");

  const frame = C.setOption(s, "generators", true);
  let solid = C.setOption(C.setOption(C.setOption(s, "mode", "solid"), "generators", true), "transparent", true);
  const back = C.setOption(solid, "mode", "frame");
  check("Generators and Transparent color can only be ticked in Solid, and keep their ticks",
    frame === s && solid.generators && solid.transparent && back.generators && back.transparent &&
    C.setOption(back, "transparent", false) === back);
  check("changing the drawing style does not disturb the motion",
    solid.velocity.join() === s.velocity.join() && C.result(solid) === null);
}

/* ------------------------------------ 2. the surface, for every spinner value */

{
  let points = 0, faces = 0, normals = 0, flips = 0, sums = 0, cases = 0;
  let ends = 0, crossed = 0, symmetric = 0, mistake = 0, loops = 0;
  const flat = [], blank = [];
  for (const H of HS) {
    for (const N of NS) {
      cases++;
      const a = appletGeoData(H, N);
      const g = C.geometry(H, N);
      a.points.forEach((p, i) => { for (let k = 0; k < 3; k++) if (!(Math.abs(p[k] - g.points[i][k]) === 0)) points++; });
      if (JSON.stringify(a.idx) !== JSON.stringify(g.faces)) faces++;
      a.normals.forEach((n, i) => {
        for (let k = 0; k < 3; k++) if (!(n[k] === g.normals[i][k] || (Number.isNaN(n[k]) && Number.isNaN(g.normals[i][k])))) normals++;
      });
      flips += a.flips;
      for (const face of g.faces) {
        for (let k = 0; k < 3; k++) {
          if (face.reduce((s, p) => f(s + g.points[p][k]), 0) !== 0) sums++;
          // corners a, b are opposite through the centre, and so are c, d
          if (g.points[face[0]][k] + g.points[face[1]][k] !== 0 || g.points[face[2]][k] + g.points[face[3]][k] !== 0) crossed++;
        }
      }
      for (let i = 0; i < N; i++) {
        const p = g.points[2 * i], q = g.points[2 * i + 1];
        if (Math.abs(Math.hypot(...p) - 0.25) > 1e-7 || p.some((x, k) => x !== -q[k])) ends++;
      }
      const set = new Set(g.points.map((p) => p.map((x) => x + 0).join()));
      for (const p of g.points) if (!set.has(p.map((x) => -x + 0).join())) symmetric++;

      // The Moebius port's strip, with the circle of radius 1 taken away.
      const m = Moebius.geometry({ halfTurns: H, N, M: 1, length: 0.5 });
      for (let i = 0; i < N; i++) {
        const t = 2 * Math.PI * i / N;
        for (let j = 0; j <= 1; j++) {
          const p = m.points[2 * i + j], q = g.points[2 * i + j];
          if (Math.abs(p[0] - Math.cos(t) - q[0]) > 3e-6 || Math.abs(p[1] - Math.sin(t) - q[1]) > 3e-6 ||
              Math.abs(p[2] - q[2]) > 3e-6) mistake++;
        }
      }

      // The two ends of the segments, joined along the patches: loops of edge.
      const parent = Array.from({ length: 2 * N }, (_, i) => i);
      const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      for (const face of g.faces) {
        parent[find(face[1])] = find(face[2]);
        parent[find(face[0])] = find(face[3]);
      }
      if (new Set(parent.map((_, i) => find(i))).size !== (H % 2 ? 1 : 2)) loops++;

      const width = Math.max(...g.points.map((p) => Math.hypot(p[0], p[1])));
      if (width < 1e-4) flat.push([H, N]);
      if (C.isFlat(H, N) !== width < 1e-4) blank.push([H, N]);
    }
  }
  check(`GetGeoData: every point equals the applet's, all ${cases} spinner settings`, points === 0, points);
  check("GetGeoData: the same patches, including the swapped seam for odd complexity", faces === 0, faces);
  check("makeNormals: the same normals", normals === 0, normals);
  check("makeNormals' outward test never flips a patch: the four corners add to exactly zero", flips === 0 && sums === 0);
  check("every segment passes through the centre and ends 0.25 away from it (a cone, edge on a ball)", ends === 0, ends);
  check("every patch is two triangles tip to tip: both of its segments are crossed at the centre", crossed === 0);
  check("the whole surface is symmetric through the centre", symmetric === 0, symmetric);
  check("the mistake: it is the Moebius port's strip with the radius-1 circle subtracted", mistake === 0, mistake);
  check("the edge is one loop for odd complexity and two for even", loops === 0, loops);
  equal("the surface collapses onto a line exactly when complexity is a multiple of grid lines", blank, []);
  equal("those settings: complexity 0, and (5,5)...(10,10) and (10,5)",
    flat.filter(([H]) => H > 0), [[5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 5], [10, 10]]);
  check("complexity 0 is flat at every grid", flat.filter(([H]) => H === 0).length === NS.length);
  check("at complexity 0 the applet's first picture is empty (its normals are 0/0)",
    NS.every((N) => new AppletRenderer(appletGeoData(0, N)).draw().length === 0));
  const flatView = C.view(C.start({ halfTurns: 0, still: true }));
  check("the page draws that line instead, and says there is no surface",
    flatView.patches.length === 0 && flatView.line.length === 2 && /no surface/.test(C.describe(C.start({ halfTurns: 0 }))));
}

/* ------------------------------------------------ 3. the shape in formulas */

{
  let viviani = 0, quartic = 0, axis = 0;
  for (let k = 0; k <= 5000; k++) {
    const t = 4 * Math.PI * k / 5000;
    const [x, y, z] = C.direction(2, t);
    if (Math.abs(x * x + y * y - y) > 1e-12 || Math.abs(x * x + y * y + z * z - 1) > 1e-12) viviani++;
    if (Math.abs(x * x * (x * x + y * y) - y * y * z * z) > 1e-12) quartic++;
  }
  check("complexity 2: the segment ends follow Viviani's curve x^2 + y^2 = y on the unit sphere", viviani === 0);
  check("complexity 2: the surface lies on the cone x^2 (x^2 + y^2) = y^2 z^2", quartic === 0);
  for (const H of HS.slice(1)) {
    const N = H * 20;
    const g = C.geometry(H, N);
    let upright = 0;
    for (let i = 0; i < N; i++) if (Math.hypot(g.points[2 * i][0], g.points[2 * i][1]) < 1e-6) upright++;
    if (upright !== H) axis++;
  }
  check("the upright segment is passed H times in one trip round", axis === 0);
  let drift = 0;
  for (const H of HS) {
    const g = C.geometry(H, 200);
    for (let i = 0; i < 200; i++) {
      const u = C.direction(H, 2 * Math.PI * i / 200);
      if (u.some((x, k) => Math.abs(0.25 * x - g.points[2 * i + 1][k]) > 1e-6)) drift++;
    }
  }
  check("segment i is the line along u(t) = (cos t sin Ht/2, sin t sin Ht/2, cos Ht/2)", drift === 0);
}

/* -------------------------------------------------- 4. motion and the mouse */

{
  let bad = 0;
  for (let trial = 0; trial < 300; trial++) {
    let s = C.press(C.start());
    const v = new Float32Array(3);
    for (let k = 0; k < 8; k++) {
      const dx = Math.floor(random() * 41) - 20, dy = Math.floor(random() * 41) - 20;
      s = C.drag(s, dx, dy);
      v[1] = f(dx * f(0.008)) + f(v[0] / 10);
      v[0] = f(dy * f(0.008)) + f(v[1] / 10);
      if (s.velocity.some((x, i) => x !== v[i])) bad++;
    }
  }
  check("mouseDragged: the same push for 2400 random drags", bad === 0, bad);
  const pushed = C.drag(C.press(C.start()), 5, 0);
  check("a press stops it; a push keeps it turning with nothing held",
    !C.moving(C.press(C.start())) && C.moving(C.tick(C.tick(pushed))) && C.tick(pushed).velocity.join() === pushed.velocity.join());
  check("Alt-drag: size grows by (old y - new y)/100, within the page's limits",
    Math.abs(C.zoomDrag(C.start(), -10).zoom - 0.4) < 1e-12 && Math.abs(C.zoomDrag(C.start(), 10).zoom - 0.2) < 1e-12 &&
    C.zoomDrag(C.start(), 1000).zoom === 0.05 && C.zoomDrag(C.start(), -1000).zoom === 1);
}

/* ---------------------------------- 5. the picture against the applet's own */

{
  let compared = 0, wrong = 0, sort = 0, hidden = 0, clicks = 0, frames = 0, widest = 0;
  for (const H of HS.slice(1)) {
    for (const N of SOME_N) {
      if (C.isFlat(H, N)) continue;
      const a = appletGeoData(H, N);
      let s = C.start({ halfTurns: H, grid: N });
      s = C.drag(C.press(s), Math.floor(random() * 11) - 5, Math.floor(random() * 11) + 1);
      const steps = 1 + Math.floor(random() * 60);
      for (let k = 0; k < steps; k++) { s = C.tick(s); appletRot(a, s.velocity); }
      const r = new AppletRenderer(a);
      const theirs = r.draw();
      if (r.sortedKeys.some((z) => z !== 0)) sort++;
      const mine = C.view(s).patches;
      // Patches seen exactly edge on may fall either way in float and double.
      const clear = (list) => list.filter((p) => {
        const face = a.idx[p.index];
        const [x, y, z] = [0, 1, 2].map((k) => r.persp[face[k]]);
        return Math.abs((y[0] - x[0]) * (z[1] - y[1]) - (y[1] - x[1]) * (z[0] - y[0])) > 1e-5;
      });
      const A = clear(theirs), B = clear(mine);
      if (A.length !== B.length) wrong++;
      else A.forEach((p, i) => {
        compared++;
        const q = B[i];
        const far = a.idx[p.index].some((pt, c) =>
          Math.abs(r.persp[pt][0] * 0.3 - q.corners[c][0]) > 1e-4 || Math.abs(r.persp[pt][1] * 0.3 - q.corners[c][1]) > 1e-4);
        if (p.index !== q.index || p.side !== q.side || Math.abs(p.light - q.light) > 2e-3 || far) wrong++;
      });

      // Right-click, every pixel round the flower.
      const xs = r.p2.slice(0, -1).map((p) => p[0]), ys = r.p2.slice(0, -1).map((p) => p[1]);
      for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
        for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
          clicks++;
          const hit = r.setFaceOff(x, y);
          if (hit < 0) continue;
          r.offInd[hit] = true;
          hidden++;
          // How far, in pixels, the patch's second segment strays from its first.
          const [p, q, u, v] = a.idx[hit].map((k) => r.p2[k]);
          const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const stray = (w) => Math.abs((q[0] - p[0]) * (w[1] - p[1]) - (q[1] - p[1]) * (w[0] - p[0])) / long;
          widest = Math.max(widest, stray(u), stray(v));
        }
      }
      // Frame after frame the equal depths keep coming and the order moves.
      for (let k = 0; k < 20; k++) {
        appletRot(a, [0.03, -0.02, 0.01]);
        r.draw();
        frames++;
        if (r.sortedKeys.some((z) => z !== 0)) sort++;
      }
    }
  }
  check(`drawPolygon: same patches, order, side, shade and corners (${compared} patches)`, wrong === 0 && compared > 2000, wrong);
  check(`every patch has average depth exactly 0, in every one of ${frames} turned frames`, sort === 0, sort);
  check(`the applet's right-click hiding only ever catches a sliver under 2 pixels wide (${hidden} of ${clicks} clicks)`,
    hidden < clicks / 500 && widest < 2, `${hidden} hits, widest ${widest}`);

  const r = new AppletRenderer(appletGeoData(1, 25));
  r.draw();
  const first = r.newInd.join();
  equal("the page keeps the order of the applet's first frame", C.paintOrder(25).join(), first);
  let period = 0;
  do { r.sortFaces(); period++; } while (r.newInd.join() !== first && period < 1000);
  check("the applet reshuffles that order on every frame; at 25 grid lines it repeats after 42", period === 42, period);

  let apart = 0;
  const a = appletGeoData(3, 25);
  let s = C.start({ halfTurns: 3 });
  for (let k = 0; k < 1000; k++) { appletRot(a, s.velocity); s = C.tick(s); }
  const m = s.orientation;
  C.geometry(3, 25).points.forEach((p, i) => {
    for (let j = 0; j < 3; j++) apart = Math.max(apart, Math.abs(p[0] * m[j] + p[1] * m[3 + j] + p[2] * m[6 + j] - a.points[i][j]));
  });
  check("1000 frames of turning: the page's one matrix stays with the applet's turned points", apart < 2e-4, apart);
}

/* ------------------------------------------------ 6. what is saved and seen */

{
  const nearest = 3 / (3 + 0.25), furthest = 3 / (3 - 0.25);
  check("perspective changes lengths by less than a tenth, so depth is hard to read", nearest > 0.9 && furthest < 1.1);
  let s = C.start({ halfTurns: 10, grid: 200, mode: "solid", generators: true, transparent: true });
  for (let k = 0; k < 500; k++) s = C.tick(s);
  const saved = JSON.stringify(C.snapshot(s));
  check("the saved position is small plain data", saved.length < 600, saved.length);
}

done("serendipitous-beauty");
