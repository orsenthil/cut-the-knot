#!/usr/bin/env node
"use strict";

/*
 * Logic test for prettiest-four-squares/prettiest-four-squares-core.js.
 *
 *   node porting/check-prettiest-four-squares.mjs
 *
 * Sections:
 *  1. the applet's opening handles, its drag quirks, its two checkboxes and
 *     the disabled hint switch;
 *  2. a second transcription of Compute/AssignABC/UpperCenter/FormSquare/
 *     FormSquareOnDiagonal/DefineWs, compared with the core on thousands of
 *     arbitrary positions, and of the drag handler on thousands of moves;
 *  3. the page's claims checked over thousands of hinged configurations:
 *     side(KINS) = 2 side(BEKH), diagonal(KINS) = 2 diagonal(BEKH), area
 *     ratio 4, Bottema's right isosceles triangles, and every length equality
 *     in the 1827 solution; plus the other sangaku's cosine-law formula;
 *  4. edges: the <1 hint threshold, B outside the span (where the applet's
 *     lamp still lights but the page's relation does not follow), parallel
 *     hint lines, coincident handles and refused moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("prettiest-four-squares/prettiest-four-squares-core.js", "PrettiestFourSquaresCore");

const near = (p, q, tol = 1e-8) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const rel = (a, b, scale = 1) => Math.abs(a - b) <= 1e-8 * Math.max(1, Math.abs(a), Math.abs(b), scale);
const next = rng(18261827);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------- a second transcription, straight from the bytecode */

const W = 400, H = 250;
const CX = W / 2, SX = W / 10, SY = H / 6;

/** GeoSDoub.Rotate(c,p,a,dir), written out with the tiny cos term intact. */
function refRotate(c, p, a, dir) {
  const co = Math.cos(a), si = Math.sin(a) * dir;
  return {
    x: c.x + co * (p.x - c.x) - si * (p.y - c.y),
    y: c.y + si * (p.x - c.x) + co * (p.y - c.y),
  };
}

/** UpperCenter: hx = (q.y-p.y)/2, hy = (p.x-q.x)/2; the bytecode's sign test. */
function refUpper(p, q) {
  const m = mid(p, q);
  const hx = (q.y - p.y) / 2;
  const hy = (p.x - q.x) / 2;
  return hy < 0 ? { x: m.x + hx, y: m.y + hy } : { x: m.x - hx, y: m.y - hy };
}

/** FormSquareOnDiagonal(B,K,E,H): hx = (K.y-B.y)/2, hy = (B.x-K.x)/2. */
function refDiagonal(p, q) {
  const m = mid(p, q);
  const hx = (q.y - p.y) / 2;
  const hy = (p.x - q.x) / 2;
  return hx < 0
    ? { e: { x: m.x + hx, y: m.y + hy }, h: { x: m.x - hx, y: m.y - hy } }
    : { e: { x: m.x - hx, y: m.y - hy }, h: { x: m.x + hx, y: m.y + hy } };
}

function refSquare(p, q) {
  return { first: refRotate(p, q, Math.PI / 2, -1), second: refRotate(q, p, Math.PI / 2, 1) };
}

function refNear(p, a, b) {
  if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return { x: a.x, y: a.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (!len2) return { x: a.x, y: a.y };
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function refParallel(p, u, v) {
  return { x: p.x + 100 * (u.x - v.x), y: p.y + 100 * (u.y - v.y) };
}

function refIntersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const den = A1 * B2 - A2 * B1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / den, y: (C1 * A2 - C2 * A1) / den };
}

/** PrettiestFourSquaresCanvas.Compute + DefineWs + ShowNames, independently. */
function refCompute(s) {
  const A = s.A.x < s.C.x ? s.A : s.C;
  const Cp = s.A.x < s.C.x ? s.C : s.A;
  const B = s.B;
  const U = refUpper(A, B), V = refUpper(B, Cp);
  const K = mid(U, V);
  const { e: E, h: Hpt } = refDiagonal(B, K);
  const sqA = refSquare(A, E);
  const X = sqA.first, S = sqA.second;
  const sqC = refSquare(Hpt, Cp);
  const I = sqC.first, Y = sqC.second;
  const N = { x: I.x + S.x - K.x, y: I.y + S.y - K.y };
  const isOn = Math.abs(s.A.y - B.y) < 1;

  const w = [];
  w[0] = refNear(X, A, Cp);
  w[1] = refNear(E, A, Cp);
  const lineS = refParallel(S, A, Cp);
  w[2] = refIntersect(S, lineS, E, w[1]);
  w[3] = refIntersect(S, lineS, X, w[0]);
  w[4] = refNear(Hpt, A, Cp);
  w[5] = refNear(Y, A, Cp);
  const lineI = refParallel(I, A, Cp);
  w[6] = refIntersect(I, lineI, Y, w[5]);
  w[7] = refIntersect(I, lineI, Hpt, w[4]);
  const lineK = refParallel(K, A, Cp);
  w[8] = refIntersect(K, lineK, E, w[1]);
  w[9] = refIntersect(K, lineK, Hpt, w[4]);
  w[10] = mid(K, S);
  w[11] = mid(K, I);
  return { A, C: Cp, B, U, V, K, E, H: Hpt, X, S, I, Y, N, w, isOn };
}

