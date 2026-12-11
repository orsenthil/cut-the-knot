#!/usr/bin/env node
"use strict";

/*
 * Logic test for imo1959-5/imo1959-5-core.js.
 *
 *   node porting/check-imo1959-5.mjs
 *
 * Three parts:
 *
 * 1. A second transcription of IMO1959_5Canvas.Compute, written here straight
 *    from the byte code (the Rotate expression in its own order, the line
 *    intersection by Cramer's rule, the X and Y branches of the circle-circle
 *    intersection, the "other crossing" distance test), compared point by
 *    point with the core over the applet's start, a grid of horizontal bases
 *    and hundreds of random drawings with A and B anywhere.
 *
 * 2. Every claim of the cut-the-knot page "Squares in Circles", swept over
 *    thousands of M values for five bases: N = AF ∩ BC, N on both square
 *    circles, N on the circle with AB as diameter, the 45° angles, MN through
 *    the fixed S, T at height AB/4 and its locus P′Q′, PP₀ + QQ₀ = AB/2, and the
 *    circle on PQ through M and U. Where the page says "M in the interior",
 *    the sweep also pins down what happens when M leaves the segment.
 *
 * 3. The state functions: the starting picture, the clamps on each handle and
 *    the checkboxes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("imo1959-5/imo1959-5-core.js", "IMO1959Core");

const pt = (x, y) => ({ x, y });
const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
const add = (p, q) => pt(p.x + q.x, p.y + q.y);
const mul = (p, k) => pt(p.x * k, p.y * k);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (a) => Math.hypot(a.x, a.y);
const gap = (p, q) => len(sub(p, q));
const mid = (p, q) => mul(add(p, q), 0.5);
const clamp01 = (v) => Math.max(-1, Math.min(1, v));
const angle = (v, p, q) => Math.acos(clamp01(dot(sub(p, v), sub(q, v)) / (gap(p, v) * gap(q, v))));
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------- 1. the applet's Compute, a second time */

/**
 * IMO1959_5Canvas.Compute() transcribed literally: the byte code's expression
 * order, GeoSDoub.Intersect's determinant test (|det| < 1 gives NaN), both
 * branches of the circle-circle intersection and Other's distance test.
 */
