#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-bisector/ortho-bisector-core.js.
 *
 *   node porting/check-ortho-bisector.mjs
 *
 * 1. The start, dragging constraints and the NoDraw guard, against a literal
 *    second transcription of OrthoBisectorCanvas.init/UpgradePoints/Compute,
 *    GeoSDoub.NearestPoint/Intersect and RoTri.Move, over every integer
 *    position of D and E on and off the legs for several canvas sizes.
 * 2. The page's claim KL = BL and each step of its proof (CD = CE, the quarter
 *    turn ACE -> CFB, three parallels, equal intercepts) checked exhaustively
 *    for every integer leg length and D/E distance, plus random fractional
 *    layouts, against an independent parameterisation of the hypotenuse.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ortho-bisector/ortho-bisector-core.js", "OrthoBisectorCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const closeState = (s, t, tol) =>
  ["A", "B", "C", "D", "E"].every((k) => closePoint(s[k], t[k], tol));
const stateAt = (start, d, e) => ({
  A: { ...start.A }, B: { ...start.B }, C: { ...start.C },
  D: { x: start.C.x, y: start.C.y - d },
  E: { x: start.C.x + e, y: start.C.y },
});

/* ------------------- the applet's own methods, transcribed from the bytecode */

function appletStart(w, h) {
  const u = Math.trunc(w / 4), v = Math.trunc(h / 5);
  const Cc = { x: u, y: h - 2 * v };
  const A = { x: Cc.x, y: v };
  const B = { x: Cc.x + (Cc.y - A.y), y: Cc.y };
  const D = { x: Cc.x, y: Cc.y - v };
  const E = { x: Cc.x + (Cc.y - D.y), y: Cc.y };
  return { A, B, C: Cc, D, E, F: { x: Cc.x, y: 0 } };
}

/* Fix(1) = x held; Fix(2) = y held; UpgradePoints moves the partner. */
function appletUpgrade(s, name, p) {
  const t = {
    A: { ...s.A }, B: { ...s.B }, C: { ...s.C }, D: { ...s.D }, E: { ...s.E }, F: { ...s.F },
  };
  const Cc = t.C;
  if (name === "A") {
    t.A = { x: t.A.x, y: p.y };
    t.B = { x: Cc.x + (Cc.y - t.A.y), y: t.B.y };
  } else if (name === "B") {
    t.B = { x: p.x, y: t.B.y };
    t.A = { x: t.A.x, y: Cc.y - (t.B.x - Cc.x) };
  } else if (name === "D") {
    t.D = { x: t.D.x, y: p.y };
    t.E = { x: Cc.x + (Cc.y - t.D.y), y: t.E.y };
  } else if (name === "E") {
    t.E = { x: p.x, y: t.E.y };
    t.D = { x: t.D.x, y: Cc.y - (t.E.x - Cc.x) };
  }
  return t;
}

/* GeoSDoub.NearestPoint(P, A, B), including its 0.1 early return. */
function appletNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const dotp = (p.x - a.x) * dx + (p.y - a.y) * dy;
  const t = dotp / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/* GeoSDoub.Intersect: ax+by+c=0 for each line, det < 1 means NaN. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* OrthoBisectorCanvas.Compute, in bytecode order. */
function appletCompute(s) {
  const { A, B, C, D, E } = s;
  const noDraw = (D.y >= C.y) || (D.y <= A.y) || (E.x <= C.x) || !(E.x < B.x);
  if (noDraw) return { noDraw: true, X: null, Y: null, K: null, L: null, F: { x: C.x, y: 0 } };
  const X = appletNearest(D, A, E);
  const K = appletIntersect(D, X, A, B);
  const Y = appletNearest(C, A, E);
  const L = appletIntersect(C, Y, A, B);
  return {
    noDraw: false, X, Y, K, L,
    F: { x: C.x, y: 2 * C.y - D.y },
  };
}

/* OrthoBisectorCanvas$RoTri.Move: rotate V[1..] about V[0]. */
function appletRoTriMove(V, angle, step, mstep) {
  const t = (step / mstep) * angle;
  const sn = Math.sin(t), cs = Math.cos(t);
  const out = [{ x: V[0].x, y: V[0].y }];
  for (let i = 1; i < V.length; i++) {
    const dx = V[i].x - V[0].x, dy = V[i].y - V[0].y;
    out.push({
      x: V[0].x + cs * dx - sn * dy,
      y: V[0].y + sn * dx + cs * dy,
    });
  }
  return out;
}

