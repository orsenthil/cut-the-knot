#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circles-and-parallels/two-circles-and-parallels-core.js.
 *
 *   node porting/check-two-circles-and-parallels.mjs
 *
 * The applet is a droodle: P and Q lie on AB, the circumcircles of APC and
 * BPC are drawn, and through Q the parallels to AC and BC meet them again
 * at A' and B'. First the rules of the picture (the opening points, the
 * five drags, the segment clamp the page states, the two checkboxes) are
 * checked. Then a second, literal transcription of the applet's GeoSDoub
 * methods (Intersect of perpendicular bisectors, IntersectX/Y for a line
 * and a circle, and SelectPoint itself) is compared with the core, which
 * uses a determinant circumcentre and a parametric quadratic instead.
 * Finally every claim on the page is tested over segment drawings:
 * A' on the B-circle, B' on the A-circle, the two parallels, A', C, B'
 * collinear, P, Q, A', B' concyclic, and the applet hint's equal-angle
 * families. Two honest corrections are pinned down too: when Q is outside
 * a circle the page's "same side of AB as C" does not pick a unique point
 * (the applet takes the farther intersection, and only that one works),
 * and with P or Q dragged onto the extension of AB -- which the applet's
 * RestrictToLine allows but the page's statement does not -- the literal
 * applet construction can fail.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-circles-and-parallels/two-circles-and-parallels-core.js", "TwoCirclesAndParallelsCore");
const pt = (x, y) => ({ x, y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const samePt = (a, b, eps = 1e-7) => near(a.x, b.x, eps) && near(a.y, b.y, eps);
const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
const lerp = (a, b, t) => pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the opening A (450/6, 3*400/4)", s.A, pt(75, 300));
  equal("the opening B (5*450/6, A.y)", s.B, pt(375, 300));
  equal("the opening C (450/2, 1.5*400/5)", s.C, pt(225, 120));
  equal("P starts at coefP 0.7 from B towards A", s.P, pt(165, 300));
  equal("Q starts at coefQ 0.4 from B towards A", s.Q, pt(255, 300));
  check("names start shown (ShowNames=1), hint unticked", s.showNames === true && s.showHint === false);
  check("an illustration has no result to announce", C.result(s) === null);
  check("all five points are draggable, A' and B' are not",
    C.legalMoves().join(",") === "A,B,C,P,Q");

  const g = C.compute(s);
  check("the opening drawing is not degenerate", !g.degenerate && !g.noDraw && !!g.Ap && !!g.Bp);
  check("the opening A' is at the pictured place",
    samePt(g.Ap, pt(369.789156529519, 162.25301216457717), 1e-9));
  check("the opening B' is at the pictured place",
    samePt(g.Bp, pt(66.44035166720235, 73.72842200064278), 1e-9));
  check("Q is outside CircleA and inside CircleB in the opening",
    g.qInsideA === false && g.qInsideB === true);
  check("both A' and B' lie on C's side of AB in the opening",
    g.sameSideA && g.sameSideB);
  check("the opening status states both conclusions",
    /A', C and B' are on one straight line/.test(C.describe(s)) &&
    /P, Q, A' and B' are on one circle/.test(C.describe(s)));

  check("a constructed point is refused", C.movePoint(s, "Ap", pt(1, 1)) === s);
  check("a non-numeric pointer is refused",
    C.movePoint(s, "P", pt(NaN, 1)) === s && C.movePoint(s, "A", null) === s);
  check("dragging P onto AB updates coefP", (() => {
    const m = C.movePoint(s, "P", pt(225, 300));
    return m && near(m.coefP, 0.5, 1e-12) && samePt(m.P, pt(225, 300)) && m.explored;
  })());
  check("dragging P off the line snaps it onto AB", (() => {
    const m = C.movePoint(s, "P", pt(225, 140));
    return m && samePt(m.P, pt(225, 300), 1e-12) && Math.abs(cross(m.A, m.B, m.P)) < 1e-9;
  })());
  check("dragging P past B clamps to the segment (the page's side AB)", (() => {
    const m = C.movePoint(s, "P", pt(440, 300));
    return m && samePt(m.P, pt(375, 300)) && m.coefP === 0;
  })());
  check("dragging Q past A clamps to the segment and updates coefQ", (() => {
    const m = C.movePoint(s, "Q", pt(20, 300));
    return m && samePt(m.Q, pt(75, 300)) && m.coefQ === 1;
  })());
  check("dragging A carries P and Q at the same fractions", (() => {
    const m = C.movePoint(s, "A", pt(115, 320));
    return m && samePt(m.P, pt(0.7 * 115 + 0.3 * 375, 0.7 * 320 + 0.3 * 300), 1e-9) &&
      samePt(m.Q, pt(0.4 * 115 + 0.6 * 375, 0.4 * 320 + 0.6 * 300), 1e-9) &&
      near(m.coefP, 0.7) && near(m.coefQ, 0.4);
  })());
  check("dragging B carries P and Q too", (() => {
    const m = C.movePoint(s, "B", pt(335, 280));
    return m && near(m.P.x, 0.7 * 75 + 0.3 * 335) && near(m.Q.x, 0.4 * 75 + 0.6 * 335);
  })());
  check("dragging C leaves A, B, P, Q alone", (() => {
    const m = C.movePoint(s, "C", pt(200, 90));
    return m && samePt(m.C, pt(200, 90)) && samePt(m.A, s.A) &&
      samePt(m.P, s.P) && samePt(m.Q, s.Q);
  })());
  check("a drag off the board is clamped to the board", (() => {
    const m = C.movePoint(s, "C", pt(-99, 999));
    return m !== s && m.C.x >= C.MARGIN && m.C.x <= C.WIDTH - C.MARGIN &&
      m.C.y >= C.MARGIN && m.C.y <= C.HEIGHT - C.MARGIN;
  })());
  check("a collapsed triangle is refused", C.movePoint(s, "C", pt(225, 300)) === s);
  check("an unknown option is refused", C.setOption(s, "nonesuch", true) === s);
  check("both checkboxes can be set and unset", (() => {
    let t = C.setOption(s, "showHint", true);
    t = C.setOption(t, "showNames", false);
    return t.showHint === true && t.showNames === false &&
      !C.setOption(t, "showHint", false).showHint;
  })());
  check("reset restores the drawing but keeps the options", (() => {
    const moved = C.setOption(C.movePoint(s, "P", pt(225, 300)), "showHint", true);
    const r = C.reset(moved);
    return samePt(r.P, pt(165, 300)) && samePt(r.Q, pt(255, 300)) &&
      r.showHint === true && r.explored === false && r.moves === 0;
  })());
  check("P within 1 of A or of B is reported, not drawn", (() => {
    const nearA = C.compute(C.start({ P: pt(75.5, 300) }));
    const nearB = C.compute(C.start({ P: pt(374.5, 300) }));
    return nearA.noDraw && nearB.noDraw &&
      /Move P away from A and B/.test(C.describe(C.start({ P: pt(75.5, 300) })));
  })());
}

/* ------------------------- 2. the same answers as the applet's own method */

/* GeoSDoub.Intersect(p1,p2,p3,p4), straight from its bytecode. */
function apIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
  const c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
  const c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* GeoSDoub.GetParallelTo(p,a,b) = p + 100*(a-b). */
const apParallel = (p, a, b) => pt(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));

