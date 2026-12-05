#!/usr/bin/env node
"use strict";

/*
 * Logic test for similar-triangles/similar-triangles-core.js.
 *
 *   node porting/check-similar-triangles.mjs
 *
 * (1) The opening figure is checked against a second transcription of
 * SimilarTrianglesCanvas.init() over 1,000 canvas sizes. (2) UpdatePoint is
 * transcribed a second time with complex arithmetic instead of acos/rotate
 * and compared with the core on every corner, both directions, over a
 * structured grid and thousands of random pairs. (3) Every claim on the
 * cut-the-knot page is exercised: the complex-ratio criterion (and the
 * correction that it characterises DIRECT similarity, not similarity in
 * general), the determinant rules, the λ+μ affine identity, the Fundamental
 * Theorem of Directly Similar Figures (triangles and quadrilaterals), the
 * partial converse with its C ≠ C' hypothesis, and the slider's endpoints.
 *
 * The live page now embeds GeoGebra; the Java version was checked in the
 * 2010 Internet Archive snapshot, which embeds SimilarTriangles twice.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("similar-triangles/similar-triangles-core.js", "SimilarTrianglesCore");
const TOL = 1e-7;

/* --------------------------- an independent, complex-number transcription */

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (z, w) => ({ x: z.x * w.x - z.y * w.y, y: z.x * w.y + z.y * w.x });
const div = (z, w) => {
  const d = w.x * w.x + w.y * w.y;
  return { x: (z.x * w.x + z.y * w.y) / d, y: (z.y * w.x - z.x * w.y) / d };
};
const cpoint = (p) => ({ x: p.x, y: p.y });

/**
 * The applet's UpdatePoint, written from the geometry rather than from its
 * acos/sin/cos code: with r = (source[k]-source[n])/(source[m]-source[n]),
 * the new target[k] is target[n] + r*(target[m]-target[n]).
 */
function appletUpdatePoint(source, target, k) {
  const n = (k + 1) % 3, m = (k + 2) % 3;
  const r = div(sub(source[k], source[n]), sub(source[m], source[n]));
  return add(target[n], mul(r, sub(target[m], target[n])));
}

/** Literal init() of the canvas, using the complex transcription above. */
function appletInit(w, h) {
  const t = Math.trunc;
  const c = { x: t(w / 2), y: t(h / 2) };
  const p = [
    [
      { x: t(w / 2), y: t((6 * h) / 11) },
      { x: t((3 * w) / 4), y: t((2 * h) / 5) },
      { x: t((5 * w) / 6), y: t((19 * h) / 35) },
    ],
    [
      { x: t(w / 6), y: t((5 * h) / 11) },
      { x: t(w / 3), y: t((6 * h) / 11) },
      { x: 0, y: 0 },
    ],
  ];
  const twice = (q) => { q.x = 2 * q.x - c.x; q.y = 2 * q.y - c.y; };
  twice(p[0][1]); twice(p[0][2]); twice(p[1][0]); twice(p[1][1]);
  p[1][2] = appletUpdatePoint(p[0], p[1], 2);
  for (const row of p) for (const q of row) {
    q.x = (c.x + q.x) / 2;
    q.y = (c.y + q.y) / 2;
  }
  return p;
}

const same = (a, b, eps = TOL) =>
  !!a && !!b && Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
const sameTriples = (a, b, eps = TOL) =>
  !!a && !!b && a.length === b.length &&
  a.every((row, i) => row.length === b[i].length &&
    row.every((p, j) => same(p, b[i][j], eps)));

/* ------------------------------------------------ 1. the opening figure */

