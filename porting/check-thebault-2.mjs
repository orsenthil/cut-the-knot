#!/usr/bin/env node
"use strict";

/*
 * Logic test for thebault-2/thebault-2-core.js.
 *
 *   node porting/check-thebault-2.mjs
 *
 * Four jobs:
 *  1. Transcribe Thebault2Canvas.init()/mouseDragged() a second time from the
 *     bytecode (with CTKMoveableDoub.Fix and GeoSDoub.NearestPoint) and compare
 *     start positions and every legal move over a grid of canvas sizes and
 *     pointer targets.
 *  2. Compare the applet's Finished() test with the core's on a dense sweep of
 *     the free slider, including the 0.01-radian boundary.
 *  3. Check the page's claims on a grid of squares: both equilateral triangles
 *     in and out, CE=CF and angle ECF=60, Proof 1's congruences and angle sums,
 *     Proof 2's complex ratio and area identity, and Proof 3's small triangle.
 *  4. Check the rules' edges: the fixed axes, the diagonal glide, the linkage
 *     between E and F, and the two ways to finish.
 *
 * The page has two defects, which this test asserts rather than repeats:
 *  - its Proof 2 prints a = sqrt(3)/2 + i/2 for a 60-degree rotation; that
 *    number rotates by 30 degrees. The correct value is 1/2 + i*sqrt(3)/2.
 *  - its theorem calls the apex on AD "E" and the one on AB "F", while the
 *    applet calls them F and E. The theorem is symmetric in the two apices,
 *    and the page's own complex formulas use the applet's naming.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("thebault-2/thebault-2-core.js", "Thebault2Core");

/* ------------------------------------------------------------- small helpers */

const copy = (p) => ({ x: p.x, y: p.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const near = (a, b, tol = 1e-8) => Number.isFinite(a) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const ptNear = (p, q, tol = 1e-8) =>
  p && q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const angle = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));
};
const degrees = (r) => r * 180 / Math.PI;

/* ------------------------- the applet's own methods, transcribed literally */

// Thebault2Canvas.init(): (int)((int)Math.min(W/2,H/2)*4/5), then the five
// points. A0 is the second endpoint of DiagLine, fixed at construction time.
function jStart(W, H) {
  const s = Math.trunc(Math.trunc(Math.min(W / 2, H / 2)) * 4 / 5);
  const Cc = { x: s / 4, y: H - s / 4 };
  const B = { x: Cc.x, y: Cc.y - s };
  const D = { x: Cc.x + s, y: Cc.y };
  const A0 = { x: D.x, y: B.y };
  return {
    W, H, C: copy(Cc), B, D, A0, A: copy(A0),
    E: { x: B.x + s / 2, y: B.y - s / 2 },
    F: { x: A0.x + s / 2, y: A0.y + s / 2 },
  };
}

// GeoSDoub.NearestPoint(p, line(C,A0)): the projection onto the diagonal.
function jNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

// mouseDragged after Mover.UpdateLocation: Fix(1) holds E.x, Fix(2) holds
// F.y, RestrictToLine projects A, then the three field updates of the canvas.
function jMove(s, name, x, y) {
  const n = {
    W: s.W, H: s.H, C: copy(s.C), B: copy(s.B), D: copy(s.D), A0: copy(s.A0),
    A: copy(s.A), E: copy(s.E), F: copy(s.F),
  };
  if (name === "A") {
    n.A = jNearest({ x, y }, s.C, s.A0);
    n.B.y = n.A.y;
    n.D.x = n.A.x;
    n.E.x = (n.B.x + n.A.x) / 2;
    n.F.y = (n.D.y + n.A.y) / 2;
  } else if (name === "E") {
    n.E.y = y; // X_FIXED
    n.F.x = s.A.x - n.E.y + s.A.y;
  } else if (name === "F") {
    n.F.x = x; // Y_FIXED
    n.E.y = s.A.y - n.F.x + s.A.x;
  }
  return n;
}

