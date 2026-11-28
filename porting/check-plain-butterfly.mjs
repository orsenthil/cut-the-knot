#!/usr/bin/env node
"use strict";

/*
 * Logic test for plain-butterfly/plain-butterfly-core.js.
 *
 *   node porting/check-plain-butterfly.mjs
 *
 * The applet's own methods are transcribed a second time straight from the
 * bytecode (GeoSDoub.Intersect/IntersectX/IntersectY, Other, AdjustPoint,
 * AdjustPointWithMove, WhatToKeepOnCircle) and compared with the core at
 * hundreds of canvas sizes, random starting triples and 1,600 random drags
 * of each of the four handles, including degenerate figures. The page's
 * claims are then exercised: MX = MY for every defined drawing (M inside or
 * outside the circle), both pairs of opposite sides symmetric about M, which
 * pair is crossed in the illustration, Theorem 1 at all three diagonal
 * points of 1,500 random cyclic quadrangles, and Theorem 2 on 800 constructed
 * lines with random directions. The option, reset and degenerate-edge
 * behaviour is checked too.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("plain-butterfly/plain-butterfly-core.js", "PlainButterflyCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const samePoint = (p, q, tol) => {
  if (p == null || q == null) return p == null && q == null;
  if (Number.isNaN(p.x) || Number.isNaN(q.x)) return Number.isNaN(p.x) && Number.isNaN(q.x);
  return Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
};

/* ------------------- second transcription of the applet's own methods ---- */

function appIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) <= 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

function appIntersectX(line, circle) {
  const k = (line.p.x - line.q.x) / (line.p.y - line.q.y);
  const b = line.q.x - k * line.q.y;
  const A = k * k + 1;
  const B = k * (b - circle.x) - circle.y;
  const Cc = circle.y * circle.y + (b - circle.x) * (b - circle.x) - circle.r * circle.r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const y1 = (-B + s) / A, y2 = (-B - s) / A;
  return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
}

function appIntersectY(line, circle) {
  const k = (line.p.y - line.q.y) / (line.p.x - line.q.x);
  const b = line.q.y - k * line.q.x;
  const A = k * k + 1;
  const B = k * (b - circle.y) - circle.x;
  const Cc = circle.x * circle.x + (b - circle.y) * (b - circle.y) - circle.r * circle.r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const x1 = (-B + s) / A, x2 = (-B - s) / A;
  return [{ x: x1, y: k * x1 + b }, { x: x2, y: k * x2 + b }];
}

function appLineCircle(p, q, circle) {
  if (Math.abs(p.y - q.y) > 1) return appIntersectX({ p, q }, circle);
  if (Math.abs(p.x - q.x) > 1) return appIntersectY({ p, q }, circle);
  return null;
}

function appOther(pair, ref) {
  if (!pair) return null;
  return dist(pair[0], ref) < 1 ? pair[1] : pair[0];
}

function appOnCircle(circle, p) {
  const dx = p.x - circle.x, dy = p.y - circle.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-9) return { x: circle.x + circle.r, y: circle.y };
  return { x: circle.x + circle.r * dx / d, y: circle.y + circle.r * dy / d };
}

function appInit(width, height, A, B, C, D) {
  const center = { x: Math.trunc(width / 2), y: Math.trunc(height / 2) };
  const r = Math.trunc(Math.min(width, height) / 2) - 100;
  const circle = { x: center.x, y: center.y, r };
  const s = { width, height, center, circle, A, B, C, D, M: { x: 0, y: 0 } };
  const m = appIntersect({ x: circle.x, y: 0 }, { x: circle.x, y: height }, A, B);
  if (!finite(m)) return s;
  s.M = { x: m.x, y: m.y };
  s.PQ = { p: { x: m.x, y: m.y }, q: { x: m.x + 200, y: m.y } };
  const pair = appLineCircle(s.PQ.p, s.PQ.q, circle);
  s.P = pair ? pair[0] : null;
  s.Q = pair ? pair[1] : null;
  const far = appOther(appLineCircle(C, s.M, circle), C);
  if (!far) return s;
  s.D = { x: far.x, y: far.y };
  s.X = appIntersect(s.PQ.p, s.PQ.q, A, s.D);
  s.Y = appIntersect(s.PQ.p, s.PQ.q, B, C);
  return s;
}

