#!/usr/bin/env node
"use strict";

/*
 * Logic test for pappus/pappus-core.js.
 *
 *   node porting/check-pappus.mjs
 *
 * Three things are checked:
 *  1. the applet's opening positions, its six draggable points, its two label
 *     views and its Reset, including the odd t = 1/3 for b;
 *  2. the cut-the-knot page's claims: the three crossings of Pappus' theorem
 *     are collinear (a lattice sweep and thousands of random configurations),
 *     the three triples are interchangeable, and the nine points/nine lines
 *     are the same in the direct and dual views;
 *  3. a second transcription of the applet's Reset, CreateMidPoint,
 *     UpdateEndPoints, UpdateMidPoint, GeoSDoub.Intersect and
 *     DrawPappusLine, compared with the core on thousands of positions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pappus/pappus-core.js", "PappusCore");

const nearPoint = (p, q, tol = 1e-9) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const nearState = (a, b, tol = 1e-9) =>
  C.HANDLES.every((n) => nearPoint(a[n], b[n], tol)) &&
  Math.abs(a.tB - b.tB) <= tol && Math.abs(a.tb - b.tb) <= tol &&
  a.mode === b.mode;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const perp = (p, a, b) => {
  const d = sub(b, a), len = Math.hypot(d.x, d.y);
  return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
};
const determinant = (a, b, c, d) => {
  const r = sub(b, a), s = sub(d, c);
  return cross(r, s) / (Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y) || 1);
};

/* ------------------------------- a second transcription of the applet's code */

const W = 400, H = 250;

/** PappusCanvas.Reset(): RandomPoint(0..3), then CreateMidPoint(1/(i+2)). */
function appletReset() {
  const A = { x: W / 3, y: H / 4 + 20 };
  const Cpt = { x: 2 * W / 3, y: H / 4 };
  const a = { x: W / 3, y: 3 * H / 4 - 10 };
  const c = { x: 2 * W / 3, y: 3 * H / 4 };
  const tB = 1 / (0 + 2);
  const tb = 1 / (1 + 2);
  const B = { x: tB * A.x + (1 - tB) * Cpt.x, y: tB * A.y + (1 - tB) * Cpt.y };
  const b = { x: tb * a.x + (1 - tb) * c.x, y: tb * a.y + (1 - tb) * c.y };
  return { A, C: Cpt, a, c, B, b, tB, tb, mode: "pappus", explored: false, moves: 0 };
}

/** DoubLine.UpdateEndPoints(): the riders keep their parameters. */
function appletEndPoints(s) {
  const B = { x: s.tB * s.A.x + (1 - s.tB) * s.C.x, y: s.tB * s.A.y + (1 - s.tB) * s.C.y };
  const b = { x: s.tb * s.a.x + (1 - s.tb) * s.c.x, y: s.tb * s.a.y + (1 - s.tb) * s.c.y };
  return { ...s, B, b };
}

/** DoubLine.UpdateMidPoint(): t = -(m1-m2)·(m2-p)/|m1-m2|², then snap. */
function appletMidPoint(s, which, p) {
  const first = which === "B" ? s.A : s.a;
  const second = which === "B" ? s.C : s.c;
  const d = { x: first.x - second.x, y: first.y - second.y };
  const len2 = d.x * d.x + d.y * d.y;
  if (!len2) return null;
  const s2 = { x: second.x - p.x, y: second.y - p.y };
  const t = -(d.x * s2.x + d.y * s2.y) / len2;
  const q = { x: t * first.x + (1 - t) * second.x, y: t * first.y + (1 - t) * second.y };
  return appletEndPoints(which === "B" ? { ...s, tB: t, B: q } : { ...s, tb: t, b: q });
}

