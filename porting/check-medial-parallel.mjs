#!/usr/bin/env node
"use strict";

/*
 * Logic test for medial-parallel/medial-parallel-core.js.
 *
 *   node porting/check-medial-parallel.mjs
 *
 * No cut-the-knot page could be found for this applet (the manifest has no
 * address), so the claims checked are the ones the applet's own construction
 * makes: take P on AB and draw parallels to BC, AB, CA, BC, AB, CA, each
 * cut by the next side. The sixth parallel returns to P; the six points sit on
 * the sides at the fractions t and 1-t; opposite sides of the hexagon are
 * parallel; the six points have the triangle's centroid as their mean; P at
 * the midpoint of AB gives the medial triangle; the medians meet at the
 * centroid. Section 3 re-transcribes DrawParallels a second way (unrolled,
 * with the parallels as parametric rays rather than line coefficients).
 * Every claim is run on thousands of deterministic triangles inside the
 * applet's 400 x 250 canvas, with P swept over its whole segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("medial-parallel/medial-parallel-core.js", "MedialParallelCore");
const rand = rng(20261212);
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, eps = 1e-6) => near(p.x, q.x, eps) && near(p.y, q.y, eps);
const cross = (u, v) => u.x * v.y - u.y * v.x;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

function randomState(t) {
  const pt = () => ({ x: 5 + rand() * 390, y: 5 + rand() * 240 });
  return { ...C.start(), A: pt(), B: pt(), C: pt(), t: t === undefined ? rand() : t };
}
// A triangle with a decent area, so the applet's |det| < 1 guard never fires.
function triangle() {
  for (;;) {
    const s = randomState();
    const area = Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A))) / 2;
    const sides = [sub(s.B, s.A), sub(s.C, s.B), sub(s.A, s.C)].map((v) => Math.hypot(v.x, v.y));
    if (area > 300 && Math.min(...sides) > 20) return s;
  }
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("canvas is 400 x 250", [C.WIDTH, C.HEIGHT], [400, 250]);
  check("corners as init() lays them out (P0 lower right, P1 lower left, P2 top)",
    near(s.A.x, 200 + (250 / 3 / 1) * Math.sin(2.0943951023931953), 1e-9) &&
    near(s.B.x, 200 - (250 / 3 / 1) * Math.sin(2.0943951023931953), 1e-9) &&
    near(s.C.x, 200, 1e-9) && near(s.C.y, 500 / 3 - 250 / 3, 1e-9) && near(s.A.y, s.B.y, 1e-9) && s.A.y > s.C.y,
    JSON.stringify(s));
  equal("P starts at 0.3 (CreateMidPoint(0.3)) and both extras are off", [s.t, s.showMedial, s.showMedians], [0.3, false, false]);
  const m = C.compute(s);
  check("P = 0.3 A + 0.7 B", nearP(m.P, { x: 0.3 * s.A.x + 0.7 * s.B.x, y: 0.3 * s.A.y + 0.7 * s.B.y }));
  check("the starting picture closes", m.valid && m.gap < 1e-9, String(m.gap));
  check("path has seven points: P and six more", m.path.length === 7);
}

/* ---------------------------------- 2. the claims, over thousands of triangles */

const sweep = [];
for (let i = 0; i < 4000; i++) sweep.push(triangle());

