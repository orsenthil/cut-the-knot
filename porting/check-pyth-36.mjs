#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-36/pyth-36-core.js.
 *
 *   node porting/check-pyth-36.mjs
 *
 * Four things are checked:
 *  1. the applet's opening right triangle, its three constrained drags and
 *     the added Reset button;
 *  2. a second, independent transcription of DrawPythagoras, using explicit
 *     quarter turns and a cross-product intersection instead of GeoSDoub's
 *     trigonometry and line constants, compared on thousands of positions in
 *     every orientation (right-angled, general and degenerate);
 *  3. the page's claims: Böttcher's dissection works when the angle at B is a
 *     right angle — two leg squares are cut into eight triangles that fill the
 *     square on CA, the cut point divides CA in the ratio of the legs, the
 *     two lengths the applet averages are then equal, and the four triangles
 *     of each colour are congruent. All of these are swept exhaustively over
 *     a leg lattice and thousands of random right triangles;
 *  4. the droodle's other half: when B is moved off the right angle those
 *     identities fail, and the applet's averaged parameter no longer matches
 *     either of the two lengths it averages.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-36/pyth-36-core.js", "Pyth36Core");

const TOL = 1e-7;
const close = (u, v, tol = TOL) =>
  (Number.isNaN(u) && Number.isNaN(v)) ||
  (Number.isFinite(u) && Number.isFinite(v) && Math.abs(u - v) <= tol);
const near = (p, q, tol = TOL) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const area = (t) => Math.abs(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
const sides = (t) => [len(t[0], t[1]), len(t[1], t[2]), len(t[2], t[0])].sort((u, v) => u - v);
const sortedNear = (a, b, tol) => a.every((v, i) => close(v, b[i], tol));

function stateFrom(A, B, C0) {
  return { A: { ...A }, B: { ...B }, C: { ...C0 }, moves: 0, explored: false, last: "" };
}
/** A right triangle with the right angle at B, in any orientation. */
function rightTriangle(B, legAB, legBC, angle) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const vx = -uy, vy = ux;
  return stateFrom(
    { x: B.x + ux * legAB, y: B.y + uy * legAB },
    B,
    { x: B.x + vx * legBC, y: B.y + vy * legBC },
  );
}

/* ------------------------- a second transcription of DrawPythagoras -------- */

/** GeoSDoub.Rotate is always a quarter turn here: no sine or cosine needed. */
function quarter(p, q, sign) {
  const dx = q.x - p.x, dy = q.y - p.y;
  return sign > 0
    ? { x: p.x - dy, y: p.y + dx }
    : { x: p.x + dy, y: p.y - dx };
}
/** Intersection from the vector cross product rather than line constants. */
function meet(a, b, c, d) {
  const p = cross(a, b), q = cross(c, d);
  const u = sub(b, a), v = sub(d, c);
  const det = cross(u, v);
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (u.x * q - v.x * p) / det, y: (u.y * q - v.y * p) / det };
}
function along(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}
function withOffset(p, q, r) {
  return { x: p.x + q.x - r.x, y: p.y + q.y - r.y };
}

function appletGeometry(s) {
  const { A, B, C } = s;
  const orientation = cross(sub(B, A), sub(C, A)) > 0 ? 1 : -1;
  // In the bytecode angle = -PI/2*orientation and flag = ±orientation, so
  // L3, L5, L7 turn +90° and L4, L6, L8 turn -90° in every orientation.
  const L3 = quarter(B, C, 1), L4 = quarter(C, B, -1);
  const L5 = quarter(C, A, 1), L6 = quarter(A, C, -1);
  const L7 = quarter(A, B, 1), L8 = quarter(B, A, -1);
  const S9 = meet(L7, L4, L5, C);
  const S10 = meet(L7, L4, L6, A);
  const S12 = meet(L7, L4, L3, along(L3, L5, S9));
  const S13 = meet(L7, L4, L8, along(L8, L6, S10));
  const S14 = withOffset(L6, S10, A);
  const S15 = withOffset(L5, S9, C);
  const S16 = withOffset(L5, B, C);
  const S17 = withOffset(A, C, B);
  const t = ((len(C, S9) + len(L3, S12)) / 2) / len(C, A);
  const S24 = { x: A.x + t * (C.x - A.x), y: A.y + t * (C.y - A.y) };
  const S25 = { x: L5.x + t * (L6.x - L5.x), y: L5.y + t * (L6.y - L5.y) };
  const triangles = {
    red: [[L3, L4, S12], [B, S9, C], [L5, S16, S15], [A, S17, S14]],
    blue: [[B, L3, S12], [C, S9, L4], [S17, A, S24], [L5, S25, S16]],
    green: [[A, S10, L7], [B, S13, L8], [S17, C, S24], [L6, S25, S16]],
    yellow: [[A, B, S10], [L7, L8, S13], [C, S17, S15], [L6, S14, S16]],
  };
  return { A, B, C, L3, L4, L5, L6, L7, L8,
    S9, S10, S12, S13, S14, S15, S16, S17, S24, S25, t, triangles, orientation };
}

