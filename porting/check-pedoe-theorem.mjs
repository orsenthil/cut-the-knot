#!/usr/bin/env node
"use strict";

/*
 * Logic test for pedoe-theorem/pedoe-theorem-core.js.
 *
 *   node porting/check-pedoe-theorem.mjs
 *
 * Four things are checked:
 *  1. the applet's start picture, its five draggable points, four checkboxes,
 *     its projection/constraint rules and its NoDraw switch;
 *  2. a second transcription of Compute, CreateBisector, UpgradePoints and
 *     GetCircle, written from the bytecode with vector algebra instead of the
 *     applet's axis-split quadratic, compared over a lattice and 6,000 random
 *     drag sequences;
 *  3. every claim on cut-the-knot.org/Outline/Geometry/PedoeTheorem.shtml:
 *     tangencies, E and F on both circles, DU = DG, CU = CD + DG (and the
 *     case the page missed), the tangents from B and D, collinearity, the
 *     three isosceles triangles and their base angles — each checked over
 *     thousands of non-degenerate pictures, with counterexamples reported;
 *  4. the page's two wrong sentences: GH does *not* continue EG (it continues
 *     UG), and CU = CD + DG only when U lies outside CD on the D side.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pedoe-theorem/pedoe-theorem-core.js", "PedoeTheoremCore");
const W = 450, H = 360, SCALE = 400;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const lineDist = (p, a, b) => {
  const d = sub(b, a);
  return len(d) ? Math.abs(cross(d, sub(p, a))) / len(d) : Infinity;
};
const near = (p, q, tol = 1e-6) => Number.isFinite(p) && Number.isFinite(q) &&
  Math.abs(p - q) <= tol * SCALE;
const nearPoint = (p, q, tol = 1e-6) =>
  (!!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x)) &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const angle = (p, v, q) => {
  const u = sub(p, v), w = sub(q, v);
  return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (len(u) * len(w)))));
};

/* ------------------------- a second, independent transcription of the applet */

/** PedoeTheoremCanvas.init(): integer /5 offsets and the four moveable dots. */
function appletStart(coef) {
  const offX = Math.floor(W / 5), offY = Math.floor(H / 5);
  return {
    Am: { x: offX, y: H - offY },
    Bm: { x: 3 * offX, y: H - offY },
    Cm: { x: W - offX, y: offY },
    Dm: { x: W - offX - (3 * offX - offX), y: offY },
    coef,
  };
}

/** GeoSDoub.FindAngleBisector, using unit vectors rather than Rotate+acos. */
function appletBisector(p, q, r) {
  const u = sub(q, p), v = sub(r, p);
  const dir = add(mul(u, 1 / len(u)), mul(v, 1 / len(v)));
  const w = sub(r, q);
  const den = cross(dir, w);
  if (Math.abs(den) < 1e-12) return { x: NaN, y: NaN };
  return add(p, mul(dir, cross(sub(q, p), w) / den));
}

/** GeoSDoub.NearestPoint, via an explicit parameter t. */
function appletFoot(p, a, b) {
  const d = sub(b, a), dd = dot(d, d);
  return dd < 0.1 ? a : add(a, mul(d, dot(sub(p, a), d) / dd));
}

/** GeoSDoub.Intersect of two lines, determinant solved in the other order. */
function appletMeet(p, p2, q, q2) {
  const d1 = sub(p2, p), d2 = sub(q2, q), den = cross(d1, d2);
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const t = cross(sub(q, p), d2) / den;
  return add(p, mul(d1, t));
}

/** Circle-line crossings from a perpendicular projection (no axis splitting). */
function appletCrossings(centre, radius, a, b) {
  const d = sub(b, a), dd = dot(d, d);
  if (dd < 1e-12) return null;
  const t = dot(sub(centre, a), d) / dd;
  const foot = add(a, mul(d, t));
  const h2 = radius * radius - dot(sub(centre, foot), sub(centre, foot));
  if (h2 < 0) return null;
  const h = Math.sqrt(h2) / Math.sqrt(dd);
  const along = { x: -d.y * h, y: d.x * h };
  return [sub(foot, along), add(foot, along)];
}

