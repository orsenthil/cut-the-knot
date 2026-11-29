#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-lattice/pyth-lattice-core.js.
 *
 *   node porting/check-pyth-lattice.mjs
 *
 * What is checked:
 *  1. the applet's two checkboxes, triangle construction, Select / UpdateRef /
 *     GetA / GetB and the new Reset button;
 *  2. second, literal transcriptions of CreateStraightImage, MoveableLattice.Draw
 *     and the triangle methods, compared over the whole leg range and over
 *     random panned positions;
 *  3. each claim on the cut-the-knot page: c² = a² + b², the common c-length
 *     lattice vectors, the two equal-area cells, the tiling, the line spacing
 *     and the invariance under those translations — including the applet's
 *     integer-division quirk that makes the tilted grid only nearly c-spaced;
 *  4. the zero/short-leg edges, illegal moves and the end of an exploration.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-lattice/pyth-lattice-core.js", "PythLatticeCore");
const W = C.WIDTH, H = C.HEIGHT;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet opens with legs 50 and 90", [s.a, s.b], [50, 90]);
  equal("the opening mode is Triangle", s.mode, "triangle");
  check("the opening right angle is axis parallel",
    s.triangle[0].y === s.triangle[1].y && s.triangle[1].x === s.triangle[2].x);
  equal("the opening triangle is centred on the canvas", s.triangle,
    [{ x: 225, y: 245 }, { x: 275, y: 245 }, { x: 275, y: 155 }]);
  check("nothing has been explored at the start", C.result(s) === null);
  equal("the two applet checkboxes are the two modes", C.MODES, ["triangle", "demo"]);
  equal("legal moves are two modes, three corners, a pan and Reset",
    C.legalMoves(s).length, 7);
  equal("the opening offset is zero", s.offset, { x: 0, y: 0 });
}

/* --------------- 2. a second transcription of the applet's own methods ---- */

// RightTriangle(PythLatticeCanvas, a, b)
function appletTriangle(a, b) {
  const div = (n, d) => Math.trunc(n / d);
  return [
    { x: div(W - a, 2), y: div(H + b, 2) },
    { x: div(W + a, 2), y: div(H + b, 2) },
    { x: div(W + a, 2), y: div(H - b, 2) },
  ];
}
// Moving's accumulated delta applied through RightTriangle.UpdateRef
function appletUpdateRef(T, index, dx, dy) {
  const P = T.map((p) => ({ ...p }));
  if (index === 0) {
    P[0].x += dx; P[0].y += dy; P[1].y += dy;
  } else if (index === 1) {
    for (const p of P) { p.x += dx; p.y += dy; }
  } else {
    P[2].x += dx; P[2].y += dy; P[1].x += dx;
  }
  return P;
}
function appletLegs(T) {
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  return { a: Math.round(d(T[0], T[1])), b: Math.round(d(T[2], T[1])) };
}
function appletSelect(T, x, y) {
  const d = (p) => Math.hypot(p.x - x, p.y - y);
  let best = d(T[0]), index = 0;
  for (let i = 1; i < 3; i++) if (d(T[i]) < best) { best = d(T[i]); index = i; }
  return index;
}

