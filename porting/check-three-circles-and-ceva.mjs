#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-circles-and-ceva/three-circles-and-ceva-core.js.
 *
 *   node porting/check-three-circles-and-ceva.mjs
 *
 * Checked: the applet's starting positions and radii for its canvas sizes;
 * the two display switches; and every claim the cut-the-knot page makes about
 * the picture -- that D, E, F (the crossings of the internal common tangents)
 * divide the sides in the ratio of the radii, that the three ratios multiply
 * to 1, and that AD, BE and CF are concurrent -- numerically over a whole grid
 * of circle pairs and over hundreds of triangle configurations.
 *
 * The last group is a second, literal transcription of the applet's own
 * computation straight from the bytecode: Tangents.GetInternalTangents (a
 * helper circle of radius r0+r1, the tangent lines from the other centre) and
 * GeoSDoub.Intersect for the lines, together with Inversion.Tangent and
 * GeoSDoub.Intersect(DoubCircle, DoubCircle) with its IntersectCirclesX/Y
 * split. It is compared with the core's closed-form homothety centre.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("three-circles-and-ceva/three-circles-and-ceva-core.js", "ThreeCirclesAndCevaCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* -------------------------------- the applet's own computation, transcribed */

/* GeoSDoub.SqDist. */
function appletSqDist(p, q) {
  const dx = p.x - q.x, dy = p.y - q.y;
  return dx * dx + dy * dy;
}

/* GeoSDoub.IntersectCirclesX, straight from the bytecode. */
function appletIntersectCirclesX(c0, r0, c1, r1) {
  const m = -(c0.y - c1.y) / (c0.x - c1.x);
  const b = (c0.x * c0.x - c1.x * c1.x + c0.y * c0.y - c1.y * c1.y - r0 * r0 + r1 * r1) / 2 / (c0.x - c1.x);
  const u = b - c0.x;
  const a = m * m + 1;
  const q = m * u - c0.y;
  const c = u * u + c0.y * c0.y - r0 * r0;
  const disc = q * q - a * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-q + root) / a, y2 = (-q - root) / a;
  return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
}

/* GeoSDoub.IntersectCirclesY: the same with x and y swapped. */
function appletIntersectCirclesY(c0, r0, c1, r1) {
  const m = -(c0.x - c1.x) / (c0.y - c1.y);
  const b = (c0.y * c0.y - c1.y * c1.y + c0.x * c0.x - c1.x * c1.x - r0 * r0 + r1 * r1) / 2 / (c0.y - c1.y);
  const u = b - c0.y;
  const a = m * m + 1;
  const q = m * u - c0.x;
  const c = u * u + c0.x * c0.x - r0 * r0;
  const disc = q * q - a * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-q + root) / a, x2 = (-q - root) / a;
  return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
}

/* GeoSDoub.Intersect(DoubCircle, DoubCircle): its X/Y dispatch. */
function appletCircleIntersections(c0, r0, c1, r1) {
  if (Math.abs(c0.x - c1.x) > 1) return appletIntersectCirclesX(c0, r0, c1, r1);
  if (Math.abs(c0.y - c1.y) > 1) return appletIntersectCirclesY(c0, r0, c1, r1);
  return [{ ...c0 }, { ...c0 }]; // concentric: the applet returns the centre twice
}

/* Inversion.Tangent(DoubCircle, DoubPoint): two lines from the point. */
function appletTangent(circle, point) {
  const d2 = appletSqDist(point, circle.c) - circle.r * circle.r;
  if (d2 < 0) return null;
  const d = Math.sqrt(d2);
  const pts = appletCircleIntersections(circle.c, circle.r, point, d);
  if (!pts) return null;
  return [{ m2: pts[0] }, { m2: pts[1] }];
}

/* GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint). */
function appletLineIntersection(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const xnum = b1 * c2 - b2 * c1;
  const ynum = c1 * a2 - c2 * a1;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: xnum / det, y: ynum / det };
}

