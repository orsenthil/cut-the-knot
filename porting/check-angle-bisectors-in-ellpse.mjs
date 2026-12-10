#!/usr/bin/env node
"use strict";

/*
 * Logic test for angle-bisectors-in-ellpse/angle-bisectors-in-ellpse-core.js.
 *
 *   node porting/check-angle-bisectors-in-ellpse.mjs
 *
 * Section 2 writes the applet's Compute path a second time, literally: the
 * radius-1000 circle tangent, the Cramer line intersection with its
 * determinant guard, the signed-angle snap, the rectangle mirroring, the
 * nearest-point feet and the foci, then compares every drawn point with the
 * core. Section 3 checks the statement and every step of its proof on a grid
 * of ellipse shapes and point positions: ES bisects angle AEB and FS bisects
 * AFB; each focus-to-point distance sum is the constant 2 * major axis; the
 * reflections M and N of F lie beyond A and B on the rays from E, at that
 * same distance from E; S is equidistant from M, N and F; and the feet of
 * the foci on the tangents lie on the auxiliary circle. Section 4 pins the
 * cases where the statement has no S at all.
 */

import { readFileSync } from "node:fs";
import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("angle-bisectors-in-ellpse/angle-bisectors-in-ellpse-core.js", "AngleBisectorsInEllpseCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) =>
  p && q && Number.isFinite(p.x) && Number.isFinite(q.x) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/* A state with the given half-axes about the usual centre. */
function shapeState(a, b, tA, tB) {
  const V = [P(200 - a, 150 + b), P(200 + a, 150 + b), P(200 + a, 150 - b), P(200 - b * 0 + 200 - a, 150 - b)];
  V[3] = P(200 - a, 150 - b);
  const s = C.start({ V });
  s.A = C.pointAt(C.ellipseFrom(V), tA);
  s.B = C.pointAt(C.ellipseFrom(V), tB);
  return s;
}

/* Independent angle at v between rays to p and q, in degrees. */
function angleDeg(v, p, q) {
  const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
  const cosv = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by));
  return (Math.acos(Math.max(-1, Math.min(1, cosv))) * 180) / Math.PI;
}

/* ------------------------------------- a second transcription, literal */

function appletOrientation(a, b, c) {
  const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return s > 0 ? 1 : -1;
}

function appletSignedAngle(a, b, c) {
  const sq = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2;
  const v = (sq(a, b) + sq(a, c) - sq(b, c)) / (2 * Math.sqrt(sq(a, b)) * Math.sqrt(sq(a, c)));
  const ang = Math.acos(Math.max(-1, Math.min(1, v)));
  return appletOrientation(a, b, c) === 1 ? ang : -ang;
}

function appletEllipse(V) {
  const center = P((V[0].x + V[1].x) / 2, (V[1].y + V[2].y) / 2);
  return {
    center, inf: P(center.x + 200, center.y),
    A: (V[1].x - V[0].x) / 2, B: (V[1].y - V[2].y) / 2,
  };
}

function appletEllipseAt(e, t) {
  return P(e.center.x + e.A * Math.cos(t), e.center.y + e.B * Math.sin(t));
}

function appletCircleTangent(u) {
  if (Math.abs(Math.hypot(u.x, u.y) - 1000) > 1) return null;
  return P(u.x + u.y, u.y - u.x);
}

function appletTangentAt(e, p) {
  const u = P(((p.x - e.center.x) / e.A) * 1000, ((p.y - e.center.y) / e.B) * 1000);
  const t = appletCircleTangent(u);
  if (!t) return null;
  return P(e.center.x + (t.x * e.A) / 1000, e.center.y + (t.y * e.B) / 1000);
}

/* GeoSDoub.Intersect, numerator for numerator from the bytecode. */
function appletIntersect(a, b, c, d) {
  const s4 = a.y - b.y, s6 = b.x - a.x, s8 = a.x * b.y - a.y * b.x;
  const s10 = c.y - d.y, s12 = d.x - c.x, s14 = c.x * d.y - c.y * d.x;
  const s16 = s6 * s14 - s12 * s8;
  const s18 = s8 * s10 - s14 * s4;
  const s20 = s4 * s12 - s10 * s6;
  if (Math.abs(s20) < 1) return P(NaN, NaN);
  return P(s16 / s20, s18 / s20);
}

function appletNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return P(p.x, p.y);
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return P(a.x + dx * t, a.y + dy * t);
}

function appletReflect(p, a, b) {
  const f = appletNearest(p, a, b);
  return P(2 * f.x - p.x, 2 * f.y - p.y);
}

