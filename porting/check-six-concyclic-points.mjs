#!/usr/bin/env node
"use strict";

/*
 * Logic test for six-concyclic-points/six-concyclic-points-core.js.
 *
 *   node porting/check-six-concyclic-points.mjs
 *
 * A second transcription of the applet's init, Compute and UpgradePoints is
 * written here straight from the byte code, with different arithmetic (Cramer's
 * rule for the circumcentre, a foot-and-half-chord construction for circle and
 * line), and compared with the core over a grid of drawings, tens of thousands
 * of random ones and long random drag sequences. Then every statement of the
 * cut-the-knot page "Six Concyclic Points" is tested: the theorem, P as radical
 * centre, the three chains of equal powers, the radical-axis step of the proof,
 * the IMO 2008 problem it generalises and the nine-point-circle remark. Where
 * the page says too much ("any point P", "intersect sides"), the cases that
 * fail are pinned down.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("six-concyclic-points/six-concyclic-points-core.js", "SixConcyclicPointsCore");

const pt = (x, y) => ({ x, y });
const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
const add = (p, q) => pt(p.x + q.x, p.y + q.y);
const mul = (p, k) => pt(p.x * k, p.y * k);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (a) => Math.hypot(a.x, a.y);
const gap = (p, q) => len(sub(p, q));
const mid = (p, q) => mul(add(p, q), 0.5);
const power = (x, o) => gap(x, o) ** 2 - o.r ** 2;
const near = (a, b, eps) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

const random = rng(20081);
for (let i = 0; i < 20; i++) random();
const between = (lo, hi) => lo + random() * (hi - lo);

/* ------------------------------------------- the reference transcription */

/** GetCircle: Cramer's rule on |o−a| = |o−b| = |o−c|; the applet's |det| < 1. */
function refCircle(a, b, c) {
  const u = sub(b, a), v = sub(c, b);
  const det = cross(u, v);
  if (!(Math.abs(det) >= 1)) return null;
  const e = dot(u, mid(a, b)), f = dot(v, mid(b, c));
  const o = pt((e * v.y - f * u.y) / det, (u.x * f - v.x * e) / det);
  return { x: o.x, y: o.y, r: (gap(o, a) + gap(o, b) + gap(o, c)) / 3 };
}

/** Intersect(circle, line): foot of the centre, then half a chord each way. */
function refChord(o, a, b) {
  const steep = Math.abs(a.y - b.y) > 1;
  if (!steep && !(Math.abs(a.x - b.x) > 1)) return null;
  const d = mul(sub(b, a), 1 / gap(a, b));
  const foot = add(a, mul(d, dot(sub(o, a), d)));
  const h2 = o.r * o.r - gap(o, foot) ** 2;
  if (h2 < 0) return null;
  const pair = [add(foot, mul(d, Math.sqrt(h2))), sub(foot, mul(d, Math.sqrt(h2)))];
  const key = steep ? "y" : "x";
  if (pair[0][key] < pair[1][key]) pair.reverse();
  return pair;
}

/** Compute(), literally: GetCircle(P,S[i],S[i+1]), Intersect(side i), GetCircle. */
function refCompute(P, A, S) {
  const circles = [], X = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    circles[i] = refCircle(P, S[i], S[j]);
    X[i] = circles[i] ? refChord(circles[i], A[i], A[j]) : null;
  }
  const common = X[0] && X[1] && X[2] ? refCircle(X[0][0], X[1][0], X[2][0]) : null;
  return { circles, X, common };
}

/** A position built directly (compute works on any points). */
function place(A, B, C_, P, t) {
  const s = { A, B, C: C_, P, t: t.slice(), showNames: false, moves: 0, explored: false };
  C.CEVIAN.forEach((n, i) => { s[n] = C.along(s[C.CORNERS[i]], P, t[i]); });
  return s;
}
const parts = (s) => [s.P, [s.A, s.B, s.C], [s.Ap, s.Bp, s.Cp]];

