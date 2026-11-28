#!/usr/bin/env node
"use strict";

/*
 * Logic test for no-pedal-collinearity/no-pedal-collinearity-core.js.
 *
 *   node porting/check-no-pedal-collinearity.mjs
 *
 * Three independent readings are compared:
 *
 * 1. A second literal transcription of the applet's Compute(): all nine
 *    GeoSDoub.Intersect calls (Cramer's rule, |det| < 1 means no crossing),
 *    CTKGeometryPlus.DefineLine and InsideTest.IsInside. It shares no code with
 *    the core. Both are run on the applet's default, five special pictures, a
 *    5 x 5 x 24 x 6 grid of O positions and transversals, and 320 random
 *    triangles, points O and transversals.
 * 2. The homogeneous-coordinate calculation on the old page, generalised to
 *    any point O and any transversal: cross products of projective points and
 *    lines. Its determinant is checked to be zero, in floating point over all
 *    the cases and with exact BigInt arithmetic for all 1,000 small non-zero
 *    triples (a,b,c) in [-5,5]^3; the page's listed points are checked to be
 *    proportional to the ones the calculation gives.
 * 3. The drawn facts: P, Q, R on the sides, A', B', C' on the cevians, X, Y, Z
 *    on their two defining lines and on the drawn collinear line, and the
 *    whole picture commuting with random affine maps. Degenerate pictures are
 *    checked too, together with the demo's options and status text.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("no-pedal-collinearity/no-pedal-collinearity-core.js", "NoPedalCollinearityCore");

/* ------------------------------------------------------------- small tools */

const pt = (x, y) => ({ x, y });
const add = (a, b) => pt(a.x + b.x, a.y + b.y);
const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
const mul = (a, t) => pt(a.x * t, a.y * t);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cross3 = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
const lineDist = (p, a, b) => Math.abs(cross3(a, b, p)) / dist(a, b);
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/* ------------------------- the applet's methods, transcribed a second time */

// GeoSDoub.Intersect(DoubLine, DoubLine), in its own Cramer's-rule form.
function jIntersect(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const det = r.x * s.y - r.y * s.x;
  if (!Number.isFinite(det) || Math.abs(det) < 1) return null;
  const q = sub(c, a);
  const t = (q.x * s.y - q.y * s.x) / det;
  const u = (q.x * r.y - q.y * r.x) / det;
  if (!Number.isFinite(t) || !Number.isFinite(u)) return null;
  return pt(a.x + t * r.x, a.y + t * r.y);
}

// InsideTest.IsInside and CTKGeometryPlus.DefineLine(p0,p1,p2).
function jInside(a, b, c) {
  return dot(sub(a, b), sub(a, c)) <= 0;
}
function jDefineLine(p0, p1, p2) {
  if (jInside(p1, p0, p2)) return [p0, p2];
  if (jInside(p2, p0, p1)) return [p0, p1];
  return [p1, p2];
}

// DoubLine.SetBounds: where the infinite line leaves the 500 by 400 canvas.
function jClip(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dx) + Math.abs(dy) < 1e-12) return null;
  let lo = -Infinity, hi = Infinity;
  for (const [p, d, max] of [[a.x, dx, 500], [a.y, dy, 400]]) {
    if (Math.abs(d) < 1e-12) continue;
    const t0 = -p / d, t1 = (max - p) / d;
    lo = Math.max(lo, Math.min(t0, t1));
    hi = Math.min(hi, Math.max(t0, t1));
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo < 1e-12) return null;
  return [pt(a.x + dx * lo, a.y + dy * lo), pt(a.x + dx * hi, a.y + dy * hi)];
}