{
  let worst = 0, bad = 0;
  for (const s of sweep) {
    const m = C.compute(s);
    if (!m.valid) { bad++; continue; }
    worst = Math.max(worst, m.gap);
  }
  check("claim: the sixth parallel ends at P (4000 triangles)", bad === 0 && worst < 1e-7, `bad ${bad}, worst gap ${worst}`);
}
{
  // The same, with P swept along the whole of AB, ends included.
  let worst = 0, n = 0;
  for (let k = 0; k < 40; k++) {
    const s0 = triangle();
    for (let i = 0; i <= 100; i++) {
      const m = C.compute({ ...s0, t: i / 100 });
      if (!m.valid) throw new Error("invalid at t=" + i);
      worst = Math.max(worst, m.gap); n++;
    }
  }
  check(`claim: closes for every P along AB (${n} positions, ends included)`, worst < 1e-7, String(worst));
}
{
  // Each parallel really is parallel to the side named.
  let ok = true;
  const dirs = (m) => [[m.C, m.B], [m.B, m.A], [m.A, m.C], [m.C, m.B], [m.B, m.A], [m.A, m.C]];
  for (const s of sweep.slice(0, 1500)) {
    const m = C.compute(s);
    const d = dirs(m);
    for (let i = 0; i < 6; i++) {
      const u = sub(m.path[i + 1], m.path[i]), v = sub(d[i][0], d[i][1]);
      if (Math.abs(cross(u, v)) > 1e-6 * Math.max(1, Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))) ok = false;
    }
  }
  check("each of the six segments is parallel to BC, AB, CA, BC, AB, CA in turn", ok);
}
{
  // Each point lies on the side that cut it: Q1 on CA, Q2 on BC, Q3 on AB, Q4 on CA, Q5 on BC, Q6 on AB.
  let ok = true;
  for (const s of sweep.slice(0, 1500)) {
    const m = C.compute(s);
    const sides = [[m.A, m.C], [m.B, m.C], [m.A, m.B], [m.A, m.C], [m.B, m.C], [m.A, m.B]];
    for (let i = 0; i < 6; i++) {
      const [p, q] = sides[i], x = m.path[i + 1];
      const e = Math.abs(cross(sub(q, p), sub(x, p))) / Math.hypot(q.x - p.x, q.y - p.y);
      if (e > 1e-6) ok = false;
    }
  }
  check("Q1, Q4 lie on line CA, Q2, Q5 on BC, Q3, Q6 on AB", ok);
}
{
  // Q3 and P are mirror images in the midpoint of AB; Q1, Q4 in that of CA; Q2, Q5 in that of BC.
  let ok = true;
  for (const s of sweep) {
    const m = C.compute(s), p = m.path;
    if (!nearP(mid(p[0], p[3]), m.Mc, 1e-7)) ok = false;       // P and Q3 on AB
    if (!nearP(mid(p[1], p[4]), m.Mb, 1e-7)) ok = false;       // Q1 and Q4 on CA
    if (!nearP(mid(p[2], p[5]), m.Ma, 1e-7)) ok = false;       // Q2 and Q5 on BC
  }
  check("claim: P, Q3 are symmetric about the midpoint of AB; likewise Q1,Q4 on CA and Q2,Q5 on BC", ok);
}
{
  // So the fractions are t and 1 - t: P = t A + (1-t) B, Q3 = (1-t) A + t B.
  let ok = true;
  for (const s of sweep) {
    const m = C.compute(s);
    const q3 = { x: (1 - s.t) * s.A.x + s.t * s.B.x, y: (1 - s.t) * s.A.y + s.t * s.B.y };
    if (!nearP(m.path[3], q3, 1e-7)) ok = false;
  }
  check("claim: the hexagon cuts AB at the fractions t and 1 - t", ok);
}
{
  // Opposite sides of the hexagon are parallel: P-Q1 and Q3-Q4, Q1-Q2 and Q4-Q5, Q2-Q3 and Q5-Q6.
  let ok = true;
  for (const s of sweep) {
    const m = C.compute(s), p = m.path;
    for (const [i, j] of [[0, 3], [1, 4], [2, 5]]) {
      const u = sub(p[i + 1], p[i]), v = sub(p[j + 1], p[j]);
      if (Math.abs(cross(u, v)) > 1e-6 * Math.max(1, Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))) ok = false;
    }
  }
  check("claim: opposite sides of the hexagon are parallel", ok);
}
{
  // The mean of Q1..Q6 is the centroid of ABC.
  let ok = true;
  for (const s of sweep) {
    const m = C.compute(s), p = m.path.slice(1);
    const g = { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 };
    const mean = { x: p.reduce((a, q) => a + q.x, 0) / 6, y: p.reduce((a, q) => a + q.y, 0) / 6 };
    if (!nearP(mean, g, 1e-7)) ok = false;
  }
  check("claim: the six points average to the centroid of ABC", ok);
}
{
  // P at the midpoint of AB: the path is the medial triangle, walked twice.
  let ok = true;
  for (const s0 of sweep.slice(0, 1500)) {
    const m = C.compute({ ...s0, t: 0.5 }), p = m.path;
    const med = [m.Mc, m.Mb, m.Ma];   // P, Q1, Q2 = midpoints of AB, CA, BC
    for (let i = 0; i < 7; i++) if (!nearP(p[i], med[i % 3], 1e-7)) ok = false;
  }
  check("claim: for P the midpoint of AB the path is the medial triangle, walked twice", ok);
}
{
  // Only the midpoint does that: any other P gives six different points.
  let ok = true;
  for (const s0 of sweep.slice(0, 500)) {
    const t = rand() < 0.5 ? 0.05 + rand() * 0.4 : 0.55 + rand() * 0.4;
    const m = C.compute({ ...s0, t });
    if (nearP(m.path[0], m.path[3], 1e-3)) ok = false;   // P and Q3 differ unless t = 1/2
  }
  check("for P off the midpoint, P and Q3 are different points", ok);
}
{
  // The medians: A-Ma, B-Mb, C-Mc pass through one point, the centroid.
  let ok = true;
  for (const s of sweep) {
    const m = C.compute(s);
    const g = { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 };
    for (const [v, w] of [[m.A, m.Ma], [m.B, m.Mb], [m.C, m.Mc]]) {
      if (Math.abs(cross(sub(w, v), sub(g, v))) > 1e-6 * Math.max(1, Math.hypot(w.x - v.x, w.y - v.y))) ok = false;
    }
  }
  check("the three medians pass through the centroid", ok);
}

