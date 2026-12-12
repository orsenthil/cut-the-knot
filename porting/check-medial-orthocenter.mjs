#!/usr/bin/env node
"use strict";

/*
 * Logic test for medial-orthocenter/medial-orthocenter-core.js.
 *
 *   node porting/check-medial-orthocenter.mjs
 *
 * What is checked, and how far:
 *  - the opening position and every state change (move, radius, tick boxes);
 *  - the page's claim (Altshiller-Court, Theorem 181): the six points where
 *    three equal circles about A, B, C cut the sides of the medial triangle
 *    are all one distance from the orthocenter. Tried on a grid of 1,200
 *    triangles with every whole radius 0..200, and on about 15,000 random ones;
 *  - the page's proof step HU^2 = AU^2 - AH*HD (signed), the equal products
 *    AH*HD = BH*HE = CH*HF, and its remark that four points are enough;
 *  - when a circle reaches its line: exactly when r >= half the altitude;
 *  - that the claim needs EQUAL circles (unequal radii break it);
 *  - the core against a second transcription of the applet's bytecode (class
 *    by class, with its own locals) and against closed formulas
 *    (H = A + B + C - 2O).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("medial-orthocenter/medial-orthocenter-core.js", "MedialOrthocenterCore");

const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (p, q) => p.x * q.x + p.y * q.y;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  check("a new picture is not yet explored", C.result(s) === null);
  equal("the scrollbar starts at 50", s.radius, 50);
  equal("range of the scrollbar", [C.RADIUS.min, C.RADIUS.max], [0, 200]);
  check("all three boxes start unticked", !s.showNames && !s.showStatement && !s.showHint);
  // Canvas.init(): centre of the canvas, radius min(w,h)/3, angles 60, 144, 36 degrees.
  const R = Math.min(C.VIEW.width, C.VIEW.height) / 3;
  const cx = C.VIEW.width / 2, cy = C.VIEW.height / 2;
  const want = {
    A: { x: cx + R * Math.cos(Math.PI / 3), y: cy - R * Math.sin(Math.PI / 3) },
    B: { x: cx + R * Math.cos(0.8 * Math.PI), y: cy + R * Math.sin(0.8 * Math.PI) },
    C: { x: cx + R * Math.cos(0.2 * Math.PI), y: cy + R * Math.sin(0.2 * Math.PI) },
  };
  for (const k of ["A", "B", "C"]) {
    check("opening corner " + k, dist(s[k], want[k]) < 1e-2, JSON.stringify(s[k]));
  }
  const m = C.moveVertex(s, "B", { x: 100, y: 100 });
  equal("a move changes only that corner", [m.A, m.C, m.B], [s.A, s.C, { x: 100, y: 100 }]);
  check("a move makes it explored", C.result(m) === "done");
  check("the old position is untouched", s.B.x !== 100 && s.moves === 0);
  equal("corners stay on the board", C.moveVertex(s, "A", { x: -50, y: 9999 }).A,
    { x: C.MARGIN, y: C.VIEW.height - C.MARGIN });
  equal("a bad corner name is ignored", C.moveVertex(s, "Z", { x: 1, y: 1 }), s);
  equal("radius is clamped high", C.setRadius(s, 999).radius, 200);
  equal("radius is clamped low", C.setRadius(s, -5).radius, 0);
  equal("radius is whole", C.setRadius(s, 12.6).radius, 13);
  equal("an unknown box is ignored", C.setOption(s, "showX", true), s);
  check("a box turns on", C.setOption(s, "showHint", true).showHint === true);
}

/* ------------------------------- 2. every case, where it is small enough */

// A grid of triangles: every corner on a 5x4 lattice of the board, all
// ordered triples with distinct non-collinear corners are far too many, so
// use corner positions on a 4x3 lattice (12 points -> 1,320 ordered triples).
const lattice = [];
for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
  lattice.push({ x: 40 + i * 140, y: 40 + j * 130 });
}
const triangles = [];
for (const A of lattice) for (const B of lattice) for (const C2 of lattice) {
  if (A === B || B === C2 || A === C2) continue;
  const area2 = (B.x - A.x) * (C2.y - A.y) - (B.y - A.y) * (C2.x - A.x);
  if (Math.abs(area2) < 1) continue; // a flat triangle has no orthocenter
  triangles.push({ A, B, C: C2 });
}

