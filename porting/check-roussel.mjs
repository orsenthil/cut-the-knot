#!/usr/bin/env node
"use strict";

/*
 * Logic test for roussel/roussel-core.js.
 *
 *   node porting/check-roussel.mjs
 *
 * The core is compared with two other constructions of the same picture:
 *
 *  1. the applet's bytecode written out again, register by register
 *     (FormIntersects, DrawMorleys, DrawCircumcircle and the GeoSDoub methods
 *     they call);
 *  2. a construction that never rotates a line: the six points are placed on
 *     the circle by cutting each arc into three equal parts, and Morley's
 *     points are found from the lines through them.
 *
 * Then every claim on the cut-the-knot page, and every further statement in
 * the page's maths section, is checked on a grid of triangles and on random
 * ones; and the moves (dragging a corner, sliding the triangle, the names box).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("roussel/roussel-core.js", "RousselCore");

const PI = Math.PI;
const TAU = 2 * PI;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (u, w) => u.x * w.y - u.y * w.x;
const dot = (u, w) => u.x * w.x + u.y * w.y;
const angleAt = (o, p, q) => Math.abs(Math.atan2(cross(sub(p, o), sub(q, o)), dot(sub(p, o), sub(q, o))));
const sine = (a, b, c, e) => Math.abs(cross(sub(b, a), sub(e, c))) / d(a, b) / d(c, e);
const meet = (a, b, c, e) => {
  const u = sub(b, a), w = sub(e, c);
  const t = cross(sub(c, a), w) / cross(u, w);
  return { x: a.x + t * u.x, y: a.y + t * u.y, t, s: cross(sub(c, a), u) / cross(u, w) };
};

/* -------------------------------------------- 1. the bytecode, once again */

function bytecode(V) {
  const SqDist = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const Dist = (a, b) => Math.sqrt(SqDist(a, b));
  const ComputeAngle = (p0, p1, p2) => {
    const L3 = SqDist(p0, p1) + SqDist(p0, p2) - SqDist(p1, p2);
    const L5 = L3 / 2.0 / Dist(p0, p1) / Dist(p0, p2);
    return Math.acos(L5);
  };
  const FindOrientation = (p0, p1, p2) =>
    (p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + (p0.x * p1.y - p1.x * p0.y) > 0.0 ? 1 : -1);
  const Rotate = (p0, p1, L2, L4) => {
    const L5 = Math.cos(L2), L7 = Math.sin(L2);
    const L9 = p0.x + L5 * (p1.x - p0.x) - L4 * L7 * (p1.y - p0.y);
    const L11 = p0.y + L4 * L7 * (p1.x - p0.x) + L5 * (p1.y - p0.y);
    return { x: L9, y: L11 };
  };
  const Intersect = (p0, p1, p2, p3) => {
    const L4 = p0.y - p1.y, L6 = p1.x - p0.x, L8 = p0.x * p1.y - p0.y * p1.x;
    const L10 = p2.y - p3.y, L12 = p3.x - p2.x, L14 = p2.x * p3.y - p2.y * p3.x;
    const L16 = L6 * L14 - L12 * L8, L18 = L8 * L10 - L14 * L4, L20 = L4 * L12 - L10 * L6;
    if (Math.abs(L20) < 1.0) return { x: NaN, y: NaN };
    return { x: L16 / L20, y: L18 / L20 };
  };
  const NearestPoint = (p0, p1, p2) => {
    const L3 = p2.x - p1.x, L5 = p2.y - p1.y;
    if (SqDist(p1, p0) < 0.1) return p0;
    const L7 = L3 * (p0.x - p1.x) + L5 * (p0.y - p1.y);
    const L9 = L7 / (L3 * L3 + L5 * L5);
    return { x: p1.x + L3 * L9, y: p1.y + L5 * L9 };
  };
  const FindCircumcenter = (p0, p1, p2) => {
    const L3 = { x: (p0.x + p1.x) / 2.0, y: (p0.y + p1.y) / 2.0 };
    const L4 = { x: (p1.x + p2.x) / 2.0, y: (p1.y + p2.y) / 2.0 };
    const L5 = { x: L3.x + p1.y - p0.y, y: L3.y - (p1.x - p0.x) };
    const L6 = { x: L4.x + p2.y - p1.y, y: L4.y - (p2.x - p1.x) };
    return Intersect(L3, L5, L4, L6);
  };

  // FormIntersects
  const L1 = ComputeAngle(V[0], V[1], V[2]);
  const L3 = ComputeAngle(V[1], V[2], V[0]);
  const L5 = ComputeAngle(V[2], V[0], V[1]);
  const L7 = 0.3333333333333333;
  const L9 = L1 * L7, L11 = L3 * L7, L13 = L5 * L7;
  const L15 = new Array(6);
  const L16 = FindOrientation(V[0], V[1], V[2]);
  L15[0] = Rotate(V[0], V[1], L9, L16);
  L15[1] = Rotate(V[0], V[2], L9, -L16);
  L15[2] = Rotate(V[1], V[2], L11, L16);
  L15[3] = Rotate(V[1], V[0], L11, -L16);
  L15[4] = Rotate(V[2], V[0], L13, L16);
  L15[5] = Rotate(V[2], V[1], L13, -L16);
  const Morleys = [
    Intersect(V[1], L15[2], V[2], L15[5]),
    Intersect(V[2], L15[4], V[0], L15[1]),
    Intersect(V[0], L15[0], V[1], L15[3]),
  ];
  // DrawCircumcircle
  const O = FindCircumcenter(V[0], V[1], V[2]);
  const radius = (Dist(O, V[0]) + Dist(O, V[1]) + Dist(O, V[2])) / 3.0;
  // DrawMorleys, with its labels
  const Names = ["A", "B", "C"];
  const Edges = [[], [], []];
  const labels = {};
  for (let i = 0; i < 3; i++) {
    const P4 = V[(i + 2) % 3], P5 = V[(i + 1) % 3];
    const P7 = NearestPoint(O, Morleys[i], P4);
    const P8 = NearestPoint(O, Morleys[i], P5);
    Edges[i][0] = { x: 2.0 * P7.x - P4.x, y: 2.0 * P7.y - P4.y };
    Edges[i][1] = { x: 2.0 * P8.x - P5.x, y: 2.0 * P8.y - P5.y };
    labels[Names[(i + 2) % 3] + "2"] = Edges[i][0];
    labels[Names[(i + 1) % 3] + "1"] = Edges[i][1];
    labels[Names[i] + "'"] = Morleys[i];
  }
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    labels[Names[(i + 2) % 3] + "0"] = Intersect(Edges[i][0], Edges[i][1], Edges[j][0], Edges[j][1]);
  }
  return { angles: [L1, L3, L5], O, radius, labels };
}

