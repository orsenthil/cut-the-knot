#!/usr/bin/env node
"use strict";

/*
 * Logic test for spieker/spieker-core.js.
 *
 *   node porting/check-spieker.mjs
 *
 * The applet's Compute, GetD and GetCircle are written a second time below,
 * straight from the bytecode and on plain [x, y] arrays, and compared with the
 * core for every position of C on a 3-unit lattice over the whole canvas, for
 * thousands of random triangles, and for degenerate ones. The page's claims
 * are then tested on the same sweeps against independent formulas: the
 * cleavers are concurrent, they meet at the incenter of the medial triangle,
 * each starts at a midpoint parallel to the opposite angle's bisector, the
 * medial sides are parallel to the sides of ABC, and each cleaver is a bisector
 * of the medial triangle. So are the facts the maths section adds.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("spieker/spieker-core.js", "SpiekerCore");

/* ------------------------------------------- the applet, transcribed again */

const J = (() => {
  const sq = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  const dist = (p, q) => Math.sqrt(sq(p, q));
  const angle = (p, q, r) => Math.acos((sq(p, q) + sq(p, r) - sq(q, r)) / 2 / dist(p, q) / dist(p, r));
  const orient = (a, b, c) => (c[0] * (a[1] - b[1]) + c[1] * (b[0] - a[0]) + (a[0] * b[1] - b[0] * a[1]) > 0 ? 1 : -1);
  const rot = (p, q, t, s) => [
    p[0] + Math.cos(t) * (q[0] - p[0]) - s * Math.sin(t) * (q[1] - p[1]),
    p[1] + s * Math.sin(t) * (q[0] - p[0]) + Math.cos(t) * (q[1] - p[1])];
  const meet = (p, q, u, v) => {
    const d4 = p[1] - q[1], d6 = q[0] - p[0], d8 = p[0] * q[1] - p[1] * q[0];
    const d10 = u[1] - v[1], d12 = v[0] - u[0], d14 = u[0] * v[1] - u[1] * v[0];
    const d16 = d6 * d14 - d12 * d8, d18 = d8 * d10 - d14 * d4, d20 = d4 * d12 - d10 * d6;
    if (Math.abs(d20) < 1) return [NaN, NaN];
    return [d16 / d20, d18 / d20];
  };
  const bisect = (p, q, r) => meet(p, rot(p, q, angle(p, q, r) / 2, orient(p, q, r)), q, r);
  const incenter = (p, q, r) => {
    const u = angle(p, q, r) / 2, v = angle(q, r, p) / 2, s = orient(p, q, r);
    return meet(p, rot(p, q, u, s), q, rot(q, r, v, s));
  };
  const nearest = (p, a, b) => {
    if (sq(a, p) < 0.1) return p;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = (dx * (p[0] - a[0]) + dy * (p[1] - a[1])) / (dx * dx + dy * dy);
    return [a[0] + dx * t, a[1] + dy * t];
  };
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const getD = (l1, l2, l3, l4, l5) => {
    const l6 = [l4[0] + 100 * (l5[0] - l3[0]), l4[1] + 100 * (l5[1] - l3[1])];
    if (dist(l1, l3) > dist(l2, l3)) return meet(l4, l6, l1, l3);
    return meet(l4, l6, l2, l3);
  };
  function compute(A, B, Cc) {
    const LA = bisect(A, B, Cc), MA = mid(B, Cc);
    const LB = bisect(B, Cc, A), MB = mid(Cc, A);
    const LC = bisect(Cc, A, B), MC = mid(A, B);
    const DA = getD(B, Cc, A, MA, LA);
    const DB = getD(Cc, A, B, MB, LB);
    const DC = getD(A, B, Cc, MC, LC);
    const s1 = meet(MB, DB, MC, DC), s2 = meet(MC, DC, MA, DA), s3 = meet(MA, DA, MB, DB);
    const S = [(s1[0] + s2[0] + s3[0]) / 3, (s1[1] + s2[1] + s3[1]) / 3];
    const I = incenter(MA, MB, MC);
    const r = (dist(I, nearest(I, MB, MC)) + dist(I, nearest(I, MC, MA)) + dist(I, nearest(I, MA, MB))) / 3;
    return { LA, LB, LC, MA, MB, MC, DA, DB, DC, S, I, r };
  }
  return { compute };
})();

