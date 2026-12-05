#!/usr/bin/env node
"use strict";

/*
 * Logic test for shear-transform/shear-transform-core.js.
 *
 *   node porting/check-shear-transform.mjs
 *
 * (1) A second transcription of the applet's own methods (init, Compute,
 *     PerformShear/ShearOnePoint, UpgradePoints and Redefine*), written from
 *     the bytecode with its own arithmetic, compared with the core over the
 *     whole slider range and over random drags of every handle.
 * (2) The page's claims: a shear parallel to AC fixes points on AC; the
 *     butterfly equality 1/IM - 1/IA = 1/IN - 1/IC holds for every convex
 *     quadrilateral tried and every shear; and some shear makes the diagonals
 *     perpendicular while keeping the equality (the reduction to the
 *     orthodiagonal case). The inversion/radical-axis paragraph is a proof
 *     sketch, not a numeric claim; the maths section says so.
 * (3) Options, bounds, purity and the "done" end of an illustration.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("shear-transform/shear-transform-core.js", "ShearTransformCore");

const near = (a, b, tol = 1e-7) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const ptNear = (a, b, tol = 1e-7) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const cloneP = (p) => ({ x: p.x, y: p.y });

/* The two transcriptions assemble the start state with keys in different
 * insertion orders; compare whole states by value, not by JSON.stringify's
 * key order (which is what equal() otherwise does). */
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = canonical(v[k]);
    return out;
  }
  return v;
}

/* ------------------------------------------------------ second transcription */

/* These helpers are written directly from GeoSDoub/DoubLine bytecode. They do
 * not call, import or share code with the core. */
const A = {
  /* GeoSDoub.Intersect, with its local slots d1,d2,c1,d3,d4,c2,det. */
  cross(p, q, r, s) {
    const v1 = p.y - q.y, v2 = q.x - p.x, k1 = p.x * q.y - p.y * q.x;
    const v3 = r.y - s.y, v4 = s.x - r.x, k2 = r.x * s.y - r.y * s.x;
    const den = v1 * v4 - v3 * v2;
    if (!(Math.abs(den) > 1)) return { x: NaN, y: NaN };
    return { x: (v2 * k2 - v4 * k1) / den, y: (k1 * v3 - k2 * v1) / den };
  },
  /* GeoSDoub.FindOrientation: cross(a-p, c-p), then +1 / -1. */
  side(p, a, c) {
    const z = (a.x - p.x) * (c.y - p.y) - (a.y - p.y) * (c.x - p.x);
    return z > 0 ? 1 : -1;
  },
  /* GeoSDoub.GetParallelTo: p + 100*(a-c). */
  parallel(p, a, c) {
    return { x: p.x + 100 * (a.x - c.x), y: p.y + 100 * (a.y - c.y) };
  },
  /* GeoSDoub.NearestPoint, including the SqDist < 0.1 early return. */
  foot(p, a, c) {
    if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return cloneP(p);
    const ux = c.x - a.x, uy = c.y - a.y;
    const q = ((p.x - a.x) * ux + (p.y - a.y) * uy) / (ux * ux + uy * uy);
    return { x: a.x + ux * q, y: a.y + uy * q };
  },
  hypot(a, b) { return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2); },
  /* DoubLine.CreateMidPoint: t weights the first endpoint. */
  weighted(u, v, t) {
    return { x: u.x * t + v.x * (1 - t), y: u.y * t + v.y * (1 - t) };
  },
  /* DoubLine.UpdateMidPoint: t is 0 at the second endpoint, clamped. */
  lineParam(u, v, p) {
    const dx = u.x - v.x, dy = u.y - v.y;
    const q = -((dx * (v.x - p.x) + dy * (v.y - p.y)) / (dx * dx + dy * dy));
    return Math.max(0, Math.min(1, q));
  },
};

const SIDE = { E: ["A", "B"], F: ["C", "D"], G: ["D", "A"], H: ["B", "C"] };
const STORED = ["B", "D", "E", "F", "G", "H"];

function copyState(s) {
  const t = { ...s, secret: {} };
  for (const k of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) t[k] = cloneP(s[k]);
  for (const k of STORED) t.secret[k] = cloneP(s.secret[k]);
  return t;
}

