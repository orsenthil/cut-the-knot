#!/usr/bin/env node
"use strict";

/*
 * Logic test for non-parallelogram/non-parallelogram-core.js.
 *
 *   node porting/check-non-parallelogram.mjs
 *
 * The core holds a four-point construction: A on the altitude, B and C
 * mirrored in that altitude on the base BC, D sliding on BC, and C' reflected
 * in the perpendicular bisector of AD. This test:
 *
 *   1. checks the handles, their line restrictions and the applet's Show=1
 *      checkboxes, plus the guard in the applet's Compute();
 *   2. transcribes Compute() a second time, straight from the bytecode using
 *      the line-equation formula for reflection and Cramer's rule for the
 *      intersection, and compares every point over a grid of thousands of
 *      reachable positions;
 *   3. checks every claim on the cut-the-knot page over the non-degenerate
 *      grid: AB = DC', the equal opposite angles, the continuum as D moves,
 *      the converse reconstruction, and the precise parallelogram condition.
 *      The page's "midpoint of AB" is a slip: D lies on BC, and the true
 *      point is the midpoint of BC (the foot H of the altitude from A).
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("non-parallelogram/non-parallelogram-core.js", "NonParallelogramCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const same = (a, b, tol = 1e-6) => near(a.x, b.x, tol) && near(a.y, b.y, tol);

/* ------------------------------------------- the applet's own construction,
 * transcribed a second time. Java's Compute() is:
 *   if dist(C,D) < 1 or dist(B,C) < 1 or dist(A,H) < 1: return
 *   M = Midpoint(A,D)
 *   N = (M.x + A.y - D.y, M.y - A.x + D.x)
 *   MN = DoubLine(M,N); Cp = GeoSDoub.ReflectPointInLine(C,MN)
 *   P  = GeoSDoub.Intersect(C,Cp,M,N)
 * Here reflection uses the implicit line equation rather than the core's
 * projection, and the intersection uses Cramer's rule rather than the core's
 * cross-product form, so a shared bug cannot hide in both.
 */
function appletCompute(a, b, c, d) {
  const h = P(a.x, b.y);
  if (dist(c, d) < 1 || dist(b, c) < 1 || dist(a, h) < 1) return null;
  const m = P((a.x + d.x) / 2, (a.y + d.y) / 2);
  const n = P(m.x + (a.y - d.y), m.y - (a.x - d.x));

  // Line MN as coeff.x * X + coeff.y * Y + k = 0.
  const ca = n.y - m.y, cb = m.x - n.x, k = -(ca * m.x + cb * m.y);
  const scale = 2 * (ca * c.x + cb * c.y + k) / (ca * ca + cb * cb);
  const cp = P(c.x - ca * scale, c.y - cb * scale);

  // GeoSDoub.Intersect(line C,Cp; line M,N) by Cramer's rule.
  const r = sub(cp, c), s = sub(n, m);
  const det = r.x * s.y - r.y * s.x;
  if (!det) return null;
  const t = ((m.x - c.x) * s.y - (m.y - c.y) * s.x) / det;
  const p = P(c.x + r.x * t, c.y + r.y * t);
  return { H: h, M: m, N: n, Cp: cp, P: p };
}

