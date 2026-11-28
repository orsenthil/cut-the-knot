#!/usr/bin/env node
"use strict";

/*
 * Logic test for possible-impossible/possible-impossible-core.js.
 *
 *   node porting/check-possible-impossible.mjs
 *
 * What is covered:
 *  1. the applet's five CreatePiece rectangles, their rotX transforms, unit
 *     tile corners and parity, transcribed a second time from the bytecode and
 *     compared over every tile plus 2,000 random rectangles;
 *  2. the page's claims: five flat patches make one connected sheet (not three
 *     real rings), there are 576 alternating unit tiles, the two arms turn by
 *     exactly +90 and -90 degrees, and the view can be orbited and zoomed;
 *  3. the projection against an independent matrix multiplication over 5,000
 *     random positions, the dials over every integer angle, and all controls.
 *
 * The live cut-the-knot page now embeds a GeoGebra model instead of this Java
 * applet. An archived 2009 capture does embed code="PossibleImpossible"; the
 * rules and the "Do It Yourself" text above are from those pages.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("possible-impossible/possible-impossible-core.js", "PossibleImpossibleCore");

const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-8) =>
  near(p.x, q.x, tol) && near(p.y, q.y, tol) && near(p.z, q.z, tol);
const sameQuads = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TOL = 1e-7;

/* -------------------------- a second, literal transcription of the bytecode */

/** FlatPiece.createCoords(int,int,ArrayList) — the four Point3f in order. */
function javaTileCorners(i, j) {
  return [
    { x: i, y: 0, z: j + 1 },
    { x: i + 1, y: 0, z: j + 1 },
    { x: i + 1, y: 0, z: j },
    { x: i, y: 0, z: j },
  ];
}

/** Java's (i + j) % 2 != 0 test, with irem's sign for negative indices. */
function javaIsBlue(i, j) {
  const k = i + j;
  const rem = k - 2 * Math.trunc(k / 2);
  return rem === 0;
}

/** FlatPiece.CreatePiece(int,int,int,int) — j outer, i inner, two QuadArrays. */
function javaCreatePiece(x0, x1, y0, y1) {
  const blue = [], green = [];
  for (let j = y0; j < y1; j++) {
    for (let i = x0; i < x1; i++) {
      if (javaIsBlue(i, j)) blue.push(javaTileCorners(i, j));
      else green.push(javaTileCorners(i, j));
    }
  }
  return { blue, green };
}

/** The five literal CreatePiece calls in WrapPieces.createSceneGraph(). */
function javaPieceRects() {
  const n = 24;
  return [
    [-n / 2, 0, -n / 2, 0],
    [-n / 2, -n / 4, 0, n / 2],
    [0, n / 2, -n / 2, 0],
    [n / 4, n / 2, 0, n / 2],
    [-n / 4, n / 4, 0, n / 2],
  ];
}

/* A projection written with matrices rather than the core's inline formulas. */
const mat = (rows) => rows;
const mmul = (A, B) => mat(A.map((row, i) => B[0].map((_, j) =>
  row.reduce((sum, v, k) => sum + v * B[k][j], 0))));
const mv = (A, v) => A.map((row) => row.reduce((sum, x, k) => sum + x * v[k], 0));
function rotXmatrix(a) { return [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]]; }
function rotYmatrix(a) { return [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]]; }
function rotZmatrix(a) { return [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]]; }
function matrixProject(p, s) {
  const M = mmul(mmul(mmul(rotZmatrix(C.ROLL), [[1, 0, 0], [0, -1, 0], [0, 0, 1]]),
    rotXmatrix((s.pitch * Math.PI) / 180)), rotYmatrix((s.yaw * Math.PI) / 180));
  const q = mv(M, [p.x, p.y, p.z]);
  return { x: C.CENTRE.x + q[0] * C.PIXELS * s.zoom, y: C.CENTRE.y + q[1] * C.PIXELS * s.zoom, depth: q[2] };
}

/* ------------------------------------------------------- 1. the rules/start */

{
  equal("the opening view is Off, unturned and unzoomed",
    (({ yaw, pitch, zoom, transparent }) => ({ yaw, pitch, zoom, transparent }))(C.start()),
    { yaw: -35, pitch: 20, zoom: 1, transparent: false });
  check("the opening view has not been explored yet", C.result(C.start()) === null);
  equal("the option ranges are the applet's orbit and zoom limits",
    C.RANGES, { yaw: { min: -180, max: 180 }, pitch: { min: -80, max: 80 }, zoom: { min: 0.6, max: 1.5 } });
  equal("the applet's background, colour channels and blend alpha",
    [C.BLUE, C.GREEN, C.BACKGROUND, C.ALPHA, C.BLEND],
    [{ r: 0, g: 0.1, b: 0.6 }, { r: 0, g: 0.6, b: 0.1 }, { r: 1, g: 1, b: 0.92 }, 0.5, 1]);
  check("Nsize, half, quarter and the scene scale are 24, 12, 6 and 0.4",
    C.N_SIZE === 24 && C.HALF === 12 && C.QUARTER === 6 && C.SCENE_SCALE === 0.4);
  equal("all seven controls are offered", C.legalMoves().map((m) =>
    m.type + (m.name ? ":" + m.name : "") + (m.delta ? ":" + m.delta : "") + (m.on !== undefined ? ":" + m.on : "")),
    ["dial:Turn", "dial:Tilt", "zoom:1", "zoom:-1", "transparent:true", "transparent:false", "reset"]);
}