let tested = 0, equalSix = 0, equalFour = 0, noCircle = 0, hitsOnly1 = 0;
let worstSpread = 0, proofBad = 0, centreBad = 0, enableBad = 0, reachBad = 0, productBad = 0;
for (const t of triangles) {
  for (let r = 0; r <= 200; r += 1) {
    const s = { ...C.start({}), A: t.A, B: t.B, C: t.C, radius: r };
    const g = C.compute(s);
    tested++;
    // closed-form orthocenter: H = A + B + C - 2 O
    const O = C.circumcenter(t.A, t.B, t.C);
    const H = { x: t.A.x + t.B.x + t.C.x - 2 * O.x, y: t.A.y + t.B.y + t.C.y - 2 * O.y };
    if (!(near(g.H.x, H.x, 1e-6) && near(g.H.y, H.y, 1e-6))) productBad++;
    const alt = [[t.A, g.Ha, t.B, t.C], [t.B, g.Hb, t.C, t.A], [t.C, g.Hc, t.A, t.B]];
    // The circle at a vertex reaches the midline iff r >= half the altitude.
    const reaches = [g.U, g.V, g.W].map(Boolean);
    alt.forEach(([P, F], i) => {
      const half = dist(P, F) / 2;
      if (Math.abs(r - half) > 1e-6 && reaches[i] !== (r > half)) reachBad++;
    });
    check_all: {
      const pts = C.points(g);
      const cuts = g.cuts;
      if (cuts !== reaches.filter(Boolean).length) enableBad++;
      if (g.hasCircle !== (cuts >= 2)) enableBad++;
      if (cuts < 2) { if (cuts === 1) hitsOnly1++; noCircle++; break check_all; }
      const d = pts.map((q) => dist(g.H, q.p));
      const spread = (Math.max(...d) - Math.min(...d)) / Math.max(1, Math.max(...d));
      worstSpread = Math.max(worstSpread, spread);
      if (cuts === 3) equalSix++; else equalFour++;
      // proof: HU^2 = AU^2 - AH.HD, with the signed product as a dot product
      for (const [name, pair, i] of [["U", g.U, 0], ["V", g.V, 1], ["W", g.W, 2]]) {
        if (!pair) continue;
        const [P, F] = alt[i];
        const product = dot(sub(g.H, P), sub(F, g.H));
        for (const q of pair) {
          if (!near(sqd(g.H, q), r * r - product, 1e-6)) proofBad++;
        }
      }
      // the applet's circle is centred on H with radius the common distance
      if (g.circle && !(dist(g.circle.c, g.H) < 1e-3 * Math.max(1, d[0]) || d.some((x) => x < 1e-3))) centreBad++;
    }
  }
}
function sqd(p, q) { return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; }

check("grid covers many triangles", triangles.length > 1000, String(triangles.length));
check("grid covers every radius 0..200", tested === triangles.length * 201);
check("six equal distances whenever all three circles reach (Theorem 181)", equalSix > 5000 && worstSpread < 1e-6,
  `six=${equalSix} worst=${worstSpread}`);
check("four equal distances whenever only two circles reach", equalFour > 1000, String(equalFour));
check("the page's step HU^2 = AU^2 - AH.HD holds for every point", proofBad === 0, `${proofBad} bad`);
check("H equals A + B + C - 2O on every triangle", productBad === 0, `${productBad} bad`);
check("a circle reaches its line exactly when r > half the altitude", reachBad === 0, `${reachBad} bad`);
check("tick boxes follow: circle exists iff at least two circles cut", enableBad === 0, `${enableBad} bad`);
check("the applet's circle is centred at H", centreBad === 0, `${centreBad} bad`);
check("some positions have one cut only and no circle", hitsOnly1 > 100 && noCircle > hitsOnly1, `${hitsOnly1}/${noCircle}`);

