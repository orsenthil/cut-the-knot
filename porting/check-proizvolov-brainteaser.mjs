#!/usr/bin/env node
"use strict";

/*
 * Logic test for proizvolov-brainteaser/proizvolov-brainteaser-core.js.
 *
 *   1. A second, literal transcription of the applet's Compute(), Midpoint(),
 *      GeoSDoub.Intersect(), FindCircumcenter() and GetCircle(), compared with
 *      the core over a grid of rectangles and thousands of random ones.
 *   2. Every angle-chasing claim on the cut-the-knot page, over the same set:
 *      the six intermediate equalities, the equal-angle conclusion, the
 *      "equivalent to A,X,P,Y concyclic" sentence (FALSE — the test asserts
 *      the true circle equation), and the circle the applet really draws
 *      through A,S,P,T.
 *   3. The rules' edges: the initial rectangle, the four Show options, a
 *      refused drag when a side is under two units, clamping, invalid moves,
 *      reset and the "done" marker for an illustration.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("proizvolov-brainteaser/proizvolov-brainteaser-core.js", "ProizvolovBrainteaserCore");
const PI = Math.PI;

/* --------------------------------------------- the applet, transcribed again */

const d2 = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
const mid2 = (p, q) => ({ x: (p.x + q.x) / 2.0, y: (p.y + q.y) / 2.0 });

/** GeoSDoub.Intersect, copied instruction by instruction from the bytecode. */
function intersect2(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  let x, y;
  if (Math.abs(det) < 1) { x = NaN; y = NaN; }
  else { x = (b1 * c2 - b2 * c1) / det; y = (c1 * a2 - c2 * a1) / det; }
  return { x, y };
}

/** GeoSDoub.FindCircumcenter: two midpoints, two perpendiculars, one crossing. */
function circumcenter2(a, b, c) {
  const m1 = mid2(a, b);
  const m2 = mid2(b, c);
  const u = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
  const v = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
  return intersect2(m1, u, m2, v);
}

/** ProizvolovBrainteaserCanvas.Compute() plus GetCircle(). */
function appletCompute(A, B, C2, D) {
  if (d2(A, B) < 2.0 || d2(A, D) < 2.0) return null;
  const X = mid2(B, C2);
  const Y = mid2(C2, D);
  const P = intersect2(D, X, B, Y);
  const S = intersect2(A, Y, D, X);
  const T = intersect2(A, X, B, Y);
  const center = circumcenter2(A, S, T);
  const radius = (d2(center, A) + d2(center, S) + d2(center, T)) / 3.0;
  return { X, Y, P, S, T, circle: { center, radius } };
}

/* --------------------------------------------------------------- rectangles */

function rect(left, right, top, bottom) {
  return {
    A: { x: left, y: bottom },
    B: { x: right, y: bottom },
    C: { x: right, y: top },
    D: { x: left, y: top },
  };
}

const cases = [];
for (const left of [6, 30, 75, 150, 220]) {
  for (const rightCand of [left + 3, left + 20, left + 100, left + 250]) {
    if (rightCand > C.WIDTH - C.MARGIN) continue;
    for (const top of [6, 40, 100, 200]) {
      for (const bottomCand of [top + 3, top + 20, top + 100, top + 250]) {
        if (bottomCand > C.HEIGHT - C.MARGIN) continue;
        cases.push(rect(left, rightCand, top, bottomCand));
      }
    }
  }
}
const random = rng(20261128);
for (let i = 0; i < 3000; i++) {
  const left = C.MARGIN + random() * (C.WIDTH - C.MARGIN - 20);
  const right = left + 3 + random() * (C.WIDTH - C.MARGIN - left - 3);
  const top = C.MARGIN + random() * (C.HEIGHT - C.MARGIN - 20);
  const bottom = top + 3 + random() * (C.HEIGHT - C.MARGIN - top - 3);
  cases.push(rect(left, right, top, bottom));
}

const widthOf = (c) => c.B.x - c.A.x;
const heightOf = (c) => c.A.y - c.D.y;
const scaleOf = (c) => Math.max(1, widthOf(c), heightOf(c));

/* ------------------------------------------- 1. the core against the applet */

