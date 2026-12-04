#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-in-equilateral/right-in-equilateral-core.js.
 *
 *   node porting/check-right-in-equilateral.mjs
 *
 * 1. A second transcription of the applet's bytecode (init's vertex loop and
 *    CreateMidPoint, VerifyPoint, GeoSDoub.NearestPoint, GetParallelTo,
 *    Intersect with its determinant cut-off, and both Midpoint methods),
 *    compared with the core for every whole-pixel pointer position on and
 *    around the canvas.
 * 2. Every claim on the cut-the-knot page, at a fine sweep of the whole part
 *    of line AB that P can reach, measured with this file's own arithmetic.
 *    The similar-triangle ratios are also checked on the side AB alone.
 * 3. What the maths section adds, the options and the ending.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const K = loadCore("right-in-equilateral/right-in-equilateral-core.js", "RightInEquilateralCore");

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const same = (p, q, tol = 1e-7) => near(p.x, q.x, tol) && near(p.y, q.y, tol);

/* ------------------------------------------------ the applet, from bytecode */

const W = 500, H = 450;

function appletInit() {
  const radius = Math.trunc(Math.min(W, H) / 4);
  const cx = Math.trunc(W / 2), cy = Math.trunc(H / 2);
  const A = [];
  for (let i = 0; i < 3; i++) {
    const a = 2.0943951023931953 * i + 0.5235987755982988;
    A[i] = { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  }
  // Base = new DoubLine(A[0], A[1]); CreateMidPoint(0.3): m_1*t + m_2*(1-t).
  const P = {
    x: A[0].x * 0.3 + A[1].x * (1 - 0.3),
    y: A[0].y * 0.3 + A[1].y * (1 - 0.3),
  };
  return { A, P };
}
const APPLET = appletInit();

function verifyPoint(p) {
  let { x, y } = p;
  if (x < 3) x = 3;
  else if (!(x < W - 3)) x = W - 3;
  if (y < 3) y = 3;
  else if (!(y <= H - 3)) y = H - 3;
  return { x, y };
}

const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

function nearestPoint(p, m1, m2) {
  const dx = m2.x - m1.x, dy = m2.y - m1.y;
  if (sqDist(m1, p) < 0.1) return p;
  const s = (dx * (p.x - m1.x) + dy * (p.y - m1.y)) / (dx * dx + dy * dy);
  return { x: m1.x + dx * s, y: m1.y + dy * s };
}

const parallelTo = (p, u, v) => ({ x: p.x + 100 * (u.x - v.x), y: p.y + 100 * (u.y - v.y) });

function appletIntersect(p0, p1, p2, p3) {
  const d4 = p0.y - p1.y;
  const d6 = p1.x - p0.x;
  const d8 = p0.x * p1.y - p0.y * p1.x;
  const d10 = p2.y - p3.y;
  const d12 = p3.x - p2.x;
  const d14 = p2.x * p3.y - p2.y * p3.x;
  const d16 = d6 * d14 - d12 * d8;
  const d18 = d8 * d10 - d14 * d4;
  const d20 = d4 * d12 - d10 * d6;
  if (Math.abs(d20) < 1) return { x: NaN, y: NaN };
  return { x: d16 / d20, y: d18 / d20 };
}

const mid2 = (p, q) => ({ x: (p.x + q.x) / 2.0, y: (p.y + q.y) / 2.0 });
const mid3 = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3.0, y: (p.y + q.y + r.y) / 3.0 });

function drawConfiguration(P) {
  const [a0, a1, a2] = APPLET.A;
  const M = appletIntersect(a1, a2, P, parallelTo(P, a0, a2));
  return { M, E: mid2(a2, P), D: mid3(a1, P, M), E1: mid2(a0, a2), E2: mid2(a1, a2) };
}

/* ------------------------------------------------ 1. core against applet */

