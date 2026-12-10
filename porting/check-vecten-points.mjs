#!/usr/bin/env node
"use strict";

/*
 * Logic test for vecten-points/vecten-points-core.js.
 *
 *   node porting/check-vecten-points.mjs
 *
 * The page makes two claims: that A T_a, B T_b and C T_c (joining each
 * corner to the centre of the square on the opposite side) have a common
 * point, and that there are two such points, one for outward squares and
 * one for inward squares.  Both are checked on every triangle of a fixed
 * grid (all ordered triples of thirteen board points), on exact special
 * triangles, and on 400 generated ones.  The core is also compared with a
 * second, literal transcription of the applet's own drawing routine:
 * GeoSDoub.Rotate through a quarter turn, FormSquare, DrawSquare returning
 * the crossing of the diagonals, and the three dark-green lines joining
 * opposite centres.  The two implementations share no code.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("vecten-points/vecten-points-core.js", "VectenPointsCore");

/* ------------------------------------------- the applet's own construction */

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// GeoSDoub.Rotate(point, centre, angle, dir), exactly as written there:
// the result is centre-relative, computed coordinate by coordinate.
function rotate(p, centre, angle, dir) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return P(
    p.x + c * (centre.x - p.x) - dir * s * (centre.y - p.y),
    p.y + dir * s * (centre.x - p.x) + c * (centre.y - p.y),
  );
}
// GeoSDoub.Intersect(a, b, c, d): crossing of lines ab and cd.
function intersectLines(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = cross(r, s);
  return P(a.x + r.x * cross(sub(c, a), s) / den,
           a.y + r.y * cross(sub(c, a), s) / den);
}
// FormSquare(p, q, r, s): r and s become the free corners of the square on pq.
function formSquare(p, q) {
  return { r: rotate(p, q, Math.PI / 2, 1), s: rotate(q, p, Math.PI / 2, -1) };
}
// DrawSquare(...) returns the crossing of the two diagonals: the centre.
function squareCentre(p1, p2, p3, p4) {
  return intersectLines(p1, p3, p2, p4);
}
// VectenPointsCanvas.Draw(), point for point.
function appletCompute(a, b, c) {
  const ca = formSquare(a, b);            // Ca, Cb: square on AB
  const bc = formSquare(b, c);            // Ab, Ac: square on BC
  const ab = formSquare(c, a);            // Bc, Ba: square on CA
  const Tc = squareCentre(a, ca.r, ca.s, b);
  const Ta = squareCentre(b, bc.r, bc.s, c);
  const Tb = squareCentre(c, ab.r, ab.s, a);

  const nbSq = formSquare(ca.s, bc.r);    // square on CbAb, near B
  const Nb = squareCentre(bc.r, ca.s, nbSq.r, nbSq.s);
  const ncSq = formSquare(bc.s, ab.r);    // square on AcBc, near C
  const Nc = squareCentre(ab.r, bc.s, ncSq.r, ncSq.s);
  const naSq = formSquare(ab.s, ca.r);    // square on BaCa, near A
  const Na = squareCentre(ca.r, ab.s, naSq.r, naSq.s);

  const green = intersectLines(Ta, Na, Tb, Nb);
  const classic = intersectLines(a, Ta, b, Tb);
  return {
    Ca: ca.r, Cb: ca.s, Ab: bc.r, Ac: bc.s, Bc: ab.r, Ba: ab.s,
    Ta: Ta, Tb: Tb, Tc: Tc, Na: Na, Nb: Nb, Nc: Nc,
    nearA: naSq, nearB: nbSq, nearC: ncSq,
    green: green, classic: classic,
  };
}

/* The inward twin: the same squares built with the opposite quarter turn. */
function inwardVecten(a, b, c) {
  const centre = (p, q) => {
    const o = P(-(q.y - p.y), q.x - p.x); // inward offset for this orientation
    return P((p.x + q.x + o.x) / 2, (p.y + q.y + o.y) / 2);
  };
  // Negating the offset of every centre relative to the outward ones:
  const outward = C.compute(a, b, c);
  const flip = (m, p, q) => P(p.x + q.x - m.x, p.y + q.y - m.y);
  const Ta = flip(outward.Ta, b, c);
  const Tb = flip(outward.Tb, c, a);
  void centre;
  return intersectLines(a, Ta, b, Tb);
}

