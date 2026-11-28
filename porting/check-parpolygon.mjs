#!/usr/bin/env node
"use strict";

/*
 * Logic test for parpolygon/parpolygon-core.js.
 *
 *   node porting/check-parpolygon.mjs
 *
 * What is checked:
 *  1. the applet's constants, its six wedge angles, the Hint checkbox, the
 *     refused controls and the port's new Reset button;
 *  2. a second, literal transcription of MinMax, GetParallelTo, Intersect,
 *     Compute, DrawLine and AdjustSides, compared with the core over thousands
 *     of random pictures and drags (including the applet's NaN cut-off);
 *  3. the page's claims: triangles on even and odd vertices have equal area,
 *     each has area (polygon + small triangle)/2, and the small triangle's
 *     sides are the absolute differences of opposite side lengths. The first
 *     two are checked on every parpolygon in a 3-by-3 lattice (all 9^6
 *     hexagons are visited) plus thousands of continuous parpolygons and
 *     thousands of drags; the side claim is checked on all of those too.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parpolygon/parpolygon-core.js", "ParpolygonCore");
const N = 6, W = 500, H = 360;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const mod = (i) => ((i % N) + N) % N;
const near = (p, q, tol = 1e-9) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol * Math.max(1, Math.abs(p.x), Math.abs(q.x)) &&
    Math.abs(p.y - q.y) <= tol * Math.max(1, Math.abs(p.y), Math.abs(q.y)));
const nearP = (P, Q, tol = 1e-9) => P.length === Q.length && P.every((p, i) => near(p, Q[i], tol));
const nearState = (a, b, tol = 1e-9) =>
  nearP(a.P, b.P, tol) && a.hint === b.hint;

/* ------------------------------ the applet's own methods, written again */

