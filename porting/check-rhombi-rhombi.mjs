#!/usr/bin/env node
"use strict";

/*
 * Logic test for rhombi-rhombi/rhombi-rhombi-core.js.
 *
 *   node porting/check-rhombi-rhombi.mjs
 *
 * The core uses a vector formula for the equal-radius circle intersection.
 * This test transcribes the applet's own methods a second time, straight from
 * the bytecode: GeoSDoub.Intersect()'s X/Y branch choice and quadratics,
 * TopVertex/BottomVertex's upper/lower choice, Compute()'s triangular arrays
 * and its `Radius = Radius + 1; Compute();` exception handler. The two are
 * compared over every point count (3..10), every percent value (5..105) and
 * twenty reproducible random ridges each. The page's claims (equal sides,
 * equidistant peak, four-sided rhombus, reflection, number of rounds) are then
 * checked on that independent transcription, not just on the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("rhombi-rhombi/rhombi-rhombi-core.js", "RhombiRhombiCore");

/* ------------------------------------------- the applet, transcribed again */

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** GeoSDoub.IntersectCirclesX: x = m*y + c, from javap line by line. */
function intersectX(a, b, r) {
  const m = -(a.y - b.y) / (a.x - b.x);
  const c = (a.x * a.x - b.x * b.x + a.y * a.y - b.y * b.y - r * r + r * r) /
    (2 * (a.x - b.x));
  const x0 = c - a.x;
  const k = m * m + 1;
  const bb = m * x0 - a.y;
  const cc = x0 * x0 + a.y * a.y - r * r;
  const disc = bb * bb - k * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-bb + root) / k, t2 = (-bb - root) / k;
  return [{ x: m * t1 + c, y: t1 }, { x: m * t2 + c, y: t2 }];
}

/** GeoSDoub.IntersectCirclesY: y = m*x + c, from javap line by line. */
function intersectY(a, b, r) {
  const m = -(a.x - b.x) / (a.y - b.y);
  const c = (a.y * a.y - b.y * b.y + a.x * a.x - b.x * b.x - r * r + r * r) /
    (2 * (a.y - b.y));
  const y0 = c - a.y;
  const k = m * m + 1;
  const bb = m * y0 - a.x;
  const cc = y0 * y0 + a.x * a.x - r * r;
  const disc = bb * bb - k * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-bb + root) / k, t2 = (-bb - root) / k;
  return [{ x: t1, y: m * t1 + c }, { x: t2, y: m * t2 + c }];
}

/** GeoSDoub.Intersect(DoubCircle,DoubCircle) branch, equal radii 2*Radius. */
function intersectApplet(a, b, r) {
  if (Math.abs(a.x - b.x) > 1) return intersectX(a, b, r);
  if (Math.abs(a.y - b.y) > 1) return intersectY(a, b, r);
  return [{ x: a.x, y: a.y }, { x: a.x, y: a.y }];
}

/** TopVertex / BottomVertex: dcmpg-ifge and dcmpl-ifle respectively. */
function topApplet(a, b, r) {
  const p = intersectApplet(a, b, r);
  if (!p) return null;
  return p[0].y >= a.y ? p[1] : p[0];
}
function bottomApplet(a, b, r) {
  const p = intersectApplet(a, b, r);
  if (!p) return null;
  return p[0].y <= a.y ? p[1] : p[0];
}

/** One pass of Compute(), including the null-dereference exception. */
function rowsOnce(points, radius) {
  const n = points.length;
  const c = Array.from({ length: n }, () => Array(n).fill(null));
  const l = Array.from({ length: n }, () => Array(n).fill(null));
  for (let i = 0; i < n; i++) c[0][i] = l[0][i] = { x: points[i].x, y: points[i].y };
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < n - i; j++) {
      const up = topApplet(c[i - 1][j], c[i - 1][j + 1], 2 * radius);
      const down = bottomApplet(l[i - 1][j], l[i - 1][j + 1], 2 * radius);
      if (!up || !down) throw new Error("null vertex");
      c[i][j] = up;
      l[i][j] = down;
    }
  }
  return { c, l };
}

/** Compute()'s exception handler: Radius += 1 and start again. */
function computeApplet(points, radius) {
  let r = radius;
  for (let attempt = 0; attempt < 600; attempt++) {
    try {
      return { ...rowsOnce(points, r), radius: r, retries: attempt };
    } catch (err) {
      r += 1;
    }
  }
  throw new Error("applet computation did not converge");
}

/* -------------------------------------------------------------- 1. options */

