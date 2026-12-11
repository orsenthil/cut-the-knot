#!/usr/bin/env node
"use strict";

/*
 * Logic test for from-500-2/from-500-2-core.js.
 *
 *   node porting/check-from-500-2.mjs
 *
 * From500_2 has no page of its own in the cut-the-knot sitemap, so the claims
 * checked here come from two places:
 *
 *   1. The applet itself, whose title string says "Pairs of incricles in a
 *      quadrilateral" -- a leftover from the IncirclesInQuadri applet it was
 *      copied from. It draws no quadrilateral and no incircles, so the test
 *      asserts what the drawing really does instead.
 *   2. From 500's page ("A Tangent in Concurrency"), the theorem this applet
 *      generalises to a full circle: the tangent at X, the line YZ and the
 *      line AB are parallel or concurrent; in the semicircle case U is the
 *      midpoint of AY, V of BZ, and UA = UX = UY, VB = VX = VZ.
 *
 * The applet's own arithmetic (FindCircumcenter, Perp, GeoSDoub.Intersect,
 * GetCircle, Reset) is transcribed a second time straight from the javap
 * output and compared with the core over thousands of pictures. The page
 * claims are checked over the same samples, and the special semicircle case
 * (AB a diameter) is checked separately -- there the midpoint claims hold,
 * while on a general circle they do not, which is exactly what generalising
 * costs.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("from-500-2/from-500-2-core.js", "From5002Core");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const midpoint = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);

/** Relative closeness, so huge near-parallel coordinates compare fairly. */
const close = (p, q, tol = 1e-6) => {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
    return !Number.isFinite(q.x) && !Number.isFinite(q.y);
  }
  if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return false;
  const scale = Math.max(1, Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y));
  return Math.hypot(p.x - q.x, p.y - q.y) <= tol * scale;
};
const closeNum = (a, b, tol = 1e-6) =>
  Number.isFinite(a) && Number.isFinite(b)
    ? Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b))
    : !Number.isFinite(a) && !Number.isFinite(b);

/* ------------------------- the applet's arithmetic, from the javap output */

/**
 * From500_2Canvas.Perp(p, q): a line through p, with the second point
 * (p.x + (q.y - p.y)*10, p.y - (q.x - p.x)*10).
 */
function appPerp(p, q) {
  return { p, q: P(p.x + (q.y - p.y) * 10.0, p.y - (q.x - p.x) * 10.0) };
}

/**
 * GeoSDoub.Intersect(DoubLine, DoubLine): general-form coefficients, the
 * determinant, and NaN for |det| < 1.
 */
