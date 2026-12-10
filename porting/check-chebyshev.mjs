#!/usr/bin/env node
"use strict";

/*
 * Logic test for chebyshev/chebyshev-core.js.
 *
 *   node porting/check-chebyshev.mjs
 *
 * The core is compared with two independent transcriptions over the whole
 * parameter space: the recurrence T_{k+1} = 2x*T_k - T_{k-1} (and the
 * explicit polynomials for the first few degrees), and a literal
 * transcription of the drawing loop cos(n * arccos(x)) over the degree
 * range, including the hidden-boxes range 1..25 and an empty Min > Max
 * range. The page's claims are tested too: the formula, "Min through Max
 * inclusive", the bunching behind the ghost gaps at x = 0 and x = 1/2,
 * and the stated degree limits. Two of those claims fail as stated: the
 * degrees here run 1..100 (not 0..50, and 50 is not the maximum), and
 * bunching is already present with three curves, so 30 curves are not
 * needed for it.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("chebyshev/chebyshev-core.js", "ChebyshevCore");
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ------------------------------------------- 1. start, clamping, ranges */

{
  const s = C.start({});
  equal("default state", s, { nMin: 1, nMax: 3, probeX: 0.5, displayNums: true });
  equal("default degrees are 1..3", C.degrees(s), [1, 2, 3]);
  check("a new picture is not over (demo)", C.result(s) === null);
}
{
  const s = C.start({ nMin: 0, nMax: 101, probeX: 7 });
  equal("degrees clamp to 1..100 and probe to 1", [s.nMin, s.nMax, s.probeX], [1, 100, 1]);
  const t = C.start({ nMin: -4, nMax: NaN, probeX: NaN });
  equal("bad values fall back", [t.nMin, t.nMax, t.probeX], [1, 3, 0.5]);
  equal("fractional degrees round", [C.clampDegree(2.6, 1), C.clampDegree(2.4, 1)], [3, 2]);
  check("degree 0 is never drawn, even when asked for", C.degrees(C.start({ nMin: 0, nMax: 0 })).every((n) => n >= 1));
}
{
  // Every Min/Max pair: the count is Max-Min+1, or 0 when Min > Max.
  let ok = true;
  for (let a = 1; a <= 100 && ok; a++) {
    for (let b = 1; b <= 100; b++) {
      const d = C.degrees(C.start({ nMin: a, nMax: b }));
      const want = Math.max(0, b - a + 1);
      if (d.length !== want || (want > 0 && (d[0] !== a || d[d.length - 1] !== b))) { ok = false; break; }
    }
  }
  check("Min..Max inclusive for all 10000 pairs", ok);
  const hidden = C.start({ nMin: 40, nMax: 60, displayNums: false });
  equal("hidden boxes draw 1..25 regardless", C.degrees(hidden),
    Array.from({ length: 25 }, (_, i) => i + 1));
}

/* ------------------------------------- 2. the formula, checked two ways */

{
  // Explicit polynomials: a second, independent transcription.
  const explicit = [
    (x) => 1,
    (x) => x,
    (x) => 2 * x * x - 1,
    (x) => 4 * x ** 3 - 3 * x,
    (x) => 8 * x ** 4 - 8 * x * x + 1,
    (x) => 16 * x ** 5 - 20 * x ** 3 + 5 * x,
    (x) => 32 * x ** 6 - 48 * x ** 4 + 18 * x * x - 1,
  ];
  let ok = true;
  for (let n = 0; n < explicit.length; n++) {
    for (let i = 0; i <= 400; i++) {
      const x = -1 + i / 200;
      if (!near(C.value(n, x), explicit[n](x), 1e-12)) { ok = false; break; }
    }
  }
  check("value matches the explicit polynomials, n = 0..6 on a 401-point grid", ok);
}
{
  // The recurrence against the cosine formula over the whole space.
  let ok = true;
  let worst = 0;
  for (let n = 0; n <= 100; n++) {
    for (let i = 0; i <= 200; i++) {
      const x = -1 + i / 100;
      const d = Math.abs(C.value(n, x) - C.recurrenceValue(n, x));
      worst = Math.max(worst, d);
      if (!(d <= 1e-9)) ok = false;
    }
  }
  check(`recurrence matches cos(n*arccos(x)) for n = 0..100 (worst ${worst.toExponential(1)})`, ok);
}
{
  // The same loop the drawing code makes: x steps across [-1, 1] and
  // y = cos(n * arccos(x)); compared point by point for a few ranges.
  const literal = (lo, hi) => {
    const out = [];
    for (let n = lo; n <= hi; n++) {
      const row = [];
      for (let i = 0; i <= 160; i++) {
        const px = i / 160; // across the box, as a pixel column would be
        const x = -1 + 2 * px;
        row.push(Math.cos(n * Math.acos(x)));
      }
      out.push(row);
    }
    return out;
  };
  let ok = true;
  for (const [lo, hi] of [[1, 3], [4, 12], [28, 32], [99, 100], [5, 4]]) {
    const want = literal(lo, hi);
    const got = C.degrees(C.start({ nMin: lo, nMax: hi })).map((n) => C.sample(n, 161).map((p) => p.y));
    if (JSON.stringify(got) !== JSON.stringify(want)) ok = false;
  }
  const hidden = C.degrees(C.start({ nMin: 90, nMax: 95, displayNums: false }))
    .map((n) => C.sample(n, 161).map((p) => p.y));
  if (JSON.stringify(hidden) !== JSON.stringify(literal(1, 25))) ok = false;
  check("literal drawing loop matches, including 1..25 hidden and empty ranges", ok);
}
{
  check("outside [-1, 1] the cosine formula gives NaN",
    Number.isNaN(C.value(3, 1.5)) && Number.isNaN(C.value(3, -1.5)) && Number.isNaN(C.value(-1, 0)));
  check("T_0 is the constant 1", C.value(0, -0.7) === 1 && C.recurrenceValue(0, 0.25) === 1);
}

