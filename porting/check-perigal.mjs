#!/usr/bin/env node
"use strict";

/*
 * Logic test for perigal/perigal-core.js.
 *
 *   node porting/check-perigal.mjs
 *
 * Three things are checked:
 *  1. the applet's opening right triangle, its three constrained drags, its
 *     three checkboxes and the added reset;
 *  2. every claim on the cut-the-knot page (both chords through M are c long
 *     and bisected, the foot is a midpoint, the half-size triangle, the
 *     (a+b)/2 and (b-a)/2 side splits, the four pieces, the central a-square
 *     and the Pythagorean identity), over a lattice sweep and thousands of
 *     random right triangles in both dissection branches and all four
 *     orientations;
 *  3. a second, independent transcription of the applet's Compute(),
 *     SetupQuadri(), Rotate(), GetParallelTo(), Intersect() and
 *     NearestPoint(), compared field by field with the core over the whole
 *     parameter range.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perigal/perigal-core.js", "PerigalCore");

const TOL = 1e-7;
const close = (u, v, tol = TOL) =>
  (Number.isNaN(u) && Number.isNaN(v)) ||
  (Number.isFinite(u) && Number.isFinite(v) && Math.abs(u - v) <= tol);
const near = (p, q, tol = TOL) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sorted = (xs) => [...xs].sort((u, v) => u - v);
const setClose = (xs, ys, tol = TOL) => {
  const a = sorted(xs), b = sorted(ys);
  return a.every((v, i) => close(v, b[i], tol));
};
const area = (pts) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * q.y - p.y * q.x;
  }
  return Math.abs(s / 2);
};
/** A convex polygon contains p if p is on the same side of every edge. */
function inside(p, poly, tol = 1e-6) {
  const signs = poly.map((q, i) => {
    const r = poly[(i + 1) % poly.length];
    return (r.x - q.x) * (p.y - q.y) - (r.y - q.y) * (p.x - q.x);
  });
  return signs.every((s) => s >= -tol) || signs.every((s) => s <= tol);
}
function convex(poly, tol = 1e-6) {
  const signs = poly.map((p, i) => {
    const q = poly[(i + 1) % 4], r = poly[(i + 2) % 4];
    return cross(sub(q, p), sub(r, q));
  });
  return signs.every((s) => s >= -tol) || signs.every((s) => s <= tol);
}
function stateFrom(A, B, C, extra) {
  return { A: { ...A }, B: { ...B }, C: { ...C }, names: false, colors: false, hint: false,
    moves: 0, explored: false, ...(extra || {}) };
}
/** A right triangle at C: A slides on C's horizontal, B on C's vertical. */
function rightTriangle(C, ax, by) {
  return stateFrom({ x: C.x + ax, y: C.y }, { x: C.x, y: C.y + by }, C);
}

/* ------------------------------------------- a second transcription of Compute */

/** PerigalCanvas.Compute's rotated square corners, from GeoSDoub.Rotate. */
function turn(p, q, angle, orientation) {
  const co = Math.cos(angle);
  const si = Math.sin(angle) * orientation;
  return { x: p.x + co * (q.x - p.x) - si * (q.y - p.y),
    y: p.y + si * (q.x - p.x) + co * (q.y - p.y) };
}
/** GeoSDoub.Intersect via the line constant form a*x + b*y + c = 0. */
function meet(u, v, s, t) {
  const A1 = u.y - v.y, B1 = v.x - u.x, C1 = u.x * v.y - u.y * v.x;
  const A2 = s.y - t.y, B2 = t.x - s.x, C2 = s.x * t.y - s.y * t.x;
  const D = A1 * B2 - A2 * B1;
  if (Math.abs(D) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / D, y: (C1 * A2 - C2 * A1) / D };
}
/** GeoSDoub.GetParallelTo and NearestPoint, written from their bytecode. */
function shifted(p, q, r) {
  return { x: 100 * (q.x - r.x) + p.x, y: 100 * (q.y - r.y) + p.y };
}
function drop(p, u, v) {
  if ((u.x - p.x) ** 2 + (u.y - p.y) ** 2 < 0.1) return { ...u };
  const dx = v.x - u.x, dy = v.y - u.y;
  const f = ((p.x - u.x) * dx + (p.y - u.y) * dy) / (dx * dx + dy * dy);
  return { x: u.x + f * dx, y: u.y + f * dy };
}
function midpoint2(p, q) { return { x: (q.x + p.x) / 2, y: (q.y + p.y) / 2 }; }

