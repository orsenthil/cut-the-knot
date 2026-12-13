#!/usr/bin/env node
"use strict";

/*
 * Logic test for view-p/view-p-core.js.
 *
 *   node porting/check-view-p.mjs
 *
 * The applet is a viewer, so its "parameter space" is every choice of half
 * turns H (0..10), patches along N (5..200 step 5), patches across M (1..10)
 * and width L (the scrollbar's 291 values), plus every rotation. The checks:
 *
 *  1. The controls against ViewP.makeControlElements: the four ranges, the
 *     starting values and the clamping at both ends.
 *  2. A second, independent transcription of ViewP.GetGeoData and
 *     PGeometry.makeNormals, written straight from the bytecode and in Java's
 *     float arithmetic, compared with the core over the whole discrete space
 *     (H, N, M) for several widths and over every scrollbar position for a
 *     sample of them.
 *  3. The cut-the-knot page's claims, over the whole discrete space: N*M
 *     patches, N along and M across, each a four-cornered patch; V, E, F and
 *     Euler characteristic; the seam joins row j to M-j only after an odd
 *     number of half turns, so the band has one edge loop then and two
 *     otherwise (one-sided against two-sided).
 *  4. The rotation: PGeometry.rot's matrix as an exact rotation (orthonormal,
 *     determinant 1, distances kept), its composition order, and a second
 *     transcription of rot applied to the surface over many angles.
 *  5. The perspective projection, against a literal makePerspective.
 *  6. The light, the face normals and the brightness.
 *  7. Picking a patch and hiding it: every face of a view, and hiding twice.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("view-p/view-p-core.js", "ViewPCore");
const f = Math.fround;
const close = (a, b, tol) => Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => {
  if (p.length !== q.length) return false;
  for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - q[i]) > tol) return false;
  return true;
};
const sameFace = (a, b) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/* ------------------------------------------------ 1. the applet's controls */

{
  equal("the default options are the applet's", C.DEFAULTS, { H: 1, N: 25, M: 1, L: 0.5 });
  equal("the ranges are the spinner models'", C.RANGES, {
    H: { min: 0, max: 10, step: 1 },
    N: { min: 5, max: 200, step: 5 },
    M: { min: 1, max: 10, step: 1 },
    L: { min: 0.1, max: 3, step: 0.01 },
    sizeFactor: { min: 0.05, max: 1.5 },
  });
  equal("options() with nothing gives the defaults", C.options(), C.DEFAULTS);
  equal("below the minimum is clamped up", C.options({ H: -5, N: 0, M: 0, L: 0 }),
    { H: 0, N: 5, M: 1, L: 0.1 });
  equal("above the maximum is clamped down", C.options({ H: 99, N: 999, M: 99, L: 99 }),
    { H: 10, N: 200, M: 10, L: 3 });
  equal("the spinner's 10..300 scrollbar is L = 0.1..3", [10 / 100, 300 / 100], [C.RANGES.L.min, C.RANGES.L.max]);
  check("the default scrollbar value is 50/100 = 0.5", C.DEFAULTS.L === 50 / 100);
}

/* ------------------------------------------------------------------ helpers */

/* ViewP.GetGeoData + PGeometry.makeNormals, transcribed a second time from
   the bytecode, in Java's float arithmetic (Math.fround after each float
   operation; Math.sin/cos take and return doubles, as the f2d/d2f pairs show).
   The locals are named as the disassembly names them. */