/* An independent derivation: on AB from B to A, s = BL/BA = d/(a+d),
 * and K sits at s = 2d/(a+d), so L is the midpoint of B and K. */
function analyticK(start, a, d, e) {
  const Cc = start.C;
  const den = e + a;
  return {
    K: { x: Cc.x + (a * (a - e)) / den, y: Cc.y - (2 * a * e) / den },
    L: { x: Cc.x + (a * a) / den, y: Cc.y - (a * e) / den },
  };
}

/* ---------------------------------------- 1. the start and the input rules */

{
  equal("the page's 450x400 start is C=(112,240), A=(112,80)", C.start().C, { x: 112, y: 240 });
  equal("the page's 450x400 start has A=(112,80)", C.start().A, { x: 112, y: 80 });
  equal("the start has B=(272,240)", C.start().B, { x: 272, y: 240 });
  equal("the start has D=(112,160) and E=(192,240)", [C.start().D, C.start().E],
    [{ x: 112, y: 160 }, { x: 192, y: 240 }]);
  check("an illustration has no result", C.result(C.start()) === null);

  let ok = true;
  for (const w of [64, 100, 401, 450, 777, 1000]) {
    for (const h of [55, 100, 301, 400, 555]) {
      if (!closeState(C.start({ width: w, height: h }), appletStart(w, h), 1e-12)) {
        ok = false;
      }
    }
  }
  check("start matches applet init on 30 canvas sizes", ok);

  const s = C.start();
  check("dragging A vertically resets B.x but holds A.x and B.y", (() => {
    const t = C.move(s, "A", { x: 999, y: 60 });
    return t.A.x === 112 && t.A.y === 60 && t.B.x === 112 + (240 - 60) && t.B.y === 240;
  })());
  check("dragging B horizontally resets A.y but holds B.y and A.x", (() => {
    const t = C.move(s, "B", { x: 200, y: 999 });
    return t.B.y === 240 && t.B.x === 200 && t.A.y === 240 - (200 - 112) && t.A.x === 112;
  })());
  check("dragging D vertically resets E.x but holds D.x and E.y", (() => {
    const t = C.move(s, "D", { x: 999, y: 120 });
    return t.D.x === 112 && t.D.y === 120 && t.E.x === 112 + (240 - 120) && t.E.y === 240;
  })());
  check("dragging E horizontally resets D.y but holds E.y and D.x", (() => {
    const t = C.move(s, "E", { x: 180, y: 999 });
    return t.E.y === 240 && t.E.x === 180 && t.D.y === 240 - (180 - 112) && t.D.x === 112;
  })());
  check("C is fixed and unknown handles are ignored",
    closeState(C.move(s, "C", { x: 1, y: 2 }), s, 0) &&
    closeState(C.move(s, "Z", { x: 1, y: 2 }), s, 0));
  check("move does not change the position it is given", (() => {
    C.move(s, "A", { x: 4, y: 4 });
    return s.A.y === 80 && s.B.x === 272;
  })());

  const rand = rng(1122);
  let kept = true;
  let t = s;
  for (let i = 0; i < 2000; i++) {
    const name = ["A", "B", "D", "E"][i % 4];
    const p = { x: 112 + (rand() - 0.5) * 320, y: 80 + (rand() - 0.5) * 320 };
    t = C.move(t, name, p);
    const m = C.measurements(t);
    if (Math.abs(m.CA - m.CB) > 1e-9 || Math.abs(m.CD - m.CE) > 1e-9) kept = false;
  }
  check("2000 drags keep CA=CB and CD=CE exactly", kept);
}

/* --------------------- 2. the applet's Compute over the whole layout space */

