#!/usr/bin/env node
"use strict";

/*
 * Logic test for projective-maxwell/projective-maxwell-core.js.
 *
 *   node porting/check-projective-maxwell.mjs
 *
 * The opening figure, all six crossings and every drag handler are written a
 * second time straight from the applet's bytecode (GeoSDoub.Intersect and
 * NearestPoint, Compute, ComputeIntersection, UpgradeT/S/V, RecomputeVertex)
 * and compared with the core over board sizes and thousands of random drags.
 *
 * The cut-the-knot page claims that the six points cut out by a line L on the
 * sides of two triangles also lie on cevians of the other triangle, and that
 * the two triples of cevians are concurrent together. The implication is not
 * automatic (the applet's opening figure is NOT a concurrent one), so the test
 * builds configurations that satisfy one concurrence by construction - a
 * lattice of points and drags, in both directions - and checks the other. It
 * also pushes L off to infinity with a projective map and checks that the
 * resulting parallel-line construction is the classical Maxwell theorem.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("projective-maxwell/projective-maxwell-core.js", "ProjectiveMaxwellCore");
const EPS = 1e-7;
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (a, b, tol = EPS) => Math.abs(a - b) <= tol;
const samePt = (a, b, tol = EPS) => finite(a) && finite(b) &&
  near(a.x, b.x, tol) && near(a.y, b.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* --------------------------------- a second transcription of the applet code */

/*
 * GeoSDoub.Intersect: a=y0-y1, b=x1-x0, c=x0*y1-y0*x1;
 * det = a1*b2 - a2*b1; NaN when |det| < 1. The one-unit test is absolute, in
 * board pixels, and is deliberately not a relative tolerance.
 */
