#!/usr/bin/env node
"use strict";

/*
 * Logic test for pappus-pyth/pappus-pyth-core.js.
 *
 *   node porting/check-pappus-pyth.mjs
 *
 * Three things are checked:
 *  1. the applet's opening spots, its five draggable points, its Show names
 *     checkbox, its four-step Move cycle and its Reset, plus the integer
 *     truncations in init() (W/6, H/8 and (5*W)/11);
 *  2. the cut-the-knot page's claims: the two parallelogram areas add to the
 *     area on the third side (in signed form always, in ordinary form in the
 *     usual outward configuration), the two shears preserve area, and the
 *     four steps are forward, forward, backward, backward — tested over a
 *     lattice of triangles and thousands of random configurations;
 *  3. a second, literal transcription of the applet's init(), Compute(),
 *     TransferPara(), GeoSDoub.Intersect(), Step() and SlidingPara.Move(),
 *     compared with the core over thousands of positions and every step.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pappus-pyth/pappus-pyth-core.js", "PappusPythCore");

const nearPoint = (p, q, tol = 1e-7) =>
  (!Number.isFinite(p.x) && !Number.isFinite(q.x) && !Number.isFinite(p.y) && !Number.isFinite(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol * Math.max(1, Math.abs(p.x), Math.abs(q.x)) &&
    Math.abs(p.y - q.y) <= tol * Math.max(1, Math.abs(p.y), Math.abs(q.y)));
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPoly = (a, b, tol = 1e-7) =>
  a.length === b.length && a.every((p, i) => nearPoint(p, b[i], tol));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const area = (pts) => C.polygonArea(pts);
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------ 1. a second transcription of the applet's code */

/** PappusPythCanvas.init(): every arithmetic operation is the bytecode's. */
function appletOpening(W, H) {
  const px = W / 3.8;
  const py = (2 * H) / 3;
  const A = { x: px, y: py };
  const B = { x: W - px, y: py };
  const Cpt = { x: Math.trunc((5 * W) / 11), y: H / 2.5 };
  const D = { x: A.x - Math.trunc(W / 6), y: A.y - Math.trunc(H / 8) };
  const F = { x: B.x + Math.trunc(W / 6), y: A.y - Math.trunc(H / 8) };
  return { A, B, C: Cpt, D, F };
}

/** TransferPara(p,q,t), straight from the bytecode: t + (q - p). */
function appletTransfer(p, q, t) {
  return { x: t.x + q.x - p.x, y: t.y + q.y - p.y };
}

/** GeoSDoub.Intersect(), straight from the bytecode. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** Compute(): the fields E,G,H,L,M,U,V,R,S and the T1/T2 tables. */
function appletCompute(s) {
  const E = appletTransfer(s.A, s.C, s.D);
  const G = appletTransfer(s.B, s.C, s.F);
  const H = appletIntersect(s.D, E, s.F, G);
  const L = appletTransfer(H, s.C, s.A);
  const M = appletTransfer(H, s.C, s.B);
  const U = appletTransfer(s.C, H, s.A);
  const V = appletTransfer(s.C, H, s.B);
  const R = appletIntersect(H, s.C, s.A, s.B);
  const S = appletIntersect(H, s.C, L, M);
  const at = (names) => names.map((n) => ({ A: s.A, B: s.B, C: s.C, D: s.D, F: s.F,
    E, G, H, L, M, U, V, R, S }[n]));
  return {
    E, G, H, L, M, U, V, R, S,
    t1: [at(["A", "C", "E", "D"]), at(["A", "C", "H", "U"]), at(["L", "S", "R", "A"])],
    t2: [at(["B", "F", "G", "C"]), at(["B", "V", "H", "C"]), at(["M", "B", "R", "S"])],
  };
}

/** Step()'s two tableswitch statements: from-shape and to-shape per stage. */
const APPLET_FROM = [0, 1, 2, 1];
const APPLET_TO = [1, 2, 1, 0];

/** SlidingPara.Move(): C[i] = V[i] + (IStep/MStep) * (Target[i] - V[i]). */
function appletSlide(s, stage, i, steps) {
  const g = appletCompute(s);
  const lerp = (p, q) => ({ x: p.x + (i / steps) * (q.x - p.x),
    y: p.y + (i / steps) * (q.y - p.y) });
  const from = APPLET_FROM[stage], to = APPLET_TO[stage];
  return {
    one: g.t1[from].map((p, k) => lerp(p, g.t1[to][k])),
    two: g.t2[from].map((p, k) => lerp(p, g.t2[to][k])),
  };
}

/* --------------------------------------------------- 2. the rules and options */

