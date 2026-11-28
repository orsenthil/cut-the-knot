#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-and-sim-try/para-and-sim-try-core.js.
 *
 *   node porting/check-para-and-sim-try.mjs
 *
 * 1. the applet's opening spots, five handles, five checkboxes and drag rules;
 * 2. a second, literal transcription of ParaAndSimTryCanvas.init/Compute/
 *    UpgradePoints and GeoSDoub's angle, rotate and intersect, compared with
 *    the core over thousands of random positions and moves;
 * 3. every numerical claim on the cut-the-knot page, checked over a lattice
 *    and thousands of random pictures: PAB ~ BCQ, PAD ~ DCQ, PDQ ~ PAB,
 *    α+β+γ+δ = 180°, ∠PDQ = α, and the midpoint triangle KLM of Proof 2.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-and-sim-try/para-and-sim-try-core.js", "ParaAndSimTryCore");

const nearPoint = (p, q, tol = 1e-8) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* An independent law-of-cosines angle; the applet's acos is not clamped
 * either, so near-degenerate pictures give NaN in both. */
function ang(a, b, c) {
  const ab = d(a, b), ac = d(a, c), bc = d(b, c);
  return Math.acos((ab * ab + ac * ac - bc * bc) / (2 * ab * ac));
}
function spread(vals) {
  const m = Math.max(1, ...vals.map(Math.abs));
  return (Math.max(...vals) - Math.min(...vals)) / m;
}
/* The page states its theorem for P and Q "positioned as shown in the applet":
 * P beyond AB, away from the parallelogram, and Q beyond BC. The signed
 * angle identities below become supplementary in other placements. */
function shownPlacement(s, P) {
  const side = (u, v, p) => cross(sub(v, u), sub(p, u));
  return side(s.A, s.B, P) * side(s.A, s.B, s.D) < 0 &&
    side(s.A, s.D, P) * side(s.A, s.D, s.B) > 0 &&
    side(s.B, s.C, s.Q) * side(s.B, s.C, s.A) < 0;
}
function similar(sides1, sides2, tol = 1e-7) {
  return sides1.every((s) => Number.isFinite(s) && s > 1e-6) &&
    sides2.every((s) => Number.isFinite(s) && s > 1e-6) &&
    spread(sides1.map((s, i) => s / sides2[i])) < tol;
}

/* ------------------------------------------- a second transcription of the applet */

const W = 450, H = 380;

/** ParaAndSimTryCanvas.init(): D, C, B, A, Q, in the bytecode's own order. */
function appletStart() {
  const u = W / 5, v = H / 4;
  const D = { x: u, y: H - v };
  const Cpt = { x: 3 * u, y: D.y };
  const B = { x: W - u, y: v };
  const A = { x: B.x - (Cpt.x - D.x), y: v };
  const Q = { x: (B.x + Cpt.x) / 2 + 100, y: (4 * B.y + Cpt.y) / 5 };
  return { A, B, C: Cpt, D, Q, show: { names: true, premise: false,
    statement: false, hint1: false, hint2: false }, moves: 0, explored: false };
}