{
  let badTri = 0, badSelect = 0, badUpdate = 0, badLegs = 0, badDrag = 0;
  for (let k = 0; k < 1500; k++) {
    const a = 1 + Math.floor(next() * 320), b = 1 + Math.floor(next() * 320);
    const T = appletTriangle(a, b);
    if (!same(T, C.triangleFromLegs(a, b))) badTri++;
    for (let i = 0; i < 3; i++) {
      const target = { x: T[i].x + Math.floor(rnd(-3, 4)), y: T[i].y + Math.floor(rnd(-3, 4)) };
      if (appletSelect(T, target.x, target.y) !== C.selectVertex(T, target.x, target.y)) badSelect++;
    }
    const index = Math.floor(next() * 3);
    const dx = Math.floor(rnd(-40, 41)), dy = Math.floor(rnd(-40, 41));
    if (!same(appletUpdateRef(T, index, dx, dy), C.updateTriangle(T, index, dx, dy))) badUpdate++;
    if (!same(appletLegs(T), C.legsFromTriangle(T))) badLegs++;
    const target = { x: Math.round(rnd(0, W)), y: Math.round(rnd(0, H)) };
    const P = appletUpdateRef(T, index,
      Math.round(target.x - T[index].x), Math.round(target.y - T[index].y));
    const legs = appletLegs(P);
    if (legs.a < 1 || legs.b < 1) continue;  // the port refuses a zero leg
    if (!same(P, C.dragVertex(T, index, target))) badDrag++;
  }
  check("the triangle constructor matches the bytecode for 1500 leg pairs", badTri === 0, `${badTri} misses`);
  check("Select picks the same nearest corner, including ties", badSelect === 0, `${badSelect} misses`);
  check("UpdateRef shifts exactly the bytecode's corners", badUpdate === 0, `${badUpdate} misses`);
  check("GetA and GetB round the same pixel distances", badLegs === 0, `${badLegs} misses`);
  check("a dragged corner applies the applet's integer delta", badDrag === 0, `${badDrag} misses`);
  equal("a tie in Select goes to the lower corner",
    C.selectVertex([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -2, y: 0 }], 1, 0), 0);
}

// CreateStraightImage's loop bound and MoveableLattice.Draw's bound.
function appletSpan(a, b, width, factor) {
  const div = (n, d) => Math.trunc(n / d);
  const s1 = a + div(b * b, a), s2 = b + div(a * a, b);
  let n = Math.round((factor * width) / s1) + 1;
  const n2 = Math.round((factor * width) / s2) + 1;
  if (n < n2) n = n2;
  return n;
}
function appletStraight(a, b, origin, width) {
  const o = origin || { x: 0, y: 0 };
  const w = width === undefined ? W : width;
  const N = appletSpan(a, b, w, 2), tiles = [];
  for (let i = -N; i < N; i++) {
    for (let j = -N; j < N; j++) {
      const x = o.x + i * a + j * b, y = o.y + j * a - i * b;
      tiles.push({ i, j, x, y,
        aSquare: { x, y, w: a, h: a },
        bSquare: { x: x + a, y: y + a - b, w: b, h: b } });
    }
  }
  return { N, origin: { ...o }, tiles };
}
function appletSkewed(a, b, origin, width, height) {
  const o = origin || { x: 0, y: 0 };
  const s1 = a + Math.trunc(b * b / a), s2 = b + Math.trunc(a * a / b);
  const n1 = Math.round(width / s1) + 1, n2 = Math.round(width / s2) + 1;
  const N = Math.max(n1, n2), limit = 3 * N, lines = [];
  const ix = (v) => Math.trunc(v);
  for (let k = -limit; k <= limit; k++) {
    lines.push({ family: "hypotenuse", k,
      x1: ix(o.x - Math.trunc(b * o.y / a) + k * s1), y1: 0,
      x2: ix(o.x + Math.trunc(b * (height - o.y) / a) + k * s1), y2: height });
  }
  for (let k = -limit; k <= limit; k++) {
    lines.push({ family: "perpendicular", k,
      x1: ix(o.x + Math.trunc(a * o.y / b) + k * s2), y1: 0,
      x2: ix(o.x + Math.trunc(a * (o.y - height) / b) + k * s2), y2: height });
  }
  const hx = o.x + Math.trunc(N / 2) * a + Math.trunc(n2 / 2) * b;
  const hy = o.y + Math.trunc(n2 / 2) * a - Math.trunc(N / 2) * b;
  const square = [{ x: hx, y: hy }, { x: hx + b, y: hy + a },
    { x: hx + b - a, y: hy + a + b }, { x: hx - a, y: hy + b }];
  return { N, origin: { ...o }, lines, square };
}

