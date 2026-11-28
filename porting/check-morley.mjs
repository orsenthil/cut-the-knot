#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley/morley-core.js.
 *
 *   1. A second transcription of MorleyCanvas.FormIntersects and of the
 *      GeoSDoub helpers it calls, written straight from javap, compared with
 *      the core over every n (3..30) and many triangles, including the
 *      applet's own random ResetAngles.
 *   2. The page's claims: n=3 gives an equilateral triangle; n>3 generally
 *      does not; the smallest angle stays above 35 degrees (and above 53 for
 *      n=4); the three families of lines are concurrent for every n and their
 *      meeting points are in general distinct.
 *   3. The applet's options and edges: n clamped to 3..30, dragging refused
 *      outside the canvas, the Reset button keeping n but replacing the
 *      triangle, radio buttons keeping the triangle, and the NaN behaviour of
 *      GeoSDoub.Intersect on near-parallel lines.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley/morley-core.js", "MorleyCore");

/* ---------------------------------------------------------------------------
 * The second transcription.  No call into the core: line coefficients and
 * rotations are written out again from the applet's bytecode.
 * ------------------------------------------------------------------------- */

const A = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const L = (p, q) => Math.sqrt(A(p, q));

/** GeoSDoub.ComputeAngle, javap lines 0..42. */
function appletAngle(o, p, q) {
  const top = A(o, p) + A(o, q) - A(p, q);
  return Math.acos(top / 2 / L(o, p) / L(o, q));
}

/** GeoSDoub.FindOrientation, javap lines 0..59. */
function appletOrientation(o, p, q) {
  const signed = q.x * (o.y - p.y) + q.y * (p.x - o.x)
    + o.x * p.y - p.x * o.y;
  return signed > 0 ? 1 : -1;
}

/** GeoSDoub.Rotate, javap lines 0..95. */
function appletRotate(o, p, angle, sign) {
  const cos = Math.cos(angle), sin = Math.sin(angle) * sign;
  return {
    x: o.x + cos * (p.x - o.x) - sin * (p.y - o.y),
    y: o.y + sin * (p.x - o.x) + cos * (p.y - o.y),
  };
}

/** GeoSDoub.Intersect(DoubPoint x4), javap lines 0..177, including |det|<1. */
function appletIntersect(p, q, r, s) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
  const det = b * d - e * a;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (e * c - b * f) / det, y: (a * f - d * c) / det };
}

/** MorleyCanvas.FormIntersects, javap lines 0..439, with its six rays. */
function appletForm(vertices, n) {
  const v = vertices;
  const a0 = appletAngle(v[0], v[1], v[2]);
  const a1 = appletAngle(v[1], v[2], v[0]);
  const a2 = appletAngle(v[2], v[0], v[1]);
  const one = 1 / n, s = appletOrientation(v[0], v[1], v[2]);
  const ray = [];
  ray[0] = appletRotate(v[0], v[1], a0 * one, s);
  ray[1] = appletRotate(v[0], v[2], a0 * one, -s);
  ray[2] = appletRotate(v[1], v[2], a1 * one, s);
  ray[3] = appletRotate(v[1], v[0], a1 * one, -s);
  ray[4] = appletRotate(v[2], v[0], a2 * one, s);
  ray[5] = appletRotate(v[2], v[1], a2 * one, -s);
  return {
    rays: ray,
    morley: [
      appletIntersect(v[0], ray[0], v[1], ray[3]),
      appletIntersect(v[1], ray[2], v[2], ray[5]),
      appletIntersect(v[2], ray[4], v[0], ray[1]),
    ],
    spurious: [
      appletIntersect(v[0], ray[0], v[2], ray[5]),
      appletIntersect(v[1], ray[2], v[0], ray[1]),
      appletIntersect(v[2], ray[4], v[1], ray[3]),
    ],
    angles: [a0, a1, a2],
  };
}

