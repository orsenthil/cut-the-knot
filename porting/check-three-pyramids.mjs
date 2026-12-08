#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-pyramids/three-pyramids-core.js.
 *
 *   node porting/check-three-pyramids.mjs
 *
 * What is checked:
 *  - an independent, literal transcription of ThreePyramids.Reset() from the
 *    applet bytecode (L2=15f, L3=sqrt(2/3)*L2, L4=sqrt(0.5)*L2,
 *    L5=(sqrt(3)/6)*L2, L6=acos(sqrt(1/3)), rotZ(L6)*translate(L5,0,0));
 *  - every edge of all three pyramids has exact length a across multiple scales;
 *  - gluing faces coincide vertex-for-vertex with opposite outward normals;
 *  - the 1980 PSAT problem claim: gluing a square pyramid (5 faces) and a
 *    regular tetrahedron (4 faces) yields 5 distinct faces (not 5+4-2 = 7),
 *    because two pairs of adjacent faces are coplanar;
 *  - the 3-pyramid assembly also has 5 distinct faces, with all three front
 *    triangles on sqrt(2)*y + 2*z = a and all three back triangles on
 *    sqrt(2)*y - 2*z = a;
 *  - the dihedral angle identities: gamma + beta = 180° and 2*alpha + beta = 180°;
 *  - the 2-pyramid solid is an oblique triangular prism (parallel end triangles)
 *    with V=6, E=9, F=5 (Euler characteristic V - E + F = 2);
 *  - the page's volume aside: V_square / V_tetra = 2 exactly;
 *  - all state transitions, view clamping, separation clamping, and immutability.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("three-pyramids/three-pyramids-core.js", "ThreePyramidsCore");

const V = (x, y, z) => ({ x: x, y: y, z: z });
const sub = (p, q) => V(p.x - q.x, p.y - q.y, p.z - q.z);
const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
const len = (p) => Math.sqrt(dot(p, p));
const dist = (p, q) => len(sub(p, q));
const near = (a, b, tol = 1e-6) => Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearV = (p, q, tol = 1e-6) => near(p.x, q.x, tol) && near(p.y, q.y, tol) && near(p.z, q.z, tol);

/* ---------------------- independent transcription of ThreePyramids.Reset() */

function jReset() {
  const f = (x) => Math.fround(x);
  const L2 = f(15.0);
  const L3 = f(Math.sqrt(2 / 3) * L2);
  const L4 = f(Math.sqrt(0.5) * L2);
  const L5 = f((Math.sqrt(3) / 6) * L2);
  const L6 = Math.acos(Math.sqrt(1 / 3));

  // Pyramid 0: square pyramid at (-L2/2, 0, 0), height L4
  const p0 = [
    V(-L2, 0, -L2 / 2),
    V(0, 0, -L2 / 2),
    V(0, 0, L2 / 2),
    V(-L2, 0, L2 / 2),
    V(-L2 / 2, L4, 0),
  ];

  // Pyramid 1: regular tetrahedron, translated by (+L5, 0, 0), then rotZ(L6)
  const cos = Math.cos(L6), sin = Math.sin(L6);
  const xform = (p) => {
    const tx = p.x + L5, ty = p.y, tz = p.z;
    return V(tx * cos - ty * sin, tx * sin + ty * cos, tz);
  };
  const p1 = [
    xform(V(-L5, 0, -L2 / 2)),
    xform(V(-L5, 0, L2 / 2)),
    xform(V(2 * L5, 0, 0)),
    xform(V(0, L3, 0)),
  ];

  // Pyramid 2: square pyramid at (+L2/2, 0, 0), height L4
  const p2 = [
    V(0, 0, -L2 / 2),
    V(L2, 0, -L2 / 2),
    V(L2, 0, L2 / 2),
    V(0, 0, L2 / 2),
    V(L2 / 2, L4, 0),
  ];

  return { L2, L3, L4, L5, L6, p0, p1, p2 };
}

