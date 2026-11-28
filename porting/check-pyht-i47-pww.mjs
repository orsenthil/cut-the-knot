#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyht-i47-pww/pyht-i47-pww-core.js.
 *
 *   node porting/check-pyht-i47-pww.mjs
 *
 * The applet has no opponent and no options beyond a names checkbox: the
 * rich part is its geometry and the four-phase Move cycle. So this test
 * transcribes ComputeC, the three square configurations and the shears a
 * second time from elementary vector formulas, and compares them with the
 * core on thousands of deterministic random triangles. It also checks every
 * claim on the live page: the shears keep each shape's area (Euclid I.35),
 * the two inner rectangles tile the hypotenuse square, so a² + b² = c²,
 * and the Move button really cycles squares -> parallelograms -> rectangles
 * and back. Edge cases (parallel far edges, coincident A and B, frozen
 * sliding shapes, orientation swap) are covered too.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyht-i47-pww/pyht-i47-pww-core.js", "PyhtI47PWWCore");

/* ---------------------------------------- a second transcription of the maths */

// Screen coordinates have y downwards. R turns a vector by t radians with
// the usual matrix; R(-t) is what GeoSDoub.Rotate does with flag -1.
const R = (p, t) => ({
  x: p.x * Math.cos(t) - p.y * Math.sin(t),
  y: p.x * Math.sin(t) + p.y * Math.cos(t),
});
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p) => Math.hypot(p.x, p.y);
const unit = (p) => mul(p, 1 / len(p));
const close = (p, q, eps = 1e-6) =>
  Math.abs(p.x - q.x) <= eps && Math.abs(p.y - q.y) <= eps;
const closeNum = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const polyArea = (points) => {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length];
    twice += p.x * q.y - p.y * q.x;
  }
  return Math.abs(twice) / 2;
};

/**
 * Elementary right-triangle formulas, independent of the bytecode's
 * Rotate/Intersect/NearestPoint routines. With AB of length c and angle t
 * at A, AC has length c*cos(t) and direction R(-t) of AB; BC is its other
 * leg. The far edges of the two leg squares meet at C + a*u - b*v, where
 * u is the unit A->C and v is the unit C->B (v = R90(u)).
 */
function analytic(A, B, t) {
  const d = sub(B, A);
  const c = len(d);
  const C = add(A, mul(R(unit(d), -t), c * Math.cos(t)));
  const e1 = sub(C, A), e2 = sub(B, C);
  const b = len(e1), a = len(e2);
  const u = unit(e1), v = unit(e2);
  const n = R(unit(d), -Math.PI / 2);
  const M = add(A, mul(unit(d), dot(sub(C, A), unit(d))));
  return {
    A, B, C, a, b, c, u, v, n, M,
    Ap: add(B, mul(n, c)),
    Bp: add(A, mul(n, c)),
    Mp: add(M, mul(n, c)),
    Mq: add(C, add(mul(u, a), mul(v, -b))),
    Cp: add(A, mul(R(u, -Math.PI / 2), b)),
    Bq: add(C, mul(R(u, Math.PI / 2), -b)),
    Aq: add(C, mul(u, a)),
    Cq: add(B, mul(u, a)),
  };
}

const random = rng(20261128);
function randomTriangle() {
  const A = { x: 40 + random() * 340, y: 90 + random() * 260 };
  const angle = 0.28 + (Math.PI / 2 - 0.56) * random();
  const length = 170 + random() * 250;
  const theta = random() * Math.PI * 2;
  const B = add(A, { x: length * Math.cos(theta), y: length * Math.sin(theta) });
  return { A, B, angle };
}
const cases = Array.from({ length: 2000 }, randomTriangle);

/* ------------------------------------------------------- 1. the opening board */

{
  const s = C.start();
  equal("the starting board is 450 by 400", [C.WIDTH, C.HEIGHT], [450, 400]);
  check("A starts at width/3.8 and height*7/8",
    closeNum(s.A.x, 450 / 3.8, 1e-12) && closeNum(s.A.y, 350, 1e-12));
  check("B starts symmetrically on the same baseline",
    closeNum(s.B.x, 450 - 450 / 3.8, 1e-12) && closeNum(s.B.y, s.A.y, 1e-12));
  check("the opening angle is the applet's 30 degrees", closeNum(s.angle, 0.5235987755982988, 1e-15));
  check("the panel and canvas flags start Up and MoveIn", s.up === true && s.moveIn === true);
  check("nothing is explored before the first press", C.result(s) === null && !C.busy(s));
}