function appletGeoData(Nx, Ny, H, L) {
  const R = 1;
  const rows = Ny + 1;                 // L3
  const grid = Nx * rows;             // L4
  const points = Array.from({ length: grid + 1 }, () => [0, 0, 0]);
  const phi = f(6.2831855 / Nx);       // L5
  const twist = f((3.1415927 * H) / Nx); // L6
  points[grid] = [0, 0, 0];
  const across = f(L / Ny);            // L7
  for (let i = 0; i < Nx; i++) {       // L8
    for (let j = 0; j < rows; j++) {   // L9
      const t = f(twist * i);
      const u = f(f(-L / 2) + f(across * j));         // -L/2 + L7*j
      const s10 = f(Math.sin(t) * u);                 // sin(t) * u
      const rho = f(f(R / 2) + s10);
      const x = f(R * Math.cos(f(phi * i)) * rho);
      const y = f(R * Math.sin(f(phi * i)) * rho);
      const z = f(f(u * R) * Math.cos(t));
      points[i * rows + j] = [x, y, z];
    }
  }
  const faces = Array.from({ length: Nx * Ny }, () => [0, 0, 0, 0]);
  for (let i = 0; i < Nx; i++) {
    for (let j = 0; j < Ny; j++) {
      const k = Ny * i + j;
      const i1 = (i + 1) % Nx;
      faces[k][0] = i * rows + j;
      faces[k][1] = i * rows + j + 1;
      if (i === Nx - 1 && H % 2 === 1) {
        faces[k][2] = i1 * rows + (Ny - j - 1);
        faces[k][3] = i1 * rows + (Ny - j);
      } else {
        faces[k][2] = i1 * rows + j + 1;
        faces[k][3] = i1 * rows + j;
      }
    }
  }
  const normals = [];
  const dots = [];
  for (const face of faces) {
    const avg = [0, 0, 0];
    for (const v of face) for (let c = 0; c < 3; c++) avg[c] += points[v][c];
    const n = face.length;
    const normal = [0, 0, 0];
    let prev = null; // the previous Boolean, compared by reference
    for (let l = 0; l < n; l++) {
      const v1 = points[face[l]];
      const v2 = points[face[(l + 1) % n]];
      const v3 = points[face[(l + 2) % n]];
      const d1 = [v2[0] - v1[0], v2[1] - v1[1], v2[2] - v1[2]];
      const d2 = [v3[0] - v2[0], v3[1] - v2[1], v3[2] - v2[2]];
      normal[0] = d1[1] * d2[2] - d1[2] * d2[1];
      normal[1] = d1[2] * d2[0] - d1[0] * d2[2];
      normal[2] = d1[0] * d2[1] - d1[1] * d2[0];
      const cur = { value: avg[0] * normal[0] + avg[1] * normal[1] + avg[2] * normal[2] < 0 };
      if (prev === null) { prev = cur; continue; }
      // if_acmpeq on two fresh Boolean objects is never true, so the
      // applet always takes the recompute branch here and stops.
      if (prev === cur) continue;
      const third = Math.round(Math.trunc(n / 3));
      const p = points[face[0]], q = points[face[third]], r = points[face[2 * third]];
      const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const e2 = [r[0] - q[0], r[1] - q[1], r[2] - q[2]];
      normal[0] = e1[1] * e2[2] - e1[2] * e2[1];
      normal[1] = e1[2] * e2[0] - e1[0] * e2[2];
      normal[2] = e1[0] * e2[1] - e1[1] * e2[0];
      break;
    }
    if (avg[0] * normal[0] + avg[1] * normal[1] + avg[2] * normal[2] < 0) {
      normal[0] = -normal[0];
      normal[1] = -normal[1];
      normal[2] = -normal[2];
      face.reverse();
    }
    dots.push(avg[0] * normal[0] + avg[1] * normal[1] + avg[2] * normal[2]);
    const len = Math.sqrt(normal[0] * normal[0] + normal[1] * normal[1] + normal[2] * normal[2]);
    normals.push([normal[0] / len, normal[1] / len, normal[2] / len]);
  }
  return { points, faces, normals, dots };
}

/* ----------------------------------- 2. the second transcription, everywhere */

