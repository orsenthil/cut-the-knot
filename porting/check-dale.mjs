#!/usr/bin/env node
"use strict";

/*
 * Logic test for dale/dale-core.js.
 *
 *   node porting/check-dale.mjs
 *
 * Four parts:
 *  1. the opening picture (a = b = 1.8, c = 2), refused drags, and the
 *     picture's edges;
 *  2. a second, literal transcription of the applet's UpdateRelatedDots
 *     switch — it sets only the coordinates that switch sets, where the
 *     core rebuilds all six points from a, b and c — compared with the
 *     core for every dot, over a grid of starting positions and drag
 *     targets;
 *  3. the claimed concurrency: for positive a, b, c an independent
 *     point Q = ((abc+1)/(a+bc), (ab+c)/(a+bc)) lies on all three
 *     joining segments, at the fractions a/(a+bc) and bc/(a+bc);
 *  4. the claim's edges for general non-zero a, b, c: Q still lies on
 *     the three joining lines when a+bc is not 0, but it can lie
 *     outside the segments, and when a+bc = 0 the three lines are
 *     parallel, with no finite common point. A pair of dots can also
 *     coincide (a = b = 1 and the like), shrinking that segment to
 *     the point Q itself.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("dale/dale-core.js", "DaleCore");
const rand = rng(20261210);

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol = 1e-9) =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const samePoint = (p, q) => close(p.x, q.x, 1e-9) && close(p.y, q.y, 1e-9);

/* Distance from q to the infinite line through p1, p2 (Infinity if p1 = p2). */
function distToLine(q, p1, p2) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy);
  if (!len) return Infinity;
  return Math.abs(dy * q.x - dx * q.y + p2.x * p1.y - p2.y * p1.x) / len;
}

/* Parameter of q along p1 -> p2 (null for a collapsed pair). */
function along(q, p1, p2) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  if (dx === 0 && dy === 0) return null;
  return Math.abs(dx) >= Math.abs(dy) ? (q.x - p1.x) / dx : (q.y - p1.y) / dy;
}

/* ------------------------------------------------------------ 1. the basics */

{
  const s = C.start({});
  check("an illustration is never over", C.result(s) === null);
  equal("the opening numbers are a = b = 1.8, c = 2", [s.a, s.b, s.c], [1.8, 1.8, 2]);
  const want = [
    { x: 1.8, y: 1 / 1.8 }, { x: 1 / 1.8, y: 1.8 }, { x: 3.6, y: 1.8 },
    { x: 1 / 3.6, y: 1 / 1.8 }, { x: 1 / 1.8, y: 2 / 1.8 }, { x: 1.8, y: 0.9 },
  ];
  check("the opening points are the six intersections",
    s.points.length === 6 && s.points.every((p, i) => samePoint(p, want[i])),
    JSON.stringify(s.points));

  const q = C.meetPoint(s);
  check("the opening meeting point is Q",
    q && close(q.x, 7.48 / 5.4, 1e-12) && close(q.y, 5.24 / 5.4, 1e-12), JSON.stringify(q));

  const moved = C.dragPoint(s, 5, { x: 2.4, y: 1.2 });
  check("dragging dot 6 to (2.4, 1.2) gives a = 2.4 and c = 2, b unchanged",
    moved && close(moved.a, 2.4) && close(moved.b, 1.8) && close(moved.c, 2) &&
    samePoint(moved.points[5], { x: 2.4, y: 1.2 }));
  check("a drag does not change the position it started from",
    s.a === 1.8 && samePoint(s.points[5], { x: 1.8, y: 0.9 }));

  check("refused drags give null",
    C.dragPoint(s, -1, { x: 1, y: 1 }) === null &&
    C.dragPoint(s, 6, { x: 1, y: 1 }) === null &&
    C.dragPoint(s, 0, { x: 0, y: 1 }) === null &&
    C.dragPoint(s, 0, { x: 1, y: -0.5 }) === null &&
    C.dragPoint(s, 0, { x: C.X_MAX + 0.1, y: 1 }) === null &&
    C.dragPoint(s, 0, { x: 1, y: C.Y_MAX + 0.1 }) === null &&
    C.dragPoint(s, 0, { x: NaN, y: 1 }) === null &&
    C.dragPoint(s, 0, null) === null &&
    C.dragPoint(null, 0, { x: 1, y: 1 }) === null);
  check("the picture's edges: inside counts, on an axis does not",
    C.eligible({ x: C.X_MAX, y: C.Y_MAX }) && C.eligible({ x: 0.01, y: 0.01 }) &&
    !C.eligible({ x: 0, y: 1 }) && !C.eligible({ x: 1, y: 0 }));
  check("start({}) with a zero or missing number falls back to the opening picture",
    C.start({ a: 0, b: 2, c: 3 }).a === 1.8 && C.start({ a: 2 }).b === 1.8);
}