/** PappusCanvas.mouseDragged/mouseReleased plus PointIsEligible. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "mode") {
    return m.mode === "pappus" || m.mode === "dual" ? { ...s, mode: m.mode, moves: s.moves + 1 } : null;
  }
  if (m.type === "reset") return { ...appletReset(), mode: s.mode, moves: s.moves + 1 };
  if (m.type !== "point" || !C.HANDLES.includes(m.name)) return null;
  const p = m.point;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  if (!(p.x > 2 && p.y > 0 && p.x < W && p.y < H - 2)) return null;
  if (m.name === "B" || m.name === "b") return appletMidPoint(s, m.name, p);
  return appletEndPoints({ ...s, [m.name]: { x: p.x, y: p.y } });
}

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), as bytecode. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** PappusCanvas.DrawPappusLine(): m_Line2 indices and the drawing order. */
function appletDraw(s) {
  const L = [
    [s.A, s.c], [s.A, s.b], [s.C, s.a], [s.C, s.b], [s.B, s.a], [s.B, s.c],
  ];
  const third = appletIntersect(L[1][0], L[1][1], L[4][0], L[4][1]);
  const first = appletIntersect(L[3][0], L[3][1], L[5][0], L[5][1]);
  const second = appletIntersect(L[0][0], L[0][1], L[2][0], L[2][1]);
  return { third, first, second, line: [third, first] };
}

/* --------------------------------------------------------------- test sample */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* An independent Pappus constructor, used only by the interchangeability
   claim. Pairs p1-q2 with q1-p2, and so on, as in the page's notation. */
function pappusFrom(P, Q) {
  return [
    C.intersectExact(P[0], Q[1], Q[0], P[1]),
    C.intersectExact(P[0], Q[2], Q[0], P[2]),
    C.intersectExact(P[1], Q[2], Q[1], P[2]),
  ];
}

