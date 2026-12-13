#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-iteration/tri-iteration-core.js.
 *
 *   node porting/check-tri-iteration.mjs
 *
 * What is checked:
 *   1. init(), Reset() and GetPoint() against a second transcription of the
 *      bytecode: the corner radius min(W,H)/3 with Java int division, the
 *      angle 2*PI*(i-1)/3 multiplied before dividing, and (int) truncation.
 *   2. CollectIterations() and the Which increment in ShowIterations(), for
 *      many random triangles, starts and runs of 220 steps (long enough to
 *      trip the trail trimming many times), compared point for point with a
 *      literal transcription that keeps the applet's own Vector rules.
 *   3. The mouse handlers: mousePressed clears the trail, mouseDragged moves
 *      only the selected dot inside PointIsEligible's strip, mouseReleased
 *      moves it once more or starts a walk, then clears the selection.
 *   4. Every claim on the cut-the-knot page (GeometricIterations.shtml):
 *      the walk converges to a 3-cycle whatever its start; the three spots
 *      are (A+2B+4C)/7, (B+2C+4A)/7, (C+2A+4B)/7; that triangle has 1/7 of
 *      ABC's area; one lap shrinks distances by 8; the step formulas
 *      (P+A)/2, (P+A+2B)/4, (P+A+2B+4C)/8; the cevian foot divides BC 2:1.
 *      The convergence point is recovered independently, by solving the lap
 *      map with Gaussian elimination, not from the core's formula. The page's
 *      printed summed series is checked too: the true sum is
 *      1/8 + 1/64 + ... = (1/7)(8^-n - 8^-m), not the 1 + 1/2 + ... it prints.
 *   5. DrawHint/DrawTwo's six lines and DrawIterations' fan lines.
 *   6. The illustration has no win or loss, and its saved position is plain
 *      data that survives a JSON round trip.
 *
 * The seeded rng makes every failure repeat.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("tri-iteration/tri-iteration-core.js", "TriIterationCore");

let seed = 20261212;
const rnd = (a, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return a + (seed / 4294967296) * (b - a);
};
const near = (p, q, tol = 1e-9) =>
  Math.hypot(p.x - q.x, p.y - q.y) <= tol * (1 + Math.max(Math.hypot(p.x, p.y), Math.hypot(q.x, q.y)));
const copy = (s) => JSON.parse(JSON.stringify(s));
const area = (P) => Math.abs((P[1].x - P[0].x) * (P[2].y - P[0].y) - (P[1].y - P[0].y) * (P[2].x - P[0].x)) / 2;

/** A random triangle that is not (numerically) degenerate. */
function randomTriangle() {
  for (;;) {
    const V = [0, 1, 2].map(() => ({ x: rnd(-200, 660), y: rnd(-200, 560) }));
    if (area(V) > 1) return V;
  }
}

/* ------------------------------- second transcription, straight from bytecode */

/** GetPoint(int): Java int division, the bytecode's multiply-then-divide, and (int) truncation. */
function refVertex(w, h, i) {
  const r = Math.trunc(Math.min(w, h) / 3);
  const a = (6.283185307179586 * (i - 1)) / 3;
  return { x: Math.trunc(w / 2) + Math.trunc(r * Math.cos(a)), y: Math.trunc(h / 2) + Math.trunc(r * Math.sin(a)) };
}

/** A mutable copy of the state the reference walk needs. */
function refState(V, p) {
  return { vertices: V.map((q) => ({ ...q })), iterates: [{ ...p }], which: 0, count: 0 };
}

/** CollectIterations() plus the Which increment in ShowIterations(); mutable, as the applet's Vector is. */
function refStep(st) {
  const size = st.iterates.length;
  let pts = st.iterates;
  if (size > 12) {
    const tmp = [];
    for (let k = size - st.which - 1; k < size; k++) tmp.push(st.iterates[k]);
    pts = tmp;
  }
  const last = pts[pts.length - 1];
  const v = st.vertices[st.which];
  st.iterates = pts.concat([{ x: (last.x + v.x) / 2, y: (last.y + v.y) / 2 }]);
  st.which = (st.which + 1) % 3;
  st.count += 1;
  return st;
}