{
  const [a0, a1, a2] = APPLET.A;
  check("the vertices are the applet's A, B, C",
    same(K.A, a0, 0) && same(K.B, a1, 0) && same(K.C, a2, 0));
  check("A is the right end of a level base, C the top",
    near(a0.y, a1.y) && a0.x > a1.x && a2.y < a0.y && near(a2.x, (a0.x + a1.x) / 2));
  const s = K.start();
  check("the opening P is CreateMidPoint(0.3)", same(s.P, APPLET.P));
  check("it opens with names ticked and hint clear (first embed, ShowHint = 0)",
    s.showNames === true && s.showHint === false);
  check("the second embed's ShowHint = 1 can be opened too", K.start({ showHint: true }).showHint);

  let pointers = 0, badP = 0, badRest = 0, nan = 0, offLine = 0;
  const seen = [Infinity, -Infinity];
  const base = K.start();
  for (let x = -40; x <= W + 40; x++) {
    for (let y = -40; y <= H + 40; y++) {
      pointers++;
      const want = nearestPoint(verifyPoint({ x, y }), a0, a1);
      const got = K.move(base, { type: "drag", point: { x, y } });
      if (!got || !same(got.P, want, 0.35)) { badP++; continue; }
      if (Math.abs(want.y - a0.y) > 0.35) offLine++;
      seen[0] = Math.min(seen[0], got.t);
      seen[1] = Math.max(seen[1], got.t);
      if (y % 15 !== 0) continue; // y does not move P; the drawing is checked on a thinner grid
      const g = K.compute(got);
      const a = drawConfiguration(got.P);
      if (!Number.isFinite(a.M.x)) nan++;
      if (!same(g.M, a.M) || !same(g.D, a.D) || !same(g.E, a.E) ||
          !same(g.E1, a.E1) || !same(g.E2, a.E2)) badRest++;
    }
  }
  check(`P follows VerifyPoint + NearestPoint for all ${pointers} pointer positions`, badP === 0, `${badP} differ`);
  check("P never leaves the line AB", offLine === 0);
  check("M, D, E, E' and E'' match DrawConfiguration", badRest === 0, `${badRest} differ`);
  check("the applet's parallel-lines cut-off never fires", nan === 0);
  check("P can travel past both ends of the side, as far as the canvas allows",
    near(seen[0], K.T_MIN) && near(seen[1], K.T_MAX) && K.T_MIN < -0.7 && K.T_MAX > 1.7,
    `${seen}`);
  check("at the canvas edges P is 3 units in",
    near(K.pointAt(K.T_MIN).x, 3) && near(K.pointAt(K.T_MAX).x, W - 3));
}

/* ------------------------------------------------ 2. the page's claims */

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (u, v) => u.x * v.y - u.y * v.x;
const dotp = (u, v) => u.x * v.x + u.y * v.y;
const len = (p, q) => Math.sqrt(sqDist(p, q));
const collinear = (p, q, r) => Math.abs(cross(sub(q, p), sub(r, p))) < 1e-6;
const degrees = (v, p, q) => {
  const a = len(v, p), b = len(v, q), c = len(p, q);
  return Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b)))) * 180 / Math.PI;
};
/* Corresponding angles equal: u[i] answers v[i]. */
const similar = (u, v) => [0, 1, 2].every((i) =>
  near(degrees(u[i], u[(i + 1) % 3], u[(i + 2) % 3]),
       degrees(v[i], v[(i + 1) % 3], v[(i + 2) % 3]), 1e-5));
const turn = (u) => Math.sign(cross(sub(u[1], u[0]), sub(u[2], u[0])));

const sweep = [];
for (let i = 0; i <= 4000; i++) sweep.push(K.T_MIN + (K.T_MAX - K.T_MIN) * i / 4000);
sweep.push(0, 1, 0.5, 1.5);

const [A, B, C] = APPLET.A;
const O = mid3(A, B, C);
const Ep = mid2(B, C);   // E'
const Epp = mid2(A, C);  // E''

