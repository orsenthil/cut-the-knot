#!/usr/bin/env node
"use strict";

/*
 * Logic test for vecten-mesh/vecten-mesh-core.js.
 *
 *   node porting/check-vecten-mesh.mjs
 *
 * A second, literal transcription of the construction (quarter-turn
 * rotations, diagonal intersections for centres, layer bases joined from
 * outer corners) is compared with the core over a grid of triangles and
 * every layer count 0..8. The claims about the figure are then tested on
 * the same grid: flank and trapezoid areas, square areas, directions in
 * odd and even layers, midline triangles, van Lamoen concurrency, and
 * the option-enabling rules. Two claims do not survive: the three
 * squares of a wreath are not in general equal in area to each other or
 * to the trapezoids, and the midline triangle is homothetic to ABC only
 * in odd layers.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("vecten-mesh/vecten-mesh-core.js", "VectenMeshCore");

const pt = (x, y) => ({ x, y });
const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = (a) => Math.hypot(a.x, a.y);
const mid = (a, b) => pt((a.x + b.x) / 2, (a.y + b.y) / 2);

function close(a, b, rel = 1e-7) {
  return Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b));
}
function ptClose(p, q) {
  return close(p.x, q.x, 1e-6) && close(p.y, q.y, 1e-6);
}
function parallel(u, v) {
  return Math.abs(cross(u, v)) <= 1e-6 * Math.max(1, len(u) * len(v));
}
function perpendicular(u, v) {
  return Math.abs(dot(u, v)) <= 1e-6 * Math.max(1, len(u) * len(v));
}
function angleModPi(v) {
  let a = Math.atan2(v.y, v.x) % Math.PI;
  if (a < 0) a += Math.PI;
  return a;
}
function angleDiff(a, b) {
  const d = Math.abs(a - b) % Math.PI;
  return Math.min(d, Math.PI - d);
}
function areaOf(points) {
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length];
    s += p.x * q.y - p.y * q.x;
  }
  return Math.abs(s) / 2;
}
/** Line intersection by parameters (independent of the core's form). */
function lineMeet(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c);
  const den = cross(u, v);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(c, a), v) / den;
  return pt(a.x + u.x * t, a.y + u.y * t);
}

/* ------------------------------------------------ second transcription */

function apRotate(c, p, angle, dir) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const dx = p.x - c.x, dy = p.y - c.y;
  return pt(c.x + cs * dx - dir * sn * dy, c.y + dir * sn * dx + cs * dy);
}
function apIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
function apSquare(P, Q) {
  const R = apRotate(Q, P, Math.PI / 2, -1);
  const S = apRotate(P, Q, Math.PI / 2, 1);
  const T = apIntersect(P, R, Q, S);
  return [P, Q, R, S, T];
}
function apLayers(A, B, Cc, n) {
  const out = [];
  let prev = null;
  for (let l = 0; l < n; l++) {
    let bases;
    if (l === 0) bases = [[A, B], [B, Cc], [Cc, A]];
    else bases = [
      [prev[0][2], prev[1][3]],
      [prev[1][2], prev[2][3]],
      [prev[2][2], prev[0][3]],
    ];
    const layer = bases.map(([p, q]) => apSquare(p, q));
    out.push(layer);
    prev = layer;
  }
  return out;
}

/* ------------------------------------------------------------ the grid */

const grid = [];
for (const bx of [170, 240, 310]) {
  for (const by of [150, 190, 230]) {
    for (const cx of [110, 170, 230]) {
      for (const cy of [60, 110, 160]) grid.push([pt(100, 220), pt(bx, by), pt(cx, cy)]);
    }
  }
}
const scalene = [pt(100, 200), pt(260, 180), pt(170, 90)];
const equilateral = [pt(0, 0), pt(100, 0), pt(50, -86.60254037844386)];

/* -------------------------------------- 1. defaults, moves, options */

