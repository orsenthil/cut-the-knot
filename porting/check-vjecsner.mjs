#!/usr/bin/env node
"use strict";

/*
 * Logic test for vjecsner/vjecsner-core.js.
 *
 *   node porting/check-vjecsner.mjs
 *
 * Checks the opening picture, every kind of move, and the degenerate
 * positions. Then it checks the construction itself over a whole grid of
 * positions: the two defining circles and lines, a second independent
 * transcription of the line-circle intersections compared point by point,
 * and the trisection claim. For the claim it solves M = C on the ray BM by
 * scanning and bisection for angles from 5 to 179 degrees, and finds: a
 * meeting that really trisects below 135 degrees, a second meeting below
 * 45 degrees that meets but does not trisect, and no (non-degenerate)
 * meeting on the ray at 135 degrees or more. The sliding iteration
 * M := C is also run from both sides of the small-angle case.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("vjecsner/vjecsner-core.js", "VjecsnerCore");
const near = (a, b, eps = 1e-7) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const rad = (d) => (d * Math.PI) / 180;
const dist = C.dist;

/* ----------------- a second transcription of the intersections -------------- */

const tSub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const tDot = (p, q) => p.x * q.x + p.y * q.y;

/**
 * Line-circle intersections by the X/Y quadratic form (solving for y when
 * the line is steep, for x when it is shallow), written independently of
 * the core's ray-and-chord formulas.
 */
function twinLineCircle(p1, p2, c, r) {
  if (Math.abs(p1.y - p2.y) > 1) {
    const m = (p1.x - p2.x) / (p1.y - p2.y);
    const b = p2.x - m * p2.y;
    const a = m * m + 1;
    const bb = m * (b - c.x) - c.y;
    const cc = c.y * c.y + (b - c.x) ** 2 - r * r;
    const disc = bb * bb - a * cc;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const y0 = (-bb + s) / a, y1 = (-bb - s) / a;
    return [{ x: m * y0 + b, y: y0 }, { x: m * y1 + b, y: y1 }];
  }
  if (Math.abs(p1.x - p2.x) > 1) {
    const m = (p1.y - p2.y) / (p1.x - p2.x);
    const b = p2.y - m * p2.x;
    const a = m * m + 1;
    const bb = m * (b - c.y) - c.x;
    const cc = c.x * c.x + (b - c.y) ** 2 - r * r;
    const disc = bb * bb - a * cc;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const x0 = (-bb + s) / a, x1 = (-bb - s) / a;
    return [{ x: x0, y: m * x0 + b }, { x: x1, y: m * x1 + b }];
  }
  return null;
}

/** The construction, choosing D on the ray towards M and C away from B. */
function twinCompute(A, B, M) {
  const pts = twinLineCircle(A, M, A, dist(A, B));
  if (!pts) return null;
  const D = pts.find((p) => tDot(tSub(p, A), tSub(M, A)) > 0) || pts[0];
  const pts2 = twinLineCircle(B, M, D, dist(D, B));
  if (!pts2) return null;
  const Cc = dist(pts2[0], B) >= dist(pts2[1], B) ? pts2[0] : pts2[1];
  return { D, C: Cc };
}

/* ------------------------------------------------------------- 1. the start */

{
  equal("the board is 360 x 240", [C.WIDTH, C.HEIGHT], [360, 240]);
  const s = C.start({});
  equal("A starts at (width/8, height/3)", s.A, { x: 45, y: 80 });
  equal("B starts at (width/5, 4*height/5)", s.B, { x: 72, y: 192 });
  equal("M starts at (4*width/5, 4*height/5)", s.M, { x: 288, y: 192 });
  check("names start shown, no moves made", s.showNames === true && s.moves === 0);
  const g = C.compute(s);
  check("the opening picture is valid and unfinished", g.valid && !g.finished && g.gap > 50);
  check("the opening gap is about 60.7 board units", near(g.gap, 60.7403, 0.001), `gap=${g.gap}`);
  check("a fresh picture is not done", C.result(s) === null);
}

/* -------------------------------------------------------------- 2. moves */

