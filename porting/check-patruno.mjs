#!/usr/bin/env node
"use strict";

/*
 * Logic test for patruno/patruno-core.js.
 *
 *   node porting/check-patruno.mjs
 *
 * Checked here:
 *  1. the applet's opening circle and its three starting points, the two
 *     checkboxes, the drag/reset moves and the two degenerate edges;
 *  2. a second, independent transcription of PatrunoCanvas.Compute, FindP,
 *     FindF, GetCircle and GeoSDoub.NearestPoint, compared with the core on a
 *     whole lattice of triangles and thousands of random ones;
 *  3. every claim on the cut-the-knot page on those same positions: P is the
 *     arc midpoint, PA = PB, PM is perpendicular to the longer chord, M splits
 *     the broken line A-C-B in half, and Patruno's proof steps FP = CP,
 *     FM = MC, AF = CL and ∠PAC = ∠PBC. Ties and near-degenerate edges get
 *     their own checks. No page claim turned out to be false.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("patruno/patruno-core.js", "PatrunoCore");
const sub = (p, q) => C.sub(p, q);
const dot = (p, q) => C.dot(p, q);
const dist = (p, q) => C.dist(p, q);
const cross = (p, q) => C.cross(p, q);
const near = (p, q, tol) =>
  Number.isFinite(p) && Number.isFinite(q) && Math.abs(p - q) <= tol;
const nearPt = (p, q, tol) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);

const W = C.WIDTH, H = C.HEIGHT;

/* ------------------------------- a second transcription of the applet's code */

/** PatrunoCanvas.init(): circle at the centre, three points at the bytecode angles. */
function appletInit() {
  const radius = (Math.min(W / 2, H / 2) * 3) / 5;
  const at = (angle) => ({ x: W / 2 + radius * Math.cos(angle), y: H / 2 + radius * Math.sin(angle) });
  return {
    A: at(Math.PI),
    B: at(-0.2),
    C: at(-0.8975979010256552),
    radius,
    center: { x: W / 2, y: H / 2 },
  };
}

/**
 * GeoSDoub.FindCircumcenter written as a 2x2 linear solve instead of the
 * applet's two line intersections, then GetCircle's mean radius.
 */
function appletCircle(a, b, c) {
  const rhs1 = (b.x ** 2 + b.y ** 2 - a.x ** 2 - a.y ** 2) / 2;
  const rhs2 = (c.x ** 2 + c.y ** 2 - a.x ** 2 - a.y ** 2) / 2;
  const m11 = b.x - a.x, m12 = b.y - a.y;
  const m21 = c.x - a.x, m22 = c.y - a.y;
  const det = m11 * m22 - m12 * m21;
  if (!det) return { center: { x: NaN, y: NaN }, radius: NaN };
  const center = {
    x: (rhs1 * m22 - rhs2 * m12) / det,
    y: (m11 * rhs2 - m21 * rhs1) / det,
  };
  const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
  return { center, radius };
}

/**
 * FindP written with a unit perpendicular and a quadratic in the parameter t.
 * The applet picks the intersection whose FindOrientation sign matches C;
 * here the same test is made with the cross product directly.
 */
function appletFindP(a, b, c, circle) {
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const along = sub(b, a);
  const len = Math.hypot(along.x, along.y);
  if (!len) return null;
  const u = { x: along.y / len, y: -along.x / len };
  const w = sub(mid, circle.center);
  const bq = dot(u, w);
  const disc = bq * bq - (dot(w, w) - circle.radius ** 2);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const options = [-bq + root, -bq - root].map((t) => ({
    x: mid.x + t * u.x, y: mid.y + t * u.y,
  }));
  const side = Math.sign(cross(along, sub(c, a)));
  return options.find((p) => Math.sign(cross(along, sub(p, a))) === side) || null;
}

/** NearestPoint written as a vector projection, with the same 0.1 early return. */
function appletFoot(p, k, c) {
  if (C.sqDist(k, p) < 0.1) return { ...p };
  const v = sub(c, k);
  const t = dot(v, sub(p, k)) / dot(v, v);
  return { x: k.x + t * v.x, y: k.y + t * v.y };
}

/** PatrunoCanvas.Compute, assembled from the pieces above. */
function appletCompute(a, b, c) {
  if (dist(a, b) < 1) return { noDraw: true };
  const circle = appletCircle(a, b, c);
  const P = appletFindP(a, b, c, circle);
  if (!P) return { noDraw: false, ok: false, circle, P };
  const ac = dist(a, c), bc = dist(b, c);
  const K = ac > bc ? a : b;
  const L = ac > bc ? b : a;
  const M = appletFoot(P, K, c);
  const scale = dist(c, K);
  const F = scale ? { x: K.x + (dist(c, L) / scale) * (c.x - K.x), y: K.y + (dist(c, L) / scale) * (c.y - K.y) } : null;
  const ok = [circle.center, P, M, F].every(C.finite) && Number.isFinite(circle.radius);
  return { noDraw: false, ok, circle, P, K, L, M, F, ac, bc };
}

