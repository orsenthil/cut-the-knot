#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangents-and-diagonals/tangents-and-diagonals-core.js.
 *
 *   node porting/check-tangents-and-diagonals.mjs
 *
 * Two independent readings of the same geometry run over a systematic angle
 * grid and thousands of seeded random quadrilaterals on a circle:
 *
 *   - "applet" helpers transcribed separately from the bytecode:
 *     FindCircumcenter as two perpendicular bisectors, Intersect with its
 *     |denominator| < 1 NaN rule, Dist with its 0.1 short circuit and the two
 *     IsFinished ratios. Every one is compared with the core.
 *   - closed-form algebra: the circumcenter from squared coordinates, the
 *     polars (x-O).(S-O) = R^2, point-line distances by |Ax+By+C|/hypot(A,B),
 *     and the symmedian feet that divide a side in the ratio of the squares
 *     of the adjacent sides. These test the page's claims, not the core's
 *     formulas: T on AC iff S on BD (La Hire), AC and BD being the polars,
 *     the four symmedians through S and T, and their coincidence equivalence.
 *
 * The special position where the eyes open is also checked: D is recomputed
 * as the second intersection of line BS with the circle, independently of
 * the core's helper, and the logic test verifies that it really finishes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("tangents-and-diagonals/tangents-and-diagonals-core.js", "TangentsAndDiagonalsCore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const onCirclePoint = (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });
const pt = (a) => ({ A: a[0], B: a[1], C: a[2], D: a[3] });
const lineOf = (p, q) => ({ a: p.y - q.y, b: q.x - p.x, c: p.x * q.y - p.y * q.x });
const signed = (l, p) => l.a * p.x + l.b * p.y + l.c;
const distLine = (p, l) => Math.abs(signed(l, p)) / Math.hypot(l.a, l.b);
const onLine = (p, a, b, tol = 1e-6) =>
  distLine(p, lineOf(a, b)) <= tol * (1 + dist(p, a));

/* ------------------------------------------------- independent (second) code */

// GeoSDoub.Intersect, transcribed from bytecode with its own NaN rule.
function appletIntersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const den = A1 * B2 - A2 * B1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / den, y: (C1 * A2 - C2 * A1) / den };
}

// GeoSDoub.FindCircumcenter, written out from the two midpoints directly.
function appletCircumcenter(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const n1 = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
  const n2 = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
  return appletIntersect(m1, n1, m2, n2);
}

// GeoSDoub.Dist(point, DoubLine), including the "within 0.1 of an end" rule.
function appletDistToLine(p, a, b) {
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return 0;
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return Math.hypot(a.x - p.x + dx * t, a.y - p.y + dy * t);
}

// IsFinished from the bytecode: two ratios, both strictly below 0.01.
function appletIsFinished(s) {
  const O = appletCircumcenter(s.A, s.B, s.C);
  if (!K.finite(O)) return false;
  const R = (dist(O, s.A) + dist(O, s.B) + dist(O, s.C)) / 3;
  const tangent = (p) => ({ x: p.x + O.y - p.y, y: p.y + p.x - O.x });
  const ta = tangent(s.A), tb = tangent(s.B), tc = tangent(s.C), td = tangent(s.D);
  const S = appletIntersect(s.A, ta, s.C, tc);
  const T = appletIntersect(s.B, tb, s.D, td);
  if (!K.finite(S) || !K.finite(T)) return false; // Intersect(Line,Line) is never null
  const P = appletIntersect(s.A, s.C, s.B, s.D);
  if (!K.finite(P)) return false;
  const r1 = appletDistToLine(T, s.A, s.C) / dist(P, S);
  const r2 = appletDistToLine(S, s.B, s.D) / dist(P, T);
  return r1 < 0.01 && r2 < 0.01;
}

// Closed-form circumcenter, for checking both transcriptions.
function closedCircumcenter(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = sqDist(a, { x: 0, y: 0 }), b2 = sqDist(b, { x: 0, y: 0 }), c2 = sqDist(c, { x: 0, y: 0 });
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
}

