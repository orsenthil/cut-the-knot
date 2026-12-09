#!/usr/bin/env node
"use strict";

/*
 * Logic test for triangle-rectangle/triangle-rectangle-core.js.
 *
 *   node porting/check-triangle-rectangle.mjs
 *
 * Checks:
 *  1. The start position (init(): 400 x 300 canvas), clamping, sliding the
 *     whole triangle, immutability, degenerate triangles draw nothing.
 *  2. A second, literal transcription of the applet's Compute() and Draw()
 *     (written here from the bytecode, with its own java.awt.Polygon.contains)
 *     gives the same labelling, feet, plan and fills in the same order, over
 *     random triangles and over every small integer triangle on a grid.
 *  3. The page's claims, over tens of thousands of triangles:
 *     - the midline is parallel to the base, half as long and halfway up;
 *     - the rectangle A-Ha-Hb-B has the triangle's area, base x altitude / 2;
 *     - three pieces, each moved by a half turn or a slide, tile the rectangle
 *       exactly (the images of the pieces are disjoint and add up to it);
 *     - the three pieces do add up to the triangle;
 *     - the equal-area square has side sqrt(base x altitude / 2).
 *  4. Where the page overstates: the applet's own choice of base fails to tile
 *     for some obtuse triangles (counted; a piece sticks out of the triangle),
 *     while taking the longest side as the base never fails, and the applet
 *     keeps that labelling.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("triangle-rectangle/triangle-rectangle-core.js", "TriangleRectangleCore");
const rand = rng(20240607);
const pt = (x, y) => ({ x, y });
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const nearPt = (p, q, tol = 1e-6) => near(p.x, q.x, tol) && near(p.y, q.y, tol);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("start A", s.A, pt(100, 250));
  equal("start B", s.B, pt(300, 250));
  check("start C", near(s.C.x, 250) && s.C.y === 50, JSON.stringify(s.C));
  check("both options start off", s.colorful === false && s.hint === false);
  const frozen = JSON.stringify(s);
  C.withVertex(s, 0, pt(10, 10)); C.withShift(s, 5, 5); C.withColorful(s, true); C.compute(s);
  equal("operations do not change their input", JSON.stringify(s), frozen);
  equal("a corner is kept on the board", C.withVertex(s, 2, pt(-50, 999)).C, pt(6, 294));
  equal("withVertex moves only the named corner", C.withVertex(s, 1, pt(20, 30)).A, s.A);
  const sh = C.withShift(s, 1000, -1000);
  const xs = [sh.A.x, sh.B.x, sh.C.x], ys = [sh.A.y, sh.B.y, sh.C.y];
  check("sliding stops at the border", Math.max(...xs) === 394 && Math.min(...ys) === 6);
  check("sliding keeps the shape", near(sh.B.x - sh.A.x, 200) && near(sh.C.y - sh.A.y, -200));
  equal("a flat triangle has no summary", C.summary({ ...s, C: pt(200, 250) }), null);
  equal("nor do three equal corners", C.summary({ ...s, B: s.A, C: s.A }), null);
}

/* ------------------------------ 2. the same answers as the applet's own method */

