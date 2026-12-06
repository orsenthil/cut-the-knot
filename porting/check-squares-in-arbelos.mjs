#!/usr/bin/env node
"use strict";

/*
 * Logic test for squares-in-arbelos/squares-in-arbelos-core.js.
 *
 *   node porting/check-squares-in-arbelos.mjs
 *
 * The applet's Compute() is written a second time, straight from the bytecode
 * (its Apollonius solver, its line and circle intersections, its choice of
 * the "other" point), and compared with the core at every whole-pixel
 * position of C and at quarter pixels. The applet moves the big circle's
 * centre off the base by 1 pixel; the transcription takes that shift as a
 * parameter, so it can be driven towards 0 (to compare with the exact core)
 * and also measured as shipped. Every claim of the page is then tested at
 * every position, and Pappus' chain for n up to 30.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("squares-in-arbelos/squares-in-arbelos-core.js", "SquaresInArbelosCore");

const { A, B, MIN_X, MAX_X } = C;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const at = (c) => C.figure(C.moveC(C.start(), c));
const positions = [];
for (let c = MIN_X; c <= MAX_X; c += 0.25) positions.push(c);

/** The largest value of fn over every position of C. */
function worst(fn) {
  let max = 0, where = null;
  for (const c of positions) {
    const v = Math.abs(fn(at(c), c));
    if (!(v <= max)) { max = v; where = c; }
    if (Number.isNaN(max)) break;
  }
  return { max, where };
}
function small(label, fn, tol = 1e-7) {
  const w = worst(fn);
  check(label, w.max <= tol, `worst ${w.max} at C.x = ${w.where}`);
}

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start();
  equal("starts with the three boxes unticked", [s.names, s.lines, s.circles], [false, false, false]);
  const t = (s.c - A.x) / (B.x - A.x);
  check("the start is inside the applet's random range", t >= 5 / 12 && t <= 7 / 12, String(t));
  equal("C stops 11 units after A", C.moveC(s, -1000).c, A.x + 11);
  equal("C stops 11 units before B", C.moveC(s, 1000).c, B.x - 11);
  check("a bad coordinate is refused", C.moveC(s, NaN) === s);
  check("an unknown option is refused", C.option(s, "extra", true) === s);
  check("moveC does not change its argument", C.moveC(s, 100) !== s && s.c === C.START_X);
}

/* -------------------------------------- 2. what the three boxes show */

{
  let ok = true;
  for (let bits = 0; bits < 8; bits++) {
    const names = !!(bits & 1), lines = !!(bits & 2), circles = !!(bits & 4);
    let s = C.option(C.option(C.option(C.start(), "names", names), "lines", lines), "circles", circles);
    const v = C.visible(s);
    // transcription of update(), ShowNames and ShowDots (ShowExtra off)
    const wantNames = [];
    if (names) {
      wantNames.push("A", "B", "C");
      if (lines || circles) wantNames.push(..."EFGHIKLMNP");
      if (lines) wantNames.push("D");
    }
    const wantDots = [];
    if (lines || circles) {
      wantDots.push(..."ABEFGHIKLMNP");
      if (lines) wantDots.push("D");
    }
    ok = ok && JSON.stringify(v.names) === JSON.stringify(wantNames) &&
      JSON.stringify(v.dots) === JSON.stringify(wantDots) &&
      v.lines.length === (lines ? 11 : 0) && v.squares.length === (lines ? 0 : 7) &&
      v.circles.length === (circles ? 4 : 0);
  }
  check("all eight settings of the boxes show what the applet shows", ok);
}

/* ----------------------------- 3. the applet's own method, transcribed */