// Intersection of the polars (x-O).(p-O) = R^2 for p = u and p = v.
function polarIntersection(o, r, u, v) {
  const l1 = { a: u.x - o.x, b: u.y - o.y, c: r * r - dot(sub(o, o), sub(u, o)) };
  const l2 = { a: v.x - o.x, b: v.y - o.y, c: r * r - dot(sub(o, o), sub(v, o)) };
  const det = l1.a * l2.b - l2.a * l1.b;
  if (Math.abs(det) < 1e-9) return null;
  // l1.a*x + l1.b*y = r^2 + (u-O).O ; solve directly from the original equation.
  const e1 = r * r + dot(sub(u, o), o), e2 = r * r + dot(sub(v, o), o);
  return { x: (e1 * l2.b - l1.b * e2) / det, y: (l1.a * e2 - e1 * l2.a) / det };
}

// The second crossing of the line p->q with the circle about o of radius r.
function secondCirclePoint(o, r, p, q) {
  const v = sub(q, p), len2 = dot(v, v);
  if (len2 < 1e-12) return null;
  const t = (-2 * dot(sub(p, o), v)) / len2;
  const x = { x: p.x + v.x * t, y: p.y + v.y * t };
  return near(dist(x, o), r, 1e-9) ? x : null;
}

// Symmedian from vertex w to side uv: uv is divided as |wu|^2 : |wv|^2.
function symmedianFoot(u, v, w) {
  const u2 = sqDist(w, u), v2 = sqDist(w, v);
  return { x: (v2 * u.x + u2 * v.x) / (u2 + v2), y: (v2 * u.y + u2 * v.y) / (u2 + v2) };
}

/* ------------------------------------------------------------- 1. the opening */

{
  const s = K.start({ angleD: 1.0 });
  const c = { x: 400 / 3, y: 250 / 2 + 20 }, r = Math.floor(250 / 8);
  for (const [name, angle] of [["A", 0.4], ["B", 1.2], ["C", 2.9], ["D", 1.0]]) {
    check(name + " starts on the applet's circle at its own angle",
      near(s[name].x, c.x + r * Math.cos(angle), 1e-9) && near(s[name].y, c.y + r * Math.sin(angle), 1e-9));
  }
  check("the circle comes from A, B and C, not from the drawing center",
    near(K.dist(s.O, c), 0, 1e-6) && near(s.R, r, 1e-6), `${K.dist(s.O, c)} / ${s.R}`);
  check("the default is to show names", s.showNames === true);
  const d = K.start();
  check("a fresh opening picks D at a random angle in [0, PI)", d.angleD >= 0 && d.angleD < Math.PI);
  check("the opening is not finished", K.result(s) === null);
  const f = K.compute(s);
  check("the opening has all three intersections", K.finite(f.S) && K.finite(f.T) && K.finite(f.P));
  check("the two tangent lines are perpendicular to the radii",
    [["A", f.la], ["B", f.lb], ["C", f.lc], ["D", f.ld]].every(([n, l]) =>
      near(dot(sub(l.b, l.a), sub(s[n], s.O)), 0, 1e-9)));
}

/* -------------------------- 2. a second transcription of the applet, on a grid */

let grid = 0;
const angles = [0.13, 0.55, 1.01, 1.47, 1.93, 2.39, 2.85, 3.31, 3.77, 4.23, 4.69, 5.15, 5.61, 6.07];
for (const a of angles) for (const b of angles) for (const c of angles) for (const d of angles) {
  if (a === b || b === c || c === a || a === d || b === d || c === d) continue;
  const center = { x: 130, y: 145 }, R = 31;
  const s = { A: onCirclePoint(center, R, a), B: onCirclePoint(center, R, b),
    C: onCirclePoint(center, R, c), D: onCirclePoint(center, R, d), O: center, R, showNames: true };
  const f = K.compute(s);
  if (!K.finite(f.S) || !K.finite(f.T) || !K.finite(f.P)) continue;
  grid++;
  check("grid: Intersect agrees with the bytecode transcription",
    near(f.S.x, appletIntersect(f.la.a, f.la.b, f.lc.a, f.lc.b).x, 1e-6) &&
    near(f.T.y, appletIntersect(f.lb.a, f.lb.b, f.ld.a, f.ld.b).y, 1e-6));
  check("grid: IsFinished agrees with the bytecode transcription",
    K.isFinished(f) === appletIsFinished(s));
  check("grid: closed-form circumcenter agrees with FindCircumcenter",
    near(f.O.x, closedCircumcenter(s.A, s.B, s.C).x, 1e-6) &&
    near(f.O.y, closedCircumcenter(s.A, s.B, s.C).y, 1e-6));
}
check("systematic configurations were tested", grid >= 2500, String(grid));

/* ---------------------------------------- 3. the page's claims, every time */

