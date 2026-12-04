#!/usr/bin/env node
"use strict";

/*
 * Logic test for seven-circles-theorem/seven-circles-theorem-core.js.
 *
 *   node porting/check-seven-circles-theorem.mjs
 *
 * 1. The core against a second transcription of the applet's bytecode
 *    (init, Compute, CheckFinished, CrossPoint, GeoSDoub.Intersect).
 * 2. Every claim of the cut-the-knot page, including where it fails.
 * 3. The site's own helpers, the end of a play and the words shown.
 * Concurrency is judged by a determinant of the three lines, not by the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("seven-circles-theorem/seven-circles-theorem-core.js", "SevenCirclesTheoremCore");
const TAU = 2 * Math.PI;
const rnd = rng(7);
const between = (lo, hi) => lo + (hi - lo) * rnd();
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const on = (o, R, t) => ({ x: o.x + R * Math.cos(t), y: o.y + R * Math.sin(t) });

/** Three lines are concurrent (or all parallel) when this determinant vanishes. */
function det3(chords) {
  const rows = chords.map(([p, q]) => {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const n = Math.hypot(a, b);
    return [a / n, b / n, c / n / 100];
  });
  const [u, v, w] = rows;
  return Math.abs(u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) +
    u[2] * (v[0] * w[1] - v[1] * w[0]));
}
const opposite = (a) => [[a[0], a[3]], [a[1], a[4]], [a[2], a[5]]];
const concurrent = (a) => det3(opposite(a)) < 1e-7;
/** Alternate chord products of six points. */
const products = (a) => [
  dist(a[0], a[1]) * dist(a[2], a[3]) * dist(a[4], a[5]),
  dist(a[1], a[2]) * dist(a[3], a[4]) * dist(a[5], a[0]),
];

/* ------------------------------------------ 1. the applet, written again */

function appletRun(O, B, P) {
  const D = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
  const Extend = (a, b, d) => {
    const k = d / D(a, b);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  };
  const Intersect = (p0, p1, p2, p3) => {
    const A1 = p0.y - p1.y, B1 = p1.x - p0.x, C1 = p0.x * p1.y - p0.y * p1.x;
    const A2 = p2.y - p3.y, B2 = p3.x - p2.x, C2 = p2.x * p3.y - p2.y * p3.x;
    const nx = B1 * C2 - B2 * C1, ny = C1 * A2 - C2 * A1, den = A1 * B2 - A2 * B1;
    if (Math.abs(den) < 1.0) return { x: NaN, y: NaN };
    return { x: nx / den, y: ny / den };
  };
  const R = D(O, B);
  const r = [], T = [];
  for (let i = 0; i < 6; i++) {
    const d = D(P[i], O);
    r[i] = d < R ? R - d : d - R;
    T[i] = Extend(O, P[i], R);
  }
  const X = [Intersect(T[0], T[3], T[1], T[4]), Intersect(T[0], T[3], T[2], T[5]), Intersect(T[1], T[4], T[2], T[5])];
  const Q = { x: (X[0].x + X[1].x + X[2].x) / 3, y: (X[0].y + X[1].y + X[2].y) / 3 };
  const S = [], Pi = [], Pj = [];
  let count = 0;
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    if (Math.abs(r[i] + r[j] - D(P[i], P[j])) < 2.0) {
      count++;
      S[i] = Extend(P[i], P[j], r[i]);
      Pi[i] = Extend(P[i], P[j], r[i] * 0.75);
      Pj[i] = Extend(P[j], P[i], r[j] * 0.75);
    } else S[i] = Pi[i] = Pj[i] = null;
  }
  return { R, r, T, Q, S, Pi, Pj, Finished: count === 6 };
}

const near = (p, q, e = 1e-6) => dist(p, q) <= e * (1 + Math.hypot(q.x, q.y));