const cases = [];
for (const ay of [30, 50, 75, 100, 125, 150, 175, 200, 225, 240, 245, 249.5, 250.5, 255, 270, 285]) {
  for (const bx of [80, 95, 120, 140, 160, 180, 200, 220, 240]) {
    for (const dx of [80, 85, 100, 120, 160, 200, 220, 239, 240, 241, 260, 280, 320, 360, 395, 400]) {
      cases.push({
        A: P(240, ay), B: P(bx, 250), C: P(480 - bx, 250), D: P(dx, 250),
      });
    }
  }
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  const g = C.geometry(s);
  check("the start is the applet's scaled initial picture",
    same(s.A, P(240, 150)) && same(s.B, P(80, 250)) &&
    same(s.C, P(400, 250)) && same(s.D, P(280, 250)));
  check("Show=1 starts with names and hint on, statement off",
    s.options.names === true && s.options.hint === true && s.options.statement === false);
  check("a picture has no win, loss or end", C.result(s) === null && !s.explored);
  check("the start has a valid construction", !!g);
  check("the start is not a parallelogram", !!g && !g.parallelogram);
  check("the start has the page's equal sides and angles",
    !!g && near(g.ab, g.dc, 1e-9) && near(g.angleAtB, g.angleAtCp, 1e-9));
  check("an unknown handle is refused", C.move(s, "Z", P(1, 1)) === s);
  check("A is locked to the altitude through the midpoint of BC",
    same(C.clampToLine(P(300, 90), "A"), P(240, 90)));
  check("B, C and D are locked to the base segment",
    [["B", P(20, 10)], ["C", P(900, 10)], ["D", P(-9, 10)]].every(([n, q]) =>
      C.clampToLine(q, n).y === 250 &&
      C.clampToLine(q, n).x >= 80 && C.clampToLine(q, n).x <= 400));
}

/* -------------------------------------------------- 2. the handle behaviour */

{
  const s = C.start({});
  const movedB = C.move(s, "B", P(100, 250));
  check("dragging B mirrors C in the altitude (applet UpgradePoints)",
    same(movedB.B, P(100, 250)) && same(movedB.C, P(380, 250)) &&
    same(movedB.A, s.A) && same(movedB.D, s.D));
  const movedC = C.move(s, "C", P(300, 250));
  check("dragging C mirrors B in the altitude",
    same(movedC.C, P(300, 250)) && same(movedC.B, P(180, 250)));
  const movedA = C.move(s, "A", P(999, 120));
  check("dragging A slides along the altitude, keeping AB = AC",
    same(movedA.A, P(240, 120)) &&
    near(dist(movedA.A, movedA.B), dist(movedA.A, movedA.C), 1e-9));
  const movedD = C.move(s, "D", P(240, 10));
  check("dragging D stays on the base", same(movedD.D, P(240, 250)));
  check("a move marks the picture explored", movedB.explored && movedC.explored &&
    movedA.explored && movedD.explored);
  check("options change without moving any point",
    same(C.setOption(s, "hint", false).B, s.B) &&
    C.setOption(s, "hint", false).options.hint === false &&
    C.setOption(s, "nonesuch", true) === s);
  check("reset restores the start but keeps the explored flag",
    same(C.reset(movedB).D, s.D) && C.reset(movedB).explored &&
    C.reset(movedB).options.hint === s.options.hint);

  // The applet's Compute() suppresses drawing inside three 1px guards.
  check("a D too close to C gives no drawing",
    C.compute(P(240, 150), P(80, 250), P(400, 250), P(399.5, 250)) === null);
  check("a B too close to C gives no drawing",
    C.compute(P(240, 150), P(399.5, 250), P(400, 250), P(280, 250)) === null);
  check("an A too close to the base gives no drawing",
    C.compute(P(240, 250.5), P(80, 250), P(400, 250), P(280, 250)) === null);
}

/* ------------------------- 3. the core against a second bytecode transcription */

{
  let compared = 0;
  let maxErr = 0;
  let live = 0;
  for (const { A, B, C: Cc, D } of cases) {
    const g = C.compute(A, B, Cc, D);
    const j = appletCompute(A, B, Cc, D);
    check(`the guard agrees at A.y=${A.y}, B.x=${B.x}, D.x=${D.x}`, !g === !j);
    if (!g || !j) continue;
    live++;
    for (const key of ["H", "M", "N", "P", "Cp"]) {
      const err = Math.max(Math.abs(g[key].x - j[key].x), Math.abs(g[key].y - j[key].y));
      maxErr = Math.max(maxErr, err);
    }
    compared++;
  }
  check(`all ${compared} live positions match the applet's construction`, compared === live);
  check(`the two transcriptions agree to ${maxErr.toExponential(2)}`, maxErr < 1e-6);
  check("the grid covers enough real constructions", live > 1200, `live = ${live}`);
}