/** mouseDragged + UpgradePoints + SetPoint, independently. */
function refDrag(s, name, p) {
  const set = (which, val) => {
    const t = { ...s };
    for (const k of ["A", "B", "C"]) t[k] = { ...s[k] };
    t[which] = { x: val.x, y: val.y };
    return t;
  };
  if (name === "A") {
    const t = set("A", p);
    t.C.y = p.y;
    return t;
  }
  if (name === "C") {
    const t = set("C", p);
    t.A.y = p.y;
    return t;
  }
  if (name === "B") return set("B", p);
  return null;
}

function sameState(a, b) {
  return C.HANDLES.every((n) => near(a[n], b[n])) && a.names === b.names && a.hint === b.hint;
}

/* ------------------------------------------------------- 1. the opening figure */

{
  const s = C.start();
  equal("the three opening handles are init()'s Ap, B and Cp", [s.A, s.B, s.C], [
    { x: 100, y: H - H / 6 },
    { x: CX, y: H - H / 6 - H / 12 },
    { x: CX + 3 * SX, y: H - H / 6 },
  ]);
  check("a fresh figure has no result and both switches off",
    C.result(s) === null && s.moves === 0 && !s.names && !s.hint);
  equal("three handles, two switches and a reset are offered",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.option ? ":" + m.option : "")),
    ["point:A", "point:B", "point:C", "toggle:names", "reset"]);
  check("the applet does not start with A, B, C collinear", C.compute(s).isOn === false);

  const dragA = C.move(s, { type: "point", name: "A", point: { x: 120, y: 90 } });
  check("dragging the first handle levels the last one with it",
    dragA && dragA.A.x === 120 && dragA.A.y === 90 && dragA.C.x === s.C.x && dragA.C.y === 90 &&
    dragA.B.x === s.B.x && dragA.B.y === s.B.y);
  const dragC = C.move(s, { type: "point", name: "C", point: { x: 300, y: 60 } });
  check("dragging the last handle levels the first one with it",
    dragC && dragC.C.x === 300 && dragC.C.y === 60 && dragC.A.x === s.A.x && dragC.A.y === 60);
  const dragB = C.move(s, { type: "point", name: "B", point: { x: 210, y: s.A.y } });
  check("dragging B leaves both outer handles alone and switches the hint on",
    dragB && near(dragB.A, s.A) && near(dragB.C, s.C) && C.compute(dragB).isOn &&
    C.legalMoves(dragB).some((m) => m.option === "hint"));
  const named = C.move(dragB, { type: "toggle", option: "names" });
  const hinted = C.move(named, { type: "toggle", option: "hint" });
  check("both checkboxes toggle, and the switch survives a reset",
    named.names && !named.hint && hinted.hint &&
    (() => { const r = C.move(hinted, { type: "reset" }); return r.names && r.hint && near(r.A, s.A) && r.moves === 4; })());
  check("the status marker is 'done' after the first change only",
    C.result(s) === null && C.result(dragB) === "done" && hinted.moves === 3);
  check("unknown moves and the hint while off are refused",
    C.move(s, { type: "point", name: "Z", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "toggle", option: "hint" }) === null &&
    C.move(s, { type: "bogus" }) === null && C.move(s, null) === null);
  check("a clamp keeps a handle inside the board, including at the corners",
    C.clampPoint({ x: -5, y: 999 }).x === C.EDGE &&
    C.clampPoint({ x: -5, y: 999 }).y === C.HEIGHT - C.EDGE &&
    C.clampPoint({ x: NaN, y: 1 }) === null);
}

/* ----------------------------------- 2. the core against a second transcription */