/** An independent re-transcription of PerigalCanvas.Compute(). */
function appletCompute(s) {
  const { A, B, C } = s;
  const orient = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0 ? 1 : -1;
  const sgn = -orient;
  const q = sgn * Math.PI / 2;
  const Bc = turn(C, A, q, sgn);
  const Ba = turn(A, C, q, -sgn);
  const Ab = turn(B, C, q, sgn);
  const Ac = turn(C, B, q, -sgn);
  const Ca = turn(A, B, q, sgn);
  const Cb = turn(B, A, q, -sgn);
  const a = len(B, C), b = len(A, C), c = len(A, B);
  const longAC = !(b <= a);
  const V = [], Mv = [];
  const put = (i, pts, destination) => {
    const d = { x: destination.x - pts[0].x, y: destination.y - pts[0].y };
    V[i] = pts.map((p) => ({ ...p }));
    Mv[i] = pts.map((p) => ({ x: p.x + d.x, y: p.y + d.y }));
  };
  let M, W, X, Y, Z, H, square1, square2, side;
  if (longAC) {
    M = midpoint2(C, Ba);
    const parallel = shifted(M, A, B);
    X = meet(M, parallel, C, Bc);
    Z = meet(M, parallel, A, Ba);
    const crossLine = shifted(M, A, Ca);
    W = meet(M, crossLine, A, C);
    Y = meet(M, crossLine, Ba, Bc);
    put(0, [M, W, A, Z], B);
    put(1, [M, X, C, W], A);
    put(2, [M, Z, Ba, Y], Cb);
    put(3, [M, Y, Bc, X], Ca);
    square1 = [B, C, Ac, Ab].map((p) => ({ ...p }));
    const shift = { x: A.x - M.x + B.x - Ab.x, y: A.y - M.y };
    square2 = square1.map((p) => ({ x: p.x + shift.x, y: p.y + shift.y }));
    H = drop(M, C, Bc);
    side = [C, Bc];
  } else {
    M = midpoint2(C, Ab);
    const parallel = shifted(M, A, B);
    X = meet(M, parallel, B, Ab);
    Z = meet(M, parallel, C, Ac);
    const crossLine = shifted(M, B, Cb);
    W = meet(M, crossLine, C, B);
    Y = meet(M, crossLine, Ac, Ab);
    put(0, [M, W, C, Z], B);
    put(1, [M, X, B, W], A);
    put(2, [M, Z, Ac, Y], Cb);
    put(3, [M, Y, Ab, X], Ca);
    square1 = [A, C, Bc, Ba].map((p) => ({ ...p }));
    const shift = { x: B.x - M.x, y: B.y - M.y + C.y - Bc.y };
    square2 = square1.map((p) => ({ x: p.x + shift.x, y: p.y + shift.y }));
    H = drop(M, C, Ac);
    side = [C, Ac];
  }
  return { A, B, C, Bc, Ba, Ab, Ac, Ca, Cb, M, W, X, Y, Z, H,
    a, b, c, longAC, V, Mv, square1, square2, side };
}
function sameGeometry(g, h, tol = 1e-6) {
  const points = ["Bc", "Ba", "Ab", "Ac", "Ca", "Cb", "M", "W", "X", "Y", "Z", "H"];
  if (!points.every((n) => near(g[n], h[n], tol))) return false;
  if (!close(g.a, h.a, tol) || !close(g.b, h.b, tol) || !close(g.c, h.c, tol)) return false;
  if (g.dissectAC !== h.longAC) return false;
  for (let i = 0; i < 4; i++) {
    if (!g.original[i].every((p, j) => near(p, h.V[i][j], tol))) return false;
    if (!g.moved[i].every((p, j) => near(p, h.Mv[i][j], tol))) return false;
  }
  return g.quad1.every((p, j) => near(p, h.square1[j], tol)) &&
    g.quad2.every((p, j) => near(p, h.square2[j], tol));
}

/* ------------------------------ sample positions: all branches and quadrants */

const rand = rng(20261128);
const positions = [];
// A lattice sweep: the four orientations, both dissection branches, and the
// near-tie between the two leg lengths.
for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
  for (const a of [8, 24, 60, 120, 240]) for (const b of [8, 24, 60, 120, 240]) {
    positions.push(rightTriangle({ x: 90, y: 110 }, sx * b, sy * a));
  }
}
for (let i = 0; i < 6000; i++) {
  const C = { x: -80 + rand() * 600, y: -80 + rand() * 480 };
  positions.push(rightTriangle(C,
    (rand() < 0.5 ? -1 : 1) * (4 + rand() * 260),
    (rand() < 0.5 ? -1 : 1) * (4 + rand() * 260)));
}
// Degenerate but representable positions are checked separately below.

