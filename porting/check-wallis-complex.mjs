#!/usr/bin/env node
"use strict";

/*
 * Logic test for wallis-complex/wallis-complex-core.js.
 *
 *   node porting/check-wallis-complex.mjs
 *
 * Three parts:
 *
 * 1. The position and its options: start, drag, clamp, reset, describe.
 *
 * 2. The same picture as the applet's own method.  WallisComplexCanvas.Compute()
 *    is transcribed literally from the bytecode: C = GeoSDoub.NearestPoint(P, A, Ap)
 *    with Ap = (width, A.y), Complex = PT < PC, then the intersection of the
 *    circle (P, PT) with the line AA (real case) or with the circle on PC as
 *    diameter (complex case), B = the smaller-x point, Bp = the mirror of B in
 *    the vertical through P, and b, b' the shadows on the line.  The
 *    intersections are recomputed by generic quadratic solving, not by the
 *    core's closed forms, and the two are compared over a grid of A, P and T
 *    positions plus the degenerate ones (P on the line, T = P, r = d exactly).
 *
 * 3. Every claim the cut-the-knot page makes, checked independently:
 *    the foot C, PB^2 = PC^2 + CB^2 in the real case, PC^2 = PB^2 + CB^2 in the
 *    complex case (the right angle moves from C to B), "the difference of the
 *    squares of PB and PC is the square of CB", AB = AC +/- CB, the quadratic
 *    x^2 - bx + a = 0 with b = 2PB and a = PC^2 (which the page states with
 *    AC = PB; the test checks it in that configuration and checks that in the
 *    complex case its roots really are the conjugate pair r +/- i*sqrt(d^2-r^2)),
 *    and Wallis' mean proportional BP^2 = AB*BC on the circle with diameter AC.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("wallis-complex/wallis-complex-core.js", "WallisComplexCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

/* --------------------- 1. the position, the options and the status line */

{
  const s = C.start({});
  check("the board is the applet's 400x300 proportions, 480x360 here",
    C.VIEW.width === 480 && C.VIEW.height === 360);
  check("the start is the applet's init(): A=(W/5,4H/5), P=(W/2,H/5), T=(W-W/10,3H/5)",
    s.A.x === 96 && s.A.y === 288 && s.P.x === 240 && s.P.y === 72 && s.T.x === 432 && s.T.y === 216);
  check("names and hints start on, like the applet's ShowNames=1 default",
    s.options.names === true && s.options.hint === true);
  check("a drawing is not a game: no result", C.result(s) === null);
  check("a fresh drawing is not yet explored", s.explored === false);

  const dragged = C.move(s, "P", P(100, 200));
  check("dragging P moves it and marks the picture explored",
    dragged.P.x === 100 && dragged.P.y === 200 && dragged.explored === true && s.P.x === 240);
  check("a drag outside the board is clamped onto it",
    C.move(s, "A", P(-50, 9999)).A.x === C.MARGIN
    && C.move(s, "A", P(-50, 9999)).A.y === C.VIEW.height - C.MARGIN);
  check("a drag with a bad point or a bad name is refused",
    C.move(s, "P", P(NaN, 1)) === s && C.move(s, "Q", P(10, 10)) === s);
  const hinted = C.setOption(s, "hint", false);
  check("an option changes without touching the old position",
    hinted.options.hint === false && s.options.hint === true);
  check("an unknown option is refused", C.setOption(s, "colour", true) === s);
  const back = C.reset(dragged);
  check("reset restores the applet's start but keeps the options and the exploration",
    back.P.x === 240 && back.P.y === 72 && back.explored === true
    && C.reset(C.setOption(s, "names", false)).options.names === false);

  const real = C.describe(s);
  const complex = C.describe({ A: P(100, 300), P: P(240, 80), T: P(250, 90), options: s.options });
  const tangent = C.describe({ A: P(100, 300), P: P(240, 84), T: P(456, 84), options: s.options });
  check("the status says which case is on screen",
    /reaches the line/.test(real) && /right angle/.test(real) && /misses the line/.test(complex));
  check("at the boundary the status says B, B' and C merge", /just touches/.test(tangent));
}