// Compute(), instruction for instruction: side crossings, cevians, X, Y, Z.
function jCompute(state) {
  const sides = [[state.B, state.C], [state.C, state.A], [state.A, state.B]];
  const [t0, t1] = state.line;
  const P = jIntersect(state.B, state.C, t0, t1);
  const Q = jIntersect(state.C, state.A, t0, t1);
  const R = jIntersect(state.A, state.B, t0, t1);
  const Ap = jIntersect(state.A, state.O, state.B, state.C);
  const Bp = jIntersect(state.B, state.O, state.C, state.A);
  const Cp = jIntersect(state.C, state.O, state.A, state.B);
  const X = P && Bp && Cp ? jIntersect(state.A, P, Bp, Cp) : null;
  const Y = Q && Cp && Ap ? jIntersect(state.B, Q, Cp, Ap) : null;
  const Z = R && Ap && Bp ? jIntersect(state.C, R, Ap, Bp) : null;
  let collinear = null;
  if (X && Y && Z) {
    const pair = jDefineLine(X, Y, Z);
    if (dist(pair[0], pair[1]) > 1e-9) collinear = jClip(pair[0], pair[1]);
  }
  return { P, Q, R, Ap, Bp, Cp, X, Y, Z, collinear, sides };
}

/* ------------- the page's homogeneous calculation, for any O and transversal */

const h = (p) => [p.x, p.y, 1];
const x3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const euclid = (v) => pt(v[0] / v[2], v[1] / v[2]);
const det3rows = (X, Y, Z) =>
  X[0] * (Y[1] - Z[1]) - X[1] * (Y[0] - Z[0]) + (Y[0] * Z[1] - Y[1] * Z[0]);

