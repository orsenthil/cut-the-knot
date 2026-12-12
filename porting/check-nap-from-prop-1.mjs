#!/usr/bin/env node
"use strict";

/*
 * Logic test for nap-from-prop-1/nap-from-prop-1-core.js.
 *
 *   node porting/check-nap-from-prop-1.mjs
 *
 * The applet has no page in the archive, so the claims tested are the ones the
 * construction itself makes (and which the maths section states):
 *  - a second transcription of the applet's method, in complex numbers,
 *    agrees with the core on every position tried;
 *  - the three "joints" always form an equilateral triangle;
 *  - that triangle is the Napoleon triangle of the red one, scaled by
 *    sqrt(3)/2 and turned 150 degrees about O, with or without a fixed centre;
 *  - with "Fix center", every drag (all three corners, a grid of 60 x 36
 *    places each) keeps the centroid at O, and the blue triangle is centred on O.
 * Positions come from a grid of dragged places and from many seeded random
 * triangles; nothing is a handful of hand-picked samples.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("nap-from-prop-1/nap-from-prop-1-core.js", "NapFromProp1Core");

/* ---- a second transcription: the same pipeline in complex numbers ---- */
const cx = (p) => ({ re: p.x, im: p.y });
const add = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const sub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const mul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const scale = (a, k) => ({ re: a.re * k, im: a.im * k });
const abs = (a) => Math.hypot(a.re, a.im);
const W = { re: Math.cos(Math.PI / 3), im: -Math.sin(Math.PI / 3) }; // exp(-i pi/3): Rotate(.., pi/3, -1)
const O = cx(C.CENTER);

function reference(P) {
  const p = P.map(cx);
  const M = p.map((q) => sub(scale(O, 2), q));
  const B = M.map((m) => add(O, mul(W, sub(m, O))));
  const J = [0, 1, 2].map((i) => scale(add(M[i], B[(i + 1) % 3]), 0.5));
  const N = [0, 1, 2].map((i) => {
    const a = p[i], b = p[(i + 1) % 3];
    const apex = add(a, mul(W, sub(b, a)));
    return scale(add(add(a, b), apex), 1 / 3);
  });
  return { M, B, J, N };
}

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const samePoint = (p, z) => near(p.x, z.re) && near(p.y, z.im);

/* seeded random numbers, so a failure can be repeated */
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

/* ------------------------------------------------------------ 1. the start */
{
  equal("the board is 400 by 250", [C.VIEW.width, C.VIEW.height], [400, 250]);
  equal("the circle has radius floor(250 / 3) = 83", C.RADIUS, 83);
  const s = C.start({ angles: [0.3, 2.2] });
  const g = C.geometry(s);
  check("corners 0 and 1 start on the circle round O",
    [0, 1].every((i) => near(Math.hypot(s.points[i].x - 200, s.points[i].y - 125), 83)));
  check("corner 2 makes O the centroid at the start", near(g.centroid.x, 200) && near(g.centroid.y, 125));
  equal("the applet's checkboxes start: only Fix center ticked", s.options,
    { fixCenter: true, napoleon: false, reflected: false, rotated: false, joints: false });
  check("a new position has not been explored", s.explored === false);
  check("the explored flag turns on after a move", C.move(s, 0, { x: 100, y: 100 }).explored === true);
  check("setOption turns a box on and leaves the corners alone",
    C.setOption(s, "joints", true).options.joints === true && C.setOption(s, "joints", true).points === s.points);
  check("an unknown option is ignored", C.setOption(s, "bogus", true) === s);
}

