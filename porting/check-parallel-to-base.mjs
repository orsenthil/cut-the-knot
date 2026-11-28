#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallel-to-base/parallel-to-base-core.js.
 *
 *   node porting/check-parallel-to-base.mjs
 *
 * Two independent transcriptions are compared with the core over thousands of
 * positions: the incircle by intersecting angle bisectors instead of the
 * barycentric formula, and each of the two circles through B and C by solving
 * its tangency equations directly instead of the applet's GetMongrel... code.
 * The page's three claims are then tested: the two circles coincide exactly
 * when an internal tangent of (I) and (P) is parallel to BC; the other tangent
 * is antiparallel; and the chord cut by AB and AC off any circle through B and
 * C is antiparallel to BC.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallel-to-base/parallel-to-base-core.js", "ParallelToBaseCore");
const random = rng(20261128);

const sub = C.sub, add = C.add, mul = C.mul, dot = C.dot, cross = C.cross;
const dist = C.dist, norm = C.normalized;

/** A random non-degenerate triangle on the applet's board, with A above BC. */
function randomTriangle() {
  const cx = 190 + random() * 180;
  const cy = 190 + random() * 140;
  const h = 60 + random() * 150;
  return {
    A: { x: cx + (random() - 0.5) * 1.9 * h, y: 35 + random() * (cy - 70) },
    B: { x: cx - h, y: cy },
    C: { x: cx + h, y: cy },
  };
}

function position(tri, coef) {
  return C.start({ ...tri, coef, width: C.WIDTH, height: C.HEIGHT });
}

/** Independent incenter: intersection of the bisectors at A and at B. */
function angleBisectorIncenter(A, B, D) {
  const unit = (p, q) => {
    const v = sub(q, p), len = Math.hypot(v.x, v.y);
    return { x: v.x / len, y: v.y / len };
  };
  const uA = add(unit(A, B), unit(A, D));
  const uB = add(unit(B, A), unit(B, D));
  return C.intersect(A, add(A, uA), B, add(B, uB));
}

/** sin of the angle between two directed lines, in [0, 1]. */
function skew(p, q, r, s) {
  return Math.abs(cross(norm(sub(q, p)), norm(sub(s, r))));
}

/* ----------------------------------------------------- 1. the starting board */

{
  const s = C.start();
  const unit = Math.trunc(Math.min(C.WIDTH, C.HEIGHT) / 3);
  const cx = Math.floor(C.WIDTH / 2), cy = Math.floor(C.HEIGHT / 2);
  const angle = C.START_ANGLE;
  check("Reset's A is centre + 1.3*min/3 at -3pi/8",
    Math.hypot(s.A.x - (cx + Math.cos(angle) * 1.3 * unit),
      s.A.y - (cy + Math.sin(angle) * 1.3 * unit)) < 1e-9);
  equal("Reset's B is centre - min/3 on 4/3 of centre y", s.B,
    { x: cx - unit, y: Math.floor((4 * cy) / 3) });
  equal("Reset's C shares B's y", s.C, { x: cx + unit, y: s.B.y });
  const g = C.construct(s, { onlyBase: true });
  check("P starts at 0.3*I + 0.7*A (CreateMidPoint(0.3))",
    dist(s.P, C.along(g.I, s.A, 0.3)) < 1e-9);
  check("the starting P circle touches AB and AC equally",
    Math.abs(C.distanceToLine(s.P, s.C, s.A) - C.distanceToLine(s.P, s.A, s.B)) < 1e-9);
  equal("the start is not yet explored", [s.explored, s.moves, C.result(s)], [false, 0, null]);
  check("the applet's 560x500 page proportions are used", C.WIDTH === 560 && C.HEIGHT === 500);
}

/* ------------------------------------ 2. incenter: barycentric vs angle code */

{
  let worst = 0;
  for (let i = 0; i < 3000; i++) {
    const t = randomTriangle();
    const mine = C.incenter(t.B, t.C, t.A);      // FindIncenter(B, C, A)
    const theirs = angleBisectorIncenter(t.A, t.B, t.C);
    if (!C.finite(theirs)) continue;
    worst = Math.max(worst, dist(mine, theirs));
  }
  check("incenter matches an independent angle-bisector intersection", worst < 1e-7,
    `worst ${worst}`);
}

