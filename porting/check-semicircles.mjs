#!/usr/bin/env node
"use strict";

/*
 * Logic test for semicircles/semicircles-core.js.
 *
 *   node porting/check-semicircles.mjs
 *
 * 1. A second transcription of the applet (SemicirclesCanvas.init, Compute,
 *    Cross, ShowNames, the Semicircle arcs, the mouse methods, and the shared
 *    DoubLine, CTKMoveableDoub and GeoSDoub.IntersectX), in the applet's own
 *    pixel coordinates, against the core's closed form.
 * 2. Every claim on the cut-the-knot page, including the two that are wrong.
 * 3. The theorem itself, without assuming the 45-degree construction.
 * 4. The state moves and the degenerate positions.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("semicircles/semicircles-core.js", "SemicirclesCore");

const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (u, v) => u.x * v.x + u.y * v.y;
/** The angle PVQ in degrees. */
const angle = (p, v, q) => {
  const u = sub(p, v), w = sub(q, v);
  return (Math.atan2(Math.abs(u.x * w.y - u.y * w.x), dot(u, w)) * 180) / Math.PI;
};

/* ---------------------------------------------------------- 1. the applet */

function applet(width, height) {
  // SemicirclesCanvas.init
  const side = Math.round(Math.min(width - 40, height - 40));
  const rect = { x: 20, y: 20, width: side, height: side };
  const m1 = { x: rect.x, y: rect.y + Math.trunc(rect.height / 2) };
  const m2 = { x: rect.x + rect.width, y: rect.y + Math.trunc(rect.height / 2) };
  const circle = { x: (m1.x + m2.x) / 2, y: (m1.y + m2.y) / 2, r: (m2.x - m1.x) / 2 };
  // DoubLine.CreateMidPoint(0.3)
  const point = { x: m1.x * 0.3 + m2.x * (1 - 0.3), y: m1.y * 0.3 + m2.y * (1 - 0.3) };
  const defect = { x: 0, y: 0 };

  // DoubLine.UpdateMidPoint, restricted to the segment
  function updateMidPoint() {
    const ux = m1.x - m2.x, uy = m1.y - m2.y;
    const len = ux * ux + uy * uy;
    const s = ux * (m2.x - point.x) + uy * (m2.y - point.y);
    let t = -s / len;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    point.x = m1.x * t + m2.x * (1 - t);
    point.y = m1.y * t + m2.y * (1 - t);
  }
  // CTKMoveableDoub.IsHit stores the defect whether or not the dot was hit;
  // UpdateLocation of a free point adds it to the mouse.
  const press = (x, y) => { defect.x = point.x - x; defect.y = point.y - y; };
  const drag = (x, y) => { point.x = defect.x + x; point.y = defect.y + y; updateMidPoint(); };
  const eligible = (x, y) => x > rect.x + 2 && y > rect.y && x < rect.width && y < rect.height - 2;
  const release = (x, y) => { if (eligible(x, y)) drag(x, y); };

  // GeoSDoub.IntersectX
  function intersectX(p1, p2) {
    const k = (p1.x - p2.x) / (p1.y - p2.y);
    const c = p2.x - k * p2.y;
    const a = k * k + 1;
    const b = k * (c - circle.x) - circle.y;
    const cc = circle.y * circle.y + (c - circle.x) * (c - circle.x) - circle.r * circle.r;
    const disc = b * b - a * cc;
    if (disc < 0) return null;
    const y1 = (-b + Math.sqrt(disc)) / a;
    const y2 = (-b - Math.sqrt(disc)) / a;
    return [{ x: k * y1 + c, y: y1 }, { x: k * y2 + c, y: y2 }];
  }
  function cross(th) {
    return intersectX(point, { x: point.x + 200 * Math.cos(th), y: point.y + 200 * Math.sin(th) });
  }
  // SemicirclesCanvas.Compute: fields A, B, C, D and the two arcs
  function compute() {
    const l1 = cross(-0.7853981633974483), l2 = cross(0.7853981633974483);
    const fA = l1[0].x < l1[1].x ? l1[0] : l1[1];
    const fB = l1[0].x > l1[1].x ? l1[0] : l1[1];
    const fC = l2[0].x < l2[1].x ? l2[0] : l2[1];
    const fD = l2[0].x > l2[1].x ? l2[0] : l2[1];
    const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    const M = mid(fA, fC), N = mid(fB, fD);
    return {
      P: { ...point }, O: { x: circle.x, y: circle.y },
      // ShowNames writes "A" at field A, "D" at field B, "B" at field C, "C" at field D
      A: fA, D: fB, B: fC, C: fD, M, N,
      left: { c: M, r: dist(fA, fC) / 2, startAngle: -90 },
      right: { c: N, r: dist(fB, fD) / 2, startAngle: 90 },
      secants: [[fA, fB], [fC, fD]],
      triangles: [[fA, M], [fC, M], [fB, N], [fD, N]],
    };
  }
  return { side, circle, point, press, drag, release, compute };
}