{
  let worst = 0;
  let compared = 0;
  for (const c of cases) {
    const coreG = C.derive(c, null);
    const javaG = appletCompute(c.A, c.B, c.C, c.D);
    if (!javaG) { check("grid cases are non-degenerate", false, JSON.stringify(c)); break; }
    for (const name of ["X", "Y", "P", "S", "T"]) {
      worst = Math.max(worst, Math.abs(coreG[name].x - javaG[name].x), Math.abs(coreG[name].y - javaG[name].y));
    }
    worst = Math.max(worst, Math.abs(coreG.circle.center.x - javaG.circle.center.x),
      Math.abs(coreG.circle.center.y - javaG.circle.center.y),
      Math.abs(coreG.circle.radius - javaG.circle.radius));
    compared++;
  }
  check("second transcription agrees with the core on every rectangle", worst < 1e-8,
    `${compared} cases, worst difference ${worst}`);
  check("core construction is finite on every rectangle",
    cases.every((c) => C.derive(c, null).circle.valid));
}

/* ------------------------------------------------ 2. the page's own claims */

{
  let worst = 0;
  for (const c of cases) {
    const g = C.derive(c, null);
    worst = Math.max(worst, Math.abs(C.angle(c.A, g.X, g.Y) - C.angle(g.P, c.D, g.Y)));
  }
  check("page claim: angle XAY = angle DPY, every rectangle", worst < 1e-8,
    `worst difference ${worst} radians`);
}

{
  // The six intermediate equalities in the page's angle-chasing proof.
  let sumRight = 0, cdxBax = 0, aydByc = 0, dayAyd = 0, baxAxb = 0, xpySum = 0, xpyFormula = 0, dpyFormula = 0;
  for (const c of cases) {
    const g = C.derive(c, null);
    const DAY = C.angle(c.A, c.D, g.Y);
    const XAY = C.angle(c.A, g.X, g.Y);
    const BAX = C.angle(c.A, c.B, g.X);
    const CDX = C.angle(c.D, c.C, g.X);
    const AYD = C.angle(g.Y, c.A, c.D);
    const BYC = C.angle(g.Y, c.B, c.C);
    const AXB = C.angle(g.X, c.A, c.B);
    const CXD = C.angle(g.X, c.C, c.D);
    const XPY = C.angle(g.P, g.X, g.Y);
    const DPY = C.angle(g.P, c.D, g.Y);
    sumRight = Math.max(sumRight, Math.abs(DAY + XAY + BAX - PI / 2));
    cdxBax = Math.max(cdxBax, Math.abs(CDX - BAX));
    aydByc = Math.max(aydByc, Math.abs(AYD - BYC));
    dayAyd = Math.max(dayAyd, Math.abs(DAY + AYD - PI / 2));
    baxAxb = Math.max(baxAxb, Math.abs(BAX + AXB - PI / 2));
    xpySum = Math.max(xpySum, Math.abs(XPY - (2 * PI - PI / 2 - BYC - CXD)));
    xpyFormula = Math.max(xpyFormula, Math.abs(XPY - (PI / 2 + DAY + BAX)));
    dpyFormula = Math.max(dpyFormula, Math.abs(DPY - (PI / 2 - DAY - BAX)));
  }
  check("page: DAY + XAY + BAX = 90°", sumRight < 1e-8, `worst ${sumRight}`);
  check("page: CDX = BAX", cdxBax < 1e-8, `worst ${cdxBax}`);
  check("page: AYD = BYC", aydByc < 1e-8, `worst ${aydByc}`);
  check("page: DAY + AYD = 90°", dayAyd < 1e-8, `worst ${dayAyd}`);
  check("page: BAX + AXB = 90°", baxAxb < 1e-8, `worst ${baxAxb}`);
  check("page: XPY = 360° - 90° - BYC - CXD", xpySum < 1e-8, `worst ${xpySum}`);
  check("page: XPY = 90° + DAY + BAX", xpyFormula < 1e-8, `worst ${xpyFormula}`);
  check("page: DPY = 90° - DAY - BAX", dpyFormula < 1e-8, `worst ${dpyFormula}`);
}