/* ------------------------------------------------------------- test cases */

const exact = [
  ["equilateral", P(190, 280), P(330, 280), P(260, 280 - 140 * Math.sqrt(3) / 2)],
  ["right isosceles", P(120, 320), P(380, 320), P(120, 80)],
  ["scalene", P(90, 300), P(360, 250), P(200, 90)],
  ["obtuse", P(80, 200), P(420, 320), P(300, 120)],
  ["nearly flat", P(100, 200), P(400, 205), P(250, 225)],
  ["flipped (inward)", P(190, 280), P(260, 280 - 140 * Math.sqrt(3) / 2), P(330, 280)],
];

function usable(a, b, c) {
  const area = Math.abs(cross(sub(b, a), sub(c, a))) / 2;
  return area > 900 && [dist(a, b), dist(b, c), dist(c, a)].every((s) => s > 30);
}

const gridPts = [
  P(70, 60), P(260, 60), P(450, 60),
  P(70, 230), P(260, 245), P(450, 230),
  P(70, 395), P(260, 395), P(450, 395),
  P(165, 150), P(355, 150), P(165, 315), P(355, 315),
];
const cases = exact.map(([name, a, b, c]) => ({ name, a, b, c }));
let gridCount = 0;
for (const a of gridPts) for (const b of gridPts) for (const c of gridPts) {
  if (usable(a, b, c)) { cases.push({ name: `grid-${gridCount++}`, a, b, c }); }
}

const rand = rng(20261210);
for (let i = 0; i < 400; i++) {
  let a, b, c;
  do {
    a = P(40 + rand() * 440, 40 + rand() * 380);
    b = P(40 + rand() * 440, 40 + rand() * 380);
    c = P(40 + rand() * 440, 40 + rand() * 380);
  } while (!usable(a, b, c));
  cases.push({ name: `random-${i}`, a, b, c });
}

/* ------------------------------------------------------------- 1. the core */

{
  const s = C.start({});
  check("start has the three draggable corners", [s.A, s.B, s.C].every((p) => p && Number.isFinite(p.x)));
  check("start is the equilateral triangle of side 140",
    Math.abs(dist(s.A, s.B) - 140) < 1e-9 && Math.abs(dist(s.B, s.C) - 140) < 1e-9 && Math.abs(dist(s.C, s.A) - 140) < 1e-9);
  check("the demo has no result", C.result(s) === null);
  check("a valid start geometry exists", !!C.geometry(s));
  check("the start squares point outward", C.geometry(s).outward === true);
  const moved = C.move(s, "A", { x: 9999, y: -9999 });
  check("dragging clamps a corner to the board", moved.A.x <= C.VIEW.width - C.PAD && moved.A.y >= C.PAD);
  check("dragging marks the picture explored", moved.explored === true && s.explored === false);
  check("an unknown handle is refused", C.move(s, "Z", { x: 1, y: 1 }) === s);
  check("a non-finite drag is refused", C.move(s, "A", { x: NaN, y: 1 }) === s);
  const shifted = C.shift(s, { x: 20, y: -10 });
  check("shifting moves all three corners and keeps their shape",
    Math.abs(dist(shifted.A, shifted.B) - dist(s.A, s.B)) < 1e-9 && shifted.A.x === s.A.x + 20);
  const optioned = C.reset(C.move(s, "B", P(100, 100)));
  check("reset restores the start triangle and keeps explored", optioned.B.x === s.B.x && optioned.explored === true);
  check("collinear corners give no geometry", C.compute(P(100, 100), P(200, 100), P(300, 100)) === null);
  check("coincident corners give no geometry", C.compute(P(100, 100), P(100, 100), P(300, 200)) === null);
  check("outward status names the first Vecten point", /first Vecten/.test(C.describe(s)));
  const flipped = C.move(s, "C", P(260, 390));
  check("flipping the triangle names the second Vecten point", /second Vecten/.test(C.describe(flipped)) && C.geometry(flipped).outward === false);
  const flat = C.move(s, "C", P(260, 280));
  check("a flat triangle is reported plainly", /make a triangle/.test(C.describe(flat)) && C.geometry(flat) === null);
}