function appletFoci(e) {
  const aa = Math.abs(e.A), bb = Math.abs(e.B);
  const big = aa > bb ? aa : bb, small = aa > bb ? bb : aa;
  const c = Math.sqrt(big * big - small * small);
  return aa > bb
    ? [P(e.center.x - c, e.center.y), P(e.center.x + c, e.center.y)]
    : [P(e.center.x, e.center.y - c), P(e.center.x, e.center.y + c)];
}

function appletKeepOn(e, p) {
  const u = P((p.x - e.center.x) / e.A, (p.y - e.center.y) / e.B);
  const w = P(e.center.x + u.x, e.center.y + u.y);
  return appletEllipseAt(e, appletSignedAngle(e.center, e.inf, w));
}

function appletMaintainRect(V, index, p) {
  const center = appletEllipse(V).center;
  const dx = center.x - p.x, dy = center.y - p.y;
  const v = V.map((q) => P(q.x, q.y));
  v[index] = P(p.x, p.y);
  const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
  if (index === 0) {
    set(1, center.x + dx, center.y - dy); set(2, center.x + dx, center.y + dy); set(3, center.x - dx, center.y + dy);
  } else if (index === 1) {
    set(0, center.x + dx, center.y - dy); set(2, center.x - dx, center.y + dy); set(3, center.x + dx, center.y + dy);
  } else if (index === 2) {
    set(0, center.x + dx, center.y + dy); set(1, center.x - dx, center.y + dy); set(3, center.x + dx, center.y - dy);
  } else {
    set(0, center.x - dx, center.y + dy); set(1, center.x + dx, center.y + dy); set(2, center.x + dx, center.y - dy);
  }
  return v;
}

function appletCompute(state) {
  const e = appletEllipse(state.V);
  const qA = appletTangentAt(e, state.A);
  const qB = appletTangentAt(e, state.B);
  const TA = qA ? { p: state.A, q: qA } : null;
  const TB = qB ? { p: state.B, q: qB } : null;
  const S = TA && TB ? appletIntersect(TA.p, TA.q, TB.p, TB.q) : P(NaN, NaN);
  const F = appletFoci(e);
  const Feet = [
    [appletNearest(F[0], TA.p, TA.q), appletNearest(F[0], TB.p, TB.q)],
    [appletNearest(F[1], TA.p, TA.q), appletNearest(F[1], TB.p, TB.q)],
  ];
  const M = appletReflect(F[1], TA.p, TA.q);
  const N = appletReflect(F[1], TB.p, TB.q);
  return { e, TA, TB, S, F, Feet, M, N, radius: dist(F[0], M) };
}

/* -------------------------------------------------- 1. the opening picture */

{
  const s = C.start();
  equal("the four corners are a fifth of the canvas from the centre",
    s.V.map((p) => [p.x, p.y]), [[120, 210], [280, 210], [280, 90], [120, 90]]);
  equal("the starting angles are the applet's", C.START_ANGLES,
    [-2.356194490192345, -1.4279966607226333]);
  const e = C.ellipseFrom(s.V);
  check("A and B start at EllipseAt of those angles",
    closePoint(s.A, appletEllipseAt(e, C.START_ANGLES[0]), 1e-9) &&
    closePoint(s.B, appletEllipseAt(e, C.START_ANGLES[1]), 1e-9));
  check("the half-axes are 80 and 60 about (200, 150)",
    e.A === 80 && e.B === 60 && e.center.x === 200 && e.center.y === 150);
  const f = C.compute(s);
  check("the opening foci are at centre +/- sqrt(80^2 - 60^2) on the x-axis",
    closePoint(f.E, P(200 - Math.sqrt(2800), 150), 1e-9) &&
    closePoint(f.Ffocus, P(200 + Math.sqrt(2800), 150), 1e-9));
  check("the opening S is finite and the hint circle has radius 160",
    finite(f.S) && close(f.bigCircle.radius, 160, 1e-9) &&
    closePoint(f.bigCircle.center, f.E, 1e-12));
  const c = C.claims(s);
  check("at the start ES and FS both bisect their angles",
    c.hasS && c.angleEdiff < 1e-9 && c.angleFdiff < 1e-9,
    `diffs ${c.angleEdiff}, ${c.angleFdiff}`);
  check("a fresh picture is not done and cannot be won or lost",
    C.result(s) === null && s.explored === false);
  check("the opening choices are names and statement on, hint off",
    s.showNames === true && s.showStatement === true && s.showHint === false);
}