function applet(cx, shift) {
  const Pt = (x, y) => ({ x, y });
  const mid = (p, q) => Pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const Cc = Pt(cx, A.y);
  const O = mid(A, B);
  const big = { x: O.x, y: O.y, r: d(O, A) };
  const O1 = mid(A, Cc), O2 = mid(B, Cc);
  const c0 = { x: O1.x, y: O1.y, r: d(O1, Cc) };
  const c1 = { x: O2.x, y: O2.y, r: d(O2, Cc) };
  const c2 = { x: big.x, y: big.y + shift, r: big.r };
  // ApolloniusCircle.SetCircles + Compute(1, 1, -1), first solution
  const info = (c) => c.x * c.x + c.y * c.y - c.r * c.r;
  const A1 = 2 * (c1.x - c0.x), A2 = 2 * (c2.x - c0.x);
  const B1 = 2 * (c1.y - c0.y), B2 = 2 * (c2.y - c0.y);
  const o = info(c0), D1 = o - info(c1), D2 = o - info(c2);
  const K = A1 * B2 - A2 * B1;
  if (Math.abs(K) < 0.01) return null;
  const Gk = (B1 * D2 - B2 * D1) / K, Ik = -(A1 * D2 - A2 * D1) / K;
  const l3 = 2 * (1 * c0.r - 1 * c1.r), l5 = 2 * (1 * c0.r - -1 * c2.r);
  const l7 = (B1 * l5 - B2 * l3) / K, l9 = -(A1 * l5 - A2 * l3) / K;
  const l11 = l7 * l7 + l9 * l9 - 1;
  const l13 = 2 * (l7 * Gk + l9 * Ik - l7 * c0.x - l9 * c0.y + 1 * c0.r);
  const l15 = Gk * Gk + Ik * Ik - 2 * Gk * c0.x - 2 * Ik * c0.y + o;
  const t = (-l13 + Math.sqrt(l13 * l13 - 4 * l11 * l15)) / 2 / l11;
  const main = { x: l7 * t + Gk, y: l9 * t + Ik, r: Math.abs(t) };
  // Compute()
  const line = (p0, p1, p2, p3) => { // GeoSDoub.Intersect, four points
    const a = p0.y - p1.y, b = p1.x - p0.x, c = p0.x * p1.y - p0.y * p1.x;
    const e = p2.y - p3.y, f = p3.x - p2.x, g = p2.x * p3.y - p2.y * p3.x;
    const det = a * f - e * b;
    if (Math.abs(det) < 1) return Pt(NaN, NaN);
    return Pt((b * g - f * c) / det, (c * e - g * a) / det);
  };
  const H = Pt(main.x + main.r, main.y), G = Pt(main.x - main.r, main.y);
  const N = Pt(G.x, A.y), P = Pt(H.x, A.y);
  const E = line(A, H, Cc, G), F = line(G, B, Cc, H), Dd = line(A, G, B, H);
  const L = line(G, N, A, H), M = line(G, B, P, H);
  const lineCircle = (m1, m2, c) => { // IntersectX or IntersectY
    const byX = Math.abs(m1.y - m2.y) > 1;
    const u = byX ? "x" : "y", v = byX ? "y" : "x";
    const k = (m1[u] - m2[u]) / (m1[v] - m2[v]);
    const q = m2[u] - k * m2[v];
    const qa = k * k + 1;
    const qb = k * (q - c[u]) - c[v];
    const qc = c[v] * c[v] + (q - c[u]) * (q - c[u]) - c.r * c.r;
    const disc = qb * qb - qa * qc;
    return [(-qb + Math.sqrt(disc)) / qa, (-qb - Math.sqrt(disc)) / qa].map((w) =>
      byX ? Pt(k * w + q, w) : Pt(w, k * w + q));
  };
  const other = (pts, p) => (d(pts[0], p) < 1 ? pts[1] : pts[0]);
  const I = other(lineCircle(A, Dd, c0), A);
  const Kp = other(lineCircle(B, Dd, c1), B);
  const circum = (p, q, s) => { // FindCircumcenter + mean radius
    const m1 = mid(p, q), m2 = mid(q, s);
    const n1 = Pt(m1.x + q.y - p.y, m1.y - (q.x - p.x));
    const n2 = Pt(m2.x + s.y - q.y, m2.y - (s.x - q.x));
    const z = line(m1, n1, m2, n2);
    return { x: z.x, y: z.y, r: (d(z, p) + d(z, q) + d(z, s)) / 3 };
  };
  return {
    main,
    points: { A, B, C: Cc, D: Dd, E, F, G, H, I, K: Kp, L, M, N, P },
    circles: () => ({
      BKMP: circum(B, Kp, M), KHFM: circum(H, Kp, M),
      EGIL: circum(E, I, L), ANLI: circum(A, I, L),
    }),
  };
}

