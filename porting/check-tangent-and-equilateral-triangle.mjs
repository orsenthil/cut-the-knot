#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-and-equilateral-triangle/tangent-and-equilateral-triangle-core.js.
 *
 *   node porting/check-tangent-and-equilateral-triangle.mjs
 *
 * The core copies the applet's Compute() and GetIncircle(): two angle
 * bisectors, a line intersection, and a radius averaged over three distances.
 * This test checks it two other ways:
 *   1. a unit-vector transcription of the same bisectors and perpendicular
 *      distances (no rotation matrix, no line equations), and
 *   2. a second, literal transcription of GeoSDoub's methods using line
 *      equations in ax + by = c form.
 * It then sweeps the whole board and a full turn of the line l to check every
 * claim on the applet's page. The page says "any line through C"; that is too
 * broad. Its sum r_a + r_b = h holds when l meets AB outside the triangle;
 * when l cuts the base, one of K and L falls inside AB and the sum changes.
 * The test asserts both behaviours, not just the flattering one.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore(
  "tangent-and-equilateral-triangle/tangent-and-equilateral-triangle-core.js",
  "TangentAndEquilateralTriangleCore",
);

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const len = (p) => Math.hypot(p.x, p.y);
const d = (p, q) => len(sub(p, q));
const unit = (p) => ({ x: p.x / len(p), y: p.y / len(p) });
const plus = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
const cross2 = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/* -------------------------------------------- 1. the opening figure and UI */

{
  const s = C.start();
  equal("the opening triangle is the applet's 500x300 equilateral one",
    [s.A, s.B, s.C].map((p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000]),
    [[198.038, 230], [301.962, 230], [250, 140]]);
  equal("the opening P is (width-20, height/7)", [s.P.x, s.P.y], [480, 42]);
  check("the second embedding's defaults: names and hint on, statement off",
    s.showNames === true && s.showHint === true && s.showStatement === false);
  check("all three sides are the same length", near(d(s.A, s.B), d(s.B, s.C)) && near(d(s.B, s.C), d(s.C, s.A)));
  const f = C.compute(s);
  check("the opening figure is valid", f.valid);
  check("the opening line meets AB outside the triangle", f.inside === false && f.crossing < s.A.x);
  check("the opening sum equals the height", near(f.sum, f.h));
  check("the opening status names both radii and the height", /r_a \+ r_b/.test(C.describe(f)) && /height/.test(C.describe(f)));
  check("a demo has no result", C.result(s) === null);
}

/* --------------------- 2. an independent, unit-vector transcription of the circles */

function analyticBisector(v, p, q) {
  const u = unit(sub(p, v)), w = unit(sub(q, v));
  const sum = plus(u, w);
  if (len(sum) < 1e-10) return null; // the two rays are opposite
  return plus(v, scale(unit(sum), 100));
}
function analyticMeet(a, b, c, e) {
  const r = sub(b, a), t = sub(e, c), den = r.x * t.y - r.y * t.x;
  if (Math.abs(den) < 1e-12) return null;
  const k = ((c.x - a.x) * t.y - (c.y - a.y) * t.x) / den;
  return plus(a, scale(r, k));
}
/** The same incircle without any of the applet's rotation or line-equation code. */
function analyticCircle(V, W, onLine, onSide) {
  const bAtW = analyticBisector(W, V, onLine);
  const bAtV = analyticBisector(V, W, onSide);
  if (!bAtW || !bAtV) return null;
  const I = analyticMeet(V, bAtV, W, bAtW);
  if (!I) return null;
  // The radius is the distance to AB; the other two are checked by the caller.
  return { I, r: Math.abs(I.y - onSide.y) };
}
function lineDistance(p, a, b) {
  const e = sub(b, a);
  return Math.abs(cross2(p, a, b)) / len(e);
}

{
  let tested = 0;
  for (let x = 5; x <= 495; x += 20) {
    for (let y = 5; y <= 295; y += 20) {
      const st = C.move(C.start(), "P", { x, y });
      const f = C.compute(st);
      if (!f.valid) continue;
      const refA = analyticCircle(st.A, st.C, f.pLeft, { x: 0, y: st.A.y });
      const refB = analyticCircle(st.B, st.C, f.pRight, { x: C.WIDTH, y: st.B.y });
      if (!refA || !refB) continue;
      tested++;
      check(`unit-bisector centre A at P=(${x},${y})`, pnear(refA.I, f.CircleA, 1e-6));
      check(`unit-bisector radius A at P=(${x},${y})`, near(refA.r, f.ra, 1e-6), `${refA.r} vs ${f.ra}`);
      check(`unit-bisector centre B at P=(${x},${y})`, pnear(refB.I, f.CircleB, 1e-6));
      check(`unit-bisector radius B at P=(${x},${y})`, near(refB.r, f.rb, 1e-6), `${refB.r} vs ${f.rb}`);
      // A true incircle touches all three of its lines at the same distance.
      check(`circle A is tangent to all three lines at P=(${x},${y})`,
        near(lineDistance(refA.I, st.A, st.C), refA.r) &&
        near(lineDistance(refA.I, st.C, f.pLeft), refA.r) &&
        near(refA.r, lineDistance(refA.I, { x: 0, y: st.A.y }, st.A)));
      check(`circle B is tangent to all three lines at P=(${x},${y})`,
        near(lineDistance(refB.I, st.B, st.C), refB.r) &&
        near(lineDistance(refB.I, st.C, f.pRight), refB.r) &&
        near(refB.r, lineDistance(refB.I, { x: C.WIDTH, y: st.B.y }, st.B)));
    }
  }
  check("the whole board was exercised (at least 300 positions)", tested >= 300, String(tested));
}

