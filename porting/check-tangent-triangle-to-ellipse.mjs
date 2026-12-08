#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-triangle-to-ellipse/tangent-triangle-to-ellipse-core.js.
 *
 *   node porting/check-tangent-triangle-to-ellipse.mjs
 *
 * Checks the opening figure, the two controls and the four corner handles,
 * then a systematic grid of ellipse sizes and pairs of points (over 1500
 * configurations): the core's tangents, intersection S, midpoint M and line
 * SM are compared with a SECOND, literal transcription of the applet's own
 * CTKEllipse.TangentAt / GeoSDoub.Intersect / Compute bytecode.
 *
 * The page's claims are asserted independently: S exists, SM goes through O,
 * a second pair's SM meets the first at O, the same holds for circles,
 * hyperbolas and (as parallel lines to the axis) parabolas, and the midpoints
 * of parallel chords are collinear with O. The page's aside that projective
 * maps preserve midpoints is corrected: only affine maps do; a counterexample
 * is checked here and stated on the page.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tangent-triangle-to-ellipse/tangent-triangle-to-ellipse-core.js", "TangentTriangleToEllipseCore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const crossv = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (a, b) => a.x * b.y - a.y * b.x;

/* ------------------------------------------------- 1. the opening figure */

{
  const s = C.start();
  equal("the four rectangle corners are the applet's init() layout",
    s.V.map((p) => [p.x, p.y]), [[120, 210], [280, 210], [280, 90], [120, 90]]);
  equal("the checkbox starts unchecked, as the applet's Checkbox does", s.showNames, false);
  check("A is at EllipseAt(-3pi/4)", pnear(s.A, { x: 143.4314575050762, y: 107.57359312880715 }, 1e-12));
  check("B is at EllipseAt(-1.4279966607226333)", pnear(s.B, { x: 211.3851870618628, y: 90.61071348714404 }, 1e-12));
  const ell = C.ellipse(s.V);
  check("opening ellipse centre is (200,150)", ell.center.x === 200 && ell.center.y === 150);
  check("opening half-axes are 80 and 60", ell.a === 80 && ell.b === 60);
  const f = C.compute(s);
  check("the opening tangents meet at a finite S", finite(f.S));
  check("the opening M is the midpoint of AB", pnear(f.M, { x: (s.A.x + s.B.x) / 2, y: (s.A.y + s.B.y) / 2 }));
  check("the opening SM passes through O", C.lineError(f) < 1e-6);
  check("the opening status describes the construction", /tangents meet at S/.test(C.describe(s)) && /centre O/.test(C.describe(s)));
}

/* ------------------- 2. a literal second transcription of the applet code */

// GeoSDoub.Intersect(DoubPoint p, q, r, s), transcribed from the bytecode.
function javaIntersect(p, q, r, s) {
  const A = p.y - q.y, B = q.x - p.x, Cc = p.x * q.y - p.y * q.x;
  const D = r.y - s.y, E = s.x - r.x, F = r.x * s.y - r.y * s.x;
  const den = A * E - D * B;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (B * F - E * Cc) / den, y: (Cc * D - F * A) / den };
}

// CTKEllipse.TangentAt(P): scale onto a circle of radius 1000, use
// DoubCircle.Tangent (a quarter turn about the circle's centre), map back.
function javaTangentEnd(P, ell) {
  const R = 1000;
  const q = { x: R * (P.x - ell.center.x) / ell.a, y: R * (P.y - ell.center.y) / ell.b };
  const circleEnd = { x: q.x - q.y, y: q.y + q.x };
  return { x: ell.center.x + circleEnd.x * ell.a / R, y: ell.center.y + circleEnd.y * ell.b / R };
}

function javaCompute(ell, t1, t2) {
  const A = { x: ell.center.x + ell.a * Math.cos(t1), y: ell.center.y + ell.b * Math.sin(t1) };
  const B = { x: ell.center.x + ell.a * Math.cos(t2), y: ell.center.y + ell.b * Math.sin(t2) };
  const S = javaIntersect(A, javaTangentEnd(A, ell), B, javaTangentEnd(B, ell));
  const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  return { A, B, S, M };
}

function box(a, b) {
  return [
    { x: C.CX - a, y: C.CY + b }, { x: C.CX + a, y: C.CY + b },
    { x: C.CX + a, y: C.CY - b }, { x: C.CX - a, y: C.CY - b },
  ];
}

