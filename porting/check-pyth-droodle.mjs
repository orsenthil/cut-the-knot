#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-droodle/pyth-droodle-core.js.
 *
 *   node porting/check-pyth-droodle.mjs
 *
 * What is checked:
 *  1. the opening triangle, the three constrained drags, the Triangle/Go/Stop
 *     checkbox group, Hint, Turn and Reset, and the "done" marker;
 *  2. a second, independent transcription of RotatingTrianglePD (AddPoint and
 *     DrawSquare), SquarePD's five water-fill branches and the water clip,
 *     compared with the core over a lattice and thousands of random positions
 *     at many rotation steps;
 *  3. the page's claims: three true squares with areas a², b², c², the
 *     Pythagorean identity for right triangles only, a fixed pivot at the
 *     hypotenuse midpoint, and a water level through that pivot;
 *  4. an honest correction: the blue water's total area is NOT conserved as
 *     the wheel turns — the page's gadget suggests Pythagoras through the
 *     square areas, not through a conserved quantity;
 *  5. edges: zero and negative legs, mirrored triangles, tiny/huge sizes,
 *     Step far past a full turn, and refused moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-droodle/pyth-droodle-core.js", "PythDroodleCore");

const near = (u, v, tol) => Math.abs(u - v) <= tol;
const close = (p, q, tol) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const vsub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const vdot = (p, q) => p.x * q.x + p.y * q.y;
const vcross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
const area = (points) => {
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length];
    s += p.x * q.y - p.y * q.x;
  }
  return Math.abs(s / 2);
};
const at = (A, B, Cc, extra) => ({
  A: { ...A }, B: { ...B }, C: { ...Cc },
  mode: "go", demo: true, rt: true, running: true, water: true, step: 0,
  moves: 0, explored: false, last: "", ...(extra || {}),
});
/** Right triangle at B: A shares B's row, C shares B's column. */
const right = (B, ax, cy) => at({ x: B.x + ax, y: B.y }, B, { x: B.x, y: cy });

/* ---------- 1. second transcription, straight from the applet's bytecode ---------- */

function refLen(p, q) {
  const dx = q.x - p.x, dy = q.y - p.y;
  return Math.sqrt(dx * dx + dy * dy);
}
function refFoot(r, p, q) {                       // GeoSDoub.NearestPoint
  const dx = q.x - p.x, dy = q.y - p.y;
  const t = ((r.x - p.x) * dx + (r.y - p.y) * dy) / (dx * dx + dy * dy);
  return { x: p.x + t * dx, y: p.y + t * dy };
}
function refSquare(p, q, r) {                     // RotatingTrianglePD.DrawSquare
  const foot = refFoot(r, p, q);
  const k = refLen(p, q) / refLen(foot, r);
  const ux = k * (foot.x - r.x), uy = k * (foot.y - r.y);
  return [{ x: p.x, y: p.y }, { x: q.x, y: q.y },
    { x: q.x + ux, y: q.y + uy }, { x: p.x + ux, y: p.y + uy }];
}
function refRotate(p, center, theta) {            // AddPoint(sin, cos) in Draw
  const s = Math.sin(theta), c = Math.cos(theta);
  const dx = p.x - center.x, dy = p.y - center.y;
  return { x: center.x + c * dx + s * dy, y: center.y - s * dx + c * dy };
}
/** SquarePD.Draw's branch selection, written out from the five Fill... methods. */
function refBranch(square, H) {
  let top = 0, bottom = 0, left = 0;
  for (let i = 1; i < 4; i++) {
    if (square[i].y < square[top].y) top = i;
    if (square[i].y > square[bottom].y) bottom = i;
    if (square[i].x < square[left].x) left = i;
  }
  if (square[bottom].y < H) return "empty";
  if (square[top].y >= H - 1) return "full";
  if (square[left].y > H) return "bottom5";
  if (square[(left + 2) % 4].y > H) return "other4";
  if (square[(top + 1) % 4].y < H) return "bottom3";
  return "bottom4";
}
/** The clipped polygon below y = H, from a different edge loop than the core. */
function refClip(square, H) {
  const part = [];
  for (let i = 0; i < 4; i++) {
    const a = square[i], b = square[(i + 1) % 4];
    const aIn = a.y >= H, bIn = b.y >= H;
    if (!aIn && !bIn) continue;
    if (aIn && bIn) { part.push({ ...b }); continue; }
    const t = (H - a.y) / (b.y - a.y);
    const cut = { x: a.x + t * (b.x - a.x), y: H };
    if (aIn) part.push(cut);
    else { part.push(cut); part.push({ ...b }); }
  }
  return part;
}
function refGeometry(s) {
  const center = {
    x: Math.trunc((s.A.x + s.C.x) / 2),
    y: Math.trunc((s.A.y + s.C.y) / 2),
  };
  const theta = 0.030500899549415466 * (s.demo && s.rt ? Math.max(0, s.step) : 0);
  const p = [s.A, s.B, s.C].map((u) => refRotate(u, center, theta));
  const squares = [refSquare(p[0], p[1], p[2]), refSquare(p[1], p[2], p[0]),
    refSquare(p[2], p[0], p[1])];
  return {
    center, theta, rotated: p, squares,
    water: squares.map((sq) => refClip(sq, center.y)),
    branches: squares.map((sq) => refBranch(sq, center.y)),
  };
}