/* ----------------------------------------------------------- fixed positions */

{
  const init = appletInit();
  const s = C.start();
  check("opening A matches init()", nearPt(s.A, init.A, 1e-12));
  check("opening B matches init()", nearPt(s.B, init.B, 1e-12));
  check("opening C matches init()", nearPt(s.C, init.C, 1e-12));
  check("opening circle is centred on the board", nearPt(C.compute(s).circle.center, init.center, 1e-9));
  check("opening radius is 3/5 of the half-height", near(C.compute(s).circle.radius, init.radius, 1e-9));
  check("opening picture is drawable", C.compute(s).ok === true && !C.compute(s).noDraw);
  check("names default on as in the second page embed", s.names === true);
  check("hint default off", s.hint === false);
  check("a fresh picture is not yet explored", C.result(s) === null);
  equal("the three vertex handles", C.legalMoves(s).filter((m) => m.type === "point").map((m) => m.name), C.HANDLES);
  equal("the two checkbox options", C.legalMoves(s).filter((m) => m.type === "option").map((m) => m.option), C.OPTIONS);
}

{
  const s = C.start();
  check("an unknown handle is refused", C.move(s, { type: "point", name: "X", point: s.A }) === null);
  check("an unknown option is refused", C.move(s, { type: "option", option: "mode" }) === null);
  check("a non-finite point is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null);
  check("a point off the board is clamped", (() => {
    const t = C.move(s, { type: "point", name: "A", point: { x: -5, y: 999 } });
    return t && t.A.x === C.EDGE && t.A.y === H - C.EDGE;
  })());
  check("options toggle both ways", (() => {
    const off = C.move(s, { type: "option", option: "names" });
    const back = C.move(off, { type: "option", option: "names" });
    return off.names === false && back.names === true;
  })());
  check("reset keeps the chosen options", (() => {
    const t = C.move(C.move(s, { type: "option", option: "hint" }), { type: "reset" });
    return t.hint === true && t.names === true && t.moves === 2 && nearPt(t.A, s.A, 1e-12);
  })());
  check("the first change marks the picture explored", C.result(C.move(s, { type: "point", name: "B", point: s.B })) === "done");
  check("no position can be won or lost", [s, C.move(s, { type: "reset" })].every((t) => !["win", "lose"].includes(C.result(t))));
}

/* ------------------------------------------------------------- degenerate art */

{
  const close = C.start({ A: { x: 100, y: 100 }, B: { x: 100.5, y: 100.5 }, C: { x: 220, y: 40 } });
  check("AB under one unit gives the applet's NoDraw", C.compute(close).noDraw === true && C.compute(close).ok === false);
  const tiny = C.start({ A: { x: 100, y: 100 }, B: { x: 100.9, y: 100.9 }, C: { x: 220, y: 40 } });
  check("a long-ish AB with both offsets under one unit has no arc midpoint", C.compute(tiny).noDraw === false && C.compute(tiny).ok === false);
  const atK = C.start({ A: { x: 100, y: 100 }, B: { x: 300, y: 100 }, C: { x: 100, y: 100 } });
  check("C on K gives no F", C.compute(atK).noDraw === false && C.compute(atK).ok === false);
  check("a non-finite state produces NoDraw", C.compute({ A: { x: NaN, y: 0 }, B: { x: 200, y: 100 }, C: { x: 0, y: 0 } }).noDraw === true);
}

/* ----------------- the whole lattice of triangles, plus random configurations */

const xs = [], ys = [];
for (let x = 20; x <= W - 20; x += 60) xs.push(x);
for (let y = 20; y <= H - 20; y += 60) ys.push(y);

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const cases = [];
for (const ax of xs) for (const ay of ys)
  for (const bx of xs) for (const by of ys)
    for (const cx of xs) for (const cy of ys)
      cases.push([{ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy }]);
for (let i = 0; i < 4000; i++) {
  cases.push([
    { x: rnd(2, W - 2), y: rnd(2, H - 2) },
    { x: rnd(2, W - 2), y: rnd(2, H - 2) },
    { x: rnd(2, W - 2), y: rnd(2, H - 2) },
  ]);
}

let valid = 0, skipped = 0;
const worst = Object.create(null);
const track = (name, v) => { if (!(name in worst) || v > worst[name]) worst[name] = v; return v; };

for (const [A, B, Cc] of cases) {
  const g = C.compute({ A, B, C: Cc });
  const a = appletCompute(A, B, Cc);
  if (g.noDraw || !g.ok || !a.ok || !C.finite(g.P) || !C.finite(a.P)) { skipped++; continue; }
  valid++;
  const scale = Math.max(1, Math.abs(A.x), Math.abs(A.y), Math.abs(B.x), Math.abs(B.y), Math.abs(Cc.x), Math.abs(Cc.y));
  const tol = 1e-7 * scale;
  const { P, M, K, L, F, circle } = g;
  const m = g.measurements;
  const vKC = sub(Cc, K);
  const tM = dot(sub(M, K), vKC) / dot(vKC, vKC);
  const tF = dot(sub(F, K), sub(M, K)) / dot(sub(M, K), sub(M, K));

  // The second transcription must give exactly the same construction.
  check("second transcription: circle centre", nearPt(circle.center, a.circle.center, tol));
  check("second transcription: circle radius", near(circle.radius, a.circle.radius, tol));
  check("second transcription: P", nearPt(P, a.P, tol));
  check("second transcription: M", nearPt(M, a.M, tol));
  check("second transcription: F", nearPt(F, a.F, tol));
  check("second transcription: longer chord endpoints", nearPt(K, a.K, 0) && nearPt(L, a.L, 0));

  // Every claim on the page, checked at this position.
  check("P lies on the circumcircle", track("P on circle", Math.abs(dist(P, circle.center) - circle.radius)) <= tol);
  check("P is equally far from A and B", track("PA - PB", Math.abs(m.ap - m.bp)) <= tol);
  check("P is on the same side of AB as C", Math.sign(cross(sub(B, A), sub(P, A))) === Math.sign(cross(sub(B, A), sub(Cc, A))));
  check("the foot uses the longer of AC and BC", (g.ac > g.bc) === (K === A));
  check("PM is perpendicular to that chord", track("foot perpendicular", Math.abs(m.footOnChord) / Math.max(1, dist(K, Cc))) <= tol);
  check("M lies between K and C", tM >= -1e-9 && tM <= 1 + 1e-9);
  check("F lies between K and M", tF >= -1e-9 && tF <= 1 + 1e-9);
  check("M halves the broken line A-C-B", track("KM - (MC + CL)", Math.abs(dist(K, M) - (dist(M, Cc) + dist(Cc, L)))) <= tol);
  check("AM = MC + BC when AC is the longer chord", !(g.ac > g.bc) || track("AM = MC + BC", Math.abs(m.am - (m.cm + m.bc))) <= tol);
  check("BM = MC + AC when BC is the longer chord", g.ac > g.bc || track("BM = MC + AC", Math.abs(m.bm - (m.cm + m.ac))) <= tol);
  check("Patruno: AF equals the other chord", track("AF - CL", Math.abs(m.af - m.cl)) <= tol);
  check("Patruno: FP equals CP", track("FP - CP", Math.abs(m.fp - m.pc)) <= tol);
  check("Patruno: FM equals MC", track("FM - MC", Math.abs(m.fm - m.cm)) <= tol);
  check("Patruno: angle PAC equals angle PBC", track("angle PAC - PBC", Math.abs(m.anglePAC - m.anglePBC)) <= tol);
  check("the NearestPoint 0.1 guard cannot fire here", C.sqDist(P, K) >= 0.1);
}

check("the lattice and random sweep actually ran", valid > 20000, `${valid} usable triangles`);
console.log(`     ${valid} triangles checked, ${skipped} degenerate or NoDraw skipped`);
console.log("     worst absolute residuals:", Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toExponential(2)])));

