#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-and-radical-center/ortho-and-radical-center-core.js.
 *
 *   node porting/check-ortho-and-radical-center.mjs
 *
 * The page says: for a cyclic quadrilateral ABCD, with O the centre of its
 * circle, K the second intersection of the circles AOD and BOC, L = AC ∩ BD
 * and M = AB ∩ CD, the lines KM and KO are perpendicular. It adds that AB need
 * not be a diameter and that the two inequalities BM < AM and CM < DM can be
 * dropped, and its proof puts L on KM via a radical centre of three circles.
 * Sections 2 and 3 check those claims on thousands of configurations.
 *
 * Section 4 is a second, literal transcription of the applet's arithmetic from
 * javap -c -p (OrthoAndRadicalCenterCanvas.init/Compute/GetCircle/Other and
 * GeoSDoub.FindCircumcenter/Intersect/IntersectCirclesX/Y). It is compared with
 * the core over random and grid configurations, including the six guards.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "ortho-and-radical-center/ortho-and-radical-center-core.js",
  "OrthoAndRadicalCenterCore");
const D = C.dist;

/** A state whose four points sit at the given angles of the guide circle. */
function atAngles(angles, options) {
  const s = C.start(options || {});
  const points = { ...s.points };
  ["A", "B", "C", "D"].forEach((name, i) => {
    points[name] = C.fromCircle(s.center, s.radius, angles[i]);
  });
  return { ...s, points };
}

/** Independent cross-product intersection of two lines (no pixel threshold). */
function inter(p, q, u, v) {
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const r = { x: q.x - p.x, y: q.y - p.y };
  const t = { x: v.x - u.x, y: v.y - u.y };
  const den = cross(r, t);
  if (!(Math.abs(den) > 1e-9)) return null;
  const w = { x: u.x - p.x, y: u.y - p.y };
  const k = cross(w, t) / den;
  return { x: p.x + r.x * k, y: p.y + r.y * k };
}

/** Reflection of O in the line of the two circle centres: the ideal second
 *  intersection of two circles that both pass through O. */
function idealK(center, c, d) {
  const r = { x: d.center.x - c.center.x, y: d.center.y - c.center.y };
  const len = Math.hypot(r.x, r.y);
  if (!(len > 0)) return null;
  const t = ((center.x - c.center.x) * r.x + (center.y - c.center.y) * r.y) / (len * len);
  const foot = { x: c.center.x + t * r.x, y: c.center.y + t * r.y };
  return { x: 2 * foot.x - center.x, y: 2 * foot.y - center.y };
}

/** The circle through three points, by solving the perpendicular bisectors. */
function circum(a, b, c) {
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const m = mid(a, b), n = mid(b, c);
  const d1 = { x: b.y - a.y, y: a.x - b.x };
  const d2 = { x: c.y - b.y, y: b.x - c.x };
  const hit = inter({ x: m.x - d1.x, y: m.y - d1.y }, { x: m.x + d1.x, y: m.y + d1.y },
    { x: n.x - d2.x, y: n.y - d2.y }, { x: n.x + d2.x, y: n.y + d2.y });
  if (!hit) return null;
  const r = D(hit, a);
  return { center: hit, radius: r };
}

/** Independent angle and collinearity residuals, straight from the points. */
function rightAngle(a, b, c) {
  const u = { x: a.x - b.x, y: a.y - b.y }, v = { x: c.x - b.x, y: c.y - b.y };
  const un = Math.hypot(u.x, u.y), vn = Math.hypot(v.x, v.y);
  if (!(un > 0 && vn > 0)) return NaN;
  return Math.abs((u.x * v.x + u.y * v.y) / (un * vn));
}
function collinearity(a, b, c) {
  const u = { x: a.x - c.x, y: a.y - c.y }, v = { x: b.x - c.x, y: b.y - c.y };
  const un = Math.hypot(u.x, u.y), vn = Math.hypot(v.x, v.y);
  if (!(un > 0 && vn > 0)) return NaN;
  return Math.abs((u.x * v.y - u.y * v.x) / (un * vn));
}
function concyclic(a, b, c, d) {
  const circle = circum(a, b, c);
  if (!circle || !(circle.radius > 0)) return NaN;
  return Math.abs(D(circle.center, d) - circle.radius) / circle.radius;
}

