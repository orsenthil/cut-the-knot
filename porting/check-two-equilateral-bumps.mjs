#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-equilateral-bumps/two-equilateral-bumps-core.js.
 *
 *   node porting/check-two-equilateral-bumps.mjs
 *
 * Checked exhaustively over the position of B on AC (t from 0.02 to 0.98,
 * plus the named fifths and the exact midpoint):
 *  - the rules: B slides on AC only, 10 units from each end; the five
 *    display options; reset; a demo has no result;
 *  - the page's claims: the two triangles are equilateral, AY equals XC,
 *    the included angles at B are 120°, AY and XC meet at 60°, the midline
 *    parallels and collinearities have to hold, and all ten named points
 *    lie on the circle through B, K and P;
 *  - claims that need qualifying: the angles ∠LPK and ∠NKP are 120°
 *    when B is on the A side of the midpoint Q and 60° on the C side
 *    (and the points coincide at B = Q); ∠KML is 120° between the two
 *    positions where M meets K or L and 60° outside them; and ∠ANP is
 *    not a right angle —
 *    the right angles are ∠BNU and ∠BPU.  The midpoint of X′Y′ is U,
 *    which does not lie on AD, and CD is parallel to neither XX′ nor YY′.
 * A second, independent transcription (equilateral third vertices from
 * midpoint-plus-height, circumcentres from the determinant formula,
 * U as the plain average of A, C, D, X′ and Y′ from line–circle
 * quadratics) is compared with the core over the whole sweep.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("two-equilateral-bumps/two-equilateral-bumps-core.js", "TwoEquilateralBumpsCore");

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const ptNear = (p, q, tol = 1e-7) => C.dist(p, q) <= tol;
const parallel = (p, q, r, s) => Math.abs(C.cross(C.sub(q, p), C.sub(s, r))) <= 1e-6;
const collinear = (p, q, r) => Math.abs(C.cross(C.sub(q, p), C.sub(r, p))) <= 1e-6;
const onLine = (p, a, b) => {
  const v = C.sub(b, a), n = Math.hypot(v.x, v.y);
  return n ? Math.abs(C.cross(C.sub(p, a), v)) / n : C.dist(p, a);
};

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  check("start B is the original's 0.3·A.x + 0.7·C.x on AC: x = 266",
    near(s.B.x, 266) && near(s.B.y, s.A.y) && near(s.A.y, s.C.y));
  check("start options: names and hint 1 on, the rest off",
    s.options.names === true && s.options.hint1 === true
    && s.options.premises === false && s.options.hint2 === false
    && s.options.hint3 === false);
  check("start is unexplored and a demo has no result",
    s.explored === false && C.result(s) === null);
  check("geometry exists at the start", C.geometry(s) !== null);

  const right = C.move(s, "B", { x: 9999, y: -500 });
  check("dragging B past C stops 10 short of C and stays on AC",
    near(right.B.x, s.C.x - 10) && near(right.B.y, s.A.y) && right.explored === true);
  const left = C.move(s, "B", { x: -9999, y: 9999 });
  check("dragging B past A stops 10 short of A and stays on AC",
    near(left.B.x, s.A.x + 10) && near(left.B.y, s.A.y));
  const wrong = C.move(s, "A", { x: 1, y: 2 });
  check("only B moves: moving A leaves the state alone", wrong.B.x === s.B.x && wrong.A.x === s.A.x);
  const mid = C.move(s, "B", { x: 200, y: 12 });
  check("a drag drops B's height: y is fixed to AC", near(mid.B.y, s.A.y) && near(mid.B.x, 200));

  const off = C.setOption(s, "hint2", true);
  check("options toggle and mark the picture explored",
    off.options.hint2 === true && off.explored === true && s.options.hint2 === false);
  check("an unknown option is ignored", C.setOption(s, "bogus", true) === s);

  const moved = C.move(off, "B", { x: 120, y: 270 });
  const back = C.reset(moved);
  check("reset restores B but keeps the options and the explored flag",
    near(back.B.x, s.B.x) && back.options.hint2 === true && back.explored === true);
}

/* ------------------------------------------- 2. the page's claims, for every t */

const A0 = { x: 0, y: 0 }, C0 = { x: 10, y: 0 };
const genericT = [0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.45, 0.55, 0.6, 0.7, 0.8, 0.9, 0.95, 0.98];
const allT = [...genericT, 0.5];

