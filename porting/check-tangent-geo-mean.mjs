#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-geo-mean/tangent-geo-mean-core.js.
 *
 *   node porting/check-tangent-geo-mean.mjs
 *
 * The core builds the figure the way the applet's Compute() does: the
 * circumcentre is the intersection of two perpendicular bisectors and the
 * tangents are DoubCircle.Tangent lines. This test transcribes the same
 * construction a second, independent way: a closed-form circumcentre from
 * equal-distance equations, the tangent direction rotated the other way, and
 * feet computed as vector projections. Over a systematic grid and thousands
 * of seeded random figures it compares every point with the core, then checks
 * the page's claims: PQ² = PR·PS, the four right angles, every angle equality
 * in the proof, and the similarity PR/PQ = PQ/PS. The page writes its angles
 * as ordinary angles; those agree when Q lies on the chord AB and become
 * supplementary when Q falls outside it, while the equalities between lines
 * hold for every figure. Both behaviours are asserted here. Edge cases: the
 * applet's 2-unit separation rule, collinear points, the four options in both
 * directions, point dragging and non-mutation.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tangent-geo-mean/tangent-geo-mean-core.js", "TangentGeoMeanCore");
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const area2 = (a, b, c) => Math.abs(cross(sub(b, a), sub(c, a)));
const st = (A, B, P, opts) => Object.assign({ A, B, P, showNames: true, showPremise: false, showStatement: false, showHint: false }, opts || {});

/* -------------------------- 1. the opening figure and the applet's options */

{
  const s = C.start();
  equal("opening points are the applet's A=(3W/8,3H/5), B=(3W/4,3H/5), P=(9W/20,H/5)",
    [s.A, s.B, s.P], [{ x: 150, y: 180 }, { x: 300, y: 180 }, { x: 180, y: 60 }]);
  check("opening options: names on, premise/statement/hint off",
    s.showNames === true && s.showPremise === false && s.showStatement === false && s.showHint === false);
  check("the board is the applet's 400 by 300 canvas", C.WIDTH === 400 && C.HEIGHT === 300);
  const f = C.compute(s);
  check("opening figure is drawable", !f.noDraw);
  check("opening circumcentre and radius", pnear(f.O, { x: 225, y: 135 }) && near(f.radius, 87.4642784226795));
  check("opening Q, R and S", pnear(f.Q, { x: 180, y: 180 }) && pnear(f.R, { x: 105, y: 105 }) &&
    pnear(f.S, { x: 321.1764705882353, y: 144.70588235294116 }), JSON.stringify([f.Q, f.R, f.S]));
  check("opening geometric mean: 120² = 87.464... × 164.638...",
    near(dist(f.P, f.Q) ** 2, dist(f.P, f.R) * dist(f.P, f.S)));
  check("opening tQ puts Q on the chord", f.tQ > 0 && f.tQ < 1);
}

{
  const s = C.start();
  const m = C.move(s, "P", { x: 900, y: -50 });
  check("dragging clamps a point to the board", m.P.x === C.WIDTH - C.MARGIN && m.P.y === C.MARGIN);
  check("move leaves the old position untouched", s.P.x === 180 && s.P.y === 60);
  check("move refuses an unknown point", C.move(s, "Q", { x: 7, y: 7 }) === s);
  for (const key of ["showNames", "showPremise", "showStatement", "showHint"]) {
    const on = C.option(s, key, true), off = C.option(on, key, false);
    check("option " + key + " toggles both ways", on[key] === true && off[key] === false && s[key] === (key === "showNames"));
  }
  check("option refuses an unknown key", C.option(s, "bogus", true) === s);
  check("describe mentions the identity on the opening figure", /geometric mean/.test(C.describe(C.compute(s), s)));
  check("describe mentions the hint circles when asked",
    /cyclic/.test(C.describe(C.compute(s), C.option(s, "showHint", true))));
}

/* ----------------------- 2. an independent transcription of the applet */

/*
 * GeoSDoub.FindCircumcenter in closed form (the core uses intersecting
 * perpendicular bisectors); DoubCircle.Tangent with the radius turned the
 * other way from the applet's Java; feet by unit-vector projection.
 */