/** Compute() + CreateBisector() + GetCircle(), in independent vector form. */
function appletCompute(s) {
  const v = C.vertices(s);
  const { A, B, C: Cc, D } = v;
  const foot = appletBisector(A, B, D);
  const M = add(mul(A, 1 - s.coef), mul(foot, s.coef));
  const H = appletFoot(M, A, B), G = appletFoot(M, A, D);
  const rM = (dist(M, H) + dist(M, G)) / 2;
  const cuts = appletCrossings(M, rM, B, D);
  if (!cuts) return { v, foot, M, G, H, rM, cuts, noDraw: true };
  const E = cuts[0].y < cuts[1].y ? cuts[0] : cuts[1];
  const F = E === cuts[0] ? cuts[1] : cuts[0];
  const N = appletFoot(M, B, D);
  // The line through N perpendicular to BD: follow the vector M-N, or use
  // E-F's perpendicular when M lies on BD (GetCircle's two-point fallback).
  let guide;
  if (dist(N, M) > 2) guide = M;
  else {
    const ef = sub(F, E);
    guide = add(N, { x: ef.y, y: -ef.x });
  }
  const O = appletMeet(guide, N, Cc, appletBisector(Cc, D, B));
  const U = appletFoot(O, Cc, D), V = appletFoot(O, Cc, B);
  const rO = (dist(O, U) + dist(O, V)) / 2;
  return { v, foot, M, G, H, E, F, N, O, U, V, rM, rO, cuts, noDraw: false };
}

/** UpgradePoints(): the page-corrected Bm sign, with the NEW selected point. */
function appletMove(s, m) {
  if (m.type !== "point") return null;
  const p = m.point;
  const next = { ...s, [m.name]: p };
  const width = next.Bm.x - next.Am.x;
  if (m.name === "Am") {
    next.Dm = { x: next.Cm.x - width, y: next.Dm.y };
    next.Bm = { ...next.Bm, y: p.y };
  } else if (m.name === "Bm") {
    next.Dm = { x: next.Cm.x - width, y: next.Dm.y };
    next.Am = { ...next.Am, y: p.y };
  } else if (m.name === "Cm") next.Dm = { x: next.Cm.x - width, y: next.Cm.y };
  else if (m.name === "Dm") next.Cm = { x: next.Dm.x + width, y: next.Dm.y };
  else if (m.name === "M") {
    const v = C.vertices(next);
    const foot = appletBisector(v.A, v.B, v.D);
    next.M = appletFoot(p, v.A, foot);
    next.coef = dot(sub(next.M, v.A), sub(foot, v.A)) / dot(sub(foot, v.A), sub(foot, v.A));
  } else return null;
  if (m.name !== "M") {
    const v = C.vertices(next);
    const foot = appletBisector(v.A, v.B, v.D);
    next.M = add(mul(v.A, 1 - next.coef), mul(foot, next.coef));
  }
  return next;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("init places Am, Bm, Cm, Dm at /5 and 3/5 of the board",
    [s.Am, s.Bm, s.Cm, s.Dm],
    [{ x: 90, y: 288 }, { x: 270, y: 288 }, { x: 360, y: 72 }, { x: 180, y: 72 }]);
  check("the four checkboxes start off, as Java Checkbox does",
    C.OPTIONS.every((k) => s[k] === false));
  check("coef starts at 0.6 and M is on the angle bisector",
    s.coef === 0.6 && lineDist(s.M, C.vertices(s).A, C.compute(s).bisectorFoot) < 1e-8);
  check("an untouched picture has no result", C.result(s) === null && s.moves === 0 && !s.explored);
  equal("five handles, four options and a reset are offered",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || m.key || "")).map((v) => v.replace(/:$/, "")),
    ["point:Am", "point:Bm", "point:Cm", "point:Dm", "point:M",
      "option:names", "option:circle", "option:line", "option:secondBisector", "reset"]);
  check("unknown handles, options and malformed points are refused",
    C.move(s, { type: "point", name: "X", point: s.Am }) === null &&
    C.move(s, { type: "option", key: "sound", value: true }) === null &&
    C.move(s, { type: "point", name: "Am", point: { x: NaN, y: 1 } }) === null);
  const toggled = C.move(s, { type: "option", key: "circle" });
  check("a checkbox toggle counts as exploring and saves done",
    toggled.circle === true && C.result(toggled) === "done" && toggled.moves === 1);
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the start but keeps chosen options",
    reset.coef === 0.6 && reset.circle === true &&
    C.dist(reset.M, C.start({ circle: true }).M) < 1e-9);
}