{
  check("ABC is equilateral", near(len(A, B), len(B, C)) && near(len(B, C), len(C, A)));
  check("O is the centre of ABC", near(len(O, A), len(O, B)) && near(len(O, B), len(O, C)));

  const bad = {};
  const fail = (k) => { bad[k] = (bad[k] || 0) + 1; };
  let sides = 0, smallest = Infinity, smallestAt = 0;
  for (const t of sweep) {
    const g = K.compute(K.start({ t }));
    const { P, M, D, E } = g;
    const collapsed = Math.abs(t) < 1e-9;
    if (!(collinear(A, B, P) && collinear(B, C, M) &&
          Math.abs(cross(sub(M, P), sub(C, A))) < 1e-6)) fail("parallel");
    if (!(near(len(B, M), len(M, P)) && near(len(M, P), len(P, B)))) fail("equilateral");
    if (!(near(len(D, B), len(D, M)) && near(len(D, M), len(D, P)))) fail("centre");
    if (!(near(len(E, C), len(E, P)) && collinear(C, E, P))) fail("midpoint");
    if (!(collinear(Ep, Epp, E) && Math.abs(cross(sub(Epp, Ep), sub(B, A))) < 1e-6)) fail("midline");
    if (!collinear(B, O, D)) fail("bisector");
    if (!collapsed && !collinear(B, O, D)) fail("bisector");
    // E'E / EE'' = BP / PA and BD / DO = BP / PA, cross-multiplied.
    if (!near(len(Ep, E) * len(P, A), len(E, Epp) * len(B, P), 1e-5)) fail("ratioE");
    if (!near(len(B, D) * len(P, A), len(D, O) * len(B, P), 1e-5)) fail("ratioD");
    // The same fraction, with its sign.
    const fd = dotp(sub(D, B), sub(O, B)) / sqDist(O, B);
    const fe = dotp(sub(E, Ep), sub(Epp, Ep)) / sqDist(Epp, Ep);
    if (!(near(fd, t) && near(fe, t))) fail("fraction");
    if (!(near(degrees(A, D, E), 30, 1e-5) && near(degrees(D, A, E), 60, 1e-5) &&
          near(degrees(E, A, D), 90, 1e-5))) fail("angles");
    if (!(near(g.angles.A, 30) && near(g.angles.D, 60) && near(g.angles.E, 90))) fail("coreAngles");
    if (turn([A, D, E]) !== turn([A, B, Ep])) fail("turn");
    if (!(near(len(D, E) * 2, len(A, D)) && near(len(A, E), len(A, D) * Math.sqrt(3) / 2))) fail("sides");
    if (!collapsed) {
      if (!similar([P, B, C], [E, Ep, C])) fail("PBC");
      if (!similar([P, B, D], [A, B, O])) fail("PBD");
    }
    if (Math.abs(t - 1) > 1e-9 && !similar([A, P, C], [Epp, E, C])) fail("APC");
    if (len(A, E) < smallest) { smallest = len(A, E); smallestAt = t; }
    if (t >= 0 && t <= 1) {
      sides++;
      // On the side itself D lies between B and O, E between E' and E''.
      if (!near(len(B, D) + len(D, O), len(B, O))) fail("segD");
      if (!near(len(Ep, E) + len(E, Epp), len(Ep, Epp))) fail("segE");
    }
  }
  const n = sweep.length;
  check(`PM is parallel to AC, M on BC, P on AB (${n} positions)`, !bad.parallel);
  check("BMP is equilateral", !bad.equilateral);
  check("D is the centre of BMP", !bad.centre);
  check("E is the midpoint of CP", !bad.midpoint);
  check("E stays on the midline E'E'', which is parallel to AB", !bad.midline);
  check("D stays on the line of the bisector of angle B", !bad.bisector);
  check(`on the side AB D stays between B and O, E between E' and E'' (${sides} positions)`,
    sides > 1000 && !bad.segD && !bad.segE);
  check("E'E / EE'' = BP / PA", !bad.ratioE);
  check("BD / DO = BP / PA", !bad.ratioD);
  check("D and E go the same signed fraction t of the way, past the ends too", !bad.fraction);
  check("PBC is similar to EE'C", !bad.PBC);
  check("APC is similar to E''EC", !bad.APC);
  check("PBD is similar to ABO", !bad.PBD);
  check("ABC is similar to E''E'C", similar([A, B, C], [Epp, Ep, C]));
  check("ADE has angles 30, 60, 90 at A, D, E everywhere P can go", !bad.angles && !bad.coreAngles,
    JSON.stringify(bad));
  check("P = B: D is on B and E on E', giving triangle ABE'", (() => {
    const g = K.compute(K.start({ t: 0 }));
    return same(g.D, B) && same(g.M, B) && same(g.E, Ep);
  })());
  check("P = A: D is on O and E on E'', giving triangle AOE''", (() => {
    const g = K.compute(K.start({ t: 1 }));
    return same(g.D, O) && same(g.M, C) && same(g.E, Epp);
  })());
  check("ABE' is a 30-60-90 triangle",
    near(degrees(A, B, Ep), 30) && near(degrees(B, A, Ep), 60) && near(degrees(Ep, A, B), 90));
  check("AOE'' is a 30-60-90 triangle",
    near(degrees(A, O, Epp), 30) && near(degrees(O, A, Epp), 60) && near(degrees(Epp, A, O), 90));
  check("the two end triangles turn the same way, and so does every ADE",
    turn([A, B, Ep]) === turn([A, O, Epp]) && turn([A, B, Ep]) !== 0 && !bad.turn);

  /* ------------------------------------------ 3. what the maths adds */

  check("DE is half of AD and AE is root 3 over 2 of it", !bad.sides);
  check("ADE is smallest at t = 1.5, which P can reach",
    Math.abs(smallestAt - 1.5) < 1e-9 && K.T_MAX > 1.5, `${smallestAt}`);
  const g = K.compute(K.start({ t: 1.5 }));
  check("there AE stands upright on the line AB", near(g.E.x, A.x));
}