/* ----------------------------------- 2. arcs cut in three, no rotations */

function byArcs(V) {
  const [A, B, Cc] = V;
  const D = 2 * (A.x * (B.y - Cc.y) + B.x * (Cc.y - A.y) + Cc.x * (A.y - B.y));
  const q = (p) => p.x * p.x + p.y * p.y;
  const O = {
    x: (q(A) * (B.y - Cc.y) + q(B) * (Cc.y - A.y) + q(Cc) * (A.y - B.y)) / D,
    y: (q(A) * (Cc.x - B.x) + q(B) * (A.x - Cc.x) + q(Cc) * (B.x - A.x)) / D,
  };
  const R = d(O, A);
  const th = V.map((p) => Math.atan2(p.y - O.y, p.x - O.x));
  const mod = (t) => ((t % TAU) + TAU) % TAU;
  // The arc from corner i to corner j that avoids the third corner k.
  const arc = (i, j, k) => {
    const to = mod(th[j] - th[i]);
    return mod(th[k] - th[i]) < to ? to - TAU : to;
  };
  const on = (i, sweep, f) => ({ x: O.x + R * Math.cos(th[i] + sweep * f), y: O.y + R * Math.sin(th[i] + sweep * f) });
  const ab = arc(0, 1, 2), bc = arc(1, 2, 0), ca = arc(2, 0, 1);
  const l = {
    C1: on(0, ab, 1 / 3), C2: on(0, ab, 2 / 3),
    A1: on(1, bc, 1 / 3), A2: on(1, bc, 2 / 3),
    B1: on(2, ca, 1 / 3), B2: on(2, ca, 2 / 3),
  };
  l["A'"] = meet(B, l.B1, Cc, l.C2);
  l["B'"] = meet(Cc, l.C1, A, l.A2);
  l["C'"] = meet(A, l.A1, B, l.B2);
  l.A0 = meet(l.C1, l.A2, l.A1, l.B2);
  l.B0 = meet(l.A1, l.B2, l.B1, l.C2);
  l.C0 = meet(l.B1, l.C2, l.C1, l.A2);
  return { O, radius: R, labels: l, arcs: { ab, bc, ca }, th };
}