/* ----------------------------------------------------- 1. the applet's setup */

{
  equal("the page's applet size", [C.DEFAULT_WIDTH, C.DEFAULT_HEIGHT], [450, 400]);
  const s = C.start({});
  equal("A is at width/4 and 3*height/5", s.points.A, { x: 112, y: 240 });
  equal("B mirrors A across the circle's centre", s.points.B, { x: 338, y: 240 });
  equal("the circle has centre O and radius (B.x-A.x)/2", [s.center, s.radius],
    [{ x: 225, y: 240 }, 113]);
  ["A", "B", "C", "D"].forEach((name) => check(name + " starts on the circle",
    Math.abs(D(s.points[name], s.center) - s.radius) < 1e-12));
  C.START_ANGLES.forEach((angle, i) => {
    const p = C.fromCircle(s.center, s.radius, angle);
    const name = i === 0 ? "C" : "D";
    check(name + " starts at the applet's FromCircle angle",
      D(s.points[name], p) < 1e-12);
  });
  check("A and B start fixed", s.fixedAB && C.movePoint(s, "A", { x: 300, y: 100 }) === s);
  const freed = C.setFixedAB(s, false);
  const moved = C.movePoint(freed, "A", { x: 250, y: 100 });
  check("Free A, B lets A move", moved !== freed && moved.points.A.x !== s.points.A.x);
  check("a dragged point stays on the circle",
    Math.abs(D(moved.points.A, moved.center) - moved.radius) < 1e-12);
  check("a drag towards O is ignored", C.movePoint(freed, "C", moved.center) === freed);
  check("an unknown handle is ignored", C.movePoint(freed, "X", { x: 1, y: 1 }) === freed);
  check("Reset keeps the board size and the A/B lock",
    JSON.stringify(C.reset(freed)) === JSON.stringify(freed) &&
    JSON.stringify(C.reset(s)) === JSON.stringify(s));
  check("start does not share its points with a later state",
    C.movePoint(freed, "C", { x: 338, y: 240 }).points.C !== s.points.C);
}

/* ------------------------------------------------ 2. the page's own claims */

/** Collect the theorem's quantities for one configuration. */
function claims(s) {
  const r = C.compute(s);
  if (r.skipped || !r.K || !r.M || !r.L ||
      ![r.K.x, r.K.y, r.M.x, r.M.y, r.L.x, r.L.y].every(Number.isFinite)) return null;
  const p = s.points;
  const circleABK = circum(p.A, r.K, p.B);
  const circleCDK = circum(p.C, r.K, p.D);
  const given = { center: s.center, radius: s.radius };
  const M = r.M;
  const power = (c, x) => D(c.center, x) ** 2 - c.radius ** 2;
  const scale = s.radius * s.radius;
  const q = {
    r,
    // K collapsing onto O (within the applet's one-pixel test) means Other()
    // returns O itself; that is a degenerate frame, not a theorem counterexample.
    angle: rightAngle(s.center, r.K, r.M),
    collinear: collinearity(r.K, r.L, r.M),
    cyclicABLK: concyclic(p.A, p.B, r.L, r.K),
    cyclicCDKL: concyclic(p.C, p.D, r.K, r.L),
    cyclicADKO: concyclic(p.A, p.D, r.K, s.center),
    coreAgrees: Math.abs(C.rightAngleError(r) - rightAngle(s.center, r.K, r.M)) < 1e-12 &&
      Math.abs(C.collinearError(r) - collinearity(r.K, r.L, r.M)) < 1e-12,
    ideal: idealK(s.center, r.circleC, r.circleD),
    radical: !!circleABK && !!circleCDK &&
      Math.abs(power(given, M) - power(circleABK, M)) < 1e-7 * scale &&
      Math.abs(power(given, M) - power(circleCDK, M)) < 1e-7 * scale &&
      Math.abs(power(circleABK, M) - power(circleCDK, M)) < 1e-7 * scale,
    notDiameter: D(p.A, p.B) < 2 * s.radius - 1,
    brokeAM: D(M, p.B) >= D(M, p.A),
    brokeCM: D(M, p.C) >= D(M, p.D),
  };
  // A frame is drawn by the applet, but it is only usable as a theorem test
  // when Other really found a distinct K and every circle is well defined.
  q.usable = D(r.K, s.center) > 5 && !!r.circleC && !!r.circleD &&
    [r.circleC.center, r.circleD.center].every((o) => Number.isFinite(o.x) && Number.isFinite(o.y)) &&
    [q.angle, q.collinear, q.cyclicABLK, q.cyclicCDKL, q.cyclicADKO].every(Number.isFinite);
  return q;
}