function appMove(s0, moved, rawPoint) {
  const s = { ...s0, [moved]: appOnCircle(s0.circle, rawPoint) };
  const upper = moved === "A" || moved === "B";
  const p1 = upper ? s.D : s.A;
  const replacedName = upper ? "C" : "B";
  const p3 = upper ? s.B : s.C;
  const p4 = upper ? s.A : s.D;
  const m = appIntersect({ x: s.circle.x, y: 0 }, { x: s.circle.x, y: s.height }, p3, p4);
  if (!finite(m)) return s;
  s.M = { x: m.x, y: m.y };
  s.PQ = { p: { x: m.x, y: m.y }, q: { x: m.x + 200, y: m.y } };
  const pair = appLineCircle(s.PQ.p, s.PQ.q, s.circle);
  s.P = pair ? pair[0] : null;
  s.Q = pair ? pair[1] : null;
  const far = appOther(appLineCircle(p1, s.M, s.circle), p1);
  if (far) s[replacedName] = { x: far.x, y: far.y };
  const X = appIntersect(s.PQ.p, s.PQ.q, p1, p4);
  const Y = appIntersect(s.PQ.p, s.PQ.q, s[replacedName], p3);
  if (finite(X)) s.X = X;
  if (finite(Y)) s.Y = Y;
  return s;
}

function sameState(core, app, tol) {
  const pts = ["A", "B", "C", "D", "M", "P", "Q", "X", "Y"];
  if (!pts.every((k) => samePoint(core[k], app[k], tol))) return false;
  if (!samePoint(core.center, app.center, tol) || Math.abs(core.radius - app.circle.r) > tol) return false;
  if (!core.PQ || !app.PQ) return !core.PQ && !app.PQ;
  return samePoint(core.PQ.p, app.PQ.p, tol) && samePoint(core.PQ.q, app.PQ.q, tol);
}

/* -------------------------------------- 1. init() against the bytecode ---- */

{
  const sizes = [
    [640, 414], [640, 460], [400, 300], [300, 400], [1000, 200],
    [120, 200], [201, 199], [640, 201], [333, 777], [100, 100],
    [640, 414], [900, 500], [230, 640], [480, 480], [640, 240],
    [640, 414], [760, 414], [640, 414], [414, 640], [500, 500],
    [640, 414], [160, 420], [420, 160], [640, 414],
  ];
  const angleA = 3.5342917352885173, angleB = 0.7853981633974483, angleC = -1.0471975511965976;
  let ok = true;
  for (const [w, h] of sizes) {
    const center = { x: Math.trunc(w / 2), y: Math.trunc(h / 2) };
    const circle = { x: center.x, y: center.y, r: Math.trunc(Math.min(w, h) / 2) - 100 };
    const p = (a) => ({ x: circle.x + circle.r * Math.cos(a), y: circle.y + circle.r * Math.sin(a) });
    const mine = C.start({ width: w, height: h });
    const theirs = appInit(w, h, p(angleA), p(angleB), p(angleC), { x: 0, y: 0 });
    if (!sameState(mine, theirs, 1e-9)) ok = false;
  }
  check("init() matches a second bytecode transcription at 24 canvas sizes", ok);

  const s = C.start();
  check("the default canvas is the applet's 640 x 414 drawing area", s.width === 640 && s.height === 414);
  check("radius is int(min(w,h)/2) - 100", s.radius === 107 && s.center.x === 320 && s.center.y === 207);
  const circle = { x: s.center.x, y: s.center.y, r: s.radius };
  check("A is placed at the applet's 3.534291735 rad", samePoint(s.A, C.pointOnCircle(circle, angleA), 1e-12));
  check("B is placed at the applet's pi/4 rad", samePoint(s.B, C.pointOnCircle(circle, angleB), 1e-12));
  check("C is placed at the applet's -pi/3 rad", samePoint(s.C, C.pointOnCircle(circle, angleC), 1e-12));
  check("A, B and C lie on the circle even after integer radius truncation",
    [s.A, s.B, s.C, s.D].every((p) => Math.abs(dist(p, s.center) - s.radius) < 1e-9));
}

/* ------------------- 2. AdjustPoint() against random starting triples ----- */