{
  // The limit shift -> 0 by Richardson extrapolation from 0.02 and 0.01
  // pixel (much smaller shifts drown in cancellation inside the solver).
  const ex = (u, v) => ({ x: 2 * v.x - u.x, y: 2 * v.y - u.y, r: 2 * v.r - u.r });
  let maxP = 0, maxR = 0, maxO = 0, upper = true;
  const worse = (m, v) => (v <= m ? m : v);
  for (const c of positions) {
    const mine = at(c), one = applet(c, 0.02), two = applet(c, 0.01);
    for (const k of Object.keys(mine.points)) {
      maxP = worse(maxP, d(mine.points[k], ex(one.points[k], two.points[k])));
    }
    const m = ex(one.main, two.main);
    maxR = worse(maxR, Math.max(d(mine.main, m), Math.abs(mine.main.r - m.r)));
    const u = one.circles(), v = two.circles();
    for (const k of Object.keys(u)) {
      const o = ex(u[k], v[k]);
      maxO = worse(maxO, Math.max(d(mine.circles[k], o), Math.abs(mine.circles[k].r - o.r)));
    }
    if (!(two.main.y < A.y)) upper = false;
  }
  check("applet's solver picks the circle above the base", upper);
  check("touching circle agrees with the applet's solver", maxR < 1e-4, String(maxR));
  check("all fourteen points agree with the applet's method", maxP < 1e-4, String(maxP));
  check("the four auxiliary circles agree", maxO < 1e-3, String(maxO));
}

{
  // The applet as shipped: shift = 1.
  let low = 0, tilt = 0, finite = true;
  for (let c = MIN_X; c <= MAX_X; c++) {
    const p = applet(c, 1).points;
    if (!Object.values(p).every((q) => Number.isFinite(q.x + q.y))) finite = false;
    low = Math.max(low, Math.abs(d(p.G, p.N) - d(p.G, p.H)));
    tilt = Math.max(tilt, Math.abs(d(p.C, p.I) - d(p.C, p.K)));
  }
  check("the shipped applet never loses a point", finite);
  check("with its 1-pixel shift the applet's low square is off, but by under half a pixel", low > 0.2 && low < 0.5, String(low));
  check("with its 1-pixel shift the applet's tilted square is off, but by under half a pixel", tilt > 0.1 && tilt < 0.5, String(tilt));
  console.log(`     applet as shipped: |GN-GH| up to ${low.toFixed(3)} px, |CI-CK| up to ${tilt.toFixed(3)} px`);
}

/* ---------------------------------------------- 4. the page's claims */

check("nothing in the figure is ever NaN or infinite", positions.every((c) => {
  const f = at(c);
  return [...Object.values(f.points).flatMap((p) => [p.x, p.y]),
    ...Object.values(f.circles).flatMap((o) => [o.x, o.y, o.r])].every(Number.isFinite);
}));

small("the circle touches the arc on AC from outside", (f) => d(f.main, f.left) - f.main.r - f.left.r);
small("the circle touches the arc on CB from outside", (f) => d(f.main, f.right) - f.main.r - f.right.r);
small("the circle touches the big arc from inside", (f) => d(f.main, f.big) + f.main.r - f.big.r);
small("E, F, D are the three points of contact", (f) => {
  const { E, F, D } = f.points;
  return Math.max(
    Math.abs(d(E, f.main) - f.main.r), Math.abs(d(E, f.left) - f.left.r),
    Math.abs(d(F, f.main) - f.main.r), Math.abs(d(F, f.right) - f.right.r),
    Math.abs(d(D, f.main) - f.main.r), Math.abs(d(D, f.big) - f.big.r));
});
small("I lies on the arc on AC and K on the arc on CB", (f) =>
  Math.max(Math.abs(d(f.points.I, f.left) - f.left.r), Math.abs(d(f.points.K, f.right) - f.right.r)));