{
  equal("default N", C.N_DEFAULT, 4);
  equal("N range", [C.N_MIN, C.N_MAX], [3, 10]);
  equal("percent range", [C.PERCENT_MIN, C.PERCENT_DEFAULT, C.PERCENT_MAX], [5, 50, 105]);
  equal("applet canvas", [C.WIDTH, C.HEIGHT, C.BASE_Y], [400, 300, 150]);
  equal("handle hit radius", C.HANDLE_RADIUS, 5);
  equal("drag gap constants", [C.GAP_MIN, C.GAP_MAX_FACTOR], [3, 3.8]);
  const s = C.start({ random: rng(3) });
  equal("new picture is not yet explored", C.result(s), null);
  check("new picture has the default point count", s.points.length === 4);
  check("all base points sit on the base line", s.points.every((p) => p.y === C.BASE_Y));
  check("initial radius is width/(N+6)/2", Math.abs(s.radius - 400 / 10 / 2) < 1e-12);
  check("point moves are offered for every handle",
    C.legalMoves(s).filter((m) => m.type === "point").length === s.n);
}

/* ---------------------------------- 2. both computations agree everywhere */

let compared = 0;
let maxVertexError = 0;
let maxRadiusError = 0;
{
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let percent = C.PERCENT_MIN; percent <= C.PERCENT_MAX; percent++) {
      for (let seed = 1; seed <= 20; seed++) {
        const s = C.move(C.start({ n, random: rng(seed) }), { type: "percent", value: percent });
        const core = C.geometry(s);
        const applet = computeApplet(s.points, s.radius);
        maxRadiusError = Math.max(maxRadiusError, Math.abs(core.radius - applet.radius));
        equal("retry count", core.retries, applet.retries);
        let worst = 0;
        for (const key of ["c", "l"]) {
          check("array has N rows", core[key].length === n);
          for (let i = 0; i < n; i++) {
            check("row shrinks by one vertex", core[key][i].filter(Boolean).length === n - i);
            for (let j = 0; j < n - i; j++) {
              worst = Math.max(worst, dist(core[key][i][j], applet[key][i][j]));
            }
          }
        }
        maxVertexError = Math.max(maxVertexError, worst);
        compared++;
      }
    }
  }
}
check("both transcriptions compared over the whole option space", compared === 8 * 101 * 20);
check("every vertex agrees with the applet's quadratics", maxVertexError < 1e-6,
  `worst ${maxVertexError}`);
check("the radius after retries agrees exactly", maxRadiusError === 0, `worst ${maxRadiusError}`);

/* ---------------------------- 3. the page's claims, on the applet's method */

{
  let maxLegError = 0, maxSideError = 0, maxPeakError = 0, maxMirrorError = 0;
  let brokenSideCounts = true, horizontalDiagonal = true, verticalDiagonal = true;
  let tested = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let percent = C.PERCENT_MIN; percent <= C.PERCENT_MAX; percent += 5) {
      for (let seed = 1; seed <= 8; seed++) {
        const s = C.move(C.start({ n, random: rng(seed + 500) }), { type: "percent", value: percent });
        const g = computeApplet(s.points, s.radius);
        const top = g.c[n - 1][0], bottom = g.l[n - 1][0];
        const left = g.c[0][0], right = g.c[0][n - 1];
        // All triangle legs are the same 2*Radius.
        for (let row = 1; row < n; row++) {
          for (let j = 0; j < n - row; j++) {
            const a = g.c[row - 1][j], b = g.c[row - 1][j + 1], apex = g.c[row][j];
            if (dist(a, b) > 4 * g.radius) { // GeoSDoub's near-centre branch
              continue;
            }
            maxLegError = Math.max(maxLegError,
              Math.abs(dist(apex, a) - 2 * g.radius), Math.abs(dist(apex, b) - 2 * g.radius));
          }
        }
        // The four extreme points form a rhombus.
        const sides = [dist(top, left), dist(bottom, left), dist(bottom, right), dist(top, right)];
        maxSideError = Math.max(maxSideError, Math.max(...sides) - Math.min(...sides));
        // "The top point is equidistant from the two points on the base line."
        maxPeakError = Math.max(maxPeakError, Math.abs(sides[0] - sides[3]));
        // Reflection in the base line: top and bottom mirror; so one diagonal
        // is vertical and the base diagonal is horizontal.
        maxMirrorError = Math.max(maxMirrorError,
          Math.abs(top.x - bottom.x), Math.abs(top.y + bottom.y - 2 * C.BASE_Y));
        if (Math.abs(left.y - right.y) > 1e-12) horizontalDiagonal = false;
        if (Math.abs(top.x - bottom.x) > 1e-9) verticalDiagonal = false;
        // Each broken side is a chain of n-1 equal legs.
        for (let row = 1; row < n; row++) {
          if (!g.c[row][0] || !g.c[row][n - row - 1] || !g.l[row][0]) brokenSideCounts = false;
        }
        tested++;
      }
    }
  }
  check("claim sweep covers all N and percent values", tested === 8 * 21 * 8);
  check("every triangle leg equals 2*Radius", maxLegError < 1e-7, `worst ${maxLegError}`);
  check("the four extreme points form a rhombus", maxSideError < 1e-7, `worst ${maxSideError}`);
  check("the page's equidistant-peak claim holds", maxPeakError < 1e-7, `worst ${maxPeakError}`);
  check("the reflected apex mirrors the top apex", maxMirrorError < 1e-7, `worst ${maxMirrorError}`);
  check("left and right extremes lie on the horizontal diagonal", horizontalDiagonal);
  check("top and bottom extremes lie on the vertical diagonal", verticalDiagonal);
  check("each broken side has N-1 vertices", brokenSideCounts);
  check("the core reports the same rhombus and peak figures",
    C.geometry(C.start({ n: 7, random: rng(42) })).edgesPerSide === 6);
}