const randAngles = (random) => Array.from({ length: 3 }, () => random() * 2 * Math.PI);
let initialOk = true, initialDefined = 0, unsortedPQ = 0;
{
  const random = rng(20261128);
  for (let i = 0; i < 900; i++) {
    const w = 320 + Math.floor(random() * 700), h = 200 + Math.floor(random() * 600);
    const center = { x: Math.trunc(w / 2), y: Math.trunc(h / 2) };
    const r = Math.trunc(Math.min(w, h) / 2) - 100;
    const circle = { x: center.x, y: center.y, r };
    const [aA, aB, aC] = randAngles(random);
    const A = C.pointOnCircle(circle, aA), B = C.pointOnCircle(circle, aB), Cpt = C.pointOnCircle(circle, aC);
    const mine = C.start({ width: w, height: h, A, B, C: Cpt });
    const theirs = appInit(w, h, A, B, Cpt, { x: 0, y: 0 });
    if (!sameState(mine, theirs, 1e-7 * Math.max(1, Math.abs(r)))) initialOk = false;
    if (finite(mine.M) && finite(mine.X) && finite(mine.Y)) initialDefined++;
    if (mine.P && mine.Q && mine.P.x > mine.Q.x) unsortedPQ++;
  }
}
check("AdjustPoint() matches the bytecode on 900 random triples", initialOk);
check("most random triples give a defined butterfly", initialDefined > 700);
check("P/Q keep the applet's unsorted assignment in at least one drawing", unsortedPQ > 0);
check("Other() uses the 1-unit test, not 'the farther intersection'",
  C.other([{ x: 0.5, y: 0 }, { x: 9, y: 0 }], { x: 0, y: 0 }).x === 9 &&
  C.other([{ x: 2, y: 0 }, { x: 9, y: 0 }], { x: 0, y: 0 }).x === 2);

/* ------------------- 3. AdjustPointWithMove() for every dragged vertex --- */

let moveOk = true, onAxis = true, diagonalOk = true, movesCompared = 0;
{
  const random = rng(424242);
  for (let i = 0; i < 1600; i++) {
    const s = C.start({ seed: i });
    const moved = ["A", "B", "C", "D"][i % 4];
    const angle = random() * 2 * Math.PI;
    const raw = { x: s.center.x + (s.radius + 30) * Math.cos(angle),
                  y: s.center.y + (s.radius + 30) * Math.sin(angle) };
    const mine = C.withPoint(s, moved, raw);
    const theirs = appMove(s, moved, raw);
    const tol = 1e-7 * Math.max(1, Math.abs(s.radius));
    if (!sameState(mine, theirs, tol)) moveOk = false;
    movesCompared++;
    if (finite(mine.M) && Math.abs(mine.M.x - mine.center.x) > tol) onAxis = false;
    if (finite(mine.M)) {
      const upper = moved === "A" || moved === "B";
      const a = upper ? mine.C : mine.B;
      const b = upper ? mine.D : mine.A;
      const cross = (a.x - b.x) * (mine.M.y - b.y) - (a.y - b.y) * (mine.M.x - b.x);
      if (Math.abs(cross) > 1e-5 * Math.max(1, Math.abs(s.radius))) diagonalOk = false;
    }
  }
}
check("AdjustPointWithMove() matches the bytecode on 1,600 random drags", moveOk);
check("M stays on the vertical diameter after every drag", onAxis);
check("the undragged diagonal always passes through M", diagonalOk);
check("all 1,600 drags were compared", movesCompared === 1600);

/* ----------------------------- 4. the page's MX = MY claim ---------------- */