/* ------------------------- 2. the same points as the literal transcription */

{
  const rnd = rng(7707);
  let ok = true, tested = 0, missing = 0;
  for (let n = 0; n < 400; n++) {
    const a = 35 + rnd() * 130, b = 25 + rnd() * 110;
    const tA = -Math.PI + rnd() * 2 * Math.PI;
    const tB = n % 97 === 0 ? tA + Math.PI : -Math.PI + rnd() * 2 * Math.PI;
    const s = shapeState(a, b, tA, tB);
    const got = C.compute(s), want = appletCompute(s);
    tested++;
    const tol = 1e-6 * Math.max(1, a, b);
    const samePoint = (p, q) =>
      (Number.isNaN(p.x) && Number.isNaN(q.x)) || closePoint(p, q, tol);
    if (!samePoint(got.Sraw, want.S)) ok = false;
    if (!closePoint(got.TA.q, want.TA.q, tol) || !closePoint(got.TB.q, want.TB.q, tol)) ok = false;
    if (!closePoint(got.E, want.F[0], tol) || !closePoint(got.Ffocus, want.F[1], tol)) ok = false;
    if (!closePoint(got.M, want.M, tol) || !closePoint(got.N, want.N, tol)) ok = false;
    if (!close(got.bigCircle.radius, want.radius, tol)) ok = false;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      if (!closePoint(got.Feet[i][j], want.Feet[i][j], tol)) ok = false;
    }
    if (!got.S) missing++;
  }
  check(`core matches the literal transcription on ${tested} random ellipses`, ok && tested === 400);
  check("some random pairs really have no meeting point (parallel tangents)", missing > 0, String(missing));

  /* Dragging: the snap and the mirror, against the same transcription. */
  let snapOK = true, mirrorOK = true;
  for (let n = 0; n < 200; n++) {
    const s = shapeState(40 + rnd() * 120, 30 + rnd() * 100,
      -Math.PI + rnd() * 6, -Math.PI + rnd() * 6);
    const p = P(40 + rnd() * 320, 30 + rnd() * 240);
    if (Math.abs(p.x - 200) < 2 || Math.abs(p.y - 150) < 2) continue;
    const ee = appletEllipse(s.V);
    if (!closePoint(C.keepOnEllipse(C.ellipseFrom(s.V), p), appletKeepOn(ee, p), 1e-6)) snapOK = false;
    const corner = n % 4;
    const q = P(30 + rnd() * 340, 25 + rnd() * 250);
    if (!C.pointIsGood(q)) continue;
    const Vgot = C.maintainRect(s.V, corner, q);
    const Vwant = appletMaintainRect(s.V, corner, q);
    if (!Vgot.every((v, k) => closePoint(v, Vwant[k], 1e-9))) mirrorOK = false;
  }
  check("KeepOnEllipse matches the literal signed-angle snap", snapOK);
  check("MaintainRect mirrors exactly as the literal branches do", mirrorOK);
}

/* -------------------------------------------------- 3. the statement itself */

