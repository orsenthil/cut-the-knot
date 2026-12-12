#!/usr/bin/env node
"use strict";

/*
 * Logic test for poncelet/poncelet-core.js.
 *
 *   node porting/check-poncelet.mjs
 *
 * The core is a transcription of PonceletCanvas and of the GeoSDoub steps it
 * uses (GetParallelTo, NearestPoint, reflection). This file writes the same
 * construction a second time with different algebra - every point is an angle
 * on the circle, and the other end of a parallel chord from angle t is simply
 * 2*phi - t - PI - and compares the two over the whole parameter space: every
 * n from 3 to 34, every draggable index, several drag positions, in both
 * polygons and in both modes. It then checks the page's claim numerically:
 * with n-1 pairs of sides parallel, the last pair is parallel for even n and
 * of equal length for odd n.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poncelet/poncelet-core.js", "PonceletCore");

const CIRCLE = { x: 180, y: 130, r: 105 };
const TAU = Math.PI * 2;

/* ---------------------------------------------------- second transcription */

const angleOf = (circle, p) => Math.atan2(p.y - circle.y, p.x - circle.x);
const pointAt = (circle, a) => ({
  x: circle.x + circle.r * Math.cos(a),
  y: circle.y + circle.r * Math.sin(a),
});
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const near = (p, q, tol = 1e-9) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;

/** Chord length on the unit circle between angles a and b, up to 2r. */
const chord = (a, b) => Math.abs(Math.sin(norm(b - a) / 2));

/** Chords (t,t2) and (u,u2) are parallel exactly when the angle sums match. */
const parallelByAngles = (t, t2, u, u2) => Math.abs(norm(t + t2 - u - u2)) < 1e-9;

/** Other end of the chord from angle t parallel to the chord u->u2. */
function altChordEnd(circle, p, a, b) {
  const t = angleOf(circle, p);
  const phi = Math.atan2(b.y - a.y, b.x - a.x);
  return pointAt(circle, 2 * phi - t - Math.PI);
}

/** ManualUpdate, in angles: A[i+1] = B[i] + B[i+1] - A[i]. */
function altAuto(A, B, index) {
  const a = A.map((p) => angleOf(CIRCLE, p));
  const b = B.map((p) => angleOf(CIRCLE, p));
  const n = a.length;
  for (let i = index; i < n - 1; i++) a[i + 1] = b[i] + b[i + 1] - a[i];
  for (let i = index; i > 0; i--) a[i - 1] = b[i] + b[i - 1] - a[i];
  return a.map((x) => pointAt(CIRCLE, x));
}

/** ManualUpdateOfOther, in angles: B[index] = A[j] + A[index] - B[j]. */
function altManual(A, B, index) {
  const a = A.map((p) => angleOf(CIRCLE, p));
  const b = B.map((p) => angleOf(CIRCLE, p));
  const n = a.length;
  const j = index === 0 ? 1 : (index - 1 + n) % n;
  b[index] = a[j] + a[index] - b[j];
  return b.map((x) => pointAt(CIRCLE, x));
}

const allNear = (list, alt) => list.every((p, i) => near(p, alt[i]));

/* ------------------------------------------------------ 1. the start state */

{
  const s = C.start();
  equal("default n is the applet's 5", s.n, 5);
  equal("both polygons start with n corners", [s.points.length, s.second.length], [5, 5]);
  check("the two polygons start on top of each other",
    s.points.every((p, i) => near(p, s.second[i])));
  check("every starting corner lies on the circle",
    s.points.every((p) => Math.abs(Math.hypot(p.x - CIRCLE.x, p.y - CIRCLE.y) - CIRCLE.r) < 1e-9));
  equal("n below the applet's minimum is clamped to 3", C.start({ n: 2 }).n, C.MIN_N);
  equal("n above the applet's maximum is clamped to 34", C.start({ n: 40 }).n, C.MAX_N);
  equal("the applet's range is 3..34", [C.MIN_N, C.MAX_N], [3, 34]);
  const regular = C.pairs(C.start({ n: 7 }));
  check("a regular start has every pair parallel and equal",
    regular.every((p) => p.parallel && p.equal));
  check("auto update is on at the start, as the applet's checkbox is", C.start().auto === true);
}

/* ------------------------------- 2. the same points as the angle algebra */

{
  let drags = 0, worst = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const base = C.start({ n, circle: CIRCLE });
    const manual = C.setAuto(base, false);
    for (let index = 0; index < n; index++) {
      for (const offset of [-1.9, -0.4, 0.8, 2.5]) {
        const target = pointAt(CIRCLE, -Math.PI / 2 + offset + (index * TAU) / n);
        const clamped = C.clampToCircle(CIRCLE, target);
        for (const which of ["points", "second"]) {
          const A = (which === "points" ? base.points : base.second).map((p) => ({ x: p.x, y: p.y }));
          const B = which === "points" ? base.second : base.points;
          A[index] = clamped;
          drags++;
          // Auto update: the dragged polygon is rebuilt against the other.
          const auto = C.drag(base, which, index, target);
          const altA = altAuto(A, B, index);
          const gotA = which === "points" ? auto.points : auto.second;
          for (let i = 0; i < n; i++) {
            worst = Math.max(worst, Math.hypot(gotA[i].x - altA[i].x, gotA[i].y - altA[i].y));
          }
          // Manual update: one corner of the other polygon follows.
          const man = C.drag(manual, which, index, target);
          const altB = altManual(A, B, index);
          const gotB = which === "points" ? man.second : man.points;
          for (let i = 0; i < n; i++) {
            worst = Math.max(worst, Math.hypot(gotB[i].x - altB[i].x, gotB[i].y - altB[i].y));
          }
        }
      }
    }
  }
  let expected = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) expected += n;
  check("auto and manual updates agree with the angle transcription everywhere",
    worst < 1e-9, `worst point error ${worst} over ${drags} drags`);
  check("the comparison covered every n, index and mode", drags === 4 * 2 * expected);
}