/* ---------------------------------------------------------- the triangles */

const P = (x, y) => ({ x, y });
const tri = (A, B, Cc) => ({ ...C.start(), A, B, C: Cc });

const triangles = [];
const base = C.start();
for (let x = 0; x <= C.WIDTH; x += 3) {
  for (let y = 0; y <= C.HEIGHT; y += 3) triangles.push(tri(base.A, base.B, P(x, y)));
}
const lattice = triangles.length;
const random = rng(7374);
const rp = () => P(random() * C.WIDTH, random() * C.HEIGHT);
for (let i = 0; i < 20000; i++) triangles.push(tri(rp(), rp(), rp()));
// Slivers, tiny triangles, exact isosceles and equilateral ones.
for (const h of [2, 0.5, 0.05, 0.001, 1e-6]) {
  triangles.push(tri(P(50, 200), P(550, 200), P(300, 200 + h)));
  triangles.push(tri(P(50, 200), P(550, 200), P(580, 200 - h)));
}
for (const e of [8, 3, 1, 0.3, 0.01]) triangles.push(tri(P(100, 100), P(100 + e, 100), P(100, 100 + e)));
const equilateral = tri(P(100, 300), P(400, 300), P(250, 300 - 150 * Math.sqrt(3)));
const isosceles = tri(P(300, 60), P(180, 360), P(420, 360));
const right = tri(P(100, 340), P(500, 340), P(100, 40));
triangles.push(equilateral, isosceles, right);
// Collinear (every order) and coincident corners.
const flat = [];
for (const [p, q, r] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
  const line = [P(60, 100), P(200, 170), P(480, 310)];
  flat.push(tri(line[p], line[q], line[r]));
  const level = [P(60, 200), P(200, 200), P(480, 200)];
  flat.push(tri(level[p], level[q], level[r]));
}
flat.push(tri(P(50, 50), P(50, 50), P(300, 200)), tri(P(50, 50), P(300, 200), P(300, 200)),
  tri(P(300, 200), P(50, 50), P(300, 200)), tri(P(90, 90), P(90, 90), P(90, 90)));
triangles.push(...flat);

/* ---------------------------------------------------- 1. start and moves */

{
  equal("the opening corners are the applet's init() on a 600 x 418 canvas",
    [base.A, base.B, base.C], [P(75, 366), P(525, 366), P(360, 52)]);
  equal("all four checkboxes start clear", C.OPTIONS.map((o) => base[o]), [false, false, false, false]);
  check("a drawing is never won or lost", C.result(base) === null);
  const moved = C.withPoint(base, "C", P(-50, 9999));
  equal("a corner is kept on the board", moved.C, P(C.EDGE, C.HEIGHT - C.EDGE));
  equal("a move leaves the old position alone", base.C, P(360, 52));
  check("a bad corner or point is refused",
    C.withPoint(base, "S", P(1, 1)) === base && C.withPoint(base, "A", P(NaN, 1)) === base);
  const slid = C.shift(base, 20, -10);
  equal("the whole triangle slides", [slid.A, slid.B, slid.C], [P(95, 356), P(545, 356), P(380, 42)]);
  const far = C.shift(base, 5000, -5000);
  check("a slide stops at the edge and keeps the shape",
    far.B.x === C.WIDTH - C.EDGE && far.C.y === C.EDGE &&
    Math.abs(C.perimeter(far) - C.perimeter(base)) < 1e-9);
  check("not explored until moved with Statement ticked",
    !moved.explored && !C.withOption(base, "statement", true).explored &&
    C.withOption(moved, "statement", true).explored &&
    C.withPoint(C.withOption(base, "statement", true), "A", P(80, 300)).explored);
  check("an unknown option is ignored", C.withOption(base, "moves", true) === base);
}

/* ----------------------------------- 2. the same answers as the applet */