{
  const H = [...Array(11).keys()];
  const Ns = [];
  for (let n = 5; n <= 200; n += 5) Ns.push(n);
  const Ms = [...Array(10).keys()].map((m) => m + 1);
  const Ls = [0.1, 0.5, 3];
  let badPoint = 0, badFace = 0, badNormal = 0, cases = 0, points = 0, ambiguous = 0;
  let worst = 0;
  for (const h of H) {
    for (const n of Ns) {
      for (const m of Ms) {
        for (const l of Ls) {
          const core = C.surface({ H: h, N: n, M: m, L: l });
          const app = appletGeoData(n, m, h, l);
          cases++;
          if (core.points.length !== app.points.length) badPoint++;
          for (let i = 0; i < Math.min(core.points.length, app.points.length); i++) {
            points++;
            for (let c = 0; c < 3; c++) {
              const d = Math.abs(core.points[i][c] - app.points[i][c]);
              if (d > worst) worst = d;
            }
            if (!closePoint(core.points[i], app.points[i], 2e-5)) badPoint++;
          }
          for (let k = 0; k < app.faces.length; k++) {
            const faceSame = sameFace(core.faces[k], app.faces[k]);
            const sameNormal = closePoint(core.normals[k], app.normals[k], 1e-4);
            if (faceSame && sameNormal) continue;
            // Java's floats and the core's doubles disagree on the side of
            // zero when the dot product is zero to rounding: either answer is
            // the applet's, so both are accepted there.
            if (Math.abs(app.dots[k]) < 1e-4) {
              const reversed = [...app.faces[k]].reverse();
              const flipped = closePoint(core.normals[k], app.normals[k].map((v) => -v), 1e-5);
              if (flipped && sameFace(core.faces[k], reversed)) {
                ambiguous++;
                continue;
              }
            }
            if (!faceSame) badFace++;
            if (!sameNormal) badNormal++;
          }
        }
      }
    }
  }
  check(`${cases} option combinations (${points} points): the core's points are GetGeoData's`,
    badPoint === 0, `${badPoint} mismatches, worst difference ${worst}`);
  check(`${cases} combinations: the core's faces (after makeNormals' reversals) are the applet's`,
    badFace === 0, `${badFace} mismatches`);
  check(`${cases} combinations: the core's normals are makeNormals'`, badNormal === 0,
    `${badNormal} mismatches`);
  check(`the ${ambiguous} faces whose orientation is zero to rounding were allowed either way`,
    ambiguous < cases * 0.01, `${ambiguous} is too many`);

  // Every one of the scrollbar's 291 values, for a sample of shapes.
  let badL = 0, lCases = 0;
  for (const h of [0, 1, 2, 3, 10]) {
    for (const [n, m] of [[5, 1], [25, 1], [100, 4], [200, 10]]) {
      for (let v = 10; v <= 300; v++) {
        const l = v / 100;
        const core = C.surface({ H: h, N: n, M: m, L: l });
        const app = appletGeoData(n, m, h, l);
        lCases++;
        for (let i = 0; i < core.points.length; i++) {
          if (!closePoint(core.points[i], app.points[i], 2e-5)) { badL++; break; }
        }
      }
    }
  }
  check(`${lCases} scrollbar positions (all 291 values on 20 shapes): the core follows the width`,
    badL === 0, `${badL} mismatches`);
}

/* ------------------------------- 3. the page's claims, everywhere */

{
  let bad = 0, facesChecked = 0, badArea = 0, badQuad = 0, badCounts = 0, badChi = 0;
  let badBoundary = 0, badSeam = 0, badSide = 0, flatCases = 0, badFlat = 0;
  for (let h = 0; h <= 10; h++) {
    for (let n = 5; n <= 200; n += 5) {
      for (let m = 1; m <= 10; m++) {
        const s = C.surface({ H: h, N: n, M: m, L: 0.8 });
        // "N is the number of patches along the strip, M is the number of
        // patches across": N*M four-cornered patches.
        if (s.faces.length !== n * m) badCounts++;
        for (const face of s.faces) {
          facesChecked++;
          if (face.length !== 4 || new Set(face).size !== 4 ||
            face.some((i) => i < 0 || i >= s.points.length - 1)) badQuad++;
          if (!(C.area(s.points, face) > 1e-9)) badArea++;
        }
        const e = C.euler(s);
        if (e.V !== n * (m + 1) || e.E !== 2 * n * m + n || e.F !== n * m || e.chi !== 0) badChi++;
        const b = C.boundary(s);
        const loops = h % 2 === 1 ? [2 * n] : [n, n];
        if (b.edges !== 2 * n || JSON.stringify(b.loops) !== JSON.stringify(loops)) badBoundary++;
        for (let j = 0; j < m; j++) {
          const want = h % 2 === 1 ? m - 1 - j : j;
          if (C.seamRow(h, m, j) !== want) badSeam++;
        }
        if (C.oneSided(h) !== (h % 2 === 1)) badSide++;
        if (h === 0) {
          flatCases++;
          const strip = s.points.slice(0, -1);
          if (strip.some((p) => !close(Math.hypot(p[0], p[1]), C.R / 2, 1e-9)) ||
            !close(Math.max(...strip.map((p) => Math.abs(p[2]))), 0.8 / 2, 1e-9)) badFlat++;
        }
      }
    }
  }
  check("every option combination makes N*M patches", badCounts === 0, `${badCounts} wrong counts`);
  check(`${facesChecked} patches: every one is a quad with four different vertices`, badQuad === 0,
    `${badQuad} bad`);
  check(`${facesChecked} patches: every one has a positive area`, badArea === 0, `${badArea} flat`);
  check("V = N(M+1), E = 2NM+N, F = NM and V-E+F = 0 everywhere", badChi === 0, `${badChi} wrong`);
  check("the page's two-edged band: 2N boundary edges, one loop after an odd number of half turns and two after an even one",
    badBoundary === 0, `${badBoundary} wrong`);
  check("the seam joins row j to row M-1-j exactly when H is odd", badSeam === 0, `${badSeam} wrong`);
  check("a band is one-sided exactly for odd H", badSide === 0);
  check(`${flatCases} cases with no half turn: the strip is a plain cylinder of radius R/2`, badFlat === 0,
    `${badFlat} not a cylinder`);

  // With the middle row of an M=3 band removed, the two outer rows join at the
  // seam into a band that goes round twice: after an odd number of half turns
  // that is the double cover of the Möbius band, an annulus with two edges.
  for (const h of [1, 2]) {
    const s = C.surface({ H: h, N: 20, M: 3, L: 1 });
    const kept = { ...s, faces: s.faces.filter((face, k) => k % 3 !== 1) };
    const b = C.boundary(kept);
    check(`H = ${h}, middle row removed: ${h === 1 ? 2 : 4} boundary loops`,
      b.loops.length === (h === 1 ? 2 : 4), JSON.stringify(b));
  }
}