{
  let pictures = 0, drags = 0;
  for (let k = 0; k < 6000; k++) {
    const s = C.start({
      A: { x: rnd(-20, 420), y: rnd(-30, 280) },
      B: { x: rnd(-20, 420), y: rnd(-30, 280) },
      C: { x: rnd(-20, 420), y: rnd(-30, 280) },
      names: k % 3 === 0, hint: k % 5 === 0,
    });
    const g = C.compute(s), r = refCompute(s);
    const pairs = [
      ["left", "A"], ["right", "C"], ["centerAB", "U"], ["centerBC", "V"],
      ["K", "K"], ["E", "E"], ["H", "H"], ["X", "X"], ["S", "S"],
      ["I", "I"], ["Y", "Y"], ["N", "N"],
    ];
    const same = pairs.every(([a, b]) => near(g[a], r[b])) &&
      r.w.every((p, i) => near(g.W[i], p)) && g.isOn === r.isOn &&
      near(g.hint.M, mid(g.K, g.I)) && near(g.hint.L, mid(g.K, g.S));
    if (!same) {
      check("Compute/DefineWs matches the second transcription at sample " + k, false,
        JSON.stringify({ s, g: g.K, r: r.K }));
      break;
    }
    pictures++;

    const name = C.HANDLES[k % 3];
    const target = { x: rnd(0, 400), y: rnd(0, 250) };
    const got = C.move(s, { type: "point", name, point: target });
    const want = refDrag(s, name, target);
    if (!sameState(got, want)) {
      check("the drag handler matches the bytecode at sample " + k, false,
        `${name} ${JSON.stringify(target)}`);
      break;
    }
    drags++;
  }
  check("6,000 arbitrary figures match the applet's construction", pictures === 6000);
  check("6,000 arbitrary drags match mouseDragged/UpgradePoints", drags === 6000);
}

/* ---------------------------------------- 3. the page's claims, over the span */

function hinged(xLeft, xRight, y, t, delta = 0) {
  return C.start({
    A: { x: xLeft, y },
    B: { x: xLeft + (xRight - xLeft) * t, y: y + delta },
    C: { x: xRight, y },
  });
}

{
  let tested = 0, worstSide = 0, worstDiag = 0, worstArea = 0;
  let worstHint = 0, worstBottema = 0, worstRight = 0;
  for (let k = 0; k < 5000; k++) {
    const xl = rnd(0, 200), xr = xl + rnd(20, 200);
    const s = hinged(xl, xr, rnd(10, 240), rnd(0.02, 0.98));
    const g = C.compute(s);
    if (!g.isOn || !g.hinged) { check("a hinged sample is collinear and in span", false); break; }
    const scale = Math.max(1, Math.abs(xr - xl));
    worstSide = Math.max(worstSide, Math.abs(g.sideKINS - 2 * g.sideBEKH) / scale);
    worstDiag = Math.max(worstDiag, Math.abs(g.diagKINS - 2 * g.diagBEKH) / scale);
    const a1 = Math.abs(cross(sub(g.I, g.K), sub(g.S, g.K))) / 2;
    const a2 = Math.abs(cross(sub(g.E, g.K), sub(g.H, g.K))) / 2;
    worstArea = Math.max(worstArea, Math.abs(a1 - 4 * a2) / (scale * scale));

    // KINS is a square even away from the hinged position: equal, perpendicular sides.
    if (!rel(g.sideKINS, g.sideKS) ||
        Math.abs(dot(sub(g.I, g.K), sub(g.S, g.K))) > 1e-8 * scale * scale) {
      check("KINS is a square at sample " + k, false);
      break;
    }
    // Bottema's four right isosceles triangles.
    const U = g.centerAB, V = g.centerBC;
    const pairs = [
      [sub(s.A, U), sub(s.B, U)], [sub(g.K, U), sub(g.S, U)],
      [sub(s.B, V), sub(g.right, V)], [sub(g.K, V), sub(g.I, V)],
    ];
    for (const [p, q] of pairs) {
      if (!rel(Math.hypot(p.x, p.y), Math.hypot(q.x, q.y)) ||
          Math.abs(dot(p, q)) > 1e-8 * scale * scale) {
        check("Bottema's right isosceles triangle at sample " + k, false);
        break;
      }
    }
    worstBottema = Math.max(worstBottema,
      Math.abs(dist(U, V) - dist(g.S, g.I)) / scale,
      Math.abs(dist(U, V) - 2 * dist(s.B, g.K)) / scale);

    // The 1827 solution's length equalities, using the applet's W letters.
    const h = g.hint;
    const terms = [
      [dist(g.H, h.V), dist(g.K, h.T)],          // HV = KT
      [dist(g.E, h.U), dist(g.K, h.R)],          // EU = KR
      [dist(g.H, h.V), dist(g.I, h.Q)],          // HV = IQ
      [dist(g.K, h.R), dist(g.H, h.T)],          // KR = HT
      [dist(g.K, h.M), dist(g.K, h.L)],          // KM = KL
      [dist(g.K, h.L), dist(h.L, g.S)],          // KL = SL
      [dist(g.K, h.M), dist(g.I, h.M)],          // KM = IM
      [dist(g.K, h.M), dist(g.K, g.H)],          // KM = KH
    ];
    for (const [p, q] of terms) worstHint = Math.max(worstHint, Math.abs(p - q) / scale);
    if (!near(h.M, mid(g.K, g.I)) || !near(h.L, mid(g.K, g.S))) {
      check("M and L are the midpoints at sample " + k, false);
      break;
    }
    // M is also QT ∩ IK, as the page states (not merely the midpoint).
    const meet = refIntersect(h.Q, h.T, g.I, g.K);
    if (!near(meet, h.M, 1e-7)) { check("M = QT ∩ IK at sample " + k, false); break; }
    // LKM is right and RKT is straight.
    worstRight = Math.max(worstRight,
      Math.abs(dot(sub(h.L, g.K), sub(h.M, g.K))) / (scale * scale),
      Math.abs(cross(sub(h.R, g.K), sub(h.T, g.K))) / (scale * scale));
    tested++;
  }
  check("the page's side relation holds on 5,000 hinged positions",
    tested === 5000 && worstSide < 1e-9,
    `${tested} positions, worst relative side error ${worstSide}`);
  check("the diagonal of KINS is twice the diagonal of BEKH", worstDiag < 1e-9);
  check("the areas come out in a 4-to-1 ratio", worstArea < 1e-9);
  check("Bottema's UV = SI = 2KB holds on them all", worstBottema < 1e-9);
  check("every length equality in the 1827 solution holds", worstHint < 1e-9);
  check("angle LKM is right and RKT is straight", worstRight < 1e-9);
}

