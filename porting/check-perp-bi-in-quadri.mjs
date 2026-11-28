#!/usr/bin/env node
"use strict";

/*
 * Logic test for perp-bi-in-quadri/perp-bi-in-quadri-core.js.
 *
 *   node porting/check-perp-bi-in-quadri.mjs
 *
 * (1) The starting figure and every legal move, including the refused ones.
 * (2) A second, independent transcription of the applet's ComputeBisectors /
 *     FindAngleBisector / Perp / GeoSDoub routines, compared field by field
 *     over a lattice of quadrilaterals and thousands of random positions in
 *     both the internal and external settings.
 * (3) The explanation's claims, checked exhaustively on all 9^4 ordered
 *     placements of the corners on a 3x3 lattice and on 6,000 random
 *     quadrilaterals: XYZW is cyclic, the four perpendiculars bound a
 *     tangential quadrilateral, M is the common centre, and the rays really
 *     are bisectors / their perpendiculars. Degenerate shapes are counted
 *     separately rather than silently skipped.
 * (4) The applet's own numerical quirks: |det| < 1 -> NaN and the averaged
 *     circumradius (a mean of three distances, excluding W).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perp-bi-in-quadri/perp-bi-in-quadri-core.js", "PerpBiInQuadriCore");

const nearly = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const samePoint = (a, b, tol = 1e-8) =>
  (Number.isNaN(a.x) && Number.isNaN(b.x) && Number.isNaN(a.y) && Number.isNaN(b.y)) ||
  (nearly(a.x, b.x, tol) && nearly(a.y, b.y, tol));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("applet size", [s.width, s.height], [560, 500]);
  equal("Reset corner A", s.A, { x: 200, y: 226 });
  equal("Reset corner B", s.B, { x: 352, y: 286 });
  equal("Reset corner C", s.C, { x: 400, y: 146 });
  equal("Reset corner D", s.D, { x: 260, y: 146 });
  equal("External checkbox starts selected", s.internal, false);
  check("the small 400x300 applet has its own Reset layout",
    C.start({ width: 400, height: 300 }).C.x === 320);
  equal("a fresh picture is not done", C.result(s), null);
  equal("turning an option is a legal move", C.move(s, { type: "option", name: "names", value: false }).names, false);
  check("four corners, four options and reset", C.legalMoves(s).length === 9);
  check("unknown corner refused", C.move(s, { type: "point", name: "E", point: { x: 1, y: 2 } }) === null);
  check("non-finite corner refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null);
  check("unknown option refused", C.move(s, { type: "option", name: "size", value: true }) === null);
  check("non-boolean option refused", C.move(s, { type: "option", name: "angles", value: 1 }) === null);
  check("corners stay on the board", C.move(s, { type: "point", name: "A", point: { x: 9999, y: -20 } }).A.x <= 558);
  const moved = C.move(s, { type: "point", name: "C", point: { x: 333, y: 111 } });
  equal("a move counts and finishes the exploration", [moved.moves, C.result(moved)], [1, "done"]);
  equal("the original position was not changed", s.C.x, 400);
  equal("reset keeps the option settings",
    C.move({ ...moved, angles: true, names: false }, { type: "reset" }).angles, true);
  equal("reset restores the starting corners", C.move(moved, { type: "reset" }).A, s.A);
}

/* ----------------------------- 2. a second transcription of the applet ---- */

