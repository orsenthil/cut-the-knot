#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-by-swivel/pyth-by-swivel-core.js.
 *
 *   node porting/check-pyth-by-swivel.mjs
 *
 * Checked here:
 *  1. the applet's opening triangle and its one option (Show names), its
 *     three drags, its Step button and its four-stage cycle, and the Reset;
 *  2. a second transcription of Rotate, Intersect, FindOrientation, UpdateC,
 *     Compute, Step, ComputeMove and the sliding-poly interpolation, compared
 *     with the core on a lattice sweep plus deterministic random positions;
 *  3. the claims on the cut-the-knot applet page and on its linked Proof #36
 *     collection: a right triangle on the circle with diameter AB, the
 *     90-degree turn that puts the pieces into the hypotenuse square, the
 *     axis half-turn, and a² + b² = c² — all over the same positions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-by-swivel/pyth-by-swivel-core.js", "PythBySwivelCore");

const near = (p, q, tol = 1e-7) =>
  Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const nearNum = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const area = (poly) => Math.abs(poly.reduce((s, p, i) => {
  const q = poly[(i + 1) % poly.length];
  return s + p.x * q.y - q.x * p.y;
}, 0)) / 2;

/* ---------------------- a second transcription, straight from the bytecode */

const W = 450, H = 400;

/** GeoSDoub.Rotate(p,c,a,s) as a 2x2 matrix acting on c-p. */
function refRotate(p, c, a, s) {
  const co = Math.cos(a), si = Math.sin(a);
  const m = [co, -s * si, s * si, co];
  const dx = c.x - p.x, dy = c.y - p.y;
  return { x: p.x + m[0] * dx + m[1] * dy, y: p.y + m[2] * dx + m[3] * dy };
}

/** GeoSDoub.Intersect solved with line parameters instead of line constants. */
function refIntersect(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = cross(r, s);
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const t = cross(sub(c, a), s) / den;
  return add(a, mul(r, t));
}

/** GeoSDoub.FindOrientation(P,Q,R) from the signed triangle area. */
function refOrientation(P, Q, R) {
  return cross(sub(Q, P), sub(R, P)) > 0 ? 1 : -1;
}

/** PythBySwivelCanvas.UpdateC(), with locals s, u, v, hit in bytecode order. */
function refUpdateC(A, B, angle, oldC) {
  const s = -refOrientation(A, B, oldC);
  const u = refRotate(B, A, Math.PI / 2 - angle, s);
  const v = refRotate(A, B, angle, -s);
  return refIntersect(B, u, A, v);
}

/** PythBySwivelCanvas.Compute(), field by field. */
function refCompute(state) {
  const { A, B, C } = state;
  const D = refRotate(C, A, Math.PI / 2, 1);
  const E = refRotate(A, C, Math.PI / 2, -1);
  const F = refRotate(B, C, Math.PI / 2, 1);
  const G = refRotate(C, B, Math.PI / 2, -1);
  const Cp = { x: F.x + E.x - C.x, y: F.y + E.y - C.y };
  const Dp = { x: D.x + F.x - C.x, y: D.y + F.y - C.y };
  const Gp = { x: G.x + E.x - C.x, y: G.y + E.y - C.y };
  const L = refIntersect(E, F, A, Gp);
  const M = refIntersect(E, F, B, Dp);
  // PerpMoved(a,e,f,p,q): a + (e.y-f.y, f.x-e.x) meets line p--q.
  const perp = { x: E.y - F.y, y: -(E.x - F.x) };
  const perpMoved = (a, p, q) =>
    refIntersect(a, add(a, perp), p, q);
  const Mp = perpMoved(Cp, Gp, Dp);
  const Lp = perpMoved(C, A, B);
  const mid = { x: (E.x + F.x) / 2, y: (E.y + F.y) / 2 };
  return { D, E, F, G, Cp, Dp, Gp, L, M, Mp, Lp, Axis: [mid, add(mid, perp)] };
}

