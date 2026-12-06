#!/usr/bin/env node
"use strict";

/*
 * Logic test for squares-and-triangles-from-japan/squares-and-triangles-from-japan-core.js.
 *
 *   node porting/check-squares-and-triangles-from-japan.mjs
 *
 * (1) AssignABC, Compute, FindK, FormSquare, mouseDragged and the F test of
 * ShowNames are transcribed a second time from the bytecode, mutable fields
 * and all, and compared with the core on every placing of the three points on
 * a lattice (ties and coincidences included), on thousands of random level and
 * unlevel ones, and along long random drag sequences. The one intended
 * difference is checked too: where a tie leaves the applet with names that no
 * longer read left to right, the core re-sorts them. (2) Every statement on
 * the cut-the-knot page is tested on a lattice of side lengths a, b: the true
 * ones hold, and the ones with a and b exchanged (and the angle "CBJ") fail.
 * (3) Degenerate pictures give no NaN and an honest status line; (4) fit()
 * keeps the whole figure on the board.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "squares-and-triangles-from-japan/squares-and-triangles-from-japan-core.js",
  "SquaresAndTrianglesFromJapanCore");

/* ------------------------------------- the applet's methods, a second time */

function rotateJ(p0, p1, angle, s) {
  const c = Math.cos(angle), n = Math.sin(angle);
  return {
    x: p0.x + c * (p1.x - p0.x) - s * n * (p1.y - p0.y),
    y: p0.y + s * n * (p1.x - p0.x) + c * (p1.y - p0.y),
  };
}
function intersectJ(p0, p1, p2, p3) {
  const l4 = p0.y - p1.y, l6 = p1.x - p0.x, l8 = p0.x * p1.y - p0.y * p1.x;
  const l10 = p2.y - p3.y, l12 = p3.x - p2.x, l14 = p2.x * p3.y - p2.y * p3.x;
  const l16 = l6 * l14 - l12 * l8, l18 = l8 * l10 - l14 * l4, l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1.0) return { x: NaN, y: NaN };
  return { x: l16 / l20, y: l18 / l20 };
}

class Applet {
  constructor(w = 500, h = 450) {
    const cx = w / 2, u = w / 15, v = h / 6;
    this.Ap = { x: cx - 2.0 * u, y: h - v };
    this.Bp = { x: cx, y: this.Ap.y };
    this.Cp = { x: cx + 3.0 * u * Math.cos(1.0471975511965976), y: this.Ap.y };
    this.A = this.B = this.C = null;
    this.AssignABC();
  }
  AssignABC() {
    const { Ap, Bp, Cp } = this;
    const set = (a, b, c) => { this.A = a; this.B = b; this.C = c; };
    if (Ap.x < Bp.x && Bp.x < Cp.x) set(Ap, Bp, Cp);
    else if (Bp.x < Cp.x && Cp.x < Ap.x) set(Bp, Cp, Ap);
    else if (Cp.x < Ap.x && Ap.x < Bp.x) set(Cp, Ap, Bp);
    else if (Ap.x < Cp.x && Cp.x < Bp.x) set(Ap, Cp, Bp);
    else if (Cp.x < Bp.x && Bp.x < Ap.x) set(Cp, Bp, Ap);
    else if (Bp.x < Ap.x && Ap.x < Cp.x) set(Bp, Ap, Cp);
  }
  FormSquare(p0, p1) {
    return [rotateJ(p0, p1, 1.5707963267948966, -1), rotateJ(p1, p0, 1.5707963267948966, 1)];
  }
  Compute() {
    this.AssignABC();
    const { A, B, C: Cc } = this;
    this.X = { x: A.x - (Cc.x - B.x), y: A.y };
    this.Y = { x: Cc.x + (B.x - A.x), y: Cc.y };
    [this.D, this.E] = this.FormSquare(this.X, A);
    [this.H, this.I] = this.FormSquare(Cc, this.Y);
    const par = (p, q, r) => ({ x: p.x + 100.0 * (q.x - r.x), y: p.y + 100.0 * (q.y - r.y) });
    this.K = intersectJ(this.E, par(this.E, B, this.H), this.H, par(this.H, B, this.E));
    [this.R, this.M] = this.FormSquare(this.D, this.K);
    [this.N, this.S] = this.FormSquare(this.K, this.I);
    let s1 = { x: this.E.x + 200.0, y: this.E.y };
    const s2 = { x: this.H.x + 200.0, y: this.H.y };
    let s3 = { x: this.K.x, y: this.K.y + 200.0 };
    this.G = intersectJ(this.K, s3, this.H, s2);
    this.F = intersectJ(this.K, s3, this.E, s1);
    s3 = { x: this.K.x + 200.0, y: this.K.y };
    const s4 = { x: this.M.x, y: this.M.y + 200.0 };
    const s5 = { x: this.N.x, y: this.N.y + 200.0 };
    this.J = intersectJ(this.K, s3, this.M, s4);
    this.L = intersectJ(this.K, s3, this.N, s5);
    return this;
  }
  drag(which, x, y) {
    const P = this[which];
    P.x = x; P.y = y;
    if (P === this.A) { this.C.y = this.A.y; this.B.y = this.A.y; }
    else if (P === this.B) { this.A.y = this.B.y; this.C.y = this.B.y; }
    else if (P === this.C) { this.B.y = this.C.y; this.A.y = this.C.y; }
  }
}