const dot = (v, p, q) => ((p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)) / (d(v, p) * d(v, q));
const rightAngles = (f, list) => Math.max(...list.map((s) => {
  const [p, v, q] = [...s].map((k) => f.points[k]);
  return Math.abs(dot(v, p, q));
}));

small("CLAIM NPHG is a square: four equal sides", (f) => {
  const p = f.points;
  const s = [d(p.G, p.N), d(p.N, p.P), d(p.P, p.H), d(p.H, p.G)];
  return Math.max(...s) - Math.min(...s);
});
small("CLAIM NPHG has four right angles", (f) => rightAngles(f, ["GNP", "NPH", "PHG", "HGN"]));
small("CLAIM CKDI is a square: four equal sides", (f) => {
  const p = f.points;
  const s = [d(p.C, p.K), d(p.K, p.D), d(p.D, p.I), d(p.I, p.C)];
  return Math.max(...s) - Math.min(...s);
});
small("CLAIM CKDI has four right angles", (f) => rightAngles(f, ["CKD", "KDI", "DIC", "ICK"]));
check("C lies between N and P, so on a side of NPHG", positions.every((c) => {
  const p = at(c).points;
  return p.N.x < p.C.x && p.C.x < p.P.x;
}));

small("CLAIM Pappus: the circle's centre is 2r above the base", (f) => (A.y - f.main.y) - 2 * f.main.r);

{
  // Pappus' chain in general: circles between the arcs on AB and AC, starting
  // from the circle on CB (centred on the base). Built from a closed
  // form and then verified by distances.
  let worstT = 0, worstH = 0;
  for (const t of [0.05, 0.2, 0.4, 0.5, 0.6, 0.8, 0.95]) {
    const R = 100, q = R * t; // radii of the arcs on AB and AC
    const big = { x: R, y: 0 }, inner = { x: q, y: 0 };
    let prev = { x: 2 * q + (R - q), y: 0, r: R - q };
    for (let n = 1; n <= 30; n++) {
      const r = (R * t * (1 - t)) / (n * n * (1 - t) * (1 - t) + t);
      const x = (R * t * (1 + t)) / (n * n * (1 - t) * (1 - t) + t);
      const h2 = (q + r) * (q + r) - (x - q) * (x - q);
      const circ = { x, y: Math.sqrt(h2), r };
      worstT = Math.max(worstT,
        Math.abs(d(circ, inner) - q - r), Math.abs(d(circ, big) - (R - r)),
        Math.abs(d(circ, prev) - prev.r - r));
      worstH = Math.max(worstH, Math.abs(circ.y - 2 * n * r));
      prev = circ;
    }
  }
  check("Pappus chain circles are tangent as built (n = 1..30)", worstT < 1e-7, String(worstT));
  check("CLAIM h_n = 2 n R_n for the chain that starts on the base", worstH < 1e-6, String(worstH));
}

{
  // The same formula fails for a chain whose first circle is not centred on
  // the base: in the same family, take the circles at half-integer places and
  // number them 1, 2, ...
  const R = 100, t = 0.5, n = 1.5;
  const r = (R * t * (1 - t)) / (n * n * (1 - t) * (1 - t) + t);
  const x = (R * t * (1 + t)) / (n * n * (1 - t) * (1 - t) + t);
  const h = Math.sqrt((R * t + r) ** 2 - (x - R * t) ** 2);
  check("a shifted chain does not obey h_n = 2 n R_n for whole n", Math.abs(h - 2 * 1 * r) > 1 && Math.abs(h - 2 * n * r) < 1e-7);
}

