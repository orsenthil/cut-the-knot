#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-prelim-2/tri-prelim-2-core.js.
 *
 *   node porting/check-tri-prelim-2.mjs
 *
 * Checked:
 *  1. The starting triangle against a second, literal transcription of
 *     TriPrelim2Canvas.init (its loop, its sin/cos, its (i+1)%3 index) for
 *     several board sizes, and P = 0.7 A + 0.3 C, M = centroid.
 *  2. The whole drawing against a second, literal transcription of DrawLines:
 *     GeoSDoub.GetParallelTo (p + 100 (a-b)) and GeoSDoub.Intersect exactly as
 *     the bytecode computes it, determinant guard included.  Compared on a
 *     generic grid and on an exhaustive integer grid of triangles, cevian
 *     points and P weights.
 *  3. Every claim the picture makes, numerically: the closing side is parallel
 *     to AB, its ends are on CA and CB at the same level, with M at the
 *     centroid that level is exactly (5 + t)/8, the centroid divides each
 *     median 2 : 1, the cevian feet are the side midpoints, and for any M the
 *     three cevians concur there (Ceva's product is 1).
 *  4. The applet's drawing quirks: the six vertex-to-foot segments lie on the
 *     triangle's sides, and toggling "Show Cevians" changes no geometry.
 *  5. The dragging rules: P keeps its weight when a vertex moves, and moving P
 *     stores the projection on AC.  A demo has no win or loss.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tri-prelim-2/tri-prelim-2-core.js", "TriPrelim2Core");

const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => Boolean(p && q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const finitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const along = (a, b, t) => ({ x: a.x * t + b.x * (1 - t), y: a.y * t + b.y * (1 - t) });
const stateOf = (A, B, Cc, M, u, showCevians = false) => ({
  A: { ...A }, B: { ...B }, C: { ...Cc }, M: { ...M }, u, showCevians,
});

/* ------------------------------------------------------------------------ */
/* 1. the applet's init(), transcribed literally from the bytecode           */
/* ------------------------------------------------------------------------ */

function appletInit(width, height) {
  const theta = 2.0943951023931953;
  const X0 = width / 2.0;
  const Y0 = (height * 2.0) / 3.0;
  const R = Math.min(X0, Y0) / 2.0;
  const points = [];
  for (let i = 0; i < 3; i++) {
    const j = i - 1;
    const px = X0 + R * Math.sin(theta * j);
    const py = Y0 - R * Math.cos(theta * j);
    points[(i + 1) % 3] = { x: px, y: py };
  }
  return { A: points[0], B: points[1], C: points[2] };
}

for (const [w, h] of [[460, 300], [400, 250], [375, 260], [800, 600]]) {
  const app = appletInit(w, h);
  const s = C.start({ width: w, height: h });
  check(`start ${w}x${h}: A matches the applet`, closePoint(s.A, app.A, 1e-12));
  check(`start ${w}x${h}: B and C match the applet`, closePoint(s.B, app.B, 1e-12) && closePoint(s.C, app.C, 1e-12));
  check(`start ${w}x${h}: P = 0.7 A + 0.3 C`, closePoint(C.pointP(s), along(app.A, app.C, 0.7), 1e-12));
  check(`start ${w}x${h}: M is the centroid`,
    closePoint(s.M, { x: (app.A.x + app.B.x + app.C.x) / 3, y: (app.A.y + app.B.y + app.C.y) / 3 }, 1e-12));
}

/* ------------------------------------------------------------------------ */
/* 2. DrawLines, transcribed literally: GeoSDoub.GetParallelTo and .Intersect */
/* ------------------------------------------------------------------------ */

/* GetParallelTo(p, a, b) = p + 100 (a - b), exactly as the bytecode adds it. */
function appletParallel(p, a, b) {
  return { x: p.x + 100.0 * (a.x - b.x), y: p.y + 100.0 * (a.y - b.y) };
}

/* GeoSDoub.Intersect(p, q, r, s), exactly as the bytecode computes it. */
function appletIntersect(p, q, r, s) {
  const a = p.y - q.y;
  const b = q.x - p.x;
  const c = p.x * q.y - p.y * q.x;
  const d = r.y - s.y;
  const e = s.x - r.x;
  const f = r.x * s.y - r.y * s.x;
  const det = a * e - b * d; // the determinant
  const xn = b * f - c * e;
  const yn = c * d - a * f;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: xn / det, y: yn / det };
}

/* TriPrelim2Canvas.DrawLines, statement by statement. */
function appletDrawLines(A, B, Cc, M, P) {
  let L2 = appletParallel(P, A, B);
  L2 = appletIntersect(P, L2, B, Cc);
  let L3 = appletParallel(L2, Cc, M);
  L3 = appletIntersect(L2, L3, A, B);
  const q1 = L2, q2 = L3;
  L2 = appletParallel(P, Cc, M);
  L2 = appletIntersect(P, L2, A, B);
  const r1 = L2;
  let L4 = appletParallel(L2, M, A);
  L4 = appletIntersect(L4, L2, B, Cc);
  L2 = L4;
  const r2 = L2;
  L4 = appletParallel(L2, M, B);
  L4 = appletIntersect(L2, L4, A, Cc);
  L2 = L4;
  const r3 = L2;
  L4 = appletParallel(L3, M, B);
  L4 = appletIntersect(L4, L3, A, Cc);
  L3 = L4;
  const s1 = L3;
  L4 = appletParallel(L3, M, A);
  L4 = appletIntersect(L4, L3, B, Cc);
  L3 = L4;
  const s2 = L3;
  return { q1, q2, r1, r2, r3, s1, s2, closing: [r3, s2] };
}

/* TriPrelim2Canvas.DrawCevians, statement by statement. */
function appletCevians(A, B, Cc, M) {
  const X2 = appletIntersect(A, M, B, Cc);
  const X3 = appletIntersect(B, M, Cc, A);
  const X4 = appletIntersect(Cc, M, A, B);
  return {
    X2, X3, X4,
    sides: [[A, X3], [A, X4], [B, X2], [B, X4], [Cc, X2], [Cc, X3]],
    cevians: [[A, X2], [B, X3], [Cc, X4]],
    spokes: [[A, M], [B, M], [Cc, M]],
  };
}

const NAMES = ["q1", "q2", "r1", "r2", "r3", "s1", "s2"];
const TOL = 1e-7;

/**
 * Compare the core with the literal transcription for one position.  Where
 * the applet's absolute determinant guard refuses a line the core still draws
 * it, so a NaN applet value is counted as guardOnly; everywhere else the two
 * must agree point by point.
 */
function compareOne(A, B, Cc, M, u, tally) {
  const s = stateOf(A, B, Cc, M, u);
  const P = C.pointP(s);
  const app = appletDrawLines(A, B, Cc, M, P);
  const mine = C.construction(s);
  for (const name of NAMES) {
    const a = app[name], m = mine[name];
    if (finitePoint(a)) {
      if (!closePoint(m, a, TOL)) tally.mismatches.push(`${name} at u=${u}: applet ${JSON.stringify(a)} core ${JSON.stringify(m)}`);
      else tally.agreed++;
    } else if (!m) {
      tally.bothUndefined++;
    } else {
      tally.guardOnly++;
    }
  }
}
const newTally = () => ({ agreed: 0, bothUndefined: 0, guardOnly: 0, mismatches: [] });

/* Generic grid: four triangles, three cevian points, eleven weights. */
const TRIANGLES = [
  [[0, 0], [6, 0], [1.5, 4.5]],
  [[0, 0], [5, 1], [1, 4]],
  [[0, 0], [4, 0], [2, 1]],
  [[326, 172], [148, 88], [230, 44]],
];
const MS = [
  [2.0, 1.0],
  [1.0, 2.5],
  [-1.0, 0.7],
];
{
  const t = newTally();
  let cases = 0;
  for (const [a, b, c] of TRIANGLES) {
    for (const m of MS) {
      for (let k = 0; k <= 10; k++) {
        compareOne({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }, { x: c[0], y: c[1] }, { x: m[0], y: m[1] }, k / 10, t);
        cases++;
      }
    }
  }
  check(`DrawLines agrees with the bytecode on ${t.agreed} points over ${cases} generic positions`,
    t.mismatches.length === 0, t.mismatches[0] || "");
  check("the applet's determinant guard never fires on the generic grid", t.guardOnly === 0, `${t.guardOnly} points`);
}

/* Exhaustive integer grid: A=(0,0), B=(6,0), C and M in a 5x5 box, 5 weights. */
{
  const t = newTally();
  let cases = 0;
  for (let cx = 1; cx <= 5; cx++) {
    for (let cy = 1; cy <= 5; cy++) {
      for (let mx = 0; mx <= 4; mx++) {
        for (let my = 0; my <= 4; my++) {
          for (const u of [0, 0.25, 0.5, 0.75, 1]) {
            compareOne({ x: 0, y: 0 }, { x: 6, y: 0 }, { x: cx, y: cy }, { x: mx, y: my }, u, t);
            cases++;
          }
        }
      }
    }
  }
  check(`DrawLines agrees with the bytecode over the ${cases}-position integer grid (${t.agreed} points)`,
    t.mismatches.length === 0, t.mismatches[0] || "");
  /* The applet's directions are 100x the sides, so an integer grid has
     |det| either 0 or at least 10000: its guard only fires when truly parallel. */
  check("on the integer grid the applet refuses only truly parallel lines", t.guardOnly === 0, `${t.guardOnly} points`);
}

/* ------------------------------------------------------------------------ */
/* 3. the page's claims, numerically                                        */
/* ------------------------------------------------------------------------ */

const rand = rng(20261212);
const randomTriangle = () => [
  { x: 40 + 360 * rand(), y: 60 + 180 * rand() },
  { x: 40 + 360 * rand(), y: 60 + 180 * rand() },
  { x: 40 + 360 * rand(), y: 20 + 80 * rand() },
];

/* "The two points of intersection ... lie on a line parallel to the base" -
   the sibling exercise; the closing side here is the same statement. */
{
  let worst = 0, worstLevel = 0, cases = 0;
  for (let k = 0; k < 60; k++) {
    const [A, B, Cc] = randomTriangle();
    const M = { x: (A.x + B.x + Cc.x) / 3, y: (A.y + B.y + Cc.y) / 3 };
    for (let j = 0; j <= 8; j++) {
      const s = stateOf(A, B, Cc, M, j / 8);
      const m = C.measurements(s);
      if (!m.closing) continue;
      cases++;
      const d = sub(m.closing[1], m.closing[0]);
      const base = sub(B, A);
      const sin = Math.abs(cross(d, base)) / (Math.hypot(d.x, d.y) * Math.hypot(base.x, base.y));
      worst = Math.max(worst, sin);
      worstLevel = Math.max(worstLevel, Math.abs(m.levelAC - m.expectedLevel), Math.abs(m.levelBC - m.expectedLevel));
    }
  }
  check(`the closing side is parallel to AB in all ${cases} random positions`, worst < 1e-9, `worst sin ${worst}`);
  check("with M at the centroid both ends are at level (5 + t)/8 on CA and CB", worstLevel < 1e-9, `worst error ${worstLevel}`);
}

/* DrawCevians: the core's feet against the bytecode's. */
{
  let agreed = 0, mismatched = 0, cases = 0;
  for (const [a, b, c] of TRIANGLES) {
    for (const m of MS) {
      for (const u of [0, 0.3, 0.7, 1]) {
        const s = stateOf({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }, { x: c[0], y: c[1] }, { x: m[0], y: m[1] }, u, true);
        const app = appletCevians(s.A, s.B, s.C, s.M);
        const mine = C.construction(s).cevians;
        if (!mine) continue;
        cases++;
        for (const k of ["X2", "X3", "X4"]) {
          if (!finitePoint(app[k])) continue;
          if (closePoint(mine[k], app[k], TOL)) agreed++;
          else mismatched++;
        }
      }
    }
  }
  check(`DrawCevians agrees with the bytecode on ${agreed} feet over ${cases} positions`, mismatched === 0 && agreed > 0);
}

/* The closing side stays parallel to AB for any cevian point M. */
{
  let worst = 0, cases = 0;
  for (let k = 0; k < 40; k++) {
    const [A, B, Cc] = randomTriangle();
    const M = { x: 20 + 400 * rand(), y: 10 + 260 * rand() };
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const m = C.measurements(stateOf(A, B, Cc, M, u));
      if (!m.closing) continue;
      cases++;
      const d = sub(m.closing[1], m.closing[0]);
      const base = sub(B, A);
      worst = Math.max(worst, Math.abs(cross(d, base)) / (Math.hypot(d.x, d.y) * Math.hypot(base.x, base.y)));
    }
  }
  check(`the closing side is parallel to AB for arbitrary M too (${cases} positions)`, worst < 1e-9, `worst sin ${worst}`);
}

