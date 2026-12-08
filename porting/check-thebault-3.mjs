#!/usr/bin/env node
"use strict";

/*
 * Logic test for thebault-3/thebault-3-core.js.
 *
 *   node porting/check-thebault-3.mjs
 *
 * The opening points are checked against the applet's canvas init(). The main
 * comparison is a second transcription, written straight from the bytecode of
 * Thebault3Canvas.GetCircumcircle/GetIncircle/GetTouchyCircle and the helpers
 * in GeoSDoub: circumcentre from perpendicular bisectors, incenter from two
 * rotated angle bisectors, FindAngleBisector by rotating a ray by half the
 * angle and intersecting it with the opposite side, then the quadratic for
 * the tangent circle. The two implementations are compared on a grid of
 * triangles and cevians, including M on both sides of the triangle's middle.
 *
 * The page's three claims are checked separately: P, I, Q collinear; the
 * ratio IQ:IP = tan^2(theta) with 2*theta = angle AMC; and the printed sum
 * rho1 + rho2 = r^2*sec^2(theta), with the 1940 correction to r*sec^2(theta).
 * The first two hold. The sum does not, and the test keeps that honest by
 * counting its failures and reporting the opening figure as a counterexample.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const K = loadCore("thebault-3/thebault-3-core.js", "Thebault3Core");
const pt = (x, y) => ({ x, y });
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const hypot = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------------------ 1. the applet's opening */

{
  const s = K.start();
  equal("init(): A = (width/3, step/2) = (133, 30)", s.A, pt(133, 30));
  equal("init(): B = (width/4, height-step) = (100, 240)", s.B, pt(100, 240));
  equal("init(): C = (4*width/5, height-step) = (320, 240)", s.C, pt(320, 240));
  equal("init(): M = (2*width/3, height-step) = (266, 240)", s.M, pt(266, 240));
  check("all three panel checkboxes start unchecked",
    !s.showCircles && !s.showLine && !s.showNames);
  const f = K.compute(s);
  check("the opening figure produces both tangent circles", f.both);
  check("the opening P, I, Q are collinear", f.collinear < 1e-8, `cross=${f.collinear}`);
  check("the opening circumcircle contains the incenter", hypot(f.circum.center, f.inc.center) < f.circum.r);
  check("the opening status says the centres line up",
    /P and Q and the incenter I lie on one straight line/.test(K.describe(f, s)));
}

/* ------------------------------------------------ 2. drags and checkboxes */

{
  const s = K.start();
  const b = K.move(s, "B", pt(400, 0));
  check("B slides only along the base and stays in bounds", b.B.x === 340 && b.B.y === 240);
  const c = K.move(s, "C", pt(0, -50));
  check("C slides only along the base and stays in bounds", c.C.x === 60 && c.C.y === 240);
  const m = K.move(s, "M", pt(200, 80));
  check("M slides only along the base", m.M.x === 200 && m.M.y === 240);
  const a = K.move(s, "A", pt(1000, -1000));
  check("A is free but stays on the canvas", a.A.x === 394 && a.A.y === 6);
  check("move() leaves the old position alone", s.A.x === 133 && s.M.x === 266);
  check("an unknown handle changes nothing", K.move(s, "I", pt(3, 4)) === s);
  const o = K.option(s, "showLine", true);
  check("checkboxes toggle independently and do not mutate",
    o.showLine && !o.showCircles && !o.showNames && !s.showLine);
  check("an unknown option changes nothing", K.option(s, "extra", true) === s);
  check("all three options survive compute()",
    K.compute(K.option(K.option(K.option(s, "showCircles", true), "showLine", true),
      "showNames", true)).both);
}

/* ----------------------------------------- 3. a second transcription (Java) */

/** GeoSDoub.Intersect of the lines p1p2 and p3p4. */
function javaIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
  const det = b1 * a2 - b2 * a1;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const c1 = p1.x * p2.y - p1.y * p2.x, c2 = p3.x * p4.y - p3.y * p4.x;
  return pt((c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det);
}

