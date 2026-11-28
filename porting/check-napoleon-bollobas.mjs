#!/usr/bin/env node
"use strict";

/*
 * Logic test for napoleon-bollobas/napoleon-bollobas-core.js.
 *
 *   node porting/check-napoleon-bollobas.mjs
 *
 * 1. The applet's Compute() is transcribed a second time, straight from the
 *    bytecode (GeoSDoub.Rotate, CTKGeometryPlus.Barycenter and the 2-pixel
 *    early return), and compared with the core over hundreds of triangles.
 * 2. The page's claims are checked over every generated configuration: the
 *    three erected triangles are equilateral, CA'+AB'+BC' = 0, A'B = j CA',
 *    B'C = j AB', C'A = j BC', A'B' = j A'C', and A'B'C' is equilateral —
 *    for both windings of ABC (the page's inward and outward families).
 * 3. The options, the frozen-diagram quirk, the edge cases and the absence of
 *    any win or loss are checked against the applet's own controls.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("napoleon-bollobas/napoleon-bollobas-core.js", "NapoleonBollobasCore");
const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const small = 1e-8;

/* ------------------------------------------------------------------ 1. start */

{
  const s = C.start({});
  const b = C.start({ names: true, emphasis: true });
  equal("the Java panel's two checkboxes start unchecked",
    [s.options.names, s.options.emphasis], [false, false]);
  check("both checkboxes can start checked", b.options.names && b.options.emphasis);
  check("an illustration has no win, loss or ending",
    C.result(s) === null && C.result(b) === null && C.result({}) === null);
  check("a fresh diagram is not marked explored", s.explored === false);
  check("the initial triangle follows init()'s three fractions",
    closePoint(s.A, P((420 * 9) / 14, 300 / 5 + 15), 1e-12)
    && closePoint(s.B, P((2 * 420) / 3, 300 / 2 + 15), 1e-12)
    && closePoint(s.C, P((5 * 420) / 12, (3 * 300) / 5 + 15), 1e-12));
  check("the board clamps a dragged corner inside the view with its 18-unit pad",
    closePoint(C.clamp(P(-5, 999)), P(18, 282), 1e-12));

  const moved = C.move(s, "B", P(100, 100));
  check("a move returns a new position and marks it explored",
    moved !== s && closePoint(moved.B, P(100, 100), 1e-12) && moved.explored && !s.explored);
  check("dragging beyond the edge is clamped, like the applet's canvas",
    closePoint(C.move(s, "A", P(999, -7)).A, P(402, 18), 1e-12));
  check("an unknown corner is ignored", C.move(s, "D", P(5, 5)) === s);
  check("a non-finite corner is ignored", C.move(s, "A", P(NaN, 4)) === s);
  check("an unknown option is ignored", C.setOption(s, "size", 4) === s);
  check("the two checkboxes only hold booleans",
    C.setOption(s, "names", 1).options.names === true
    && C.setOption(C.setOption(s, "emphasis", true), "emphasis", 0).options.emphasis === false);
  check("changing an option marks the diagram explored", C.setOption(s, "names", true).explored);

  const changed = C.setOption(C.move(s, "A", P(100, 100)), "emphasis", true);
  const reset = C.reset(changed);
  check("Reset restores the starting triangle and the two Java checkboxes",
    closePoint(reset.A, s.A, 1e-12) && closePoint(reset.B, s.B, 1e-12)
    && closePoint(reset.C, s.C, 1e-12)
    && reset.options.emphasis === true && reset.options.names === false);
  check("Reset keeps the explored mark", reset.explored === true);
  check("the status describes the diagram", typeof C.describe(s) === "string" && C.describe(s).length > 10);
  check("the core does not touch the DOM", typeof globalThis.document === "undefined");
}

/* ------------------------- 2. a second, literal bytecode transcription of Compute */

/* GeoSDoub.Rotate(p, q, angle, dir), with its x/y formulas copied in full. */
function appRotate(p, q, angle, dir) {
  const co = Math.cos(angle), si = Math.sin(angle);
  const x = p.x + co * (q.x - p.x) - dir * si * (q.y - p.y);
  const y = p.y + dir * si * (q.x - p.x) + co * (q.y - p.y);
  return P(x, y);
}

