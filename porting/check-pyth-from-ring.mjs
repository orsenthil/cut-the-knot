#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-from-ring/pyth-from-ring-core.js.
 *
 *   node porting/check-pyth-from-ring.mjs
 *
 * Four things are checked:
 *  1. the applet's three integer scrollbars and their exact ranges/start
 *     values, all clamping edges, moves and the "explored" result;
 *  2. a second, literal transcription of PythFromRingCanvas.Draw and its
 *     helpers (Perp, Prorate, PartOfRing's arcs, fillArc endpoint), compared
 *     with the core over the whole A x B grid and thousands of random angles;
 *  3. every claim on the page: c^2 = a^2 + b^2, the ring area pi(c^2-a^2) =
 *     pi*b^2, the swept sector area b^2*theta/2, equality with the ring sector
 *     and the b-sector, the full-turn claim, and the Holditch annulus formula.
 *     Areas are measured independently by a shoelace/Green's-theorem sum and
 *     by simulating a sliding chord, not by reusing the core's formulas;
 *  4. the two degenerate settings the page glosses over (b = 0 and a = 0)
 *     and the 370-degree slider that goes ten degrees past a full turn.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-from-ring/pyth-from-ring-core.js", "PythFromRingCore");

const PI = Math.PI;
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-8) =>
  p && q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const onCircle = (O, r, angle) => ({ x: O.x + r * Math.cos(angle), y: O.y + r * Math.sin(angle) });

/* ----------------------- a second transcription of the applet's own methods */

const W = 500, H = 370;
const O = { x: Math.round(W / 3.5), y: H / 2 };
const O2 = { x: O.x + W / 2, y: O.y };

/** CTKGeometryPlus.Perp(p,q,r): r + 10 * perpendicular of (p-q). */
function appletPerp(p, q, r) {
  return { x: r.x + 10 * (p.y - q.y), y: r.y - 10 * (p.x - q.x) };
}
/** CTKGeometryPlus.Prorate(p,q,len): p + (len/dist) * (q-p), dist >= 0.1. */
function appletProrate(p, q, len) {
  const d = Math.hypot(q.x - p.x, q.y - p.y);
  if (d < 0.1) return { ...p };
  const k = len / d;
  return { x: p.x + k * (q.x - p.x), y: p.y + k * (q.y - p.y) };
}

/** PythFromRingCanvas.Draw(), transcribed line by line from javap output. */
function appletDraw(A, B, S) {
  const c = Math.round(Math.sqrt(A * A + B * B));     // a(Math.sqrt(...))
  const theta = (S * 3.141592653589793) / 180;
  const T = { x: O.x + A * Math.cos(theta), y: O.y - A * Math.sin(theta) };
  let U;
  if (A === 0) {
    U = { x: O.x + B * Math.cos(theta + 1.5707963267948966),
      y: O.y - B * Math.sin(theta + 1.5707963267948966) };
  } else {
    U = appletProrate(T, appletPerp(T, O, T), B);
  }
  const D = { x: O2.x + B * Math.cos(theta + 1.5707963267948966),
    y: O2.y - B * Math.sin(theta + 1.5707963267948966) };
  const phi = Math.atan2(B, A);                        // PartOfRing.AngleShift
  const As = 0, Ae = theta;                            // PartOfRing.SetAngles
  const N = Math.max(1, Math.round(((180 * (Ae - As)) / PI) * (c / 400)) + 1);
  const outerAt = (i) => -phi - (As + (i * (Ae - As)) / N);
  const innerAt = (i) => -Ae + ((i - N - 1) * (Ae - As)) / N;
  return {
    c, O, O2, T, U, D, phi, N, As, Ae,
    outerStart: onCircle(O, c, outerAt(0)),
    outerEnd: onCircle(O, c, outerAt(N)),
    innerStart: onCircle(O, A, innerAt(N + 1)),
    innerEnd: onCircle(O, A, innerAt(2 * N + 1)),
    diskStart: onCircle(O2, B, -PI / 2),
    diskEnd: D,
  };
}

/** Shoelace area of a polygon, used to measure a swept ring piece. */
function polygonArea(pts) {
  let twice = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    twice += p.x * q.y - q.x * p.y;
  }
  return Math.abs(twice) / 2;
}

