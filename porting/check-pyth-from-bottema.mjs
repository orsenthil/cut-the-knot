#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-from-bottema/pyth-from-bottema-core.js.
 *
 *   node porting/check-pyth-from-bottema.mjs
 *
 * Three things are checked:
 *  1. the applet's opening picture, its one draggable point, its two
 *     checkboxes, the added Reset, and every move it must refuse;
 *  2. a second transcription of PythFromBottemaCanvas.init/Compute,
 *     GeoSDoub.Rotate and the circle-glider's UpdateLocation, compared with
 *     the core over an angular sweep at several spans and thousands of
 *     random positions, in all four checkbox states;
 *  3. every claim on the cut-the-knot page: right angle at C, the two 45°
 *     angles, AA' || BC and BB' || AC, C on A'B', Bottema's fixed right
 *     isosceles apex M, OM = c/2, the second intersecting-circles reading,
 *     the area identity and the Pythagorean identity. The sweep is 3,600
 *     angles on two circles plus 5,000 random positions. The page's label
 *     "b = AC = A'C" is checked and found false: A'C = b*sqrt(2); the correct
 *     leg is AA' = b (and BB' = a). The maths section says so.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-from-bottema/pyth-from-bottema-core.js", "PythFromBottemaCore");

const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-8) =>
  !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

/* ------------------------ a second transcription of the applet's own code */

const W = 450, H = 368;

/** PythFromBottemaCanvas.init(), with the page's 450x400 embed. */
function appletInit() {
  const x = Math.floor(W / 3), y = Math.floor(H / 2);
  const A = { x, y: H - y };
  const B = { x: W - x, y: H - y };
  const circle = {
    x: (A.x + B.x) / 2,
    y: (A.y + B.y) / 2,
    r: (B.x - A.x) / 2,
  };
  const Cpt = { x: circle.x, y: circle.y - circle.r };
  return { A, B, circle, C: Cpt, names: false, extra: false };
}

/** GeoSDoub.Rotate(p,q,angle,flag), written as a complex multiplication. */
function appletRotate(p, q, angle, flag) {
  const re = Math.cos(angle), im = Math.sin(angle) * flag;
  const dx = q.x - p.x, dy = q.y - p.y;
  return {
    x: p.x + re * dx - im * dy,
    y: p.y + im * dx + re * dy,
  };
}

/** PythFromBottemaCanvas.Compute(): sign, A', B' and midpoint M. */
function appletCompute(s) {
  const sign = s.C.y > s.circle.y ? 1 : -1;
  const Ap = appletRotate(s.A, s.C, Math.PI / 2, sign);
  const Bp = appletRotate(s.B, s.C, Math.PI / 2, -sign);
  return { sign, Ap, Bp, M: mid(Ap, Bp), showNameM: dist(s.C, mid(Ap, Bp)) > 10 };
}

/** PythFromBottemaCanvas.Draw(): the six solid lines and the circle. */
function appletDraw(s) {
  const g = appletCompute(s);
  return {
    solid: [
      [s.A, s.B], [g.Ap, g.Bp], [g.Ap, s.A], [g.Bp, s.B],
      [s.C, s.A], [s.C, s.B],
    ],
    dashed: [[g.M, s.A], [g.M, s.B]],
    circle: s.circle,
  };
}

/** CTKMoveableDoub.UpdateLocation when m_Fixed=3 (RestrictToCircle). */
function appletGlide(circle, target) {
  const r = circle.r;
  const numerator = { x: target.x - circle.x, y: target.y - circle.y };
  const den = Math.hypot(numerator.x, numerator.y);
  if (!den) return null;
  return { x: circle.x + (r * numerator.x) / den, y: circle.y + (r * numerator.y) / den };
}