function compare(s) {
  const got = C.compute(s), ref = refCompute(...parts(s));
  for (let i = 0; i < 3; i++) {
    const a = got.circles[i], b = ref.circles[i];
    if (!a !== !b) return "circle existence " + i;
    if (a && !(near(a.x, b.x, 1e-6) && near(a.y, b.y, 1e-6) && near(a.r, b.r, 1e-6))) return "circle " + i;
    const p = got.crossings[i], q = ref.X[i];
    if (!p !== !q) {
      // only a tangency may be decided differently by two roundings
      const side = C.CIRCLES[i].side.map((k) => parts(s)[1][k]);
      const d = Math.abs(cross(sub(side[1], side[0]), sub(a, side[0]))) / gap(...side);
      if (!near(d, a.r, 1e-6)) return "crossing existence " + i;
      return "";
    }
    if (p) {
      const tol = 1e-5 * Math.max(1, a.r);
      if (gap(p[0], q[0]) > tol || gap(p[1], q[1]) > tol) return "crossing " + i;
    }
  }
  if (got.common && ref.common) {
    if (got.common.r < 2000 && !(gap(got.common, ref.common) < 0.05 &&
        Math.abs(got.common.r - ref.common.r) < 0.05)) return "common circle";
  } else if (!got.common !== !ref.common) {
    const X = ref.X;
    if (!X.every(Boolean)) return "";
    const area = Math.abs(cross(sub(X[1][0], X[0][0]), sub(X[2][0], X[1][0])));
    if (Math.abs(area - 1) > 1e-3) return "common existence";
  }
  return "";
}

const noNaN = (v) => {
  if (typeof v === "number") return Number.isFinite(v);
  if (v && typeof v === "object") return Object.values(v).every(noNaN);
  return true;
};

/* ------------------------------------------------- 1. the opening picture */

const s0 = C.start({});
{
  const ctr = pt(250, 271); // (500/2, 418·13/20), radius 418/2 = 209
  equal("the board is the applet's canvas", C.VIEW, { width: 500, height: 418 });
  equal("P starts at the centre of the corners' circle", s0.P, ctr);
  check("A, B, C start on that circle at 22.5°, 270° and 160°",
    [Math.PI / 8, 1.5 * Math.PI, (8 * Math.PI) / 9].every((a, i) =>
      gap(s0[C.CORNERS[i]], add(ctr, pt(209 * Math.cos(a), 209 * Math.sin(a)))) < 1e-9));
  check("A′ B′ C′ start 30%, 40% and 50% of the way from the corner to P",
    [0.3, 0.4, 0.5].every((t, i) =>
      near(gap(s0[C.CORNERS[i]], s0[C.CEVIAN[i]]), 209 * t, 1e-9)));
  check("names start off, as in the page's first applet", s0.showNames === false);
  check("nothing is explored yet", C.result(s0) === null);
  const d = C.compute(s0);
  check("all six points exist and lie on one circle",
    d.points.length === 6 && d.common && d.error < 1e-8 && d.offBoard === 0, String(d.error));
  equal("the crossing points are named as in ShowNames", d.points.map((p) => p.name),
    ["C1", "C2", "A1", "A2", "B1", "B2"]);
  check("point 1 of each side is the lower one on the screen",
    d.crossings.every((p) => p[0].y > p[1].y));
}

/* -------------------------------- 2. the core against the transcription */