function sameAsApplet(s) {
  const g = C.geometry(s);
  const a = appletRun(s.o, s.b, s.c);
  if (Math.abs(g.R - a.R) > 1e-9 || g.finished !== a.Finished) return false;
  for (let i = 0; i < 6; i++) {
    if (Math.abs(g.circles[i].radius - a.r[i]) > 1e-9) return false;
    if (g.a[i] ? !near(g.a[i], a.T[i]) : !Number.isNaN(a.T[i].x)) return false;
    if (g.pairs[i].touch !== (a.S[i] !== null)) return false;
    const p = g.pairs[i];
    if (p.touch && Number.isFinite(a.S[i].x) &&
      !(near(p.point, a.S[i]) && near(p.mark[0], a.Pi[i]) && near(p.mark[1], a.Pj[i]))) return false;
  }
  return g.q ? near(g.q, a.Q, 1e-5) : Number.isNaN(a.Q.x) || g.a.some((p) => !p);
}

const anyPoint = () => ({ x: between(3, C.WIDTH - 1), y: between(1, C.HEIGHT - 3) });
{
  let bad = 0, finished = 0, noQ = 0, total = 0;
  const run = (s) => {
    total++;
    if (!sameAsApplet(s)) bad++;
    const g = C.geometry(s);
    if (g.finished) finished++;
    if (!g.q) noQ++;
  };
  for (let n = 0; n < 20000; n++) run({ o: anyPoint(), b: anyPoint(), c: [0, 1, 2, 3, 4, 5].map(anyPoint) });
  for (let n = 0; n < 4000; n++) run(C.start(rnd));
  // closed loops and loops pushed across the 2-unit boundary, in whole pixels too
  for (let n = 0; n < 600; n++) {
    const s = C.move(C.start(rnd), { type: "close", kind: ["inside", "outside"][n % 2] });
    run(s);
    run(C.move(s, { type: "point", name: n % 6, point: { x: s.c[n % 6].x + between(-4, 4), y: s.c[n % 6].y + between(-4, 4) } }));
    run({ o: s.o, b: s.b, c: s.c.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })) });
  }
  // degenerate: a centre on O, B on O, coinciding centres, C through a centre
  const base = C.start(rnd);
  run({ ...base, c: base.c.map((p, i) => (i === 2 ? { ...base.o } : p)) });
  run({ ...base, b: { ...base.o } });
  run({ ...base, c: base.c.map(() => ({ ...base.c[0] })) });
  run({ ...base, b: { ...base.c[0] } });
  check(`core agrees with the applet on ${total} positions`, bad === 0, `${bad} differ`);
  check("the sample has closed loops and positions with no crossing point", finished > 700 && noQ >= 3, `${finished} ${noQ}`);
}
{
  // the 2-unit rule itself, on a straight pair of equal circles inside C
  const o = { x: 250, y: 235 }, s = C.start(rnd);
  const at = (gap) => {
    const c = s.c.slice();
    c[0] = { x: o.x - 50 - gap / 2, y: o.y };
    c[1] = { x: o.x + 50 + gap / 2, y: o.y };
    return C.geometry({ o, b: { x: o.x - 150, y: o.y }, c }).pairs[0];
  };
  // radii are 100 - gap/2 each, so centre distance - radii = 2 gap - 100
  check("a gap just under 2 counts as touching", at(50.99).touch && at(49.01).touch);
  check("a gap just over 2 does not", !at(51.01).touch && !at(48.99).touch);
}
{
  const lo = C.start(() => 0), hi = C.start(() => 1);
  equal("C starts centred with radius min(w/3, h/3)", [lo.o, lo.o.x - lo.b.x, lo.b.y], [{ x: 250, y: 235 }, 156, 235]);
  const polar = (s, i) => [dist(s.c[i], s.o), (Math.atan2(s.c[i].y - s.o.y, s.c[i].x - s.o.x) + TAU) % TAU];
  let ok = true;
  for (let i = 0; i < 6; i++) {
    const [d0, a0] = polar(lo, i), [d1, a1] = polar(hi, i);
    ok = ok && Math.abs(d0 - 78) < 1e-9 && Math.abs(d1 - 130) < 1e-9 &&
      Math.abs(a0 - (i * Math.PI) / 3) < 1e-9 && Math.abs(a1 - (i * Math.PI) / 3 - Math.PI / 20) < 1e-9;
  }
  check("random start: angles i*60 + [0,9] degrees, distances in [R/2, 5R/6]", ok);
  equal("points stay in the applet's eligible rectangle", [C.clampPoint({ x: -9, y: -9 }), C.clampPoint({ x: 999, y: 999 })],
    [{ x: 3, y: 1 }, { x: 499, y: 467 }]);
}

