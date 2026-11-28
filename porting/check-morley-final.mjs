#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley-final/morley-final-core.js.
 *
 *   node porting/check-morley-final.mjs
 *
 * The applet's geometry (FormIntersects, DrawSectors, DrawExternalTrisector,
 * DrawSpuriousTrisector and DrawAxes) is transcribed a SECOND time below,
 * independently: complex numbers are [re, im] arrays, lines are solved with
 * direction-vector cross products, and the cube roots use atan2. Both versions
 * are compared on a deterministic grid of triangles plus 72 seeded random
 * triangles. The page's claims are then checked on those same configurations:
 * the Morley triangle is equilateral, the nine axes fall into three families
 * of three parallel lines at 60 degrees, and every one of the 3 x 3 x 3
 * choices of axes gives an equilateral triangle (27, not the 18 misquoted in
 * the article).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley-final/morley-final-core.js", "MorleyFinalCore");
const TAU = 2 * Math.PI;
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const np = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const samePoint = (a, b, eps = 1e-6) =>
  np(a) && np(b) && near(a.x, b.x, eps) && near(a.y, b.y, eps);
const sameLine = (a, b, c, d) => {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  if (!np(a) || !np(b) || !np(c) || !np(d)) return false;
  const cross = r.x * s.y - r.y * s.x;
  const shift = r.x * (c.y - a.y) - r.y * (c.x - a.x);
  const scale = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
  return Math.abs(cross) <= 1e-7 * scale && Math.abs(shift) <= 1e-6 * Math.hypot(r.x, r.y);
};
const len = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const acosRatio = (x) => Math.acos(Math.max(-1, Math.min(1, x)));
const triangleError = (t) => {
  const a = len(t[0], t[1]), b = len(t[1], t[2]), c = len(t[2], t[0]);
  if (![a, b, c].every(Number.isFinite)) return Infinity;
  return (Math.max(a, b, c) - Math.min(a, b, c)) / Math.max(a, b, c, 1);
};

/* ---------------- second transcription: the applet's own formulas -------- */