function recomputeI(s) {
  s.I = A.cross(s.A, s.C, s.B, s.D);
  return s;
}

function replacePoint(s, name, p) {
  s[name] = cloneP(p);
  const side = SIDE[name];
  if (side) s["coef" + name] = 1 - A.lineParam(s[side[0]], s[side[1]], p);
}

function redefineRef(s, name) {
  let p;
  if (name === "E") p = A.cross(s.F, s.I, s.A, s.B);
  else if (name === "F") p = A.cross(s.E, s.I, s.C, s.D);
  else if (name === "G") p = A.cross(s.H, s.I, s.A, s.D);
  else p = A.cross(s.G, s.I, s.B, s.C);
  replacePoint(s, name, p);
}

function updateRef(s, name) {
  const [u, v] = SIDE[name];
  replacePoint(s, name, A.weighted(s[u], s[v], 1 - s["coef" + name]));
}

function remember(s) {
  for (const k of STORED) s.secret[k] = cloneP(s[k]);
}

/* ShearTransformCanvas.init + DoubLine.CreateMidPoint at 1-coef, then
 * RedefineF and RedefineG and StorePoints. */
function refStart(w, h, show) {
  const s = {
    width: w, height: h,
    A: { x: Math.floor(w / 10), y: Math.floor(h * 11 / 20) },
    B: { x: Math.floor(w / 2), y: Math.floor(h / 10) },
    C: { x: Math.floor(w * 9 / 10), y: Math.floor(h * 9 / 20) },
    D: { x: Math.floor(w * 3 / 5), y: Math.floor(h * 9 / 10) },
    coefE: 0.6, coefF: 1, coefG: 1, coefH: 0.5,
    shear: 0, explored: false, secret: {},
    names: show === undefined || show === "1", guides: false,
  };
  /* The applet's E = AB.CreateMidPoint(1-CoefE), H = BC.CreateMidPoint(1-CoefH). */
  replacePoint(s, "E", A.weighted(s.A, s.B, 1 - s.coefE));
  replacePoint(s, "H", A.weighted(s.B, s.C, 1 - s.coefH));
  recomputeI(s);
  redefineRef(s, "F");
  redefineRef(s, "G");
  remember(s);
  return s;
}

/* ShearOnePoint + PerformShear, in the bytecode's exact order. */
function refShearOne(p, stored, delta, a, c) {
  const foot = A.foot(stored, a, c);
  const d = A.hypot(stored, foot);
  const par = A.parallel(stored, a, c);
  const len = A.hypot(par, stored);
  const sign = A.side(p, a, c);
  p.x = p.x + delta * sign * ((par.x - stored.x) / len) * d;
  p.y = p.y + delta * sign * ((par.y - stored.y) / len) * d;
}

function refPerformShear(s, raw) {
  const out = copyState(s);
  const value = raw / 100;
  const delta = value - out.shear;
  for (const name of ["B", "D", "E", "F", "G", "H"]) {
    refShearOne(out[name], out.secret[name], delta, out.A, out.C);
  }
  out.shear = value;
  out.explored = true;
  return out;
}

/* UpgradePoints, both the vertex branch and the side-point branch. */
const AFTER_VERTEX_REF = {
  A: [["update", "E"], ["update", "G"], ["redefine", "F"], ["redefine", "H"]],
  B: [["update", "H"], ["update", "E"], ["redefine", "F"], ["redefine", "G"]],
  C: [["update", "H"], ["update", "F"], ["redefine", "E"], ["redefine", "G"]],
  D: [["update", "F"], ["update", "G"], ["redefine", "E"], ["redefine", "H"]],
};

function refDrag(s, name, target) {
  const out = copyState(s);
  if (SIDE[name]) {
    const [u, v] = SIDE[name];
    /* The endpoints are the points s[u]/s[v], not the string keys u/v. */
    replacePoint(out, name, A.weighted(out[u], out[v], A.lineParam(out[u], out[v], target)));
    recomputeI(out);
    redefineRef(out, { E: "F", F: "E", G: "H", H: "G" }[name]);
  } else {
    out[name] = { x: target.x, y: target.y };
    recomputeI(out);
    for (const [how, who] of AFTER_VERTEX_REF[name]) {
      if (how === "update") updateRef(out, who);
      else redefineRef(out, who);
    }
  }
  remember(out);
  out.explored = true;
  return out;
}