/** Count distinct exposed planes when gluing a subset of assembled pyramids. */
function countDistinctExposedFaces(pyramids) {
  const all = [];
  for (const pyr of pyramids) {
    for (const f of pyr.faces) {
      const n = C.faceNormal(pyr.vertices, f.verts);
      const d = dot(n, pyr.vertices[f.verts[0]]);
      const centroid = f.verts.reduce(
        (acc, idx) => V(acc.x + pyr.vertices[idx].x, acc.y + pyr.vertices[idx].y, acc.z + pyr.vertices[idx].z),
        V(0, 0, 0)
      );
      centroid.x /= f.verts.length;
      centroid.y /= f.verts.length;
      centroid.z /= f.verts.length;
      all.push({ n, d, centroid, cancelled: false });
    }
  }
  // Cancel any pair of faces with identical centroid and opposite normals (glued faces).
  for (let i = 0; i < all.length; i++) {
    if (all[i].cancelled) continue;
    for (let j = i + 1; j < all.length; j++) {
      if (all[j].cancelled) continue;
      if (nearV(all[i].centroid, all[j].centroid, 1e-5) && near(dot(all[i].n, all[j].n), -1, 1e-5)) {
        all[i].cancelled = true;
        all[j].cancelled = true;
        break;
      }
    }
  }
  // Merge remaining exposed faces that lie on the same oriented plane (same n and d).
  const planes = [];
  for (const f of all) {
    if (f.cancelled) continue;
    const match = planes.find((pl) => nearV(pl.n, f.n, 1e-5) && near(pl.d, f.d, 1e-5));
    if (!match) planes.push({ n: f.n, d: f.d, count: 1 });
    else match.count++;
  }
  return planes;
}

/* ------------------------------------------------------------------ tests */

// 1. Bytecode constants match ThreePyramids.Reset()
const ref = jReset();
check(
  "core constants match ThreePyramids.Reset() bytecode",
  near(C.SIDE, ref.L2, 1e-5) &&
  near(C.H_TETRA, ref.L3, 1e-5) &&
  near(C.H_SQUARE, ref.L4, 1e-5) &&
  near(C.INRADIUS, ref.L5, 1e-5) &&
  near(C.TILT_ANGLE, ref.L6, 1e-9)
);

// 2. Assembled vertex coordinates match literal bytecode transcription
const assembled = C.buildAssembledPyramids(C.SIDE);
check(
  "all 14 vertices of the three pyramids match literal bytecode transcription",
  assembled[0].vertices.every((v, i) => nearV(v, ref.p0[i], 1e-5)) &&
  assembled[1].vertices.every((v, i) => nearV(v, ref.p1[i], 1e-5)) &&
  assembled[2].vertices.every((v, i) => nearV(v, ref.p2[i], 1e-5))
);

// 3. Every edge of every pyramid has exact length a, across multiple edge lengths
let allEdgesExact = true;
for (const a of [1, 2, 7.5, 15, 42, 100]) {
  const pyrs = C.buildAssembledPyramids(a);
  for (const pyr of pyrs) {
    for (const e of pyr.edges) {
      if (!near(dist(pyr.vertices[e.a], pyr.vertices[e.b]), a, 1e-9)) {
        allEdgesExact = false;
      }
    }
  }
}
check("every edge of all three pyramids equals a across 6 scales", allEdgesExact);