{
  const s = C.start({});
  equal("default layers is 1", s.layers, 1);
  check("default triangle matches the starting points",
    ptClose(s.A, C.startPoints().A) && ptClose(s.B, C.startPoints().B) && ptClose(s.C, C.startPoints().C));
  check("a new picture is not done yet", C.result(s) === null);
  check("all guides start off", C.OPTION_KEYS.every((k) => s[k] === false));

  const moved = C.move(s, { type: "vertex", name: "B", point: pt(300, 200) });
  check("vertex move changes only that point",
    ptClose(moved.B, pt(300, 200)) && ptClose(moved.A, s.A) && ptClose(moved.C, s.C));
  check("vertex move counts as explored", C.result(moved) === "done");
  check("original state is untouched by a move", ptClose(s.B, C.startPoints().B));

  equal("reset restores the start", C.snapshot(C.move(moved, { type: "reset" })), C.snapshot(C.start({})));
  equal("layers clamp at 0", C.move(s, { type: "layers", value: -5 }).layers, 0);
  equal("layers clamp at 8", C.move(s, { type: "layers", value: 99 }).layers, 8);
  equal("layers round to a whole number", C.move(s, { type: "layers", value: 2.6 }).layers, 3);
  check("unknown action is refused", C.move(s, { type: "bogus" }) === null);
  check("vertex move without a point is refused", C.move(s, { type: "vertex", name: "A" }) === null);

  const edge = C.start({ A: pt(380, 150), B: pt(390, 160), C: pt(370, 140) });
  const slid = C.move(edge, { type: "translate", dx: 100, dy: 100 });
  check("translate stops at the board edge",
    slid.B.x <= C.WIDTH - 6 && slid.A.x <= C.WIDTH - 6 && slid.B.y <= C.HEIGHT - 6);
}

/* ------------------------------------------- 2. option enabling rules */

{
  const at0 = C.start({ layers: 0, showMedians: true, showSDiagonals: true, showMidlines: true, showQDiagonals: true, showLDiagonals: true });
  check("at 0 layers only medians may stay on",
    at0.showMedians === true && at0.showSDiagonals === false && at0.showMidlines === false &&
    at0.showQDiagonals === false && at0.showLDiagonals === false);
  const at1 = C.start({ layers: 1, showSDiagonals: true, showMidlines: true, showQDiagonals: true, showLDiagonals: true });
  check("at 1 layer square diagonals and midlines may stay on, Q and van Lamoen may not",
    at1.showSDiagonals === true && at1.showMidlines === true &&
    at1.showQDiagonals === false && at1.showLDiagonals === false);
  const at2 = C.start({ layers: 2, showQDiagonals: true, showLDiagonals: true });
  check("at 2 layers every guide may be on", at2.showQDiagonals && at2.showLDiagonals);
  check("optionEnabled agrees at each layer count",
    C.optionEnabled(C.start({ layers: 0 }), "showMedians") === true &&
    C.optionEnabled(C.start({ layers: 0 }), "showMidlines") === false &&
    C.optionEnabled(C.start({ layers: 1 }), "showQDiagonals") === false &&
    C.optionEnabled(C.start({ layers: 2 }), "showQDiagonals") === true);
  const lowered = C.move(at2, { type: "layers", value: 1 });
  check("lowering layers forces QDiagonals and van Lamoen lines off",
    lowered.showQDiagonals === false && lowered.showLDiagonals === false);
  const refused = C.move(C.start({ layers: 1 }), { type: "option", key: "showQDiagonals", value: true });
  check("toggling a disabled guide leaves it off", refused.showQDiagonals === false);
  check("legalMoves omits disabled guides at 1 layer",
    !C.legalMoves(C.start({ layers: 1 })).some((m) => m.type === "option" && m.key === "showQDiagonals"));
  check("legalMoves includes every guide at 2 layers",
    C.OPTION_KEYS.every((k) => C.legalMoves(at2).some((m) => m.type === "option" && m.key === k)));
}

/* --------------------------- 3. second transcription, whole grid */