for (const t of allT) {
  const b = { x: 10 * t, y: 0 };
  const g = C.compute(A0, b, C0);
  const tag = `t=${t}`;
  check(`${tag}: the construction succeeds`, g !== null);
  if (!g) continue;

  check(`${tag}: XAB and YBC are equilateral`,
    near(C.dist(g.A, g.X), C.dist(g.A, b)) && near(C.dist(b, g.X), C.dist(g.A, b))
    && near(C.dist(b, g.Y), C.dist(b, g.C)) && near(C.dist(g.C, g.Y), C.dist(b, g.C)));
  check(`${tag}: AY equals XC (the rotation about B)`,
    near(C.dist(g.A, g.Y), C.dist(g.X, g.C), 1e-6));
  check(`${tag}: the included angles at B are both 120 degrees`,
    near(C.angleDeg(b, g.A, g.Y), 120, 1e-6) && near(C.angleDeg(b, g.X, g.C), 120, 1e-6));
  check(`${tag}: AY and XC meet at 60 degrees (angle AMX)`,
    near(C.angleDeg(g.M, g.A, g.X), 60, 1e-6));
  check(`${tag}: all ten named points lie on the circle through B, K, P`,
    g.ten.every((p) => near(C.dist(p, g.circle.c), g.circle.r, 1e-6)));

  check(`${tag}: the midline parallels hold`,
    parallel(g.L, g.Q, g.A, g.X) && parallel(g.K, g.Q, g.C, g.Y)
    && parallel(g.N, g.L, g.B, g.C) && parallel(g.K, g.P, g.A, g.B)
    && parallel(g.L, g.T, g.X, g.B) && parallel(g.P, g.T, g.C, g.Y)
    && parallel(g.Sp, g.Q, g.X, g.C) && parallel(g.S, g.P, g.A, g.Y)
    && parallel(g.Tp, g.Q, g.A, g.Y) && parallel(g.T, g.N, g.X, g.C));
  check(`${tag}: K, N, S are collinear and L, P, T are collinear`,
    collinear(g.K, g.N, g.S) && collinear(g.L, g.P, g.T));
  check(`${tag}: the premise equalities (halved AY, CX, BX, BY)`,
    near(C.dist(g.A, g.K), C.dist(g.K, g.Y)) && near(C.dist(g.C, g.L), C.dist(g.L, g.X))
    && near(C.dist(b, g.N), C.dist(g.N, g.X)) && near(C.dist(b, g.P), C.dist(g.P, g.Y)));

  check(`${tag}: angles KQL, PVQ, QWN and NBP are 60 degrees`,
    near(C.angleDeg(g.Q, g.K, g.L), 60, 1e-6) && near(C.angleDeg(g.V, g.P, g.Q), 60, 1e-6)
    && near(C.angleDeg(g.W, g.Q, g.N), 60, 1e-6) && near(C.angleDeg(b, g.N, g.P), 60, 1e-6));
  check(`${tag}: trapezoid KNLP has parallel NL and KP and equal legs KN = LP`,
    parallel(g.N, g.L, g.K, g.P) && near(C.dist(g.K, g.N), C.dist(g.L, g.P), 1e-6));

  // D and U do not depend on where B sits: ACD is the equilateral triangle
  // on AC, and U is its centre, the same point for every t.
  check(`${tag}: ACD is equilateral and U is its centre (fixed for every t)`,
    near(C.dist(g.A, g.D), 10, 1e-6) && near(C.dist(g.C, g.D), 10, 1e-6)
    && ptNear(g.U, { x: 5, y: -5 / Math.sqrt(3) }, 1e-6)
    && near(C.dist(g.U, g.A), C.dist(g.U, g.D), 1e-6));
  check(`${tag}: A, N, U are collinear, C, P, U are collinear, `
      + "and angles BNU and BPU are right angles (BU a diameter)",
    collinear(g.A, g.N, g.U) && collinear(g.C, g.P, g.U)
    && near(C.angleDeg(g.N, b, g.U), 90, 1e-6) && near(C.angleDeg(g.P, b, g.U), 90, 1e-6)
    && near(C.dist(C.midpoint(b, g.U), g.N), C.dist(b, g.U) / 2, 1e-6));

  check(`${tag}: M lies on both circumcircles, of ABX and of BCY`,
    near(C.dist(g.M, g.circleABX.c), g.circleABX.r, 1e-6)
    && near(C.dist(g.M, g.circleBCY.c), g.circleBCY.r, 1e-6));
  check(`${tag}: X′ is on the perpendicular at A and on circle ABX; Y′ likewise at C`,
    near(g.Xp.x, g.A.x, 1e-6) && near(C.dist(g.Xp, g.circleABX.c), g.circleABX.r, 1e-6)
    && near(g.Yp.x, g.C.x, 1e-6) && near(C.dist(g.Yp, g.circleBCY.c), g.circleBCY.r, 1e-6));
  check(`${tag}: X′, M, Y′ are collinear and U is the midpoint of X′Y′`,
    collinear(g.Xp, g.M, g.Yp) && ptNear(C.midpoint(g.Xp, g.Yp), g.U, 1e-6));

  // KML is 120 degrees for B between the two positions where M meets K
  // or L (t = (3-sqrt(5))/2 and t = (sqrt(5)-1)/2), and 60 degrees outside
  // that stretch -- not merely on one side of Q.
  const lo = (3 - Math.sqrt(5)) / 2, hi = (Math.sqrt(5) - 1) / 2;
  const inside = t > lo && t < hi;
  check(`${tag}: angle KML is ${inside ? 120 : 60} degrees`,
    near(C.angleDeg(g.M, g.K, g.L), inside ? 120 : 60, 1e-6));
  if (t < 0.5) {
    check(`${tag}: (B left of Q) angles LPK and NKP are 120 degrees, `
        + "the supplement of 60",
      near(C.angleDeg(g.P, g.L, g.K), 120, 1e-6) && near(C.angleDeg(g.K, g.N, g.P), 120, 1e-6));
  } else if (t > 0.5) {
    check(`${tag}: (B right of Q) angles LPK and NKP are 60 degrees`,
      near(C.angleDeg(g.P, g.L, g.K), 60, 1e-6) && near(C.angleDeg(g.K, g.N, g.P), 60, 1e-6));
  } else {
    check("t=0.5: B = Q and M = U", ptNear(b, g.Q) && ptNear(g.M, g.U));
    check("t=0.5: the ten named points are six distinct points (K=N, L=P)",
      ptNear(g.K, g.N) && ptNear(g.L, g.P)
      && new Set(g.ten.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`)).size === 6);
  }
  if (t !== 0.5) {
    const keys = new Set(g.ten.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`));
    check(`${tag}: the ten named points are ten distinct points`, keys.size === 10);
  }
}

