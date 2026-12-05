#!/usr/bin/env node
"use strict";

/*
 * Logic test for spiral-sim/spiral-sim-core.js.
 *
 *   node porting/check-spiral-sim.mjs
 *
 * A second transcription of the applet's own methods (GetCircle with
 * GeoSDoub.FindCircumcenter and Intersect, the two circle intersections, Other
 * and init) is compared with the core over every placing of four points on a
 * small lattice and over random pictures. Every claim on the page is then
 * tested, including the ones that turn out to need a correction.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("spiral-sim/spiral-sim-core.js", "SpiralSimCore");

const P = (x, y) => ({ x, y });
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const ang = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  return Math.atan2(Math.abs(cross(a, b)), dot(a, b)) * 180 / Math.PI;
};
const signed = (v, p, q) => Math.atan2(cross(sub(p, v), sub(q, v)), dot(sub(p, v), sub(q, v)));
const finite = (v) => {
  if (typeof v === "number") return Number.isFinite(v);
  if (v && typeof v === "object") return Object.values(v).every(finite);
  return true;
};

/* --------------------------------------- the applet's methods, transcribed */

function intersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const dx = b1 * c2 - b2 * c1, dy = c1 * a2 - c2 * a1, det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1.0) return P(NaN, NaN);
  return P(dx / det, dy / det);
}
function findCircumcenter(a, b, c) {
  const m1 = P((a.x + b.x) / 2, (a.y + b.y) / 2), m2 = P((b.x + c.x) / 2, (b.y + c.y) / 2);
  const n1 = P(m1.x + (b.y - a.y), m1.y - (b.x - a.x)), n2 = P(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
  return intersect(m1, n1, m2, n2);
}
function getCircle(a, b, c) {
  const o = findCircumcenter(a, b, c);
  return { x: o.x, y: o.y, R: (d(o, a) + d(o, b) + d(o, c)) / 3 };
}
function circlesX(s, t) {
  const k = -(s.y - t.y) / (s.x - t.x);
  const m = (s.x * s.x - t.x * t.x + s.y * s.y - t.y * t.y - s.R * s.R + t.R * t.R) / 2 / (s.x - t.x);
  const e = m - s.x, A = k * k + 1, B = k * e - s.y, Cc = e * e + s.y * s.y - s.R * s.R;
  const D = B * B - A * Cc;
  if (D < 0) return null;
  const r = Math.sqrt(D), y1 = (-B + r) / A, y2 = (-B - r) / A;
  return [P(k * y1 + m, y1), P(k * y2 + m, y2)];
}
function circlesY(s, t) {
  const k = -(s.x - t.x) / (s.y - t.y);
  const m = (s.y * s.y - t.y * t.y + s.x * s.x - t.x * t.x - s.R * s.R + t.R * t.R) / 2 / (s.y - t.y);
  const e = m - s.y, A = k * k + 1, B = k * e - s.x, Cc = e * e + s.x * s.x - s.R * s.R;
  const D = B * B - A * Cc;
  if (D < 0) return null;
  const r = Math.sqrt(D), x1 = (-B + r) / A, x2 = (-B - r) / A;
  return [P(x1, k * x1 + m), P(x2, k * x2 + m)];
}
function circles(s, t) {
  if (Math.abs(s.x - t.x) > 1) return circlesX(s, t);
  if (Math.abs(s.y - t.y) > 1) return circlesY(s, t);
  return [P(s.x, s.y), P(s.x, s.y)];
}
function applet(a, b, c, e) {
  const p = intersect(a, b, c, e);
  const s = getCircle(p, a, c), t = getCircle(p, b, e);
  if (!finite(p) || !finite(s) || !finite(t)) return { p, s, t, o: null };
  const pts = circles(s, t);
  if (!pts) return { p, s, t, o: null, npe: true };
  return { p, s, t, o: d(p, pts[0]) < 1 ? pts[1] : pts[0] };
}

/* ------------------------------------------------ 1. start and the options */

{
  // init(), straight from the bytecode, on the page's 600 x 450 applet.
  for (const rnd of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.999]) {
    const w = 600, h = 450, cx = w / 2, cy = h / 2, r = Math.floor(Math.min(w, h) / 4);
    const at = (t) => P(cx + r * Math.cos(t), cy + r * Math.sin(t));
    const A = at(-1.6), B = at(-0.2), Cc = at(-4.0), k = getCircle(A, B, Cc);
    const th = Math.random() * 0 + rnd * Math.PI;
    const D = P(k.x + (k.R - 20) * Math.cos(th), k.y + (k.R - 20) * Math.sin(th));
    const s = C.start(rnd);
    check(`start(${rnd}) is the applet's picture to the nearest unit`,
      [[s.A, A], [s.B, B], [s.C, Cc], [s.D, D]].every(([u, v]) => d(u, v) < 0.75));
  }
  const s = C.start(0.3);
  equal("opens on AB x CD", s.which, "abcd");
  equal("names are off, as the page's ShowNames=0", s.names, false);
  equal("three choices", C.WHICH, ["abcd", "acbd", "both"]);
  equal("one diagram for AB x CD", C.diagrams(s).map((g) => g.cross), ["P"]);
  equal("one diagram for AC x BD", C.diagrams(C.option(s, "which", "acbd")).map((g) => g.cross), ["Q"]);
  equal("two for Both", C.diagrams(C.option(s, "which", "both")).map((g) => g.cross), ["P", "Q"]);
  check("a bad choice is refused", C.option(s, "which", "x") === s);
  check("a bad point is refused", C.setPoint(s, "E", P(1, 1)) === s && C.setPoint(s, "A", P(NaN, 1)) === s);
  equal("points are kept on the board", C.setPoint(s, "A", P(-90, 9000)).A, P(12, 438));
}