/* CTKGeometryPlus.Barycenter(p, q, r): ((x1+x2+x3)/3, (y1+y2+y3)/3). */
function appCentroid(p, q, r) {
  return P((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
}

/* Compute() with its original early return and its cached apexes. */
function appCompute(A, B, Cc, cache) {
  const dx = (u, v) => Math.hypot(u.x - v.x, u.y - v.y);
  if (cache
    && ((cache[0] && dx(A, cache[0]) < 2)
      || (cache[1] && dx(B, cache[1]) < 2)
      || (cache[2] && dx(Cc, cache[2]) < 2))) {
    const [Ap, Bp, Cp] = cache;
    return { frozen: true, apex: cache, centers: [appCentroid(Ap, B, Cc), appCentroid(A, Bp, Cc), appCentroid(A, B, Cp)] };
  }
  const Ap = appRotate(B, Cc, 1.0471975511965976, -1);
  const Bp = appRotate(Cc, A, 1.0471975511965976, -1);
  const Cp = appRotate(A, B, 1.0471975511965976, -1);
  return {
    frozen: false,
    apex: [Ap, Bp, Cp],
    centers: [appCentroid(Ap, B, Cc), appCentroid(A, Bp, Cc), appCentroid(A, B, Cp)],
  };
}

{
  const rand = rng(20261128);
  const triangles = [
    [P(270, 75), P(280, 165), P(175, 195)],          // the applet's own start
    [P(210, 60), P(90, 230), P(330, 230)],           // inward family
    [P(210, 240), P(90, 70), P(330, 70)],            // outward family
    [P(40, 40), P(380, 41), P(200, 260)],            // wide
    [P(200, 30), P(201, 270), P(205, 250)],          // narrow
    [P(60, 60), P(360, 240), P(60, 240)],            // right angle
    [P(40, 150), P(380, 150), P(210, 150)],          // collinear
    [P(150, 150), P(150, 150), P(150, 150)],         // all coincident
    [P(150, 150), P(150, 150), P(300, 150)],         // two coincident
  ];
  for (let i = 0; i < 400; i++) {
    triangles.push([P(30 + rand() * 360, 30 + rand() * 240),
      P(30 + rand() * 360, 30 + rand() * 240),
      P(30 + rand() * 360, 30 + rand() * 240)]);
  }
  let apexDiff = 0, centerDiff = 0, guardDiff = 0, frozenDiff = 0;
  for (let i = 0; i < triangles.length; i++) {
    const [A, B, Cc] = triangles[i];
    const core = C.compute(A, B, Cc);
    const app = appCompute(A, B, Cc, null);
    for (let k = 0; k < 3; k++) {
      if (!closePoint(core.apex[k], app.apex[k], 1e-9)) apexDiff++;
      if (!closePoint(core.centers[k], app.centers[k], 1e-9)) centerDiff++;
    }
    // The cache is the apex triple of the previous triangle: check the same
    // early return for a cache that is near and one that is far away.
    const prev = appCompute(...triangles[(i + 1) % triangles.length], null).apex;
    const near = [P(A.x + 1, A.y), prev[1], prev[2]];
    const far = [P(A.x + 20, A.y + 20), prev[1], prev[2]];
    if (C.frozenBy(A, B, Cc, { apex: near }) !== appCompute(A, B, Cc, near).frozen) guardDiff++;
    if (C.frozenBy(A, B, Cc, { apex: far }) !== appCompute(A, B, Cc, far).frozen) guardDiff++;
    const state = { A, B, C: Cc, cache: { apex: near } };
    const g = C.geometry(state);
    const a = appCompute(A, B, Cc, near);
    if (g.frozen !== a.frozen) frozenDiff++;
    for (let k = 0; k < 3; k++) {
      if (!closePoint(g.apex[k], a.apex[k], 1e-9)) frozenDiff++;
      if (!closePoint(g.centers[k], a.centers[k], 1e-9)) frozenDiff++;
    }
  }
  check(`${triangles.length} triangles: every apex matches the bytecode`, apexDiff === 0, `${apexDiff} differences`);
  check(`${triangles.length} triangles: every centroid matches the bytecode`, centerDiff === 0, `${centerDiff} differences`);
  check("the 2-pixel early return agrees with the bytecode for near and far caches", guardDiff === 0, `${guardDiff} differences`);
  check("a frozen diagram shows the bytecode's stale apexes and centroids", frozenDiff === 0, `${frozenDiff} differences`);
}

/* ------------------------------------------ 3. the page's claims, exhaustively */

{
  const rand = rng(77003);
  const special = [
    [P(270, 75), P(280, 165), P(175, 195)],
    [P(210, 60), P(90, 230), P(330, 230)],
    [P(210, 60), P(330, 230), P(90, 230)], // the same triangle, opposite winding
    [P(40, 40), P(380, 41), P(200, 260)],
    [P(200, 30), P(201, 270), P(205, 250)],
  ];
  let positive = 0, negative = 0, tested = 0;
  let erected = 0, sum = 0, turnA = 0, turnB = 0, turnC = 0, napSide = 0, napTurn = 0;
  let mirrored = 0, mirroredOk = 0;
  for (let i = 0; i < 1500; i++) {
    const A = P(30 + rand() * 360, 30 + rand() * 240);
    const B = P(30 + rand() * 360, 30 + rand() * 240);
    const Cc = P(30 + rand() * 360, 30 + rand() * 240);
    for (const V of [special[i % special.length], [A, B, Cc]]) {
      const [v0, v1, v2] = V;
      const g = C.compute(v0, v1, v2);
      if (!g) continue;
      if (g.signedArea > 0) positive++; else if (g.signedArea < 0) negative++;
      tested++;
      if (g.claims.erectedEquilateral) erected++;
      if (g.claims.vectorSum) sum++;
      if (g.error.rotateA <= g.tol) turnA++;
      if (g.error.rotateB <= g.tol) turnB++;
      if (g.error.rotateC <= g.tol) turnC++;
      if (g.error.napoleonSide <= g.tol) napSide++;
      if (g.error.napoleonTurn <= g.tol) napTurn++;
      // The page says the theorem also holds when the triangles are erected
      // the other way; reversing the winding mirrors the whole configuration.
      const mirror = C.compute(v0, v2, v1);
      mirrored++;
      if (mirror.claims.napoleonEquilateral && mirror.claims.erectedEquilateral) mirroredOk++;
    }
  }
  check(`${tested} configurations: the three erected triangles are equilateral`, erected === tested);
  check(`${tested} configurations: a + b + c = 0`, sum === tested);
  check(`${tested} configurations: A'B = j CA'`, turnA === tested);
  check(`${tested} configurations: B'C = j AB'`, turnB === tested);
  check(`${tested} configurations: C'A = j BC'`, turnC === tested);
  check(`${tested} configurations: |A'B'| = |B'C'| = |C'A'|`, napSide === tested);
  check(`${tested} configurations: A'B' = j A'C'`, napTurn === tested);
  check("both windings of ABC were exercised", positive > 100 && negative > 100,
    `positive ${positive}, negative ${negative}`);
  check(`${mirrored} mirrored (outward) configurations are equilateral too`, mirroredOk === mirrored);
  /* timesJ is a y-down rotation, so the complex number j is x - i*y. */
  const rot = C.timesJ(P(1, 0));
  const j = { re: rot.x, im: -rot.y };
  const mul = (u, v) => ({ re: u.re * v.re - u.im * v.im, im: u.re * v.im + u.im * v.re });
  const j2 = mul(j, j), j3 = mul(j2, j);
  check("the page's algebraic facts j^3 = -1 and j = 1 + j^2 hold",
    close(j3.re, -1, 1e-12) && close(j3.im, 0, 1e-12)
    && close(j.re, 1 + j2.re, 1e-12) && close(j.im, j2.im, 1e-12));
}

/* --------------------------------- 4. the applet's cache quirk and edge cases */

{
  // Put A exactly on the apex of the equilateral triangle on BC: Compute()
  // keeps the old apexes as soon as A moves a pixel away from that spot.
  const B = P(120, 150), Cc = P(220, 150);
  const apex = appRotate(B, Cc, 1.0471975511965976, -1);
  let s = C.move(C.start({}), "A", P(170, 200));
  s = C.refresh(C.move(C.move(s, "B", B), "C", Cc));
  check("the starting cache is not frozen", C.geometry(s).frozen === false);
  check("A'' depends only on B and C", closePoint(C.geometry(s).apex[0], apex, 1e-9));
  const before = C.geometry(s).centers.map((p) => P(p.x, p.y));
  /* One pixel from the cached A'' is inside the applet's 2-pixel guard. */
  const nudged = C.move(s, "A", P(apex.x + 1, apex.y));
  const g = C.geometry(nudged);
  check("moving A by one pixel freezes the diagram, as Compute() returns early", g.frozen === true);
  const stale = appCompute(nudged.A, nudged.B, nudged.C, s.cache.apex);
  check("the frozen diagram uses the bytecode's stale apexes with the moved vertices",
    g.centers.every((p, i) => closePoint(p, stale.centers[i], 1e-12)));
  const freshNow = C.compute(nudged.A, nudged.B, nudged.C);
  check("the frozen diagram is visibly different from a fresh computation",
    Math.max(...g.centers.map((p, i) => dist(p, freshNow.centers[i]))) > 0.01);
  check("the status says the diagram is held still", /held still/.test(C.describe(nudged)));
  check("refresh() leaves a frozen cache alone", C.refresh(nudged).cache === nudged.cache);

  const far = C.move(nudged, "A", P(apex.x + 20, apex.y + 20));
  const gf = C.geometry(far);
  check("moving more than two pixels clears the freeze", gf.frozen === false);
  check("the unfrozen diagram recomputes its centroids",
    Math.max(...gf.centers.map((p, i) => dist(p, before[i]))) > 1);
  check("a frozen diagram still has no win or loss", C.result(nudged) === null);

  const coincident = C.compute(P(150, 150), P(150, 150), P(150, 150));
  check("coincident vertices give finite, if degenerate, points",
    coincident.apex.every(finitePoint) && coincident.centers.every(finitePoint));
  const collinear = C.compute(P(40, 150), P(210, 150), P(380, 150));
  check("a flat triangle still gives finite points",
    collinear.apex.every(finitePoint) && collinear.centers.every(finitePoint));
  check("non-finite input is rejected", C.compute(P(NaN, 1), P(2, 3), P(4, 5)) === null
    && C.geometry({ A: P(NaN, 1), B: P(2, 3), C: P(4, 5) }) === null);
  check("the emphasis status names Napoleon's triangle",
    /A'B'C'/.test(C.describe(C.setOption(C.start({}), "emphasis", true))));
}

function finitePoint(p) {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

done("napoleon-bollobas");