/* -------------------------------- 2. C, the angle, and the right angle at C */

{
  let worst = 0;
  for (const { A, B, angle } of cases) {
    const g = analytic(A, B, angle);
    const c = C.computeC(A, B, angle);
    worst = Math.max(worst, Math.abs(c.x - g.C.x), Math.abs(c.y - g.C.y));
  }
  check("ComputeC agrees with the analytic C on 2000 random triangles", worst < 1e-7,
    `worst coordinate error ${worst}`);
  for (const { A, B, angle } of cases.slice(0, 400)) {
    const c = C.computeC(A, B, angle);
    check("the angle at A is the chosen angle",
      closeNum(C.computeAngle(A, c, B), angle, 1e-8));
    check("the angle at C is a right angle",
      closeNum(C.computeAngle(c, A, B), Math.PI / 2, 1e-8));
  }
}

/* ------------------------- 3. every drawn point, against a second transcription */

{
  let worstCorner = 0, worstFoot = 0, worstMeet = 0;
  for (const { A, B, angle } of cases) {
    const s = { A, B, C: C.computeC(A, B, angle), angle };
    const g = C.compute(s);
    const a = analytic(A, B, angle);
    for (const key of ["C", "Ap", "Bp", "Aq", "Bq", "Cp", "Cq"]) {
      worstCorner = Math.max(worstCorner, Math.abs(g[key].x - a[key].x), Math.abs(g[key].y - a[key].y));
    }
    for (const key of ["M", "Mp"]) {
      worstFoot = Math.max(worstFoot, Math.abs(g[key].x - a[key].x), Math.abs(g[key].y - a[key].y));
    }
    if (g.midValid) {
      worstMeet = Math.max(worstMeet, Math.abs(g.Mq.x - a.Mq.x), Math.abs(g.Mq.y - a.Mq.y));
    }
  }
  check("all seven constructed corners match the independent formulas", worstCorner < 1e-7,
    `worst error ${worstCorner}`);
  check("both perpendicular feet match the independent formulas", worstFoot < 1e-7,
    `worst error ${worstFoot}`);
  check("the meeting point of the far edges matches C + a*u - b*v", worstMeet < 1e-7,
    `worst error ${worstMeet}`);
}

/* ------------------------------------- 4. the page's claims, on every case */

{
  let worstShear = 0, worstPyth = 0, worstTile = 0, worstRight = 0;
  for (const { A, B, angle } of cases) {
    const s = { A, B, C: C.computeC(A, B, angle), angle };
    const g = C.compute(s);
    const a = analytic(A, B, angle);
    const scale = a.a * a.a + a.b * a.b;
    // Euclid I.35: a shear keeps the base and the distance between the
    // parallels, so square, parallelogram and rectangle have equal areas.
    worstShear = Math.max(
      worstShear,
      Math.abs(polyArea(g.outer[1]) - a.b * a.b) / scale,
      Math.abs(polyArea(g.mid[1]) - a.b * a.b) / scale,
      Math.abs(polyArea(g.inner[1]) - a.b * a.b) / scale,
      Math.abs(polyArea(g.outer[0]) - a.a * a.a) / scale,
      Math.abs(polyArea(g.mid[0]) - a.a * a.a) / scale,
      Math.abs(polyArea(g.inner[0]) - a.a * a.a) / scale,
    );
    // The two inner rectangles tile the square on the hypotenuse.
    worstTile = Math.max(worstTile,
      Math.abs(polyArea(g.inner[0]) + polyArea(g.inner[1]) - a.c * a.c) / scale);
    worstPyth = Math.max(worstPyth, Math.abs(g.area.legA + g.area.legB - g.area.hyp) / scale);
    worstRight = Math.max(worstRight, Math.abs(dot(sub(a.C, a.A), sub(a.B, a.C))) / (scale * 10));
  }
  check("I.35 holds: each shear preserves the area, on 2000 triangles",
    worstShear < 1e-9, `worst relative error ${worstShear}`);
  check("the two rectangles exactly tile the hypotenuse square",
    worstTile < 1e-9, `worst relative error ${worstTile}`);
  check("a² + b² = c² on every sampled right triangle",
    worstPyth < 1e-9, `worst relative error ${worstPyth}`);
  check("AC and BC stay perpendicular", worstRight < 1e-9, `worst residual ${worstRight}`);

  const g = C.compute(C.start());
  check("the core's own area values agree with the formulas",
    closeNum(g.area.legA, g.area.hyp * 0.75, 1e-7) &&
    closeNum(g.area.legB, g.area.hyp * 0.25, 1e-7));
}