/** Independent, literal rewrite of the bytecode's geometry, with its quirks. */
const Ref = (() => {
  const len2 = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const length = (p, q) => Math.sqrt(len2(p, q));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function cosineAt(vertex, first, second) {
    const above = len2(vertex, first) + len2(vertex, second) - len2(first, second);
    return Math.acos(above / (2 * length(vertex, first) * length(vertex, second)));
  }
  function turnSign(vertex, first, second) {
    const ax = first.x - vertex.x, ay = first.y - vertex.y;
    const bx = second.x - vertex.x, by = second.y - vertex.y;
    return ax * by - ay * bx > 0 ? 1 : -1;
  }
  function spin(origin, target, halfAngle, sgn) {
    const cs = Math.cos(halfAngle), sn = Math.sin(halfAngle);
    const dx = target.x - origin.x, dy = target.y - origin.y;
    return { x: origin.x + cs * dx - sgn * sn * dy,
             y: origin.y + sgn * sn * dx + cs * dy };
  }
  function bisector(vertex, first, second) {
    const h = cosineAt(vertex, first, second) / 2;
    return spin(vertex, first, h, turnSign(vertex, first, second));
  }
  function rightTurn(origin, target) {
    return { x: origin.x + target.y - origin.y, y: origin.y - target.x + origin.x };
  }
  function crossing(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
    const det = a * e - d * b;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b * f - e * c) / det, y: (c * d - f * a) / det };
  }
  function drop(p, a, b) {
    if (len2(a, b) < 0.1) return { x: p.x, y: p.y };
    const dx = b.x - a.x, dy = b.y - a.y;
    const k = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + k * dx, y: a.y + k * dy };
  }
  function centre(p, q, r) {
    const m1 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const m2 = { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 };
    return crossing(m1, rightTurn(m1, q), m2, rightTurn(m2, r));
  }
  function figure(s) {
    const pts = {};
    for (const n of ["A", "B", "C", "D"]) {
      pts[n] = { x: clamp(s[n].x, 2, s.width - 2), y: clamp(s[n].y, 2, s.height - 2) };
    }
    const base = {
      A: bisector(pts.A, pts.D, pts.B), B: bisector(pts.B, pts.A, pts.C),
      C: bisector(pts.C, pts.B, pts.D), D: bisector(pts.D, pts.C, pts.A),
    };
    const rays = {};
    for (const n of ["A", "B", "C", "D"]) {
      rays[n] = s.internal ? base[n] : rightTurn(pts[n], base[n]);
    }
    const X = crossing(pts.A, rays.A, pts.B, rays.B);
    const Y = crossing(pts.B, rays.B, pts.C, rays.C);
    const Z = crossing(pts.C, rays.C, pts.D, rays.D);
    const W = crossing(pts.D, rays.D, pts.A, rays.A);
    const M = centre(X, Y, Z);
    const radius = (length(M, X) + length(M, Y) + length(M, Z)) / 3;
    const pairs = [["X", "A", "B"], ["Y", "B", "C"], ["Z", "C", "D"], ["W", "D", "A"]];
    const feet = {}, lines = {}, inFeet = {};
    for (const [name, u, v] of pairs) {
      feet[name] = drop({ X, Y, Z, W }[name], pts[u], pts[v]);
      lines[name] = [{ X, Y, Z, W }[name], feet[name]];
    }
    for (const [name, src] of [["X1", "X"], ["Y1", "Y"], ["Z1", "Z"], ["W1", "W"]]) {
      inFeet[name] = drop(M, lines[src][0], lines[src][1]);
    }
    const inradius = (length(M, inFeet.X1) + length(M, inFeet.Y1) +
      length(M, inFeet.Z1) + length(M, inFeet.W1)) / 4;
    return { rays, crossings: { X, Y, Z, W }, M, radius, feet, inFeet, inradius };
  }
  return { figure, crossing };
})();

{
  const rand = rng(20261128);
  const lattice = [];
  for (const x of [40, 200, 360, 520]) {
    for (const y of [40, 180, 320, 460]) lattice.push({ x, y });
  }
  let compared = 0, worstPoint = 0, worstNumber = 0;
  const positions = [];
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 16; j++) {
      for (let k = 0; k < 16; k++) {
        for (let l = 0; l < 16; l++) {
          if (i === j || i === k || i === l || j === k || j === l || k === l) continue;
          positions.push({ A: lattice[i], B: lattice[j], C: lattice[k], D: lattice[l] });
        }
      }
    }
  }
  for (let i = 0; i < 3000; i++) {
    positions.push({
      A: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
      B: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
      C: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
      D: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
    });
  }
  for (const pos of positions) {
    for (const internal of [false, true]) {
      const s = { ...pos, width: 560, height: 500, internal };
      const mine = C.compute(s), theirs = Ref.figure(s);
      const groups = [
        [mine.rays, theirs.rays, ["A", "B", "C", "D"]],
        [mine.crossings, theirs.crossings, C.CROSSINGS],
        [mine.feet, theirs.feet, C.CROSSINGS],
        [mine.inFeet, theirs.inFeet, ["X1", "Y1", "Z1", "W1"]],
      ];
      for (const [a, b, names] of groups) {
        for (const name of names) {
          if (!samePoint(a[name], b[name], 1e-7)) {
            worstPoint = Infinity;
          } else if (Number.isFinite(a[name].x)) {
            worstPoint = Math.max(worstPoint, Math.abs(a[name].x - b[name].x), Math.abs(a[name].y - b[name].y));
          }
        }
      }
      if (!samePoint(mine.M, theirs.M, 1e-7)) worstPoint = Infinity;
      for (const [a, b] of [[mine.radius, theirs.radius], [mine.inradius, theirs.inradius]]) {
        if (Number.isNaN(a) !== Number.isNaN(b) || !Number.isFinite(a)) {
          if (!(Number.isNaN(a) && Number.isNaN(b))) worstNumber = Infinity;
        } else {
          worstNumber = Math.max(worstNumber, Math.abs(a - b));
        }
      }
      compared++;
    }
  }
  check("second transcription agrees on every point", worstPoint < 1e-7, `max ${worstPoint}`);
  check("second transcription agrees on both radii", worstNumber < 1e-7, `max ${worstNumber}`);
  check("the comparison really covered the parameter space", compared >= 30000, `${compared} positions`);
}