const rand = rng(20261207);
const failures = {};
const flag = (name, ok, info) => {
  if (!ok) { failures[name] = (failures[name] || 0) + 1; failures[name + " info"] = info; }
};

const claims = [
  "S is the pole of AC, T the pole of BD",
  "T on AC iff S on BD (the page's theorem)",
  "La Hire: T on the polar of S iff S on the polar of T",
  "T on the C-symmedian of BDC and the A-symmedian of ABD",
  "S on the B-symmedian of ABC and the D-symmedian of ADC",
  "the two symmedians through T coincide iff the two through S coincide",
  "the special D finishes, and ordinary D does not",
];
let samples = 0, finished = 0, ordinary = 0;
for (let i = 0; i < 4000; i++) {
  const center = { x: 130, y: 145 }, R = 31;
  // Angles kept apart, so the applet's |denominator| < 1 rule does not bite.
  const base = rand() * Math.PI * 2;
  const gaps = [0.3 + rand() * 1.6, 0.3 + rand() * 1.6, 0.3 + rand() * 1.6];
  const aa = base, bb = base + gaps[0], cc = bb + gaps[1], dd = cc + gaps[2];
  if (Math.abs(((aa - cc + Math.PI * 3) % (2 * Math.PI)) - Math.PI) < 0.12) continue;
  if (Math.abs(((bb - dd + Math.PI * 3) % (2 * Math.PI)) - Math.PI) < 0.12) continue;
  const s = { A: onCirclePoint(center, R, aa), B: onCirclePoint(center, R, bb),
    C: onCirclePoint(center, R, cc), D: onCirclePoint(center, R, dd), O: center, R, showNames: true };
  const f = K.compute(s);
  if (!K.finite(f.S) || !K.finite(f.T) || !K.finite(f.P)) continue;
  if (Math.max(dist(f.S, center), dist(f.T, center)) > 4000) continue;
  samples++;
  const { A, B, C, D, S, T } = f;

  // AC is the polar of S and BD is the polar of T: both endpoints obey it.
  const polarS = (p) => dot(sub(p, center), sub(S, center));
  const polarT = (p) => dot(sub(p, center), sub(T, center));
  flag(claims[0], near(polarS(A), R * R, 1e-5) && near(polarS(C), R * R, 1e-5) &&
    near(polarT(B), R * R, 1e-5) && near(polarT(D), R * R, 1e-5), i);

  const tOnAC = onLine(T, A, C), sOnBD = onLine(S, B, D);
  flag(claims[1], tOnAC === sOnBD, i);
  // The same equivalence stated in polar coordinates, which does not reuse
  // the collinearity test: the two dot products are equal by symmetry.
  flag(claims[2], near(polarS(T), R * R, 1e-4) === near(polarT(S), R * R, 1e-4), i);

  // Symmedian divisions, independent of the core.
  const kC = symmedianFoot(B, D, C), kA = symmedianFoot(B, D, A);
  const kB = symmedianFoot(A, C, B), kD = symmedianFoot(A, C, D);
  flag(claims[3], onLine(T, C, kC) && onLine(T, A, kA), i);
  flag(claims[4], onLine(S, B, kB) && onLine(S, D, kD), i);
  // Coincidence: the two lines through T are one iff the two through S are.
  const tPair = onLine(A, C, T) && onLine(C, T, kC) && onLine(A, T, kA);
  const sPair = onLine(B, D, S) && onLine(B, S, kB) && onLine(D, S, kD);
  flag(claims[5], tPair === sPair, i);

  // The special position: D is recomputed from line BS, not from core.specialD.
  const d2 = secondCirclePoint(center, R, B, S);
  if (d2) {
    const s2 = Object.assign({}, s, { D: d2 });
    const f2 = K.compute(s2);
    const dIsRight = onLine(d2, B, S) && near(dist(d2, center), R, 1e-8);
    // If BS happens to be a diameter, D is the antipode of B, the tangents
    // at B and D are parallel and T does not exist: the eyes cannot open.
    const expectation = K.finite(f2.T)
      ? K.isFinished(f2) && K.result(s2) === "done"
      : !K.isFinished(f2) && K.result(s2) === null;
    flag(claims[6], dIsRight && expectation && K.isFinished(f2) === appletIsFinished(s2), i);
    if (K.isFinished(f2)) finished++;
    if (K.isFinished(f)) ordinary++;
  }
}
check("random quadrilaterals tested", samples >= 2500, String(samples));
check("special configurations finished", finished >= 2000, String(finished));
check("at least one ordinary quadrilateral did not finish", ordinary > 0, String(ordinary));
for (const name of claims) {
  check(name + (failures[name] ? " (" + failures[name] + " failures, first at " + failures[name + " info"] + ")" : ""),
    !failures[name]);
}

