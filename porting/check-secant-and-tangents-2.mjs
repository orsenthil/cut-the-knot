#!/usr/bin/env node
"use strict";

/*
 * Logic test for secant-and-tangents-2/secant-and-tangents-2-core.js.
 *
 *   node porting/check-secant-and-tangents-2.mjs
 *
 * The core is compared with a second, register-by-register transcription of
 * the applet's bytecode (init, GeoSDoub.FindCircumcenter and Intersect,
 * GetTangent, Compute, RightAngle.Mark) over every triple of a 9 by 9 grid and
 * every triple of 5-degree points on circles turned to several slants. The
 * page's theorem and both of its proofs are then checked with vector algebra
 * that uses neither transcription. Proof 1 holds only after two of its angle
 * definitions are corrected, and that is checked in both directions.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("secant-and-tangents-2/secant-and-tangents-2-core.js", "SecantAndTangents2Core");

const near = (a, b, tol = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const rel = (a, b, tol = 1e-7) => near(a, b, tol * Math.max(1, Math.abs(a), Math.abs(b)));
const sub = (p, q) => [p.x - q.x, p.y - q.y];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
const crs = (u, v) => u[0] * v[1] - u[1] * v[0];
const len = (u) => Math.hypot(u[0], u[1]);
const cosBetween = (u, v) => dot(u, v) / (len(u) * len(v));

/* ------------------------------------------- the applet, written from javap */

/* GeoSDoub.Intersect(a,b,c,d), keeping the bytecode's local numbers. Points are [x, y]. */
function jIntersect(a, b, c, d) {
  const l4 = a[1] - b[1], l6 = b[0] - a[0], l8 = a[0] * b[1] - a[1] * b[0];
  const l10 = c[1] - d[1], l12 = d[0] - c[0], l14 = c[0] * d[1] - c[1] * d[0];
  const l16 = l6 * l14 - l12 * l8;
  const l18 = l8 * l10 - l14 * l4;
  const l20 = l4 * l12 - l10 * l6;
  if (!(Math.abs(l20) >= 1)) return [NaN, NaN];
  return [l16 / l20, l18 / l20];
}
const jDist = (p, q) => Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]));
function jCircle(p0, p1, p2) {
  const l3 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
  const l4 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
  const l5 = [l3[0] + (p1[1] - p0[1]), l3[1] - (p1[0] - p0[0])];
  const l6 = [l4[0] + (p2[1] - p1[1]), l4[1] - (p2[0] - p1[0])];
  const o = jIntersect(l3, l5, l4, l6);
  return { o, r: (jDist(o, p0) + jDist(o, p1) + jDist(o, p2)) / 3 };
}
function jCompute(A, B, D3) {
  const { o, r } = jCircle(A, B, D3);
  const tangent = (p) => [p, [p[0] - (p[1] - o[1]), p[1] + (p[0] - o[0])]];
  const la = tangent(A), lb = tangent(B), lc = tangent(D3);
  const X = jIntersect(lb[0], lb[1], lc[0], lc[1]);
  const P = jIntersect(la[0], la[1], B, D3);
  const D = jIntersect(o, P, A, X);
  return { o, r, X, P, D };
}
/* RightAngle.Mark with M = 10: [end on p, corner, end on q] or null. */
function jMark(v, p, q) {
  const l5 = jDist(v, q), l7 = jDist(v, p);
  if (l5 < 2 || l7 < 2) return null;
  const l9 = 10 / l7, l11 = 10 / l5;
  const l13 = l11 * (q[0] - v[0]), l15 = l11 * (q[1] - v[1]);
  const l17 = l9 * (p[0] - v[0]), l19 = l9 * (p[1] - v[1]);
  return [[v[0] + l13, v[1] + l15], [v[0] + l13 + l17, v[1] + l15 + l19], [v[0] + l17, v[1] + l19]];
}

const same = (mine, theirs, tol) =>
  Number.isFinite(theirs[0]) && Number.isFinite(theirs[1])
    ? mine !== null && rel(mine.x, theirs[0], tol) && rel(mine.y, theirs[1], tol)
    : mine === null;
const arr = (p) => [p.x, p.y];
function agrees(s) {
  const g = C.geometry(s);
  const j = jCompute(arr(s.A), arr(s.B), arr(s.C));
  if (!Number.isFinite(j.o[0])) return g.shape === "line" && !g.circle && !g.X && !g.P && !g.D;
  if (!g.circle || !same(g.circle, j.o) || !rel(g.circle.r, j.r)) return false;
  return same(g.X, j.X, 1e-6) && same(g.P, j.P, 1e-6) && same(g.D, j.D, 1e-5);
}

/* ------------------------------------------------- 1. start, moves, options */