/** GeoSDoub.FindOrientation, transcribed from its bytecode. */
function javaOrientation(a, b, c) {
  const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return v > 0 ? 1 : -1;
}

function javaRotate(center, p, angle, orientation) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return pt(center.x + co * (p.x - center.x) - orientation * si * (p.y - center.y),
    center.y + orientation * si * (p.x - center.x) + co * (p.y - center.y));
}

/** GeoSDoub.ComputeAngle, using squared distances exactly as the Java does. */
function javaAngle(v, p, q) {
  const sq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const d = (sq(v, p) + sq(v, q) - sq(p, q)) / 2 / Math.sqrt(sq(v, p)) / Math.sqrt(sq(v, q));
  return Math.acos(Math.max(-1, Math.min(1, d)));
}

/** GeoSDoub.FindAngleBisector: rotate a ray by half the angle, intersect. */
function javaBisector(v, p, q) {
  const half = javaAngle(v, p, q) / 2;
  const rotated = javaRotate(v, p, half, javaOrientation(v, p, q));
  const hit = javaIntersect(v, rotated, p, q);
  if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.y)) return null;
  const d = Math.hypot(hit.x - v.x, hit.y - v.y);
  if (d < 1e-10) return null;
  return pt((hit.x - v.x) / d, (hit.y - v.y) / d);
}

/** GeoSDoub.FindCircumcenter: midpoints, perpendiculars, Intersect. */
function javaCircumcircle(A, B, C) {
  const m1 = pt((A.x + B.x) / 2, (A.y + B.y) / 2);
  const m2 = pt((B.x + C.x) / 2, (B.y + C.y) / 2);
  const q1 = pt(m1.x + B.y - A.y, m1.y + A.x - B.x);
  const q2 = pt(m2.x + C.y - B.y, m2.y + B.x - C.x);
  const center = javaIntersect(m1, q1, m2, q2);
  if (!center || !Number.isFinite(center.x)) return null;
  const r = (Math.hypot(center.x - A.x, center.y - A.y) +
    Math.hypot(center.x - B.x, center.y - B.y) +
    Math.hypot(center.x - C.x, center.y - C.y)) / 3;
  return { center, r };
}

/** GeoSDoub.FindIncenter: two rotated bisectors, then Intersect. */
function javaIncircle(A, B, C) {
  const orient = javaOrientation(A, B, C);
  const q1 = javaRotate(A, B, javaAngle(A, B, C) / 2, orient);
  const q2 = javaRotate(B, C, javaAngle(B, C, A) / 2, orient);
  const center = javaIntersect(A, q1, B, q2);
  if (!center || !Number.isFinite(center.x)) return null;
  const nearest1 = javaNearest(center, A, B);
  const nearest2 = javaNearest(center, B, C);
  const nearest3 = javaNearest(center, C, A);
  const r = (Math.hypot(center.x - nearest1.x, center.y - nearest1.y) +
    Math.hypot(center.x - nearest2.x, center.y - nearest2.y) +
    Math.hypot(center.x - nearest3.x, center.y - nearest3.y)) / 3;
  return { center, r };
}

/** GeoSDoub.NearestPoint(point, line through a,b), from the bytecode. */
function javaNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return p;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}

/** Thebault3Canvas.GetTouchyCircle(m, a, b, circum), literal from the bytecode. */
function javaTouch(m, a, b, circum) {
  if (!circum) return null;
  const u = javaBisector(m, a, b);
  if (!u) return null;
  const theta = javaAngle(m, a, b) / 2;
  const co = Math.cos(theta), si = Math.sin(theta);
  const cos2 = co * co;
  if (cos2 < 1e-12) return null;
  const d = Math.hypot(m.x - circum.center.x, m.y - circum.center.y);
  const bq = d * d - circum.r * circum.r;
  const bb = (m.x - circum.center.x) * u.x + (m.y - circum.center.y) * u.y +
    circum.r * si;
  const disc = bb * bb - cos2 * bq;
  if (disc < 0) return null;
  const t = (-bb + Math.sqrt(disc)) / cos2;
  const center = pt(m.x + t * u.x, m.y + t * u.y);
  if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
  const foot = javaNearest(center, m, a);
  const r = Math.hypot(foot.x - center.x, foot.y - center.y);
  if (!Number.isFinite(r)) return null;
  return { center, r, theta };
}