/* ------------- 3. a second transcription of the applet's own Java methods */

// GeoSDoub.Intersect writes each line as a*x + b*y + c = 0, so the signs in
// this transcription deliberately differ from the unit-vector one above.
function lineEquation(p, q) {
  return { a: p.y - q.y, b: q.x - p.x, c: p.x * q.y - p.y * q.x };
}
function meetEquations(L, M) {
  const det = L.a * M.b - M.a * L.b;
  if (Math.abs(det) < 1e-12) return null;
  return { x: (L.b * M.c - M.b * L.c) / det, y: (L.c * M.a - M.c * L.a) / det };
}
function javaAngle(p, v, q) {
  const a = sub(v, p), b = sub(q, p);
  const k = (a.x * b.x + a.y * b.y) / (len(a) * len(b));
  return Math.acos(Math.max(-1, Math.min(1, k)));
}
function javaTurn(p, v, half, sign) {
  // Complex multiplication of (v-p) by exp(-i*sign*half), written out afresh.
  const co = Math.cos(half), si = sign * Math.sin(half);
  const x = v.x - p.x, y = v.y - p.y;
  return { x: p.x + co * x - si * y, y: p.y + si * x + co * y };
}
function javaBisector(p, v, q) {
  const o = cross2(p, v, q) > 0 ? 1 : -1;
  const turned = javaTurn(p, v, javaAngle(p, v, q) / 2, o);
  return meetEquations(lineEquation(p, turned), lineEquation(v, q));
}
function javaIncircle(V, W, onLine, onSide) {
  const bV = javaBisector(W, V, onLine), bW = javaBisector(V, W, onSide);
  if (!bV || !bW) return null;
  const I = meetEquations(lineEquation(V, bW), lineEquation(W, bV));
  if (!I) return null;
  const sides = [[V, W], [W, onLine], [onSide, V]];
  const radius = sides.reduce((sum, [p, q]) => sum + lineDistance(I, p, q), 0) / 3;
  return { x: I.x, y: I.y, r: radius };
}

{
  let tested = 0;
  for (let x = 10; x <= 490; x += 15) {
    for (let y = 10; y <= 290; y += 15) {
      const st = C.move(C.start(), "P", { x, y });
      const f = C.compute(st);
      if (!f.valid) continue;
      const a = javaIncircle(st.A, st.C, f.pLeft, { x: 0, y: st.A.y });
      const b = javaIncircle(st.B, st.C, f.pRight, { x: C.WIDTH, y: st.B.y });
      if (!a || !b) continue;
      tested++;
      check(`bytecode transcription matches circle A at P=(${x},${y})`, pnear(a, f.CircleA, 1e-7) && near(a.r, f.ra, 1e-7));
      check(`bytecode transcription matches circle B at P=(${x},${y})`, pnear(b, f.CircleB, 1e-7) && near(b.r, f.rb, 1e-7));
    }
  }
  check("second transcription exercised at least 500 positions", tested >= 500, String(tested));
}

/* --------------------------- 4. every claim on the applet's page */