/** ParpolygonCanvas.Reset(): W/4, H/2, radius min(W,H)/4, angles i*PI/3+u*PI/3. */
function appletInit(jitters) {
  const cx = W / 4, cy = H / 2, radius = Math.min(W, H) / 4;
  return jitters.map((u, i) => {
    const angle = (Math.PI / 3) * i + (Math.PI / 3) * u;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

/** MinMax(P): [minX, maxX, minY, maxY] from the canvas corners. */
function appletMinMax(P) {
  const out = [W, 0, H, 0];
  for (const p of P) {
    if (p.x < out[0]) out[0] = p.x;
    if (p.y < out[2]) out[2] = p.y;
    if (p.x > out[1]) out[1] = p.x;
    if (p.y > out[3]) out[3] = p.y;
  }
  return out;
}

/** GeoSDoub.GetParallelTo(a,b,c): a + 100*(b-c). */
function appletParallel(a, b, c) {
  return { x: a.x + 100 * (b.x - c.x), y: a.y + 100 * (b.y - c.y) };
}

/** GeoSDoub.Intersect(a,b,c,d), instruction by instruction. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** InsideTest.IsInside(p,a,b): (p-a).(p-b) <= 0. */
function appletInside(p, a, b) {
  return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
}

/** DrawLine(Q,T,U): the longest side of that triangle in the applet's order. */
function appletDrawLine(q, t, u) {
  if (appletInside(u, q, t)) return { a: q, b: t };
  if (appletInside(t, q, u)) return { a: q, b: u };
  return { a: t, b: u };
}

/** ParpolygonCanvas.Compute(P), including the two translated copies and T. */
function appletCompute(P) {
  const mm = appletMinMax(P);
  const dx = W / 2;
  const up = (H - 2 * (mm[3] - mm[2])) / 3;
  const down = 2 * up + mm[3] - mm[2];
  const Qu = P.map((p) => ({ x: p.x + dx, y: p.y + up - mm[2] }));
  const Qd = P.map((p) => ({ x: p.x + dx, y: p.y + down - mm[2] }));
  const Q = [], dir = [], T = [], hintLines = [];
  for (let i = 0; i < N; i++) {
    const copy = i % 2 === 0 ? Qu : Qd;
    Q.push(copy);
    dir.push(appletParallel(copy[i], copy[mod(i + 1)], copy[mod(i + 2)]));
  }
  for (let i = 0; i < N; i++) {
    T.push(appletIntersect(Q[i][i], dir[i], Q[i][mod(i + 2)], dir[mod(i + 2)]));
  }
  for (let i = 0; i < N; i++) {
    hintLines.push(appletDrawLine(Q[i][i], T[i], T[mod(i + 4)]));
  }
  return { mm, dx, up, down, Qu, Qd, dir, T, hintLines };
}

/** ParpolygonCanvas.AdjustSides(i), mutating a copy like the applet does. */
function appletAdjustSides(P, i) {
  const j = mod(i + N / 2);
  const n1 = mod(i + 1), n4 = mod(i + N - 1);
  const n5 = mod(j + 1), n6 = mod(j + 2);
  const p = P[i], opposite = P[j];
  if (Math.hypot(p.x - P[n1].x, p.y - P[n1].y) > 1) {
    const through = appletParallel(opposite, p, P[n1]);
    const at = appletIntersect(opposite, through, P[n5], P[n6]);
    if (!Number.isNaN(at.x) && !Number.isNaN(at.y)) { P[n5].x = at.x; P[n5].y = at.y; }
  }
  const n15 = mod(j + N - 1), n16 = mod(j + N - 2);
  if (Math.hypot(p.x - P[n4].x, p.y - P[n4].y) > 1) {
    const through = appletParallel(opposite, p, P[n4]);
    const at = appletIntersect(opposite, through, P[n15], P[n16]);
    if (!Number.isNaN(at.x) && !Number.isNaN(at.y)) { P[n15].x = at.x; P[n15].y = at.y; }
  }
  return P;
}

/** The Panel's only control: itemStateChanged sets Hint from the checkbox. */
function appletHint(state, m) {
  if (m.type !== "hint") return null;
  return { ...state, hint: m.value === undefined ? !state.hint : !!m.value };
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  check("the applet's canvas, radius and six 60-degree wedges are kept",
    C.WIDTH === W && C.HEIGHT === H && C.RADIUS === 90 && C.CX === 125 &&
    C.WEDGE === Math.PI / 3 && C.N === 6);
  check("the opening angles are one of the applet's random starts",
    nearP(C.fromJitters([0.1, 0.6, 0.35, 0.85, 0.2, 0.9]),
      appletInit([0.1, 0.6, 0.35, 0.85, 0.2, 0.9]), 1e-12));
  check("the opening picture is a convex parpolygon with no result yet",
    C.convex(s.P) && C.parallelResidual(s.P) < 1e-12 &&
    C.result(s) === null && s.moves === 0 && !s.hint);
  equal("six draggable corners, Hint and the port's Reset are the controls",
    C.legalMoves(s).map((m) => m.type + (m.index === undefined ? "" : ":" + m.index)),
    ["point:0", "point:1", "point:2", "point:3", "point:4", "point:5", "hint", "reset"]);
  const on = C.move(s, { type: "hint" });
  const off = C.move(on, { type: "hint" });
  const forced = C.move(off, { type: "hint", value: true });
  check("Hint toggles both ways and accepts an explicit value, as the Panel does",
    on.hint && !off.hint && forced.hint &&
    nearState(on, appletHint({ P: s.P, hint: false }, { type: "hint" })) &&
    nearState(off, appletHint({ P: s.P, hint: true }, { type: "hint" })));
  check("a refused move leaves the picture untouched",
    C.move(s, { type: "point", index: 6, point: s.P[0] }) === null &&
    C.move(s, { type: "point", index: -1, point: s.P[0] }) === null &&
    C.move(s, { type: "point", index: 0, point: { x: NaN, y: 4 } }) === null &&
    C.move(s, { type: "sideways" }) === null && s.moves === 0);
  const outside = C.move(s, { type: "point", index: 0, point: { x: -80, y: 999 } });
  check("a dragged corner outside the canvas is clamped inside it",
    outside && near(outside.P[0], { x: C.EDGE, y: H - C.EDGE }, 1e-12));
  const dragged = C.move(s, { type: "point", index: 1, point: { x: 200, y: 300 } });
  check("a drag marks the picture explored and keeps opposite sides parallel",
    dragged && C.result(dragged) === "done" && C.parallelResidual(dragged.P) < 1e-9 &&
    dragged.P[1].x === 200 && dragged.P[1].y === 300 && dragged.moves === 1);
  const reset = C.move(on, { type: "reset", random: rng(37) });
  check("Reset draws a fresh parpolygon and keeps the Hint setting",
    reset && reset.hint === on.hint && C.convex(reset.P) &&
    C.parallelResidual(reset.P) < 1e-9 && !nearP(reset.P, s.P, 1e-6));
}

/* ------------------------- 2. the applet's methods, over random pictures */

{
  let pictures = 0, nanLines = 0;
  for (let k = 0; k < 5000; k++) {
    const jitters = Array.from({ length: N }, () => rnd(0, 1));
    let s = C.start({ jitters });
    let P = appletInit(jitters).map(C.copy);
    for (let i = 0; i < N; i++) appletAdjustSides(P, i); // the port's seeding
    if (!nearP(s.P, P, 1e-8)) {
      check("the opening parpolygon matches AdjustSides applied to all six corners", false, `sample ${k}`);
      break;
    }
    const g = C.compute(s);
    const a = appletCompute(P);
    if (Math.abs(g.dx - a.dx) > 1e-12 || Math.abs(g.up - a.up) > 1e-12 ||
        Math.abs(g.down - a.down) > 1e-12 ||
        !nearP(g.Qu, a.Qu, 1e-8) || !nearP(g.Qd, a.Qd, 1e-8) ||
        !nearP(g.dir, a.dir, 1e-8) || !nearP(g.T, a.T, 1e-8)) {
      check("Compute's copies, parallels and intersections match the bytecode", false, `sample ${k}`);
      break;
    }
    if (!g.hintLines.every((l, i) =>
        near(l.a, a.hintLines[i].a, 1e-8) && near(l.b, a.hintLines[i].b, 1e-8))) {
      check("DrawLine's longest-side choice matches the bytecode", false, `sample ${k}`);
      break;
    }
    if (g.T.some((p) => Number.isNaN(p.x))) nanLines++;
    pictures++;
  }
  check("5000 random copies, intersections and Hint lines match the second transcription",
    pictures === 5000, `${pictures} pictures, ${nanLines} with a NaN intersection`);

  // Dragging: the core moves the corner then calls its AdjustSides once; the
  // second transcription does exactly the same on its own copy.
  let dragsChecked = 0, movedCorners = 0;
  for (let k = 0; k < 6000; k++) {
    const i = k % N;
    const jitters = Array.from({ length: N }, () => rnd(0, 1));
    let s = C.start({ jitters });
    let P = s.P.map(C.copy);
    const point = { x: rnd(C.EDGE, W - C.EDGE), y: rnd(C.EDGE, H - C.EDGE) };
    const got = C.move(s, { type: "point", index: i, point });
    P[i] = point;
    appletAdjustSides(P, i);
    if (!nearP(got.P, P, 1e-8)) {
      check("a drag's AdjustSides matches the bytecode", false, `sample ${k}, corner ${i}:
core ${JSON.stringify(got.P)}
applet ${JSON.stringify(P)}`);
      break;
    }
    movedCorners += got.P.some((p, n) => n !== i && !near(p, s.P[n], 1e-12)) ? 1 : 0;
    dragsChecked++;
  }
  check("6000 drags move the same two neighbouring corners as the applet",
    dragsChecked === 6000 && movedCorners > 5000,
    `${dragsChecked} drags, ${movedCorners} with the applet's side adjustments`);
  check("the applet's parallel cut-off returns NaN while the exact helper returns null",
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.2 }, { x: 10, y: 0.2 }).x) &&
    C.intersectExact({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.2 }, { x: 10, y: 0.2 }) === null);
}