/* ------------- 2. the applet's own Compute(), transcribed from the bytecode */

/** GeoSDoub.NearestPoint(p, a, b): the projection onto the line through a, b. */
function nearestPoint(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dist(p, a) ** 2 < 0.1) return P(a.x, a.y);
  const t = (dot(sub(p, a), P(dx, dy))) / (dx * dx + dy * dy);
  return P(a.x + t * dx, a.y + t * dy);
}

/**
 * Intersect(line through a, b, circle): solve |a + t(b-a) - c|^2 = r^2 for t
 * with the quadratic formula.  Two points, equal at tangency, or null.
 */
function intersectLineCircle(a, b, c, r) {
  const d = sub(b, a), f = sub(a, c);
  const A = dot(d, d), B = 2 * dot(d, f), Cq = dot(f, f) - r * r;
  const disc = B * B - 4 * A * Cq;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-B - root) / (2 * A), t2 = (-B + root) / (2 * A);
  return [P(a.x + t1 * d.x, a.y + t1 * d.y), P(a.x + t2 * d.x, a.y + t2 * d.y)];
}

/** Intersect(circle1, circle2) by the radical line and half a chord. */
function intersectCircles(c1, r1, c2, r2) {
  const D = dist(c1, c2);
  if (!D || D > Math.abs(r1) + Math.abs(r2) || D < Math.abs(Math.abs(r1) - Math.abs(r2))) return null;
  const a = (r1 * r1 - r2 * r2 + D * D) / (2 * D);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const base = P(c1.x + a * (c2.x - c1.x) / D, c1.y + a * (c2.y - c1.y) / D);
  const ux = -(c2.y - c1.y) / D, uy = (c2.x - c1.x) / D;
  return [P(base.x + h * ux, base.y + h * uy), P(base.x - h * ux, base.y - h * uy)];
}

/** WallisComplexCanvas.Compute(), exactly as the bytecode runs it. */
function appletCompute(A, Pp, T, width) {
  const Ap = P(width, A.y);
  const Cc = nearestPoint(Pp, A, Ap);
  const l4 = dist(Pp, Cc);                 // PC
  const l2 = dist(Pp, T);                  // PT
  const isComplex = l2 < l4;               // dcmpg: PT < PC
  let circle = { c: Pp, r: l2 };
  let L6;
  if (isComplex) {
    const mid = P(Pp.x, (Pp.y + Cc.y) / 2);  // S7
    const circlePC = { c: mid, r: mid.y - Pp.y }; // signed, as the applet builds it
    L6 = intersectCircles(circlePC.c, circlePC.r, circle.c, circle.r);
  } else {
    L6 = intersectLineCircle(A, Ap, circle.c, circle.r);
  }
  if (!L6) return null;
  const B = L6[0].x < L6[1].x ? L6[0] : L6[1];   // dcmpg picks the smaller x
  const Bp = P(2 * Pp.x - B.x, B.y);
  const b = P(B.x, A.y), bp = P(Bp.x, A.y);
  circle = { c: Pp, r: dist(Pp, B) };
  return { C: Cc, B, Bp, b, bp, isComplex, r: l2, d: l4, circle };
}