/* ------------------------------------------------- 2. the page's claims */

const O = { x: 0, y: 0 };

// Lemma 1 for six consecutive points: concur iff AB.CD.EF = BC.DE.FA.
{
  let forward = true, back = true, other = true, proportions = true;
  for (let n = 0; n < 3000; n++) {
    const t = Array.from({ length: 6 }, () => between(0, TAU)).sort((x, y) => x - y);
    if (t.some((v, i) => i && v - t[i - 1] < 0.1) || t[0] + TAU - t[5] < 0.1) continue;
    const p = t.map((v) => on(O, 100, v));
    // solve for F on the arc from E to A so that the products agree
    let lo = t[4], hi = t[0] + TAU;
    for (let k = 0; k < 70; k++) {
      const mid = (lo + hi) / 2;
      const [l, r] = products([...p.slice(0, 5), on(O, 100, mid)]);
      if (l < r) lo = mid; else hi = mid;
    }
    const good = [...p.slice(0, 5), on(O, 100, lo)];
    if (!concurrent(good)) back = false;
    const off = [...p.slice(0, 5), on(O, 100, lo + (t[0] + TAU - lo) / 2)];
    if (concurrent(off)) other = false;
    const [l, r] = products(good);
    if (Math.abs(l - r) > 1e-6 * l) forward = false;
    // the four proportions in the page's proof
    const [A, B, Cp, D, E, F] = good;
    const cross = (a, b, c, d) => {
      const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
      const k = ((c.x - a.x) * vy - (c.y - a.y) * vx) / (ux * vy - uy * vx);
      return { x: a.x + ux * k, y: a.y + uy * k };
    };
    const P = cross(A, D, B, E);
    const eq = (x, y) => Math.abs(x - y) < 1e-5 * Math.abs(y);
    if (!(eq(dist(A, B) / dist(D, E), dist(P, A) / dist(P, E)) && eq(dist(Cp, D) / dist(F, A), dist(P, Cp) / dist(P, A)) &&
      eq(dist(E, F) / dist(B, Cp), dist(P, F) / dist(P, B)) && eq(dist(P, Cp) / dist(P, E), dist(P, B) / dist(P, F)))) proportions = false;
  }
  check("Lemma 1: equal products give concurrence (consecutive points)", back);
  check("Lemma 1: the solved F satisfies the equation", forward);
  check("Lemma 1: moving F off the solution destroys concurrence", other);
  check("Lemma 1: the four proportions of the page's proof hold", proportions);
}

// Lemma 2, inside and outside C, and the garbled last line of its proof.
{
  let inner = true, outer = true, printed = 0, n2 = 0;
  for (let R = 40; R <= 200; R += 20) {
    for (let p = 2; p < R; p += 7) {
      for (let q = 3; q < R; q += 11) {
        for (const inside of [true, false]) {
          if (inside && p + q > R) continue;
          const dp = inside ? R - p : R + p, dq = inside ? R - q : R + q;
          const cos = (dp * dp + dq * dq - (p + q) ** 2) / (2 * dp * dq);
          const t = Math.acos(Math.max(-1, Math.min(1, cos)));
          const ab2 = dist(on(O, R, 0), on(O, R, t)) ** 2;
          const f = (x) => x / (inside ? R - x : R + x);
          const ok = Math.abs(ab2 - 4 * R * R * f(p) * f(q)) < 1e-6 * R * R;
          if (inside) {
            inner = inner && ok;
            n2++;
            if (Math.abs(ab2 / (4 * R * R) - p * (R - p) * q * (R - q)) < 1e-6) printed++;
          } else outer = outer && ok;
        }
      }
    }
  }
  check("Lemma 2: AB^2 = 4R^2 f(p) f(q), f = x/(R-x), inside C", inner);
  check("outside C the same with f = x/(R+x)", outer);
  check("the proof's last line, p(R-p).q(R-q), is wrong: it needs p/(R-p).q/(R-q)", n2 > 100 && printed === 0);
}