const NAMES = ["A'", "B'", "C'", "A1", "A2", "B1", "B2", "C1", "C2", "A0", "B0", "C0"];

/* ------------------------------------------------------------- triangles */

const pack = (A, B, Cc) => ({ A, B, C: Cc, names: false });
const smallest = (A, B, Cc) => Math.min(angleAt(A, B, Cc), angleAt(B, Cc, A), angleAt(Cc, A, B));
const samples = [];
const take = (A, B, Cc) => {
  if (Math.min(d(A, B), d(B, Cc), d(Cc, A)) < 20) return;
  if (!(smallest(A, B, Cc) > 3 * PI / 180)) return;
  samples.push(pack(A, B, Cc));
};
const spots = [];
for (const x of [10, 130, 250, 370, 490, 590]) {
  for (const y of [10, 110, 220, 330, 430]) spots.push({ x, y });
}
for (let i = 0; i < spots.length; i++) {
  for (let j = i + 1; j < spots.length; j++) {
    for (let k = j + 1; k < spots.length; k++) {
      // alternate the orientation so both turns are covered
      if ((i + j + k) % 2) take(spots[i], spots[j], spots[k]);
      else take(spots[i], spots[k], spots[j]);
    }
  }
}
const gridCount = samples.length;
const rand = rng(19980912);
while (samples.length < gridCount + 4000) {
  const p = () => ({ x: 4 + rand() * 592, y: 4 + rand() * 432 });
  take(p(), p(), p());
}
samples.push(C.start());

/* ------------------------------------------------------- the start */

{
  const s = C.start();
  equal("the board and the names box at the start", [C.WIDTH, C.HEIGHT, s.names], [600, 440, false]);
  const r = 146, h = Math.sqrt(3) / 2;
  check("ResetAngles: radius min(600/3, 440/3) = 146 about (300, 220), A, B, C at -120, 0, 120 degrees",
    d(s.A, { x: 300 - r / 2, y: 220 - r * h }) < 1e-9 && d(s.B, { x: 446, y: 220 }) < 1e-9 &&
    d(s.C, { x: 300 - r / 2, y: 220 + r * h }) < 1e-9);
}

/* ------------------------------------------- both second constructions */

const stats = {
  bytes: 0, arcs: 0, third: 0, onCircle: 0, onLine: 0, morley: 0, morleyFormula: 0, outer: 0,
  outerFormula: 0, parallel: 0, homothety: 0, baec: 0, bpc: 0, inscribed: 0, central: 0,
  crossing: true, inside: true, orientations: new Set(), nulls: 0,
};
const worst = (key, value) => { if (!(value <= stats[key])) stats[key] = value; };