{
  const gridA = [];
  for (const x of [40, 240, 440]) for (const y of [80, 200, 320]) gridA.push(P(x, y));
  const gridP = [];
  for (const x of [60, 180, 300, 420]) for (const y of [40, 140, 260, 340]) gridP.push(P(x, y));
  const angles = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI, 5 * Math.PI / 4, 3 * Math.PI / 2, 7 * Math.PI / 4];
  const radii = [10, 60, 150, 260];

  let cases = 0, agree = 0, fine = 0, fineCases = 0, realCases = 0, complexCases = 0;
  let maxErr = 0;
  const worst = { err: 0 };
  for (const A of gridA) {
    for (const Pp of gridP) {
      for (const th of angles) {
        for (const rho of radii) {
          const T = P(Pp.x + rho * Math.cos(th), Pp.y + rho * Math.sin(th));
          const state = { A, P: Pp, T, options: { names: true, hint: true } };
          const g = C.geometry(state);
          const a = appletCompute(A, Pp, T, C.VIEW.width);
          cases++;
          if (!a) continue;
          if (g.complex) complexCases++; else realCases++;
          const errs = [
            dist(g.C, a.C), dist(g.B, a.B), dist(g.Bp, a.Bp), dist(g.b, a.b), dist(g.bp, a.bp),
            Math.abs(g.r - a.r), Math.abs(g.d - a.d), Math.abs(g.circleP.r - a.circle.r),
            g.complex === a.isComplex ? 0 : 1,
          ];
          const err = Math.max(...errs);
          if (err > maxErr) { maxErr = err; Object.assign(worst, { A, P: Pp, T, err }); }
          // Near tangency (|r - d| tiny) both methods lose half their digits;
          // away from it the agreement must be at rounding level.
          if (err < 1e-6) agree++;
          if (Math.abs(g.r - g.d) > 0.5) {
            fineCases++;
            if (err < 1e-9) fine++;
          }
        }
      }
    }
  }
  check("the core matches the applet's Compute() over the whole grid",
    agree === cases, `${agree}/${cases}, worst ${maxErr} at ${JSON.stringify(worst)}`);
  check("away from tangency the agreement is at rounding level",
    fine === fineCases, `${fine}/${fineCases}`);
  check("the grid really reached both cases", realCases > 0 && complexCases > 0,
    `${realCases} real, ${complexCases} complex`);
}

/* Degenerate positions: P on the line, T = P, and the boundary r = d. */
{
  let agree = 0, total = 0, maxErr = 0;
  const cases = [];
  for (const A of [P(100, 180), P(300, 300)]) {
    for (const Pp of [P(240, 180), P(60, 180), P(400, 180)]) {
      cases.push([A, Pp, P(Pp.x + 50, Pp.y + 50)]); // P on the line, d = 0
      cases.push([A, Pp, P(Pp.x, Pp.y)]);           // T = P, r = 0
      for (const rho of [80, 140]) cases.push([A, Pp, P(Pp.x + rho, Pp.y)]); // r = d exactly
    }
  }
  for (const [A, Pp, T] of cases) {
    const g = C.geometry({ A, P: Pp, T, options: { names: true, hint: true } });
    const a = appletCompute(A, Pp, T, C.VIEW.width);
    total++;
    if (!a) { continue; }
    const err = Math.max(dist(g.B, a.B), dist(g.Bp, a.Bp), dist(g.C, a.C), g.complex === a.isComplex ? 0 : 1);
    maxErr = Math.max(maxErr, err);
    if (err < 1e-9) agree++;
  }
  check("the core and the applet agree at d = 0, r = 0 and r = d", agree === total,
    `${agree}/${total}, worst ${maxErr}`);
}

/* ------------------------------- 3. the page's claims, over the same space */

const rand = rng(20261212);
const all = [];
{
  const gridA = [];
  for (const x of [40, 240, 440]) for (const y of [80, 200, 320]) gridA.push(P(x, y));
  const gridP = [];
  for (const x of [60, 180, 300, 420]) for (const y of [40, 140, 260, 340]) gridP.push(P(x, y));
  const angles = [0, Math.PI / 5, 2 * Math.PI / 5, 3 * Math.PI / 5, 4 * Math.PI / 5,
    Math.PI, 6 * Math.PI / 5, 7 * Math.PI / 5, 8 * Math.PI / 5, 9 * Math.PI / 5];
  const radii = [5, 40, 90, 140, 200, 280];
  for (const A of gridA) for (const Pp of gridP) for (const th of angles) for (const rho of radii) {
    all.push({ A, P: Pp, T: P(Pp.x + rho * Math.cos(th), Pp.y + rho * Math.sin(th)) });
  }
  for (let i = 0; i < 1000; i++) {
    all.push({
      A: P(rand() * 480, rand() * 360),
      P: P(rand() * 480, rand() * 360),
      T: P(rand() * 480, rand() * 360),
    });
  }
}