/* The products AH.HD = BH.HE = CH.HF (the "property of the orthocenter"). */
{
  const rand = rng(20261212);
  let bad = 0, n = 0;
  for (let i = 0; i < 5000; i++) {
    const P = () => ({ x: 20 + rand() * 460, y: 20 + rand() * 300 });
    const A = P(), B = P(), Cc = P();
    const area2 = Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x));
    if (area2 < 400) continue;
    const g = C.compute({ ...C.start({}), A, B, C: Cc, radius: 100 });
    if (!g.hOk) continue;
    n++;
    const pa = dot(sub(g.H, A), sub(g.Ha, g.H));
    const pb = dot(sub(g.H, B), sub(g.Hb, g.H));
    const pc = dot(sub(g.H, Cc), sub(g.Hc, g.H));
    if (!(near(pa, pb, 1e-6) && near(pb, pc, 1e-6))) bad++;
  }
  check("AH.HD = BH.HE = CH.HF on 5,000 random triangles", n > 3000 && bad === 0, `n=${n} bad=${bad}`);
}

/* The page's remark: four points are enough, and the claim needs EQUAL circles. */
{
  const rand = rng(77);
  let broken = 0, tried = 0, fourCircle = 0, fourTried = 0;
  for (let i = 0; i < 4000; i++) {
    const P = () => ({ x: 30 + rand() * 440, y: 30 + rand() * 280 });
    const A = P(), B = P(), Cc = P();
    const area2 = Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x));
    if (area2 < 3000) continue;
    const g = C.compute({ ...C.start({}), A, B, C: Cc, radius: 90 });
    // Unequal radii: use the core's own line/circle routine with 3 different radii.
    const ra = 60 + rand() * 40, rb = 60 + rand() * 40, rc = 60 + rand() * 40;
    const U = C.lineCircle(g.Mb, g.Mc, A, ra), V = C.lineCircle(g.Mc, g.Ma, B, rb), W = C.lineCircle(g.Ma, g.Mb, Cc, rc);
    if (U && V && W && Math.abs(ra - rb) > 5 && Math.abs(rb - rc) > 5) {
      tried++;
      const d = [U[0], V[0], W[0]].map((q) => dist(g.H, q));
      if (Math.max(...d) - Math.min(...d) > 1e-3) broken++;
    }
    if (g.cuts === 2 && g.hOk) {
      fourTried++;
      const d = C.points(g).map((q) => dist(g.H, q.p));
      if (Math.max(...d) - Math.min(...d) < 1e-6 * Math.max(1, ...d)) fourCircle++;
    }
  }
  check("unequal radii break the equal distances (the circles must be equal)", tried > 200 && broken > tried * 0.95, `${broken}/${tried}`);
  check("four points from two circles already lie on a circle round H", fourTried > 200 && fourCircle === fourTried, `${fourCircle}/${fourTried}`);
}

/* ----------------------------- 3. the same answers as the applet's own method */