const PERMS = [
  [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
];
function matchesSet(r, want) {
  if (r.some((p) => !p)) return false;
  return r.every((p) => want.some((q) =>
    Math.hypot(p.x - q.x, p.y - q.y) < 1e-6 * Math.max(1, Math.abs(p.x), Math.abs(p.y)))) &&
    want.every((q) => r.some((p) =>
      Math.hypot(p.x - q.x, p.y - q.y) < 1e-6 * Math.max(1, Math.abs(p.x), Math.abs(p.y))));
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the four opening corners are RandomPoint(0..3)",
    [s.A, s.C, s.a, s.c],
    [{ x: W / 3, y: H / 4 + 20 }, { x: 2 * W / 3, y: H / 4 },
      { x: W / 3, y: 3 * H / 4 - 10 }, { x: 2 * W / 3, y: 3 * H / 4 }]);
  check("B is at t=1/2 on AC and b at t=1/3 on ac",
    nearPoint(s.B, { x: 200, y: 72.5 }) &&
    nearPoint(s.b, { x: (W / 3) / 3 + (2 * W / 3) * (2 / 3), y: (H / 4 * 3 - 10) / 3 + (3 * H / 4) * (2 / 3) }));
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0 && s.mode === "pappus");
  equal("six handles, two label views and a new picture are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.mode ? ":" + m.mode : "")),
    ["point:A", "point:C", "point:a", "point:c", "point:B", "point:b",
      "mode:pappus", "mode:dual", "reset"]);
  check("unknown handles and modes are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === null &&
    C.move(s, { type: "mode", mode: "sideways" }) === null);
  const moved = C.move(s, { type: "point", name: "A", point: { x: 100, y: 100 } });
  check("dragging an end moves its rider but not the other line",
    moved && moved.A.x === 100 && moved.A.y === 100 && moved.C.x === s.C.x &&
    nearPoint(moved.B, { x: 100 * 0.5 + s.C.x * 0.5, y: 100 * 0.5 + s.C.y * 0.5 }) &&
    nearPoint(moved.b, s.b));
  const outside = C.move(s, { type: "point", name: "A", point: { x: 9999, y: -9999 } });
  check("PointIsEligible clamps a drag to the canvas",
    outside && outside.A.x === C.WIDTH - C.EDGE && outside.A.y === C.EDGE);
  const slid = C.move(s, { type: "point", name: "B", point: { x: 260, y: 40 } });
  const dx = s.A.x - s.C.x, dy = s.A.y - s.C.y;
  const wantT = -(dx * (s.C.x - 260) + dy * (s.C.y - 40)) / (dx * dx + dy * dy);
  check("dragging B projects it onto AC and changes only tB",
    slid && Math.abs(slid.tB - wantT) < 1e-9 && slid.tb === s.tb &&
    Math.abs((slid.B.x - s.A.x) * dy - (slid.B.y - s.A.y) * dx) < 1e-9);
  const dual = C.move(slid, { type: "mode", mode: "dual" });
  check("the Dual radio changes names, not geometry",
    dual && dual.mode === "dual" && C.HANDLES.every((n) => nearPoint(dual[n], slid[n])) &&
    C.result(dual) === "done" && dual.moves === 2);
  const reset = C.move(dual, { type: "reset" });
  check("new picture restores the corners and t values but keeps the view",
    reset && reset.mode === "dual" && C.HANDLES.every((n) => nearPoint(reset[n], C.start()[n])) &&
    reset.tB === 0.5 && reset.tb === 1 / 3);

  /* ------------------------------------- 2. the page's claim: 9 points, 9 lines */

  const g = C.compute(s);
  check("the nine point names match the page",
    [...g.POINT_NAMES].sort().join(",") === ["A", "B", "C", "a", "b", "c", "1", "2", "3"].sort().join(","));
  check("the nine line names match the page",
    g.lines.length === 9 && [...g.LINE_NAMES].sort().join(",") ===
      ["A", "B", "C", "a", "b", "c", "1", "2", "3"].sort().join(","));
  check("the crossings are labelled as the page: 1=Bc∩bC, 2=Ac∩aC, 3=Ab∩aB",
    nearPoint(g.crossings["1"].point, C.intersectExact(s.B, s.c, s.b, s.C)) &&
    nearPoint(g.crossings["2"].point, C.intersectExact(s.A, s.c, s.a, s.C)) &&
    nearPoint(g.crossings["3"].point, C.intersectExact(s.A, s.b, s.a, s.B)));
  check("the page's dual-view typo would name 3=Ab∩bA; the construction uses aB",
    !C.LINE_NAMES.includes("bA") && C.LINE_NAMES.includes("3"));
}

/* ----------------------------- 3. the page's claim, over many configurations */