{
  let ok = true;
  for (const [w, h] of [[500, 450], [400, 250], [453, 607], [799, 301]]) {
    const s = C.start({ width: w, height: h });
    const rad = Math.trunc(Math.min(w, h) / 5);
    for (const [n, a] of [["A", 0.4], ["B", 1.2], ["C", 2.9]]) {
      ok = ok && near(s[n].x, w / 3 + rad * Math.cos(a), 1e-12) && near(s[n].y, h / 2 + 20 + rad * Math.sin(a), 1e-12);
    }
  }
  check("the opening points follow init() at four canvas sizes", ok);
  const s = C.start();
  check("names and hint start unticked, and a demonstration has no result",
    s.showNames === false && s.showHint === false && C.result(s) === null);
  const g = C.geometry(s);
  check("the opening circle has centre (w/3, h/2+20) and radius 90",
    near(g.circle.x, 500 / 3, 1e-9) && near(g.circle.y, 245, 1e-9) && near(g.circle.r, 90, 1e-9) && g.shape === "ok");
  const m = C.move(s, "B", { x: -40, y: 900 });
  check("a move is kept on the board and leaves the old position alone",
    m.B.x === 0 && m.B.y === 450 && s.B.x !== 0 && m.A === s.A && m.C === s.C);
  check("unknown points, bad coordinates and unknown options are refused",
    C.move(s, "O", { x: 1, y: 1 }) === s && C.move(s, "A", { x: NaN, y: 1 }) === s &&
    C.move(s, "A", null) === s && C.setOption(s, "other", true) === s);
  const t = C.setOption(C.setOption(s, "showNames", true), "showHint", true);
  check("each checkbox changes only its own flag",
    t.showNames && t.showHint && t.A === s.A && !C.setOption(t, "showHint", false).showHint &&
    C.setOption(t, "showHint", false).showNames);
}

/* ------------------------------------------- 2. against the transcription */

{
  const pts = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) pts.push({ x: 40 + 50 * i, y: 25 + 50 * j });
  let bad = 0, n = 0, lines = 0, circles = 0, wrongLine = 0;
  for (const A of pts) for (const B of pts) for (const Cc of pts) {
    const s = { A, B, C: Cc };
    n++;
    if (!agrees(s)) bad++;
    const collinear = crs(sub(B, A), sub(Cc, A)) === 0; // integer arithmetic, exact
    if (collinear) lines++; else circles++;
    if ((C.geometry(s).shape === "line") !== collinear) wrongLine++;
  }
  check(`core and transcription agree on all ${n} grid triples`, bad === 0, `${bad} differ`);
  check(`"no circle" exactly for the ${lines} collinear or coincident triples (all slants), ${circles} others`,
    wrongLine === 0 && lines > 1000, `${wrongLine} wrong`);
}

/* --------------------------- 3. every 5-degree triple on slanted circles */