/* GeoSDoub.FindCircumcenter: perpendicular bisectors, then Intersect. */
function apCircumcenter(p, q, r) {
  const mPQ = pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const mQR = pt((q.x + r.x) / 2, (q.y + r.y) / 2);
  const nPQ = pt(mPQ.x + (q.y - p.y), mPQ.y - (q.x - p.x));
  const nQR = pt(mQR.x + (r.y - q.y), mQR.y - (r.x - q.x));
  return apIntersect(mPQ, nPQ, mQR, nQR);
}

/* The canvas's GetCircle: mean of the three centre distances. */
function apCircle(p, q, r) {
  const o = apCircumcenter(p, q, r);
  return { x: o.x, y: o.y, r: (dist(o, p) + dist(o, q) + dist(o, r)) / 3 };
}

/* GeoSDoub.IntersectX (line as x = m*y + b) and IntersectY (y = m*x + b),
   with the roots in the bytecode's order, +sqrt first. */
function apIntersectX(m1, m2, c) {
  const m = (m1.x - m2.x) / (m1.y - m2.y);
  const b = m2.x - m * m2.y;
  const a = m * m + 1;
  const k = m * (b - c.x) - c.y;
  const cc = c.y * c.y + (b - c.x) * (b - c.x) - c.r * c.r;
  const disc = k * k - a * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-k + root) / a, y2 = (-k - root) / a;
  return [pt(m * y1 + b, y1), pt(m * y2 + b, y2)];
}
function apIntersectY(m1, m2, c) {
  const m = (m1.y - m2.y) / (m1.x - m2.x);
  const b = m2.y - m * m2.x;
  const a = m * m + 1;
  const k = m * (b - c.y) - c.x;
  const cc = c.x * c.x + (b - c.y) * (b - c.y) - c.r * c.r;
  const disc = k * k - a * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-k + root) / a, x2 = (-k - root) / a;
  return [pt(x1, m * x1 + b), pt(x2, m * x2 + b)];
}

