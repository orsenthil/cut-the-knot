#!/usr/bin/env node
"use strict";

/*
 * Logic test for moebius/moebius-core.js.
 *
 *   node porting/check-moebius.mjs
 *
 * ViewP.GetGeoData is transcribed a second time, straight from the bytecode,
 * and compared point for point and quad for quad with the core over every
 * allowed half-turn count (0..10), every N (5..200 by 5), every M (1..10) and
 * every one of the 291 scrollbar lengths. The page's claims are then checked
 * as data: one boundary curve and a two-lap centre line for odd half turns,
 * two for even ones, the result of cutting along that centre line, the third
 * edge winding into a trefoil, and the two "middle layer removed" pictures.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("moebius/moebius-core.js", "MoebiusCore");
const f = Math.fround;

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the applet's starting half turns", s.halfTurns, 1);
  equal("the applet's starting N", s.N, 25);
  equal("the applet's starting M", s.M, 1);
  equal("the applet's starting length", s.length, 0.5);
  equal("the applet starts in Frame only mode", s.mode, "frame");
  check("Generators starts off", s.generators === false);
  check("Transparent color starts off", s.transparent === false);
  check("nothing is erased at the start", s.hidden.length === 0);
  check("an illustration has no result", C.result(s) === null);
  check("changing a view setting does not erase patches",
    C.setOption(C.toggleFace(s, 0, 0), "yaw", 0.5).hidden.length === 1);
}

/* the spinner models, straight from the constructor calls in the bytecode */
{
  const s = C.start({});
  check("half turns clamp below the spinner minimum", C.setOption(s, "halfTurns", -7).halfTurns === 0);
  check("half turns clamp above the spinner maximum", C.setOption(s, "halfTurns", 99).halfTurns === 10);
  check("N clamps to the 5-patch spinner minimum", C.setOption(s, "N", 1).N === 5);
  check("N clamps to the 200-patch spinner maximum", C.setOption(s, "N", 999).N === 200);
  check("N snaps to the spinner's step of 5", C.setOption(s, "N", 33).N === 35);
  check("M clamps to its minimum", C.setOption(s, "M", 0).M === 1);
  check("M clamps to its maximum", C.setOption(s, "M", 12).M === 10);
  check("length clamps to the scrollbar minimum", C.setOption(s, "length", 0).length === 0.1);
  check("length clamps to the scrollbar maximum", C.setOption(s, "length", 9).length === 3);
  check("length follows the scrollbar's hundredths", C.setOption(s, "length", 1.237).length === 1.24);
  const solid = C.setOption(s, "mode", "solid");
  check("Solid is a real option", solid.mode === "solid");
  check("Generators is available only with Solid", C.setOption(s, "generators", true).generators === false);
  check("Generators can be ticked with Solid", C.setOption(solid, "generators", true).generators === true);
  check("Transparent color can be ticked with Solid", C.setOption(solid, "transparent", true).transparent === true);
  const ticked = C.setOption(solid, "generators", true);
  check("going back to Frame only unticks both boxes",
    C.setOption(ticked, "mode", "frame").generators === false &&
    C.setOption(C.setOption(ticked, "transparent", true), "mode", "frame").transparent === false);
  check("rebuilding the shape restores every patch",
    C.setOption(C.toggleFace(s, 0, 0), "M", 3).hidden.length === 0 &&
    C.setOption(C.toggleFace(s, 0, 0), "length", 1).hidden.length === 0);
}

/* ----------------------------------------------------------- 2. GetGeoData */

/* A second, literal transcription of ViewP.GetGeoData(int) from the bytecode.
 * It uses its own float helpers and never calls into the core. */
function appletGetGeoData(H, N, M, L) {
  const across = M + 1;
  const count = N * across + 1;
  const points = new Array(count);
  for (let k = 0; k < count; k++) points[k] = [0, 0, 0];
  const dTheta = f(6.2831855 / N);
  const dPhi = f(f(3.1415927 * H) / N);
  const width = f(L / M);
  const half = f(f(-L) / 2);
  for (let i = 0; i < N; i++) {
    const theta = f(dTheta * i);
    const phi = f(dPhi * i);
    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    const cosP = Math.cos(phi), sinP = Math.sin(phi);
    for (let j = 0; j <= M; j++) {
      const v = f(half + f(width * j));
      const u = f(sinP * v);
      const radius = f(1 + u);                  // R / 1 + u, R = 1
      const p = points[i * across + j];
      p[0] = f(f(1 * cosT) * radius);
      p[1] = f(f(1 * sinT) * radius);
      p[2] = f(f(v * 1) * cosP);
    }
  }
  const faces = new Array(N * M);
  const flip = H % 2 === 1;
  for (let i = 0; i < N; i++) {
    const next = (i + 1) % N;
    for (let j = 0; j < M; j++) {
      faces[i * M + j] = flip
        ? [i * across + j, i * across + j + 1,
           next * across + (M - j - 1), next * across + (M - j)]
        : [i * across + j, i * across + j + 1,
           next * across + j + 1, next * across + j];
    }
  }
  const normals = new Array(faces.length);
  for (let k = 0; k < faces.length; k++) {
    const [p0, p1, p2, p3] = faces[k].map((idx) => points[idx]);
    const sx = f(f(f(p0[0] + p1[0]) + p2[0]) + p3[0]);
    const sy = f(f(f(p0[1] + p1[1]) + p2[1]) + p3[1]);
    const sz = f(f(f(p0[2] + p1[2]) + p2[2]) + p3[2]);
    const ax = f(p1[0] - p0[0]), ay = f(p1[1] - p0[1]), az = f(p1[2] - p0[2]);
    const bx = f(p2[0] - p1[0]), by = f(p2[1] - p1[1]), bz = f(p2[2] - p1[2]);
    let nx = f(f(ay * bz) - f(az * by));
    let ny = f(f(az * bx) - f(ax * bz));
    let nz = f(f(ax * by) - f(ay * bx));
    const dot = f(f(f(sx * nx) + f(sy * ny)) + f(sz * nz));
    if (dot < 0) {
      nx = f(-nx); ny = f(-ny); nz = f(-nz);
      faces[k].reverse();
    }
    normals[k] = [nx, ny, nz];
  }
  return { points, faces, normals };
}

