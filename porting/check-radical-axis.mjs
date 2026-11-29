#!/usr/bin/env node
"use strict";

/*
 * Logic test for radical-axis/radical-axis-core.js.
 *
 *   node porting/check-radical-axis.mjs
 *
 * Three things are checked:
 *  1. the applet's Reset positions, its three draggable points, its three
 *     checkboxes and its radius-preserving drag (the bytecode in
 *     RadicalAxisCanvas.Reset, mouseDragged and AdjustToRadius);
 *  2. every claim on the cut-the-knot page: the midpoints, the two
 *     perpendiculars, MN parallel to CD, the Varignon parallelogram, the
 *     right angles on the circles with diameters AO and OB, the midline and
 *     the radical-centre/power statements — on an angle lattice and on
 *     thousands of random pictures;
 *  3. a second transcription of the applet's own Reset, Perp, Intersect,
 *     AdjustToRadius and Draw, compared against the core over thousands of
 *     positions, including the applet's |determinant| < 1 NaN rule.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("radical-axis/radical-axis-core.js", "RadicalAxisCore");

const pt = (x, y) => ({ x, y });
const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
const add = (p, q) => pt(p.x + q.x, p.y + q.y);
const mul = (p, k) => pt(p.x * k, p.y * k);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => mul(add(p, q), 0.5);
const nanPoint = (p) => Number.isNaN(p.x) && Number.isNaN(p.y);
const near = (p, q, tol = 1e-9) =>
  (nanPoint(p) && nanPoint(q)) ||
  (C.finite(p) && C.finite(q) && Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
/** Relative size, so the same tolerance works for big and small circles. */
const unit = (v, scale) => Math.abs(v) / Math.max(1, scale);
const perpDistance = (p, a, b) => {
  const d = sub(b, a), len = Math.hypot(d.x, d.y);
  return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
};
const angleCos = (p, q) => {
  const lp = Math.hypot(p.x, p.y), lq = Math.hypot(q.x, q.y);
  return lp && lq ? dot(p, q) / (lp * lq) : Infinity;
};

/* -------------------------------------------------------------------------- */
/* A second, literal transcription of the Java bytecode. It shares no code    */
/* with the core: every helper below is written again from the disassembly.    */
/* -------------------------------------------------------------------------- */

const W = 560, H = 500, R0 = 140;

/** RadicalAxisCanvas.Reset(), with Math.random() replaced by a supplied angle. */
function appletReset(theta = Math.PI / 3) {
  const O = pt(W / 3,Math.trunc((H * 3) / 4));
  const radius = 140;
  const at = (angle) => pt(O.x + radius * Math.cos(angle), O.y - radius * Math.sin(angle));
  return {
    O, C: at(theta), D: at(theta / 1.5),
    showNames: false, showHint: false, showStatement: false,
    moves: 0, explored: false,
  };
}

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint). */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/** RadicalAxisCanvas.Perp(p,q,r): through p, at right angles to q-r. */
function appletPerp(p, q, r) {
  return [p, pt(p.x + (q.y - r.y) * 10, p.y - (q.x - r.x) * 10)];
}

/** RadicalAxisCanvas.AdjustToRadius(first, second). */
function appletAdjust(s, first, second) {
  const d1 = dist(s.O, first), d2 = dist(s.O, second);
  if (d2 === 0) return { ...second };
  const k = d1 / d2;
  return pt(s.O.x + k * (second.x - s.O.x), s.O.y + k * (second.y - s.O.y));
}

/** mouseDragged + the checkbox panel + Reset's preservation of the flags. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "point") {
    if (!["O", "C", "D"].includes(m.name) || !C.finite(m.point)) return null;
    const next = { ...s, [m.name]: { ...m.point } };
    if (m.name === "O") next.D = appletAdjust(next, next.C, next.D);
    else if (m.name === "C") next.D = appletAdjust(next, next.C, next.D);
    else next.C = appletAdjust(next, next.D, next.C);
    return { ...next, moves: s.moves + 1, explored: true };
  }
  if (m.type === "option") {
    if (!["showNames", "showHint", "showStatement"].includes(m.name)) return null;
    return { ...s, [m.name]: !!m.value, moves: s.moves + 1, explored: true };
  }
  if (m.type === "reset") {
    const fresh = appletReset(m.theta);
    return {
      ...fresh, theta: m.theta,
      showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement,
      moves: s.moves + 1, explored: true,
    };
  }
  return null;
}

/** RadicalAxisCanvas.Draw(), up to the points and lines it constructs. */
function appletDraw(s) {
  const R = dist(s.O, s.C);
  const A = pt(s.O.x - R, s.O.y), B = pt(s.O.x + R, s.O.y);
  const E = mid(A, s.C), F = mid(s.C, s.D), G = mid(s.D, B);
  const tA = appletPerp(A, A, s.O), tB = appletPerp(B, B, s.O);
  const EM = appletPerp(E, A, F), GN = appletPerp(G, F, B);
  const M = appletIntersect(tA[0], tA[1], EM[0], EM[1]);
  const N = appletIntersect(tB[0], tB[1], GN[0], GN[1]);
  const O3 = appletIntersect(s.O, F, E, G);
  return { R, A, B, E, F, G, M, N, O3,
    EMxGN: appletIntersect(EM[0], EM[1], GN[0], GN[1]),
    EMxAF: appletIntersect(EM[0], EM[1], A, F),
    GNxBF: appletIntersect(GN[0], GN[1], B, F) };
}