function appIntersect(l, m) {
  const a1 = l.p.y - l.q.y;
  const b1 = l.q.x - l.p.x;
  const c1 = l.p.x * l.q.y - l.p.y * l.q.x;
  const a2 = m.p.y - m.q.y;
  const b2 = m.q.x - m.p.x;
  const c2 = m.p.x * m.q.y - m.p.y * m.q.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/** GeoSDoub.FindCircumcenter(a, b, c): two perpendicular bisectors, intersected. */
function appCircumcenter(a, b, c) {
  const m1 = P((a.x + b.x) / 2, (a.y + b.y) / 2);
  const m2 = P((b.x + c.x) / 2, (b.y + c.y) / 2);
  const p1 = P(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
  const p2 = P(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
  return appIntersect({ p: m1, q: p1 }, { p: m2, q: p2 });
}

/** From500_2Canvas.GetCircle(a, b, c): circumcentre, mean of the three radii. */
function appCircle(a, b, c) {
  const center = appCircumcenter(a, b, c);
  const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
  return { center, radius };
}

/** From500_2Canvas.Draw(), in bytecode order. */
function appDraw(state) {
  const { A, B, X } = state;
  const circle = appCircle(A, B, X);
  const TA = appPerp(A, circle.center);
  const TB = appPerp(B, circle.center);
  const TX = appPerp(X, circle.center);
  const XB = { p: X, q: B };
  const XA = { p: X, q: A };
  const Y = appIntersect(TA, XB);
  const Z = appIntersect(TB, XA);
  const YZ = { p: Y, q: Z };
  return {
    circle, TA, TB, TX, XB, XA, Y, Z, YZ,
    P: appIntersect(YZ, TX),
    U: appIntersect(TA, TX),
    V: appIntersect(TB, TX),
    W: appIntersect(TA, TB),
    AB: { p: A, q: B },
  };
}

/** From500_2Canvas.Reset(): the four locals, on a w by h canvas. */
function appReset(w, h, angle) {
  const c4 = 60; // local 4
  const cx = w / 3;
  const cy = (h * 3.0) / 4.0;
  return {
    A: P(cx - c4, cy - 15.0),
    B: P(cx + c4, cy - 12.0),
    X: P(cx + c4 * Math.cos(angle), cy - c4 * Math.sin(angle)),
  };
}

/* ---------------------------------------------------------------- samples */

const onCircle = [];
const semicircles = [];
{
  const next = rng(5002);
  const O = P(200, 150);
  for (let i = 0; i < 4000; i++) {
    const R = 60 + next() * 80;
    const a = next() * 2 * Math.PI;
    const b = next() * 2 * Math.PI;
    const x = next() * 2 * Math.PI;
    const at = (t) => P(O.x + R * Math.cos(t), O.y + R * Math.sin(t));
    const A = at(a), B = at(b), X = at(x);
    if ([A, B, X].some((p) => p.x < 8 || p.x > 392 || p.y < 8 || p.y > 292)) continue;
    onCircle.push(C.start({ A, B, X }));
    // the same circle with A and B antipodal: From 500's semicircle case
    const B2 = at(a + Math.PI);
    if (B2.x >= 8 && B2.x <= 392 && B2.y >= 8 && B2.y <= 292) {
      semicircles.push({ A, B: B2, X, R });
    }
  }
}
const randomStates = [];
{
  const next = rng(7743);
  for (let i = 0; i < 4000; i++) {
    const p = () => P(8 + next() * 384, 8 + next() * 284);
    randomStates.push(C.start({ A: p(), B: p(), X: p() }));
  }
}
/* Near-parallel pictures: A and B on a circle, X exactly where OX is
 * perpendicular to AB (so the three lines are parallel), or a hair off it. */
const nearParallel = [];
{
  const next = rng(31415);
  const O = P(200, 150);
  for (let i = 0; i < 700; i++) {
    const R = 70 + next() * 50;
    const a = next() * 2 * Math.PI;
    const b = a + 0.4 + next() * 2.4; // never antipodal
    const at = (t) => P(O.x + R * Math.cos(t), O.y + R * Math.sin(t));
    const A = at(a), B = at(b);
    const ab = P(B.x - A.x, B.y - A.y);
    const L = Math.hypot(ab.x, ab.y);
    const u = P(-ab.y / L, ab.x / L);
    const base = Math.atan2(u.y, u.x);
    const offsets = [0, 1e-9, 1e-6, -1e-6, 1e-4, -1e-4, 0.3];
    const off = offsets[i % offsets.length];
    const X = at(base + off);
    if ([A, B, X].some((p) => p.x < 8 || p.x > 392 || p.y < 8 || p.y > 292)) continue;
    nearParallel.push({ state: C.start({ A, B, X }), offset: off });
  }
}
const sample = [...onCircle, ...randomStates];

/* ------------------------------------------------------ 1. the opening picture */

{
  const s = C.start();
  const reset = appReset(C.WIDTH, C.HEIGHT, C.ANGLE_START);
  check(`the board is the applet's declared 400 by 300`, C.WIDTH === 400 && C.HEIGHT === 300);
  check("Reset puts A at (W/3 - 60, 3H/4 - 15)", close(s.A, reset.A, 1e-12), `${s.A.x},${s.A.y}`);
  check("Reset puts B at (W/3 + 60, 3H/4 - 12)", close(s.B, reset.B, 1e-12), `${s.B.x},${s.B.y}`);
  check("Reset puts X at radius 60 from (W/3, 3H/4)", close(s.X, reset.X, 1e-12), `${s.X.x},${s.X.y}`);
  const angle = Math.atan2((C.HEIGHT * 3) / 4 - s.X.y, s.X.x - C.WIDTH / 3);
  check("the opening angle is inside the applet's random range",
    angle >= C.ANGLE_MIN - 1e-12 && angle <= C.ANGLE_MAX + 1e-12, `${angle}`);
  check("start({angle}) clamps to the applet's range",
    close(C.start({ angle: 0 }).X, appReset(400, 300, C.ANGLE_MIN).X, 1e-12)
      && close(C.start({ angle: 9 }).X, appReset(400, 300, C.ANGLE_MAX).X, 1e-12));
  check("the Show names checkbox starts unticked (the applet passes no ShowNames parameter)",
    s.showNames === false);
  check("a picture has no result until it has been explored", C.result(s) === null);
  equal("opening counters", [s.moves, s.explored], [0, false]);
  check("legal moves are the three points, the checkbox and Reset", C.legalMoves(s).length === 5);
  const g = C.compute(s);
  check("the opening picture is drawable and the three lines meet", g.valid && !g.parallel);
  check("the opening P lies on AB", Math.abs(C.distanceToLine(g.P, g.AB)) < 1e-6);
}

/* ------------------------------------------------------ 2. moves and options */

{
  const s = C.start();
  const moved = C.move(s, { type: "point", name: "X", point: P(300, 180) });
  check("dragging X moves only X and marks the picture explored",
    moved && moved.X.x === 300 && moved.X.y === 180 && moved.A.x === s.A.x
      && C.result(moved) === "done" && moved.moves === 1);
  const off = C.move(s, { type: "point", name: "A", point: P(-50, 9999) });
  check("a handle dragged off the board is kept inside it",
    off && off.A.x >= C.MARGIN && off.A.y <= C.HEIGHT - C.MARGIN);
  check("an unknown point, a bad option or a bad move is refused",
    C.move(s, { type: "point", name: "Y", point: s.X }) === null
      && C.move(s, { type: "point", name: "A", point: P(NaN, 4) }) === null
      && C.move(s, { type: "option", key: "wrong", value: true }) === null
      && C.move(s, { type: "frobnicate" }) === null);
  const ticked = C.move(s, { type: "option", key: "showNames", value: true });
  check("the Show names checkbox can be ticked, and moves nothing",
    ticked && ticked.showNames === true && ticked.moves === 1
      && C.HANDLES.every((n) => dist(s[n], ticked[n]) === 0));
  const reset = C.move(ticked, { type: "reset" });
  check("Reset restores the opening points but keeps the checkbox",
    C.HANDLES.every((n) => close(s[n], reset[n], 1e-12)) && reset.showNames === true);
  check("a move leaves the position it came from untouched",
    s.moves === 0 && !s.explored && !s.showNames);
  check("Track gets plain data: the three points and the meeting kind",
    (() => {
      const pos = C.position(s);
      return pos.A.x === s.A.x && pos.X.y === s.X.y && pos.showNames === false
        && pos.meeting === "point" && Number.isFinite(pos.P.x);
    })());
  check("the status line names P when the lines meet and says so when they do not",
    /meet at P/.test(C.describe(s))
      && /parallel/.test(C.describe(C.start({ A: P(120, 150), B: P(280, 150), X: P(200, 50) }))));
}

/* --------------------------- 3. the drawing's claims over every sampled picture */

{
  let worst = Object.create(null);
  const bump = (k, v) => { worst[k] = Math.max(worst[k] || 0, Number.isFinite(v) ? v : Infinity); };
  let concurrent = 0, parallel = 0, compared = 0, worstParTX = 0, worstParYZ = 0;
  for (const state of [...sample, ...nearParallel.map((c) => c.state)]) {
    const g = C.compute(state);
    if (!g.valid) continue;
    compared++;
    const r = C.residuals(g);
    for (const k of Object.keys(r)) {
      // The two parallelism residuals are checked separately: in the
      // near-parallel samples the lines are flagged parallel without being
      // exactly parallel, which is the applet's cut-off at work.
      if (k === "parallelTX" || k === "parallelYZ") continue;
      bump(k, r[k]);
    }
    if (g.parallel) parallel++;
    else concurrent++;
  }
  check(`every drawable picture is sampled (${compared})`, compared > 7000);
  check("the three points really lie on the drawn circle",
    Math.max(worst.onCircleA, worst.onCircleB, worst.onCircleX) < 1e-9,
    `${worst.onCircleA} / ${worst.onCircleB} / ${worst.onCircleX}`);
  check("each drawn tangent is perpendicular to its radius",
    Math.max(worst.tangentAtA, worst.tangentAtB, worst.tangentAtX) < 1e-9);
  check("Y is the tangent at A crossed with XB, Z the tangent at B crossed with XA",
    Math.max(worst.YOnTA, worst.YOnXB, worst.ZOnTB, worst.ZOnXA) < 1e-7);
  check("U, V and W are on the tangents that define them",
    Math.max(worst.UOnTA, worst.UOnTX, worst.VOnTB, worst.VOnTX) < 1e-7);
  check("equal tangents from one point: UA = UX, VB = VX, WA = WB",
    Math.max(worst.UAeqUX, worst.VBeqVX, worst.WAeqWB) < 1e-7);
  check("P lies on the tangent at X and on YZ", Math.max(worst.POnTX, worst.POnYZ) < 1e-7);
  check("the generalised page claim: P also lies on AB", worst.POnAB < 1e-6, `${worst.POnAB}`);
  let worstExact = 0, exact = 0;
  for (const { state, offset } of nearParallel) {
    if (offset !== 0) continue;
    const g = C.compute(state);
    if (!g.valid) continue;
    exact++;
    const tx = C.sub(g.TX.q, g.TX.p), yz = C.sub(g.YZ.q, g.YZ.p), ab = C.sub(g.B, g.A);
    const sin = (u) => Math.abs(C.cross(u, ab)) / (Math.hypot(u.x, u.y) * Math.hypot(ab.x, ab.y));
    worstExact = Math.max(worstExact, sin(tx), sin(yz));
  }
  check(`at the exact parallel positions (${exact}) TX and YZ are parallel to AB`,
    exact > 50 && worstExact < 1e-9, `${worstExact}`);
  check("both cases occur: most pictures are concurrent, some are parallel",
    concurrent > 7000 && parallel > 0, `${concurrent} / ${parallel}`);
  check("W exists on every general picture (it is only missing when AB is a diameter)",
    worst.WOnTA < 1e-7);
}

/* ------------------------ 4. the semicircle case: From 500's page holds exactly */

{
  let worstU = 0, worstV = 0, worstT = 0, n = 0, parallel = 0;
  for (const { A, B, X, R } of semicircles) {
    const g = C.compute(C.start({ A, B, X }));
    if (!g.valid) continue;
    n++;
    if (g.parallel) parallel++;
    worstU = Math.max(worstU, dist(g.U, midpoint(A, g.Y)) / R);
    worstV = Math.max(worstV, dist(g.V, midpoint(B, g.Z)) / R);
    worstT = Math.max(worstT,
      Math.abs(dist(g.U, A) - dist(g.U, X)) / R,
      Math.abs(dist(g.U, X) - dist(g.U, g.Y)) / R,
      Math.abs(dist(g.V, B) - dist(g.V, X)) / R,
      Math.abs(dist(g.V, X) - dist(g.V, g.Z)) / R);
  }
  check(`the semicircle case is sampled (${n} pictures)`, n > 500);
  check("on the semicircle, U is the midpoint of AY and V the midpoint of BZ",
    worstU < 1e-7 && worstV < 1e-7, `${worstU} / ${worstV}`);
  check("on the semicircle, UA = UX = UY and VB = VX = VZ", worstT < 1e-7, `${worstT}`);
  check("the semicircle's parallel case is X at the top or bottom of the arc", (() => {
    const A = P(120, 150), B = P(280, 150); // AB a diameter of the circle of radius 80
    const top = C.compute(C.start({ A, B, X: P(200, 70) }));
    const bottom = C.compute(C.start({ A, B, X: P(200, 230) }));
    const side = C.compute(C.start({ A, B, X: P(200 + 80 * Math.cos(1), 150 + 80 * Math.sin(1)) }));
    return top.valid && top.parallel && bottom.valid && bottom.parallel
      && side.valid && !side.parallel;
  })());
  check("in the semicircle case W is always at infinity", (() => {
    const g = C.compute(C.start({ A: P(120, 150), B: P(280, 150), X: P(200, 70) }));
    return !Number.isFinite(g.W.x) && !Number.isFinite(g.W.y);
  })());
}

/* ----------------- 5. the general circle: what the midpoint argument costs */

{
  let worstU = 0, violations = 0, n = 0;
  for (const state of onCircle) {
    const g = C.compute(state);
    if (!g.valid) continue;
    n++;
    const d = dist(g.U, midpoint(g.A, g.Y)) / g.r;
    worstU = Math.max(worstU, d);
    if (d > 1e-6) violations++;
  }
  check("on a general circle U is NOT the midpoint of AY (the page's special-case proof does not carry over)",
    violations > n / 2, `${violations} of ${n}, worst ${worstU}`);
  check("yet the meeting of the three lines survives (checked above): the theorem is projective, the midpoint is not",
    worstU > 1e-3, `${worstU}`);
}

/* ------------------- 5b. the pole-polar reason the maths section gives */

{
  let worstCol = 0, worstPolar = 0, n = 0;
  for (const state of onCircle) {
    const g = C.compute(state);
    if (!g.valid || g.parallel || !C.finite(g.W)) continue;
    // K, the pole of YZ, is AV crossed with BU.
    const K = C.intersect({ p: g.A, q: g.V }, { p: g.B, q: g.U });
    if (!C.finite(K)) continue;
    n++;
    const toX = C.sub(g.X, K);
    if (Math.hypot(toX.x, toX.y) > 1e-6) {
      // How far W is from the line KX, in units of the circle's radius.
      worstCol = Math.max(worstCol, C.distanceToLine(g.W, { p: K, q: g.X }) / g.r);
    }
    // For a circle, the polar of P is at distance r*r/|OP| from the centre.
    const dO = C.distanceToLine(g.O, { p: K, q: g.X });
    worstPolar = Math.max(worstPolar, Math.abs(dO - (g.r * g.r) / C.dist(g.P, g.O)) / g.r);
  }
  check(`the pole of YZ is the symmedian point: K, X and W are collinear (${n} pictures)`,
    n > 1000 && worstCol < 1e-9, `${worstCol}`);
  check("polarity in numbers: the distance from O to KXW is r*r over |OP|",
    worstPolar < 1e-9, `${worstPolar}`);
  let exactN = 0, exactThrough = 0;
  for (const { state, offset } of nearParallel) {
    if (offset !== 0) continue;
    const g = C.compute(state);
    if (!g.valid || !C.finite(g.W)) continue;
    const K = C.intersect({ p: g.A, q: g.V }, { p: g.B, q: g.U });
    if (!C.finite(K)) continue;
    exactN++;
    if (C.distanceToLine(g.O, { p: K, q: g.X }) < 1e-9) exactThrough++;
  }
  check(`where the lines are exactly parallel, KXW goes through O (${exactThrough} of ${exactN})`,
    exactN > 20 && exactThrough === exactN);
}

/* --------------------- 6. the applet's own bytecode, transcribed a second time */

{
  let compared = 0, nanP = 0, finiteP = 0, worstO = 0, worstR = 0, worstP = 0;
  for (const state of [...sample, ...nearParallel.map((c) => c.state)]) {
    const g = C.compute(state);
    if (!g.valid) continue;
    const a = appDraw(state);
    if (!close(a.circle.center, g.O)) throw new Error("FindCircumcenter disagrees");
    if (!closeNum(a.circle.radius, g.r)) throw new Error("GetCircle radius disagrees");
    for (const [name, mine, theirs] of [
      ["TA", g.TA, a.TA], ["TB", g.TB, a.TB], ["TX", g.TX, a.TX],
    ]) {
      if (!close(mine.p, theirs.p) || !close(mine.q, theirs.q)) throw new Error(`${name} line disagrees`);
    }
    for (const [name, mine, theirs] of [
      ["Y", g.Y, a.Y], ["Z", g.Z, a.Z], ["U", g.U, a.U], ["V", g.V, a.V],
    ]) {
      if (!close(mine, theirs)) {
        throw new Error(`${name} point disagrees: ${JSON.stringify(mine)} vs ${JSON.stringify(theirs)}`);
      }
    }
    if (!close(g.W, a.W)) throw new Error("W disagrees");
    if (!close(g.P, a.P)) throw new Error("P disagrees");
    if (Number.isFinite(a.P.x)) finiteP++; else nanP++;
    worstO = Math.max(worstO, dist(a.circle.center, g.O));
    worstR = Math.max(worstR, Math.abs(a.circle.radius - g.r));
    if (Number.isFinite(a.P.x)) worstP = Math.max(worstP, dist(a.P, g.P) / Math.max(1, Math.abs(a.P.x)));
    compared++;
  }
  check(`FindCircumcenter, Perp, Intersect and GetCircle match the core on all ${compared} pictures`,
    compared > 7000 && worstO < 1e-7 && worstR < 1e-7 && worstP < 1e-6,
    `O ${worstO}, r ${worstR}, P ${worstP}`);
  check("the applet's NaN cut-off agrees with the core in both directions",
    nanP > 0 && finiteP > 7000, `${nanP} NaN, ${finiteP} finite`);

  // The cut-off is a screen-scale test: near-parallel lines count as parallel.
  const O = P(200, 150), R = 100;
  const A = P(O.x + R * Math.cos(0.3), O.y + R * Math.sin(0.3));
  const B = P(O.x + R * Math.cos(1.1), O.y + R * Math.sin(1.1));
  const ab = P(B.x - A.x, B.y - A.y);
  const L = Math.hypot(ab.x, ab.y);
  const u = P(-ab.y / L, ab.x / L);
  const exactly = C.start({ A, B, X: P(O.x + R * u.x, O.y + R * u.y) });
  check("at the exact parallel position P is NaN and TX is parallel to AB", (() => {
    const g = C.compute(exactly);
    const tx = P(g.TX.q.x - g.TX.p.x, g.TX.q.y - g.TX.p.y);
    return g.valid && g.parallel && Math.abs(tx.x * ab.y - tx.y * ab.x) < 1e-6;
  })());
  // How far from exact can X go and still be called parallel? Bisect on the
  // angle of X around O, over every exact-parallel picture in the sample.
  const base = Math.atan2(u.y, u.x);
  const isParallel = (da) => C.compute(C.start({
    A, B, X: P(O.x + R * Math.cos(base + da), O.y + R * Math.sin(base + da)),
  })).parallel;
  let widest = 0, measured = 0;
  for (const { state, offset } of nearParallel) {
    if (offset !== 0) continue;
    const g = C.compute(state);
    if (!g.valid) continue;
    const ab2 = C.sub(g.B, g.A);
    const L2 = Math.hypot(ab2.x, ab2.y);
    const u2 = P(-ab2.y / L2, ab2.x / L2);
    const base2 = Math.atan2(u2.y, u2.x);
    const par = (da) => C.compute(C.start({
      A: g.A, B: g.B,
      X: P(g.O.x + g.r * Math.cos(base2 + da), g.O.y + g.r * Math.sin(base2 + da)),
    })).parallel;
    if (!par(0)) continue;
    let lo2 = 0, hi2 = 0.25;
    for (let i = 0; i < 50; i++) {
      const mid = (lo2 + hi2) / 2;
      if (par(mid)) lo2 = mid; else hi2 = mid;
    }
    widest = Math.max(widest, lo2);
    measured++;
  }
  check(`the applet's |det| < 1 cut-off treats a small angular margin as parallel too (a quirk, kept): ${measured} pictures, widest ${widest} rad`,
    measured > 20 && widest > 1e-9 && widest < 1e-3);
  check("well away from that position the lines meet again", !isParallel(0.2) && !isParallel(-0.2));
}

/* ------------------------------------------------- 7. degenerate positions */

{
  const coincident = C.compute(C.start({ A: P(150, 150), B: P(150, 150), X: P(250, 100) }));
  check("two points in the same place give no circle", !coincident.valid && coincident.reason === "degenerate");
  const collinear = C.compute(C.start({ A: P(50, 50), B: P(150, 150), X: P(250, 250) }));
  check("three points on one straight line give no circle", !collinear.valid && collinear.reason === "degenerate");
  const parallel = C.compute(C.start({
    A: P(120, 150), B: P(280, 150), X: P(200, 50),
  }));
  check("the parallel picture is still valid: everything but P exists", parallel.valid && parallel.parallel);
  check("an invalid picture still describes itself", /not on one straight line|Move A, B or X/.test(C.describe(C.start({ A: P(50, 50), B: P(150, 150), X: P(250, 250) }))));
  check("position() reports an invalid picture without pretending to a P",
    (() => {
      const pos = C.position(C.start({ A: P(50, 50), B: P(150, 150), X: P(250, 250) }));
      return pos.meeting === "invalid" && pos.P === null;
    })());
}

done("from-500-2");