let footOk = 0, rightAtCOk = 0, rightAtBOk = 0, diffSquaresOk = 0, abOk = 0, quadOk = 0;
let symOk = 0, shadowOk = 0, orderOk = 0, used = 0, realN = 0, complexN = 0, discOk = 0;
let maxClaimErr = 0;
for (const { A, P: Pp, T } of all) {
  const g = C.geometry({ A, P: Pp, T, options: { names: true, hint: true } });
  used++;
  // C is the foot of the perpendicular from P to the line AA.
  const foot = Math.abs(dot(sub(Pp, g.C), sub(g.Ap, A)));
  // B and B' are mirror images about the vertical through P, B on the left.
  const sym = Math.abs(g.B.x + g.Bp.x - 2 * Pp.x) + Math.abs(g.B.y - g.Bp.y);
  const order = g.B.x <= g.Bp.x ? 0 : 1;
  // b, b' are the shadows of B, B' on the line.
  const shadow = Math.abs(g.b.x - g.B.x) + Math.abs(g.b.y - A.y)
    + Math.abs(g.bp.x - g.Bp.x) + Math.abs(g.bp.y - A.y);

  let claimErr = Math.max(foot, sym, order, shadow);
  if (foot < 1e-9) footOk++;
  if (sym < 1e-9) symOk++;
  if (order === 0) orderOk++;
  if (shadow < 1e-9) shadowOk++;

  if (!g.complex) {
    realN++;
    // PB^2 = PC^2 + CB^2, the right angle at C.
    const pyth = Math.abs(g.r * g.r - (g.d * g.d + g.CB * g.CB));
    const right = Math.abs(dot(sub(g.B, g.C), sub(Pp, g.C)));
    // The directed lengths: AB = AC + BC, and the quadratic in x = Ab.
    const ab = Math.abs(g.Ab - (g.AC + (g.b.x - g.C.x)));
    const q = g.Ab * g.Ab + g.quadratic.linear * g.Ab + g.quadratic.constant;
    const q2 = g.Abp * g.Abp + g.quadratic.linear * g.Abp + g.quadratic.constant;
    // The difference of the squares of PB and PC is the square of CB.
    const ds = Math.abs((g.r * g.r - g.d * g.d) - g.CB * g.CB);
    claimErr = Math.max(claimErr, pyth, right, ab, Math.abs(q), Math.abs(q2), ds);
    if (pyth < 1e-9 && right < 1e-9) rightAtCOk++;
    if (ab < 1e-9 && Math.abs(q) < 1e-8 && Math.abs(q2) < 1e-8) quadOk++;
    if (ds < 1e-9) diffSquaresOk++;
  } else {
    complexN++;
    // B is on both circles: the right angle is at B (Thales on diameter PC).
    const onP = Math.abs(dist(Pp, g.B) - g.r);
    const onPC = Math.abs(dist(g.circlePC.c, g.B) - g.circlePC.r);
    const right = Math.abs(dot(sub(Pp, g.B), sub(g.C, g.B)));
    const pyth = Math.abs(g.d * g.d - (g.r * g.r + g.CB * g.CB));
    // The difference of the squares, with the other sign: PC^2 - PB^2 = CB^2.
    const ds = Math.abs((g.d * g.d - g.r * g.r) - g.CB * g.CB);
    const disc = g.discriminant < 0 ? 0 : 1;
    claimErr = Math.max(claimErr, onP, onPC, right, pyth, ds, disc);
    if (onP < 1e-9 && onPC < 1e-9 && right < 1e-9 && pyth < 1e-9) rightAtBOk++;
    if (ds < 1e-9) diffSquaresOk++;
    if (disc === 0) discOk++;
  }
  maxClaimErr = Math.max(maxClaimErr, claimErr);
}

check("C is the foot of the perpendicular from P to the line", footOk === used, `${footOk}/${used}`);
check("B and B' are mirror images in the vertical through P, B on the left",
  symOk === used && orderOk === used, `${symOk}/${used}, ${orderOk}/${used}`);