/* --------------------------------- 2. the claims, on every case */

function isSquare(p1, p2, p3, p4) {
  const sides = [dist(p1, p2), dist(p2, p3), dist(p3, p4), dist(p4, p1)];
  const right = Math.abs(dot(sub(p2, p1), sub(p4, p1))) < 1e-6 * sides[0] ** 2 + 1e-9;
  const spread = Math.max(...sides) - Math.min(...sides);
  return spread < 1e-7 * sides[0] + 1e-9 && right;
}
function signedSide(p, q, r) { // sign of r relative to directed line p->q
  return Math.sign(cross(sub(q, p), sub(r, p)));
}

function isRightIsosceles(a, b, c) {
  const s = [dist(a, b) ** 2, dist(b, c) ** 2, dist(c, a) ** 2].sort((p, q) => p - q);
  return Math.abs(s[1] - s[0]) < 1e-9 * s[2] && Math.abs(s[2] - 2 * s[0]) < 1e-9 * s[2];
}
function isEquilateral(a, b, c) {
  const s = [dist(a, b), dist(b, c), dist(c, a)];
  return Math.max(...s) - Math.min(...s) < 1e-9 * Math.max(...s);
}

let live = 0, finite = 0, squares = 0, centres = 0, adjacent = 0;
let concur = 0, greenConcur = 0, cornerOnLine = 0, sideTest = 0;
let distinctSecond = 0, coincidentEq = 0, coincidentOther = 0, degenerateSecond = 0;
let special = 0, specialMismatch = 0, applet = 0, appletSpecial = 0;
let maxClaimErr = 0, maxAppletErr = 0;

const allPoints = (g) => [g.Ab, g.Ac, g.Ba, g.Bc, g.Ca, g.Cb, g.Ta, g.Tb, g.Tc,
  g.Na, g.Nb, g.Nc, g.vecten,
  g.cornerFree.nearA.nearP, g.cornerFree.nearA.nearQ, g.cornerFree.nearB.nearP,
  g.cornerFree.nearB.nearQ, g.cornerFree.nearC.nearP, g.cornerFree.nearC.nearQ];

