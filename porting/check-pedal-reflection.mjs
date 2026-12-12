#!/usr/bin/env node
"use strict";

/*
 * Logic test for pedal-reflection/pedal-reflection-core.js.
 *
 *   node porting/check-pedal-reflection.mjs
 *
 * The applet is an illustration, so there is no game tree to walk: the thing
 * to check is the picture, and the page's claim about it. The cut-the-knot
 * page (OrthicPursuit.shtml, "Hexagon Parallel to Orthic Triangle") says: pick
 * a point on a side of an acute triangle, draw lines in turn parallel to the
 * sides of the orthic triangle, and the sixth leg ends at the starting point,
 * giving a closed hexagon with sides parallel to the orthic triangle.
 *
 * Checked here: the opening figure against the applet's own init(); exact
 * triangles with rational feet and chain points computed by hand; the closure
 * of the hexagon on a grid of exact triangles and thousands of random ones
 * (acute and obtuse); that every leg is parallel to an orthic side and every
 * chain point lies on the expected sideline; that the first three legs are the
 * half-turn of AB about the altitude foot (slope -1), which is why it closes;
 * that starting at that foot degenerates the hexagon into the orthic triangle;
 * and a second, literal transcription of DrawReflections straight from the
 * bytecode (FindAltitude, GetParallelTo, Intersect and the six DrawLine
 * groups), compared point by point with the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pedal-reflection/pedal-reflection-core.js", "PedalReflectionCore");
const TOL = 1e-9;
const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
const closePoint = (a, b, tol = TOL) => !!a && !!b && Number.isFinite(a.x) &&
  Number.isFinite(b.x) && C.dist(a, b) <= tol;

const state = (A, B, Cc, t = 0.5, showPedal = false, showAltitudes = false) => ({
  A, B, C: Cc,
  P: { x: A.x + t * (B.x - A.x), y: A.y + t * (B.y - A.y) },
  slide: t,
  showPedal,
  showAltitudes,
});

/* ------------------------------------------- 1. the opening figure (init) */

/*
 * The applet's init() a second time, literally: m_Rect = (0,0,W,H);
 * L2 = 2.0943951023931953; for i in 0..2, m_Points[(i+1)%3] is
 * (W/2 + R*sin(L2*(i-1)), 2H/3 - R*cos(L2*(i-1))) with R = min(W/2, 2H/3)/2.
 */
function appletInit(W, H) {
  const L2 = 2.0943951023931953;
  const L4 = W / 2;
  const L6 = H * 2 / 3;
  const L8 = Math.min(L4, L6) / 2;
  const points = [];
  for (let i = 0; i < 3; i++) {
    const a = L2 * (i - 1);
    points[(i + 1) % 3] = { x: L4 + L8 * Math.sin(a), y: L6 - L8 * Math.cos(a) };
  }
  return points;
}

{
  const s = C.start();
  const [A, B, D] = appletInit(C.WIDTH, C.HEIGHT);
  check("the opening vertices follow the applet's init()",
    closePoint(s.A, A) && closePoint(s.B, B) && closePoint(s.C, D),
    `${JSON.stringify([s.A, s.B, s.C])} vs ${JSON.stringify([A, B, D])}`);
  check("the opening triangle is equilateral",
    near(C.dist(s.A, s.B), C.dist(s.B, s.C), 1e-12) && near(C.dist(s.B, s.C), C.dist(s.C, s.A), 1e-12));
  // CreateMidPoint(0.3) is 0.3*m1 + 0.7*m2, i.e. 0.7 of the way from A to B.
  const q = { x: 0.3 * s.A.x + 0.7 * s.B.x, y: 0.3 * s.A.y + 0.7 * s.B.y };
  check("the slider starts at CreateMidPoint(0.3)", closePoint(s.P, q) && s.slide === 0.7);
  check("both checkboxes start off", !s.showPedal && !s.showAltitudes);
  const f = C.compute(s);
  check("the opening hexagon closes", f.closed && f.closureError < TOL, `error ${f.closureError}`);
}

/* ------------------------------------- 2. an exact triangle, worked by hand */

