#!/usr/bin/env node
"use strict";

/*
 * Logic test for six-incircles/six-incircles-core.js.
 *
 *   node porting/check-six-incircles.mjs
 *
 * (1) The applet's own methods are written a second time, straight from the
 * bytecode of SixIncirclesCanvas and GeoSDoub (incentre by half-angle
 * rotation, radius as the mean of three distances, parallels through a point
 * 100 side lengths away, the sign test DoDraw, the bar layout DrawTubes, the
 * name rule of ShowNames, init), and compared with the core over a fine
 * barycentric grid, random points on and off the triangle, and many canvas
 * sizes. (2) Every claim on the cut-the-knot page, (1) to (6) and the right
 * angles and the three equilateral triangles, is tested over the same points.
 * (3) Flat and degenerate cases: M on a side, at a corner, a hair from a
 * side, outside, and non-finite input.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("six-incircles/six-incircles-core.js", "SixIncirclesCore");
const { A, B, SIDE } = C;
const Cc = C.C;

/* ------------------------------------------ the applet's methods, again */

const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const d = (p, q) => Math.sqrt(sq(p, q));
function nearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (sq(a, p) < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
const angleAt = (p, q, r) => Math.acos((sq(p, q) + sq(p, r) - sq(q, r)) / 2 / d(p, q) / d(p, r));
const orient = (p, q, r) =>
  (r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y > 0 ? 1 : -1);
function rotate(p, q, ang, s) {
  const c = Math.cos(ang), n = Math.sin(ang);
  return {
    x: p.x + c * (q.x - p.x) - s * n * (q.y - p.y),
    y: p.y + s * n * (q.x - p.x) + c * (q.y - p.y),
  };
}
function intersect(a, b, c, e) {
  const d4 = a.y - b.y, d6 = b.x - a.x, d8 = a.x * b.y - a.y * b.x;
  const d10 = c.y - e.y, d12 = e.x - c.x, d14 = c.x * e.y - c.y * e.x;
  const det = d4 * d12 - d10 * d6;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (d6 * d14 - d12 * d8) / det, y: (d8 * d10 - d14 * d4) / det };
}
function incentre(p, q, r) {
  const h0 = angleAt(p, q, r) / 2, h1 = angleAt(q, r, p) / 2, s = orient(p, q, r);
  return intersect(p, rotate(p, q, h0, s), q, rotate(q, r, h1, s));
}
function getIncircle(p, q, r) {
  const o = incentre(p, q, r);
  const r1 = d(o, nearest(o, q, r)), r2 = d(o, nearest(o, r, p)), r3 = d(o, nearest(o, p, q));
  return { x: o.x, y: o.y, r: (r1 + r2 + r3) / 3 };
}
const parallelTo = (m, a, b) => ({ x: m.x + 100 * (a.x - b.x), y: m.y + 100 * (a.y - b.y) });
function compute(m, A, B, Cc) {
  const Ap = nearest(m, B, Cc), Bp = nearest(m, Cc, A), Cp = nearest(m, A, B);
  const circle = [
    getIncircle(m, A, Cp), getIncircle(m, B, Cp), getIncircle(m, B, Ap),
    getIncircle(m, Cc, Ap), getIncircle(m, Cc, Bp), getIncircle(m, A, Bp),
  ];
  let p = parallelTo(m, B, Cc);
  const Ab = intersect(m, p, A, B), Ac = intersect(m, p, A, Cc);
  p = parallelTo(m, A, Cc);
  const Ba = intersect(m, p, B, A), Bc = intersect(m, p, B, Cc);
  p = parallelTo(m, A, B);
  const Ca = intersect(m, p, Cc, A), Cb = intersect(m, p, Cc, B);
  return { Ap, Bp, Cp, circle, W: circle.map((c) => 2 * c.r), Ab, Ac, Ba, Bc, Ca, Cb };
}
function drawTubes(W, width, height) {
  let total = 0;
  for (let i = 0; i < 6; i++) total += W[i];
  const x0 = Math.round((width - total / 2) / 2);
  let y = height - 4 * 8;
  const rects = [];
  for (let row = 0; row < 2; row++) {
    let x = x0;
    for (let i = row; i < 6; i += 2) {
      const w = Math.round(W[i]);
      rects.push({ i, x, y, w });
      x += w;
    }
    y += 8;
  }
  return rects;
}
const doDraw = (m) => {
  const a = orient(m, B, Cc), b = orient(m, Cc, A), c = orient(m, A, B);
  return a === b && b === c;
};
function hintNames(s) {
  const out = [];
  if (d(s.Ap, s.Cb) > 15) out.push("Cb", "Bc");
  if (d(s.Bp, s.Ac) > 15) out.push("Ac", "Ca");
  if (d(s.Cp, s.Ba) > 15) out.push("Ba", "Ab");
  return out;
}
function appletInit(w, h) {
  const k = Math.sqrt(3) / 2;
  const side = Math.min(w * k, h) * 9 / 10;
  const left = (w - side) / 2, top = (h - side * k) / 2;
  const A = { x: left, y: h - top * 3 / 2 };
  const B = { x: w - left, y: A.y };
  const Cc = { x: Math.trunc(w / 2), y: top / 2 };
  const M = { x: (A.x + 3 * B.x + 2 * Cc.x) / 6, y: (A.y + 3 * B.y + 2 * Cc.y) / 6 };
  return { A, B, C: Cc, M, side };
}

