#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley-zsolt/morley-zsolt-core.js.
 *
 *   node porting/check-morley-zsolt.mjs
 *
 * Section 1 is a second transcription of MorleyZsoltCanvas.Compute,
 * GetCross and GetCircumcircle plus GeoSDoub.ComputeAngle, FindOrientation,
 * Rotate, Intersect, IntersectX/Y and FindCircumcenter, written straight from
 * javap output with different local names. It compares every angle, ray,
 * Morley point, circle centre/radius, cut point, chord and drawn line against
 * the core on the applet's initial triangle and 320 deterministic triangles.
 * Section 2 checks the page's claims: the inner triangle is equilateral, the
 * three marked chords equal its side, the angle arithmetic holds for every
 * integer triple a+b+c=60, and the page's "two of a,b,c add to 40" special
 * case is false while the reader's correction (a third angle of 30 degrees,
 * i.e. a right angle) is true. Section 3 checks the state operations and
 * ResetAngles against the bytecode.
 *
 * Page (live, with <APPLET CODE="MorleyZsolt" ...> verified):
 * https://www.cut-the-knot.org/triangle/Morley/MorleyZsolt.shtml
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley-zsolt/morley-zsolt-core.js", "MorleyZsoltCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const sq = (a, b) => dot(sub(a, b), sub(a, b));
const javaDist = (a, b) => Math.sqrt(sq(a, b));
const near = (a, b, eps = 1e-8) =>
  Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const same = (a, b, eps = 1e-7) => !!a && !!b &&
  near(a.x, b.x, eps) && near(a.y, b.y, eps);
const listSame = (as, bs, label, detail) => check(label,
  Array.isArray(as) && Array.isArray(bs) && as.length === bs.length &&
  as.every((p, i) => same(p, bs[i])), detail);

/* ----------- the applet's own methods, transcribed a second time ---------- */