/*
 * A=(0,0), B=(10,0), C=(2,6): the feet are Ha=(3.6,4.8) on BC, Hb=(1,3) on CA,
 * Hc=(2,0) on AB. With P=(5,0) the six chain points work out to
 * Q0=(6,3), Q1=(-1/2,-3/2), Q2=(-1,0), Q3=(6/5,33/5), Q4=(5/2,15/2), Q5=(5,0).
 */
{
  const A = { x: 0, y: 0 }, B = { x: 10, y: 0 }, D = { x: 2, y: 6 };
  const f = C.compute(state(A, B, D, 0.5));
  check("exact triangle: Ha is the foot on BC", closePoint(f.Ha, { x: 3.6, y: 4.8 }));
  check("exact triangle: Hb is the foot on CA", closePoint(f.Hb, { x: 1, y: 3 }));
  check("exact triangle: Hc is the foot on AB", closePoint(f.Hc, { x: 2, y: 0 }));
  const want = [
    { x: 6, y: 3 }, { x: -0.5, y: -1.5 }, { x: -1, y: 0 },
    { x: 1.2, y: 6.6 }, { x: 2.5, y: 7.5 }, { x: 5, y: 0 },
  ];
  check("exact triangle: the six chain points are the hand-computed ones",
    f.chain.every((q, i) => closePoint(q, want[i])),
    JSON.stringify(f.chain));
  check("exact triangle: the sixth leg ends at P", closePoint(f.chain[5], { x: 5, y: 0 }));
}

/* -------------------------------------------------- 3. the feet and orthic */

{
  const rnd = rng(20261212);
  let worstOnSide = 0, worstPerp = 0, onSegment = 0, n = 0;
  for (let i = 0; i < 4000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    n++;
    const f = C.compute(state(A, B, D, rnd()));
    // Ha is on line BC, Hb on CA, Hc on AB.
    worstOnSide = Math.max(worstOnSide,
      Math.abs(C.cross(C.sub(f.Ha, B), C.sub(D, B))) / C.dist(B, D),
      Math.abs(C.cross(C.sub(f.Hb, D), C.sub(A, D))) / C.dist(D, A),
      Math.abs(C.cross(C.sub(f.Hc, A), C.sub(B, A))) / C.dist(A, B));
    // Each altitude is perpendicular to the side it drops on.
    worstPerp = Math.max(worstPerp,
      Math.abs(C.dot(C.sub(A, f.Ha), C.sub(D, B))) / C.dist(A, f.Ha),
      Math.abs(C.dot(C.sub(B, f.Hb), C.sub(A, D))) / C.dist(B, f.Hb),
      Math.abs(C.dot(C.sub(D, f.Hc), C.sub(B, A))) / C.dist(D, f.Hc));
    // Acute means each foot lies on the side segment.
    const between = (p, a, b) => C.dot(C.sub(p, a), C.sub(p, b)) <= 0;
    if (between(f.Ha, B, D) && between(f.Hb, D, A) && between(f.Hc, A, B)) onSegment++;
  }
  check(`4000 random triangles: the feet lie on the opposite sidelines (max ${worstOnSide})`, worstOnSide < TOL);
  check(`4000 random triangles: the altitudes are perpendicular (max ${worstPerp})`, worstPerp < TOL);
  check(`random triangles: the feet are on the segments only sometimes (${onSegment} of ${n})`,
    onSegment > 500 && onSegment < n);

  // The mirror property of the orthic triangle: at each foot its two sides
  // make equal angles with the side of ABC. Checked on the same random set.
  let worstMirror = 0;
  for (let i = 0; i < 2000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    const f = C.compute(state(A, B, D, 0.5));
    const lineAngle = (v, p, q) => Math.atan2(Math.abs(C.cross(C.sub(p, v), C.sub(q, v))),
      Math.abs(C.dot(C.sub(p, v), C.sub(q, v))));
    worstMirror = Math.max(worstMirror,
      Math.abs(lineAngle(f.Ha, f.Hb, B) - lineAngle(f.Ha, f.Hc, B)),
      Math.abs(lineAngle(f.Hb, f.Hc, D) - lineAngle(f.Hb, f.Ha, D)),
      Math.abs(lineAngle(f.Hc, f.Ha, A) - lineAngle(f.Hc, f.Hb, A)));
  }
  check(`the orthic mirror property holds (max angle difference ${worstMirror})`, worstMirror < 1e-9);

  // The angles the maths section names: HcHa makes angle C with AB and A
  // with BC, HaHb makes A with BC and B with CA, HbHc makes B with CA and C
  // with AB (as angles between lines, so a triangle angle over 90 is folded).
  let worstNamed = 0, names = 0;
  for (let i = 0; i < 2000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    const f = C.compute(state(A, B, D, 0.5));
    const lineAngle = (p, q, r, s) => Math.atan2(Math.abs(C.cross(C.sub(q, p), C.sub(s, r))),
      Math.abs(C.dot(C.sub(q, p), C.sub(s, r))));
    const flat = (a) => (a > Math.PI / 2 ? Math.PI - a : a);
    const ang = (v, p, q) => Math.atan2(Math.abs(C.cross(C.sub(p, v), C.sub(q, v))),
      C.dot(C.sub(p, v), C.sub(q, v)));
    const [angA, angB, angC] = [ang(A, B, D), ang(B, D, A), ang(D, A, B)];
    names++;
    worstNamed = Math.max(worstNamed,
      Math.abs(lineAngle(f.Hc, f.Ha, A, B) - flat(angC)),
      Math.abs(lineAngle(f.Hc, f.Ha, B, D) - flat(angA)),
      Math.abs(lineAngle(f.Ha, f.Hb, B, D) - flat(angA)),
      Math.abs(lineAngle(f.Ha, f.Hb, D, A) - flat(angB)),
      Math.abs(lineAngle(f.Hb, f.Hc, D, A) - flat(angB)),
      Math.abs(lineAngle(f.Hb, f.Hc, A, B) - flat(angC)));
  }
  check(`the orthic sides carry the triangle's angles (max ${worstNamed}, ${names} triangles)`,
    names > 1900 && worstNamed < 1e-9);
}