/* -------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the opening triangle is the applet's 3/8 and 1/10 layout",
    [s.A, s.B, s.C],
    [{ x: C.WIDTH - C.S2, y: Math.floor(C.HEIGHT / 2) + C.S3 },
      { x: C.S2, y: Math.floor(C.HEIGHT / 2) - C.S3 },
      { x: C.S2, y: Math.floor(C.HEIGHT / 2) + C.S3 }]);
  check("the opening triangle is right-angled at C, with b > a",
    s.A.y === s.C.y && s.B.x === s.C.x && len(s.A, s.C) > len(s.B, s.C));
  check("all three checkboxes start off, as in PerigalPanel",
    !s.names && !s.colors && !s.hint && C.result(s) === null && s.moves === 0);
  equal("the available moves are three drags, three checkboxes and reset",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || m.option || "")),
    ["point:A", "point:B", "point:C", "toggle:names", "toggle:colors", "toggle:hint", "reset:"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "D", point: s.A }) === null &&
    C.move(s, { type: "toggle", option: "grid" }) === null &&
    C.move(s, { type: "fly", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null);

  const dragA = C.move(s, { type: "point", name: "A", point: { x: 400, y: 999 } });
  check("dragging A slides it horizontally, keeping C's y (Fix(2))",
    dragA && dragA.A.x === 400 && dragA.A.y === s.A.y &&
    dragA.B.x === s.B.x && dragA.B.y === s.B.y && dragA.C.x === s.C.x);
  const dragB = C.move(s, { type: "point", name: "B", point: { x: -3, y: 50 } });
  check("dragging B slides it vertically, keeping C's x (Fix(1))",
    dragB && dragB.B.y === 50 && dragB.B.x === s.B.x &&
    dragB.A.x === s.A.x && dragB.C.y === s.C.y);
  const dragC = C.move(s, { type: "point", name: "C", point: { x: 220, y: 260 } });
  check("dragging C carries A.y and B.x with it, preserving the right angle",
    dragC && near(dragC.C, { x: 220, y: 260 }) && dragC.A.y === 260 &&
    dragC.B.x === 220 && dragC.A.x === s.A.x && dragC.B.y === s.B.y);
  check("every accepted move finishes an illustration and counts it",
    [dragA, dragB, dragC].every((p) => C.result(p) === "done" && p.moves === 1 && p.explored));

  let toggled = s;
  for (const option of C.OPTION_NAMES) toggled = C.move(toggled, { type: "toggle", option });
  check("the three checkboxes toggle independently", C.OPTION_NAMES.every((o) => toggled[o]) &&
    C.move(toggled, { type: "toggle", option: "hint" }).hint === false);
  const reset = C.move(toggled, { type: "reset" });
  check("reset restores the opening triangle but keeps the checkbox states",
    reset && near(reset.A, s.A) && near(reset.B, s.B) && near(reset.C, s.C) &&
    C.OPTION_NAMES.every((o) => reset[o] === toggled[o]) &&
    reset.moves === toggled.moves + 1);
  check("the presentation clamp stays inside the board",
    near(C.clampPoint({ x: -1e5, y: 1e5 }), { x: C.EDGE, y: C.HEIGHT - C.EDGE }) &&
    near(C.clampPoint(s.A), s.A));
}

/* -------------------------------- 2. the second transcription, over the range */

{
  let bad = 0, example = "";
  for (const s of positions) {
    const g = C.compute(s);
    const h = appletCompute(s);
    if (!g || !sameGeometry(g, h)) {
      bad++;
      if (!example) example = JSON.stringify(s.A) + " " + JSON.stringify(s.B) + " " + JSON.stringify(s.C);
    }
  }
  check(`the core matches a second transcription of Compute on ${positions.length} triangles`,
    bad === 0, bad ? `${bad} mismatches, first at ${example}` : "");
  check("both dissection branches are covered by that comparison",
    positions.some((s) => C.compute(s).dissectAC) &&
    positions.some((s) => !C.compute(s).dissectAC));
  check("the core also reproduces the applet's square corners on the opening picture",
    sameGeometry(C.compute(C.start()), appletCompute(C.start())));
}

/* ------------------------------------------------------ 3. the page's claims */