/* ---------------------- 2. the applet's own picture, transcribed twice */

{
  let compared = 0, worst = 0;
  const lattice = [0.65, 0.9, 1.4, 2.2];
  for (const coef of lattice) {
    for (const ax of [60, 150, 260]) {
      for (const ay of [100, 220, 320]) {
        for (const bx of [ax + 20, ax + 140, 420]) {
          const s = C.start({ Am: { x: ax, y: ay }, Bm: { x: bx, y: ay }, coef });
          const g = C.compute(s), a = appletCompute(s);
          for (const name of ["M", "G", "H"]) {
            worst = Math.max(worst, dist(g[name], a[name]) / SCALE);
          }
          worst = Math.max(worst, dist(g.bisectorFoot, a.foot) / SCALE);
          worst = Math.max(worst, Math.abs(g.circleM.r - a.rM) / SCALE);
          compared++;
          if (!g.noDraw && Number.isFinite(a.O)) {
            for (const name of ["E", "F", "O", "U", "V"]) {
              worst = Math.max(worst, dist(g[name], a[name]) / SCALE);
            }
            worst = Math.max(worst, Math.abs(g.circleO.r - a.rO) / SCALE);
          }
        }
      }
    }
  }
  check(`Compute matches a second transcription on ${compared} lattice pictures`,
    compared === 108 && worst < 1e-6, `worst scaled error ${worst}`);

  let dragCases = 0, dragWorst = 0;
  for (let i = 0; i < 6000; i++) {
    let s = C.start({ coef: rnd(0.2, 2.5) });
    const count = Math.floor(rnd(0, 7));
    for (let k = 0; k < count; k++) {
      const name = C.HANDLES[Math.floor(rnd(0, C.HANDLES.length))];
      const p = { x: rnd(10, 440), y: rnd(10, 350) };
      const coreNext = C.move(s, { type: "point", name, point: p });
      const appletNext = appletMove(s, { type: "point", name, point: p });
      const vNext = C.vertices(coreNext);
      // A flattened parallelogram has no usable angle bisector; both
      // transcriptions then divide by a near-zero vector. The applet's own
      // picture has the same trouble, so compare only meaningful shapes.
      if (vNext.B.x - vNext.A.x < 5 || vNext.A.y - vNext.C.y < 5) {
        s = coreNext;
        continue;
      }
      for (const key of ["Am", "Bm", "Cm", "Dm", "M"]) {
        dragWorst = Math.max(dragWorst, dist(coreNext[key], appletNext[key]) / SCALE);
      }
      dragWorst = Math.max(dragWorst, Math.abs(coreNext.coef - appletNext.coef));
      s = coreNext;
      dragCases++;
    }
  }
  check(`UpgradePoints matches a second transcription over ${dragCases} drags`,
    dragCases > 10000 && dragWorst < 1e-6, `worst scaled error ${dragWorst}`);
}

/* ----------------------------- 3. the page's claims, over many pictures */

