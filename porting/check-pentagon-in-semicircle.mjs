#!/usr/bin/env node
"use strict";

/*
 * Logic test for pentagon-in-semicircle/pentagon-in-semicircle-core.js.
 *
 *   node porting/check-pentagon-in-semicircle.mjs
 *
 * Three things happen here:
 *  1. a second, literal transcription of the applet's init() angle ranges,
 *     GeoSDoub.NearestPoint / Intersect, CircleOnDiameter and
 *     CTKMoveableDoub.UpdateLocation is compared with the core on thousands
 *     of positions, including its 0.1 and |det| < 1 quirks;
 *  2. the page's claims are checked over a grid of the whole valid parameter
 *     range (17^3 pictures) plus 4,000 random pictures: the Simson collinearity,
 *     the foot I on AB, the half-angle claim, the arc sums, the two cyclic
 *     quadrilaterals and Solution 2's subtraction;
 *  3. edges: coincident handles, a drag through O, options and the page-added
 *     reset, and the convexity guard for points dragged below the diameter.
 *
 * Solution 2 on the page is *not* true as written: angle RCB can be the
 * supplement of angle QYR, so PQY + SRY - RCB comes out negative. The check
 * asserts the corrected acute-angle form and records that counterexamples
 * really occur.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pentagon-in-semicircle/pentagon-in-semicircle-core.js", "PentagonInSemicircleCore");

const PI = Math.PI;
const W = 600, H = 500, cx = 300, cy = 375, r = 250;
const AA = { x: cx - r, y: cy };
const BB = { x: cx + r, y: cy };
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const norm = (p) => Math.hypot(p.x, p.y);
const near = (p, q, tol = 1e-8) =>
  Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const close = (a, b, tol = 1e-8) =>
  (Number.isNaN(a) && Number.isNaN(b)) ||
  (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
const angleAt = (u, v, w) => {
  const a = sub(u, v), b = sub(w, v), d = norm(a) * norm(b);
  return d ? Math.acos(Math.max(-1, Math.min(1, dot(a, b) / d))) : NaN;
};
const acute = (p, q, s, t) => {
  const a = sub(q, p), b = sub(t, s), d = norm(a) * norm(b);
  return d ? Math.acos(Math.max(-1, Math.min(1, Math.abs(dot(a, b) / d)))) : NaN;
};
const onCircle = (a) => ({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) });
const lerp = (lo, hi, t) => lo + (hi - lo) * t;
const deg = (a) => (a * 180) / PI;

/* ------------------------------ second transcription of the applet's methods */

/** PentagonInSemicircleCanvas.init(): the three literal angle expressions. */
function appletInit(rand) {
  const tz = 0.7853981633974483 * (1 + rand() / 2);
  const tx = 2.356194490192345 + rand() * PI / 8;
  const ty = 2.356194490192345 + rand() * PI / 8 - PI / 8;
  return {
    X: onCircle(tx), Y: onCircle(ty), Z: onCircle(tz),
    showNames: false, showHint: false, showPremise: false,
    explored: false, moves: 0,
  };
}

/** GeoSDoub.NearestPoint(y, u, v), with its SqDist(u,v) < 0.1 early return. */
function appletFoot(y, u, v) {
  const dx = v.x - u.x, dy = v.y - u.y;
  if (dx * dx + dy * dy < 0.1) return { x: y.x, y: y.y };
  const t = ((y.x - u.x) * dx + (y.y - u.y) * dy) / (dx * dx + dy * dy);
  return { x: u.x + t * dx, y: u.y + t * dy };
}