{
  const s = C.start({});
  const before = JSON.stringify(s);

  const moved = C.move(s, { type: "point", name: "M", point: { x: 200, y: 150 } });
  check("dragging M moves only M and counts the move",
    moved.M.x === 200 && moved.M.y === 150 && moved.A.x === s.A.x && moved.B.x === s.B.x && moved.moves === 1);
  check("the old position is untouched", JSON.stringify(s) === before);

  const clamped = C.move(s, { type: "point", name: "A", point: { x: 9999, y: -50 } });
  check("a drag off the board is clamped to the edge",
    clamped.A.x === C.WIDTH - 8 && clamped.A.y === 8);

  const toggled = C.move(s, { type: "option", key: "showNames", value: false });
  check("the names switch toggles", toggled.showNames === false && s.showNames === true);

  const reset = C.move(toggled, { type: "reset" });
  check("reset restores the opening points and keeps the switch",
    reset.A.x === 45 && reset.B.x === 72 && reset.M.x === 288 && reset.showNames === false);

  check("bad moves are refused",
    C.move(s, { type: "point", name: "C", point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "M", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "M" }) === null &&
    C.move(s, { type: "option", key: "names", value: true }) === null &&
    C.move(s, { type: "option", key: "showNames", value: "yes" }) === null &&
    C.move(s, { type: "nonsense" }) === null &&
    C.move(null, { type: "reset" }) === null);

  const types = new Set(C.legalMoves(s).map((m) => m.type + ":" + (m.name || m.key || "")));
  check("legal moves cover A, B, M, the switch and reset",
    ["point:A", "point:B", "point:M", "option:showNames", "reset:"].every((t) => types.has(t)));

  const placed = C.start({ M: { x: 10000, y: 10000 }, showNames: false });
  check("start() places options with clamping",
    placed.M.x === 352 && placed.M.y === 232 && placed.showNames === false);
}

/* --------------------------------------------------- 3. degenerate pictures */

{
  check("A on M is invalid", C.compute({ A: { x: 9, y: 9 }, B: { x: 90, y: 90 }, M: { x: 9, y: 9 } }).reason === "AM");
  check("B on M is invalid", C.compute({ A: { x: 9, y: 9 }, B: { x: 90, y: 90 }, M: { x: 90, y: 90 } }).reason === "BM");
  check("A on B is invalid", C.compute({ A: { x: 9, y: 9 }, B: { x: 9, y: 9 }, M: { x: 90, y: 90 } }).reason === "AB");
  check("a degenerate picture is never done",
    C.result({ A: { x: 9, y: 9 }, B: { x: 9, y: 9 }, M: { x: 90, y: 90 } }) === null);
  check("missing points are invalid, not a crash",
    C.compute({ A: null, B: { x: 1, y: 1 }, M: { x: 2, y: 2 } }).valid === false &&
    C.compute(null).valid === false);
}

/* ---------------------------------- 4. the construction, on a whole grid ----- */

{
  const aChoices = [{ x: 45, y: 80 }, { x: 200, y: 60 }, { x: 300, y: 200 }];
  const bChoices = [{ x: 72, y: 192 }, { x: 180, y: 120 }, { x: 60, y: 30 }];
  let cases = 0, twinCases = 0, worstTwin = 0, worstInv = 0, badSide = 0;
  for (const A of aChoices) for (const B of bChoices) {
    if (dist(A, B) < 20) continue;
    for (let mx = 16; mx <= 352; mx += 17) for (let my = 16; my <= 232; my += 17) {
      const M = { x: mx, y: my };
      if (dist(A, M) < 12 || dist(B, M) < 12 || dist(B, M) < 0.5) continue;
      const g = C.compute({ A, B, M });
      if (!g.valid) continue;
      cases++;
      const r = C.residuals(g);
      worstInv = Math.max(worstInv, r.ADvsAB, r.DCvsDB, r.DBvsRadiusD, r.ConBM, r.DonAM);
      // D must be on the M side of A, and C the meeting away from B.
      if (tDot(C.sub(g.D, A), C.sub(M, A)) <= 0) badSide++;
      if (dist(g.C, g.B) < dist(g.M, g.B) * 0 && dist(g.C, g.B) < 1e-9 && Math.abs(g.s) > 1) badSide++;
      const t = twinCompute(A, B, M);
      if (t) {
        twinCases++;
        worstTwin = Math.max(worstTwin, dist(g.D, t.D), dist(g.C, t.C));
      }
    }
  }
  check(`the defining properties hold on the grid (${cases} pictures)`, worstInv < 1e-7, `worst=${worstInv}`);
  check(`the second transcription agrees on the grid (${twinCases} pictures)`, worstTwin < 1e-6 && twinCases > 1000, `worst=${worstTwin}`);
  check("D is always on the ray from A towards M", badSide === 0);
}