/* -------------------------------------------------------- sample points */

const bary = (u, v, w) => ({
  x: u * A.x + v * B.x + w * Cc.x,
  y: u * A.y + v * B.y + w * Cc.y,
});
const grid = [];
const N = 150;
for (let i = 1; i < N; i++) for (let j = 1; i + j < N; j++) grid.push(bary(i / N, j / N, (N - i - j) / N));
const random = rng(7366);
for (let k = 0; k < 20000; k++) {
  let u = random(), v = random();
  if (u + v > 1) { u = 1 - u; v = 1 - v; }
  grid.push(bary(u, v, 1 - u - v));
}

/* ------------------------------------------------------ 1. the figure */

{
  let ok = true;
  for (let w = 200; w <= 900; w += 7) for (let h = 150; h <= 800; h += 11) {
    const a = C.layout(w, h), b = appletInit(w, h);
    for (const k of ["A", "B", "C", "M"]) if (d(a[k], b[k]) > 1e-9) ok = false;
  }
  check("layout() is the applet's init() for 6,000 canvas sizes", ok);
  check("the triangle on the page is equilateral",
    Math.abs(d(A, B) - SIDE) < 1e-9 && Math.abs(d(B, Cc) - SIDE) < 1e-9 && Math.abs(d(Cc, A) - SIDE) < 1e-9);
  const s = C.start();
  check("the first M is the applet's, inside the triangle", d(s.m, appletInit(600, 450).M) < 1e-9 && C.inside(s.m));
  equal("both boxes start unticked", [s.names, s.hint], [false, false]);
  check("move and option copy, never change", (() => {
    const a = C.start(), b = C.move(a, { x: 300, y: 300 }), c = C.option(b, "hint", true);
    return a.m.x === appletInit(600, 450).M.x && b.m.x === 300 && !b.hint && c.hint && !c.names;
  })());
}

/* --------------------------- 2. the core against the transcription */

