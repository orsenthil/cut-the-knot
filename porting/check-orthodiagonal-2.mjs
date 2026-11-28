#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthodiagonal-2/orthodiagonal-2-core.js.
 *
 *   node porting/check-orthodiagonal-2.mjs
 *
 * 1. A second transcription of the applet's own bytecode (Rotate,
 *    FormSquareFromDiagonal, Compute and init) is compared with the core over
 *    the start sizes and over ~3,000 configurations, including a whole grid
 *    of positions for Mc.
 * 2. Every claim on the cut-the-knot page is checked on each configuration:
 *    the diagonals are perpendicular and equal, the two red squares and the
 *    two blue squares have equal total area, and the two original squares
 *    have half that area. The Pythagorean special case (Mc at the crossing)
 *    is checked both with Mc between P and Q and beyond the segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthodiagonal-2/orthodiagonal-2-core.js", "Orthodiagonal2Core");
const HALF_PI = 1.5707963267948966;
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const sq = (v) => v * v;

/* ----- a second, independent transcription of the applet's bytecode ------- */

/* GeoSDoub.Rotate(center, point, angle, dir), written from the javap listing. */
function appletRotate(center, point, dir) {
  const cosA = Math.cos(HALF_PI);
  const sinA = Math.sin(HALF_PI);
  const ux = point.x - center.x;
  const uy = point.y - center.y;
  return {
    x: center.x + cosA * ux - dir * sinA * uy,
    y: center.y + dir * sinA * ux + cosA * uy,
  };
}

/* GeoSDoub.Intersect, solved as two parametric lines (same |determinant| < 1). */
function appletIntersect(p, q, r, s) {
  const rx = q.x - p.x, ry = q.y - p.y;
  const sx = s.x - r.x, sy = s.y - r.y;
  const determinant = rx * sy - ry * sx;
  if (Math.abs(determinant) < 1) return { x: NaN, y: NaN };
  const t = ((r.x - p.x) * sy - (r.y - p.y) * sx) / determinant;
  return { x: p.x + rx * t, y: p.y + ry * t };
}

/* Orthodiagonal2Canvas.FormSquareFromDiagonal, assigning into Java-like fields. */
function appletSquare(d1, d2, out1, out2) {
  const o = { x: (d1.x + d2.x) / 2, y: (d1.y + d2.y) / 2 };
  const u = appletRotate(o, d2, 1);
  const v = appletRotate(o, d1, 1);
  out1.x = u.x; out1.y = u.y;
  out2.x = v.x; out2.y = v.y;
}

/* Orthodiagonal2Canvas.Compute, with the applet's field names. */
function appletCompute(P, M, Q) {
  const A = { x: 0, y: 0 }, B = { x: 0, y: 0 };
  const C2 = { x: 0, y: 0 }, C1 = { x: 0, y: 0 };
  appletSquare(P, M, A, B);
  appletSquare(Q, M, C2, C1);
  const X = appletIntersect(A, C2, B, C1);
  const GotIt = Math.sqrt(sq(X.x - M.x) + sq(X.y - M.y)) < 2;
  return { A, B, C1, C2, X, GotIt };
}

/* Orthodiagonal2Canvas.init: integer division before the double conversion. */
function appletStart(w, h) {
  const cx = w / 2, cy = h / 2;
  return {
    P: { x: Math.floor(w / 3), y: Math.floor(h / 2) + 20 },
    M: { x: cx, y: cy + 20 },
    Q: { x: Math.floor((3 * w) / 4), y: Math.floor(h / 2) - 30 },
    showNames: false,
  };
}

const pt = (x, y) => ({ x, y });
const stateOf = (P, M, Q) => ({ P, M, Q, showNames: false });