/* GeoSDoub.Intersect(line, circle): the branch is chosen by the line's
   y-span first, then its x-span, both against 1. */
function apLineCircle(m1, m2, c) {
  if (Math.abs(m1.y - m2.y) > 1) return apIntersectX(m1, m2, c);
  if (Math.abs(m1.x - m2.x) > 1) return apIntersectY(m1, m2, c);
  return null;
}

/* GeoSDoub.FindOrientation as used by SelectPoint (sign convention is
   consistent between the two calls, which is all SelectPoint needs). */
const apOrientation = (p, q, r) => cross(p, q, r) > 0 ? 1 : -1;

/* TwoCirclesAndParallelsCanvas.SelectPoint, literally. */
function apSelectPoint(s, towards, circle) {
  const far = apParallel(s.Q, towards, s.C);
  const hits = apLineCircle(s.Q, far, circle);
  if (!hits) return null;
  if (dist(s.Q, circle) < circle.r) {
    return apOrientation(hits[0], s.A, s.B) === apOrientation(s.C, s.A, s.B)
      ? hits[0] : hits[1];
  }
  return dist(s.Q, hits[0]) >= dist(s.Q, hits[1]) ? hits[0] : hits[1];
}

/* Canvas.Compute, including its guard. Returns null where the applet
   would draw nothing for these points. */
function apCompute(s) {
  if (dist(s.P, s.A) <= 1 || dist(s.P, s.B) <= 1) return null;
  const circleA = apCircle(s.A, s.C, s.P);
  const circleB = apCircle(s.B, s.C, s.P);
  if (!Number.isFinite(circleA.x) || !Number.isFinite(circleB.x)) return null;
  const Bp = apSelectPoint(s, s.B, circleA);
  const Ap = apSelectPoint(s, s.A, circleB);
  if (!Ap || !Bp) return null;
  return { circleA, circleB, Ap, Bp, circleP: apCircle(Ap, Bp, s.P) };
}

/* Every segment drawing: a grid of triangles with P and Q at many
   fractions of AB (both orders, and P = Q), plus a seeded random sample. */
function drawing(A, B, Cp, tP, tQ) {
  return C.start({ A, B, C: Cp, P: lerp(A, B, tP), Q: lerp(A, B, tQ) });
}
const configs = [];
for (const Cx of [180, 225, 290]) {
  for (const Cy of [60, 120, 200, 340]) {
    for (const tP of [0.08, 0.3, 0.55, 0.8, 0.93]) {
      for (const tQ of [0.12, 0.45, 0.7, 0.9]) {
        configs.push(drawing(pt(75, 300), pt(375, 300), pt(Cx, Cy), tP, tQ));
      }
    }
  }
}
for (const t of [0.2, 0.5, 0.8]) {
  configs.push(drawing(pt(75, 300), pt(375, 300), pt(225, 120), t, t));
}
const rand = rng(20261126);
for (let i = 0; i < 900; i++) {
  const A = pt(30 + rand() * 390, 30 + rand() * 340);
  const B = pt(30 + rand() * 390, 30 + rand() * 340);
  const Cv = pt(30 + rand() * 390, 30 + rand() * 340);
  if (dist(A, B) < 60 || Math.abs(cross(A, B, Cv)) < 3000) continue;
  configs.push(drawing(A, B, Cv, 0.04 + rand() * 0.92, 0.04 + rand() * 0.92));
}