/* Compute + Midpoint-free butterfly measurement on the reference state. */
function refGeometry(s) {
  const I = A.cross(s.B, s.D, s.A, s.C);
  const M = A.cross(s.E, s.G, s.A, s.C);
  const N = A.cross(s.H, s.F, s.A, s.C);
  const ux = s.C.x - s.A.x, uy = s.C.y - s.A.y;
  const len = Math.hypot(ux, uy);
  const t = (p) => ((p.x - s.A.x) * ux + (p.y - s.A.y) * uy) / (len * len);
  const d = (p, q) => Math.abs(t(p) - t(q)) * len;
  return {
    I, M, N,
    lhs: 1 / d(I, M) - 1 / d(I, s.A),
    rhs: 1 / d(I, N) - 1 / d(I, s.C),
  };
}

/* --------------------------------------------------------- 1. the start picture */

for (const [w, h] of [[400, 300], [320, 240], [640, 480], [413, 291], [500, 220]]) {
  equal(`start matches applet init at ${w}x${h}`,
    canonical(C.start({ width: w, height: h })), canonical(refStart(w, h)));
}
check("applet's Show=0 leaves names off", refStart(400, 300, "0").names === false &&
  C.start({ show: "0" }).names === false);
check("names are on by default as in the applet", C.start({}).names === true);
check("guides are off by default as in the applet", C.start({}).guides === false);
equal("slider bounds and step", [C.SHEAR_MIN, C.SHEAR_MAX, C.SHEAR_STEP], [-100, 110, 1]);
check("the eight draggable handles are the applet's", C.HANDLES.join("") === "ABCDEFGH");

/* ------------------------------------- 2. shear over the whole parameter space */

{
  const base = C.start({});
  const refBase = refStart(400, 300);
  let worst = 0;
  for (let raw = C.SHEAR_MIN; raw <= C.SHEAR_MAX; raw += C.SHEAR_STEP) {
    const mine = C.shear(base, raw);
    const theirs = refPerformShear(refBase, raw);
    let ok = mine.shear === theirs.shear;
    for (const k of ["A", "B", "C", "D", "E", "F", "G", "H", "I"]) {
      ok = ok && ptNear(mine[k], theirs[k]);
      if (k !== "A" && k !== "C" && k !== "I") {
        worst = Math.max(worst, Math.abs(mine[k].x - theirs[k].x), Math.abs(mine[k].y - theirs[k].y));
      } else {
        worst = Math.max(worst, Math.abs(mine[k].x - theirs[k].x));
      }
    }
    check(`shear ${raw} matches applet's PerformShear`, ok);
  }
  check(`maximum shear transcription error ${worst.toExponential(2)}`, worst < 1e-9);
}

/* Random slider histories: each new setting is measured from the same stored
 * points, exactly as the applet's StorePoints/PerformShear pair does. */
{
  const rand = rng(976);
  for (let run = 0; run < 60; run++) {
    let mine = C.start({});
    let theirs = refStart(400, 300);
    let same = true;
    for (let i = 0; i < 6; i++) {
      const raw = Math.floor(rand() * 211) - 100;
      mine = C.shear(mine, raw);
      theirs = refPerformShear(theirs, raw);
      for (const k of C.HANDLES) same = same && ptNear(mine[k], theirs[k]);
    }
    check(`slider history ${run} matches the applet`, same);
  }
}

/* ------------------------------------------ 3. the page's shear/fixed-line claim */

{
  const base = C.start({});
  const refBase = refStart(400, 300);
  /* An arbitrary point on AC, not one of the applet's saved points. */
  const onAC = { x: (base.A.x + base.C.x) / 2, y: (base.A.y + base.C.y) / 2 };
  const moved = cloneP(onAC);
  refShearOne(moved, onAC, 1.1, base.A, base.C);
  check("a generic point on AC is fixed by the applet's shear formula", ptNear(moved, onAC));

  for (const raw of [-100, -37, 0, 45, 110]) {
    const next = C.shear(base, raw);
    const g = C.geometry(next);
    const g0 = C.geometry(base);
    check(`A, C, I, M, N fixed at slider ${raw}`,
      ptNear(next.A, base.A) && ptNear(next.C, base.C) &&
      ptNear(g.I, g0.I) && ptNear(g.M, g0.M) && ptNear(g.N, g0.N));
  }
  check("returning the slider to 0 restores the start picture",
    C.HANDLES.every((k) => ptNear(C.shear(C.shear(base, 110), 0)[k], base[k])));
}