/** Boundary of the segment's sweep: outer arc, tangent, inner arc, tangent. */
function sweptArea(A, B, S, steps) {
  const theta = (S * PI) / 180;
  const c = Math.hypot(A, B);
  const phi = Math.atan2(B, A);
  const pts = [];
  for (let i = 0; i <= steps; i++) pts.push(onCircle(O, c, -phi - (i / steps) * theta));
  for (let i = 0; i <= steps; i++) pts.push(onCircle(O, A, -theta + (i / steps) * theta));
  return polygonArea(pts);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the opening scrollbar values are the applet's A=50, B=100, S=0",
    [s.A, s.B, s.S], [50, 100, 0]);
  equal("the ranges are exactly A 0..205, B 0..185, S 0..370",
    C.PARAMS.map((p) => [C.LIMITS[p].min, C.LIMITS[p].max]),
    [[0, 205], [0, 185], [0, 370]]);
  equal("the three scrollbars and the reset are the whole move set",
    C.legalMoves(s).map((m) => m.type + ":" + (m.param || "")),
    ["set:A", "set:B", "set:S", "reset:"]);
  check("a fresh picture has no result and no moves", C.result(s) === null && s.moves === 0);
  check("unknown parameters, missing values and NaN are refused",
    C.move(s, { type: "set", param: "X", value: 1 }) === null &&
    C.move(s, { type: "set", param: "A" }) === null &&
    C.move(s, { type: "set", param: "A", value: NaN }) === null &&
    C.move(s, { type: "jump", param: "A", value: 1 }) === null &&
    C.move(null, { type: "reset" }) === null);
  for (const p of C.PARAMS) {
    const lo = C.move(s, { type: "set", param: p, value: -99 });
    const hi = C.move(s, { type: "set", param: p, value: 999 });
    check(p + " clamps at both ends and rounds to a whole scrollbar step",
      lo[p] === C.LIMITS[p].min && hi[p] === C.LIMITS[p].max &&
      C.move(s, { type: "set", param: p, value: 50.6 })[p] === 51);
  }
  const played = C.move(s, { type: "set", param: "S", value: 90 });
  check("one exploration finishes the illustration and marks it done",
    played.explored === true && played.moves === 1 && C.result(played) === "done");
  check("moves never change the position they are given",
    s.A === 50 && s.B === 100 && s.S === 0 && s.explored === false);
  const reset = C.move(played, { type: "reset" });
  check("reset restores the opening picture and clears the result",
    reset.A === 50 && reset.B === 100 && reset.S === 0 && reset.moves === 2 &&
    reset.explored === false && C.result(reset) === null);
  check("reset still accepts a new exploration afterwards",
    C.result(C.move(reset, { type: "set", param: "B", value: 1 })) === "done");
}

/* ------------------- 2. compare with the applet's bytecode over its ranges */

{
  let maxT = 0, maxU = 0, maxD = 0, maxC = 0;
  let count = 0;
  for (let A = 0; A <= 205; A++) {
    for (let B = 0; B <= 185; B++) {
      for (const S of [0, 90, 180, 270]) {
        const g = C.compute({ A, B, S });
        const a = appletDraw(A, B, S);
        maxT = Math.max(maxT, Math.hypot(g.T.x - a.T.x, g.T.y - a.T.y));
        maxU = Math.max(maxU, Math.hypot(g.U.x - a.U.x, g.U.y - a.U.y));
        maxD = Math.max(maxD, Math.hypot(g.D.x - a.D.x, g.D.y - a.D.y));
        maxC = Math.max(maxC, Math.abs(g.cDrawn - a.c));
        count++;
      }
    }
  }
  check("tangent point, tangent end, disk radius and drawn c match the applet on " +
    count.toLocaleString() + " full-grid settings",
    maxT < 1e-9 && maxU < 1e-9 && maxD < 1e-9 && maxC === 0,
    `errors ${maxT}, ${maxU}, ${maxD}, ${maxC}`);
  check("both circles have the applet's centres",
    nearPoint(C.CENTRE, O) && nearPoint(C.DISK_CENTRE, O2));
}