{
  let chordPar = 0, chordPerp = 0, halfM = 0, foot = 0, halfTriangle = 0;
  let split = 0, between = 0, pieceArea = 0, pieceInside = 0, tileLong = 0;
  let tileHyp = 0, translated = 0, pyth = 0, parallel = 0, perpendicular = 0;
  let nan = 0, counted = 0;

  for (const s of positions) {
    const g = C.compute(s);
    if (!g || g.nan) { nan++; continue; }
    const { A, B, C: V } = g;
    const a = g.a, b = g.b, c = g.c;
    counted++;

    // Midpoint of the square on the longer leg (the applet's M).
    const longDiag = g.dissectAC ? [V, g.Ba] : [V, g.Ab];
    foot = Math.max(foot,
      len(g.M, C.midpoint(...longDiag)) / Math.max(1, c));

    // Both chords through M have length c and M cuts each one in half.
    chordPar = Math.max(chordPar, Math.abs(len(g.X, g.Z) - c) / c,
      Math.abs(len(g.M, g.X) - c / 2) / c, Math.abs(len(g.M, g.Z) - c / 2) / c);
    chordPerp = Math.max(chordPerp, Math.abs(len(g.W, g.Y) - c) / c,
      Math.abs(len(g.M, g.W) - c / 2) / c, Math.abs(len(g.M, g.Y) - c / 2) / c);
    parallel = Math.max(parallel, Math.abs(cross(sub(g.X, g.Z), sub(B, A))) / (c * c));
    perpendicular = Math.max(perpendicular, Math.abs(dot(sub(g.W, g.Y), sub(B, A))) / (c * c));

    // The perpendicular from M to the side through C ends at its midpoint,
    // and the triangle cut off there is a half-size copy of ABC.
    foot = Math.max(foot, len(g.H, C.midpoint(...g.cutSide)) / Math.max(1, c));
    halfM = Math.max(halfM, Math.abs(dot(sub(g.M, g.H), sub(...g.cutSide))) /
      (len(g.M, g.H) * len(...g.cutSide) || 1));
    halfTriangle = Math.max(halfTriangle,
      setClose([len(g.M, g.H), len(g.H, g.similarPoint), len(g.M, g.similarPoint)],
        [a / 2, b / 2, c / 2], 1e-7 * Math.max(1, c)) ? 0 : 1);

    // The four add-on points split each side of length max(a,b) into
    // (a+b)/2 and (b-a)/2; the page lists the two parts without an order.
    const sidePairs = g.dissectAC
      ? [[g.X, V, g.Bc], [g.Z, A, g.Ba], [g.W, A, V], [g.Y, g.Ba, g.Bc]]
      : [[g.X, B, g.Ab], [g.Z, V, g.Ac], [g.W, V, B], [g.Y, g.Ac, g.Ab]];
    for (const [p, u, v] of sidePairs) {
      const du = len(p, u), dv = len(p, v);
      split = Math.max(split, setClose([du, dv], [(a + b) / 2, Math.abs(b - a) / 2],
        1e-7 * Math.max(1, c)) ? 0 : 1);
      between = Math.max(between, Math.abs(du + dv - len(u, v)) / Math.max(1, c));
    }

    // Four translated pieces from the longer leg's square and a central
    // square on the shorter leg tile the square on the hypotenuse.
    const longSquare = g.dissectAC ? [V, A, g.Ba, g.Bc] : [V, B, g.Ab, g.Ac];
    const longSide = Math.max(a, b);
    let originalArea = 0;
    for (let i = 0; i < 4; i++) {
      const q = g.original[i], mv = g.moved[i];
      originalArea += area(q);
      pieceArea = Math.max(pieceArea, Math.abs(area(q) - longSide * longSide / 4) /
        (longSide * longSide));
      pieceInside = Math.max(pieceInside,
        convex(q) && q.every((p) => inside(p, longSquare)) ? 0 : 1,
        convex(mv) && mv.every((p) => inside(p, g.squares.hyp)) ? 0 : 1);
      const offset = sub(mv[0], q[0]);
      translated = Math.max(translated,
        q.every((p, j) => near(C.add(p, offset), mv[j], 1e-7 * Math.max(1, c))) ? 0 : 1);
    }
    tileLong = Math.max(tileLong, Math.abs(originalArea - longSide * longSide) /
      (longSide * longSide));
    const centralArea = area(g.quad2);
    const movedArea = g.moved.reduce((sum, q) => sum + area(q), 0);
    tileHyp = Math.max(tileHyp,
      Math.abs(movedArea + centralArea - c * c) / (c * c),
      g.quad2.every((p) => inside(p, g.squares.hyp)) ? 0 : 1);
    pyth = Math.max(pyth, Math.abs(c * c - a * a - b * b) / (c * c),
      Math.abs(area(g.quad2) - Math.min(a, b) ** 2) / (a * b));
  }

  check("no sampled triangle lost its construction to a parallel intersection", nan === 0);
  check(`${counted} triangles: M is the centre of the longer leg's square`, foot < 1e-9,
    `worst ${foot}`);
  check("both chords through M are exactly c long and are bisected (parallel)",
    chordPar < 1e-9, `worst relative error ${chordPar}`);
  check("both chords through M are exactly c long and are bisected (perpendicular)",
    chordPerp < 1e-9, `worst relative error ${chordPerp}`);
  check("one chord is parallel and the other perpendicular to the hypotenuse",
    parallel < 1e-9 && perpendicular < 1e-9,
    `worst ${parallel}, ${perpendicular}`);
  check("the foot of the perpendicular from M is the midpoint of the side",
    foot < 1e-9, `worst ${foot}`);
  check("that perpendicular really is perpendicular to the side", halfM < 1e-9,
    `worst ${halfM}`);
  check("the triangle cut off at the foot has sides a/2, b/2, c/2",
    halfTriangle === 0);
  check("the four add-on points split the sides into (a+b)/2 and (b-a)/2",
    split === 0);
  check("each add-on point lies between the ends of its side", between < 1e-9,
    `worst ${between}`);
  check("(a+b)/2 - (b-a)/2 = a for the page's b > a case",
    (() => {
      const t = C.start();
      const a = len(t.B, t.C), b = len(t.A, t.C);
      return b > a && (b + a) / 2 - (b - a) / 2 === a;
    })());
  check("each of the four pieces is a quarter of the longer leg's square",
    pieceArea < 1e-9, `worst ${pieceArea}`);
  check("every piece lies in its square and is convex before and after moving",
    pieceInside === 0);
  check("the four pieces exactly cover the longer leg's square", tileLong < 1e-9,
    `worst ${tileLong}`);
  check("the four moved pieces are translations of the original four", translated === 0);
  check("moved pieces plus the central square tile the hypotenuse square",
    tileHyp < 1e-9, `worst ${tileHyp}`);
  check("c² = a² + b² and the central square has side min(a,b)", pyth < 1e-9,
    `worst ${pyth}`);

  const s = C.start();
  const g = C.compute(s);
  check("the hint draws M-H and ticks the four sides of the hypotenuse square",
    g.hint.segment[0] === g.M && near(g.hint.segment[1], g.H) &&
    g.hint.marked.length === 4 &&
    g.hint.marked.every(([p, q]) =>
      setClose([len(p, q)], [g.c]) &&
      (near(p, g.A) || near(p, g.B) || near(p, g.Cb) || near(p, g.Ca))));
  check("the names checkbox follows the applet's ten labels",
    g.names.length === 10 &&
    g.names.map(([, text]) => text).join(",") ===
      "A,B,C,A_b,A_c,B_a,B_c,C_a,C_b,M");
}