{
  let cases = 0, comparable = 0, pairCases = 0;
  const bad = {};
  const flag = (key, ok, info) => { if (!ok) bad[key] = (bad[key] || 0) + 1; bad[key + "_at"] = String(info); };
  let maxS = 0;
  for (const a of [25, 50, 80, 120]) {
    for (const b of [30, 60, 100]) {
      const V = box(a, b), ell = C.ellipse(V);
      for (let i = 0; i < 24; i++) {
        const t1 = -Math.PI + (i * Math.PI) / 12;
        for (let k = 1; k < 12; k++) {
          const t2 = t1 + (k * Math.PI) / 12;
          cases++;
          const core = C.pair(ell, t1, t2);
          const java = javaCompute(ell, t1, t2);
          const scale = 1 + Math.hypot(java.S.x, java.S.y) + a + b;
          flag("S finite status agrees with the applet", finite(core.S) === finite(java.S), `${a},${b},${t1},${t2}`);
          if (finite(java.S) && finite(core.S)) {
            comparable++;
            maxS = Math.max(maxS, Math.hypot(java.S.x, java.S.y));
            flag("S matches the applet's circle-tangent construction", pnear(core.S, java.S, 1e-8), `${a},${b},${t1},${t2}`);
            flag("M matches the applet's midpoint", pnear(core.M, java.M, 1e-12), `${a},${b},${t1},${t2}`);
            // The two tangent directions are parallel: the core uses the
            // ellipse gradient, the applet uses the mapped circle tangent.
            flag("core tangent direction is parallel to the applet's",
              Math.abs(cross(sub(C.tangentEnd(core.A, ell), core.A), sub(javaTangentEnd(java.A, ell), java.A))) < 1e-6 * scale,
              `${a},${b},${t1},${t2}`);
            const f = { S: core.S, M: core.M, center: ell.center };
            flag("SM passes through O", C.lineError(f) < 1e-7, `${a},${b},${t1},${t2}`);
            // Repeat the page's construction for a second, different pair.
            const second = C.pair(ell, 0.37, -1.13);
            const O = C.centerFromPairs(core, second);
            // When the two SM lines are nearly parallel GeoSDoub.Intersect
            // returns NaN, just as it does for the applet; those cases cannot
            // locate O by intersection and are not counted as a failure.
            if (finite(O)) {
              pairCases++;
              flag("two SM lines meet at the centre", Math.hypot(O.x - ell.center.x, O.y - ell.center.y) < 1e-5,
                `${a},${b},${t1},${t2}`);
            }
          }
        }
      }
    }
  }
  check("systematic cases: at least 1500", cases >= 1500, String(cases));
  check("at least 1000 cases had a comparable finite S", comparable >= 1000, String(comparable));
  check("at least 1000 cases located O from two SM lines", pairCases >= 1000, String(pairCases));
  check("the grid included far-away intersections", maxS > 1000, String(maxS));
  for (const key of Object.keys(bad)) {
    if (!key.endsWith("_at")) check(`${key} (${bad[key]} failures, last ${bad[key + "_at"]})`, false);
  }
  check("the core agrees with the applet's own method on every comparable case",
    !Object.keys(bad).some((k) => !k.endsWith("_at")));
}

/* ---------------------------------------- 3. the page's other claims */