{
  /* A subtle point in section 1: compare every drag with the applet too. */
  const rand = rng(991);
  let ok = true;
  let s = C.start();
  let ref = appletStart(450, 400);
  for (let i = 0; i < 3000; i++) {
    const name = ["A", "B", "D", "E"][i % 4];
    const p = { x: 112 + rand() * 300, y: 60 + rand() * 300 };
    s = C.move(s, name, p);
    ref = appletUpgrade(ref, name, p);
    if (!closeState(s, { A: ref.A, B: ref.B, C: ref.C, D: ref.D, E: ref.E }, 1e-9)) ok = false;
  }
  check("3000 drags agree coordinate by coordinate with UpgradePoints", ok);

  let compared = 0;
  for (const [w, h] of [[450, 400], [400, 300], [777, 555], [200, 150]]) {
    const s0 = C.start({ width: w, height: h });
    const leg = 2 * Math.trunc(h / 5);
    let localOk = true;
    for (let d = 1; d < leg; d++) {
      for (let e = 1; e < leg; e++) {
        const s = stateAt(s0, d, e);
        const mine = C.compute(s);
        const theirs = appletCompute(s);
        if (mine.noDraw !== theirs.noDraw ||
            !closePoint(mine.X, theirs.X, 1e-9) || !closePoint(mine.Y, theirs.Y, 1e-9) ||
            !closePoint(mine.K, theirs.K, 1e-9) || !closePoint(mine.L, theirs.L, 1e-9) ||
            !closePoint(mine.F, theirs.F, 1e-9)) localOk = false;
        compared++;
      }
    }
    check(`${w}x${h}: every one of ${(leg - 1) ** 2} layouts matches Compute`, localOk);
  }
  check(`Compute agreed on ${compared} layouts`, compared > 20000);

  let guard = true;
  const s0 = C.start({ width: 200, height: 150 });
  for (let d = -3; d <= 65; d += 3) {
    for (let e = -3; e <= 65; e += 3) {
      const s = stateAt(s0, d, e);
      const mine = C.compute(s), theirs = appletCompute(s);
      if (mine.noDraw !== theirs.noDraw || !closePoint(mine.F, theirs.F, 1e-9)) guard = false;
    }
  }
  check("NoDraw guard and F agree on and off the legs, boundaries included", guard);

  let near = true;
  const A = { x: 112, y: 80 }, E = { x: 192, y: 240 };
  for (let i = 0; i <= 200; i++) {
    const p = { x: 112 + i * 0.5, y: 80 + i * 0.37 };
    if (!closePoint(C.nearestPoint(p, A, E), appletNearest(p, A, E), 1e-9)) near = false;
  }
  check("NearestPoint matches GeoSDoub including the 0.1 early return", near);

  const degenerate = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 });
  const degenerateApplet = appletIntersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 });
  check("Intersect returns NaN for near-parallel lines, as the applet does",
    Number.isNaN(degenerate.x) && Number.isNaN(degenerate.y) &&
    Number.isNaN(degenerateApplet.x) && Number.isNaN(degenerateApplet.y));

  let turn = true;
  const triples = [
    [s0.C, s0.E, s0.A],
    [s0.C, { x: s0.C.x, y: 2 * s0.C.y - s0.D.y }, s0.B],
    [{ x: 17, y: 23 }, { x: 140, y: 55 }, { x: 80, y: 190 }],
  ];
  for (const V of triples) {
    for (const angle of [Math.PI / 2, -Math.PI / 2]) {
      for (let step = 0; step <= C.MSTEP; step++) {
        const mine = C.rotate(V, angle, step, C.MSTEP);
        const theirs = appletRoTriMove(V, angle, step, C.MSTEP);
        if (!mine.every((p, i) => closePoint(p, theirs[i], 1e-9))) turn = false;
      }
    }
  }
  check("all 51 animation frames of both quarter turns match RoTri.Move", turn);
}

/* --------------------------- 3. the page's claims, exhaustively */