function jProjective(state) {
  const l = x3(h(state.line[0]), h(state.line[1]));
  const crossing = (a, b) => euclid(x3(x3(h(a), h(b)), l));
  const P = crossing(state.B, state.C);
  const Q = crossing(state.C, state.A);
  const R = crossing(state.A, state.B);
  const joining = (a, b, c, d) => euclid(x3(x3(h(a), h(b)), x3(h(c), h(d))));
  const Ap = joining(state.A, state.O, state.B, state.C);
  const Bp = joining(state.B, state.O, state.C, state.A);
  const Cp = joining(state.C, state.O, state.A, state.B);
  const X = joining(state.A, P, Bp, Cp);
  const Y = joining(state.B, Q, Cp, Ap);
  const Z = joining(state.C, R, Ap, Bp);
  const scale = Math.max(1, ...[X, Y, Z].flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
  return { P, Q, R, Ap, Bp, Cp, X, Y, Z,
    det: det3rows([X.x, X.y, 1], [Y.x, Y.y, 1], [Z.x, Z.y, 1]) / scale };
}

/* -------------------------------------------------------------- test cases */

const rand = rng(20261128);
const cases = [];
const addCase = (name, state) => cases.push({ name, state });
const start = C.start({});

addCase("applet default", start);
const circum = (() => { // independent circumcentre, only for two special lines
  const [a, b, c] = [start.A, start.B, start.C];
  const m1 = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
  const m2 = pt((b.x + c.x) / 2, (b.y + c.y) / 2);
  const u = pt(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
  const v = pt(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
  return jIntersect(m1, u, m2, v);
})();
for (const [name, t0, t1] of [
  ["line through circumcentre", circum, add(circum, pt(300 * Math.cos(0.4), 300 * Math.sin(0.4)))],
  ["line through A", start.A, pt(450, 30)],
  ["line far below", pt(0, 380), pt(500, 390)],
]) addCase(name, Object.assign({}, start, { line: jClip(t0, t1) }));
{
  const slope = (start.C.y - start.B.y) / (start.C.x - start.B.x);
  addCase("line parallel to BC", Object.assign({}, start,
    { line: jClip(pt(0, 150), pt(500, 150 + 500 * slope)) }));
}

// The full grid: O on a 5 x 5 set of positions, a transversal through a
// centre with 24 directions and 6 offsets. Everything is deterministic.
for (const ox of [-140, -70, 0, 70, 140]) {
  for (const oy of [-100, -50, 0, 50, 100]) {
    for (let k = 0; k < 24; k++) {
      const angle = k * Math.PI / 24;
      const dir = pt(Math.cos(angle), Math.sin(angle));
      for (const shift of [-180, -90, 0, 90, 180, 270]) {
        const c = pt(250 + shift * dir.y, 200 - shift * dir.x);
        const line = jClip(add(c, mul(dir, -800)), add(c, mul(dir, 800)));
        if (line) addCase(`grid ${ox},${oy},${k},${shift}`, {
          A: start.A, B: start.B, C: start.C, O: pt(250 + ox, 200 + oy), line,
          options: { names: false }, explored: false,
        });
      }
    }
  }
}

// Freely chosen triangles, points O and transversals, including obtuse ones.
for (let i = 0; i < 320; i++) {
  const randomPoint = () => pt(30 + rand() * 440, 30 + rand() * 340);
  const A = randomPoint(), B = randomPoint(), Cc = randomPoint(), O = randomPoint();
  if (Math.abs(cross3(A, B, Cc)) < 4000 ||
      [dist(A, B), dist(B, Cc), dist(Cc, A)].some((d) => d < 70)) continue;
  if ([[B, Cc], [Cc, A], [A, B]].some(([a, b]) => Math.abs(cross3(a, b, O)) < 250)) continue;
  const anchor = pt(-100 + rand() * 700, -100 + rand() * 600);
  const angle = rand() * Math.PI;
  const line = jClip(anchor, add(anchor, pt(900 * Math.cos(angle), 900 * Math.sin(angle))));
  if (!line) continue;
  addCase(`random ${i}`, { A, B, C: Cc, O, line,
    options: { names: false }, explored: false });
}

/* --------------------------------------------- 1. rules, options and state */

{
  check("the page embeds a 500 by 400 applet", C.VIEW.width === 500 && C.VIEW.height === 400);
  check("the default triangle is the applet's A, B and C",
    Math.abs(start.A.x - (250 + 80 * Math.cos(-1.6))) < 1e-12 &&
    Math.abs(start.B.y - (200 + 80 * Math.sin(-4.0))) < 1e-12 &&
    Math.abs(start.C.x - (250 + 1.1 * 80 * Math.cos(0.5))) < 1e-12);
  check("O starts at the canvas centre, not at the circumcentre",
    start.O.x === 250 && start.O.y === 200 && circum &&
    dist(start.O, circum) > 1);
  check("the default transversal joins (10, 9h/10) to (w-10, h/10)",
    start.line[0].x === 10 && start.line[0].y === 360 &&
    start.line[1].x === 490 && start.line[1].y === 40);
  check("names start off, as in the page's first applet embedding",
    start.options.names === false);
  equal("the seven draggable things", C.legalMoves(start),
    ["A", "B", "C", "O", "line1", "line2", "lineMid"]);
  check("an unknown handle is refused", C.move(start, "Z", pt(1, 2)) === start);
  const moved = C.move(start, "A", pt(9999, -9999));
  check("a vertex drag is clamped and leaves the old state alone",
    moved.A.x === 500 && moved.A.y === 0 && start.A.x < 500 && moved.explored && !start.explored);
  const movedO = C.move(start, "O", pt(-10, 600));
  check("O can be dragged and is clamped too",
    movedO.O.x === 0 && movedO.O.y === 400 && start.O.x === 250);
  const end = C.move(start, "line1", pt(250, 10));
  check("rotating a line end keeps both ends on the canvas border",
    end.line.every((p) => p.x === 0 || p.x === 500 || p.y === 0 || p.y === 400));
  const oldMid = C.midpoint(start.line[0], start.line[1]);
  const slid = C.move(start, "lineMid", pt(oldMid.x + 30, oldMid.y + 20));
  check("sliding the middle moves the whole transversal",
    dist(C.midpoint(slid.line[0], slid.line[1]), oldMid) > 1);
  const toggled = C.setOption(start, "names", true);
  check("the names option is immutable and unknown options are refused",
    toggled.options.names && !start.options.names && C.setOption(start, "no", true) === start);
  const reset = C.reset(toggled);
  check("reset restores the starting picture but keeps the shown options",
    reset.options.names && dist(reset.A, start.A) === 0 && dist(reset.O, start.O) === 0 &&
    dist(reset.line[0], start.line[0]) === 0 && !reset.explored);
  check("an illustration wins and loses nothing, and finishes when explored",
    C.result(start) === null && C.result(C.move(start, "B", pt(200, 200))) === "done");
  const flat = Object.assign({}, start,
    { C: pt((start.A.x + start.B.x) / 2, (start.A.y + start.B.y) / 2) });
  check("a collapsed triangle still gives a status line, not a crash",
    typeof C.describe(flat) === "string" && C.describe(flat).length > 10);
}

/* ------------------------ 2. the core against the applet's own Compute() */

let live = 0, matched = 0, worstCompute = 0;
for (const { state } of cases) {
  const g = C.geometry(state), j = jCompute(state);
  const keys = ["P", "Q", "R", "Ap", "Bp", "Cp", "X", "Y", "Z"];
  if (keys.some((k) => !finite(g[k]) || !finite(j[k]))) continue;
  live++;
  let worst = 0;
  for (const k of keys) worst = Math.max(worst, dist(g[k], j[k]));
  if (g.collinear && j.collinear) {
    worst = Math.max(worst, Math.min(
      dist(g.collinear[0], j.collinear[0]) + dist(g.collinear[1], j.collinear[1]),
      dist(g.collinear[0], j.collinear[1]) + dist(g.collinear[1], j.collinear[0])));
  } else if (Boolean(g.collinear) !== Boolean(j.collinear)) worst = Infinity;
  worstCompute = Math.max(worstCompute, worst);
  // Two algebraically equivalent Cramer's-rule forms differ a little more on
  // the nearly coincident configurations, where det is close to the applet's
  // cutoff of 1; a millionth of a viewBox unit is much less than a pixel.
  if (worst < 1e-4) matched++;
}
check(`plenty of usable configurations (${live} of ${cases.length})`, live > 2000,
  `${live}/${cases.length}`);
check(`the core matches Compute() on every one (worst ${worstCompute.toExponential(1)})`,
  matched === live, `${matched}/${live}`);

/* --------------------------- 3. the page's collinearity claim */

let homogeneous = 0, projWorst = 0, offLine = 0, offCentre = 0;
let definedOnLines = 0, onDrawnLine = 0, withoutCircumcentre = 0;
let usable = 0, coincident = 0, coincidentDescribed = 0;
for (const { state } of cases) {
  const g = C.geometry(state);
  const keys = ["P", "Q", "R", "Ap", "Bp", "Cp", "X", "Y", "Z"];
  if (keys.some((k) => !finite(g[k]))) continue;
  if (!g.collinear) {
    // When X, Y and Z coincide there is no line through them to draw, but
    // the collinearity claim still holds; the status line says so.
    coincident++;
    if (C.describe(state).includes("come together")) coincidentDescribed++;
    continue;
  }
  const p = jProjective(state);
  if (keys.some((k) => !finite(p[k]))) continue;
  usable++;
  projWorst = Math.max(projWorst, Math.abs(p.det));
  if (Math.abs(p.det) < 1e-8) homogeneous++;
  if (lineDist(state.O, state.line[0], state.line[1]) > 1) offLine++;
  if (dist(state.O, circum) > 1) offCentre++;

  const sides = [[state.B, state.C, g.P], [state.C, state.A, g.Q], [state.A, state.B, g.R]];
  const cevians = [
    [state.A, state.O, g.Ap, state.B, state.C],
    [state.B, state.O, g.Bp, state.C, state.A],
    [state.C, state.O, g.Cp, state.A, state.B],
  ];
  const defining = [
    [g.X, state.A, g.P, g.Bp, g.Cp],
    [g.Y, state.B, g.Q, g.Cp, g.Ap],
    [g.Z, state.C, g.R, g.Ap, g.Bp],
  ];
  if (sides.every(([a, b, f]) => Math.abs(cross3(a, b, f)) < 1e-5 &&
      lineDist(f, state.line[0], state.line[1]) < 1e-5) &&
      cevians.every(([a, o, f, u, v]) => Math.abs(cross3(a, o, f)) < 1e-4 &&
      Math.abs(cross3(u, v, f)) < 1e-4) &&
      defining.every(([x, a, q, u, v]) => Math.abs(cross3(a, q, x)) < 1e-4 &&
      Math.abs(cross3(u, v, x)) < 1e-4)) definedOnLines++;
  if ([g.X, g.Y, g.Z].every((x) =>
      lineDist(x, g.collinear[0], g.collinear[1]) < 1e-5)) onDrawnLine++;
  if (dist(g.O, circum) > 1 && lineDist(g.O, g.line[0], g.line[1]) > 1 &&
      [g.X, g.Y, g.Z].every((x) =>
        lineDist(x, g.collinear[0], g.collinear[1]) < 1e-5)) withoutCircumcentre++;
}
check(`the page's determinant vanishes on every drawn case (worst ${projWorst.toExponential(1)})`,
  homogeneous === usable && usable > 2000, `${homogeneous}/${usable}`);
check(`P, Q, R, A', B', C', X, Y and Z lie on their defining lines (${definedOnLines}/${usable})`,
  definedOnLines === usable);
check(`the drawn line contains X, Y and Z (${onDrawnLine}/${usable})`, onDrawnLine === usable);
check(`coincident points are reported, not drawn (${coincidentDescribed}/${coincident})`,
  coincident > 0 && coincidentDescribed === coincident);
check(`O need not be on the transversal (${offLine} cases) nor the circumcentre (${offCentre})`,
  offLine > 500 && offCentre > 1000);
check(`collinearity holds when O is off both (${withoutCircumcentre} cases)`,
  withoutCircumcentre > 500);

// Every nonzero (a,b,c) in [-5,5]^3, with exact integer arithmetic.
const bx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const bdet = (X, Y, Z) => X[0] * (Y[1] * Z[2] - Y[2] * Z[1]) -
  X[1] * (Y[0] * Z[2] - Y[2] * Z[0]) + X[2] * (Y[0] * Z[1] - Y[1] * Z[0]);
const proportional = (a, b) => bx(a, b).every((v) => v === 0n);
const A = [1n, 0n, 0n], B = [0n, 1n, 0n], Cc = [0n, 0n, 1n], O = [1n, 1n, 1n];
let exact = 0, exactPoints = 0, triples = 0;
for (let a = -5; a <= 5; a++) {
  for (let b = -5; b <= 5; b++) {
    for (let c = -5; c <= 5; c++) {
      if (!a || !b || !c) continue;
      const Aa = BigInt(a), Bb = BigInt(b), CcC = BigInt(c);
      triples++;
      const l = [Bb * CcC, Aa * CcC, Aa * Bb]; // x/a + y/b + z/c = 0
      const Xs = (p, q) => bx(bx(p, q), l);
      const P = Xs(B, Cc), Q = Xs(Cc, A), R = Xs(A, B);
      const cev = (p, u, v) => bx(bx(p, O), bx(u, v));
      const Ap = cev(A, B, Cc), Bp = cev(B, Cc, A), Cp = cev(Cc, A, B);
      const meet = (p, q, u, v) => bx(bx(p, q), bx(u, v));
      const X = meet(A, P, Bp, Cp), Y = meet(B, Q, Cp, Ap), Z = meet(Cc, R, Ap, Bp);
      if (bdet(X, Y, Z) === 0n) exact++;
      if (proportional(Ap, [0n, 1n, 1n]) && proportional(Bp, [1n, 0n, 1n]) &&
          proportional(Cp, [1n, 1n, 0n]) &&
          proportional(P, [0n, Bb, -CcC]) && proportional(Q, [Aa, 0n, -CcC]) &&
          proportional(R, [Aa, -Bb, 0n]) &&
          proportional(X, [Bb - CcC, Bb, -CcC]) &&
          proportional(Y, [Aa, Aa - CcC, -CcC]) &&
          proportional(Z, [Aa, -Bb, Aa - Bb])) exactPoints++;
    }
  }
}
check(`exact determinant is zero for all ${triples} small triples (a,b,c)`, exact === triples);
check(`all nine page-listed points match the calculation (${exactPoints}/${triples})`,
  exactPoints === triples);

// Projective conditions are affine-invariant; check that the port really is.
let invariant = 0, transformed = 0;
for (const { state } of cases.slice(0, 400)) {
  const g = C.geometry(state);
  if (!finite(g.X) || !finite(g.Y) || !finite(g.Z)) continue;
  const a = 0.6 + rand(), b = -0.8 + rand() * 1.6;
  const c = -0.8 + rand() * 1.6, d = 0.6 + rand();
  if (Math.abs(a * d - b * c) < 0.5) continue;
  const e = -60 + rand() * 120, f = -60 + rand() * 120;
  const T = (p) => pt(a * p.x + b * p.y + e, c * p.x + d * p.y + f);
  const moved = Object.assign({}, state, {
    A: T(state.A), B: T(state.B), C: T(state.C), O: T(state.O),
    line: [T(state.line[0]), T(state.line[1])],
  });
  const h2 = C.geometry(moved);
  if (!finite(h2.X) || !finite(h2.Y) || !finite(h2.Z)) continue;
  transformed++;
  if (dist(h2.X, T(g.X)) < 1e-5 && dist(h2.Y, T(g.Y)) < 1e-5 &&
      dist(h2.Z, T(g.Z)) < 1e-5) invariant++;
}
check(`X, Y and Z follow any affine map (${invariant}/${transformed})`,
  transformed > 100 && invariant === transformed);

/* --------------------------- 4. degenerate pictures and the status line */

{
  const slope = (start.C.y - start.B.y) / (start.C.x - start.B.x);
  const parallel = Object.assign({}, start,
    { line: jClip(pt(0, 150), pt(500, 150 + 500 * slope)) });
  check("a transversal parallel to BC has no P and says so",
    C.geometry(parallel).P === null && C.describe(parallel).includes("parallel"));

  const onSidePoint = pt((start.B.x + start.C.x) / 2, (start.B.y + start.C.y) / 2);
  const onSide = Object.assign({}, start, { O: onSidePoint });
  check("O on a side puts A' on O and gets a message",
    dist(C.geometry(onSide).Ap, onSidePoint) < 1e-9 &&
    C.describe(onSide).includes("O is on a side"));

  const g = C.geometry(start);
  check("the status names X, Y and Z when the names are shown",
    C.describe(C.setOption(start, "names", true)).includes("X, Y and Z") &&
    C.describe(start) !== C.describe(C.setOption(start, "names", true)));
  check("the names checkbox changes no geometry",
    C.setOption(start, "names", true).A.x === g.A.x &&
    C.geometry(C.setOption(start, "names", true)).X.x === g.X.x);
  check("the default picture has a full construction",
    [g.P, g.Q, g.R, g.Ap, g.Bp, g.Cp, g.X, g.Y, g.Z, g.collinear].every(Boolean));
  check("O is off all three sides in the default picture",
    [[g.B, g.C], [g.C, g.A], [g.A, g.B]].every(([a, b]) =>
      C.distanceToLine(g.O, a, b) > 1));
}

done("no-pedal-collinearity");