{
  let compared = 0;
  let ok = true;
  let nanOk = true;
  for (const [A, B, Cc] of grid) {
    for (let n = 0; n <= 8; n++) {
      const core = C.geometry(C.start({ A, B, C: Cc, layers: n }));
      const ap = apLayers(A, B, Cc, n);
      if (core.layers.length !== ap.length) ok = false;
      for (let l = 0; l < ap.length; l++) {
        for (let i = 0; i < 3; i++) {
          for (let k = 0; k < 5; k++) {
            const a = ap[l][i][k], b = core.layers[l][i].points[k];
            compared++;
            if (!Number.isFinite(a.x)) {
              if (Number.isFinite(b.x)) nanOk = false;
            } else if (!Number.isFinite(b.x) || !ptClose(a, b)) ok = false;
          }
        }
      }
    }
  }
  check(`core matches the literal transcription on the grid (${compared} points, layers 0..8)`, ok);
  check("degenerate centres agree (NaN in both)", nanOk);

  const degen = C.geometry(C.start({ A: pt(100, 100), B: pt(100, 100), C: pt(200, 50), layers: 1 }));
  check("coincident A and B make the figure ill-formed", degen.wellFormed === false);
  check("coincident A and B give a square of area zero", close(degen.squareAreas[0][0], 0));
}

/* ------------------------------------------------- 4. flank areas */

{
  let ok = true;
  for (const [A, B, Cc] of grid) {
    const g = C.geometry(C.start({ A, B, C: Cc, layers: 1 }));
    for (const f of g.flanks) if (!close(areaOf(f), g.areaABC, 1e-7)) ok = false;
  }
  check("each of the three flank triangles has exactly the area of ABC (81 triangles)", ok);
}

/* ------------------------------------- 5. trapezoids: equal, parallel */

{
  const ratios = [5, 24, 115, 551, 2640, 12649, 60605];
  let equalOk = true, ratioOk = true, trapOk = true;
  for (const [A, B, Cc] of grid) {
    const g = C.geometry(C.start({ A, B, C: Cc, layers: 8 }));
    const byLayer = new Map();
    for (const t of g.trapezoids) {
      if (!byLayer.has(t.layer)) byLayer.set(t.layer, []);
      byLayer.get(t.layer).push(t);
      const q = t.points;
      // the parallel pair: far side of the square below, outer join above
      if (!parallel(sub(q[3], q[0]), sub(q[2], q[1]))) trapOk = false;
    }
    for (const [l, ts] of byLayer) {
      if (ts.length !== 3) equalOk = false;
      if (!close(ts[0].area, ts[1].area) || !close(ts[0].area, ts[2].area)) equalOk = false;
      if (!close(ts[0].area / g.areaABC, ratios[l - 1], 1e-6)) ratioOk = false;
    }
  }
  check("the three trapezoids in each wreath have equal areas (grid, layers 2..8)", equalOk);
  check("trapezoid area is 5, 24, 115, ... times the area of ABC", ratioOk);
  check("each trapezoid has a pair of parallel sides", trapOk);
}

/* ------------------ 6. squares are not equal: the corrected claim */

{
  const g = C.geometry(C.start({ A: scalene[0], B: scalene[1], C: scalene[2], layers: 2 }));
  const sq = g.squareAreas[1];
  const trap = g.trapezoids[0].area;
  check("scalene example: the three layer-2 squares have different areas",
    !close(sq[0], sq[1]) && !close(sq[1], sq[2]) && !close(sq[0], sq[2]));
  check("scalene example: no layer-2 square has the trapezoid area",
    sq.every((v) => !close(v, trap)));
  const ge = C.geometry(C.start({ A: equilateral[0], B: equilateral[1], C: equilateral[2], layers: 2 }));
  const sqe = ge.squareAreas[1];
  check("equilateral example: squares are equal to each other (by symmetry)",
    close(sqe[0], sqe[1]) && close(sqe[1], sqe[2]));
  check("equilateral example: squares still differ from the trapezoids",
    sqe.every((v) => !close(v, ge.trapezoids[0].area)));
  let anyDifferent = false;
  for (const [A, B, Cc] of grid) {
    const gg = C.geometry(C.start({ A, B, C: Cc, layers: 3 }));
    const a = gg.squareAreas[2];
    if (!close(a[0], a[1]) || !close(a[1], a[2])) anyDifferent = true;
  }
  check("somewhere on the grid the layer-3 squares differ from each other", anyDifferent);
}

/* ----------------------------------------- 7. directions per layer */