/* The centroid divides each median 2 : 1, and its cevian feet are midpoints. */
{
  let ok = true, feetOk = true, ceva = true, cases = 0;
  for (let k = 0; k < 40; k++) {
    const [A, B, Cc] = randomTriangle();
    const M = { x: (A.x + B.x + Cc.x) / 3, y: (A.y + B.y + Cc.y) / 3 };
    const s = stateOf(A, B, Cc, M, 0.7, true);
    const m = C.measurements(s);
    cases++;
    ok = ok && close(m.medianRatioAM, 2, 1e-9) && close(m.medianRatioBM, 2, 1e-9) && close(m.medianRatioCM, 2, 1e-9);
    const { X2, X3, X4 } = m.cevians;
    feetOk = feetOk &&
      close(Math.hypot(X2.x - B.x, X2.y - B.y), Math.hypot(X2.x - Cc.x, X2.y - Cc.y), 1e-9) &&
      close(Math.hypot(X3.x - Cc.x, X3.y - Cc.y), Math.hypot(X3.x - A.x, X3.y - A.y), 1e-9) &&
      close(Math.hypot(X4.x - A.x, X4.y - A.y), Math.hypot(X4.x - B.x, X4.y - B.y), 1e-9);
    /* Ceva's product, in lengths: (B X2 / X2 C)(C X3 / X3 A)(A X4 / X4 B) = 1. */
    const product =
      (Math.hypot(X2.x - B.x, X2.y - B.y) / Math.hypot(X2.x - Cc.x, X2.y - Cc.y)) *
      (Math.hypot(X3.x - Cc.x, X3.y - Cc.y) / Math.hypot(X3.x - A.x, X3.y - A.y)) *
      (Math.hypot(X4.x - A.x, X4.y - A.y) / Math.hypot(X4.x - B.x, X4.y - B.y));
    ceva = ceva && close(product, 1, 1e-9);
  }
  check(`the centroid divides all three medians 2 : 1 (${cases} triangles)`, ok);
  check(`the centroid's cevian feet are the side midpoints (${cases} triangles)`, feetOk);
  check(`Ceva's product is 1 for the centroid's cevians (${cases} triangles)`, ceva);
}

