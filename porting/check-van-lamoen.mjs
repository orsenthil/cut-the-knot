#!/usr/bin/env node
"use strict";

/*
 * Logic test for van-lamoen/van-lamoen-core.js.
 *
 *   node porting/check-van-lamoen.mjs
 *
 * Checked: the starting position against vanLamoenCanvas.init for the
 * applet's suggested 400x250 canvas and for another canvas size; the slider
 * range (5..85, from Scrollbar maximum 90 minus visible 5); every claim on
 * the page (Bottema's midpoint is independent of C and the two right
 * isosceles triangles at it, identity (1) in vector form, M_l and M_u are
 * the midpoints of X_lY_l and X_uY_u, C-M_l-M_u collinear with
 * M_l - C = t (M_u - C), X_lY_l parallel to X_uY_u, the two equal angles and
 * the four tangent claims) exhaustively over every integer slider angle,
 * over a 240-position grid of C, and on 600 random configurations; the
 * degenerate qualifications (A = B, and M_l = M_u = C where the ratio form
 * is 0/0); and a second, literal transcription of the applet's own
 * GeoSDoub.Rotate, FormSquare, CutPoint and Isosceles over all of them.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("van-lamoen/van-lamoen-core.js", "VanLamoenCore");

const HALF_PI = Math.PI / 2;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => Boolean(p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol));
const P = (x, y) => ({ x, y });
const pos = (A, B, Cc, angle, opts) =>
  C.start({ points: { A, B, C: Cc }, angle: angle === undefined ? 45 : angle, ...(opts || {}) });
const KEYS = ["A", "B", "C", "Ab", "Ac", "Bc", "Ba", "Xl", "Yl", "Xu", "Yu", "Ml", "Mu"];

/* -------------------------------- the applet's computation, transcribed again */

/* GeoSDoub.Rotate(DoubPoint P, DoubPoint Q, double angle, int orientation). */
function appletRotate(P0, Q, angle, orientation) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: P0.x + cs * (Q.x - P0.x) - orientation * sn * (Q.y - P0.y),
    y: P0.y + orientation * sn * (Q.x - P0.x) + cs * (Q.y - P0.y),
  };
}

/* vanLamoenCanvas.FormSquare, with the two corners written into in place. */
function appletFormSquare(p, q, corner3, corner4) {
  const r3 = appletRotate(p, q, HALF_PI, 1);
  corner3.x = r3.x; corner3.y = r3.y;
  const r4 = appletRotate(q, p, HALF_PI, -1);
  corner4.x = r4.x; corner4.y = r4.y;
}

/* vanLamoenCanvas.CutPoint(P, Q, t) = P + t (Q - P). */
function appletCutPoint(p, q, t) {
  return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) };
}

/* vanLamoenCanvas.Isosceles(P, Q, degrees), exactly as written. */
function appletIsosceles(p, q, degrees) {
  let mx = (p.x + q.x) / 2;
  let my = (p.y + q.y) / 2;
  let dx = p.x - q.x;
  let dy = p.y - q.y;
  const len = Math.sqrt(dx * dx + dy * dy); // computed, then unused
  const tn = Math.tan((degrees * Math.PI) / 180);
  dx *= tn; dy *= tn;
  void len; void mx; void my;
  return { x: mx + dy / 2, y: my - dx / 2 };
}

/* vanLamoenCanvas.Draw + DrawExtra + DrawMs, in the applet's own order. */
function appletFigure(s) {
  const A = { x: s.A.x, y: s.A.y }, B = { x: s.B.x, y: s.B.y }, Cc = { x: s.C.x, y: s.C.y };
  const Ab = { x: 0, y: 0 }, Ac = { x: 0, y: 0 }, Bc = { x: 0, y: 0 }, Ba = { x: 0, y: 0 };
  appletFormSquare(B, Cc, Ab, Ac);
  appletFormSquare(Cc, A, Bc, Ba);
  const t = Math.tan((Math.PI * s.angle) / 180);
  const Xl = appletCutPoint(B, Ab, t);
  const Yl = appletCutPoint(A, Ba, t);
  const Xu = appletCutPoint(Ac, Ab, 1 / t);
  const Yu = appletCutPoint(Bc, Ba, 1 / t);
  const Ml = appletIsosceles(A, B, -s.angle);
  const Mu = appletIsosceles(Bc, Ac, 90 - s.angle);
  return { A, B, C: Cc, Ab, Ac, Bc, Ba, Xl, Yl, Xu, Yu, Ml, Mu };
}

/* vanLamoenCanvas.init, for the canvas sizes the applet suggests. */
function appletStart(width, height) {
  const cx = width / 2, cy = height / 2, dx = width / 8, dy = height / 3;
  return pos(
    P(cx - dx, cy + dy / 2), P(cx + dx, cy + dy / 2),
    P(cx + dx * Math.cos(Math.PI / 3), cy - dx * Math.sin(Math.PI / 3)),
  );
}

