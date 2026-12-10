#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-equilateral-triangles/two-equilateral-triangles-core.js.
 *
 *   node porting/check-two-equilateral-triangles.mjs
 *
 * Checked exhaustively over D's position t along BC: t = 0, 1/1000, ..., 1
 * for the segment, and t = -1, -0.995, ..., 2 for the whole line BC. Every
 * claim behind the picture is tested: ABC and ADE are equilateral, E is on
 * the same side of AD as C (for t < 1), the 60-degree turn about A sends
 * B -> C, D -> E and C -> C', E lies on the line CC', CC' is as long as BC
 * and parallel to AB, and CE is parallel to AB — as a genuine line exactly
 * when t /= 0 (at t = 0, D = B and E = C, so CE has no direction). The
 * equal-angle form of the claim, angle(A,C,E) = 60 degrees, holds for
 * t > 0 and becomes 120 degrees for t < 0.
 *
 * Two further constructions of E, independent of the core's rotation, are
 * compared with the core at every grid point: the literal GeoSDoub.Rotate
 * transcription (the applet's own Compute()/init() method, rewritten here
 * from the bytecode formula) and a compass construction (the intersection
 * of the circles of radius AD about A and about D, plus the
 * midpoint-and-perpendicular formula). The check also confirms that the
 * other equilateral apex on AD — the one on the opposite side from C —
 * never makes CE parallel to AB on the segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-equilateral-triangles/two-equilateral-triangles-core.js", "TwoEquilateralTrianglesCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross3 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* ------- the applet's own rotation, transcribed a second time (GeoSDoub.Rotate) --- */

function appletRotate(P, Q, angle, orientation) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: P.x + cs * (Q.x - P.x) - orientation * sn * (Q.y - P.y),
    y: P.y + orientation * sn * (Q.x - P.x) + cs * (Q.y - P.y),
  };
}