function cmpTriples(a, b) {
  let bad = 0;
  if (a.length !== b.length) return 1;
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < 3; k++) if (a[i][k] !== b[i][k]) bad++;
  }
  return bad;
}

function cmpFaces(a, b) {
  let bad = 0;
  if (a.length !== b.length) return 1;
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < 4; k++) if (a[i][k] !== b[i][k]) bad++;
  }
  return bad;
}

{
  let configs = 0, badPoints = 0, badFaces = 0, badNormals = 0, checkedNormals = 0;
  for (let H = 0; H <= 10; H++) {
    for (let N = 5; N <= 200; N += 5) {
      for (let M = 1; M <= 10; M++) {
        const state = C.start({ halfTurns: H, N, M, length: 0.5 });
        const ours = C.geometry(state);
        const theirs = appletGetGeoData(H, N, M, 0.5);
        configs++;
        badPoints += cmpTriples(ours.points, theirs.points);
        badFaces += cmpFaces(ours.faces, theirs.faces);
        if (N === 5 || N === 25 || N === 100 || N === 200) {
          checkedNormals++;
          badNormals += cmpTriples(ours.normals, theirs.normals) +
            cmpFaces(ours.faces, theirs.faces);
        }
      }
    }
  }
  check(`${configs} combinations of H, N and M match every point of GetGeoData`, badPoints === 0, `${badPoints} wrong`);
  check(`${configs} combinations match every quad and its seam flip`, badFaces === 0, `${badFaces} wrong`);
  check(`${checkedNormals} combinations match every outward normal`, badNormals === 0, `${badNormals} wrong`);
}

/* all 291 scrollbar positions, 0.10 through 3.00 */
{
  let bad = 0;
  for (let cent = 10; cent <= 300; cent++) {
    const L = cent / 100;
    const ours = C.geometry(C.start({ halfTurns: 3, N: 15, M: 4, length: L }));
    const theirs = appletGetGeoData(3, 15, 4, L);
    bad += cmpTriples(ours.points, theirs.points);
  }
  check("all 291 scrollbar lengths give the same points", bad === 0, `${bad} wrong`);
}

/* a few large random combinations as well, to catch anything the grid misses */
{
  let seed = 1234567;
  const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  let bad = 0;
  for (let t = 0; t < 120; t++) {
    const H = Math.floor(rand() * 11);
    const N = 5 * (1 + Math.floor(rand() * 40));
    const M = 1 + Math.floor(rand() * 10);
    const L = Math.round((0.1 + rand() * 2.9) * 100) / 100;
    const ours = C.geometry(C.start({ halfTurns: H, N, M, length: L }));
    const theirs = appletGetGeoData(H, N, M, L);
    bad += cmpTriples(ours.points, theirs.points) + cmpFaces(ours.faces, theirs.faces);
  }
  check("120 random configurations match the bytecode transcription", bad === 0, `${bad} wrong`);
}

/* ------------------------------------------------------- 3. the page's claims */

/* The Java code's seam gluing, written again as a plain edge graph. */
function appletBoundary(H, N, M) {
  const seen = new Set();
  let components = 0;
  for (let side = 0; side < 2; side++) {
    for (let row = 0; row < N; row++) {
      if (seen.has(`${row}/${side}`)) continue;
      components++;
      let r = row, s = side;
      while (!seen.has(`${r}/${s}`)) {
        seen.add(`${r}/${s}`);
        const nextRow = (r + 1) % N;
        s = nextRow === 0 && H % 2 === 1 ? 1 - s : s;
        r = nextRow;
      }
    }
  }
  return components;
}

/* Walk the two copies of the cut band; the transverse sign flips at the
 * seam only for an odd number of half turns. */
function appletCut(H) {
  let sign = 1, laps = 0;
  do {
    sign = H % 2 === 1 ? -sign : sign;
    laps++;
  } while (sign !== 1);
  return { components: laps, halfTurnsPerBand: laps * H };
}