{
  let compared = 0;
  const bad = [];
  const same = (p, q) => (p === null ? !(Number.isFinite(q[0]) && Number.isFinite(q[1]))
    : Math.abs(p.x - q[0]) <= 1e-7 * (1 + Math.abs(q[0])) && Math.abs(p.y - q[1]) <= 1e-7 * (1 + Math.abs(q[1])));
  for (const s of triangles) {
    const m = C.compute(s);
    const j = J.compute([s.A.x, s.A.y], [s.B.x, s.B.y], [s.C.x, s.C.y]);
    if (m.degenerate) continue;
    compared++;
    for (const k of ["LA", "LB", "LC", "MA", "MB", "MC", "DA", "DB", "DC", "S"]) {
      if (!same(m[k], j[k])) bad.push([k, s.A, s.B, s.C]);
    }
    const cOk = m.circle ? same(m.circle, j.I) && Math.abs(m.circle.r - j.r) < 1e-7
      : !(Number.isFinite(j.I[0]) && Number.isFinite(j.r));
    if (!cOk) bad.push(["circle", s.A, s.B, s.C]);
  }
  check(`core equals the second transcription on ${compared} triangles (${lattice} lattice places for C)`,
    bad.length === 0 && compared > 40000, JSON.stringify(bad.slice(0, 3)));
}

/* -------------------------------------------------------- 3. degeneracy */

{
  check("collinear and coincident corners have no cleavers, no center and no circle",
    flat.every((s) => {
      const m = C.compute(s);
      return m.degenerate && !m.DA && !m.DB && !m.DC && !m.S && !m.circle;
    }));
  const applet = flat.map((s) => J.compute([s.A.x, s.A.y], [s.B.x, s.B.y], [s.C.x, s.C.y]));
  check("the applet has no meeting point there either", applet.every((j) => !Number.isFinite(j.S[0])));
  const nan = (v) => (typeof v === "number" ? !Number.isFinite(v)
    : v && typeof v === "object" ? Object.values(v).some(nan) : false);
  check("compute never hands out NaN or Infinity", triangles.every((s) => !nan(C.compute(s))));
}

/* ------------------------------------------------- 4. the page's claims */

const unit = (p, q) => { const d = C.distance(p, q); return P((q.x - p.x) / d, (q.y - p.y) / d); };
const sin = (u, v) => Math.abs(u.x * v.y - u.y * v.x);
const lineDist = (p, a, b) => Math.abs(C.cross(a, b, p)) / C.distance(a, b);
const OTHERS = { A: ["B", "C"], B: ["C", "A"], C: ["A", "B"] };