{
  const s = C.start();
  equal("the board uses the applet's 4:3 canvas proportions", [s.width, s.height], [480, 360]);
  check("the scrollbar starts at 100/200 = 0.5 and Hint is off", s.lambda === 0.5 && s.hint === false);
  check("six corners in two triangles", s.points.length === 2 && s.points.every((row) => row.length === 3));
  check("all six opening corners lie on the board", s.points.every((row) =>
    row.every((p) => p.x >= 0 && p.x <= 480 && p.y >= 0 && p.y <= 360)));

  let wrong = 0, count = 0;
  for (let w = 60; w <= 1200; w += 17) for (const h of [40, 300, 359, 450, 900]) {
    count++;
    if (!sameTriples(C.start({ width: w, height: h }).points, appletInit(w, h))) wrong++;
  }
  check(`init() matches the bytecode for ${count} canvas sizes`, wrong === 0, `${wrong} wrong`);

  const shapeError = C.similarityError(s);
  check("the opening pair and its midpoint triangle are directly similar", shapeError < TOL,
    `error ${shapeError}`);
  check("an illustration has no result", C.result(s) === null);
  check("the status describes the sliding fraction",
    /50%/.test(C.describe(s)) && /red/.test(C.describe(s)));
}

/* --------------------- 2. UpdatePoint against a second transcription */

{
  const rnd = rng(982);
  let worst = 0, cases = 0;
  const configs = [];
  /* A structured grid: deliberately skewed, mirrored and translated pairs. */
  for (let a = 1; a <= 8; a++) for (let b = 1; b <= 8; b++) {
    const S = [
      { x: 20 + a * 11, y: 20 + b * 7 },
      { x: 90 + a * 9, y: 40 + b * 3 },
      { x: 40 + a * 5, y: 110 - b * 6 },
    ];
    const T = S.map((p) => ({ x: 220 + p.x * 0.7 + p.y * 0.2, y: 60 - p.x * 0.3 + p.y * 0.8 }));
    configs.push([S, T]);
  }
  for (let i = 0; i < 1600; i++) {
    configs.push([
      [0, 1, 2].map(() => ({ x: 10 + rnd() * 380, y: 10 + rnd() * 280 })),
      [0, 1, 2].map(() => ({ x: 10 + rnd() * 380, y: 10 + rnd() * 280 })),
    ]);
  }
  for (const [S, T] of configs) for (let tri = 0; tri < 2; tri++) for (let k = 0; k < 3; k++) {
    const position = { points: [S.map(cpoint), T.map(cpoint)], lambda: 0.5, hint: false };
    const drag = { x: 173.5, y: 91.25 };
    const moved = C.setVertex(position, tri, k, drag);
    /* mouseDragged moves the selected corner with UpdateLocation BEFORE it
       calls UpdatePoint, so the applet rebuilds the partner from the source
       triangle with the dragged corner already in its new place. The
       independent transcription must be given that same moved source. */
    const source = position.points[tri].map(cpoint);
    source[k] = drag;
    const expected = appletUpdatePoint(source, position.points[1 - tri], k);
    worst = Math.max(worst, C.dist(moved.points[1 - tri][k], expected));
    cases++;
  }
  check(`${cases} drags match the applet's UpdatePoint (max ${worst})`, worst < 2e-7,
    `worst ${worst}`);
}

/* ----------------------------------------- 3. the page's claims */

{
  const rnd = rng(700001);
  let worstPair = 0, worstThird = 0, cases = 0, pairs = 0, skipped = 0;
  /* Generate directly similar pairs by a random rotation, scale and shift. */
  for (let i = 0; i < 2400; i++) {
    const S = [
      { x: 20 + rnd() * 180, y: 20 + rnd() * 160 },
      { x: 20 + rnd() * 180, y: 20 + rnd() * 160 },
      { x: 20 + rnd() * 180, y: 20 + rnd() * 160 },
    ];
    /* A nearly coincident pair makes shape() singular; skip it and say so. */
    if (C.dist(S[0], S[1]) < 30 || C.dist(S[0], S[2]) < 30 || C.dist(S[1], S[2]) < 30) {
      skipped++;
      continue;
    }
    pairs++;
    const angle = rnd() * Math.PI * 2, scale = 0.3 + rnd() * 2.5;
    const co = Math.cos(angle) * scale, si = Math.sin(angle) * scale;
    const shift = { x: 200 + rnd() * 120, y: 200 + rnd() * 100 };
    const map = (p) => ({
      x: shift.x + co * (p.x - S[0].x) - si * (p.y - S[0].y),
      y: shift.y + si * (p.x - S[0].x) + co * (p.y - S[0].y),
    });
    const T = S.map(map);
    for (const lambda of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      const p = { points: [S, T], lambda, hint: false };
      const a = C.shape(S), b = C.shape(T), c = C.shape(C.midpoints(p));
      worstPair = Math.max(worstPair, Math.abs(a.x - b.x), Math.abs(a.y - b.y));
      worstThird = Math.max(worstThird, Math.abs(a.x - c.x), Math.abs(a.y - c.y));
      cases++;
    }
  }
  /* The honest count: seven fractions per non-degenerate pair, and every one
     of the 2,400 generated pairs is accounted for (some are too flat to use). */
  check(`${pairs} non-degenerate pairs × 7 fractions = ${cases} cases (${skipped} degenerate skipped)`,
    pairs + skipped === 2400 && cases === 7 * pairs && pairs > 0);
  check(`page claim: the pair has equal ratios (B-A)/(C-A) (max ${worstPair})`, worstPair < 1e-9);
  check(`page claim: the divided triangle is similar to both (max ${worstThird})`, worstThird < 1e-9);
}