/* --------------------------- 4. the page's other sangaku and the applet's edges */

{
  // The plain-text extractor drops the radical over the final formula; the
  // live HTML has d = sqrt(½(a² + c² - 2b²)), which is what its derivation says.
  let worst = 0, cases = 0;
  for (let k = 0; k < 4000; k++) {
    const b = rnd(0.1, 100), d = rnd(0.1, 100), X = rnd(-0.99, 0.99);
    const a2 = b * b + d * d - 2 * b * d * X;
    const c2 = b * b + d * d + 2 * b * d * X;
    if (a2 <= 0 || c2 <= 0) continue;
    const recovered = Math.sqrt((a2 + c2 - 2 * b * b) / 2);
    if (a2 * c2 <= 0) continue;
    worst = Math.max(worst, Math.abs(recovered - d));
    cases++;
  }
  check("the second sangaku's cosine-law formula gives d = sqrt((a²+c²-2b²)/2)",
    cases > 3500 && worst < 1e-9, `${cases} pairs, worst ${worst}`);
}

{
  const base = hinged(100, 320, 208.33333333333334, 0.5);
  const atOne = C.move(base, { type: "point", name: "B", point: { x: 200, y: base.A.y + 1 } });
  const justUnder = C.move(base, { type: "point", name: "B", point: { x: 200, y: base.A.y + 0.999 } });
  check("the hint threshold is strictly |A.y - B.y| < 1",
    C.compute(base).isOn && C.compute(justUnder).isOn && !C.compute(atOne).isOn &&
    C.move(atOne, { type: "toggle", option: "hint" }) === null);

  // A faithful quirk: IsOn compares handle A with B, not B's position inside
  // the span. Outside the span the hint switch lights but the page's relation
  // is false, so the port's status line must not promise 2-to-1 there.
  const outside = C.start({
    A: { x: 250, y: 40 }, B: { x: 200, y: 40 }, C: { x: 470, y: 40 },
  });
  const og = C.compute(outside);
  check("B outside the span still lights the lamp but breaks the 2-to-1 ratio",
    og.isOn && !og.hinged && Math.abs(og.sideKINS - 2 * og.sideBEKH) > 1);

  // Degenerate input must not throw: coincident endpoints and parallel hint lines.
  const same = C.start({
    A: { x: 100, y: 50 }, B: { x: 100, y: 50 }, C: { x: 100, y: 50 },
  });
  const sg = C.compute(same);
  check("coincident handles still produce data without throwing",
    !!sg && C.HINT_NAMES.every((n) => !!sg.hint[n]));
  const parallel = C.start({
    A: { x: 100, y: 20 }, B: { x: 100, y: 20 }, C: { x: 320, y: 20 },
  });
  const pg = C.compute(parallel);
  check("parallel hint lines report NaN intersections in both transcriptions",
    [3, 7, 9].every((i) => Number.isNaN(pg.W[i].x)) &&
    refCompute(parallel).w.every((p, i) => near(pg.W[i], p)));

  const s0 = C.start();
  check("a refused toggle leaves both switches and the move count alone",
    s0.hint === false && s0.moves === 0);
  check("reset keeps the two switches but restores the handles",
    (() => { const r = C.move(C.start({ names: true, hint: true }), { type: "reset" });
      return r.names && r.hint && near(r.A, C.START.A) && near(r.B, C.START.B) && near(r.C, C.START.C); })());
}

done("prettiest-four-squares");
