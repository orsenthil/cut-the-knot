#!/usr/bin/env node
"use strict";

/*
 * Logic test for pythagoras-by-similarity/pythagoras-by-similarity-core.js.
 *
 *   node porting/check-pythagoras-by-similarity.mjs
 *
 * Three things are checked:
 *  1. the applet's opening points, its three handles, its whole-triangle drag,
 *     its Show hint option, its NoDraw guard and its Reset;
 *  2. every claim on the cut-the-knot page that can be tested: the invariant
 *     area ratio for similar shapes, the altitude split, the common factor m,
 *     the two house sums, the perimeter puzzle, Euclid V.16 and the need for
 *     a right angle — on a lattice sweep and thousands of random triangles;
 *  3. a second transcription of Reset, mouseDragged/mouseReleased, Compute,
 *     CreateHouse and the GeoSDoub helpers, compared vertex by vertex with
 *     the core over thousands of positions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pythagoras-by-similarity/pythagoras-by-similarity-core.js", "PythagorasBySimilarityCore");

const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-8) =>
  Number.isFinite(p.x) && Number.isFinite(q.x) &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const nearPoints = (as, bs, tol = 1e-8) =>
  as.length === bs.length && as.every((p, i) => nearPoint(p, bs[i], tol));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const angleAt = (p, q, r) => {
  const u = sub(p, q), v = sub(r, q);
  const co = dot(u, v) / (len(u) * len(v) || 1);
  return Math.acos(Math.min(1, Math.max(-1, co)));
};
const angles = (tri) => [0, 1, 2].map((i) => angleAt(tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3])).sort((a, b) => a - b);
const sameAngles = (a, b, tol = 1e-7) => a.every((v, i) => Math.abs(v - b[i]) < tol);

/* ------------------------------------------- a second, literal transcription */

const W = 560, H = 500, HALF = Math.PI / 2;

/** PythagorasBySimilarityCanvas.Reset(). */
function apReset() {
  const Cpt = { x: Math.floor(W / 4), y: Math.floor(H / 3) };
  return {
    A: { x: Math.floor(3 * W / 8), y: Cpt.y },
    B: { x: Cpt.x, y: Math.floor(H / 6) },
    C: Cpt, hint: false, moves: 0, explored: false,
  };
}

function apFindOrientation(a, b, c) {
  // GeoSDoub.FindOrientation: (b-a) x (c-a), with zero counted as -1.
  const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return v > 0 ? 1 : -1;
}

function apRotate(pivot, point, angle, flag) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: pivot.x + co * (point.x - pivot.x) - flag * si * (point.y - pivot.y),
    y: pivot.y + flag * si * (point.x - pivot.x) + co * (point.y - pivot.y),
  };
}

function apIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

function apNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function apSignedAngle(p, q, r) {
  const sq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const top = sq(p, q) + sq(p, r) - sq(q, r);
  const val = top / (2 * Math.sqrt(sq(p, q)) * Math.sqrt(sq(p, r)));
  const angle = Math.acos(Math.max(-1, Math.min(1, val)));
  if (angle > 0.99 && (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 0) return Math.PI;
  const orient = apFindOrientation(p, q, r);
  return orient === 1 ? angle : -angle;
}

function apHouse(x, y, side, j, angle, flag) {
  const v = [
    { x, y }, { x: x + side, y },
    { x: x + side, y: y - side }, { x, y: y - side },
  ];
  let apex;
  if (flag > 0) {
    const r1 = apRotate(v[2], v[3], angle, flag);
    const r2 = apRotate(v[3], v[2], HALF - angle, -flag);
    apex = apIntersect(v[2], r1, v[3], r2);
  } else {
    const r1 = apRotate(v[3], v[2], angle, -flag);
    const r2 = apRotate(v[2], v[3], HALF - angle, flag);
    apex = apIntersect(v[3], r1, v[2], r2);
  }
  return { square: v, attic: [v[2], v[3], apex], apex };
}

/** PythagorasBySimilarityCanvas.Compute(), up to its early return. */
function apCompute(s) {
  const D = (p, q) => dist(p, q);
  const a = D(s.B, s.C), b = D(s.C, s.A), c = D(s.A, s.B);
  if (D(s.A, s.C) < 2 || D(s.B, s.C) < 2) return { noDraw: true, houses: [] };
  const orient = apFindOrientation(s.C, s.A, s.B);
  const rotated = {
    Ba: apRotate(s.A, s.B, HALF, -orient),
    Ab: apRotate(s.B, s.A, HALF, orient),
    Ac: apRotate(s.A, s.C, HALF, -orient),
    Ca: apRotate(s.C, s.A, HALF, orient),
    Cb: apRotate(s.C, s.B, HALF, -orient),
    Bc: apRotate(s.B, s.C, HALF, orient),
  };
  const foot = apNearest(s.C, s.A, s.B);
  const signed = apSignedAngle(s.B, s.C, s.A);
  const gap = (W - (a + b + c)) / 6;
  let x = 0;
  const y = H - 15;
  const houses = [apHouse(x, y, a, 0, signed, orient)];
  x += a + 2 * gap;
  houses.push(apHouse(x, y, b, 1, signed, orient));
  x += b + 2 * gap;
  const bigAngle = orient > 0 ? HALF - Math.abs(signed) : Math.abs(signed);
  houses.push(apHouse(x, y, c, 2, bigAngle, 1));
  const Dp = apNearest(houses[2].apex, houses[2].square[2], houses[2].square[3]);
  return { noDraw: false, a, b, c, orient, signed, gap, rotated, foot, houses, Dp };
}

/** mouseDragged/mouseReleased plus Fix(A,2), Fix(B,1) and MoveablePoly. */
function apMove(s, m) {
  if (!m) return null;
  if (m.type === "hint") return { ...s, hint: m.on, moves: s.moves + 1, explored: true };
  if (m.type === "reset") return { ...apReset(), hint: s.hint, moves: s.moves + 1, explored: true };
  if (m.type === "point") {
    if (!["A", "B", "C"].includes(m.name)) return null;
    const p = m.point;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    if (m.name === "A") return { ...s, A: { x: p.x, y: s.C.y }, moves: s.moves + 1, explored: true };
    if (m.name === "B") return { ...s, B: { x: s.C.x, y: p.y }, moves: s.moves + 1, explored: true };
    return {
      ...s, C: { x: p.x, y: p.y },
      A: { x: s.A.x, y: p.y }, B: { x: p.x, y: s.B.y },
      moves: s.moves + 1, explored: true,
    };
  }
  if (m.type === "shape") {
    const { x, y } = m.by;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
      ...s,
      A: { x: s.A.x + x, y: s.A.y + y },
      B: { x: s.B.x + x, y: s.B.y + y },
      C: { x: s.C.x + x, y: s.C.y + y },
      moves: s.moves + 1, explored: true,
    };
  }
  return null;
}

/* --------------------------------------------------------------- test sample */

const rnd = rng(20261128);
const random = (lo, hi) => lo + rnd() * (hi - lo);