// GeoSDoub.ComputeAngle(C,E,F) and Thebault2Canvas.Finished().
function jFinished(s) {
  const angleC = angle(s.C, s.E, s.F);
  return Math.abs(angleC - 1.0471975511965976) < 0.01;
}

function sameFigure(core, java) {
  return ptNear(core.C, java.C) && ptNear(core.A, java.A) &&
    ptNear(core.E, java.E) && ptNear(core.F, java.F) &&
    ptNear(C.compute(core).B, java.B) && ptNear(C.compute(core).D, java.D);
}

const inBoard = (p, W, H) => p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;

/* ------------------------------------- 1. start and every reachable move */

const WIDTHS = [200, 320, 400, 560, 800, 940];
const HEIGHTS = [200, 300, 480, 640];

for (const W of WIDTHS) {
  for (const H of HEIGHTS) {
    const java = jStart(W, H);
    const core = C.start({ width: W, height: H });
    check(`start ${W}x${H} matches init()`, sameFigure(core, java));

    for (const name of C.POINTS) {
      const xs = [0, java.C.x, java.E.x, java.A.x, java.F.x, W / 2, W];
      const ys = [0, java.E.y, java.A.y, java.F.y, java.C.y, H / 2, H];
      for (const x of xs) {
        for (const y of ys) {
          const expected = jMove(java, name, x, y);
          const fixed = name === "A" ? expected.A : name === "E" ? { x: java.E.x, y } : { x, y: java.F.y };
          if (!inBoard(fixed, W, H)) continue; // the page keeps handles on the board
          const actual = C.move(core, name, fixed);
          check(`${W}x${H} drag ${name} to ${x},${y}`, sameFigure(actual, expected));
          // The two linked coordinates are exactly the applet's equations.
          if (name === "E") {
            check("E drag sets F.x", near(actual.F.x, actual.A.x - actual.E.y + actual.A.y));
          }
          if (name === "F") {
            check("F drag sets E.y", near(actual.E.y, actual.A.y - actual.F.x + actual.A.x));
          }
          if (name === "A") {
            check("A stays on diagonal CA", near(actual.A.x - actual.C.x, actual.C.y - actual.A.y));
          }
        }
      }
    }
  }
}

/* ------------------------------- 2. the 0.01-radian eye-opening tolerance */

{
  let opened = 0, closed = 0;
  for (const W of [240, 400, 640]) {
    const H = W === 640 ? 480 : 300;
    const s = jStart(W, H);
    for (let i = 0; i <= 400; i++) {
      // h = A.y - E.y: -0.5s (inside) through 1.5s (far outside).
      const h = s.A.x - s.C.x === 0 ? 1 : s.A.x - s.C.x;
      const offset = h * (-0.5 + i * 0.005);
      const p = {
        ...s,
        E: { x: s.E.x, y: s.A.y - offset },
        F: { x: s.A.x + offset, y: s.F.y },
      };
      const expected = jFinished(p);
      check(`eye test ${W}x${H} offset ${offset.toFixed(2)}`, C.finished(p) === expected);
      check(`finished() agrees with compute() ${i}`, C.finished(p) === C.compute(p).finished);
      if (expected) opened++; else closed++;
    }
  }
  check("the sweep opens the eyes", opened > 0);
  check("the sweep leaves the eyes shut", closed > 0);
}

/* -------------------------------------- 3. the two ways the eyes can open */