/** GeoSDoub.Intersect: the four-point line form, |det| < 1 -> NaN. */
function appletIntersect(p, q, u, v) {
  const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
  const a2 = u.y - v.y, b2 = v.x - u.x, c2 = u.x * v.y - u.y * v.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** CTKGeometryPlus.Midpoint and CircleOnDiameter (sum of two distances / 2). */
function appletCircleOnDiameter(p, q) {
  const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  return {
    center: m,
    radius: (norm(sub(m, p)) + norm(sub(m, q))) / 2,
  };
}

/** PentagonInSemicircleCanvas.Compute(): the six feet and four circles. */
function appletCompute(s) {
  const P = appletFoot(s.Y, AA, s.X);
  const Q = appletFoot(s.Y, BB, s.X);
  const R = appletFoot(s.Y, AA, s.Z);
  const S = appletFoot(s.Y, BB, s.Z);
  return {
    P, Q, R, S,
    I: appletIntersect(P, Q, R, S),
    C: appletIntersect(AA, s.Z, BB, s.X),
    circles: {
      YX: appletCircleOnDiameter(s.Y, s.X),
      YZ: appletCircleOnDiameter(s.Y, s.Z),
      YA: appletCircleOnDiameter(s.Y, AA),
      YB: appletCircleOnDiameter(s.Y, BB),
    },
  };
}

/** CTKMoveableDoub.UpdateLocation with no grab defect: radial projection. */
function appletDrag(p, dx, dy) {
  const raw = { x: p.x + dx, y: p.y + dy };
  const d = sub(raw, { x: cx, y: cy });
  const distance = norm(d);
  return { x: cx + d.x * r / distance, y: cy + d.y * r / distance };
}

/* ---------------------------------------------------- 1. the opening picture */

{
  equal("the applet's fixed diameter and center", [C.A, C.B, C.O, C.RADIUS], [AA, BB, { x: cx, y: cy }, r]);
  const rand = rng(17);
  let inRange = 0, matches = 0;
  const inside = (s) => ["X", "Y", "Z"].every((n) => {
    const t = C.polarAngle(s[n]);
    return t >= C.RANGE[n][0] - 1e-12 && t <= C.RANGE[n][1] + 1e-12;
  });
  for (let k = 0; k < 2000; k++) {
    if (inside(appletInit(rand))) inRange++;
    if (inside(C.start(rand))) matches++; // a different stream; only the ranges matter
  }
  check("all three initial points land on the expected arc thirds", inRange === 2000, `${inRange}/2000`);
  check("the core's random opener uses the same arc thirds", matches === 2000, `${matches}/2000`);

  // With the same random stream the two transcriptions must agree exactly.
  const seq = [];
  for (let k = 0; k < 900; k++) seq.push(rng(31 + k)());
  let i = 0;
  let same = 0;
  for (let k = 0; k < 300; k++) {
    const f = () => seq[i++];
    const a = appletInit(f); i -= 3;
    const b = C.start(f);
    if (["X", "Y", "Z"].every((n) => near(a[n], b[n], 1e-9))) same++;
  }
  check("the second transcription of init matches the core point for point", same === 300, `${same}/300`);
}

/* --------------------------- 2. a second transcription on thousands of boards */

{
  const rand = rng(2027);
  let feet = 0, circles = 0, intersections = 0, nanMatches = 0;
  for (let k = 0; k < 4000; k++) {
    const s = C.start(rand);
    // Half the boards are reached by dragging, so arbitrary (even invalid)
    // circle positions are covered too.
    if (k % 2) {
      const name = C.HANDLES[k % 3];
      const moved = C.movePoint(s, name, { x: lerp(10, 590, rand()), y: lerp(10, 490, rand()) });
      s.X = moved ? moved.X : s.X;
      s.Y = moved ? moved.Y : s.Y;
      s.Z = moved ? moved.Z : s.Z;
    }
    const a = appletCompute(s), b = C.compute(s);
    if (["P", "Q", "R", "S"].every((n) => near(a[n], b[n], 1e-7))) feet++;
    if (near(a.I, b.I, 1e-6) && near(a.C, b.C, 1e-6)) intersections++;
    if (Number.isNaN(a.I.x) === Number.isNaN(b.I.x) &&
        Number.isNaN(a.C.x) === Number.isNaN(b.C.x)) nanMatches++;
    if (Object.keys(a.circles).every((n) =>
      near(a.circles[n].center, b.circles[n].center, 1e-9) &&
      close(a.circles[n].radius, b.circles[n].radius, 1e-9))) circles++;
  }
  check("all four perpendicular feet match the applet's NearestPoint", feet === 4000, `${feet}/4000`);
  check("I and C match the applet's Intersect", intersections === 4000, `${intersections}/4000`);
  check("NaN cutoffs agree with the applet's determinant test", nanMatches === 4000, `${nanMatches}/4000`);
  check("the four hint circles match CircleOnDiameter", circles === 4000, `${circles}/4000`);

  // The SqDist(u,v) < 0.1 quirk: the "nearest point" is Y itself.
  const short = { x: 400, y: 200 };
  const nearPair = { x: 100, y: 100 };
  const u2 = { x: nearPair.x + 0.2, y: nearPair.y + 0.1 };
  check("the applet's 0.1 short circuit returns Y for a tiny line",
    near(appletFoot(short, nearPair, u2), short) &&
    near(C.nearestPoint(short, nearPair, u2), short));
  const longPair = { x: 100, y: 100 };
  const u3 = { x: 500, y: 400 };
  check("outside that quirk the foot is the projection",
    near(appletFoot(short, longPair, u3), C.nearestPoint(short, longPair, u3)) &&
    !near(C.nearestPoint(short, longPair, u3), short));
}

/* --------------------------------------- 3. every valid configuration on a grid */

function validBoards() {
  const out = [];
  const N = 17;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      for (let k = 0; k < N; k++) {
        const X = lerp(C.RANGE.X[0], C.RANGE.X[1], (i + 0.5) / N);
        const Y = lerp(C.RANGE.Y[0], C.RANGE.Y[1], (j + 0.5) / N);
        const Z = lerp(C.RANGE.Z[0], C.RANGE.Z[1], (k + 0.5) / N);
        out.push(C.atAngles({ X, Y, Z }));
      }
    }
  }
  const rand = rng(7331);
  for (let k = 0; k < 4000; k++) {
    out.push(C.atAngles({
      X: lerp(C.RANGE.X[0], C.RANGE.X[1], rand()),
      Y: lerp(C.RANGE.Y[0], C.RANGE.Y[1], rand()),
      Z: lerp(C.RANGE.Z[0], C.RANGE.Z[1], rand()),
    }));
  }
  return out;
}