/* ------------------------------- 4. the page's claim: the hexagon closes */

{
  // A grid of exact triangles and all eleven starting points between them,
  // the ends of the side included.
  let worst = 0, cases = 0;
  for (let cx = 1; cx <= 9; cx++) for (let cy = 2; cy <= 8; cy++) {
    for (let k = 0; k <= 10; k++) {
      const f = C.compute(state({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: cx, y: cy }, k / 10));
      if (f.closureError === null) continue;
      cases++;
      worst = Math.max(worst, f.closureError);
    }
  }
  check(`exact grid: ${cases} hexagons close (max error ${worst})`, cases > 600 && worst < TOL);

  const rnd = rng(4711);
  let worstRandom = 0, n = 0, skipped = 0;
  for (let i = 0; i < 4000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) { skipped++; continue; }
    const f = C.compute(state(A, B, D, rnd()));
    if (f.closureError === null) { skipped++; continue; }
    n++;
    worstRandom = Math.max(worstRandom, f.closureError);
  }
  // Near-degenerate triangles amplify rounding, so this bound is looser.
  check(`4000 random triangles: ${n} hexagons close (max error ${worstRandom}, ${skipped} too flat)`,
    n > 3900 && worstRandom < 1e-6);
}

/* --------------------------- 5. beyond the page: obtuse triangles close too */

{
  const rnd = rng(99);
  let worst = 0, n = 0;
  for (let i = 0; i < 2000; i++) {
    // One vertex far to the side, so the triangle is obtuse.
    const A = { x: -40 - rnd() * 120, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: 400 + rnd() * 120, y: rnd() * 240 };
    const f = C.compute(state(A, B, D, rnd()));
    if (f.closureError === null) continue;
    n++;
    worst = Math.max(worst, f.closureError);
  }
  check(`2000 obtuse triangles: ${n} hexagons still close (max error ${worst})`, n > 1900 && worst < TOL);
}

/* ------------------------ 6. why: the first three legs are a half-turn */