/* ---------------------------------------- 3. bounded, roots, extrema */

{
  let ok = true;
  for (let n = 0; n <= 100; n++) {
    for (let i = 0; i <= 2000; i++) {
      const y = C.value(n, -1 + i / 1000);
      if (!(y >= -1 - 1e-9 && y <= 1 + 1e-9)) { ok = false; break; }
    }
  }
  check("every value lies between -1 and 1, n = 0..100 on a 2001-point grid", ok);
}
{
  let ok = true;
  for (let n = 0; n <= 100; n++) {
    if (Math.abs(C.value(n, 1) - 1) > 1e-12) ok = false;
    if (Math.abs(C.value(n, -1) - (n % 2 ? -1 : 1)) > 1e-12) ok = false;
    for (let i = 0; i <= 100; i++) {
      const x = -1 + i / 50;
      const want = (n % 2 ? -1 : 1) * C.value(n, x);
      if (!near(C.value(n, -x), want, 1e-12)) ok = false;
    }
  }
  check("endpoints T_n(1) = 1, T_n(-1) = (-1)^n, and parity, for n = 0..100", ok);
}
{
  let ok = true;
  for (let n = 1; n <= 100; n++) {
    const rs = C.roots(n);
    if (rs.length !== n) ok = false;
    for (let i = 0; i < rs.length; i++) {
      if (!(rs[i] > -1 && rs[i] < 1)) ok = false;
      if (i > 0 && !(rs[i] > rs[i - 1])) ok = false;
      if (Math.abs(C.value(n, rs[i])) > 1e-7) ok = false;
    }
  }
  check("T_n has exactly n distinct roots inside (-1, 1), n = 1..100", ok);
  equal("roots of T_2", C.roots(2).map((r) => Math.round(r * 1e12) / 1e12),
    [Math.round(-Math.SQRT1_2 * 1e12) / 1e12, Math.round(Math.SQRT1_2 * 1e12) / 1e12]);
  check("roots of T_3 are -sqrt(3)/2, 0, sqrt(3)/2",
    near(C.roots(3)[0], -Math.sqrt(3) / 2, 1e-12) && near(C.roots(3)[1], 0, 1e-12) &&
    near(C.roots(3)[2], Math.sqrt(3) / 2, 1e-12));
}
{
  let ok = true;
  for (let n = 1; n <= 100; n++) {
    const es = C.extrema(n);
    if (es.length !== n + 1) ok = false;
    for (let k = 0; k < es.length; k++) {
      if (!near(C.value(n, es[k].x), es[k].y, 1e-9)) ok = false;
      if (k > 0 && es[k].y === es[k - 1].y) ok = false;
    }
  }
  check("n+1 extreme points with values alternating 1, -1 for n = 1..100", ok);
}

/* ------------------------------------------- 4. ghost bunching claims */