const SIZES = [[400, 250], [400, 400], [289, 297], [471, 468], [301, 600]];
const norm = (q, O, r) => ({ x: (q.x - O.x) / r, y: (q.y - O.y) / r });
const coreNorm = (q) => norm(q, C.CENTER, C.RADIUS);
const samePoint = (u, v) => near(u.x, v.x, 1e-6) && near(u.y, v.y, 1e-6);

{
  let startSame = true;
  for (const [w, h] of SIZES) {
    const ap = applet(w, h);
    startSame &&= near((ap.point.x - ap.circle.x) / ap.circle.r, C.start().p, 1e-9);
  }
  check("P starts where CreateMidPoint(0.3) puts it: 0.4 R right of O", startSame && C.start().p === 0.4);

  let points = true, radii = true, hint = true, arcs = true, count = 0;
  for (const [w, h] of SIZES) {
    const ap = applet(w, h);
    const x0 = ap.point.x;
    for (let i = -1000; i <= 1000; i++) {
      const p = i / 1000;
      ap.press(x0, 0);
      ap.point.x = ap.circle.x + p * ap.circle.r;
      const ref = ap.compute();
      const g = C.geometry(C.start({ p }));
      const r = ap.circle.r;
      for (const k of ["P", "A", "B", "C", "D", "M", "N"]) {
        points &&= samePoint(coreNorm(g[k]), norm(ref[k], ref.O, r));
      }
      radii &&= near(g.a / g.R, ref.left.r / r) && near(g.b / g.R, ref.right.r / r);
      g.secants.forEach((s, j) => s.forEach((q, e) => {
        hint &&= samePoint(coreNorm(q), norm(ref.secants[j][e], ref.O, r));
      }));
      g.triangles.forEach((t, j) => {
        hint &&= samePoint(coreNorm(t[0]), norm(ref.triangles[j][0], ref.O, r)) &&
          samePoint(coreNorm(t[1]), norm(ref.triangles[j][1], ref.O, r)) && t[2] === g.O;
      });
      // fillArc(start, 180) from -90 covers the right of the chord, from 90 the left:
      // each half-disc bulges towards P and its tip is P itself.
      const tip = (arc) => ({ x: arc.c.x + arc.r * Math.cos(((arc.startAngle + 90) * Math.PI) / 180), y: arc.c.y });
      arcs &&= near(tip(ref.left).x, ref.P.x, 1e-5) && near(tip(ref.right).x, ref.P.x, 1e-5);
      count++;
    }
  }
  check("A, B, C, D, M, N, P agree with the applet at 2001 positions and 5 canvas sizes", points && count === 10005);
  check("both radii agree with the applet everywhere", radii);
  check("the hint's secants and four triangles are the applet's", hint);
  check("both of the applet's half-discs bulge towards P and end there", arcs);

  let drags = true, clicks = true, cases = 0;
  const ap0 = applet(400, 400);
  const toBoard = C.RADIUS / ap0.circle.r;
  for (let p0 = -10; p0 <= 10; p0++) {
    for (let px = 0; px <= 400; px += 50) {
      for (let py = 0; py <= 400; py += 100) {
        const ap = applet(400, 400);
        ap.point.x = ap.circle.x + (p0 / 10) * ap.circle.r;
        const before = ap.point.x;
        ap.press(px, py);
        ap.release(px, py); // a click, wherever it lands
        clicks &&= near(ap.point.x, before, 1e-9);
        ap.press(px, py);
        for (let x = -100; x <= 500; x += 37) {
          ap.drag(x, 400 - py);
          drags &&= near((ap.point.x - ap.circle.x) / ap.circle.r,
            C.dragged(p0 / 10, (x - px) * toBoard), 2e-6);
          cases++;
        }
      }
    }
  }
  check("a click without a drag never moves P in the applet", clicks);
  check("a drag from anywhere shifts P by the sideways movement, clamped to the diameter", drags && cases > 10000);
}

/* ------------------------------------------------- 2. the page's claims */