/* ------------------------------- the samples ------------------------------- */

const samples = [];
for (const bx of [40, 120, 275, 430, 500]) {
  for (const by of [40, 120, 250, 370, 460]) {
    for (const ax of [-80, -20, 20, 50, 120, 260]) {
      for (const cy of [20, 90, 205, 320, 460]) {
        samples.push(right({ x: bx, y: by }, ax, cy));
      }
    }
  }
}
const random = rng(7196);
for (let i = 0; i < 2000; i++) {
  samples.push(at(
    { x: random() * 550, y: random() * 500 },
    { x: random() * 550, y: random() * 500 },
    { x: random() * 550, y: random() * 500 },
  ));
}
const STEPS = [0, 1, 7, 23, 60, 137, 300];

/* ---------------------------------- rules ---------------------------------- */

{
  const s = C.start({});
  equal("the opening corners are the applet's (W±a)/2, (H±b)/2 construction",
    [s.A, s.B, s.C], [{ x: 250, y: 295 }, { x: 300, y: 295 }, { x: 300, y: 205 }]);
  check("the opening legs are 50 and 90 and the right angle is at B",
    C.dist(s.A, s.B) === 50 && C.dist(s.B, s.C) === 90 &&
    C.dot(C.sub(s.A, s.B), C.sub(s.C, s.B)) === 0);
  check("a fresh illustration has neither won nor lost", C.result(s) === null);
  equal("the controls mirror Triangle / Go / Stop, Hint, Turn and Reset",
    C.legalMoves(s).map((m) => m.type + (m.name || m.mode || "")),
    ["pointA", "pointB", "pointC", "modetriangle", "modego", "modestop",
      "water", "step", "reset"]);

  // RightTrianglePD.UpdateRef's three cases, including B carrying the triangle.
  const mA = C.move(s, { type: "point", name: "A", point: { x: 180, y: 210 } });
  check("dragging A moves A and B's row, leaving B.x and C fixed",
    mA.A.x === 180 && mA.A.y === 210 && mA.B.x === s.B.x && mA.B.y === 210 &&
    mA.C.x === s.C.x && mA.C.y === s.C.y);
  const mB = C.move(s, { type: "point", name: "B", point: { x: 330, y: 200 } });
  check("dragging B translates the whole triangle",
    mB.A.x === s.A.x + 30 && mB.A.y === s.A.y - 95 &&
    mB.B.x === 330 && mB.B.y === 200 &&
    mB.C.x === s.C.x + 30 && mB.C.y === s.C.y - 95);
  const mC = C.move(s, { type: "point", name: "C", point: { x: 330, y: 60 } });
  check("dragging C moves C and B's column, leaving A and B.y fixed",
    mC.C.x === 330 && mC.C.y === 60 && mC.B.x === 330 && mC.B.y === s.B.y &&
    mC.A.x === s.A.x && mC.A.y === s.A.y);
  check("all three drags keep the right angle at B",
    [mA, mB, mC].every((m) => m.A.y === m.B.y && m.C.x === m.B.x));
  check("bad moves are refused without changing the picture",
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 2 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null &&
    C.move(s, { type: "mode", mode: "maybe" }) === null &&
    C.move(s, { type: "step", n: 1.5 }) === null && C.move(null, { type: "reset" }) === null);

  // PythDroodlePanel.itemStateChanged, including its Stop-from-Triangle quirk.
  const go = C.move(s, { type: "mode", mode: "go" });
  check("Go starts the demo and creates a rotor at step 0",
    go.demo && go.rt && go.running && go.step === 0);
  const turned = C.move(go, { type: "step" });
  const stopped = C.move(turned, { type: "mode", mode: "stop" });
  check("Stop pauses the wheel but keeps the rotor and its angle",
    !stopped.running && stopped.demo && stopped.rt && stopped.step === 1);
  const again = C.move(stopped, { type: "mode", mode: "go" });
  check("Go again continues from the same rotor instead of rebuilding it",
    again.rt && again.running && again.step === 1);
  const triangle = C.move(again, { type: "mode", mode: "triangle" });
  check("Triangle clears the rotor and the rotation", !triangle.demo &&
    !triangle.rt && !triangle.running && triangle.step === 0);
  const stopFirst = C.move(s, { type: "mode", mode: "stop" });
  check("the applet's leftover quirk is kept: Stop from Triangle paints a triangle",
    stopFirst.mode === "stop" && !stopFirst.demo && !stopFirst.rt);
  const hint = C.move(stopFirst, { type: "water", on: true });
  check("Hint only takes effect where the panel enables it (outside Triangle)",
    hint.water && !s.water && hint.mode === "stop");
  const hintThenTriangle = C.move(hint, { type: "mode", mode: "triangle" });
  check("switching back to Triangle keeps the Hint setting but disables the rotor",
    hintThenTriangle.water && !hintThenTriangle.demo && C.compute(hintThenTriangle).water.every((p) => p.length > 0));
  check("any move marks the illustration explored, and so does Reset",
    [mA, go, stopped, hint, C.move(mA, { type: "reset" })].every((m) => C.result(m) === "done") &&
    mA.moves === 1 && C.move(mA, { type: "reset" }).moves === 2);
  const reset = C.move(again, { type: "reset" });
  check("Reset restores the opening corners and angle but keeps the chosen mode and Hint",
    reset.A.x === C.START.A.x && reset.B.y === C.START.B.y &&
    reset.C.y === C.START.C.y && reset.step === 0 && reset.mode === "go" &&
    reset.water === again.water);
  check("a step while Triangle is selected does not produce a rotor",
    C.move(s, { type: "step" }).step === 0);
}