{
  // A circle is the ellipse with equal axes: the construction still holds.
  const ell = { center: { x: 40, y: -25 }, a: 70, b: 70 };
  let ok = 0;
  for (let i = 0; i < 64; i++) {
    const t1 = (i * 2 * Math.PI) / 64, t2 = t1 + 0.9;
    const p = C.pair(ell, t1, t2);
    if (!finite(p.S)) continue;
    if (C.lineError({ S: p.S, M: p.M, center: ell.center }) < 1e-8) ok++;
  }
  check("circle: SM goes through the centre for 64 pairs of points", ok >= 63, String(ok));

  // Hyperbola x = h + a cosh t, y = k + b sinh t; tangents have direction
  // (a sinh t, b cosh t). The centre is (h,k) and SM must contain it.
  const H = { x: 10, y: 20 }, ha = 50, hb = 30;
  const hypPoint = (t) => ({ x: H.x + ha * Math.cosh(t), y: H.y + hb * Math.sinh(t) });
  const hypTangentEnd = (t) => {
    const p = hypPoint(t);
    return { x: p.x + 100 * ha * Math.sinh(t), y: p.y + 100 * hb * Math.cosh(t) };
  };
  ok = 0;
  for (let i = 0; i < 40; i++) {
    const t1 = -1.5 + i * 0.075, t2 = 1.4 - i * 0.06;
    const A = hypPoint(t1), B = hypPoint(t2);
    const S = javaIntersect(A, hypTangentEnd(t1), B, hypTangentEnd(t2));
    if (!finite(S)) continue;
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    if (Math.abs(crossv(H, S, M)) / Math.hypot(M.x - S.x, M.y - S.y) < 1e-6) ok++;
  }
  check("hyperbola: SM goes through the centre (page claim)", ok >= 38, String(ok));

  // Parabola y^2 = 4ax: (a t^2, 2at), tangent (2at, 2a). Its centre is at
  // infinity in the x direction, so SM must be parallel to the x-axis.
  ok = 0;
  for (let i = 0; i < 30; i++) {
    const a = 10 + i * 2, t1 = -2 + i * 0.1, t2 = 1.6 - i * 0.07;
    const P1 = { x: a * t1 * t1, y: 2 * a * t1 }, P2 = { x: a * t2 * t2, y: 2 * a * t2 };
    const T1 = { x: P1.x + 2 * a * t1, y: P1.y + 2 * a };
    const T2 = { x: P2.x + 2 * a * t2, y: P2.y + 2 * a };
    const S = javaIntersect(P1, T1, P2, T2);
    const M = { x: (P1.x + P2.x) / 2, y: (P1.y + P2.y) / 2 };
    if (finite(S) && Math.abs(S.y - M.y) < 1e-7) ok++;
  }
  check("parabola: SM is parallel to the axis, the centre at infinity (page claim)", ok === 30, String(ok));

  // Alternative construction in the page: midpoints of parallel chords lie
  // on one line through the centre. Chords with the same (u+v)/2 are parallel.
  const E = { center: { x: 200, y: 150 }, a: 80, b: 60 };
  const midpointAt = (u, d) => ({
    x: E.center.x + E.a * Math.cos(u) * Math.cos(d),
    y: E.center.y + E.b * Math.sin(u) * Math.cos(d),
  });
  ok = 0;
  for (let i = 0; i < 40; i++) {
    const u = i * 0.07, m1 = midpointAt(u, 0.2), m2 = midpointAt(u, 1.0);
    const chord1 = { p: { x: E.center.x + E.a * Math.cos(u - 0.2), y: E.center.y + E.b * Math.sin(u - 0.2) },
                     q: { x: E.center.x + E.a * Math.cos(u + 0.2), y: E.center.y + E.b * Math.sin(u + 0.2) } };
    const chord2 = { p: { x: E.center.x + E.a * Math.cos(u - 1.0), y: E.center.y + E.b * Math.sin(u - 1.0) },
                     q: { x: E.center.x + E.a * Math.cos(u + 1.0), y: E.center.y + E.b * Math.sin(u + 1.0) } };
    if (Math.abs(cross(sub(chord1.q, chord1.p), sub(chord2.q, chord2.p))) < 1e-8 &&
        Math.abs(crossv(E.center, m1, m2)) < 1e-6) ok++;
  }
  check("parallel chords: their midpoints and O are collinear (page claim)", ok === 40, String(ok));

  // "An ellipse is a projection of a circle": under an affine map, images of
  // a circle's tangents and midpoint still give the image centre.
  const T = (p) => ({ x: 2 * p.x + p.y + 5, y: -p.x + 3 * p.y - 2 });
  const circle = { center: { x: 3, y: -4 }, a: 60, b: 60 };
  const p1 = { x: circle.center.x + 60 * Math.cos(0.4), y: circle.center.y + 60 * Math.sin(0.4) };
  const p2 = { x: circle.center.x + 60 * Math.cos(1.9), y: circle.center.y + 60 * Math.sin(1.9) };
  const e1 = { x: p1.x - (p1.y - circle.center.y), y: p1.y + (p1.x - circle.center.x) };
  const e2 = { x: p2.x - (p2.y - circle.center.y), y: p2.y + (p2.x - circle.center.x) };
  const imgS = javaIntersect(T(p1), T(e1), T(p2), T(e2));
  const imgM = { x: (T(p1).x + T(p2).x) / 2, y: (T(p1).y + T(p2).y) / 2 };
  check("affine image of a circle: tangents meet at the image of S", pnear(imgS, T(javaIntersect(p1, e1, p2, e2)), 1e-8));
  check("affine image of a circle: SM contains the image of O", Math.abs(crossv(T(circle.center), imgS, imgM)) < 1e-7);

  // The page says "projective transformations ... preserve midpoints". They do
  // not in general: a fractional map moves the midpoint of (-1,0),(1,0).
  const P = (x) => x / (1 + 0.01 * x);
  check("correction: a general projective map does NOT preserve midpoints",
    Math.abs((P(-1) + P(1)) / 2 - P(0)) > 0.01);
}