// 4. Gluing faces coincide vertex-for-vertex with opposite outward normals
const [sq0, tet, sq2] = assembled;
const nSq0Right = C.faceNormal(sq0.vertices, sq0.faces[4].verts);
const nTetLeft = C.faceNormal(tet.vertices, tet.faces[0].verts);
const nTetRight = C.faceNormal(tet.vertices, tet.faces[1].verts);
const nSq2Left = C.faceNormal(sq2.vertices, sq2.faces[1].verts);
check(
  "left square pyramid right face glues flush onto tetrahedron left face",
  nearV(sq0.vertices[1], tet.vertices[0], 1e-9) &&
  nearV(sq0.vertices[2], tet.vertices[1], 1e-9) &&
  nearV(sq0.vertices[4], tet.vertices[3], 1e-9) &&
  near(dot(nSq0Right, nTetLeft), -1, 1e-9)
);
check(
  "tetrahedron right face glues flush onto right square pyramid left face",
  nearV(sq2.vertices[0], tet.vertices[0], 1e-9) &&
  nearV(sq2.vertices[3], tet.vertices[1], 1e-9) &&
  nearV(sq2.vertices[4], tet.vertices[2], 1e-9) &&
  near(dot(nTetRight, nSq2Left), -1, 1e-9)
);

// 5. Exact coplanarity of front and back planes: sqrt(2)*y +/- 2*z = a
const frontPts = [
  sq0.vertices[3], sq0.vertices[2], sq0.vertices[4],
  tet.vertices[1], tet.vertices[2], tet.vertices[3],
  sq2.vertices[3], sq2.vertices[2], sq2.vertices[4],
];
const backPts = [
  sq0.vertices[0], sq0.vertices[1], sq0.vertices[4],
  tet.vertices[0], tet.vertices[2], tet.vertices[3],
  sq2.vertices[0], sq2.vertices[1], sq2.vertices[4],
];
check(
  "all front vertices of all three pyramids lie on sqrt(2)*y + 2*z = a",
  frontPts.every((p) => near(Math.SQRT2 * p.y + 2 * p.z, C.SIDE, 1e-9))
);
check(
  "all back vertices of all three pyramids lie on sqrt(2)*y - 2*z = a",
  backPts.every((p) => near(Math.SQRT2 * p.y - 2 * p.z, C.SIDE, 1e-9))
);

// 6. Independent distinct-plane face count: 5 faces for 2-pyramid solid (NOT 7!)
const planes2 = countDistinctExposedFaces([sq0, tet]);
equal("2-pyramid combined solid has 5 distinct faces (not 5 + 4 - 2 = 7)", planes2.length, 5);
check(
  "2-pyramid solid merges 2 coplanar pairs into rhombi plus 3 single faces",
  planes2.filter((pl) => pl.count === 2).length === 2 &&
  planes2.filter((pl) => pl.count === 1).length === 3
);

// 7. Independent distinct-plane face count: 5 faces for 3-pyramid solid too
const planes3 = countDistinctExposedFaces([sq0, tet, sq2]);
equal("3-pyramid combined solid also has 5 distinct faces", planes3.length, 5);
check(
  "3-pyramid solid merges two coplanar triples, one base pair, and 2 end triangles",
  planes3.filter((pl) => pl.count === 3).length === 2 &&
  planes3.filter((pl) => pl.count === 2).length === 1 &&
  planes3.filter((pl) => pl.count === 1).length === 2
);

// 8. 2-pyramid solid is an oblique triangular prism: its two triangular end faces are parallel
const nSq0Left = C.faceNormal(sq0.vertices, sq0.faces[1].verts);
check(
  "the two triangular end faces of the 2-pyramid solid are parallel",
  near(dot(nSq0Left, nTetRight), -1, 1e-9)
);

// 9. Dihedral angle identities: gamma + beta = 180° and 2*alpha + beta = 180°
const g0 = C.geometry(C.start());
check(
  "dihedral identities hold: gamma + beta = 180° and 2*alpha + beta = 180°",
  near(g0.summary.dihedralSquareBase, Math.acos(1 / Math.sqrt(3)) * 180 / Math.PI, 1e-9) &&
  near(g0.summary.dihedralSquareSides, Math.acos(-1 / 3) * 180 / Math.PI, 1e-9) &&
  near(g0.summary.dihedralTetra, Math.acos(1 / 3) * 180 / Math.PI, 1e-9) &&
  near(g0.summary.dihedralSum, 180, 1e-9) &&
  near(2 * g0.summary.dihedralSquareBase + g0.summary.dihedralTetra, 180, 1e-9)
);