for (const { name, a, b, c } of cases) {
  const g = C.compute(a, b, c);
  const x = appletCompute(a, b, c);
  if (!g) continue;
  live++;

  // The one exception to the page's claim: a right-angled isosceles
  // triangle with the squares pointing in.  One centre lands on the
  // right-angled corner and the other two coincide at the midpoint of
  // the hypotenuse, so there is no single common point.
  const isSpecial = !g.vecten;
  if (isSpecial !== (isRightIsosceles(a, b, c) && !g.outward)) specialMismatch++;
  if (isSpecial) special++;

  if (allPoints(g).every((p) => p === null || (Number.isFinite(p.x) && Number.isFinite(p.y)))) finite++;

  // All six squares really are squares, in drawing order.
  const sqs = [
    [b, g.Ab, g.Ac, c], [c, g.Bc, g.Ba, a], [a, g.Ca, g.Cb, b],
    [g.Ca, g.Ba, g.cornerFree.nearA.nearP, g.cornerFree.nearA.nearQ],
    [g.Ab, g.Cb, g.cornerFree.nearB.nearP, g.cornerFree.nearB.nearQ],
    [g.Bc, g.Ac, g.cornerFree.nearC.nearP, g.cornerFree.nearC.nearQ],
  ];
  if (sqs.every((s) => isSquare(...s))) squares++;

  // Each centre is the crossing of its square's diagonals.
  const diag = (s) => intersectLines(s[0], s[2], s[1], s[3]);
  const centreErr = Math.max(
    dist(diag(sqs[0]), g.Ta), dist(diag(sqs[1]), g.Tb), dist(diag(sqs[2]), g.Tc),
    dist(diag(sqs[3]), g.Na), dist(diag(sqs[4]), g.Nb), dist(diag(sqs[5]), g.Nc),
  );
  maxClaimErr = Math.max(maxClaimErr, centreErr);
  if (centreErr < 1e-6) centres++;

  // Free corners sit next to the corner their subscript names.
  const adjErr = Math.max(
    Math.abs(dist(g.Ab, b) - dist(b, c)), Math.abs(dist(g.Ac, c) - dist(b, c)),
    Math.abs(dist(g.Ba, a) - dist(c, a)), Math.abs(dist(g.Bc, c) - dist(c, a)),
    Math.abs(dist(g.Ca, a) - dist(a, b)), Math.abs(dist(g.Cb, b) - dist(a, b)),
  );
  maxClaimErr = Math.max(maxClaimErr, adjErr);
  if (adjErr < 1e-6) adjacent++;

  // The page's claim: A T_a, B T_b, C T_c have a common point, and the
  // three green centre-to-centre lines pass through the same point.
  if (!isSpecial) {
    const dClassic = Math.max(
      C.distanceToLine(g.vecten, a, g.Ta), C.distanceToLine(g.vecten, b, g.Tb),
      C.distanceToLine(g.vecten, c, g.Tc));
    const pairwise = Math.max(
      dist(g.vecten, intersectLines(b, g.Tb, c, g.Tc)),
      dist(g.vecten, intersectLines(c, g.Tc, a, g.Ta)));
    const dGreen = Math.max(
      C.distanceToLine(g.vecten, g.Ta, g.Na), C.distanceToLine(g.vecten, g.Tb, g.Nb),
      C.distanceToLine(g.vecten, g.Tc, g.Nc));
    maxClaimErr = Math.max(maxClaimErr, dClassic, pairwise, dGreen);
    if (dClassic < 1e-6 && pairwise < 1e-6) concur++;
    if (dGreen < 1e-6) greenConcur++;

    // Each corner-square centre lies on the matching Vecten line.
    const dCorner = Math.max(
      C.distanceToLine(g.Na, a, g.Ta), C.distanceToLine(g.Nb, b, g.Tb),
      C.distanceToLine(g.Nc, c, g.Tc));
    maxClaimErr = Math.max(maxClaimErr, dCorner);
    if (dCorner < 1e-6) cornerOnLine++;
  }

  // Outward means the square centre is on the opposite side of its side
  // from the opposite corner; inward means on the same side.
  const opposite = [
    signedSide(b, c, a) !== signedSide(b, c, g.Ta),
    signedSide(c, a, b) !== signedSide(c, a, g.Tb),
    signedSide(a, b, c) !== signedSide(a, b, g.Tc),
  ];
  if (g.outward ? opposite.every(Boolean) : opposite.every((v) => !v)) sideTest++;

  // The second (inward) point against the first, when both exist.
  if (!isSpecial) {
    const second = inwardVecten(a, b, c);
    if (!Number.isFinite(second.x) || !Number.isFinite(second.y)) {
      if (isRightIsosceles(a, b, c) && g.outward) degenerateSecond++;
      else coincidentOther++;
    } else if (dist(second, g.vecten) > 1e-6) distinctSecond++;
    else if (isEquilateral(a, b, c)) coincidentEq++;
    else coincidentOther++;
  }

  // Second transcription: every named point, both Vecten intersections.
  // In the special case the transcription's intersections are parallel
  // too, which is exactly the agreement being checked there.
  const errs = [
    dist(g.Ab, x.Ab), dist(g.Ac, x.Ac), dist(g.Ba, x.Ba), dist(g.Bc, x.Bc),
    dist(g.Ca, x.Ca), dist(g.Cb, x.Cb),
    dist(g.Ta, x.Ta), dist(g.Tb, x.Tb), dist(g.Tc, x.Tc),
    dist(g.Na, x.Na), dist(g.Nb, x.Nb), dist(g.Nc, x.Nc),
    dist(g.cornerFree.nearA.nearP, x.nearA.r), dist(g.cornerFree.nearA.nearQ, x.nearA.s),
    dist(g.cornerFree.nearB.nearP, x.nearB.r), dist(g.cornerFree.nearB.nearQ, x.nearB.s),
    dist(g.cornerFree.nearC.nearP, x.nearC.r), dist(g.cornerFree.nearC.nearQ, x.nearC.s),
  ];
  if (!isSpecial) errs.push(dist(g.vecten, x.green), dist(g.vecten, x.classic));
  const worst = Math.max(...errs);
  maxAppletErr = Math.max(maxAppletErr, worst);
  if (worst < 1e-6) {
    if (isSpecial) {
      if (!Number.isFinite(x.green.x) || !Number.isFinite(x.classic.x)) appletSpecial++;
    } else applet++;
  }
  void name;
}