function compareConfig(label, P, M, Q, worst) {
  const mine = C.config(stateOf(P, M, Q));
  const theirs = appletCompute(P, M, Q);
  for (const name of ["A", "B", "C1", "C2"]) {
    worst.config = Math.max(worst.config,
      Math.abs(mine[name].x - theirs[name].x), Math.abs(mine[name].y - theirs[name].y));
  }
  for (const axis of ["x", "y"]) {
    worst.cross = Math.max(worst.cross, Math.abs(mine.crossing[axis] - theirs.X[axis]));
  }
  check(label + ": GotIt matches the bytecode", mine.gotIt === theirs.GotIt,
    `got ${mine.gotIt}, applet ${theirs.GotIt}`);

  const a = C.areas(stateOf(P, M, Q));
  const scale = Math.max(1, sq(P.x - Q.x) + sq(P.y - Q.y));
  // The page's four claims, for every position of the three handles.
  worst.orthogonal = Math.max(worst.orthogonal, Math.abs(a.diagonalDot) / scale);
  worst.equals = Math.max(worst.equals,
    Math.abs(a.diagonalLengths[0] - a.diagonalLengths[1]) / scale);
  worst.areas = Math.max(worst.areas, Math.abs(a.red - a.blue) / scale);
  worst.half = Math.max(worst.half, Math.abs(a.original - a.blue / 2) / scale);
}

/* ----------------------------------- 1. the start position and the controls */

equal("start at the live applet's 500x500 size", C.start(), appletStart(500, 500));
let startOk = true;
for (const w of [250, 333, 400, 401, 500, 640, 999]) {
  for (const h of [200, 251, 399, 500, 701]) {
    if (JSON.stringify(C.start(w, h)) !== JSON.stringify(appletStart(w, h))) startOk = false;
  }
}
check("init() matches the bytecode for 35 canvas sizes", startOk);

const s0 = C.start();
check("show names starts unchecked, as in the applet", s0.showNames === false);
check("withShowNames toggles the checkbox state", C.withShowNames(s0, true).showNames === true);
const moved = C.withPoint(s0, "M", pt(200, 200));
check("withPoint moves only the named point",
  moved.M.x === 200 && moved.M.y === 200 && moved.P.x === s0.P.x && moved.Q.y === s0.Q.y);
check("withPoint does not mutate the old position",
  s0.M.x === 250 && s0.M.y === 270);

/* ---------------------- 2. the helpers against a second transcription ----- */

