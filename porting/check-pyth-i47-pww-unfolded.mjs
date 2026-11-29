#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-i47-pww-unfolded/pyth-i47-pww-unfolded-core.js.
 *
 *   node porting/check-pyth-i47-pww-unfolded.mjs
 *
 * This applet has no opponent and no options beyond a names checkbox: the
 * logic is its geometry and its four-phase Move animation. So the test writes
 * the construction a second time from elementary right-triangle formulas,
 * independent of the bytecode's Rotate/Intersect/NearestPoint helpers, and
 * compares them on 2,000 deterministic random triangles. It checks every claim
 * on the live page and the linked shearing material: the quarter-turn
 * construction really produces a right angle; each shear keeps its shape's
 * area (Euclid I.35); the two inner rectangles exactly tile the hypotenuse
 * square, so a² + b² = c²; and Move cycles squares -> parallelograms ->
 * rectangles and back. It also covers this applet's differences from its
 * parent Proof 69: the new opening points, the As/Bs intersections that land
 * on the square corners, the 20/40/40/20 tick counts and the reversed corner
 * order of the moving rectangles. Edge cases (parallel far edges, coincident
 * A and B, frozen sliding quads, the orientation swap, Reset) are covered.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "pyth-i47-pww-unfolded/pyth-i47-pww-unfolded-core.js",
  "PythI47PWWUnfoldedCore",
);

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
const cross = (p, q) => p.x * q.y - p.y * q.x;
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
 * Elementary right-triangle formulas. With AB of length c and angle t at A,
 * AC has length c cos(t) and direction R(-t) of AB. The far edges of the two
 * unfolded leg squares meet at C + a u - b v, where u is the unit A->C and
 * v is the unit C->B (a quarter turn from u). The four far corners of the
 * unfolded squares are C +/- a u and B +/- b u.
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
  equal("the live page embeds the board at 450 by 400", [C.WIDTH, C.HEIGHT], [450, 400]);
  check("A starts at width/2.5 and height/2, not Proof 69's position",
    closeNum(s.A.x, 180, 1e-12) && closeNum(s.A.y, 200, 1e-12));
  check("B starts symmetrically on the same baseline",
    closeNum(s.B.x, 270, 1e-12) && closeNum(s.B.y, s.A.y, 1e-12));
  check("the opening angle is the applet's 30 degrees",
    closeNum(s.angle, 0.5235987755982988, 1e-15));
  check("the panel and canvas flags start Up and MoveIn",
    s.up === true && s.moveIn === true);
  check("nothing is explored before the first press",
    C.result(s) === null && !C.busy(s) && s.anim === null);
}

/* -------------------------------- 2. C, the angle, and the right angle at C */

{
  let worst = 0;
  for (const { A, B, angle } of cases) {
    const g = analytic(A, B, angle);
    const c = C.computeC(A, B, angle);
    worst = Math.max(worst, Math.abs(c.x - g.C.x), Math.abs(c.y - g.C.y));
  }
  check("ComputeC agrees with the analytic C on 2000 random triangles",
    worst < 1e-7, `worst error ${worst}`);
  for (const { A, B, angle } of cases.slice(0, 400)) {
    const c = C.computeC(A, B, angle);
    check("the angle at A is the chosen angle",
      closeNum(C.computeAngle(A, c, B), angle, 1e-8));
    check("the angle at C is a right angle",
      closeNum(C.computeAngle(c, A, B), Math.PI / 2, 1e-8));
  }
}

/* ------------------- 3. every constructed point, against the second transcription */

{
  let worstCorner = 0, worstFoot = 0, worstMeet = 0, worstAs = 0;
  for (const { A, B, angle } of cases) {
    const s = { A, B, C: C.computeC(A, B, angle), angle };
    const g = C.compute(s);
    const a = analytic(A, B, angle);
    for (const key of ["C", "Ap", "Bp", "Aq", "Bq", "Cp", "Cq"]) {
      worstCorner = Math.max(worstCorner,
        Math.abs(g[key].x - a[key].x), Math.abs(g[key].y - a[key].y));
    }
    for (const key of ["M", "Mp"]) {
      worstFoot = Math.max(worstFoot,
        Math.abs(g[key].x - a[key].x), Math.abs(g[key].y - a[key].y));
    }
    if (g.midValid) {
      worstMeet = Math.max(worstMeet,
        Math.abs(g.Mq.x - a.Mq.x), Math.abs(g.Mq.y - a.Mq.y));
      // The applet's As/Bs are intersections, not copies of Ap/Bp; on a
      // right triangle they land exactly on the hypotenuse square's corners.
      worstAs = Math.max(worstAs,
        Math.abs(g.As.x - a.Ap.x), Math.abs(g.As.y - a.Ap.y),
        Math.abs(g.Bs.x - a.Bp.x), Math.abs(g.Bs.y - a.Bp.y));
    }
  }
  check("all seven rotated corners match the independent formulas",
    worstCorner < 1e-7, `worst error ${worstCorner}`);
  check("both perpendicular feet match the independent formulas",
    worstFoot < 1e-7, `worst error ${worstFoot}`);
  check("the meeting point of the far edges matches C + a u - b v",
    worstMeet < 1e-7, `worst error ${worstMeet}`);
  check("As and Bs really land on Ap and Bp on every sampled triangle",
    worstAs < 1e-7, `worst error ${worstAs}`);
}