{
  let bad = "", n = 0;
  const ts = [-0.5, 0, 0.3, 0.7, 1, 1.4];
  const grid = [pt(20, 30), pt(250, 62), pt(250, 271), pt(443, 351), pt(54, 342), pt(250, 346), pt(480, 400)];
  for (const P of grid) for (const a of ts) for (const b of ts) for (const c of ts) {
    n++;
    bad = bad || compare(place(s0.A, s0.B, s0.C, P, [a, b, c]));
  }
  check(`grid of ${n} drawings agrees with the transcription`, bad === "", bad);
}
const anyPoint = () => pt(between(8, 492), between(8, 410));
{
  let bad = "";
  for (let k = 0; k < 40000 && !bad; k++) {
    bad = compare(place(anyPoint(), anyPoint(), anyPoint(), anyPoint(),
      [between(-1, 2), between(-1, 2), between(-1, 2)]));
  }
  check("40,000 random drawings agree with the transcription", bad === "", bad);
}
{
  // UpgradePoints, literally, against withPoint over long drag sequences.
  let worst = 0, worstT = 0, jumps = 0;
  for (let run = 0; run < 300; run++) {
    let s = C.start({});
    const A = [s.A, s.B, s.C].map(C.copy), S = [s.Ap, s.Bp, s.Cp].map(C.copy);
    let P = C.copy(s.P);
    const coef = [0.3, 0.4, 0.5];
    for (let step = 0; step < 60; step++) {
      const k = Math.floor(random() * 7);
      let q = anyPoint();
      if (k >= 4) {
        const i = k - 4, d = sub(P, A[i]);
        if (len(d) < 1) continue;
        // a target near the cevian, sometimes beyond its ends but on the board
        q = add(add(A[i], mul(d, between(-0.3, 1.3))), pt(between(-20, 20), between(-20, 20)));
        const foot = add(A[i], mul(d, dot(sub(q, A[i]), d) / dot(d, d)));
        if (!(foot.x >= 8 && foot.x <= 492 && foot.y >= 8 && foot.y <= 410)) continue;
        S[i] = foot;
        coef[i] = Math.max(0, Math.min(1, dot(sub(foot, A[i]), d) / dot(d, d)));
        if (dot(sub(foot, A[i]), d) / dot(d, d) !== coef[i]) jumps++;
      } else {
        if (k < 3) A[k] = q; else P = q;
        for (let i = 0; i < 3; i++) {
          if (k === i || k === 3) S[i] = add(A[i], mul(sub(P, A[i]), coef[i]));
        }
      }
      s = C.withPoint(s, C.NAMES[k], q);
      const mine = [...A, P, ...S];
      C.NAMES.forEach((n, i) => { worst = Math.max(worst, gap(s[n], mine[i])); });
      for (let i = 0; i < 3; i++) worstT = Math.max(worstT, Math.abs(s.t[i] - coef[i]));
    }
  }
  check("18,000 random drags: the seven points move as in UpgradePoints", worst < 1e-6, String(worst));
  check("and the remembered fractions agree", worstT < 1e-9, String(worstT));
  check("including cevian points dragged past an end of the segment", jumps > 500, String(jumps));
}
{
  let s = C.withPoint(s0, "Ap", C.along(s0.A, s0.P, 1.5));
  check("a cevian point may be dragged past P along its line",
    gap(s.Ap, C.along(s0.A, s0.P, 1.5)) < 1e-9 && s.t[0] === 1);
  const moved = C.withPoint(s, "B", pt(260, 50));
  check("moving another corner leaves it there", gap(moved.Ap, s.Ap) === 0 && moved.t[0] === 1);
  check("moving its own corner brings it back to the segment",
    gap(C.withPoint(s, "A", s.A).Ap, s.P) < 1e-9);
  check("moving P brings every cevian point back", gap(C.withPoint(s, "P", s.P).Ap, s.P) < 1e-9);
  check("moving corner A moves only A′",
    gap(C.withPoint(s0, "A", pt(400, 380)).Bp, s0.Bp) === 0 &&
    gap(C.withPoint(s0, "A", pt(400, 380)).Cp, s0.Cp) === 0);
  const far = C.withPoint(s0, "Bp", pt(250, -4000));
  check("a cevian point stays on the board", C.onBoard(far.Bp) && far.Bp.y >= 8 - 1e-9, JSON.stringify(far.Bp));
  const out = C.withPoint(s0, "P", pt(-90, 9000));
  equal("corners and P are kept on the board", out.P, pt(8, 410));
  const zero = C.withPoint(C.withPoint(s0, "P", s0.A), "Ap", pt(100, 100));
  check("a cevian of length zero holds its point at P", gap(zero.Ap, zero.P) === 0 && noNaN(zero));
  check("bad input changes nothing",
    C.withPoint(s0, "Q", pt(1, 1)) === s0 && C.withPoint(s0, "A", pt(NaN, 1)) === s0 &&
    C.withOption(s0, "explored", true) === s0);
  const n = C.withOption(s0, "showNames", true);
  check("the names switch counts as exploring and leaves the old state alone",
    n.showNames && !s0.showNames && C.result(n) === "done" && s0.moves === 0);
}

/* ------------------------------------------------- 3. the page's theorem */