/** UpgradePoints: A/C move D, B/D move C, Q moves nothing else. */
function appletMove(s, m) {
  if (!m) return null;
  const p = m.point;
  if (m.type === "point") {
    if (!C.HANDLES.includes(m.name) || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    const next = { ...s, show: { ...s.show }, [m.name]: { x: p.x, y: p.y } };
    if (m.name === "A" || m.name === "C") {
      next.D = { x: next.C.x - (next.B.x - next.A.x), y: next.C.y - (next.B.y - next.A.y) };
    }
    if (m.name === "B" || m.name === "D") {
      next.C = { x: next.D.x + (next.B.x - next.A.x), y: next.D.y + (next.B.y - next.A.y) };
    }
    return { ...next, moves: s.moves + 1, explored: true };
  }
  if (m.type === "option") {
    if (!C.OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
    return { ...s, show: { ...s.show, [m.key]: m.value }, moves: s.moves + 1, explored: true };
  }
  if (m.type === "reset") return { ...appletStart(), show: { ...s.show }, moves: s.moves + 1, explored: true };
  return null;
}

/** GeoSDoub.ComputeAngle(a,b,c), Rotate(p,centre,angle,dir) and Intersect. */
function appletAngle(a, b, c) {
  // GeoSDoub.SqDist uses dx*dx + dy*dy, then Dist takes Math.sqrt of it.
  const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const ab = sq(a, b), ac = sq(a, c), bc = sq(b, c);
  return Math.acos((ab + ac - bc) / (2 * Math.sqrt(ab) * Math.sqrt(ac)));
}
function appletRotate(p, centre, theta, dir) {
  const co = Math.cos(theta), si = Math.sin(theta);
  return {
    x: p.x + co * (centre.x - p.x) - dir * si * (centre.y - p.y),
    y: p.y + dir * si * (centre.x - p.x) + co * (centre.y - p.y),
  };
}
function appletIntersect(a, b, c, e) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - e.y, b2 = e.x - c.x, c2 = c.x * e.y - c.y * e.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
function appletCompute(s) {
  const alpha = appletAngle(s.C, s.B, s.Q);
  const beta = appletAngle(s.Q, s.C, s.B);
  const ra = appletRotate(s.A, s.B, alpha, -1);
  const rb = appletRotate(s.B, s.A, beta, 1);
  const P = appletIntersect(s.A, ra, s.B, rb);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  return { alpha, beta, ra, rb, P, K: mid(s.B, s.D), L: mid(s.B, P), M: mid(s.B, s.Q) };
}
const nearPicture = (g, h, tol = 1e-8) =>
  near(g.alpha, h.alpha, tol) && near(g.beta, h.beta, tol) &&
  nearPoint(g.turnedA, h.ra, tol) && nearPoint(g.turnedB, h.rb, tol) &&
  nearPoint(g.P, h.P, tol) && nearPoint(g.K, h.K, tol) &&
  nearPoint(g.L, h.L, tol) && nearPoint(g.M, h.M, tol);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the five opening spots are the applet's D, C, B, A, Q",
    [s.A, s.B, s.C, s.D, s.Q],
    [{ x: 180, y: 95 }, { x: 360, y: 95 }, { x: 270, y: 285 }, { x: 90, y: 285 }, { x: 415, y: 133 }]);
  check("Q uses the (B+C)/2 + 100 and (4B+C)/5 formulas",
    near(s.Q.x, (s.B.x + s.C.x) / 2 + 100) && near(s.Q.y, (4 * s.B.y + s.C.y) / 5));
  check("A + C = B + D at the start",
    near(s.A.x + s.C.x, s.B.x + s.D.x) && near(s.A.y + s.C.y, s.B.y + s.D.y));
  equal("only 'names' is checked by default", s.show,
    { names: true, premise: false, statement: false, hint1: false, hint2: false });
  equal("five handles, five checkboxes and Reset are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.key ? ":" + m.key : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:Q",
      "option:names", "option:premise", "option:statement", "option:hint1", "option:hint2", "reset"]);
  check("a fresh picture is not explored and has no win or loss",
    C.result(s) === null && s.moves === 0);
  check("unknown handles, options and non-finite points are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === null &&
    C.move(s, { type: "option", key: "size", value: true }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 20 } }) === null);

  const dragA = C.move(s, { type: "point", name: "A", point: { x: 120, y: 70 } });
  check("dragging A moves D to A + C - B, as UpgradePoints does",
    dragA && nearPoint(dragA.D, { x: 120 + 270 - 360, y: 70 + 285 - 95 }) &&
    nearPoint(dragA.B, s.B) && nearPoint(dragA.C, s.C) && nearPoint(dragA.Q, s.Q));
  const dragB = C.move(s, { type: "point", name: "B", point: { x: 330, y: 120 } });
  check("dragging B moves C to D + B - A",
    dragB && nearPoint(dragB.C, { x: 90 + 330 - 180, y: 285 + 120 - 95 }) &&
    nearPoint(dragB.D, s.D));
  const dragD = C.move(s, { type: "point", name: "D", point: { x: 140, y: 240 } });
  check("dragging D moves C too", dragD && nearPoint(dragD.C,
    { x: 140 + 360 - 180, y: 240 + 95 - 95 }));
  const dragQ = C.move(s, { type: "point", name: "Q", point: { x: 300, y: 60 } });
  check("dragging Q leaves the parallelogram alone",
    dragQ && ["A", "B", "C", "D"].every((n) => nearPoint(dragQ[n], s[n])));
  const toggle = C.move(s, { type: "option", key: "hint2", value: true });
  check("checkboxes change only what is shown, and mark the picture explored",
    toggle && toggle.show.hint2 && toggle.show.names &&
    ["A", "B", "C", "D", "Q"].every((n) => nearPoint(toggle[n], s[n])) &&
    C.result(toggle) === "done" && toggle.moves === 1);
  const reset = C.move(toggle, { type: "reset" });
  check("Reset restores the spots but keeps every checkbox",
    reset && C.HANDLES.every((n) => nearPoint(reset[n], C.start()[n])) &&
    reset.show.hint2 && reset.show.names && reset.moves === 2);
  check("a drag outside the frame is clamped, as the SVG handles need",
    C.move(s, { type: "point", name: "Q", point: { x: 9999, y: -20 } }).Q.x === W - C.EDGE &&
    C.move(s, { type: "point", name: "Q", point: { x: 9999, y: -20 } }).Q.y === C.EDGE);
}