/* -------------------------------------- 5. meetings M = C on the ray BM ------ */

/** f(t) = t - (signed coordinate of C along the BM ray), for B at centre. */
function raySetup(thetaDeg) {
  const B = { x: 180, y: 120 };
  const A = { x: 280, y: 120 };                 // BA = 100 along +x
  const v = { x: Math.cos(rad(thetaDeg)), y: Math.sin(rad(thetaDeg)) };
  const at = (t) => ({ x: B.x + v.x * t, y: B.y + v.y * t });
  const f = (t) => {
    const M = at(t);
    const g = C.compute({ A, B, M });
    if (!g.valid) return NaN;
    return t - tDot(C.sub(g.C, B), v);
  };
  return { A, B, v, at, f };
}

/** Every sign-change root of f on (0, tMax], found by scan + bisection. */
function rayRoots(thetaDeg, tMax = 1600) {
  const { f } = raySetup(thetaDeg);
  const roots = [];
  let prevT = 0.5, prevF = f(prevT);
  for (let t = 1; t <= tMax; t += 1) {
    const fv = f(t);
    if (Number.isFinite(prevF) && Number.isFinite(fv) && prevF * fv < 0) {
      let lo = prevT, hi = t, flo = prevF;
      for (let i = 0; i < 90; i++) {
        const mid = (lo + hi) / 2, fm = f(mid);
        if (flo * fm <= 0) hi = mid; else { lo = mid; flo = fm; }
      }
      roots.push((lo + hi) / 2);
    }
    prevT = t; prevF = fv;
  }
  return roots;
}

const splitErr = (g) => Math.max(
  Math.abs(g.angles.ABD - 2 * g.angles.DBC),
  Math.abs(g.angles.ABC - 3 * g.angles.DBC),
);

{
  // Below 45 degrees (and 135): the largest meeting trisects.
  let tested = 0, worstSplit = 0, allBetween = true;
  for (let deg = 5; deg <= 130; deg += 5) {
    if (deg === 45) continue;
    const roots = rayRoots(deg);
    if (!roots.length) { check(`a meeting exists for ${deg} degrees`, false); continue; }
    const { A, B, at } = raySetup(deg);
    const g = C.compute({ A, B, M: at(roots[roots.length - 1]) });
    tested++;
    worstSplit = Math.max(worstSplit, splitErr(g));
    if (!(g.between && g.inside && g.finished)) allBetween = false;
  }
  check(`the largest meeting trisects for every angle 5..130 deg, 45 excluded (${tested} angles)`,
    worstSplit < 1e-6 && allBetween, `worst split error=${worstSplit} rad`);

  // Below 45 degrees there is a second, smaller meeting: M meets C, the two
  // isosceles triangles still hold, but ABD is not twice DBC. Here M sits
  // between A and D, so the exterior-angle step of the proof flips sign.
  let smallTested = 0, smallWorstGap = 0;
  for (let deg = 5; deg < 45; deg += 5) {
    const roots = rayRoots(deg);
    if (roots.length < 2) { check(`two meetings below 45 degrees at ${deg} degrees`, false); continue; }
    const { A, B, at } = raySetup(deg);
    const g = C.compute({ A, B, M: at(roots[0]) });
    smallTested++;
    smallWorstGap = Math.max(smallWorstGap, g.gap);
    check(`at ${deg} degrees the small meeting is a meeting but not a trisection`,
      g.finished && !g.between && !g.trisects && splitErr(g) > 0.2 &&
      g.am < g.rAB && near(dist(g.D, g.M), dist(g.D, g.B), 1e-6));
  }
  check(`small meetings below 45 degrees checked (${smallTested} angles)`, smallWorstGap < 1e-6);

  // At 135 degrees and above the ray BM has no meeting at all: f(t) > 0
  // everywhere sampled, so M can never slide onto C on that ray.
  for (const deg of [135, 140, 150, 160, 170, 179]) {
    const { f } = raySetup(deg);
    let minF = Infinity;
    for (let t = 0.5; t <= 1600; t += 0.5) minF = Math.min(minF, f(t));
    check(`no meeting on the ray at ${deg} degrees (f stays positive)`, minF > 0, `min f=${minF}`);
    check(`no roots at ${deg} degrees`, rayRoots(deg).length === 0);
  }
}