for (const W of [240, 400, 560, 800]) {
  const H = W === 800 ? 640 : 300;
  const s = C.start({ width: W, height: H });
  const side = s.A.x - s.C.x;
  const h = side * Math.sqrt(3) / 2;
  check(`start is not finished ${W}`, !C.finished(s));

  const outside = { ...s, E: { ...s.E, y: s.A.y - h }, F: { ...s.F, x: s.A.x + h } };
  const inside = { ...s, E: { ...s.E, y: s.A.y + h }, F: { ...s.F, x: s.A.x - h } };
  for (const [where, p] of [["outside", outside], ["inside", inside]]) {
    const f = C.compute(p);
    check(`${where} ${W}: angle at C is 60`, near(degrees(f.angle), 60, 1e-9));
    check(`${where} ${W}: three sides equal`, f.equilateral);
    check(`${where} ${W}: eyes open`, C.finished(p));
    check(`${where} ${W}: DE = BF`, near(dist(f.D, f.E), dist(f.B, f.F)));

    // A slide of a tenth of the side closes the eyes again. E and F must
    // move together: the applet's slider links their two free coordinates.
    const d = 0.1 * side;
    const nudged = {
      ...p,
      E: { ...p.E, y: p.E.y + d },
      F: { ...p.F, x: p.F.x - d },
    };
    check(`${where} ${W}: a nudge closes the eyes`, !C.finished(nudged));
  }
}

/* ------------------------------------------ 4. the page's geometric claims */

// Plane vectors in mathematical coordinates: C at the origin, u = B = i*r,
// v = D = r. "outward" means both apexes outside the square.
const rot = (p, a) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const pi3 = Math.PI / 3;

// The page's names: E on AD, F on AB. The applet swaps these two names.
function figure(r, outward) {
  const u = { x: 0, y: r }, v = { x: r, y: 0 };
  const Cc = { x: 0, y: 0 }, B = { x: 0, y: r }, D = { x: r, y: 0 }, A = { x: r, y: r };
  const a = rot({ x: 1, y: 0 }, pi3);
  const aInv = rot({ x: 1, y: 0 }, -pi3);
  const E = add(v, rot(u, outward ? -pi3 : pi3)); // v + u/a or v + a*u
  const F = add(u, rot(v, outward ? pi3 : -pi3)); // u + a*v or u + v/a
  return { u, v, a, aInv, Cc, B, D, A, E, F };
}

for (const r of [1, 2, 5, 12, 31, 100, 347]) {
  for (const outward of [true, false]) {
    const f = figure(r, outward);
    const { A, B, D, E, F } = f;
    const Cc = f.Cc;
    const label = `r=${r} ${outward ? "out" : "in"}`;

    // The theorem: CEF is equilateral, whichever way the apexes point.
    check(`${label}: CE = CF`, near(dist(Cc, E), dist(Cc, F)));
    check(`${label}: CE = EF`, near(dist(Cc, E), dist(E, F)));
    check(`${label}: angle ECF = 60`, near(degrees(angle(Cc, E, F)), 60));

    // Proof 1: CDE and CBF are congruent; the angle sums differ in and out.
    check(`${label}: CD = CB`, near(dist(Cc, D), dist(Cc, B)));
    check(`${label}: DE = BF`, near(dist(D, E), dist(B, F)));
    check(`${label}: CDE = CBF`, near(degrees(angle(D, Cc, E)), degrees(angle(B, Cc, F))));
    check(`${label}: DCE + BCF`, near(degrees(angle(Cc, D, E)) + degrees(angle(Cc, B, F)), outward ? 30 : 150));
    check(`${label}: DCE + DEC`, near(degrees(angle(Cc, D, E)) + degrees(angle(E, D, Cc)), outward ? 30 : 150));
    check(`${label}: angle at D`, near(degrees(angle(D, Cc, E)), outward ? 150 : 30));

    // Proof 3: KLM is equilateral and its sides are parallel to CEF's.
    const K = { x: r / 2, y: r / 2 }, L = mid(A, E), M = mid(A, F);
    check(`${label}: KL = KM`, near(dist(K, L), dist(K, M)));
    check(`${label}: KL = LM`, near(dist(K, L), dist(L, M)));
    check(`${label}: KL parallel CE`, near(cross(sub(L, K), sub(E, Cc)), 0, 1e-7));
    check(`${label}: KM parallel CF`, near(cross(sub(M, K), sub(F, Cc)), 0, 1e-7));
    check(`${label}: LM parallel EF`, near(cross(sub(M, L), sub(F, E)), 0, 1e-7));
  }
}