function reference(A, B, P) {
  const d = 2 * (A.x * (B.y - P.y) + B.x * (P.y - A.y) + P.x * (A.y - B.y));
  if (!d) return null;
  const a2 = dot(A, A), b2 = dot(B, B), p2 = dot(P, P);
  const O = {
    x: (a2 * (B.y - P.y) + b2 * (P.y - A.y) + p2 * (A.y - B.y)) / d,
    y: (a2 * (P.x - B.x) + b2 * (A.x - P.x) + p2 * (B.x - A.x)) / d,
  };
  const R = (dist(O, A) + dist(O, B) + dist(O, P)) / 3;
  if (!Number.isFinite(O.x) || !Number.isFinite(O.y) || !(R > 0)) return null;
  const tangentFoot = (X) => {
    // Unit vector perpendicular to OX, opposite sign to DoubCircle.Tangent.
    const v = sub(X, O), nv = len(v);
    const u = { x: -(v.y / nv), y: v.x / nv };
    return { x: X.x + u.x * dot(sub(P, X), u), y: X.y + u.y * dot(sub(P, X), u) };
  };
  const projection = (X, Y) => {
    const v = sub(Y, X), nv2 = dot(v, v);
    return { x: X.x + v.x * dot(sub(P, X), v) / nv2, y: X.y + v.y * dot(sub(P, X), v) / nv2 };
  };
  return { O, R, Q: projection(A, B), Rf: tangentFoot(A), S: tangentFoot(B) };
}

// Ordinary angle at v; line angle ignores which way the rays point.
function ang(v, p, q) {
  const a = sub(p, v), b = sub(q, v);
  if (!len(a) || !len(b)) return null;
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));
}
function lang(v, p, q) {
  const a = sub(p, v), b = sub(q, v);
  if (!len(a) || !len(b)) return null;
  const x = Math.atan2(cross(a, b), dot(a, b));
  const y = x < 0 ? x + Math.PI : x;
  return Math.min(y, Math.PI - y);
}
const eqa = (u, v) => u !== null && v !== null && near(u, v, 1e-7);

const rand = rng(20261207);
const pt = () => ({ x: 18 + rand() * 364, y: 18 + rand() * 264 });
const figures = [];
for (let i = 0; i < 18; i++) {
  for (let j = 0; j < 18; j++) {
    for (let k = 0; k < 18; k++) {
      const A = { x: 12 + i * 21, y: 12 + j * 16 };
      const B = { x: 15 + j * 20, y: 14 + k * 15 };
      const P = { x: 18 + k * 19, y: 20 + ((i * 7 + j * 5) % 18) * 15 };
      if (area2(A, B, P) > 100) figures.push({ A, B, P, tag: "grid " + [i, j, k].join(",") });
    }
  }
}
for (let i = 0; i < 3200; i++) {
  const A = pt(), B = pt(), P = pt();
  if (area2(A, B, P) > 100) figures.push({ A, B, P, tag: "random " + i });
}

let usable = 0, inside = 0, outside = 0, beforeA = 0, beyondB = 0, skipped = 0;
const failures = {};
const flag = (name, ok, tag) => {
  if (!ok) { failures[name] = failures[name] || []; if (failures[name].length < 3) failures[name].push(tag); }
};
const CLAIMS = [
  "core and reference O agree", "core and reference radius agree", "core and reference Q agree",
  "core and reference R agree", "core and reference S agree", "tangent line at A agrees",
  "tangent line at B agrees", "A,P,R circle exists", "B,P,S circle exists",
  "PQ² = PR·PS", "PR/PQ = PQ/PS", "PQ perpendicular to QA", "PQ perpendicular to QB",
  "PR perpendicular to RA", "PS perpendicular to SB", "RAP = RQP", "PAQ = PRQ",
  "SBP = SQP", "PBQ = PSQ", "RAP = ABP", "PBQ = ABP", "PSQ = ABP",
  "PQR = PSQ (similar triangles)", "PRQ = PQS (similar triangles)",
];
const ON_CHORD_CLAIM = "ordinary angles agree when Q is on AB";
const OFF_CHORD_CLAIM = "ordinary angles off the chord match the equal/supplementary pattern";