{
  const boards = validBoards();
  let convex = 0, simson = 0, foot = 0, collinear = 0, pis = 0, cyclic = 0, decomposed = 0;
  let arcsOk = 0, addAngles = 0, inscribeds = 0, supp = 0, corrected = 0, signedFailures = 0;
  let maxSimson = 0, maxPis = 0, maxArc = 0;
  let example = null;
  for (const s of boards) {
    const g = C.compute(s);
    const half = C.centralAngle(s) / 2;
    const a = C.arcs(s);
    const errSimson = Math.abs(C.acuteAngle(g.P, g.Q, g.R, g.S) - half);
    const errPis = Math.abs(C.angle(g.P, g.I, g.S) - half);
    maxSimson = Math.max(maxSimson, errSimson);
    maxPis = Math.max(maxPis, errPis);
    if (C.isConvex(s)) convex++;
    if (errSimson < 1e-7) simson++;
    if (Math.abs(g.I.y - cy) < 1e-6) foot++;
    if (Math.abs(cross(sub(g.P, g.I), sub(g.Q, g.I))) < 1e-6 &&
        Math.abs(cross(sub(g.R, g.I), sub(g.S, g.I))) < 1e-6) collinear++;
    if (errPis < 1e-7) pis++;
    if (Math.abs(C.angle(g.P, g.I, s.Y) - C.angle(g.P, AA, s.Y)) < 1e-7 &&
        Math.abs(C.angle(g.S, g.I, s.Y) - C.angle(g.S, BB, s.Y)) < 1e-7) cyclic++;
    if (Math.abs(C.angle(g.P, g.I, g.S) -
      (C.angle(g.P, g.I, s.Y) + C.angle(g.S, g.I, s.Y))) < 1e-7) decomposed++;
    const arcErr = Math.abs(a.AY + a.BY - a.AX - a.BZ - a.XZ) +
      Math.abs(a.AY + a.BY - PI);
    maxArc = Math.max(maxArc, arcErr);
    if (arcErr < 1e-12) arcsOk++;
    const xay = C.angle(s.X, AA, s.Y), zby = C.angle(s.Z, BB, s.Y);
    if (Math.abs(xay + zby - half) < 1e-7) addAngles++;
    const pxy = C.angle(g.P, s.X, s.Y), szy = C.angle(g.S, s.Z, s.Y);
    if (Math.abs(C.angle(g.P, g.Q, s.Y) - pxy) < 1e-7 &&
        Math.abs(C.angle(g.S, g.R, s.Y) - szy) < 1e-7) inscribeds++;
    const qyr = C.angle(g.Q, s.Y, g.R), rcb = C.angle(g.R, g.C, BB);
    if (Math.abs(qyr - rcb) < 1e-7 || Math.abs(qyr + rcb - PI) < 1e-7) supp++;
    const signed = C.angle(g.P, g.Q, s.Y) + C.angle(g.S, g.R, s.Y) - rcb;
    if (Math.abs(Math.abs(signed) - half) < 1e-7) corrected++;
    if (signed < -1e-7) { signedFailures++; example ??= { signed, half, rcb, qyr }; }
  }
  const n = boards.length;
  check(`the page's convex pentagon is valid on the whole grid (${n} boards)`, convex === n, `${convex}/${n}`);
  check("P, Q, I and R, S, I are collinear (Simson)", collinear === n, `${collinear}/${n}`);
  check("I is the foot of the perpendicular from Y to AB", foot === n, `${foot}/${n}`);
  check("the acute angle of PQ and RS is half of XOZ", simson === n, `${simson}/${n}, max error ${maxSimson.toExponential(2)}`);
  check("angle PIS is half of XOZ", pis === n, `${pis}/${n}, max error ${maxPis.toExponential(2)}`);
  check("angle PIY = PAY and SIY = SBY (cyclic quadrilaterals)", cyclic === n, `${cyclic}/${n}`);
  check("angle PIS splits into PIY plus SIY", decomposed === n, `${decomposed}/${n}`);
  check("arc(XZ) = arc(AY) + arc(BY) - arc(AX) - arc(BZ)", arcsOk === n && maxArc < 1e-12, `${arcsOk}/${n}, max error ${maxArc.toExponential(2)}`);
  check("angle XAY + angle ZBY = half of XOZ", addAngles === n, `${addAngles}/${n}`);
  check("angle PQY = PXY and angle SRY = SZY", inscribeds === n, `${inscribeds}/${n}`);
  check("QYR and RCB are equal or supplementary", supp === n, `${supp}/${n}`);
  check("Solution 2 holds after taking the acute (absolute) difference", corrected === n, `${corrected}/${n}`);
  check("the page's signed Solution 2 really fails for some pentagons", signedFailures > 0,
    `${signedFailures}/${n} negative; example ${JSON.stringify(example)}`);
}