{
  const R = C.RADIUS;
  const ok = {
    circle: true, parallel: true, touch: true, between: true, rightPage: true,
    straight: true, rightTrue: true, arcs: true, comp: true, congruent: true,
    cmo: true, pyth: true, half: true, inside: true,
  };
  for (let i = -1000; i <= 1000; i++) {
    const g = C.geometry(C.start({ p: i / 1000 }));
    const { O, P, A, B, C: Cc, D, M, N, a, b } = g;
    for (const q of [A, B, Cc, D]) ok.circle &&= near(dist(q, O), R);
    ok.parallel &&= A.x === B.x && Cc.x === D.x && M.y === O.y && N.y === O.y &&
      near(dist(A, B), 2 * a) && near(dist(Cc, D), 2 * b);
    ok.touch &&= near(dist(M, P), a) && near(dist(N, P), b) && P.x >= M.x - 1e-6 && P.x <= N.x + 1e-6;
    ok.between &&= near(dist(M, N), a + b) && near(dist(M, O) + dist(N, O), a + b) &&
      M.x <= O.x + 1e-9 && N.x >= O.x - 1e-9;
    ok.pyth &&= near(a * a + b * b, R * R, 1e-5);
    ok.half &&= near(g.sumShare, 0.5, 1e-12) &&
      near((Math.PI * a * a) / 2 + (Math.PI * b * b) / 2, (Math.PI * R * R) / 2, 1e-5);
    ok.congruent &&= near(dist(M, O), b) && near(dist(D, N), b) && near(dist(N, O), a) &&
      near(dist(B, M), a) && near(dist(B, O), dist(D, O));
    for (let k = 0; k <= 60; k++) {
      const th = -Math.PI / 2 + (Math.PI * k) / 60;
      const l = { x: M.x + a * Math.cos(th), y: M.y + a * Math.sin(th) };
      const r = { x: N.x - b * Math.cos(th), y: N.y + b * Math.sin(th) };
      ok.inside &&= dist(l, O) <= R + 1e-6 && dist(r, O) <= R + 1e-6;
      const lOut = { x: M.x - a * Math.cos(th), y: l.y };
      const rOut = { x: N.x + b * Math.cos(th), y: r.y };
      ok.inside &&= dist(lOut, O) >= R - 1e-6 && dist(rOut, O) >= R - 1e-6;
    }
    if (Math.abs(i) === 1000) continue; // one chord is a point, its angles do not exist
    ok.rightPage &&= near(angle(A, P, B), 90) && near(angle(Cc, P, D), 90);
    ok.straight &&= near(angle(A, P, D), 180, 1e-4) && near(angle(B, P, Cc), 180, 1e-4);
    ok.rightTrue &&= near(angle(A, P, Cc), 90) && near(angle(B, P, D), 90);
    ok.arcs &&= near(angle(A, O, Cc), 90) && near(angle(B, O, D), 90);
    ok.comp &&= near(angle(M, O, B) + angle(N, O, D), 90);
    // "CMO and OND are equal": C is not on the chord AB, so CMO is not that triangle.
    if (Math.abs(i) < 990 && i !== 0) ok.cmo &&= !near(angle(Cc, M, O), 90, 1e-3);
  }
  check("the chords are parallel chords of (O), cut at their midpoints M and N", ok.circle && ok.parallel);
  check("claim: the half-discs touch at P on MN, MP = a, NP = b", ok.touch);
  check("claim: MN = a + b = MO + NO", ok.between);
  check("claim: angles APB and CPD are right", ok.rightPage);
  check("page error: APD and BPC are straight angles, not 90 degrees", ok.straight);
  check("the right angles at P are APC and BPD, between the lines AD and BC", ok.rightTrue);
  check("claim: central angles AOC and BOD are right (arcs AC and BD of 90 degrees)", ok.arcs);
  check("claim: angles MOB and NOD are complementary", ok.comp);
  check("claim: MO = DN = b, NO = BM = a, BO = DO", ok.congruent);
  check("page typo: triangle CMO has no right angle at M; the congruent one is BMO", ok.cmo);
  check("claim: R = sqrt(a^2 + b^2)", ok.pyth);
  check("claim: the two half-discs have half the area of (O)", ok.half);
  check("the half-discs lie inside (O); the other halves of their circles lie outside", ok.inside);
}