// GeoSDoub.ComputeAngle: cos = (|ab|^2 + |ac|^2 - |bc|^2) / (2|ab||ac|).
function javaAngle(a, b, c) {
  const t = (sq(a, b) + sq(a, c) - sq(b, c)) / (2 * javaDist(a, b) * javaDist(a, c));
  return Math.acos(t);
}
// GeoSDoub.FindOrientation: c.x(a.y-b.y) + c.y(b.x-a.x) + a.x b.y - b.x a.y.
function javaOrientation(a, b, c) {
  const determinant = c.x * (a.y - b.y) + c.y * (b.x - a.x) +
    a.x * b.y - b.x * a.y;
  return determinant > 0 ? 1 : -1;
}
// GeoSDoub.Rotate(p, q, t, sign) — sign multiplies both sine products.
function javaRotate(p, q, t, sign) {
  const cs = Math.cos(t), sn = Math.sin(t);
  return P(p.x + cs * (q.x - p.x) - sign * sn * (q.y - p.y),
    p.y + sign * sn * (q.x - p.x) + cs * (q.y - p.y));
}
// GeoSDoub.Intersect(a,b,c,d) with DoubLine's three coefficients per line.
function javaLineCross(a, b, c, d) {
  const aa = a.y - b.y, bb = b.x - a.x, cc = a.x * b.y - a.y * b.x;
  const dd = c.y - d.y, ee = d.x - c.x, ff = c.x * d.y - c.y * d.x;
  const den = aa * ee - dd * bb;
  if (Math.abs(den) < 1) return P(NaN, NaN);
  return P((bb * ff - ee * cc) / den, (cc * dd - ff * aa) / den);
}
// GeoSDoub.FindCircumcenter: perpendicular bisectors of pq and qr.
function javaCenter(p, q, r) {
  const u = P((p.x + q.x) / 2, (p.y + q.y) / 2);
  const v = P((q.x + r.x) / 2, (q.y + r.y) / 2);
  return javaLineCross(u, P(u.x + q.y - p.y, u.y - (q.x - p.x)),
    v, P(v.x + r.y - q.y, v.y - (r.x - q.x)));
}
// MorleyZsoltCanvas.GetCircumcircle: the mean of three centre distances.
function javaCircle(p, q, r) {
  const c = javaCenter(p, q, r);
  return { c: c, r: (javaDist(c, p) + javaDist(c, q) + javaDist(c, r)) / 3 };
}
// GeoSDoub.Intersect(DoubLine, DoubCircle) → IntersectX or IntersectY.
function javaRoots(circle, a, b) {
  const mid = circle.c, rr = circle.r * circle.r;
  if (Math.abs(a.y - b.y) > 1) {
    const slope = (a.x - b.x) / (a.y - b.y);
    const intercept = b.x - slope * b.y;
    const A = slope * slope + 1;
    const B = slope * (intercept - mid.x) - mid.y;
    const Cc = mid.y * mid.y + (intercept - mid.x) ** 2 - rr;
    const disc = B * B - A * Cc;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const y1 = (-B + s) / A, y2 = (-B - s) / A;
    return [P(slope * y1 + intercept, y1), P(slope * y2 + intercept, y2)];
  }
  if (Math.abs(a.x - b.x) > 1) {
    const slope = (a.y - b.y) / (a.x - b.x);
    const intercept = b.y - slope * b.x;
    const A = slope * slope + 1;
    const B = slope * (intercept - mid.y) - mid.x;
    const Cc = mid.x * mid.x + (intercept - mid.y) ** 2 - rr;
    const disc = B * B - A * Cc;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const x1 = (-B + s) / A, x2 = (-B - s) / A;
    return [P(x1, slope * x1 + intercept), P(x2, slope * x2 + intercept)];
  }
  return null;
}
// MorleyZsoltCanvas.GetCross: keep the crossing at least one unit from p.
function javaCross(circle, p, q) {
  const hits = javaRoots(circle, p, q);
  return hits ? (javaDist(hits[0], p) < 1 ? hits[1] : hits[0]) : null;
}
// MorleyZsoltCanvas.Compute in the applet's exact index order.
function javaCompute(V) {
  const a0 = javaAngle(V[0], V[1], V[2]);
  const a1 = javaAngle(V[1], V[2], V[0]);
  const a2 = javaAngle(V[2], V[0], V[1]);
  const k = 1 / 3;
  const t0 = a0 * k, t1 = a1 * k, t2 = a2 * k;
  const orient = javaOrientation(V[0], V[1], V[2]);
  const ray = [
    javaRotate(V[0], V[1], t0, orient), javaRotate(V[0], V[2], t0, -orient),
    javaRotate(V[1], V[2], t1, orient), javaRotate(V[1], V[0], t1, -orient),
    javaRotate(V[2], V[0], t2, orient), javaRotate(V[2], V[1], t2, -orient),
  ];
  const M = [
    javaLineCross(V[0], ray[0], V[1], ray[3]),
    javaLineCross(V[1], ray[2], V[2], ray[5]),
    javaLineCross(V[2], ray[4], V[0], ray[1]),
  ];
  const circles = [
    javaCircle(V[0], M[2], M[0]), javaCircle(V[1], M[0], M[1]),
    javaCircle(V[2], M[1], M[2]),
  ];
  const indices = [[0, 1], [1, 0], [1, 2], [2, 1], [2, 0], [0, 2]];
  const X = indices.map(([i, j]) => javaCross(circles[i], V[i], V[j]));
  const sectors = [[V[0], M[0]], [V[0], M[2]], [V[1], M[0]],
    [V[1], M[1]], [V[2], M[1]], [V[2], M[2]]];
  const outer = [0, 1, 2].map((i) => [X[2 * ((i + 1) % 3)], X[2 * i + 1]]);
  return { angles: [a0, a1, a2], thirds: [t0, t1, t2], orient, ray, M, circles,
    X, sectors, outer,
    chords: [0, 1, 2].map((i) => javaDist(X[2 * i], M[i])),
    sides: [0, 1, 2].map((i) => javaDist(M[i], M[(i + 1) % 3])) };
}