/* For any cevian point M the three cevians concur at M, even off the centroid. */
{
  let ok = true, cases = 0;
  for (let k = 0; k < 40; k++) {
    const [A, B, Cc] = randomTriangle();
    const M = { x: 20 + 400 * rand(), y: 10 + 260 * rand() };
    const s = stateOf(A, B, Cc, M, 0.3, true);
    ok = ok && C.claims(s).ceviansConcurrent === true;
    cases++;
  }
  check(`the three cevians always pass through M (${cases} random M)`, ok);
}

/* The six vertex-to-foot segments of DrawCevians lie on the triangle's sides. */
{
  const A = { x: 0, y: 0 }, B = { x: 6, y: 0 }, Cc = { x: 1.5, y: 4.5 };
  const M = { x: 2.2, y: 1.4 };
  const cev = appletCevians(A, B, Cc, M);
  const onSide = [[Cc], [B], [Cc], [A], [B], [A]]
    .every(([other], i) => {
      const [v, f] = cev.sides[i];
      return Math.abs(cross(sub(f, v), sub(other, v))) < 1e-9;
    });
  check("the six extra segments of DrawCevians lie on the sides (a harmless quirk)", onSide);
}

/* The drawn ring closes and its directions pair up as the bytecode says. */
{
  const A = { x: 0, y: 0 }, B = { x: 5, y: 1 }, Cc = { x: 1, y: 4 };
  const M = { x: 2, y: 1.7 };
  const ring = C.construction(stateOf(A, B, Cc, M, 0.3)).ring;
  check("all eight ring points are defined", ring.every(finitePoint));
  const dirs = [
    [Cc, M], // q2 -> q1 is parallel to CM
    [A, B],  // q1 -> P
    [Cc, M], // P -> r1
    [M, A],  // r1 -> r2
    [M, B],  // r2 -> r3
    [A, B],  // r3 -> s2 (the closing side)
    [M, A],  // s2 -> s1
    [M, B],  // s1 -> q2
  ];
  const parallelOk = dirs.every(([p, q], i) => {
    const e = sub(ring[(i + 1) % ring.length], ring[i]);
    return Math.abs(cross(e, sub(q, p))) < 1e-9 * (1 + Math.hypot(e.x, e.y));
  });
  check("each ring side is parallel to its expected line (CM, AB, CM, MA, MB, AB, MA, MB)", parallelOk);
}