{
  const shapes = [[80, 60], [60, 80], [120, 40], [40, 120], [70, 70], [100, 25]];
  const step = 10; // degrees
  let finiteCount = 0, missingCount = 0;
  let worstAngleE = 0, worstAngleF = 0, worstSum = 0, worstEM = 0;
  let worstCollinearA = 0, worstBetweenA = 0, worstS = 0, worstFoot = 0;
  let bad = 0;
  for (const [a, b] of shapes) {
    const major = Math.max(a, b);
    for (let ia = 0; ia < 360 / step; ia++) {
      for (let ib = 0; ib < 360 / step; ib++) {
        const s = shapeState(a, b, (ia * step * Math.PI) / 180, (ib * step * Math.PI) / 180);
        const g = C.compute(s);
        if (!g.S) { missingCount++; continue; }
        finiteCount++;
        const E = g.E, F = g.Ffocus, S = g.S, M = g.M, N = g.N;
        const dE = Math.abs(angleDeg(E, s.A, S) - angleDeg(E, S, s.B));
        const dF = Math.abs(angleDeg(F, s.A, S) - angleDeg(F, S, s.B));
        worstAngleE = Math.max(worstAngleE, dE);
        worstAngleF = Math.max(worstAngleF, dF);
        worstSum = Math.max(worstSum,
          Math.abs(dist(E, s.A) + dist(F, s.A) - 2 * major),
          Math.abs(dist(E, s.B) + dist(F, s.B) - 2 * major));
        worstEM = Math.max(worstEM, Math.abs(dist(E, M) - 2 * major), Math.abs(dist(E, N) - 2 * major));
        /* A on segment EM and B on segment EN: cross product ~ 0, lengths add. */
        const crossA = Math.abs((M.x - E.x) * (s.A.y - E.y) - (M.y - E.y) * (s.A.x - E.x)) /
          (dist(E, M) * Math.max(1, dist(E, s.A)));
        const crossB = Math.abs((N.x - E.x) * (s.B.y - E.y) - (N.y - E.y) * (s.B.x - E.x)) /
          (dist(E, N) * Math.max(1, dist(E, s.B)));
        worstCollinearA = Math.max(worstCollinearA, crossA, crossB);
        worstBetweenA = Math.max(worstBetweenA,
          Math.abs(dist(E, s.A) + dist(s.A, M) - dist(E, M)),
          Math.abs(dist(E, s.B) + dist(s.B, N) - dist(E, N)));
        worstS = Math.max(worstS,
          Math.abs(dist(S, M) - dist(S, F)), Math.abs(dist(S, N) - dist(S, F)),
          Math.abs(dist(S, M) - dist(S, N)));
        for (const footRow of g.Feet) for (const foot of footRow) {
          worstFoot = Math.max(worstFoot, Math.abs(dist(g.ellipse.center, foot) - major));
        }
        if (dE > 1e-6 || dF > 1e-6 || worstSum > 1e-6 * major) bad++;
      }
    }
  }
  check("grid configurations with a meeting point S", finiteCount > 6000, String(finiteCount));
  check("grid configurations with parallel tangents (no S) are the antipodal ones",
    missingCount > 0, String(missingCount));
  check("ES bisects angle AEB on the whole grid", worstAngleE < 1e-6, `${worstAngleE} degrees`);
  check("FS bisects angle AFB on the whole grid", worstAngleF < 1e-6, `${worstAngleF} degrees`);
  check("EA + FA and EB + FB both equal twice the major axis", worstSum < 1e-6,
    `${worstSum}`);
  check("EM and EN both equal that constant sum", worstEM < 1e-6, `${worstEM}`);
  check("A lies on ray EM beyond E and B lies on ray EN (the proof's collinearity)",
    worstCollinearA < 1e-9 && worstBetweenA < 1e-6,
    `${worstCollinearA}, ${worstBetweenA}`);
  check("S is the circumcentre of MFN: SM = SN = SF", worstS < 1e-6, `${worstS}`);
  check("every focus foot on a tangent lies on the auxiliary circle", worstFoot < 1e-6, `${worstFoot}`);
  check("no grid counterexample to the statement", bad === 0, String(bad));
}

/* ------------------------------------------------------ 4. edges and moves */