{
  const worst = { meet: 0, form: 0, medialIn: 0, circle: 0, par: 0, medialPar: 0, medialBis: 0, half: 0, on: 0 };
  let used = 0, missing = 0, longer = true, within = true;
  const up = (k, v) => { worst[k] = Math.max(worst[k], v); };
  for (const s of triangles) {
    const m = C.compute(s);
    if (m.degenerate) continue;
    const t = C.sideLengths(s);
    const size = Math.max(t.a, t.b, t.c);
    const area = Math.abs(C.cross(s.A, s.B, s.C));
    // Well-shaped enough for a tolerance to mean something.
    if (size < 20 || area / (size * size) < 0.01 || Math.min(t.a, t.b, t.c) < 5) continue;
    used++;
    if (!m.S || !m.circle || !m.DA || !m.DB || !m.DC) { missing++; continue; }
    up("meet", m.spread);
    up("form", C.distance(m.S, C.spiekerPoint(s)));
    // The medial incenter from its textbook weights: medial side lengths.
    const w = [C.distance(m.MB, m.MC), C.distance(m.MC, m.MA), C.distance(m.MA, m.MB)];
    const sum = w[0] + w[1] + w[2];
    const inc = P((w[0] * m.MA.x + w[1] * m.MB.x + w[2] * m.MC.x) / sum,
      (w[0] * m.MA.y + w[1] * m.MB.y + w[2] * m.MC.y) / sum);
    up("medialIn", C.distance(m.S, inc));
    // Skip the applet's NearestPoint quirk (checked below): a center within
    // sqrt(0.1) of a midpoint counts that midpoint's side as distance zero.
    const snapped = [m.MA, m.MB, m.MC].some((q) => C.distance(q, m.circle) ** 2 < 0.1);
    for (const [u, v] of snapped ? [] : [[m.MB, m.MC], [m.MC, m.MA], [m.MA, m.MB]]) {
      up("circle", Math.abs(lineDist(m.circle, u, v) - m.circle.r));
    }
    for (const n of C.CORNERS) {
      const [p, q] = OTHERS[n];
      const mid = m["M" + n], end = m["D" + n], foot = m["L" + n];
      up("par", sin(unit(mid, end), unit(s[n], foot)));
      up("medialPar", sin(unit(m["M" + p], m["M" + q]), unit(s[p], s[q])));
      // Interior bisector of the medial angle at mid: sum of the unit vectors.
      const e = unit(mid, m["M" + p]), f = unit(mid, m["M" + q]), g = unit(mid, end);
      const h = Math.hypot(e.x + f.x, e.y + f.y);
      const along = (g.x * (e.x + f.x) + g.y * (e.y + f.y)) / h;
      up("medialBis", 1 - along);
      // The end is on the longer of the two sides at n, between its ends.
      const k = C.distance(s[p], s[n]) > C.distance(s[q], s[n]) ? p : q;
      if (C.distance(s[k], s[n]) + 1e-9 < C.distance(s[k === p ? q : p], s[n])) longer = false;
      up("on", lineDist(end, s[n], s[k]));
      if (C.distance(s[n], end) + C.distance(end, s[k]) > C.distance(s[n], s[k]) + 1e-6) within = false;
      // Perimeter from the midpoint, through corner k, to the end.
      const way = C.distance(mid, s[k]) + C.distance(s[k], end);
      up("half", Math.abs(way - C.perimeter(s) / 2));
      up("on", lineDist(m.S, mid, end));
    }
  }
  check(`every well-shaped triangle has all three cleavers and a center (${used} tried)`, used > 30000 && missing === 0, `${missing}`);
  check("claim: the three cleavers are concurrent", worst.meet < 1e-6, `${worst.meet}`);
  check("claim: they meet at the incenter of the medial triangle", worst.medialIn < 1e-6, `${worst.medialIn}`);
  check("the meeting point is ((b+c)A + (c+a)B + (a+b)C) / 2(a+b+c)", worst.form < 1e-6, `${worst.form}`);
  check("the applet's circle touches all three sides of the medial triangle", worst.circle < 1e-6, `${worst.circle}`);
  check("claim: a cleaver passes through a midpoint parallel to the opposite bisector", worst.par < 1e-7, `${worst.par}`);
  check("claim: the medial triangle's sides are parallel to ABC's", worst.medialPar < 1e-9, `${worst.medialPar}`);
  check("claim: each cleaver is an interior angle bisector of the medial triangle", worst.medialBis < 1e-9, `${worst.medialBis}`);
  check("a cleaver ends on the longer neighbouring side, between its corners", longer && within && worst.on < 1e-6, `${worst.on}`);
  check("a cleaver cuts the perimeter into equal halves", worst.half < 1e-6, `${worst.half}`);
}

/* ------------------------------------- 5. what the maths section adds */