/* --------------------------------------------- 4. controls and degenerate cases */

{
  const s = C.start();
  const on = C.option(s, "showNames", true);
  check("the Show names checkbox turns on", on.showNames === true && s.showNames === false);
  check("an unknown option or point is ignored", C.option(s, "bogus", true) === s && C.movePoint(s, "Z", { x: 1, y: 1 }) === s);
  const moved = C.movePoint(s, "A", { x: 170, y: 140 });
  const e = C.ellipse(moved.V);
  check("a dragged A stays on the ellipse",
    near(((moved.A.x - e.center.x) / e.a) ** 2 + ((moved.A.y - e.center.y) / e.b) ** 2, 1, 1e-10));
  check("moving A does not change the position it was given", pnear(s.A, C.start().A));

  const r = C.moveCorner(s, "V1", { x: 340, y: 220 });
  equal("a dragged corner mirrors the other three about O", r.V.map((p) => [p.x, p.y]),
    [[60, 220], [340, 220], [340, 80], [60, 80]]);
  check("the resized ellipse keeps its centre", C.ellipse(r.V).center.x === 200 && C.ellipse(r.V).center.y === 150);
  check("the resized half-axes follow the new box", C.ellipse(r.V).a === 140 && C.ellipse(r.V).b === 70);
  const re = C.ellipse(r.V);
  check("A and B were projected back onto the resized ellipse",
    [r.A, r.B].every((p) => near(((p.x - re.center.x) / re.a) ** 2 + ((p.y - re.center.y) / re.b) ** 2, 1, 1e-10)));
  check("a corner within 10px of the centre is refused", C.moveCorner(s, "V0", { x: 205, y: 155 }) === s);
  check("a corner more than 10px away is accepted", C.moveCorner(s, "V0", { x: 215, y: 150 }) !== s);
  check("an unknown corner is ignored", C.moveCorner(s, "V9", { x: 300, y: 200 }) === s);

  const parallel = C.pair(C.ellipse(s.V), 0.3, 0.3 + Math.PI);
  check("opposite points: tangents are parallel, so S is missing", !finite(parallel.S));
  const badState = { V: [{ x: 200, y: 210 }, { x: 200, y: 210 }, { x: 200, y: 90 }, { x: 200, y: 90 }], A: s.A, B: s.B, showNames: false };
  check("a collapsed rectangle has no ellipse", /collapsed/.test(C.describe(badState)));
  const diam = { V: s.V, A: { x: 120, y: 150 }, B: { x: 280, y: 150 }, showNames: false };
  check("a parallel-tangent status explains the missing S", /parallel/.test(C.describe(diam)));

  // Random ellipses and point pairs, with a different generator from the grid.
  const rand = rng(7412);
  let tested = 0;
  const failures = [];
  for (let i = 0; i < 900; i++) {
    const a = 20 + rand() * 130, b = 20 + rand() * 130;
    const ell = C.ellipse(box(a, b));
    const t1 = rand() * 2 * Math.PI, t2 = t1 + 0.3 + rand() * 2.5;
    const p = C.pair(ell, t1, t2), j = javaCompute(ell, t1, t2);
    if (!finite(p.S) || !finite(j.S)) continue;
    tested++;
    if (!pnear(p.S, j.S, 1e-7)) failures.push(i);
    if (C.lineError({ S: p.S, M: p.M, center: ell.center }) > 1e-6) failures.push(i);
  }
  check("random ellipses tested: at least 700", tested >= 700, String(tested));
  check("random cases all agree with the applet and keep SM through O", failures.length === 0,
    failures.slice(0, 4).join(","));
}

done("tangent-triangle-to-ellipse");