{
  const tally = { cmp: 0, shape: 0, circle: 0, on: 0, theorem: 0, outside: 0, inverse: 0, proof2: 0, mark: 0 };
  let total = 0, good = 0, noP = 0, noX = 0, neither = 0;
  for (const [ox, oy, R, turn] of [[250, 225, 90, 0], [201.3, 240.7, 77.7, 0.123], [260, 210, 150, 1], [166.5, 245, 40, 2.4567]]) {
    const at = (d) => ({ x: ox + R * Math.cos(turn + d * Math.PI / 180), y: oy + R * Math.sin(turn + d * Math.PI / 180) });
    const O = { x: ox, y: oy };
    for (let a = 0; a < 360; a += 5) for (let b = 0; b < 360; b += 5) for (let c = 0; c < 360; c += 5) {
      const s = { A: at(a), B: at(b), C: at(c) };
      const g = C.geometry(s);
      total++;
      if (!agrees(s)) tally.cmp++;
      const coincide = a === b || b === c || a === c;
      const parallel = (2 * a - b - c) % 360 === 0;   // A halves an arc BC
      const diameter = Math.abs(b - c) === 180;
      const want = coincide ? "line" : parallel && diameter ? "neither" : parallel ? "no-p" : diameter ? "no-x" : "ok";
      if (g.shape !== want) { tally.shape++; continue; }
      if (want === "line") continue;
      if (want === "no-p") noP++;
      if (want === "no-x") noX++;
      if (want === "neither") neither++;
      if (!near(g.circle.x, ox) || !near(g.circle.y, oy) || !near(g.circle.r, R)) tally.circle++;
      const G = { x: g.circle.x, y: g.circle.y };
      if (g.P) {
        /* P is on the tangent at A and on line BC, and strictly outside the circle. */
        if (!near(dot(sub(g.P, s.A), sub(s.A, G)) / R / Math.max(1, len(sub(g.P, s.A))), 0) ||
            !near(crs(sub(g.P, s.B), sub(s.C, s.B)) / len(sub(s.C, s.B)) / Math.max(1, len(sub(g.P, s.B))), 0)) tally.on++;
        if (!(len(sub(g.P, O)) > R + 1e-6)) tally.outside++;
      }
      if (g.X) {
        if (!rel(dot(sub(g.X, O), sub(s.B, O)), R * R) || !rel(dot(sub(g.X, O), sub(s.C, O)), R * R)) tally.on++;
      }
      if (want !== "ok") continue;
      good++;
      const op = sub(g.P, O), ax = sub(g.X, s.A);
      if (!near(cosBetween(op, ax), 0) || !near(g.angle, 90, 1e-5)) tally.theorem++;
      if (!g.D || !rel(len(sub(g.D, O)) * len(op), R * R, 1e-6) || !near(crs(sub(g.D, s.A), ax) / len(ax), 0)) tally.inverse++;
      /* Proof 2: A, X (and P's other tangent point) lie on the polar of P. */
      const A2 = { x: 2 * g.D.x - s.A.x, y: 2 * g.D.y - s.A.y };
      if (!rel(dot(sub(s.A, O), op), R * R, 1e-6) || !rel(dot(sub(g.X, O), op), R * R, 1e-6) ||
          !near(len(sub(A2, O)), R, 1e-5) || !near(dot(sub(g.P, A2), sub(A2, O)) / R / len(sub(g.P, A2)), 0, 1e-5)) tally.proof2++;
      /* The hint marks, on a sample of slants. */
      if ((a + 2 * b + 3 * c) % 35 === 0) {
        const j = jCompute(arr(s.A), arr(s.B), arr(s.C));
        const want4 = [[j.o, j.X], [j.X, j.P], [j.P, arr(s.A)], [arr(s.A), j.o]]
          .map(([p, q]) => jMark(j.D, p, q)).filter(Boolean);
        const mine = C.hintMarks(g);
        /* the bytecode's first end lies towards its third argument, as the core's does */
        if (mine.length !== want4.length ||
            !mine.every((m, i) => m.every((p, k) => near(p.x, want4[i][k][0], 1e-5) && near(p.y, want4[i][k][1], 1e-5)))) tally.mark++;
      }
    }
  }
  check(`core and transcription agree on all ${total} slanted circle triples`, tally.cmp === 0, `${tally.cmp} differ`);
  check(`degeneracies are exactly: points coinciding, A halving arc BC (${noP}), BC a diameter (${noX}), both (${neither})`,
    tally.shape === 0 && noP > 0 && noX > 0 && neither > 0, `${tally.shape} wrong`);
  check("the circle through A, B, C is recovered", tally.circle === 0, `${tally.circle} wrong`);
  check("P is on the tangent at A and on BC; X is on both tangents at B and C", tally.on === 0, `${tally.on} wrong`);
  check("page: P lies outside the circle", tally.outside === 0, `${tally.outside} wrong`);
  check(`page: AX is perpendicular to OP in all ${good} regular positions`, tally.theorem === 0, `${tally.theorem} wrong`);
  check("D is on AX and OP*OD = R^2", tally.inverse === 0, `${tally.inverse} wrong`);
  check("proof 2: A and X lie on the polar of P, which passes through P's other tangent point", tally.proof2 === 0, `${tally.proof2} wrong`);
  check("the four hint marks match RightAngle.Mark", tally.mark === 0, `${tally.mark} wrong`);
}

/* ------------------------------------- 4. random pictures and proof 1 */