{
  let kl = true, cd = true, right = true, perp = true, parallel = true;
  let hyp = true, congruent = true, intercepts = true, all = true, analytic = true;
  let compared = 0;
  for (let a = 3; a <= 160; a++) {
    for (let d = 2; d <= a - 2; d++) {
      const s0 = C.start({ width: 450, height: 400 });
      s0.A = { x: s0.C.x, y: s0.C.y - a };
      s0.B = { x: s0.C.x + a, y: s0.C.y };
      const s = stateAt(s0, d, d);
      const m = C.measurements(s);
      const cl = C.claims(s);
      const exact = analyticK(s0, a, d, d);
      if (!close(m.KL, m.BL, 1e-7 * a)) kl = false;
      if (!closePoint(m.K, exact.K, 1e-7 * a) || !closePoint(m.L, exact.L, 1e-7 * a)) analytic = false;
      if (!cl.cdEqualsCe || !cl.isoscelesRight) cd = false;
      if (!cl.dkPerpendicular || !cl.clPerpendicular || !cl.bfPerpendicular) perp = false;
      if (!cl.threeParallels) parallel = false;
      if (!cl.pointsOnHypotenuse) hyp = false;
      if (!cl.congruentByRotation) congruent = false;
      if (!cl.interceptsEqual) intercepts = false;
      if (!Object.values(cl).every(Boolean)) all = false;
      right = right && Math.abs(C.dot({ x: s.A.x - s.C.x, y: s.A.y - s.C.y },
        { x: s.B.x - s.C.x, y: s.B.y - s.C.y })) < 1e-9;
      compared++;
    }
  }
  check(`KL = BL on all ${compared} integer configurations`, kl);
  check("K and L match the independent s = 2d/(a+d), d/(a+d) parameterisation", analytic);
  check("CD = CE and CA = CB on every configuration", cd);
  check("the right angle at C is exact on every configuration", right);
  check("DK, CL and BF are all perpendicular to AE", perp);
  check("DK, CL and BF are parallel to each other", parallel);
  check("K and L both lie on the hypotenuse AB", hyp);
  check("a quarter turn about C takes ACE onto CFB", congruent);
  check("the intercepts CD/CF and KL/LB agree", intercepts);
  check("every claim holds together on every configuration", all);

  const rand = rng(20261128);
  let randomOk = true;
  let tested = 0;
  for (let i = 0; i < 3000; i++) {
    const a = 5 + rand() * 195;
    const d = 1 + rand() * (a - 2);
    const s0 = C.start();
    s0.A = { x: s0.C.x, y: s0.C.y - a };
    s0.B = { x: s0.C.x + a, y: s0.C.y };
    const s = stateAt(s0, d, d);
    const cl = C.claims(s);
    const exact = analyticK(s0, a, d, d);
    const m = C.measurements(s);
    if (!Object.values(cl).every(Boolean) ||
        !closePoint(m.K, exact.K, 1e-7 * a) || !closePoint(m.L, exact.L, 1e-7 * a)) randomOk = false;
    tested++;
  }
  check(`all claims hold on ${tested} fractional configurations`, randomOk);

  let rigid = true;
  const s = C.start();
  const V = [s.C, s.E, s.A];
  const lengths = [C.dist(V[0], V[1]), C.dist(V[1], V[2]), C.dist(V[2], V[0])];
  for (let step = 0; step <= C.MSTEP; step++) {
    const R = C.rotate(V, C.QUARTER, step, C.MSTEP);
    if (!close(C.dist(R[0], R[1]), lengths[0], 1e-9) ||
        !close(C.dist(R[1], R[2]), lengths[1], 1e-9) ||
        !close(C.dist(R[2], R[0]), lengths[2], 1e-9)) rigid = false;
  }
  check("the animation is a rigid rotation at every frame", rigid);
}

/* ------------------------------------------------- 4. off-leg edge cases */

{
  const s = C.start();
  const off = [
    stateAt(s, 0, 20), stateAt(s, 20, 0),
    stateAt(s, -5, 20), stateAt(s, 20, -5),
    stateAt(s, 200, 20), stateAt(s, 20, 200),
    { ...s, D: { x: NaN, y: NaN } },
  ];
  check("seven off-leg layouts all give NoDraw", off.every((q) => C.compute(q).noDraw));
  check("off-leg layouts make every page claim false",
    off.every((q) => Object.values(C.claims(q)).every((v) => v === false)));
  check("F is untouched at (C.x, 0) while NoDraw holds",
    off.every((q) => q.C.x === C.compute(q).F.x && C.compute(q).F.y === 0));
  const justInside = stateAt(s, 1, 1);
  check("one unit inside the legs the construction is drawn again", !C.compute(justInside).noDraw);
  const m = C.measurements(s);
  check("the page's equal pieces are measured at the default layout",
    close(m.KL, m.BL, 1e-9) && m.BL > 0);
}

done("ortho-bisector");