let outside = 0, inside = 0, failedOutsideSum = 0, failedInsideSum = 0;
function pageClaims(st, tag) {
  const f = C.compute(st);
  if (!f.valid) return;
  check(`${tag}: the side length is the same all round`, near(d(st.A, st.B), d(st.B, st.C), 1e-9) && near(d(st.B, st.C), d(st.C, st.A), 1e-9));
  check(`${tag}: the height is sqrt(3)/2 times the side`, near(f.h, Math.sqrt(3) / 2 * f.s, 1e-9));
  check(`${tag}: r_a = sqrt(3) * x`, near(f.ra, Math.sqrt(3) * f.x, 1e-7), `${f.ra} vs ${f.x}`);
  check(`${tag}: r_b = sqrt(3) * y`, near(f.rb, Math.sqrt(3) * f.y, 1e-7), `${f.rb} vs ${f.y}`);
  check(`${tag}: the two tangents from C to circle A are equal`, near(d(st.C, f.Pa), d(st.C, f.Ta)));
  check(`${tag}: the two tangents from C to circle B are equal`, near(d(st.C, f.Pb), d(st.C, f.Tb)));
  check(`${tag}: AM = AK and BN = BL`, near(d(st.A, f.Ba), f.x) && near(d(st.B, f.Bb), f.y));
  check(`${tag}: the two external tangents KL and ST are equal`, near(d(f.Ba, f.Bb), d(f.Ta, f.Tb), 1e-7),
    `${d(f.Ba, f.Bb)} vs ${d(f.Ta, f.Tb)}`);
  if (f.inside) {
    inside++;
    const xyEqual = near(f.x + f.y, f.s / 2, 1e-7), sumEqual = near(f.sum, f.h, 1e-7);
    if (!sumEqual) failedInsideSum++;
    // What is actually true when l cuts the base: both page equalities fail.
    check(`${tag}: line cuts the base, so x + y is not s/2`, !xyEqual);
    check(`${tag}: line cuts the base, so r_a + r_b is not h`, !sumEqual);
    // One of the two tangency points then sits on the other side of C, so the
    // page's s - x = CM = CS (or its twin) is no longer true either.
    check(`${tag}: line cuts the base, so one s - tangent claim fails`,
      !near(d(st.C, f.Pa), f.s - f.x, 1e-7) || !near(d(st.C, f.Pb), f.s - f.y, 1e-7));
    check(`${tag}: status reports the exception`, /fails/.test(C.describe(f)));
  } else {
    outside++;
    if (!near(f.sum, f.h, 1e-7)) failedOutsideSum++;
    check(`${tag}: x + y = s/2`, near(f.x + f.y, f.s / 2, 1e-7), `${f.x + f.y} vs ${f.s / 2}`);
    check(`${tag}: s - x = CM = CS`, near(d(st.C, f.Pa), f.s - f.x) && near(d(st.C, f.Ta), f.s - f.x));
    check(`${tag}: s - y = CN = CT`, near(d(st.C, f.Pb), f.s - f.y) && near(d(st.C, f.Tb), f.s - f.y));
    check(`${tag}: r_a + r_b = h`, near(f.sum, f.h, 1e-7), `${f.sum} vs ${f.h}`);
    check(`${tag}: ST = 2s - (x+y) and KL = (x+y) + s`,
      near(d(f.Ta, f.Tb), 2 * f.s - (f.x + f.y), 1e-7) &&
      near(d(f.Ba, f.Bb), f.x + f.y + f.s, 1e-7));
    check(`${tag}: r_a + r_b stays constant as l turns`, near(f.sum, C.compute(C.start()).h, 1e-7));
  }
}

for (let deg = -179; deg <= 180; deg += 2) {
  const t = deg * Math.PI / 180;
  const P = { x: C.start().C.x + 120 * Math.cos(t), y: C.start().C.y + 120 * Math.sin(t) };
  pageClaims(C.move(C.start(), "P", P), `turn ${deg}°`);
}
for (let x = 5; x <= 495; x += 25) {
  for (let y = 5; y <= 295; y += 25) {
    if (Math.hypot(x - 250, y - 140) < 2) continue;
    pageClaims(C.move(C.start(), "P", { x, y }), `board (${x},${y})`);
  }
}
check("both kinds of line were exercised", outside > 200 && inside > 50, `${outside} outside, ${inside} inside`);
check("the page's sum claim never failed for a line meeting AB outside", failedOutsideSum === 0, String(failedOutsideSum));
check("the page's 'any line' claim really fails when l cuts the base", failedInsideSum > 0, String(failedInsideSum));

/* ------------------------------ 5. edges, options and moves */

{
  const s = C.start();
  const close = C.compute(C.move(s, "P", { x: s.C.x + 1, y: s.C.y + 1 }));
  check("P within 2px of C invalidates the figure, as Compute()'s early return does", !close.valid && close.CircleA === null);
  check("the status asks for a usable line", /away/.test(C.describe(close)));

  const vertical = C.compute(C.move(s, "P", { x: s.C.x, y: 20 }));
  check("a vertical line still produces two circles (the reflection branch)", vertical.valid && vertical.pLeft.x === s.C.x);
  const horizontal = C.compute(C.move(s, "P", { x: 450, y: s.C.y }));
  check("a line parallel to AB has no crossing on AB", horizontal.crossing === null && horizontal.valid);

  const far = C.move(s, "P", { x: -50, y: 9999 });
  check("a dragged P is clamped inside the canvas", far.P.x === 3 && far.P.y === 298);
  check("moving leaves the old position untouched", s.P.x === 480 && s.P.y === 42);
  check("every checkbox toggles both ways",
    ["showNames", "showHint", "showStatement"].every((key) => {
      const on = C.option(C.option(s, key, true), key, false);
      return C.option(s, key, true)[key] === true && on[key] === false && s[key] !== undefined;
    }));
  check("unknown options and handles are ignored",
    C.option(s, "nope", true) === s && C.move(s, "Q", { x: 1, y: 1 }) === s);
  check("a demo's status has 'done' marking only when the page says so", C.result(s) === null);
}

done("tangent-and-equilateral-triangle");