{
  // Proof 2, with the applet's naming: E = u + a*v, F = (u + a*v)/a = v + u/a.
  const r = 7;
  const f = figure(r, true);
  const E = add(f.u, rot(f.v, pi3)); // u + a*v
  const F = add(f.v, rot(f.u, -pi3)); // v + u/a
  const ratio = { x: E.x * F.x + E.y * F.y, y: E.y * F.x - E.x * F.y };
  const den = F.x * F.x + F.y * F.y;
  check("Proof 2: E/F has unit modulus", near(Math.hypot(ratio.x, ratio.y) / den, 1));
  check("Proof 2: E/F is the 60-degree rotation", near(ratio.x / den, 0.5) && near(ratio.y / den, Math.sqrt(3) / 2));
  check("Proof 2: (u+a*v)/a equals v+u/a", ptNear(
    { x: (E.x * f.aInv.x - E.y * f.aInv.y), y: (E.x * f.aInv.y + E.y * f.aInv.x) },
    F,
  ));
  check("Proof 2: |u| = |v| = r", near(len(f.u), r) && near(len(f.v), r));

  // The printed value sqrt(3)/2 + i/2 is a 30-degree turn, not 60.
  const printed = { x: Math.sqrt(3) / 2, y: 1 / 2 };
  check("page's printed a rotates 30 degrees", near(degrees(Math.atan2(printed.y, printed.x)), 30));
  check("page's printed a is not the rotation used", !near(printed.x, f.a.x) || !near(printed.y, f.a.y));

  // Area identity: |u+a*v|^2 + |u+v/a|^2 = 2(|u|^2+|v|^2) for a square.
  const outward2 = len(add(f.u, rot(f.v, pi3))) ** 2;
  const inward2 = len(add(f.u, rot(f.v, -pi3))) ** 2;
  check("Proof 2: sum of squared sides", near(outward2 + inward2, 2 * (len(f.u) ** 2 + len(f.v) ** 2)));
  check("Proof 2: two CEF areas = twice the two triangle areas",
    near(Math.sqrt(3) / 4 * (outward2 + inward2), 2 * (Math.sqrt(3) / 4 * r * r + Math.sqrt(3) / 4 * r * r)));
}

/* ----------------------------- 5. move sequences and the reset position */

{
  let s = C.start({ width: 400, height: 300 });
  let java = jStart(400, 300);
  for (let i = 0; i < 120; i++) {
    const name = C.POINTS[i % 3];
    const q = name === "A"
      ? { x: s.C.x + (i * 37) % 240, y: s.C.y - (i * 37) % 240 }
      : name === "E"
        ? { x: s.E.x, y: (i * 29) % 300 }
        : { x: (i * 31) % 400, y: s.F.y };
    s = C.move(s, name, q);
    java = jMove(java, name, q.x, q.y);
    if (name !== "A" || inBoard(java.A, java.W, java.H)) {
      check(`sequence ${i}: matches the applet's own move`, sameFigure(s, java));
    }
    const f = C.compute(s);
    check(`sequence ${i}: square corner`, ptNear(f.B, { x: f.C.x, y: f.A.y }) &&
      ptNear(f.D, { x: f.A.x, y: f.C.y }));
    check(`sequence ${i}: the fixed coordinates stay fixed`,
      name === "A" || name === "E" ? near(f.E.x, (f.C.x + f.A.x) / 2) : near(f.F.y, (f.C.y + f.A.y) / 2));
  }
  const fresh = C.start({ width: 400, height: 300 });
  check("reset returns to init", sameFigure(fresh, jStart(400, 300)));
  check("an illustration has no result", C.result(fresh) === null);
  check("the page's tolerance is the applet's", C.TOLERANCE === 0.01);
}

done("thebault-2");
