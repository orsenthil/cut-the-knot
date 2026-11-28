#!/usr/bin/env node
"use strict";

/*
 * Logic test for other-twins/other-twins-core.js.
 *
 *   node porting/check-other-twins.mjs
 *
 * The cut-the-knot page makes three exact claims: Archimedes' two circles on
 * the sides of CD are equal; the circle with diameter CD has the area of the
 * arbelos; and the smallest circle enclosing the twins is equal to that big
 * brother. All three are checked at 1001 positions of C, 1000 random drags of
 * A, C and B, and 201 mirrored pairs. A second, literal transcription of
 * ApolloniusCircle.SetCircles/Compute, ComputeOneCircle, AdjustCircles and
 * ComputePointsAndCircles from the Java bytecode runs alongside the core.
 * It also shows the applet's one real deviation: its BigCircle was built with
 * radius |AB|, twice the drawn big arc, so its four circles came out too big.
 *
 * With that radius corrected, the same transcription returns the page's twins
 * and a big brother identical in size to the circle on CD.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("other-twins/other-twins-core.js", "OtherTwinsCore");
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

/* ---------------- a second transcription, straight from the bytecode ------ */

const W = 500, H = 400, M = 30, GAP = 5;
const BASE = Math.floor(H * 5 / 6);
const HALF = Math.min(W, H) / 2 - M;
const AX = W / 2 - HALF, BX = W / 2 + HALF;

/** init(): A=(w/2-(min(w,h)/2-m), 5h/6), B=(w/2+...), C=0.3A+0.7B. */
function appletStart() {
  const A = { x: W / 2 - HALF, y: BASE };
  const B = { x: W / 2 + HALF, y: BASE };
  return { A: A, B: B, C: { x: 0.3 * A.x + 0.7 * B.x, y: A.y } };
}

/** ApolloniusCircle.SetCircles(C0,C1,C2), field for field. */
function setCircles(c0, c1, c2) {
  const CInfo = (c) => c.x * c.x + c.y * c.y - c.r * c.r;
  const A1 = 2 * (c1.x - c0.x);
  const A2 = 2 * (c2.x - c0.x);
  const B1 = 2 * (c1.y - c0.y);
  const B2 = 2 * (c2.y - c0.y);
  const o = CInfo(c0);
  const D1 = o - CInfo(c1);
  const D2 = o - CInfo(c2);
  const K = A1 * B2 - A2 * B1;
  return {
    c0: c0, c1: c1, c2: c2, A1: A1, A2: A2, B1: B1, B2: B2, o: o,
    D1: D1, D2: D2, K: K,
    G: (B1 * D2 - B2 * D1) / K,
    I: -(A1 * D2 - A2 * D1) / K,
  };
}

/** ApolloniusCircle.Compute(s0,s1,s2), including its guards and abs(r). */
function apollonius(s, s0, s1, s2) {
  if (Math.abs(s.K) < 0.01) return null; // TreatZeroDeterminant -> null
  const p = 2 * (s0 * s.c0.r - s1 * s.c1.r);
  const q = 2 * (s0 * s.c0.r - s2 * s.c2.r);
  const xG = (s.B1 * q - s.B2 * p) / s.K;
  const yG = -(s.A1 * q - s.A2 * p) / s.K;
  const t = xG * xG + yG * yG - 1;
  if (Math.abs(t) < 0.001) return null;
  const H = 2 * (xG * s.G + yG * s.I - xG * s.c0.x - yG * s.c0.y + s0 * s.c0.r);
  const J = s.G * s.G + s.I * s.I - 2 * s.G * s.c0.x - 2 * s.I * s.c0.y + s.o;
  let disc = H * H - 4 * t * J;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const roots = [(-H + disc) / (2 * t), (-H - disc) / (2 * t)];
  return roots.map((r0) => {
    const r = r0 < 0 ? -r0 : r0;
    return { x: xG * r0 + s.G, y: yG * r0 + s.I, r: r };
  });
}