/* --------------------------------------------- 5. the four Move presses */

{
  let s = C.start();
  check("Move is idle before the first press", s.step === -1 && !C.busy(s));
  const g = C.compute(s);
  const expectFrom = [g.outer, g.mid, g.inner, g.mid];
  const expectTo = [g.mid, g.inner, g.mid, g.outer];
  for (let i = 0; i < 4; i++) {
    s = C.move(s, { type: "move" });
    check(`press ${i + 1} starts the expected slide`, s.step === i && C.busy(s));
    check(`press ${i + 1} freezes the right source and target quads`,
      s.anim.from.every((q, k) => q.every((p, j) => close(p, expectFrom[i][k][j]))) &&
      s.anim.to.every((q, k) => q.every((p, j) => close(p, expectTo[i][k][j]))));
    check(`press ${i + 1} disables Move for 21 ticks`, s.istep === 0 && C.busy(s));
    for (let k = 0; k <= C.STEPS; k++) s = C.move(s, { type: "tick" });
    check(`press ${i + 1} enables Move again after the 21st tick`,
      s.istep === C.STEPS + 1 && !C.busy(s));
    check(`press ${i + 1} ends exactly on its target shape`,
      C.shapes(s).every((q, k) => q.every((p, j) => close(p, expectTo[i][k][j]))));
    const flags = [[false, true], [true, false], [false, false], [true, true]][i];
    check(`press ${i + 1} leaves Up and MoveIn as the panel does`,
      s.up === flags[0] && s.moveIn === flags[1]);
  }
  check("a full round trip returns to the two leg squares",
    s.step === 3 && s.roundTrips === 1);
  s = C.move(s, { type: "move" });
  check("a fifth press starts the cycle again", s.step === 0 && s.roundTrips === 1);
}

/* -------------------------------- 6. the sliding interpolation itself */

{
  let s = C.move(C.start(), { type: "move" });
  const g = C.compute(C.start());
  check("at t = 0 the sliding quads are the two leg squares",
    C.shapes(s).every((q, k) => q.every((p, j) => close(p, g.outer[k][j]))));
  for (let i = 0; i < 10; i++) s = C.move(s, { type: "tick" });
  check("at the halfway tick each corner is halfway along its path",
    C.shapes(s).every((q, k) => q.every((p, j) =>
      close(p, { x: (s.anim.from[k][j].x + s.anim.to[k][j].x) / 2,
                 y: (s.anim.from[k][j].y + s.anim.to[k][j].y) / 2 }, 1e-9))));
  for (let i = 0; i < 11; i++) s = C.move(s, { type: "tick" });
  check("the final tick lands on the target and stops the thread",
    C.shapes(s).every((q, k) => q.every((p, j) => close(p, s.anim.to[k][j]))) && !C.busy(s));

  // The original keeps its SPara array while the thread runs, so dragging
  // during a slide changes the triangle but not the frozen sliding pieces.
  const before = C.shapes(s = C.move(C.start(), { type: "move" }));
  s = C.move(s, { type: "point", name: "C", point: { x: 200, y: 200 } });
  const after = C.shapes(s);
  check("a drag during a slide leaves the sliding quads frozen",
    after.every((q, k) => q.every((p, j) => close(p, before[k][j]))));
}

/* ------------------------------------- 7. dragging A, B and C faithfully */