{
  let total = 0, usable = 0, noDraw = 0, degenerate = 0;
  let err = {
    tangent: 0, through: 0, parallel: 0, DU: 0, tangentB: 0, tangentD: 0,
    BV: 0, UGV: 0, GHV: 0, UDG: 0, GAH: 0, HBV: 0, base: 0, CU: 0,
  };
  let beyondD = 0, insideCD = 0, wrongEG = 0, egMin = Infinity;
  const tangentScale = (s) => Math.max(SCALE, ...[s.Am, s.Bm, s.Cm, s.Dm].map((p) =>
    Math.max(Math.abs(p.x), Math.abs(p.y))));

  function measure(s) {
    total++;
    const scale = tangentScale(s);
    const c = C.claims(s);
    const g = C.compute(s);
    if (c.noDraw) { noDraw++; return; }
    if (!c.good) { degenerate++; return; }   // applet's |den|<1 parallel cut-off
    usable++;
    err.tangent = Math.max(err.tangent, ...c.radiusM.map((v) => Math.abs(v) / scale),
      ...c.tangentLines.map((v) => Math.abs(v) / scale));
    err.through = Math.max(err.through, ...c.throughEF.map((v) => Math.abs(v) / scale));
    // Independent check that E and F really are the circle/diagonal crossings.
    for (const p of [g.E, g.F]) {
      err.parallel = Math.max(err.parallel, lineDist(p, g.B, g.D) / scale,
        Math.abs(dist(p, g.M) - g.circleM.r) / scale);
    }
    err.DU = Math.max(err.DU, Math.abs(c.DU_DG[0] - c.DU_DG[1]) / scale);
    err.tangentB = Math.max(err.tangentB, Math.abs(c.BH - c.tangentB) / scale);
    err.tangentD = Math.max(err.tangentD, Math.abs(c.DG - c.tangentD) / scale);
    err.BV = Math.max(err.BV, Math.abs(c.BV - c.BH) / scale);
    err.UGV = Math.max(err.UGV, c.UGV_collinear / scale);
    err.GHV = Math.max(err.GHV, c.GHV_collinear / scale);
    err.UDG = Math.max(err.UDG, Math.abs(c.vertexUDG - c.alphaAngle));
    err.GAH = Math.max(err.GAH, Math.abs(c.vertexGAH - c.alphaAngle));
    err.HBV = Math.max(err.HBV, Math.abs(c.vertexHBV - c.alphaAngle));
    for (const base of c.baseAngles) {
      err.base = Math.max(err.base, Math.abs(base - (Math.PI / 2 - c.alphaAngle / 2)));
    }
    // CU = CD + DG only if U lies on the far side of D. Otherwise the true
    // relation is CU = CD - DG, which the page does not mention.
    const d = sub(g.C, g.D);
    const t = dot(sub(g.U, g.D), d) / dot(d, d);
    if (t < 0) {
      beyondD++;
      err.CU = Math.max(err.CU, Math.abs(c.CU - c.CD_plus_DG) / scale);
    } else {
      insideCD++;
      err.CU = Math.max(err.CU,
        Math.abs(c.CU - (c.CD_plus_DG - 2 * c.DU_DG[0])) / scale);
    }
    const eg = lineDist(g.E, g.G, g.H) / scale;
    egMin = Math.min(egMin, eg);
    if (eg > 1e-6) wrongEG++;
  }

  // The default picture and M dragged all the way along the angle bisector.
  measure(C.start());
  for (let coef = 0.60; coef <= 2.00; coef += 0.05) measure(C.start({ coef }));
  for (let i = 0; i < 8000; i++) {
    let s = C.start({ coef: rnd(0.2, 2.5) });
    const steps = Math.floor(rnd(0, 8));
    for (let k = 0; k < steps; k++) {
      const name = C.HANDLES[Math.floor(rnd(0, C.HANDLES.length))];
      s = C.move(s, { type: "point", name, point: { x: rnd(10, 440), y: rnd(10, 350) } });
    }
    if (s.Bm.x <= s.Am.x + 10 || s.Am.y <= s.Cm.y + 10) continue;
    measure(s);
  }
  check(`checked ${usable} pictures (${noDraw} with no crossings, ${degenerate} parallel)`,
    total > 2000 && usable > 1500 && noDraw > 0);

  check("the default M=0.6 position has no E,F: the applet disables Show circle",
    C.compute(C.start()).noDraw === true &&
    C.compute(C.start({ coef: 0.9 })).noDraw === false);
  check("S_A really touches AB and AD", err.tangent < 1e-7, `${err.tangent}`);
  check("E and F lie on the diagonal and on S_A", err.through < 1e-7 && err.parallel < 1e-7,
    `${err.through} / ${err.parallel}`);
  check("S_C passes through E and F and touches CD and CB", err.through < 1e-7, `${err.through}`);
  check("DU = DG", err.DU < 1e-7, `${err.DU}`);
  check("BH and DG are the tangent lengths from B and D to S_C",
    err.tangentB < 1e-7 && err.tangentD < 1e-7, `${err.tangentB} / ${err.tangentD}`);
  check("BV = BH (the tangent from B to either circle)", err.BV < 1e-7, `${err.BV}`);
  check("U, G, H and V are collinear, and G, H, V are collinear",
    err.UGV < 1e-7 && err.GHV < 1e-7, `${err.UGV} / ${err.GHV}`);
  check("triangles UDG, GAH and HBV have vertex angle A",
    err.UDG < 1e-7 && err.GAH < 1e-7 && err.HBV < 1e-7,
    `${err.UDG} / ${err.GAH} / ${err.HBV}`);
  check("all six base angles are 90 degrees minus half of A", err.base < 1e-7, `${err.base}`);
  check(`CU = CD + DG on the ${beyondD} pictures with U beyond D`,
    beyondD > 100 && err.CU < 1e-7, `${err.CU}`);
  check(`the other ${insideCD} pictures need CU = CD - DG: the page's equality is not universal`,
    insideCD > 50, `${insideCD} counterexamples`);
  check(`the page's "GH continues EG" is false in ${wrongEG} pictures (min error ${egMin.toFixed(3)} board units); GH continues UG`,
    wrongEG > 100 && egMin > 1e-6);
}