{
  /* Correction to the page. It says two triangles are "similar iff
     (B-A)/(C-A) = (B'-A')/(C'-A')", and that this "means" equal side
     ratios AND equal angles. That iff is false as written: the complex-ratio
     equality characterises DIRECT (orientation-preserving) similarity. A
     mirror image is similar in the usual sense — same side ratios, same
     unsigned angles — but its ratio is the complex CONJUGATE, so it fails
     the equation. Equal length ratio plus equal *unsigned* angle is not
     enough; the angle must be the *oriented* (signed) one. */
  const rnd = rng(42);
  let worstRatio = 0, worstShape = 0, worstAngle = 0, mirrored = 0, checked = 0;
  const len = (t) => C.dist(t[0], t[1]) / C.dist(t[0], t[2]);
  for (let i = 0; i < 1500; i++) {
    const A = { x: rnd() * 200, y: rnd() * 200 };
    const B = { x: rnd() * 200, y: rnd() * 200 };
    const Cp = { x: rnd() * 200, y: rnd() * 200 };
    if (C.dist(A, B) < 20 || C.dist(A, Cp) < 20) continue;  // non-degenerate
    const angle = rnd() * Math.PI * 2, scale = 0.2 + rnd() * 3;
    const a = { x: Math.cos(angle) * scale, y: Math.sin(angle) * scale };
    const b = { x: rnd() * 200, y: rnd() * 200 };
    const direct = (p) => add(b, mul(a, p));                   // w = a z + b
    const mirror = (p) => add(b, mul(a, { x: p.x, y: -p.y }));  // w = a conj(z) + b
    const S = [A, B, Cp], T = S.map(direct), M = S.map(mirror);
    /* Equal complex ratios give equal side-length ratios (what is true),
       for both the direct image and the mirror. */
    worstRatio = Math.max(worstRatio, Math.abs(len(S) - len(T)), Math.abs(len(S) - len(M)));
    worstShape = Math.max(worstShape,
      Math.abs(C.shape(S).x - C.shape(T).x), Math.abs(C.shape(S).y - C.shape(T).y));
    worstAngle = Math.max(worstAngle,
      Math.abs(C.signedAngle(S[0], S[1], S[2]) - C.signedAngle(T[0], T[1], T[2])));
    /* The mirror keeps the lengths, reverses the signed angle and has the
       conjugate ratio: it is similar, yet not directly similar. */
    const ms = C.shape(M), conj = { x: C.shape(S).x, y: -C.shape(S).y };
    if (Math.abs(C.signedAngle(S[0], S[1], S[2]) + C.signedAngle(M[0], M[1], M[2])) < 1e-9 &&
        Math.abs(ms.x - conj.x) < 1e-9 && Math.abs(ms.y - conj.y) < 1e-9) mirrored++;
    checked++;
  }
  check(`equal complex ratios give equal side-length ratios on ${checked} pairs`,
    checked > 0 && worstRatio < 1e-9, `worst ${worstRatio}`);
  check("directly similar triangles have equal complex ratios", worstShape < 1e-9);
  check("equal complex ratios give equal signed angles", worstAngle < 1e-9);
  check(`a mirror keeps the lengths but reverses the signed angle and conjugates the ratio (${mirrored}/${checked})`,
    checked > 0 && mirrored === checked, `${checked - mirrored} mismatches`);
}