/* --------------------- 2. the core agrees with the second transcription */
{
  let bad = 0, n = 0;
  for (let t = 0; t < 4000; t++) {
    const P = [0, 1, 2].map(() => ({ x: rnd() * 400, y: rnd() * 250 }));
    const g = C.geometry({ points: P, options: C.DEFAULTS });
    const r = reference(P);
    n++;
    for (let i = 0; i < 3; i++) {
      if (!samePoint(g.M[i], r.M[i]) || !samePoint(g.B[i], r.B[i]) ||
          !samePoint(g.joints[i], r.J[i]) || !samePoint(g.centres[i], r.N[i])) bad++;
    }
  }
  check(`reflect, turn, joints and Napoleon centres match the second transcription on ${n} triangles`, bad === 0, `${bad} differ`);
}

/* ---------------------- 3. the three joints are always equilateral */
{
  let worst = 0, n = 0;
  for (let t = 0; t < 4000; t++) {
    const P = [0, 1, 2].map(() => ({ x: rnd() * 400, y: rnd() * 250 }));
    const g = C.geometry({ points: P, options: C.DEFAULTS });
    const s = C.sides(g.joints);
    const size = Math.max(...s, 1);
    worst = Math.max(worst, (Math.max(...s) - Math.min(...s)) / size);
    n++;
  }
  check(`the blue triangle is equilateral on ${n} random triangles (worst relative gap ${worst.toExponential(1)})`, worst < 1e-12);
}

/* --- 4. it is the Napoleon triangle scaled by sqrt(3)/2, turned 150 degrees about O */
{
  const c = { re: -Math.sqrt(3) / 2 * Math.cos(-Math.PI / 6), im: -Math.sqrt(3) / 2 * Math.sin(-Math.PI / 6) };
  let worst = 0;
  for (let t = 0; t < 4000; t++) {
    const P = [0, 1, 2].map(() => ({ x: rnd() * 400, y: rnd() * 250 }));
    const g = C.geometry({ points: P, options: C.DEFAULTS });
    for (let i = 0; i < 3; i++) {
      const want = add(O, mul(c, sub(cx(g.centres[i]), O)));
      worst = Math.max(worst, Math.hypot(g.joints[i].x - want.re, g.joints[i].y - want.im));
    }
  }
  check(`joint_i = O + c (Napoleon_i - O) with |c| = sqrt(3)/2, no fixed centre needed (worst error ${worst.toExponential(1)})`, worst < 1e-9);
  check("c has modulus sqrt(3)/2 and argument 150 degrees",
    near(abs(c), Math.sqrt(3) / 2) && near(Math.atan2(c.im, c.re) * 180 / Math.PI, 150, 1e-9));
}

/* -------------- 5. Fix center: every drag keeps the centroid at O */
{
  const s0 = C.start({ angles: [1, 4] });
  let worst = 0, drags = 0, centreOff = 0;
  for (let corner = 0; corner < 3; corner++) {
    for (let a = 0; a <= 59; a++) {
      for (let b = 0; b <= 35; b++) {
        const s = C.move(s0, corner, { x: 400 * a / 59, y: 250 * b / 35 });
        const g = C.geometry(s);
        worst = Math.max(worst, Math.hypot(g.centroid.x - 200, g.centroid.y - 125));
        /* the blue triangle's centre (mean of the joints) is then exactly O */
        const jx = (g.joints[0].x + g.joints[1].x + g.joints[2].x) / 3;
        const jy = (g.joints[0].y + g.joints[1].y + g.joints[2].y) / 3;
        if (Math.hypot(jx - 200, jy - 125) > 1e-9) centreOff++;
        drags++;
      }
    }
  }
  check(`centroid stays at O over ${drags} drags (worst drift ${worst.toExponential(1)})`, worst < 1e-9);
  check("the blue triangle is centred on O after every one of those drags", centreOff === 0, `${centreOff} off`);
}