{
  const s = C.start({});
  const q = claims(s);
  check("the starting diagram reaches Compute", !!q && q.usable);
  check("KO is perpendicular to KM on the starting diagram", q.angle < 1e-9);
  check("L lies on KM on the starting diagram", q.collinear < 1e-9);
  check("ABLK and CDKL are cyclic on the starting diagram",
    q.cyclicABLK < 1e-9 && q.cyclicCDKL < 1e-9);
  check("M is the radical centre on the starting diagram", q.radical);
  check("the original inequalities hold on the starting diagram",
    !q.brokeAM && !q.brokeCM);
}

{
  const random = rng(20261128);
  let tried = 0, usable = 0, angle = true, collinear = true, cyclic = true;
  let radical = true, kMatches = true, core = true, notDiameter = 0, brokeBoth = 0, brokeEither = 0;
  let maxAngle = 0, maxCollinear = 0, collapsed = 0;
  for (let t = 0; t < 2600; t++) {
    const q = claims(atAngles([0, 1, 2, 3].map(() => random() * 2 * Math.PI)));
    if (!q) continue;
    tried++;
    if (!q.usable) { collapsed++; continue; }
    usable++;
    maxAngle = Math.max(maxAngle, q.angle);
    maxCollinear = Math.max(maxCollinear, q.collinear);
    angle = angle && q.angle < 1e-7;
    collinear = collinear && q.collinear < 1e-7;
    cyclic = cyclic && q.cyclicABLK < 1e-7 &&
      q.cyclicCDKL < 1e-7 && q.cyclicADKO < 1e-7;
    radical = radical && q.radical;
    core = core && q.coreAgrees;
    kMatches = kMatches && !!q.ideal && D(q.r.K, q.ideal) < 1e-6 * 113;
    if (q.notDiameter) notDiameter++;
    if (q.brokeAM || q.brokeCM) brokeEither++;
    if (q.brokeAM && q.brokeCM) brokeBoth++;
  }
  check("2600 random configurations give many drawn frames", usable > 2200);
  check("KO is perpendicular to KM in every drawn frame", angle);
  check("L lies on KM in every drawn frame", collinear);
  check("ABLK, CDKL and ADKO are cyclic in every drawn frame", cyclic);
  check("M has equal power in all three circles", radical);
  check("the applet's K is the second circle intersection", kMatches);
  check("the core's own error helpers agree with the independent ones", core);
  check("many trials have AB not a diameter", notDiameter > 2000);
  check("many trials violate one or both olympiad inequalities", brokeEither > 1000);
  check("the claim still holds with both inequalities violated", brokeBoth > 300 && angle && collinear);
  check("only a small fraction of frames are degenerate", collapsed < 100);
  check("the measured errors stay tiny on the drawn frames",
    maxAngle < 1e-7 && maxCollinear < 1e-7);
}