/* ------------------------------------------------------- 4. the rotation */

/* PGeometry.rot, transcribed: build Rx*Ry*Rz from the bytecode's rows. */
function appletRotation(angles) {
  const mul = (a, b) => {
    const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3; i++) {
        for (let k = 0; k < 3; k++) out[i][j] += a[i][k] * b[k][j];
      }
    }
    return out;
  };
  const sinX = Math.sin(angles[0]), cosX = Math.cos(angles[0]);
  const sinY = Math.sin(angles[1]), cosY = Math.cos(angles[1]);
  const sinZ = Math.sin(angles[2]), cosZ = Math.cos(angles[2]);
  const rx = [[1, 0, 0], [0, cosX, -sinX], [0, sinX, cosX]];
  const ry = [[cosY, 0, -sinY], [0, 1, 0], [sinY, 0, cosY]];
  const rz = [[cosZ, -sinZ, 0], [sinZ, cosZ, 0], [0, 0, 1]];
  return mul(mul(rx, ry), rz);
}

/* PGeometry.rot applied to points, literally (pivot = the last point). */
function appletRot(points, angles) {
  const rotM = appletRotation(angles);
  const last = points[points.length - 1];
  return points.map((p, i) => {
    if (i === points.length - 1) return [p[0], p[1], p[2]];
    const shifted = [p[0] - last[0], p[1] - last[1], p[2] - last[2]];
    const tmp = [
      shifted[0] * rotM[0][0] + shifted[1] * rotM[1][0] + shifted[2] * rotM[2][0],
      shifted[0] * rotM[0][1] + shifted[1] * rotM[1][1] + shifted[2] * rotM[2][1],
      shifted[0] * rotM[0][2] + shifted[1] * rotM[1][2] + shifted[2] * rotM[2][2],
    ];
    return [tmp[0] + last[0], tmp[1] + last[1], tmp[2] + last[2]];
  });
}