const rel = (v) => Math.max(...v.map((x) => Math.abs(x - v[0]))) / Math.abs(v[0]);

small("CLAIM (1): CP.BC = CM.CK = CF.CH = CE.CG = CL.CI = CN.AC", (f) => {
  const p = f.points;
  const pr = (a, b, c, e) => d(p[a], p[b]) * d(p[c], p[e]);
  return rel([pr("C", "P", "B", "C"), pr("C", "M", "C", "K"), pr("C", "F", "C", "H"),
    pr("C", "E", "C", "G"), pr("C", "L", "C", "I"), pr("C", "N", "A", "C")]);
});
small("C, M, K are in line and C, L, I are in line", (f) => {
  const p = f.points;
  return Math.max(Math.abs(Math.abs(dot(p.C, p.M, p.K)) - 1), Math.abs(Math.abs(dot(p.C, p.L, p.I)) - 1));
});

{
  // cyclic quadrilaterals: the fourth point on the circle through three
  const lists = ["BKMP", "KHFM", "EFHG", "EGIL", "ANLI"];
  for (const q of lists) {
    small(`CLAIM ${q} is cyclic`, (f) => {
      const [a, b, c, e] = [...q].map((k) => f.points[k]);
      const o = C.circumcircle(a, b, c);
      return (d(o, e) - o.r) / o.r;
    }, 1e-6);
  }
}
small("EFHG is the touching circle itself", (f) =>
  Math.max(...[..."EFHG"].map((k) => Math.abs(d(f.points[k], f.main) - f.main.r))));

small("CLAIM (2): AN/NP = NP/BP", (f) => {
  const p = f.points;
  return rel([d(p.A, p.N) / d(p.N, p.P), d(p.N, p.P) / d(p.B, p.P)]);
});
small("CLAIM (3): AN/GH = LN/GL and BP/GH = MP/HM", (f) => {
  const p = f.points;
  return Math.max(rel([d(p.A, p.N) / d(p.G, p.H), d(p.L, p.N) / d(p.G, p.L)]),
    rel([d(p.B, p.P) / d(p.G, p.H), d(p.M, p.P) / d(p.H, p.M)]));
});
small("CLAIM (4), (5): HM/MP = NP/BP = AN/NP = LN/GL, MP = GL, HM = LN", (f) => {
  const p = f.points;
  return Math.max(
    rel([d(p.H, p.M) / d(p.M, p.P), d(p.N, p.P) / d(p.B, p.P), d(p.A, p.N) / d(p.N, p.P), d(p.L, p.N) / d(p.G, p.L)]),
    rel([d(p.M, p.P), d(p.G, p.L)]), rel([d(p.H, p.M), d(p.L, p.N)]));
});
small("CLAIM (6): CL = CM, with CN = MP and CP = LN", (f) => {
  const p = f.points;
  return Math.max(d(p.C, p.L) - d(p.C, p.M), d(p.C, p.N) - d(p.M, p.P), d(p.C, p.P) - d(p.L, p.N));
});
small("so CK = CI", (f) => d(f.points.C, f.points.K) - d(f.points.C, f.points.I));
small("CLAIM AC/BC = LN/GL = CP/CN = HM/MP = AD/BD = AI/CI = CK/BK", (f) => {
  const p = f.points, r = (a, b, c, e) => d(p[a], p[b]) / d(p[c], p[e]);
  return rel([r("A", "C", "B", "C"), r("L", "N", "G", "L"), r("C", "P", "C", "N"), r("H", "M", "M", "P"),
    r("A", "D", "B", "D"), r("A", "I", "C", "I"), r("C", "K", "B", "K")]);
});