/* ------------------------- 3. the page's claim after every possible drag */

{
  let cases = 0, bad = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const base = C.start({ n, circle: CIRCLE });
    for (let index = 0; index < n; index++) {
      const moved = C.drag(base, "points", index, pointAt(CIRCLE, 0.37 + index));
      const stats = C.pairs(moved);
      cases++;
      // Every pair except (n-1, 0) was forced parallel by the construction.
      for (let i = 0; i < n - 1; i++) if (!stats[i].parallel) bad++;
      const last = stats[n - 1];
      if (n % 2 === 0) {
        if (!last.parallel) bad++;
      } else {
        if (!last.equal) bad++;
        if (last.parallel) bad++;
      }
      if (moved.points.some((p) =>
        Math.abs(Math.hypot(p.x - CIRCLE.x, p.y - CIRCLE.y) - CIRCLE.r) > 1e-9)) bad++;
    }
  }
  check("for every n and drag: n-1 pairs parallel, last parallel (even) or equal (odd)",
    bad === 0, `${cases} drags, ${bad} failures`);
}

/* ---------------- 4. the claim on its own, with no applet construction */

{
  const rand = rng(7);
  let even = 0, odd = 0, bad = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let trial = 0; trial < 5; trial++) {
      const A = Array.from({ length: n }, () => rand() * TAU);
      const B = [A[0] + 0.7];
      for (let i = 0; i < n - 1; i++) B[i + 1] = A[i] + A[i + 1] - B[i];
      const sumsMatch = Math.abs(norm(A[0] + A[n - 1] - B[0] - B[n - 1])) < 1e-9;
      const lengthsMatch = Math.abs(chord(A[0], A[n - 1]) - chord(B[0], B[n - 1])) < 1e-9;
      if (n % 2 === 0) {
        even++;
        if (!sumsMatch) bad++;
      } else {
        odd++;
        if (!lengthsMatch) bad++;
        if (sumsMatch) bad++; // delta = 0.7, so 2*delta is not a full turn
      }
    }
  }
  check("the page's theorem holds on random polygons: parallel for even n", even > 0 && bad === 0,
    `${even} even cases, ${odd} odd cases, ${bad} failures`);
}

/* ------------------------------ 5. one chord step against the angle form */

{
  const rand = rng(11);
  let worst = 0;
  for (let i = 0; i < 500; i++) {
    const p = pointAt(CIRCLE, rand() * TAU);
    const a = { x: rand() * 360, y: rand() * 260 };
    const b = { x: rand() * 360, y: rand() * 260 };
    const got = C.chordEnd(CIRCLE, p, a, b);
    const alt = altChordEnd(CIRCLE, p, a, b);
    worst = Math.max(worst, Math.hypot(got.x - alt.x, got.y - alt.y));
    if (Math.abs(Math.hypot(got.x - CIRCLE.x, got.y - CIRCLE.y) - CIRCLE.r) > 1e-9) worst = Infinity;
  }
  check("the chord step agrees with 2*phi - t - PI and stays on the circle",
    worst < 1e-9, `worst error ${worst}`);
}

/* ------------------------------------------- 6. dragging, modes and reset */

{
  const base = C.start({ n: 5, circle: CIRCLE });
  const off = C.drag(base, "points", 0, { x: 500, y: 500 });
  check("a dragged corner is projected back onto the circle",
    Math.abs(Math.hypot(off.points[0].x - CIRCLE.x, off.points[0].y - CIRCLE.y) - CIRCLE.r) < 1e-9);
  check("the position is not changed in place", base.points[0].y !== off.points[0].y);
  check("an index outside the polygon is refused", C.drag(base, "points", 5, { x: 1, y: 1 }) === null);
  check("an unknown polygon is refused", C.drag(base, "other", 0, { x: 1, y: 1 }) === null);
  check("a missing point is refused", C.drag(base, "points", 0, null) === null);

  const manual = C.setAuto(base, false);
  check("setAuto turns the mode off without touching the points",
    manual.auto === false && manual.points.every((p, i) => near(p, base.points[i])));
  const moved = C.drag(manual, "points", 2, pointAt(CIRCLE, 1.1));
  const j = 1;
  const a2 = angleOf(CIRCLE, moved.points[j]), a3 = angleOf(CIRCLE, moved.points[2]);
  const b2 = angleOf(CIRCLE, moved.second[j]), b3 = angleOf(CIRCLE, moved.second[2]);
  check("in manual mode only the matching corner of the other polygon moves",
    parallelByAngles(a2, a3, b2, b3) &&
    moved.points.every((p, i) => i === 2 || near(p, manual.points[i])));

  const six = C.setN(base, 6);
  equal("setN rebuilds both polygons with the new count", [six.n, six.points.length, six.second.length], [6, 6, 6]);
  check("setN keeps the circle and the mode",
    six.circle.r === CIRCLE.r && six.auto === base.auto);
  check("setN clamps like the spinner", C.setN(base, 1).n === 3 && C.setN(base, 99).n === 34);
}

done("poncelet");