{
  const sideDirs = (A, B, Cc) => [sub(B, A), sub(Cc, B), sub(A, Cc)];
  const medianDirs = (A, B, Cc) => [
    sub(mid(B, Cc), A), sub(mid(Cc, A), B), sub(mid(A, B), Cc),
  ];
  let oddOk = true, evenOk = true, squareOk = true;
  const matchSet = (dirs, targets, mode) => {
    const used = new Set();
    for (const v of dirs) {
      let hit = -1;
      for (let i = 0; i < targets.length; i++) {
        if (used.has(i)) continue;
        const t = targets[i];
        const good = mode === "parallel" ? angleDiff(angleModPi(v), angleModPi(t)) < 1e-9
          : Math.abs(dot(v, t)) <= 1e-7 * Math.max(1, len(v) * len(t));
        if (good) { hit = i; break; }
      }
      if (hit < 0) return false;
      used.add(hit);
    }
    return used.size === targets.length;
  };
  for (const [A, B, Cc] of [scalene, ...grid.slice(0, 9)]) {
    const g = C.geometry(C.start({ A, B, C: Cc, layers: 6 }));
    g.layers.forEach((layer, l) => {
      const bases = layer.map((sq) => sub(sq.base[1], sq.base[0]));
      if ((l + 1) % 2 === 1) {
        if (!matchSet(bases, sideDirs(A, B, Cc), "parallel")) oddOk = false;
      } else {
        if (!matchSet(bases, medianDirs(A, B, Cc), "perp")) evenOk = false;
      }
      for (const sq of layer) {
        const p = sq.points;
        const s0 = sub(p[1], p[0]), s1 = sub(p[2], p[1]), s2 = sub(p[3], p[2]), s3 = sub(p[0], p[3]);
        if (!close(len(s0), len(s1)) || !close(len(s1), len(s2)) || !close(len(s2), len(s3))) squareOk = false;
        if (!perpendicular(s0, s1) || !perpendicular(s1, s2)) squareOk = false;
        if (!ptClose(mid(p[0], p[2]), sq.centre) || !ptClose(mid(p[1], p[3]), sq.centre)) squareOk = false;
      }
    });
  }
  check("odd layers: square bases are parallel to the sides of ABC (permuted)", oddOk);
  check("even layers: square bases are perpendicular to the medians of ABC", evenOk);
  check("every built figure is a square and its centre is the diagonal crossing", squareOk);
}

/* --------------------------------- 8. midline triangles: odd only */

function midlineTriangle(A, B, Cc, layerNo) {
  const g = C.geometry(C.start({ A, B, C: Cc, layers: layerNo }));
  const lines = g.midlines[layerNo - 1].map((m) => [m.from, m.to]);
  const T = [
    lineMeet(lines[1][0], lines[1][1], lines[2][0], lines[2][1]),
    lineMeet(lines[2][0], lines[2][1], lines[0][0], lines[0][1]),
    lineMeet(lines[0][0], lines[0][1], lines[1][0], lines[1][1]),
  ];
  return T;
}
function sortedAngles(P, Q, R) {
  const ang = (P0, V, Q0) => {
    const u = sub(P0, V), v = sub(Q0, V);
    return Math.acos(Math.min(1, Math.max(-1, dot(u, v) / (len(u) * len(v))))) * 180 / Math.PI;
  };
  return [ang(Q, P, R), ang(P, Q, R), ang(P, R, Q)].sort((a, b) => a - b);
}