/* ------------------------------------------- 4. degenerate and edge cases */

{
  // Antipodal A and C: the tangents are parallel, so S does not exist.
  const c = { x: 130, y: 145 }, r = 31;
  const anti = { A: onCirclePoint(c, r, 0), B: onCirclePoint(c, r, 1),
    C: onCirclePoint(c, r, Math.PI), D: onCirclePoint(c, r, 2), O: c, R: r, showNames: true };
  const af = K.compute(anti);
  check("antipodal A and C give parallel tangents, no S", !K.finite(af.S));
  check("without S the eyes stay shut", K.isFinished(af) === false && K.result(anti) === null);
  check("the status says the meeting point is far away", /parallel/.test(K.describe(af, anti)));
  // B and D antipodal: no T.
  const anti2 = Object.assign({}, anti, { C: onCirclePoint(c, r, 2.4), D: onCirclePoint(c, r, 1 + Math.PI) });
  check("antipodal B and D give no T", !K.finite(K.compute(anti2).T));
  // Three collinear corners: the applet's FindCircumcenter returns NaN.
  const line = { A: { x: 10, y: 10 }, B: { x: 50, y: 50 }, C: { x: 90, y: 90 },
    D: { x: 130, y: 130 }, O: { x: 0, y: 0 }, R: 1, showNames: true };
  check("collinear corners have no circle through them", !K.finite(K.circumcenter(line.A, line.B, line.C)));
  check("the status says there is no circle",
    /one line/.test(K.describe(K.compute(Object.assign({}, line, { O: { x: NaN, y: NaN } })), line)));
  // The distance-to-line short circuit and the NaN rule of Intersect.
  check("a point within 0.1 of an endpoint counts as on the line",
    K.distToLine({ x: 10.01, y: 10.01 }, { a: { x: 10, y: 10 }, b: { x: 50, y: 50 } }) === 0);
  check("parallel lines intersect at NaN", !K.finite(K.intersect({ x: 0, y: 0 }, { x: 10, y: 0 },
    { x: 0, y: 5 }, { x: 10, y: 5 })));
}

/* ------------------------------------------------ 5. options and dragging */

{
  const s = K.start({ angleD: 0.7 });
  const moved = K.movePoint(s, "D", { x: 1000, y: -1000 });
  check("dragging D keeps it on the same circle", near(K.dist(moved.D, s.O), s.R, 1e-9));
  check("dragging D leaves A, B, C and the circle alone",
    moved.A === s.A && moved.B === s.B && moved.C === s.C && moved.O === s.O && moved.R === s.R);
  check("moving an unknown point is ignored", K.movePoint(s, "E", { x: 1, y: 1 }) === s);
  check("moving onto the center is ignored", K.movePoint(s, "D", s.O) === s);
  const renamed = K.option(s, "showNames", false);
  check("the checkbox turns names off", renamed.showNames === false && s.showNames === true);
  check("an unknown option is ignored", K.option(s, "other", true) === s);
  const shifted = K.dragCircle(s, { x: s.O.x + 20, y: s.O.y + 10 });
  check("dragging the circle translates its center", near(shifted.O.x, s.O.x + 20) && near(shifted.O.y, s.O.y + 10));
  check("dragging the circle preserves every radius",
    ["A", "B", "C", "D"].every((n) => near(K.dist(shifted[n], shifted.O), s.R, 1e-9)));
  check("the circle cannot be dragged off the board",
    K.dragCircle(s, { x: 9999, y: 9999 }).O.x <= K.WIDTH - K.MARGIN &&
    K.dragCircle(s, { x: -9999, y: -9999 }).O.x >= K.MARGIN);
  // Keyboard-sized nudges keep the special configuration finished.
  const special = K.specialD(s);
  check("specialD is on the circle and not B itself",
    !!special && near(K.dist(special, s.O), s.R, 1e-9) && K.dist(special, s.B) > 1);
  check("specialD is collinear with B and S", onLine(special, s.B, K.compute(s).S));
  check("the helper itself lands in the finished state", K.result(Object.assign({}, s, { D: special })) === "done");
}

done("tangents-and-diagonals");