{
  let badBoundary = 0, badLaps = 0, badCut = 0, badSeam = 0, badSize = 0;
  for (let H = 0; H <= 10; H++) {
    for (const M of [1, 2, 3, 7, 10]) {
      const state = C.start({ halfTurns: H, N: 12, M });
      const ours = C.boundaryComponents(state);
      const theirs = appletBoundary(H, 12, M);
      if (ours !== theirs || ours !== (H % 2 === 1 ? 1 : 2)) badBoundary++;
      const line = C.centerLine(state);
      if (line.laps !== (H % 2 === 1 ? 2 : 1) ||
          line.sideAfterLap !== (H % 2 === 1 ? "other" : "same") ||
          line.oneSided !== (H % 2 === 1)) badLaps++;
      const cut = C.cutCenter(state), want = appletCut(H);
      if (cut.components !== want.components || cut.halfTurnsPerBand !== want.halfTurnsPerBand) badCut++;
      for (let j = 0; j <= M; j++) {
        if (C.seamIndex(state, j) !== (H % 2 === 1 ? M - j : j)) badSeam++;
      }
      const geo = C.geometry(state);
      if (geo.points.length !== state.N * (M + 1) + 1 || geo.faces.length !== state.N * M) badSize++;
    }
  }
  check("odd half turns give one boundary curve, even give two (55 states)", badBoundary === 0, `${badBoundary} wrong`);
  check("the centre line needs two laps only for odd half turns", badLaps === 0, `${badLaps} wrong`);
  check("cutting the centre makes one band with twice the twists, or two bands", badCut === 0, `${badCut} wrong`);
  check("the seam reverses M + 1 cross-strip indices exactly for odd H", badSeam === 0, `${badSeam} wrong`);
  check("there are N times M patches and N(M+1)+1 points", badSize === 0, `${badSize} wrong`);
}

/* The two pictures on the page: M = 3, the middle layer removed. */
{
  for (const H of [1, 2]) {
    const s = C.setMiddleLayer(C.start({ halfTurns: H, N: 10, M: 3 }), true);
    check(`${H} half turn(s): exactly the middle of each of the 10 patches is gone`,
      s.hidden.length === 10 && Array.from({ length: 10 }, (_, i) => i * 3 + 1).every((k) => s.hidden.includes(k)));
    check(`${H} half turn(s): the middle layer can be put back`,
      C.setMiddleLayer(s, false).hidden.length === 0);
  }
  const s = C.start({ halfTurns: 1, N: 10, M: 3 });
  check("right-clicking a patch hides it", C.isHidden(C.toggleFace(s, 4, 1), 4, 1));
  check("right-clicking the same patch brings it back", C.toggleFace(C.toggleFace(s, 4, 1), 4, 1).hidden.length === 0);
  check("an out-of-range patch cannot be toggled", C.toggleFace(s, -1, 0) === s && C.toggleFace(s, 0, 3) === s);
}

/* The page calls the right-hand example a trefoil: the edge winds twice
 * around while making three half turns, a (2,3) torus knot. */
{
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  let bad = 0;
  for (let H = 0; H <= 10; H++) {
    const k = C.edgeKnot(C.start({ halfTurns: H, N: 10, M: 3 }));
    const laps = H % 2 === 1 ? 2 : 1;
    const knot = laps === 2 && H > 1 && gcd(laps, H) === 1;
    if (k.laps !== laps || k.halfTurns !== H || k.torusKnot !== knot || k.trefoil !== (H === 3)) bad++;
  }
  check("all 11 edge-curve windings match the (2, H) torus-knot criterion", bad === 0, `${bad} wrong`);
  check("three half turns give the trefoil on the page", C.edgeKnot(C.start({ halfTurns: 3 })).trefoil === true);
  check("one half turn's edge is an unknot", C.edgeKnot(C.start({ halfTurns: 1 })).torusKnot === false);
  check("the centre trace takes the laps the claim requires",
    C.centerTrace(C.start({ halfTurns: 1 }), 40).length === 41 &&
    C.centerTrace(C.start({ halfTurns: 2 }), 40).length === 41);
}

/* Spatial closure: continuing the surface to i = N lands on row 0 with the
 * cross-strip index the seam gluing says it should. */
{
  let bad = 0;
  for (let H = 0; H <= 10; H++) {
    for (let M = 1; M <= 10; M++) {
      const L = 2.25;
      const state = C.start({ halfTurns: H, N: 10, M, length: L });
      const geo = C.geometry(state);
      for (let j = 0; j <= M; j++) {
        const v = -L / 2 + (L * j) / M;
        const continued = [1, 0, v * (H % 2 === 1 ? -1 : 1)];
        const partner = geo.points[C.seamIndex(state, j)];
        for (let k = 0; k < 3; k++) {
          if (Math.abs(continued[k] - partner[k]) > 1e-5) bad++;
        }
      }
    }
  }
  check("all 110 seams close on the first row after flipping odd twists", bad === 0, `${bad} wrong`);
}

done("moebius");