/** A random right triangle with C at the right angle and all handles on board. */
function randomRight() {
  const cx = random(80, 460), cy = random(80, 360);
  const ax = random(40, 500), by = random(40, 420);
  if (Math.abs(ax - cx) < 12 || Math.abs(by - cy) < 12) return null;
  return C.start({ A: { x: ax, y: cy }, B: { x: cx, y: by }, C: { x: cx, y: cy } });
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the applet's opening points are Reset's integer divisions",
    [s.A, s.B, s.C],
    [{ x: 210, y: 166 }, { x: 140, y: 83 }, { x: 140, y: 166 }]);
  check("A rides C's row and B rides C's column, so the right angle is exact",
    s.A.y === s.C.y && s.B.x === s.C.x && C.measurements(s).rightAngleDot === 0);
  check("a fresh picture is not explored and has no result",
    C.result(s) === null && s.moves === 0 && s.hint === false);
  equal("the three handles, whole-shape drag, hint option and Reset are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "shape", "hint", "reset"]);
  check("unknown handles, bad points and bad option values are refused",
    C.move(s, { type: "point", name: "D", point: s.C }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "hint", on: "yes" }) === null &&
    C.move(s, { type: "nothing" }) === null && C.move(s, null) === null);
  const a = C.move(s, { type: "point", name: "A", point: { x: 300, y: 10 } });
  const b = C.move(s, { type: "point", name: "B", point: { x: 10, y: 300 } });
  const c = C.move(s, { type: "point", name: "C", point: { x: 220, y: 240 } });
  check("A slides sideways, B vertically, and C carries their row and column",
    a.A.x === 300 && a.A.y === s.C.y && a.C.x === s.C.x &&
    b.B.y === 300 && b.B.x === s.C.x && b.A.x === s.A.x &&
    c.C.x === 220 && c.C.y === 240 && c.A.y === 240 && c.B.x === 220 && c.B.y === s.B.y);
  const moved = C.move(s, { type: "shape", by: { x: -30, y: 20 } });
  check("dragging the whole triangle translates it without losing the right angle",
    moved.A.x === s.A.x - 30 && moved.B.y === s.B.y + 20 &&
    moved.C.x === s.C.x - 30 && moved.C.y === s.C.y + 20 &&
    moved.A.y === moved.C.y && moved.B.x === moved.C.x);
  const clamped = C.move(s, { type: "shape", by: { x: -999, y: 999 } });
  check("the whole-triangle drag stops at the board edge",
    [clamped.A, clamped.B, clamped.C].every((p) => p.x >= C.EDGE && p.y <= C.HEIGHT - C.EDGE));
  const hinted = C.move(C.move(s, { type: "hint", on: true }), { type: "reset" });
  check("Show hint survives Reset, as the applet's checkbox does",
    hinted.hint === true && hinted.A.x === s.A.x && hinted.moves === 2);
  check("any first change counts as explored, with no win or loss",
    C.result(a) === "done" && C.result(hinted) === "done" && C.result(s) === null);
  check("positions are plain data that survives a JSON round trip",
    JSON.stringify(JSON.parse(JSON.stringify(a))) === JSON.stringify(a));
  const short = C.start({ A: { x: s.C.x + 1.5, y: s.C.y }, B: { x: s.C.x, y: s.C.y - 30 } });
  check("the applet's NoDraw guard fires below a two-pixel leg",
    C.compute(short).noDraw === true && C.compute(s).noDraw === false);
  const exact = C.start({ A: { x: s.C.x + 2, y: s.C.y }, B: { x: s.C.x, y: s.C.y - 30 } });
  check("a leg of exactly two pixels is still drawn", C.compute(exact).noDraw === false);
}

/* ------------------------------- 2. every page claim, on a lattice and random */