function compareFigures(label, s) {
  const mine = C.figure(s);
  const theirs = appletFigure(s);
  const scale = Math.max(1, dist(s.A, s.B), dist(s.A, s.C), dist(s.B, s.C));
  const tol = 1e-7 * Math.max(1, scale, Math.abs(mine.t) * scale) + 1e-9;
  for (const key of KEYS) {
    if (!closePoint(mine[key], theirs[key], tol)) {
      check(`${label}: ${key} matches the applet's Draw/DrawExtra/DrawMs`, false,
        `core ${JSON.stringify(mine[key])}, applet ${JSON.stringify(theirs[key])}`);
      return;
    }
  }
  check(`${label}: figure matches the applet's Draw/DrawExtra/DrawMs`, true);
}

function allClaims(label, s) {
  const cl = C.claims(s);
  for (const [key, value] of Object.entries(cl)) {
    if (!value) check(`${label}: claim ${key}`, false, JSON.stringify(s));
  }
  return Object.values(cl).every(Boolean);
}

/* -------------------------------------- 1. the start and the applet's options */

{
  const s = C.start();
  equal("start is the applet's 400x250 diagram", s, appletStart(400, 250));
  equal("a custom canvas follows init's formulas", C.start({ width: 800, height: 500 }), appletStart(800, 500));
  check("the slider angle starts at 45 degrees", s.angle === 45);
  check("names are hidden at the start", s.showNames === false);
  check("the line is hidden at the start", s.showLine === false);
  check("extra lines are hidden at the start", s.extraLines === false);
  check("an illustration has no result", C.result(s) === null);
  check("moving a point leaves the old position alone", (() => {
    const next = C.withPoint(s, "C", P(10, 20));
    return s.C.x !== 10 && next.C.x === 10 && next.A.x === s.A.x && next.B.x === s.B.x;
  })());
  check("an unknown handle name changes nothing", C.withPoint(s, "Z", P(1, 2)).B.y === s.B.y);
  check("each checkbox toggles on its own", (() => {
    const a = C.withOption(s, "showNames", true);
    const b = C.withOption(C.withOption(a, "showLine", true), "extraLines", true);
    return a.showNames && !a.showLine && !a.extraLines &&
      b.showNames && b.showLine && b.extraLines &&
      !C.withOption(b, "showLine", false).showLine;
  })());
  check("an unknown option changes nothing", C.withOption(s, "showHint", true).showLine === false);
  check("the slider stops at 5 below and 85 above", (() => {
    const cases = [[0, 5], [4, 5], [5, 5], [45, 45], [85, 85], [86, 85], [90, 85], [999, 85], [-30, 5]];
    return cases.every(([given, want]) => C.withAngle(s, given).angle === want);
  })());
  check("the slider takes integer degrees", C.withAngle(s, 44.6).angle === 45 && C.withAngle(s, 44.4).angle === 44);
  check("start clamps its angle option too", C.start({ angle: 200 }).angle === 85 && C.start({ angle: 0 }).angle === 5);
  check("withAngle leaves the points alone", (() => {
    const next = C.withAngle(s, 30);
    return next.A.x === s.A.x && next.C.y === s.C.y && s.angle === 45;
  })());
}

/* ------------------------- 2. fixed configurations, including odd ones */

const fixed = [
  ["the applet's start", C.start()],
  ["C straight above AB", pos(P(100, 200), P(300, 200), P(200, 40))],
  ["C to the left", pos(P(180, 180), P(280, 180), P(40, 120))],
  ["C below AB", pos(P(120, 80), P(320, 80), P(200, 240))],
  ["a tall thin triangle", pos(P(190, 230), P(210, 230), P(200, 10))],
  ["a tilted base", pos(P(80, 180), P(320, 120), P(150, 50))],
  ["C on the line AB", pos(P(100, 150), P(300, 150), P(180, 150))],
  ["C at A", pos(P(100, 200), P(300, 200), P(100, 200))],
];

for (const [name, base] of fixed) {
  for (const angle of [5, 20, 45, 70, 85]) {
    const s = C.withAngle(base, angle);
    compareFigures(`${name} at ${angle} degrees`, s);
    check(`${name} at ${angle} degrees: every claim holds`, allClaims(name, s));
  }
}

/* ------------------- 3. every integer slider angle on two configurations */

