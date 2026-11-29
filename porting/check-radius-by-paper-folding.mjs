#!/usr/bin/env node
"use strict";

/*
 * Logic test for radius-by-paper-folding/radius-by-paper-folding-core.js.
 *
 *   node porting/check-radius-by-paper-folding.mjs
 *
 * Section 1 is a second transcription of RadiusByPaperFoldingCanvas.Compute,
 * made straight from javap -c -p (including L1/L3/L5, GeoSDoub.NearestPoint's
 * 0.1-pixel early return and Intersect's one-pixel determinant test). It is
 * compared point by point with the core on a dense grid and on thousands of
 * random positions in the applet's 500x500 canvas.
 *
 * Section 2 checks every claim on the cut-the-knot page over the whole range
 * of k = BX/BC: CP, XP, NP, the inradius formula, the perimeter 2, XN = AD,
 * NM = DM, the right angle of NMP, PK = PD, XK = XB, the two unit circles,
 * the crease reflection, and NP = r exactly when XP touches the circle. The
 * page's largest possible radius follows from that formula; it is checked
 * too. Section 3 covers the controls, the starting diagram and the edges.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("radius-by-paper-folding/radius-by-paper-folding-core.js", "RadiusByPaperFoldingCore");
const TOL = 1e-9;
const close = (a, b, tol = TOL) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = TOL) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (p, q) => p.x * q.x + p.y * q.y;

/* ------------------------------------------------------------------------ *
 * 1. The applet's own Compute, transcribed again in its original pixels.    *
 * ------------------------------------------------------------------------ */

function aSqDist(p, q) { return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; }
function aDist(p, q) { return Math.sqrt(aSqDist(p, q)); }