{
  // The page's last sentence is wrong. For a rectangle of width w and height h,
  // the circle through A, X, Y has equation E(P) = -(w²+h²)/9 at P, never zero.
  let worstEquation = 0, smallestResidual = Infinity;
  for (const c of cases) {
    const g = C.derive(c, null);
    const eq = C.circleEquation(c.A, g.X, g.Y);
    const scale = scaleOf(c);
    const shortSide = Math.min(widthOf(c), heightOf(c));
    const expected = -(widthOf(c) ** 2 + heightOf(c) ** 2) / 9;
    worstEquation = Math.max(worstEquation, Math.abs(eq.at(g.P) - expected) / (scale * scale));
    smallestResidual = Math.min(smallestResidual,
      Math.abs(C.circleResidual(g.P, c.A, g.X, g.Y)) / shortSide);
  }
  check("corrected claim: A, X, P, Y are NOT concyclic (E(P) = -(w²+h²)/9)",
    worstEquation < 1e-6, `worst normalised equation error ${worstEquation}`);
  check("corrected claim: P stays far from the circle through A, X, Y",
    smallestResidual > 0.05, `smallest gap / shorter side ${smallestResidual}`);
}

{
  // The circle the applet actually draws is GetCircle(A,S,T), and P is on it.
  let worstExtra = 0, worstRadius = 0, smallestOff = Infinity;
  for (const c of cases) {
    const g = C.derive(c, null);
    const scale = scaleOf(c);
    const shortSide = Math.min(widthOf(c), heightOf(c));
    const r = Math.abs(C.circleResidual(g.P, c.A, g.S, g.T)) / scale;
    worstExtra = Math.max(worstExtra, r);
    worstRadius = Math.max(worstRadius,
      Math.abs(g.circle.radius - C.dist(g.circle.center, c.A)) / scale);
    smallestOff = Math.min(smallestOff,
      Math.abs(C.circleResidual(g.X, c.A, g.S, g.T)) / shortSide);
  }
  check("applet's extra circle: A, S, T, P are concyclic", worstExtra < 1e-8,
    `worst normalised residual ${worstExtra}`);
  check("applet's averaged radius equals the true radius", worstRadius < 1e-8,
    `worst normalised difference ${worstRadius}`);
  check("the extra circle does not pass through X", smallestOff > 0.05,
    `smallest gap / shorter side ${smallestOff}`);
}

{
  // Independent closed forms for the crossings (not used by the applet).
  let worst = 0;
  for (const c of cases) {
    const g = C.derive(c, null);
    const w = widthOf(c), h = heightOf(c), s = scaleOf(c);
    const expected = {
      P: { x: c.A.x + 2 * w / 3, y: c.A.y - 2 * h / 3 },
      S: { x: c.A.x + 2 * w / 5, y: c.A.y - 4 * h / 5 },
      T: { x: c.A.x + 4 * w / 5, y: c.A.y - 2 * h / 5 },
    };
    for (const name of ["P", "S", "T"]) {
      worst = Math.max(worst,
        Math.abs(g[name].x - expected[name].x) / s,
        Math.abs(g[name].y - expected[name].y) / s);
    }
  }
  check("closed forms P=2/3, S=2/5, T=4/5 hold on every rectangle", worst < 1e-9,
    `worst normalised error ${worst}`);
}

/* ------------------------------------------------------ 3. rules and edges */

{
  const s = C.start();
  equal("starting rectangle is the applet's init() layout", {
    A: s.A, B: s.B, C: s.C, D: s.D,
  }, {
    A: { x: 75, y: 360 }, B: { x: 375, y: 360 },
    C: { x: 375, y: 40 }, D: { x: 75, y: 40 },
  });
  check("a fresh illustration has not been explored", C.result(s) === null && s.moves === 0);
  equal("applet's Show defaults: names on, the other three off", s.options,
    { names: true, premise: false, statement: false, extra: false });
  check("start position is plain serialisable data", !/NaN|null/.test(JSON.stringify(s)));
}