function sameState(a, b, tol = 1e-9) {
  return C.HANDLES.every((n) => near(a[n], b[n], tol)) &&
    C.OPTIONS.every((n) => a[n] === b[n]) && a.moves === b.moves && a.explored === b.explored;
}

/* -------------------------------------------------------------------------- */
/* 1. the rules: reset, handles, checkboxes, drag behaviour                    */
/* -------------------------------------------------------------------------- */

{
  const s = C.start({});
  const a = appletReset();
  equal("Reset puts O at (width/3, 3*height/4)", s.O, a.O);
  check("Reset puts C on the circle at the fixed start angle and D at theta/1.5",
    near(s.C, a.C) && near(s.D, a.D) &&
    Math.abs(C.dist(s.O, s.C) - 140) < 1e-9 &&
    Math.abs(C.dist(s.O, s.D) - 140) < 1e-9);
  check("the start angle is inside the applet's random range [PI/6, 2PI/3]",
    C.THETA_START >= Math.PI / 6 && C.THETA_START <= (2 * Math.PI) / 3 &&
    Math.abs(C.THETA_DIVISOR - 1.5) < 1e-12);
  check("the default picture has no names, hint or statement and is not explored",
    !s.showNames && !s.showHint && !s.showStatement && s.moves === 0 && C.result(s) === null);
  equal("the three draggable points, three checkboxes and reset are the legal moves",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || "")),
    ["point:O", "point:C", "point:D", "option:showNames", "option:showHint",
      "option:showStatement", "reset:"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "M", point: pt(1, 2) }) === null &&
    C.move(s, { type: "option", name: "spin", value: true }) === null &&
    C.move(s, { type: "fly", point: pt(1, 2) }) === null &&
    C.move(s, { type: "point", name: "C", point: pt(NaN, 2) }) === null);

  const movedO = C.move(s, { type: "point", name: "O", point: pt(200, 300) });
  check("dragging O keeps C fixed and rescales D onto C's circle",
    near(movedO.O, pt(200, 300)) && near(movedO.C, s.C) &&
    Math.abs(C.dist(movedO.O, movedO.D) - C.dist(movedO.O, movedO.C)) < 1e-9 &&
    C.result(movedO) === "done" && movedO.moves === 1 && s.explored === false);
  const movedC = C.move(s, { type: "point", name: "C", point: pt(300, 200) });
  check("dragging C keeps O fixed and puts D on the new circle",
    near(movedC.C, pt(300, 200)) && near(movedC.O, s.O) &&
    Math.abs(C.dist(movedC.O, movedC.D) - C.dist(movedC.O, movedC.C)) < 1e-9);
  const movedD = C.move(s, { type: "point", name: "D", point: pt(280, 240) });
  check("dragging D keeps O fixed and puts C on the new circle",
    near(movedD.D, pt(280, 240)) &&
    Math.abs(C.dist(movedD.O, movedD.C) - C.dist(movedD.O, movedD.D)) < 1e-9);
  check("the applet's zero-distance guard leaves a point on O alone",
    near(C.adjustToRadius(s, s.C, s.O), s.O));
  const shown = C.move(C.move(s, { type: "option", name: "showHint", value: true }),
    { type: "option", name: "showStatement", value: true });
  const reset = C.move(shown, { type: "reset", theta: Math.PI / 4 });
  check("Reset restores O, C and D but keeps every checkbox setting",
    sameState(reset, { ...appletReset(Math.PI / 4), showHint: true, showStatement: true,
      moves: 3, explored: true }));
  check("the board-clamp helper is only for the pointer, never used by move()",
    near(C.clampPoint(pt(-5, 9999)), pt(8, C.HEIGHT - 8)) &&
    near(C.move(s, { type: "point", name: "C", point: pt(-5, 9999) }).C, pt(-5, 9999)));
  const restored = C.start({ O: pt(200, 300), C: pt(240, 200), D: pt(220, 180) });
  check("plain-data positions are restored unchanged for the tutor",
    near(restored.O, pt(200, 300)) && near(restored.C, pt(240, 200)) &&
    near(restored.D, pt(220, 180)));
}