{
  const worst = { wire: 0, line: 0, mid: 0, third: 0, through: 0 };
  const up = (k, v) => { worst[k] = Math.max(worst[k], v); };
  for (let i = 0; i < 4000; i++) {
    const s = tri(rp(), rp(), rp());
    const t = C.sideLengths(s);
    const Sp = C.spiekerPoint(s), m = C.compute(s), per = C.perimeter(s);
    // Centre of mass of a wire: 400 equal pieces of each side, weighed.
    let wx = 0, wy = 0, w = 0;
    for (const [p, q] of [[s.A, s.B], [s.B, s.C], [s.C, s.A]]) {
      const piece = C.distance(p, q) / 400;
      for (let k = 0; k < 400; k++) {
        const f = (k + 0.5) / 400;
        wx += piece * (p.x + f * (q.x - p.x)); wy += piece * (p.y + f * (q.y - p.y)); w += piece;
      }
    }
    up("wire", C.distance(Sp, P(wx / w, wy / w)));
    const I = P((t.a * s.A.x + t.b * s.B.x + t.c * s.C.x) / per, (t.a * s.A.y + t.b * s.B.y + t.c * s.C.y) / per);
    const G = P((s.A.x + s.B.x + s.C.x) / 3, (s.A.y + s.B.y + s.C.y) / 3);
    // Nagel point: weights s - a, s - b, s - c.
    const h = per / 2;
    const N = P(((h - t.a) * s.A.x + (h - t.b) * s.B.x + (h - t.c) * s.C.x) / h,
      ((h - t.a) * s.A.y + (h - t.b) * s.B.y + (h - t.c) * s.C.y) / h);
    up("mid", C.distance(Sp, C.midpoint(I, N)));
    up("third", C.distance(G, P((I.x + 2 * Sp.x) / 3, (I.y + 2 * Sp.y) / 3)));
    if (m.circle && [m.MA, m.MB, m.MC].every((q) => C.distance(q, m.circle) ** 2 >= 0.1)) {
      up("through", Math.abs(m.circle.r - Math.abs(C.cross(s.A, s.B, s.C)) / per / 2));
    }
  }
  check("the Spieker center is the balance point of a wire triangle", worst.wire < 1e-6, `${worst.wire}`);
  check("it is halfway from the incenter to the Nagel point", worst.mid < 1e-5, `${worst.mid}`);
  check("the centroid is two thirds of the way from the incenter to it", worst.third < 1e-6, `${worst.third}`);
  check("the Spieker circle's radius is half the inradius", worst.through < 1e-6, `${worst.through}`);

  // A line that halves the perimeter need not pass through S: the splitter
  // from a corner to the excircle's touch point on the opposite side.
  const s = C.start(), t = C.sideLengths(s), h = C.perimeter(s) / 2;
  const f = (h - t.c) / t.a;                       // from B toward C: BX = s - c
  const X = P(s.B.x + f * (s.C.x - s.B.x), s.B.y + f * (s.C.y - s.B.y));
  check("not every perimeter-halving line goes through the center",
    Math.abs(t.c + C.distance(s.B, X) - h) < 1e-9 && lineDist(C.spiekerPoint(s), s.A, X) > 5);
}

/* ------------------------------------------------------ 6. special cases */

{
  // The applet's NearestPoint returns the point itself when it is within
  // sqrt(0.1) of the side's first end, so in a sliver whose circle is tinier
  // than that the averaged radius comes out too small. Kept as in the applet.
  let snaps = 0, small = true;
  for (const s of triangles) {
    const m = C.compute(s);
    if (!m.circle) continue;
    if (![m.MA, m.MB, m.MC].some((q) => C.distance(q, m.circle) ** 2 < 0.1)) continue;
    const trueR = Math.abs(C.cross(s.A, s.B, s.C)) / C.perimeter(s) / 2;
    if (Math.abs(trueR - m.circle.r) > 1e-6) { snaps++; if (trueR > Math.sqrt(0.1)) small = false; }
  }
  check(`the radius quirk happens only for circles under a third of a unit (${snaps} cases)`, snaps > 0 && small);
}

{
  const e = C.compute(equilateral);
  check("equilateral: the cleavers are the medians and run to the corners",
    ["A", "B", "C"].every((n) => C.distance(e["D" + n], equilateral[n]) < 1e-6) &&
    C.equalSidesAt(equilateral, 0.5).join("") === "ABC");
  check("equilateral: no bisector foot is named apart from its midpoint",
    ["A", "B", "C"].every((n) => !C.footNamed(e["L" + n], e["M" + n])));
  const i = C.compute(isosceles);
  check("AB = AC: the cleaver from the midpoint of BC ends at A",
    C.distance(i.DA, isosceles.A) < 1e-6 && C.equalSidesAt(isosceles, 0.5).join("") === "A");
  const o = C.compute(C.start());
  check("the opening triangle names K, L and M only where more than 10 from a midpoint",
    ["A", "B", "C"].every((n) => C.footNamed(o["L" + n], o["M" + n]) === (C.distance(o["L" + n], o["M" + n]) > 10)));
}

done("spieker");