{
  const s = C.start();

  /* A = B: one tangent, no meeting point. */
  const coincident = { ...s, B: { ...s.A } };
  const gc = C.compute(coincident);
  check("coincident A and B give a NaN intersection and no S",
    Number.isNaN(gc.Sraw.x) && gc.S === null);
  check("coincident A and B are described as one shared tangent",
    /come together/.test(C.describe(coincident)), C.describe(coincident));

  /* B antipodal to A: parallel tangents, no meeting point. */
  const anti = shapeState(80, 60, 0.4, 0.4 + Math.PI);
  const ga = C.compute(anti);
  check("antipodal A and B give parallel tangents and no S",
    Number.isNaN(ga.Sraw.x) && ga.S === null);
  check("antipodal A and B are described as parallel tangents",
    /parallel/.test(C.describe(anti)), C.describe(anti));

  /* Just off antipodal: S exists far away, and the angles still match. */
  for (const off of [0.01, -0.01, 0.1]) {
    const near = shapeState(80, 60, 0.3, 0.3 + Math.PI + off);
    const c = C.claims(near);
    check(`nearly antipodal (offset ${off}) still has equal angles at both foci`,
      c.hasS && c.angleEdiff < 1e-4 && c.angleFdiff < 1e-4,
      c.hasS ? `${c.angleEdiff}, ${c.angleFdiff}` : "no S");
  }

  /* A circle: the foci coincide at the centre and the statement survives. */
  const circ = shapeState(70, 70, -2.0, -0.7);
  const cc = C.claims(circ);
  check("on a circle both foci are the centre and ES still bisects",
    closePoint(C.compute(circ).E, P(200, 150), 1e-12) && cc.angleEdiff < 1e-9);
  /* A tall ellipse: the foci go on the vertical axis, E above F. */
  const tall = shapeState(50, 110, 0.2, 2.2);
  const ft = C.compute(tall).F;
  check("a tall ellipse puts its foci on the vertical axis, E first",
    ft[0].x === 200 && ft[1].x === 200 && ft[0].y < 150 && ft[1].y > 150 &&
    close(150 - ft[0].y, Math.sqrt(110 * 110 - 50 * 50), 1e-9));

  /* The intersection guard itself. */
  check("near-parallel lines below the determinant guard give NaN",
    Number.isNaN(C.intersect(P(0, 0), P(10, 0), P(0, 0.01), P(10, 0.02)).x));
  check("a plain crossing is found exactly",
    closePoint(C.intersect(P(0, 0), P(10, 0), P(5, -5), P(5, 5)), P(5, 0), 1e-12));

  /* Moves. */
  const moved = C.movePoint(s, "A", P(200, 150));
  const e0 = C.ellipseFrom(s.V);
  check("dragging A to the centre lands on the ellipse, not at NaN",
    finite(moved.A) && close(((moved.A.x - 200) / 80) ** 2 + ((moved.A.y - 150) / 60) ** 2, 1, 1e-9));
  check("a dragged point lands on the ellipse wherever it is dropped",
    (() => {
      const rnd = rng(41);
      for (let i = 0; i < 100; i++) {
        const q = C.movePoint(s, "B", P(rnd() * 400, rnd() * 300));
        if (!finite(q.B)) return false;
        const v = ((q.B.x - e0.center.x) / e0.A) ** 2 + ((q.B.y - e0.center.y) / e0.B) ** 2;
        if (!close(v, 1, 1e-9)) return false;
      }
      return true;
    })());
  check("moving A leaves B, the frame and the old state alone",
    closePoint(moved.B, s.B, 0) && moved.V.every((v, i) => closePoint(v, s.V[i], 0)) &&
    closePoint(s.A, C.start().A, 0));
  check("an unknown point is refused", C.movePoint(s, "Q", P(1, 2)) === s);
  check("the template move() dispatch agrees",
    closePoint(C.move(s, "B", P(300, 80)).B, C.movePoint(s, "B", P(300, 80)).B, 0) &&
    C.move(s, "Q", P(1, 2)) === null);

  const guarded = C.moveCorner(s, "V0", P(205, 152));
  check("a corner dragged to the centre lines is refused", guarded === s);
  const resized = C.moveCorner(s, "V0", P(90, 230));
  check("dragging V0 mirrors the other corners about the fixed centre",
    closePoint(resized.V[0], P(90, 230), 0) && closePoint(resized.V[1], P(310, 230), 0) &&
    closePoint(resized.V[2], P(310, 70), 0) && closePoint(resized.V[3], P(90, 70), 0));
  check("A and B are re-snapped onto the resized ellipse",
    [resized.A, resized.B].every((p) => {
      const e2 = C.ellipseFrom(resized.V);
      return close(((p.x - e2.center.x) / e2.A) ** 2 + ((p.y - e2.center.y) / e2.B) ** 2, 1, 1e-9);
    }));
  check("a corner drag leaves the old frame untouched",
    closePoint(s.V[0], P(120, 210), 0));

  /* Options, reset and the explored mark. */
  const hintOn = C.option(s, "showHint", true);
  check("each Show option turns on and off independently",
    hintOn.showHint === true && C.option(hintOn, "showHint", false).showHint === false &&
    hintOn.showNames === true && hintOn.showStatement === true);
  check("an unknown option is ignored", C.option(s, "showAll", true) === s);
  check("any move or option marks the picture explored (done)",
    C.result(hintOn) === "done" && C.result(moved) === "done" && C.result(resized) === "done");
  const back = C.reset(hintOn);
  check("reset restores A, B and the frame but keeps the Show choices",
    closePoint(back.A, s.A, 0) && closePoint(back.B, s.B, 0) &&
    back.V.every((v, i) => closePoint(v, s.V[i], 0)) &&
    back.showHint === true && back.explored === true);
  equal("the legal moves are the two points and the four corners",
    C.legalMoves(s), ["A", "B", "V0", "V1", "V2", "V3"]);

  /* The core is plain data in, plain data out. */
  check("the saved state is JSON-safe board-unit data",
    JSON.parse(JSON.stringify(s)).V.length === 4 && finite(JSON.parse(JSON.stringify(s)).A));
  const src = readFileSync("angle-bisectors-in-ellpse/angle-bisectors-in-ellpse-core.js", "utf8");
  check("the core touches no DOM",
    !/document\.|window\.|localStorage/.test(src));
}

done("angle-bisectors-in-ellpse");