/** Random drawings with all three circles meeting their side lines. */
const full = [];
const partial = [];
for (let k = 0; k < 200000 && (full.length < 20000 || partial.length < 3000); k++) {
  const s = place(anyPoint(), anyPoint(), anyPoint(), anyPoint(),
    [between(-0.5, 1), between(-0.5, 1), between(-0.5, 1)]);
  const area = Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A)));
  const d = C.compute(s);
  if (area < 4000 || d.circles.some((o) => !o || o.r > 3000)) continue;
  (d.status.every((v) => v === "ok") ? full : partial).push({ s, d });
}
{
  let worst = 0, n = 0;
  for (const { d } of full) if (d.common && d.common.r < 3000) { n++; worst = Math.max(worst, d.error); }
  check(`the six points are concyclic in ${n} random drawings`, n > 15000 && worst < 1e-3, String(worst));
  const outside = full.filter(({ s }) => {
    const side = (a, b) => Math.sign(cross(sub(b, a), sub(s.P, a)));
    return !(side(s.A, s.B) === side(s.B, s.C) && side(s.B, s.C) === side(s.C, s.A));
  }).length;
  check("with P both inside and outside the triangle", outside > 1000 && full.length - outside > 500,
    `${outside} of ${full.length} outside`);
}
{
  // P is the radical centre; the cevians are the radical axes.
  let zero = 0, axes = 0;
  for (const { s, d } of full.slice(0, 4000)) {
    const [Oc, Oa, Ob] = d.circles;
    for (const o of d.circles) zero = Math.max(zero, Math.abs(power(s.P, o)) / o.r ** 2);
    for (const [u, v, corner] of [[Oa, Ob, s.C], [Ob, Oc, s.A], [Oc, Oa, s.B]]) {
      const x = C.along(corner, s.P, between(-2, 3));
      axes = Math.max(axes, Math.abs(power(x, u) - power(x, v)) / (u.r ** 2 + v.r ** 2));
    }
  }
  check("P has power zero in all three circles", zero < 1e-9, String(zero));
  check("each cevian is the radical axis of two of them", axes < 1e-8, String(axes));
}
{
  // CA1·CA2 = CP·CC′ = CB1·CB2 and the two like chains, as signed products.
  let worst = 0, other = 0;
  for (const { s, d } of full.slice(0, 6000)) {
    const [AB, BC, CA] = d.crossings; // C1C2, A1A2, B1B2
    for (const [V, Vp, first, second] of [[s.C, s.Cp, BC, CA], [s.A, s.Ap, CA, AB], [s.B, s.Bp, AB, BC]]) {
      const through = dot(sub(s.P, V), sub(Vp, V));
      for (const pair of [first, second]) {
        worst = Math.max(worst, Math.abs(dot(sub(pair[0], V), sub(pair[1], V)) - through) /
          Math.max(1e4, Math.abs(through)));
      }
    }
    // the proof's circle X_c through A1 A2 B1 also takes B2, then C1 and C2
    const X = refCircle(BC[0], BC[1], CA[0]);
    if (!X || X.r > 3000) continue;
    for (const q of [CA[1], AB[0], AB[1]]) other = Math.max(other, Math.abs(gap(q, X) - X.r));
  }
  check("corner powers: CA1·CA2 = CP·CC′ = CB1·CB2, and for A and B", worst < 1e-6, String(worst));
  check("the circle through A1 A2 B1 passes through B2, C1 and C2", other < 1e-2, String(other));
}
{
  // When one small circle misses its side line the other four stay concyclic.
  let n = 0, worst = 0, meets = 0, drawn = 0;
  for (const { s, d } of partial) {
    if (d.status.filter((v) => v === "miss").length !== 1) continue;
    const miss = d.status.indexOf("miss");
    if (d.common) drawn++;
    const q = d.points;
    const X = refCircle(q[0], q[1], q[2]);
    if (!X || X.r > 3000) continue;
    n++;
    worst = Math.max(worst, Math.abs(gap(q[3], X) - X.r));
    const side = C.CIRCLES[miss].side.map((k) => parts(s)[1][k]);
    if (refChord(X, ...side)) meets++;
  }
  check(`with one circle missing its side the four points are still concyclic (${n})`,
    n > 500 && worst < 1e-2, String(worst));
  check("and their circle misses that side line too", meets === 0, String(meets));
  check("the applet draws no big circle then", drawn === 0);
}

/* ------------------------------------- 4. where the page says too much */