{
  let badSpan = 0;
  for (let a = 1; a <= 300; a++) {
    for (let b = 1; b <= 300; b++) {
      for (const f of [1, 2]) {
        if (C.latticeSpan(a, b, W, f) !== appletSpan(a, b, W, f)) badSpan++;
      }
    }
  }
  check("both lattice bounds match the bytecode for all 180,000 leg pairs up to 300",
    badSpan === 0, `${badSpan} misses`);

  let badStraight = 0;
  for (let a = 20; a <= 45; a++) {
    for (let b = 20; b <= 45; b++) {
      if (!same(C.straightTiles(a, b), appletStraight(a, b))) badStraight++;
    }
  }
  check("every straight cell matches a second bytecode transcription for a,b in 20..45",
    badStraight === 0, `${badStraight} misses`);

  let badRandomStraight = 0;
  for (let k = 0; k < 350; k++) {
    const a = 15 + Math.floor(next() * 65), b = 15 + Math.floor(next() * 65);
    const o = { x: Math.floor(rnd(-120, 120)), y: Math.floor(rnd(-120, 120)) };
    if (!same(C.straightTiles(a, b, o), appletStraight(a, b, o, W))) badRandomStraight++;
  }
  check("350 random panned straight grids match the transcription", badRandomStraight === 0,
    `${badRandomStraight} misses`);

  let badVisible = 0, smallLeg = 0;
  for (let a = 15; a <= 60; a++) {
    for (let b = 15; b <= 60; b++) {
      const shown = C.straightVisibleTiles(a, b).tiles;
      const inView = C.straightTiles(a, b).tiles.filter((t) => {
        const hit = (r) => r.x < W + 20 && r.x + r.w > -20 && r.y < H + 20 && r.y + r.h > -20;
        return hit(t.aSquare) || hit(t.bSquare);
      });
      if (inView.length > 0 && shown.length < inView.length) badVisible++;
    }
  }
  {
    const shown = C.straightVisibleTiles(1, 1).tiles;
    if (shown.length * 2 < C.straightTiles(1, 1).tiles.length) smallLeg++;
  }
  check("clipped drawing keeps every on-screen cell and skips millions off-screen",
    badVisible === 0 && smallLeg === 1, `${badVisible} misses`);

  let badSkewed = 0;
  for (let a = 10; a <= 60; a++) {
    for (let b = 10; b <= 60; b++) {
      if (!same(C.skewedGrid(a, b), appletSkewed(a, b, { x: 0, y: 0 }, W, H))) badSkewed++;
    }
  }
  check("every overlay line and highlight matches the bytecode for a,b in 10..60",
    badSkewed === 0, `${badSkewed} misses`);

  let badRandomSkewed = 0;
  for (let k = 0; k < 500; k++) {
    const a = 1 + Math.floor(next() * 140), b = 1 + Math.floor(next() * 140);
    const o = { x: Math.floor(rnd(-100, 100)), y: Math.floor(rnd(-100, 100)) };
    if (!same(C.skewedGrid(a, b, o), appletSkewed(a, b, o, W, H))) badRandomSkewed++;
  }
  check("500 random panned overlays match the transcription", badRandomSkewed === 0,
    `${badRandomSkewed} misses`);
}

/* --------------------------------- 3. every claim on the applet's page ---- */