{
  equal("no rotation is the identity", C.rotationMatrix([0, 0, 0]), C.identity());
  const rand = rng(20261212);
  let badOrtho = 0, badDet = 0, badTranscription = 0, badDistance = 0, badTurn = 0, turns = 0;
  for (let t = 0; t < 300; t++) {
    const angles = [(-1 + 2 * rand()) * Math.PI, (-1 + 2 * rand()) * Math.PI, (-1 + 2 * rand()) * Math.PI];
    const m = C.rotationMatrix(angles);
    const mt = [0, 1, 2].map((i) => [0, 1, 2].map((j) => m[j][i]));
    const product = C.matMul(m, mt);
    if ([0, 1, 2].some((i) => [0, 1, 2].some((j) => !close(product[i][j], i === j ? 1 : 0, 1e-12)))) badOrtho++;
    const det = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
      - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
      + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    if (!close(det, 1, 1e-12)) badDet++;
    const app = appletRotation(angles);
    if ([0, 1, 2].some((i) => [0, 1, 2].some((j) => !close(m[i][j], app[i][j], 1e-12)))) badTranscription++;

    // Rotating the default surface keeps every distance.
    const s = C.surface({});
    const rotated = C.rotatePoints(s.points, m);
    for (let k = 0; k < 20; k++) {
      const a = Math.floor(rand() * s.points.length), b = Math.floor(rand() * s.points.length);
      const before = Math.hypot(...[0, 1, 2].map((c) => s.points[a][c] - s.points[b][c]));
      const after = Math.hypot(...[0, 1, 2].map((c) => rotated[a][c] - rotated[b][c]));
      if (!close(before, after, 1e-9)) badDistance++;
    }
    // A whole turn brings every point back.
    turns++;
    const once = C.rotatePoints(s.points, m);
    const full = C.rotatePoints(once, C.rotationMatrix([0, 2 * Math.PI, 0]));
    if (full.some((p, i) => !closePoint(p, once[i], 1e-9))) badTurn++;
  }
  check("300 random angles: the matrix is orthonormal", badOrtho === 0);
  check("300 random angles: the determinant is 1", badDet === 0);
  check("300 random angles: the core's matrix is PGeometry.rot's", badTranscription === 0);
  check("300 random angles: rotating keeps every distance", badDistance === 0);
  check(`${turns} full turns: a rotation by 2*pi returns every point`, badTurn === 0);

  const quarter = C.rotationMatrix([0, 0, Math.PI / 2]);
  const turned = C.rotateVector([1, 0, 0], quarter);
  // The applet applies v . M (row vector), so +z turns (1,0,0) towards -y.
  check("a quarter turn about z takes (1,0,0) to (0,-1,0)",
    closePoint(turned, [0, -1, 0], 1e-12), JSON.stringify(turned));
  const tilted = C.rotateVector([0, 1, 0], C.rotationMatrix([Math.PI / 2, 0, 0]));
  check("a quarter turn about x takes (0,1,0) to (0,0,-1)", closePoint(tilted, [0, 0, -1], 1e-12),
    JSON.stringify(tilted));

  let badAppletRot = 0;
  const s = C.surface({ N: 12, M: 3, H: 3, L: 1.2 });
  for (let t = 0; t < 50; t++) {
    const angles = [(rand() - 0.5) * 2, (rand() - 0.5) * 2, (rand() - 0.5) * 2];
    const mine = C.rotatePoints(s.points, C.rotationMatrix(angles));
    const app = appletRot(s.points, angles);
    if (mine.some((p, i) => !closePoint(p, app[i], 1e-9))) badAppletRot++;
  }
  check("50 angles: the core's rotatePoints is PGeometry.rot on the surface", badAppletRot === 0,
    `${badAppletRot} mismatches`);
}

/* ----------------------------------------------------- 5. the projection */

/* PRenderer.makePerspective, transcribed: f = -eye/(z-eye), then the int cast. */
function appletProject(points, width, height, sizef) {
  const eye = 3;
  const wd2 = Math.trunc(width / 2), hd2 = Math.trunc(height / 2);
  const size = Math.min(width, height);
  const scale = size * sizef;
  const pp = points.map((p) => {
    const factor = -eye / (p[2] - eye);
    return [p[0] * factor, p[1] * factor, p[2] * factor];
  });
  return pp.map((p) => [Math.trunc(wd2 + p[0] * scale), Math.trunc(hd2 + p[1] * scale)]);
}

{
  const s = C.surface({ N: 20, M: 2, H: 2, L: 1.4 });
  let bad = 0, cases = 0;
  for (const [w, h] of [[480, 400], [500, 450], [375, 600], [800, 300], [101, 99]]) {
    for (const sizef of [0.05, 0.3, 0.77, 1.5]) {
      cases++;
      const mine = C.project(s.points, { width: w, height: h }, sizef);
      const app = appletProject(s.points, w, h, sizef);
      if (mine.some((p, i) => p[0] !== app[i][0] || p[1] !== app[i][1])) bad++;
    }
  }
  check(`${cases} canvas sizes and zooms: the core's projection is makePerspective's`, bad === 0,
    `${bad} mismatches`);
  const origin = C.project([[0, 0, 0]], { width: 480, height: 400 }, 0.3)[0];
  check("the origin projects to the middle of the canvas", origin[0] === 240 && origin[1] === 200,
    JSON.stringify(origin));
  const near = C.project([[1, 0, 1.5]], { width: 480, height: 400 }, 0.3)[0];
  const far = C.project([[1, 0, -1.5]], { width: 480, height: 400 }, 0.3)[0];
  check("a nearer point is magnified more", near[0] - 240 > far[0] - 240 && far[0] - 240 > 0,
    JSON.stringify([near, far]));
}