/* ------------------------ 3. the page's claims, exhaustively where feasible */

{
  // Every hexagon on a 3-by-3 lattice, including all degenerate ones. For the
  // ones with three parallel opposite pairs and the same turning direction,
  // the page claims the two alternate-vertex triangles have equal areas and
  // each is the average of the hexagon and the small dissection triangle.
  const grid = [20, 160, 380];
  const P = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
  let visited = 0, convexPar = 0, parpolygons = 0, failures = 0, worst = 0;
  function area(points) {
    let t = 0;
    for (let i = 0; i < points.length; i++) t += cross(points[i], points[(i + 1) % points.length]);
    return Math.abs(t) / 2;
  }
  function visit(i) {
    if (i === N) {
      visited++;
      const edges = P.map((p, k) => sub(P[mod(k + 1)], p));
      const parallel = [0, 1, 2].every((k) => cross(edges[k], edges[k + 3]) === 0);
      const turns = [0, 1, 2, 3, 4, 5].map((k) =>
        cross(edges[k], edges[mod(k + 1)]));
      // A true convex hexagon also has opposite edges pointing opposite ways:
      // repeated vertices pass the parallel test but not the theorem.
      const opposed = [0, 1, 2].every((k) => dot(edges[k], edges[k + 3]) < 0);
      const distinct = new Set(P.map((p) => `${p.x},${p.y}`)).size === N;
      const convex = distinct && opposed &&
        (turns.every((t) => t > 0) || turns.every((t) => t < 0));
      if (parallel) parpolygons++;
      if (parallel && convex) {
        convexPar++;
        const state = { P: P.map(C.copy), hint: false, moves: 0, explored: true };
        const c = C.claims(state);
        const err = Math.max(c.evenError, c.oddError, c.equalityError, c.sideError);
        worst = Math.max(worst, err);
        if (err > 1e-9) failures++;
        // the dissection's third area claim: the T-triangle is the small one
        const g = C.compute(state);
        const tArea = C.triangleArea(g.T[0], g.T[2], g.T[4]);
        if (Number.isFinite(tArea) && Math.abs(tArea - c.small) / c.scale > 1e-9) failures++;
      }
      return;
    }
    for (const x of grid) for (const y of grid) {
      P[i] = { x, y };
      visit(i + 1);
    }
  }
  visit(0);
  check("all 9^6 = 531441 lattice hexagons were visited", visited === 9 ** 6, `${visited}`);
  check("convex lattice parpolygons satisfy equal areas, the average formula and the side claim",
    convexPar >= 8 && failures === 0 && worst < 1e-9,
    `${parpolygons} parpolygons, ${convexPar} convex, worst relative error ${worst}`);

  let continuous = 0, cWorst = 0, cSmall = 0, cSides = 0;
  for (let k = 0; k < 4000; k++) {
    const jitters = Array.from({ length: N }, () => rnd(0, 1));
    let s = C.start({ jitters });
    // Small drags keep the hexagon convex and its opposite edges anti-parallel.
    for (let d = 0; d < k % 4; d++) {
      const i = d % N;
      s = C.move(s, { type: "point", index: i,
        point: { x: s.P[i].x + rnd(-18, 18), y: s.P[i].y + rnd(-18, 18) } });
    }
    const edges = s.P.map((p, i) => sub(s.P[mod(i + 1)], p));
    const convex = C.convex(s.P) && [0, 1, 2].every((i) =>
      dot(edges[i], edges[i + 3]) < 0) &&
      s.P.every((p) => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
    if (!convex || C.parallelResidual(s.P) > 1e-7) continue;
    const c = C.claims(s);
    cWorst = Math.max(cWorst, c.evenError, c.oddError, c.equalityError);
    cSides = Math.max(cSides, c.sideError);
    if (c.small > 1e-6) cSmall++;
    continuous++;
  }
  check("4000 continuous parpolygons, some after drags, satisfy both area claims",
    continuous > 3000 && cWorst < 1e-7 && cSmall > 2500,
    `worst relative error ${cWorst}, ${cSmall} with a visible small triangle`);
  check("the small triangle's sides are the differences of opposite side lengths",
    cSides < 1e-7, `worst relative error ${cSides}`);

  // The condition matters: for arbitrary hexagons the claim can fail, so the
  // test checks that the port's pictures really are parpolygons.
  let broken = 0;
  for (let k = 0; k < 2000; k++) {
    const P = Array.from({ length: N }, () => ({ x: rnd(0, W), y: rnd(0, H) }));
    const c = C.claims({ P });
    if (c.equalityError > 1e-6 || c.evenError > 1e-6) broken++;
  }
  check("arbitrary hexagons can break the claim, so convexity and parallelism matter",
    broken > 1900, `${broken} of 2000 non-parpolygons failed the area claim`);

  let resets = 0;
  for (let k = 0; k < 600; k++) {
    const s = C.move(C.start(), { type: "reset" });
    const c = C.claims(s);
    if (!C.convex(s.P) || c.parallel > 1e-9 || c.equalityError > 1e-9) break;
    resets++;
  }
  check("600 New pictures are convex parpolygons satisfying the theorem",
    resets === 600, `${resets} good pictures`);
  check("an explored picture stays marked done after any control",
    C.result(C.move(C.move(C.start(), { type: "point", index: 2,
      point: { x: 100, y: 150 } }), { type: "hint" })) === "done");
}

done("parpolygon");