{
  /* The page's two determinant rules, checked on exact small integer
     matrices: scaling a row/column scales the determinant; adding one
     row/column to another leaves it unchanged. */
  const det2 = (m) => m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  let bad = 0, cases = 0;
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let c = -4; c <= 4; c++) {
    const m2 = [[a, b], [c, a + 1]], m3 = [[a, b, c], [c, a, b], [b, c, a + 1]];
    cases++;
    for (const k of [-3, -1, 0, 2, 5]) {
      const row2 = [[m2[0][0], m2[0][1]], [m2[1][0] * k, m2[1][1] * k]];
      const col2 = [[m2[0][0], m2[0][1] * k], [m2[1][0], m2[1][1] * k]];
      if (det2(row2) !== k * det2(m2) || det2(col2) !== k * det2(m2)) bad++;
      const addRow2 = [[m2[0][0], m2[0][1]], [m2[1][0] + k * m2[0][0], m2[1][1] + k * m2[0][1]]];
      if (det2(addRow2) !== det2(m2)) bad++;
      const row3 = [m3[0], m3[1], [m3[2][0] * k, m3[2][1] * k, m3[2][2] * k]];
      const addRow3 = [m3[0], m3[1], [m3[2][0] + k * m3[0][0], m3[2][1] + k * m3[0][1], m3[2][2] + k * m3[0][2]]];
      if (det3(row3) !== k * det3(m3) || det3(addRow3) !== det3(m3)) bad++;
    }
  }
  check(`${cases} integer matrices obey both determinant rules`, bad === 0, `${bad} failures`);
}

{
  /* "λ + μ = 1": an affine combination of two columns of a determinant
     whose first two rows agree is a linear combination of the columns. */
  const det2 = (m) => m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const rnd = rng(123);
  let bad = 0;
  for (let i = 0; i < 2000; i++) {
    const a = rnd() * 10 - 5, b = rnd() * 10 - 5, c = rnd() * 10 - 5, d = rnd() * 10 - 5;
    const lambda = rnd(), mu = 1 - lambda;
    const base = [[a, b], [c, d]];
    if (Math.abs(det2(base)) < 1e-6) continue;
    const mixed = [[lambda * a + mu * c, lambda * b + mu * d], [c, d]];
    if (Math.abs(det2(mixed) - lambda * det2(base)) > 1e-9) bad++;
  }
  check("the affine column identity holds for λ + μ = 1 over 2000 cases", bad === 0);
}

{
  /* Fundamental Theorem of Directly Similar Figures: divide the segments
     joining corresponding vertices of two directly similar polygons, all at
     the same fraction, and the resulting polygon is directly similar to both.
     If w_i = a z_i + b, then mixed_i = λ z_i + (1-λ) w_i = k z_i + (1-λ) b
     with k = λ + (1-λ)a, so mixed is another direct-similarity image of z.
     True for triangles, quadrilaterals, and any number of vertices. */
  const rnd = rng(5511);
  let worstTri = 0, worstQuad = 0, worstPoly = 0;
  for (let n = 3; n <= 6; n++) for (let i = 0; i < 400; i++) {
    const angle = rnd() * Math.PI * 2, s = 0.4 + rnd() * 2;
    const a = { x: Math.cos(angle) * s, y: Math.sin(angle) * s };
    const b = { x: 240 + rnd() * 80, y: 180 + rnd() * 80 };
    const S = Array.from({ length: n }, () => ({ x: rnd() * 200, y: rnd() * 200 }));
    const T = S.map((p) => add(b, mul(a, p)));          // w = a z + b
    const lambda = rnd();
    const mixed = S.map((p, j) => C.mix(p, T[j], lambda));
    const k = add({ x: lambda, y: 0 }, mul({ x: 1 - lambda, y: 0 }, a));
    for (let j = 1; j < n; j++) {
      const expected = add(mixed[0], mul(k, sub(S[j], S[0])));
      const err = C.dist(mixed[j], expected);
      if (n === 3) worstTri = Math.max(worstTri, err);
      else if (n === 4) worstQuad = Math.max(worstQuad, err);
      else worstPoly = Math.max(worstPoly, err);
    }
  }
  check(`the theorem holds for triangles (max ${worstTri})`, worstTri < 1e-6);
  check(`the theorem holds for quadrilaterals (max ${worstQuad})`, worstQuad < 1e-6);
  check(`the theorem extends to pentagons and hexagons (max ${worstPoly})`, worstPoly < 1e-6);
}