/* ----------------- 2. the second transcription, over every sample ----------------- */

{
  let pointDiffs = 0, waterDiffs = 0, branchDiffs = 0, worst = 0;
  let degenerate = 0;
  let cases = 0;
  for (const s of samples) {
    for (const step of STEPS) {
      const cur = { ...s, step };
      const g = C.compute(cur);
      const ref = refGeometry(cur);
      cases++;
      // A zero leg makes the applet divide by |foot - r| = 0, so the Java
      // construction itself produces infinities there. Both must agree.
      if (!g || !g.finiteGeometry) {
        if (!ref.squares.flat().every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) degenerate++;
        else pointDiffs++;
        continue;
      }
      const tol = Math.max(1e-8, 1e-11 * Math.max(g.R, 1));
      if (!close(g.center, ref.center, tol) || !near(g.angle, ref.theta, tol)) pointDiffs++;
      for (let i = 0; i < 3; i++) {
        if (!close(g.rotated[i], ref.rotated[i], tol)) pointDiffs++;
        for (let j = 0; j < 4; j++) {
          const p = g.squares[i][j], q = ref.squares[i][j];
          if (!close(p, q, tol)) pointDiffs++;
          worst = Math.max(worst, Math.abs(p.x - q.x), Math.abs(p.y - q.y));
        }
        if (g.branches[i] !== ref.branches[i]) branchDiffs++;
        if (!near(area(g.water[i]), area(ref.water[i]), tol * Math.max(g.R * g.R, 1))) waterDiffs++;
        if (g.water[i].length !== ref.water[i].length) waterDiffs++;
      }
    }
  }
  check(`the second transcription matches the core at all ${cases} position/angle cases`,
    pointDiffs === 0, `${pointDiffs} differences, worst coordinate error ${worst.toExponential(2)}`);
  check(`both agree on all ${degenerate} zero-leg cases (the applet divides by zero there too)`,
    pointDiffs === 0 && degenerate === 210, `${degenerate} degenerate, ${pointDiffs} differences`);
  check("the clipped water polygons agree point-count and area with the transcription",
    waterDiffs === 0, `${waterDiffs} differences`);
  check("SquarePD's five fill branches are transcribed faithfully", branchDiffs === 0,
    `${branchDiffs} branch differences`);
}