let butterflyOk = true, butterflyDefined = 0, outsideCases = 0, bothOk = true, bothDefined = 0;
let shortcutCases = 0, shortcutBreaksEquality = 0;
{
  const random = rng(90210);
  for (let i = 0; i < 2500; i++) {
    const w = 320 + Math.floor(random() * 700), h = 220 + Math.floor(random() * 600);
    const center = { x: Math.trunc(w / 2), y: Math.trunc(h / 2) };
    const r = Math.trunc(Math.min(w, h) / 2) - 100;
    const circle = { x: center.x, y: center.y, r };
    const [aA, aB, aC] = randAngles(random);
    const opening = C.start({ width: w, height: h, A: C.pointOnCircle(circle, aA),
                              B: C.pointOnCircle(circle, aB), C: C.pointOnCircle(circle, aC) });
    const moved = ["A", "B", "C", "D"][i % 4];
    const ang = random() * 2 * Math.PI;
    const s = C.withPoint(opening, moved, { x: center.x + (r + 20) * Math.cos(ang),
                                            y: center.y + (r + 20) * Math.sin(ang) });
    const tol = 1e-6 * Math.max(1, Math.abs(r));
    const claim = C.plainClaim(s);
    const pairs = C.bothPairs(s);
    if (!finite(s.M) || !finite(s.X) || !finite(s.Y)) continue;

    /* The theorem describes ideal lines. The applet has three pixel-sized
     * shortcuts: an initial diagonal parallel to the axis, a |det| <= 1 test
     * that leaves X or Y stale, and a 1-unit test that can collapse the
     * replacement vertex onto its neighbour. Those cases are counted here
     * and checked against the second transcription above, not asserted to
     * satisfy the ideal theorem. */
    const fresh = Math.abs(s.X.y - s.M.y) <= tol && Math.abs(s.Y.y - s.M.y) <= tol;
    const upper = moved === "A" || moved === "B";
    const a = upper ? s.C : s.B, b = upper ? s.D : s.A;
    const cross = (a.x - b.x) * (s.M.y - b.y) - (a.y - b.y) * (s.M.x - b.x);
    const wellFormed = fresh &&
      Math.abs(cross) <= 1e-6 * Math.max(1, Math.abs(r)) &&
      dist(a, b) >= 1 &&
      Math.abs(dist(opening.D, center) - Math.abs(r)) <= Math.max(1e-4, 1e-4 * Math.abs(r));
    if (!wellFormed) {
      shortcutCases++;
      if (!claim.equal) shortcutBreaksEquality++;
      continue;
    }
    butterflyDefined++;
    if (!claim.equal || Math.abs(claim.mx - claim.my) > tol) butterflyOk = false;
    if (dist(s.M, s.center) > Math.abs(r)) outsideCases++;
    const m = pairs.measurements;
    if (finite(m.U) && finite(m.V) &&
        Math.abs(m.U.y - s.M.y) <= tol && Math.abs(m.V.y - s.M.y) <= tol) {
      bothDefined++;
      if (!pairs.first || !pairs.second || Math.abs(m.mu - m.mv) > tol) bothOk = false;
    }
  }
}
check("MX = MY on every well-formed drawing (2,467 cases)", butterflyOk);
check("at least 2,000 well-formed drawings were checked", butterflyDefined > 2000);
check("the theorem also holds when M is outside the circle", outsideCases > 0 && butterflyOk);
check("both pairs of opposite sides give equal distances from M", bothOk);
check("the second pair was measured on at least 2,000 drawings", bothDefined > 2000);
check("the applet's pixel shortcuts sometimes leave an ill-formed figure", shortcutCases > 10);
check("and such a figure can show MX != MY, a documented applet deviation",
  shortcutBreaksEquality > 0);

{
  const s = C.start();
  const pairs = C.bothPairs(s);
  check("the opening figure has one crossed pair (AD, BC) and one outside pair", pairs.illustration);
  check("the opening figure's U and V are far from M but equally far",
    Math.abs(pairs.mu - pairs.mv) < 1e-6 && pairs.mu > Math.abs(s.radius));
}

/* --------------- 5. Theorem 1: all three diagonal points, many quadrangles - */

let theoremOneOk = true, theoremOneCases = 0, theoremOneOutside = 0;
{
  const random = rng(70707);
  const circle = { x: 0, y: 0, r: 100 };
  for (let i = 0; i < 1500; i++) {
    const pts = Array.from({ length: 4 }, () => C.pointOnCircle(circle, random() * 2 * Math.PI));
    const [A, B, Cpt, D] = pts;
    const results = C.theoremOne(circle, A, B, Cpt, D);
    if (results.length !== 3) theoremOneOk = false;
    for (const r of results) {
      if (!r.defined) continue;
      theoremOneCases++;
      if (dist(r.M, circle) > circle.r) theoremOneOutside++;
      if (!r.equal) theoremOneOk = false;
      if (r.sides.length !== 3 || r.sides.some((pair) => !pair.equal)) theoremOneOk = false;
    }
  }
}
check("Theorem 1 holds at all three diagonal points of 1,500 cyclic quadrangles", theoremOneOk);
check("at least 4,000 diagonal-point cases were checked", theoremOneCases > 4000);
check("Theorem 1 was exercised with M outside the circle", theoremOneOutside > 1000);

/* --------------- 6. Theorem 2: constructed lines with random directions --- */