/* --------------------------------------------------------- test triangles */

const random = rng(20261128);
const V0 = C.initialVertices(400, 250);
const triangles = [V0,
  [P(200, 125 + 100), P(200 + 100 * Math.cos(7 * Math.PI / 6),
    125 + 100 * Math.sin(7 * Math.PI / 6)),
    P(200 + 100 * Math.cos(11 * Math.PI / 6), 125 + 100 * Math.sin(11 * Math.PI / 6))],
];
for (let n = 0; n < 320; n++) {
  const center = P(60 + random() * 280, 50 + random() * 150);
  const radius = 25 + random() * 70;
  const startAngle = random() * Math.PI * 2;
  // Three independent points give scalene, obtuse and reflected triangles too.
  triangles.push([0, 1, 2].map((i) => {
    const a = startAngle + i * 2.0943951023931953 + (random() - 0.5) * 1.2;
    return P(center.x + radius * Math.cos(a), center.y + radius * Math.sin(a));
  }));
}
const cases = triangles.map((vertices) => C.start({ vertices: vertices, step: 5 }));

/* ----------------------- 1. against the applet's own bytecode ------------- */

{
  const bad = [];
  cases.forEach((s, c) => {
    const core = C.compute(s), java = javaCompute(s.vertices);
    const cmp = (label, cond) => { if (!cond && bad.length < 3) bad.push(`case ${c}: ${label}`); };
    cmp("angles", core.angles.every((v, i) => near(v, java.angles[i])));
    cmp("thirds", core.thirds.every((v, i) => near(v, java.thirds[i])));
    cmp("orientation", core.orientation === java.orient);
    cmp("rays", core.rays.every((p, i) => same(p, java.ray[i])));
    cmp("morleys", core.morleys.every((p, i) => same(p, java.M[i])));
    cmp("circle centres", core.circles.every((cc, i) => same(cc.c, java.circles[i].c)));
    cmp("circle radii", core.circles.every((cc, i) => near(cc.r, java.circles[i].r)));
    cmp("cut points", core.crosses.every((p, i) => same(p, java.X[i])));
    cmp("chords", core.chords.every((ch, i) => near(ch.length, java.chords[i])));
    cmp("sectors", core.sectors.every((seg, i) => same(seg[0], java.sectors[i][0]) &&
      same(seg[1], java.sectors[i][1])));
    cmp("outer lines", core.outerLines.every((seg, i) => same(seg[0], java.outer[i][0]) &&
      same(seg[1], java.outer[i][1])));
    cmp("drawable flag", core.drawable === java.X.every((p) => C.valid(p)));
  });
  check("second transcription: angles and thirds", !bad.some((s) => /angles|thirds/.test(s)), bad.join("; "));
  check("second transcription: orientation and six rays", !bad.some((s) => /orientation|rays/.test(s)), bad.join("; "));
  check("second transcription: Morley points", !bad.some((s) => /morleys/.test(s)), bad.join("; "));
  check("second transcription: circle centres", !bad.some((s) => /centres/.test(s)), bad.join("; "));
  check("second transcription: applet's mean radii", !bad.some((s) => /radii/.test(s)), bad.join("; "));
  check("second transcription: six cut points", !bad.some((s) => /cut points/.test(s)), bad.join("; "));
  check("second transcription: three equal chords", !bad.some((s) => /chords/.test(s)), bad.join("; "));
  check("second transcription: sector and outer lines", !bad.some((s) => /sectors|outer/.test(s)), bad.join("; "));
  check("second transcription: drawable flag", !bad.some((s) => /drawable/.test(s)), bad.join("; "));
  check("all 322 configurations were usable", bad.length === 0, bad.join("; "));
}

/* --------------------------------------------- 2. the page's claims ------- */