{
  const s = C.start();
  const want = appletOpening(C.WIDTH, C.HEIGHT);
  check("the opening spots come from init() with its integer truncations",
    C.HANDLES.every((n) => nearPoint(s[n], want[n])));
  check("the board is the applet's suggested 400 by 300",
    C.WIDTH === 400 && C.HEIGHT === 300 && s.width === 400 && s.height === 300);
  check("a fresh picture has no result, no slide and hidden names",
    C.result(s) === null && !s.running && s.step === 0 && !s.showNames && s.stage === 0);
  equal("the five handles, the checkbox and the buttons are the legal moves",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:F", "names", "move", "reset", "stop"]);

  const moved = C.move(s, { type: "point", name: "D", point: { x: 60, y: 240 } });
  check("dragging D changes only D and marks the picture explored",
    moved && moved.D.x === 60 && moved.D.y === 240 &&
    C.HANDLES.filter((n) => n !== "D").every((n) => nearPoint(moved[n], s[n])) &&
    C.result(moved) === "done" && moved.moves === 1);
  const outside = C.move(s, { type: "point", name: "F", point: { x: 9999, y: -9999 } });
  check("dragging is kept inside the board",
    outside && outside.F.x === C.WIDTH - C.MARGIN && outside.F.y === C.MARGIN);
  check("unknown handles, non-finite points and unknown moves are refused",
    C.move(s, { type: "point", name: "H", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "sideways" }) === null);

  const names = C.move(s, { type: "names" });
  check("Show names toggles without changing geometry",
    names && names.showNames && !s.showNames &&
    C.HANDLES.every((n) => nearPoint(names[n], s[n])));

  let stages = s;
  const seen = [];
  for (let i = 0; i < 4; i++) {
    stages = C.move(stages, { type: "move" });
    seen.push(stages.stage);
  }
  equal("the Move button walks the four stages and returns to the start", seen, [1, 2, 3, 0]);
  check("each Move starts a fresh slide with the applet's frame count",
    stages.running && stages.steps === Math.floor(C.dist(s.A, s.B) / 4) && stages.step === 0);
  const stopped = C.move(stages, { type: "stop" });
  check("the applet's Reset cancels a slide without moving the picture",
    !stopped.running && stopped.step === 0 && stopped.stage === stages.stage &&
    C.HANDLES.every((n) => nearPoint(stopped[n], s[n])));
  const restarted = C.move(C.move(s, { type: "names" }), { type: "reset" });
  check("New configuration restores the spots but keeps the chosen names",
    restarted && restarted.showNames && C.HANDLES.every((n) => nearPoint(restarted[n], C.start()[n])) &&
    restarted.stage === 0 && C.result(restarted) === "done");
  check("a tiny AB still animates, where the applet would divide by zero",
    C.stepCount(C.start({ A: { x: 100, y: 100 }, B: { x: 102, y: 100 } })) === 1);
  check("ticking is refused when nothing is sliding", C.move(s, { type: "tick" }) === null);
}

/* ------------------------------------------ 3. Compute() against the bytecode */

{
  const sizes = [[400, 300], [450, 400], [320, 240]];
  let openings = 0;
  for (const [w, h] of sizes) {
    const want = appletOpening(w, h);
    const got = C.start({ width: w, height: h });
    if (C.HANDLES.every((n) => nearPoint(got[n], want[n]))) openings++;
  }
  check("init() agrees at the suggested and the live page's canvas sizes", openings === sizes.length);

  let derived = 0, tables = 0;
  for (let k = 0; k < 5000; k++) {
    const s = C.start({
      width: k % 2 ? 400 : 450, height: k % 2 ? 300 : 400,
      A: { x: rnd(20, 380), y: rnd(20, 280) },
      B: { x: rnd(20, 380), y: rnd(20, 280) },
      C: { x: rnd(20, 380), y: rnd(20, 280) },
      D: { x: rnd(20, 380), y: rnd(20, 280) },
      F: { x: rnd(20, 380), y: rnd(20, 280) },
    });
    const got = C.compute(s), want = appletCompute(s);
    if (["E", "G", "H", "L", "M", "U", "V", "R", "S"].every((n) => nearPoint(got[n], want[n]))) derived++;
    if (got.t1.every((p, i) => nearPoly(p, want.t1[i])) &&
        got.t2.every((p, i) => nearPoly(p, want.t2[i]))) tables++;
  }
  check("every derived point matches a second transcription of Compute()", derived === 5000);
  check("all six quadrilateral tables match the applet's T1/T2", tables === 5000);
}

/* --------------------------- 4. the page's claims, over many configurations */

{
  const triples = [
    [{ x: 80, y: 60 }, { x: 330, y: 70 }, { x: 210, y: 130 }],
    [{ x: 60, y: 200 }, { x: 350, y: 180 }, { x: 180, y: 40 }],
    [{ x: 100, y: 90 }, { x: 310, y: 240 }, { x: 200, y: 60 }],
  ];
  const lows = [{ x: 40, y: 260 }, { x: 200, y: 280 }, { x: 360, y: 250 }];
  const offsets = [{ x: -30, y: 20 }, { x: 0, y: 35 }, { x: 30, y: 60 }];
  let lattice = 0, latticeSigned = 0, latticeOutward = 0, latticeMax = 0, latticeSkip = 0;
  for (const tri of triples) for (const low of lows) for (const off of offsets) {
    const s = C.start({
      A: tri[0], B: tri[1], C: tri[2],
      D: { x: low.x + off.x, y: low.y + off.y },
      F: { x: low.x + 160 + off.x, y: low.y + off.y },
    });
    const g = C.compute(s);
    if (!g.finite) { latticeSkip++; continue; }
    lattice++;
    latticeMax = Math.max(latticeMax,
      Math.abs(g.areaOne + g.areaTwo + g.areaThird) / C.WIDTH / C.HEIGHT);
    if (latticeMax < 1e-12) latticeSigned++;
    if (g.areaOne * g.areaTwo > 0 && g.areaOne * g.areaThird < 0) {
      latticeOutward++;
      if (Math.abs(Math.abs(g.areaOne) + Math.abs(g.areaTwo) - Math.abs(g.areaThird)) > 1e-6) latticeMax = Infinity;
    }
  }
  check("lattice of triangles: signed areas always add to zero",
    lattice === 27 && latticeSigned === 27 && latticeMax < 1e-12 && latticeSkip === 0,
    `${lattice} pictures, residual ${latticeMax}`);
  check("ordinary areas add whenever both parallelograms face outward",
    latticeOutward >= 20, `${latticeOutward} outward pictures`);

  let random = 0, outward = 0, worstSigned = 0, worstOutward = 0, worstShear = 0;
  let nonRight = 0;
  for (let k = 0; k < 6000; k++) {
    const flip = k % 3 === 0;
    const s = C.start({
      A: { x: rnd(30, 370), y: rnd(60, 260) },
      B: { x: rnd(30, 370), y: rnd(60, 260) },
      C: { x: rnd(30, 370), y: rnd(20, 140) },
      D: { x: rnd(10, 390), y: flip ? rnd(150, 290) : rnd(20, 170) },
      F: { x: rnd(10, 390), y: flip ? rnd(150, 290) : rnd(20, 170) },
    });
    const g = C.compute(s);
    if (!g.finite) continue;
    random++;
    worstSigned = Math.max(worstSigned, Math.abs(g.areaOne + g.areaTwo + g.areaThird) / 1e5);
    // Every shear in the proof keeps each parallelogram's area.
    worstShear = Math.max(worstShear,
      Math.abs(area(g.t1[0]) - area(g.t1[1])) / 1e5,
      Math.abs(area(g.t1[1]) - area(g.t1[2])) / 1e5,
      Math.abs(area(g.t2[0]) - area(g.t2[1])) / 1e5,
      Math.abs(area(g.t2[1]) - area(g.t2[2])) / 1e5);
    // The third side is split by S-R into the two final parallelograms.
    if (!nearPoint(C.add(g.L, g.R), C.add(g.S, g.A), 1e-7) ||
        !nearPoint(C.add(g.M, g.R), C.add(g.S, g.B), 1e-7)) worstShear = Infinity;
    // The page stresses that ABC need not be right-angled.
    const u = sub(s.A, s.C), v = sub(s.B, s.C);
    if (Math.abs(C.dot(u, v)) > 1e-3 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) nonRight++;
    if (g.areaOne * g.areaTwo > 0 && g.areaOne * g.areaThird < 0) {
      outward++;
      worstOutward = Math.max(worstOutward,
        Math.abs(Math.abs(g.areaOne) + Math.abs(g.areaTwo) - Math.abs(g.areaThird)) / 1e5);
    }
  }
  check("Pappus' area identity holds on thousands of arbitrary triangles and parallelograms",
    random > 4000 && worstSigned < 1e-9,
    `${random} pictures, signed residual ${worstSigned}`);
  check("the ordinary sum holds on the outward configurations",
    outward > 1000 && worstOutward < 1e-9,
    `${outward} outward pictures, residual ${worstOutward}`);
  check("all three shears preserve area and S-R splits the third parallelogram",
    worstShear < 1e-9, `residual ${worstShear}`);
  check("most tested triangles are not right-angled, as the page claims is allowed",
    nonRight > 5000, `${nonRight} non-right triangles`);
}

/* ------------------------- 5. Step()/SlidingPara.Move() against the bytecode */

{
  let frames = 0, moving = 0, maxDiff = 0, areaDrift = 0;
  for (let k = 0; k < 1500; k++) {
    const s = C.start({
      A: { x: rnd(30, 370), y: rnd(30, 270) },
      B: { x: rnd(30, 370), y: rnd(30, 270) },
      C: { x: rnd(30, 370), y: rnd(30, 270) },
      D: { x: rnd(10, 390), y: rnd(10, 290) },
      F: { x: rnd(10, 390), y: rnd(10, 290) },
      stage: k % 4,
    });
    const steps = Math.max(1, Math.floor(C.dist(s.A, s.B) / 4));
    let running = C.move(s, { type: "move" });
    if (!running || running.steps !== steps || running.stage !== (s.stage + 1) % 4) {
      check("Move sets the next stage and frame count", false, `sample ${k}`);
      break;
    }
    // Step() advances Stage before the thread starts: the first animation
    // uses the new stage. Compare every frame to the literal transcription.
    const stage = running.stage;
    for (let i = 0; i <= steps; i++) {
      const got = C.frame({ ...running, step: i });
      const want = appletSlide(s, stage, i, steps);
      if (!nearPoly(got.one, want.one) || !nearPoly(got.two, want.two)) {
        check("SlidingPara.Move matches the core frame by frame", false, `sample ${k}, frame ${i}`);
        break;
      }
      maxDiff = Math.max(maxDiff, ...got.one.map((p, j) =>
        Math.hypot(p.x - want.one[j].x, p.y - want.one[j].y)));
      areaDrift = Math.max(areaDrift,
        Math.abs(area(got.one) - area(appletCompute(s).t1[APPLET_FROM[stage]])) / 1e5,
        Math.abs(area(got.two) - area(appletCompute(s).t2[APPLET_FROM[stage]])) / 1e5);
      frames++;
    }
    // A whole slide ends at the target quadrilateral of that stage.
    const end = C.frame({ ...running, step: steps });
    const target = appletCompute(s);
    if (!nearPoly(end.one, target.t1[APPLET_TO[stage]]) ||
        !nearPoly(end.two, target.t2[APPLET_TO[stage]])) {
      check("the last frame is the target quadrilateral", false, `sample ${k}`);
      break;
    }
    let t = running;
    for (let i = 0; i <= steps; i++) t = C.move(t, { type: "tick" });
    if (t.running) { check("a slide stops after MStep+1 frames", false, `sample ${k}`); break; }
    if (!nearPoly(C.frame(t).one, C.frame(running).one)) {
      check("the resting picture is the last frame", false, `sample ${k}`);
      break;
    }
    moving++;
  }
  check("every frame of 1500 slides matches SlidingPara.Move exactly",
    frames > 50000 && maxDiff < 1e-7, `${frames} frames, max difference ${maxDiff}`);
  check("the sheared polygons have the same area at every frame", areaDrift < 1e-9);
  check("every slide ends on its target and then stops", moving === 1500, `${moving} slides`);

  // Stage 3 is the same pair of shapes as stage 1: the two backward slides.
  const s = C.start();
  const table = C.frame({ ...s, stage: 3 });
  const mid = C.frame({ ...s, stage: 1 });
  check("stage 3 shows the stage-1 pair, ready to slide back to the start",
    nearPoly(table.one, mid.one) && nearPoly(table.two, mid.two) &&
    C.SLIDE_FROM[3] === 1 && C.SLIDE_TO[3] === 0 &&
    C.SLIDE_FROM[1] === 1 && C.SLIDE_TO[1] === 2);
}

/* ------------------------------- 6. edge cases, on and off the page */

{
  const parallel = C.start({
    A: { x: 100, y: 100 }, B: { x: 300, y: 100 }, C: { x: 200, y: 100 },
    D: { x: 80, y: 160 }, F: { x: 280, y: 160 },
  });
  const g = C.compute(parallel);
  check("parallel far sides give NaN, as GeoSDoub.Intersect does",
    !g.finite && Number.isNaN(g.H.x) && Number.isNaN(g.R.x) &&
    Number.isNaN(appletCompute(parallel).H.x));
  const exact = C.intersectExact(g.D, g.E, g.F, g.G);
  check("the exact intersection reports no crossing where the applet sees NaN", exact === null);

  const s = C.start();
  check("a rejected move leaves the picture untouched",
    C.move(s, { type: "point", name: "A", point: null }) === null &&
    C.move(s, { type: "names", extra: true }).moves === 1 && s.moves === 0);
  check("the perpendicular distance used to test collinearity is in board units",
    Math.abs(C.cross({ x: 4, y: 0 }, { x: 2, y: -3 }) / 4) === 3);
}

done("pappus-pyth");