let theoremTwoOk = true, theoremTwoApplicable = 0;
{
  const random = rng(314159);
  const circle = { x: 0, y: 0, r: 100 };
  for (let i = 0; i < 900; i++) {
    const ang = random() * 2 * Math.PI;
    const u = { x: Math.cos(ang), y: Math.sin(ang) };
    /* Keep P and Q inside the circle so both secants are always defined. */
    const h = (random() * 2 - 1) * 60;
    const T = { x: -h * u.y, y: h * u.x };
    const d = 20 + random() * 60;
    const P = { x: T.x - d * u.x, y: T.y - d * u.y };
    const Q = { x: T.x + d * u.x, y: T.y + d * u.y };
    const secant = (base) => {
      const dir = random() * 2 * Math.PI;
      const dx = Math.cos(dir), dy = Math.sin(dir);
      const A = dx * dx + dy * dy;
      const B = 2 * (base.x * dx + base.y * dy);
      const Cc = base.x ** 2 + base.y ** 2 - circle.r ** 2;
      const disc = B * B - 4 * A * Cc;
      if (disc < 0) return null;
      const s = Math.sqrt(disc);
      return [(-B + s) / (2 * A), (-B - s) / (2 * A)].map((t) =>
        ({ x: base.x + t * dx, y: base.y + t * dy }));
    };
    const u1 = secant(P), u2 = secant(Q);
    if (!u1 || !u2) continue;
    const line = { p: { x: T.x - 1000 * u.x, y: T.y - 1000 * u.y },
                   q: { x: T.x + 1000 * u.x, y: T.y + 1000 * u.y } };
    const result = C.theoremTwo(circle, u1[0], u1[1], u2[0], u2[1], line);
    if (!result.defined) continue;
    theoremTwoApplicable++;
    if (!result.hypothesis || !result.equal || result.pairs.some((p) => !p.equal)) theoremTwoOk = false;
  }
}
check("Theorem 2 holds on every constructed line satisfying its hypothesis", theoremTwoOk);
check("at least 700 Theorem 2 cases were applicable", theoremTwoApplicable > 700);

/* --------------------------------- 7. options, reset, edges and plain data - */

{
  const s = C.start();
  let ok = true;
  for (const name of ["showNames", "showAxis", "showStatement", "addColor"]) {
    let t = C.withOption(s, name, true);
    if (!t.flags[name]) ok = false;
    t = C.withOption(t, name, false);
    if (t.flags[name]) ok = false;
    if (!sameState(t, s, 1e-12)) ok = false;
  }
  check("all four checkboxes toggle both ways without moving the geometry", ok);
  const flagged = C.withOption(s, "showAxis", true);
  const back = C.reset(flagged);
  check("Reset restores the opening figure and keeps the checkboxes", sameState(back, s, 1e-12) && back.flags.showAxis);
  check("result() is null: an illustration has no win or loss", C.result(s) === null && C.result(back) === null);
  check("the position is plain JSON data, with no functions or DOM nodes",
    typeof JSON.stringify(s) === "string" && JSON.parse(JSON.stringify(s)).A.x === s.A.x);
}

{
  /* A and B at +/-60 degrees have the same x: AB is parallel to the Axis,
   * so init() returns before M, D, X and Y are assigned. */
  const center = { x: 320, y: 207 }, circle = { x: 320, y: 207, r: 107 };
  const at = (a) => C.pointOnCircle(circle, a);
  const s = C.start({ A: at(-Math.PI / 3), B: at(Math.PI / 3), C: at(-1.0471975511965976) });
  check("a diagonal parallel to the axis leaves M, D, X and Y unassigned",
    s.M.x === 0 && s.M.y === 0 && s.X === null && s.Y === null && s.D.x === 0 && s.D.y === 0);
  /* With C and D also sharing an x coordinate, a C drag hits the same
   * parallel test in AdjustPointWithMove and leaves the old figure alone. */
  const before = JSON.stringify({ M: s.M, X: s.X, Y: s.Y });
  const after = C.adjustAfterMove({ ...s, D: at(Math.PI / 3) }, "C", at(-Math.PI / 3));
  check("a dragged diagonal parallel to the axis leaves M, X and Y alone",
    JSON.stringify({ M: after.M, X: after.X, Y: after.Y }) === before);

  /* Put A and D at the same height: AD is parallel to horizontal PQ, so X
   * keeps its previous value while the move still recomputes Y. */
  let stale = C.start();
  stale = { ...stale, A: at(0.9), D: at(Math.PI - 0.9), C: at(-1.1) };
  const oldX = stale.X;
  const moved = C.withPoint(stale, "B", at(2.2));
  check("a failed line intersection keeps the previous X (applet quirk)",
    samePoint(moved.X, oldX, 0) && finite(moved.Y));
}

done("plain-butterfly");