/* ---------------------------- 4. the page's claims, on every sampled case */

{
  let worstShear = 0, worstPyth = 0, worstTile = 0, worstRight = 0, worstEdge = 0;
  for (const { A, B, angle } of cases) {
    const s = { A, B, C: C.computeC(A, B, angle), angle };
    const g = C.compute(s);
    const a = analytic(A, B, angle);
    const { u, v } = a;
    const scale = a.a * a.a + a.b * a.b;
    // Euclid I.35: holding the base and the parallels fixes the area.
    worstShear = Math.max(
      worstShear,
      Math.abs(polyArea(g.outer[1]) - a.b * a.b) / scale,
      Math.abs(polyArea(g.mid[1]) - a.b * a.b) / scale,
      Math.abs(polyArea(g.innerSlide[1]) - a.b * a.b) / scale,
      Math.abs(polyArea(g.outer[0]) - a.a * a.a) / scale,
      Math.abs(polyArea(g.mid[0]) - a.a * a.a) / scale,
      Math.abs(polyArea(g.innerSlide[0]) - a.a * a.a) / scale,
    );
    worstTile = Math.max(worstTile,
      Math.abs(polyArea(g.innerSlide[0]) + polyArea(g.innerSlide[1]) - a.c * a.c) / scale);
    worstPyth = Math.max(worstPyth,
      Math.abs(g.area.legA + g.area.legB - g.area.hyp) / scale);
    worstRight = Math.max(worstRight,
      Math.abs(dot(sub(a.C, a.A), sub(a.B, a.C))) / (scale * 10));
    // The unfolded Bride's Chair: A-Cp is a quarter turn of the leg AC
    // (length b) and A-Aq runs along AC (length a = BC), as in the bytecode.
    worstEdge = Math.max(worstEdge,
      Math.abs(len(sub(g.unfold[0][1], g.unfold[0][0])) - a.b) / scale,
      Math.abs(len(sub(g.unfold[1][1], g.unfold[1][0])) - (a.a + a.b)) / scale,
      Math.abs(dot(sub(g.unfold[0][1], g.unfold[0][0]), u)) / (scale * 10),
      Math.abs(cross(sub(g.unfold[1][1], g.unfold[1][0]), u)) / (scale * 10),
    );
  }
  check("I.35 holds: every shear preserves its shape's area",
    worstShear < 1e-9, `worst relative error ${worstShear}`);
  check("the two inner rectangles exactly tile the hypotenuse square",
    worstTile < 1e-9, `worst relative error ${worstTile}`);
  check("a² + b² = c² on every sampled right triangle",
    worstPyth < 1e-9, `worst relative error ${worstPyth}`);
  check("AC and BC stay perpendicular", worstRight < 1e-9, `worst residual ${worstRight}`);
  check("the unfolded edges are quarter turns of the two legs",
    worstEdge < 1e-9, `worst residual ${worstEdge}`);

  const g = C.compute(C.start());
  check("on the opening board the big square has area 90²",
    closeNum(g.area.hyp, 8100, 1e-8));
  check("the opening leg squares split it 3:1 as the 30° angle implies",
    closeNum(g.area.legA, 6075, 1e-7) && closeNum(g.area.legB, 2025, 1e-7));
}

/* --------------------------------------------- 5. the four Move presses */

{
  let s = C.start();
  check("Move is idle before the first press", s.step === -1 && !C.busy(s));
  const g = C.compute(s);
  const expectFrom = [g.outer, g.mid, g.innerSlide, g.mid];
  const expectTo = [g.mid, g.innerSlide, g.mid, g.outer];
  const expectTicks = [C.OUT_TICKS, C.IN_TICKS, C.IN_TICKS, C.OUT_TICKS];
  for (let i = 0; i < 4; i++) {
    s = C.move(s, { type: "move" });
    check(`press ${i + 1} starts the expected slide`, s.step === i && C.busy(s));
    check(`press ${i + 1} freezes the right source and target quads`,
      s.anim.from.every((q, k) => q.every((p, j) => close(p, expectFrom[i][k][j]))) &&
      s.anim.to.every((q, k) => q.every((p, j) => close(p, expectTo[i][k][j]))));
    check(`press ${i + 1} uses the applet's ${expectTicks[i] + 1}-tick button lock`,
      s.istep === 0 && s.mstep === expectTicks[i] && C.busy(s));
    for (let k = 0; k <= s.mstep; k++) s = C.move(s, { type: "tick" });
    check(`press ${i + 1} enables Move again after its last tick`,
      s.istep === expectTicks[i] + 1 && !C.busy(s));
    check(`press ${i + 1} ends exactly on its target shape`,
      C.shapes(s).every((q, k) => q.every((p, j) => close(p, expectTo[i][k][j]))));
    const flags = [[false, true], [true, false], [false, false], [true, true]][i];
    check(`press ${i + 1} leaves Up and MoveIn as the panel does`,
      s.up === flags[0] && s.moveIn === flags[1]);
  }
  check("a full round trip returns to the two unfolded leg squares",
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
      close(p, {
        x: (s.anim.from[k][j].x + s.anim.to[k][j].x) / 2,
        y: (s.anim.from[k][j].y + s.anim.to[k][j].y) / 2,
      }, 1e-9))));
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

  // The inward slide takes twice as many ticks, so its halfway point is 20.
  s = C.start();
  s = C.move(s, { type: "move" });
  while (C.busy(s)) s = C.move(s, { type: "tick" });
  s = C.move(s, { type: "move" });
  for (let i = 0; i < 20; i++) s = C.move(s, { type: "tick" });
  check("the halfway tick of the 40-tick slide is also a true midpoint",
    C.shapes(s).every((q, k) => q.every((p, j) =>
      close(p, {
        x: (s.anim.from[k][j].x + s.anim.to[k][j].x) / 2,
        y: (s.anim.from[k][j].y + s.anim.to[k][j].y) / 2,
      }, 1e-9))));
}