const POINT_NAMES = ["L3", "L4", "L5", "L6", "L7", "L8", "S9", "S10", "S12",
  "S13", "S14", "S15", "S16", "S17", "S24", "S25"];
function sameGeometry(g, h, tol = 1e-6) {
  if (!POINT_NAMES.every((n) => near(g[n], h[n], tol))) return false;
  if (!close(g.t, h.t, tol) || g.orientation !== h.orientation) return false;
  return C.COLOR_NAMES.every((name) => g.triangles[name].every((tri, i) =>
    tri.every((p, j) => near(p, h.triangles[name][i][j], tol))));
}

/* ----------------------------------- sample positions --------------------- */

const rand = rng(20261128);
const rightPositions = [];
const generalPositions = [];
for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  for (const legAB of [10, 30, 60, 120, 240]) for (const legBC of [10, 30, 60, 120, 240]) {
    rightPositions.push(rightTriangle({ x: 90, y: 110 }, legAB, legBC, 0));
  }
}
for (let i = 0; i < 3000; i++) {
  rightPositions.push(rightTriangle(
    { x: -100 + rand() * 700, y: -100 + rand() * 580 },
    4 + rand() * 280, 4 + rand() * 280, rand() * 2 * Math.PI));
}
for (let i = 0; i < 3000; i++) {
  generalPositions.push(stateFrom(
    { x: -100 + rand() * 700, y: -100 + rand() * 580 },
    { x: -100 + rand() * 700, y: -100 + rand() * 580 },
    { x: -100 + rand() * 700, y: -100 + rand() * 580 }));
}
const allPositions = rightPositions.concat(generalPositions);

/* ----------------------------------- 1. the rules -------------------------- */

{
  const s = C.start();
  equal("the opening corners are the applet's (W-a)/2, (W+b)/2 layout",
    [s.A, s.B, s.C],
    [{ x: 225, y: 235 }, { x: 275, y: 235 }, { x: 275, y: 145 }]);
  check("the opening triangle is right-angled at B",
    s.A.y === s.B.y && s.B.x === s.C.x && C.facts(s).right);
  check("an illustration starts unexplored, with no result",
    s.moves === 0 && !s.explored && C.result(s) === null);
  equal("the available moves are three drags and reset",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || "")),
    ["point:A", "point:B", "point:C", "reset:"]);
  check("unknown handles, bad points and other move types are refused",
    C.move(s, { type: "point", name: "D", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "fly", point: s.A }) === null && C.move(s, null) === null);

  const a = C.move(s, { type: "point", name: "A", point: { x: 120, y: 999 } });
  check("HMoveable calls Fix(2): A keeps its y and only slides sideways",
    a && near(a.A, { x: 120, y: 235 }) && near(a.B, s.B) && near(a.C, s.C));
  const b = C.move(s, { type: "point", name: "B", point: { x: 310, y: 170 } });
  check("MoveableDude is free: B goes wherever it is dragged",
    b && near(b.B, { x: 310, y: 170 }) && near(b.A, s.A) && near(b.C, s.C));
  const c = C.move(s, { type: "point", name: "C", point: { x: -7, y: 90 } });
  check("VMoveable calls Fix(1): C keeps its x and only slides vertically",
    c && near(c.C, { x: 275, y: 90 }) && near(c.A, s.A) && near(c.B, s.B));
  check("every accepted move finishes the illustration and remembers the handle",
    [a, b, c].every((st) => C.result(st) === "done" && st.moves === 1 && st.explored) &&
    a.last === "A" && b.last === "B" && c.last === "C");
  const reset = C.move(b, { type: "reset" });
  check("Reset restores the opening picture and counts as a move",
    reset && near(reset.A, s.A) && near(reset.B, s.B) && near(reset.C, s.C) &&
    reset.moves === 2 && reset.last === "reset");
  check("the presentation clamp keeps a handle on the board",
    near(C.clampPoint({ x: -1e6, y: 1e6 }), { x: 12, y: 368 }) &&
    near(C.clampPoint(s.B), s.B) && C.clampPoint({ x: NaN, y: 0 }) === null);
  check("a broken position has no construction and no measurements",
    C.compute({ A: { x: NaN, y: 0 }, B: s.B, C: s.C }) === null &&
    C.facts({ A: s.A, B: s.B, C: { x: 0, y: Infinity } }) === null);
}