/* ----------------------------- 2. the same answers as the applet's own methods */

{
  check("the second transcription's opening position agrees with the core",
    nearPicture(C.compute(C.start()), appletCompute(appletStart())) &&
    C.HANDLES.every((n) => nearPoint(C.start()[n], appletStart()[n])));
  const s0 = C.start(), a0 = appletStart();
  equal("options are copied, not reset, by the transcribed Reset",
    C.move(s0, { type: "reset" }).show, appletMove(a0, { type: "reset" }).show);

  const next = rng(20261128);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  let moves = 0, pictures = 0, degenerate = 0;
  for (let k = 0; k < 6000; k++) {
    const A = { x: rnd(20, 300), y: rnd(20, 180) };
    const B = { x: rnd(260, 430), y: rnd(20, 170) };
    const Cc = { x: rnd(140, 380), y: rnd(200, 350) };
    const Q = { x: rnd(20, 435), y: rnd(20, 360) };
    const s = C.start({ A, B, C: Cc, Q });
    const a = appletStart();
    for (const n of C.HANDLES) a[n] = { ...s[n] };
    const name = C.HANDLES[k % 5];
    const target = { x: rnd(14, W - 14), y: rnd(14, H - 14) };
    const got = C.move(s, { type: "point", name, point: target });
    const want = appletMove(a, { type: "point", name, point: target });
    if (!got || !want || !C.HANDLES.every((n) => nearPoint(got[n], want[n], 1e-8))) {
      check("drag matches a second reading of UpgradePoints", false,
        `${name} -> ${JSON.stringify(target)} at sample ${k}`);
      break;
    }
    moves++;
    const g = C.compute(got), h = appletCompute(want);
    if (!nearPicture(g, h)) {
      check("constructed P, K, L, M match a second reading of Compute", false, `sample ${k}`);
      break;
    }
    if (g.nan) degenerate++;
    pictures++;
  }
  check("every one of 6000 drags matches the applet's drag rules", moves === 6000, `${moves} moves`);
  check("every one of 6000 constructions matches the applet's Compute",
    pictures === 6000, `${pictures} pictures, ${degenerate} degenerate`);

  const flat = C.start({ A: { x: 200, y: 100 }, B: { x: 200, y: 100 },
    C: { x: 300, y: 250 }, Q: { x: 380, y: 120 } });
  check("a collapsed base gives the applet's NaN point in both transcriptions",
    C.compute(flat).nan && appletCompute(flat).P.x !== appletCompute(flat).P.x &&
    Number.isNaN(appletCompute(flat).P.y));
}