// 10. Front and back normal differences are 0° across all three pyramids
check(
  "front and back face normals agree to 0° across all three pyramids",
  near(g0.summary.frontAngleDiff01, 0, 1e-9) &&
  near(g0.summary.backAngleDiff01, 0, 1e-9) &&
  near(g0.summary.frontAngleDiff12, 0, 1e-9) &&
  near(g0.summary.backAngleDiff12, 0, 1e-9)
);

// 11. Page's volume aside: square pyramid has exactly twice the volume of the tetrahedron
let volumesExact = true;
for (const a of [1, 3, 15, 25]) {
  const [s0, t1, s2] = C.buildAssembledPyramids(a);
  const vSq = C.pyramidVolume(s0);
  const vTet = C.pyramidVolume(t1);
  const vSq2 = C.pyramidVolume(s2);
  if (!near(vSq, (a * a * a * Math.SQRT2) / 6, 1e-9)) volumesExact = false;
  if (!near(vTet, (a * a * a * Math.SQRT2) / 12, 1e-9)) volumesExact = false;
  if (!near(vSq / vTet, 2, 1e-9)) volumesExact = false;
  if (!near(vSq2, vSq, 1e-9)) volumesExact = false;
}
check("V_square = a^3*sqrt(2)/6, V_tetra = a^3*sqrt(2)/12, and V_square / V_tetra = 2", volumesExact);

// 12. State transitions: 2 vs 3 pyramids, combine vs separate, opaque vs transparent
const sInit = C.start();
equal("starts with 2 pyramids", sInit.count, 2);
equal("starts combined (glued)", sInit.combined, true);
equal("starts opaque", sInit.transparent, false);
equal("initial 2-pyramid combined summary reports 5 faces", C.geometry(sInit).summary.actualFaces, 5);

const sSep = C.setCombined(sInit, false);
equal("setCombined(false) separates pyramids", sSep.combined, false);
check("separated state has positive gap", sSep.gap > 0);
equal("separated 2-pyramid summary reports 9 individual faces", C.geometry(sSep).summary.actualFaces, 9);

const s3Sep = C.setCount(sSep, 3);
equal("setCount(3) adds the third pyramid", s3Sep.count, 3);
equal("3-pyramid geometry returns 3 pyramids", C.geometry(s3Sep).pyramids.length, 3);
equal("separated 3-pyramid summary reports 14 individual faces", C.geometry(s3Sep).summary.actualFaces, 14);

const s3Comb = C.setCombined(s3Sep, true);
equal("setCombined(true) snaps pyramids back together", s3Comb.combined, true);
equal("combined state has zero gap", s3Comb.gap, 0);
equal("combined 3-pyramid summary reports 5 faces", C.geometry(s3Comb).summary.actualFaces, 5);
equal("combined 3-pyramid volume is 5 tetrahedra", C.geometry(s3Comb).summary.totalVolumeInTetras, 5);

// 13. Gap, transparency, view clamping, reset, and immutability
const sTrans = C.setTransparent(sInit, true);
equal("setTransparent(true) enables transparency", sTrans.transparent, true);
equal("state transitions do not mutate input state", sInit.transparent, false);

const sGapClamped = C.setGap(sInit, 99);
equal("setGap clamps to GAP_MAX", sGapClamped.gap, C.GAP_MAX);
const sGapSnap = C.setGap(sGapClamped, 0.01);
equal("tiny gap snaps back to combined", sGapSnap.combined, true);

const sView = C.setView(sInit, { dYaw: 0.5, dPitch: 10, zoomFactor: 5 });
check("setView clamps pitch and zoom", sView.pitch < Math.PI / 2 && sView.zoom === C.ZOOM_MAX);

const sReset = C.reset();
equal("reset restores 2 pyramids", sReset.count, 2);
equal("reset restores combined state", sReset.combined, true);
equal("reset restores opaque state", sReset.transparent, false);

done("three-pyramids");