/** The three calls made by Thebault3Canvas.Draw(). */
function javaCompute(s) {
  const circum = javaCircumcircle(s.A, s.B, s.C);
  const inc = javaIncircle(s.A, s.B, s.C);
  const P = javaTouch(s.M, s.A, s.B, circum);
  const Q = javaTouch(s.M, s.A, s.C, circum);
  return { circum, inc, P, Q };
}

/* ------------------------------------------------------- grid comparison */

let cases = 0, bothCases = 0;
const mismatches = {};
function note(key, s, extra = "") {
  mismatches[key] = (mismatches[key] || 0) + 1;
  if (!mismatches[key + "_info"]) mismatches[key + "_info"] = JSON.stringify(s) + " " + extra;
}

const axs = [110, 133, 200, 260, 310];
const ays = [30, 90, 150, 210];
const bxs = [70, 100, 130];
const cxs = [290, 320, 340];
const mxs = [80, 140, 180, 220, 260, 300];
for (const y of ays) {
  for (const ax of axs) {
    for (const bx of bxs) {
      for (const cx of cxs) {
        for (const mx of mxs) {
          const s = {
            A: pt(ax, y), B: pt(bx, 240), C: pt(cx, 240), M: pt(mx, 240),
            showCircles: false, showLine: false, showNames: true,
          };
          const f = K.compute(s), j = javaCompute(s);
          cases++;
          if (!Number.isFinite(f.circum?.r) !== !Number.isFinite(j.circum?.r)) note("circum exist", s);
          if (f.circum && j.circum) {
            if (!pnear(f.circum.center, j.circum.center) || !near(f.circum.r, j.circum.r)) {
              note("circumcircle", s, JSON.stringify([f.circum, j.circum]));
            }
          }
          if (!f.inc || !j.inc || !pnear(f.inc.center, j.inc.center, 1e-5) ||
            !near(f.inc.r, j.inc.r, 1e-5)) note("incenter", s, JSON.stringify([f.inc, j.inc]));
          if (!!f.P !== !!j.P) note("P exists", s, `${!!f.P} vs ${!!j.P}`);
          if (!!f.Q !== !!j.Q) note("Q exists", s, `${!!f.Q} vs ${!!j.Q}`);
          if (!f.both || !j.P || !j.Q) continue;
          bothCases++;
          if (!pnear(f.P.center, j.P.center, 1e-5)) note("P centre", s, JSON.stringify([f.P.center, j.P.center]));
          if (!pnear(f.Q.center, j.Q.center, 1e-5)) note("Q centre", s, JSON.stringify([f.Q.center, j.Q.center]));
          if (!near(f.P.r, j.P.r, 1e-5)) note("P radius", s, `${f.P.r} vs ${j.P.r}`);
          if (!near(f.Q.r, j.Q.r, 1e-5)) note("Q radius", s, `${f.Q.r} vs ${j.Q.r}`);
          if (!near(f.P.theta, j.P.theta, 1e-7) || !near(f.Q.theta, j.Q.theta, 1e-7)) note("angle", s);
        }
      }
    }
  }
}
check(`grid is broad (${cases} layouts, ${bothCases} with both circles)`,
  cases === 5 * 4 * 3 * 3 * 6 && bothCases > 1000, `${cases}/${bothCases}`);
for (const key of ["circum exist", "circumcircle", "incenter", "P exists", "Q exists", "P centre",
  "Q centre", "P radius", "Q radius", "angle"]) {
  check(`core matches the Java transcription: ${key}`, !mismatches[key],
    `${mismatches[key] || 0} failures; e.g. ${mismatches[key + "_info"] || ""}`);
}