/** A chain of circles 1..5 on one side of C, turning either way at each step. */
function chain5(inside, orient) {
  const R = inside ? 150 : 60, o = { x: 250, y: 235 };
  const r = [], t = [between(0, TAU)];
  for (let i = 0; i < 5; i++) r.push(inside ? between(0.1, 0.49) * R : between(0.15, 1.4) * R);
  const f = (x) => x / (inside ? R - x : R + x);
  for (let i = 1; i < 5; i++) t.push(t[i - 1] + orient(i) * 2 * Math.asin(Math.sqrt(f(r[i - 1]) * f(r[i]))));
  const c = r.map((x, i) => on(o, inside ? R - x : R + x, t[i]));
  c.push({ x: o.x + 1, y: o.y + 2 });
  return { o, b: { x: o.x - R, y: o.y }, c };
}
const withSix = (s, p) => ({ o: s.o, b: s.b, c: s.c.map((q, i) => (i === 5 ? p : q)) });

// The theorem: two circles 6, and exactly one of them makes the lines concur.
{
  const tally = { inTwo: 0, inN: 0, outTwo: 0, outOne: 0, outOneBad: 0 };
  let tangent = true, exactlyOne = true, parity = true, equalProducts = true, notConsecutive = true;
  let missingOk = true, missingConcurring = 0, twisted = 0;
  for (let n = 0; n < 12000; n++) {
    const inside = n % 2 === 0;
    const mixedOrder = n % 4 >= 2;
    const signs = [1, 1, 1, 1, 1].map(() => (mixedOrder && rnd() < 0.5 ? -1 : 1));
    const s = chain5(inside, (i) => signs[i - 1]);
    const sols = C.sixth(s);
    if (!sols || !C.chainOfFive(C.geometry(s))) continue;
    // keep away from nearly coincident touching points, where rounding decides
    const A = C.geometry(s).a.slice(0, 5);
    if (A.some((p, i) => A.some((q, j) => j > i && dist(p, q) < 2))) continue;
    const found = [];
    for (const sol of sols) {
      if (!sol) continue;
      const g = C.geometry(withSix(s, sol.center));
      if (Math.abs(g.pairs[4].gap) > 1e-6 || Math.abs(g.pairs[5].gap) > 1e-6 || !g.finished) tangent = false;
      if (g.a.some((p, i) => i < 5 && dist(p, g.a[5]) < 0.5)) { found.push(null); continue; }
      const [l, r] = products(g.a);
      if (Math.abs(l - r) > 1e-6 * (l + r)) equalProducts = false;
      const yes = concurrent(g.a);
      const m = C.turns(g, s.o);
      if (yes !== (m % 2 === 1)) parity = false;
      if (m !== 1) twisted++;
      if (!yes && !mixedOrder && m === 1) notConsecutive = false;
      found.push(yes);
    }
    if (found.includes(null)) continue;
    if (found.length === 2) {
      if (inside) tally.inTwo++; else tally.outTwo++;
      if (found[0] === found[1]) exactlyOne = false;
    } else {
      if (inside) missingOk = false;
      tally.outOne++;
      if (!found[0]) missingConcurring++;
    }
    if (inside) tally.inN++;
  }
  check("each circle 6 touches circles 5 and 1 exactly", tangent);
  check("inside C there are always two circles 6", missingOk && tally.inTwo === tally.inN && tally.inN > 4000, `${tally.inTwo}/${tally.inN}`);
  check("when both exist, exactly one makes the three lines concur", exactlyOne && tally.outTwo > 200, `${tally.outTwo}`);
  check("both choices satisfy AB.CD.EF = BC.DE.FA, so the page's proof cannot tell them apart", equalProducts);
  check("concurrent exactly when the anticlockwise steps make an odd number of turns", parity && twisted > 1000);
  check("a convex hexagon (one turn) always concurs", notConsecutive);
  check("outside C one circle 6 can be missing, and sometimes it is the concurring one",
    tally.outOne > 100 && missingConcurring > 20 && missingConcurring < tally.outOne, `${tally.outOne} ${missingConcurring}`);
}