/* ------------------------------------- 2. a second transcription, in full */

/*
 * UpdateRelatedDots, literally: dot `index` has been put at p, then
 * only the coordinates that dot's case sets are set. Coordinates are
 * maths coordinates throughout (the pixel conversion cancels out).
 */
function literalDrag(points, index, p) {
  const d = points.map((q) => ({ x: q.x, y: q.y }));
  d[index] = { x: p.x, y: p.y };
  let a, b, c;
  switch (index) {
    case 0: // dot 1 dragged
      a = d[0].x; b = d[1].y; c = d[4].y / d[4].x;
      d[0].y = 1 / b;
      d[1].x = 1 / a;
      d[4].x = 1 / a; d[4].y = c / a;
      d[5].x = a; d[5].y = a / c;
      break;
    case 1: // dot 2 dragged
      a = 1 / d[1].x; b = 1 / d[0].y; c = d[4].y / d[4].x;
      d[0].x = a;
      d[1].y = b;
      d[4].x = 1 / a; d[4].y = c / a;
      d[5].x = a; d[5].y = a / c;
      break;
    case 2: // dot 3 dragged
      a = d[0].x; b = d[2].y; c = d[4].y / d[4].x;
      d[0].y = 1 / b;
      d[1].y = b;
      d[2].x = b * c;
      d[3].x = 1 / b / c; d[3].y = 1 / b;
      break;
    case 3: // dot 4 dragged
      a = d[0].x; b = 1 / d[3].y; c = d[4].y / d[4].x;
      d[0].y = 1 / b;
      d[1].y = b;
      d[2].x = b * c; d[2].y = b;
      d[3].x = 1 / b / c;
      break;
    case 4: // dot 5 dragged
      a = 1 / d[4].x; b = d[1].y; c = d[4].y / d[4].x;
      d[0].x = a;
      d[1].x = 1 / a;
      d[2].x = b * c;
      d[3].x = 1 / b / c;
      d[5].x = a; d[5].y = a / c;
      break;
    default: // dot 6 dragged
      a = d[5].x; b = d[1].y; c = d[5].x / d[5].y;
      d[0].x = a;
      d[1].x = 1 / a;
      d[2].x = b * c;
      d[3].x = 1 / b / c;
      d[4].x = 1 / a; d[4].y = c / a;
      break;
  }
  return { points: d, a, b, c };
}

{
  const starts = [];
  for (const a of [0.5, 1, 1.8, 2.5]) for (const b of [0.6, 1.4, 2.2]) for (const c of [0.5, 1, 2, 3]) {
    starts.push(C.start({ a, b, c }));
  }
  const targets = [];
  for (const x of [0.2, 0.5, 1, 1.7, 3, 4.4]) for (const y of [0.2, 0.6, 1.3, 2.6]) {
    targets.push({ x, y });
  }
  const names = ["dot 1", "dot 2", "dot 3", "dot 4", "dot 5", "dot 6"];
  for (let index = 0; index < 6; index++) {
    let tried = 0, bad = 0;
    for (const s of starts) {
      for (const p of targets) {
        const mine = C.dragPoint(s, index, p);
        const theirs = literalDrag(s.points, index, p);
        tried++;
        const ok = mine && mine.points.every((q, i) => samePoint(q, theirs.points[i])) &&
          close(mine.a, theirs.a) && close(mine.b, theirs.b) && close(mine.c, theirs.c);
        if (!ok) bad++;
      }
    }
    check(`dragging ${names[index]}: the core matches the literal switch (${tried} drags)`,
      bad === 0, `bad=${bad}`);
  }
}