/* -------------------------------------------------------------------------- */
/* 2. the page's claims on an angle lattice and on random pictures            */
/* -------------------------------------------------------------------------- */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const samples = [];
// Angle lattice inside the applet's own opening range: A-C-D-B in that order.
const ALPHAS = [], BETAS = [];
for (let i = 0; i <= 18; i++) ALPHAS.push(Math.PI / 6 + (i / 18) * (Math.PI / 2));
for (let i = 0; i <= 18; i++) BETAS.push(Math.PI / 12 + (i / 18) * (Math.PI / 2));
for (const alpha of ALPHAS) {
  for (const beta of BETAS) {
    if (beta >= alpha - 1e-6) continue;
    samples.push(C.start({ O: pt(180, 360), theta: alpha, radius: 140 }));
    samples[samples.length - 1] = C.move(samples[samples.length - 1], {
      type: "point", name: "D",
      point: pt(180 + 140 * Math.cos(beta), 360 - 140 * Math.sin(beta)),
    });
  }
}
// Random centres, radii and point pairs, including pictures far from Reset.
for (let i = 0; i < 4000; i++) {
  const O = pt(rnd(60, 500), rnd(200, 460));
  const radius = rnd(35, 180);
  const alpha = rnd(0.15, Math.PI - 0.15);
  const beta = rnd(0.05, alpha - 0.05);
  const s = C.start({ O, radius, theta: alpha });
  samples.push(C.move(s, { type: "point", name: "D",
    point: pt(O.x + radius * Math.cos(beta), O.y - radius * Math.sin(beta)) }));
}

let worstParallel = 0, worstRadial = 0, worstRadicalM = 0, worstRadicalN = 0;
let worstMid = 0, worstRight = 0, worstVarignon = 0, worstMidline = 0, worstOnCircle = 0;
let degenerate = 0;
for (const s of samples) {
  const g = C.compute(s);
  const r = C.residuals(s);
  if (!r.ok || g.nan || !C.finite(g.extras.EMxGN)) { degenerate++; continue; }
  worstParallel = Math.max(worstParallel, r.parallelCD);
  worstRadial = Math.max(worstRadial, unit(r.radial, r.scale));
  worstRadicalM = Math.max(worstRadicalM, r.radicalM);
  worstRadicalN = Math.max(worstRadicalN, r.radicalN);
  worstMid = Math.max(worstMid, unit(dist(g.E, mid(g.A, g.C)), r.scale),
    unit(dist(g.F, mid(g.C, g.D)), r.scale), unit(dist(g.G, mid(g.D, g.B)), r.scale));
  worstVarignon = Math.max(worstVarignon, unit(dist(g.O3, mid(g.O, g.F)), r.scale),
    unit(dist(g.O3, mid(g.E, g.G)), r.scale));
  worstRight = Math.max(worstRight,
    Math.abs(dot(sub(g.E, g.A), sub(g.E, g.O))) / (r.scale * r.scale),
    Math.abs(dot(sub(g.G, g.B), sub(g.G, g.O))) / (r.scale * r.scale));
  worstMidline = Math.max(worstMidline,
    Math.abs(cross(sub(g.O3, g.O1), sub(g.F, g.A))) / (r.scale * r.scale));
  worstOnCircle = Math.max(worstOnCircle,
    unit(Math.abs(dist(g.O, g.C) - dist(g.O, g.D)), r.scale),
    unit(Math.abs(dist(g.O, g.A) - g.R), r.scale),
    unit(Math.abs(dist(g.O, g.B) - g.R), r.scale));
}