{
  const rnd = rng(31415);
  let worstSlope = 0, worstFixed = 0, n = 0;
  for (let i = 0; i < 2000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    const t = 0.1 + rnd() * 0.8;
    const f1 = C.compute(state(A, B, D, t));
    const f2 = C.compute(state(A, B, D, t + 0.05));
    if (!f1.chain[2] || !f2.chain[2] || !f1.Hc) continue;
    n++;
    const u = C.sub(B, A);
    const den = C.dot(C.sub(state(A, B, D, t + 0.05).P, state(A, B, D, t).P), u);
    const slope = C.dot(C.sub(f2.chain[2], f1.chain[2]), u) / den;
    worstSlope = Math.max(worstSlope, Math.abs(slope + 1));
    // The half-turn fixes Hc: starting there gives the orthic triangle twice.
    const at = C.compute(state(A, B, D, 0));
    const hc = C.compute(Object.assign({}, state(A, B, D), { P: at.Hc })).chain;
    worstFixed = Math.max(worstFixed, C.dist(hc[2], at.Hc));
  }
  check(`the map of the first three legs has slope -1 (max ${worstSlope}, ${n} triangles)`, n > 1900 && worstSlope < TOL);
  check(`that map fixes the altitude foot Hc (max ${worstFixed})`, worstFixed < TOL);

  // Starting at Hc the six legs run around the orthic triangle twice.
  const A = { x: 0, y: 0 }, B = { x: 10, y: 0 }, D = { x: 2, y: 6 };
  const base = state(A, B, D);
  const f = C.compute(base);
  const g = C.compute(Object.assign({}, base, { P: f.Hc }));
  check("starting at Hc: legs are Ha, Hb, Hc, Ha, Hb, Hc",
    closePoint(g.chain[0], f.Ha) && closePoint(g.chain[1], f.Hb) && closePoint(g.chain[2], f.Hc) &&
    closePoint(g.chain[3], f.Ha) && closePoint(g.chain[4], f.Hb) && closePoint(g.chain[5], f.Hc));
}

/* -------------------- 6b. the scale of each leg is a ratio of sines */

/*
 * A parallel projection from line L to line M along a direction d scales
 * lengths by sin(angle(d,L)) / sin(angle(d,M)). By the angles checked above
 * that is sin C / sin A, then sin A / sin B, then sin B / sin C.
 */
{
  const rr = rng(27182);
  const ang = (v, p, q) => Math.acos(Math.max(-1, Math.min(1,
    C.dot(C.sub(p, v), C.sub(q, v)) / (C.dist(v, p) * C.dist(v, q)))));
  let worstRatio = 0, ratios = 0;
  for (let i = 0; i < 2000; i++) {
    const A = { x: rr() * 360, y: rr() * 240 };
    const B = { x: rr() * 360, y: rr() * 240 };
    const D = { x: rr() * 360, y: rr() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    const f = C.compute(state(A, B, D, 0.4));
    const [aA, aB, aC] = [ang(A, B, D), ang(B, D, A), ang(D, A, B)];
    const want = [Math.sin(aC) / Math.sin(aA), Math.sin(aA) / Math.sin(aB), Math.sin(aB) / Math.sin(aC)];
    const steps = [[f.Hc, f.Ha, B, D], [f.Ha, f.Hb, A, D], [f.Hb, f.Hc, A, B]];
    steps.forEach(([d1, d2, t1, t2], k) => {
      // Two points on the side this leg starts from.
      const from = [[A, B], [B, D], [D, A]][k];
      const at = (u) => ({ x: from[0].x + u * (from[1].x - from[0].x), y: from[0].y + u * (from[1].y - from[0].y) });
      const starts = [at(0.35), at(0.55)];
      const im = starts.map((p) => C.intersect(p, C.add(p, C.sub(d1, d2)), t1, t2));
      if (!im[0] || !im[1]) return;
      ratios++;
      worstRatio = Math.max(worstRatio,
        Math.abs(C.dist(im[0], im[1]) / C.dist(starts[0], starts[1]) - want[k]));
    });
  }
  check(`each leg scales by its ratio of sines (max ${worstRatio}, ${ratios} legs)`,
    ratios > 5000 && worstRatio < TOL);
}

/* ------------------------ 7. parallels, sidelines and the hexagon shape */

{
  const rnd = rng(2718);
  let worstParallel = 0, worstOnSide = 0, shortest = Infinity;
  for (let i = 0; i < 2000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    const f = C.compute(state(A, B, D, rnd()));
    if (f.chain.some((q) => !q)) continue;
    const sides = [[f.Ha, f.Hb], [f.Hb, f.Hc], [f.Hc, f.Ha]];
    f.legs.forEach(([p, q], k) => {
      shortest = Math.min(shortest, C.dist(p, q));
      // Each leg is parallel to one side of the orthic triangle.
      const d = C.sub(q, p);
      const best = Math.min(...sides.map(([x, y]) =>
        Math.abs(C.cross(d, C.sub(y, x))) / (C.len(d) * C.dist(x, y))));
      worstParallel = Math.max(worstParallel, best);
      // And it lands on the sideline the applet intersects with.
      const target = [[B, D], [A, D], [A, B]][k % 3];
      worstOnSide = Math.max(worstOnSide,
        Math.abs(C.cross(C.sub(q, target[0]), C.sub(target[1], target[0]))) / C.dist(target[0], target[1]));
    });
  }
  check(`every leg is parallel to an orthic side (max sine ${worstParallel})`, worstParallel < TOL);
  check(`every landing point is on its sideline (max distance ${worstOnSide})`, worstOnSide < TOL);
  check(`the legs are never degenerate (shortest ${shortest})`, shortest > 1e-6);
}

/* ------------------- 8. a second, literal transcription of the applet */

/*
 * GeoSDoub.Intersect(p,q,r,s) from classes.zip: a = y_p-y_q, b = x_q-x_p,
 * c = x_p*y_q - y_p*x_q, likewise for r,s; x = (b*c' - b'*c)/den,
 * y = (c*a' - c'*a)/den with den = a*b' - a'*b, and NaN when |den| < 1.
 * FindAltitude(p,q,r) = Intersect(p, (p.x + r.y - q.y, p.y - (r.x - q.x)), q, r).
 * GetParallelTo(a,b,c) = a + 100*(b - c).
 */
function appletIntersect(p, q, r, s) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
  const den = a * b2 - a2 * b;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b * c2 - b2 * c) / den, y: (c * a2 - c2 * a) / den };
}
function appletFindAltitude(p, q, r) {
  const q2 = { x: p.x + (r.y - q.y), y: p.y - (r.x - q.x) };
  return appletIntersect(p, q2, q, r);
}
function appletParallelTo(a, b, c) {
  return { x: a.x + 100 * (b.x - c.x), y: a.y + 100 * (b.y - c.y) };
}