/* ------------------------------------------------------ 4. drag, options, edges */

{
  const rand = rng(99);
  let matches = 0, radiusOk = 0;
  for (let k = 0; k < 3000; k++) {
    const s = C.start(rand);
    const name = C.HANDLES[k % 3];
    const dx = lerp(-400, 400, rand()), dy = lerp(-400, 400, rand());
    const want = appletDrag(s[name], dx, dy);
    const got = C.movePoint(s, name, add(s[name], { x: dx, y: dy }));
    if (got && near(got[name], want, 1e-8)) matches++;
    if (got && Math.abs(Math.hypot(got[name].x - cx, got[name].y - cy) - r) < 1e-8) radiusOk++;
  }
  check("dragging matches CTKMoveableDoub's radial projection", matches === 3000, `${matches}/3000`);
  check("a dragged handle stays on the circle", radiusOk === 3000, `${radiusOk}/3000`);

  const s = C.atAngles({});
  check("dragging through O is refused, not turned into NaN", C.movePoint(s, "Y", { x: cx, y: cy }) === null);
  check("an unknown handle or option is refused", C.movePoint(s, "W", s.Y) === null && C.setOption(s, "nope", true) === null);
  const shown = C.setOption(C.setOption(C.setOption(s, "showNames", true), "showHint", true), "showPremise", true);
  check("the three applet checkboxes are all independent",
    shown.showNames && shown.showHint && shown.showPremise &&
    !s.showNames && !s.showHint && !s.showPremise);
  check("an illustration has no win or loss, only a finished exploration",
    C.result(s) === null && C.result(shown) === "done" &&
    C.result(C.movePoint(s, "X", { x: 200, y: 100 })) === "done");
  const reset = C.reset(shown, rng(4));
  check("the page-added New picture keeps the display options and clears exploration",
    !reset.explored && reset.moves === shown.moves + 1 &&
    reset.showNames && reset.showHint && reset.showPremise &&
    ["X", "Y", "Z"].every((n) => near(reset[n], C.pointAt(C.polarAngle(reset[n])))));

  const below = C.movePoint(s, "Y", { x: cx, y: cy + r });
  check("a handle dragged below the diameter breaks the convex premise",
    !C.isConvex(below) && C.describe(below).includes("no longer run in order"));
  const coincident = C.atAngles({ X: 3 * PI / 8, Y: 3 * PI / 8, Z: 3 * PI / 8 });
  let threw = false;
  try { C.compute(coincident); C.residuals(coincident); C.describe(coincident); } catch { threw = true; }
  check("coincident handles never throw", !threw);
  check("the status text names the angle the page asks for", C.describe(s).includes("Angle XOZ"));
  check("angle measures are in degrees, rounded to two places",
    /meet at \d+\.\d\d°/.test(C.describe(s)));
  check("the grid sweep really covers the applet's whole angle ranges",
    close(deg(C.RANGE.X[1] - C.RANGE.X[0]), 22.5, 1e-9) &&
    close(deg(C.RANGE.Y[1] - C.RANGE.Y[0]), 22.5, 1e-9) &&
    close(deg(C.RANGE.Z[1] - C.RANGE.Z[0]), 22.5, 1e-9));
}

done("pentagon-in-semicircle");