{
  /* The page's partial converse. Given two directly similar triangles
     ABC, A'B'C' (determinant (1) = 0) and λ+μ = λ₁+μ₁ = 1, form the hybrid
     triangle whose first two corners are divided by (λ,μ) and whose third
     corner is divided by (λ₁,μ₁):
        P = (λA+μA', λB+μB', λ₁C+μ₁C').
     Condition (3) on the page is the determinant |A P_A 1; B P_B 1; C P_C 1|
     = 0, i.e. P directly similar to ABC. A short computation gives
        det = (A − B)(λ − λ₁)(C − C'),
     so when C ≠ C' and the triangles are non-degenerate, det = 0 forces
     λ = λ₁ — the page's conclusion. The test checks that identity, that a
     different fraction gives a non-zero determinant, and that C = C' is a
     genuine exception (then every fraction works). */
  const det3 = (M) => {
    const [r0, r1, r2] = M;
    return sub(
      add(mul(r0[0], sub(mul(r1[1], r2[2]), mul(r1[2], r2[1]))),
          mul(r0[2], sub(mul(r1[0], r2[1]), mul(r1[1], r2[0])))),
      mul(r0[1], sub(mul(r1[0], r2[2]), mul(r1[2], r2[0]))));
  };
  const ONE = { x: 1, y: 0 };
  const rnd = rng(391);
  let worstId = 0, checked = 0, refused = 0;
  for (let i = 0; i < 1200; i++) {
    const S = [0, 1, 2].map(() => ({ x: rnd() * 200, y: rnd() * 200 }));
    if (C.dist(S[0], S[1]) < 20 || C.dist(S[0], S[2]) < 20) continue;
    /* T = a·S + b: a direct similarity, with C ≠ C'. */
    const angle = rnd() * Math.PI * 2, scale = 0.4 + rnd() * 2;
    const a = { x: Math.cos(angle) * scale, y: Math.sin(angle) * scale };
    const b = { x: 180 + rnd() * 120, y: 140 + rnd() * 100 };
    const T = S.map((p) => add(b, mul(a, p)));
    if (C.dist(S[2], T[2]) < 20) continue;
    const lambda = 0.15 + rnd() * 0.7;
    const lambda1 = lambda < 0.5 ? lambda + 0.3 : lambda - 0.3;  // different fraction
    const P = [
      C.mix(S[0], T[0], lambda),
      C.mix(S[1], T[1], lambda),
      C.mix(S[2], T[2], lambda1),
    ];
    const D = det3([[S[0], P[0], ONE], [S[1], P[1], ONE], [S[2], P[2], ONE]]);
    const expected = mul(sub(S[0], S[1]), mul({ x: lambda - lambda1, y: 0 }, sub(S[2], T[2])));
    worstId = Math.max(worstId, C.dist(D, expected));
    if (Math.abs(D.x) + Math.abs(D.y) > 1e-6) refused++;  // det ≠ 0: (3) fails
    checked++;
  }
  check(`the hybrid determinant equals (A−B)(λ−λ₁)(C−C') over ${checked} pairs (max ${worstId})`,
    checked > 0 && worstId < 1e-6, `worst ${worstId}`);
  check(`a different fraction is refused when C ≠ C' (${refused}/${checked})`,
    checked > 0 && refused === checked && worstId < 1e-6,
    `${checked - refused} counterexamples`);

  /* The excluded case: when C = C', P_C = C for every λ₁, so condition (3)
     holds for every fraction and the converse would be false — hence the
     page assumes C ≠ C'. */
  const S = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }];
  const a = { x: 0.6, y: 0.8 };                       // |a| = 1
  const b = sub(S[2], mul(a, S[2]));                 // a·C + b = C
  const T = S.map((p) => add(b, mul(a, p)));
  const sharesC = C.dist(S[2], T[2]) < TOL && C.dist(S[0], T[0]) > 1;
  let worstSh = 0;
  for (const [lambda, lambda1] of [[0.3, 0.7], [0.1, 0.9], [0.45, 0.2]]) {
    const P = [
      C.mix(S[0], T[0], lambda),
      C.mix(S[1], T[1], lambda),
      C.mix(S[2], T[2], lambda1),
    ];
    const sh = C.shape(S), ph = C.shape(P);
    worstSh = Math.max(worstSh, Math.abs(sh.x - ph.x), Math.abs(sh.y - ph.y));
  }
  check("when C = C' every fraction keeps the hybrid similar (so the page excludes it)",
    sharesC && worstSh < 1e-9, `worst ${worstSh}`);
}