for (const s of samples) {
  const V = [s.A, s.B, s.C];
  const g = C.derive(s);
  if (!g) { stats.nulls++; continue; }
  const [A, B, Cc] = V;
  const l = g.points;
  const ref = bytecode(V);
  const alt = byArcs(V);
  stats.orientations.add(Math.sign(cross(sub(B, A), sub(Cc, A))));
  const scale = g.radius;
  for (const n of NAMES) {
    worst("bytes", d(l[n], ref.labels[n]) / scale);
    worst("arcs", d(l[n], alt.labels[n]) / scale);
  }
  worst("bytes", d(g.center, ref.O) / scale);
  worst("bytes", Math.abs(g.radius - ref.radius) / scale);
  g.angles.forEach((a, i) => worst("bytes", Math.abs(a - ref.angles[i])));

  const ang = [angleAt(A, B, Cc), angleAt(B, Cc, A), angleAt(Cc, A, B)];
  const [a, b, c] = ang;

  // The trisectors really trisect, and carry the page's names.
  worst("third", Math.abs(angleAt(A, B, l.A1) - a / 3));
  worst("third", Math.abs(angleAt(A, l.A1, l.A2) - a / 3));
  worst("third", Math.abs(angleAt(A, l.A2, Cc) - a / 3));
  worst("third", Math.abs(angleAt(B, Cc, l.B1) - b / 3));
  worst("third", Math.abs(angleAt(B, l.B1, l.B2) - b / 3));
  worst("third", Math.abs(angleAt(B, l.B2, A) - b / 3));
  worst("third", Math.abs(angleAt(Cc, A, l.C1) - c / 3));
  worst("third", Math.abs(angleAt(Cc, l.C1, l.C2) - c / 3));
  worst("third", Math.abs(angleAt(Cc, l.C2, B) - c / 3));
  for (const n of ["A1", "A2", "B1", "B2", "C1", "C2"]) {
    worst("onCircle", Math.abs(d(l[n], g.center) / g.radius - 1));
  }
  // AC' cuts the circle at A1, AB' at A2, and so on.
  for (const [vertex, through, end] of [[A, "C'", "A1"], [A, "B'", "A2"], [B, "A'", "B1"],
    [B, "C'", "B2"], [Cc, "B'", "C1"], [Cc, "A'", "C2"]]) {
    worst("onLine", sine(vertex, l[through], vertex, l[end]));
    if (!(dot(sub(l[through], vertex), sub(l[end], vertex)) > 0 && d(l[end], vertex) > d(l[through], vertex))) {
      stats.crossing = false;
    }
  }

  const m = C.sides([l["A'"], l["B'"], l["C'"]]);
  const o = C.sides([l.A0, l.B0, l.C0]);
  worst("morley", (Math.max(...m) - Math.min(...m)) / scale);
  worst("outer", (Math.max(...o) - Math.min(...o)) / scale);
  worst("morleyFormula", Math.abs(m[0] - 8 * g.radius * Math.sin(a / 3) * Math.sin(b / 3) * Math.sin(c / 3)) / scale);
  const sum = ang.reduce((t, x) => t + Math.cos((2 * PI - 2 * x) / 3), 0);
  worst("outerFormula", Math.abs(o[0] - 2 / Math.sqrt(3) * g.radius * sum) / scale);

  // Chords parallel to Morley's sides.
  worst("parallel", sine(l.C1, l.A2, l["A'"], l["C'"]));
  worst("parallel", sine(l.A1, l.B2, l["A'"], l["B'"]));
  worst("parallel", sine(l.B1, l.C2, l["B'"], l["C'"]));
  // A0B0C0 is A'B'C' enlarged, the same way round (A0 with A', and so on).
  const k = o[0] / m[0];
  for (const [p, q] of [["A", "B"], ["B", "C"], ["C", "A"]]) {
    const big = sub(l[q + "0"], l[p + "0"]), little = sub(l[q + "'"], l[p + "'"]);
    worst("homothety", Math.hypot(big.x - k * little.x, big.y - k * little.y) / scale);
  }

  // The proof's angles, in all three rotations of the letters.
  const turns = [
    [B, "A'", "C'", c, "B1", "C1", "A2", a, b],
    [Cc, "B'", "A'", a, "C1", "A1", "B2", b, c],
    [A, "C'", "B'", b, "A1", "B1", "C2", c, a],
  ];
  for (const [vertex, near, far, third, v1, w1, u2, x, y] of turns) {
    worst("baec", Math.abs(angleAt(l[near], vertex, l[far]) - (third / 3 + PI / 3)));
    const P = meet(vertex, l[v1], l[w1], l[u2]);
    if (!(P.t > 0 && P.t < 1 && P.s > 0 && P.s < 1)) stats.crossing = false;
    worst("bpc", Math.abs(angleAt(P, vertex, l[w1]) - (third / 3 + PI / 3)));
    // Inscribed angles on arcs BW1 and U2V1 (seen from the third corners).
    const arcOne = angleAt(l[u2], vertex, l[w1]);
    const arcTwo = angleAt(l[w1], l[u2], l[v1]);
    worst("inscribed", Math.abs(arcOne - 2 * third / 3));
    worst("inscribed", Math.abs(arcTwo - (x + y) / 3));
    const cen1 = angleAt(g.center, vertex, l[w1]);
    const cen2 = angleAt(g.center, l[u2], l[v1]);
    const folded = (t) => Math.min(t, TAU - t);
    worst("central", Math.abs(cen1 - folded(4 * third / 3)));
    worst("central", Math.abs(cen2 - folded(2 * (x + y) / 3)));
  }

  // A0, B0, C0 lie on their chords, inside the circle.
  for (const [p, q, r, t] of [["B1", "C2", "C1", "A2"], ["C1", "A2", "A1", "B2"], ["A1", "B2", "B1", "C2"]]) {
    const X = meet(l[p], l[q], l[r], l[t]);
    if (!(X.t > 0 && X.t < 1 && X.s > 0 && X.s < 1 && d(X, g.center) < g.radius)) stats.inside = false;
  }
}