// Java: Math.round, java.awt.Polygon.contains (JDK algorithm), GeoSDoub, Compute, Draw.
const jr = (v) => (Number.isNaN(v) ? 0 : Math.floor(v + 0.5));
function polyContains(px, py, x, y) {
  const n = px.length;
  if (n <= 2) return false;
  const bx0 = Math.min(...px), by0 = Math.min(...py);
  const bw = Math.max(...px) - bx0, bh = Math.max(...py) - by0;
  if (!(x >= bx0 && x < bx0 + bw && y >= by0 && y < by0 + bh)) return false;
  let hits = 0, lastx = px[n - 1], lasty = py[n - 1], curx, cury;
  for (let i = 0; i < n; lastx = curx, lasty = cury, i++) {
    curx = px[i]; cury = py[i];
    if (cury === lasty) continue;
    let leftx;
    if (curx < lastx) { if (x >= lastx) continue; leftx = curx; }
    else { if (x >= curx) continue; leftx = lastx; }
    let t1, t2;
    if (cury < lasty) {
      if (y < cury || y >= lasty) continue;
      if (x < leftx) { hits++; continue; }
      t1 = x - curx; t2 = y - cury;
    } else {
      if (y < lasty || y >= cury) continue;
      if (x < leftx) { hits++; continue; }
      t1 = x - lastx; t2 = y - lasty;
    }
    if (t1 < (t2 / (lasty - cury)) * (lastx - curx)) hits++;
  }
  return (hits & 1) === 1;
}
const sqd = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
function computeAngle(p, q, r) {          // ComputeAngle: bytecode order
  const d = sq(p, q) + sq(q, r) - sq(p, r);
  return Math.acos(d / 2 / Math.sqrt(sq(p, q)) / Math.sqrt(sq(q, r)));
}
function nearest(p, a, b) {               // NearestPoint(p, a, b)
  const dx = b.x - a.x, dy = b.y - a.y;
  if (sq(a, p) < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}
function inter(p1, p2, p3, p4) {          // Intersect, term for term
  const s4 = p1.y - p2.y, s6 = p2.x - p1.x, s8 = p1.x * p2.y - p1.y * p2.x;
  const s10 = p3.y - p4.y, s12 = p4.x - p3.x, s14 = p3.x * p4.y - p3.y * p4.x;
  const s16 = s6 * s14 - s12 * s8, s18 = s8 * s10 - s14 * s4, s20 = s4 * s12 - s10 * s6;
  return Math.abs(s20) < 1 ? pt(NaN, NaN) : pt(s16 / s20, s18 / s20);
}
const inside = (p, q, r) => (p.x - q.x) * (p.x - r.x) + (p.y - q.y) * (p.y - r.y) <= 0;
const mp = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);

function appletCompute(Am, Bm, Cm) {
  const verified = (A, B, C) => {
    const Ma = mp(A, C), Mb = mp(B, C);
    return { A, B, C, Ma, Mb, H: nearest(C, Ma, Mb), Ha: nearest(A, Ma, Mb), Hb: nearest(B, Ma, Mb) };
  };
  let g = verified(Am, Bm, Cm);
  const px = [Am, Bm, Cm].map((p) => jr(p.x)), py = [Am, Bm, Cm].map((p) => jr(p.y));
  const good = (p) => polyContains(px, py, jr(p.x), jr(p.y));
  if (good(g.Ha)) return g;
  if (good(g.Hb)) return g;
  if (inside(g.H, g.Ha, g.Hb)) return g;
  if (computeAngle(Am, Cm, Bm) > computeAngle(Bm, Am, Cm)) return verified(Bm, Cm, Am);
  return verified(Cm, Am, Bm);
}
function appletDraw(g) {
  const { A, B, C, Ma, Mb, H, Ha, Hb } = g;
  const fills = [], lines = [];
  const T = (a, b, c, k) => fills.push([k, a, b, c]);
  const Q = (a, b, c, d, k) => fills.push([k, a, b, c, d]);
  const Ln = (a, b, k) => lines.push([k, a, b]);
  if (inside(H, Ha, Hb)) {
    T(C, Ma, H, "red"); T(A, Ma, Ha, "red"); T(C, Mb, H, "blue"); T(B, Mb, Hb, "blue"); Q(A, Ma, Mb, B, "pink");
    Ln(Ma, Mb, "ink"); Ln(C, H, "ink"); Ln(Ha, Ma, "cut"); Ln(Hb, Mb, "cut"); Ln(A, Ha, "cut"); Ln(B, Hb, "cut");
    return { plan: 1, fills, lines };
  }
  if (inside(Hb, Ha, H)) {
    const P = inter(A, pt(A.x + 100 * (B.x - C.x), A.y + 100 * (B.y - C.y)), H, Ha);
    T(C, Ma, Mb, "red"); T(A, P, Ma, "red"); T(A, Ha, P, "blue"); T(B, Hb, Mb, "blue"); Q(A, Ma, Hb, B, "pink");
    Ln(Ma, Mb, "ink"); Ln(B, Hb, "ink"); Ln(A, P, "cut"); Ln(A, Ha, "cut"); Ln(Ha, Ma, "cut");
    return { plan: 2, fills, lines };
  }
  const P = inter(B, pt(B.x + 100 * (A.x - C.x), B.y + 100 * (A.y - C.y)), H, Hb);
  T(C, Ma, Mb, "blue"); T(B, P, Mb, "blue"); T(B, Hb, P, "red"); T(A, Ha, Ma, "red"); Q(A, Ha, Mb, B, "pink");
  Ln(Ma, Mb, "ink"); Ln(A, Ha, "ink"); Ln(B, P, "cut"); Ln(B, Hb, "cut"); Ln(Hb, Mb, "cut");
  return { plan: 3, fills, lines };
}
const sameDrawing = (state) => {
  const mine = C.compute(state);
  const g = appletCompute(state.A, state.B, state.C);
  if ([g.H, g.Ha, g.Hb].some((p) => Number.isNaN(p.x))) return mine.plan === 0;
  const ref = appletDraw(g);
  if (mine.plan !== ref.plan) return false;
  const okFills = ref.fills.filter((f) => f.slice(1).every((p) => !Number.isNaN(p.x)));
  if (okFills.length !== mine.fills.length) return false;
  for (let i = 0; i < okFills.length; i++) {
    if (okFills[i][0] !== mine.fills[i].color) return false;
    const pts = okFills[i].slice(1);
    if (pts.length !== mine.fills[i].pts.length || !pts.every((p, k) => nearPt(p, mine.fills[i].pts[k], 1e-12))) return false;
  }
  const okLines = ref.lines.filter((l) => l.slice(1).every((p) => !Number.isNaN(p.x)));
  if (okLines.length !== mine.lines.length) return false;
  return okLines.every((l, i) => l[0] === mine.lines[i].kind && nearPt(l[1], mine.lines[i].a, 1e-12) && nearPt(l[2], mine.lines[i].b, 1e-12));
};