/* The circle on LM: how many points it has on each side of NPHG. */
function lmPoints(f) {
  const p = f.points;
  const o = { x: (p.L.x + p.M.x) / 2, y: (p.L.y + p.M.y) / 2 };
  const R = d(p.L, p.M) / 2, half = f.main.r;
  const gap = Math.sqrt(Math.max(0, R * R - half * half)); // half-chord on each side line
  return { o, R, half, gap, c: d(o, p.C) - R };
}
small("CLAIM the circle on LM passes through C", (f) => lmPoints(f).c);
small("the circle on LM is centred at the centre of NPHG", (f) => {
  const { o } = lmPoints(f);
  return Math.max(o.x - f.main.x, o.y - (A.y - f.main.r));
});
check("the circle on LM meets all four sides twice, inside the side, when C is off centre",
  positions.filter((c) => c !== 200).every((c) => {
    const q = lmPoints(at(c));
    return q.gap > 1e-4 && q.gap < q.half;
  }));
small("the eight points on that circle make two squares with equal cut-off triangles", (f) => {
  const { o, half, gap } = lmPoints(f);
  const eight = [];
  for (const u of [-gap, gap]) {
    eight.push([o.x + u, o.y - half], [o.x + u, o.y + half], [o.x - half, o.y + u], [o.x + half, o.y + u]);
  }
  // each of L, C, M is one of the eight, and a quarter turn about the centre
  // permutes the set that holds L
  const p = f.points, s = 2 * half;
  const near = (q) => Math.min(...eight.map((e) => Math.hypot(e[0] - q.x, e[1] - q.y)));
  let v = { x: p.L.x - o.x, y: p.L.y - o.y };
  const four = [];
  for (let i = 0; i < 4; i++) {
    four.push({ x: o.x + v.x, y: o.y + v.y });
    v = { x: -v.y, y: v.x };
  }
  const legs = four.map((q) => {
    const toX = Math.min(Math.abs(q.x - (o.x - half)), Math.abs(q.x - (o.x + half)));
    const toY = Math.min(Math.abs(q.y - (o.y - half)), Math.abs(q.y - (o.y + half)));
    return toX + toY; // one is 0: the distance along the side to the corner
  });
  return Math.max(near(p.L), near(p.C), near(p.M), ...four.map(near),
    Math.min(Math.abs(Math.max(...legs) - Math.min(...legs)), Math.abs(Math.max(...legs) + Math.min(...legs) - s)));
}, 1e-6);
{
  const q = lmPoints(at(200));
  check("CORRECTION: with C at the midpoint the circle on LM only touches each side", Math.abs(q.R - q.half) < 1e-9, `${q.R} ${q.half}`);
}

/* ------------------------------------------------- 5. words and symmetry */

check("C and its mirror image give mirror-image figures", positions.every((c) => {
  const f = at(c), g = at(A.x + B.x - c);
  return Math.abs(f.main.r - g.main.r) < 1e-9 && Math.abs(f.main.x + g.main.x - A.x - B.x) < 1e-9 &&
    d(f.points.I, { x: A.x + B.x - g.points.K.x, y: g.points.K.y }) < 1e-9;
}));
check("the status shows equal sides for both squares everywhere", positions.every((c) => {
  const m = /NPHG: GN = ([\d.]+), GH = ([\d.]+)\. CKDI: CI = ([\d.]+), CK = ([\d.]+)\./.exec(C.describe(C.moveC(C.start(), c)));
  return m && m[1] === m[2] && m[3] === m[4];
}));
check("every point stays on the board", positions.every((c) =>
  Object.values(at(c).points).every((p) => p.x >= 0 && p.x <= C.WIDTH && p.y >= 0 && p.y <= C.HEIGHT)));
{
  const reach = ["BKMP", "KHFM", "EGIL", "ANLI"].map((k) => {
    let lo = Infinity, hi = -Infinity, top = Infinity;
    for (const c of positions) {
      const o = at(c).circles[k];
      lo = Math.min(lo, o.x - o.r); hi = Math.max(hi, o.x + o.r); top = Math.min(top, o.y - o.r);
    }
    return `${k} x ${lo.toFixed(0)}..${hi.toFixed(0)} top ${top.toFixed(0)}`;
  });
  console.log(`     auxiliary circles reach: ${reach.join("; ")}`);
}

done("squares-in-arbelos");