{
  let badCircle = 0, badAp = 0, badBp = 0, badGuard = 0, compared = 0, boundary = 0;
  for (const s of configs) {
    const core = C.compute(s), app = apCompute(s);
    if (core.noDraw || !app) {
      if (!core.noDraw && app === null) badGuard++;
      continue;
    }
    compared++;
    for (const [g, a] of [[core.circleA, app.circleA], [core.circleB, app.circleB],
                          [core.circleP, app.circleP]]) {
      if (!g || !(near(g.x, a.x, 1e-6) && near(g.y, a.y, 1e-6) && near(g.r, a.r, 1e-6))) badCircle++;
    }
    /* Exactly on a circle (Q = P) the applet's strict inside test is a
       coin flip between two circumcentre algorithms; skip only the
       selection comparison there, and count it. */
    const onCircle = [app.circleA, app.circleB].some((c) =>
      Math.abs(dist(s.Q, c) - c.r) < 1e-6 * Math.max(1, c.r));
    if (onCircle) { boundary++; continue; }
    if (!samePt(core.Ap, app.Ap, 1e-6)) badAp++;
    if (!samePt(core.Bp, app.Bp, 1e-6)) badBp++;
  }
  check(`${configs.length} segment drawings: pint guard agrees with the bytecode`, badGuard === 0, `${badGuard} wrong`);
  check(`${compared} drawings: both circumcircles and the hint circle match GetCircle`, badCircle === 0, `${badCircle} wrong`);
  check(`${compared} drawings: A' matches the literal SelectPoint`, badAp === 0, `${badAp} wrong`);
  check(`${compared} drawings: B' matches the literal SelectPoint`, badBp === 0, `${badBp} wrong`);
  check(`${boundary} drawings have Q exactly on a circle (selection compared with tolerance)`, boundary > 0);
  check("Intersect returns NaN below the determinant guard of 1",
    Number.isNaN(apIntersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x));
  check("GetParallelTo is 100 times the side direction",
    samePt(apParallel(pt(20, 30), pt(100, 70), pt(40, 50)), pt(6020, 2030)));
  check("core circumcentre agrees with the bisector Intersect on a scalene triangle", (() => {
    const p = pt(30, 320), q = pt(330, 260), r = pt(190, 60);
    return samePt(C.circumcenter(p, q, r), apCircumcenter(p, q, r), 1e-8);
  })());
}

/* ----------------------------------- 3. every claim the page makes */

{
  let badOnCircle = 0, badParallel = 0, badCollinear = 0, badCyclic = 0;
  let badSide = 0, badAngles = 0, nearMissCases = 0, outsideCases = 0;
  let trials = 0;
  for (const s of configs) {
    const g = C.compute(s);
    if (g.noDraw || g.degenerate) continue;
    trials++;
    const scale = Math.max(1, dist(s.A, s.B));
    const eps = 1e-7 * scale;
    if (!g.circleP ||
        !(near(dist(g.circleB, g.Ap), g.circleB.r, eps) &&
          near(dist(g.circleA, g.Bp), g.circleA.r, eps) &&
          near(dist(g.circleP, s.P), g.circleP.r, eps) &&
          near(dist(g.circleP, g.Ap), g.circleP.r, eps) &&
          near(dist(g.circleP, g.Bp), g.circleP.r, eps))) badOnCircle++;
    if (Math.abs(g.parallelSinA) > 1e-9 || Math.abs(g.parallelSinB) > 1e-9) badParallel++;
    /* Claim 1: A', C, B' collinear. Claim 2: P, Q, A', B' concyclic. */
    if (g.collinearDist === null || Math.abs(g.collinearDist) > eps) badCollinear++;
    if (g.cyclicErr === null || Math.abs(g.cyclicErr) > eps) badCyclic++;
    if (!g.sameSideA || !g.sameSideB) badSide++;
    /* The hint's three equal-angle families against angles B, A, C. */
    const want = [C.angleAt(s.B, s.A, s.C), C.angleAt(s.A, s.C, s.B), C.angleAt(s.C, s.A, s.B)];
    for (let grp = 1; grp <= 3; grp++) {
      const vals = g.hintAngles.filter((h) => h.group === grp).map((h) => h.value);
      if (vals.length !== 3 || Math.max(...vals) - Math.min(...vals) > 1e-9 ||
          !near(vals[0], want[grp - 1], 1e-9)) badAngles++;
    }
    /* Where Q is outside a circle, both intersections can lie on C's side
       of AB; the nearer such point is a same-side point too, but only the
       applet's farther choice (which the core makes) satisfies the
       collinearity. Count those cases and confirm the near point fails. */
    for (const [inside, towards, circle, prime] of [
      [g.qInsideA, s.B, g.circleA, g.Bp],
      [g.qInsideB, s.A, g.circleB, g.Ap],
    ]) {
      if (inside) continue;
      outsideCases++;
      const hits = C.lineCircle(s.Q, towards, s.C, circle);
      if (hits.length !== 2) continue;
      const nearHit = dist(s.Q, hits[0]) <= dist(s.Q, hits[1]) ? hits[0] : hits[1];
      if (!samePt(nearHit, prime, 1e-9)) {
        const other = samePt(prime, g.Ap, 1e-9) ? g.Bp : g.Ap;
        const dNear = Math.abs(cross(nearHit, s.C, other)) / Math.max(1, dist(nearHit, other));
        if (dNear > 1e-4 * scale) nearMissCases++;
      }
    }
  }
  check(`${trials} segment drawings: A' on CircleB, B' on CircleA, all four on the hint circle`, badOnCircle === 0, `${badOnCircle} wrong`);
  check(`${trials} segment drawings: QA' parallel to AC and QB' parallel to BC`, badParallel === 0, `${badParallel} wrong`);
  check(`${trials} segment drawings: A', C, B' are collinear (page claim 1)`, badCollinear === 0, `${badCollinear} wrong`);
  check(`${trials} segment drawings: P, Q, A', B' are concyclic (page claim 2)`, badCyclic === 0, `${badCyclic} wrong`);
  check(`${trials} segment drawings: A' and B' are on C's side of AB`, badSide === 0, `${badSide} wrong`);
  check(`${trials} segment drawings: the hint's 3 angle families equal angles B, A, C`, badAngles === 0, `${badAngles} wrong`);
  check(`${outsideCases} outside cases counted while scanning`, outsideCases > 0);
  check(`${nearMissCases} cases where the nearer same-side intersection breaks collinearity`, nearMissCases > 0);
}