/* ------------------------------------------ 2. the same answers as the applet */

let compared = 0, worst = 0, npe = 0, nearTangent = 0;
function compare(a, b, c, e) {
  const g = C.analyse(a, b, c, e);
  const j = applet(a, b, c, e);
  if (g.kind !== "spiral" || !g.P) return;
  if (!j.o) { if (j.npe) npe++; return; }
  // Only pictures where P is a proper third corner of both circles.
  if ([a, b, c, e].some((p) => d(p, g.P) < 1)) return;
  if (d(g.P, g.O) < 3) { nearTangent++; return; }
  if (d(g.P, P(0, 0)) > 5000 || Math.hypot(j.s.x - j.t.x, j.s.y - j.t.y) < 3) return;
  compared++;
  worst = Math.max(worst, d(j.o, g.O));
  const [s, t] = g.circles;
  if (s && s.type === "circle" && s.r < 1e5) {
    check("circle ACP agrees", d(s.c, j.s) < 1e-5 * (1 + s.r) && Math.abs(s.r - j.s.R) < 1e-5 * (1 + s.r));
  }
  if (t && t.type === "circle" && t.r < 1e5) {
    check("circle BDP agrees", d(t.c, j.t) < 1e-5 * (1 + t.r) && Math.abs(t.r - j.t.R) < 1e-5 * (1 + t.r));
  }
  check("P agrees", d(g.P, j.p) < 1e-6);
  check("O agrees with the applet", d(j.o, g.O) < 1e-3, `${JSON.stringify([a, b, c, e])} off by ${d(j.o, g.O)}`);
}
{
  const r = rng(11);
  const pt = () => P(12 + Math.floor(r() * 576), 12 + Math.floor(r() * 426));
  for (let i = 0; i < 4000; i++) {
    const a = pt(), b = pt(), c = pt(), e = pt();
    compare(a, b, c, e);
    compare(a, c, b, e);
  }
  check("thousands of random pictures were compared", compared > 6000, String(compared));
}

/* ------------------------ 3. every placing on a lattice: nothing breaks */