/* ---------------------- 3. both circles: core vs independent tangency solver */

{
  let worstI = 0, worstU = 0, testedI = 0, testedU = 0;
  for (let i = 0; i < 4000; i++) {
    const tri = randomTriangle();
    const s = position(tri, random() * 1.5 - 0.25);
    const g = C.construct(s);
    const ci = C.solveTangentCircle(s, g, "incircle");
    if (g.Circle && ci) {
      testedI++;
      worstI = Math.max(worstI, Math.abs(g.Circle.radius - ci.radius),
        dist(g.Circle.center, ci.center));
    }
    const cu = C.solveTangentCircle(s, g, "up");
    if (g.Ecircle && cu) {
      testedU++;
      worstU = Math.max(worstU, Math.abs(g.Ecircle.radius - cu.radius),
        dist(g.Ecircle.center, cu.center));
    }
  }
  check("GetMongrelCircle matches solving R-k=(h^2-u^2)/(2r)",
    testedI > 3500 && worstI < 1e-6, `${testedI} cases, worst ${worstI}`);
  check("GetMongrelestCircle matches solving dk+rR=d*c",
    testedU > 3000 && worstU < 1e-6, `${testedU} cases, worst ${worstU}`);
}

/* ----------------------------- 4. the circles really have the stated tangency */

{
  let badI = 0, badU = 0, badThrough = 0, n = 0;
  for (let i = 0; i < 3000; i++) {
    const s = position(randomTriangle(), random() * 1.35 - 0.2);
    const g = C.construct(s);
    if (!g.Circle || !g.Ecircle) continue;
    n++;
    if (Math.abs(dist(g.Circle.center, g.I) - Math.abs(g.Circle.radius - g.incircle.radius)) > 1e-6) badI++;
    if (Math.abs(dist(g.Ecircle.center, g.up.center) - (g.Ecircle.radius + g.up.radius)) > 1e-6) badU++;
    for (const circle of [g.Circle, g.Ecircle]) {
      if (Math.abs(dist(circle.center, s.B) - circle.radius) > 1e-6 ||
          Math.abs(dist(circle.center, s.C) - circle.radius) > 1e-6) badThrough++;
    }
  }
  check("Circle is internally tangent to the incircle", n > 2500 && badI === 0, `${n} cases`);
  check("Ecircle is externally tangent to the P circle", n > 2500 && badU === 0, `${n} cases`);
  check("both circles pass through B and C", n > 2500 && badThrough === 0, `${n} cases`);
}

/* ----------------------------------- 5. the applet's own GotIt test is weaker */

{
  const s = position(randomTriangle(), 0.1);
  const g = C.construct(s);
  check("GotIt is exactly |r(O)-r(O')| < 0.1",
    g.gotIt === (Math.abs(g.Circle.radius - g.Ecircle.radius) < C.HIT));
  let falsePositives = 0, radiusOnly = 0;
  for (let i = 0; i < 4000; i++) {
    const q = position(randomTriangle(), random() * 1.6 - 0.2);
    const h = C.construct(q);
    if (!h.gotIt) continue;
    radiusOnly++;
    const gap = C.circleGap(h);
    if (gap.center > 0.5) falsePositives++;
  }
  check("the eye can light up when only the radii match (faithful quirk)",
    radiusOnly > 0 && falsePositives > 0,
    `${radiusOnly} GotIt positions, ${falsePositives} with centres apart`);
}

/* ------------------------------ 6. Unger's iff, checked on many triangles */