{
  // Dragging one corner keeps the rectangle, just like UpgradePoints().
  const s = C.start();
  const moved = C.move(s, { type: "point", name: "A", point: { x: 120, y: 300 } });
  check("A keeps B on its row and D on its column",
    moved.B.y === 300 && moved.D.x === 120 && moved.C.x === 375 && moved.D.y === 40);
  check("a drag refreshes X and Y from the new corners",
    moved.X.x === 375 && moved.X.y === 170 && moved.Y.x === 247.5 && moved.Y.y === 40);
  const b = C.move(s, { type: "point", name: "B", point: { x: 340, y: 320 } });
  check("B keeps C on its column and A on its row",
    b.C.x === 340 && b.A.y === 320);
  const d = C.move(s, { type: "point", name: "D", point: { x: 90, y: 70 } });
  check("D keeps A on its column and C on its row",
    d.A.x === 90 && d.C.y === 70);
  const c = C.move(s, { type: "point", name: "C", point: { x: 400, y: 60 } });
  check("C keeps B on its column and D on its row",
    c.B.x === 400 && c.D.y === 60);
}

{
  // Compute() returns early with AB < 2: the old X/Y/P/S/T stay on screen.
  const s = C.start();
  const before = { X: s.X, Y: s.Y, P: s.P, S: s.S, T: s.T, circle: s.circle };
  const squeezed = C.move(s, { type: "point", name: "B", point: { x: s.A.x + 1, y: s.A.y } });
  check("a side under two units freezes the construction", squeezed.frozen === true);
  equal("frozen construction keeps the earlier points",
    { X: squeezed.X, Y: squeezed.Y, P: squeezed.P, S: squeezed.S, T: squeezed.T, circle: squeezed.circle },
    before);
  check("the frozen state is still a plain position", !/NaN/.test(JSON.stringify(squeezed)));
}

{
  const s = C.start();
  const outside = C.move(s, { type: "point", name: "A", point: { x: -999, y: 9999 } });
  check("dragging outside the board clamps the handle", outside.A.x === C.MARGIN && outside.A.y === C.HEIGHT - C.MARGIN);
  check("an unknown corner is refused", C.move(s, { type: "point", name: "E", point: { x: 5, y: 5 } }) === null);
  check("a non-finite point is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 5 } }) === null);
  check("an unknown option is refused", C.move(s, { type: "option", name: "sounds", value: true }) === null);
  check("a non-boolean option is refused", C.move(s, { type: "option", name: "extra", value: "yes" }) === null);
  check("an unknown move is refused", C.move(s, { type: "fly", name: "A" }) === null);
  equal("a refused move cannot change the state", s, C.start());
}

{
  let s = C.start();
  for (const name of C.OPTIONS) {
    const next = C.move(s, { type: "option", name, value: true });
    check(`the ${name} checkbox turns on`, next.options[name] === true);
    equal(`the ${name} checkbox leaves the geometry alone`,
      { A: next.A, X: next.X, P: next.P }, { A: s.A, X: s.X, P: s.P });
    s = next;
  }
  for (const name of C.OPTIONS) {
    s = C.move(s, { type: "option", name, value: false });
    check(`the ${name} checkbox turns off`, s.options[name] === false);
  }
  check("exploring the controls marks the illustration done", C.result(s) === "done");
  const reset = C.move(s, { type: "reset" });
  equal("reset restores the starting rectangle", { A: reset.A, B: reset.B, C: reset.C, D: reset.D },
    { A: C.START.A, B: C.START.B, C: C.START.C, D: C.START.D });
  equal("reset keeps the four Show choices", reset.options, s.options);
  check("reset counts as a move and stays done", reset.moves === s.moves + 1 && C.result(reset) === "done");
  equal("legalMoves lists four corners, four options and reset", C.legalMoves(s).map((m) => m.type + ":" + (m.name || "")),
    ["point:A", "point:B", "point:C", "point:D", "option:names", "option:premise",
      "option:statement", "option:extra", "reset:"]);
}

{
  // Every angle helper returns a real number on the generated rectangles,
  // and the unsiged angles are in range.
  let bad = 0;
  for (const c of cases.slice(0, 400)) {
    const g = C.derive(c, null);
    for (const a of [C.angle(c.A, g.X, g.Y), C.angle(g.P, c.D, g.Y), C.angle(g.P, g.X, g.Y)]) {
      if (!(a >= 0 && a <= PI)) bad++;
    }
  }
  check("angle helper stays in [0, π] over the sweep", bad === 0, `${bad} bad angles`);
}

done("proizvolov-brainteaser");