{
  let feetErr = 0, circleErr = 0, parErr = 0, tubeOk = true, namesOk = true, drawOk = true;
  let nan = 0, nanRadius = 0, quirk = 0, quirkRadius = 0;
  for (const m of grid) {
    const s = compute(m, A, B, Cc), f = C.feet(m), cs = C.circles(m), p = C.parallels(m), b = C.bars(m);
    for (const k of ["Ap", "Bp", "Cp"]) feetErr = Math.max(feetErr, d(f[k], s[k]));
    cs.forEach((c, i) => {
      const a = s.circle[i];
      if (!Number.isFinite(a.r)) { nan++; nanRadius = Math.max(nanRadius, c.r); return; }
      const t = [A, B, Cc, f.Ap, f.Bp, f.Cp];
      circleErr = Math.max(circleErr, d(c, a));
      if (t.some((q) => sq(q, a) < 0.1)) {
        // NearestPoint's shortcut: an incentre within 0.32 of a corner of its
        // triangle is returned as its own foot, shrinking the mean radius.
        quirk++;
        quirkRadius = Math.max(quirkRadius, c.r);
      } else circleErr = Math.max(circleErr, Math.abs(c.r - a.r));
    });
    for (const k of ["Ab", "Ac", "Ba", "Bc", "Ca", "Cb"]) parErr = Math.max(parErr, d(p[k], s[k]));
    if (s.W.every(Number.isFinite)) {
      const rects = drawTubes(s.W, 600, 450);
      const mine = [...b.top.pieces, ...b.bottom.pieces];
      mine.forEach((q, k) => {
        const a = rects[k];
        if (a.i !== q.i || a.y !== q.y || Math.abs(a.w - q.width) > 0.5001 || Math.abs(a.x - q.x) > 1.5001) tubeOk = false;
      });
    }
    if (hintNames(s).join() !== C.hintNames(m).join()) namesOk = false;
    if (doDraw(m) !== C.inside(m)) drawOk = false;
  }
  check(`feet agree over ${grid.length} points`, feetErr < 0.32, String(feetErr));
  check("incentres and radii agree", circleErr < 1e-5, String(circleErr));
  check("NearestPoint's shortcut only touches circles under a third of a unit", quirkRadius < 0.34, `${quirk} cases, r up to ${quirkRadius}`);
  check("where the applet's incentre gives NaN, the triangle is a tiny sliver", nanRadius < 1, `${nan} cases, r up to ${nanRadius}`);
  check("the six ends of the parallels agree", parErr < 1e-8, String(parErr));
  check("the bars agree to the applet's rounding", tubeOk);
  check("the hint's names appear under the applet's rule", namesOk);
  check("inside() is DoDraw inside the triangle", drawOk);

  let outOk = true, outside = 0;
  for (let x = 40.5; x <= 560; x += 3.7) for (let y = 0.3; y <= 450; y += 3.1) {
    const m = { x, y };
    if (!doDraw(m)) outside++;
    if (doDraw(m) !== C.inside(m)) outOk = false;
  }
  check("inside() is DoDraw over the whole board", outOk && outside > 5000);
}

/* ------------------------------------------------- 3. the page's claims */