{
  let badPyth = 0, badLength = 0, badRight = 0, badAreas = 0, badCell = 0;
  for (let a = 1; a <= 300; a++) {
    for (let b = 1; b <= 300; b++) {
      const q = C.claims({ a, b });
      if (q.c2 !== q.a2 + q.b2) badPyth++;
      if (q.u2 !== q.c2 || q.v2 !== q.c2) badLength++;
      if (q.uv !== 0) badRight++;
      if (q.straightArea !== q.c2 || !near(q.skewedArea, q.c2)) badAreas++;
      if (q.cellArea !== q.c2) badCell++;
    }
  }
  check("c² = a² + b² for all 90,000 leg pairs up to 300", badPyth === 0);
  check("the two translation vectors are each exactly one c long", badLength === 0);
  check("those vectors are perpendicular, as the page says", badRight === 0);
  check("one straight cell and one tilted cell both have area c²", badAreas === 0);
  check("the common lattice cell has area a² + b² = c²", badCell === 0);

  // The straight grid really tiles: sample a fundamental parallelogram and
  // count how many of its a- and b-squares cover each interior point.
  function covered(tiles, x, y) {
    let n = 0;
    for (const t of tiles) {
      const ra = t.aSquare, rb = t.bSquare;
      if (x > ra.x && x < ra.x + ra.w && y > ra.y && y < ra.y + ra.h) n++;
      if (x > rb.x && x < rb.x + rb.w && y > rb.y && y < rb.y + rb.h) n++;
    }
    return n;
  }
  let badCover = 0, tested = 0;
  for (const [a, b] of [[50, 90], [3, 4], [9, 3], [7, 13], [40, 9]]) {
    const { u, v } = C.claims({ a, b });
    const tiles = C.straightTiles(a, b).tiles;
    for (let i = 0; i <= 12; i++) {
      for (let j = 0; j <= 12; j++) {
        const x = ((i + 0.37) / 13) * u.x + ((j + 0.41) / 13) * v.x;
        const y = ((i + 0.37) / 13) * u.y + ((j + 0.41) / 13) * v.y;
        tested++;
        if (covered(tiles, x, y) !== 1) badCover++;
      }
    }
  }
  check("the a- and b-squares tile the plane exactly (845 interior samples)",
    badCover === 0, `${badCover} of ${tested} points were not covered exactly once`);

  // The page says both grids are invariant under translation by the c-vector
  // along the hypotenuse. For the drawn lines that is exact: the bytecode's
  // integer division makes a pan by u or v shift the intercept constants by
  // whole multiples of the drawn spacing, even when that spacing is not c.
  function lineSet(a, b, origin) {
    const g = C.skewedGrid(a, b, origin);
    const s1 = a + C.javaDiv(b * b, a), s2 = b + C.javaDiv(a * a, b);
    const mod = (v, s) => ((v % s) + s) % s;
    const cls = (family, step) => g.lines.filter((l) => l.family === family)
      .map((l) => mod(l.x1, step)).sort((p, q) => p - q).join(",");
    return cls("hypotenuse", s1) + ";" + cls("perpendicular", s2);
  }
  let badTranslate = 0, exactPairs = 0, truncatedPairs = 0;
  for (let a = 1; a <= 120; a++) {
    for (let b = 1; b <= 120; b++) {
      const q = C.claims({ a, b });
      const base = lineSet(a, b, { x: 0, y: 0 });
      if (lineSet(a, b, q.u) !== base || lineSet(a, b, q.v) !== base) badTranslate++;
      const tiles = C.straightTiles(a, b).tiles;
      const sig = (ts, o) => ts.map((t) => [t.i, t.j, t.x - o.x, t.y - o.y]).join("|");
      if (sig(tiles, { x: 0, y: 0 }) !== sig(C.straightTiles(a, b, q.u).tiles, q.u) ||
          sig(tiles, { x: 0, y: 0 }) !== sig(C.straightTiles(a, b, q.v).tiles, q.v)) badTranslate++;
      if (q.exactStep1 && q.exactStep2) exactPairs++; else truncatedPairs++;
    }
  }
  check("both grids are exactly invariant under the two c-length lattice shifts",
    badTranslate === 0, `${badTranslate} misses in 14,400 leg pairs`);
  check("both the exact and the truncated-spacing cases occur in that range",
    exactPairs > 0 && truncatedPairs > 0 && !C.claims().exactStep2);

  const d = C.claims();
  check("the highlighted tilted square has sides b,a and -a,b, both of length c",
    near(C.distance(C.skewedGrid(50, 90).square[0], C.skewedGrid(50, 90).square[1]), d.c) &&
    near(C.distance(C.skewedGrid(50, 90).square[1], C.skewedGrid(50, 90).square[2]), d.c));
  check("the first overlay family is spaced exactly c apart for the opening legs",
    near(d.spacing1, d.c) && d.exactStep1);
  check("the second family is slightly tighter than c at 50,90, as the bytecode truncates a²/b",
    !d.exactStep2 && d.spacing2 < d.c && d.c - d.spacing2 > 0.5 && d.c - d.spacing2 < 1);
  let badExact = 0;
  for (let a = 1; a <= 100; a++) {
    for (let b = 1; b <= 100; b++) {
      const q = C.claims({ a, b });
      if (q.exactStep1 !== ((b * b) % a === 0)) badExact++;
      if (q.exactStep2 !== ((a * a) % b === 0)) badExact++;
      if (q.exactStep1 && !near(q.spacing1, q.c)) badExact++;
      if (q.exactStep2 && !near(q.spacing2, q.c)) badExact++;
    }
  }
  check("both spacings are exactly c precisely when the integer division is exact",
    badExact === 0, `${badExact} misses`);

  // Sliding the tilted cell over the straight grid gives a continuum of
  // dissections: different cuts, always the same two areas on each side.
  const patterns = new Set();
  for (let k = 0; k < 48; k++) {
    const o = { x: Math.floor(k * 23), y: Math.floor(k * 9.2) };
    const sq = C.skewedGrid(50, 90, o).square;
    const minX = Math.min(...sq.map((p) => p.x)), maxX = Math.max(...sq.map((p) => p.x));
    const minY = Math.min(...sq.map((p) => p.y)), maxY = Math.max(...sq.map((p) => p.y));
    let key = 0;
    for (const t of C.straightTiles(50, 90).tiles) {
      const r = t.aSquare, s = t.bSquare;
      if (r.x < maxX && r.x + r.w > minX && r.y < maxY && r.y + r.h > minY) key++;
      if (s.x < maxX && s.x + s.w > minX && s.y < maxY && s.y + s.h > minY) key += 10000;
    }
    patterns.add(key);
  }
  check("sliding the grid gives many different cuts (a continuum of dissections)",
    patterns.size > 5, `${patterns.size} distinct cuts`);
}