const NAMES = ["A", "B", "C", "X", "Y", "D", "E", "H", "I", "K", "R", "M", "N", "S", "F", "G", "J", "L"];
const near = (p, q, t = 1e-6) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x)) || Math.hypot(p.x - q.x, p.y - q.y) <= t;
const HANDLE = { Ap: "P", Bp: "Q", Cp: "R" };
const inOrder = (a) => a.A.x <= a.B.x && a.B.x <= a.C.x;

function same(applet, g) {
  return NAMES.find((n) => !near(applet[n], g[n])) || "";
}

/* ------------------------------------------------------- 1. the opening */

{
  const a = new Applet().Compute(), s = C.start(), g = C.compute(s);
  check("opening figure equals the applet's", same(a, g) === "", same(a, g));
  equal("opening AB and BC", [Math.round(g.a * 1000), Math.round(g.b * 1000)], [66667, 50000]);
  equal("both boxes start unticked, nothing explored",
    [s.names, s.hint, s.explored, C.result(s)], [false, false, false, null]);
  check("the opening figure is on the board",
    NAMES.every((n) => g[n].x > 0 && g[n].x < C.WIDTH && g[n].y > 0 && g[n].y < C.HEIGHT));
}

/* ---------------- 2. the same figure as the applet, everywhere we can try */

{
  const xs = [100, 150, 150.001, 200, 250, 300, 400];
  let n = 0, stale = 0, bad = "", unsorted = "";
  for (const p of xs) for (const q of xs) for (const r of xs) for (const y of [200, 375]) {
    const a = new Applet();
    // From the opening names, so a tie keeps A, B, C = Ap, Bp, Cp.
    a.Ap.x = p; a.Bp.x = q; a.Cp.x = r;
    a.Ap.y = a.Bp.y = a.Cp.y = y;
    a.Compute();
    const g = C.compute({ handles: { P: { x: p, y }, Q: { x: q, y }, R: { x: r, y } }, order: ["P", "Q", "R"] });
    if (inOrder(a)) {
      const diff = same(a, g);
      if (diff && !bad) bad = `${p},${q},${r},${y}: ${diff}`;
      n++;
    } else {
      if (!(g.a >= 0 && g.b >= 0 && g.a * g.b === 0) && !unsorted) unsorted = `${p},${q},${r}`;
      stale++;
    }
  }
  check(`${n} lattice placings, ties included, match the applet`, bad === "", bad);
  check(`${stale} ties where the applet's old names run backwards: the core re-sorts them`,
    stale > 0 && unsorted === "", unsorted);
}