for (const { A, B, P, tag } of figures) {
  const ref = reference(A, B, P);
  const f = C.compute(st(A, B, P));
  if (!ref || f.noDraw || !f.circleA || !f.circleB) { skipped++; continue; }
  if (![f.Q, f.R, f.S].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) { skipped++; continue; }
  usable++;
  const scale = 1 + Math.max(dist(A, B), dist(A, P), dist(B, P));
  flag(CLAIMS[0], pnear(f.O, ref.O, 1e-9), tag);
  flag(CLAIMS[1], near(f.radius, ref.R, 1e-9), tag);
  flag(CLAIMS[2], pnear(f.Q, ref.Q, 1e-8), tag);
  flag(CLAIMS[3], pnear(f.R, ref.Rf, 1e-8), tag);
  flag(CLAIMS[4], pnear(f.S, ref.S, 1e-8), tag);
  flag(CLAIMS[5], Math.abs(cross(sub(f.At, A), sub(ref.Rf, A))) < 1e-6 * scale, tag);
  flag(CLAIMS[6], Math.abs(cross(sub(f.Bt, B), sub(ref.S, B))) < 1e-6 * scale, tag);
  flag(CLAIMS[7], !!f.circleA && near(dist(f.circleA.o, A), f.circleA.r, 1e-5) &&
    near(dist(f.circleA.o, P), f.circleA.r, 1e-5) && near(dist(f.circleA.o, f.R), f.circleA.r, 1e-5), tag);
  flag(CLAIMS[8], !!f.circleB && near(dist(f.circleB.o, B), f.circleB.r, 1e-5) &&
    near(dist(f.circleB.o, P), f.circleB.r, 1e-5) && near(dist(f.circleB.o, f.S), f.circleB.r, 1e-5), tag);
  const pq = dist(P, f.Q), pr = dist(P, f.R), ps = dist(P, f.S);
  flag(CLAIMS[9], pq > 1e-6 && near(pq * pq, pr * ps, 1e-8), tag);
  flag(CLAIMS[10], pq > 1e-6 && pr > 1e-6 && ps > 1e-6 && near(pr / pq, pq / ps, 1e-7), tag);
  flag(CLAIMS[11], near(dot(sub(P, f.Q), sub(A, f.Q)) / (scale * scale), 0, 1e-9), tag);
  flag(CLAIMS[12], near(dot(sub(P, f.Q), sub(B, f.Q)) / (scale * scale), 0, 1e-9), tag);
  flag(CLAIMS[13], near(dot(sub(P, f.R), sub(A, f.R)) / (scale * scale), 0, 1e-9), tag);
  flag(CLAIMS[14], near(dot(sub(P, f.S), sub(B, f.S)) / (scale * scale), 0, 1e-9), tag);

  // The proof's seven named angle equalities, measured between lines.
  const pairs = [
    [lang(A, f.R, P), lang(f.Q, f.R, P)], // RAP = RQP
    [lang(A, P, f.Q), lang(f.R, P, f.Q)], // PAQ = PRQ
    [lang(B, f.S, P), lang(f.Q, f.S, P)], // SBP = SQP
    [lang(B, P, f.Q), lang(f.S, P, f.Q)], // PBQ = PSQ
    [lang(A, f.R, P), lang(B, A, P)],     // RAP = ABP (tangent/chord)
    [lang(B, P, f.Q), lang(B, A, P)],     // PBQ = ABP
    [lang(f.S, P, f.Q), lang(B, A, P)],   // PSQ = ABP
    [lang(f.Q, P, f.R), lang(f.S, P, f.Q)], // similar triangles PRQ and PQS
    [lang(f.R, P, f.Q), lang(f.Q, P, f.S)], // the second pair of similar angles
  ];
  pairs.forEach(([u, v], i) => flag(CLAIMS[i + 15], eqa(u, v), tag));

  // Ordinary (0..pi) angles: the page's wording is exact when Q is on AB,
  // and the equal pairs are supplementary when Q falls outside the chord.
  const qOnChord = f.tQ >= -1e-9 && f.tQ <= 1 + 1e-9 && dist(f.Q, A) > 1e-4 && dist(f.Q, B) > 1e-4;
  const ordinary = [
    [ang(A, f.R, P), ang(f.Q, f.R, P)],
    [ang(A, P, f.Q), ang(f.R, P, f.Q)],
    [ang(B, f.S, P), ang(f.Q, f.S, P)],
    [ang(B, P, f.Q), ang(f.S, P, f.Q)],
    [ang(A, f.R, P), ang(B, A, P)],
    [ang(B, P, f.Q), ang(B, A, P)],
    [ang(f.S, P, f.Q), ang(B, A, P)],
  ];
  if (qOnChord) {
    inside++;
    flag(ON_CHORD_CLAIM, ordinary.every(([u, v]) => eqa(u, v)), tag);
  } else if (f.tQ < -1e-9 || f.tQ > 1 + 1e-9) {
    outside++;
    if (f.tQ < 0) beforeA++; else beyondB++;
    // Q before A: pairs 0,3,4,5,6 stay equal, pairs 1,2 turn supplementary.
    // Q beyond B: pairs 1,2,6 stay equal, pairs 0,3,4,5 turn supplementary.
    const equalIdx = f.tQ < 0 ? [0, 3, 4, 5, 6] : [1, 2, 6];
    const supplementIdx = f.tQ < 0 ? [1, 2] : [0, 3, 4, 5];
    const good = ordinary.every(([u, v], i) => u !== null && v !== null &&
      (equalIdx.includes(i) ? eqa(u, v) : near(u + v, Math.PI, 1e-6)));
    flag(OFF_CHORD_CLAIM, good, tag);
  }
}