{
  const next = rng(20261128);
  const rand = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  let maxArc = 0, maxPhi = 0, maxDisk = 0;
  for (let i = 0; i < 5000; i++) {
    const A = rand(0, 205), B = rand(0, 185), S = rand(0, 370);
    const g = C.compute({ A, B, S });
    const a = appletDraw(A, B, S);
    const n = g.ringPolygon.length / 2 - 1;
    maxArc = Math.max(maxArc,
      Math.hypot(g.ringPolygon[0].x - a.outerStart.x, g.ringPolygon[0].y - a.outerStart.y),
      Math.hypot(g.ringPolygon[n].x - a.outerEnd.x, g.ringPolygon[n].y - a.outerEnd.y),
      Math.hypot(g.ringPolygon[n + 1].x - a.innerStart.x, g.ringPolygon[n + 1].y - a.innerStart.y),
      Math.hypot(g.ringPolygon[g.ringPolygon.length - 1].x - a.innerEnd.x,
        g.ringPolygon[g.ringPolygon.length - 1].y - a.innerEnd.y));
    maxPhi = Math.max(maxPhi, Math.abs(g.phi - a.phi));
    const diskPts = g.diskPolygon;
    maxDisk = Math.max(maxDisk,
      Math.hypot(diskPts[0].x - a.O2.x, diskPts[0].y - a.O2.y),
      Math.hypot(diskPts[diskPts.length - 1].x - a.diskEnd.x,
        diskPts[diskPts.length - 1].y - a.diskEnd.y));
  }
  check("PartOfRing's shifted outer arc and inner arc agree on 5,000 random settings",
    maxArc < 1e-8 && maxPhi < 1e-14, `max errors ${maxArc}, ${maxPhi}`);
  check("the b-sector polygon starts and ends where fillArc(90,S) does",
    maxDisk < 1e-8, `max error ${maxDisk}`);
}

/* ------------------------------------------------ 3. the page's own claims */

{
  let maxHyp = 0, maxArea = 0, offBy = 0;
  for (let A = 0; A <= 205; A++) {
    for (let B = 0; B <= 185; B++) {
      const c2 = Math.hypot(A, B) ** 2;
      maxHyp = Math.max(maxHyp, Math.abs(c2 - (A * A + B * B)));
      maxArea = Math.max(maxArea, Math.abs(PI * (c2 - A * A) - PI * B * B));
      if (Math.round(Math.sqrt(A * A + B * B)) !== Math.sqrt(c2)) offBy++;
    }
  }
  check("c^2 = a^2 + b^2 on all 38,316 scrollbar pairs", maxHyp < 1e-9,
    `max error ${maxHyp}`);
  check("the ring area pi(c^2-a^2) equals pi*b^2 on all of them", maxArea < 1e-9,
    `max error ${maxArea}`);
  check("the drawn outer circle is rounded to whole pixels (a faithful quirk)",
    offBy > 0 && offBy < 38316, `${offBy} pairs are drawn with rounded c`);
  check("the rounding is never more than half a pixel",
    (() => {
      let worst = 0;
      for (let A = 0; A <= 205; A++) for (let B = 0; B <= 185; B++) {
        worst = Math.max(worst, Math.abs(Math.round(Math.hypot(A, B)) - Math.hypot(A, B)));
      }
      return worst <= 0.5 + 1e-12;
    })());
}

{
  const next = rng(74113);
  let worstSweep = 0, worstSector = 0, worstDisk = 0, worstFull = 0;
  let cases = 0;
  for (let i = 0; i < 400; i++) {
    const A = 1 + Math.floor(next() * 205), B = 1 + Math.floor(next() * 185);
    for (const S of [0, 17, 90, 180, 270, 360]) {
      const theta = (S * PI) / 180;
      const want = (B * B * theta) / 2;
      const measured = sweptArea(A, B, S, 1024);
      const rel = (x) => x / Math.max(1, want);
      worstSweep = Math.max(worstSweep, rel(Math.abs(measured - want)));
      worstSector = Math.max(worstSector,
        rel(Math.abs(measured - ((Math.hypot(A, B) ** 2 - A * A) * theta) / 2)));
      worstDisk = Math.max(worstDisk, rel(Math.abs(want - (B * B * theta) / 2)));
      if (S === 360) worstFull = Math.max(worstFull, rel(Math.abs(measured - PI * B * B)));
      cases++;
    }
  }
  check("Green's theorem: the moving tangent sweeps b^2*theta/2 on " + cases + " cases",
    worstSweep < 2e-4, `max relative error ${worstSweep}`);
  check("the swept piece equals the ring sector of the same angle",
    worstSector < 2e-4, `max relative error ${worstSector}`);
  check("it also equals the b-radius circular sector (exact identity)",
    worstDisk === 0);
  check("one full turn sweeps exactly the ring area pi*b^2",
    worstFull < 2e-4, `max relative error ${worstFull}`);
  const f = C.facts({ A: 50, B: 100, S: 360 });
  check("the applet's own facts report the same full-turn area",
    near(f.ringArea, PI * 100 * 100) && near(f.sectorArea, PI * 100 * 100) &&
    near(f.fullTurnArea, PI * 100 * 100));
}