function aIntersect(p, q, u, v) {
  const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
  const a2 = u.y - v.y, b2 = v.x - u.x, c2 = u.x * v.y - u.y * v.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
function aNearest(p, a, b) {
  if (aSqDist(p, a) < 0.1) return { x: a.x, y: a.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** RadiusByPaperFoldingCanvas.init + Compute for the archived 500x500 applet. */
function aCompute(k, r, width = 500, height = 500) {
  const L6 = Math.min(width / 2, height / 2) * 4 / 12;
  const cx = width / 2, cy = height / 2;
  const A = { x: cx - L6, y: cy + L6 };
  const B = { x: cx + L6, y: cy + L6 };
  const C = { x: cx + L6, y: cy - L6 };
  const D = { x: cx - L6, y: cy - L6 };
  const Xp = { x: B.x, y: B.y - k * (B.y - C.y) }; // k = BX/BC, measured up from B

  /* Compute's two clamps on Xp.y, then the rest of Compute in bytecode order. */
  const X = { x: B.x, y: Xp.y <= C.y ? C.y : Xp.y >= B.y - 1 ? B.y - 1 : Xp.y };
  const L1 = C.x - D.x;
  const L3 = L1 / (B.y - X.y);
  const P = { x: C.x - 2 * L1 / (L3 + 1), y: C.y };
  const L5 = (L3 * L3 + 1) / L3 / (L3 + 1);
  const N = { x: X.x + (P.x - X.x) / L5, y: X.y + (P.y - X.y) / L5 };
  const M = { x: P.x - L1 * (L3 - 1) * (L3 * L3 + 1) / (L3 + 1) / 2 / L3 / L3, y: C.y };
  const O = { x: C.x - r * L1, y: C.y + r * L1 };
  const radius = O.y - C.y;
  const mid = { x: (A.x + X.x) / 2, y: (A.y + X.y) / 2 };
  const d = { x: mid.y - X.y, y: X.x - mid.x };
  const T = aIntersect(mid, { x: mid.x + d.x, y: mid.y + d.y }, A, B);
  const K = aNearest(A, X, P);
  const onFold = aNearest(O, X, P);
  const gap = aDist(O, onFold) - radius;
  const emphasize = Math.abs(gap) < 0.5;
  const R = { x: O.x + N.x - P.x, y: O.y + N.y - P.y };
  const toUnit = (p) => ({ x: (p.x - D.x) / L1, y: (p.y - D.y) / L1 });
  const all = { A, B, C, D, X, P, N, M, O, K, T, R };
  const points = {};
  for (const name of Object.keys(all)) points[name] = toUnit(all[name]);
  return { points, radius: radius / L1, gap: gap / L1, emphasize, kUsed: (B.y - X.y) / L1 };
}

/* ------------------------------ 1a. a dense grid ------------------------- */

{
  let worstPoint = 0, worstValue = 0, mismatchedFlags = 0, worstAt = "";
  let compared = 0;
  for (let i = 0; i <= 120; i++) {
    const k = 0.01 + i * 0.98 / 120;
    for (let j = 0; j <= 24; j++) {
      const r = j * 0.2 / 24;
      const a = aCompute(k, r);
      const g = C.compute(C.start({ k, r }), 500 / 3);
      compared++;
      for (const name of Object.keys(a.points)) {
        const e = Math.max(Math.abs(a.points[name].x - g.points[name].x),
          Math.abs(a.points[name].y - g.points[name].y));
        if (e > worstPoint) { worstPoint = e; worstAt = `${name} at k=${k.toFixed(4)}, r=${r.toFixed(4)}`; }
      }
      worstValue = Math.max(worstValue,
        Math.abs(a.radius - g.circle.radius), Math.abs(a.gap - g.gap));
      if (a.emphasize !== g.emphasize) mismatchedFlags++;
    }
  }
  check(`Compute matches the applet point by point on ${compared} grid positions`,
    worstPoint < 2e-9, `max error ${worstPoint} at ${worstAt}`);
  check("Compute matches the applet's circle radius and tangency gap", worstValue < 2e-9,
    `max error ${worstValue}`);
  check("the half-pixel flag agrees with the applet everywhere on the grid", mismatchedFlags === 0,
    `${mismatchedFlags} disagreements`);
}

/* ---------------------------- 1b. random positions ----------------------- */

{
  const rand = rng(20261128);
  let worst = 0, flags = 0;
  for (let i = 0; i < 4000; i++) {
    const k = 0.01 + rand() * 0.98;
    const r = rand() * 0.2;
    const a = aCompute(k, r);
    const g = C.compute(C.start({ k, r }), 500 / 3);
    for (const name of Object.keys(a.points)) {
      worst = Math.max(worst, Math.abs(a.points[name].x - g.points[name].x),
        Math.abs(a.points[name].y - g.points[name].y));
    }
    worst = Math.max(worst, Math.abs(a.gap - g.gap));
    if (a.emphasize !== g.emphasize) flags++;
  }
  check("Compute matches the second transcription on 4000 random positions", worst < 2e-9,
    `max error ${worst}`);
  check("the tangency flag agrees on all random positions", flags === 0, `${flags} disagreements`);
}

/* ------------------------------------------------------------------------ *
 * 2. Every claim on the cut-the-knot page.                                  *
 * ------------------------------------------------------------------------ */

{
  let maxCp = 0, maxXp = 0, maxNp = 0, maxIn = 0, maxPer = 0, maxXn = 0;
  let maxNm = 0, maxRight = 0, maxPk = 0, maxXk = 0, maxUnit = 0, maxReflect = 0;
  const N = 990;
  for (let i = 1; i <= N; i++) {
    const k = C.K_MIN + i * (1 - C.K_MIN) / (N + 1);
    const g = C.compute(C.start({ k, r: 0.1 }));
    const { A, B, C: C0, D, X, P, N: Np, M, K, T } = g.points;
    const m = g.measure;

    /* The algebraic derivation on the page. */
    maxCp = Math.max(maxCp, Math.abs(m.cp - 2 * k / (1 + k)));
    maxXp = Math.max(maxXp, Math.abs(m.xp - (1 + k * k) / (1 + k)));
    maxNp = Math.max(maxNp, Math.abs(m.np - k * (1 - k) / (1 + k)), Math.abs(m.np - (1 - m.xp)));
    maxIn = Math.max(maxIn, Math.abs(m.np - m.inradius));
    maxPer = Math.max(maxPer, Math.abs(m.perimeter - 2));
    maxXn = Math.max(maxXn, Math.abs(m.xN - 1)); // XN = AD = 1

    /* Nathan Bowler's geometric proof. */
    maxNm = Math.max(maxNm, Math.abs(m.nm - m.dm));
    maxRight = Math.max(maxRight,
      Math.abs(dot({ x: M.x - Np.x, y: M.y - Np.y }, { x: P.x - Np.x, y: P.y - Np.y })));
    maxPk = Math.max(maxPk, Math.abs(m.pk - m.pd));
    maxXk = Math.max(maxXk, Math.abs(m.xk - m.xb));
    maxUnit = Math.max(maxUnit,
      Math.abs(X.x - 1),                                  // circle radius 1 at X touches AD
      Math.abs(dist(A, K) - 1),                           // unit circle at A touches XP
      Math.abs(dot({ x: A.x - K.x, y: A.y - K.y }, { x: P.x - X.x, y: P.y - X.y })));

    /* Folding A onto X sends D to N: the crease AT is the perpendicular
     * bisector of AX, so reflecting D in it must land on line XP at XN=1. */
    const foot = C.nearestPoint(D, T, { x: T.x + k, y: T.y + 1 }, 200);
    const reflected = { x: 2 * foot.x - D.x, y: 2 * foot.y - D.y };
    maxReflect = Math.max(maxReflect, dist(reflected, Np));
  }
  check("CP = 2k/(1+k) for all 990 values of k", maxCp < 2e-9, `max error ${maxCp}`);
  check("XP = (1+k²)/(1+k) for all k", maxXp < 2e-9, `max error ${maxXp}`);
  check("NP = 1 - XP = k(1-k)/(1+k) for all k", maxNp < 2e-9, `max error ${maxNp}`);
  check("NP equals the inradius (a+b-c)/2 of triangle XCP", maxIn < 2e-9, `max error ${maxIn}`);
  check("the perimeter CP + XP + XC is exactly 2 for all k", maxPer < 2e-9, `max error ${maxPer}`);
  check("the folded edge XN is one whole side, XN = AD", maxXn < 2e-9, `max error ${maxXn}`);
  check("NM = DM in the right triangle NMP", maxNm < 2e-9, `max error ${maxNm}`);
  check("triangle NMP is right-angled at N", maxRight < 2e-9, `max error ${maxRight}`);
  check("PK = PD (the two tangents from P)", maxPk < 2e-9, `max error ${maxPk}`);
  check("XK = XB (the two tangents from X)", maxXk < 2e-9, `max error ${maxXk}`);
  check("the two unit circles of the hint touch AD and XP", maxUnit < 2e-9, `max error ${maxUnit}`);
  check("folding across AT sends D to N", maxReflect < 2e-9, `max error ${maxReflect}`);
}

/* ------------------------ the tangency claim, both ways ------------------ */

{
  /* The true geometric distance from O to the infinite line XP, without the
   * applet's NearestPoint early return. It is zero exactly at tangency. */
  const lineGap = (k, r) => {
    const g = C.compute(C.start({ k, r }));
    const { X, P, O } = g.points;
    const cross = (P.x - X.x) * (O.y - X.y) - (P.y - X.y) * (O.x - X.x);
    return Math.abs(cross) / dist(X, P) - r;
  };
  let worstGap = 0, lostFlags = 0, transcriptionFlags = 0;
  for (let i = 1; i <= 500; i++) {
    const k = C.K_MIN + i * (1 - C.K_MIN) / 501;
    const r = C.tangencyRadius(k);
    const g = C.compute(C.start({ k, r }));
    worstGap = Math.max(worstGap, Math.abs(lineGap(k, r)));
    if (!g.emphasize) lostFlags++;
    if (g.emphasize !== aCompute(k, r).emphasize) transcriptionFlags++;
  }
  check("XP touches the circle exactly when r = k(1-k)/(1+k)", worstGap < 1e-12,
    `max gap ${worstGap}`);
  check("the applet's half-pixel flag fires at every tangency", lostFlags === 0,
    `${lostFlags} misses`);
  check("the tangency flag agrees with the second transcription at tangency",
    transcriptionFlags === 0, `${transcriptionFlags} disagreements`);

  /* The flag is half a board unit wide, so a near-miss still lights up, just
   * as the applet's half-pixel test does. */
  let falseFlags = 0, worstFalse = 0;
  for (let i = 0; i <= 120; i++) {
    const k = 0.01 + i * 0.98 / 120;
    for (let j = 0; j <= 30; j++) {
      const r = j * 0.5 / 30;
      const g = C.compute(C.start({ k, r }));
      if (g.emphasize) {
        const off = Math.abs(r - C.tangencyRadius(k));
        worstFalse = Math.max(worstFalse, off);
        if (off > 0.5 / C.SIDE + 1e-9) falseFlags++;
      }
    }
  }
  check("the flag never fires for a radius beyond the applet's half-pixel band",
    falseFlags === 0, `${falseFlags} false fires, worst offset ${worstFalse}`);

  /* f(k) has one maximum; beyond it no fold can touch the circle. */
  let bestK = 0, bestR = -1;
  for (let i = 1; i <= 20000; i++) {
    const k = i / 20001;
    const r = C.tangencyRadius(k);
    if (r > bestR) { bestR = r; bestK = k; }
  }
  check("the largest attainable radius is 3 - 2√2 at k = √2 - 1",
    Math.abs(bestR - C.MAX_RADIUS) < 1e-8 && Math.abs(bestK - (Math.SQRT2 - 1)) < 1e-4,
    `best ${bestR} at k=${bestK}`);
  check("MAX_RADIUS is the analytic 3 - 2√2", close(C.MAX_RADIUS, 3 - 2 * Math.SQRT2, 1e-15));

  let rootsOk = true, tooBig = true;
  for (let i = 0; i <= 100; i++) {
    const r = C.MAX_RADIUS * i / 100;
    const roots = C.tangencyParameters(r);
    if (roots.length !== 2 || !roots.every((k) => close(C.tangencyRadius(k), r, 1e-9))) rootsOk = false;
  }
  for (let i = 1; i <= 100; i++) {
    const r = C.MAX_RADIUS + i * (0.5 - C.MAX_RADIUS) / 100;
    if (C.tangencyParameters(r).length !== 0) tooBig = false;
  }
  check("both folds for a reachable radius satisfy NP = r", rootsOk);
  check("no fold can match a radius above 3 - 2√2", tooBig);
}

/* --------------------------------- 3. controls and edges ----------------- */

{
  const s = C.start();
  equal("the applet starts with X half way down BC and radius 1/8", [s.k, s.r], [0.5, 0.125]);
  check("the applet's checkboxes both start off", s.showNames === false && s.showHint === false);
  check("an illustration has no win, loss or end", C.result(s) === null);

  const g = C.compute(s);
  check("the starting diagram is computable", g.valid);
  check("the starting diagram is deliberately not tangent", !g.emphasize && Math.abs(g.gap - 0.1) < 1e-9,
    `gap ${g.gap}`);

  const moved = C.withPoint(s, "X", { x: 0.2, y: 0.2 });
  check("dragging X ignores its x and sets k from y", close(moved.k, 0.8, 1e-12) && moved.r === s.r);
  check("X stops one pixel above B, so k never reaches zero",
    C.withPoint(s, "X", { x: 1, y: 2 }).k === C.K_MIN);
  check("X stops at C at the other end", C.withPoint(s, "X", { x: 1, y: -3 }).k === 1);
  const movedO = C.withPoint(s, "O", { x: 0.6, y: 0.2 });
  check("dragging O projects onto the diagonal AC", close(movedO.r, 0.3, 1e-12));
  check("O stays within the square", C.withPoint(s, "O", { x: -2, y: 5 }).r === C.R_MAX &&
    C.withPoint(s, "O", { x: 5, y: -2 }).r === 0);

  const toggled = C.withOption(C.withOption(s, "showNames", true), "showHint", true);
  check("the two checkboxes flip independently", toggled.showNames && toggled.showHint &&
    C.withOption(toggled, "showNames", false).showHint);
  equal("unknown controls are ignored", C.withOption(s, "nope", true), s);
  equal("a non-finite drag is ignored", C.withPoint(s, "X", { x: NaN, y: 1 }), s);

  /* The playable solution: the radius 1/8 circle has two folds. */
  const [low, high] = C.tangencyParameters(0.125);
  const solved = C.compute(C.withPoint(s, "X", { x: 1, y: 1 - high }));
  const solvedLow = C.compute(C.withPoint(s, "X", { x: 1, y: 1 - low }));
  check("dragging X down to the far fold solves the starting radius", solved.emphasize &&
    close(solved.measure.np, 0.125, 1e-6));
  check("dragging X up to the near fold solves it too", solvedLow.emphasize &&
    close(solvedLow.measure.np, 0.125, 1e-6));
  check("the original state is not mutated by a move", s.k === 0.5 && s.r === 0.125);

  const edge = C.compute(C.start({ k: C.K_MIN, r: 0 }));
  check("the smallest fold still gives a finite diagram", edge.valid &&
    Number.isFinite(edge.points.P.x) && Number.isFinite(edge.points.T.x));
  const atC = C.compute(C.start({ k: 1, r: C.MAX_RADIUS }));
  check("folding A onto C is finite too", atC.valid && close(atC.measure.np, 0, 1e-12));
  check("a radius larger than 3 - 2√2 cannot be reached by folding",
    !C.compute(C.start({ k: 0.5, r: 0.4 })).emphasize);
}

done("radius-by-paper-folding");