/* DrawReflections in the applet's own order, keeping its six DrawLine groups. */
function appletDrawReflections(A, B, D, P) {
  const S3 = appletFindAltitude(A, B, D);
  const S4 = appletFindAltitude(B, D, A);
  const S5 = appletFindAltitude(D, A, B);
  const footLines = [[A, S4], [A, S5], [B, S3], [B, S5], [D, S3], [D, S4]];
  const orthic = [[S3, S4], [S4, S5], [S5, S3]];
  const altitudes = [[A, S3], [B, S4], [D, S5]];
  const guides = [];
  const legs = [];
  let S7 = appletIntersect(P, appletParallelTo(P, S3, S5), B, D);
  guides.push([S7, B], [S7, D]);
  legs.push([P, S7]);
  for (const [d1, d2, t1, t2] of [[S3, S4, A, D], [S4, S5, A, B], [S3, S5, B, D], [S3, S4, A, D], [S4, S5, A, B]]) {
    const S6 = appletIntersect(S7, appletParallelTo(S7, d1, d2), t1, t2);
    guides.push([S6, t1], [S6, t2]);
    legs.push([S7, S6]);
    S7 = S6;
  }
  return { S3, S4, S5, footLines, orthic, altitudes, guides, legs, chain: legs.map(([, q]) => q) };
}

/** True when every pair of one list matches a pair of the other, either way. */
function sameSegments(got, want, tol = 1e-6) {
  const same = (p, q) => (closePoint(p[0], q[0], tol) && closePoint(p[1], q[1], tol)) ||
    (closePoint(p[0], q[1], tol) && closePoint(p[1], q[0], tol));
  return got.length === want.length && want.every((w) => got.some((g) => same(g, w)));
}