{
  // A grid makes the non-diameter cases deliberate: A sits on the right, B
  // runs through the left half of the circle, and C, D sweep the rim. The small
  // angle offset avoids the exact parallel and tangent cases of a round grid.
  const shift = 0.07;
  const aAngles = [0.05, 1.7].map((x) => x + shift);
  const bAngles = [2.3, 3.3, 4.4, 5.3].map((x) => x + shift);
  const cdAngles = [0.4, 1.2, 2.0, 2.8, 3.6, 4.4, 5.2].map((x) => x + shift);
  const dAngles = [0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6].map((x) => x + shift);
  let tried = 0, ok = true, broken = 0;
  for (const a of aAngles) {
    for (const b of bAngles) {
      for (const c of cdAngles) {
        for (const d of dAngles) {
          const q = claims(atAngles([a, b, c, d]));
          if (!q || !q.usable) continue;
        tried++;
        ok = ok && q.angle < 1e-7 && q.collinear < 1e-7 && q.radical &&
          q.cyclicABLK < 1e-7 && q.cyclicCDKL < 1e-7 && q.cyclicADKO < 1e-7;
          if (q.brokeAM || q.brokeCM) broken++;
        }
      }
    }
  }
  check("the angle grid exercises many non-diameter configurations", tried > 300);
  check("the claim holds across the whole angle grid", ok);
  check("the grid also breaks the olympiad inequalities", broken > 20);
}

/* -------------------------- 3. the guards and the applet's own messages ---- */

{
  const s = C.start({});
  const p = s.points;
  check("C too close to D stops Compute",
    C.compute({ ...s, points: { ...p, D: { x: p.C.x + 1, y: p.C.y } } }).skipped);
  check("A too close to B stops Compute",
    C.compute({ ...s, points: { ...p, B: { x: p.A.x + 5, y: p.A.y } } }).skipped);
  check("C too close to A stops Compute",
    C.compute({ ...s, points: { ...p, C: p.A } }).skipped);
  check("D too close to B stops Compute",
    C.compute({ ...s, points: { ...p, D: p.B } }).skipped);
  const blocked = C.compute({ ...s, points: { ...p, D: p.B } });
  check("a skipped frame has no K, L or M",
    blocked.K === null && blocked.L === null && blocked.M === null);
  check("the starting frame is not skipped", !C.compute(s).skipped);
}

/* ------------------- 4. a second transcription of the applet's bytecode --- */