/** MorleyCanvas.ResetAngles, javap lines 0..174. */
function appletRandomVertices(rand) {
  const radius = Math.min(C.WIDTH, C.HEIGHT) * 2 / 5;
  const out = [];
  for (let i = -1; i <= 1; i++) {
    const theta = (2 * Math.PI / 3) * i + (Math.PI / 8) * rand() - Math.PI / 4;
    out.push({
      x: C.CENTER.x + radius * Math.cos(theta),
      y: C.CENTER.y + radius * Math.sin(theta),
    });
  }
  return out;
}

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const samePoint = (p, q, eps = 1e-9) => close(p.x, q.x, eps) && close(p.y, q.y, eps);
const sameList = (a, b, eq) => a.length === b.length && a.every((x, i) => eq(x, b[i]));
const deg = (rad) => (rad * 180) / Math.PI;

/* ------------------------------------------------ 1. the core vs the applet */

{
  let cases = 0, worstRay = 0, worstPoint = 0, worstAngle = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    const triangles = [];
    for (let k = 0; k < 24; k++) {
      triangles.push(appletRandomVertices(rng(n * 1000 + k + 1)));
    }
    // A scalene, a very flat and a nearly right triangle at every n.
    triangles.push([
      { x: 30, y: 210 }, { x: 370, y: 40 }, { x: 190, y: 20 },
    ]);
    triangles.push([
      { x: 20, y: 125 }, { x: 380, y: 124 }, { x: 200, y: 130 },
    ]);
    triangles.push([
      { x: 100, y: 220 }, { x: 320, y: 220 }, { x: 100, y: 30 },
    ]);
    for (const vertices of triangles) {
      const state = C.start({ n, vertices, mode: "cevians", showAngles: true });
      const mine = C.derive(state);
      const theirs = appletForm(vertices, n);
      for (let i = 0; i < 6; i++) {
        worstRay = Math.max(worstRay, Math.hypot(
          mine.rays[i].x - theirs.rays[i].x, mine.rays[i].y - theirs.rays[i].y));
      }
      for (const key of ["morley", "spurious"]) {
        for (let i = 0; i < 3; i++) {
          worstPoint = Math.max(worstPoint, Math.hypot(
            mine[key][i].x - theirs[key][i].x, mine[key][i].y - theirs[key][i].y));
        }
      }
      for (let i = 0; i < 3; i++) {
        worstAngle = Math.max(worstAngle, Math.abs(mine.angles[i] - theirs.angles[i]));
      }
      check(`n=${n}: core matches the applet's rays, intersections and angles`,
        sameList(mine.rays, theirs.rays, samePoint)
        && sameList(mine.morley, theirs.morley, samePoint)
        && sameList(mine.spurious, theirs.spurious, samePoint)
        && sameList(mine.angles, theirs.angles, (a, b) => close(a, b)));
      cases++;
    }
  }
  check(`second transcription compared over ${cases} configurations`,
    cases === 28 * 27 && worstRay === 0 && worstPoint === 0 && worstAngle === 0,
    `worst ray ${worstRay}, point ${worstPoint}, angle ${worstAngle}`);

  // The four ShowDiagonals families and the red meeting point, mode by mode.
  let familyCases = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    const state = C.start({ n, rng: rng(7000 + n), extras: true });
    const g = appletForm(state.vertices, n);
    const fam = C.families(state);
    const expected = {
      diagonals: [[g.morley[0], g.spurious[1]], [g.morley[1], g.spurious[2]], [g.morley[2], g.spurious[0]]],
      cevians: [[g.morley[0], state.vertices[2]], [g.morley[1], state.vertices[0]], [g.morley[2], state.vertices[1]]],
      funny: [[state.vertices[0], g.spurious[2]], [state.vertices[1], g.spurious[0]], [state.vertices[2], g.spurious[1]]],
    };
    for (const mode of ["diagonals", "cevians", "funny"]) {
      check(`n=${n}: ${mode} lines are the applet's lines`,
        sameList(fam[mode], expected[mode], (pair, exp) => samePoint(pair[0], exp[0]) && samePoint(pair[1], exp[1])));
      const withMode = C.setMode(state, mode);
      const a = fam[mode], p = C.meetingPoint(withMode);
      const q = appletIntersect(a[0][0], a[0][1], a[1][0], a[1][1]);
      check(`n=${n}: ${mode} meeting point matches the applet`, samePoint(p, q));
      familyCases++;
    }
  }
  check("all three modes checked at every n", familyCases === 28 * 3);
}