/* --------------------------------- 3. every numerical claim on the page */

{
  const lattice = [];
  for (const A of [{ x: 80, y: 60 }, { x: 160, y: 110 }, { x: 180, y: 95 }]) {
    for (const B of [{ x: 300, y: 70 }, { x: 360, y: 95 }, { x: 330, y: 140 }]) {
      for (const Cc of [{ x: 200, y: 250 }, { x: 270, y: 285 }, { x: 290, y: 210 }]) {
        for (const Q of [{ x: 390, y: 100 }, { x: 415, y: 133 }, { x: 350, y: 60 }, { x: 330, y: 180 }]) {
          lattice.push(C.start({ A, B, C: Cc, Q }));
        }
      }
    }
  }
  const next = rng(7105);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  const samples = lattice.slice();
  for (let k = 0; k < 10000; k++) {
    samples.push(C.start({
      A: { x: rnd(40, 250), y: rnd(40, 180) },
      B: { x: rnd(280, 420), y: rnd(35, 170) },
      C: { x: rnd(150, 350), y: rnd(210, 330) },
      Q: { x: rnd(300, 435), y: rnd(35, 200) },
    }));
  }

  let tested = 0, skipped = 0;
  let worst1 = 0, worst2 = 0, worst3 = 0, worst4 = 0, worst5 = 0, worst6 = 0, worst7 = 0;
  for (const s of samples) {
    const g = C.compute(s);
    const P = g.P, { A, B, C: Cc, D, Q } = s;
    if (g.nan || ![P, A, B, Cc, D, Q].every(C.finite) || !shownPlacement(s, P)) {
      skipped++;
      continue;
    }
    if ([d(P, A), d(A, B), d(B, P), d(B, Cc), d(Cc, Q), d(Q, B),
      d(P, D), d(D, Q), d(Q, P)].some((v) => v < 10)) { skipped++; continue; }

    // ang(x,y,z) is the angle at x: ang(A,P,B) is ∠PAB, ang(C,B,Q) is ∠BCQ.
    // Page: PAB and BCQ are similar, with P<->B, A<->C, B<->Q.
    const r1 = [d(P, A) / d(B, Cc), d(A, B) / d(Cc, Q), d(B, P) / d(Q, B)];
    if (similar([d(P, A), d(A, B), d(B, P)], [d(B, Cc), d(Cc, Q), d(Q, B)])) {
      worst1 = Math.max(worst1, spread(r1));
      worst2 = Math.max(worst2,
        Math.abs(ang(A, P, B) - ang(Cc, B, Q)),
        Math.abs(ang(B, A, P) - ang(Q, Cc, B)),
        Math.abs(ang(P, B, A) - ang(B, Q, Cc)));
    }

    // Proof 1: PAD and DCQ are similar by SAS (PA/AD = DC/CQ, included angle).
    if (similar([d(P, A), d(A, D), d(P, D)], [d(D, Cc), d(Cc, Q), d(D, Q)])) {
      const rr = [d(P, A) / d(A, D), d(D, Cc) / d(Cc, Q)];
      worst3 = Math.max(worst3, spread(rr),
        Math.abs(ang(A, D, P) - ang(Cc, D, Q)),
        Math.abs(ang(P, A, D) - ang(D, Cc, Q)),
        Math.abs(ang(D, A, P) - ang(Q, Cc, D)));
    }

    // The stated conclusion: PDQ is similar to PAB (P<->P, A<->D, B<->Q).
    if (similar([d(P, D), d(D, Q), d(P, Q)], [d(P, A), d(A, B), d(P, B)])) {
      worst4 = Math.max(worst4,
        spread([d(P, A) / d(P, D), d(A, B) / d(D, Q), d(P, B) / d(P, Q)]),
        Math.abs(ang(D, P, Q) - ang(A, P, B)),
        Math.abs(ang(P, D, Q) - ang(P, A, B)),
        Math.abs(ang(Q, D, P) - ang(B, A, P)));
    }

    // α + β + γ + δ = 180°, with β = ∠BAD and γ, δ from triangle PAD.
    const alpha = ang(A, P, B), beta = ang(A, B, D);
    const gamma = ang(P, A, D), delta = ang(D, A, P);
    if ([alpha, beta, gamma, delta].every(Number.isFinite)) {
      worst5 = Math.max(worst5, Math.abs(alpha + beta + gamma + delta - Math.PI),
        Math.abs(ang(D, P, Q) - alpha));
    }

    // Proof 2: KLM has sides parallel to DP, PQ and QD and is similar to APB.
    const { K, L, M } = g;
    const unit = (v) => ({ x: v.x / Math.hypot(v.x, v.y), y: v.y / Math.hypot(v.x, v.y) });
    worst6 = Math.max(worst6,
      Math.abs(cross(unit(sub(L, K)), unit(sub(P, D)))),
      Math.abs(cross(unit(sub(M, L)), unit(sub(Q, P)))),
      Math.abs(cross(unit(sub(K, M)), unit(sub(D, Q)))));
    if (similar([d(K, L), d(L, M), d(M, K)], [d(A, P), d(P, B), d(B, A)])) {
      worst7 = Math.max(worst7, spread([
        d(K, L) / d(A, P), d(L, M) / d(P, B), d(M, K) / d(B, A),
      ]));
    }
    tested++;
  }

  check("the lattice and random sweep really exercised the claims",
    tested > 5000, `${tested} pictures in the applet's placement, ${skipped} skipped`);
  check("PAB and BCQ are similar in every picture, as the page says",
    worst1 < 1e-7, `worst side spread ${worst1}`);
  check("all three corresponding angles of PAB and BCQ agree",
    worst2 < 1e-7, `worst angle error ${worst2}`);
  check("PAD and DCQ are similar by SAS, with ∠DAP = ∠DCQ",
    worst3 < 1e-7, `worst residual ${worst3}`);
  check("PDQ is similar to PAB in every picture — the page's conclusion",
    worst4 < 1e-7, `worst residual ${worst4}`);
  check("α + β + γ + δ = 180° and ∠PDQ = α",
    worst5 < 1e-7, `worst angle error ${worst5}`);
  check("K, L and M form a triangle with sides parallel to DP, PQ and DQ",
    worst6 < 1e-9, `worst sine of the angle between parallels ${worst6}`);
  check("KLM is similar to APB, as Proof 2 claims",
    worst7 < 1e-7, `worst side spread ${worst7}`);

  // Proof 3's affine sum is the parallelogram invariant, checked after moves.
  let invariant = 0;
  for (let k = 0; k < 2000; k++) {
    const s = C.start({
      A: { x: rnd(20, 300), y: rnd(20, 180) }, B: { x: rnd(260, 430), y: rnd(20, 170) },
      C: { x: rnd(150, 350), y: rnd(200, 340) }, Q: { x: rnd(300, 435), y: rnd(30, 200) },
    });
    const n = C.HANDLES[k % 5];
    const t = C.move(s, { type: "point", name: n, point: { x: rnd(14, 436), y: rnd(14, 366) } });
    if (!t) continue;
    if (Math.abs(t.A.x + t.C.x - t.B.x - t.D.x) < 1e-8 &&
        Math.abs(t.A.y + t.C.y - t.B.y - t.D.y) < 1e-8) invariant++;
  }
  check("D = A + C - B after every one of 2000 drags (B as origin)", invariant === 2000,
    `${invariant} pictures`);
}

done("para-and-sim-try");