{
  const rnd = rng(123456);
  let worst = 0, n = 0, nan = 0, worstList = 0, compared = 0;
  for (let i = 0; i < 3000; i++) {
    const A = { x: rnd() * 360, y: rnd() * 240 };
    const B = { x: rnd() * 360, y: rnd() * 240 };
    const D = { x: rnd() * 360, y: rnd() * 240 };
    if (Math.abs(C.cross(C.sub(B, A), C.sub(D, A))) < 5) continue;
    const t = rnd();
    const P = { x: A.x + t * (B.x - A.x), y: A.y + t * (B.y - A.y) };
    const f = C.compute(state(A, B, D, t));
    const a = appletDrawReflections(A, B, D, P);
    for (const [name, mine, theirs] of [
      ["Ha", f.Ha, a.S3], ["Hb", f.Hb, a.S4], ["Hc", f.Hc, a.S5],
      ...f.chain.map((q, k) => ["Q" + k, q, a.chain[k]]),
    ]) {
      if (!theirs || !Number.isFinite(theirs.x)) { nan++; continue; }
      if (!mine) { worst = Infinity; continue; }
      worst = Math.max(worst, C.dist(mine, theirs));
      n++;
    }
    const ok = a.chain.every((q) => Number.isFinite(q.x)) &&
      f.chain.every((q) => q && Number.isFinite(q.x)) &&
      sameSegments(f.footLines, a.footLines, 1e-9) && sameSegments(f.orthic, a.orthic, 1e-9) &&
      sameSegments(f.altitudes, a.altitudes, 1e-9) &&
      // The chain points carry the applet's own rounding error.
      sameSegments(f.guides, a.guides, 1e-3) && sameSegments(f.legs, a.legs, 1e-3);
    if (ok) compared++;
    else worstList++;
  }
  check(`the applet's construction produced ${n} comparable points`, n > 25000);
  // The applet's intersection loses precision on almost parallel lines.
  check(`the core matches FindAltitude, GetParallelTo and the six legs (max ${worst})`, worst < 1e-3);
  check(`only near-parallel intersections were skipped (${nan})`, nan < 500);
  check(`the core draws the same segments as DrawReflections (${compared} figures)`,
    worstList === 0 && compared > 2900);
}

/* --------------------------------- 9. dragging the points and the boxes */

{
  const s = C.start();
  // A is the bottom-right vertex and B the bottom-left one (the applet's
  // init fills m_Points[(i+1)%3] anticlockwise from the top vertex).
  const out = C.move(s, "P", { x: -50, y: 120 });
  check("dragging P past the left end keeps it on the segment at B", closePoint(out.P, s.B) && out.slide === 1);
  const far = C.move(s, "P", { x: 400, y: 0 });
  check("dragging P past the right end keeps it on the segment at A", closePoint(far.P, s.A) && far.slide === 0);
  const mid = C.move(s, "P", { x: (s.A.x + s.B.x) / 2 + 20, y: (s.A.y + s.B.y) / 2 + 20 });
  check("dragging P projects it onto AB",
    Math.abs(C.cross(C.sub(mid.P, s.A), C.sub(s.B, s.A))) < TOL && mid.slide > 0 && mid.slide < 1);

  const moved = C.move(s, "C", { x: 300, y: 40 });
  const want = { x: moved.A.x + s.slide * (moved.B.x - moved.A.x), y: moved.A.y + s.slide * (moved.B.y - moved.A.y) };
  check("moving C keeps P at the same parameter along AB", closePoint(moved.P, want));
  const clamped = C.move(s, "A", { x: -100, y: 500 });
  check("vertices are clamped inside the board",
    clamped.A.x >= 14 && clamped.A.x <= C.WIDTH - 14 && clamped.A.y >= 14 && clamped.A.y <= C.HEIGHT - 14);
  check("an unknown point name changes nothing", C.move(s, "Z", { x: 1, y: 1 }) === s);
  const o = C.option(C.option(s, "showPedal", true), "showAltitudes", true);
  check("the two checkboxes are independent", o.showPedal && o.showAltitudes &&
    !C.option(o, "showPedal", false).showPedal && C.option(o, "showPedal", false).showAltitudes);
  check("the status line reports the closing hexagon", /closes/.test(C.describe(s)), C.describe(s));
}

done("pedal-reflection");