/** Signature() and WasUsed(): ComputeOneCircle keeps the first fresh pair. */
function computeOne(used, s, a, b, c) {
  const pair = apollonius(s, a, b, c);
  if (!pair) return null;
  const signature = (a < 0 ? 1 : 0) + (b < 0 ? 1 : 0) + (c < 0 ? 1 : 0);
  const fresh = !used.some((u) => dist(u, pair[0]) < 1);
  const chosen = fresh ? pair[0] : pair[1];
  if (chosen) used.push(chosen);
  return { chosen: chosen, pair: pair, signature: signature };
}

/**
 * AdjustCircles + ComputePointsAndCircles, literal. `bigFactor` is 1 in the
 * java applet (BigCircle's radius is the whole |AB|); passing 0.5 is the
 * radius-corrected version used to check the page's own claim.
 */
function appletCompute(ax, bx, cx, bigFactor) {
  const factor = bigFactor === undefined ? 1 : bigFactor;
  const A = { x: ax, y: BASE }, B = { x: bx, y: BASE }, Cp = { x: cx, y: BASE };
  const O = mid(A, B);
  const big = { x: O.x, y: O.y, r: dist(A, B) * factor };
  const O1 = mid(A, Cp), O2 = mid(B, Cp);
  const left = { x: O1.x, y: O1.y, r: dist(O1, Cp) };
  const right = { x: O2.x, y: O2.y, r: dist(O2, Cp) };
  // AdjustCircles(): radius a million, centre a million left/right of C and
  // one unit above the base: a stand-in for the upright through C.
  const dummyL = { x: Cp.x - 1e6, y: Cp.y - 1, r: 1e6 };
  const dummyR = { x: Cp.x + 1e6, y: Cp.y - 1, r: 1e6 };
  const leftUsed = [], rightUsed = [];
  const LT = computeOne(leftUsed, setCircles(dummyL, left, big), 1, -1, 1);
  const RT = computeOne(rightUsed, setCircles(dummyR, right, big), 1, -1, 1);
  const dx = LT.chosen.x - RT.chosen.x;
  const dy = LT.chosen.y - RT.chosen.y;
  const d = Math.hypot(dx, dy);
  const outerL = {
    x: LT.chosen.x + (dx / d) * LT.chosen.r,
    y: LT.chosen.y + (dy / d) * LT.chosen.r,
  };
  const outerR = {
    x: RT.chosen.x - (dx / d) * RT.chosen.r,
    y: RT.chosen.y - (dy / d) * RT.chosen.r,
  };
  const brother = {
    center: mid(outerL, outerR),
    r: (d + RT.chosen.r + LT.chosen.r) / 2,
  };
  const height = Math.sqrt((Cp.x - A.x) * (B.x - Cp.x));
  const D = { x: Cp.x, y: Cp.y - height };
  const archi = { center: mid(Cp, D), r: height / 2 };
  return {
    A: A, B: B, C: Cp, O: O, big: big, O1: O1, O2: O2,
    left: left, right: right, LT: LT, RT: RT,
    outerL: outerL, outerR: outerR, brother: brother, D: D, archi: archi,
  };
}

/* -------------------------------- 1. constants and the opening position --- */

{
  const seed = appletStart();
  const s = C.start({});
  check("the page embeds a 500x400 applet with a 30px margin",
    C.WIDTH === 500 && C.HEIGHT === 400 && C.MARGIN === 30 && C.GAP === 5);
  check("the baseline is floor(5*400/6) = 333 and AB spans 340",
    C.BASE_Y === BASE && BASE === 333 && C.DIAMETER === 340);
  check("A starts at 80, B at 420 and C at 0.3A+0.7B = 318",
    C.START_AX === AX && AX === 80 && C.START_BX === BX && BX === 420 &&
    near(C.START_CX, seed.C.x) && near(C.START_CX, 318) && near(s.cx, 318),
    `${s.cx} vs ${seed.C.x}`);
  check("the saved position is plain JSON data with only three numbers",
    JSON.stringify(s) === JSON.stringify(JSON.parse(JSON.stringify(s))) &&
    Object.keys(s).sort().join(",") === "ax,bx,cx");
}