function jIntersect(p, q, r, s) {
  const a1 = p.y - q.y;
  const b1 = q.x - p.x;
  const c1 = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y;
  const b2 = s.x - r.x;
  const c2 = r.x * s.y - r.y * s.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.NearestPoint(p,L1,L2): t = ((p-L1).u)/(u.u). */
function jNearest(p, l1, l2) {
  const ux = l2.x - l1.x, uy = l2.y - l1.y;
  const vx = p.x - l1.x, vy = p.y - l1.y;
  if (ux * ux + uy * uy < 0.1) return { x: p.x, y: p.y };
  const t = (vx * ux + vy * uy) / (ux * ux + uy * uy);
  return { x: l1.x + t * ux, y: l1.y + t * uy };
}

const jCrossing = (p, q, L) => jIntersect(p, q, L.a, L.b);

/** Canvas.init(): integer division is Java's, including 2*W/7. */
function jStart(W, H, showNames) {
  const id = (n) => Math.trunc(n);
  const v = {
    A: { x: id(W / 4), y: id(3 * H / 4) },
    B: { x: id(W / 3), y: id(2 * H / 3) },
    C: { x: id(2 * W / 7), y: id(H / 2) },
    N: { x: id(W / 4) + id(W / 2), y: id(3 * H / 4) },
    P: { x: id(W / 3) + id(W / 2), y: id(2 * H / 3) },
    M: { x: id(2 * W / 7) + id(W / 2), y: id(H / 2) },
  };
  const L = { a: { x: 0, y: id(5 * H / 6) }, b: { x: W, y: id(5 * H / 6) } };
  const o = {
    A0: jCrossing(v.B, v.C, L), B0: jCrossing(v.C, v.A, L), C0: jCrossing(v.A, v.B, L),
    A1: jCrossing(v.N, v.P, L), B1: jCrossing(v.P, v.M, L), C1: jCrossing(v.M, v.N, L),
  };
  const zero = { x: 0, y: 0 };
  const s = { width: W, height: H, showNames, vertices: v, line: L, onLine: o,
    derived: { Ap: zero, Bp: zero, Cp: zero, Mp: zero, Np: zero, Pp: zero } };
  return jCompute(s);
}

/** Canvas.Compute(): ComputeIntersection writes into a kept DoubPoint on NaN. */
function jCompute(s) {
  const v = s.vertices, o = s.onLine, old = s.derived;
  const assign = (p, q, r, t, key) => {
    const hit = jIntersect(r, t, p, q);
    return finite(hit) ? hit : { x: old[key].x, y: old[key].y };
  };
  const d = {
    Cp: assign(v.A, v.B, v.C, o.C1, "Cp"),
    Ap: assign(v.B, v.C, v.A, o.A1, "Ap"),
    Bp: assign(v.C, v.A, v.B, o.B1, "Bp"),
    Pp: assign(v.M, v.N, v.P, o.C0, "Pp"),
    Mp: assign(v.N, v.P, v.M, o.A0, "Mp"),
    Np: assign(v.P, v.M, v.N, o.B0, "Np"),
  };
  const centre = (a, ap, b, bp, c, cp) => {
    const u = jIntersect(b, bp, a, ap);
    const w = jIntersect(c, cp, a, ap);
    if (!finite(u) || !finite(w) || distance(u, w) >= 1) return null;
    return { x: (u.x + w.x) / 2, y: (u.y + w.y) / 2 };
  };
  d.ABC = centre(v.A, d.Ap, v.B, d.Bp, v.C, d.Cp);
  d.MNP = centre(v.M, d.Mp, v.N, d.Np, v.P, d.Pp);
  return { ...s, derived: d };
}

function jUpgrade(s) {
  const v = s.vertices, L = s.line;
  return { ...s, onLine: {
    A0: jCrossing(v.B, v.C, L), B0: jCrossing(v.C, v.A, L), C0: jCrossing(v.A, v.B, L),
    A1: jCrossing(v.N, v.P, L), B1: jCrossing(v.P, v.M, L), C1: jCrossing(v.M, v.N, L),
  } };
}

/** Canvas.RecomputeVertex(a,b,target,c,d): intersect(a,c) with line(b,d). */
function jVertex(target, a, b, c, d) {
  const hit = jIntersect(a, c, b, d);
  return finite(hit) ? hit : { x: target.x, y: target.y };
}

function jMoveVertex(s, name, q) {
  const v = { ...s.vertices, [name]: { x: q.x, y: q.y } };
  const o = { ...s.onLine };
  if (name === "B" || name === "C") o.A0 = jCrossing(v.B, v.C, s.line);
  if (name === "C" || name === "A") o.B0 = jCrossing(v.C, v.A, s.line);
  if (name === "A" || name === "B") o.C0 = jCrossing(v.A, v.B, s.line);
  if (name === "N" || name === "P") o.A1 = jCrossing(v.N, v.P, s.line);
  if (name === "P" || name === "M") o.B1 = jCrossing(v.P, v.M, s.line);
  if (name === "M" || name === "N") o.C1 = jCrossing(v.M, v.N, s.line);
  return jCompute({ ...s, vertices: v, onLine: o });
}

function jMoveOnLine(s, name, q) {
  const o = { ...s.onLine, [name]: jNearest(q, s.line.a, s.line.b) };
  const v = { ...s.vertices };
  if (name === "A0") v.B = jVertex(v.B, o.A0, v.A, v.C, o.C0);
  if (name === "B0") v.C = jVertex(v.C, o.B0, v.B, v.A, o.A0);
  if (name === "C0") v.A = jVertex(v.A, o.C0, v.C, v.B, o.B0);
  if (name === "A1") v.N = jVertex(v.N, o.A1, v.M, v.P, o.C1);
  if (name === "B1") v.P = jVertex(v.P, o.B1, v.N, v.M, o.A1);
  if (name === "C1") v.M = jVertex(v.M, o.C1, v.P, v.N, o.B1);
  return jCompute({ ...s, vertices: v, onLine: o });
}

function jMoveLine(s, delta) {
  const L = { a: { x: s.line.a.x + delta.x, y: s.line.a.y + delta.y },
    b: { x: s.line.b.x + delta.x, y: s.line.b.y + delta.y } };
  return jCompute(jUpgrade({ ...s, line: L }));
}

function jMoveTriangle(s, which, delta) {
  const v = { ...s.vertices };
  for (const name of which === "ABC" ? ["A", "B", "C"] : ["M", "N", "P"]) {
    v[name] = { x: v[name].x + delta.x, y: v[name].y + delta.y };
  }
  return jCompute(jUpgrade({ ...s, vertices: v }));
}

function sameState(label, s, j, tol = 1e-6) {
  const all = [
    ...["A", "B", "C", "M", "N", "P"].map((n) => ["v." + n, s.vertices[n], j.vertices[n]]),
    ...["A0", "B0", "C0", "A1", "B1", "C1"].map((n) => ["o." + n, s.onLine[n], j.onLine[n]]),
    ...["Ap", "Bp", "Cp", "Mp", "Np", "Pp"].map((n) => ["d." + n, s.derived[n], j.derived[n]]),
    ["line.a", s.line.a, j.line.a], ["line.b", s.line.b, j.line.b],
    ["ABC", s.derived.ABC, j.derived.ABC], ["MNP", s.derived.MNP, j.derived.MNP],
  ];
  let worst = 0, bad = "";
  for (const [key, a, b] of all) {
    if (a === null || b === null) {
      if (a !== b) { worst = Infinity; bad = " " + key + ":null"; }
      continue;
    }
    if (finite(a) !== finite(b)) { worst = Infinity; bad = " " + key + ":finite"; continue; }
    if (!finite(a)) continue;
    const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    if (d > worst) { worst = d; bad = " " + key; }
  }
  check(label + " matches the bytecode", s.showNames === j.showNames && worst <= tol,
    `worst${bad}=${worst}`);
}

/* ------------------------------------------------- 1. the opening configuration */

{
  const s = C.start();
  check("the applet tag's board is 600 by 500", s.width === 600 && s.height === 500);
  check("the opening vertices use Java integer division",
    samePt(s.vertices.A, { x: 150, y: 375 }) &&
    samePt(s.vertices.B, { x: 200, y: 333 }) &&
    samePt(s.vertices.C, { x: 171, y: 250 }));
  check("the second triangle starts as a 300-unit horizontal copy of the first",
    ["A", "B", "C"].every((n, i) => samePt(s.vertices[{ A: "N", B: "P", C: "M" }[n]],
      { x: s.vertices[n].x + 300, y: s.vertices[n].y })));
  check("line L starts horizontal at y = 5*500/6, truncated",
    samePt(s.line.a, { x: 0, y: 416 }) && samePt(s.line.b, { x: 600, y: 416 }));
  check("all six crossings lie on L", C.ON.every((n) => samePt(s.onLine[n],
    { x: s.onLine[n].x, y: 416 }, 1e-9)));
  check("names are shown by default, as the applet's show=1 parameter", s.showNames === true);
  check("the opening figure is deliberately NOT a concurrent one",
    !s.derived.ABC && !s.derived.MNP);
  const j = jStart(600, 500, true);
  sameState("the opening figure", s, j);
  check("the page's label order matches the applet's side crossings",
    samePt(s.onLine.A0, j.onLine.A0) && samePt(s.onLine.B1, j.onLine.B1));
}

/* -------------------------------- 2. all board sizes and both drawing modes */

{
  let n = 0;
  for (const width of [300, 400, 600, 800]) {
    for (const height of [240, 300, 500, 600]) {
      sameState(`start ${width}x${height}`, C.start({ width, height }),
        jStart(width, height, true));
      n++;
    }
  }
  check("16 board sizes were compared", n === 16);
}

/* ------------------------------ 3. random drags of every handle, thousands */

{
  const rnd = rng(7181);
  const names = [...C.SIDES, ...C.M_SIDES, ...C.ON];
  let n = 0;
  for (let k = 0; k < 300; k++) {
    const width = [400, 600, 800][k % 3], height = [300, 500, 600][k % 3];
    let s = C.start({ width, height }), j = jStart(width, height, true);
    for (let step = 0; step < 4; step++) {
      const which = names[Math.floor(rnd() * names.length)];
      const q = { x: 10 + rnd() * (width - 20), y: 10 + rnd() * (height - 20) };
      if (C.ON.includes(which)) {
        s = C.moveOnLine(s, which, q); j = jMoveOnLine(j, which, q);
      } else {
        s = C.moveVertex(s, which, q); j = jMoveVertex(j, which, q);
      }
      sameState(`drag ${k}.${step} ${which}`, s, j);
      n++;
    }
    const delta = { x: rnd() * 60 - 30, y: rnd() * 60 - 30 };
    s = C.moveLine(s, delta); j = jMoveLine(j, delta);
    sameState(`line drag ${k}`, s, j);
    const tri = k % 2 ? "ABC" : "MNP";
    s = C.moveTriangle(s, tri, delta); j = jMoveTriangle(j, tri, delta);
    sameState(`triangle drag ${k} ${tri}`, s, j);
    n += 2;
  }
  check("1800 random drags were compared with the bytecode", n === 1800);
}

/* ------------------------------- 4. page claim: the six crossings stay put */

{
  const rnd = rng(4412);
  let cases = 0, worstSide = 0, worstLine = 0;
  for (let k = 0; k < 1200; k++) {
    let s = C.start();
    for (const name of [...C.SIDES, ...C.M_SIDES]) {
      s = C.moveVertex(s, name,
        { x: 20 + rnd() * 560, y: 20 + rnd() * 360 });
    }
    if (k % 3 === 0) s = C.moveLine(s, { x: rnd() * 100 - 50, y: rnd() * 100 - 50 });
    const err = C.incidence(s);
    if (err.some((e) => !Number.isFinite(e))) continue;
    cases++;
    for (let i = 0; i < 3; i++) {
      worstSide = Math.max(worstSide, err[i], err[i + 3]);
    }
    worstLine = Math.max(worstLine, ...err);
  }
  check("1200 random pictures were used for the incidence claim", cases === 1200);
  check(`each A0,B0,C0 sits on its side of ABC (max ${worstSide})`, worstSide < 1e-12);
  check(`each A1,B1,C1 sits on its side of MNP (max ${worstSide})`, worstSide < 1e-12);
  check(`every crossing also sits on L (max ${worstLine})`, worstLine < 1e-12);
}

/* --------------- 5. page claim: concurrency of one triple forces the other */

/** Put A1,B1,C1 on the cevians from A,B,C through Q, then build MNP around them. */
function buildFromABC(base, Q, M, t) {
  const v = base.vertices, L = base.line;
  const A1 = C.intersect(v.A, Q, L.a, L.b);
  const B1 = C.intersect(v.B, Q, L.a, L.b);
  const C1 = C.intersect(v.C, Q, L.a, L.b);
  const N = { x: M.x + t * (C1.x - M.x), y: M.y + t * (C1.y - M.y) };
  const P = C.intersect(N, A1, M, B1);
  if (![A1, B1, C1, N, P].every(finite)) return null;
  let s = C.moveVertex(base, "M", M);
  s = C.moveVertex(s, "N", N);
  s = C.moveVertex(s, "P", P);
  s = { ...s, onLine: { ...s.onLine, A1, B1, C1 } };
  return { ...s, derived: C.compute(s) };
}

/** Put A0,B0,C0 on the cevians from M,N,P through Q, then build ABC around them. */
function buildFromMNP(base, Q, A, t) {
  const v = base.vertices, L = base.line;
  const A0 = C.intersect(v.M, Q, L.a, L.b);
  const B0 = C.intersect(v.N, Q, L.a, L.b);
  const C0 = C.intersect(v.P, Q, L.a, L.b);
  const B = { x: A.x + t * (C0.x - A.x), y: A.y + t * (C0.y - A.y) };
  const Cc = C.intersect(A, B0, B, A0);
  if (![A0, B0, C0, B, Cc].every(finite)) return null;
  let s = C.moveVertex(base, "A", A);
  s = C.moveVertex(s, "B", B);
  s = C.moveVertex(s, "C", Cc);
  s = { ...s, onLine: { ...s.onLine, A0, B0, C0 } };
  return { ...s, derived: C.compute(s) };
}

{
  const base = C.start();
  let cases = 0, built = 0, worstABC = 0, worstMNP = 0;
  for (let qx = 1; qx <= 6; qx++) {
    for (let qy = 1; qy <= 4; qy++) {
      const Q = { x: qx * 75 + 20, y: qy * 60 + 20 };
      for (const Mx of [230, 350, 470, 560]) {
        for (const t of [-0.6, 0.35, 0.8, 1.4]) {
          const s = buildFromABC(base, Q, { x: Mx, y: 130 + (Mx % 90) }, t);
          if (!s) continue;
          built++;
          const a = C.concurrency(s, "ABC"), b = C.concurrency(s, "MNP");
          if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
          cases++;
          worstABC = Math.max(worstABC, a);
          worstMNP = Math.max(worstMNP, b);
          check(`configured concurrency point works (${qx},${qy},${Mx},${t})`,
            a < 1e-8 && b < 1e-8);
        }
      }
    }
  }
  check("384 configurations were built from a chosen ABC concurrency", built === 384 && cases >= 350);
  check(`the constructed ABC cevians really concur (max ${worstABC})`, worstABC < 1e-8);
  check(`the page's implication then gives MNP concurrency (max ${worstMNP})`, worstMNP < 1e-8);
}

{
  const base = C.start();
  let built = 0, cases = 0, worstMNP = 0, worstABC = 0;
  for (let qx = 1; qx <= 6; qx++) {
    for (let qy = 1; qy <= 4; qy++) {
      const Q = { x: qx * 75 + 20, y: qy * 60 + 20 };
      for (const Ax of [40, 120, 200, 280]) {
        for (const t of [-0.5, 0.4, 0.9, 1.3]) {
          const s = buildFromMNP(base, Q, { x: Ax, y: 90 + (Ax % 70) }, t);
          if (!s) continue;
          built++;
          const a = C.concurrency(s, "ABC"), b = C.concurrency(s, "MNP");
          if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
          cases++;
          worstMNP = Math.max(worstMNP, b);
          worstABC = Math.max(worstABC, a);
          check(`reverse implication works (${qx},${qy},${Ax},${t})`, a < 1e-8 && b < 1e-8);
        }
      }
    }
  }
  check("384 configurations were built from a chosen MNP concurrency", built === 384 && cases >= 350);
  check(`the constructed MNP cevians really concur (max ${worstMNP})`, worstMNP < 1e-8);
  check(`the page's implication then gives ABC concurrency (max ${worstABC})`, worstABC < 1e-8);
}

/* ---------------- 6. page claim: L at infinity gives Maxwell's theorem */

{
  // H(x,y) = (x,y)/(1-y/ly) sends L (y=ly) to the line at infinity. A point of
  // L that also lies on a side of MNP becomes that side's direction at infinity,
  // so its cevian from A becomes the line through H(A) parallel to H(N)H(P).
  const base = C.start();
  const ly = base.line.a.y;
  const H = (p) => {
    const d = 1 - p.y / ly;
    return { x: p.x / d, y: p.y / d };
  };
  const parallelGap = (p, u, q, v, r, w) => {
    const uu = { x: p.x + u.x, y: p.y + u.y };
    const vv = { x: q.x + v.x, y: q.y + v.y };
    const meet = C.intersect(p, uu, q, vv);
    if (!finite(meet)) return NaN;
    const len = Math.max(1, Math.hypot(w.x, w.y));
    return Math.abs(cross(w, sub(meet, r))) / len /
      Math.max(1, Math.hypot(p.x, p.y), Math.hypot(q.x, q.y), Math.hypot(r.x, r.y));
  };
  let cases = 0, worst = 0;
  for (let qx = 1; qx <= 6; qx++) {
    for (let qy = 1; qy <= 4; qy++) {
      const Q = { x: qx * 75 + 20, y: qy * 55 + 20 };
      const s = buildFromABC(base, Q, { x: 200 + qx * 30, y: 100 + qy * 20 },
        qy % 2 ? 0.7 : 1.2);
      if (!s) continue;
      const v = s.vertices;
      const A = H(v.A), Bp = H(v.B), Cp = H(v.C);
      const M = H(v.M), N = H(v.N), P = H(v.P);
      const g1 = parallelGap(A, sub(N, P), Bp, sub(P, M), Cp, sub(M, N));
      const g2 = parallelGap(M, sub(v.B, v.C), N, sub(v.C, v.A), P, sub(v.A, v.B));
      // Directions transform linearly by the same denominator at infinity, so
      // use transformed side endpoints for the second triple as well.
      const g2b = parallelGap(M, sub(Bp, Cp), N, sub(Cp, A), P, sub(A, Bp));
      if (![g1, g2b].every(Number.isFinite)) continue;
      cases++;
      worst = Math.max(worst, g1, g2b);
      check(`the infinite-L limit is Maxwell's theorem (${qx},${qy})`, g1 < 1e-8 && g2b < 1e-8);
    }
  }
  check("24 configurations were pushed to the infinite line", cases === 24);
  check(`both parallel triples concur in the limit (max ${worst})`, worst < 1e-8);
}

/* ------------------------ 7. edge cases, options and immutability */

{
  const s = C.start();
  check("the name checkbox can be switched both ways",
    C.setShowNames(s, false).showNames === false &&
    C.setShowNames(C.setShowNames(s, false), true).showNames === true);
  check("an unknown handle or side is ignored",
    C.moveVertex(s, "Q", { x: 1, y: 1 }) === s &&
    C.moveOnLine(s, "Q0", { x: 1, y: 1 }) === s &&
    C.moveTriangle(s, "XYZ", { x: 1, y: 1 }) === s);

  const moved = C.moveVertex(s, "A", { x: 90, y: 120 });
  check("moveVertex leaves the old position alone",
    samePt(s.vertices.A, { x: 150, y: 375 }) && samePt(moved.vertices.A, { x: 90, y: 120 }));
  check("a reset reproduces the exact opening figure",
    ["Ap", "Bp", "Cp", "Mp", "Np", "Pp"].every((n) => samePt(C.start().derived[n], s.derived[n])) &&
    s.derived.ABC === null && s.derived.MNP === null);

  // A vertex on L leaves the six side intersections finite; the two centre
  // dots may stay absent, exactly as in the canvas's two-out-of-three test.
  const line = { ...s, line: { a: { x: 0, y: 250 }, b: { x: 600, y: 250 } } };
  const collapsed = C.moveVertex(line, "C", { x: 171, y: 250 });
  check("a vertex on L does not throw and keeps the six side intersections",
    ["Ap", "Bp", "Cp", "Mp", "Np", "Pp"].every((n) => finite(collapsed.derived[n])) &&
    C.clampPoint({ x: collapsed.vertices.C.x, y: collapsed.vertices.C.y }).y >= 4);
  const parallelish = C.moveLine(s, { x: 0, y: -166 });
  sameState("a line dragged through a vertex matches the bytecode",
    parallelish, jMoveLine(jStart(600, 500, true), { x: 0, y: -166 }));

  check("clamp keeps a handle on the board",
    C.clampPoint({ x: -10, y: 999 }).x === 4 && C.clampPoint({ x: -10, y: 999 }).y === 496);
  check("the status explains that concurrence is something to arrange",
    /until one set of three cevians meets/.test(C.describe(s)));
  const built = buildFromABC(s, { x: 265, y: 160 }, { x: 350, y: 120 }, 0.8);
  check("the status reports success once both triples meet",
    !!built && /both sets of three cevians meet/.test(C.describe(built)));
  const aid = C.arrange(s);
  check("the page's study-aid button builds a concurrent figure",
    !!aid.derived.ABC && !!aid.derived.MNP &&
    C.concurrency(aid, "ABC") < 1e-8 && C.concurrency(aid, "MNP") < 1e-8);
}

done("projective-maxwell");