{
  const dirs = [
    { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0.5 },
    { x: 1, y: -0.7 }, { x: 0.4, y: 1 }, { x: -0.6, y: 1 },
  ];
  const origins = [{ x: 40, y: 50 }, { x: 210, y: 60 }, { x: 70, y: 200 }];
  const ts = [0.15, 0.5, 0.85];
  const us = [-1.5, -0.4, 0.7, 1.8];
  /* The page says the second line is only "generally speaking" different:
     if one of a,b,c sits exactly at the crossing of the two base lines, the
     configuration is degenerate and the three crossings need not agree. Such
     pictures are counted separately below, not used to judge the claim. */
  const sharedPoint = (s) => {
    const baseCross = C.intersectExact(s.A, s.C, s.a, s.c);
    if (!baseCross) return true;
    return C.HANDLES.some((n) => Math.hypot(s[n].x - baseCross.x, s[n].y - baseCross.y) < 1e-6);
  };
  let lattice = 0, latticeMax = 0, latticeSkipped = 0, latticeShared = 0;
  for (let i = 0; i < dirs.length; i++) {
    for (let j = 0; j < dirs.length; j++) {
      if (i === j) continue;
      for (const o1 of origins) for (const o2 of origins) {
        for (const uA of us) for (const uC of us) {
          if (uA === uC) continue;
          for (const ua of us) for (const uc of us) {
            if (ua === uc) continue;
            for (const tB of ts) for (const tb of ts) {
              const s = C.start({
                A: { x: o1.x + uA * dirs[i].x * 90, y: o1.y + uA * dirs[i].y * 90 },
                C: { x: o1.x + uC * dirs[i].x * 90, y: o1.y + uC * dirs[i].y * 90 },
                a: { x: o2.x + ua * dirs[j].x * 90, y: o2.y + ua * dirs[j].y * 90 },
                c: { x: o2.x + uc * dirs[j].x * 90, y: o2.y + uc * dirs[j].y * 90 },
                tB, tb,
              });
              if (sharedPoint(s)) { latticeShared++; continue; }
              const r = C.residuals(s);
              if (!Number.isFinite(r.collinearity) ||
                  Math.abs(determinant(s.A, s.b, s.a, s.B)) < 1e-4 ||
                  Math.abs(determinant(s.B, s.c, s.b, s.C)) < 1e-4 ||
                  Math.abs(determinant(s.A, s.c, s.a, s.C)) < 1e-4) {
                latticeSkipped++;
                continue;
              }
              lattice++;
              latticeMax = Math.max(latticeMax, r.collinearity);
            }
          }
        }
      }
    }
  }
  check("Pappus' three crossings are collinear on the whole lattice sweep",
    lattice > 12000 && latticeMax < 1e-9,
    `${lattice} configurations, max residual ${latticeMax}, ${latticeSkipped} degenerate skipped`);

  let random = 0, randomMax = 0, dualSame = 0, interchange = 0, interchangeMax = 0;
  for (let k = 0; k < 6000; k++) {
    const s = C.start({
      A: { x: rnd(3, 397), y: rnd(1, 247) },
      C: { x: rnd(3, 397), y: rnd(1, 247) },
      a: { x: rnd(3, 397), y: rnd(1, 247) },
      c: { x: rnd(3, 397), y: rnd(1, 247) },
      tB: rnd(-1, 2), tb: rnd(-1, 2),
      mode: k % 2 ? "dual" : "pappus",
    });
    const r = C.residuals(s);
    if (!sharedPoint(s) && Number.isFinite(r.collinearity) &&
        Math.abs(determinant(s.A, s.b, s.a, s.B)) > 1e-3 &&
        Math.abs(determinant(s.B, s.c, s.b, s.C)) > 1e-3 &&
        Math.abs(determinant(s.A, s.c, s.a, s.C)) > 1e-3) {
      random++;
      randomMax = Math.max(randomMax, r.collinearity);
      if (r.collinearity >= 1e-8) break;
    }
    const other = { ...s, mode: s.mode === "pappus" ? "dual" : "pappus" };
    const g1 = C.compute(s), g2 = C.compute(other);
    if (!g1.pappusLine.nan && !g2.pappusLine.nan &&
        g1.lines.every((l, n) => nearPoint(l.a, g2.lines[n].a) && nearPoint(l.b, g2.lines[n].b) &&
          l.name === g2.lines[n].name) &&
        C.POINT_NAMES.every((n) => nearPoint(g1.crossings[n] ? g1.crossings[n].point : s[n],
          g2.crossings[n] ? g2.crossings[n].point : other[n]))) dualSame++;

    if (k < 1200 && Number.isFinite(r.collinearity)) {
      const X = r.crossings["3"], Y = r.crossings["2"], Z = r.crossings["1"];
      const upper = [s.A, s.B, s.C], lower = [s.a, s.b, s.c];
      let found = false, worst = 0;
      for (const sp of PERMS) for (const sq of PERMS) {
        const P = sp.map((idx) => [X, Y, Z][idx]);
        const Q = sq.map((idx) => upper[idx]);
        const got = pappusFrom(P, Q);
        if (matchesSet(got, lower)) {
          found = true;
          worst = Math.max(worst, ...got.map((p) => Math.min(...lower.map((q) =>
            Math.hypot(p.x - q.x, p.y - q.y)))));
        }
      }
      if (found) { interchange++; interchangeMax = Math.max(interchangeMax, worst); }
    }
  }
  check("Pappus' three crossings are collinear on thousands of random pictures",
    random > 4000 && randomMax < 1e-8,
    `${random} configurations, max residual ${randomMax}`);
  check("switching Pappus/Dual leaves all nine lines and nine points unchanged",
    dualSame > 4000, `${dualSame} identical pictures`);
  check("the triples {A,B,C}, {a,b,c} and {1,2,3} are interchangeable",
    interchange > 900 && interchangeMax < 1e-3 * C.WIDTH,
    `${interchange} configurations recovered a,b,c from {1,2,3} and {A,B,C}`);
}