// The missing circle is a circle round C (or a line): its touching point still works.
{
  let ok = true, seen = 0;
  for (let n = 0; n < 4000; n++) {
    const s = chain5(false, () => 1);
    const sols = C.sixth(s);
    if (!sols || (sols[0] && sols[1])) continue;
    const g = C.geometry(s);
    const R = g.R, o = s.o;
    const f = (x) => x / (R + x);
    const ang = (p) => Math.atan2(p.y - o.y, p.x - o.x);
    const a = ang(g.a[0]) / 2, b = ang(g.a[4]) / 2;
    const k = Math.sqrt(f(g.circles[0].radius) / f(g.circles[4].radius));
    for (const [i, sign] of [1, -1].entries()) {
      if (sols[i]) continue;
      const t = 2 * Math.atan2(Math.sin(a) - sign * k * Math.sin(b), Math.cos(a) - sign * k * Math.cos(b));
      const f6 = Math.sin(t / 2 - a) ** 2 / f(g.circles[0].radius);
      const rho = (R * f6) / (f6 - 1); // a circle of this radius with C inside, touching at t
      const centre = on(o, R - rho, t);
      // circles 1 and 5 touch it from inside
      for (const j of [0, 4]) if (Math.abs(dist(centre, s.c[j]) - (rho - g.circles[j].radius)) > 1e-6 * rho) ok = false;
      seen++;
    }
  }
  check("the missing outside circle is one that surrounds C and holds circles 1 and 5", ok && seen > 50, `${seen}`);
}

// A closed loop need not be concurrent: twice round C, inside and outside.
{
  const o = { x: 250, y: 235 };
  const count = { true: 0, false: 0 };
  let ok = true;
  for (let n = 0; n < 400; n++) {
    const ratios = [0, 1, 2, 3, 4, 5].map(() => (n % 2 ? between(0.6, 1.4) : between(0.9, 1.1)));
    const inside = n % 2 === 0, R = inside ? 150 : 40;
    const c = C.loop(o, R, ratios, between(0, TAU), inside, 2);
    if (!c) continue;
    const g = C.geometry({ o, b: { x: o.x - R, y: o.y }, c });
    if (opposite(g.a).some(([p, q]) => dist(p, q) < 1)) continue;
    count[inside]++;
    if (!g.finished || C.turns(g, o) !== 2 || concurrent(g.a)) ok = false;
  }
  check("six circles closed after two turns round C: the lines do not concur", ok && count.true > 100 && count.false > 100,
    `${count.true} ${count.false}`);
}