/* Tangents.GetInternalTangents, then the canvas's DrawTangents: intersect them. */
function appletDrawTangents(c0, r0, c1, r1) {
  const sum = r0 + r1;
  if (!(sum > 0)) return null;
  const tangents = appletTangent({ c: c0, r: sum }, c1);
  if (!tangents) return null; // the applet throws here; its try/catch hides the drawing
  const T0 = tangents[0].m2, T1 = tangents[1].m2;
  const p8 = { x: c0.x + (T0.x - c0.x) * r0 / sum, y: c0.y + (T0.y - c0.y) * r0 / sum };
  const p10 = { x: c1.x - (T0.x - c0.x) * r1 / sum, y: c1.y - (T0.y - c0.y) * r1 / sum };
  const p9 = { x: c0.x + (T1.x - c0.x) * r0 / sum, y: c0.y + (T1.y - c0.y) * r0 / sum };
  const p11 = { x: c1.x - (T1.x - c0.x) * r1 / sum, y: c1.y - (T1.y - c0.y) * r1 / sum };
  return appletLineIntersection(p8, p10, p9, p11);
}

/* A plain position built from three centres and radii (edge point due east). */
const mk = (A, rA, B, rB, Cc, rC) => ({
  A, A2: { x: A.x + rA, y: A.y },
  B, B2: { x: B.x + rB, y: B.y },
  C: Cc, C2: { x: Cc.x + rC, y: Cc.y },
  showTangents: false, showMeeting: true,
});

/* ---------------------------------------------------- 1. the start and moves */

{
  const s = C.start({});
  equal("start A is Reset's (W/2-4d, H/2)", s.A, { x: 580 / 2 - 160, y: 460 / 2 });
  equal("start B is Reset's (W/2+2d, H/2+2d)", s.B, { x: 580 / 2 + 80, y: 460 / 2 + 80 });
  equal("start C is Reset's (W/2, H/2-2d)", s.C, { x: 580 / 2, y: 460 / 2 - 80 });
  const z = C.circles(s);
  equal("the applet's starting radii are d, 1.5d, 2d", z.map((q) => q.r), [40, 60, 80]);
  equal("the second point of each circle follows its centre",
    [s.A2, s.B2, s.C2].map((p, i) => dist(p, [s.A, s.B, s.C][i])), [40, 60, 80]);

  const s2 = C.start({ width: 400, height: 300 });
  equal("at 400x300 the centres are the applet's", [s2.A, s2.B, s2.C],
    [{ x: 40, y: 150 }, { x: 280, y: 230 }, { x: 200, y: 70 }]);

  check("an illustration has no result", C.result(s) === null && C.result(s2) === null);

  check("withPoint leaves the old position alone and moves one point", (() => {
    const t = C.withPoint(s, "B2", { x: 500, y: 200 });
    return s.B2.x === 430 && t.B2.x === 500 && t.A.x === s.A.x;
  })());
  check("withPoint ignores an unknown key", C.withPoint(s, "Z", { x: 1, y: 2 }) === s);
  check("the switches can be flipped both ways",
    C.withOption(s, "showTangents", true).showTangents === true &&
    C.withOption(C.withOption(s, "showTangents", true), "showTangents", false).showTangents === false &&
    C.withOption(s, "showMeeting", false).showMeeting === false);
  check("the starting position is mutually external", C.separated(s));
}

/* -------------------- 2. every circle pair on a grid, against the applet */

{
  const centres = [];
  for (let x = 0; x <= 400; x += 50) for (let y = 0; y <= 400; y += 50) centres.push({ x, y });
  const radii = [10, 25, 60];
  let compared = 0, skippedNaN = 0, refused = 0, ratioOk = 0;
  for (const c1 of centres) {
    for (const r0 of radii) {
      for (const r1 of radii) {
        const c0 = { x: 0, y: 0 };
        const apart = dist(c0, c1) > r0 + r1;
        const applet = appletDrawTangents(c0, r0, c1, r1);
        if (!apart) {
          refused++;
          if (applet !== null && Number.isFinite(applet.x)) {
            check(`pair ${JSON.stringify(c1)} r ${r0},${r1}: overlapping circles give no crossing`, false);
          }
          continue;
        }
        const core = C.internalCenter(c0, r0, c1, r1);
        if (!Number.isFinite(applet.x)) { skippedNaN++; continue; }
        compared++;
        const tol = 1e-7 * Math.max(1, dist(c0, c1));
        if (!closePoint(applet, core, tol)) {
          check(`pair ${JSON.stringify(c1)} r ${r0},${r1}: crossing matches the applet`, false,
            `applet ${JSON.stringify(applet)}, core ${JSON.stringify(core)}`);
        }
        if (close(dist(c0, core) / dist(core, c1), r0 / r1, 1e-9)) ratioOk++;
        else check(`pair ${JSON.stringify(c1)} r ${r0},${r1}: BD/DC = r0/r1`, false);
      }
    }
  }
  check(`the applet's tangent crossing matches the core on ${compared} circle pairs`, compared > 500);
  check(`the crossing divides the centres as the radii: ${ratioOk} pairs`, ratioOk === compared);
  check(`overlapping pairs are refused: ${refused} pairs`, refused > 20);
  check(`the applet's |det|<1 guard skipped only near-tangent pairs (${skippedNaN})`, skippedNaN < compared / 10);
}

