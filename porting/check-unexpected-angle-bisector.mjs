#!/usr/bin/env node
"use strict";

/*
 * Logic test for unexpected-angle-bisector/unexpected-angle-bisector-core.js.
 *
 *   node porting/check-unexpected-angle-bisector.mjs
 *
 * Checked: the starting diagram; the circle construction against a second,
 * literal transcription of the applet's GetCircle (perpendicular bisector
 * of T and the draggable point, cut by the vertical through T) over a grid
 * of positions; A, B, P, Q and the big/small assignment against a second
 * transcription of Compute; and every claim on the page over a sweep of
 * nested configurations (both radii, every position of P on the inner
 * circle): TP bisects angle ATB, QP = QT, the isosceles step, the three
 * angle-chase steps in their correct unsigned form, and the homothety
 * midpoint claim. Opposite-side configurations (the applet allows dragging
 * a circle point across T) are swept too, to pin down where the claim
 * stops holding, and the parallel case (no Q) is checked separately.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("unexpected-angle-bisector/unexpected-angle-bisector-core.js", "UnexpectedAngleBisectorCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const closePt = (p, q, tol) => p && q && Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const deg = (r) => (r * 180) / Math.PI;

/* ----------------- the applet's construction, transcribed a second time */

/* GeoSDoub.Intersect: lines through P1,P2 and P3,P4, NaN when parallel. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* GetCircle(T, D): centre on the perpendicular bisector of TD and on the
 * vertical through T; radius the mean distance to T and D. */
function appletCircle(T, D) {
  const mid = { x: (T.x + D.x) / 2, y: (T.y + D.y) / 2 };
  const perp = { x: mid.x + T.y - D.y, y: mid.y - T.x + D.x };
  const vert = { x: T.x, y: T.y - 200 };
  const center = appletIntersect(mid, perp, T, vert);
  if (!Number.isFinite(center.x)) return null;
  const radius = (dist(center, T) + dist(center, D)) / 2;
  return { center, radius };
}

/* Compute, the applet's way: tangent line at P on the small circle, cut
 * with the big circle (line-circle by substitution), lands ordered by y. */
function appletCompute(s) {
  const c1 = appletCircle(s.T, s.RBp);
  const c2 = appletCircle(s.T, s.RSp);
  if (!c1 || !c2) return null;
  let big, small, RS;
  if (c1.radius > c2.radius) { big = c1; small = c2; RS = s.RSp; }
  else { big = c2; small = c1; RS = s.RBp; }
  const P = RS;
  const dir = { x: P.y - small.center.y, y: -(P.x - small.center.x) };
  const dl = Math.hypot(dir.x, dir.y);
  const u = { x: dir.x / dl, y: dir.y / dl };
  const fx = P.x - big.center.x, fy = P.y - big.center.y;
  const bq = 2 * (fx * u.x + fy * u.y);
  const cq = fx * fx + fy * fy - big.radius * big.radius;
  const disc = Math.max(0, bq * bq - 4 * cq);
  const t1 = (-bq + Math.sqrt(disc)) / 2, t2 = (-bq - Math.sqrt(disc)) / 2;
  const e1 = { x: P.x + u.x * t1, y: P.y + u.y * t1 };
  const e2 = { x: P.x + u.x * t2, y: P.y + u.y * t2 };
  const A = e1.y <= e2.y ? e1 : e2;
  const B = e1.y <= e2.y ? e2 : e1;
  let Q = null;
  if (Math.abs(u.y) > 1e-12) {
    const t = (s.T.y - P.y) / u.y;
    Q = { x: P.x + u.x * t, y: s.T.y };
  }
  return { big, small, P, A, B, Q };
}

/* --------------------------------------------- 1. the start and the rules */

{
  const s = C.start();
  check("start has three draggable points", !!(s.T && s.RBp && s.RSp));
  check("a fresh diagram has no result", C.result(s) === null);
  const m = C.compute(s);
  check("the starting diagram is not degenerate", !m.degenerate);
  check("the starting circles are nested, one inside the other", C.nested(s));
  check("the larger circle is the outer one at the start", m.big.radius > m.small.radius);
  check("start P lies on the inner circle", Math.abs(dist(m.P, m.small.center) - m.small.radius) < 1e-9);
  check("start A and B lie on the outer circle",
    Math.abs(dist(m.A, m.big.center) - m.big.radius) < 1e-9 &&
    Math.abs(dist(m.B, m.big.center) - m.big.radius) < 1e-9);
  check("A is the higher end of the chord at the start", m.A.y < m.B.y);
  check("withPoint does not change the old position", (() => {
    const next = C.withPoint(s, "T", { x: 1, y: 2 });
    return s.T.x === 200 && next.T.x === 1 && next.RBp.x === s.RBp.x;
  })());
  check("an unknown handle name leaves the position alone", C.withPoint(s, "Z", { x: 1, y: 2 }).T.x === 200);
}

/* --------------------- 2. circle construction vs the applet, on a grid */