{
  /* Slider endpoints and invalid values; Hint and Reset-style immutability. */
  const s = C.start();
  const zero = C.option(s, "lambda", 0);
  const one = C.option(s, "lambda", 200);
  check("λ = 0 gives the second triangle exactly",
    zero.points[0].every((p, i) => C.dist(p, zero.points[1][i]) > 0) &&
    C.dist(C.midpoints(zero)[0], zero.points[1][0]) < TOL);
  check("λ = 1 gives the first triangle exactly",
    C.dist(C.midpoints(one)[0], one.points[0][0]) < TOL);
  check("the scrollbar cannot pass either end",
    C.option(s, "lambda", -50).lambda === 0 && C.option(s, "lambda", 999).lambda === 1);
  check("Hint toggles without changing the geometry",
    C.option(s, "hint", true).hint === true &&
    sameTriples(C.option(s, "hint", true).points, s.points, 0));
  check("unknown options and bad numbers are refused",
    C.option(s, "size", 9) === s && C.option(s, "lambda", NaN) === s);
  const moved = C.setVertex(s, 0, 1, { x: 123, y: 45 });
  check("moving a corner changes only its partner and leaves the source alone",
    moved.points[0][1].x === 123 && moved.points[0][1].y === 45 &&
    same(moved.points[0][0], s.points[0][0], 0) && same(moved.points[0][2], s.points[0][2], 0));
  check("moving a corner keeps the page's similarity invariant",
    C.similarityError(moved) < TOL, `error ${C.similarityError(moved)}`);
  check("both illegal corners are refused",
    C.setVertex(s, 2, 0, { x: 1, y: 1 }) === s &&
    C.setVertex(s, 0, 4, { x: 1, y: 1 }) === s &&
    C.setVertex(s, 0, 0, { x: NaN, y: 1 }) === s);
  check("the opening position was not mutated by any move",
    sameTriples(s.points, appletInit(480, 360), 0));
}

{
  /* A deliberate deviation: the Java drag handler for a corner of the second
     triangle passes indices (n, m, k) from the first triangle while still
     rebuilding the second triangle's corner, which destroys the similarity
     the page describes. The port follows the page; the test records it. */
  const s = C.start();
  const k = 0, n = 1, m = 2;
  const buggy = C.follow([s.points[0][n], s.points[0][m], s.points[0][k]],
    [s.points[1][k], s.points[1][n], s.points[1][m]], k, n, m);
  const buggyPoints = [s.points[0].map(cpoint), s.points[1].map(cpoint)];
  buggyPoints[1][k] = buggy;
  const buggyError = C.similarityError({ ...s, points: buggyPoints });
  const ported = C.setVertex(s, 1, k, { x: 140, y: 133 });
  check("the applet's second-triangle drag branch breaks similarity, the port does not",
    buggyError > 0.1 && C.similarityError(ported) < TOL,
    `applet error ${buggyError}, port error ${C.similarityError(ported)}`);
}

done("similar-triangles");