/* ----------------------------- 3. the same answers as the applet's own method */

{
  // DrawParallels, unrolled: six named points, each the meeting of a parallel
  // with a side, with the parallel written as a ray P + s d (not as a x+b y+c).
  function meet(p, d, a, b) {                 // ray p + s d with line a b
    const e = sub(b, a);
    const s = cross(sub(a, p), e) / cross(d, e);
    return { x: p.x + s * d.x, y: p.y + s * d.y };
  }
  function second(s) {
    const [P0, P1, P2] = [s.A, s.B, s.C];
    const P = { x: s.t * P0.x + (1 - s.t) * P1.x, y: s.t * P0.y + (1 - s.t) * P1.y };
    const m4 = meet(P, sub(P2, P1), P0, P2);
    const m6 = meet(m4, sub(P1, P0), P2, P1);
    const m8 = meet(m6, sub(P0, P2), P1, P0);
    const m10 = meet(m8, sub(P2, P1), P0, P2);
    const m12 = meet(m10, sub(P1, P0), P2, P1);
    const m14 = meet(m12, sub(P0, P2), P1, P0);
    return [P, m4, m6, m8, m10, m12, m14];
  }
  let same = 0, n = 0;
  for (const s of sweep) {
    const m = C.compute(s), r = second(s);
    n++;
    if (r.every((q, i) => nearP(q, m.path[i], 1e-8))) same++;
  }
  equal(`core path equals the second transcription (${n} triangles)`, same, n);

  // The medial triangle and medians use the applet's Midpoint(1,2), (2,0), (0,1).
  const s = sweep[0], m = C.compute(s);
  check("Ma, Mb, Mc are the midpoints of BC, CA, AB",
    nearP(m.Ma, mid(s.B, s.C)) && nearP(m.Mb, mid(s.C, s.A)) && nearP(m.Mc, mid(s.A, s.B)));
}

/* --------------------------------- 4. the applet's guards and the dragging */

{
  // A flat triangle: parallel sides give |det| < 1, so the applet's Intersect gives NaN.
  const flat = { ...C.start(), A: { x: 100, y: 100 }, B: { x: 200, y: 100 }, C: { x: 300, y: 100 }, t: 0.3 };
  const m = C.compute(flat);
  check("a flat triangle has no path (Intersect answers NaN)", !m.valid && m.path === null && Number.isNaN(m.gap));
  const p = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 1 }, { x: 10, y: 1 });
  check("two parallel lines give NaN", Number.isNaN(p.x) && Number.isNaN(p.y));
  equal("two crossing lines meet", C.intersect({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }), { x: 5, y: 5 });
  equal("GetParallelTo is P + 100 (a - b)", C.parallelTo({ x: 1, y: 2 }, { x: 4, y: 6 }, { x: 3, y: 3 }), { x: 101, y: 302 });
}
{
  const s = C.start();
  const copy = JSON.stringify(s);
  const a = C.withPoint(s, { x: s.B.x - 50, y: s.B.y + 99 });
  check("withPoint does not change the old position", JSON.stringify(s) === copy);
  equal("dragging P beyond B stops at B (t = 0)", a.t, 0);
  equal("dragging P beyond A stops at A (t = 1)", C.withPoint(s, { x: s.A.x + 90, y: s.A.y }).t, 1);
  check("dragging P to the middle of AB gives t = 0.5", near(C.withPoint(s, mid(s.A, s.B)).t, 0.5));
  const c = C.withCorner(s, "C", { x: -50, y: 900 });
  equal("a corner dragged outside stays in the canvas", c.C, { x: 0, y: 250 });
  check("moving a corner keeps P's fraction t on AB", C.withCorner(s, "A", { x: 350, y: 30 }).t === 0.3);
  const o = C.withOption(C.withOption(s, "medial", true), "medians", true);
  equal("the two options", [o.showMedial, o.showMedians], [true, true]);
  equal("an unknown option changes nothing", C.withOption(s, "nope", true), s);
}

done("medial-parallel");