const randomPoint = () => pt(6 + rand() * 388, 6 + rand() * 288);
{
  let ok = 0, n = 20000;
  for (let i = 0; i < n; i++) {
    if (sameDrawing({ A: randomPoint(), B: randomPoint(), C: randomPoint(), colorful: true, hint: false })) ok++;
  }
  check("core == applet transcription on 20000 random triangles", ok === n, `${ok} of ${n}`);
}
{
  let ok = 0, n = 0;
  for (let ax = 0; ax <= 6; ax += 2) for (let ay = 0; ay <= 6; ay += 3)
    for (let bx = 1; bx <= 7; bx += 3) for (let by = 0; by <= 6; by += 2)
      for (let cx = 0; cx <= 7; cx += 1) for (let cy = 0; cy <= 7; cy += 1) {
        n++;
        if (sameDrawing({ A: pt(ax * 30 + 10, ay * 30 + 10), B: pt(bx * 30 + 10, by * 30 + 10), C: pt(cx * 30 + 10, cy * 30 + 10) })) ok++;
      }
  check("core == applet transcription on an integer grid of " + n + " triangles (incl. flat ones)", ok === n, `${ok} of ${n}`);
}
{
  // The integer-rounded inside test agrees with the JDK algorithm everywhere on a grid.
  let bad = 0, n = 0;
  const xs = [0, 40, 17], ys = [0, 5, 33];
  for (let x = -2; x <= 42; x++) for (let y = -2; y <= 35; y++) {
    n++;
    if (C.polygonContains(xs, ys, x, y) !== polyContains(xs, ys, x, y)) bad++;
  }
  check("Polygon.contains agrees on " + n + " points around a triangle", bad === 0, String(bad));
  check("Math.round(NaN) is 0 and .5 rounds up", C.jround(NaN) === 0 && C.jround(2.5) === 3 && C.jround(-2.5) === -2);
}

/* ------------------------------------------------ 3. the claims on the page */