/* -------------------------------------------------- 6. light and shading */

{
  const l = C.light();
  check("the light is a unit vector", close(Math.hypot(...l), 1, 1e-12), JSON.stringify(l));
  check("the light is (-0.2,-0.2,0.4) normalised",
    closePoint(l, [-0.4082482904638631, -0.4082482904638631, 0.816496580927726], 1e-12));
  const s = C.surface({ N: 25, M: 3, H: 1, L: 1 });
  const sc = C.scene(s, C.rotationMatrix([0.4, 0.9, 0.1]), { width: 480, height: 400 }, 0.3);
  let badNormal = 0, badBright = 0, badDot = 0;
  for (let k = 0; k < sc.faces.length; k++) {
    if (!close(Math.hypot(...sc.normals[k]), 1, 1e-9)) badNormal++;
    const b = sc.faces[k].brightness;
    if (!(b >= -1 - 1e-9 && b <= 1 + 1e-9)) badBright++;
    const dot = sc.normals[k][0] * sc.light[0] + sc.normals[k][1] * sc.light[1] + sc.normals[k][2] * sc.light[2];
    if (!close(b, dot, 1e-12)) badDot++;
  }
  // The normal dot the sum of its vertices is never negative (makeNormals).
  let inward = 0;
  for (let k = 0; k < s.faces.length; k++) {
    let d = 0;
    for (const v of s.faces[k]) for (let c = 0; c < 3; c++) d += s.points[v][c] * s.normals[k][c];
    if (d < -1e-9) inward++;
  }
  check("after rotating, every face normal is still a unit vector", badNormal === 0);
  check("every brightness is between -1 and 1", badBright === 0);
  check("every face normal points away from the origin (makeNormals' fix-up)", inward === 0,
    `${inward} faces point inward`);
  check("the brightness is exactly normal dot light", badDot === 0, `${badDot} wrong`);
  check("rotating the light like a vector keeps its length",
    close(Math.hypot(...C.rotateVector(l, C.rotationMatrix([1.2, -0.7, 0.3]))), 1, 1e-12));
}

/* -------------------------------------------- 7. picking a patch to hide */

{
  const s = C.surface({ N: 16, M: 3, H: 1, L: 1.2 });
  for (const angles of [[0.3, 0.5, 0], [1.2, -0.4, 0.2], [0, 0, 0]]) {
    const sc = C.scene(s, C.rotationMatrix(angles), { width: 480, height: 400 }, 0.45);
    const order = C.sortOrder(sc);
    let badPick = 0, badToggle = 0, tried = 0, skipped = 0;
    for (const face of sc.faces) {
      const poly = face.polygon;
      const p = poly.reduce((a, q) => [a[0] + q[0] / poly.length, a[1] + q[1] / poly.length], [0, 0]);
      const k = C.pick(sc, order, { x: p[0], y: p[1] }, []);
      if (k >= 0 && !C.contains(sc.faces[k].polygon, { x: p[0], y: p[1] })) badPick++;
      tried++;
      // A quad seen edge-on can have its average outside it; only an
      // interior point can be clicked, so only those are toggled.
      if (!C.contains(poly, { x: p[0], y: p[1] })) { skipped++; continue; }
      const hidden = C.toggleHidden([], face.index);
      if (JSON.stringify(hidden) !== JSON.stringify([face.index])) badToggle++;
      if (C.pick(sc, order, { x: p[0], y: p[1] }, hidden) !== face.index) badToggle++;
      if (C.toggleHidden(hidden, face.index).length !== 0) badToggle++;
    }
    check(`${tried} patches in one view: picking a patch's middle finds a patch there`, badPick === 0,
      `${badPick} wrong`);
    check(`${tried - skipped} patches with their middle inside: hiding it twice brings the list back to empty`,
      badToggle === 0, `${badToggle} wrong`);
  }
  const sc = C.scene(s, C.identity(), { width: 480, height: 400 }, 0.3);
  check("a point far from the strip picks nothing", C.pick(sc, C.sortOrder(sc), { x: -5000, y: -5000 }, []) === -1);
  check("toggleHidden keeps the list sorted and unique",
    JSON.stringify(C.toggleHidden([5, 2], 3)) === JSON.stringify([2, 3, 5]) &&
    JSON.stringify(C.toggleHidden([2, 3, 5], 3)) === JSON.stringify([2, 5]));
}

done("view-p");
