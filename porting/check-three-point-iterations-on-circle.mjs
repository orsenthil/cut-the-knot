#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-point-iterations-on-circle/three-point-iterations-on-circle-core.js.
 *
 *   node porting/check-three-point-iterations-on-circle.mjs
 *
 * Checks:
 *   1. Opening state, clamping/projection, step controls, and display modes.
 *   2. Exact geometric properties: involution (sigma_A^2 = id), collinearity,
 *      and circle membership across interior and exterior pivots.
 *   3. Exact Mobius trace/determinant identities across 50 configurations.
 *   4. All regimes answering the page's question ("Do the iterates f^n(X)
 *      converge to a fixed point X'?"): elliptic (default & small interior),
 *      collinear (period-2 / 6-step cycle), parabolic (equilateral rho = R/2),
 *      hyperbolic interior, and 1, 2, or 3 exterior points (confirming the
 *      page's note that the problem remains meaningful outside the circle).
 *   5. Independent second transcription of ThreePointIterationsOnCircleCanvas's
 *      quadratic line-circle intersection + Other() over 120 steps across
 *      interior, mixed, and exterior configurations.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore(
  "three-point-iterations-on-circle/three-point-iterations-on-circle-core.js",
  "ThreePointIterationsOnCircleCore"
);

const { CIRCLE } = C;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const nearPt = (a, b, tol = 1e-5) => C.distance(a, b) <= tol;

/* ------------------------------------------- 1. start, controls, and modes */

{
  const s0 = C.start();
  check("circle matches init() at 400x300", nearPt(CIRCLE.center, { x: 200, y: 150 }) && near(CIRCLE.radius, 100));
  check("opening steps is 0", s0.steps === 0);
  check("opening X lies on circle c", near(C.distance(s0.X, CIRCLE.center), CIRCLE.radius, 1e-9));

  // Verify initial P, Q, R match ThreePointIterationsOnCircleCanvas.init()
  const cx = 400 / 2.1, cy = 300 / 2.3, rSmall = 50;
  check("opening P matches init()", nearPt(s0.P, C.pointOnCircle(cx, cy, rSmall, Math.PI / 3)));
  check("opening Q matches init()", nearPt(s0.Q, C.pointOnCircle(cx, cy, rSmall, (7 * Math.PI) / 9)));
  check("opening R matches init()", nearPt(s0.R, C.pointOnCircle(cx, cy, rSmall, (5 * Math.PI) / 3)));

  // withPoint clamps P/Q/R to board and projects X onto circle
  const sMovedP = C.withPoint(s0, "P", { x: -50, y: 999 });
  check("P is clamped inside board margin",
    sMovedP.P.x === C.APPLET.margin && sMovedP.P.y === C.APPLET.height - C.APPLET.margin);
  const sMovedX = C.withPoint(s0, "X", { x: 250, y: 150 });
  check("X is projected onto circle c", nearPt(sMovedX.X, { x: 300, y: 150 }, 1e-9));

  // addSteps, cap, clearSteps, options
  const s10 = C.addSteps(s0, 10);
  check("addSteps increments steps", s10.steps === 10);
  check("addSteps caps at maxSteps", C.addSteps(s10, 99999).steps === C.APPLET.maxSteps);
  const sCleared = C.clearSteps(C.withPoint(s10, "P", { x: 180, y: 120 }));
  check("clearSteps resets steps to 0 while keeping P",
    sCleared.steps === 0 && nearPt(sCleared.P, { x: 180, y: 120 }));
  check("withOption updates showNames and showWhich",
    C.withOption(s0, "showNames", false).showNames === false &&
    C.withOption(s0, "showWhich", "last6").showWhich === "last6");

  // ShowPoints selection for last1, last3, last6
  const g0 = C.compute(s0);
  check("N=0 shows no iterated points", g0.shownPrimary.length === 0 && g0.shownSecondary.length === 0);
  const g6Last1 = C.compute(C.addSteps(s0, 6));
  equal("last1 at N=6 shows [6]", g6Last1.shownPrimary, [6]);
  const g6Last3 = C.compute(C.withOption(C.addSteps(s0, 6), "showWhich", "last3"));
  equal("last3 at N=6 shows [6,5,4]", g6Last3.shownPrimary, [6, 5, 4]);
  const g6Last6 = C.compute(C.withOption(C.addSteps(s0, 6), "showWhich", "last6"));
  equal("last6 at N=6 shows primary [6,5,4] and secondary [3,2,1]",
    { p: g6Last6.shownPrimary, s: g6Last6.shownSecondary },
    { p: [6, 5, 4], s: [3, 2, 1] });
}

/* ------------------------------------------- 2. involution & collinearity */

{
  const pivots = [
    { x: 220, y: 170 }, // inside
    { x: 140, y: 130 }, // inside
    { x: 350, y: 60 },  // outside
    { x: 40, y: 260 },  // outside
  ];
  let allInvolution = true;
  let allCollinear = true;
  let allOnCircle = true;

  for (const S of pivots) {
    for (let k = 0; k < 24; k++) {
      const X = C.pointOnCircle(CIRCLE.center.x, CIRCLE.center.y, CIRCLE.radius, (k * 2 * Math.PI) / 24);
      const Y = C.stepThroughPoint(CIRCLE, X, S);
      const Z = C.stepThroughPoint(CIRCLE, Y, S);
      if (!near(C.distance(Y, CIRCLE.center), CIRCLE.radius, 1e-8)) allOnCircle = false;
      if (!nearPt(Z, X, 1e-6)) allInvolution = false;
      const cross = (Y.x - X.x) * (S.y - X.y) - (Y.y - X.y) * (S.x - X.x);
      if (Math.abs(cross) > 1e-5) allCollinear = false;
    }
  }
  check("every chord step lands on circle c (96 trials)", allOnCircle);
  check("every chord step is an exact involution sigma_S(sigma_S(X)) = X (96 trials)", allInvolution);
  check("X, S, and X_S are always collinear (96 trials)", allCollinear);

  // Tangent line from exterior point S fixes the point of tangency
  const S = { x: 200 + 200, y: 150 }; // distance 2R from center -> tangent at angle +-pi/3
  const Xt = C.pointOnCircle(CIRCLE.center.x, CIRCLE.center.y, CIRCLE.radius, Math.PI / 3);
  check("exterior tangent point is fixed by sigma_S", nearPt(C.stepThroughPoint(CIRCLE, Xt, S), Xt, 1e-7));
}

/* ------------------------------------- 3. exact Mobius trace & determinant */

{
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  let traceOk = true;
  let detOk = true;
  const R2 = CIRCLE.radius * CIRCLE.radius;

  for (let i = 0; i < 50; i++) {
    const P = { x: 40 + rand() * 320, y: 20 + rand() * 260 };
    const Q = { x: 40 + rand() * 320, y: 20 + rand() * 260 };
    const R = { x: 40 + rand() * 320, y: 20 + rand() * 260 };
    const a = C.classify(CIRCLE, P, Q, R);

    const expectedTr = (4 * a.areaSigned) / R2;
    const expectedDet = [P, Q, R].reduce(
      (prod, pt) => prod * (1 - (C.distance(pt, CIRCLE.center) ** 2) / R2),
      1
    );
    if (!near(a.tr, expectedTr, 1e-9)) traceOk = false;
    if (!near(a.det, expectedDet, 1e-9)) detOk = false;
  }
  check("tr(M) = 4 * Area_signed(PQR) / R^2 across 50 random triples", traceOk);
  check("det(M) = prod(1 - OA^2 / R^2) across 50 random triples", detOk);
}

/* ------------------------- 4. answering the page's convergence question */

{
  // 4a. Default applet configuration is elliptic: does NOT converge
  const sDef = C.start();
  const aDef = C.classify(CIRCLE, sDef.P, sDef.Q, sDef.R);
  check("default applet P, Q, R are all inside c and elliptic (disc < 0)",
    aDef.insideCount === 3 && aDef.regime === "elliptic" && aDef.disc < 0 && !aDef.converges);
  const gDef = C.compute(C.addSteps(sDef, 300));
  check("default elliptic orbit does not converge after 100 full cycles (300 steps)",
    gDef.cycleStepDist > 5);

  // 4b. Collinear interior points -> tr(M) = 0, period 2 in f (6 steps)
  const sCol = C.start({
    P: { x: 150, y: 150 },
    Q: { x: 200, y: 150 },
    R: { x: 260, y: 150 },
    steps: 6,
  });
  const aCol = C.classify(CIRCLE, sCol.P, sCol.Q, sCol.R);
  const gCol = C.compute(sCol);
  check("collinear interior P, Q, R have tr = 0 and return to X after 6 steps (f^2 = id)",
    near(aCol.tr, 0, 1e-9) && aCol.regime === "elliptic" && nearPt(gCol.last, sCol.X, 1e-6));

  // 4c. Hyperbolic interior triangle (equilateral radius 0.7 R) -> converges to attracting fixed point
  const eq = (rho) => [0, 1, 2].map((k) =>
    C.pointOnCircle(CIRCLE.center.x, CIRCLE.center.y, rho * CIRCLE.radius, (k * 2 * Math.PI) / 3)
  );
  const [Ph, Qh, Rh] = eq(0.7);
  const ah = C.classify(CIRCLE, Ph, Qh, Rh);
  check("large interior triangle (rho=0.7R) is hyperbolic with 2 fixed points",
    ah.insideCount === 3 && ah.regime === "hyperbolic" && ah.fixedPoints.length === 2);
  check("both hyperbolic fixed points satisfy f(X') = X'",
    ah.fixedPoints.every((fp) => nearPt(C.applyF(CIRCLE, Ph, Qh, Rh, fp).xr, fp, 1e-6)));
  let allConvergeH = true;
  for (let k = 0; k < 12; k++) {
    const s = C.start({ P: Ph, Q: Qh, R: Rh, angleX: 0.1 + k * 0.5, steps: 90 });
    const g = C.compute(s);
    if (!nearPt(g.last, ah.attracting, 1e-3)) allConvergeH = false;
  }
  check("hyperbolic interior orbits converge to attracting fixed point from 12 starting angles", allConvergeH);

  // 4d. Parabolic boundary (equilateral radius 0.5 R) -> disc = 0, 1 fixed point
  const [Pp, Qp, Rp] = eq(0.5);
  const ap = C.classify(CIRCLE, Pp, Qp, Rp);
  check("equilateral interior triangle at rho=0.5R is exact parabolic boundary (disc = 0)",
    ap.regime === "parabolic" && near(ap.disc, 0, 1e-9) && ap.fixedPoints.length === 1);
  check("parabolic fixed point satisfies f(X') = X'",
    nearPt(C.applyF(CIRCLE, Pp, Qp, Rp, ap.attracting).xr, ap.attracting, 1e-6));

  // 4e. Exterior points: 1 outside (always det < 0 -> converges when non-collinear)
  const sOut1 = C.start({
    P: { x: 340, y: 100 }, // outside
    Q: { x: 170, y: 170 }, // inside
    R: { x: 220, y: 120 }, // inside
    steps: 90,
  });
  const aOut1 = C.classify(CIRCLE, sOut1.P, sOut1.Q, sOut1.R);
  const gOut1 = C.compute(sOut1);
  check("1 exterior point (non-collinear) is reversing-hyperbolic and converges to fixed point",
    aOut1.outsideCount === 1 && aOut1.regime === "reversing-hyperbolic" &&
    nearPt(gOut1.last, aOut1.attracting, 1e-3));

  // 4f. Exterior points: 3 outside (non-collinear -> converges)
  const sOut3 = C.start({
    P: { x: 40, y: 40 },
    Q: { x: 360, y: 60 },
    R: { x: 240, y: 280 },
    steps: 90,
  });
  const aOut3 = C.classify(CIRCLE, sOut3.P, sOut3.Q, sOut3.R);
  const gOut3 = C.compute(sOut3);
  check("3 exterior points (non-collinear) converge to attracting fixed point",
    aOut3.outsideCount === 3 && aOut3.regime === "reversing-hyperbolic" &&
    nearPt(gOut3.last, aOut3.attracting, 1e-3));

  // 4g. Exterior points: 2 outside -> det > 0, can be elliptic OR hyperbolic
  const aOut2Ell = C.classify(CIRCLE, { x: 40, y: 150 }, { x: 360, y: 155 }, { x: 200, y: 150 });
  const aOut2Hyp = C.classify(CIRCLE, { x: 60, y: 40 }, { x: 340, y: 60 }, { x: 200, y: 220 });
  check("2 exterior points can be elliptic (thin) or hyperbolic (wide)",
    aOut2Ell.outsideCount === 2 && aOut2Ell.regime === "elliptic" &&
    aOut2Hyp.outsideCount === 2 && aOut2Hyp.regime === "hyperbolic");
}

/* ------ 5. independent second transcription of the applet's bytecode ------- */

{
  // Direct transcription of ThreePointIterationsOnCircleCanvas.OneIterate()
  // using GeoSDoub.Intersect(DoubCircle, DoubLine) + Other(DoubPoint[], DoubPoint).
  function javaIntersectCircleLine(circle, p1, p2) {
    // Line ax + by + c = 0 through p1, p2; solve quadratic with circle (cx, cy, r)
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const fx = p1.x - circle.center.x;
    const fy = p1.y - circle.center.y;
    const A = dx * dx + dy * dy;
    const B = 2 * (fx * dx + fy * dy);
    const Cc = fx * fx + fy * fy - circle.radius * circle.radius;
    const disc = Math.max(0, B * B - 4 * A * Cc);
    const s = Math.sqrt(disc);
    const t1 = (-B - s) / (2 * A);
    const t2 = (-B + s) / (2 * A);
    return [
      { x: p1.x + t1 * dx, y: p1.y + t1 * dy },
      { x: p1.x + t2 * dx, y: p1.y + t2 * dy },
    ];
  }

  function javaOther(pts, cur) {
    // Bytecode: GeoSDoub.Dist(pts[0], cur) < 1 ? pts[1] : pts[0]
    return C.distance(pts[0], cur) < 1 ? pts[1] : pts[0];
  }

  function javaRun(P, Q, R, X, steps) {
    const S = [P, Q, R];
    const PP = [X];
    let Y = X;
    for (let k = 0; k < steps; k++) {
      const idx = (PP.length + 2) % 3;
      const hits = javaIntersectCircleLine(CIRCLE, Y, S[idx]);
      Y = javaOther(hits, Y);
      PP.push(Y);
    }
    return PP;
  }

  const configs = [
    { name: "default interior", s: C.start({ steps: 120 }) },
    { name: "hyperbolic interior", s: C.start({ P: { x: 270, y: 150 }, Q: { x: 165, y: 210 }, R: { x: 165, y: 90 }, steps: 120 }) },
    { name: "mixed 1 outside", s: C.start({ P: { x: 350, y: 90 }, Q: { x: 170, y: 175 }, R: { x: 220, y: 115 }, steps: 120 }) },
    { name: "all 3 outside", s: C.start({ P: { x: 50, y: 40 }, Q: { x: 350, y: 50 }, R: { x: 210, y: 280 }, steps: 120 }) },
  ];

  let maxErr = 0;
  for (const cfg of configs) {
    const coreOut = C.compute(cfg.s).points;
    const javaOut = javaRun(cfg.s.P, cfg.s.Q, cfg.s.R, cfg.s.X, cfg.s.steps);
    for (let i = 0; i < coreOut.length; i++) {
      maxErr = Math.max(maxErr, C.distance(coreOut[i], javaOut[i]));
    }
  }
  check("core matches Java bytecode transcription over 120 steps x 4 configs (max err < 1e-4)", maxErr < 1e-4);
}

done("three-point-iterations-on-circle");