/* Compass construction: intersections of circles (A, AD) and (D, AD). */
function circleIntersections(c1, r1, c2, r2) {
  const dx = c2.x - c1.x, dy = c2.y - c1.y, d = Math.hypot(dx, dy);
  if (!d || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const base = { x: c1.x + (dx * a) / d, y: c1.y + (dy * a) / d };
  if (h < 1e-9) return [base];
  return [
    { x: base.x - (dy * h) / d, y: base.y + (dx * h) / d },
    { x: base.x + (dy * h) / d, y: base.y - (dx * h) / d },
  ];
}

/* Midpoint-and-perpendicular equilateral apex, on the same side as `side`. */
function perpApex(A, D, side) {
  const vx = D.x - A.x, vy = D.y - A.y;
  const mx = (A.x + D.x) / 2, my = (A.y + D.y) / 2;
  const k = Math.sqrt(3) / 2;
  const cand = [
    { x: mx - k * vy, y: my + k * vx },
    { x: mx + k * vy, y: my - k * vx },
  ];
  const want = Math.sign(cross3(A, D, side));
  return cand.find((p) => Math.sign(cross3(A, D, p)) === want) || cand[0];
}

const TOL = 1e-6 * C.SIDE;

/* ------------------------------------------------------- 1. the start position */

{
  const s = C.start();
  equal("start A", s.A, { x: 165, y: 35 });
  check("start B is the lower-left corner", closePoint(s.B, { x: 45, y: 35 + 120 * Math.sqrt(3) }, 1e-9));
  check("start C is the lower-right corner", closePoint(s.C, { x: 285, y: 35 + 120 * Math.sqrt(3) }, 1e-9));
  check("start C' is level with A, one side to the right", closePoint(s.Cp, { x: 405, y: 35 }, TOL));
  check("start t is 0.7", s.t === 0.7);
  check("start D lies on BC at t = 0.7", close(s.D.x, 213, 1e-9) && closePoint(s.D, C.projectOnSegment(s.D, s.B, s.C), 1e-9));
  check("a fresh diagram has no result", C.result(s) === null);
  check("the starting claims all hold", Object.values(C.claims(s)).every(Boolean), JSON.stringify(C.claims(s)));

  // The applet's init() building B and C: rotate the point straight below A
  // (one side down) by 30 degrees each way about A.
  const below = { x: s.A.x, y: s.A.y + C.SIDE };
  check("init construction: rotate(A, below, pi/6, +1) is B",
    closePoint(appletRotate(s.A, below, Math.PI / 6, 1), s.B, TOL));
  check("init construction: rotate(A, below, pi/6, -1) is C",
    closePoint(appletRotate(s.A, below, Math.PI / 6, -1), s.C, TOL));
}

/* ------------------------------------------------- 2. moving D, and its limits */

{
  const s = C.start();
  const moved = C.withT(s, 0.25);
  check("withT(0.25) puts D a quarter of the way along BC", close(moved.t, 0.25, 1e-12));
  check("withT does not change the old position", s.t === 0.7 && close(s.D.x, 213, 1e-9));
  check("withT clamps below B", C.withT(s, -3).t === 0 && closePoint(C.withT(s, -3).D, s.B, 1e-9));
  check("withT clamps above C", C.withT(s, 5).t === 1 && closePoint(C.withT(s, 5).D, s.C, 1e-9));
  check("start({t}) is clamped the same way", C.start({ t: 2 }).t === 1 && C.start({ t: -1 }).t === 0);
  check("withPoint projects a stray point back onto BC",
    closePoint(C.withPoint(s, { x: 213, y: 10 }).D, s.D, 1e-9));
  check("withPoint past C stops at C", closePoint(C.withPoint(s, { x: 9999, y: 0 }).D, s.C, 1e-9));
  check("withPoint past B stops at B", closePoint(C.withPoint(s, { x: -9999, y: 0 }).D, s.B, 1e-9));
  check("positions are plain data (JSON round-trip)",
    JSON.stringify(C.fromT(0.3)) === JSON.stringify(JSON.parse(JSON.stringify(C.fromT(0.3)))));
}

/* --------------------------- 3. every position on the segment BC (1001 points) */

{
  let ok = {
    abc: true, ade: true, claims: true, parallel: true, angleACE: true,
    sameSide: true, eOnCC: true, ceLength: true, rot: true,
  };
  let failAt = "";
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    const s = C.fromT(t);
    const m = C.measurements(s);
    const cl = C.claims(s);
    const sixty = Math.PI / 3;
    const eq = (a, b, c) => Math.abs(a - b) < 1e-6 && Math.abs(b - c) < 1e-6;
    if (!(eq(m.sidesABC.AB, m.sidesABC.BC, m.sidesABC.CA) &&
      [m.angles.BAC, m.angles.ABC, m.angles.BCA].every((a) => Math.abs(a - sixty) < 1e-9))) {
      ok.abc = false; failAt = `abc at t=${t}`;
    }
    if (!(eq(m.sidesADE.AD, m.sidesADE.DE, m.sidesADE.EA) &&
      [m.angles.DAE, m.angles.ADE, m.angles.DEA].every((a) => Math.abs(a - sixty) < 1e-6))) {
      ok.ade = false; failAt = `ade at t=${t}`;
    }
    // ceParallelAB is a genuine line exactly when t > 0; at t = 0 E = C.
    if (cl.ceParallelAB !== (t > 0) || !cl.ceDirectionParallel) { ok.parallel = false; failAt = `parallel at t=${t}`; }
    if (t > 0 && Math.abs(m.angles.ACE - sixty) > 1e-6) { ok.angleACE = false; failAt = `angle ACE at t=${t}`; }
    if (t < 1 && !cl.eSameSideAsC) { ok.sameSide = false; failAt = `same side at t=${t}`; }
    if (!cl.eOnCCprimeLine || !cl.ccPrimeParallelAB) { ok.eOnCC = false; failAt = `E on CC' at t=${t}`; }
    if (!close(m.ceLength, t * C.SIDE, 1e-6 * C.SIDE)) { ok.ceLength = false; failAt = `|CE| at t=${t}`; }
    if (!(cl.rotationSendsBtoC && cl.rotationMapsDE && cl.rotationMapsCCp)) { ok.rot = false; failAt = `rotation at t=${t}`; }
    const expected = { ...cl, eSameSideAsC: t < 1 ? cl.eSameSideAsC : false };
    if (!(cl.abcEquilateral && cl.adeEquilateral && cl.ceDirectionParallel && cl.angleCACp60 &&
      (t === 0 || expected.ceParallelAB === (t > 0)))) {
      if (t > 0 && !Object.entries(cl).every(([k, v]) => k === "eSameSideAsC" || v)) {
        ok.claims = false; failAt = `claims at t=${t}: ${JSON.stringify(cl)}`;
      }
    }
  }
  check("ABC is equilateral at all 1001 positions", ok.abc, failAt);
  check("ADE is equilateral at all 1001 positions", ok.ade, failAt);
  check("CE || AB (as a line) exactly when t > 0, on the whole segment", ok.parallel, failAt);
  check("angle(A, C, E) is 60 degrees for every t > 0 on the segment", ok.angleACE, failAt);
  check("E is on the same side of AD as C for every t < 1", ok.sameSide, failAt);
  check("E lies on line CC' and CC' || AB (full length) at every position", ok.eOnCC, failAt);
  check("|CE| = t * side at every position", ok.ceLength, failAt);
  check("the 60-degree turn sends B->C, D->E, C->C' at every position", ok.rot, failAt);
  check("all core claims hold together for 0 < t < 1", ok.claims, failAt);
}

/* ------------------------ 4. the rotation's own method, transcribed again */

{
  let same = true, failAt = "";
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    const s = C.fromT(t);
    const eApp = appletRotate(s.A, s.D, Math.PI / 3, -1); // Compute(): E
    const cpApp = appletRotate(s.A, s.C, Math.PI / 3, -1); // Compute(): C'
    if (!closePoint(eApp, s.E, TOL) || !closePoint(cpApp, s.Cp, TOL)) { same = false; failAt = `t=${t}`; }
  }
  check("literal GeoSDoub.Rotate transcription matches the core at every t in [0,1]", same, failAt);
}

/* --------------------- 5. an independent compass construction of E */