/* ------------------------------------- 2. the page's claims, checked widely */

{
  // Page claim: adjacent trisectors always cut out an equilateral triangle.
  let tris = 0, worstSide = 0, worstAngleSpread = 0;
  for (let k = 0; k < 120; k++) {
    const state = C.start({ n: 3, rng: rng(20000 + k) });
    const sides = C.sideLengths(state);
    const ang = C.displayAngles(state);
    const spread = Math.max(...ang) - Math.min(...ang);
    worstSide = Math.max(worstSide, Math.max(...sides) - Math.min(...sides));
    worstAngleSpread = Math.max(worstAngleSpread, spread);
    check(`random triangle ${k}: Morley triangle is equilateral`,
      spread < 1e-7 && Math.max(...sides) - Math.min(...sides) < 1e-7
      && ang.every((a) => close(a, 60, 1e-7)));
    tris++;
  }
  check("trisector claim checked over many triangles", tris === 120,
    `worst side difference ${worstSide}, angle spread ${worstAngleSpread}`);
}

{
  // The ShowAngles readout always has a + b + c = 180, whatever n is.
  let cases = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    const state = C.start({ n, rng: rng(30000 + n) });
    const ang = C.displayAngles(state);
    check(`n=${n}: the three printed angles add to 180`, close(ang[0] + ang[1] + ang[2], 180, 1e-8));
    cases++;
  }
  check("angle-sum claim checked at every n", cases === 28);
}

{
  // Page claim: replacing 1/3 by 1/n does NOT stay equilateral.  For each
  // n >= 4 find a triangle whose Morley triangle has visibly unequal angles.
  let cases = 0;
  for (let n = 4; n <= C.N_MAX; n++) {
    const state = C.start({
      n,
      vertices: [{ x: 20, y: 125 }, { x: 380, y: 124 }, { x: 200, y: 130 }],
    });
    const ang = C.displayAngles(state);
    check(`n=${n}: the generalisation is not equilateral`,
      Math.max(...ang) - Math.min(...ang) > 10,
      `angles ${ang.map((a) => a.toFixed(3)).join(", ")}`);
    cases++;
  }
  check("non-equilateral claim checked for n = 4..30", cases === 27);
}

{
  // Page claim: the smallest angle is never below 35 degrees (empirically),
  // and for n=4 it is probably above 53.  Sweep triangle shapes by their
  // angles, not just random samples.  The grid stays inside the canvas.
  let minAll = Infinity, minFour = Infinity, shapes = 0;
  for (let aDeg = 2; aDeg <= 176; aDeg += 2) {
    for (let bDeg = 2; bDeg <= 178 - aDeg; bDeg += 2) {
      const a = aDeg * Math.PI / 180, b = bDeg * Math.PI / 180;
      const px = Math.sin(b) * Math.cos(a) / Math.sin(a + b);
      const py = Math.sin(b) * Math.sin(a) / Math.sin(a + b);
      const vertices = [
        { x: 200, y: 125 }, { x: 300, y: 125 },
        { x: 200 + 95 * px, y: 125 - 95 * py },
      ];
      for (let n = 3; n <= C.N_MAX; n++) {
        const smallest = Math.min(...C.displayAngles(C.start({ n, vertices })));
        minAll = Math.min(minAll, smallest);
        if (n === 4) minFour = Math.min(minFour, smallest);
        shapes++;
      }
    }
  }
  check(`smallest Morley angle stays above 35 degrees over ${shapes} cases`,
    minAll > 35, `minimum ${minAll.toFixed(4)} degrees`);
  check("for n=4 the smallest angle stays above 53 degrees",
    minFour > 53, `minimum ${minFour.toFixed(4)} degrees`);
}