const n = samples.length;
check(`all ${n} triangles (${gridCount} from a grid, both ways round) can be drawn`,
  stats.nulls === 0 && gridCount > 3000 && stats.orientations.size === 2, `${stats.nulls} refused, grid ${gridCount}`);
check("the core agrees with the bytecode transcription at every named point", stats.bytes < 1e-9, `${stats.bytes}`);
// The applet's projection shortcut moves a chord by under a pixel; no sample is that close.
check("the core agrees with the construction that cuts the arcs in three", stats.arcs < 1e-7, `${stats.arcs}`);
check("the six lines trisect the three angles, in the order the names say", stats.third < 1e-7, `${stats.third}`);
check("A1, A2, B1, B2, C1, C2 are on the circumcircle", stats.onCircle < 1e-8, `${stats.onCircle}`);
check("page: AC' cuts the circle at A1, AB' at A2, and so on, beyond the Morley point",
  stats.onLine < 1e-7 && stats.crossing, `${stats.onLine}`);
check("Morley's triangle A'B'C' is equilateral", stats.morley < 1e-8, `${stats.morley}`);
check("Morley's side is 8R sin(A/3) sin(B/3) sin(C/3)", stats.morleyFormula < 1e-8, `${stats.morleyFormula}`);
check("page: the chords A1B2, B1C2, C1A2 form an equilateral triangle", stats.outer < 1e-7, `${stats.outer}`);
check("maths section: its side is (2R/sqrt 3) times the sum of cos((360 - 2X)/3)",
  stats.outerFormula < 1e-7, `${stats.outerFormula}`);
check("page: each chord is parallel to a side of Morley's triangle", stats.parallel < 1e-7, `${stats.parallel}`);
check("maths section: A0B0C0 is A'B'C' enlarged without turning, A0 matching A'", stats.homothety < 1e-6, `${stats.homothety}`);
check("page: angle BA'C' = C/3 + 60 (and the same with the letters moved round)", stats.baec < 1e-7, `${stats.baec}`);
check("page: BB1 and C1A2 cross at P, with angle BPC1 = C/3 + 60", stats.bpc < 1e-7 && stats.crossing, `${stats.bpc}`);
check("page: the angles standing on arcs BC1 and A2B1 are 2C/3 and (A+B)/3", stats.inscribed < 1e-7, `${stats.inscribed}`);
check("maths section: as central angles those arcs are 4C/3 and 2(A+B)/3, twice the page's figures",
  stats.central < 1e-6, `${stats.central}`);
check("A0, B0 and C0 are crossings of the chords themselves, inside the circle", stats.inside);

/* ---------------------------------------- the sizes the maths section gives */

{
  const g = C.derive(C.start());
  const m = C.sides(g.morleys)[0], o = C.sides(g.outer)[0];
  check("for an equilateral triangle the big triangle is 2 cos 20 degrees = 1.879... times Morley's",
    Math.abs(o / m - 2 * Math.cos(PI / 9)) < 1e-9 && (o / m).toFixed(2) === "1.88", `${o / m}`);
  let low = Infinity;
  for (const s of samples) {
    const h = C.derive(s);
    low = Math.min(low, C.sides(h.outer)[0] / C.sides(h.morleys)[0]);
  }
  check("no sampled triangle gives a smaller enlargement than the equilateral one",
    low > 2 * Math.cos(PI / 9) - 1e-9, `${low}`);
}

/* ------------------------------------- the applet's projection shortcut */