check("systematic grid and random figures were all exercised", usable > 3000 && skipped < figures.length * 0.1,
  `usable=${usable}, skipped=${skipped}, total=${figures.length}`);
check("both Q-on-chord and Q-off-chord figures occurred", inside > 500 && outside > 500, `${inside}/${outside}`);
check("Q falls on both sides of the chord in the sample", beforeA > 100 && beyondB > 100, `${beforeA}/${beyondB}`);
for (const name of [...CLAIMS, ON_CHORD_CLAIM, OFF_CHORD_CLAIM]) {
  check(name + " on every figure", !failures[name],
    failures[name] ? "first failures: " + failures[name].join(", ") : "");
}
for (const name of CLAIMS) check(name + " was actually tested", usable > 0);
check(ON_CHORD_CLAIM + " was actually tested", inside > 500);
check(OFF_CHORD_CLAIM + " was actually tested", outside > 500);

/* --------------------------------------------- 3. degenerate figures/edges */

{
  const A = { x: 100, y: 100 }, B = { x: 300, y: 100 }, P = { x: 200, y: 40 };
  for (const [u, v, w, label] of [
    [A, { x: 101, y: 100 }, P, "A and B less than 2 apart"],
    [A, B, { x: 100.5, y: 100 }, "A and P less than 2 apart"],
    [A, B, { x: 300, y: 101 }, "B and P less than 2 apart"],
    [A, B, { x: 200, y: 100 }, "three points on one line"],
  ]) {
    const f = C.compute(st(u, v, w));
    check(label + ": no figure is computed", f.noDraw === true);
    check(label + ": the status explains the refusal", /no figure|too close/.test(C.describe(f, st(u, v, w))));
  }
  const exactly = C.compute(st({ x: 100, y: 100 }, { x: 102, y: 100 }, { x: 101, y: 150 }));
  check("exactly 2 units apart is still drawable", exactly.noDraw === false);
  check("describe does not claim a win or a loss", !/won|lose/.test(C.describe(C.compute(C.start()), C.start())));
  const L = C.lineAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -3, y: 0 });
  check("line angles ignore ray direction", near(L, 0));
}

done("tangent-geo-mean");