/* ------------------------------ named special cases and the opening numbers */

{
  const s = C.start();
  const g = C.compute(s);
  const m = g.measurements;
  check("the opening uses the AC branch", g.longer === "AC" && g.K === s.A && g.L === s.B);
  check("opening AM = MC + BC", near(m.am, m.cm + m.bc, 1e-9));
  check("opening AM = (AC + BC) / 2", near(m.am, (m.ac + m.bc) / 2, 1e-9));
  check("opening FM = MC", near(m.fm, m.cm, 1e-9));
  check("opening AF = BC", near(m.af, m.bc, 1e-9));
  check("opening FP = CP", near(m.fp, m.pc, 1e-9));
  check("opening angles PAC and PBC agree", near(m.anglePAC, m.anglePBC, 1e-9));
}

{
  // Isosceles at C: the strict '>' sends equal chords to the B branch, and
  // the theorem is still true with B and A exchanged.
  const tie = C.start({ A: { x: 110, y: 150 }, B: { x: 290, y: 150 }, C: { x: 200, y: 60 } });
  const g = C.compute(tie);
  check("equal chords go to the B branch", g.ok && g.longer === "BC" && g.K === tie.B && g.L === tie.A);
  check("the tie still splits the broken line", near(dist(g.K, g.M), dist(g.M, tie.C) + dist(tie.C, g.L), 1e-8));
  check("the tie still gives FM = MC", near(dist(g.F, g.M), dist(g.M, tie.C), 1e-8));
}

done("patruno");