// Mixed inside and outside circles: neighbours on opposite sides share their point on C.
{
  const o = { x: 250, y: 235 }, R = 100;
  const make = (insideSet, angles, radii) => radii.map((r, i) => on(o, insideSet.includes(i) ? R - r : R + r, angles[i]));
  const link = (p, q, inside) => 2 * Math.asin(Math.sqrt((p / (inside ? R - p : R + p)) * (q / (inside ? R - q : R + q))));
  // circles 2 and 3 inside, 4,5,6,1 outside: A1 = A2 and A3 = A4
  const r = [0, 44, 52, 50, 35, 0];
  const a2 = 0.3, a3 = a2 + link(r[1], r[2], true);
  // find r1 = r6 so that the outside chain 4-5-6-1 reaches A1 again
  let lo = 1, hi = 100000;
  for (let k = 0; k < 100; k++) {
    const x = (lo + hi) / 2;
    const end = a3 + link(r[3], r[4], false) + link(r[4], x, false) + link(x, x, false);
    if (end < a2 + TAU) lo = x; else hi = x;
  }
  r[0] = r[5] = lo;
  const a5 = a3 + link(r[3], r[4], false), a6 = a5 + link(r[4], r[5], false);
  const c = make([1, 2], [a2, a2, a3, a3, a5, a6], r);
  const g = C.geometry({ o, b: { x: o.x - R, y: o.y }, c });
  check("mixed loop is closed", g.finished && C.side(g) === 0, `${g.pairs.map((p) => p.gap.toFixed(3))}`);
  check("...with A1 = A2 and A3 = A4", dist(g.a[0], g.a[1]) < 1e-6 && dist(g.a[2], g.a[3]) < 1e-6);
  check("...and its three lines do not concur", !concurrent(g.a) && g.spread > 10, `${g.spread}`);
  check("...which the status line says", /do NOT meet/.test(C.describe({ o, b: { x: o.x - R, y: o.y }, c })));
  // one circle outside, five inside: A6 = A1 = A2 and the lines all pass through it
  // choose the inner radius that closes 2..6 into a full turn
  let a = 1, b = 50;
  for (let k = 0; k < 100; k++) { const x = (a + b) / 2; if (4 * link(x, x, true) < TAU) a = x; else b = x; }
  const t = link(a, a, true);
  const one = make([1, 2, 3, 4, 5], [0, 0, t, 2 * t, 3 * t, 4 * t], [30, a, a, a, a, a]);
  const g1 = C.geometry({ o, b: { x: o.x - R, y: o.y }, c: one });
  check("one circle outside: closed, and the lines meet at the shared point", g1.finished && concurrent(g1.a), `${g1.touching}`);
}

// The applet's page: circles 1, 3, 5 grown into the sides of a triangle.
{
  let theorem = true, fixed = true, differ = 0, same = true, tried = 0;
  for (let n = 0; n < 400; n++) {
    const V = n ? [0, 1, 2].map(() => ({ x: between(0, 400), y: between(0, 400) }))
      : [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 50 * Math.sqrt(3) }];
    const [A, B, Cp] = V;
    const a = dist(B, Cp), b = dist(Cp, A), c = dist(A, B), s = (a + b + c) / 2;
    const area = Math.abs((B.x - A.x) * (Cp.y - A.y) - (B.y - A.y) * (Cp.x - A.x)) / 2;
    if (area < 2000) continue;
    tried++;
    const r = area / s;
    const I = { x: (a * A.x + b * B.x + c * Cp.x) / (2 * s), y: (a * A.y + b * B.y + c * Cp.y) / (2 * s) };
    const along = (p, q, d) => ({ x: p.x + ((q.x - p.x) * d) / dist(p, q), y: p.y + ((q.y - p.y) * d) / dist(p, q) });
    const D = along(B, Cp, s - b), E = along(Cp, A, s - c), F = along(A, B, s - a);
    const X = V.map((v) => along(I, v, r));
    // the loop is BC, corner C, CA, corner A, AB, corner B
    const pts = [D, X[2], E, X[0], F, X[1]];
    if (!concurrent(pts)) theorem = false;
    // a circle in corner A touching both sides and the incircle has one size only
    for (const v of V) {
      const reach = dist(I, v), half = r / reach;
      const small = (r * (1 - half)) / (1 + half);
      const centre = along(v, I, small / half);
      if (Math.abs(dist(centre, I) - (r + small)) > 1e-7 || !(small > 1e-3)) fixed = false;
    }
    const meet = (p, q, u, w) => {
      const ux = q.x - p.x, uy = q.y - p.y, vx = w.x - u.x, vy = w.y - u.y;
      const k = ((u.x - p.x) * vy - (u.y - p.y) * vx) / (ux * vy - uy * vx);
      return { x: p.x + ux * k, y: p.y + uy * k };
    };
    const gergonne = meet(A, D, B, E);
    const point = meet(D, X[0], E, X[1]);
    if (n === 0) same = dist(gergonne, point) < 1e-6;
    else if (dist(gergonne, point) > 1e-3 * r) differ++;
  }
  check("with three straight lines the three chords still concur", theorem && tried > 150, `${tried}`);
  check("the corner circles' sizes are fixed by the triangle, so they cannot shrink to 0", fixed);
  check("the concurrency point is not the Gergonne point (except by symmetry)", same && differ === tried - 1, `${differ}/${tried}`);
}