{
  // At angles 72, 54, 54 the point A' is the circumcentre itself.
  const at = (deg) => ({ x: 300 + 150 * Math.cos(deg * PI / 180), y: 220 + 150 * Math.sin(deg * PI / 180) });
  const exact = pack(at(-90), at(18), at(162));
  const g = C.derive(exact);
  check("angles 72, 54, 54 put A' on the circumcentre", d(g.points["A'"], g.center) < 1e-9);
  const sideSpread = (h) => { const o = C.sides(h.outer); return Math.max(...o) - Math.min(...o); };
  check("there the shortcut gives the right chords", sideSpread(g) < 1e-8 &&
    d(g.points.C2, byArcs([exact.A, exact.B, exact.C]).labels.C2) < 1e-8);
  let biggest = 0, used = 0;
  for (let i = -300; i <= 300; i++) {
    const s = { ...exact, A: { x: exact.A.x, y: exact.A.y + i / 100 } };
    const h = C.derive(s);
    if (d(h.points["A'"], h.center) ** 2 < 0.1) used++;
    const alt = byArcs([s.A, s.B, s.C]);
    for (const name of NAMES) biggest = Math.max(biggest, d(h.points[name], alt.labels[name]));
    for (const name of NAMES) biggest = Math.max(biggest, d(h.points[name], bytecode([s.A, s.B, s.C]).labels[name]));
  }
  check("near there the shortcut is used, and moves no point by as much as one board unit",
    used > 0 && biggest < 1, `used ${used}, biggest ${biggest}`);
}

/* ----------------------------------------------------------- thin shapes */

{
  const line = pack({ x: 100, y: 100 }, { x: 200, y: 200 }, { x: 300, y: 300 });
  check("three corners in a line give no picture", C.derive(line) === null);
  check("two corners together give no picture",
    C.derive(pack({ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 300, y: 200 })) === null);
  let agree = true, refused = 0, drawn = 0;
  for (let i = -400; i <= 400; i++) {
    const s = pack({ x: 100, y: 200 }, { x: 500, y: 200 }, { x: 300, y: 200 + i / 20000 });
    const V = [s.A, s.B, s.C];
    const g = C.derive(s);
    const ref = bytecode(V);
    const ok = [ref.O, ...NAMES.map((k) => ref.labels[k])].every((p) => Number.isFinite(p.x + p.y));
    if (!!g !== ok) agree = false;
    if (g) drawn++; else refused++;
  }
  check("on nearly flat triangles the core draws exactly when the bytecode finds every point",
    agree && refused > 0, `drawn ${drawn}, refused ${refused}`);
}

/* ----------------------------------------------------------------- moves */

{
  const s = C.start();
  const before = JSON.stringify(s);
  const moved = C.withPoint(s, "B", { x: 300, y: 100 });
  check("a corner goes where it is dragged, and only that corner",
    d(moved.B, { x: 300, y: 100 }) === 0 && d(moved.A, s.A) === 0 && d(moved.C, s.C) === 0);
  const far = C.withPoint(s, "A", { x: -50, y: 9999 });
  equal("a corner is held on the board", far.A, { x: 4, y: 436 });
  check("a bad corner name or position changes nothing",
    C.withPoint(s, "D", { x: 1, y: 1 }) === s && C.withPoint(s, "A", { x: NaN, y: 1 }) === s &&
    C.shift(s, NaN, 0) === s);
  const slid = C.shift(s, 20, -10);
  check("dragging the inside moves all three corners together",
    C.CORNERS.every((k) => d(slid[k], { x: s[k].x + 20, y: s[k].y - 10 }) < 1e-9));
  const pushed = C.shift(s, 5000, 5000);
  check("sliding stops at the board's edge without bending the triangle",
    Math.abs(Math.max(...C.CORNERS.map((k) => pushed[k].x)) - 596) < 1e-9 &&
    Math.abs(Math.max(...C.CORNERS.map((k) => pushed[k].y)) - 436) < 1e-9 &&
    Math.abs(d(pushed.A, pushed.B) - d(s.A, s.B)) < 1e-9 && Math.abs(d(pushed.B, pushed.C) - d(s.B, s.C)) < 1e-9);
  check("the names box switches on and off without moving anything",
    C.withNames(s, true).names === true && C.withNames(C.withNames(s, true), false).names === false &&
    d(C.withNames(s, true).A, s.A) === 0);
  C.derive(s);
  check("no move changes the position it was given", JSON.stringify(s) === before);
}

done("roussel");
