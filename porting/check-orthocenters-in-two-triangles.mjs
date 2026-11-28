#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthocenters-in-two-triangles/orthocenters-in-two-triangles-core.js.
 *
 *   node porting/check-orthocenters-in-two-triangles.mjs
 *
 * The page claims that for two triangles sharing a base AB and circumcenter O,
 * the segment joining their orthocenters is equal and parallel to the segment
 * joining their apexes: H->K = C->D. Its proof also says CH = DK = 2*OM, where
 * M is the midpoint of AB, and explains this by the homothety at the centroid G
 * that sends C to M and the circumcircle to the medial triangle's altitudes.
 *
 * All of those statements are checked on a 16x16x16x16 grid of angles for the
 * four points of the fixed circle and on 2,000 random configurations. Every
 * computed point is compared twice: with a second, literal transcription of
 * the applet's bytecode (NearestPoint, Intersect, FindCircumcenter, GetCircle,
 * Compute, including their guards), and with the closed vector formulas
 * H = A+B+C-2O, K = A+B+D-2O. The guards at |AB| < 5 and |AC|, |AD| < 10 are
 * checked too, and so are the panel switches and the radial drag projection.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "orthocenters-in-two-triangles/orthocenters-in-two-triangles-core.js",
  "OrthocentersInTwoTrianglesCore"
);

const near = (a, b, tol = 1e-7) =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const close = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

/* -------------------------------------------------------- 1. the opening set */

{
  const s = C.start({});
  check("the opening corners are the applet's w/3, 4h/5; 11w/15, 2h/3; w/4, h/4",
    close(s.A, { x: 160, y: 288 }) && close(s.B, { x: 352, y: 240 }) &&
    close(s.C, { x: 120, y: 90 }));
  check("D is the top of the circle, O + R(cos 3pi/2, sin 3pi/2)",
    close(s.D, C.D_FROM_ANGLE) && s.D.y < s.centre.y &&
    Math.abs(s.D.x - s.centre.x) < 1e-9);
  check("all four corners lie on the applet's circumcircle",
    ["A", "B", "C", "D"].every((n) => near(dist(s[n], s.centre), s.radius)) &&
    near(C.getCircle(s.A, s.B, s.C).r, s.radius));
  check("the panel starts on '2 points' with all four boxes unchecked",
    s.onePoint === false && C.OPTION_KEYS.every((k) => s[k] === false));
  check("a fresh illustration has no win, loss or done class yet",
    C.result(s) === null);
  check("the opening diagram is drawable and the status reports the claim",
    C.compute(s).valid === true &&
    C.describe(s, C.compute(s)).includes("HK and CD are both") &&
    C.describe(s, C.compute(s)).includes("board units"));
  check("a missing or non-finite corner is refused by Compute",
    C.compute({ ...s, D: null }).valid === false &&
    C.compute({ ...s, C: { x: NaN, y: 2 } }).valid === false);

  const moved = C.movePoint(s, "A", { x: 500, y: -100 });
  check("a dragged corner is projected radially back onto the fixed circle",
    near(dist(moved.A, s.centre), s.radius) && moved.A.x > s.A.x &&
    close(s.A, C.START.A) && moved.moves === 1 && moved.explored === true);
  check("D cannot be dragged in '1 point' mode",
    C.movePoint({ ...s, onePoint: true }, "D", { x: 400, y: 40 }).D === s.D);
  check("an illegal drag or switch leaves the state untouched",
    C.movePoint(s, "Z", { x: 1, y: 1 }) === s &&
    C.movePoint(s, "B", { x: NaN, y: 3 }) === s &&
    C.setOption(s, "unknown", true) === s);
  const switched = C.setOption(s, "showHint", true);
  check("a panel switch copies the state without moving a corner",
    switched.showHint === true && switched.A === s.A && s.showHint === false &&
    C.result(switched) === "done");
  check("Reset gives the opening picture and panel defaults back",
    (() => { const r = C.start({});
      return close(r.A, C.START.A) && close(r.B, C.START.B) &&
        close(r.C, C.START.C) && close(r.D, C.START.D) && r.moves === 0 &&
        r.explored === false && r.onePoint === false &&
        C.OPTION_KEYS.every((k) => r[k] === false); })());
}

/* -------------------------- 2. a second, literal transcription of bytecode */

function jFinite(p) { return !!p && Number.isFinite(p.x) && Number.isFinite(p.y); }
function jSqDist(p, q) { return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; }
function jDist(p, q) { return Math.sqrt(jSqDist(p, q)); }
function jMid(p, q) { return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }

/** GeoSDoub.Intersect(a,b,c,d), including |den| < 1 -> NaN. */
function jIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