{
  let compared = 0, mismatches = 0;
  for (const T of [{ x: 200, y: 60 }, { x: 123, y: 41 }, { x: 310, y: 180 }]) {
    for (let dx = -180; dx <= 180; dx += 30) {
      for (let dy = -160; dy <= 160; dy += 25) {
        const D = { x: T.x + dx, y: T.y + dy };
        if (dy === 0 || (dx === 0 && dy === 0)) continue;
        const core = C.circleThrough(T, D);
        const applet = appletCircle(T, D);
        if (!core || !applet) { mismatches++; continue; }
        const tol = 1e-6 * Math.max(T.x, T.y, 1);
        if (!closePt(core.center, applet.center, tol) || Math.abs(core.radius - applet.radius) > tol) {
          mismatches++;
        }
        // The constructed circle really does pass through T and D, and its
        // tangent at T is horizontal (radius vertical).
        if (Math.abs(dist(core.center, T) - core.radius) > 1e-9) mismatches++;
        if (Math.abs(dist(core.center, D) - core.radius) > 1e-9) mismatches++;
        if (Math.abs(core.center.x - T.x) > 1e-9) mismatches++;
        compared++;
      }
    }
  }
  check(`core circleThrough matches the applet construction on ${compared} positions`, compared > 400 && mismatches === 0,
    `compared ${compared}, mismatches ${mismatches}`);
  check("no circle when the point is level with T", C.circleThrough({ x: 10, y: 10 }, { x: 60, y: 10 }) === null);
  check("no circle when the point is T itself", C.circleThrough({ x: 10, y: 10 }, { x: 10, y: 10 }) === null);
}

/* ------------------ 3. Compute (A, B, P, Q, ordering) vs the applet ----- */

{
  let compared = 0, mismatches = 0;
  const starts = [C.start()];
  for (let Rb = 50; Rb <= 150; Rb += 25) {
    for (let rs = 15; rs < Rb; rs += 20) {
      for (let ang = 15; ang < 360; ang += 45) {
        const T = { x: 200, y: 50 };
        const a = (ang * Math.PI) / 180;
        starts.push({
          T,
          RBp: { x: 200 + Rb * Math.cos(2.2), y: 50 + Rb + Rb * Math.sin(2.2) },
          RSp: { x: 200 + rs * Math.cos(a), y: 50 + rs + rs * Math.sin(a) },
        });
      }
    }
  }
  // Swapped roles: the first point defines the small circle.
  starts.push({ T: { x: 200, y: 50 }, RBp: { x: 215, y: 95 }, RSp: { x: 110, y: 190 } });
  for (const s of starts) {
    const core = C.compute(s);
    const applet = appletCompute(s);
    if (core.degenerate || !applet) { mismatches++; continue; }
    const tol = 1e-6;
    if (!closePt(core.A, applet.A, tol) || !closePt(core.B, applet.B, tol) ||
        !closePt(core.P, applet.P, tol) ||
        Math.abs(core.big.radius - applet.big.radius) > tol ||
        Math.abs(core.small.radius - applet.small.radius) > tol) mismatches++;
    if (applet.Q && (!core.Q || !closePt(core.Q, applet.Q, tol))) mismatches++;
    if (!applet.Q && core.Q !== null) mismatches++;
    compared++;
  }
  check(`core compute matches the applet Compute on ${compared} diagrams`, compared > 80 && mismatches === 0,
    `compared ${compared}, mismatches ${mismatches}`);
}

/* --------------------- 4. every page claim, swept over nested diagrams - */

{
  let n = 0, nullQ = 0;
  let failBis = 0, failTan = 0, failIso = 0, failEq1 = 0, failEq2 = 0, failEq3 = 0, failHom = 0;
  let failLiteral1 = 0, litN = 0;
  for (let Rb = 60; Rb <= 160; Rb += 20) {
    for (let rs = 15; rs < Rb; rs += 15) {
      for (let ang = 10; ang < 360; ang += 25) {
        const T = { x: 200, y: 60 };
        const a = (ang * Math.PI) / 180;
        const s = {
          T,
          RBp: { x: 200 + Rb * Math.cos(2.4), y: 60 + Rb + Rb * Math.sin(2.4) },
          RSp: { x: 200 + rs * Math.cos(a), y: 60 + rs + rs * Math.sin(a) },
        };
        const m = C.compute(s);
        if (m.degenerate) continue;
        const cl = C.claims(s);
        n++;
        if (m.Q === null) nullQ++; else {
          if (!cl.tangentsEqual) failTan++;
          if (!cl.isosceles) failIso++;
          if (!cl.eq3) failEq3++;
          // The literal unsigned reading TPQ = y + BTQ, as a reader might
          // take the printed step (1): count how often it actually holds.
          litN++;
          if (Math.abs(m.angles.tpq - (m.angles.y + m.angles.btq)) < 1e-7) failLiteral1++;
        }
        if (!cl.bisects) failBis++;
        if (m.Q && !cl.eq1) failEq1++;
        if (!cl.eq2) failEq2++;
        if (!cl.homothetyMidpoint) failHom++;
      }
    }
  }
  check(`TP bisects angle ATB on all ${n} nested diagrams swept`, n > 500 && failBis === 0, `failures ${failBis}`);
  check("QP = QT (two tangents from Q) wherever Q exists", failTan === 0 && litN > 0, `failures ${failTan} of ${litN}`);
  check("triangle PQT is isosceles (angles at T and P equal)", failIso === 0, `failures ${failIso}`);
  check("eq1 in unsigned form: TPQ = y + angle ATQ", failEq1 === 0, `failures ${failEq1}`);
  check("eq2 in unsigned form: angle BPT = TAB + x (exterior angle at P)", failEq2 === 0, `failures ${failEq2}`);
  check("eq3 in unsigned form: TAB + BTQ = 180 degrees", failEq3 === 0, `failures ${failEq3}`);
  check("homothety: K on ray TP is the midpoint of arc AB (KA = KB)", failHom === 0, `failures ${failHom}`);
  check("the literal unsigned TPQ = y + BTQ does NOT hold generally (supplementary instead)",
    litN > 0 && failLiteral1 < litN / 2, `literal holders ${failLiteral1} of ${litN}`);
  check("Q is missing only in the parallel case within this sweep", nullQ <= 2 * 6 * 3, `nullQ ${nullQ}`);
}