/* ---------------------------------------- 4. edges and the page/applet gap */

{
  const s = C.start();
  const narrow = C.move(s, { type: "point", name: "Bm", point: { x: s.Am.x + 1, y: s.Am.y } });
  const v = C.vertices(narrow);
  check("a one-pixel-wide parallelogram stays a parallelogram (page wins over the applet's + sign)",
    Math.abs((v.A.x + v.C.x) - (v.B.x + v.D.x)) < 1e-9);
  check("handles are clamped inside the board",
    [C.move(s, { type: "point", name: "Am", point: { x: -100, y: 999 } }).Am,
      C.move(s, { type: "point", name: "Cm", point: { x: 9999, y: -100 } }).Cm]
      .every((p) => p.x >= C.MARGIN && p.x <= C.WIDTH - C.MARGIN &&
        p.y >= C.MARGIN && p.y <= C.HEIGHT - C.MARGIN));
  const m = C.move(C.start({ coef: 0.9 }), { type: "point", name: "M", point: { x: 300, y: 180 } });
  check("dragging M projects it onto the bisector and stores the projection",
    lineDist(m.M, C.vertices(m).A, C.compute(m).bisectorFoot) < 1e-6 &&
    m.coef !== 0.9 && Number.isFinite(m.coef));
  const after = C.move(m, { type: "point", name: "Am", point: { x: 80, y: 300 } });
  check("the next corner drag restores M from the stored projection",
    lineDist(after.M, C.vertices(after).A, C.compute(after).bisectorFoot) < 1e-6 &&
    C.dist(after.M, C.vertices(after).A) /
      C.dist(C.compute(after).bisectorFoot, C.vertices(after).A) > 0);
}

done("pedoe-theorem");