/* ------------------------------------------------ options and the ending */

{
  const s = K.start();
  check("a fresh picture is not finished", K.result(s) === null);
  equal("the moves", K.legalMoves(s).map((m) => m.type + (m.name || "")),
    ["drag", "togglenames", "togglehint", "reset"]);
  const hint = K.move(s, { type: "toggle", name: "hint" });
  const names = K.move(s, { type: "toggle", name: "names" });
  check("each checkbox flips only itself",
    hint.showHint && hint.showNames && !names.showNames && !names.showHint && hint.t === s.t);
  check("a change finishes the demo", K.result(hint) === "done" && hint.moves === 1);
  check("moves do not alter the old position", s.showHint === false && s.moves === 0);
  const moved = K.move(hint, { type: "drag", point: { x: 400, y: 10 } });
  const back = K.move(moved, { type: "reset" });
  check("Reset restores the opening picture and keeps it explored",
    back.t === 0.3 && back.showNames && !back.showHint && back.explored && back.moves === 3);
  equal("changes that change nothing, and nonsense, are refused", [
    K.move(s, { type: "reset" }),
    K.move(s, { type: "drag", point: { x: s.P.x, y: 0 } }),
    K.move(s, { type: "drag", point: { x: NaN, y: 0 } }),
    K.move(s, { type: "toggle", name: "other" }),
    K.move(s, { type: "fly" }),
    K.move(null, { type: "reset" }),
    K.move(s, null),
  ], [null, null, null, null, null, null, null]);
  equal("places along the line", [-0.4, 0, 0.5, 1, 1.4].map((t) => K.place(K.start({ t }))),
    ["pastB", "atB", "side", "atA", "pastA"]);
  check("a position survives JSON, as the tutor reads it",
    JSON.stringify(K.compute(JSON.parse(JSON.stringify(moved)))) === JSON.stringify(K.compute(moved)));
}

done("right-in-equilateral");