function refCompute(A, B, M) {
  const PI2 = Math.PI / 2, CS = Math.cos(PI2), SN = Math.sin(PI2);
  const rot = (p, c, sign) => ({
    x: p.x + CS * (c.x - p.x) - sign * SN * (c.y - p.y),
    y: p.y + sign * SN * (c.x - p.x) + CS * (c.y - p.y),
  });
  const D = rot(A, M, -1);
  const Cc = rot(M, A, 1);
  const E = rot(B, M, 1);
  const F = rot(M, B, -1);
  const P = { x: (A.x + Cc.x) / 2, y: (A.y + Cc.y) / 2 };
  const Q = { x: (B.x + F.x) / 2, y: (B.y + F.y) / 2 };
  const T = { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 };
  const circleT = { x: T.x, y: T.y, r: gap(P, Q) / 2 };

  // GeoSDoub.Intersect(A, F, B, C)
  const la = A.y - F.y, lb = F.x - A.x, lc = A.x * F.y - A.y * F.x;
  const ld = B.y - Cc.y, le = Cc.x - B.x, lf = B.x * Cc.y - B.y * Cc.x;
  const det = la * le - ld * lb;
  const Nline = Math.abs(det) >= 1
    ? { x: (lb * lf - le * lc) / det, y: (lc * ld - lf * la) / det }
    : { x: NaN, y: NaN };

  const circleA = { x: P.x, y: P.y, r: gap(P, M) };
  const circleB = { x: Q.x, y: Q.y, r: gap(Q, M) };
  const c1 = circleA, c2 = circleB;
  let pts;
  if (Math.abs(c1.x - c2.x) > 1) {
    const slope = -(c1.y - c2.y) / (c1.x - c2.x);
    const xm = ((c1.x * c1.x - c2.x * c2.x) + (c1.y * c1.y - c2.y * c2.y)
      - c1.r * c1.r + c2.r * c2.r) / 2 / (c1.x - c2.x);
    const dx = xm - c1.x, aa = slope * slope + 1;
    const bb = slope * dx - c1.y, cc = dx * dx + c1.y * c1.y - c1.r * c1.r;
    const disc = bb * bb - aa * cc;
    if (disc < 0) { pts = null; } else {
      const root = Math.sqrt(disc), y1 = (-bb + root) / aa, y2 = (-bb - root) / aa;
      pts = [{ x: slope * y1 + xm, y: y1 }, { x: slope * y2 + xm, y: y2 }];
    }
  } else if (Math.abs(c1.y - c2.y) > 1) {
    const slope = -(c1.x - c2.x) / (c1.y - c2.y);
    const ym = ((c1.y * c1.y - c2.y * c2.y) + (c1.x * c1.x - c2.x * c2.x)
      - c1.r * c1.r + c2.r * c2.r) / 2 / (c1.y - c2.y);
    const dy = ym - c1.y, aa = slope * slope + 1;
    const bb = slope * dy - c1.x, cc = dy * dy + c1.x * c1.x - c1.r * c1.r;
    const disc = bb * bb - aa * cc;
    if (disc < 0) { pts = null; } else {
      const root = Math.sqrt(disc), x1 = (-bb + root) / aa, x2 = (-bb - root) / aa;
      pts = [{ x: x1, y: slope * x1 + ym }, { x: x2, y: slope * x2 + ym }];
    }
  } else {
    pts = [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  }
  const N = pts ? (gap(pts[0], M) >= 1 ? pts[0] : pts[1]) : null;

  const centre = mid(A, B);
  const circle = { x: centre.x, y: centre.y, r: Math.abs(B.x - A.x) / 2 };
  const S = { x: circle.x, y: circle.y + circle.r };
  const U = { x: circle.x, y: circle.y - circle.r };
  const d = (B.x - A.x) / 4;
  const PP = { x: A.x + d, y: A.y - d };
  const QQ = { x: B.x - d, y: B.y - d };
  const PQ = { p: PP, q: QQ };
  const P0 = { x: P.x, y: A.y };
  const Q0 = { x: Q.x, y: A.y };
  const nice = { x: (A.x + D.x + B.x + Cc.x) / 4, y: (A.y + D.y + B.y + Cc.y) / 4 };
  return { C: Cc, D, E, F, P, Q, T, circleT, circleA, circleB, N, Nline, circle, S, U, PP, QQ, PQ, P0, Q0, nice };
}

/* Compare the core with that transcription, field by field. */
const fields = ["C", "D", "E", "F", "P", "Q", "T", "circleT", "circleA", "circleB",
  "N", "Nline", "circle", "S", "U", "PP", "QQ", "P0", "Q0", "nice"];
const worst = Object.fromEntries(fields.map((k) => [k, 0]));
const compareOne = (got, want, name) => {
  if (want == null || !want) return;
  const scale = Math.max(1, Math.abs(want.x || 0), Math.abs(want.y || 0), Math.abs(want.r || 0));
  let e = Math.abs(got.x - want.x) / scale + Math.abs(got.y - want.y) / scale;
  if ("r" in want) e += Math.abs(got.r - want.r) / scale;
  worst[name] = Math.max(worst[name], e);
};
let drawings = 0;
const compareAt = (A, B, M) => {
  const got = C.compute({ A, B, M });
  const want = refCompute(A, B, M);
  for (const k of fields) {
    if (k === "PQ") {
      compareOne(got.PQ.p, want.PQ.p, "PQ");
      compareOne(got.PQ.q, want.PQ.q, "PQ");
    } else {
      compareOne(got[k], want[k], k);
    }
  }
  drawings++;
};

// The applet's own start.
compareAt(pt(150, 380), pt(450, 380), pt(350, 380));
// A grid of horizontal bases with M on the segment and well outside it.
for (let L = 180; L <= 320; L += 20) {
  for (let i = -100; i <= 300; i++) compareAt(pt(0, 0), pt(L, 0), pt((L * i) / 200, 0));
}
// Random drawings, AB not horizontal: Rotate, Intersect and the |B.x−A.x|/2
// radius must all follow the applet anywhere.
const random = rng(1959);
for (let i = 0; i < 400; i++) {
  const A = pt(20 + random() * 200, 20 + random() * 500);
  const B = pt(A.x + 40 + random() * 360, 20 + random() * 500);
  const M = pt(-100 + random() * 800, -100 + random() * 760);
  compareAt(A, B, M);
}
check(`the core computes the applet's points on ${drawings} drawings`, drawings >= 2000, String(drawings));
for (const k of fields) {
  check(`${k} matches the byte-code transcription`, worst[k] < 1e-9, `error ${worst[k]}`);
}

/* ------------------------- 2. the page's claims, swept over many M values */

const Ls = [180, 220, 260, 300, 320];
const sweep = [];
for (const L of Ls) {
  for (let i = -200; i <= 600; i++) {
    const m = (L * i) / 400; // −L/2 … 3L/2
    const d = C.compute({ A: pt(0, 0), B: pt(L, 0), M: pt(m, 0) });
    if (d.N && gap(d.N, d.M) >= 1) sweep.push({ L, m, d });
  }
}
check(`the sweep reaches ${sweep.length} non-degenerate drawings`, sweep.length > 3900, String(sweep.length));

const agg = {
  square1: 0, square2: 0, onCircles: 0, onSquares: 0, nEqualsNline: 0, onABCircle: 0, right: 0,
  half: 0, throughS: 0, tHeight: 0, tX: 0, p0q0: 0, legs: 0, legSum: 0, legSumOut: 0,
  pOnAC: 0, qOnBF: 0, uDiagonals: 0, pqCircle: 0, tLocus: 0,
};
let sideOutside = 0, halfOutside = 0, sweepM = 0, outsideCount = 0, interiorCount = 0;
for (const { L, m, d } of sweep) {
  sweepM++;
  // both squares are squares: four equal sides and four right angles each
  agg.square1 = Math.max(agg.square1,
    Math.abs(gap(d.A, d.M) - gap(d.M, d.C)), Math.abs(gap(d.M, d.C) - gap(d.C, d.D)),
    Math.abs(gap(d.C, d.D) - gap(d.D, d.A)),
    Math.abs(dot(sub(d.A, d.M), sub(d.C, d.M))), Math.abs(dot(sub(d.M, d.C), sub(d.D, d.C))),
    Math.abs(dot(sub(d.C, d.D), sub(d.A, d.D))), Math.abs(dot(sub(d.D, d.A), sub(d.M, d.A))));
  agg.square2 = Math.max(agg.square2,
    Math.abs(gap(d.M, d.B) - gap(d.B, d.E)), Math.abs(gap(d.B, d.E) - gap(d.E, d.F)),
    Math.abs(gap(d.E, d.F) - gap(d.F, d.M)),
    Math.abs(dot(sub(d.M, d.B), sub(d.E, d.B))), Math.abs(dot(sub(d.B, d.E), sub(d.F, d.E))),
    Math.abs(dot(sub(d.E, d.F), sub(d.M, d.F))), Math.abs(dot(sub(d.F, d.M), sub(d.B, d.M))));
  // N is on both circumcircles, and is the crossing that is not M
  agg.onCircles = Math.max(agg.onCircles,
    Math.abs(gap(d.N, d.circleA) - d.circleA.r), Math.abs(gap(d.N, d.circleB) - d.circleB.r));
  // the squares' own four vertices lie on them too: P is the centre, AC is a
  // diameter of the first circle, BQ of the second
  agg.onSquares = Math.max(agg.onSquares,
    Math.abs(gap(d.P, d.A) - d.circleA.r), Math.abs(gap(d.P, d.C) - d.circleA.r),
    Math.abs(gap(d.P, d.M) - d.circleA.r), Math.abs(gap(d.P, d.D) - d.circleA.r),
    Math.abs(gap(d.Q, d.B) - d.circleB.r), Math.abs(gap(d.Q, d.F) - d.circleB.r),
    Math.abs(gap(d.Q, d.M) - d.circleB.r), Math.abs(gap(d.Q, d.E) - d.circleB.r));
  // N = AF ∩ BC (the applet computes this first, then throws it away)
  agg.nEqualsNline = Math.max(agg.nEqualsNline, gap(d.N, d.Nline));
  // N is on the circle with AB as diameter
  agg.onABCircle = Math.max(agg.onABCircle, Math.abs(gap(d.N, d.circle) - d.circle.r));
  // angles: ANB is right, MN bisects it for M interior; outside one angle is
  // the supplement (135°)
  agg.right = Math.max(agg.right, Math.abs(angle(d.N, d.A, d.B) - Math.PI / 2));
  const a1 = angle(d.N, d.A, d.M), a2 = angle(d.N, d.M, d.B);
  if (m > 1e-9 && m < L - 1e-9) {
    interiorCount++;
    agg.half = Math.max(agg.half, Math.abs(a1 - Math.PI / 4), Math.abs(a2 - Math.PI / 4));
  } else {
    outsideCount++;
    const [lo, hi] = a1 < a2 ? [a1, a2] : [a2, a1];
    if (Math.abs(lo - Math.PI / 4) > 1e-6 || Math.abs(hi - 3 * Math.PI / 4) > 1e-6) halfOutside++;
  }
  // MN goes through S, wherever M is
  agg.throughS = Math.max(agg.throughS,
    Math.abs(cross(sub(d.N, d.M), sub(d.S, d.M))) / gap(d.N, d.M) / gap(d.S, d.M));
  // T: a quarter of AB above AB, and x = (L + 2m)/4
  agg.tHeight = Math.max(agg.tHeight, Math.abs(d.T.y + L / 4));
  agg.tX = Math.max(agg.tX, Math.abs(d.T.x - (L + 2 * m) / 4));
  // P₀ and Q₀ are the midpoints of AM and BM; AP₀ = PP₀, BQ₀ = QQ₀ and their
  // sum is AB/2
  const P0 = mid(d.A, d.M), Q0 = mid(d.B, d.M);
  agg.p0q0 = Math.max(agg.p0q0, gap(d.P0, P0), gap(d.Q0, Q0));
  agg.legs = Math.max(agg.legs,
    Math.abs(gap(d.A, d.P0) - gap(d.P, d.P0)), Math.abs(gap(d.B, d.Q0) - gap(d.Q, d.Q0)));
  // PP₀ + QQ₀ = AB/2 needs M inside AB; outside, the lengths add up to
  // (|AM| + |BM|)/2 instead.
  const sum = gap(d.P, d.P0) + gap(d.Q, d.Q0);
  if (m >= 0 && m <= L) agg.legSum = Math.max(agg.legSum, Math.abs(sum - L / 2));
  agg.legSumOut = Math.max(agg.legSumOut, Math.abs(sum - (Math.abs(m) + Math.abs(L - m)) / 2));
  // P on the diagonal AC, Q on BF
  agg.pOnAC = Math.max(agg.pOnAC, Math.abs(cross(sub(d.P, d.A), sub(d.C, d.A))) / L);
  agg.qOnBF = Math.max(agg.qOnBF, Math.abs(cross(sub(d.Q, d.B), sub(d.F, d.B))) / L);
  // U is the diagonals' meeting point, and the circle on PQ as diameter goes
  // through M and U
  const diag = C.lineIntersect(d.A, d.C, d.B, d.F);
  if (diag) agg.uDiagonals = Math.max(agg.uDiagonals, gap(d.U, diag));
  agg.pqCircle = Math.max(agg.pqCircle,
    Math.abs(dot(sub(d.M, d.P), sub(d.M, d.Q))) / L / L,
    Math.abs(dot(sub(d.U, d.P), sub(d.U, d.Q))) / L / L);
  // T runs over the segment P′Q′, and only over it, exactly when M is in AB
  const Pp = pt(L / 4, -L / 4), Qp = pt(3 * L / 4, -L / 4);
  const onLine = Math.abs(cross(sub(d.T, Pp), sub(Qp, Pp))) / L;
  const inSeg = dot(sub(d.T, Pp), sub(d.T, Qp)) <= 1e-9;
  agg.tLocus = Math.max(agg.tLocus, onLine);
  if ((m >= 0 && m <= L) !== inSeg) sideOutside++;
}

check("AMCD and MBEF are squares at every M", agg.square1 < 1e-9 && agg.square2 < 1e-9, `${agg.square1} ${agg.square2}`);
check("N lies on both circumscribed circles", agg.onCircles < 1e-8, String(agg.onCircles));
check("each square's four corners lie on its circle (AC and BQ are diameters)", agg.onSquares < 1e-9, String(agg.onSquares));
check("N is the same point as AF ∩ BC", agg.nEqualsNline < 1e-8, String(agg.nEqualsNline));
check("N lies on the circle with AB as diameter", agg.onABCircle < 1e-8, String(agg.onABCircle));
check("∠ANB is a right angle", agg.right < 1e-9, String(agg.right));
check(`∠ANM = ∠MNB = 45° for M interior (${interiorCount} drawings)`, agg.half < 1e-8, String(agg.half));
check(`for M outside AB one of them is the supplement, 135° (${outsideCount} drawings)`, halfOutside === 0, `${halfOutside} wrong`);
check("MN passes through the fixed point S", agg.throughS < 1e-9, String(agg.throughS));
check("T stays a quarter of AB above AB", agg.tHeight < 1e-9, String(agg.tHeight));
check("and T's x is (AB + 2·AM)/4", agg.tX < 1e-9, String(agg.tX));
check("P₀, Q₀ are the midpoints of AM, BM", agg.p0q0 < 1e-9, String(agg.p0q0));
check("AP₀ = PP₀ and BQ₀ = QQ₀", agg.legs < 1e-9, String(agg.legs));
check("PP₀ + QQ₀ = AB/2 for M inside AB", agg.legSum < 1e-9, String(agg.legSum));
check("and (|AM| + |BM|)/2 when M is outside", agg.legSumOut < 1e-9, String(agg.legSumOut));
check("P is on AC and Q is on BF", Math.max(agg.pOnAC, agg.qOnBF) < 1e-9, `${agg.pOnAC} ${agg.qOnBF}`);
check("U is the meeting of the diagonals AC and BF", agg.uDiagonals < 1e-9, String(agg.uDiagonals));
check("the circle on PQ as diameter passes through M and U", agg.pqCircle < 1e-9, String(agg.pqCircle));
check("T is on the line P′Q′ for every M", agg.tLocus < 1e-9, String(agg.tLocus));
check("and inside the segment P′Q′ exactly when M is inside AB", sideOutside === 0, `${sideOutside} disagreements`);

/* Degenerate ends: M exactly on A or B. The applet's Other() then returns M
 * itself, because both crossings are the same point; nothing may crash. */
for (const at of ["A", "B"]) {
  const base = { A: pt(0, 0), B: pt(280, 0) };
  const d = C.compute({ ...base, M: at === "A" ? base.A : base.B });
  check(`M = ${at}: the second crossing collapses onto M`, !!d.N && gap(d.N, d.M) < 1e-9,
    d.N ? String(gap(d.N, d.M)) : "no N");
  check(`M = ${at}: and AF ∩ BC is the same point`, !!d.Nline && gap(d.Nline, d.M) < 1e-9);
}
// Just outside an end, the two crossings are less than 1 apart, so Other()
// can return M itself: that is the applet's own distance test, not a bug here.
{
  const d = C.compute({ A: pt(0, 0), B: pt(180, 0), M: pt(180.45, 0) });
  check("within 1 of an end, Other may keep M (the applet's threshold)", gap(d.N, d.M) < 1,
    String(gap(d.N, d.M)));
}

/* ------------------------------------------------ 3. the position functions */

{
  const s = C.start();
  check("a new picture starts with hint and names on", s.hint === true && s.names === true);
  check("and the three statements off", !s.statement1 && !s.statement2 && !s.statement3 && !s.extra);
  check("nothing has been explored yet, so result is null", C.result(s) === null);
  const d = C.compute(s);
  check("the opening figure is not degenerate", !!d.N && gap(d.N, d.M) > 10, d.N ? String(gap(d.N, d.M)) : "no N");

  const moved = C.withPoint(s, "M", pt(200, 200));
  check("M is pulled onto the line AB", Math.abs(moved.M.y - C.BASE_Y) < 1e-9 && moved.M.x === 200);
  check("a move marks the picture explored, and result becomes done",
    moved.explored === true && moved.moves === 1 && C.result(moved) === "done");
  check("withPoint returns a new position and leaves the old one alone",
    s.M.x === 350 && s.moves === 0 && moved !== s);

  const far = C.withPoint(s, "M", pt(-500, 0));
  check("M cannot leave AB by more than its margin", far.M.x === s.A.x - C.MARGIN, String(far.M.x));
  const beyond = C.withPoint(s, "M", pt(9999, 0));
  check("on the other side too", beyond.M.x === s.B.x + C.MARGIN, String(beyond.M.x));

  const a = C.withPoint(s, "A", pt(9999, 123));
  check("A stops a minimum base before B, on the base line",
    a.A.x === s.B.x - C.MIN_L && a.A.y === C.BASE_Y, JSON.stringify(a.A));
  const b = C.withPoint(s, "B", pt(-9999, 123));
  check("B stops a minimum base after A, on the base line",
    b.B.x === s.A.x + C.MIN_L && b.B.y === C.BASE_Y, JSON.stringify(b.B));
  const wide = C.withPoint(C.withPoint(s, "B", pt(9999, 0)), "A", pt(-9999, 0));
  check("the base cannot grow past the board", wide.B.x - wide.A.x <= C.MAX_L + 1e-9,
    String(wide.B.x - wide.A.x));

  const opt = C.withOption(s, "statement2", true);
  check("a checkbox updates the position and marks it explored",
    opt.statement2 === true && opt.explored === true && s.statement2 === false);
  check("an unknown option changes nothing", C.withOption(s, "nonsense", true) === s);
  equal("all six options are known", C.OPTIONS.slice().sort(),
    ["extra", "hint", "names", "statement1", "statement2", "statement3"]);
}

done("imo1959-5");