/* ------------------------------- 4. the butterfly equality, for every shear step */

{
  const base = C.start({});
  let worst = 0;
  for (let raw = C.SHEAR_MIN; raw <= C.SHEAR_MAX; raw++) {
    const state = C.shear(base, raw);
    const mine = C.geometry(state);
    const ref = refGeometry(refPerformShear(refStart(400, 300), raw));
    const err = Math.abs(mine.difference);
    worst = Math.max(worst, err);
    check(`butterfly equality at slider ${raw}`, err < 1e-8 && near(mine.lhs, mine.rhs, 1e-8) &&
      ptNear(mine.I, ref.I) && ptNear(mine.M, ref.M) && ptNear(mine.N, ref.N));
  }
  check(`largest butterfly residual ${worst.toExponential(2)}`, worst < 1e-8);
}

/* Random convex quadrilaterals built around an interior crossing I. Both the
 * claim and the reference geometry are computed without using the core. */
function makeConvex(rand) {
  const A0 = { x: 40, y: 160 }, C0 = { x: 360, y: 140 };
  const I0 = {
    x: A0.x + (0.25 + rand() * 0.5) * (C0.x - A0.x),
    y: A0.y + (0.25 + rand() * 0.5) * (C0.y - A0.y),
  };
  const dx = C0.x - A0.x, dy = C0.y - A0.y;
  const len = Math.hypot(dx, dy);
  const px = -dy / len, py = dx / len;
  const up = 35 + rand() * 105, down = 35 + rand() * 105;
  const along = (rand() - 0.5) * 90;
  const B0 = { x: I0.x + px * up + dx / len * along, y: I0.y + py * up + dy / len * along };
  const D0 = { x: I0.x - px * down - dx / len * along, y: I0.y - py * down - dy / len * along };
  return { A: A0, B: B0, C: C0, D: D0 };
}

function buildRef(sides, coefE, coefH) {
  const s = {
    A: cloneP(sides.A), B: cloneP(sides.B), C: cloneP(sides.C), D: cloneP(sides.D),
    E: cloneP(sides.A), F: cloneP(sides.A), G: cloneP(sides.A), H: cloneP(sides.A),
    coefE, coefF: 1, coefG: 1, coefH, shear: 0, explored: false, secret: {},
  };
  replacePoint(s, "E", A.weighted(s.A, s.B, 1 - coefE));
  replacePoint(s, "H", A.weighted(s.B, s.C, 1 - coefH));
  recomputeI(s);
  redefineRef(s, "F");
  redefineRef(s, "G");
  remember(s);
  return s;
}

{
  const rand = rng(20261204);
  let tried = 0;
  let worst = 0;
  for (let i = 0; i < 400 && tried < 250; i++) {
    const quad = makeConvex(rand);
    const raw0 = buildRef(quad, 0.3 + rand() * 0.5, 0.3 + rand() * 0.5);
    if (![raw0.I, raw0.E, raw0.F, raw0.G, raw0.H].every(finite)) continue;
    tried++;
    for (const raw of [-100, -55, 0, 30, 90, 110]) {
      const s = refPerformShear(raw0, raw);
      const g = refGeometry(s);
      if (![g.I, g.M, g.N].every(finite)) continue;
      worst = Math.max(worst, Math.abs(g.lhs - g.rhs));
    }
    check(`random convex quadrilateral ${tried}: butterfly equality at six shears`,
      [-100, -55, 0, 30, 90, 110].every((raw) => {
        const g = refGeometry(refPerformShear(raw0, raw));
        return finite(g.I) && finite(g.M) && finite(g.N) && near(g.lhs, g.rhs, 1e-7);
      }));
  }
  check(`250 convex quadrilaterals were reachable (got ${tried})`, tried === 250);
  check(`largest residual over random quadrilaterals ${worst.toExponential(2)}`, worst < 1e-7);
}