/* -------------------------- 3. every page claim -------------------------- */

{
  let notSquare = 0, notArea = 0, notIdentity = 0, rightFailed = 0;
  let notRigid = 0, wrongLevel = 0, wrongPivot = 0, outside = 0;
  let checked = 0;
  for (const s of samples) {
    const g = C.compute(s);
    const f = C.facts(s);
    if (!g || !f || !g.finiteGeometry) continue;
    const tol = Math.max(1e-7, 1e-10 * Math.max(g.R, 1));
    for (let i = 0; i < 3; i++) {
      const sq = g.squares[i];
      const sides = [0, 1, 2, 3].map((j) => len(sq[j], sq[(j + 1) % 4]));
      for (let j = 0; j < 4; j++) {
        const turn = vcross(vsub(sq[(j + 1) % 4], sq[j]), vsub(sq[(j + 2) % 4], sq[(j + 1) % 4]));
        if (!near(sides[j], sides[0], tol) || !near(Math.abs(turn), sides[0] * sides[0], tol * sides[0] * sides[0])) notSquare++;
      }
      if (!near(f.squareAreas[i], sides[0] * sides[0], tol * sides[0] * sides[0])) notArea++;
      // Every water vertex must lie inside its square (or on its edge).
      const sign = Math.sign(vcross(vsub(sq[1], sq[0]), vsub(sq[2], sq[1])));
      for (const p of g.water[i]) {
        for (let j = 0; j < 4; j++) {
          const edge = vsub(sq[(j + 1) % 4], sq[j]);
          if (sign * vcross(edge, vsub(p, sq[j])) < -tol) outside++;
        }
      }
    }
    if (g.center.x !== Math.trunc((s.A.x + s.C.x) / 2) ||
        g.center.y !== Math.trunc((s.A.y + s.C.y) / 2)) wrongPivot++;
    if (g.waterLevel !== g.center.y) wrongLevel++;
    if (!near(g.R, len(s.A, s.C) / 2, tol)) wrongPivot++;
    // A rigid rotation cannot change any side length or square area.
    const fixed = C.compute({ ...s, step: s.step + 37 });
    if (!near(len(g.rotated[0], g.rotated[1]), len(fixed.rotated[0], fixed.rotated[1]), tol) ||
        !near(f.squareAreas[0], C.facts({ ...s, step: s.step + 37 }).squareAreas[0], tol * f.squareAreas[0])) notRigid++;
    if (s.A.y === s.B.y && s.C.x === s.B.x) {
      checked++;
      if (Math.abs(f.identity) > tol * f.c * f.c || Math.abs(f.rightDot) > tol * f.c * f.c) notIdentity++;
      if (!near(f.squareAreas[0] + f.squareAreas[1], f.squareAreas[2], tol * f.c * f.c)) rightFailed++;
    }
  }
  check("all three figures really are squares, at every sampled angle", notSquare === 0,
    `${notSquare} failed sides/corners`);
  check("each square has area equal to its side squared", notArea === 0, `${notArea} failures`);
  check("a right angle at B is kept through all three drags", rightFailed === 0,
    `${rightFailed} of ${checked} right triangles failed`);
  check(`a² + b² = c² on all ${checked} right-triangle samples`, notIdentity === 0,
    `${notIdentity} failures`);
  check("rotation is rigid: lengths and square areas do not change", notRigid === 0,
    `${notRigid} failures`);
  check("the pivot stays at the midpoint of the hypotenuse and the water line goes through it",
    wrongPivot === 0 && wrongLevel === 0, `${wrongPivot} pivot, ${wrongLevel} level failures`);
  check("painted water never leaves its square", outside === 0, `${outside} stray vertices`);
}

/* --------- 4. the tempting but false claim: conserved water volume --------- */