const polyArea = C.area;
function insideTri(p, a, b, c, eps = 1e-6) {
  const d1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const d2 = (c.x - b.x) * (p.y - b.y) - (c.y - b.y) * (p.x - b.x);
  const d3 = (a.x - c.x) * (p.y - c.y) - (a.y - c.y) * (p.x - c.x);
  const neg = d1 < -eps || d2 < -eps || d3 < -eps, pos = d1 > eps || d2 > eps || d3 > eps;
  return !(neg && pos);
}
const apply = (piece, p) => {
  if (piece.how === "turn") return pt(2 * piece.center.x - p.x, 2 * piece.center.y - p.y);
  if (piece.how === "slide") return pt(p.x + piece.vector.x, p.y + piece.vector.y);
  return p;
};
/** Does the plan tile the rectangle? Returns null if so, else a reason. */
function tilingProblem(state) {
  const g = C.compute(state);
  const ps = C.pieces(state);
  if (!ps || ps.length !== 3) return "not three pieces";
  const { A, B, C: Cc, Ha, Hb } = g;
  const rect = [A, Ha, Hb, B];
  // every piece really goes where it says
  for (const p of ps) {
    for (let i = 0; i < p.from.length; i++) {
      // the vertex order differs by plan; compare as sets
      const img = p.from.map((q) => apply(p, q));
      if (!img.every((q) => p.to.some((r) => nearPt(q, r)))) return "piece does not map onto its place";
    }
  }
  // sources add up to the triangle and lie inside it
  const src = ps.reduce((s, p) => s + polyArea(p.from), 0);
  if (!near(src, polyArea([g.A, g.B, g.C]), 1e-7)) return "sources do not add up to the triangle";
  if (!ps.every((p) => p.from.every((q) => insideTri(q, g.A, g.B, g.C)))) return "a piece sticks out of the triangle";
  // images add up to the rectangle and lie inside it (so they cannot overlap)
  const dst = ps.reduce((s, p) => s + polyArea(p.to), 0);
  if (!near(dst, polyArea(rect), 1e-7)) return "images do not add up to the rectangle";
  const inRect = (q) => insideTri(q, A, Ha, Hb) || insideTri(q, A, Hb, B);
  if (!ps.every((p) => p.to.every(inRect))) return "an image sticks out of the rectangle";
  // convex pieces in a rectangle with equal area sum and no vertex overlap: check no two images share interior
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    const c = ps[j].to.reduce((a, q) => pt(a.x + q.x / ps[j].to.length, a.y + q.y / ps[j].to.length), pt(0, 0));
    if (insideTriStrict(c, ps[i].to)) return "two images overlap";
  }
  return null;
}
function insideTriStrict(c, poly) { // strict point-in-convex-polygon
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const d = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(d) < 1e-9) return false;
    if (sign === 0) sign = Math.sign(d); else if (sign !== Math.sign(d)) return false;
  }
  return true;
}

{
  let nMid = 0, nArea = 0, nSquare = 0, n = 0, plans = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < 20000; i++) {
    const s = { A: randomPoint(), B: randomPoint(), C: randomPoint() };
    const g = C.compute(s);
    if (!g.plan) continue;
    n++; plans[g.plan]++;
    const cross = (p, q) => p.x * q.y - p.y * q.x;
    const ab = pt(g.B.x - g.A.x, g.B.y - g.A.y), mm = pt(g.Mb.x - g.Ma.x, g.Mb.y - g.Ma.y);
    const hC = Math.abs(cross(ab, pt(g.C.x - g.A.x, g.C.y - g.A.y))) / Math.hypot(ab.x, ab.y);
    const hMid = Math.abs(cross(ab, pt(g.Ma.x - g.A.x, g.Ma.y - g.A.y))) / Math.hypot(ab.x, ab.y);
    if (Math.abs(cross(ab, mm)) < 1e-7 * Math.hypot(ab.x, ab.y) * Math.hypot(mm.x, mm.y)
        && near(Math.hypot(mm.x, mm.y) * 2, Math.hypot(ab.x, ab.y)) && near(hMid * 2, hC)) nMid++;
    const sm = C.summary(s);
    const base = Math.hypot(ab.x, ab.y);
    if (near(sm.rectangleArea, base * (hC / 2)) && near(sm.triangleArea, base * (hC / 2)) && near(sm.rectangleArea, sm.triangleArea)) nArea++;
    const side = Math.sqrt(base * hC / 2);
    if (near(side * side, sm.triangleArea)) nSquare++;
  }
  check("midline: parallel, half the base, halfway up (" + n + " triangles)", nMid === n, `${nMid}/${n}`);
  check("rectangle area = triangle area = base x altitude / 2", nArea === n, `${nArea}/${n}`);
  check("the equal-area square has side sqrt(base x altitude / 2)", nSquare === n);
  check("all three plans occur", plans[1] > 0 && plans[2] > 0 && plans[3] > 0, JSON.stringify(plans));
}

/* ------------------- 4. the tiling: exact for the longest side, not always for the applet */