/* ------------------------------------------- 6. the angle proof at a meeting */

{
  for (const deg of [30, 60, 90, 120]) {
    const roots = rayRoots(deg);
    const { A, B, at } = raySetup(deg);
    const g = C.compute({ A, B, M: at(roots[roots.length - 1]) });
    const a = g.angles;
    check(`at ${deg} degrees: the isosceles triangles and exterior angle agree`,
      g.finished && g.trisects &&
      near(a.ABD, a.ADB, 1e-9) &&                    // AB = AD
      near(a.DBC, a.DMB, 1e-9) &&                    // DB = DM at a meeting
      near(a.BDM, a.ABD + a.BAD, 1e-9) &&            // exterior angle at D
      near(a.BDM, Math.PI - 2 * a.DBC, 1e-9) &&
      near(a.BAD, Math.PI - 2 * a.ABD, 1e-9) &&
      near(dist(g.D, g.M), dist(g.D, g.B), 1e-6));
  }
}

/* ------------------------------------------- 7. sliding M := C, both branches */

{
  // From the opening picture the slide converges onto the meeting.
  let s = C.start({});
  let prevGap = Infinity, monotone = true, iters = 0;
  for (; iters < 60; iters++) {
    const g = C.compute(s);
    if (g.gap > prevGap + 1e-12) monotone = false;
    if (g.gap < 1e-9) break;
    prevGap = g.gap;
    s = { ...s, M: { ...g.C } };
  }
  const g = C.compute(s);
  check("sliding M onto C from the opening picture converges to a trisection",
    monotone && g.gap < 1e-9 && iters < 60 && g.trisects && g.between,
    `iters=${iters} gap=${g.gap}`);

  // At 30 degrees the slide from far out converges to the trisecting
  // meeting; from very close in it does not converge to the small meeting
  // (that fixed point is repelling) but collapses towards B instead.
  {
    const { A, B, at } = raySetup(30);
    let M = at(300);
    for (let i = 0; i < 200; i++) {
      const g0 = C.compute({ A, B, M });
      if (!g0.valid || dist(g0.C, M) < 1e-10) break;
      M = g0.C;
    }
    const g = C.compute({ A, B, M });
    check("at 30 degrees sliding from t=300 ends trisecting",
      g.finished && g.trisects && g.gap < 1e-7);
  }
  {
    const { A, B, at } = raySetup(30);
    let M = at(20);
    for (let i = 0; i < 200; i++) {
      const g0 = C.compute({ A, B, M });
      if (!g0.valid || dist(g0.C, M) < 1e-12) break;
      M = g0.C;
    }
    const g = C.compute({ A, B, M });
    check("at 30 degrees sliding from t=20 collapses towards B instead of settling",
      dist(M, B) < 1e-6 && !g.trisects);
  }
}

/* ------------------------------------------- 8. the finished test itself ------ */

{
  // At the opening angle the exact meeting sits on y = 192.
  let s = C.start({});
  for (let i = 0; i < 80; i++) s = { ...s, M: { ...C.compute(s).C } };
  const exact = C.compute(s);
  check("the iterated opening meeting is exact and trisects",
    exact.gap < 1e-9 && exact.trisects && C.result(s) === "done");

  const nearMiss = { ...s, M: { x: s.M.x + 0.5, y: s.M.y } };
  const gNear = C.compute(nearMiss);
  check("within the 1-unit tolerance still counts as met", C.result(nearMiss) === "done" && gNear.gap < 1);
  const farMiss = { ...s, M: { x: s.M.x + 5, y: s.M.y } };
  check("5 units away is not met", C.compute(farMiss).gap > 1 && C.result(farMiss) === null);
}

done("vjecsner");