{
  const f1 = (p, q, r) => 2 * C.incircle(p, q, r).r;
  let one = 0, right = 0, two = 0, reduced = 0, halfP = 0, eq = 0, mid = 0, four = 0, five = 0, six = 0, split = 0, viv = 0, total = 0;
  const area = (p, q, r) => Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / 2;
  for (const m of grid) {
    const { Ap, Bp, Cp } = C.feet(m);
    const lhs = f1(A, m, Bp) + f1(B, m, Cp) + f1(Cc, m, Ap);
    const rhs = f1(Ap, m, B) + f1(Bp, m, Cc) + f1(Cp, m, A);
    one = Math.max(one, Math.abs(lhs - rhs));
    for (const [foot, end] of [[Ap, B], [Ap, Cc], [Bp, Cc], [Bp, A], [Cp, A], [Cp, B]]) {
      right = Math.max(right, Math.abs((m.x - foot.x) * (end.x - foot.x) + (m.y - foot.y) * (end.y - foot.y)) / SIDE);
      two = Math.max(two, Math.abs(f1(m, foot, end) - (d(m, foot) + d(foot, end) - d(m, end))));
    }
    const h = C.halves(m);
    reduced = Math.max(reduced, Math.abs(h.left - h.right));
    halfP = Math.max(halfP, Math.abs(h.left - 1.5 * SIDE));
    const p = C.parallels(m);
    for (const [u, v, foot] of [[p.Bc, p.Cb, Ap], [p.Ac, p.Ca, Bp], [p.Ab, p.Ba, Cp]]) {
      eq = Math.max(eq, Math.abs(d(m, u) - d(m, v)), Math.abs(d(m, u) - d(u, v)));
      mid = Math.max(mid, d(foot, { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 }));
    }
    four = Math.max(four, Math.abs(d(Ap, p.Bc) - d(Ap, p.Cb)), Math.abs(d(Bp, p.Ca) - d(Bp, p.Ac)), Math.abs(d(Cp, p.Ab) - d(Cp, p.Ba)));
    five = Math.max(five, Math.abs(d(A, p.Ca) + d(B, p.Ab) + d(Cc, p.Bc) - d(B, p.Cb) - d(Cc, p.Ac) - d(A, p.Ba)));
    six = Math.max(six, Math.abs(d(A, p.Ca) - d(B, p.Cb)), Math.abs(d(B, p.Ab) - d(Cc, p.Ac)), Math.abs(d(Cc, p.Bc) - d(A, p.Ba)));
    const parts = C.PIECES.reduce((s, [k, g]) => s + area(m, { A, B, C: Cc }[k], { Ap, Bp, Cp }[g]), 0);
    split = Math.max(split, Math.abs(parts - area(A, B, Cc)));
    viv = Math.max(viv, Math.abs(d(m, Ap) + d(m, Bp) + d(m, Cp) - SIDE * Math.sqrt(3) / 2));
    const bar = C.bars(m);
    total = Math.max(total, Math.abs(bar.top.total - (SIDE * (3 + Math.sqrt(3)) / 2 - d(m, A) - d(m, B) - d(m, Cc))),
      Math.abs(bar.top.total - bar.bottom.total));
  }
  const T = 1e-7;
  check("claim: the six lines split the triangle into six triangles", split < 1e-6, String(split));
  check("claim: all six have a right angle at the foot", right < T, String(right));
  check("claim (1): d(AMB')+d(BMC')+d(CMA') = d(A'MB)+d(B'MC)+d(C'MA)", one < T, String(one));
  check("claim (2): 2r = a + b - c in each of the six", two < T, String(two));
  check("claim (3): AB'+BC'+CA' = A'B+B'C+C'A", reduced < T, String(reduced));
  check("each side of (3) is half the perimeter", halfP < T);
  check("claim: three equilateral triangles with their vertex at M", eq < T, String(eq));
  check("claim: the pedal points are the midpoints of their bases", mid < T);
  check("claim (4)", four < T);
  check("claim (5)", five < T);
  check("claim (6)", six < T);
  check("Viviani: MA'+MB'+MC' is the height", viv < T);
  check("each bar is s(3+sqrt3)/2 - (MA+MB+MC)", total < T, String(total));

  const centre = { x: (A.x + B.x + Cc.x) / 3, y: (A.y + B.y + Cc.y) / 3 };
  const longest = C.bars(centre).top.total;
  const lo = SIDE * (Math.sqrt(3) - 1) / 2, hi = SIDE * (3 - Math.sqrt(3)) / 2;
  check("the bar is longest at the centre", Math.abs(longest - hi) < 1e-9 &&
    grid.every((m) => C.bars(m).top.total <= hi + 1e-9));
  check("the bar is shortest at a corner", [A, B, Cc].every((m) => Math.abs(C.bars(m).top.total - lo) < 1e-9) &&
    grid.every((m) => C.bars(m).top.total >= lo - 1e-9));

  /* Beyond the triangle: what the applet hides. */
  let signed = 0, near = 0, nearOk = true, past = 0, pastUnequal = 0;
  const along = (p, from, to) => ((p.x - from.x) * (to.x - from.x) + (p.y - from.y) * (to.y - from.y)) / d(from, to);
  for (let x = 45; x <= 555; x += 3) for (let y = 12; y <= 438; y += 3) {
    const m = { x, y };
    const f = C.feet(m);
    const t = [along(f.Bp, A, Cc), along(f.Cp, B, A), along(f.Ap, Cc, B)];
    signed = Math.max(signed, Math.abs(t[0] + t[1] + t[2] - 1.5 * SIDE));
    if (C.inside(m)) continue;
    const b = C.bars(m), gap = Math.abs(b.top.total - b.bottom.total);
    if (t.every((v) => v >= 0 && v <= SIDE)) {
      near++;
      if (gap > 1e-7) nearOk = false;
    } else {
      past++;
      if (gap > 1e-3) pastUnequal++;
    }
  }
  check("(3) holds for every M with signed lengths", signed < T);
  check("just outside, with all three feet still on the sides, the sums stay equal", near > 100 && nearOk, `${near} points`);
  check("once a foot leaves its side the two sums differ, bar a few lines", past > 1000 && pastUnequal > past * 0.97, `${pastUnequal} of ${past}`);
}