const LATTICE = [];
for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) LATTICE.push(P(100 + 90 * x, 100 + 90 * y));
let total = 0, bad = 0, shared = 0, miquel = 0, onCircle = 0, tangentRule = 0;
const kinds = {};
for (const a of LATTICE) for (const b of LATTICE) for (const c of LATTICE) for (const e of LATTICE) {
  total++;
  const g = C.analyse(a, b, c, e), h = C.analyse(a, c, b, e);
  const state = { A: a, B: b, C: c, D: e, which: "both", names: true };
  const text = C.describe(state);
  if (!finite(C.diagrams(state)) || !text || /NaN|undefined|Infinity|null/.test(text)) bad++;
  kinds[g.kind] = (kinds[g.kind] || 0) + 1;
  if (g.kind === "spiral") {
    // O really is the centre: it turns and stretches A to C and B to D alike.
    const k = g.ratio, t = g.turn * Math.PI / 180;
    for (const [from, to] of [[a, c], [b, e]]) {
      const v = sub(from, g.O);
      const w = P(g.O.x + k * (v.x * Math.cos(t) - v.y * Math.sin(t)), g.O.y + k * (v.x * Math.sin(t) + v.y * Math.cos(t)));
      if (d(w, to) > 1e-6) bad++;
    }
    // O lies on every circle (or flattened line) that is drawn.
    for (const q of g.circles) {
      if (!q) continue;
      const off = q.type === "circle" ? Math.abs(d(g.O, q.c) - q.r) / (1 + q.r)
        : Math.abs(cross(sub(q.b, q.a), sub(g.O, q.a))) / d(q.a, q.b);
      if (off > 1e-6) onCircle++;
    }
    // The circles touch exactly when AC is parallel to BD (lines AB, CD crossing).
    const ac = sub(c, a), bd = sub(e, b);
    if (g.P && d(a, c) && d(b, e) && !g.collinear) {
      if (g.tangent !== (Math.abs(cross(ac, bd)) < 1e-6) && d(a, g.P) > 1e-6 && d(b, g.P) > 1e-6 &&
        d(c, g.P) > 1e-6 && d(e, g.P) > 1e-6) tangentRule++;
    }
    if (h.kind === "spiral") {
      shared++;
      if (d(g.O, h.O) > 1e-6) miquel++;
    }
  }
}
check("every lattice placing was visited", total === 12 ** 4);
check("no NaN, no broken status, and O always maps A to C and B to D", bad === 0, String(bad));
check("all three kinds occur", kinds.spiral > 0 && kinds.short > 0 && kinds.translation > 0, JSON.stringify(kinds));
check("O is on both circles whenever they are drawn", onCircle === 0, String(onCircle));
check("claim: the circles are tangent (P = O) exactly in the AC // BD case", tangentRule === 0, String(tangentRule));
check("claim: AB->CD and AC->BD have the same centre", miquel === 0 && shared > 10000, `${miquel} of ${shared}`);

/* --------------------------------------------------- 4. the page's claims */

const random = rng(5);
const rp = () => P(random() * 600, random() * 450);
const general = () => {
  for (;;) {
    const q = [rp(), rp(), rp(), rp()];
    const g = C.analyse(...q), h = C.analyse(q[0], q[2], q[1], q[3]);
    if (!g.P || !h.P || g.kind !== "spiral") continue;
    const pts = [...q, g.P, h.P, g.O];
    if (pts.every((p, i) => pts.every((s, j) => i === j || d(p, s) > 5)) && d(g.P, P(0, 0)) < 4000 && d(h.P, P(0, 0)) < 4000) {
      return { q, g, h };
    }
  }
};

{
  // Two circles are always similar, with a continuum of spiral similarities:
  // any centre at distances in the ratio of the radii serves.
  let ok = true;
  for (let i = 0; i < 500; i++) {
    const c1 = rp(), c2 = rp(), r1 = 10 + random() * 90, r2 = r1 * (1.2 + random());
    // Points O with |O - c2| = k |O - c1| form the Apollonius circle.
    const k = r2 / r1, mid = P((c2.x - k * k * c1.x) / (1 - k * k), (c2.y - k * k * c1.y) / (1 - k * k));
    const rad = k * d(c1, c2) / Math.abs(1 - k * k);
    for (const th of [0, 1, 2.5, 4]) {
      const O = P(mid.x + rad * Math.cos(th), mid.y + rad * Math.sin(th));
      if (Math.abs(d(O, c2) - k * d(O, c1)) > 1e-6 * (1 + d(O, c2))) ok = false;
    }
  }
  check("claim true: circles of different sizes have a whole circle of possible centres", ok);
}

{
  // "Exactly one spiral similarity maps one segment onto the other": one for
  // each way of pairing the ends, so two for the segments as sets.
  let two = 0;
  for (let i = 0; i < 1000; i++) {
    const { q: [a, b, c, e] } = general();
    const g = C.analyse(a, b, c, e), h = C.analyse(a, b, e, c);
    if (g.kind === "spiral" && h.kind === "spiral" && d(g.O, h.O) > 1e-3 &&
      Math.abs(Math.abs(g.turn - h.turn) - 180) < 1e-6) two++;
  }
  check("correction: swapping which end goes where gives a second spiral similarity", two === 1000, String(two));
}