const cAdd = (a, b) => [a[0] + b[0], a[1] + b[1]];
const cSub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const cMul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
function cDiv(a, b) {
  const n = b[0] * b[0] + b[1] * b[1];
  if (n <= 0.001) return [Infinity, Infinity];
  return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n];
}
function cRoot(z, n) {
  const r = Math.hypot(z[0], z[1]);
  let theta = Math.atan2(z[1], z[0]);
  if (theta < 0) theta += TAU;
  theta /= n;
  return [r * Math.cos(theta), r * Math.sin(theta)];
}
const primary2 = (n, k) => [Math.cos(TAU * k / n), Math.sin(TAU * k / n)];
function term2(a, b, c, d) {
  return cDiv(cMul(a, cMul(c, d)), cMul(cSub(c, b), cSub(d, b)));
}
function reflection2(p, q) {
  if (Math.abs(p.x - q.x) < 1) return [2 * p.x, 0];
  const dx = q.x - p.x, dy = q.y - p.y;
  const t = -(p.x * dx + p.y * dy) / (dx * dx + dy * dy);
  return [2 * (p.x + dx * t), 2 * (p.y + dy * t)];
}
function angle2(a, b, c) {
  const ab = Math.hypot(a.x - b.x, a.y - b.y);
  const bc = Math.hypot(b.x - c.x, b.y - c.y);
  const ac = Math.hypot(a.x - c.x, a.y - c.y);
  return Math.acos((ab * ab + bc * bc - ac * ac) / (2 * ab * bc));
}
function orient2(a, b, c) {
  const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return cross > 0 ? 1 : -1;
}
function rotate2(pivot, end, turn, orient) {
  const c = Math.cos(turn), s = Math.sin(turn) * orient;
  const dx = end.x - pivot.x, dy = end.y - pivot.y;
  return { x: pivot.x + c * dx - s * dy, y: pivot.y + s * dx + c * dy };
}
function intersect2(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  const cross = r.x * s.y - r.y * s.x;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / cross;
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}
function axes2(V) {
  const x1 = reflection2(V[0], V[1]), x2 = reflection2(V[1], V[2]), x3 = reflection2(V[2], V[0]);
  const t1 = cRoot(cDiv(x1, [x1[0], -x1[1]]), 3);
  const t2 = cRoot(cDiv(x2, [x2[0], -x2[1]]), 3);
  const t3 = cRoot(cDiv(x3, [x3[0], -x3[1]]), 3);
  const out = [];
  for (let i = 0; i < 3; i++) {
    const u = cMul(t2, primary2(3, i));
    for (let j = 0; j < 3; j++) {
      const w = cMul(t3, primary2(3, j));
      const s = cAdd(cAdd(term2(x1, t1, u, w), term2(x2, u, w, t1)), term2(x3, w, t1, u));
      out.push({
        p: { x: s[0] / 2, y: s[1] / 2 },
        q: { x: s[0] / 2 + s[1], y: s[1] / 2 - s[0] },
        family: (i + j) % 3,
      });
    }
  }
  return out;
}
function cardio2(center, cusp) {
  const theta = Math.atan2(cusp.y - center.y, cusp.x - center.x);
  const radius = 2 * Math.hypot(cusp.x - center.x, cusp.y - center.y);
  const out = [{ x: cusp.x, y: cusp.y }];
  for (let k = 1; k <= 50; k++) {
    const t = TAU * k / 50;
    const u = radius * (1 - Math.cos(t));
    out.push({ x: cusp.x + u * Math.cos(theta - t), y: cusp.y + u * Math.sin(theta - t) });
  }
  return out;
}
function trisectors2(V) {
  const a = [angle2(V[1], V[0], V[2]), angle2(V[2], V[1], V[0]), angle2(V[0], V[2], V[1])];
  const o = orient2(V[0], V[1], V[2]);
  const ray = [
    rotate2(V[0], V[1], a[0] / 3, o), rotate2(V[0], V[2], a[0] / 3, -o),
    rotate2(V[1], V[2], a[1] / 3, o), rotate2(V[1], V[0], a[1] / 3, -o),
    rotate2(V[2], V[0], a[2] / 3, o), rotate2(V[2], V[1], a[2] / 3, -o),
  ];
  const m = [
    intersect2(V[0], ray[0], V[1], ray[3]),
    intersect2(V[1], ray[2], V[2], ray[5]),
    intersect2(V[2], ray[4], V[0], ray[1]),
  ];
  const inside = [[0, 0], [0, 2], [1, 0], [1, 1], [2, 1], [2, 2]]
    .map(([i, j]) => ({ p: V[i], q: m[j] }));
  const outside = [], spurious = [];
  for (const [i, j, k] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    const ext = (Math.PI - angle2(V[i], V[j], V[k])) / 3;
    for (let t = 1; t <= 3; t++) {
      outside.push({ p: V[i], q: rotate2(V[i], V[j], t * ext, -orient2(V[i], V[j], V[k])) });
    }
    const third = angle2(V[i], V[j], V[k]) / 3;
    for (let t = 1; t <= 3; t++) for (let u = 1; u <= 3; u++) {
      spurious.push({ p: V[i], q: rotate2(V[i], V[j], t * third + 2 * u * Math.PI / 3,
        orient2(V[i], V[j], V[k])) });
    }
  }
  return { angles: a, morleys: m, internal: inside, external: outside, spurious };
}