for (const [name, base] of [["the applet's start", C.start()],
  ["a tilted base", pos(P(80, 180), P(320, 120), P(150, 50))]]) {
  let tested = 0;
  for (let angle = 5; angle <= 85; angle++) {
    const s = C.withAngle(base, angle);
    const mine = C.figure(s), theirs = appletFigure(s);
    const tol = 1e-6 * Math.max(1, Math.abs(mine.t));
    for (const key of KEYS) {
      if (!closePoint(mine[key], theirs[key], tol)) {
        check(`${name}, ${angle} degrees: ${key} matches the applet`, false,
          `core ${JSON.stringify(mine[key])}, applet ${JSON.stringify(theirs[key])}`);
      }
    }
    if (!allClaims(`${name} at ${angle} degrees`, s)) {
      check(`${name} at ${angle} degrees: a claim failed`, false);
    }
    tested++;
  }
  check(`${name}: all ${tested} integer angles from 5 to 85 were tried`, tested === 81);
}

/* ------------------- 4. Bottema: the midpoint does not depend on C */

{
  const A = P(110, 190), B = P(310, 190);
  const centre = C.figure(pos(A, B, P(200, 50))).bottemaMidpoint;
  let tested = 0;
  for (let gx = 0; gx < 20; gx++) {
    for (let gy = 0; gy < 12; gy++) {
      const s = pos(A, B, P(20 + gx * 20, 20 + gy * 20));
      if (!closePoint(C.figure(s).bottemaMidpoint, centre, 1e-9)) {
        check(`grid C: Bottema midpoint is fixed`, false, JSON.stringify(s));
      }
      if (!C.claims(s).bottemaFormula || !C.claims(s).bottemaRightIsosceles) {
        check(`grid C: Bottema claims`, false, JSON.stringify(s));
      }
      tested++;
    }
  }
  check(`Bottema's midpoint stayed put for ${tested} positions of C`, tested === 240);
}

/* ------------------- 5. every claim over many random configurations */

{
  const rand = rng(7683);
  let tested = 0;
  for (let trial = 0; trial < 600; trial++) {
    const angle = 5 + Math.floor(rand() * 81);
    const s = pos(
      P(20 + rand() * 360, 20 + rand() * 210),
      P(20 + rand() * 360, 20 + rand() * 210),
      P(20 + rand() * 360, 20 + rand() * 210),
      angle,
    );
    if (dist(s.A, s.B) < 5 || dist(s.A, s.C) < 5 || dist(s.B, s.C) < 5) continue;
    const mine = C.figure(s), theirs = appletFigure(s);
    const tol = 1e-6 * Math.max(1, Math.abs(mine.t));
    for (const key of KEYS) {
      if (!closePoint(mine[key], theirs[key], tol)) {
        check(`random ${trial}: ${key} matches the applet`, false,
          `core ${JSON.stringify(mine[key])}, applet ${JSON.stringify(theirs[key])}`);
      }
    }
    for (const [key, value] of Object.entries(C.claims(s))) {
      if (!value) check(`random ${trial}: claim ${key}`, false, JSON.stringify(s));
    }
    tested++;
  }
  check(`all claims hold on ${tested} random configurations`, tested > 580);
}

/* ------------------- 6. the applet's own primitives, one by one */

{
  const O = P(13, -7), Q = P(-41, 29);
  for (const s of [1, -1]) {
    for (const angle of [0, HALF_PI, Math.PI, 7 * HALF_PI / 3]) {
      equal(`Rotate matches the bytecode at ${angle.toFixed(3)}, sign ${s}`,
        C.rotate(O, Q, angle, s), appletRotate(O, Q, angle, s));
    }
  }
  check("opposite quarter turns cancel", closePoint(
    C.rotate(O, C.rotate(O, Q, HALF_PI, 1), HALF_PI, -1), Q, 1e-9));
  check("CutPoint at 0, 1 and 2", (() => {
    const p = P(3, 5), q = P(11, -2);
    return closePoint(C.cutPoint(p, q, 0), p, 0) && closePoint(C.cutPoint(p, q, 1), q, 0) &&
      closePoint(C.cutPoint(p, q, 2), P(19, -9), 0) &&
      closePoint(C.cutPoint(p, q, -1), P(-5, 12), 0);
  })());
  check("Isosceles at 0 degrees is the midpoint", closePoint(C.isosceles(P(0, 0), P(2, 0), 0), P(1, 0), 1e-12));
  check("Isosceles at 45 degrees steps half the base sideways", (() => {
    const mine = C.isosceles(P(0, 0), P(2, 0), 45);
    return closePoint(mine, P(1, 1), 1e-12) && closePoint(mine, appletIsosceles(P(0, 0), P(2, 0), 45), 1e-12);
  })());
  check("Isosceles matches the applet for tilted bases", (() => {
    const pairs = [[P(80, 180), P(320, 120)], [P(5, 300), P(400, 40)], [P(200, 10), P(210, 230)]];
    return pairs.every(([p, q]) => [5, 33, 45, 85].every((d) =>
      closePoint(C.isosceles(p, q, -d), appletIsosceles(p, q, -d), 1e-7) &&
      closePoint(C.isosceles(p, q, 90 - d), appletIsosceles(p, q, 90 - d), 1e-7)));
  })());
  check("illustrations stay unfinished", fixed.every(([, s]) => C.result(s) === null));
}