/* ---------------------------- 2. dragging and eligibility ---------------- */

{
  const s = C.start({});
  const moved = C.setPoint(s, "C", 200);
  check("a drag returns a fresh position and leaves the old one alone",
    moved !== s && s.cx === 318 && moved.cx === 200 && moved.ax === 80 && moved.bx === 420);
  check("PointIsEligible keeps A < C < B with five-unit gaps",
    C.eligible(s, "A", 100) && !C.eligible(s, "A", 314) && !C.eligible(s, "A", 5) &&
    C.eligible(s, "B", 400) && !C.eligible(s, "B", 322) && !C.eligible(s, "B", 495) &&
    C.eligible(s, "C", 250) && !C.eligible(s, "C", 84) && !C.eligible(s, "C", 416));
  check("a drag past a neighbour stops at the applet's five-unit gap",
    C.setPoint(s, "A", 900).ax === 313 && C.setPoint(s, "B", 1).bx === 323 &&
    C.setPoint(s, "C", -50).cx === 85 && C.setPoint(s, "C", 999).cx === 415);
  check("non-finite coordinates fall back to the opening position",
    C.start({ ax: NaN, bx: Infinity, cx: undefined }).ax === 80 &&
    C.start({ ax: NaN, bx: Infinity, cx: undefined }).cx === 318);
  const p = C.position(s);
  check("the tutor's position is JSON-safe and has the drawn numbers",
    JSON.stringify(p) === JSON.stringify(JSON.parse(JSON.stringify(p))) &&
    p.r1 === 119 && p.r2 === 51 && p.r === 170 && near(p.twinRadius, 35.7, 1e-6) &&
    near(p.brotherRadius, 77.903787, 1e-6));
}

/* -------------------- 3. the page's claims, 1001 positions of C ------------ */