{
  // "Translation happens wherever the segments are equal and parallel": only if
  // they also point the same way; the other way round it is a half turn.
  const a = P(100, 100), b = P(200, 130);
  const slide = C.analyse(a, b, P(150, 300), P(250, 330));
  const flip = C.analyse(a, b, P(250, 330), P(150, 300));
  equal("equal, parallel, same direction: a translation", slide.kind, "translation");
  check("correction: equal, parallel, opposite direction: a half turn about a centre",
    flip.kind === "spiral" && Math.abs(Math.abs(flip.turn) - 180) < 1e-9 && Math.abs(flip.ratio - 1) < 1e-9 &&
    d(flip.O, P(175, 215)) < 1e-9);
  const same = C.describe(Object.assign(C.start(() => 0.5), { A: a, B: b, C: a, D: b, which: "abcd" }));
  check("equal segments in place: called the identity, not a slide",
    /identity/.test(same) && !/translation/.test(same), same);
  const rot = C.analyse(a, b, P(300, 100), P(300 - 30, 200));
  check("equal lengths, not parallel: a pure rotation", Math.abs(rot.ratio - 1) < 1e-12 && Math.abs(rot.turn - 90) < 1e-9);
  const grow = C.analyse(a, b, P(100, 250), P(300, 310));
  check("parallel, unequal: a central similarity, centre where AC meets BD",
    Math.abs(grow.turn) < 1e-9 && grow.P === null && d(grow.O, C.lineMeet(a, P(100, 250), b, P(300, 310))) < 1e-6);
}

{
  // The proof: APC and AOC are equal or supplementary, so are BPD and BOD, and
  // AOB = COD. But "in both cases APC = BPD" does not cover every picture.
  let all = 0, inscribed = 0, concl = 0, mixed = 0, rule = 0, similar = 0, other = 0, directed = 0;
  const seen = new Set();
  for (let i = 0; i < 4000; i++) {
    const { q: [a, b, c, e], g } = general();
    const { O, P: X } = g;
    all++;
    const eq = (x, y) => Math.abs(x - y) < 1e-5, sup = (x, y) => Math.abs(x + y - 180) < 1e-5;
    const apc = ang(X, a, c), aoc = ang(O, a, c), bpd = ang(X, b, e), bod = ang(O, b, e);
    if ((eq(apc, aoc) || sup(apc, aoc)) && (eq(bpd, bod) || sup(bpd, bod))) inscribed++;
    if (eq(aoc, bod) && eq(ang(O, a, b), ang(O, c, e))) concl++;
    if (!eq(apc, bpd)) mixed++;
    const between = (u, v) => dot(sub(u, X), sub(v, X)) < 0;
    if (!eq(apc, bpd) === (between(a, b) !== between(c, e) && !eq(apc, 90)) && (eq(apc, bpd) || sup(apc, bpd))) rule++;
    seen.add(`${eq(apc, aoc)}${eq(bpd, bod)}`);
    if (eq(ang(a, O, b), ang(c, O, e)) && Math.abs(d(O, a) * d(O, e) - d(O, b) * d(O, c)) < 1e-4) similar++;
    // directed angles between lines, modulo a half turn
    const mod = (x) => Math.abs(Math.sin(x));
    if (mod(signed(O, a, c) - signed(X, a, c)) < 1e-6 && mod(signed(O, b, e) - signed(X, b, e)) < 1e-6) directed++;
    // triangles AOC and BOD are similar too
    if (Math.abs(signed(O, a, c) - signed(O, b, e)) % (2 * Math.PI) < 1e-6 &&
      Math.abs(d(O, a) * d(O, e) - d(O, c) * d(O, b)) < 1e-4) other++;
  }
  check("claim true: each angle at O equals or supplements the angle at P", inscribed === all, `${inscribed}/${all}`);
  check("claim true: AOB = COD (and AOC = BOD)", concl === all, `${concl}/${all}`);
  check("claim true: OA/OC = OB/OD with equal angles at A and C, so AOB ~ COD", similar === all, `${similar}/${all}`);
  check("directed angles between lines agree in every picture", directed === all, `${directed}/${all}`);
  check("correction: in many pictures APC and BPD are not equal", mixed > 200, `${mixed}/${all}`);
  check("they add to 180 exactly when P lies inside just one of AB, CD", rule === all, `${rule}/${all}`);
  check("the page's two cases are not the only ones", seen.size === 4, [...seen].join(" "));
  check("claim true: triangles AOC and BOD are directly similar as well", other === all, `${other}/${all}`);
}