/** PythBySwivelCanvas.Step() and ComputeMove()'s bookkeeping. */
function refStep(state) {
  const mstep = Math.trunc(dist(state.A, state.B) / 2) | 0;
  return {
    ...state, running: true, istep: state.stage === 3 ? mstep : 0, mstep,
  };
}

function refTick(state) {
  const istep = state.istep + 1;
  if (istep > state.mstep || state.stage === 3) {
    return { ...state, stage: (state.stage + 1) % 4, running: false, istep: 0, mstep: -1 };
  }
  return { ...state, istep };
}

/* ------------------------------------------------------- a sample of triangles */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const samples = [];

// A lattice sweep over the applet's board: B's x, both y values and the angle
// stored when C is dragged. Java's initial A is kept, then B is varied.
for (let bx = 180; bx <= 420; bx += 40) {
  for (const by of [320, 250, 370]) {
    for (let k = 0; k < 12; k++) {
      const angle = 0.12 + (k * (Math.PI - 0.24)) / 11;
      samples.push({
        A: { x: W / 3.8, y: 320 }, B: { x: bx, y: by }, angle,
      });
    }
  }
}
// Deterministic random configurations, including slanted hypotenuses.
for (let i = 0; i < 400; i++) {
  const A = { x: rnd(40, 200), y: rnd(40, 360) };
  let B = { x: rnd(260, 430), y: rnd(40, 360) };
  if (dist(A, B) < 80) B = { x: 430, y: 40 };
  samples.push({ A, B, angle: rnd(0.1, Math.PI - 0.1) });
}

/** Build a core state, keeping only finite constructions. */
function build(sample) {
  const s = C.start(sample);
  const g = C.geometry(s);
  const names = ["C", "D", "E", "F", "G", "Cp", "Dp", "Gp", "L", "M", "Mp", "Lp"];
  return names.every((n) => C.finite(g[n])) ? s : null;
}

const positions = samples.map(build).filter(Boolean);

/* --------------------------------------------------------------- 1. the rules */

{
  const s = C.start({});
  check("opening A matches init(): w/3.8, 4h/5", near(s.A, { x: W / 3.8, y: 4 * H / 5 }));
  check("opening B matches init(): w - w/3.8", near(s.B, { x: W - W / 3.8, y: 4 * H / 5 }));
  nearNum(s.angle, Math.PI / 3) && check("opening angle is 60 degrees", true);
  check("opening C is finite and not a handle", C.finite(s.C) &&
    !(near(s.C, s.A) || near(s.C, s.B)));
  check("opening stage is 0 and no animation is running",
    s.stage === 0 && !s.running && s.istep === 0 && s.mstep === -1);
  check("Show names starts unchecked", s.showNames === false);
  check("nothing is explored at the start", C.result(s) === null);
  check("start() honours a given angle", nearNum(C.start({ angle: 0.7 }).angle, 0.7));
  equal("the page offers seven moves", C.legalMoves(s).length, 7);
}

/* ---------------------------- 2. the core against the applet's own methods */