{
  const total = samples.length;
  check(`the page's MN is parallel to CD on all ${total - degenerate} non-degenerate pictures`,
    worstParallel < 1e-7, `worst relative sine ${worstParallel}`);
  check("the midpoint F of chord CD gives OF at right angles to CD",
    worstRadial < 1e-7, `worst ${worstRadial}`);
  check("E, F and G are the midpoints of AC, CD and DB",
    worstMid < 1e-10, `worst ${worstMid}`);
  check("OEFG is the Varignon parallelogram: OF and EG share their midpoint O3",
    worstVarignon < 1e-9, `worst ${worstVarignon}`);
  check("E lies on the circle with diameter AO and G on the one with diameter OB",
    worstRight < 1e-8, `worst ${worstRight}`);
  check("O1O3 is the midline of triangle AOF and is parallel to AF",
    worstMidline < 1e-8, `worst ${worstMidline}`);
  check("A, B, C and D stay on the same circle centred at O",
    worstOnCircle < 1e-10, `worst ${worstOnCircle}`);
  check("M is the radical centre of c, c1 and c3 (equal powers)",
    worstRadicalM < 1e-8, `worst ${worstRadicalM}`);
  check("N is the radical centre of c, c2 and c3 (equal powers)",
    worstRadicalN < 1e-8, `worst ${worstRadicalN}`);
  check("M and N both lie on the radical axis of c and c3, so MN is that axis",
    worstRadicalM < 1e-8 && worstRadicalN < 1e-8 && worstParallel < 1e-7);
  check("the common tangent at A is the radical axis of c and c1",
    (() => {
      const g = C.compute(C.start({}));
      const p = pt(g.A.x, g.A.y + 77);
      return Math.abs(C.power(p, g.O, g.R) - C.power(p, g.O1, g.R / 2)) < 1e-7;
    })());
  check("no lattice or random picture degenerated away",
    degenerate === 0, `${degenerate} degenerate of ${total}`);
}

/* -------------------------------------------------------------------------- */
/* 3. the second transcription over thousands of positions                    */
/* -------------------------------------------------------------------------- */

{
  const s0 = C.start({});
  let worstPoint = 0, worstLine = 0;
  for (const s of samples.slice(0, 900).concat(samples.slice(-1500))) {
    const g = C.compute(s), a = appletDraw(s);
    for (const name of ["A", "B", "E", "F", "G", "M", "N", "O3"]) {
      if (!near(g[name], a[name], 1e-8)) worstPoint = Infinity;
      else if (C.finite(g[name])) worstPoint = Math.max(worstPoint, dist(g[name], a[name]));
    }
    for (const name of ["EMxGN", "EMxAF", "GNxBF"]) {
      if (!near(g.extras[name], a[name], 1e-8)) worstLine = Infinity;
      else if (C.finite(g.extras[name])) worstLine = Math.max(worstLine, dist(g.extras[name], a[name]));
    }
    if (Math.abs(g.R - a.R) > 1e-9) worstPoint = Infinity;
  }
  check("Draw's eight constructed points match the second transcription on 2400 pictures",
    worstPoint < 1e-8, `worst ${worstPoint}`);
  check("Draw's three statement intersections match the second transcription",
    worstLine < 1e-8, `worst ${worstLine}`);

  let wrongMove = 0;
  const moves = [];
  for (let i = 0; i < 4000; i++) {
    const name = C.HANDLES[i % 3];
    const s = samples[i % samples.length];
    moves.push([s, { type: "point", name,
      point: pt(rnd(-40, 600), rnd(-40, 540)) }]);
  }
  for (const name of C.OPTIONS) for (const value of [false, true, false]) {
    moves.push([C.start({}), { type: "option", name, value }]);
  }
  for (let i = 0; i < 200; i++) {
    moves.push([C.start({}), { type: "reset", theta: rnd(0.1, 3) }]);
  }
  for (const [s, m] of moves) {
    if (!sameState(C.move(s, m), appletMove(s, m))) wrongMove++;
  }
  check("Reset, drag and checkbox moves match the second transcription on 4206 moves",
    wrongMove === 0, `${wrongMove} disagreements`);

  const p1 = pt(0, 0), q1 = pt(100, 0);
  const p2 = pt(0, 0.5), q2 = pt(100, 0.505);
  check("GeoSDoub.Intersect returns NaN when |det| < 1 (nearly parallel lines)",
    nanPoint(C.intersect(p1, q1, p2, q2)) && nanPoint(appletIntersect(p1, q1, p2, q2)));
  const p3 = pt(0, 0), q3 = pt(100, 0), r3 = pt(50, -20), s3 = pt(50, 20);
  check("GeoSDoub.Intersect still crosses lines whose determinant is at least 1",
    near(C.intersect(p3, q3, r3, s3), appletIntersect(p3, q3, r3, s3)) &&
    near(C.intersect(p3, q3, r3, s3), pt(50, 0)));
}

done("radical-axis");