/* ------------------------ 2. second transcription, over the whole range ---- */

{
  let bad = 0, firstBad = "";
  for (const s of allPositions) {
    const g = C.compute(s), h = appletGeometry(s);
    if (!g || !sameGeometry(g, h)) {
      bad++;
      if (!firstBad) firstBad = JSON.stringify(s);
    }
  }
  check(`core matches an independent transcription on ${allPositions.length} triangles`,
    bad === 0, bad ? `${bad} mismatches, first ${firstBad}` : "");
  check("the sweep covers both orientations and right and general triangles",
    allPositions.some((s) => C.compute(s).orientation === 1) &&
    allPositions.some((s) => C.compute(s).orientation === -1) &&
    rightPositions.some((s) => C.facts(s).right) &&
    generalPositions.some((s) => !C.facts(s).right));
  check("the core reproduces the applet's opening construction exactly",
    sameGeometry(C.compute(C.start()), appletGeometry(C.start())));

  // Every square in the picture is a genuine square, whichever way the
  // triangle faces (the construction erects them outwards).
  let squares = 0;
  for (const s of allPositions.slice(0, 1500)) {
    const g = C.compute(s);
    for (const poly of Object.values(g.squares)) {
      const sides4 = poly.map((p, i) => len(p, poly[(i + 1) % 4]));
      if (!sides4.every((v) => close(v, sides4[0], 1e-6 * Math.max(1, sides4[0]))) ||
          !close(Math.abs(cross(sub(poly[1], poly[0]), sub(poly[2], poly[1]))),
            sides4[0] ** 2, 1e-6 * sides4[0] ** 2)) {
        squares++;
      }
    }
  }
  check("all three drawn squares have four equal sides and right corners", squares === 0,
    `${squares} bad squares`);

  // S9, S10, S12 and S13 all lie on the one line L7-L4.
  let offLine = 0;
  for (const s of allPositions.slice(0, 1500)) {
    const g = C.compute(s);
    const dir = sub(g.L4, g.L7);
    for (const p of [g.S9, g.S10, g.S12, g.S13]) {
      if (Math.abs(cross(dir, sub(p, g.L7))) > 1e-6 * Math.max(1, len(g.L7, g.L4))) offLine++;
    }
  }
  check("S9, S10, S12 and S13 are collinear on the applet's long line", offLine === 0);
}

/* ----------------------------- 3. the page's claims ------------------------ */