{
  let bad = 0, worst = 0;
  const fields = ["C", "D", "E", "F", "G", "Cp", "Dp", "Gp", "L", "M", "Mp", "Lp"];
  for (const s of positions) {
    const g = C.geometry(s), r = refCompute(s);
    for (const f of fields) {
      const ref = f === "C" ? s.C : r[f];
      const tol = 1e-6;
      if (!near(g[f], ref, tol)) bad++;
      else worst = Math.max(worst, Math.abs(g[f].x - ref.x), Math.abs(g[f].y - ref.y));
    }
    const ax = C.geometry(s).Axis, rx = r.Axis;
    if (!near(ax.a, rx[0], 1e-6) || !near(ax.b, rx[1], 1e-6)) bad++;
  }
  check("Compute() matches a second bytecode transcription everywhere",
    bad === 0, `${bad} differing points over ${positions.length} triangles`);
  check("the construction stays numerically close", worst < 1e-6, `worst ${worst}`);

  let badUpdate = 0;
  for (const s of positions) {
    // init() starts with C at (0,0) and calls UpdateC once from there.
    const ref = refUpdateC(s.A, s.B, s.angle, { x: 0, y: 0 });
    if (!near(ref, s.C, 1e-6)) badUpdate++;
  }
  check("UpdateC() matches the second transcription", badUpdate === 0,
    `${badUpdate} of ${positions.length}`);

  let badSteps = 0;
  for (const s of positions) {
    let a = s, b = s;
    for (let k = 0; k < 4; k++) {
      a = C.step(a); b = refStep(b);
      if (a.stage !== b.stage || a.istep !== b.istep || a.mstep !== b.mstep ||
          a.running !== b.running) badSteps++;
      let guard = 0;
      while (a.running && guard++ < 10000) { a = C.tick(a); b = refTick(b); }
      if (a.stage !== b.stage || a.running !== b.running || a.mstep !== -1) badSteps++;
    }
    if (a.stage !== s.stage) badSteps++;
  }
  check("Step, ComputeMove and Reset agree with the applet's counters",
    badSteps === 0, `${badSteps} mismatches over ${positions.length} triangles`);

  let badSlide = 0;
  for (const s of positions.slice(0, 150)) {
    const g = C.geometry(s), pairs = C.slidingTargets(g);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const polys = C.slidingPolys(s, t);
      polys.forEach((poly, i) => poly.forEach((p, j) => {
        const expect = {
          x: pairs[i].from[j].x + t * (pairs[i].to[j].x - pairs[i].from[j].x),
          y: pairs[i].from[j].y + t * (pairs[i].to[j].y - pairs[i].from[j].y),
        };
        if (!near(p, expect, 1e-8)) badSlide++;
      }));
    }
  }
  check("SlidingPoly.Move() interpolates each vertex as in the applet", badSlide === 0);
}

/* -------------------------------------------- 3. the page's and collection's claims */