{
  const distinctAt = (x, lo, hi) => {
    const seen = new Set();
    for (let n = lo; n <= hi; n++) seen.add(Math.round(C.value(n, x) * 1e9) / 1e9);
    return [...seen].sort((a, b) => a - b);
  };
  // At x = cos(theta) for theta a rational multiple of PI, cos(n*theta)
  // takes only finitely many values as n varies: the curves bunch.
  check("at x = 1/2, degrees 1..30 take only the values -1, -1/2, 1/2, 1",
    JSON.stringify(distinctAt(0.5, 1, 30)) === JSON.stringify([-1, -0.5, 0.5, 1]));
  check("at x = 0, degrees 1..30 take only the values -1, 0, 1",
    JSON.stringify(distinctAt(0, 1, 30)) === JSON.stringify([-1, 0, 1]));
  check("at x = 1, every degree 1..100 passes through the single value 1",
    JSON.stringify(distinctAt(1, 1, 100)) === JSON.stringify([1]));
  const quarter = distinctAt(Math.SQRT1_2, 1, 40);
  check("at x = sqrt(2)/2, degrees 1..40 take only 5 values",
    quarter.length === 5 && near(quarter[1], -Math.SQRT1_2, 1e-9) && near(quarter[3], Math.SQRT1_2, 1e-9));
  // Bunching needs no threshold of 30: three curves already share (1, 1),
  // and the odd ones among them also share (0, 0) and (-1, -1).
  check("bunching is already there with degrees 1..3",
    JSON.stringify(distinctAt(1, 1, 3)) === JSON.stringify([1]) &&
    JSON.stringify(distinctAt(0, 1, 3)) === JSON.stringify([-1, 0]));
  // The ghost statement at a single vertical slice: at x = 1/2 no curve
  // of degree 1..30 passes with  -1/2 < y < 1/2.
  let gap = true;
  for (let n = 1; n <= 30; n++) {
    const y = Math.round(C.value(n, 0.5) * 1e9) / 1e9;
    if (y > -0.5 && y < 0.5) gap = false;
  }
  check("at x = 1/2 no degree 1..30 curve passes between y = -1/2 and y = 1/2", gap);
}

/* ---------------------------------------------------------- 5. moves */

{
  const s = C.start({});
  const s2 = C.move(s, { type: "min", value: 4 });
  check("moving Min returns a new state and leaves the old one alone",
    s2.nMin === 4 && s.nMin === 1 && s2 !== s);
  const empty = C.move(C.start({ nMin: 5 }), { type: "max", value: 2 });
  equal("Min 5, Max 2 draws no curves", C.degrees(empty), []);
  const clamped = C.move(s, { type: "max", value: 500 });
  check("Max clamps at 100, not 50", clamped.nMax === 100);
  const probed = C.move(s, { type: "probe", x: -3 });
  check("probe clamps to [-1, 1]", probed.probeX === -1);
  check("unreadable moves are refused",
    C.move(s, { type: "min", value: "abc" }) === null &&
    C.move(s, { type: "probe", x: NaN }) === null &&
    C.move(s, { type: "bogus" }) === null && C.move(s, null) === null);
  const hidden = C.move(s, { type: "displayNums", value: false });
  check("hiding the boxes switches to degrees 1..25",
    hidden.displayNums === false && C.degrees(hidden).length === 25);
  equal("reset returns to the start", C.move(hidden, { type: "reset" }), C.start({}));
}
{
  const s = C.start({ nMin: 2, nMax: 4, probeX: 0.5 });
  const pv = C.probeValues(s);
  check("probe values at x = 1/2 are -1/2, -1, -1/2 for n = 2, 3, 4",
    pv.length === 3 && near(pv[0].y, -0.5, 1e-12) && near(pv[1].y, -1, 1e-12) && near(pv[2].y, -0.5, 1e-12));
  const pts = C.sample(5, 161);
  check("a sample runs from (-1, -1) to (1, 1) with increasing x",
    pts.length === 161 && pts[0].x === -1 && pts[160].x === 1 &&
    near(pts[0].y, -1, 1e-12) && near(pts[160].y, 1, 1e-12) &&
    pts.every((p, i) => i === 0 || p.x > pts[i - 1].x));
}

/* --------------------------------------------------------- 6. claims() */

{
  for (const [label, s] of [
    ["default 1..3", C.start({})],
    ["4..12", C.start({ nMin: 4, nMax: 12 })],
    ["99..100", C.start({ nMin: 99, nMax: 100, probeX: -0.25 })],
    ["1..100", C.start({ nMin: 1, nMax: 100 })],
    ["hidden 1..25", C.start({ displayNums: false })],
  ]) {
    const cl = C.claims(s);
    check(`claims hold for ${label}`, Object.values(cl).every(Boolean), JSON.stringify(cl));
  }
  const empty = C.start({ nMin: 9, nMax: 2 });
  check("claims hold vacuously over an empty range", Object.values(C.claims(empty)).every(Boolean));
}

done("chebyshev");