{
  // Page claim: all three families are concurrent for every n; their three
  // meeting points are nevertheless distinct.  Check the third line against
  // the intersection of the first two, as ShowDiagonals computes it.
  let worst = 0, distinct = 0, cases = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let k = 0; k < 16; k++) {
      const state = C.start({ n, rng: rng(40000 + n * 100 + k), extras: true });
      const fam = C.families(state);
      const points = [];
      for (const mode of ["diagonals", "cevians", "funny"]) {
        const lines = fam[mode];
        const p = C.intersect(lines[0][0], lines[0][1], lines[1][0], lines[1][1]);
        points.push(p);
        const [u, w] = lines[2];
        const len = Math.hypot(w.x - u.x, w.y - u.y);
        const d = Math.abs((w.x - u.x) * (p.y - u.y) - (w.y - u.y) * (p.x - u.x)) / len;
        worst = Math.max(worst, d);
      }
      const minPair = Math.min(
        Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
        Math.hypot(points[0].x - points[2].x, points[0].y - points[2].y),
        Math.hypot(points[1].x - points[2].x, points[1].y - points[2].y));
      if (minPair > 0.01) distinct++;
      cases++;
    }
  }
  check(`all three line families concurrent in ${cases} configurations`,
    worst < 1e-6, `worst distance ${worst}`);
  check("the three meeting points are in general distinct",
    distinct > 0.9 * cases, `${distinct} of ${cases} had distinct points`);
}

/* ----------------------------- 3. option ranges, reset, drag and degeneracy */

{
  const s = C.start({ n: 3 });
  check("default n is 3", s.n === 3);
  check("default mode is plain", s.mode === "plain");
  check("n below the range is clamped to 3", C.setN(s, 1).n === 3);
  check("n above the range is clamped to 30", C.setN(s, 100).n === 30);
  check("n in the middle is kept", C.setN(s, 17).n === 17);
  check("non-numeric n falls back to the default", C.setN(s, "x").n === 3);
  check("four modes, no fifth", C.MODES.length === 4
    && C.setMode(s, "nonsense") === s && C.setMode(s, "funny").mode === "funny");
  check("changing the mode keeps the vertices",
    sameList(C.setMode(s, "cevians").vertices, s.vertices, samePoint));
  check("changing n keeps the vertices",
    sameList(C.setN(s, 12).vertices, s.vertices, samePoint));
  const options = C.setOption(C.setOption(s, "showAngles", true), "extras", true);
  check("checkboxes keep the vertices",
    options.showAngles && options.extras
    && sameList(options.vertices, s.vertices, samePoint));
  check("no win, loss or done for an illustration", C.result(s) === null);
  check("the applet rejects drags outside the canvas",
    C.moveVertex(s, 0, { x: -5, y: 40 }) === s
    && C.moveVertex(s, 1, { x: 200, y: 260 }) === s
    && C.moveVertex(s, 2, { x: 400, y: 100 }) === s);
  const moved = C.moveVertex(s, 0, { x: 60, y: 70 });
  check("a legal drag moves only that vertex",
    samePoint(moved.vertices[0], { x: 60, y: 70 })
    && sameList(moved.vertices.slice(1), s.vertices.slice(1), samePoint));
  check("an unknown vertex is refused", C.moveVertex(s, 3, { x: 80, y: 80 }) === s);
  const kept = C.setMode(C.setN(s, 21), "funny");
  const fresh = C.reset(kept, rng(999));
  check("Reset replaces the triangle but keeps n and the mode",
    fresh.n === 21 && fresh.mode === "funny"
    && !samePoint(fresh.vertices[0], kept.vertices[0]));
  check("the ResetAngles transcription produces the same starting triangle",
    sameList(fresh.vertices, appletRandomVertices(rng(999)), samePoint));
  check("all generated vertices lie inside the canvas",
    fresh.vertices.every((p) => C.eligible(p.x, p.y)));
  const parallel = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 0.2 }, { x: 100, y: 0.2 });
  const alsoParallel = appletIntersect(
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0.2 }, { x: 100, y: 0.2 });
  check("GeoSDoub.Intersect returns NaN,NaN for |det| < 1",
    Number.isNaN(parallel.x) && Number.isNaN(parallel.y)
    && Number.isNaN(alsoParallel.x) && Number.isNaN(alsoParallel.y));
}

done("morley");