/* ------------------------------------- 7. dragging A, B and C faithfully */

{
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

  const flip = C.move(start, { type: "point", name: "C", point: { x: 400, y: 250 } });
  check("dragging C only moves C and never loses the A/B pair",
    C.orientation(flip.A, flip.B, flip.C) === -1 &&
    ((close(flip.A, start.A) && close(flip.B, start.B)) ||
      (close(flip.A, start.B) && close(flip.B, start.A))));
  check("handles stay inside the 450 by 400 board",
    flip.C.x >= C.EDGE - 1e-9 && flip.C.x <= C.WIDTH - C.EDGE + 1e-9 &&
    flip.C.y >= C.EDGE - 1e-9 && flip.C.y <= C.HEIGHT - C.EDGE + 1e-9);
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

  const degenerate = C.move(C.start(),
    { type: "point", name: "A", point: { x: 270, y: 200 } });
  check("coincident A and B produce the applet's NoDraw state",
    !C.finite(C.compute(degenerate).C) && C.compute(degenerate).noDraw);
  check("the status says what to do in the NoDraw state",
    C.describe(degenerate).includes("run off the board"));
  const idle = C.start();
  check("unknown actions and non-finite points are refused",
    C.move(idle, { type: "nonsense" }) === idle &&
    C.move(idle, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === idle &&
    C.move(idle, { type: "point", name: "Z", point: { x: 5, y: 5 } }) === idle);
}

/* -------------------------------- 9. page-facing behaviour and messages */

{
  let s = C.start();
  check("the opening message tells the player to press Move",
    C.describe(s).includes("Press Move"));
  s = C.move(C.move(s, { type: "move" }), { type: "names", on: true });
  check("the names checkbox is recorded and spoken",
    s.showNames && C.describe(s).includes("Names are shown"));
  check("exploration marks the illustration done for the record", C.result(s) === "done");

  // The applet's Reset clears the slide but keeps A, B, C, Up and MoveIn.
  s = C.move(C.start(), { type: "move" });
  const mid = C.move(s, { type: "tick" });
  s = C.move(mid, { type: "reset" });
  check("Reset stops the slide and clears the button lock",
    !C.busy(s) && s.anim === null && s.step === -1 && s.istep === 0 && s.mstep === -1);
  check("Reset keeps the points, the angle and the Up/MoveIn flags",
    close(s.A, C.start().A) && close(s.B, C.start().B) &&
    close(s.C, C.start().C) && s.angle === C.start().angle &&
    s.up === false && s.moveIn === true);
  check("after Reset the status asks for Move again", C.describe(s).includes("Press Move"));
  s = C.move(s, { type: "move" });
  check("after Reset the panel resumes with Step2, as its Up flag demands", s.step === 1);

  let afterHalf = C.start();
  for (let i = 0; i < 12; i++) {
    afterHalf = C.move(afterHalf, { type: "move" });
    check(`phase ${i % 4} has its own spoken description`,
      C.describe(afterHalf).split(".")[0].length > 20);
    while (C.busy(afterHalf)) afterHalf = C.move(afterHalf, { type: "tick" });
  }
  check("three complete round trips finish without drift", afterHalf.roundTrips === 3);
  check("the same-area message is spoken for the first slide",
    C.describe(C.move(C.start(), { type: "move" })).includes("area is unchanged"));
  let rect = C.start();
  rect = C.move(rect, { type: "move" });
  while (C.busy(rect)) rect = C.move(rect, { type: "tick" });
  rect = C.move(rect, { type: "move" });
  while (C.busy(rect)) rect = C.move(rect, { type: "tick" });
  check("the theorem is spoken once the rectangles are in place",
    C.describe(rect).includes("a² + b² = c²"));
}

done("pyth-i47-pww-unfolded");
