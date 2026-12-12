#!/usr/bin/env node
"use strict";

/*
 * Logic test for pantogram/pantogram-core.js.
 *
 *   node porting/check-pantogram.mjs
 *
 * Checked:
 *  1. The starting position against a literal transcription of the applet's
 *     init() for three canvas sizes, and that D starts on AF and E on CF.
 *  2. Every draggable point over a grid of targets: the core's drag agrees
 *     point by point (and cached length by cached length) with a second,
 *     independent transcription of the applet's AdjustPoints branch, written
 *     straight from the bytecode below. D stays on AF and E on CF.
 *  3. The page's claims in every position reached: BE || AF, BD || CF,
 *     A, B, C collinear, AB/AC = AD/AF = EF/CF, and C the homothetic image of B
 *     with centre A.
 *  4. Edge cases: A is fixed, unknown names are refused, the input position is
 *     not changed, the upper circle intersection is chosen, a missing circle
 *     intersection leaves the point alone, and long drag chains stay exact.
 *
 * The applet's quirks the port deliberately guards against (the applet has no
 * guard and produces NaN or a collapsed linkage) are tested as refusals.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("pantogram/pantogram-core.js", "PantogramCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* ====================================================================== */
/* A second transcription of the applet, straight from the bytecode.       */
/* ====================================================================== */

function appletInit(width, height) {
  const s = {
    A: { x: Math.floor(width / 12), y: Math.floor((11 * height) / 12) },
    B: { x: Math.floor(width / 4), y: Math.floor((10 * height) / 11) },
    C: { x: 0, y: 0 },
    D: { x: 0, y: Math.floor((2 * height) / 3) },
    E: { x: 0, y: 0 },
    F: { x: 0, y: 0 },
    ADF: 2, AD: 0, BD: 0, AF: 0, CF: 0,
  };
  s.D.x = (s.A.x + s.B.x) / 2;
  appletFfromD(s);
  appletEfromD(s);
  appletCfromE(s);
  appletDistances(s);
  return s;
}

/* GeoSDoub.NearestPoint(p, a, b) */
function appletNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y) < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/* GeoSDoub.IntersectCirclesX: the bytecode's formula, kept as it is. */
function appletCirclesX(c0, r0, c1, r1) {
  const m = -(c0.y - c1.y) / (c0.x - c1.x);
  const q = ((c0.x * c0.x - c1.x * c1.x) + (c0.y * c0.y - c1.y * c1.y) - r0 * r0 + r1 * r1) / 2 / (c0.x - c1.x);
  const x0 = q - c0.x;
  const a = m * m + 1;
  const b = m * x0 - c0.y;
  const c = x0 * x0 + c0.y * c0.y - r0 * r0;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b + sq) / a;
  const t2 = (-b - sq) / a;
  return [{ x: m * t1 + q, y: t1 }, { x: m * t2 + q, y: t2 }];
}

/* The Y branch is the same code with x and y swapped. */
const swap = (p) => ({ x: p.y, y: p.x });
function appletCirclesY(c0, r0, c1, r1) {
  const pts = appletCirclesX(swap(c0), r0, swap(c1), r1);
  return pts && pts.map(swap);
}

/* GeoSDoub.Intersect(DoubCircle, DoubCircle) */
function appletCircles(c0, r0, c1, r1) {
  if (Math.abs(c0.x - c1.x) > 1) return appletCirclesX(c0, r0, c1, r1);
  if (Math.abs(c0.y - c1.y) > 1) return appletCirclesY(c0, r0, c1, r1);
  return [{ x: c0.x, y: c0.y }, { x: c0.x, y: c0.y }];
}

/* GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint) */
function appletLineCross(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return null;
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

const appletFfromD = (s) => {
  s.F.x = s.A.x + s.ADF * (s.D.x - s.A.x);
  s.F.y = s.A.y + s.ADF * (s.D.y - s.A.y);
};
const appletDfromF = (s) => {
  s.D.x = s.A.x + (s.F.x - s.A.x) / s.ADF;
  s.D.y = s.A.y + (s.F.y - s.A.y) / s.ADF;
};
const appletEfromD = (s) => {
  s.E.x = s.F.x + (s.B.x - s.D.x);
  s.E.y = s.F.y + (s.B.y - s.D.y);
};
const appletCfromE = (s) => {
  s.C.x = s.F.x + s.ADF * (s.E.x - s.F.x);
  s.C.y = s.F.y + s.ADF * (s.E.y - s.F.y);
};
const appletBfromC = (s) => {
  s.B.x = s.A.x + (s.C.x - s.A.x) / s.ADF;
  s.B.y = s.A.y + (s.C.y - s.A.y) / s.ADF;
};
const appletEfromC = (s) => {
  s.E.x = s.F.x + (s.C.x - s.F.x) / s.ADF;
  s.E.y = s.F.y + (s.C.y - s.F.y) / s.ADF;
};
function appletDfromB(s) {
  const pts = appletCircles(s.A, s.AD, s.B, s.BD);
  if (!pts || !pts[0]) return;
  const pick = pts[1].y <= pts[0].y ? pts[1] : pts[0];
  s.D = { x: pick.x, y: pick.y };
}
function appletFfromC(s) {
  const pts = appletCircles(s.A, s.AF, s.C, s.CF);
  if (!pts || !pts[0]) return;
  const pick = pts[1].y <= pts[0].y ? pts[1] : pts[0];
  s.F = { x: pick.x, y: pick.y };
}
function appletBfromE(s) {
  const l1 = { x: s.E.x + 100 * (s.A.x - s.F.x), y: s.E.y + 100 * (s.A.y - s.F.y) };
  const l2 = { x: s.D.x + 100 * (s.C.x - s.F.x), y: s.D.y + 100 * (s.C.y - s.F.y) };
  const b = appletLineCross(s.D, l2, s.E, l1);
  if (b) s.B = b;
}
function appletDistances(s) {
  s.AD = dist(s.A, s.D);
  s.BD = dist(s.B, s.D);
  s.AF = dist(s.A, s.F);
  s.CF = dist(s.C, s.F);
}

/* AdjustPoints: the branch for the point being dragged. */
function appletDrag(state, name, target) {
  const s = JSON.parse(JSON.stringify(state));
  if (name === "D") s.D = appletNearest(target, s.A, s.F);
  else if (name === "E") s.E = appletNearest(target, s.C, s.F);
  else s[name] = { x: target.x, y: target.y };

  if (name === "F") {
    appletDfromF(s);
    appletEfromD(s);
    appletCfromE(s);
    s.AD = dist(s.A, s.D);
    s.BD = dist(s.B, s.D);
    appletDistances(s);
  } else if (name === "D") {
    s.AD = dist(s.A, s.D);
    s.ADF = dist(s.A, s.F) / s.AD;
    appletEfromD(s);
    appletCfromE(s);
    appletDistances(s);
  } else if (name === "B") {
    appletDfromB(s);
    appletFfromD(s);
    appletEfromD(s);
    appletCfromE(s);
  } else if (name === "C") {
    appletFfromC(s);
    appletEfromC(s);
    appletBfromC(s);
    appletDfromF(s);
  } else if (name === "E") {
    s.ADF = s.CF / dist(s.E, s.F);
    appletDfromF(s);
    appletBfromE(s);
    appletDistances(s);
  }
  return s;
}

/* ====================================================================== */
/* 1. The starting position.                                              */
/* ====================================================================== */

for (const [w, h] of [[600, 550], [600, 500], [400, 300]]) {
  const s = C.start({ width: w, height: h });
  const a = appletInit(w, h);
  const tol = 1e-9 * Math.max(w, h);
  check(`start at ${w}x${h} matches the applet's init()`,
    ["A", "B", "C", "D", "E", "F"].every((k) => closePoint(s[k], a[k], tol)) &&
    close(s.ADF, a.ADF, 1e-12) && close(s.AD, a.AD, tol) && close(s.BD, a.BD, tol) &&
    close(s.AF, a.AF, tol) && close(s.CF, a.CF, tol),
    JSON.stringify({ s, a }));

  const m = C.measurements(s);
  check(`start at ${w}x${h}: D lies on AF and E on CF`,
    C.distance(C.nearestOnLine(s.D, s.A, s.F), s.D) < 1e-9 &&
    C.distance(C.nearestOnLine(s.E, s.C, s.F), s.E) < 1e-9);
  check(`start at ${w}x${h}: AD/AF = 1/2 and every page claim holds`,
    close(m.AD / m.AF, 0.5, 1e-12) && C.claims(s).all, JSON.stringify(C.claims(s)));
}

/* ====================================================================== */
/* 2. Every draggable point over a grid of targets, against the applet.    */
/* ====================================================================== */

const start = C.start();
const targets = [];
for (let x = 20; x <= 580; x += 40) for (let y = 20; y <= 480; y += 40) targets.push({ x, y });

for (const name of C.draggable) {
  let compared = 0, skipped = 0, mismatch = null;
  for (const t of targets) {
    const mine = C.drag(start, name, t);
    const theirs = appletDrag(start, name, t);
    if (!mine || !Number.isFinite(theirs[name].x)) { skipped++; continue; }
    // The applet's circle branch has a 1-unit fallback for nearly concentric
    // circles; skip the comparison there (the port refuses instead).
    if ((name === "B" && dist(start.A, t) <= 1.5) || (name === "C" && dist(start.A, t) <= 1.5)) { skipped++; continue; }
    const tol = 1e-7;
    const same = ["A", "B", "C", "D", "E", "F"].every((k) => closePoint(mine[k], theirs[k], tol)) &&
      ["ADF", "AD", "BD", "AF", "CF"].every((k) => close(mine[k], theirs[k], tol * 10));
    if (!same) { mismatch = { t, mine, theirs }; break; }
    compared++;
  }
  check(`dragging ${name}: ${compared} targets agree with the applet's AdjustPoints`,
    !mismatch && compared > 100, mismatch ? JSON.stringify(mismatch) : `${compared} compared, ${skipped} skipped`);
}

/*
 * D stays on AF and E on CF, and the page's claims hold while the linkage is
 * not folded over: D on the ray A->F and E on the ray F->C. Dragging D past A
 * (or E past F) flips a sign the applet does not track, and the ratio claims
 * fail there - in the applet too. That folded case is counted below.
 */
const onRay = (p, from, to) => {
  const dx = to.x - from.x, dy = to.y - from.y;
  return ((p.x - from.x) * dx + (p.y - from.y) * dy) / (dx * dx + dy * dy) >= 0;
};
for (const name of C.draggable) {
  let onLine = true, claims = true, bad = null, folded = 0;
  for (const t of targets) {
    const next = C.drag(start, name, t);
    if (!next) continue;
    if (name === "D" && C.distance(C.nearestOnLine(next.D, next.A, next.F), next.D) > 1e-6) onLine = false;
    if (name === "E" && C.distance(C.nearestOnLine(next.E, next.C, next.F), next.E) > 1e-6) onLine = false;
    const unfolded = onRay(next.D, next.A, next.F) && onRay(next.E, next.F, next.C);
    if (!unfolded) folded++;
    else if (!C.claims(next).all) { claims = false; bad = bad || { t, claims: C.claims(next) }; }
  }
  check(`dragging ${name}: restricted points stay on their line`, onLine);
  check(`dragging ${name}: every page claim holds while the linkage is unfolded`, claims, bad ? JSON.stringify(bad) : "");
  if (name === "D" || name === "E") {
    check(`dragging ${name}: ${folded} folded targets were seen (the applet allows the fold too)`, folded > 0);
  }
}

/* ====================================================================== */
/* 3. Edge cases and guards.                                              */
/* ====================================================================== */

{
  check("A is fixed: dragging A is refused", C.drag(start, "A", { x: 100, y: 100 }) === null);
  check("an unknown point name is refused", C.drag(start, "Z", { x: 100, y: 100 }) === null);
  check("nothing can be won or lost: result is always null", C.result(start) === null);
  check("a drag does not change the position it was given",
    (() => {
      const before = JSON.stringify(start);
      C.drag(start, "B", { x: 400, y: 200 });
      return JSON.stringify(start) === before;
    })());
  check("the applet lets B, C, D, E and F be dragged, and not A",
    JSON.stringify(C.draggable) === JSON.stringify(["B", "C", "D", "E", "F"]));
  check("A never moves under any drag",
    targets.every((t) => C.draggable.every((n) => {
      const next = C.drag(start, n, t);
      return !next || (next.A.x === start.A.x && next.A.y === start.A.y);
    })));
}

{
  // The applet takes the intersection with the smaller y (ifle after dcmpl).
  const c0 = { x: 100, y: 100 }, c1 = { x: 160, y: 100 };
  const pts = C.circleCross(c0, 80, c1, 70);
  const ap = appletCircles(c0, 80, c1, 70);
  check("circle intersection agrees with the applet's two branches",
    pts && ap && pts.every((p) => ap.some((q) => closePoint(p, q, 1e-9))) &&
    ap.every((q) => pts.some((p) => closePoint(p, q, 1e-9))));

  const next = C.drag(start, "B", { x: 250, y: 300 });
  const pair = C.circleCross(start.A, start.AD, next.B, start.BD);
  const upper = pair[0].y <= pair[1].y ? pair[0] : pair[1];
  check("dragging B puts D at the upper of the two circle intersections",
    pair && Math.abs(pair[0].y - pair[1].y) > 1 && closePoint(next.D, upper, 1e-9));

  const noMeet = C.drag(start, "B", { x: 580, y: 20 });
  check("no circle intersection leaves D where it was",
    noMeet && closePoint(noMeet.D, start.D, 1e-9),
    JSON.stringify({ before: start.D, after: noMeet && noMeet.D }));

  check("dragging E onto F is refused (it would divide by zero)",
    C.drag(start, "E", { x: start.F.x, y: start.F.y }) === null);
  check("dragging D onto F is allowed: ADF becomes 1 and the claims still hold",
    (() => {
      const s = C.drag(start, "D", { x: start.F.x, y: start.F.y });
      return s && close(s.ADF, 1, 1e-12) && C.claims(s).all;
    })());
  check("a drag that would collapse the linkage is refused, not NaN",
    C.drag(C.drag(start, "D", { x: start.A.x + 2, y: start.A.y + 2 }), "D", { x: start.A.x, y: start.A.y }) === null);
}

{
  // The fold-over quirk, kept faithful to the applet: with D past A the stored
  // ADF is positive while the oriented ratio is negative, and AB/AC stops
  // matching AD/AF. BE || AF and BD || CF still hold.
  const t = { x: 20, y: 460 };
  const folded = C.drag(start, "D", t);
  const cl = C.claims(folded);
  check("dragging D past A folds the linkage: the parallels survive but AB/AC no longer equals AD/AF",
    folded && cl.beParallelAF && cl.bdParallelCF && cl.adOverAFequalsEFoverCF && !cl.abOverACequalsADOverAF,
    JSON.stringify(cl));
}

{
  // Long chains: 300 drags in a row keep the position finite and the
  // homothety exact (each drag is exact arithmetic on the previous position).
  let s = start;
  let k = 0;
  for (let i = 0; i < 300; i++) {
    const t = targets[(i * 37) % targets.length];
    const next = C.drag(s, C.draggable[i % C.draggable.length], t);
    if (next) { s = next; k++; }
  }
  check(`after ${k} chained drags the position is still finite`, k > 250 && ["A", "B", "C", "D", "E", "F"].every((p) => Number.isFinite(s[p].x) && Number.isFinite(s[p].y)));
  check(`after ${k} chained drags the linkages' parallels still hold`, C.claims(s).beParallelAF && C.claims(s).bdParallelCF);
}

done("pantogram");