{
  const r = rng(11);
  let bad = "";
  for (let i = 0; i < 4000; i++) {
    const a = new Applet();
    for (const k of ["Ap", "Bp", "Cp"]) { a[k].x = r() * 900 - 200; a[k].y = i % 2 ? 300 : r() * 450; }
    a.Compute();
    const handles = { P: { ...a.Ap }, Q: { ...a.Bp }, R: { ...a.Cp } };
    const g = C.compute({ handles, order: ["P", "Q", "R"] });
    const diff = same(a, g);
    if (diff && !bad) bad = `case ${i}: ${diff}`;
  }
  check("4000 random placings, level and not, match the applet", bad === "", bad);
}

{
  const r = rng(29);
  let bad = "", ties = 0, compared = 0;
  const grid = () => 60 + 20 * Math.floor(r() * 20);
  for (let run = 0; run < 400; run++) {
    const a = new Applet().Compute();
    let s = C.start();
    for (let step = 0; step < 40; step++) {
      const which = ["Ap", "Bp", "Cp"][Math.floor(r() * 3)];
      const x = grid(), y = grid();
      a.drag(which, x, y);
      a.Compute();
      s = C.move(s, { type: "point", name: HANDLE[which], point: { x, y } });
      const g = C.compute(s);
      if (g.a === 0 || g.b === 0) ties++;
      // Once the applet's names have run backwards the two histories differ.
      if (!inOrder(a)) break;
      compared++;
      const diff = same(a, g);
      if (diff && !bad) bad = `run ${run} step ${step}: ${diff}`;
    }
  }
  check(`${compared} drags, with levelling and old names kept on ties, match the applet`,
    bad === "" && compared > 3000, bad || String(compared));
  check("the drag runs did meet ties", ties > 100, String(ties));
}

/* ------------------------------------------------ 3. the page's statements */

const figure = (a, b, x = 200, y = 380) => C.compute({
  handles: { P: { x, y }, Q: { x: x + a, y }, R: { x: x + a + b, y } }, order: ["P", "Q", "R"],
});
const d = C.distance;
const close = (u, v) => Math.abs(u - v) <= 1e-6 * Math.max(1, Math.abs(v));
const angle = (v, p, q) => Math.acos(Math.max(-1, Math.min(1,
  ((p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)) / (d(v, p) * d(v, q))))) * 180 / Math.PI;
const sides = (t) => [d(t[0], t[1]), d(t[1], t[2]), d(t[2], t[0])].sort((u, v) => u - v);
const congruent = (s, t) => sides(s).every((v, i) => close(v, sides(t)[i]));
const isSquare = (q) => {
  const e = q.map((p, i) => d(p, q[(i + 1) % 4]));
  return e.every((v) => close(v, e[0])) && close(d(q[0], q[2]), e[0] * Math.SQRT2) &&
    close(d(q[1], q[3]), e[0] * Math.SQRT2);
};

const pairs = [];
for (let a = 3; a <= 150; a += 3) for (let b = 3; b <= 150; b += 3) pairs.push([a, b]);

function claim(label, test) {
  const failed = pairs.find(([a, b]) => !test(figure(a, b), a, b));
  check(`${label} (${pairs.length} pairs a, b)`, !failed, `fails at a, b = ${failed}`);
}

claim("five squares are arranged, with sides b, a, root(a2+b2), DK and KI", (g, a, b) =>
  g.squares.length === 5 && g.squares.every(isSquare) && close(d(g.X, g.A), b) &&
  close(d(g.C, g.Y), a) && close(d(g.B, g.E) ** 2, a * a + b * b));
claim("angles ABE and CBH are complementary", (g) =>
  close(angle(g.B, g.A, g.E) + angle(g.B, g.C, g.H), 90));
claim("triangles ABE and BCH are congruent", (g) => congruent([g.A, g.B, g.E], [g.B, g.C, g.H]));
claim("CY = CH = AB = a and XA = AE = BC = b", (g, a, b) =>
  [d(g.C, g.Y), d(g.C, g.H), d(g.A, g.B)].every((v) => close(v, a)) &&
  [d(g.X, g.A), d(g.A, g.E), d(g.B, g.C)].every((v) => close(v, b)));
claim("triangles EFK and GHK are congruent to ABE and BCH", (g) =>
  [[g.E, g.F, g.K], [g.G, g.H, g.K], [g.B, g.C, g.H]].every((t) => congruent(t, [g.A, g.B, g.E])));