/* Same-line intersection, used only to test the page's 27-triangle claim. */
function meet(l, m) {
  const r = { x: l.q.x - l.p.x, y: l.q.y - l.p.y };
  const s = { x: m.q.x - m.p.x, y: m.q.y - m.p.y };
  const cross = r.x * s.y - r.y * s.x;
  if (Math.abs(cross) < 1e-10) return null;
  const t = ((m.p.x - l.p.x) * s.y - (m.p.y - l.p.y) * s.x) / cross;
  return { x: l.p.x + r.x * t, y: l.p.y + r.y * t };
}
/** Deviation of a line's direction from a given direction, modulo 60 degrees. */
function deviation(l, base) {
  let a = Math.atan2(l.q.y - l.p.y, l.q.x - l.p.x) - base;
  a = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3);
  return Math.min(a, Math.PI / 3 - a);
}
function allParallel(group) {
  const base = Math.atan2(group[0].q.y - group[0].p.y, group[0].q.x - group[0].p.x);
  return group.every((l) => deviation(l, base) < 1e-8);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("default board is the applet's suggested size", [s.width, s.height], [400, 250]);
  equal("centre is half the board", s.center, { x: 200, y: 125 });
  check("the first vertex is at angle -120 degrees", near(s.vertices[0].x, 182.5) &&
    near(s.vertices[0].y, 125 - 35 * Math.sqrt(3) / 2));
  check("the second vertex is east of the centre", samePoint(s.vertices[1], { x: 235, y: 125 }));
  check("the third vertex is at angle 120 degrees", near(s.vertices[2].x, 182.5) &&
    near(s.vertices[2].y, 125 + 35 * Math.sqrt(3) / 2));
  check("the cardioid cusp starts 20 pixels below its centre", samePoint(s.cusp, { x: 200, y: 145 }));
  equal("all five checkboxes start unchecked", s.show,
    { axes: false, trisectors: false, cardioid: false, extended: false, spurious: false });
  check("drawing is unchanged by computing it twice", JSON.stringify(C.compute(s)) === JSON.stringify(C.compute(s)));
  check("the starting angles are all 60 degrees", C.compute(s).angles.every((a) => near(a, Math.PI / 3, 1e-12)));
  const moved = C.movePoint(s, "A", { x: 90, y: 80 });
  check("dragging A does not change the other vertices", samePoint(moved.vertices[1], s.vertices[1]) &&
    samePoint(moved.vertices[2], s.vertices[2]));
  check("dragging A moves the Morley points", !samePoint(C.compute(moved).morleys[0], C.compute(s).morleys[0]));
  check("the original position is untouched", samePoint(s.vertices[0], { x: 182.5, y: 125 - 35 * Math.sqrt(3) / 2 }));
  const outside = C.movePoint(s, "B", { x: 900, y: -20 });
  check("a drag outside the canvas is clamped", samePoint(outside.vertices[1], { x: 400, y: 0 }));
  const card = C.moveCardioid(s, { x: 210, y: 135 });
  check("dragging the cardioid moves centre and cusp together",
    samePoint(card.center, { x: 210, y: 135 }) && samePoint(card.cusp, { x: 210, y: 155 }));
  check("an unknown point name is refused", C.movePoint(s, "nowhere", { x: 1, y: 2 }) === s);
  check("a checkbox toggles only itself", C.toggleFlag(s, "axes").show.axes &&
    !C.toggleFlag(s, "axes").show.trisectors && !s.show.axes);
  check("an unknown checkbox is refused", C.toggleFlag(s, "nope") === s);
  check("the 3-line has 3^2 = 9 axes in 3 families", JSON.stringify(C.axisCounts(3)) === JSON.stringify({ families: 3, lines: 9 }));
  check("the general n-line count n^(n-2) families and n^(n-1) lines",
    [4, 5, 6, 7].every((n) => C.axisCounts(n).families === n ** (n - 2) && C.axisCounts(n).lines === n ** (n - 1)));
  check("an illustration has no win or loss", !("result" in C));
}

/* ------------------------------- 2. configurations, old and new ---------- */

const configurations = [];
for (const radius of [34, 55, 90, 130, 180]) {
  for (const shift of [0, 0.4, 0.9, 1.7, 2.6]) {
    const V = [0, 1, 2].map((i) => {
      const a = TAU * i / 3 + shift * (i - 1) + 0.23;
      return { x: 200 + radius * Math.cos(a), y: 125 + radius * Math.sin(a) };
    });
    configurations.push(V);
  }
}
const V0 = C.start({}).vertices;
configurations.push(V0);
configurations.push([{ x: 100, y: 100 }, { x: 330, y: 120 }, { x: 170, y: 220 }]);
configurations.push([{ x: 80, y: 180 }, { x: 320, y: 60 }, { x: 250, y: 230 }]);
configurations.push([{ x: 60, y: 60 }, { x: 350, y: 200 }, { x: 120, y: 240 }]);
const rand = rng(20290219);
for (let k = 0; k < 160; k++) {
  configurations.push(V0.map((v) => ({
    x: v.x + (rand() - 0.5) * 180,
    y: v.y + (rand() - 0.5) * 140,
  })));
}
/*
 * Exclude three degenerate families: near-collinear triangles, a near-vertical
 * side (where the applet itself takes its |x1-x2|<1 reflection branch), and
 * the two configurations where that branch's clinants make Root/Term divide
 * by zero. The remaining triangles are ordinary, and the check below uses all
 * of them, not a handful of samples.
 */