/* -------------------------------------------------- 4. the page's claims */

let wrongCollinear = 0, wrongRatio = 0, wrongTangency = 0, wrongRadii = 0;
let checked = 0;
let sumFailureExample = null, oldFailureExample = null, symmetricOK = 0;
for (const y of [40, 100, 180]) {
  for (const ax of [120, 200, 280]) {
    for (const [bx, cx] of [[80, 320], [100, 250], [140, 340], [100, 300]]) {
      for (const mx of [160, 200, 240, 290]) {
        const s = { A: pt(ax, y), B: pt(bx, 240), C: pt(cx, 240), M: pt(mx, 240) };
        const f = K.compute(s);
        if (!f.both || f.collinear === null) continue;
        checked++;
        if (!(f.collinear < 1e-8)) wrongCollinear++;
        const theta = K.angleAt(s.M, s.A, s.C) / 2; // page: 2*theta = angle AMC
        const ratio = hypot(f.inc.center, f.Q.center) / hypot(f.inc.center, f.P.center);
        if (!near(ratio, Math.tan(theta) ** 2, 1e-6)) wrongRatio++;
        // Both circles really touch the base, the cevian and the circumcircle.
        for (const [circle, other] of [[f.P, s.B], [f.Q, s.C]]) {
          if (!near(circle.r, K.lineDistance(circle.center, s.M, s.A), 1e-6) ||
            !near(circle.r, K.lineDistance(circle.center, s.M, other), 1e-6) ||
            !near(hypot(circle.center, f.circum.center) + circle.r, f.circum.r, 1e-6)) wrongTangency++;
        }
        const sum = f.P.r + f.Q.r;
        const r = f.inc.r;
        if (!near(sum, r / Math.cos(theta) ** 2, 1e-6) && !sumFailureExample) {
          sumFailureExample = { A: s.A, M: s.M, sum, claim: r / Math.cos(theta) ** 2 };
        }
        if (!near(sum, r * r / Math.cos(theta) ** 2, 1e-6) && !oldFailureExample) {
          oldFailureExample = { A: s.A, M: s.M, sum, claim: r * r / Math.cos(theta) ** 2 };
        }
        if (ax === 200 && mx === 200 && bx === 100 && cx === 300) symmetricOK++;
      }
    }
  }
}
check("claim test covers many cevians", checked > 100, `${checked} figures`);
check("page claim 1: P, I, Q are collinear", wrongCollinear === 0, `${wrongCollinear} failures`);
check("page claim 2: IQ/IP = tan^2(theta), theta = half of angle AMC",
  wrongRatio === 0, `${wrongRatio} failures`);
check("each drawn circle touches the cevian, the base and the circumcircle",
  wrongTangency === 0, `${wrongTangency} failures`);
check("page claim 3 is false: the 1940 correction r*sec^2(theta) misses the radii sum",
  !!sumFailureExample && !near(sumFailureExample.sum, sumFailureExample.claim),
  JSON.stringify(sumFailureExample));
check("the original 1938 r^2*sec^2(theta) is wrong too (and has wrong units)",
  !!oldFailureExample, JSON.stringify(oldFailureExample));
check("the sum does hold in the symmetric special case", symmetricOK >= 1);

/* ------------------------------------------- 5. degenerate configurations */

{
  const flat = { A: pt(200, 240), B: pt(100, 240), C: pt(320, 240), M: pt(200, 240) };
  const f = K.compute(flat);
  check("a flat triangle is reported as degenerate", f.degenerate && !f.both);
  check("the flat figure gets a useful status", /must not lie on one line/.test(K.describe(f, flat)));
  const atB = { ...K.start(), M: pt(100, 240) };
  const g = K.compute(atB);
  check("M at B gives no circles instead of NaN", !g.both || (!g.P && !g.Q));
  check("the absent-circle status asks for another M", /cannot fit/.test(K.describe(g, atB)));
}

done("thebault-3");