claim("true lengths: EF = GK = b and FK = GH = a", (g, a, b) =>
  close(d(g.E, g.F), b) && close(d(g.G, g.K), b) && close(d(g.F, g.K), a) && close(d(g.G, g.H), a));
claim("true lengths: DF = 2b and GI = 2a", (g, a, b) => close(d(g.D, g.F), 2 * b) && close(d(g.G, g.I), 2 * a));
claim("triangles DFK and JKM are congruent, as are GIK and KLN", (g) =>
  congruent([g.D, g.F, g.K], [g.J, g.K, g.M]) && congruent([g.G, g.I, g.K], [g.K, g.L, g.N]));
claim("JK = FK, JM = DF, KL = GK, LN = GI", (g) =>
  close(d(g.J, g.K), d(g.F, g.K)) && close(d(g.J, g.M), d(g.D, g.F)) &&
  close(d(g.K, g.L), d(g.G, g.K)) && close(d(g.L, g.N), d(g.G, g.I)));
claim("true lengths: JK = a, JM = 2b, KL = b, LN = 2a", (g, a, b) =>
  close(d(g.J, g.K), a) && close(d(g.J, g.M), 2 * b) && close(d(g.K, g.L), b) && close(d(g.L, g.N), 2 * a));

{
  // The page's letters the other way round: right only when a = b.
  const wrong = [
    ["EF = a", (g, a) => close(d(g.E, g.F), a)], ["FK = b", (g, a, b) => close(d(g.F, g.K), b)],
    ["DF = 2a", (g, a) => close(d(g.D, g.F), 2 * a)], ["GI = 2b", (g, a, b) => close(d(g.G, g.I), 2 * b)],
    ["JK = b", (g, a, b) => close(d(g.J, g.K), b)], ["JM = 2a", (g, a) => close(d(g.J, g.M), 2 * a)],
    ["KL = a", (g, a) => close(d(g.K, g.L), a)], ["LN = 2b", (g, a, b) => close(d(g.L, g.N), 2 * b)],
  ];
  for (const [label, test] of wrong) {
    check(`the page's "${label}" holds exactly when a = b`,
      pairs.every(([a, b]) => test(figure(a, b), a, b) === (a === b)));
  }
  check('the page\'s "angles ABE and CBJ are complementary" is false (J is a hint point)',
    pairs.filter(([a, b]) => {
      const g = figure(a, b);
      return close(angle(g.B, g.A, g.E) + angle(g.B, g.C, g.J), 90);
    }).length === 0);
}

claim("Solution 1: KMN = JMNL - JKM - KLN, with J, K, L on one line", (g) => {
  const s = C.areas(g);
  return close(s.KMN, s.JMNL - s.JKM - s.KLN) && close(g.J.y, g.K.y) && close(g.L.y, g.K.y) &&
    g.J.x < g.K.x && g.K.x < g.L.x;
});
claim("Solution 1's arithmetic: (a+b)(2a+2b)/2 - ab - ab = a2 + b2", (g, a, b) => {
  const s = C.areas(g);
  return close(s.JMNL, (a + b) * (2 * a + 2 * b) / 2) && close(s.JKM, a * b) && close(s.KLN, a * b);
});
claim("Solution 2: ABE, DEK, BCH, KHI each have area ab/2", (g, a, b) => {
  const s = C.areas(g);
  return [s.ABE, s.DEK, s.BCH, s.KHI].every((v) => close(v, a * b / 2));
});
claim("Solution 2: KMN = DIK = DXYIK - DXYI", (g, a, b) => {
  const s = C.areas(g);
  return close(s.KMN, s.DIK) && close(s.DIK, s.DXYIK - s.DXYI) &&
    close(s.DXYIK, 2 * a * a + 2 * b * b + 2 * a * b) && close(s.DXYI, (2 * a + 2 * b) * (a + b) / 2);
});
claim("the theorem: area KMN = area BEKH = a2 + b2", (g, a, b) => {
  const s = C.areas(g);
  return close(s.KMN, a * a + b * b) && close(s.BEKH, a * a + b * b);
});