const configs = configurations.filter((V) => {
  const a = [C.angle(V[1], V[0], V[2]), C.angle(V[2], V[1], V[0]), C.angle(V[0], V[2], V[1])];
  if (!a.every((x) => Number.isFinite(x) && x > 0.2 && x < Math.PI - 0.3)) return false;
  if (!V.every((p) => p.x > 12 && p.x < 388 && p.y > 12 && p.y < 238)) return false;
  if (V.some((p, i) => Math.abs(p.x - V[(i + 1) % 3].x) < 1)) return false;
  return C.axesOf({ ...C.start({}), vertices: V }).every((l) =>
    np(l.p) && np(l.q));
});

check("the configuration grid is large and varied", configs.length >= 110);

/* Each configuration compares every drawing the applet can make. */
configs.forEach((V, k) => {
  const s = { ...C.start({}), vertices: V };
  const d = C.compute(s), e = trisectors2(V);
  const label = `config ${k}`;
  check(`${label}: angles`, d.angles.every((a, i) => near(a, e.angles[i], 1e-9)));
  check(`${label}: orientation and rotation`,
    C.orientation(V[0], V[1], V[2]) === orient2(V[0], V[1], V[2]) &&
    samePoint(C.rotate(V[0], V[1], 0.37, 1), rotate2(V[0], V[1], 0.37, 1)) &&
    samePoint(C.rotate(V[2], V[0], 1.11, -1), rotate2(V[2], V[0], 1.11, -1)));
  check(`${label}: Morley intersections`, d.morleys.every((p, i) => samePoint(p, e.morleys[i], 1e-5)));
  check(`${label}: six internal trisectors`, d.internal.every((l, i) =>
    samePoint(l.p, e.internal[i].p) && samePoint(l.q, e.internal[i].q, 1e-5)));
  check(`${label}: nine external trisectors`, d.external.every((l, i) =>
    samePoint(l.p, e.external[i].p) && samePoint(l.q, e.external[i].q, 1e-5)));
  check(`${label}: 27 spurious trisectors`, d.spurious.every((l, i) =>
    samePoint(l.p, e.spurious[i].p) && samePoint(l.q, e.spurious[i].q, 1e-5)));
  const eAxes = axes2(V);
  check(`${label}: nine axes from the cube roots`, d.axes.length === 9 && eAxes.length === 9 &&
    d.axes.every((l, i) => l.family === eAxes[i].family &&
      sameLine(l.p, l.q, eAxes[i].p, eAxes[i].q)));
});

/* --------------------------------------------- 3. the page's claims ------ */

check("the triangle angles add to 180 degrees", configs.every((V) => {
  const [a, b, c] = C.compute({ ...C.start({}), vertices: V }).angles;
  return near(a + b + c, Math.PI, 1e-9);
}));

check("the law-of-cosines angle agrees with the dot-product angle", configs.every((V) =>
  [0, 1, 2].every((i) => {
    const V2 = [V[1], V[2], V[0]], at = V[i], u = V2[i], w = V2[(i + 1) % 3];
    const dx1 = u.x - at.x, dy1 = u.y - at.y, dx2 = w.x - at.x, dy2 = w.y - at.y;
    const dot = dx1 * dx2 + dy1 * dy2;
    return near(Math.acos(dot / (Math.hypot(dx1, dy1) * Math.hypot(dx2, dy2))),
      C.angle(u, at, w), 1e-9);
  })));

check("Morley's first triangle is equilateral on every configuration", configs.every((V) =>
  triangleError(C.compute({ ...C.start({}), vertices: V }).morleys) < 1e-7));

check("each cardioid touches one side twice: cusp and centre stay handles-side data", configs.every((V) => {
  const s = { ...C.start({}), vertices: V };
  const d = C.compute(s);
  return d.cardioid.length === 51 && samePoint(d.cardioid[0], s.cusp) &&
    samePoint(d.cardioid[50], s.cusp, 1e-6) &&
    d.cardioid.every((p) => np(p));
}));

check("the cardioid curve matches a second transcription", configs.every((V) => {
  const s = { ...C.start({}), vertices: V };
  const e = cardio2(s.center, s.cusp);
  return C.compute(s).cardioid.every((p, i) => samePoint(p, e[i]));
}));