/* --------------------- 3. every claim on the page, over many triangles */

function checkConfiguration(name, s) {
  const m = C.measurements(s);
  if (!m.separated) {
    check(`${name}: not separated means no cevians`, m.cevians === null);
    return;
  }
  const [A, B, Cc] = m.circles;
  const tol = 1e-7 * Math.max(1, dist(s.A, s.B), dist(s.B, s.C), dist(s.C, s.A));

  // The applet's D, E, F, computed by tangents, are the core's.
  const pairs = [
    ["D", B, Cc, appletDrawTangents(B.c, B.r, Cc.c, Cc.r)],
    ["E", A, Cc, appletDrawTangents(A.c, A.r, Cc.c, Cc.r)],
    ["F", A, B, appletDrawTangents(A.c, A.r, B.c, B.r)],
  ];
  for (const [name2, q0, q1, applet] of pairs) {
    if (!closePoint(applet, m.cevians[name2], tol)) {
      check(`${name}: ${name2} matches the applet's tangents`, false,
        `applet ${JSON.stringify(applet)}, core ${JSON.stringify(m.cevians[name2])}`);
    }
  }

  // The page: BD/DC = rB/rC, CE/EA = rC/rA, AF/FB = rA/rB.
  for (const key of ["BD_DC", "CE_EA", "AF_FB"]) {
    if (!close(m.ratios.measured[key], m.ratios.radius[key], 1e-9)) {
      check(`${name}: ${key} = ${JSON.stringify(m.ratios.radius[key])}`, false,
        `measured ${m.ratios.measured[key]}`);
    }
  }
  // The page: the product of the ratios is 1.
  if (!close(m.product, 1, 1e-9)) check(`${name}: product of the three ratios is 1`, false, `got ${m.product}`);
  // The page: the three line segments are concurrent.
  if (!m.concurrent) check(`${name}: AD, BE and CF are concurrent`, false);
  // The three pairwise crossings of the cevians are the same point.
  const K1 = C.lineIntersection(s.A, m.cevians.D, s.B, m.cevians.E);
  const K2 = C.lineIntersection(s.B, m.cevians.E, s.C, m.cevians.F);
  const K3 = C.lineIntersection(s.C, m.cevians.F, s.A, m.cevians.D);
  if (!closePoint(K1, K2, tol) || !closePoint(K2, K3, tol)) {
    check(`${name}: the three pairwise crossings agree`, false,
      `${JSON.stringify([K1, K2, K3])}`);
  }
  // D lies between B and C (an internal centre, not an external one).
  if (!close(dist(B.c, m.cevians.D) + dist(m.cevians.D, Cc.c), dist(B.c, Cc.c), tol)) {
    check(`${name}: D is on the segment BC`, false);
  }
}