/** GeoSDoub.NearestPoint(p,a,b): SqDist(a,p) < 0.1 returns p. */
function jNearestPoint(p, a, b) {
  if (jSqDist(a, p) < 0.1) return { x: p.x, y: p.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function jFindCircumcenter(a, b, c) {
  const ab = jMid(a, b), bc = jMid(b, c);
  const p = { x: ab.x + (b.y - a.y), y: ab.y - (b.x - a.x) };
  const q = { x: bc.x + (c.y - b.y), y: bc.y - (c.x - b.x) };
  return jIntersect(ab, p, bc, q);
}

function jGetCircle(a, b, c) {
  const centre = jFindCircumcenter(a, b, c);
  if (!jFinite(centre)) return null;
  return { c: centre, r: (jDist(centre, a) + jDist(centre, b) + jDist(centre, c)) / 3 };
}

/** Canvas.Compute(), transcribed method by method from javap. */
function jCompute(A, B, Cc, D, onePoint) {
  if (jDist(A, Cc) < 10 || jDist(A, Cc) < 10 || jDist(A, B) < 5) return null;
  if (!onePoint && jDist(A, D) < 10) return null;
  const M = jMid(A, B);
  const foot1 = jNearestPoint(A, B, Cc);
  const P = jNearestPoint(Cc, A, B);
  const H = jIntersect(A, foot1, Cc, P);
  const Q = jMid(Cc, H);
  const N = jMid(A, Cc);
  const S = jMid(B, Cc);
  const G = { x: (A.x + B.x + Cc.x) / 3, y: (A.y + B.y + Cc.y) / 3 };
  const foot2 = jNearestPoint(A, B, D);
  const foot3 = jNearestPoint(B, A, D);
  const K = jIntersect(A, foot2, B, foot3);
  const R = jMid(K, D);
  if (![M, foot1, P, H, Q, N, S, G, foot2, foot3, K, R].every(jFinite)) return null;
  return { M, foot1, P, H, Q, N, S, G, foot2, foot3, K, R };
}

/** The closed form independent of both transcriptions. */
function analytic(A, B, Cc, D, O) {
  return {
    H: { x: A.x + B.x + Cc.x - 2 * O.x, y: A.y + B.y + Cc.y - 2 * O.y },
    K: { x: A.x + B.x + D.x - 2 * O.x, y: A.y + B.y + D.y - 2 * O.y },
  };
}

/* ------------------------------------------- 3. the configurations to sweep */

const STEPS = 16;
const angles = Array.from({ length: STEPS }, (_, i) => (2 * Math.PI * i) / STEPS);
const configs = [];
for (const a of angles) for (const b of angles) for (const c of angles) for (const d of angles) {
  configs.push({
    A: C.onCircle(a), B: C.onCircle(b), C: C.onCircle(c), D: C.onCircle(d),
  });
}
const rand = rng(20261128);
for (let i = 0; i < 2000; i++) {
  configs.push({
    A: C.onCircle(rand() * 2 * Math.PI), B: C.onCircle(rand() * 2 * Math.PI),
    C: C.onCircle(rand() * 2 * Math.PI), D: C.onCircle(rand() * 2 * Math.PI),
  });
}
check(`the sweep covers ${configs.length} configurations (16^4 angles + 2000 random)`,
  configs.length === STEPS ** 4 + 2000);

let usable = 0, refused = 0;
let worstBytecode = 0, worstClosed = 0;
let badGuard = 0, badBytecode = 0;
let worstClaim = 0, worstTwice = 0, worstPerp = 0, worstHomothety = 0, worstCircle = 0;
let rightTri = 0, opposite = 0;

for (const cfg of configs) {
  const state = C.start(cfg);
  const g = C.compute(state);
  const j = jCompute(cfg.A, cfg.B, cfg.C, cfg.D, state.onePoint);
  if (!g.valid) {
    refused++;
    if (j !== null) badGuard++;
    continue;
  }
  usable++;
  if (!j) { badBytecode++; continue; }
  const f = analytic(cfg.A, cfg.B, cfg.C, cfg.D, state.centre);

  // Every auxiliary point, against the applet's own second transcription.
  for (const key of ["M", "foot1", "P", "H", "Q", "N", "S", "G", "foot2", "foot3", "K", "R"]) {
    const mine = key === "foot1" ? g.footA : key === "foot2" ? g.footA2 : key === "foot3" ? g.footB2 : g[key];
    worstBytecode = Math.max(worstBytecode, dist(mine, j[key]));
  }
  worstClosed = Math.max(worstClosed, dist(g.H, f.H), dist(g.K, f.K));

  // The page's claim, as a vector: H->K = C->D.
  worstClaim = Math.max(worstClaim, dist(g.HK, g.CD));
  // The proof's observation and the homothety at G.
  worstTwice = Math.max(worstTwice, dist(g.CH, scale(g.OM, 2)), dist(g.DK, scale(g.OM, 2)));
  worstPerp = Math.max(worstPerp, Math.abs(dot(g.OM, sub(cfg.B, cfg.A))),
    Math.abs(dot(sub(cfg.C, g.P), sub(cfg.B, cfg.A))));
  worstHomothety = Math.max(worstHomothety,
    dist(g.M, add(g.G, scale(sub(cfg.C, g.G), -0.5))),
    Math.abs(dot(sub(state.centre, g.N), sub(g.S, g.M))),
    Math.abs(dot(sub(state.centre, g.S), sub(g.M, g.N))));

  // The fixed circle is the circumcircle of every triangle drawn.
  const circle = C.getCircle(cfg.A, cfg.B, cfg.C);
  worstCircle = Math.max(worstCircle,
    Math.abs(circle.r - state.radius), dist(circle.c, state.centre),
    Math.abs(dist(cfg.D, state.centre) - state.radius));
  if (dist(g.H, cfg.C) < 1e-6 || dist(g.K, cfg.D) < 1e-6) rightTri++;
  if (dot(g.HK, g.CD) < 0) opposite++;
}

check("the port and the applet's Compute agree everywhere a picture is drawn",
  badBytecode === 0 && worstBytecode < 1e-6, `worst ${worstBytecode}`);
check("the port refuses exactly the configurations the bytecode's guards refuse",
  badGuard === 0 && refused > 0 && usable > configs.length / 2,
  `${usable} drawn, ${refused} refused`);
check("the orthocenters match the closed vector formulas A+B+C-2O and A+B+D-2O",
  worstClosed < 1e-6, `worst ${worstClosed}`);
check("the page's claim: HK equals CD as a vector, not just in length",
  worstClaim < 1e-6, `worst ${worstClaim}`);
check("H->K never points opposite to C->D",
  opposite === 0 && dist(C.compute(C.start({})).HK, C.compute(C.start({})).CD) < 1e-9);
check("CH and DK are both twice OM, the perpendicular from O to the base",
  worstTwice < 1e-6, `worst ${worstTwice}`);
check("OM is perpendicular to AB and CP is the altitude from C",
  worstPerp < 1e-6, `worst ${worstPerp}`);
check("the homothety at G sends C to M and O is the medial triangle's orthocenter",
  worstHomothety < 1e-6, `worst ${worstHomothety}`);
check("the fixed circle is the circumcircle of ABC and contains D",
  worstCircle < 1e-6, `worst ${worstCircle}`);
check("some configurations have the orthocenter at an apex (a right triangle)",
  rightTri > 0, `${rightTri} found`);

/* ------------------------------------------------ 4. details of the drawing */

{
  const s = C.start({});
  const g = C.compute(s);
  check("Q is the midpoint of CH and R of DK",
    close(g.Q, mid(s.C, g.H)) && close(g.R, mid(s.D, g.K)));
  check("C, H, K, D form a parallelogram (the two pairs of opposite sides)",
    close(mid(s.C, g.K), mid(g.H, s.D)) &&
    near(dist(g.CH, g.DK), 0) && near(dist(g.HK, g.CD), 0));
  check("O, M, H, Q form a parallelogram, the one-point picture's statement",
    close(add(g.O, g.H), add(g.M, g.Q)) &&
    near(dist(sub(g.H, g.Q), g.OM), 0));
  const one = C.setOption(s, "onePoint", true);
  check("one-point mode stops reporting the segment between the orthocenters",
    C.describe(one, C.compute(one)).includes("HK") === false);
  const g1 = C.compute(one);
  check("one-point mode still computes H for ABC, with CH = 2 OM",
    g1.valid === true && close(g1.H, g.H) &&
    dist(g1.CH, scale(g1.OM, 2)) < 1e-7);
  check("the guard keeps triangles whose corners are too close from being drawn",
    C.compute({ ...s, C: { x: s.A.x + 3, y: s.A.y + 4 } }).reason === "close-base" &&
    C.compute({ ...s, B: { x: s.A.x + 1, y: s.A.y + 1 } }).reason === "close-base" &&
    C.compute({ ...s, D: { x: s.A.x + 2, y: s.A.y + 2 } }).reason === "close-apex");
  check("the one-point guard ignores D's distance from A",
    C.compute({ ...s, onePoint: true, D: { x: s.A.x + 2, y: s.A.y + 2 } }).valid === true);
  check("the status line names the measured lengths and exploring marks done",
    C.describe(one, g1).includes("twice OM") && C.result(one) === "done" &&
    C.describe({ ...s, D: null }, { valid: false }).includes("Move the points apart"));
}

done("orthocenters-in-two-triangles");