{
  const equilateral = cases.every((s) => {
    const sides = C.compute(s).morleySides;
    return sides.every((len) => Number.isFinite(len)) &&
      Math.max(...sides) - Math.min(...sides) < 1e-7 * Math.max(...sides);
  });
  check("Morley's inner triangle is equilateral in all 322 cases", equilateral);

  const chords = cases.every((s) => {
    const g = C.compute(s);
    return g.chords.every((ch) => Number.isFinite(ch.length)) &&
      g.chords.every((ch) => near(ch.length, g.morleySides[0], 1e-7));
  });
  check("the three marked chords equal the inner side in all cases", chords);

  const angles = cases.every((s) => {
    const g = C.compute(s);
    return g.angles.every((a) => Number.isFinite(a) && a > 0 && a < Math.PI) &&
      near(g.angles[0] + g.angles[1] + g.angles[2], Math.PI, 1e-12);
  });
  check("the three corner angles add to 180 degrees", angles);

  const trisectors = cases.every((s) => {
    const g = C.compute(s), V = s.vertices;
    return [0, 1, 2].every((i) => {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const part1 = C.angle(V[i], V[j], g.rays[2 * i]);
      const part2 = C.angle(V[i], g.rays[2 * i + 1], V[k]);
      return near(part1, g.thirds[i]) && near(part2, g.thirds[i]);
    });
  });
  check("both rays at a corner cut off exactly one third of its angle", trisectors);

  // Every integer triple of thirds (a,b,c) with sum 60 degrees: the page's
  // angle arithmetic, including the cyclic-sum step.
  let arithmetic = 0, badArithmetic = 0;
  for (let a = 1; a <= 58; a++) {
    for (let b = 1; a + b <= 59; b++) {
      const c = 60 - a - b;
      const apex = 360 - 60 - (180 - 2 * a) - (180 - 2 * c);
      const base = (180 - apex) / 2;
      const supplement = 120 - b;
      const cyclic = (120 - c) + (120 - a - b);
      arithmetic++;
      if (!(apex === 60 - 2 * b && base === 60 + b &&
        supplement === 180 - base && supplement === 120 - b &&
        120 - a - b === 60 + c && cyclic === 180)) badArithmetic++;
    }
  }
  check(`the page's angle arithmetic for all ${arithmetic} triples`, badArithmetic === 0,
    `${badArithmetic} failures`);

  // Build a triangle from requested angles (degrees) and test the two
  // "special case" statements printed on the page.
  const fromAngles = (A, B) => {
    const a = A * Math.PI / 180, b = B * Math.PI / 180;
    const Cdeg = 180 - A - B, c = Cdeg * Math.PI / 180;
    const len = Math.sin(b) / Math.sin(c) * 200;
    return C.start({ vertices: [P(50, 200), P(250, 200),
      P(50 + len * Math.cos(a), 200 - len * Math.sin(a))] });
  };
  const collapsed = (s) => C.compute(s).crossPairs
    .some(([p, q]) => C.dist(p, q) < 1e-6);
  let rightChecked = 0, wrongRight = 0;
  for (let b = 20; b <= 140; b += 2) {
    for (const [A, B] of [[90, b], [b, 90]]) {
      if (A + B >= 179) continue;
      rightChecked++;
      const s = fromAngles(A, B);
      const g = C.compute(s);
      const gaps = g.crossPairs.map(([p, q]) => C.dist(p, q));
      if (!g.drawable || gaps.filter((d) => d < 1e-6).length !== 1 ||
        gaps.filter((d) => d > 1e-3).length !== 2) wrongRight++;
    }
  }
  check(`a right angle makes exactly one pair coincide (${rightChecked} cases)`,
    wrongRight === 0, `${wrongRight} failures`);

  let sum40Checked = 0, wrong40 = 0;
  for (let a = 1; a < 20; a++) {
    if (a === 20 - a) continue;
    const s = fromAngles(3 * a, 3 * (40 - a));
    sum40Checked++;
    if (!C.compute(s).drawable || collapsed(s)) wrong40++;
  }
  check(`two thirds summing to 40 is not degenerate (${sum40Checked} cases)`,
    wrong40 === 0, `${wrong40} failures`);

  const equal20 = fromAngles(60, 60);
  check("a=b=c=20 degrees is not a degenerate case", !collapsed(equal20) &&
    C.compute(equal20).drawable);

  // The status describes a coincidence instead of drawing a line through one
  // point twice (Java's DrawLine with identical endpoints).
  const rightState = fromAngles(90, 45);
  check("the degenerate status explains the double point",
    /Two cut points coincide/.test(C.describe(rightState)));
}