/** The canvas's two item listeners and the two checkbox states. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "point") {
    if (m.name !== "C") return null;
    const p = appletGlide(s.circle, m.point);
    return p ? { ...s, C: p } : null;
  }
  if (m.type === "toggle") {
    if (m.option !== "names" && m.option !== "extra") return null;
    return { ...s, [m.option]: !s[m.option] };
  }
  if (m.type === "reset") return { ...s, C: appletInit().C };
  return null;
}

const pointOn = (circle, angle) => ({
  x: circle.x + circle.r * Math.cos(angle),
  y: circle.y + circle.r * Math.sin(angle),
});

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the opening A and B come from init's integer division",
    [s.A, s.B], [{ x: 150, y: 184 }, { x: 300, y: 184 }]);
  equal("O and the circle radius come from the applet's midpoint and x-span",
    [s.O, s.radius], [{ x: 225, y: 184 }, 75]);
  equal("C starts at the top of the circumcircle", s.C, { x: 225, y: 109 });
  check("both checkboxes start unchecked, as the Java Checkboxes do",
    s.names === false && s.extra === false);
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0);
  equal("one handle, two checkboxes and a new picture are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.option ? ":" + m.option : "")),
    ["point:C", "toggle:names", "toggle:extra", "reset"]);

  const g = C.compute(s);
  check("the opening sign is -1 because C.y is not greater than O.y", g.sign === -1);
  check("the applet's opening A', B' and M are reproduced",
    nearPoint(g.Ap, { x: 75, y: 109 }) && nearPoint(g.Bp, { x: 375, y: 109 }) &&
    nearPoint(g.M, { x: 225, y: 109 }));
  check("the M name is suppressed when C and M coincide (the applet's <= 10 test)",
    g.showNameM === false);
  equal("the opening solid and dashed lines are the Draw and ShowExtra lines",
    g.segments.map((q) => q.name), ["AB", "AC", "BC", "AA'", "BB'", "A'B'", "MA", "MB"]);
  check("only MA and MB are the extra dashed lines",
    g.segments.filter((q) => q.extra).map((q) => q.name).join(",") === "MA,MB");

  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "A", point: s.A }) === null &&
    C.move(s, { type: "toggle", option: "labels" }) === null &&
    C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  check("a drag to the circle's centre is refused instead of dividing by zero",
    C.move(s, { type: "point", name: "C", point: { x: 225, y: 184 } }) === null);
  const dragged = C.move(s, { type: "point", name: "C", point: { x: 260, y: 140 } });
  check("a drag snaps C onto the circle and marks the picture explored",
    dragged &&
    near(Math.hypot(dragged.C.x - s.O.x, dragged.C.y - s.O.y), s.radius, 1e-9) &&
    C.result(dragged) === "done" && dragged.moves === 1);
  const toggled = C.move(dragged, { type: "toggle", option: "names" });
  check("the names checkbox flips without moving anything",
    toggled && toggled.names === true && toggled.extra === false &&
    nearPoint(toggled.C, dragged.C) && nearPoint(toggled.A, dragged.A));
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores C and keeps the checkbox choices",
    reset && nearPoint(reset.C, C.start().C) && reset.names === true &&
    reset.extra === false && reset.moves === 3);
  check("moves never mutate the position they are given",
    nearPoint(s.C, { x: 225, y: 109 }) && s.names === false && s.moves === 0 &&
    dragged.names === false && dragged.extra === false);
}

/* --------------- 2. second transcription, over the whole parameter space */