{
  // "intersect sides BC, AC, AB": a circle can miss the side line altogether,
  let s = C.withPoint(s0, "P", pt(250, 100));
  const d = C.compute(s);
  check("an ordinary drag of P makes a circle miss its side line",
    d.status.includes("miss") && !d.common && d.points.length < 6, d.status.join());
  // or meet it only on the extension of the side.
  const beyond = full.filter(({ s: q, d: e }) => e.crossings.some((pair, i) => {
    const [a, b] = C.CIRCLES[i].side.map((k) => parts(q)[1][k]);
    return pair.some((x) => { const u = dot(sub(x, a), sub(b, a)) / dot(sub(b, a), sub(b, a)); return u < 0 || u > 1; });
  })).length;
  check("crossings often lie on a side's extension", beyond > full.length / 4, String(beyond));
}
{
  // "Let P be a point in the plane": not on a side line, and no A′ at P.
  let ok = true;
  for (let k = 0; k < 500; k++) {
    const [a, b] = [[s0.A, s0.B], [s0.B, s0.C], [s0.C, s0.A]][k % 3];
    const P = C.along(a, b, between(-0.2, 1.2));
    const d = C.compute(place(s0.A, s0.B, s0.C, P, [0.3, 0.4, 0.5]));
    const i = [0, 1, 2][k % 3]; // the circle through the two points on that line
    ok = ok && d.status[i] === "flat" && !d.common && noNaN(d);
  }
  check("P on a side line: one of the three circles does not exist", ok);
  const d = C.compute(place(s0.A, s0.B, s0.C, s0.P, [1, 0.4, 0.5]));
  equal("A′ at P: the two circles through A′ do not exist", d.status, ["flat", "ok", "flat"]);
}
{
  // Coinciding corners, collinear triangles, slivers and P on a corner.
  const pts = [pt(100, 100), pt(100.5, 100.5), pt(200, 100), pt(300, 100), pt(300, 101.2), pt(100, 300)];
  let n = 0, ok = true, noside = 0;
  for (const A of pts) for (const B of pts) for (const Cc of pts) for (const P of pts) {
    for (const t of [[0.3, 0.4, 0.5], [0, 0, 0], [1, 1, 1], [0, 1, 0.5]]) {
      const s = place(A, B, Cc, P, t), d = C.compute(s);
      n++;
      ok = ok && noNaN(s) && noNaN(d);
      noside += d.status.includes("noside") ? 1 : 0;
    }
  }
  check(`no NaN in ${n} degenerate drawings`, ok);
  check("a side shorter than the applet can intersect is reported", noside > 0);
  // A′ pulled onto A: two of the first crossing points can fall together.
  let s = C.withPoint(s0, "Ap", s0.A);
  const d = C.compute(s);
  check("A′ on A: a circle passes through corner A, with no NaN",
    noNaN(d) && d.points.some((p) => gap(p, s.A) < 1e-6));
  check("then C1 and B1 are both at A and the applet cannot draw its circle",
    d.status.every((v) => v === "ok") && d.common === null &&
    gap(d.points[0], d.points[4]) < 1e-6);
}
{
  // The threshold of GetCircle: twice the area under 1 square unit.
  check("three points of doubled area 0.99 have no circle", C.circumcircle(pt(0, 0), pt(9.9, 0), pt(0, 0.1)) === null);
  check("three of doubled area 1.01 have one", C.circumcircle(pt(0, 0), pt(10.1, 0), pt(0, 0.1)) !== null);
  check("a side under 1 unit across and down has no intersections",
    C.circleLine({ x: 0, y: 0, r: 5 }, pt(0, 0), pt(1, 1)) === null);
  check("a flat side lists the crossing with the larger x first",
    C.circleLine({ x: 0, y: 0, r: 5 }, pt(-9, 3), pt(9, 3))[0].x === 4);
}

/* ----------------------------------- 5. IMO 2008 and the nine points */