/* --------------------------- 3. every claim on the explanation ----------- */

{
  const rand = rng(777);
  const lattice = [];
  for (const x of [40, 250, 460]) for (const y of [40, 250, 460]) lattice.push({ x, y });
  const positions = [];
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      for (let k = 0; k < 9; k++) {
        for (let l = 0; l < 9; l++) {
          if (new Set([i, j, k, l]).size < 4) continue;
          positions.push({ A: lattice[i], B: lattice[j], C: lattice[k], D: lattice[l] });
        }
      }
    }
  }
  for (let i = 0; i < 6000; i++) {
    positions.push({
      A: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
      B: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
      C: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
      D: { x: 20 + rand() * 520, y: 20 + rand() * 460 },
    });
  }
  const totals = { internal: {}, external: {} };
  for (const mode of ["internal", "external"]) {
    const t = { count: 0, degenerate: 0, cyclic: 0, tangent: 0, shared: 0, bisects: 0, feet: 0 };
    for (const pos of positions) {
      const m = C.measurements({ ...pos, width: 560, height: 500, internal: mode === "internal" });
      if (m.degenerate) { t.degenerate++; continue; }
      t.bisects = Math.max(t.bisects, m.bisectError);
      t.count++;
      t.cyclic = Math.max(t.cyclic, m.cyclicError);
      t.tangent = Math.max(t.tangent, m.tangentError);
      t.shared = Math.max(t.shared, m.sharedCentreError === null ? 0 : m.sharedCentreError);
      t.feet = Math.max(t.feet, m.feetError);
    }
    totals[mode] = t;
    check(`${mode}: enough non-degenerate quadrilaterals measured`, t.count > 3000, `${t.count} (${t.degenerate} degenerate)`);
    check(`${mode}: XYZW is cyclic`, t.cyclic < 1e-7, `max scaled error ${t.cyclic}`);
    check(`${mode}: the four perpendiculars have a common inradius`, t.tangent < 1e-7, `max scaled spread ${t.tangent}`);
    check(`${mode}: M is the shared centre`, t.shared < 1e-7, `max scaled gap ${t.shared}`);
    check(`${mode}: the rays bisect the angles (or are perpendicular to the bisectors)`,
      t.bisects < 1e-7, `max error ${t.bisects}`);
    check(`${mode}: X', Y', Z', W' are perpendicular feet on the sides`, t.feet < 1e-7, `max error ${t.feet}`);
  }
  check("internal and external both have non-degenerate examples",
    totals.internal.count > 0 && totals.external.count > 0);
  check("the external setting has fewer parallel-bisector failures than the internal one",
    totals.external.degenerate < totals.internal.degenerate,
    `${totals.external.degenerate} vs ${totals.internal.degenerate}`);
}

/* ---------------------------------------- 4. the applet's own arithmetic */

{
  const vertical = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 });
  check("parallel lines give NaN (the |det| < 1 rule)", Number.isNaN(vertical.x) && Number.isNaN(vertical.y));
  const almost = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.05 }, { x: 10, y: 0 });
  check("a determinant of 0.5 is still called parallel", Number.isNaN(almost.x));
  const apart = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 });
  check("an ordinary intersection is finite", samePoint(apart, { x: 5, y: 0 }));

  const s = C.start();
  const g = C.compute(s);
  const d3 = [g.M, g.crossings.X, g.crossings.Y, g.crossings.Z].slice(1)
    .reduce((sum, p) => sum + C.dist(g.M, p), 0) / 3;
  check("circumradius is the mean of three distances, not a solved radius", nearly(g.radius, d3, 1e-9));
  check("W lies on that same circle, as the page claims",
    nearly(g.radius, C.dist(g.M, g.crossings.W), 1e-6));
  const d4 = Object.values(g.inFeet).reduce((sum, p) => sum + C.dist(g.M, p), 0) / 4;
  check("incircle radius is the mean of four distances", nearly(g.inradius, d4, 1e-9));
  const half = C.angleBisector(s.A, s.D, s.B);
  const turned = C.perp(s.A, half);
  const a = Math.atan2(half.y - s.A.y, half.x - s.A.x);
  const b = Math.atan2(turned.y - s.A.y, turned.x - s.A.x);
  check("Perp turns a bisector by a quarter turn",
    nearly(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))), Math.PI / 2, 1e-9));
  const tiny = C.nearestPoint({ x: 100, y: 100 }, { x: 3, y: 4 }, { x: 3.05, y: 4 });
  equal("NearestPoint's short side returns the point itself", tiny, { x: 100, y: 100 });
  check("clamping rejects non-finite input", C.clampPoint({ x: NaN, y: 1 }) === null);
}

done("perp-bi-in-quadri");