{
  let compared = 0, maxPointError = 0, maxDragError = 0;
  let signsAgree = 0, drawLinesAgree = 0;
  const spans = [40, 75, 120, 165];
  for (const r of spans) {
    const A = { x: 225 - r, y: 184 }, B = { x: 225 + r, y: 184 };
    for (let i = 0; i < 720; i++) {
      const angle = (2 * Math.PI * i) / 720 + 0.0007;
      const target = pointOn({ x: 225, y: 184, r }, angle);
      const offCircle = { x: target.x + 13.7, y: target.y - 9.2 };
      for (const names of [false, true]) for (const extra of [false, true]) {
        const s = C.start({ A, B, C: target, names, extra });
        const applet = { A, B, circle: { x: 225, y: 184, r }, C: null, names, extra };
        applet.C = appletGlide(applet.circle, offCircle);
        const a = appletCompute(applet);
        const moved = C.move(s, { type: "point", name: "C", point: offCircle });
        const g = C.compute(moved);
        const errored = appletMove(applet, { type: "point", name: "C", point: offCircle });
        maxDragError = Math.max(maxDragError, dist(moved.C, errored.C));
        maxPointError = Math.max(maxPointError,
          dist(g.Ap, a.Ap), dist(g.Bp, a.Bp), dist(g.M, a.M), dist(g.C, applet.C));
        if (g.sign === a.sign && g.showNameM === a.showNameM) signsAgree++;
        const draw = appletDraw(applet);
        if (draw.solid.length === 6 && draw.dashed.length === 2 &&
            g.segments.filter((q) => !q.extra).length === 6 &&
            g.segments.filter((q) => q.extra).length === 2) drawLinesAgree++;
        compared++;
      }
    }
  }
  check(`the second transcription agrees with the core on ${compared} positions`,
    compared === 4 * 720 * 4 && signsAgree === compared && drawLinesAgree === compared &&
    maxPointError < 1e-8 && maxDragError < 1e-8,
    `max point error ${maxPointError}, max drag error ${maxDragError}`);
  check("the strict sign and the 10-unit M-label cut-off match at every swept point",
    signsAgree === compared);

  let random = 0, toggleAgree = 0, randomAgree = 0;
  for (let k = 0; k < 5000; k++) {
    const r = rnd(20, 190);
    const ox = rnd(180, 280), oy = rnd(140, 220);
    const A = { x: ox - r, y: oy }, B = { x: ox + r, y: oy };
    const target = pointOn({ x: ox, y: oy, r }, rnd(-Math.PI, Math.PI));
    const names = next() < 0.5, extra = next() < 0.5;
    const s = C.start({ A, B, C: target, names, extra });
    const applet = { A, B, circle: { x: ox, y: oy, r }, C: target, names, extra };
    const a = appletCompute(applet), g = C.compute(s);
    maxPointError = Math.max(maxPointError,
      dist(g.Ap, a.Ap), dist(g.Bp, a.Bp), dist(g.M, a.M));
    if (nearPoint(g.Ap, a.Ap, 1e-7) && nearPoint(g.Bp, a.Bp, 1e-7) &&
        nearPoint(g.M, a.M, 1e-7) && g.sign === a.sign) randomAgree++;
    const t = next() < 0.5 ? "names" : "extra";
    toggleAgree += C.move(s, { type: "toggle", option: t })[t] === appletMove(applet, { type: "toggle", option: t })[t] ? 1 : 0;
    random++;
  }
  check(`the bytecode's rotate and sign match the core on all ${random} random positions`,
    randomAgree === random && maxPointError < 1e-7, `max error ${maxPointError}`);
  check(`both checkbox transcriptions agree on all ${random} random positions`,
    toggleAgree === random);
}

/* --------------------------- 3. every claim on the cut-the-knot page */