{
  const samples = [];
  for (let u = 10; u <= 120; u += 10) {
    for (let v = 10; v <= 120; v += 10) {
      samples.push(C.start({
        A: { x: 200 + u, y: 250 }, B: { x: 200, y: 250 - v }, C: { x: 200, y: 250 },
      }));
    }
  }
  for (let i = 0; i < 10000 && samples.length < 4200; i++) {
    const s = randomRight();
    if (s) samples.push(s);
  }
  let drawn = 0;
  let maxSquareErr = 0, maxAtticErr = 0, maxSumErr = 0, maxRatioErr = 0;
  let maxRightErr = 0, maxPartErr = 0, maxSimilarErr = 0, maxTriangleErr = 0;
  let badApex = 0, badHouses = 0, badFeet = 0;
  for (const s of samples) {
    const g = C.compute(s);
    if (g.noDraw) continue;
    drawn++;
    const m = C.measurements(s);
    const gAngle = Math.abs(g.signedAngle);
    const expectedM = Math.sin(2 * gAngle) / 4;

    // The three living rooms are exactly the squares on the three sides.
    maxSquareErr = Math.max(maxSquareErr,
      ...m.squares.map((v, i) => Math.abs(v - [m.a * m.a, m.b * m.b, m.c * m.c][i]) / (m.c * m.c)));
    // One common shape factor for all three right-triangle attics.
    maxAtticErr = Math.max(maxAtticErr,
      ...m.m.map((v) => Math.abs(v - expectedM)),
      Math.abs(m.m[0] - m.m[1]), Math.abs(m.m[1] - m.m[2]));
    // The page's ratio claim: square/attic is the same in all three houses.
    maxRatioErr = Math.max(maxRatioErr,
      Math.abs(m.livingOverAttic[0] - m.livingOverAttic[1]),
      Math.abs(m.livingOverAttic[1] - m.livingOverAttic[2]));
    // Euclid VI.31 in two forms: the triangle and the attic split add up.
    maxSumErr = Math.max(maxSumErr,
      Math.abs(m.squareSum - m.hypotenuseSquare) / (m.c * m.c),
      Math.abs(m.atticSum - m.hypotenuseAttic) / (m.c * m.c));
    maxTriangleErr = Math.max(maxTriangleErr,
      Math.abs(m.triangleParts - m.triangleArea) / m.triangleArea);
    maxPartErr = Math.max(maxPartErr,
      Math.abs(m.roofParts - m.hypotenuseAttic) / m.hypotenuseAttic);
    maxRightErr = Math.max(maxRightErr, Math.abs(m.rightAngleDot) / (m.a * m.b));

    // Both feet used by Show hint lie inside their segments: the altitude
    // meets AB between A and B, and the roof foot meets the attic's base.
    const along = (p, a, b) => dot(sub(p, a), sub(b, a)) / dot(sub(b, a), sub(b, a));
    const big = g.houses[2];
    if (along(g.D, g.A, g.B) < -1e-12 || along(g.D, g.A, g.B) > 1 + 1e-12 ||
        !Number.isFinite(g.Dp.x) ||
        along(g.Dp, big.square[2], big.square[3]) < -1e-12 ||
        along(g.Dp, big.square[2], big.square[3]) > 1 + 1e-12) badFeet++;

    // Each attic is a right triangle similar to the starting one: its legs
    // are side*sin(angle) and side*cos(angle), and its apex is a right angle.
    const sides = g.houses.map((h) => {
      const apexAngle = angleAt(h.attic[0], h.apex, h.attic[1]);
      if (Math.abs(apexAngle - HALF) > 1e-7) badApex++;
      const legs = [dist(h.apex, h.attic[0]), dist(h.apex, h.attic[1])].sort((x, y) => x - y);
      const want = [Math.min(gAngle, HALF - gAngle), Math.max(gAngle, HALF - gAngle)]
        .map((t) => h.side * Math.sin(t));
      return Math.max(Math.abs(legs[0] - want[0]), Math.abs(legs[1] - want[1])) / h.side;
    });
    maxSimilarErr = Math.max(maxSimilarErr, ...sides);
    if (Math.abs(m.squareSum - m.hypotenuseSquare) > 1e-7 * m.c * m.c ||
        Math.abs(m.atticSum - m.hypotenuseAttic) > 1e-7 * m.c * m.c) badHouses++;
  }
  check("the lattice sweep and random right triangles really draw", drawn >= 4000, `${drawn} pictures`);
  check("every living room is the square on its side (a², b², c²)", maxSquareErr < 1e-10, `err ${maxSquareErr}`);
  check("one shape factor m makes every attic area m × side²", maxAtticErr < 1e-8, `err ${maxAtticErr}`);
  check("Area(S)/Area(T) is the same for all three similar pairs", maxRatioErr < 1e-8, `err ${maxRatioErr}`);
  check("the two smaller squares add to the square on the hypotenuse", maxSumErr < 1e-10 && badHouses === 0, `err ${maxSumErr}`);
  check("the two smaller attics add to the big attic", maxSumErr < 1e-10, `err ${maxSumErr}`);
  check("the altitude splits the starting triangle into two pieces that add to it", maxTriangleErr < 1e-10, `err ${maxTriangleErr}`);
  check("Show hint splits the big attic into the two small attic areas", maxPartErr < 1e-8, `err ${maxPartErr}`);
  check("all three attics are right triangles", badApex === 0, `${badApex} bad apexes`);
  check("all three attics are similar to the starting triangle", maxSimilarErr < 1e-8, `err ${maxSimilarErr}`);
  check("the right angle at C stays exact", maxRightErr < 1e-12, `err ${maxRightErr}`);
  check("both hint feet fall inside their segments", badFeet === 0, `${badFeet} outside`);

  // "Only a right triangle decomposes into two smaller copies similar to
  // itself": check the page's necessity claim on non-right triangles.
  let counterExamples = 0, checked = 0;
  for (let i = 0; i < 1500; i++) {
    const cx = random(180, 440), cy = random(120, 380);
    const u = random(40, 130), v = random(40, 130);
    const A = { x: cx + u, y: cy }, B = { x: cx - v, y: cy + v }, Cc = { x: cx, y: cy }; // obtuse at C
    const original = angles([A, B, Cc]).sort((p, q) => p - q);
    if (Math.abs(dot(sub(A, Cc), sub(B, Cc))) < 1e-9) continue;
    const foot = C.nearestPoint(Cc, A, B);
    const small = [angles([A, foot, Cc]).sort((p, q) => p - q),
                   angles([B, foot, Cc]).sort((p, q) => p - q)];
    checked++;
    if (small.some((t) => sameAngles(t, original))) counterExamples++;
  }
  check("non-right triangles do not split into two copies similar to themselves",
    checked > 1400 && counterExamples === 0, `${counterExamples}/${checked} counterexamples`);

  const sam = C.samPerimeter();
  check("Sam Zbarsky's 2 and 10 give a second perimeter of √96 = 4√6",
    near(sam, 4 * Math.sqrt(6), 1e-12) && near(sam * sam, 96, 1e-10));
  check("the perimeter solution's area ratio 4 + X = 100 is exact",
    near(2 * 2 + sam * sam, 10 * 10, 1e-10));
  let altErr = 0;
  for (let i = 0; i < 500; i++) {
    const a = random(1, 100), b = random(1, 100), k = random(0.1, 5);
    const c = a * k, d = b * k; // a/b = c/d
    const r = C.alternateRatio(a, b, c, d);
    altErr = Math.max(altErr, Math.abs(r.direct - r.alternate));
  }
  check("Euclid V.16: A/B = C/D gives A/C = B/D throughout the range", altErr < 1e-12, `err ${altErr}`);
}