const A = {
  d: (p, q) => Math.hypot(p.x - q.x, p.y - q.y),
};
function aMid(p, q) { return { x: (p.x + q.x) / 2.0, y: (p.y + q.y) / 2.0 }; }
function aIntersect(p, q, u, v) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const d = u.y - v.y, e = v.x - u.x, f = u.x * v.y - u.y * v.x;
  const den = a * e - d * b;
  if (Math.abs(den) < 1.0) return { x: NaN, y: NaN };
  return { x: (b * f - e * c) / den, y: (c * d - f * a) / den };
}
function aGetCircle(p, q, r) {
  const m1 = aMid(p, q), m2 = aMid(q, r);
  const t1 = { x: m1.x + q.y - p.y, y: m1.y - (q.x - p.x) };
  const t2 = { x: m2.x + r.y - q.y, y: m2.y - (r.x - q.x) };
  const center = aIntersect(m1, t1, m2, t2);
  const radius = (A.d(center, p) + A.d(center, q) + A.d(center, r)) / 3.0;
  return { center, radius };
}
function aIntersectCirclesX(a, b) {
  const slope = -(a.center.y - b.center.y) / (a.center.x - b.center.x);
  const B = (a.center.x * a.center.x - b.center.x * b.center.x +
    a.center.y * a.center.y - b.center.y * b.center.y -
    a.radius * a.radius + b.radius * b.radius) / 2.0 / (a.center.x - b.center.x);
  const h = B - a.center.x;
  const qa = slope * slope + 1.0;
  const qb = slope * h - a.center.y;
  const qc = h * h + a.center.y * a.center.y - a.radius * a.radius;
  let disc = qb * qb - qa * qc;
  if (disc < 0.0) return null;
  disc = Math.sqrt(disc);
  const y0 = (-qb + disc) / qa, y1 = (-qb - disc) / qa;
  return [{ x: slope * y0 + B, y: y0 }, { x: slope * y1 + B, y: y1 }];
}
function aIntersectCirclesY(a, b) {
  const slope = -(a.center.x - b.center.x) / (a.center.y - b.center.y);
  const B = (a.center.y * a.center.y - b.center.y * b.center.y +
    a.center.x * a.center.x - b.center.x * b.center.x -
    a.radius * a.radius + b.radius * b.radius) / 2.0 / (a.center.y - b.center.y);
  const h = B - a.center.y;
  const qa = slope * slope + 1.0;
  const qb = slope * h - a.center.x;
  const qc = h * h + a.center.x * a.center.x - a.radius * a.radius;
  let disc = qb * qb - qa * qc;
  if (disc < 0.0) return null;
  disc = Math.sqrt(disc);
  const x0 = (-qb + disc) / qa, x1 = (-qb - disc) / qa;
  return [{ x: x0, y: slope * x0 + B }, { x: x1, y: slope * x1 + B }];
}
function aIntersectCircles(a, b) {
  if (Math.abs(a.center.x - b.center.x) > 1.0) return aIntersectCirclesX(a, b);
  if (Math.abs(a.center.y - b.center.y) > 1.0) return aIntersectCirclesY(a, b);
  return [{ x: a.center.x, y: a.center.y }, { x: a.center.x, y: a.center.y }];
}
function aOther(pts, ref) {
  if (pts === null) return null;
  if (A.d(pts[0], ref) < 1.0) return pts[1];
  return pts[0];
}
/** OrthoAndRadicalCenterCanvas.Compute, with its six dcmpg guards. */
function aCompute(state) {
  const p = state.points, O = state.center;
  if (A.d(p.C, p.D) < 2.0 || A.d(p.A, p.B) < 10.0 ||
      A.d(p.A, p.C) < 2.0 || A.d(p.B, p.C) < 2.0 ||
      A.d(p.A, p.D) < 2.0 || A.d(p.B, p.D) < 2.0) {
    return { skipped: true, K: null, L: null, M: null };
  }
  const circleC = aGetCircle(O, p.B, p.C);
  const circleD = aGetCircle(O, p.A, p.D);
  return {
    skipped: false,
    K: aOther(aIntersectCircles(circleC, circleD), O),
    L: aIntersect(p.A, p.C, p.B, p.D),
    M: aIntersect(p.A, p.B, p.C, p.D),
  };
}
/** OrthoAndRadicalCenterCanvas.init, with the page's integer divisions. */
function aStart(width, height) {
  const w = width, h = height;
  const A0 = { x: Math.trunc(w / 4), y: Math.trunc(h * 3 / 5) };
  const B0 = { x: w - A0.x, y: A0.y };
  const r = (B0.x - A0.x) / 2.0, cx = (A0.x + B0.x) / 2.0, cy = A0.y;
  const from = (angle) => ({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
  return {
    center: { x: cx, y: cy }, radius: r,
    points: { A: A0, B: B0, C: from(-0.39269908169872414), D: from(-1.8849555921538759) },
  };
}

function samePoint(a, b, tol) {
  if (!a || !b) return a === b;
  const ok = (x, y) => (Number.isNaN(x) && Number.isNaN(y)) ||
    (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= tol);
  return ok(a.x, b.x) && ok(a.y, b.y);
}
function sameResult(mine, theirs, tol, center) {
  if (mine.skipped !== theirs.skipped) return false;
  if (mine.skipped) return true;
  // The two circles can be tangent at O, where the discriminant is zero and
  // floating-point rounding decides whether an intersection exists at all.
  // Both a null K and a K within a pixel of O are the same degenerate frame.
  let kAgrees = samePoint(mine.K, theirs.K, tol);
  if (!kAgrees && center) {
    kAgrees = (!mine.K && theirs.K && D(theirs.K, center) < 1) ||
      (!theirs.K && mine.K && D(mine.K, center) < 1);
  }
  return kAgrees && samePoint(mine.L, theirs.L, tol) &&
    samePoint(mine.M, theirs.M, tol);
}

{
  const t = aStart(450, 400);
  check("the second transcription starts at the same A, B, O and radius",
    JSON.stringify(t.points.A) === JSON.stringify(C.start({}).points.A) &&
    JSON.stringify(t.points.B) === JSON.stringify(C.start({}).points.B) &&
    JSON.stringify(t.center) === JSON.stringify(C.start({}).center) &&
    t.radius === C.start({}).radius);
  check("the second transcription starts C and D at the same places",
    ["C", "D"].every((n) => D(t.points[n], C.start({}).points[n]) < 1e-12));
}

{
  const random = rng(778899);
  let agree = true, drawn = 0, skipped = 0;
  for (let i = 0; i < 1400; i++) {
    const s = atAngles([0, 1, 2, 3].map(() => random() * 2 * Math.PI));
    const mine = C.compute(s), theirs = aCompute(s);
    const tol = 1e-6 * s.radius;
    agree = agree && sameResult(mine, theirs, tol, s.center);
    if (mine.skipped) skipped++; else drawn++;
  }
  check("1400 random configurations agree with the applet's Compute", agree);
  check("the random set covers drawn and skipped frames", drawn > 1100 && skipped > 50);
}

{
  let agree = true;
  for (let a = 0; a < 6; a++) {
    for (let b = 0; b < 6; b++) {
      for (let c = 0; c < 6; c++) {
        for (let d = 0; d < 6; d++) {
          const s = atAngles([a, b, c, d].map((k) => k * Math.PI / 3));
          agree = agree && sameResult(C.compute(s), aCompute(s), 1e-6 * s.radius, s.center);
        }
      }
    }
  }
  check("1296 grid configurations agree with the applet's Compute", agree);
}

{
  const s = C.start({});
  check("the starting diagram agrees with the applet's Compute",
    sameResult(C.compute(s), aCompute(s), 1e-6 * s.radius, s.center));
  const degenerate = [
    atAngles([0, Math.PI, 0.01, 0.02]),
    atAngles([0, Math.PI / 2, Math.PI, Math.PI * 1.5]),
    { ...s, points: { ...s.points, D: s.points.C } },
  ];
  check("degenerate configurations agree too",
    degenerate.every((x) => sameResult(C.compute(x), aCompute(x), 1e-5 * x.radius, x.center)));
  check("the second transcription sees the same skipped frames",
    degenerate.filter((x) => aCompute(x).skipped).length ===
    degenerate.filter((x) => C.compute(x).skipped).length);
}

/* ------------------------------------------------- 5. the saved position */

{
  const s = C.start({});
  const p = C.position(s, C.compute(s));
  check("the saved position is plain data for the tutor",
    typeof p.width === "number" && typeof p.radius === "number" &&
    Object.keys(p.points).join() === "A,B,C,D" &&
    Object.values(p.points).every((q) => typeof q.x === "number") &&
    typeof p.fixedAB === "boolean");
  check("the saved position includes K, L and M",
    !!p.K && !!p.L && !!p.M && !!p.center);
  const before = JSON.stringify(s);
  C.position(C.movePoint(C.setFixedAB(s, false), "C", { x: 338, y: 240 }));
  check("computing a position never changes the state", JSON.stringify(s) === before);
}

done("ortho-and-radical-center");