/* ------------------------- 5. reduction to the orthodiagonal case (page claim) */

{
  const rand = rng(31337);
  let tried = 0;
  for (let i = 0; i < 500 && tried < 150; i++) {
    const quad = makeConvex(rand);
    const s0 = buildRef(quad, 0.25 + rand() * 0.6, 0.25 + rand() * 0.6);
    const ux = s0.C.x - s0.A.x, uy = s0.C.y - s0.A.y;
    const dot = (s) => (s.B.x - s.D.x) * ux + (s.B.y - s.D.y) * uy;
    const d0 = dot(s0);
    const d1 = dot(refPerformShear(s0, 100));
    if (Math.abs(d1 - d0) < 1e-6) continue; // AC perpendicular to the shear direction
    tried++;
    const target = -100 * d0 / (d1 - d0); // solve dot(B(s)-D(s), AC) = 0
    const sheared = refPerformShear(s0, target);
    const g = refGeometry(sheared);
    check(`orthodiagonal reduction ${tried}: diagonals perpendicular and equality preserved`,
      near(dot(sheared), 0, 1e-6) && near(g.lhs, g.rhs, 1e-7));
  }
  check(`150 shears to the orthodiagonal case were found (got ${tried})`, tried === 150);
}

/* -------------------------------------------- 6. drags against the applet's code */

{
  const rand = rng(555);
  let worst = 0;
  for (let i = 0; i < 96; i++) {
    const name = C.HANDLES[i % 8];
    const base = C.start({});
    const refBase = refStart(400, 300);
    const target = { x: 20 + rand() * 360, y: 15 + rand() * 270 };
    const mine = C.drag(base, name, target);
    const theirs = refDrag(refBase, name, target);
    let ok = true;
    for (const k of C.HANDLES) {
      ok = ok && ptNear(mine[k], theirs[k], 1e-6);
      worst = Math.max(worst, Math.abs(mine[k].x - theirs[k].x), Math.abs(mine[k].y - theirs[k].y));
    }
    check(`drag ${name} case ${i} matches UpgradePoints`, ok, ok ? "" :
      `target ${JSON.stringify(target)} core ${JSON.stringify(mine)} ref ${JSON.stringify(theirs)}`);
  }
  check(`largest drag transcription error ${worst.toExponential(2)}`, worst < 1e-6);
  const base = C.start({});
  for (const [name, side] of Object.entries(C.SIDES)) {
    const p = C.drag(base, name, { x: 400, y: 0 })[name];
    const [u, v] = side.map((k) => C.start({})[k]);
    const cross = (p.x - u.x) * (v.y - u.y) - (p.y - u.y) * (v.x - u.x);
    check(`${name} stays on side ${side.join("")}`, Math.abs(cross) < 1e-6);
  }
}

/* ----------------------------------------- 7. options, purity, end of illustration */

{
  const base = C.start({});
  check("a fresh illustration is not finished", C.result(base) === null);
  check("a shear marks it explored", C.result(C.shear(base, -100)) === "done");
  check("a drag marks it explored", C.result(C.drag(base, "B", { x: 210, y: 40 })) === "done");
  check("options mark it explored", C.result(C.setOption(base, "guides", true)) === "done");
  const toggled = C.setOption(C.setOption(base, "names", false), "guides", true);
  check("options keep independent values", !toggled.names && toggled.guides);
  check("unknown option changes nothing", C.setOption(base, "nonesuch", true) === base);
  check("out-of-range slider is clamped to the applet's bounds", C.shear(base, -500).shear === -1 &&
    C.shear(base, 500).shear === 1.1);
  check("the start state is not mutated by play", JSON.stringify(base) === JSON.stringify(C.start({})));
  check("shear and drag return plain data", [base.A, base.I, base.secret.B].every(
    (p) => p && typeof p.x === "number" && typeof p.y === "number"));
  check("degenerate side targets do not throw", !!C.drag(base, "E", { x: 40, y: 165 }));
  check("a reverts when E is dragged", Number.isFinite(C.geometry(C.drag(base, "E", { x: 150, y: 100 })).rhs));
}

done("shear-transform");