{
  let ok = true, failAt = "";
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    const s = C.fromT(t);
    const r = dist(s.A, s.D);
    const pts = circleIntersections(s.A, r, s.D, r);
    if (!pts.some((p) => closePoint(p, s.E, TOL))) { ok = false; failAt = `circles t=${t}`; }
    if (t < 1) {
      const want = Math.sign(cross3(s.A, s.D, s.C));
      const picked = pts.find((p) => Math.sign(cross3(s.A, s.D, p)) === want);
      if (!picked || !closePoint(picked, s.E, TOL)) { ok = false; failAt = `circle pick t=${t}`; }
      const perp = perpApex(s.A, s.D, s.C);
      if (!closePoint(perp, s.E, TOL)) { ok = false; failAt = `perp apex t=${t}`; }
      // E is the t-blend of C and C': the rotation carries the blend along BC
      // to the same blend along CC'.
      const blend = { x: s.C.x + (s.Cp.x - s.C.x) * t, y: s.C.y + (s.Cp.y - s.C.y) * t };
      if (!closePoint(blend, s.E, TOL)) { ok = false; failAt = `blend t=${t}`; }
    }
  }
  check("compass/perpendicular/blend constructions all give the core's E (every t in [0,1])", ok, failAt);
}

/* ------------------------------------- 6. the whole line BC, beyond the segment */

{
  let dirParallel = true, genuineAt = new Set(), angleOutside = true, failAt = "";
  for (let i = -200; i <= 400; i++) {
    const t = i / 200;
    const s = C.fromT(t);
    const m = C.measurements(s);
    const cl = C.claims(s);
    if (!cl.ceDirectionParallel) { dirParallel = false; failAt = `direction t=${t}`; }
    if (cl.ceParallelAB) genuineAt.add(Math.round(t * 200));
    if (t > 0 && Math.abs(m.angles.ACE - Math.PI / 3) > 1e-6) { angleOutside = false; failAt = `ACE t=${t}`; }
    if (t < 0 && Math.abs(m.angles.ACE - (2 * Math.PI) / 3) > 1e-6) { angleOutside = false; failAt = `ACE<0 t=${t}`; }
  }
  check("CE's direction is parallel to AB for every t on the line (-1..2)", dirParallel, failAt);
  check("CE is a genuine line exactly when t /= 0 on the line", !genuineAt.has(0) && genuineAt.size === 600, `genuine count ${genuineAt.size}`);
  check("angle(A,C,E) is 60 degrees for t>0 and 120 degrees for t<0 (directed lines still parallel)", angleOutside, failAt);

  const atB = C.fromT(0);
  check("at t=0: D=B, E=C, and CE is degenerate", closePoint(atB.D, atB.B, 1e-9) && closePoint(atB.E, atB.C, TOL) &&
    C.measurements(atB).degenerateCE && !C.claims(atB).ceParallelAB);
  const atC = C.fromT(1);
  check("at t=1: D=C and E=C', with CE || AB genuine", closePoint(atC.D, atC.C, 1e-9) &&
    closePoint(atC.E, atC.Cp, TOL) && C.claims(atC).ceParallelAB);
  check("at t=1 the 'same side' test is empty (C lies on AD itself)",
    cross3(atC.A, atC.D, atC.C) === 0 && !C.claims(atC).eSameSideAsC);
}

/* ------------------------------- 7. the other apex never works; random sweep */

{
  let otherParallel = 0;
  for (let i = 1; i < 1000; i++) {
    const t = i / 1000;
    const s = C.fromT(t);
    const vx = s.D.x - s.A.x, vy = s.D.y - s.A.y;
    const mx = (s.A.x + s.D.x) / 2, my = (s.A.y + s.D.y) / 2;
    const k = Math.sqrt(3) / 2;
    const cand = [
      { x: mx - k * vy, y: my + k * vx },
      { x: mx + k * vy, y: my - k * vx },
    ];
    const other = cand.find((p) => !closePoint(p, s.E, TOL));
    const ce = { x: other.x - s.C.x, y: other.y - s.C.y };
    const ab = { x: s.B.x - s.A.x, y: s.B.y - s.A.y };
    const c = Math.abs(ce.x * ab.y - ce.y * ab.x) / (C.SIDE * C.SIDE);
    if (c < 1e-9) otherParallel++;
  }
  check("the opposite-side apex on AD never makes CE parallel to AB (0 < t < 1)", otherParallel === 0,
    `parallel at ${otherParallel} positions`);

  const rand = rng(7665);
  let ok = true, tested = 0;
  for (let i = 0; i < 500; i++) {
    const s = C.fromT(rand() * 2 - 0.5);
    tested++;
    const cl = C.claims(s);
    const m = C.measurements(s);
    if (!(cl.abcEquilateral && cl.adeEquilateral && cl.ceDirectionParallel && cl.eOnCCprimeLine &&
      cl.ccPrimeParallelAB && (m.degenerateCE || cl.ceParallelAB))) ok = false;
  }
  check(`all sampled claims hold on ${tested} random positions on the line BC`, ok);
}

done("two-equilateral-triangles");