/* Toggling the checkbox changes no geometry. */
{
  const s = C.start();
  const off = C.construction(s);
  const on = C.construction(C.toggleCevians(s));
  check('"Show Cevians" only adds the cevians: the parallels are identical',
    NAMES.every((n) => closePoint(off[n], on[n], 0)) && off.cevians === null && on.cevians !== null);
}

/* ------------------------------------------------------------------------ */
/* 4. the dragging rules and the end of a play                              */
/* ------------------------------------------------------------------------ */

{
  const s = C.start();
  const moved = C.withVertex(s, "C", { x: 200, y: 60 });
  check("moving a vertex keeps P's weight on AC (the applet's m_T)",
    close(moved.u, 0.7, 0) && closePoint(C.pointP(moved), along(moved.A, moved.C, 0.7), 1e-12));
  const dragged = C.withP(s, { x: 100, y: 260 });
  const nearest = (() => {
    const d = sub(s.C, s.A), len2 = d.x * d.x + d.y * d.y;
    const t = ((100 - s.A.x) * d.x + (260 - s.A.y) * d.y) / len2;
    return { x: s.A.x + d.x * t, y: s.A.y + d.y * t };
  })();
  check("moving P stores the projection on AC", closePoint(C.pointP(dragged), nearest, 1e-12));
  check("P stays on the line AC after the drag", Math.abs(cross(sub(C.pointP(dragged), s.A), sub(s.C, s.A))) < 1e-9);
  check("a demo has no win or loss", C.result(s) === null && C.result(C.toggleCevians(s)) === null);
}

done("tri-prelim-2");