{
  const random = rng(20261204);
  const pick = () => ({ x: random() * 500, y: random() * 450 });
  let n = 0, cmp = 0, theorem = 0, fixed = 0, asPrintedPhi = 0, asPrintedBeta = 0;
  for (let i = 0; i < 40000; i++) {
    const s = { A: pick(), B: pick(), C: pick() };
    if (!agrees(s)) cmp++;
    const g = C.geometry(s);
    if (g.shape !== "ok" || g.circle.r > 2000) continue;
    const O = { x: g.circle.x, y: g.circle.y }, R = g.circle.r;
    if (len(sub(g.P, O)) > 1e4 || len(sub(g.X, O)) > 1e4) continue;
    n++;
    const op = len(sub(g.P, O)), ox = len(sub(g.X, O));
    if (!near(cosBetween(sub(g.P, O), sub(g.X, s.A)), 0, 1e-5)) theorem++;
    const angle = (v, p, q) => Math.acos(Math.max(-1, Math.min(1, cosBetween(sub(p, v), sub(q, v)))));
    const alpha = angle(s.C, g.P, O);          // PCO, as printed
    const phi = angle(g.P, s.A, O);            // APO, corrected
    const beta = angle(g.P, s.C, O);           // CPO, corrected
    const betaR = Math.min(beta, Math.PI - beta);
    /* A' and X' are feet on OP; distances measured from P towards O. */
    const along = (q) => dot(sub(q, g.P), sub(O, g.P)) / op;
    const ok1 = rel(op / Math.sin(alpha), R / Math.sin(beta), 1e-5) && rel(R / Math.sin(beta), op * Math.sin(phi) / Math.sin(beta), 1e-5);
    const ok2 = rel(along(s.A), op * Math.cos(phi) ** 2, 1e-5);
    const ok3 = rel(ox, R / Math.sin(alpha), 1e-5) && rel(along(g.X), op - ox * Math.sin(betaR), 1e-5) &&
      rel(along(g.X), op * Math.cos(phi) ** 2, 1e-5);
    if (!(ok1 && ok2 && ok3)) fixed++;
    const printedPhi = angle(O, s.A, g.P);     // "angle AOP"
    const printedBeta = angle(O, s.C, g.P);    // "COP"
    if (!rel(along(s.A), op * Math.cos(printedPhi) ** 2, 1e-3)) asPrintedPhi++;
    if (!rel(op / Math.sin(alpha), R / Math.sin(printedBeta), 1e-3)) asPrintedBeta++;
  }
  check("core and transcription agree on 40000 random pictures", cmp === 0, `${cmp} differ`);
  check(`the theorem holds on ${n} random pictures`, n > 30000 && theorem === 0, `${theorem} wrong`);
  check("proof 1's (1), (2), (3) hold with phi = APO and beta = CPO", fixed === 0, `${fixed} of ${n} wrong`);
  check("proof 1 as printed is wrong: phi = AOP breaks (2)", asPrintedPhi > 0.99 * n, `${asPrintedPhi} of ${n}`);
  check("proof 1 as printed is wrong: beta = COP breaks (1)", asPrintedBeta > 0.95 * n, `${asPrintedBeta} of ${n}`);
}

/* ------------------------------------------- 5. near the missing points */

{
  const O = { x: 250, y: 225 }, R = 90;
  let thr = true, limX = true, limP = true;
  for (const turn of [0, 0.3, 1.1, 2, 4.4]) {
    const at = (a) => ({ x: O.x + R * Math.cos(turn + a), y: O.y + R * Math.sin(turn + a) });
    /* Intersect's cut-off: R^2 sin(deviation) < 1. */
    thr = thr && C.geometry({ A: at(1), B: at(0), C: at(Math.PI - 0.9 / (R * R)) }).X === null &&
      C.geometry({ A: at(1), B: at(0), C: at(Math.PI - 1.1 / (R * R)) }).X !== null;
    const g = C.geometry({ A: at(1), B: at(0), C: at(Math.PI - 0.001) });
    limX = limX && Math.abs(cosBetween(sub(g.X, at(1)), sub(at(Math.PI), at(0)))) < 0.002;
    const h = C.geometry({ A: at(1.5001), B: at(0.5), C: at(2.5) });
    limP = limP && Math.abs(crs(sub(h.X, at(1.5001)), sub(O, at(1.5001)))) / len(sub(h.X, at(1.5001))) < 0.05;
  }
  check("the applet's cut-off of 1 decides when X is missing, at every slant", thr);
  check("as BC nears a diameter, AX turns perpendicular to BC", limX);
  check("as the tangent at A nears parallel to BC, AX passes through O", limP);
  const flat = C.geometry({ A: { x: 10, y: 10 }, B: { x: 210, y: 150 }, C: { x: 410, y: 290 } });
  check("a slanted straight line gives no circle, no hint and says so",
    flat.shape === "line" && C.hintMarks(flat).length === 0 && /straight line/.test(C.status(flat)));
  {
    // Near misses of each case: the words must not claim an exact fact.
    const say = (A, B, C3) => C.status(C.geometry({ A, B, C: C3 }));
    const nearParallel = say({ x: 100, y: 100 }, { x: 102, y: 100 }, { x: 101, y: 102 });
    const nearBC = say({ x: 100, y: 200 }, { x: 200, y: 200 }, { x: 200, y: 200.011 });
    const twice = say({ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 200, y: 160 });
    check("a cut-off P is only called parallel or nearly so", /or too nearly so/.test(nearParallel), nearParallel);
    check("B almost on C is not called a diameter", /so close together/.test(nearBC) && !/diameter/.test(nearBC), nearBC);
    check("two points in one place are not just called a straight line", /nearly coincide/.test(twice), twice);
  }
  check("a regular picture's status reports 90 degrees", /90\.0/.test(C.status(C.geometry(C.start()))));
  check("a mark is skipped when a direction is shorter than 2",
    C.mark({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 9 }) === null && C.mark({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 0, y: 9 }) !== null);
}

done("secant-and-tangents-2");