{
  const runs = [
    { A: { x: 150, y: 184 }, B: { x: 300, y: 184 } },
    { A: { x: 60, y: 95 }, B: { x: 370, y: 95 } },
  ];
  let tested = 0, maxRight = 0, max45 = 0, maxParallel = 0, maxCollinear = 0;
  let maxBottema = 0, maxOM = 0, maxFixedM = 0, maxArea = 0, maxPyth = 0;
  let maxCircleA = 0, maxCircleB = 0, maxCM = 0, maxMislabel = 0, minRatio = Infinity, maxRatio = 0;
  let upper = 0, lower = 0;
  for (const { A, B } of runs) {
    const O = mid(A, B), r = (B.x - A.x) / 2;
    for (let i = 0; i < 3600; i++) {
      const angle = (2 * Math.PI * i) / 3600 + 1e-5;
      const Cpt = pointOn({ x: O.x, y: O.y, r }, angle);
      if (dist(Cpt, A) < 1e-4 || dist(Cpt, B) < 1e-4) continue; // Thales degeneracy
      const st = C.start({ A, B, C: Cpt });
      const g = C.compute(st), f = C.facts(st);
      const wantM = { x: O.x, y: O.y + (g.sign < 0 ? -r : r) };
      maxRight = Math.max(maxRight, Math.abs(f.angleC - 90));
      max45 = Math.max(max45, Math.abs(f.angleACA - 45), Math.abs(f.angleBCB - 45));
      maxParallel = Math.max(maxParallel, f.parallelAAp, f.parallelBBp);
      maxCollinear = Math.max(maxCollinear, f.collinear);
      maxBottema = Math.max(maxBottema,
        Math.abs(f.MA - f.MB), Math.abs(f.rightA - 1), Math.abs(f.rightB - 1),
        Math.abs(f.rightM - 1), Math.abs(f.angleAMB - 90));
      maxOM = Math.max(maxOM, f.OMResidual);
      maxFixedM = Math.max(maxFixedM, dist(g.M, wantM));
      maxArea = Math.max(maxArea, f.areaResidual);
      maxPyth = Math.max(maxPyth, f.pythResidual);
      // The second interpretation: A' and B' are on circles A(C), B(C)
      // and on the line CM, i.e. they are intersections of that line.
      maxCircleA = Math.max(maxCircleA, Math.abs(f.AAp - f.AC));
      maxCircleB = Math.max(maxCircleB, Math.abs(f.BBp - f.BC));
      maxCM = Math.max(maxCM, f.collinearCM);
      // The page writes b = AC = A'C and a = BC = B'C. That is false;
      // A'C is the hypotenuse b*sqrt(2). Record both facts.
      maxMislabel = Math.max(maxMislabel, Math.abs(f.ApC / f.AC - Math.SQRT2),
        Math.abs(f.BpC / f.BC - Math.SQRT2));
      minRatio = Math.min(minRatio, f.ApC / f.AC);
      maxRatio = Math.max(maxRatio, f.ApC / f.AC);
      if (g.sign < 0) upper++; else lower++;
      tested++;
    }
  }
  check(`ABC is right at C at all ${tested} swept positions`, maxRight < 1e-7,
    `max deviation ${maxRight} degrees`);
  check("the two angles at C are 45 degrees, as the page says", max45 < 1e-6,
    `max deviation ${max45} degrees`);
  check("the flanks are right isosceles at A and B", maxBottema < 1e-7,
    `max residual ${maxBottema}`);
  check("AA' || BC and BB' || AC (Bui Quang Tuan's lemma)", maxParallel < 1e-8,
    `max residual ${maxParallel}`);
  check("C lies on the line A'B' (45 + 90 + 45 = 180)", maxCollinear < 1e-8,
    `max residual ${maxCollinear}`);
  check("M is the apex of the right isosceles triangle AMB", maxBottema < 1e-7);
  check("M is independent of C within each semicircle, at the arc midpoint",
    maxFixedM < 1e-8 && upper > 0 && lower > 0, `max residual ${maxFixedM}`);
  check("c = AB = 2 OM, as the page says", maxOM < 1e-8, `max residual ${maxOM}`);
  check("A' and B' lie on the circles centred at A and B through C",
    maxCircleA < 1e-8 && maxCircleB < 1e-8);
  check("A' and B' also lie on the line CM (two intersecting circles)",
    maxCM < 1e-8, `max residual ${maxCM}`);
  check("Area(AA'C) + Area(BB'C) = 2 Area(AMB) at every swept position",
    maxArea < 1e-8, `max residual ${maxArea}`);
  check("that area identity is the Pythagorean identity a^2 + b^2 = c^2",
    maxPyth < 1e-8, `max residual ${maxPyth}`);
  check("the page's 'b = AC = A'C' is a mislabel: A'C = b*sqrt(2), AA' = b",
    maxMislabel < 1e-8 && minRatio > 1.4142 && maxRatio < 1.4143,
    `A'C/AC in [${minRatio}, ${maxRatio}]`);

  let rand = 0, randMax = 0;
  for (let k = 0; k < 5000; k++) {
    const r = rnd(30, 180), ox = rnd(170, 300), oy = rnd(100, 250);
    const A = { x: ox - r, y: oy }, B = { x: ox + r, y: oy };
    const Cpt = pointOn({ x: ox, y: oy, r }, rnd(-Math.PI, Math.PI));
    if (dist(Cpt, A) < 1e-3 || dist(Cpt, B) < 1e-3) continue;
    const f = C.facts(C.start({ A, B, C: Cpt }));
    randMax = Math.max(randMax, f.areaResidual, f.pythResidual, f.collinear,
      f.OMResidual, Math.abs(f.angleC - 90), Math.abs(f.rightM - 1));
    rand++;
  }
  check(`all page claims hold on ${rand} more random right triangles`,
    rand > 4900 && randMax < 1e-8, `max residual ${randMax}`);

  // The quirk of ShowNames: M is named only when C is more than 10 away.
  const top = C.compute(C.start());
  const far = C.compute(C.start({ C: pointOn({ x: 225, y: 184, r: 75 }, Math.PI / 4) }));
  check("the M label is hidden at the top and shown away from M, as in ShowNames",
    top.showNameM === false && far.showNameM === true);

  // The sign quirk at C.y == O.y: the only such points on the circle are A
  // and B themselves, and the applet's `>` makes them count as -1.
  const atA = C.compute(C.start({ C: C.A0 }));
  const atB = C.compute(C.start({ C: C.B0 }));
  check("the bytecode's strict 'greater than' gives sign -1 at A and B",
    atA.sign === -1 && atB.sign === -1);
}

done("pyth-from-bottema");