/* ------------------------------ 4. edges, illegal moves, and being done --- */

{
  const s = C.start();
  check("a zero leg would divide by zero in the applet: the port draws nothing",
    C.straightTiles(0, 90).tiles.length === 0 && C.skewedGrid(50, 0).lines.length === 0);
  check("a negative or fractional leg is refused", C.latticeSpan(-1, 3) === 0 &&
    C.latticeSpan(3.5, 3) === 0);
  check("an unknown move is refused", C.move(s, { type: "teleport" }) === null);
  check("an unknown mode is refused", C.move(s, { type: "mode", value: "moving" }) === null);
  check("choosing the mode already shown is refused", C.move(s, { type: "mode", value: "triangle" }) === null);
  check("an unknown corner is refused", C.move(s, { type: "vertex", index: 7, point: { x: 1, y: 1 } }) === null);
  check("a non-finite pan is refused", C.move(s, { type: "pan", point: { x: NaN, y: 0 } }) === null);
  check("collapsing a leg to zero is refused (the applet would divide by zero)",
    C.dragVertex(s.triangle, 0, { x: s.triangle[1].x, y: s.triangle[0].y }) === null);
  check("clamping keeps handles inside the view box",
    same(C.clampPoint({ x: -9, y: 900 }), { x: 1, y: H - 1 }));

  const switched = C.move(s, { type: "mode", value: "demo" });
  equal("switching view is one move", switched.moves, 1);
  equal("both views seen explores the illustration", C.result(switched), "done");
  check("switching view does not change the legs or the triangle",
    switched.a === s.a && switched.b === s.b && same(switched.triangle, s.triangle));
  const back = C.move(switched, { type: "mode", value: "triangle" });
  equal("the view can be switched back", back.mode, "triangle");
  const reset = C.move(back, { type: "reset" });
  equal("Reset restores the opening legs", [reset.a, reset.b], [50, 90]);
  equal("Reset keeps the current checkbox", reset.mode, "triangle");
  equal("the offset is cleared by Reset", reset.offset, { x: 0, y: 0 });
  check("a play stays done after Reset", C.result(reset) === "done");

  const moved = C.move(s, { type: "vertex", index: 0, point: { x: 120, y: 245 } });
  check("dragging the left corner changes only a",
    moved && moved.a === 155 && moved.b === 90 && moved.triangle[1].y === 245);
  const panned = C.move(s, { type: "pan", point: { x: 300, y: 160 } });
  equal("panning stores an integer offset from the centre", panned.offset, { x: 50, y: -40 });
  equal("a pan also finishes the exploration", C.result(panned), "done");
}

done("pyth-lattice");