/** The P parameter where an internal tangent becomes parallel to BC. */
function parallelParameter(tri) {
  const f = (t) => {
    const s = position(tri, t), g = C.construct(s);
    return C.distanceToLine(s.P, tri.B, tri.C) - (2 * g.incircle.radius + g.up.radius);
  };
  let lo = -1.5, hi = 1.6;
  if (f(lo) * f(hi) > 0) return null;
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

{
  let solved = 0, badCircle = 0, badParallel = 0, worstR = 0, worstC = 0, worstAngle = 0;
  for (let i = 0; i < 700; i++) {
    const tri = randomTriangle();
    const t = parallelParameter(tri);
    if (t === null) continue;
    const s = position(tri, t);
    const g = C.construct(s);
    const gap = C.circleGap(g);
    if (!gap) { badCircle++; continue; }
    solved++;
    worstR = Math.max(worstR, gap.radius);
    worstC = Math.max(worstC, gap.center);
    if (gap.radius > 1e-6 || gap.center > 1e-6) badCircle++;
    const ts = C.internalTangents(g.incircle, g.up);
    if (ts.length !== 2) { badParallel++; continue; }
    const smallest = Math.min(...ts.map((line) => skew(line.a, line.b, s.B, s.C)));
    worstAngle = Math.max(worstAngle, smallest);
    if (smallest > 1e-6) badParallel++;
  }
  check("when an internal tangent is parallel to BC the two circles coincide",
    solved > 600 && badCircle === 0, `${solved} triangles, worst radius gap ${worstR}, centre gap ${worstC}`);
  check("at that parameter an internal tangent really is parallel to BC",
    badParallel === 0 && worstAngle < 1e-6, `worst sin(angle) ${worstAngle}`);
}

/* ------------------------- 7. the converse: no coincidence without parallel */

{
  let cases = 0, bad = 0;
  for (let i = 0; i < 120; i++) {
    const tri = randomTriangle();
    const t = parallelParameter(tri);
    if (t === null) continue;
    // Walk away from the parallel position on both sides.
    for (const offset of [-0.2, -0.1, -0.03, 0.03, 0.1, 0.2]) {
      const s = position(tri, t + offset);
      const g = C.construct(s);
      const gap = C.circleGap(g);
      if (!gap) continue;
      cases++;
      const ts = C.internalTangents(g.incircle, g.up);
      const parallel = ts.some((line) => skew(line.a, line.b, s.B, s.C) < 1e-8);
      const coincide = gap.radius < 1e-7 && gap.center < 1e-7;
      if (parallel !== coincide) bad++;
    }
  }
  check("away from parallel, the circles do not coincide", cases > 500 && bad === 0,
    `${cases} positions, ${bad} exceptions`);
}

/* -------------------------------- 8. the other tangent is antiparallel */

{
  let n = 0, bad = 0, worst = 0;
  for (let i = 0; i < 500; i++) {
    const tri = randomTriangle();
    const t = parallelParameter(tri);
    if (t === null) continue;
    const s = position(tri, t);
    const g = C.construct(s);
    const ts = C.internalTangents(g.incircle, g.up);
    if (ts.length !== 2) continue;
    const dirs = ts.map((line) => norm(sub(line.b, line.a)));
    const bc = norm(sub(s.C, s.B));
    const parallelIndex = Math.abs(cross(dirs[0], bc)) < Math.abs(cross(dirs[1], bc)) ? 0 : 1;
    const other = dirs[1 - parallelIndex];
    const anti = C.antiparallelDirection(s, g);
    const error = Math.abs(cross(other, anti));
    worst = Math.max(worst, error);
    n++;
    if (error > 1e-7) bad++;
  }
  check("the other internal tangent is antiparallel to BC", n > 400 && bad === 0,
    `${n} triangles, worst ${worst}`);
}

/* ------------------------------- 9. chords cut by AB and AC are antiparallel */

{
  let n = 0, bad = 0, worst = 0;
  for (let i = 0; i < 3000; i++) {
    const s = position(randomTriangle(), random() * 1.5 - 0.2);
    const g = C.construct(s);
    if (!g.Circle || !C.finite(g.D) || !C.finite(g.E)) continue;
    const error = skew(g.E, g.D, { x: 0, y: 0 }, C.antiparallelDirection(s, g));
    worst = Math.max(worst, error);
    n++;
    if (error > 1e-6) bad++;
  }
  check("AB and AC cut every coaxal circle an antiparallel chord",
    n > 2500 && bad === 0, `${n} circles, worst ${worst}`);
}

/* -------------------------- 10. the drawn points and tangents of the applet */

{
  let bad = 0, n = 0;
  for (let i = 0; i < 1000; i++) {
    const s = position(randomTriangle(), random() * 1.2 - 0.1);
    const g = C.construct(s);
    if (!g.Circle || !C.finite(g.D) || !C.finite(g.E)) continue;
    n++;
    if (Math.abs(dist(g.D, g.Circle.center) - g.Circle.radius) > 1e-6 ||
        Math.abs(dist(g.E, g.Circle.center) - g.Circle.radius) > 1e-6) bad++;
    for (const line of g.tangents) {
      if (C.distanceToLine(g.I, line.a, line.b) - g.incircle.radius > 1e-6) bad++;
    }
    if (dist(g.F, C.reflect(g.D, g.I, s.A)) > 1e-9 ||
        dist(g.G, C.reflect(g.E, g.I, s.A)) > 1e-9) bad++;
  }
  check("D and E lie on Circle, the blue lines touch (I), F and G are mirrors",
    n > 800 && bad === 0, `${n} configurations`);
}

/* ------------------------------------- 11. moves, options and edge cases */

{
  const s = C.start();
  const g0 = C.construct(s, { onlyBase: true });
  const m = C.move(s, { type: "point", name: "P", point: { x: g0.I.x, y: g0.I.y } });
  check("P can be dragged onto the bisector near I", !!m &&
    Math.abs(m.coef - 1) < 1e-9 && C.distanceToLine(m.P, g0.I, m.A) < 1e-9);
  const m2 = C.move(s, { type: "point", name: "A", point: { x: 420, y: 70 } });
  const g2 = C.construct(m2, { onlyBase: true });
  check("moving A carries P to the same parameter on the new bisector", !!m2 &&
    Math.abs(m2.coef - s.coef) < 1e-12 &&
    dist(m2.P, C.along(g2.I, m2.A, s.coef)) < 1e-9);
  check("an out-of-board drag is clamped", C.move(s, {
    type: "point", name: "B", point: { x: 1e6, y: -1e6 },
  }).B.x < C.WIDTH);
  equal("unknown handles and options are refused", [
    C.move(s, { type: "point", name: "Q", point: s.A }),
    C.move(s, { type: "toggle", name: "sound" }),
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 0 } }),
  ], [null, null, null]);
  const t1 = C.move(s, { type: "toggle", name: "showNames" });
  const t2 = C.move(t1, { type: "toggle", name: "showHint" });
  equal("the two checkboxes are independent", [t1.showNames, t1.showHint, t2.showNames, t2.showHint],
    [true, false, true, true]);
  const reset = C.move(t2, { type: "reset" });
  check("Reset restores P and the triangle but keeps the checkboxes",
    dist(reset.P, s.P) < 1e-9 && reset.showNames && reset.showHint && reset.moves === 3);
  equal("the first change marks the picture explored",
    [C.result(s), C.result(m), C.result(reset)], [null, "done", "done"]);
  equal("every legal move comes from the seven controls", C.legalMoves(s).map((x) => x.type),
    ["point", "point", "point", "point", "toggle", "toggle", "reset"]);

  const tiny = C.start({ A: { x: 300, y: 300 }, B: { x: 299, y: 350 },
    C: { x: 400, y: 350 }, coef: 0.4 });
  const gt = C.construct(tiny);
  check("a very short side does not break the geometry",
    Number.isFinite(gt.incircle.radius) && Number.isFinite(C.circleGap(gt)?.radius ?? 0));
  const atA = C.start({ coef: 0 });
  check("P at A degenerates to a zero-radius circle without a crash",
    C.construct(atA).up.radius < 1e-9);
  const roots = C.solve2(-0.75, 0.75, 11.25);
  check("Solve2 solves a*x^2 + 2*b*x + c = 0",
    roots.every((x) => Math.abs(-0.75 * x * x + 1.5 * x + 11.25) < 1e-9));
}

done("parallel-to-base");