/* ------------------------------------------------------------- 4. edge cases */

{
  const tie = rightTriangle({ x: 100, y: 100 }, 60, -60);
  const gtie = C.compute(tie);
  check("the a = b tie takes the other branch (the applet tests b > a strictly)",
    gtie && !gtie.dissectAC && !gtie.nan);
  const tiny = rightTriangle({ x: 100, y: 100 }, 1e-3, 1e-6);
  const gtiny = C.compute(tiny);
  check("a very thin triangle hits the applet's |det| < 1 parallel cutoff",
    gtiny && gtiny.nan && C.facts(tiny) === null &&
    Number.isNaN(gtiny.X.x) && Number.isNaN(gtiny.M.x) === false);
  const huge = rightTriangle({ x: -500, y: -500 }, 5000, 8000);
  const ghuge = C.compute(huge);
  check("a triangle far outside the board is still computed faithfully",
    ghuge && !ghuge.nan && close(len(ghuge.X, ghuge.Z), ghuge.c, 1e-6));
  const flatA = rightTriangle({ x: 100, y: 100 }, 0, 80);
  const flatB = rightTriangle({ x: 100, y: 100 }, 80, 0);
  check("a zero-length leg is handled without throwing",
    C.compute(flatA) !== null && C.compute(flatB) !== null);
  let bad = 0;
  for (const s of [tie, tiny, huge, flatA, flatB]) {
    if (!sameGeometry(C.compute(s), appletCompute(s), 1e-6)) bad++;
  }
  check("the second transcription agrees at the branch tie and the extremes", bad === 0);
}

done("perigal");