/* ------------------------------------- 3. the concurrency, for a, b, c > 0 */

/* Q built from scratch here, not taken from the core. */
const analyticQ = (a, b, c) => ({
  x: (a * b * c + 1) / (a + b * c),
  y: (a * b + c) / (a + b * c),
});

function onAllSegments(a, b, c) {
  const pts = C.pointsFrom(a, b, c);
  const Q = analyticQ(a, b, c);
  for (const i of [0, 2, 4]) {
    // A collapsed pair is a single point, and Q must be that point.
    if (dist(pts[i], pts[i + 1]) === 0) {
      if (dist(Q, pts[i]) > 1e-9) return false;
      continue;
    }
    if (distToLine(Q, pts[i], pts[i + 1]) > 1e-7 * Math.max(1, dist(pts[i], pts[i + 1]))) return false;
    const t = along(Q, pts[i], pts[i + 1]);
    if (t !== null && (t < -1e-9 || t > 1 + 1e-9)) return false;
  }
  return samePoint(C.meetPoint(C.start({ a, b, c })), Q);
}

{
  const vals = [0.2, 0.5, 1, 1.8, 3, 5];
  let bad = 0, tried = 0;
  for (const a of vals) for (const b of vals) for (const c of vals) {
    tried++;
    if (!onAllSegments(a, b, c)) bad++;
  }
  check(`for positive a, b, c on a ${vals.length}^3 grid, Q lies on all three segments (${tried} cases)`,
    bad === 0, `bad=${bad}`);

  let badR = 0;
  for (let t = 0; t < 800; t++) {
    const a = 10 ** (rand() * 2.4 - 1.2), b = 10 ** (rand() * 2.4 - 1.2), c = 10 ** (rand() * 2.4 - 1.2);
    if (!onAllSegments(a, b, c)) badR++;
  }
  check("for positive a, b, c drawn at random (800 cases), Q lies on all three segments",
    badR === 0, `bad=${badR}`);

  let badT = 0, seen = 0;
  for (const a of vals) for (const b of vals) for (const c of vals) {
    const pts = C.pointsFrom(a, b, c), Q = analyticQ(a, b, c), d = a + b * c;
    const expect = [a / d, (b * c) / d, (b * c) / d];
    for (let k = 0; k < 3; k++) {
      const t = along(Q, pts[2 * k], pts[2 * k + 1]);
      if (t === null) continue; // a collapsed pair has no fraction to read off
      seen++;
      if (!close(t, expect[k], 1e-9)) badT++;
    }
  }
  check(`the fractions along the segments are a/(a+bc) and bc/(a+bc) (${seen} readings)`,
    badT === 0, `bad=${badT}`);

  // Each pair collapses for positive values only at 1s, and then Q is
  // the single point the pair collapses to.
  const collapsed = [
    [{ a: 1, b: 1, c: 2.5 }, 0], [{ a: 3, b: 1, c: 1 }, 2], [{ a: 1, b: 2, c: 1 }, 4],
  ];
  let okCollapsed = true;
  for (const [{ a, b, c }, pair] of collapsed) {
    const pts = C.pointsFrom(a, b, c), Q = analyticQ(a, b, c);
    if (dist(pts[pair], pts[pair + 1]) > 1e-12) okCollapsed = false;
    if (!samePoint(Q, pts[pair])) okCollapsed = false;
    for (const i of [0, 2, 4]) {
      if (distToLine(Q, pts[i], pts[i + 1]) > 1e-9) {
        if (dist(Q, pts[i]) > 1e-9) okCollapsed = false;
      }
    }
  }
  check("a collapsed pair (two 1s) shrinks to Q itself, and the other segments still pass through Q",
    okCollapsed);
}