// A second transcription, class by class from the javap listing of
// GeoSDoub / MedialOrhocenterCanvas, with the bytecode's own locals.
class DoubPoint { constructor(x, y) { this.x = x; this.y = y; } }
const G = {
  SqDist: (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y),
  Dist: (a, b) => Math.sqrt(G.SqDist(a, b)),
  Intersect4(p0, p1, p2, p3) {
    const d4 = p0.y - p1.y, d6 = p1.x - p0.x, d8 = p0.x * p1.y - p0.y * p1.x;
    const d10 = p2.y - p3.y, d12 = p3.x - p2.x, d14 = p2.x * p3.y - p2.y * p3.x;
    const d16 = d6 * d14 - d12 * d8, d18 = d8 * d10 - d14 * d4, d20 = d4 * d12 - d10 * d6;
    if (Math.abs(d20) < 1) return new DoubPoint(NaN, NaN);
    return new DoubPoint(d16 / d20, d18 / d20);
  },
  FindCircumcenter(p0, p1, p2) {
    const l3 = new DoubPoint((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
    const l4 = new DoubPoint((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
    const l5 = new DoubPoint(l3.x + (p1.y - p0.y), l3.y - (p1.x - p0.x));
    const l6 = new DoubPoint(l4.x + (p2.y - p1.y), l4.y - (p2.x - p1.x));
    return G.Intersect4(l3, l5, l4, l6);
  },
  NearestPoint(p0, p1, p2) {
    const d3 = p2.x - p1.x, d5 = p2.y - p1.y;
    if (G.SqDist(p1, p0) < 0.1) return p0;
    const d7 = d3 * (p0.x - p1.x) + d5 * (p0.y - p1.y);
    const d9 = d7 / (d3 * d3 + d5 * d5);
    return new DoubPoint(p1.x + d3 * d9, p1.y + d5 * d9);
  },
  IntersectX(m1, m2, c, R) {
    const d2 = (m1.x - m2.x) / (m1.y - m2.y);
    const d4 = m2.x - d2 * m2.y;
    const d6 = d2 * d2 + 1;
    const d8 = d2 * (d4 - c.x) - c.y;
    const d10 = c.y * c.y + (d4 - c.x) * (d4 - c.x) - R * R;
    const d12 = d8 * d8 - d6 * d10;
    if (d12 < 0) return null;
    const d14 = Math.sqrt(d12);
    const d16 = (-d8 + d14) / d6, d18 = (-d8 - d14) / d6;
    return [new DoubPoint(d2 * d16 + d4, d16), new DoubPoint(d2 * d18 + d4, d18)];
  },
  IntersectY(m1, m2, c, R) {
    const d2 = (m1.y - m2.y) / (m1.x - m2.x);
    const d4 = m2.y - d2 * m2.x;
    const d6 = d2 * d2 + 1;
    const d8 = d2 * (d4 - c.y) - c.x;
    const d10 = c.x * c.x + (d4 - c.y) * (d4 - c.y) - R * R;
    const d12 = d8 * d8 - d6 * d10;
    if (d12 < 0) return null;
    const d14 = Math.sqrt(d12);
    const d16 = (-d8 + d14) / d6, d18 = (-d8 - d14) / d6;
    return [new DoubPoint(d16, d2 * d16 + d4), new DoubPoint(d18, d2 * d18 + d4)];
  },
  IntersectLC(m1, m2, c, R) {
    if (Math.abs(m1.y - m2.y) > 1) return G.IntersectX(m1, m2, c, R);
    if (Math.abs(m1.x - m2.x) > 1) return G.IntersectY(m1, m2, c, R);
    return null;
  },
};
function appletGetCircle3(p, q, r) {
  const c = G.FindCircumcenter(p, q, r);
  return { c, R: (G.Dist(c, p) + G.Dist(c, q) + G.Dist(c, r)) / 3 };
}
function appletGetCircle2(a, b) {
  if (G.Dist(a[0], a[1]) > G.Dist(b[0], b[1])) return appletGetCircle3(a[0], a[1], b[0]);
  return appletGetCircle3(a[0], b[1], b[0]);
}
function appletCompute(Ap, Bp, Cp, Radius) {
  const A = new DoubPoint(Ap.x, Ap.y), B = new DoubPoint(Bp.x, Bp.y), Cc = new DoubPoint(Cp.x, Cp.y);
  const mid = (p, q) => new DoubPoint((p.x + q.x) / 2, (p.y + q.y) / 2);
  const Ma = mid(B, Cc), Mb = mid(Cc, A), Mc = mid(A, B);
  const U = G.IntersectLC(Mb, Mc, A, Radius);
  const V = G.IntersectLC(Mc, Ma, B, Radius);
  const W = G.IntersectLC(Ma, Mb, Cc, Radius);
  const ok = (a) => a != null && !Number.isNaN(a[0].x);
  let circle;
  if (ok(U) && ok(V) && ok(W)) circle = appletGetCircle3(U[0], V[0], W[0]);
  else if (ok(U) && ok(V)) circle = appletGetCircle2(U, V);
  else if (ok(V) && ok(W)) circle = appletGetCircle2(V, W);
  else if (ok(W) && ok(U)) circle = appletGetCircle2(W, U);
  else circle = null;
  const Ha = G.NearestPoint(A, B, Cc), Hb = G.NearestPoint(B, Cc, A), Hc = G.NearestPoint(Cc, A, B);
  const h1 = G.Intersect4(A, Ha, B, Hb), h2 = G.Intersect4(B, Hb, Cc, Hc), h3 = G.Intersect4(Cc, Hc, A, Ha);
  const H = new DoubPoint((h1.x + h2.x + h3.x) / 3, (h1.y + h2.y + h3.y) / 3);
  return { U, V, W, circle, Ha, Hb, Hc, H, Ma, Mb, Mc };
}

{
  const same = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || a === b;
  const samePt = (p, q) => same(p.x, q.x) && same(p.y, q.y);
  let bad = 0, n = 0, circBad = 0, pairBad = 0;
  const rand = rng(424242);
  const cases = [];
  for (const t of triangles.filter((_, i) => i % 7 === 0)) for (let r = 0; r <= 200; r += 5) cases.push([t.A, t.B, t.C, r]);
  for (let i = 0; i < 6000; i++) {
    const P = () => ({ x: 10 + rand() * 480, y: 10 + rand() * 320 });
    cases.push([P(), P(), P(), Math.floor(rand() * 201)]);
  }
  for (const [A, B, Cc, r] of cases) {
    const a = appletCompute(A, B, Cc, r);
    const g = C.compute({ ...C.start({}), A, B, C: Cc, radius: r });
    n++;
    if (!(samePt(a.H, g.H) && samePt(a.Ha, g.Ha) && samePt(a.Hb, g.Hb) && samePt(a.Hc, g.Hc))) bad++;
    const ok = (p) => p != null && !Number.isNaN(p[0].x);
    for (const [x, y] of [[a.U, g.U], [a.V, g.V], [a.W, g.W]]) {
      if (ok(x) !== (y !== null)) { pairBad++; continue; }
      if (y && !(samePt(x[0], y[0]) && samePt(x[1], y[1]))) pairBad++;
    }
    const aHas = a.circle !== null;
    if (aHas !== g.hasCircle) circBad++;
    else if (aHas) {
      const ac = a.circle.c;
      const gc = g.circle;
      // The core reports a null circle for a NaN centre; the applet just draws nothing.
      if (Number.isNaN(ac.x)) { if (gc !== null) circBad++; }
      else if (!gc || !samePt(ac, gc.c) || !same(a.circle.R, gc.r)) circBad++;
    }
  }
  check("core matches the applet transcription (feet, H)", bad === 0 && n > 7000, `${bad}/${n}`);
  check("core matches the applet's intersection points exactly", pairBad === 0, `${pairBad} differ`);
  check("core matches the applet's chosen circle exactly", circBad === 0, `${circBad} differ`);
}

/* The applet's own opening picture: radius 50 is shorter than every half altitude. */
{
  const s = C.start({});
  const g = C.compute(s);
  check("opening picture: radius 50 reaches no line yet", g.cuts === 0 && !g.hasCircle);
  check("opening picture has an orthocenter", g.hOk);
  check("describe asks for a bigger radius at the start", /radius bigger/.test(C.describe(g)));
  // Growing the radius, the first circle to cut belongs to the shortest altitude.
  let r = 0;
  while (r <= 200 && C.compute(C.setRadius(s, r)).cuts === 0) r++;
  const half = Math.min(...[[g.A, g.Ha], [g.B, g.Hb], [g.C, g.Hc]].map(([p, q]) => dist(p, q))) / 2;
  check("the first cut appears at half the shortest altitude", r > half && r - half < 1, `r=${r} half=${half}`);
  const big = C.compute(C.setRadius(s, 200));
  check("at radius 200 all six points exist", big.cuts === 3);
  const d = C.points(big).map((q) => dist(big.H, q.p));
  check("at radius 200 the six distances agree", d.length === 6 && Math.max(...d) - Math.min(...d) < 1e-6);
  check("describe speaks of the circle around H", /orthocenter H/.test(C.describe(big)));
}

done("medial-orthocenter");