{
  let halves = true, twinRadius = true, tangencies = true, drops = true;
  let areas = true, enclosing = true, location = true, cd = true;
  for (let i = 0; i <= 1000; i++) {
    const cx = 85 + (415 - 85) * i / 1000;
    const g = C.geometry(C.start({ cx: cx }));
    const r1 = g.r1, r2 = g.r2, r = g.r, t = g.t;
    halves = halves && near(g.a + g.b, 340) && near(r1 + r2, r) &&
      near(r, dist(g.A, g.B) / 2);
    // Proposition 5: the twins have the same radius r1*r2/(r1+r2).
    twinRadius = twinRadius && near(t, r1 * r2 / r) &&
      near(g.leftTwin.radius, t) && near(g.rightTwin.radius, t);
    // Each twin touches the upright CD, its small arc and the big arc.
    const L = g.leftTwin.center, R = g.rightTwin.center;
    tangencies = tangencies &&
      near(Math.abs(L.x - g.C.x), t) && near(Math.abs(R.x - g.C.x), t) &&
      near(dist(L, g.O1), r1 + t) && near(dist(R, g.O2), r2 + t) &&
      near(dist(L, g.O), r - t) && near(dist(R, g.O), r - t);
    // CD reaches the big arc and has length sqrt(AC*CB).
    drops = drops && near(g.D.x, g.C.x) && near(dist(g.O, g.D), r) &&
      near(g.height * g.height, g.a * g.b);
    // Proposition 4: the arbelos and the circle on CD have equal areas.
    areas = areas && near(g.arbelosArea, Math.PI * r1 * r2) &&
      near(g.brotherArea, g.arbelosArea) &&
      near(g.brother.radius, Math.sqrt(r1 * r2)) &&
      near(dist(g.brother.center, mid(g.C, g.D)), 0);
    // The page's last claim: the minimal circle around the twins is that
    // brother's equal in radius, diameter, area and circumference.
    enclosing = enclosing &&
      near(g.enclosing.radius, g.brother.radius) &&
      near(g.enclosing.radius, t + dist(L, R) / 2) &&
      near(dist(g.enclosing.center, L) + t, g.enclosing.radius) &&
      near(dist(g.enclosing.center, R) + t, g.enclosing.radius) &&
      near(g.enclosingArea, g.brotherArea) &&
      near(2 * Math.PI * g.enclosing.radius, 2 * Math.PI * g.brother.radius) &&
      near(dist(g.enclosing.center, mid(L, R)), 0);
    // "Equal" is about size: the two circles sit in different places.
    location = location && dist(g.enclosing.center, g.brother.center) > 1e-6;
    cd = cd && near(g.brother.diameterEnds[0].x, g.C.x) &&
      near(g.brother.diameterEnds[0].y, g.C.y) &&
      near(g.brother.diameterEnds[1].x, g.D.x) &&
      near(g.brother.diameterEnds[1].y, g.D.y);
  }
  check("AC + CB = AB and r1 + r2 = r = |AB|/2 at 1001 positions", halves);
  check("Proposition 5: both twins have radius r1*r2/(r1+r2)", twinRadius);
  check("both twins touch CD, their small arc and the big arc", tangencies);
  check("D lies on the big arc and CD^2 = AC*CB", drops);
  check("Proposition 4: arbelos area = circle-on-CD area = pi*r1*r2", areas);
  check("the smallest circle around the twins has the brother's radius and area", enclosing);
  check("the equal circles are not in the same place (size, not position)", location);
  check("the brother's diameter is exactly CD", cd);
}

/* ----------------------------- 4. symmetry and maximum ------------------- */

{
  let symmetric = true;
  for (let i = 0; i <= 200; i++) {
    const cx = 85 + 330 * i / 200;
    const g = C.geometry(C.start({ cx: cx }));
    const mirror = C.geometry(C.start({ cx: 500 - cx }));
    symmetric = symmetric && near(g.t, mirror.t) &&
      near(g.brother.radius, mirror.brother.radius) &&
      near(g.enclosing.radius, g.brother.radius);
  }
  const middle = C.geometry(C.start({ cx: 250 }));
  check("moving C the same distance from either end gives equal circles", symmetric);
  check("the brother is largest at the midpoint, where r1=r2=85",
    near(middle.brother.radius, 85) && near(middle.brother.radius, middle.r / 2) &&
    C.geometry(C.start({ cx: 85 })).brother.radius < middle.brother.radius &&
    C.geometry(C.start({ cx: 415 })).brother.radius < middle.brother.radius);
}

/* ---------------- 5. the applet's own arithmetic, transcribed ------------- */