/* ---------------------------------------------------- 4. flat positions */

{
  const finite = (m) => {
    const all = [...C.circles(m), ...Object.values(C.feet(m)), ...Object.values(C.parallels(m))];
    const b = C.bars(m);
    return all.every((q) => Object.values(q).every(Number.isFinite)) &&
      [b.x0, b.top.total, b.bottom.total, ...b.widths].every(Number.isFinite) &&
      !/NaN|undefined|Infinity/.test(C.describe({ m }));
  };
  let ok = true, equalBars = true, countOk = true;
  const flat = (m) => C.bars(m).widths.filter((w) => w / 2 < C.FLAT).length;
  for (let k = 0; k <= 400; k++) {
    const t = k / 400;
    for (const m of [bary(t, 1 - t, 0), bary(0, t, 1 - t), bary(1 - t, 0, t)]) {
      const b = C.bars(m);
      if (!finite(m) || !C.inside(m)) ok = false;
      if (Math.abs(b.top.total - b.bottom.total) > 1e-7) equalBars = false;
      if (flat(m) !== (k === 0 || k === 400 ? 4 : 2)) countOk = false;
    }
  }
  check("every point of every side is inside and finite", ok);
  check("the bars stay equal with M on a side", equalBars);
  check("two circles vanish on a side, four at a corner", countOk);
  check("a corner is described as flat",
    /on a side: 4 of the six/.test(C.describe({ m: A })), C.describe({ m: A }));
  const hair = { x: 300, y: A.y - 0.01 };
  check("a hair from a side: finite, equal, and honestly worded",
    finite(hair) && /very close|on a side/.test(C.describe({ m: hair })) && /both/.test(C.describe({ m: hair })));
  const under = { x: 300, y: A.y + 0.01 };
  check("a hair outside is reported as outside", !C.inside(under) && /outside/.test(C.describe({ m: under })));
  let far = true;
  for (const m of [{ x: 52, y: 12 }, { x: 548, y: 438 }, { x: A.x - 20, y: A.y }, { x: B.x + 20, y: B.y }, { x: Cc.x, y: 12 }]) {
    if (C.inside(m) || !finite(m) || !/outside/.test(C.describe({ m }))) far = false;
  }
  check("outside points, some on the lines of the sides, are outside and finite", far);
  check("move() keeps M on the board, even for junk", [
    { x: -1e9, y: 1e9 }, { x: NaN, y: Infinity }, { x: 1e9, y: -1e9 },
  ].every((p) => {
    const m = C.move(C.start(), p).m;
    return m.x >= 52 && m.x <= 548 && m.y >= 12 && m.y <= 438;
  }));
  check("a flat triangle with coincident corners has radius 0",
    C.incircle(A, A, A).r === 0 && C.incircle(A, A, B).r === 0 && C.incircle(A, B, { x: (A.x + B.x) / 2, y: A.y }).r < 1e-9);
  check("the status of the opening picture says the bars are equal", /both \d+\.\d units/.test(C.describe(C.start())));
}

done("six-incircles");