const reflect = (p, a, b) => {
  const d = sub(b, a);
  const f = add(a, mul(d, dot(sub(p, a), d) / dot(d, d)));
  return sub(mul(f, 2), p);
};
const footOf = (p, a, b) => mid(p, reflect(p, a, b));
function orthocentre(a, b, c) {
  const o = refCircle(a, b, c);
  return { O: o, H: sub(add(add(a, b), c), mul(o, 2)) };
}
{
  let imo = 0, centre = 0, onAlt = 0, nine = 0, pairs = 0, euler = 0, n = 0, acute = 0;
  for (let k = 0; k < 20000 && n < 3000; k++) {
    const V = [anyPoint(), anyPoint(), anyPoint()];
    const angles = [0, 1, 2].map((i) => dot(sub(V[(i + 1) % 3], V[i]), sub(V[(i + 2) % 3], V[i])) /
      gap(V[(i + 1) % 3], V[i]) / gap(V[(i + 2) % 3], V[i]));
    if (angles.some((c) => Math.abs(c) < 0.1 || Math.abs(c) > 0.9)) continue;
    if (Math.abs(cross(sub(V[1], V[0]), sub(V[2], V[0]))) < 8000) continue;
    const { O, H } = orthocentre(...V);
    const M = [0, 1, 2].map((i) => mid(V[(i + 1) % 3], V[(i + 2) % 3]));
    const F = [0, 1, 2].map((i) => footOf(V[i], V[(i + 1) % 3], V[(i + 2) % 3]));

    // IMO 2008/1: circles centred at M_i through H. Two of them meet again on
    // an altitude: that point is the page's A′.
    const S = [0, 1, 2].map((i) => reflect(H, M[(i + 1) % 3], M[(i + 2) % 3]));
    if (S.some((x) => gap(x, H) < 5)) continue;
    n++;
    if (angles.every((c) => c > 0)) acute++;
    for (let i = 0; i < 3; i++) {
      onAlt = Math.max(onAlt, Math.abs(cross(sub(V[i], H), sub(S[i], H))) / gap(V[i], H) / gap(S[i], H));
      const circle = refCircle(H, S[(i + 1) % 3], S[(i + 2) % 3]);
      imo = Math.max(imo, gap(circle, M[i]) / circle.r);
    }
    const t = [0, 1, 2].map((i) => dot(sub(S[i], V[i]), sub(H, V[i])) / dot(sub(H, V[i]), sub(H, V[i])));
    const d = C.compute(place(V[0], V[1], V[2], H, t));
    if (d.common) centre = Math.max(centre, gap(d.common, O) / d.common.r);

    // The nine-point remark: circles (H, H_i, M_i) instead.
    const small = [0, 1, 2].map((i) => refCircle(H, F[i], M[i]));
    if (small.some((o) => !o || o.r < 5)) continue;
    const T = [0, 1, 2].map((i) => reflect(H, small[(i + 1) % 3], small[(i + 2) % 3]));
    if (T.some((x) => gap(x, H) < 5)) continue;
    const u = [0, 1, 2].map((i) => dot(sub(T[i], V[i]), sub(H, V[i])) / dot(sub(H, V[i]), sub(H, V[i])));
    const e = C.compute(place(V[0], V[1], V[2], H, u));
    if (!e.common) continue;
    pairs++;
    for (let i = 0; i < 3; i++) {
      const side = [2, 0, 1][i]; // the corner opposite AB, BC, CA
      const want = [F[side], M[side]], got = e.crossings[i];
      nine = Math.max(nine, Math.min(
        Math.max(gap(got[0], want[0]), gap(got[1], want[1])),
        Math.max(gap(got[0], want[1]), gap(got[1], want[0]))));
    }
    const N = { ...mid(O, H), r: O.r / 2 };
    for (const x of [...F, ...M, ...V.map((v) => mid(v, H))]) euler = Math.max(euler, Math.abs(gap(x, N) - N.r));
  }
  check(`IMO 2008: two of the circles meet again on an altitude (${n} triangles)`, n > 1000 && onAlt < 1e-6, String(onAlt));
  check("and the third is the circle through H, B′, C′, centred at the side's midpoint", imo < 1e-6, String(imo));
  check("so the IMO's six points are concyclic, about the circumcentre", centre < 1e-6, String(centre));
  check("in acute and obtuse triangles alike", acute > 100 && n - acute > 100, `${acute} acute`);
  check(`nine-point remark: the small circles cut each side at its midpoint and altitude foot (${pairs})`,
    pairs > 800 && nine < 1e-3, String(nine));
  check("and the nine points lie on one circle of half the circumradius", euler < 1e-6, String(euler));
}

done("six-concyclic-points");