/* --------------------------------------------- 3. helpers, end and words */

{
  let inside = true, outside = true, swapOk = true, both = 0, noOther = true;
  const board = (p) => dist(C.clampPoint(p), p) === 0;
  for (let n = 0; n < 1500; n++) {
    const from = n % 2 ? C.start(rnd) : { o: anyPoint(), b: anyPoint(), c: [0, 1, 2, 3, 4, 5].map(anyPoint) };
    for (const kind of ["inside", "outside"]) {
      const s = C.move(from, { type: "close", kind });
      const g = s && C.geometry(s);
      const ok = s && g.finished && C.side(g) === (kind === "inside" ? 1 : -1) && C.turns(g, s.o) === 1 &&
        g.spread < 1e-6 && concurrent(g.a) && s.c.every(board) && board(s.b) &&
        (kind === "inside" || g.circles.every((k) => k.center.x - k.radius >= -1e-9 && k.center.x + k.radius <= C.WIDTH + 1e-9 &&
          k.center.y - k.radius >= -1e-9 && k.center.y + k.radius <= C.HEIGHT + 1e-9)) && C.result(s) === "done";
      if (kind === "inside") inside = inside && !!ok; else outside = outside && !!ok;
      if (kind === "outside" && s && !/no second circle outside/.test(C.swap(s).error || "")) noOther = false;
      if (n % 2 && kind === "inside") {
        const one = C.swap(s);
        if (!one.state) continue;
        const two = C.swap(one.state);
        both++;
        const apart = C.geometry(one.state).spread;
        if (!two.state || (apart !== null && apart < 1) || C.geometry(two.state).spread > 1e-6 ||
          dist(two.state.c[5], s.c[5]) > 1e-6) swapOk = false;
      }
    }
  }
  check("Close inside always makes a concurrent loop that stays on the board", inside);
  check("Close outside always makes a concurrent loop that stays on the board", outside);
  check("after Close outside there is never a second circle 6 outside C", noOther);
  check("Other circle 6 goes to the non-concurrent choice and back", swapOk && both > 500, `${both}`);
}
{
  const s = C.start(rng(3));
  check("a new arrangement is not finished", C.result(s) === null && /of 6 neighbouring pairs/.test(C.describe(s)));
  check("swap refuses without a chain of five", C.move(s, { type: "swap" }) === null && /First make circles 1 to 5/.test(C.swap(s).error));
  const t = C.move(s, { type: "close", kind: "inside" });
  check("closed loop is done and says the lines meet", C.result(t) === "done" && /meet in one point/.test(C.describe(t)));
  const bad = C.move(t, { type: "swap" });
  check("the other circle 6 closes the loop without concurrence, and says so",
    C.result(bad) === "done" && /do NOT meet/.test(C.describe(bad)) && /even number/.test(C.describe(bad)), C.describe(bad));
  check("swap from a broken sixth circle picks the concurring one",
    C.geometry(C.move(C.move(t, { type: "point", name: 5, point: { x: 20, y: 20 } }), { type: "swap" })).spread < 1e-6);
  check("describe: centre on O", /is on O/.test(C.describe(C.move(s, { type: "point", name: 3, point: s.o }))));
  check("describe: C shrunk to a point", /shrunk/.test(C.describe(C.move(s, { type: "point", name: "B", point: s.o }))));
  equal("bad moves are refused", [C.move(s, null), C.move(s, { type: "x" }), C.move(s, { type: "point", name: 6, point: s.o }),
    C.move(s, { type: "point", name: 1, point: { x: NaN, y: 0 } }), C.move(s, { type: "close", kind: "x" })], [null, null, null, null, null]);
  const copyOf = JSON.stringify(t);
  C.move(t, { type: "point", name: "O", point: { x: 10, y: 10 } });
  check("moves do not change the old position", JSON.stringify(t) === copyOf);
  check("the saved position is small", JSON.stringify(t).length < 1000);
}

done("seven-circles-theorem");