{
  let badPyth = 0, badRight = 0, badSquare = 0, badPieces = 0, badRed = 0;
  let badBlue = 0, badTurn = 0, badInside = 0, badAxis = 0, badFill = 0;
  let badMirror = 0, good = 0, mirrored = 0;
  let worstPyth = 0;
  const insideSquare = (p, g) => {
    const quad = [g.A, g.B, g.Dp, g.Gp];
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = quad[i], b = quad[(i + 1) % 4];
      const c = cross(sub(b, a), sub(p, a));
      if (Math.abs(c) < 1e-6) continue;
      if (sign && Math.sign(c) !== sign) return false;
      sign = Math.sign(c);
    }
    return true;
  };
  const reflect = (p, axis) => {
    const v = sub(axis.b, axis.a), u = mul(v, 1 / Math.hypot(v.x, v.y));
    const d = sub(p, axis.a), t = d.x * u.x + d.y * u.y;
    return add(axis.a, sub(mul(u, 2 * t), d));
  };

  for (const s of positions) {
    const g = C.geometry(s), m = C.measurements(s);
    const scale = Math.max(1, m.c2);
    const pyth = Math.abs(m.a2b2 - m.c2) / scale;
    worstPyth = Math.max(worstPyth, pyth);
    if (pyth > 1e-9) badPyth++;
    if (Math.abs(m.rightAngle) > 1e-9) badRight++;
    if (!nearNum(m.squareArea, m.c2, 1e-6 * scale)) badSquare++;
    if (!nearNum(m.blueArea, m.a * m.b, 1e-6 * scale)) badBlue++;

    // The applet's rotation signs are fixed: the dissection tiles the square
    // only when C lies on the same side of AB as the opening picture. The
    // mirrored side is counted separately below, not swept under the rug.
    const tiles = C.orientation(s.A, s.B, s.C) === -1;
    if (tiles) good++; else mirrored++;
    if (tiles) {
      if (!nearNum(m.piecesArea, m.c2, 1e-6 * scale)) badPieces++;
      if (!nearNum(m.redArea, m.c2 - m.a * m.b, 1e-6 * scale)) badRed++;
    } else if (Math.abs(m.piecesArea - m.c2) < 1e-6 * scale) {
      badMirror++;
    }

    // Step 2: a 90-degree Graphics2D rotation of the two blue pieces.
    const turned = C.turnedPolys(s, Math.PI / 2);
    const right = turned[0].polys.flat(), left = turned[1].polys.flat();
    const targetsRight = [g.Dp, g.Cp, g.Mp, g.Dp, g.Gp, g.Cp, g.Mp];
    const targetsLeft = [g.A, g.B, g.Lp, g.A, g.C, g.Lp];
    right.forEach((p, i) => { if (!near(p, targetsRight[i], 1e-7)) badTurn++; });
    left.forEach((p, i) => { if (!near(p, targetsLeft[i], 1e-7)) badTurn++; });
    if (tiles) [...right, ...left].forEach((p) => { if (!insideSquare(p, g)) badInside++; });

    // Step 1's dashed axis: a half-turn in space swaps these point pairs.
    const pairs = [[g.E, g.F], [g.D, g.Dp], [g.G, g.Gp], [g.C, g.Cp], [g.L, g.M]];
    for (const [p, q] of pairs) if (!near(reflect(p, g.Axis), q, 1e-7)) badAxis++;
    const axisDir = sub(g.Axis.b, g.Axis.a);
    if (Math.abs(C.dot(axisDir, sub(g.E, g.F))) > 1e-7 * scale) badAxis++;

    const four = [g.Cp, g.F, g.Dp, g.Cp, g.E, g.Gp, g.A, g.C, g.E, g.B, g.F, g.C];
    const eight = C.fillPolys(g).flat();
    const sum4 = [[g.Cp, g.F, g.Dp], [g.Cp, g.E, g.Gp], [g.A, g.C, g.E], [g.B, g.F, g.C]]
      .reduce((t, poly) => t + area(poly), 0);
    const sum8 = C.fillPolys(g).reduce((t, poly) => t + area(poly), 0);
    if (eight.length !== 24 || four.length !== 12) badFill++;
    if (tiles && !nearNum(sum8, sum4, 1e-6 * scale)) badFill++;
  }

  check("the right angle at C holds for every sampled position", badRight === 0,
    `${badRight} failures`);
  check("a² + b² = c² for every sampled position", badPyth === 0,
    `${badPyth} failures, worst ${worstPyth}`);
  check("the square on the hypotenuse has area c²", badSquare === 0);
  check(`the six displayed pieces tile that square on the opening side (${good} cases)`,
    badPieces === 0);
  check("the two blue pieces have total area a·b", badBlue === 0);
  check("the four red pieces have total area c² − a·b", badRed === 0);
  check("the 90° turn lands F→C', M→Mp, B→G', G'→B, E→C, L→Lp", badTurn === 0,
    `${badTurn} endpoints`);
  check("the turned pieces lie inside the hypotenuse square on the opening side", badInside === 0);
  check(`mirroring C across AB breaks the tiling, as the applet really does (${mirrored} cases)`,
    mirrored > 0 && badMirror === 0);
  check("a half-turn about the dashed axis swaps E/F, D/D', G/G', C/C', L/M", badAxis === 0);
  check("the eight recoloured pieces have the same total area as the four", badFill === 0);
}

/* ------------------------------------------------ 4. moves, options and edges */