check("b and b' are the shadows of B and B' on the line", shadowOk === used, `${shadowOk}/${used}`);
check("PB^2 = PC^2 + CB^2 and the right angle is at C (real case)",
  rightAtCOk === realN, `${rightAtCOk}/${realN}`);
check("PB = r and B is on the circle on diameter PC, right angle at B (complex case)",
  rightAtBOk === complexN, `${rightAtBOk}/${complexN}`);
check("the difference of the squares of PB and PC is the square of CB",
  diffSquaresOk === used, `${diffSquaresOk}/${used}`);
check("AB = AC + BC (directed) and Ab, Ab' are the roots of x^2 - 2AC x + (AC^2+d^2-r^2)",
  quadOk === realN, `${quadOk}/${realN}`);
check("the discriminant r^2 - d^2 has the sign the picture shows",
  (realN > 0 && complexN > 0 && discOk === complexN) || used === 0,
  `real ${realN}, complex ${complexN}, negative ${discOk}`);
check("every claim holds at every position", maxClaimErr < 1e-8, `worst ${maxClaimErr}`);

/* -------- the page's quadratic with AC = PB = b/2 and PC = sqrt(a) --------- */

{
  let realRoots = 0, realCases = 0, complexPair = 0, complexCases = 0;
  let maxErr = 0;
  for (const { P: Pp, T } of all.slice(0, 3000)) {
    const r = dist(Pp, T);
    const lineY = 200;
    // A is on the circle through B: AC = PB.  C = (P.x, lineY).
    const A = P(Pp.x - r, lineY);
    const g = C.geometry({ A, P: Pp, T, options: { names: true, hint: true } });
    const b = 2 * g.r, a = g.d * g.d;
    if (!g.complex) {
      realCases++;
      const e1 = Math.abs(g.Ab * g.Ab - b * g.Ab + a);
      const e2 = Math.abs(g.Abp * g.Abp - b * g.Abp + a);
      maxErr = Math.max(maxErr, e1, e2);
      if (e1 < 1e-8 && e2 < 1e-8) realRoots++;
    } else {
      complexCases++;
      // No real root: the discriminant b^2/4 - a = r^2 - d^2 is negative, and
      // the roots are r +/- i sqrt(d^2 - r^2), whose real part is AC.
      const disc = b * b / 4 - a;
      const re = b / 2, im = Math.sqrt(-disc);
      const e = Math.abs(re - g.AC) + Math.abs(im - Math.sqrt(g.d * g.d - g.r * g.r))
        + (disc < 0 ? 0 : 1);
      maxErr = Math.max(maxErr, e);
      if (e < 1e-8) complexPair++;
    }
  }
  check("with AC = PB, the page's x^2 - bx + a = 0 has Ab and Ab' as roots (real case)",
    realRoots === realCases, `${realRoots}/${realCases}, worst ${maxErr}`);
  check("... and in the complex case its roots are the conjugate pair r +/- i*sqrt(d^2-r^2)",
    complexPair === complexCases, `${complexPair}/${complexCases}`);
}

/* ------- Wallis' mean proportional: on the circle with diameter AC ------- */

{
  let ok = 0;
  const total = 500;
  let maxErr = 0;
  for (let i = 0; i < total; i++) {
    const M = P(rand() * 400 + 40, rand() * 300 + 30);
    const R = rand() * 150 + 20;
    const t = rand() * Math.PI;
    const A = P(M.x - R, M.y);
    const Cc = P(M.x + R, M.y);
    const Pp = P(M.x + R * Math.cos(t), M.y - R * Math.sin(t));
    const B = P(Pp.x, M.y); // the foot of P on AC
    const err = Math.abs(dist(B, Pp) ** 2 - dist(A, B) * dist(B, Cc));
    maxErr = Math.max(maxErr, err);
    if (err < 1e-8) ok++;
  }
  check("Wallis' mean proportional BP^2 = AB*BC on the circle with diameter AC",
    ok === total, `${ok}/${total}, worst ${maxErr}`);
}

done("wallis-complex");