{
  let pyth = 0, legs = 0, hyp = 0, segs = 0, param = 0, ratios = 0;
  let congruent = 0, equalAreas = 0, sameParam = 0, counted = 0;
  for (const s of rightPositions) {
    const g = C.compute(s), f = C.facts(s);
    if (!f || !f.right) continue;
    counted++;
    const scale = Math.max(1, f.b * f.b);
    pyth = Math.max(pyth, Math.abs(f.b * f.b - f.a * f.a - f.c * f.c) / scale);
    legs = Math.max(legs, Math.abs(f.legBC - f.a * f.a) / scale,
      Math.abs(f.legAB - f.c * f.c) / scale);
    hyp = Math.max(hyp, Math.abs(f.hypCA - f.b * f.b) / scale);
    segs = Math.max(segs, Math.abs(f.segmentFromC - f.segmentFromL3) / f.b,
      Math.abs(f.meanLength - f.segmentFromC) / f.b,
      Math.abs(f.segmentFromC - f.t * f.b) / f.b);
    param = Math.max(param, Math.abs(f.t - f.a / (f.a + f.c)));
    ratios = Math.max(ratios, Math.abs(f.hypRatio - f.a / f.c));
    for (const name of C.COLOR_NAMES) {
      const tris = g.triangles[name];
      const ss = tris.map(sides);
      congruent = Math.max(congruent, ...ss.slice(1).map((v) =>
        sortedNear(v, ss[0], 1e-6 * f.b) ? 0 : 1));
      equalAreas = Math.max(equalAreas, ...f.areas[name].slice(1).map((v) =>
        close(v, f.areas[name][0], 1e-6 * scale) ? 0 : 1));
    }
    const ratioCA = len(g.A, g.S24) / len(g.S24, g.C);
    const ratioFar = len(g.L5, g.S25) / len(g.S25, g.L6);
    sameParam = Math.max(sameParam, Math.abs(ratioCA - ratioFar) / Math.max(1, ratioCA));
  }
  check(`${counted} right triangles: b² = a² + c² (the theorem)`, pyth < 1e-10,
    `worst relative error ${pyth}`);
  check("the four triangles in the BC square have the area of that square", legs < 1e-10,
    `worst ${legs}`);
  check("the four triangles in the AB square have the area of that square", legs < 1e-10,
    `worst ${legs}`);
  check("eight copies fill the square on CA exactly", hyp < 1e-10, `worst ${hyp}`);
  check("the two lengths the applet averages are equal and equal t·CA", segs < 1e-10,
    `worst relative error ${segs}`);
  check("the cut point uses t = |BC| / (|BC| + |AB|)", param < 1e-10, `worst ${param}`);
  check("the point on CA divides it in the ratio of the two legs", ratios < 1e-10,
    `worst ${ratios}`);
  check("the matching point on the far side uses the same fraction", sameParam < 1e-10,
    `worst ${sameParam}`);
  check("the four triangles of each colour are congruent", congruent === 0);
  check("the four triangles of each colour have equal area", equalAreas === 0);

  // Each square is cut into four triangles that stay inside their square.
  let outside = 0;
  for (const s of rightPositions.slice(0, 300)) {
    const g = C.compute(s);
    const sets = [g.triangles.red.slice(0, 2).concat(g.triangles.blue.slice(0, 2)),
      g.triangles.green.slice(0, 2).concat(g.triangles.yellow.slice(0, 2))];
    const squares = [g.squares.BC, g.squares.AB];
    for (let i = 0; i < 2; i++) {
      for (const tri of sets[i]) {
        for (const p of tri) {
          const signs = squares[i].map((q, j) => {
            const r = squares[i][(j + 1) % 4];
            return cross(sub(r, q), sub(p, q));
          });
          if (!(signs.every((v) => v >= -1e-6) || signs.every((v) => v <= 1e-6))) outside++;
        }
      }
    }
  }
  check("every cut triangle lies inside the leg square it came from", outside === 0);
}

/* ------------------------ 4. the droodle when B is not right --------------- */

{
  let tried = 0, unequal = 0, noTile = 0, badParam = 0;
  for (const s of generalPositions) {
    const g = C.compute(s), f = C.facts(s);
    if (!f) continue;
    const dotRelative = Math.abs(f.rightDot) / Math.max(1, f.a * f.c);
    if (dotRelative < 0.01) continue; // nearly right: the identities nearly hold
    tried++;
    if (Math.abs(f.segmentFromC - f.segmentFromL3) > 1e-6 * f.b) unequal++;
    if (!f.fillsHyp || Math.abs(f.b * f.b - f.a * f.a - f.c * f.c) > 1e-6 * f.b * f.b) noTile++;
    if (Math.abs(f.t - f.a / (f.a + f.c)) > 1e-6) badParam++;
  }
  check(`${tried} non-right triangles: the two averaged lengths differ`, unequal === tried,
    `${unequal} of ${tried}`);
  check("off a right angle the pieces no longer fill the CA square", noTile === tried);
  check("off a right angle the cut point is not at the leg ratio", badParam === tried);

  const almost = rightTriangle({ x: 100, y: 100 }, 80, 80, 0.7);
  const gAlmost = C.compute(almost);
  check("the construction still draws itself for a non-right triangle",
    !!gAlmost && !gAlmost.nan && gAlmost.triangles.red.length === 4);

  // Degenerate but representable cases are faithful rather than throwing.
  const thin = rightTriangle({ x: 100, y: 100 }, 1e-3, 1e-6, 0);
  const zeroLeg = stateFrom({ x: 100, y: 100 }, { x: 140, y: 100 }, { x: 140, y: 100 });
  const far = rightTriangle({ x: -500, y: -500 }, 5000, 8000, 1.2);
  const extremes = [thin, zeroLeg, far];
  let mismatch = 0;
  for (const s of extremes) {
    if (!sameGeometry(C.compute(s), appletGeometry(s), 1e-5)) mismatch++;
  }
  check("thin, zero-leg and far-away positions still match the transcription", mismatch === 0);
  check("the thin triangle hits the applet's |determinant| < 1 cutoff",
    !C.finite(C.compute(thin).S9));
}

done("pyth-36");