{
  // Carpets, measured column by column, with no use of any area formula.
  let carpet = true, lunes = true, hint = true;
  const R = C.RADIUS;
  const shoelace = (pts) => Math.abs(pts.reduce((s, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return s + p.x * q.y - q.x * p.y;
  }, 0)) / 2;
  const half = (r, dx) => (Math.abs(dx) < r ? Math.sqrt(r * r - dx * dx) : 0);
  for (const p of [-1, -0.93, -0.6, -0.25, 0, 0.1, 0.4, 0.75, 0.99, 1]) {
    const g = C.geometry(C.start({ p }));
    const m = g.M.x - g.O.x, n = g.N.x - g.O.x;
    const lo = -2 * R, hi = 2 * R, steps = 200000, w = (hi - lo) / steps;
    let grey = 0, yellow = 0;
    for (let k = 0; k < steps; k++) {
      const x = lo + (k + 0.5) * w;
      const big = half(R, x);
      const small = Math.max(half(g.a, x - m), half(g.b, x - n)); // never both
      grey += 2 * Math.max(0, big - small) * w;
      yellow += 2 * Math.max(0, small - big) * w;
    }
    carpet &&= near(grey, yellow, 0.05);
    lunes &&= near(yellow, g.lunes, 0.05) && near(g.lunes, 2 * g.a * g.b, 1e-9);
    hint &&= near(g.triangles.reduce((s, t) => s + shoelace(t), 0), g.lunes, 1e-6);
  }
  check("claim: the grey parts of (O) equal the two lunes (carpets)", carpet);
  check("the two lunes together have area 2ab", lunes);
  check("the hint's four triangles together also have area 2ab", hint);
}

/* ------------------------------------ 3. the theorem without the picture */

{
  // Chords at signed distances m < n from O, half-discs facing each other.
  // They touch when n - m = h(m) + h(n). Look for every such n, for every m.
  const h = (x) => Math.sqrt(Math.max(0, 1 - x * x));
  let unique = true, pyth = true, opposite = true;
  for (let i = -999; i <= 999; i++) {
    const m = i / 1000;
    const gap = (n) => n - m - h(m) - h(n);
    const roots = [];
    let prev = gap(m);
    for (let k = 1; k <= 400; k++) {
      let lo = m + ((1 - m) * (k - 1)) / 400, hi = m + ((1 - m) * k) / 400;
      const now = gap(hi);
      if (prev < 0 && now >= 0) {
        for (let j = 0; j < 60; j++) {
          const mid = (lo + hi) / 2;
          if (gap(mid) < 0) lo = mid; else hi = mid;
        }
        roots.push(hi);
      } else if (prev >= 0 && now < 0) roots.push(NaN);
      prev = now;
    }
    // For m > 0 the half-discs could never reach each other.
    if (m > 1e-12) { unique &&= roots.length === 0; continue; }
    unique &&= roots.length === 1;
    const n = roots[0];
    pyth &&= near(h(m) ** 2 + h(n) ** 2, 1, 1e-7);
    opposite &&= n >= -1e-9;
  }
  check("for each left chord there is exactly one touching partner, or none", unique);
  check("every touching pair of half-discs has a^2 + b^2 = R^2", pyth);
  check("touching chords are never strictly on the same side of O", opposite);
}

/* ------------------------------------------- 4. moves and the end points */

{
  const s0 = C.start();
  equal("the opening position", s0, { p: 0.4, showHint: false, showNames: false, explored: false });
  check("nothing is finished at the start", C.result(s0) === null);
  const s1 = C.move(s0, { type: "slide", p: -3 });
  check("sliding clamps to the diameter and counts as exploring", s1.p === -1 && C.result(s1) === "done");
  const s2 = C.move(C.move(s1, { type: "hint", value: true }), { type: "names", value: true });
  check("hint and names are independent switches", s2.showHint && s2.showNames && s2.p === -1);
  equal("reset returns to the opening position", C.move(s2, { type: "reset" }), s0);
  check("moves that change nothing, or are nonsense, are refused",
    [null, {}, { type: "slide", p: 0.4 }, { type: "slide", p: NaN }, { type: "slide" },
      { type: "hint", value: false }, { type: "names", value: "yes" }, { type: "jump" }]
      .every((m) => C.move(s0, m) === null));
  let s = s0;
  for (let i = 0; i < 8; i++) s = C.move(s, { type: "slide", p: C.dragged(s.p, -0.05 * C.RADIUS) });
  check("eight keyboard steps from the start land exactly on O", s.p === 0);
  const l = C.geometry({ p: -1 }), mid = C.geometry({ p: 0 }), r = C.geometry({ p: 1 });
  check("P at the left end: a = 0, b = R, CD is a diameter", near(l.a, 0) && near(l.b, C.RADIUS) && near(l.N.x, l.O.x) && near(l.lunes, 0));
  check("P at O: a = b = R / sqrt 2", near(mid.a, C.RADIUS / Math.SQRT2) && near(mid.b, mid.a));
  check("P at the right end: a = R, b = 0, AB is a diameter", near(r.a, C.RADIUS) && near(r.b, 0) && near(r.M.x, r.O.x));
}

done("semicircles");