/* Claims that do not survive: asserted honestly, as the correct statements. */
{
  const g3 = C.compute(A0, { x: 3, y: 0 }, C0);
  check("angle ANP is not a right angle (about 175 degrees at t=0.3)",
    Math.abs(C.angleDeg(g3.N, g3.A, g3.P) - 90) > 10,
    `got ${C.angleDeg(g3.N, g3.A, g3.P)}`);
  check("U, the midpoint of X′Y′, does not lie on AD",
    onLine(g3.U, g3.A, g3.D) > 1);
  check("CD is parallel to neither XX′ nor YY′",
    !parallel(g3.C, g3.D, g3.X, g3.Xp) && !parallel(g3.C, g3.D, g3.Y, g3.Yp));
  // At the two golden positions M falls exactly on K or on L, so the
  // angle KML is not defined there at all.
  const lo = (3 - Math.sqrt(5)) / 2, hi = (Math.sqrt(5) - 1) / 2;
  const glo = C.compute(A0, { x: 10 * lo, y: 0 }, C0);
  const ghi = C.compute(A0, { x: 10 * hi, y: 0 }, C0);
  check("at t=(3-sqrt(5))/2, M coincides with K", ptNear(glo.M, glo.K, 1e-6));
  check("at t=(sqrt(5)-1)/2, M coincides with L", ptNear(ghi.M, ghi.L, 1e-6));
}

/* ----------------------------- 3. a second, independent transcription */