/** One lap written from the applet's three midpoints. */
function refLap(V, p) {
  let q = { x: p.x, y: p.y };
  for (let i = 0; i < 3; i++) q = { x: (q.x + V[i].x) / 2, y: (q.y + V[i].y) / 2 };
  return q;
}

/** The lap map's fixed point found by a 2x2 Gaussian solve, never from the core's formula. */
function refLimit(V) {
  const b = refLap(V, { x: 0, y: 0 });
  const ex = refLap(V, { x: 1, y: 0 });
  const ey = refLap(V, { x: 0, y: 1 });
  const m11 = ex.x - b.x, m12 = ey.x - b.x, m21 = ex.y - b.y, m22 = ey.y - b.y;
  const a11 = 1 - m11, a12 = -m12, a21 = -m21, a22 = 1 - m22;
  const det = a11 * a22 - a12 * a21;
  return { x: (b.x * a22 - a12 * b.y) / det, y: (a11 * b.y - b.x * a21) / det };
}

/** Line(a,b) meeting line(c,d), for the cevian claim. */
function intersect(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const cross = rx * sy - ry * sx;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

/* ------------------------------------------------------------ 1. init and GetPoint */

{
  const s = C.start({});
  const want = [refVertex(460, 300, 0), refVertex(460, 300, 1), refVertex(460, 300, 2)];
  equal("applet defaults: three corners, no walk, no hint, nothing selected",
    [s.width, s.height, s.hint, s.which, s.count, s.running, s.iterates, s.selected],
    [460, 300, false, 0, 0, false, null, null]);
  check("Reset() places A, B, C at GetPoint(0..2)", s.vertices.every((p, i) => near(p, want[i], 1e-12)),
    JSON.stringify(s.vertices));
  equal("the canvas is the page's APPLET WIDTH=460 HEIGHT=300", [C.W, C.H], [460, 300]);
}

{
  const s = C.start({});
  // cos(-2*PI/3) is a hair above -0.5 as a double, so (int) gives -49, not -50:
  // the applet's own Java would round the same way on most machines, but the
  // exact last bit of cos is a libm detail, not a rule.
  equal("the corners are A(181,64), B(330,150), C(181,236) - a left-pointing triangle", s.vertices,
    [{ x: 181, y: 64 }, { x: 330, y: 150 }, { x: 181, y: 236 }]);
  check("the corners sit about min(460,300)/3 = 100 from the centre (230,150)",
    s.vertices.every((p) => Math.abs(Math.hypot(p.x - 230, p.y - 150) - 100) < 2));
}

{
  let bad = 0;
  for (const [w, h] of [[460, 300], [300, 300], [501, 407], [40, 90]]) {
    for (let i = 0; i < 3; i++) {
      if (!near(C.vertex(w, h, i), refVertex(w, h, i), 1e-12)) bad++;
    }
  }
  check("GetPoint matches the transcription for every corner at four canvas sizes", bad === 0, `${bad} differ`);
  // (int) truncates towards zero: A's y is 150 + (int)(-86.6) = 64, not 63.
  check("negative trig values truncate towards zero, as (int) does", C.vertex(460, 300, 0).y === 64 &&
    C.vertex(460, 300, 0).x === 181);
}

/* --------------------------- 2. CollectIterations against a literal transcription */

{
  let bad = 0, worst = 0, cases = 0, trims = 0;
  for (let t = 0; t < 40; t++) {
    const V = randomTriangle();
    for (let k = 0; k < 3; k++) {
      const start = { x: 5 + k * 150 + rnd(0, 100), y: 3 + k * 90 + rnd(0, 60) };
      let mine = C.release({ ...C.start(), vertices: V.map((p) => ({ ...p })) }, start);
      const ref = refState(V, start);
      for (let i = 0; i < 220; i++) {
        const oldLength = mine.iterates.length, oldWhich = mine.which;
        mine = C.step(mine);
        refStep(ref);
        cases++;
        if (oldLength > 12) {
          trims++;
          if (mine.iterates.length !== oldWhich + 2) bad++;
        }
        if (mine.which !== ref.which || mine.count !== i + 1 || mine.iterates.length !== ref.iterates.length) bad++;
        for (let j = 0; j < mine.iterates.length; j++) {
          const err = Math.hypot(mine.iterates[j].x - ref.iterates[j].x, mine.iterates[j].y - ref.iterates[j].y) / 500;
          worst = Math.max(worst, err);
          if (err > 1e-12) bad++;
        }
      }
    }
  }
  check(`220-step walks match the bytecode transcription on ${cases} steps (${trims} trims)`, bad === 0,
    `${bad} differences, worst ${worst}`);
}

{
  const s = C.release(C.start(), { x: 100, y: 100 });
  const seq = [s.which];
  let t = s;
  for (let i = 0; i < 7; i++) { t = C.step(t); seq.push(t.which); }
  equal("Which cycles A, B, C and count counts every step", [seq.slice(0, 6), t.count], [[0, 1, 2, 0, 1, 2], 7]);
  const fresh = C.start();
  check("no step can be taken before a walk starts", C.step(fresh) === fresh && fresh.iterates === null);
}

/* ------------------------------------------------------------ 3. the mouse handlers */

{
  let walked = C.release(C.start(), { x: 120, y: 100 });
  walked = C.advance(walked, 5);
  const pressed = C.press(walked, 1);
  check("mousePressed on B clears the trail and selects B",
    pressed.iterates === null && pressed.selected === 1 && pressed.count === 5);
  check("pressing nothing changes nothing", C.press(walked, -1) === walked && C.press(walked, 3) === walked);

  const dragged = C.drag(pressed, { x: 200, y: 80 });
  check("mouseDragged moves only the selected corner",
    dragged.vertices[1].x === 200 && dragged.vertices[1].y === 80 &&
    dragged.vertices[0].x === walked.vertices[0].x && dragged.selected === 1);
  check("a drag with nothing selected does nothing", C.drag(walked, { x: 200, y: 80 }) === walked);
  check("PointIsEligible keeps a drag out of the strip",
    C.drag(pressed, { x: 1, y: 80 }) === pressed && C.drag(pressed, { x: 200, y: 299 }) === pressed);
}

{
  const s = C.start();
  check("PointIsEligible excludes x<=2, y<=0, x>=W and y>=H-2",
    C.eligible(s, { x: 2, y: 10 }) === false && C.eligible(s, { x: 3, y: 1 }) === true &&
    C.eligible(s, { x: 10, y: 0 }) === false && C.eligible(s, { x: 10, y: 298 }) === false &&
    C.eligible(s, { x: 10, y: 297 }) === true && C.eligible(s, { x: 460, y: 10 }) === false &&
    C.eligible(s, { x: NaN, y: 10 }) === false);
  const begun = C.release(s, { x: 100, y: 100 });
  check("mouseReleased on an eligible spot starts one point at A",
    begun.iterates.length === 1 && begun.which === 0 && begun.running === true && begun.selected === null);
  const missed = C.release(s, { x: 1, y: 10 });
  check("an ineligible release cannot begin a walk", missed.iterates === null && missed.running === false);
  const pressed = C.press(begun, 2);
  const released = C.release(pressed, { x: 150, y: 200 });
  check("mouseReleased moves the selected corner one last time, then clears it",
    released.selected === null && released.vertices[2].x === 150 && released.vertices[2].y === 200);
  check("an ineligible release clears the selection without moving",
    C.release(pressed, { x: 1, y: 1 }).selected === null && C.release(pressed, { x: 1, y: 1 }).vertices[2] === pressed.vertices[2]);
}

{
  const walked = C.advance(C.release(C.start(), { x: 100, y: 100 }), 9);
  const hinted = C.setHint(walked, true);
  const reset = C.reset(hinted);
  check("Reset() rebuilds the triangle, clears the walk and stops the thread, keeping the hint",
    reset.hint === true && reset.running === false && reset.iterates === null && reset.which === 0 &&
    near(reset.vertices[1], { x: 330, y: 150 }, 1e-12));
  check("the Show hint checkbox only changes the flag", C.setHint(walked, true).vertices === walked.vertices);
}

/* -------------------------------------------- 4. the cut-the-knot page's claims */

{
  // Claim: P settles into a 3-cycle whatever its starting point. The cycle is
  // recovered by solving the lap map, and the walk is then actually run there.
  let bad = 0, worst = 0, cases = 0;
  for (let t = 0; t < 200; t++) {
    const V = randomTriangle();
    const fixed = refLimit(V);
    const s0 = { ...C.start(), vertices: V.map((p) => ({ ...p })) };
    const mine = C.limitPoint(s0, 0);
    cases++;
    const err = Math.hypot(mine.x - fixed.x, mine.y - fixed.y) / 500;
    worst = Math.max(worst, err);
    if (err > 1e-9) bad++;
    // And the walk itself: 24 laps from a random start land on the same spot.
    const start = { x: rnd(3, 450), y: rnd(1, 290) };
    let w = C.release(s0, start);
    w = C.advance(w, 72);
    const p = w.iterates[w.iterates.length - 1];
    const walked = Math.hypot(p.x - fixed.x, p.y - fixed.y) / 500;
    worst = Math.max(worst, walked);
    if (walked > 1e-6) bad++;
  }
  check(`the walk converges to the lap map's fixed point whatever the start (${cases} triangles)`, bad === 0,
    `${bad} fail, worst ${worst}`);
}

{
  // The page's three limit points, written exactly as it prints them.
  let bad = 0;
  for (let t = 0; t < 300; t++) {
    const V = randomTriangle(), [A, B, Cc] = V;
    const s = { ...C.start(), vertices: V };
    const want = [
      { x: (A.x + 2 * B.x + 4 * Cc.x) / 7, y: (A.y + 2 * B.y + 4 * Cc.y) / 7 },
      { x: (B.x + 2 * Cc.x + 4 * A.x) / 7, y: (B.y + 2 * Cc.y + 4 * A.y) / 7 },
      { x: (Cc.x + 2 * A.x + 4 * B.x) / 7, y: (Cc.y + 2 * A.y + 4 * B.y) / 7 },
    ];
    for (let i = 0; i < 3; i++) if (!near(C.limitPoint(s, i), want[i], 1e-9)) bad++;
  }
  check("the three resting spots are (A+2B+4C)/7 and its cyclic partners", bad === 0, `${bad} fail`);
}

{
  // The page's area claim, checked with the shoelace formula.
  let bad = 0, worst = 0;
  for (let t = 0; t < 400; t++) {
    const V = randomTriangle();
    const s = { ...C.start(), vertices: V };
    const ratio = area(C.cycle(s)) / area(V);
    worst = Math.max(worst, Math.abs(ratio - 1 / 7));
    if (!(Math.abs(ratio - 1 / 7) < 1e-12)) bad++;
  }
  check("the limiting triangle has exactly 1/7 of ABC's area (400 triangles)", bad === 0,
    `${bad} fail, worst ${worst}`);
}

{
  // The page's "distance shrinks by a factor of 8" per lap, and its step formulas.
  let badShrink = 0, badSteps = 0, worst = 0;
  for (let t = 0; t < 200; t++) {
    const V = randomTriangle(), P = { x: rnd(3, 450), y: rnd(1, 290) };
    const p1 = refLap(V, P);
    for (let n = 0; n < 8; n++) {
      const pn = { x: P.x, y: P.y };
      let q = { x: P.x, y: P.y };
      for (let i = 0; i < n; i++) q = refLap(V, q);
      const pn1 = refLap(V, q);
      const expected = Math.hypot(p1.x - P.x, p1.y - P.y) / Math.pow(8, n);
      const got = Math.hypot(pn1.x - q.x, pn1.y - q.y);
      worst = Math.max(worst, Math.abs(got - expected) / (1 + expected));
      if (Math.abs(got - expected) > 1e-9 * (1 + expected)) badShrink++;
    }
    // P -> (P+A)/2 -> (P+A+2B)/4 -> (P+A+2B+4C)/8.
    let s = C.release({ ...C.start(), vertices: V.map((p) => ({ ...p })) }, P);
    const want = [
      { x: (P.x + V[0].x) / 2, y: (P.y + V[0].y) / 2 },
      { x: (P.x + V[0].x + 2 * V[1].x) / 4, y: (P.y + V[0].y + 2 * V[1].y) / 4 },
      { x: (P.x + V[0].x + 2 * V[1].x + 4 * V[2].x) / 8, y: (P.y + V[0].y + 2 * V[1].y + 4 * V[2].y) / 8 },
    ];
    for (let i = 0; i < 3; i++) {
      s = C.step(s);
      if (!near(s.iterates[s.iterates.length - 1], want[i], 1e-12)) badSteps++;
    }
  }
  check("one lap shrinks every distance by exactly 8", badShrink === 0, `${badShrink} fail, worst ${worst}`);
  check("the page's step formulas (P+A)/2, (P+A+2B)/4, (P+A+2B+4C)/8 all hold", badSteps === 0, `${badSteps} fail`);
}

{
  // The page's cevian claim: A' = AD ∩ BC divides BC in the ratio 2:1.
  let badFoot = 0, badRatio = 0, badLine = 0;
  for (let t = 0; t < 300; t++) {
    const V = randomTriangle(), [A, B, Cc] = V;
    const s = { ...C.start(), vertices: V };
    const foot = C.cevianFoot(s, 0);
    const wantFoot = { x: (B.x + 2 * Cc.x) / 3, y: (B.y + 2 * Cc.y) / 3 };
    if (!near(foot, wantFoot, 1e-9)) badFoot++;
    const ratio = Math.hypot(B.x - foot.x, B.y - foot.y) / Math.hypot(foot.x - Cc.x, foot.y - Cc.y);
    if (Math.abs(ratio - 2) > 1e-9) badRatio++;
    const cut = intersect(A, C.limitPoint(s, 0), B, Cc);
    if (!near(cut, foot, 1e-9)) badLine++;
  }
  check("the cevian foot is (B+2C)/3", badFoot === 0, `${badFoot} fail`);
  check("A' divides BC in the ratio 2:1", badRatio === 0, `${badRatio} fail`);
  check("A' is the intersection of AD and BC", badLine === 0, `${badLine} fail`);
}

{
  // The page's summed series: the true sum of 8^-(k+1) is (1/7)(8^-n - 8^-m),
  // not the (1 + 2^-1 + ... + 2^-(m-n)) * 2^-n it prints. Both are checked.
  const P = { x: 3, y: 5 }, V = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
  const Q = refLimit(V);
  let badTrue = 0, pageMatches = 0;
  for (let n = 0; n < 4; n++) {
    for (let m = n + 1; m < 7; m++) {
      const pn = { x: Q.x + (P.x - Q.x) / Math.pow(8, n), y: Q.y + (P.y - Q.y) / Math.pow(8, n) };
      const pm = { x: Q.x + (P.x - Q.x) / Math.pow(8, m), y: Q.y + (P.y - Q.y) / Math.pow(8, m) };
      const trueDiff = { x: pm.x - pn.x, y: pm.y - pn.y };
      // D = A + 2B + 4C = 7Q, so the page's (D - 7P) is 7(Q - P).
      const Dx = 7 * Q.x, Dy = 7 * Q.y;
      const sum = { x: (Dx - 7 * P.x) * ((1 / 7) * (Math.pow(8, -n) - Math.pow(8, -m))), y: (Dy - 7 * P.y) * ((1 / 7) * (Math.pow(8, -n) - Math.pow(8, -m))) };
      if (!near(trueDiff, sum, 1e-9)) badTrue++;
      let series = 0;
      for (let j = 0; j <= m - n; j++) series += Math.pow(2, -j);
      const page = { x: (Dx - 7 * P.x) * series * Math.pow(2, -n), y: (Dy - 7 * P.y) * series * Math.pow(2, -n) };
      if (near(trueDiff, page, 1e-9)) pageMatches++;
    }
  }
  check("Pm - Pn = (D-7P)(8^-n - 8^-m)/7, the correct summed series", badTrue === 0, `${badTrue} fail`);
  check("the page's printed (1 + 1/2 + ... ) 2^-n series is not the true sum", pageMatches === 0,
    `${pageMatches} happened to match`);
}

/* ------------------------------------------ 5. the hint and fan lines */

{
  const two = (out, P, Q, R) => {
    out.push({ from: { ...P }, to: { x: (Q.x + 2 * R.x) / 3, y: (Q.y + 2 * R.y) / 3 } });
    out.push({ from: { ...P }, to: { x: (2 * Q.x + R.x) / 3, y: (2 * Q.y + R.y) / 3 } });
  };
  let bad = 0;
  for (let t = 0; t < 300; t++) {
    const V = randomTriangle();
    const s = { ...C.start(), vertices: V };
    const want = [];
    two(want, V[0], V[1], V[2]);
    two(want, V[1], V[2], V[0]);
    two(want, V[2], V[0], V[1]);
    const got = C.hintSegments(s);
    if (got.length !== 6) bad++;
    for (let i = 0; i < Math.min(got.length, want.length); i++) {
      if (!near(got[i].from, want[i].from, 1e-12) || !near(got[i].to, want[i].to, 1e-12)) bad++;
    }
  }
  check("DrawHint draws six lines from each vertex to the trisectors of the opposite side", bad === 0, `${bad} fail`);
}

{
  const V = randomTriangle();
  let w = C.release({ ...C.start(), vertices: V.map((p) => ({ ...p })) }, { x: 120, y: 90 });
  w = C.advance(w, 20);
  const fan = C.fanSegments(w);
  let bad = fan.length !== w.iterates.length - 1 ? 1 : 0;
  for (let k = 1; k < w.iterates.length; k++) {
    if (!near(fan[k - 1].from, w.iterates[k], 1e-12) || !near(fan[k - 1].to, w.vertices[(k - 1) % 3], 1e-12)) bad++;
  }
  check("with the hint off, each trail point is joined to the vertex it headed for", bad === 0, `${bad} fail`);
  check("no trail means no fan lines", C.fanSegments(C.start()).length === 0);
}

/* ------------------------------------------------ 6. illustration and record */

{
  const s = C.advance(C.release(C.start(), { x: 100, y: 100 }), 500);
  check("an illustration has no win, loss or end", C.result(s) === null && C.result(C.start()) === null);
  const p = C.position(s);
  equal("Track.state gets plain JSON data that survives a round trip", JSON.parse(JSON.stringify(p)), p);
  check("the saved position keeps the triangle, the heading and the last point",
    p.A.x === 181 && p.B.x === 330 && p.which === 500 % 3 && p.count === 500 &&
    p.point.x === s.iterates[s.iterates.length - 1].x && Array.isArray(p.trail));
  check("the status names the next vertex", C.describe(s).includes("heading for") && C.describe(C.start()).includes("Click"));
  check("run() waits 100 ms between frames", C.delay(s) === 100);
}

done("tri-iteration");