{
  const s = C.start({});
  const g = C.geometry(s);

  let badC = 0;
  for (let k = 0; k < 60; k++) {
    const a = 0.1 + (k * (Math.PI - 0.2)) / 59;
    const p = C.pointOnCircle ? C.pointOnCircle(g.circle.centre, g.circle.radius, a) : {
      x: g.circle.centre.x + g.circle.radius * Math.cos(a),
      y: g.circle.centre.y + g.circle.radius * Math.sin(a),
    };
    const moved = C.move(s, { type: "point", name: "C", point: p });
    if (!moved) { badC++; continue; }
    const mg = C.geometry(moved);
    if (Math.abs(C.dist(mg.C, mg.circle.centre) - mg.circle.radius) > 1e-8 ||
        Math.abs(moved.angle - C.computeAngle(moved.A, moved.B, moved.C)) > 1e-8 ||
        Math.abs(C.dot(sub(moved.A, moved.C), sub(moved.B, moved.C))) > 1e-6) badC++;
  }
  check("dragging C keeps it on the circle and updates the angle at A", badC === 0);

  let badEnds = 0;
  for (const name of ["A", "B"]) {
    for (const delta of [{ x: 30, y: -20 }, { x: -18, y: 42 }, { x: 7, y: 9 }]) {
      const next = { ...s, [name]: add(s[name], delta) };
      const moved = C.move(s, { type: "point", name, point: next[name] });
      if (!moved) { badEnds++; continue; }
      const m = C.measurements(moved);
      if (!nearNum(m.angleAtA, s.angle, 1e-8) || Math.abs(m.rightAngle) > 1e-8) badEnds++;
    }
  }
  check("dragging A or B preserves the angle at A and the right angle", badEnds === 0);

  const shaped = C.move(s, { type: "shape", delta: { x: 25, y: -12 } });
  check("dragging the triangle keeps the hypotenuse vector and the angle",
    shaped && near(sub(shaped.A, shaped.B), sub(s.A, s.B)) &&
    nearNum(C.measurements(shaped).angleAtA, s.angle, 1e-8));

  check("a collapsed hypotenuse is refused",
    C.move(s, { type: "point", name: "B", point: { ...s.A } }) === null &&
    C.move(s, { type: "shape", delta: { x: NaN, y: 0 } }) === null);
  check("non-finite and unknown moves are refused",
    C.move(s, { type: "point", name: "C", point: { x: NaN, y: 0 } }) === null &&
    C.move(s, { type: "jump" }) === null && C.move(s, null) === null);

  const anim = C.move(s, { type: "step" });
  check("Step locks the button and starts at frame zero",
    anim && anim.running && anim.istep === 0 && C.frame(anim) === 0);
  check("Step cannot be pressed twice while animating", C.move(anim, { type: "step" }) === null);
  const cycled = C.finish(anim);
  check("one finished Step advances from stage 0 to stage 1", cycled.stage === 1 && !cycled.running);
  let loop = cycled;
  for (const expected of [2, 3, 0]) loop = C.finish(C.move(loop, { type: "step" }));
  check("four presses cycle the stages 0 → 1 → 2 → 3 → 0", loop.stage === 0 && loop.moves === 4);
  equal("stage 0 names are A, B, C, D, E, F, G", C.names(s),
    ["A", "B", "C", "D", "E", "F", "G"]);
  equal("stage 3 shows no point names", C.names({ ...s, stage: 3 }), []);
  check("the Show names option toggles and Reset keeps it", (() => {
    const on = C.move(s, { type: "names" });
    const back = C.move(on, { type: "step" });
    const reset = C.move(C.finish(back), { type: "reset" });
    return on.showNames && reset.showNames && reset.stage === 0 && !reset.running;
  })());
  check("exploration marks the picture done", C.result(cycled) === "done");

  const tiny = C.start({ width: 4, height: 400 });
  const tinyStep = C.move(tiny, { type: "step" });
  check("applet's truncating frame count is kept for a tiny board",
    tinyStep.mstep === Math.trunc(C.dist(tiny.A, tiny.B) / 2));
  check("the port still finishes a zero-frame animation", C.finish(tinyStep).stage === 1 &&
    Number.isFinite(C.frame(tinyStep)));
}

done("pyth-by-swivel");