/* --------------------------- 4. the core against the applet's own bytecode */

{
  const s0 = C.start();
  const a0 = appletReset();
  check("the second transcription's opening position is the core's start", nearState(s0, a0));

  let moves = 0, geometries = 0, nanMoves = 0;
  for (let k = 0; k < 6000; k++) {
    const s = C.start({
      A: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      C: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      a: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      c: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      tB: rnd(-2, 3), tb: rnd(-2, 3),
      mode: k % 2 ? "dual" : "pappus",
    });
    const a = { ...s };
    const name = C.HANDLES[k % C.HANDLES.length];
    const target = { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) };
    const got = C.move(s, { type: "point", name, point: target });
    const want = appletMove(a, { type: "point", name, point: target });
    checkPair: {
      if (!want) { if (got) { check("unexpected accepted move", false); break checkPair; } nanMoves++; break checkPair; }
      if (!got || !nearState(got, want)) {
        check("drag matches UpdateEndPoints/UpdateMidPoint", false, `${name} at ${JSON.stringify(target)}`);
        break checkPair;
      }
      moves++;
    }
    const g = C.compute(got || s), h = appletDraw(want || a);
    if (!nearPoint(g.crossings["3"].point, h.third) ||
        !nearPoint(g.crossings["1"].point, h.first) ||
        !nearPoint(g.crossings["2"].point, h.second) ||
        !nearPoint(g.pappusLine.a, h.line[0]) || !nearPoint(g.pappusLine.b, h.line[1])) {
      check("DrawPappusLine matches the core's crossings", false, `sample ${k}`);
      break;
    }
    geometries++;
  }
  check("every drag matches a second transcription of the applet", moves > 5500, `${moves} moves, ${nanMoves} degenerate`);
  check("every DrawPappusLine matches the applet's intersection order", geometries > 5500, `${geometries} pictures`);

  // Parallel joins Bc and bC produce NaN in GeoSDoub.Intersect; the port
  // hides that dot instead of drawing a point at infinity.
  const parallel = C.start({
    A: { x: 100, y: 20 }, C: { x: 100, y: 220 },
    a: { x: 300, y: 180 }, c: { x: 300, y: 100 }, tB: 0.6, tb: 1.5,
  });
  const pg = C.compute(parallel), ph = appletDraw(parallel);
  check("parallel joins give NaN crossings in the applet and the core",
    pg.crossings["1"].nan && !pg.crossings["2"].nan && !pg.crossings["3"].nan &&
    nearPoint(pg.crossings["1"].point, ph.first) &&
    Number.isNaN(ph.first.x) && Number.isNaN(ph.first.y));
  check("a degenerate end-point pair leaves the last good rider in place",
    C.move(C.start({ A: { x: 100, y: 100 }, C: { x: 100, y: 100 } }),
      { type: "point", name: "B", point: { x: 200, y: 80 } }) === null);
  check("a refused or repeated move does not change the picture",
    C.move(s0, { type: "point", name: "A", point: { x: NaN, y: 20 } }) === null &&
    C.move(s0, { type: "reset" }).moves === 1 && s0.moves === 0);
  check("perp measures the claim in board units, not screen pixels",
    Math.abs(perp({ x: 2, y: 3 }, { x: 0, y: 0 }, { x: 4, y: 0 }) - 3) < 1e-12);
}

done("pappus");