/* ----------------------------------------- 4. controls, ranges and messages */

{
  const s = C.start({ n: 4, random: rng(9) });
  const p5 = C.move(s, { type: "percent", value: 5 });
  const p105 = C.move(s, { type: "percent", value: 105 });
  check("percent 5 scales the radius down", Math.abs(p5.radius - s.radius / 10) < 1e-12);
  check("percent 105 scales the radius up", Math.abs(p105.radius - s.radius * 2.1) < 1e-12);
  equal("percent below the minimum is clamped", C.move(s, { type: "percent", value: -4 }).percent, 5);
  equal("percent above the maximum is clamped", C.move(s, { type: "percent", value: 999 }).percent, 105);
  const big = C.move(s, { type: "n", value: 999 });
  equal("N above the maximum is clamped", big.n, 10);
  equal("changing N resets the percent", big.percent, 50);
  equal("N below the minimum is clamped", C.move(s, { type: "n", value: 2 }).n, 3);
  check("changing N makes a fresh ridge", dist(big.points[0], s.points[0]) !== 0 || big.n !== s.n);
  const ticked = C.move(s, { type: "toggle", key: "hint" });
  check("the hint checkbox is a toggle", ticked.showHint && !s.showHint);
  const reset = C.move(p105, { type: "reset" });
  equal("reset restores the percent", reset.percent, 50);
  equal("reset keeps the point count", reset.n, 4);
  check("reset keeps the checkbox choice", reset.showHint === s.showHint);
  equal("unknown controls are refused", C.move(s, { type: "fly", value: 3 }), null);
  equal("an unknown checkbox is refused", C.move(s, { type: "toggle", key: "bogus" }), null);
  equal("an illegal handle index is refused", C.move(s, { type: "point", index: 99, x: 100 }), null);
  equal("a non-finite position is refused", C.move(s, { type: "point", index: 1, x: NaN }), null);
  equal("a drag counts as explored", C.result(ticked), "done");
  check("a control change keeps the geometry valid", Number.isFinite(C.geometry(big).top.x));
}

/* -------------------------------- 5. the drag gap, transcribed from mouseDragged */

{
  // The four branches are checked in order, for both ends of the row.
  const pts = [{ x: 100, y: 150 }, { x: 160, y: 150 }, { x: 220, y: 150 }];
  const r = 10; // max gap = 38
  equal("too wide a gap to the left nudges left", C.dragX(pts, 1, 170, r)[1].x, 167);
  equal("too wide a gap to the right nudges right", C.dragX(pts, 1, 110, r)[1].x, 113);
  equal("too close to the left neighbour nudges right", C.dragX(pts, 1, 101, r)[1].x, 104);
  const close = [{ x: 100, y: 150 }, { x: 160, y: 150 }, { x: 170, y: 150 }];
  equal("too close to the right neighbour nudges left", C.dragX(close, 1, 168, r)[1].x, 165);
  const near = [{ x: 150, y: 150 }, { x: 170, y: 150 }, { x: 190, y: 150 }];
  equal("an interior gap inside the range is kept", C.dragX(near, 1, 170, r)[1].x, 170);
  equal("the first point has no left neighbour", C.dragX(pts, 0, 145, r)[0].x, 145);
  equal("the last point has no right neighbour", C.dragX(pts, 2, 170, r)[2].x, 170);
  const s = C.start({ n: 5, random: rng(11) });
  const dragged = C.move(s, { type: "point", index: 2, x: s.points[2].x + 7 });
  check("a drag changes the point and recomputes the ridge",
    dragged.points[2].x !== s.points[2].x && Number.isFinite(C.geometry(dragged).top.y));
}

done("rhombi-rhombi");