{
  const s = C.start({ mode: "go", water: true });
  const totals = [];
  for (let step = 0; step < 210; step++) totals.push(C.facts({ ...s, step }).waterTotal);
  const lo = Math.min(...totals), hi = Math.max(...totals);
  check("the opening square areas are exactly 2500, 8100 and 10600",
    near(C.facts(s).squareAreas[0], 2500, 1e-8) &&
    near(C.facts(s).squareAreas[1], 8100, 1e-8) &&
    near(C.facts(s).squareAreas[2], 10600, 1e-8));
  check("the opening water is 2500 + 4050 + 2385 = 8935", near(totals[0], 8935, 1e-6),
    `got ${totals[0]}`);
  check("the water's total area changes as the wheel turns (no conserved quantity)",
    hi - lo > 1000, `range ${lo.toFixed(1)} .. ${hi.toFixed(1)}`);
  check("the square areas, unlike the water, keep satisfying a² + b² = c²",
    Math.abs(C.facts(s).identity) < 1e-9 && totals.every((_, i) =>
      Math.abs(C.facts({ ...s, step: i }).identity) < 1e-9));
  check("the identity fails for a non-right triangle, so the right angle matters",
    Math.abs(C.facts(at({ x: 200, y: 200 }, { x: 250, y: 240 }, { x: 300, y: 100 })).identity) > 100);
}

/* ---------------------------------- edges ---------------------------------- */

{
  const tie = right({ x: 275, y: 250 }, 90, 160);       // a = b = 90
  const gtie = C.compute(tie);
  check("the a = b tie builds finite squares", !!gtie && gtie.finiteGeometry &&
    near(len(gtie.A, gtie.B), len(gtie.B, gtie.C), 1e-9));
  const flatA = right({ x: 275, y: 250 }, 0, 160);
  const flatB = right({ x: 275, y: 250 }, 90, 250);
  check("zero-length legs do not throw; both transcriptions report a degenerate square",
    C.compute(flatA) !== null && C.compute(flatB) !== null &&
    !C.compute(flatA).finiteGeometry && !C.compute(flatB).finiteGeometry &&
    !refGeometry(flatA).squares.flat().every((p) => Number.isFinite(p.x)) &&
    !refGeometry(flatB).squares.flat().every((p) => Number.isFinite(p.x)));
  const mirrored = right({ x: 275, y: 250 }, -90, 340);
  const normal = right({ x: 275, y: 250 }, -90, 160);
  check("both orientations of the right triangle work",
    C.compute(mirrored).finiteGeometry && C.compute(normal).finiteGeometry &&
    near(C.facts(mirrored).identity, 0, 1e-9) && near(C.facts(normal).identity, 0, 1e-9));
  const tiny = at({ x: 100.001, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 100.0001 });
  const huge = at({ x: -5000, y: -5000 }, { x: 3000, y: -5000 }, { x: 3000, y: 5000 });
  check("tiny and huge triangles keep finite geometry",
    C.compute(tiny).finiteGeometry && C.compute(huge).finiteGeometry &&
    C.facts(tiny) !== null && C.facts(huge) !== null);
  for (const s of [tie, flatA, flatB, mirrored, normal, tiny, huge]) {
    const ref = refGeometry({ ...s, step: 89 });
    const g = C.compute({ ...s, step: 89 });
    const refFinite = ref.squares.flat().every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    check("the second transcription agrees at an edge: " +
      `A(${s.A.x},${s.A.y}) B(${s.B.x},${s.B.y}) C(${s.C.x},${s.C.y})`,
    (g.finiteGeometry && refFinite &&
      g.rotated.every((p, i) => close(p, ref.rotated[i], 1e-7)) &&
      g.squares.every((sq, i) => sq.every((p, j) => close(p, ref.squares[i][j], 1e-7)))) ||
      (!g.finiteGeometry && !refFinite));
  }
  check("Step past a whole turn stays finite and matches the sine/cosine transcription",
    (() => {
      const s = { ...C.start({ mode: "go" }), step: 100000 };
      const g = C.compute(s), ref = refGeometry(s);
      return g.finiteGeometry && close(g.rotated[0], ref.rotated[0], 1e-7) &&
        near(g.angle, ref.theta, 1e-9);
    })());
  check("clamping keeps a dragged handle on the board",
    (() => {
      const p = C.clampPoint({ x: -100, y: 900 });
      return p.x === C.EDGE && p.y === C.HEIGHT - C.EDGE && C.clampPoint({ x: NaN, y: 1 }) === null;
    })());
  check("compute and facts refuse a broken position", C.compute(null) === null &&
    C.compute({ A: { x: NaN, y: 0 }, B: C.START.B, C: C.START.C }) === null &&
    C.facts(null) === null);
}

done("pyth-droodle");