/* --------------------------------------- 3. state operations and Reset --- */

{
  const s = C.start({});
  check("start reproduces init's three fixed vertices", s.vertices.every((p, i) =>
    same(p, [P(50, 218.75), P(350, 218.75), P(160, 31.25)][i])));
  check("start opens on Step0 with a 400x250 canvas",
    s.step === 0 && s.width === 400 && s.height === 250);
  check("an illustration has no win, loss or done",
    [s, C.setStep(s, 5), C.reset(s, rng(2))].every((st) => C.result(st) === null));
  check("setStep clamps below and above the radio range",
    C.setStep(s, -7).step === 0 && C.setStep(s, 99).step === 5);
  check("setStep rounds and keeps the triangle",
    C.setStep(s, 3.6).step === 4 &&
    C.setStep(s, 4).vertices.every((p, i) => same(p, s.vertices[i])));
  check("moving a corner keeps the others and the step",
    (() => {
      const st = C.setStep(s, 2), next = C.moveVertex(st, 1, P(220, 70));
      return same(next.vertices[0], st.vertices[0]) && same(next.vertices[1], P(220, 70)) &&
        same(next.vertices[2], st.vertices[2]) && next.step === 2;
    })());
  check("dragging outside the canvas is ignored",
    [[0, 100], [100, 0], [400, 100], [100, 250], [-1, 100], [100, 500]]
      .every(([x, y]) => C.moveVertex(s, 0, P(x, y)) === s));
  check("unknown corners are ignored", C.moveVertex(s, 3, P(200, 100)) === s);

  // A fresh xorshift value for each of the three vertices in ResetAngles.
  const before = rng(77)(); // same seed, independent generator
  const after = C.reset(s, rng(77));
  const r = Math.floor(Math.min(s.width, s.height) * 2 / 5);
  const j = Math.PI / 8 * before - Math.PI / 4;
  const expected = [-1, 0, 1].map((i) => {
    const a = 2.0943951023931953 * i + j;
    return P(Math.floor(s.width / 2) + r * Math.cos(a),
      Math.floor(s.height / 2) + r * Math.sin(a));
  });
  check("Reset(true) reproduces ResetAngles' one jitter and radius",
    after.step === 0 && after.vertices.every((p, i) => same(p, expected[i])));
  check("reset replaces all three corners",
    after.vertices.every((p, i) => p !== s.vertices[i]));

  check("status names the first and last steps",
    /Step 1\/6/.test(C.describe(s)) && /Step 6\/6/.test(C.describe(C.setStep(s, 5))));
  check("a fully collapsed triangle does not throw",
    (() => {
      const dead = C.start({ vertices: [P(100, 100), P(100, 100), P(100, 100)] });
      return typeof C.describe(dead) === "string" && C.compute(dead).drawable === false;
    })());
  check("circle/line intersections use the steep-line branch when needed",
    (() => {
      const circle = { c: P(0, 0), r: 5 };
      const vertical = C.circleLine(circle, P(0, -10), P(0, 10));
      const horizontal = C.circleLine(circle, P(-10, 0), P(10, 0));
      return vertical && horizontal && vertical.length === 2 && horizontal.length === 2 &&
        same(vertical[0], P(0, 5)) && same(horizontal[0], P(5, 0));
    })());
}

done("morley-zsolt");