const rand = rng(20261128);
let rotErr = 0, intersects = 0, intErr = 0, nanOk = true;
for (let i = 0; i < 400; i++) {
  const c = pt(rand() * 500 - 250, rand() * 500 - 250);
  const p = pt(rand() * 500 - 250, rand() * 500 - 250);
  const dir = i % 2 ? 1 : -1;
  const a = C.rotate(c, p, dir), b = appletRotate(c, p, dir);
  rotErr = Math.max(rotErr, Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const q = pt(rand() * 500 - 250, rand() * 500 - 250);
  const r = pt(rand() * 500 - 250, rand() * 500 - 250);
  const x = C.intersect(c, p, q, r), y = appletIntersect(c, p, q, r);
  if (Number.isNaN(y.x)) {
    if (!Number.isNaN(x.x) || !Number.isNaN(x.y)) nanOk = false;
  } else {
    intersects++;
    intErr = Math.max(intErr, Math.abs(x.x - y.x), Math.abs(x.y - y.y));
  }
}
check("Rotate matches GeoSDoub.Rotate on 400 random points", rotErr < 1e-10, `error ${rotErr}`);
check("Intersect matches GeoSDoub.Intersect on finite cases", intErr < 1e-6, `error ${intErr}`);
check("near-parallel lines return NaN in both transcriptions", nanOk && intersects > 20);

let sideOk = true;
for (let i = 0; i < 100; i++) {
  const u = pt(rand() * 400, rand() * 400), v = pt(rand() * 400, rand() * 400);
  const verts = C.squareOnSide(u, v).vertices;
  if (verts.length !== 4) sideOk = false;
  const side2 = C.sqDist(u, v);
  for (let k = 0; k < 4; k++) {
    if (!close(C.sqDist(verts[k], verts[(k + 1) % 4]), side2, 1e-6)) sideOk = false;
  }
  if (!close(C.sqDist(verts[0], verts[2]), 2 * side2, 1e-6)) sideOk = false;
}
check("squareOnSide builds a square on 100 random sides", sideOk);

/* ------------------- 3. every claim, over thousands of configurations ----- */

const worst = { config: 0, cross: 0, orthogonal: 0, equals: 0, areas: 0, half: 0 };
let tested = 0;
for (let i = 0; i < 1500; i++) {
  compareConfig("random " + i,
    pt(rand() * 500, rand() * 500), pt(rand() * 500, rand() * 500),
    pt(rand() * 500, rand() * 500), worst);
  tested++;
}
check(`config matches the applet on ${tested} random positions`, worst.config < 1e-9,
  `max coordinate error ${worst.config}`);
check("diagonal crossing matches the applet", worst.cross < 1e-6,
  `max error ${worst.cross}`);

// A full grid of Mc with the other two handles fixed: every reachable
// configuration of the third handle on the applet's 500x500 canvas.
for (let x = 40; x <= 460; x += 7) {
  for (let y = 40; y <= 460; y += 7) {
    compareConfig("grid", pt(120, 380), pt(x, y), pt(390, 150), worst);
    tested++;
  }
}
check(`config matches the applet on the Mc grid (${tested} positions total)`,
  worst.config < 1e-9, `max coordinate error ${worst.config}`);
check("AC2 is perpendicular to BC1 everywhere", worst.orthogonal < 1e-11,
  `max relative dot product ${worst.orthogonal}`);
check("AC2 and BC1 are equally long everywhere", worst.equals < 1e-9,
  `max relative difference ${worst.equals}`);
check("red squares and blue squares have the same total area everywhere",
  worst.areas < 1e-9, `max relative difference ${worst.areas}`);
check("the original squares have half the common area everywhere",
  worst.half < 1e-9, `max relative difference ${worst.half}`);

/* ---------------------- 4. the special Pythagorean configuration ---------- */

const special = stateOf(pt(100, 400), pt(250, 250), pt(400, 100));
const sp = C.config(special), sa = C.areas(special);
check("Mc at the midpoint of PQ is the crossing of the diagonals", sp.gotIt);
const redSides = [C.sqDist(sp.B, sp.C2), C.sqDist(sp.C1, sp.A)];
check("in the special case the two red squares are equal", close(redSides[0], redSides[1], 1e-8),
  `${redSides[0]} vs ${redSides[1]}`);
check("in the special case one red square equals the two original squares",
  close(redSides[0], sa.original, 1e-8), `${redSides[0]} vs ${sa.original}`);
check("in the special case red total equals blue total", close(sa.red, sa.blue, 1e-8));

// Collinear but outside the segment PQ: the same area identity still holds.
const beyond = stateOf(pt(100, 400), pt(10, 490), pt(400, 100));
const bp = C.config(beyond), ba = C.areas(beyond);
check("Mc on the line PQ but outside the segment also trips GotIt", bp.gotIt);
check("the red squares are equal when Mc is collinear outside PQ",
  close(C.sqDist(bp.B, bp.C2), C.sqDist(bp.C1, bp.A), 1e-7));
check("the half-area claim still holds beyond the segment",
  close(ba.original, ba.red / 2, 1e-7));

const ordinary = C.config(stateOf(pt(166, 270), pt(250, 270), pt(375, 220)));
check("the applet's opening position is not the special case", !ordinary.gotIt);
const ordinaryAreas = C.areas(stateOf(pt(166, 270), pt(250, 270), pt(375, 220)));
check("outside the special case the two red squares differ",
  Math.abs(C.sqDist(ordinary.B, ordinary.C2) - C.sqDist(ordinary.C1, ordinary.A)) > 1);
check("outside the special case the area identity still holds",
  close(ordinaryAreas.red, ordinaryAreas.blue, 1e-7));

// A collapsed square (P = Mc) is a harmless quirk of the applet: both
// diagonals then pass through Mc, so its own test still sets GotIt.
const degenerateP = pt(200, 200), degenerateM = pt(200, 200), degenerateQ = pt(400, 100);
const degenerate = C.config(stateOf(degenerateP, degenerateM, degenerateQ));
check("a collapsed square matches the applet's GotIt test",
  degenerate.gotIt === appletCompute(degenerateP, degenerateM, degenerateQ).GotIt);

done("orthodiagonal-2");