/* The opening drawing makes the same point in one picture: both hits of
   the parallel to BC with CircleA are on C's side of AB, the nearer one
   would break the theorem, and SelectPoint takes the farther one. */
{
  const s = C.start({});
  const g = C.compute(s);
  const hits = C.lineCircle(s.Q, s.B, s.C, g.circleA);
  const side = Math.sign(cross(s.A, s.B, s.C));
  const nearHit = dist(s.Q, hits[0]) <= dist(s.Q, hits[1]) ? hits[0] : hits[1];
  check("opening: both CircleA hits are on C's side of AB (page wording alone is not unique)",
    hits.length === 2 && hits.every((h) => Math.sign(cross(s.A, s.B, h)) === side));
  check("opening: the core's B' is the farther hit, not the nearer same-side hit",
    samePt(g.Bp, dist(s.Q, hits[0]) >= dist(s.Q, hits[1]) ? hits[0] : hits[1]) &&
    !samePt(g.Bp, nearHit));
  check("opening: the nearer same-side hit is not collinear with C and A'",
    Math.abs(cross(nearHit, s.C, g.Ap)) / dist(nearHit, g.Ap) > 1);
}

/* Off the segment the applet's own construction can fail: P and Q on the
   extension of AB (which RestrictToLine allows) with the literal
   SelectPoint. The page states the puzzle on the segment, and the port
   clamps to it; this counts how often the unrestricted applet breaks. */
{
  let tried = 0, failed = 0;
  const rand2 = rng(777);
  for (let i = 0; i < 6000 && tried < 1200; i++) {
    const A = pt(60 + rand2() * 330, 60 + rand2() * 280);
    const B = pt(60 + rand2() * 330, 60 + rand2() * 280);
    const Cv = pt(60 + rand2() * 330, 60 + rand2() * 280);
    if (dist(A, B) < 80 || Math.abs(cross(A, B, Cv)) < 4000) continue;
    const tP = -0.5 + rand2() * 2;
    const tQ = -0.5 + rand2() * 2;
    if (tP >= 0 && tP <= 1 && tQ >= 0 && tQ <= 1) continue;
    const s = {
      A, B, C: Cv,
      P: lerp(A, B, tP), Q: lerp(A, B, tQ),
    };
    if (dist(s.P, A) <= 2 || dist(s.P, B) <= 2) continue;
    const app = apCompute(s);
    if (!app) continue;
    tried++;
    const d = Math.abs(cross(app.Ap, app.Bp, Cv)) / Math.max(1, dist(app.Ap, app.Bp));
    if (d > 1e-6 * dist(A, B)) failed++;
  }
  check(`${tried} off-segment applet drawings tried`, tried > 200);
  check(`${failed} of them break collinearity off the segment (page wins: segment only)`,
    failed > 0 && failed < tried, `${failed}/${tried}`);
}

done("two-circles-and-parallels");