{
  const r = rng(5);
  let bad = 0;
  for (let i = 0; i < 3000; i++) {
    const handles = {};
    for (const n of C.HANDLES) handles[n] = { x: r() * 800 - 100, y: r() * 450 };
    const g = C.compute({ handles, order: ["P", "Q", "R"] });
    const s = C.areas(g);
    if (!close(s.KMN, s.BEKH) || !close(s.KMN, s.DIK)) bad++;
  }
  check("KMN = BEKH = DIK even for unlevel points (only the applet's drag levels them)", bad === 0, String(bad));
}

/* ---------------------------------------------------- 4. degenerate cases */

{
  const level = (p, q, r) => ({ handles: { P: { x: p, y: 300 }, Q: { x: q, y: 300 }, R: { x: r, y: 300 } },
    order: ["P", "Q", "R"] });
  for (const [label, s] of [["A on B", level(200, 200, 280)], ["B on C", level(200, 280, 280)],
    ["a sliver", level(200, 200.001, 300)]]) {
    const g = C.compute(s), t = C.areas(g);
    check(`${label}: finite figure, equal areas, honest status`,
      g.wellFormed && NAMES.every((n) => C.finite(g[n])) && close(t.KMN, t.BEKH) &&
      /the same\.$/.test(C.describe(s)), C.describe(s));
  }
  check("a tie is mentioned", /share a spot/.test(C.describe(level(200, 200, 280))));
  check("a sliver is not called a tie", !/share a spot/.test(C.describe(level(200, 200.001, 300))));
  const one = level(250, 250, 250);
  check("all three in one spot: the applet's NaN K is reported, not drawn",
    !C.compute(one).wellFormed && /one spot/.test(C.describe(one)) && !/NaN/.test(C.describe(one)));
}

{
  const g = (a, b) => C.namesShown(figure(a, b), true);
  check("F is named only when F and G are more than 10 units apart",
    g(60, 50).indexOf("F") < 0 && g(60, 49.9).indexOf("F") >= 0 && g(50, 50).indexOf("F") < 0 &&
    g(40, 80).indexOf("F") >= 0);
  check("without the hint J, L, F, G are not named",
    ["J", "L", "F", "G"].every((n) => C.namesShown(figure(80, 40), false).indexOf(n) < 0));
}

/* --------------------------------------------- 5. moves, and the board fit */

{
  const s = C.start(), frozen = JSON.stringify(s);
  const t = C.move(s, { type: "option", option: "hint", value: true });
  check("ticking a box explores without changing the old position",
    t.hint && C.result(t) === "done" && JSON.stringify(s) === frozen);
  equal("reset returns the opening picture", C.move(t, { type: "reset" }), s);
  equal("bad moves are refused", [
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 1 } }),
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 1 } }),
    C.move(s, { type: "option", option: "zoom", value: 1 }),
    C.move(s, { type: "jump" }),
  ], [null, null, null, null]);
  check("every legal move is accepted", C.legalMoves(s).every((m) => C.move(s, m)));
}

{
  const r = rng(77);
  let s = C.start(), bad = "";
  for (let i = 0; i < 20000; i++) {
    const name = C.HANDLES[Math.floor(r() * 3)];
    const want = { x: r() * 1400 - 450, y: r() * 1000 - 300 };
    s = C.move(s, { type: "point", name, point: C.fit(s, name, want) });
    const g = C.compute(s);
    if (!g.wellFormed) continue;
    const off = NAMES.find((n) => g[n].x < C.MARGIN - 1e-6 || g[n].x > C.WIDTH - C.MARGIN + 1e-6 ||
      g[n].y < C.MARGIN - 1e-6 || g[n].y > C.BASE_MAX + 1e-6);
    if (off && !bad) bad = `drag ${i}: ${off} at ${g[off].x}, ${g[off].y}`;
  }
  check("20000 wild drags through fit() keep every point of the figure on the board", bad === "", bad);
  const o = C.start();
  const want = { x: o.handles.P.x - 5, y: 300 };
  equal("a drag with room to spare is not altered", C.fit(o, "P", want), want);
}

done("squares-and-triangles-from-japan");