/* ----------------------------- 3. the same answers as the applet's own code */

{
  const s0 = apReset();
  const c0 = C.start();
  check("the second transcription's Reset agrees with the core",
    nearPoints([c0.A, c0.B, c0.C], [s0.A, s0.B, s0.C], 0));

  let moveSamples = 0, geometrySamples = 0;
  const next = rng(7192);
  const r = (lo, hi) => lo + next() * (hi - lo);
  for (let i = 0; i < 5000; i++) {
    const cx = r(30, 500), cy = r(30, 450);
    const ax = r(30, 530), by = r(30, 470);
    let s = C.start({ A: { x: ax, y: cy }, B: { x: cx, y: by }, C: { x: cx, y: cy } });
    let h = apReset();
    h.A = { x: s.A.x, y: s.A.y }; h.B = { x: s.B.x, y: s.B.y }; h.C = { x: s.C.x, y: s.C.y };
    for (let k = 0; k < 3; k++) {
      const name = ["A", "B", "C"][Math.floor(next() * 3)];
      const p = { x: r(C.EDGE, C.WIDTH - C.EDGE), y: r(C.EDGE, C.HEIGHT - C.EDGE) };
      s = C.move(s, { type: "point", name, point: p });
      h = apMove(h, { type: "point", name, point: p });
      if (!s || !h) break;
      moveSamples++;
      if (!nearPoints([s.A, s.B, s.C], [h.A, h.B, h.C], 1e-9)) {
        check("a point drag matches mouseDragged/mouseReleased", false, `sample ${i}, point ${name}`);
        break;
      }
    }
    const shape = { x: r(-20, 20), y: r(-20, 20) };
    s = C.move(s, { type: "shape", by: shape });
    h = apMove(h, { type: "shape", by: shape });
    // The port adds a clamp so handles stay on the board; the applet has no
    // such clamp, so compare translations only where the clamp is inactive.
    const onBoard = (p) => p.x >= C.EDGE && p.x <= C.WIDTH - C.EDGE &&
      p.y >= C.EDGE && p.y <= C.HEIGHT - C.EDGE;
    if (![h.A, h.B, h.C].every(onBoard)) continue;
    if (!nearPoints([s.A, s.B, s.C], [h.A, h.B, h.C], 1e-9)) {
      check("a shape drag matches MoveablePoly's translation", false, `sample ${i}`);
      break;
    }
    moveSamples++;
    const g = C.compute(s), a = apCompute(h);
    if (g.noDraw !== (a.noDraw === true)) {
      check("NoDraw agrees with the bytecode guard", false, `sample ${i}`);
      break;
    }
    if (!g.noDraw) {
      const coreHouses = g.houses.flatMap((x) => [...x.square, x.apex]);
      const apHouses = a.houses.flatMap((x) => [...x.square, x.apex]);
      const coreRot = [g.Ba, g.Ab, g.Ac, g.Ca, g.Cb, g.Bc, g.D, g.Dp];
      const apRot = [a.rotated.Ba, a.rotated.Ab, a.rotated.Ac, a.rotated.Ca, a.rotated.Cb, a.rotated.Bc, a.foot, a.Dp];
      // NaN is expected when the houses' rays are parallel; compare both ways.
      const same = (p, q) => nearPoint(p, q, 1e-7) || (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y));
      if (!coreHouses.every((p, j) => same(p, apHouses[j])) ||
          !coreRot.every((p, j) => same(p, apRot[j])) ||
          !near(g.signedAngle, a.signed, 1e-10) || !near(g.gap, a.gap, 1e-10) ||
          g.orientation !== a.orient) {
        check("the construction matches a second transcription of Compute/CreateHouse", false, `sample ${i}`);
        break;
      }
      geometrySamples++;
    }
  }
  check("point and shape drags match a second transcription of the applet", moveSamples > 12000, `${moveSamples} moves`);
  check("all houses match the applet's CreateHouse vertex by vertex", geometrySamples > 4000, `${geometrySamples} pictures`);

  // The option and Reset, also compared with the panel's ItemListener.
  const hs = C.move(C.move(c0, { type: "hint", on: true }), { type: "reset" });
  const ha = apMove(apMove(s0, { type: "hint", on: true }), { type: "reset" });
  check("Show hint and Reset match the panel's checkbox behaviour",
    hs.hint === ha.hint && nearPoints([hs.A, hs.B, hs.C], [ha.A, ha.B, ha.C], 0));
  check("NaN and infinite points cannot enter a position",
    C.start({ A: { x: Infinity, y: 10 } }).A.x === C.START.A.x &&
    C.move(c0, { type: "shape", by: { x: NaN, y: 0 } }) === null);
}

done("pythagoras-by-similarity");