{
  const seed = appletStart();
  const opening = C.geometry(C.start({}));
  const a = appletCompute(seed.A.x, seed.B.x, seed.C.x);
  check("the applet's BigCircle has radius |AB|=340, twice the drawn 170",
    near(a.big.r, 340) && near(a.big.r, 2 * opening.r));
  check("its two small circles and D match the core",
    near(a.left.r, opening.r1) && near(a.right.r, opening.r2) &&
    near(a.D.y, opening.D.y) && near(a.archi.r, opening.brother.radius));
  check("the chosen Apollonius solutions are the ones above the baseline",
    a.LT.pair.length === 2 && a.RT.pair.length === 2 &&
    a.LT.signature === 1 && a.RT.signature === 1 &&
    a.LT.chosen.y < BASE && a.RT.chosen.y < BASE &&
    a.LT.chosen === a.LT.pair[0] && a.RT.chosen === a.RT.pair[0]);

  let tFormula = true, bothEqual = true, tooBig = true, falseBrother = true;
  let correctedTwin = true, correctedBrother = true, archiUnchanged = true;
  for (let i = 0; i <= 1000; i++) {
    // Inside the applet's own eligible range: at the very ends its
    // Apollonius guards return null, exactly as the Java code does.
    const cx = 90 + (410 - 90) * i / 1000;
    const g = C.geometry(C.start({ cx: cx }));
    const bad = appletCompute(g.A.x, g.B.x, g.C.x);
    const r1 = g.r1, r2 = g.r2, r = g.r;
    const expected = (3 * r1 * r1 + 10 * r1 * r2 + 3 * r2 * r2) / (6 * r);
    // The applet stands in for the upright through C with circles of radius
    // a million, so its arithmetic is good to a few thousandths, not exactly.
    tFormula = tFormula && near(bad.LT.chosen.r, expected, 0.005) &&
      near(bad.RT.chosen.r, expected, 0.005);
    bothEqual = bothEqual && near(bad.LT.chosen.r, bad.RT.chosen.r, 0.001);
    // With the doubled BigCircle the page's last claim fails badly, and its
    // twins are at least 8/3 times the radius Proposition 5 gives.
    tooBig = tooBig && bad.LT.chosen.r / g.t >= 8 / 3 - 0.01 &&
      bad.LT.chosen.r > g.t;
    falseBrother = falseBrother && bad.brother.r > bad.archi.r &&
      dist(bad.brother.center, bad.archi.center) > 1;
    // Feed the same literal Apollonius code the drawn radius instead: it
    // now returns the twins of the article and a brother equal to CD's circle.
    const good = appletCompute(g.A.x, g.B.x, g.C.x, 0.5);
    correctedTwin = correctedTwin &&
      near(good.LT.chosen.r, g.t, 0.005) &&
      near(good.RT.chosen.r, g.t, 0.005) &&
      dist(good.LT.chosen, g.leftTwin.center) < 0.7 &&
      dist(good.RT.chosen, g.rightTwin.center) < 0.7;
    correctedBrother = correctedBrother &&
      near(good.brother.r, good.archi.r, 0.35) &&
      near(good.brother.r, g.brother.radius, 0.35);
    archiUnchanged = archiUnchanged && near(good.archi.r, g.brother.radius);
  }
  check("the applet's twins have radius (3r1^2+10r1r2+3r2^2)/(6r)", tFormula);
  check("the applet's two computed twins are equal to each other", bothEqual);
  check("the applet's twins are at least 8/3 of the true radius", tooBig);
  check("the applet's brother fails the page's equality claim", falseBrother);
  check("the same code with the drawn big radius finds Proposition 5's twins", correctedTwin);
  check("with the drawn radius, its brother equals the circle on CD", correctedBrother);
  check("the circle on CD never depended on the bug", archiUnchanged);
}

/* ---------------------- 6. random drags of all three points --------------- */

{
  const random = rng(7135);
  let ok = true;
  for (let i = 0; i < 1000; i++) {
    const ax = 6 + 190 * random();
    const cx = ax + 12 + (420 - ax - 24) * random();
    const bx = Math.min(494, cx + 12 + (420 - cx - 6) * random());
    const st = C.start({ ax: ax, bx: bx, cx: cx });
    const g = C.geometry(st);
    ok = ok && g.a >= C.GAP && g.b >= C.GAP &&
      near(g.t, g.r1 * g.r2 / g.r) &&
      near(g.brother.radius, Math.sqrt(g.r1 * g.r2)) &&
      near(g.enclosing.radius, g.brother.radius) &&
      near(g.arbelosArea, g.brotherArea) &&
      near(dist(g.O, g.D), g.r) &&
      near(C.position(st).twinRadius, g.t, 1e-6) &&
      near(C.position(st).brotherRadius, g.brother.radius, 1e-6);
  }
  check("1000 random drags of A, C and B keep every identity true", ok);
}

done("other-twins");