/* ------------------- 7. degenerate positions: what is and is not claimed */

{
  // A = B: the algebra still gives the same M points and the line, but there
  // is no triangle AMB and the angle at A in M_lAB is undefined.
  const flat = pos(P(200, 150), P(200, 150), P(100, 60), 30);
  const cl = C.claims(flat);
  check("A = B: the midpoint and ratio identities survive",
    cl.squares && cl.mlIsMidpoint && cl.muIsMidpoint && cl.collinear && cl.ratioVector);
  check("A = B: no right isosceles triangle and no angle at A",
    cl.bottemaRightIsosceles === false && cl.tanMlAB === false && cl.anglesEqual === false);

  // M_l = M_u = C: here the vector identity is 0 = t * 0, so the ratio
  // (M_l - C) / (M_u - C) is 0/0 and has no meaning, even though the three
  // points are trivially on one line.
  const homely = pos(P(100, 200), P(300, 200), P(200, 100), 45);
  const f = C.figure(homely);
  check("M_l = M_u = C is reachable at 45 degrees",
    dist(f.Ml, f.C) < 1e-9 && dist(f.Mu, f.C) < 1e-9);
  check("there the ratio form is 0/0, while M_l - C = t (M_u - C) still holds",
    C.claims(homely).ratioVector === true && dist(f.Mu, f.C) < 1e-9);

  // At the slider's ends every drawn point stays finite (tan(5) and
  // 1/tan(85) are both modest); the angle 0 that would divide by zero in
  // 1/t is outside the slider's range.
  check("every figure point is finite at both slider ends", (() => {
    return fixed.every(([, base]) => [5, 85].every((angle) => {
      const g = C.figure(C.withAngle(base, angle));
      return KEYS.every((key) => Number.isFinite(g[key].x) && Number.isFinite(g[key].y));
    }));
  })());
  check("tan at 85 degrees is large but finite, and 1/tan is its reciprocal", (() => {
    const t = C.figure(C.withAngle(C.start(), 85)).t;
    return Number.isFinite(t) && t > 11 && close(1 / t, Math.tan((5 * Math.PI) / 180), 1e-9);
  })());
}

/* ------------------- 8. the angle claims, spelt out on one tilted diagram */

{
  const s = pos(P(80, 180), P(320, 120), P(150, 50), 33);
  const f = C.figure(s);
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const angleAt = (vertex, p, q) => {
    const u = sub(p, vertex), v = sub(q, vertex);
    return Math.atan2(Math.abs(cross(u, v)), u.x * v.x + u.y * v.y);
  };
  check("X_lY_l is parallel to X_uY_u", Math.abs(cross(sub(f.Yl, f.Xl), sub(f.Yu, f.Xu))) < 1e-6);
  check("the angles M_lBA and X_lCB have the same size", (() => {
    const a = angleAt(f.B, f.Ml, f.A), b = angleAt(f.C, f.Xl, f.B);
    return close(a, b, 1e-9) && close(a, (33 * Math.PI) / 180, 1e-9);
  })());
  check("tan(M_lAB) and tan(X_lCB) are both tan(33 degrees)", (() => {
    const t = Math.tan((33 * Math.PI) / 180);
    const tanAt = (vertex, p, q) => {
      const u = sub(p, vertex), v = sub(q, vertex);
      return Math.abs(cross(u, v)) / (u.x * v.x + u.y * v.y);
    };
    return close(tanAt(f.A, f.Ml, f.B), t, 1e-9) && close(tanAt(f.C, f.Xl, f.B), t, 1e-9);
  })());
  check("tan(X_uCA_c) and tan(M_uA_cB_c) are both 1/tan(33 degrees)", (() => {
    const t = Math.tan((33 * Math.PI) / 180);
    const tanAt = (vertex, p, q) => {
      const u = sub(p, vertex), v = sub(q, vertex);
      return Math.abs(cross(u, v)) / (u.x * v.x + u.y * v.y);
    };
    return close(tanAt(f.C, f.Xu, f.Ac), 1 / t, 1e-8) && close(tanAt(f.Ac, f.Mu, f.Bc), 1 / t, 1e-8);
  })());
  check("at 33 degrees M_l and M_u are two different points on the line through C", (() => {
    return dist(f.Ml, f.Mu) > 1 && Math.abs(cross(sub(f.Ml, f.C), sub(f.Mu, f.C))) < 1e-6;
  })());
}

done("van-lamoen");