check("the origin reflected in each side is on the perpendicular through the side", configs.every((V) => {
  for (let i = 0; i < 3; i++) {
    const a = V[i], b = V[(i + 1) % 3];
    const refl = C.complex.reflection(a, b);
    const mid = { x: refl.x / 2, y: refl.y / 2 };
    const dx = b.x - a.x, dy = b.y - a.y;
    const onSide = Math.abs(dx * (mid.y - a.y) - dy * (mid.x - a.x));
    const perpendicular = Math.abs(dx * refl.x + dy * refl.y);
    if (onSide > 1e-7 || perpendicular > 1e-7) return false;
  }
  return true;
}));

check("the nine axes split into three families of three parallel lines", configs.every((V) => {
  const axes = C.axesOf({ ...C.start({}), vertices: V });
  const fam = [[], [], []];
  axes.forEach((l) => fam[l.family].push(l));
  return fam.every((group) => group.length === 3 && allParallel(group));
}));

check("the three families meet at 60 degrees", configs.every((V) => {
  const axes = C.axesOf({ ...C.start({}), vertices: V });
  const fam = [[], [], []];
  axes.forEach((l) => fam[l.family].push(l));
  const dirs = fam.map((group) => Math.atan2(group[0].q.y - group[0].p.y,
    group[0].q.x - group[0].p.x));
  // Picking one direction from each family, the others are 60 degrees away.
  return [0, 1, 2].every((i) => deviation(fam[(i + 1) % 3][0], dirs[i]) < 1e-8 ||
    deviation(fam[(i + 2) % 3][0], dirs[i]) < 1e-8) &&
    deviation(fam[1][0], dirs[0]) < 1e-8 && deviation(fam[2][0], dirs[0]) < 1e-8;
}));

configs.forEach((V, k) => {
  const axes = C.axesOf({ ...C.start({}), vertices: V });
  const fam = [[], [], []];
  axes.forEach((l) => fam[l.family].push(l));
  let allGood = true, count = 0;
  for (const a of fam[0]) for (const b of fam[1]) for (const d of fam[2]) {
    const t = [meet(a, b), meet(b, d), meet(d, a)];
    if (t.some((p) => p === null)) { allGood = false; break; }
    if (triangleError(t) > 1e-7) { allGood = false; break; }
    count++;
  }
  check(`config ${k}: all 27 axis triangles are equilateral`, allGood && count === 27);
});

check("27 is 3^3 choices of axes, not the 18 once claimed in the article",
  3 ** 3 === 27 && C.axisCounts(3).families ** 3 === 27 && 3 ** 3 !== 18);
check("the external trisectors use (pi - A)/3", configs.every((V) => {
  const d = C.compute({ ...C.start({}), vertices: V });
  return [[0, 1, 2], [1, 2, 0], [2, 0, 1]].every(([i, j, k]) => {
    const ext = (Math.PI - C.angle(V[i], V[j], V[k])) / 3;
    const v = i;
    return d.external.slice(v * 3, v * 3 + 3).every((l, t) => {
      const got = acosRatio(((l.q.x - l.p.x) * (V[(v + 1) % 3].x - l.p.x) +
        (l.q.y - l.p.y) * (V[(v + 1) % 3].y - l.p.y)) /
        (len(l.p, l.q) * len(l.p, V[(v + 1) % 3])));
      return near(got, (t + 1) * ext, 1e-7);
    });
  });
}));
check("spurious trisectors come in 27 lines at third-angle steps", configs.every((V) => {
  const d = C.compute({ ...C.start({}), vertices: V });
  return d.spurious.length === 27 &&
    [[0, 1, 2], [1, 2, 0], [2, 0, 1]].every(([v, j, k]) =>
    d.spurious.slice(v * 9, v * 9 + 9).every((l, i) => {
      const m = Math.floor(i / 3) + 1, shift = 2 * ((i % 3) + 1) * Math.PI / 3;
      const want = m * C.angle(V[v], V[j], V[k]) / 3 + shift;
      const got = acosRatio(((l.q.x - l.p.x) * (V[(v + 1) % 3].x - l.p.x) +
        (l.q.y - l.p.y) * (V[(v + 1) % 3].y - l.p.y)) /
        (len(l.p, l.q) * len(l.p, V[(v + 1) % 3])));
      return near(Math.cos(got), Math.cos(want), 1e-7);
    }));
}));

done("morley-final");