/* ------------------- 2. five patches, the checkerboard and the page's claims */

{
  const rects = javaPieceRects();
  check("the five piece rectangles match CreatePiece's five calls",
    C.PIECE_SPECS.every((spec, i) => JSON.stringify(spec.rect) === JSON.stringify(rects[i])));
  equal("the two arms turn by -90, +90, and the middle strip is flat",
    C.PIECE_SPECS.map((s) => Math.round((s.rotX * 180) / Math.PI)), [-90, -90, 90, 90, 0]);
  equal("the page's three apparent loops group the five patches",
    C.GROUPS.map((g) => g.pieces), [[0, 1], [2, 3], [4]]);

  let parityOk = true;
  for (let i = -30; i <= 30; i++) {
    for (let j = -30; j <= 30; j++) {
      if ((C.tileColor(i, j) === "blue") !== javaIsBlue(i, j)) parityOk = false;
    }
  }
  check("checkerboard parity matches Java's irem over the whole grid", parityOk);

  let cornersOk = true;
  const counts = [];
  for (const rect of rects) {
    const got = C.pieceTiles(...rect);
    const want = javaCreatePiece(...rect);
    if (!sameQuads(got.blue, want.blue) || !sameQuads(got.green, want.green)) cornersOk = false;
    counts.push([got.blue.length, got.green.length]);
  }
  check("pieceTiles is identical to a second transcription on every tile", cornersOk);
  equal("each patch has equal numbers of the two colours",
    counts, [[72, 72], [36, 36], [72, 72], [36, 36], [72, 72]]);
  check("the whole construction has 576 unit tiles, 288 of each colour",
    C.sceneTiles().length === 576 &&
    C.sceneTiles().filter((t) => t.color === "blue").length === 288);

  const next = rng(91317);
  let randomOk = true;
  for (let k = 0; k < 2000; k++) {
    const x0 = Math.floor(next() * 41) - 20, y0 = Math.floor(next() * 41) - 20;
    const x1 = x0 + 1 + Math.floor(next() * 12), y1 = y0 + 1 + Math.floor(next() * 12);
    const got = C.pieceTiles(x0, x1, y0, y1);
    const want = javaCreatePiece(x0, x1, y0, y1);
    if (!sameQuads(got.blue, want.blue) || !sameQuads(got.green, want.green)) randomOk = false;
  }
  check("random rectangles, including negative starts, match the bytecode", randomOk);

  let creaseOk = true;
  for (const p of [{ x: 1, y: 0, z: 1 }, { x: -2, y: 0, z: 5 }, { x: 0, y: 0, z: 0 }]) {
    const left = C.rotateX(p, -Math.PI / 2), right = C.rotateX(p, Math.PI / 2);
    if (!nearPoint(left, { x: p.x, y: p.z, z: -p.y }, TOL) ||
        !nearPoint(right, { x: p.x, y: -p.z, z: p.y }, TOL)) creaseOk = false;
    if (!nearPoint(C.rotateX(C.rotateX(p, Math.PI / 2), -Math.PI / 2), p, TOL)) creaseOk = false;
  }
  check("90-degree turns about the crease are exact inverses", creaseOk);
}

/* --------------------------- 3. one sheet, not three real interlocking rings */

{
  const tiles = C.sceneTiles();
  const key = (p) => [p.x, p.y, p.z].map((v) => Math.round(v / 0.4)).join(",");
  const seen = new Set();
  let distinct = true;
  const edges = C.PIECE_SPECS.map(() => new Set());
  for (const tile of tiles) {
    for (const p of tile.corners) {
      const plane = Math.abs(p.x) < TOL ? "x" : Math.abs(p.y) < TOL ? "y" : "z";
      if (plane === "x" && Math.abs(p.y) < TOL && Math.abs(p.z) < TOL) distinct = true;
    }
    const face = tile.corners.map(key).sort().join("|");
    if (seen.has(face)) distinct = false;
    seen.add(face);
    for (let i = 0; i < 4; i++) {
      const a = key(tile.corners[i]), b = key(tile.corners[(i + 1) % 4]);
      edges[tile.piece].add(a < b ? a + "/" + b : b + "/" + a);
    }
  }
  check("no two tiles cover the same unit square", distinct && seen.size === 576);

  const shared = (a, b) => [...edges[a]].some((e) => edges[b].has(e));
  const expected = [[0, 1], [0, 4], [2, 3], [2, 4]];
  const actual = [];
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) if (shared(a, b)) actual.push([a, b]);
  equal("the five patches meet along whole edges exactly where the paper does",
    actual, expected);
  check("the contact graph joins both arms through the middle strip",
    actual.length === 4 && actual.some(([a, b]) => a === 0 && b === 4) &&
    actual.some(([a, b]) => a === 2 && b === 4));

  const inThreePlanes = tiles.every((t) => t.corners.every((p) =>
    [p.x, p.y, p.z].filter((v) => Math.abs(v) > TOL).length <= 2));
  check("every tile lies in one of the three coordinate planes", inThreePlanes);
}