function det2(u, v) { return u.x * v.y - u.y * v.x; }
function intersect2(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  const den = det2(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = det2({ x: c.x - a.x, y: c.y - a.y }, s) / den;
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}
function circum2(a, b, c) {
  // Circumcentre from the determinant formula; radius to the first point.
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
  const o = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  return { c: o, r: Math.hypot(o.x - a.x, o.y - a.y) };
}
function thirdVertex(p, q) {
  // Equilateral third vertex on the side of pq away from screen-down:
  // midpoint plus (sqrt(3)/2) times the vector pq turned a right angle up.
  const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
  const dx = q.x - p.x, dy = q.y - p.y;
  const h = Math.sqrt(3) / 2;
  return { x: mx + h * dy, y: my - h * dx };
}
function secondOnPerp(p, q, circ) {
  // Other meeting of the line through p perpendicular to pq with circ:
  // direction perpendicular to q-p, solve the quadratic, take t != 0
  // (p itself is a meeting, since p is on the circle in our uses).
  const dir = { x: -(q.y - p.y), y: q.x - p.x };
  const fx = p.x - circ.c.x, fy = p.y - circ.c.y;
  const Aq = dir.x * dir.x + dir.y * dir.y;
  const Bq = 2 * (fx * dir.x + fy * dir.y);
  const t = -Bq / Aq;
  return { x: p.x + dir.x * t, y: p.y + dir.y * t };
}
function compute2(a, b, c) {
  const X = thirdVertex(a, b);
  const Y = thirdVertex(b, c);
  const K = C.midpoint(a, Y), L = C.midpoint(c, X);
  const M = intersect2(a, Y, c, X);
  const N = C.midpoint(b, X), P = C.midpoint(b, Y);
  const Q = C.midpoint(a, c), S = C.midpoint(a, b), T = C.midpoint(b, c);
  const circle = circum2(b, K, P);
  const circleABX = circum2(a, b, X);
  const circleBCY = circum2(b, c, Y);
  const D = intersect2(a, X, c, Y);
  if (!M || !circle || !circleABX || !circleBCY || !D) return null;
  const U = { x: (a.x + c.x + D.x) / 3, y: (a.y + c.y + D.y) / 3 }; // centroid average
  const Sp = C.midpoint(a, X), Tp = C.midpoint(c, Y);
  const V = intersect2(Sp, Q, S, P);
  const W = intersect2(Tp, Q, T, N);
  const Xp = secondOnPerp(a, c, circleABX);
  const Yp = secondOnPerp(c, a, circleBCY);
  if (!U || !V || !W || !Xp || !Yp) return null;
  return {
    X, Y, K, L, M, N, P, Q, S, T, U, V, W, Sp, Tp, D, Xp, Yp,
    circle, circleABX, circleBCY,
  };
}

{
  // A differently scaled, non-unit segment too, so coincidences of scale
  // in the 0..10 tests cannot hide a wrong formula.
  const cases = [];
  for (const t of allT) cases.push([A0, { x: 10 * t, y: 0 }, C0]);
  cases.push([{ x: 70, y: 270 }, { x: 70 + 280 * 0.31, y: 270 }, { x: 350, y: 270 }]);
  cases.push([{ x: -40, y: 15 }, { x: 22, y: 15 }, { x: 130, y: 15 }]);
  for (const [a, b, c] of cases) {
    const g1 = C.compute(a, b, c);
    const g2 = compute2(a, b, c);
    const tag = `B at ${b.x} on [${a.x},${c.x}]`;
    check(`${tag}: both constructions succeed`, g1 !== null && g2 !== null);
    if (!g1 || !g2) continue;
    const names = ["X", "Y", "K", "L", "M", "N", "P", "Q", "S", "T",
      "U", "V", "W", "Sp", "Tp", "D", "Xp", "Yp"];
    const bad = names.filter((k) => !ptNear(g1[k], g2[k], 1e-6));
    check(`${tag}: every point agrees with the second transcription`,
      bad.length === 0, bad.join(","));
    check(`${tag}: all three circles agree with the second transcription`,
      ptNear(g1.circle.c, g2.circle.c, 1e-6) && near(g1.circle.r, g2.circle.r, 1e-6)
      && ptNear(g1.circleABX.c, g2.circleABX.c, 1e-6) && near(g1.circleABX.r, g2.circleABX.r, 1e-6)
      && ptNear(g1.circleBCY.c, g2.circleBCY.c, 1e-6) && near(g1.circleBCY.r, g2.circleBCY.r, 1e-6));
  }
}

done("two-equilateral-bumps");