{
  const n = cases.length;
  const normal = live - special;
  check(`every exact/grid/generated triangle (${n}) has a geometry`, live === n, `${live}/${n}`);
  check("all computed coordinates are finite (or the missing point is null)", finite === live, `${finite}/${live}`);
  check("all six squares are squares", squares === live, `${squares}/${live}`);
  check("each centre is the crossing of its diagonals", centres === live, `${centres}/${live}`);
  check("each free corner is one side-length from its named corner", adjacent === live, `${adjacent}/${live}`);
  check("the page's claim: ATa, BTb and CTc concur (outside the special case)", concur === normal, `${concur}/${normal}`);
  check("the three green lines pass through the same point", greenConcur === normal, `${greenConcur}/${normal}`);
  check("each corner-square centre lies on its Vecten line", cornerOnLine === normal, `${cornerOnLine}/${normal}`);
  check("outward/inward matches which side the centres fall on", sideTest === live, `${sideTest}/${live}`);
  check("the missing point occurs exactly for inward right-angled isosceles triangles",
    specialMismatch === 0 && special > 0, `${special} special`);
  check("the inward point differs from the outward point, except for the equilateral triangle",
    coincidentOther === 0 && distinctSecond > 0,
    `${distinctSecond} distinct, ${coincidentEq} equilateral-coincident, ${degenerateSecond} inward-degenerate`);
  check(`the claims hold to ${maxClaimErr.toExponential(1)}`, maxClaimErr < 1e-6);
  check(`the core matches the applet transcription within ${maxAppletErr.toExponential(1)}`,
    maxAppletErr < 1e-6 && applet + appletSpecial === live, `${applet} normal + ${appletSpecial} special`);
}

/* ------------------------------------- 3. the two special cases on the page */

{
  // Equilateral: outward and inward centres are mirror images across each
  // side, the three lines are the medians either way, and both Vecten
  // points are the centre.
  const a = P(190, 280), b = P(330, 280), c = P(260, 280 - 140 * Math.sqrt(3) / 2);
  const g = C.compute(a, b, c);
  const second = inwardVecten(a, b, c);
  const centroid = P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
  check("equilateral: the first point is the centre", dist(g.vecten, centroid) < 1e-9);
  check("equilateral: the second point is the same point", dist(second, g.vecten) < 1e-9);

  // Swapping two corners flips the orientation: the flipped triangle's
  // point is exactly the inward point of the original.
  const f = C.compute(a, c, b);
  const originalSecond = inwardVecten(a, b, c);
  check("flipping the triangle gives the inward point",
    f.outward === false && dist(f.vecten, originalSecond) < 1e-9);
  check("flipping an equilateral still gives its centre", dist(f.vecten, centroid) < 1e-9);

  // The inward right-angled isosceles triangle, in board coordinates:
  // T_a falls on A, and T_b and T_c both fall on the midpoint of the
  // hypotenuse, so the inward lines collapse onto one line.
  const ra = P(165, 150), rb = P(355, 150), rc = P(260, 245);
  const rg = C.compute(ra, rb, rc);
  check("inward right-angled isosceles: no single common point", rg !== null && rg.vecten === null && rg.outward === false);
  check("inward right-angled isosceles: Tc is the right-angled corner C",
    dist(rg.Tc, rc) < 1e-9);
  check("inward right-angled isosceles: the other two centres coincide at the hypotenuse midpoint",
    dist(rg.Ta, rg.Tb) < 1e-9 && dist(rg.Ta, C.midpoint(ra, rb)) < 1e-9);
  check("inward right-angled isosceles: status says so plainly",
    /right-angled isosceles/.test(C.describe({ A: ra, B: rb, C: rc, explored: true })));
  // Its outward twin (swap two corners) meets normally.
  const rf = C.compute(ra, rc, rb);
  check("outward right-angled isosceles: the common point exists", rf.vecten !== null && Number.isFinite(rf.vecten.x));
}

done("vecten-points");