/* ------------------------------ 4. the view, dials and controls (the claims) */

{
  const next = rng(20261128);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  let projectionOk = true;
  for (let k = 0; k < 5000; k++) {
    const s = { yaw: rnd(-180, 180), pitch: rnd(-80, 80), zoom: rnd(0.6, 2) };
    const p = { x: rnd(-6, 6), y: rnd(-6, 6), z: rnd(-6, 6) };
    const a = C.project(p, s), b = matrixProject(p, s);
    if (!near(a.x, b.x, 1e-7) || !near(a.y, b.y, 1e-7) || !near(a.depth, b.depth, 1e-7)) projectionOk = false;
  }
  check("projection equals an independent matrix product over 5,000 views", projectionOk);

  let centreOk = true;
  for (let yaw = -180; yaw <= 180; yaw += 15) {
    for (let pitch = -80; pitch <= 80; pitch += 20) {
      const p = C.project({ x: 0, y: 0, z: 0 }, { yaw, pitch, zoom: 1 });
      if (!near(p.x, C.CENTRE.x, 1e-7) || !near(p.y, C.CENTRE.y, 1e-7)) centreOk = false;
    }
  }
  check("the centre of the paper stays at the centre for every orbit", centreOk);

  const box = (zoom) => {
    const pts = C.tilesOnScreen({ yaw: -35, pitch: 20, zoom }).flatMap((t) => t.points);
    return {
      w: Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)),
      h: Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)),
      minY: Math.min(...pts.map((p) => p.y)),
    };
  };
  const boxes = [0.6, 1, 1.3, 1.5].map(box);
  check("the mouse wheel's zoom grows the picture strictly and stays above the dials",
    boxes.every((b, i) => i === 0 || b.w > boxes[i - 1].w) &&
    boxes[3].w <= 420 && boxes[3].minY >= 0 && boxes[3].minY + boxes[3].h <= 326);

  let dialOk = true;
  for (const name of ["Turn", "Tilt"]) {
    const key = C.DIALS[name].key;
    for (let angle = C.RANGES[key].min; angle <= C.RANGES[key].max; angle++) {
      const state = C.start({ [key]: angle, other: 1 });
      const point = C.dialPoint(name, state);
      if (C.angleFromDial(name, point) !== angle || !near(point.y, C.DIALS[name].y)) dialOk = false;
    }
  }
  check("both dials round-trip through their handle points at every angle", dialOk);

  let moveOk = true;
  let s = C.start();
  if (C.result(s) !== null) moveOk = false;
  s = C.move(s, { type: "dial", name: "Turn", point: { x: 390, y: 330 } });
  if (s.yaw !== 180 || C.result(s) !== "done" || s.moves !== 1) moveOk = false;
  s = C.move(s, { type: "transparent", on: true });
  if (!s.transparent || !s.seenTransparent || s.moves !== 2) moveOk = false;
  s = C.move(s, { type: "zoom", delta: 1 });
  if (s.zoom <= 1 || s.zoom > 1.5) moveOk = false;
  for (let i = 0; i < 12; i++) s = C.move(s, { type: "zoom", delta: 1 });
  if (s.zoom !== 1.5) moveOk = false;
  for (let i = 0; i < 24; i++) s = C.move(s, { type: "zoom", delta: -1 });
  if (s.zoom !== 0.6) moveOk = false;
  s = C.move(s, { type: "reset" });
  if (JSON.stringify(s) !== JSON.stringify(C.start())) moveOk = false;
  check("drag, transparency, zoom limits and Reset follow the controls", moveOk);

  check("unknown or malformed moves are refused without changing the view",
    C.move(C.start(), { type: "jump" }) === null &&
    C.move(C.start(), { type: "dial", name: "Turn", point: { x: NaN, y: 330 } }) === null &&
    C.move(C.start(), { type: "zoom", delta: 7 }) === null &&
    C.move(C.start(), null) === null &&
    C.move(C.start(), { type: "transparent", on: "yes" }) === null);

  check("a change of angle, tilt, zoom or the radio ends the exploration",
    [C.move(C.start(), { type: "dial", name: "Tilt", point: { x: 210, y: 362 } }),
      C.move(C.start(), { type: "zoom", delta: -1 }),
      C.move(C.start(), { type: "transparent", on: true })]
      .every((s) => C.result(s) === "done"));

  const opaque = C.start(), see = C.move(opaque, { type: "transparent", on: true });
  check("Off is the opening radio setting and On turns on 0.5 blending",
    opaque.transparent === false && C.ALPHA === 0.5 && C.BLEND === 1 && see.transparent === true);

  check("the projected quads are sorted from far to near and keep all 576 tiles",
    (() => {
      const tiles = C.tilesOnScreen(C.start());
      return tiles.length === 576 && tiles.every((t, i) =>
        i === 0 || tiles[i - 1].depth <= t.depth);
    })());
}

done("possible-impossible");