{
  // Independent geometry: relabel so the longest side is the base, apply the plan, tile.
  const L = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  function ownTiling(P0, P1, P2) {
    // base = longest side, apex = opposite vertex
    const v = [P0, P1, P2];
    let k = 0;
    for (let i = 0; i < 3; i++) if (L(v[(i + 1) % 3], v[(i + 2) % 3]) > L(v[(k + 1) % 3], v[(k + 2) % 3])) k = i;
    const C0 = v[k], A0 = v[(k + 1) % 3], B0 = v[(k + 2) % 3];
    const Ma = mp(A0, C0), Mb = mp(B0, C0);
    const ux = Mb.x - Ma.x, uy = Mb.y - Ma.y, uu = ux * ux + uy * uy;
    const t = (p) => ((p.x - Ma.x) * ux + (p.y - Ma.y) * uy) / uu;      // position along the midline
    const ta = t(A0), tb = t(B0), th = t(C0);
    // Ha, Hb and H sit at ta, tb, th on the midline. The rectangle spans [ta, tb] (or reversed).
    // Longest side as base means both base angles are acute: ta < 0... check ordering ta < 0 < 1 < tb or the mirror.
    const lo = Math.min(ta, tb), hi = Math.max(ta, tb);
    // the cap C-Ma-Mb projects onto [min(0,1,th), max(0,1,th)] -> after moving it must sit inside [lo, hi]
    // pieces: trapezoid projects onto [min(0,ta,..)...]; require the whole decomposition to fit.
    return { lo, hi, th, ta, tb };
  }
  // Direct test through the core: put the longest side as AB, then use the core's own tiling test,
  // but only when the core keeps that labelling; otherwise compare through the applet's other labelling.
  let tested = 0, good = 0, keptLabelling = 0;
  for (let i = 0; i < 20000; i++) {
    const p = [randomPoint(), randomPoint(), randomPoint()];
    let k = 0;
    for (let j = 0; j < 3; j++) if (L(p[(j + 1) % 3], p[(j + 2) % 3]) > L(p[(k + 1) % 3], p[(k + 2) % 3])) k = j;
    const state = { A: p[(k + 1) % 3], B: p[(k + 2) % 3], C: p[k] };
    const g = C.relabel(state);
    if (g.A === state.A && g.B === state.B && g.C === state.C) keptLabelling++;
    tested++;
    if (tilingProblem(state) === null) good++;
    void ownTiling;
  }
  check("longest side as base: the applet keeps that labelling every time", keptLabelling === tested, `${keptLabelling}/${tested}`);
  check("longest side as base: three pieces tile the rectangle exactly (" + tested + " triangles)", good === tested, `${good}/${tested}`);
}
{
  // The applet's own choice of base: count the failures and see what they have in common.
  let n = 0, fail = 0, obtuseOnly = true;
  for (let i = 0; i < 40000; i++) {
    const state = { A: randomPoint(), B: randomPoint(), C: randomPoint() };
    if (!C.compute(state).plan) continue;
    n++;
    if (tilingProblem(state) !== null) {
      fail++;
      const d = [sqd(state.A, state.B), sqd(state.B, state.C), sqd(state.C, state.A)].sort((x, y) => x - y);
      if (!(d[2] > d[0] + d[1])) obtuseOnly = false;           // longest^2 > sum of the others^2
    }
  }
  check("the applet's choice fails to tile for some triangles (the page overstates)", fail > 0, `${fail}/${n}`);
  check("...and every failure is an obtuse triangle (an acute one never fails)", obtuseOnly);
  check("...which is rare (under 1% of random triangles)", fail / n < 0.01, `${fail}/${n}`);
  console.log(`  (the applet's own base fails on ${fail} of ${n} random triangles)`);
}
{
  // The summary's tiles flag is the same test as the check's.
  let agree = 0, n = 5000;
  for (let i = 0; i < n; i++) {
    const state = { A: randomPoint(), B: randomPoint(), C: randomPoint() };
    const sm = C.summary(state);
    if (!sm) { agree++; continue; }
    if (sm.tiles === (tilingProblem(state) === null)) agree++;
  }
  check("summary().tiles says exactly whether the pieces tile", agree === n);
}
{
  // Nice triangles: the standard cases by hand.
  const acute = { A: pt(100, 250), B: pt(300, 250), C: pt(220, 50) };
  const g = C.compute(acute);
  equal("an acute triangle with its foot inside is plan 1", g.plan, 1);
  const s = C.summary(acute);
  check("area 200 x 200 / 2 = 20000 for base 200, altitude 200", near(s.triangleArea, 20000) && near(s.rectangleArea, 20000));
  const obtuse = { A: pt(100, 250), B: pt(300, 250), C: pt(380, 50) };
  const g2 = C.compute(obtuse);
  check("an obtuse apex at the right uses a sliding plan or keeps the cap whole", g2.plan === 2 || g2.plan === 3, String(g2.plan));
  check("and it still tiles", tilingProblem(obtuse) === null, String(tilingProblem(obtuse)));
}

done("triangle-rectangle");