{
  // Fixed positions: the applet's own start, and hand-picked triangles.
  checkConfiguration("the applet's start", C.start({}));
  checkConfiguration("a right triangle", mk(
    { x: 80, y: 380 }, 50, { x: 80, y: 80 }, 70, { x: 480, y: 380 }, 90));
  checkConfiguration("an obtuse triangle", mk(
    { x: 60, y: 260 }, 30, { x: 520, y: 220 }, 80, { x: 480, y: 420 }, 45));
  checkConfiguration("circles close together", mk(
    { x: 200, y: 200 }, 40, { x: 320, y: 200 }, 35, { x: 260, y: 320 }, 50));

  // A systematic grid: every triangle and every radius triple in it.
  let grid = 0;
  for (const bx of [240, 360, 480]) {
    for (const cy of [80, 160, 240]) {
      for (const rA of [20, 50, 90]) {
        for (const rB of [20, 50, 90]) {
          for (const rC of [20, 50, 90]) {
            const s = mk({ x: 80, y: 260 }, rA, { x: bx, y: 260 }, rB, { x: 240, y: cy }, rC);
            checkConfiguration(`grid ${bx},${cy} r ${rA},${rB},${rC}`, s);
            if (C.separated(s)) grid++;
          }
        }
      }
    }
  }
  check(`the grid gave ${grid} separated triangles to test`, grid > 50);

  // Random positions, with edge points in random directions.
  const rand = rng(7817);
  let tested = 0;
  for (let trial = 0; trial < 500; trial++) {
    const centres = [0, 1, 2].map(() => ({ x: 40 + rand() * 500, y: 40 + rand() * 380 }));
    const radii = [0, 1, 2].map(() => 10 + rand() * 110);
    const s = mk(centres[0], radii[0], centres[1], radii[1], centres[2], radii[2]);
    const angled = { ...s };
    for (let i = 0; i < 3; i++) {
      const k = ["A", "B", "C"][i], e = ["A2", "B2", "C2"][i];
      const a = rand() * 2 * Math.PI;
      angled[e] = { x: s[k].x + radii[i] * Math.cos(a), y: s[k].y + radii[i] * Math.sin(a) };
    }
    if (C.separated(angled)) tested++;
    checkConfiguration(`random ${trial}`, angled);
  }
  check(`random positions tested: ${tested} of 500 were mutually external`, tested > 100);
}

/* ---------------------------- 4. overlapping circles, as the applet has them */

{
  const s = mk({ x: 100, y: 200 }, 60, { x: 200, y: 200 }, 70, { x: 300, y: 300 }, 30);
  check("two overlapping circles are not separated", !C.separated(s));
  check("the applet's tangents fail there too", appletDrawTangents(s.B, 70, s.A, 60) === null);
  check("the core draws no cevians for them", C.cevians(s) === null && C.measurements(s).cevians === null);
  check("no tangent lines are drawn for the overlapping pair", C.measurements(s).tangents[2] === null);
  const touching = mk({ x: 100, y: 200 }, 50, { x: 200, y: 200 }, 50, { x: 300, y: 300 }, 30);
  check("circles that just touch are not separated either", !C.separated(touching));
}

/* --------------------------------- 5. degenerate input is handled safely */

{
  const zero = mk({ x: 100, y: 200 }, 0, { x: 300, y: 200 }, 40, { x: 200, y: 360 }, 30);
  check("a circle of no size is still a position", C.circles(zero)[0].r === 0);
  check("but no ratio is claimed for it", C.ratios(zero) === null);
  check("the crossing of the other two is still drawn", C.cevians(zero) !== null);
  const allZero = mk({ x: 0, y: 0 }, 0, { x: 0, y: 0 }, 0, { x: 0, y: 0 }, 0);
  check("three points of no size give no crossing", C.internalCenter({ x: 0, y: 0 }, 0, { x: 0, y: 0 }, 0) === null);
  check("and no cevians", C.cevians(allZero) === null);
  check("lineIntersection refuses parallel lines",
    C.lineIntersection({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 }) === null);
}

/* ------------- 6. the tangent lines used for drawing are real tangents */

{
  const s = C.start({});
  const m = C.measurements(s);
  let lines = 0;
  m.tangents.forEach((pair, p) => {
    const [i, j] = [[1, 2], [0, 2], [0, 1]][p];
    for (const line of pair) {
      lines++;
      if (!close(C.distToLine(m.circles[i].c, line.a, line.b), m.circles[i].r, 1e-9)) {
        check(`tangent ${p}: touches circle ${i}`, false);
      }
      if (!close(C.distToLine(m.circles[j].c, line.a, line.b), m.circles[j].r, 1e-9)) {
        check(`tangent ${p}: touches circle ${j}`, false);
      }
    }
  });
  check(`both internal tangents of each pair were checked: ${lines} lines`, lines === 6);
  check("the tangent toggle starts off and the meeting point on",
    s.showTangents === false && s.showMeeting === true);
}

done("three-circles-and-ceva");