/* ------------------------------------- 4. general non-zero a, b, c: the edges */

{
  const vals = [-3, -2, -1, -0.5, 0.5, 1, 2, 3];
  let tried = 0, bad = 0;
  for (const a of vals) for (const b of vals) for (const c of vals) {
    if (a + b * c === 0) continue;
    const pts = C.pointsFrom(a, b, c), Q = analyticQ(a, b, c);
    tried++;
    for (const i of [0, 2, 4]) {
      const dLine = distToLine(Q, pts[i], pts[i + 1]);
      const scale = Math.max(1, dist(pts[i], pts[i + 1]), Math.hypot(Q.x, Q.y));
      // A collapsed pair has no line; then Q must be its single point.
      const ok = dLine <= 1e-7 * scale || dist(Q, pts[i]) <= 1e-9 * scale;
      if (!ok) bad++;
    }
  }
  check(`when a+bc is not 0, Q lies on all three joining lines for general non-zero a, b, c (${tried} grid cases)`,
    bad === 0 && tried > 400, `bad=${bad} tried=${tried}`);

  // ...but on the lines is not on the segments once signs are mixed.
  {
    const a = 2, b = 1, c = -3;
    const pts = C.pointsFrom(a, b, c), Q = analyticQ(a, b, c);
    const ts = [0, 2, 4].map((i) => along(Q, pts[i], pts[i + 1]));
    check("a = 2, b = 1, c = -3: Q = (5, 1) is on the three lines but outside all three segments",
      samePoint(Q, { x: 5, y: 1 }) && ts.every((t) => t !== null && (t < 0 || t > 1)),
      `t=${ts.join(",")}`);
  }

  // When a + bc = 0 there is no finite Q: the joining lines are parallel.
  const parallel = (a, b, c) => {
    const pts = C.pointsFrom(a, b, c);
    const dirs = [0, 2, 4].map((i) => ({ x: pts[i + 1].x - pts[i].x, y: pts[i + 1].y - pts[i].y }));
    return dirs.every((d) => Math.hypot(d.x, d.y) > 0) &&
      dirs.every((d) => Math.abs(d.x * dirs[0].y - d.y * dirs[0].x) <=
        1e-9 * Math.hypot(d.x, d.y) * Math.hypot(dirs[0].x, dirs[0].y));
  };
  let badP = 0, triedP = 0;
  for (const a of vals) for (const b of vals) {
    const c = -a / b;
    if (!Number.isFinite(c) || c === 0) continue;
    const pts = C.pointsFrom(a, b, c);
    const anyCollapsed = [0, 2, 4].some((i) => dist(pts[i], pts[i + 1]) === 0);
    if (anyCollapsed) continue;
    triedP++;
    if (!parallel(a, b, c)) badP++;
    // And the three lines are not all one coincident line: at least
    // one later dot stays off line 1-2. (When b is ±1, lines 1-2 and
    // 3-4 coincide on y = b; when a is ±1, lines 1-2 and 5-6 coincide
    // on x = a; the remaining line is a distinct parallel.)
    if (distToLine(pts[3], pts[0], pts[1]) <= 1e-9 &&
        distToLine(pts[5], pts[0], pts[1]) <= 1e-9) badP++;
  }
  check(`when a+bc = 0 the three joining lines are parallel and not coincident (${triedP} cases)`,
    badP === 0 && triedP > 30, `bad=${badP} tried=${triedP}`);
  check("meetPoint is null exactly in that parallel case",
    C.meetPoint(C.start({ a: 2, b: 1, c: -2 })) === null &&
    C.meetPoint(C.start({ a: 2, b: 1, c: -3 })) !== null);
}

done("dale");