/* ---------------------------------------- 4. every claim on the page, exhaustively */

{
  let sides = 0, angles = 0, parity = 0, continuum = 0, converse = 0, typo = 0;
  for (const { A, B, C: Cc, D } of cases) {
    if (A.y >= 249 || D.x <= B.x + 1 || D.x >= Cc.x - 1) continue;
    const g = C.compute(A, B, Cc, D);
    if (!g) continue;

    // "ABDC' has two opposite sides the same length..."
    if (near(g.ab, g.dc, 1e-8) && near(g.ab, dist(A, B), 1e-8)) sides++;

    // "...and two opposite angles equal" — at B and at C'.
    if (near(g.angleAtB, g.angleAtCp, 1e-8)) angles++;

    // "not a parallelogram if D isn't the midpoint of [BC]" — exactly iff.
    if (g.parallelogram === near(D.x, C.AXIS_X, 1e-9)) parity++;

    // The literal page wording is about AB; D is on BC and cannot be there.
    const midAB = C.midpoint(A, B);
    if (!near(midAB.y, 250, 1e-9)) typo++;

    // "as D glides over BC, neither AB nor ABC change": check every glide
    // from the same A and B, with D at the midpoint as the reference.
    const ref = C.compute(A, B, Cc, P(C.AXIS_X, 250));
    if (ref && near(g.ab, ref.ab, 1e-8) && near(g.angleAtB, ref.angleAtB, 1e-8)) continuum++;

    // "This construction gives all such quadrilaterals": in this family the
    // converse holds — the circle centred at A through B meets BD again at C,
    // and reflecting that C back in MN returns C'.
    const radius = dist(A, B);
    const rise = 250 - A.y;
    const reach = Math.sqrt(Math.max(0, radius * radius - rise * rise));
    if (near(A.x - reach, B.x, 1e-8) && near(A.x + reach, Cc.x, 1e-8) &&
        same(C.reflect(Cc, g.M, g.N), g.Cp, 1e-8)) converse++;
  }
  check(`AB = DC' in all ${sides} non-degenerate configurations`, sides > 500);
  check(`the opposite angles match in all ${angles} configurations`, angles === sides);
  check(`parallelogram exactly at the midpoint of BC in all ${parity} cases`, parity === sides);
  check(`the page's literal "midpoint of AB" is impossible in all ${typo} cases`, typo === sides);
  check(`AB and the angle stay fixed as D glides in all ${continuum} cases`, continuum === sides);
  check(`the converse reconstruction works in all ${converse} cases`, converse === sides);

  // The continuum is real: distinct D values give distinct C' points.
  const glide = [100, 160, 240, 300, 360].map((x) =>
    C.compute(P(240, 150), P(80, 250), P(400, 250), P(x, 250)).Cp);
  check("five positions of D give five different reflected points",
    glide.every((p, i) => glide.every((q, j) => i === j || !same(p, q))));
  check("the midpoint D makes both pairs of opposite sides parallel",
    C.compute(P(240, 150), P(80, 250), P(400, 250), P(240, 250)).parallelogram);
  check("a D off the midpoint makes the shape non-parallel",
    !C.compute(P(240, 150), P(80, 250), P(400, 250), P(280, 250)).parallelogram);
  check("the status explains both the equality and the non-parallelogram",
    /not a parallelogram/.test(C.describe(C.start({}))) &&
    /midpoint of BC/.test(C.describe(C.start({}))));
  check("the status names the parallelogram when D reaches the midpoint",
    /is a parallelogram/.test(C.describe(C.move(C.start({}), "D", P(240, 250)))));
  check("the status explains a suppressed drawing",
    /Move A off the base/.test(C.describe(C.move(C.start({}), "A", P(240, 250)))));
}

done("non-parallelogram");