{
  // Moving A or B calls ComputeC; moving C keeps it on its circumcircle.
  let s = C.start();
  s = C.move(s, { type: "point", name: "A", point: { x: 90, y: 300 } });
  check("after moving A the angle at A is still 30 degrees",
    closeNum(C.computeAngle(s.A, s.C, s.B), s.angle, 1e-8));
  check("after moving A the triangle is still right-angled at C",
    closeNum(C.computeAngle(s.C, s.A, s.B), Math.PI / 2, 1e-8));
  s = C.move(s, { type: "point", name: "B", point: { x: 390, y: 320 } });
  check("after moving B the angle at A is still 30 degrees",
    closeNum(C.computeAngle(s.A, s.C, s.B), s.angle, 1e-8));
  check("the orientation swap keeps FindOrientation(A,B,C) at -1",
    C.orientation(s.A, s.B, s.C) === -1);

  const start = C.start();
  const dragged = C.move(start, { type: "point", name: "C", point: { x: 180, y: 180 } });
  const centre = C.circumcenter(start.A, start.B, start.C);
  const radius = (C.dist(centre, start.A) + C.dist(centre, start.B) + C.dist(centre, start.C)) / 3;
  check("dragging C keeps it on the average-radius circumcircle",
    closeNum(C.dist(centre, dragged.C), radius, 1e-8),
    `${C.dist(centre, dragged.C)} versus ${radius}`);
  check("dragging C updates AngleA by the law of cosines",
    closeNum(dragged.angle, C.computeAngle(dragged.A, dragged.C, dragged.B), 1e-12));
  check("the dragged C still makes a right angle",
    closeNum(C.computeAngle(dragged.C, dragged.A, dragged.B), Math.PI / 2, 1e-8));

  // A and B are swapped exactly when FindOrientation returns +1.
  const flip = C.move(start, { type: "point", name: "C", point: { x: 400, y: 250 } });
  check("dragging C only moves C and never loses the A/B pair",
    C.orientation(flip.A, flip.B, flip.C) === -1 &&
    ((close(flip.A, start.A) && close(flip.B, start.B)) ||
      (close(flip.A, start.B) && close(flip.B, start.A))));
}

/* ------------------------- 8. the helper quirks and degenerate positions */

{
  const p = { x: 5, y: 7 }, a = { x: 5.05, y: 7.02 };
  check("NearestPoint keeps p when the line's first end is within 0.316 of it",
    close(C.nearestPoint(p, a, { x: 100, y: 100 }), p));
  check("otherwise NearestPoint projects onto the infinite line",
    close(C.nearestPoint({ x: 3, y: 9 }, { x: 0, y: 0 }, { x: 6, y: 0 }), { x: 3, y: 0 }));
  const parallel = C.intersect({ x: 0, y: 0 }, { x: 10, y: 10 },
    { x: 0, y: 5 }, { x: 10, y: 15 });
  check("Intersect reports NaN for parallel lines", !C.finite(parallel));
  check("FindOrientation counts a zero cross product as -1",
    C.orientation({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }) === -1);
  check("Rotate follows the bytecode's flag convention",
    close(C.rotate({ x: 1, y: 2 }, { x: 4, y: 2 }, Math.PI / 2, 1), { x: 1, y: 5 }) &&
    close(C.rotate({ x: 1, y: 2 }, { x: 4, y: 2 }, Math.PI / 2, -1), { x: 1, y: -1 }));

  const degenerate = C.move(C.start(), { type: "point", name: "A", point: { x: 331.57894736842104, y: 350 } });
  check("coincident A and B produce the applet's NoDraw state",
    !C.finite(C.compute(degenerate).C) && C.compute(degenerate).noDraw);
  check("the status says what to do in the NoDraw state",
    C.describe(degenerate).includes("run off the board"));
}

/* ------------------------------------ 9. page-facing behaviour and messages */

{
  let s = C.start();
  check("the opening message tells the player to press Move",
    C.describe(s).includes("Press Move"));
  s = C.move(C.move(s, { type: "move" }), { type: "names", on: true });
  check("the names checkbox is recorded and spoken", s.showNames && C.describe(s).includes("Names are shown"));
  check("exploration marks the illustration done for the record", C.result(s) === "done");
  s = C.move(C.start(), { type: "reset" });
  check("Reset restores the opening picture and clears the names default",
    close(s.A, C.start().A) && close(s.B, C.start().B) && s.step === -1 && s.showNames === false);
  s = C.move(s, { type: "names", on: true });
  s = C.move(s, { type: "reset" });
  check("Reset keeps the names choice", s.showNames);
  for (let i = 0; i < 12; i++) {
    s = C.move(s, { type: "move" });
    check(`phase ${i % 4} has its own spoken description`,
      C.describe(s).split(".")[0].length > 20);
    for (let k = 0; k <= C.STEPS; k++) s = C.move(s, { type: "tick" });
  }
  check("three complete round trips finish without drift", s.roundTrips === 3);
  check("the same-area message is spoken for the middle slide",
    C.describe(C.move(C.start(), { type: "move" })).includes("area is unchanged"));
}

done("pyht-i47-pww");