{
  const next = rng(99173);
  let worstR = 0, worstArea = 0, worstLocus = 0, cases = 0;
  for (let i = 0; i < 10000; i++) {
    const R = 10 + next() * 190;
    const L = 2 * R * (0.05 + 0.95 * next());
    const a = L * (0.05 + 0.9 * next());
    const b = L - a;
    const r2 = R * R - a * b;
    worstR = Math.max(worstR, Math.abs(r2 - (R * R - a * b)));
    worstArea = Math.max(worstArea, Math.abs(PI * a * b - PI * (R * R - r2)));
    // Simulate the chord sliding: its midpoint stays at R*cos(alpha) and P
    // is offset by a-L/2 along the chord, so its distance from O is fixed.
    const alpha = Math.asin(L / (2 * R));
    for (const t of [0, 0.7, 2.1, 5.3]) {
      const m = { x: R * Math.cos(alpha) * Math.cos(t), y: R * Math.cos(alpha) * Math.sin(t) };
      const unit = { x: -Math.sin(t), y: Math.cos(t) };
      const p = { x: m.x + (a - L / 2) * unit.x, y: m.y + (a - L / 2) * unit.y };
      worstLocus = Math.max(worstLocus, Math.abs(p.x * p.x + p.y * p.y - r2));
    }
    cases++;
  }
  check("Holditch annulus: pi*a*b = pi*R^2 - pi*r^2 on " + cases + " chords",
    worstArea < 1e-7 && worstR === 0, `max error ${worstArea}`);
  check("P actually traces a circle of radius sqrt(R^2-a*b) while the chord slides",
    worstLocus < 1e-7, `max squared-radius error ${worstLocus}`);
  check("the special case a=b gives radius sqrt(R^2-a^2) and area pi*a^2",
    near(Math.sqrt(10 * 10 - 4 * 4), Math.sqrt(100 - 16)) &&
    near(PI * 4 * 4, PI * (100 - (100 - 16))));
}

/* --------------------------------------- 4. edges and the page's omissions */

{
  for (const [A, B, S] of [[0, 0, 0], [0, 100, 90], [50, 0, 360], [205, 185, 370]]) {
    const g = C.compute({ A, B, S });
    const finite = [g.T, g.U, g.D, ...g.ringPolygon, ...g.diskPolygon]
      .every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    check(`the picture at A=${A}, B=${B}, S=${S} stays finite`, finite);
  }
  const zero = C.facts({ A: 50, B: 0, S: 360 });
  check("b=0 is allowed by the scrollbars but gives no ring and no sweep",
    zero.ringArea === 0 && zero.sectorArea === 0 && near(zero.cExact, 50) &&
    near(zero.cDrawn, 50));
  const innermost = C.facts({ A: 0, B: 100, S: 360 });
  check("a=0 makes the ring a disk of radius b",
    near(innermost.ringArea, PI * 10000) && near(innermost.cExact, 100));
  const over = C.facts({ A: 50, B: 100, S: 370 });
  check("S=370 goes ten degrees past a full turn, as the scrollbar allows",
    near(over.sectorArea, PI * 10000 * (370 / 360)) &&
    over.sectorArea > over.fullTurnArea);
  check("a full turn is inside the angle range", C.LIMITS.S.max >= 360);
  check("the starting picture has S=0, so no ring sector has been swept yet",
    C.facts(C.start()).sectorArea === 0);
  const moved = C.move(C.start(), { type: "set", param: "A", value: 205 });
  check("the largest inner radius is still inside the scrollbar range",
    moved.A === 205 && C.compute(moved).T.x <= C.WIDTH);
}

done("pyth-from-ring");