{
  // "AOB ~ COD iff AOC ~ BOD" needs the similarity to keep orientation.
  const O = P(0, 0);
  const at = (r, deg) => P(r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180));
  const a = at(10, 0), b = at(20, 60), c = at(15, 100), e = at(30, 40); // COD is AOB mirrored and enlarged
  const near = (x, y) => Math.abs(x - y) < 1e-9;
  check("AOB ~ COD as a mirror pair", near(d(O, c) / d(O, a), d(O, e) / d(O, b)) && near(ang(O, a, b), ang(O, c, e)) &&
    signed(O, a, b) * signed(O, c, e) < 0);
  check("correction: then AOC and BOD are not similar", !near(ang(O, a, c), ang(O, b, e)),
    `${ang(O, a, c)} ${ang(O, b, e)}`);
}

{
  // The four circles of a 4-line in general position pass through one point.
  let ok = 0;
  for (let i = 0; i < 2000; i++) {
    const { q: [a, b, c, e], g, h } = general();
    const four = [...g.circles, ...h.circles];
    if (four.every((k) => k && k.type === "circle" && Math.abs(d(g.O, k.c) - k.r) < 1e-6 * (1 + k.r)) && d(g.O, h.O) < 1e-6) ok++;
  }
  check("claim true: the four circles ACP, BDP, ABQ, CDQ are concurrent at O", ok === 2000, String(ok));
}

/* ------------------------------------------------- 5. the awkward pictures */

{
  const line = C.analyse(P(100, 100), P(200, 100), P(300, 100), P(500, 100));
  check("all four on one line: a centre, no circles", line.collinear && !line.circles[0] && finite(line.O));
  const onA = C.analyse(P(200, 200), P(300, 200), P(200, 100), P(200, 60));
  check("A not on line CD here", onA.P && d(onA.P, P(200, 200)) < 1e-9);
  check("P on A: the circle touches AB there and still passes through O",
    onA.circles[0] && onA.circles[0].touches === "x" && Math.abs(d(onA.O, onA.circles[0].c) - onA.circles[0].r) < 1e-9 &&
    Math.abs(onA.circles[0].c.x - 200) < 1e-9);
  const j = applet(P(200, 200), P(300, 200), P(200, 100), P(200, 60));
  check("there the applet had no O", j.o === null);
  // The touching circle really is the limit of circles through nearby points.
  const near = C.analyse(P(200, 200.001), P(300, 200), P(200, 100), P(200, 60));
  check("limit of the nearby circles", d(near.circles[0].c, onA.circles[0].c) < 0.1);
  const fixed = C.analyse(P(200, 200), P(300, 200), P(200, 200), P(200, 60));
  check("A on C: O is that point", d(fixed.O, P(200, 200)) < 1e-9 && fixed.circles[0] === null);
  check("a segment shrunk to a point is refused", C.analyse(P(1, 1), P(1, 1), P(5, 5), P(9, 5)).kind === "short" &&
    C.analyse(P(1, 1), P(3, 1), P(5, 5), P(5, 5)).O === null);
  const miss = C.describe({ A: P(100, 100), B: P(400, 100), C: P(100, 200), D: P(400, 201), which: "abcd", names: true });
  check("nearly parallel is not called parallel", !/are parallel/.test(miss) && /off the picture/.test(miss), miss);
  const nearly = C.describe({ A: P(100, 100), B: P(400, 100), C: P(100, 200), D: P(300, 400 - 1), which: "abcd", names: true });
  check("a near-straight turn is not rounded away", !/touch/.test(nearly), nearly);
  const almost = C.describe({ A: P(100, 100), B: P(500, 100), C: P(100, 300), D: P(500, 300.1), which: "abcd", names: true });
  check("a ratio just over 1 is said so", /just over ×1\b/.test(almost) && /just over 0/.test(almost), almost);
  console.log(`     compared ${compared} pictures with the applet (worst ${worst.toExponential(1)}), ` +
    `${nearTangent} near-tangent set aside, ${npe} where the applet's quadratic had no root; ` +
    `${total} lattice placings`);
}

done("spiral-sim");