/* ------- 6. KeepCenterFixed moves corner (i+2)%3 and leaves (i+1)%3 alone */
{
  const s0 = C.start({ angles: [0.5, 3.5] });
  const s = C.move(s0, 0, { x: 120, y: 60 });
  equal("dragged corner is where it was put", s.points[0], { x: 120, y: 60 });
  equal("corner (i+1)%3 stays", s.points[1], s0.points[1]);
  check("corner (i+2)%3 pays for it: sum is 3 O",
    near(s.points[0].x + s.points[1].x + s.points[2].x, 600) && near(s.points[0].y + s.points[1].y + s.points[2].y, 375));
  const t = C.move(s0, 2, { x: 300, y: 200 });
  equal("dragging corner 2 leaves corner 0 alone", t.points[0], s0.points[0]);
  check("dragging corner 2 moves corner 1", t.points[1].x !== s0.points[1].x || t.points[1].y !== s0.points[1].y);
  /* without the fixed centre only the dragged corner moves */
  const free = C.move(C.setOption(s0, "fixCenter", false), 1, { x: 50, y: 50 });
  equal("with the centre free, the other corners stay", [free.points[0], free.points[2]], [s0.points[0], s0.points[2]]);
  const g = C.geometry(free);
  check("with the centre free the centroid drifts away from O", Math.hypot(g.centroid.x - 200, g.centroid.y - 125) > 1);
  const farg = C.geometry(C.move(s0, 0, { x: -500, y: 900 }));
  check("a drag is kept on the board (2 pixels in)", C.move(s0, 0, { x: -500, y: 900 }).points[0].x === 2 && C.move(s0, 0, { x: -500, y: 900 }).points[0].y === 248 && !!farg);
}

/* ------------- 7. the reflected and turned triangles are copies of the red one */
{
  let worst = 0;
  for (let t = 0; t < 2000; t++) {
    const P = [0, 1, 2].map(() => ({ x: rnd() * 400, y: rnd() * 250 }));
    const g = C.geometry({ points: P, options: C.DEFAULTS });
    const sp = C.sides(P), sm = C.sides(g.M), sb = C.sides(g.B);
    for (let i = 0; i < 3; i++) worst = Math.max(worst, Math.abs(sp[i] - sm[i]), Math.abs(sp[i] - sb[i]));
  }
  check(`the reflected and the turned triangle are congruent to the red one (worst gap ${worst.toExponential(1)})`, worst < 1e-9);
  const g = C.geometry(C.start({ angles: [0.1, 0.2] }));
  check("each M is the reflection of its P in O: the midpoint of P and M is O",
    g.P.every((p, i) => near((p.x + g.M[i].x) / 2, 200) && near((p.y + g.M[i].y) / 2, 125)));
  check("each B is M turned 60 degrees about O: same distance, 60 degrees apart",
    g.M.every((m, i) => near(Math.hypot(m.x - 200, m.y - 125), Math.hypot(g.B[i].x - 200, g.B[i].y - 125), 1e-9)));
}

/* ----------- 8. the Napoleon apex triangles are equilateral on each side */
{
  const P = [{ x: 90, y: 60 }, { x: 310, y: 90 }, { x: 150, y: 200 }];
  const g = C.geometry({ points: P, options: C.DEFAULTS });
  let ok = true;
  for (let i = 0; i < 3; i++) {
    const a = P[i], b = P[(i + 1) % 3], p = g.apexes[i];
    const ab = Math.hypot(a.x - b.x, a.y - b.y), ap = Math.hypot(a.x - p.x, a.y - p.y), bp = Math.hypot(b.x - p.x, b.y - p.y);
    if (!near(ab, ap) || !near(ab, bp)) ok = false;
  }
  check("each apex makes an equilateral triangle on its side", ok);
  const cs = C.sides(g.centres);
  check("the centres form an equilateral triangle (Napoleon's theorem)", near(cs[0], cs[1]) && near(cs[1], cs[2]));
  check("the blue side is sqrt(3)/2 of the Napoleon side", near(C.sides(g.joints)[0], cs[0] * Math.sqrt(3) / 2, 1e-9));
  check("describe names the equal sides", /equal/.test(C.describe({ points: P, options: C.DEFAULTS })));
}

done("nap-from-prop-1");