{
  let oddOk = true;
  for (const tri of [scalene, equilateral, ...grid.slice(0, 12)]) {
    const [A, B, Cc] = tri;
    const abcSides = [sub(B, A), sub(Cc, B), sub(A, Cc)];
    for (const layerNo of [1, 3, 5]) {
      const T = midlineTriangle(A, B, Cc, layerNo);
      if (!T.every(Boolean)) { oddOk = false; continue; }
      const tSides = [sub(T[1], T[0]), sub(T[2], T[1]), sub(T[0], T[2])];
      const ratios = [];
      for (const ts of tSides) {
        let best = null;
        for (const s of abcSides) {
          if (angleDiff(angleModPi(ts), angleModPi(s)) < 1e-9) best = s;
        }
        if (!best) { oddOk = false; break; }
        ratios.push(len(ts) / len(best));
      }
      if (ratios.length === 3 && !(close(ratios[0], ratios[1], 1e-6) && close(ratios[1], ratios[2], 1e-6))) oddOk = false;
    }
  }
  check("odd layers: the midline triangle is homothetic to ABC", oddOk);

  const abcAngles = sortedAngles(scalene[0], scalene[1], scalene[2]);
  const evenT = midlineTriangle(scalene[0], scalene[1], scalene[2], 2);
  const evenAngles = sortedAngles(evenT[0], evenT[1], evenT[2]);
  check("scalene example: ABC angles are about 50, 52, 77 degrees", close(abcAngles[0], 50.4, 0.01));
  check("even layer: the midline triangle is NOT homothetic to ABC (angles about 45, 66, 69)",
    Math.abs(evenAngles[0] - abcAngles[0]) > 2 || Math.abs(evenAngles[1] - abcAngles[1]) > 2);
}

/* ---------------------------------- 9. van Lamoen lines concur */

{
  let ok = true;
  for (const [A, B, Cc] of [scalene, ...grid.slice(0, 12)]) {
    for (let n = 2; n <= 6; n++) {
      const g = C.geometry(C.start({ A, B, C: Cc, layers: n }));
      const segs = g.lSegments;
      if (segs.length !== 3) { ok = false; continue; }
      const meet = lineMeet(segs[0].from, segs[0].to, segs[1].from, segs[1].to);
      if (!meet) { ok = false; continue; }
      const u = sub(segs[2].to, segs[2].from);
      const distOff = Math.abs(cross(u, sub(meet, segs[2].from))) / len(u);
      if (distOff > 1e-6 * Math.max(1, len(u))) ok = false;
    }
  }
  check("the three van Lamoen lines concur for every layer count 2..6 on the sample", ok);
  const g1 = C.geometry(C.start({ layers: 1 }));
  check("with one layer there are no van Lamoen segments", g1.lSegments.length === 0);
}

/* ------------------------- 10. QDiagonals and outer joins */

{
  let ok = true;
  for (const [A, B, Cc] of [scalene, ...grid.slice(0, 8)]) {
    for (let n = 2; n <= 5; n++) {
      const g = C.geometry(C.start({ A, B, C: Cc, layers: n }));
      for (const t of g.trapezoids) {
        const q = t.points;
        const diags = g.qDiagonals.filter((d) => d.layer === t.layer && d.index === t.index);
        if (diags.length !== 2) { ok = false; continue; }
        const sameSea = (p, qq) => ptClose(p, qq);
        const isDiag = (d, a, b) =>
          (sameSea(d.from, a) && sameSea(d.to, b)) || (sameSea(d.from, b) && sameSea(d.to, a));
        if (!((isDiag(diags[0], q[0], q[2]) && isDiag(diags[1], q[1], q[3])) ||
              (isDiag(diags[0], q[1], q[3]) && isDiag(diags[1], q[0], q[2])))) ok = false;
      }
      // outer joins of layer n are the bases of layer n+1
      const gNext = C.geometry(C.start({ A, B, C: Cc, layers: n + 1 }));
      for (let i = 0; i < 3; i++) {
        const o = g.outerSegments[i];
        const base = gNext.layers[n][i].base;
        if (!(ptClose(o.from, base[0]) && ptClose(o.to, base[1]))) ok = false;
      }
    }
  }
  check("each pair of QDiagonals is a pair of diagonals of its trapezoid", ok);
  const g0 = C.geometry(C.start({ layers: 0 }));
  check("with 0 layers the outer join is the triangle ABC itself", g0.outerSegments.length === 3 && g0.layers.length === 0);
}

/* ------------------------------------------ 11. snapshot stays plain */

{
  const s = C.move(C.start({ layers: 3, showMidlines: true }), { type: "vertex", name: "A", point: pt(120, 210) });
  const snap = JSON.parse(JSON.stringify(C.snapshot(s)));
  equal("snapshot survives a JSON round trip", snap, C.snapshot(s));
  check("snapshot carries the position for the record",
    snap.layers === 3 && snap.showMidlines === true && ptClose(snap.A, pt(120, 210)));
}

done("vecten-mesh");