/* --------------------------- 5. the parallel (symmetric) case ---------- */

{
  // P at the bottom of the inner circle: the chord is horizontal, parallel
  // to the tangent at T, Q does not exist, and symmetry splits the angle.
  const s = { T: { x: 200, y: 40 }, RBp: { x: 120, y: 200 }, RSp: { x: 200, y: 130 } };
  const m = C.compute(s);
  check("parallel case: chord is horizontal", !m.degenerate && Math.abs(m.A.y - m.B.y) < 1e-9);
  check("parallel case: there is no Q", m.Q === null);
  check("parallel case: TP still bisects angle ATB", C.claims(s).bisects);
  check("parallel case: x equals y degrees", Math.abs(deg(m.angles.x) - deg(m.angles.y)) < 1e-9);
}

/* ------------- 6. opposite-side drags: where the claim stops holding --- */

{
  let n = 0, fails = 0;
  for (let ang = 10; ang < 360; ang += 20) {
    for (let ang2 = 10; ang2 < 360; ang2 += 40) {
      const T = { x: 200, y: 120 };
      const s = {
        T,
        RBp: { x: 200 + 90 * Math.cos((ang * Math.PI) / 180), y: 210 + 90 * Math.sin((ang * Math.PI) / 180) },
        RSp: { x: 200 + 40 * Math.cos((ang2 * Math.PI) / 180), y: 80 + 40 * Math.sin((ang2 * Math.PI) / 180) },
      };
      const m = C.compute(s);
      if (m.degenerate) continue;
      n++;
      if (!C.claims(s).bisects) fails++;
    }
  }
  check(`with the circles on opposite sides of T the bisector claim fails often (${fails} of ${n})`,
    n > 100 && fails > n / 4, `fails ${fails} of ${n}`);
  const nestedCount = (() => {
    let c = 0;
    for (let ang = 10; ang < 360; ang += 20) {
      const s = {
        T: { x: 200, y: 120 },
        RBp: { x: 200 + 90 * Math.cos((ang * Math.PI) / 180), y: 210 + 90 * Math.sin((ang * Math.PI) / 180) },
        RSp: { x: 240, y: 110 },
      };
      if (C.nested(s)) c++;
    }
    return c;
  })();
  check("nested() is false once a centre crosses to the other side of T", nestedCount < 18, `nested ${nestedCount}`);
}

/* ------------------------------- 7. degenerate and tied circles -------- */

{
  const level = { T: { x: 200, y: 100 }, RBp: { x: 120, y: 200 }, RSp: { x: 260, y: 100 } };
  check("a point level with T makes the diagram degenerate", C.compute(level).degenerate);
  check("no claim passes for a degenerate diagram", !Object.values(C.claims(level)).some(Boolean));
  const same = { T: { x: 200, y: 100 }, RBp: { x: 200, y: 100 }, RSp: { x: 260, y: 180 } };
  check("a circle point on T makes the diagram degenerate", C.compute(same).degenerate);
  // Equal radii: the two circles coincide, the chord is tangent to the
  // outer circle and A = B = P.
  const tied = C.start();
  tied.RSp = { x: 200 + 100 * Math.cos(1), y: 140 + 100 * Math.sin(1) };
  const m = C.compute(tied);
  check("equal radii give coincident circles and a double point A = B = P",
    !m.degenerate && Math.abs(m.big.radius - m.small.radius) < 1e-9 &&
    closePt(m.A, m.P, 1e-4) && closePt(m.B, m.P, 1e-4),
    m.degenerate ? "degenerate" : JSON.stringify([m.A, m.B, m.P]));
  check("result is null for every state (an illustration, nothing to win)",
    C.result(C.start()) === null && C.result(level) === null);
}

done("unexpected-angle-bisector");
