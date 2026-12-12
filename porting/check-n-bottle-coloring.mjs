#!/usr/bin/env node
"use strict";

/*
 * Logic test for n-bottle-coloring/n-bottle-coloring-core.js.
 *
 *   node porting/check-n-bottle-coloring.mjs
 *
 * The applet is an illustration, not a game, so there is nothing to win. What
 * is checked here:
 *  - the option ranges (N 3..10, percent 0..100) and the radius formula,
 *    over every N and every percent;
 *  - the shape of all 2N-1 rows and that every bottle has the one radius;
 *  - the whole geometry a second time, transcribed literally from the javap
 *    listing of NBottleColoringCanvas (Reset, SetPercent, Compute, the drag
 *    pushes) and GeoSDoub.Intersect, and compared circle by circle over the
 *    whole parameter space;
 *  - the page's claims about the top row: level exactly while adjacent bottom
 *    bottles are at most sqrt(3) diameters apart (unit diameter in the page's
 *    words), and when it tilts, exactly two adjacent top bottles are highest
 *    and there are at most three shelves;
 *  - the Bowler chain: a second transcription of CollectJoins/GrowJoins,
 *    compared for every N and every clickable bottle, and its meaning (one
 *    connected chain from the clicked bottom pair to the top pair, every bold
 *    side joining touching bottles);
 *  - the centre dots and the statement lines.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("n-bottle-coloring/n-bottle-coloring-core.js", "NBottleColoringCore");

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPt = (a, b, tol = 1e-9) => a && b && near(a.x, b.x, tol) && near(a.y, b.y, tol);

/* ======================================================================
 * A literal second transcription of the applet, straight from javap.
 * ====================================================================== */

/* GeoSDoub.Intersect(DoubCircle, DoubCircle): javap branches on the centre
 * differences and otherwise returns two copies of the first centre. */
function jIntersectCC(c1, c2) {
  if (Math.abs(c1.x - c2.x) > 1) return jIntersectCirclesX(c1, c2);
  if (Math.abs(c1.y - c2.y) > 1) return jIntersectCirclesY(c1, c2);
  return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
}

/* IntersectCirclesX: x = m*y + c, then the quadratic in y. */
function jIntersectCirclesX(c1, c2) {
  const m = -(c1.y - c2.y) / (c1.x - c2.x);
  const c = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y -
    c1.r * c1.r + c2.r * c2.r) / 2 / (c1.x - c2.x);
  const x0 = c - c1.x;
  const a = m * m + 1;
  const b = m * x0 - c1.y;
  const d = x0 * x0 + c1.y * c1.y - c1.r * c1.r;
  const det = b * b - a * d;
  if (det < 0) return null;
  const sq = Math.sqrt(det);
  const y1 = (-b + sq) / a;
  const y2 = (-b - sq) / a;
  return [{ x: m * y1 + c, y: y1 }, { x: m * y2 + c, y: y2 }];
}

/* IntersectCirclesY: the same with the axes exchanged. */
function jIntersectCirclesY(c1, c2) {
  const m = -(c1.x - c2.x) / (c1.y - c2.y);
  const c = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x -
    c1.r * c1.r + c2.r * c2.r) / 2 / (c1.y - c2.y);
  const y0 = c - c1.y;
  const a = m * m + 1;
  const b = m * y0 - c1.x;
  const d = y0 * y0 + c1.x * c1.x - c1.r * c1.r;
  const det = b * b - a * d;
  if (det < 0) return null;
  const sq = Math.sqrt(det);
  const x1 = (-b + sq) / a;
  const x2 = (-b - sq) / a;
  return [{ x: x1, y: m * x1 + c }, { x: x2, y: m * x2 + c }];
}

/* GeoSDoub.Intersect(DoubLine, DoubCircle) for the wall line x = wall. */
function jIntersectWall(wall, centre, radius) {
  const disc = radius * radius - (wall - centre.x) * (wall - centre.x);
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  return [{ x: wall, y: centre.y + sq }, { x: wall, y: centre.y - sq }];
}

/* TangentToLineAndCircle and TangentToTwo both take p0 when p0.y < c1.y. */
function jUpper(points, referenceY) {
  if (!points) return null;
  return points[0].y < referenceY ? points[0] : points[1];
}
/* Reading the centre fields directly (not by spreading) keeps the Java
 * behaviour of throwing on a null circle, which Compute silently catches. */
const jTangentWall = (wall, c, r) => jUpper(jIntersectWall(wall, c, 2 * r), c.y);
const jTangentTwo = (a, b, r) =>
  jUpper(jIntersectCC({ x: a.x, y: a.y, r: 2 * r }, { x: b.x, y: b.y, r: 2 * r }), a.y);

/* CheckCrossing(candidate, lower, neighbour). */
function jCheckCrossing(candidate, lower, neighbour, r) {
  return jIntersectCC({ x: candidate.x, y: candidate.y, r }, { x: lower.x, y: lower.y, r })
    ? jTangentTwo(lower, neighbour, r) : candidate;
}

/* Reset + SetPercent: wall points, radius and the bottom row. */
function jReset(n, percent) {
  const W = 400, H = 300;
  const L2 = Math.trunc(H / 3);
  const L3 = Math.trunc((W - 2 * L2) / (n + 1));
  const L4 = Math.trunc((W - L3 * (n + 1)) / 2) + 1;
  const P1 = { x: L4, y: H * 0.9 };
  const P2 = { x: W - L4, y: P1.y };
  const A = (P2.x - P1.x) / 2 / n;
  const E = (P2.x - P1.x) / 2 / (n + 1);
  const R = E + (A - E) * percent / 100;
  const B = [];
  for (let i = 0; i < n; i++) {
    let x;
    if (i === 0) x = P1.x + R;
    else if (i === n - 1) x = P2.x - R;
    else x = P1.x + R + (P2.x - P1.x) / n * i;
    B.push({ x, y: P1.y - R });
  }
  return { P1, P2, R, B };
}

/* Compute, with the applet's silent catch.
 * DoubCircle is a DoubPoint with r, so circles carry {x, y, r}. */
function jCompute(n, P1, P2, R, B) {
  const M = 2 * n - 1;
  const Circle = Array.from({ length: M }, () => new Array(n).fill(null));
  for (let i = 0; i < n; i++) Circle[0][i] = { x: B[i].x, y: B[i].y, r: R };
  try {
    for (let m = 1; m < M; m += 2) {
      for (let i = 0; i < n - 1; i++) Circle[m][i] = jTangentTwo(Circle[m - 1][i], Circle[m - 1][i + 1], R);
      Circle[m + 1][0] = jCheckCrossing(jTangentWall(P1.x + R, Circle[m][0], R),
        Circle[m - 1][0], Circle[m][0], R);
      for (let i = 1; i < n - 1; i++) Circle[m + 1][i] = jTangentTwo(Circle[m][i - 1], Circle[m][i], R);
      Circle[m + 1][n - 1] = jCheckCrossing(jTangentWall(P2.x - R, Circle[m][n - 2], R),
        Circle[m - 1][n - 1], Circle[m][n - 2], R);
    }
  } catch (error) { /* the applet swallows it */ }
  return Circle;
}

/* PushLeftFrom / PushRightFrom, literally (they compare and assign in place). */
function jPushLeft(B, i, limit, R) {
  if (i <= limit) return;
  if (B[i].x - B[i - 1].x < 2 * R) {
    B[i - 1].x = B[i].x - 2 * R;
    jPushLeft(B, i - 1, limit, R);
  }
}
function jPushRight(B, i, limit, R) {
  if (i >= limit) return;
  if (B[i + 1].x - B[i].x < 2 * R) {
    B[i + 1].x = B[i].x + 2 * R;
    jPushRight(B, i + 1, limit, R);
  }
}

/* UpgradeForRadius, literally. */
function jUpgrade(n, B, R, P1, P2) {
  B = B.map((p) => ({ ...p }));
  for (let i = 0; i < n; i++) B[i].y = P1.y - R;
  B[0].x = P1.x + R;
  B[n - 1].x = P2.x - R;
  for (let i = 0; i < n - 1; i++) jPushRight(B, i, n - 2, R);
  for (let i = n - 1; i >= 0; i--) jPushLeft(B, i, 0, R);
  return B;
}

/* mouseDragged's two bound tests and pushes, literally. */
function jDrag(n, B, R, P1, P2, index, x) {
  B = B.map((p) => ({ ...p }));
  B[index].x = x;
  if (B[index].x - P1.x - 2 * R * index - R < 0) B[index].x += 3;
  else if (P2.x - B[index].x - 2 * R * (n - 1 - index) - R < 0) B[index].x -= 3;
  else {
    jPushLeft(B, index, 1, R);
    jPushRight(B, index, n - 2, R);
  }
  return B;
}

/* CollectJoins + GrowJoins, literally: Joins[k] holds (x, y) pairs and
 * OtherSides holds (x, y, w, h) quads. */
function jChain(n, index) {
  const M = 2 * n - 1;
  const Joins = Array.from({ length: M - 1 }, () => []);
  const OtherSides = [];
  Joins[0].push([index, index]);
  Joins[0].push([index, index + 1]);
  OtherSides.push([0, index, 0, index + 1]);
  OtherSides.push([M - 1, n - 1 - (index + 1), M - 1, n - 1 - index]);
  grow(1);
  function grow(K) {
    if (K === M - 1) return;
    for (const p of Joins[K - 1]) {
      const [px, py] = p;
      if (K % 2 === 1) {
        if (px < py) {
          if (py === n - 1) {
            Joins[K].push([py, px]);
            OtherSides.push([K + 1, py, K - 1, py]);
          } else {
            Joins[K].push([py, py]);
            OtherSides.push([K, px, K + 1, py]);
            OtherSides.push([K, py, K - 1, py]);
          }
        } else if (py > 0) {
          Joins[K].push([py, py - 1]);
          OtherSides.push([K, py - 1, K - 1, py]);
          OtherSides.push([K + 1, py, K, py]);
        } else {
          Joins[K].push([py, px]);
          OtherSides.push([K + 1, py, K - 1, py]);
        }
      } else if (px > py) {
        Joins[K].push([py, py]);
        OtherSides.push([K, py, K - 1, py]);
        OtherSides.push([K + 1, py, K, py + 1]);
      } else {
        Joins[K].push([py, py + 1]);
        OtherSides.push([K, py + 1, K - 1, py]);
        OtherSides.push([K + 1, py, K, py]);
      }
    }
    grow(K + 1);
  }
  return { Joins, OtherSides };
}

/* ------------------------------------------------------------ 1. the setup */

{
  const s = C.start({});
  equal("default N and percent", [s.n, s.percent], [4, 50]);
  equal("option ranges: N 3..10, percent 0..100",
    [C.N_MIN, C.N_MAX, C.P_MIN, C.P_MAX], [3, 10, 0, 100]);
  equal("board is the applet's 400x300", [C.WIDTH, C.HEIGHT], [400, 300]);
  const pic = C.picture(s);
  equal("wall points at the applet's positions", [pic.p1, pic.p2],
    [{ x: 101, y: 270 }, { x: 299, y: 270 }]);
  check("default radius interpolates N and N+1 exact fits",
    near(pic.radius, 19.8 + (24.75 - 19.8) * 0.5, 1e-12));
  check("N and percent are clamped",
    C.start({ n: 1 }).n === 3 && C.start({ n: 99 }).n === 10 &&
    C.start({ percent: -5 }).percent === 0 && C.start({ percent: 500 }).percent === 100);
  check("percent 0 is the N+1 fit, percent 100 the N fit",
    near(C.picture(C.start({ n: 7, percent: 0 })).radius, 198 / 16, 1e-12) &&
    near(C.picture(C.start({ n: 7, percent: 100 })).radius, 198 / 14, 1e-12));
  check("a new demo is not finished; exploring finishes it",
    C.result(s) === null &&
    C.result(C.setPercent(s, 60)) === "done" &&
    C.result(C.setStatement(s, true)) === "done" &&
    C.result(C.drag(s, 1, 200)) === "done" &&
    C.result(C.pick(s, 0)) === "done");
  check("pure functions leave the old position alone", (() => {
    const before = JSON.stringify(s);
    C.setN(s, 9); C.setPercent(s, 20); C.drag(s, 1, 150); C.pick(s, 1); C.setStatement(s, true);
    return JSON.stringify(s) === before;
  })());
}

/* -------------------------------- 2. every N and percent against javap Reset */

{
  let layoutOK = true, rowsOK = true, finiteOK = true, firstMismatch = null;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let p = C.P_MIN; p <= C.P_MAX; p++) {
      const lit = jReset(n, p);
      const core = C.reset(n, p);
      if (!nearPt(core.p1, lit.P1) || !nearPt(core.p2, lit.P2) || !near(core.radius, lit.R)) layoutOK = false;
      if (core.bottom.length !== n || core.bottom.some((c, i) => !nearPt(c, lit.B[i]))) layoutOK = false;
      const setup = { n, p1: lit.P1, p2: lit.P2, radius: lit.R, bottom: lit.B };
      const mine = C.rowsOf(setup);
      const theirs = jCompute(n, lit.P1, lit.P2, lit.R, lit.B);
      if (mine.length !== theirs.length) rowsOK = false;
      for (let i = 0; i < theirs.length; i++) {
        for (let j = 0; j < n; j++) {
          const a = mine[i] && mine[i][j], b = theirs[i][j];
          if (!a !== !b || (a && !nearPt(a, b, 1e-8))) {
            rowsOK = false;
            if (!firstMismatch) firstMismatch = { n, p, i, j, a, b };
          }
          if (a) {
            if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) finiteOK = false;
          }
        }
      }
    }
  }
  check("Reset gives the transcribed walls, radius and bottom row (all N, all percent)", layoutOK);
  check("every circle equals the literal transcription of Compute", rowsOK, JSON.stringify(firstMismatch));

  // And the same comparison after drags, where the rows are no longer a
  // perfect stack: both sides get the identical bottom row.
  let draggedOK = true;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (const p of [0, 50, 100]) {
      const base = C.start({ n, percent: p });
      const pic = C.picture(base);
      for (let k = 1; k <= n - 2; k++) {
        for (const x of [150, 200, 250]) {
          const d = C.drag(base, k, x);
          const mine = C.rowsOf({ n, p1: pic.p1, p2: pic.p2, radius: pic.radius, bottom: d.bottom });
          const theirs = jCompute(n, pic.p1, pic.p2, pic.radius, d.bottom);
          for (let i = 0; i < theirs.length; i++) {
            for (let j = 0; j < n; j++) {
              const a = mine[i] && mine[i][j], b = theirs[i][j];
              if (!a !== !b || (a && !nearPt(a, b, 1e-8))) draggedOK = false;
            }
          }
        }
      }
    }
  }
  check("the dragged rack matches the literal Compute too", draggedOK);
  check("every computed centre is finite", finiteOK);
  check("all rows have 2N-1 layers, alternating N and N-1 bottles", (() => {
    for (let n = C.N_MIN; n <= C.N_MAX; n++) {
      for (let p = C.P_MIN; p <= C.P_MAX; p += 7) {
        const rows = C.picture(C.start({ n, percent: p })).rows;
        if (rows.length !== 2 * n - 1) return false;
        for (let i = 0; i < rows.length; i++) {
          const want = i % 2 === 0 ? n : n - 1;
          if (rows[i].length > want) return false;
          if (rows[i].slice(0, want).some((c) => !c)) return false;
        }
      }
    }
    return true;
  })());
}

/* --------------------------------------- 3. the drag, against javap mouseDragged */

{
  let dragOK = true, pushOK = true;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (const p of [0, 50, 100]) {
      const base = C.start({ n, percent: p });
      const { radius, p1, p2 } = C.picture(base);
      for (let k = 1; k <= n - 2; k++) {
        for (const x of [120, 150, 180, 200, 220, 250, 280]) {
          const mine = C.drag(base, k, x);
          const lit = jDrag(n, base.bottom, radius, p1, p2, k, x);
          if (mine.bottom.some((c, i) => !nearPt(c, lit[i]))) dragOK = false;
        }
      }
      // UpgradeForRadius with the old radius, then the new one.
      for (const q of [0, 25, 75, 100]) {
        if (q === p) continue; // the applet only reacts when the value changes
        const oldR = radius;
        const litB = jUpgrade(n, base.bottom, oldR, p1, p2);
        const mine = C.setPercent(base, q);
        if (mine.bottom.some((c, i) => !nearPt(c, litB[i]))) pushOK = false;
      }
    }
  }
  check("dragging matches the literal mouseDragged over the range", dragOK);
  check("changing percent pushes with the OLD radius first, as the applet does", pushOK);
  const s = C.start({ n: 5 });
  const pic = C.picture(s);
  check("a drag past the wall bound is nudged 3 back and stops", (() => {
    const d = C.drag(s, 2, pic.p1.x - 10);
    return near(d.bottom[2].x, pic.p1.x - 10 + 3);
  })());
  check("a drag just inside the bound pushes its neighbour to exactly 2R", (() => {
    const s5 = C.start({ n: 5 });
    const pic5 = C.picture(s5);
    const left = pic5.p1.x + 2 * pic5.radius * 2 + pic5.radius;
    const d = C.drag(s5, 2, left + 1e-6);
    return near(d.bottom[2].x, left + 1e-6) &&
      near(d.bottom[1].x, left + 1e-6 - 2 * pic5.radius);
  })());
}

/* -------------------------------------------- 4. the page's claims about the top */

{
  let cases = 0, levelOK = true, pairOK = true, shelvesOK = true, firstBad = null;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let p = C.P_MIN; p <= C.P_MAX; p++) {
      const s = C.start({ n, percent: p });
      const pic = C.picture(s);
      for (let k = 1; k <= n - 2; k++) {
        for (let x = pic.p1.x + 1; x <= pic.p2.x - 1; x += 3) {
          const d = C.drag(s, k, x);
          const xs = d.bottom.map((c) => c.x);
          let minGap = Infinity, maxGap = 0;
          for (let i = 0; i + 1 < n; i++) {
            minGap = Math.min(minGap, xs[i + 1] - xs[i]);
            maxGap = Math.max(maxGap, xs[i + 1] - xs[i]);
          }
          if (minGap < 2 * pic.radius - 1e-9) continue; // overlapping bottles: outside the page's assumptions
          const pic2 = C.picture(d);
          const top = pic2.rows[pic2.m - 1].filter(Boolean);
          if (top.length !== n) continue;
          cases++;
          const groups = C.levels(top, 1e-6);
          const level = groups.length === 1;
          const condition = maxGap <= Math.sqrt(3) * 2 * pic.radius + 1e-9;
          if (level !== condition) {
            levelOK = false;
            if (!firstBad) firstBad = { n, p, k, x, level, condition };
          }
          if (!level) {
            if (groups.length > 3) shelvesOK = false;
            const minY = Math.min(...top.map((c) => c.y));
            const highest = top.map((c, i) => [c, i]).filter(([c]) => Math.abs(c.y - minY) < 1e-6).map(([, i]) => i);
            if (highest.length !== 2 || highest[1] !== highest[0] + 1) pairOK = false;
          }
        }
      }
    }
  }
  check(`the top row is level exactly when adjacent bottles are at most sqrt(3) diameters apart (${cases} cases)`,
    levelOK, JSON.stringify(firstBad));
  check("a tilted top row has exactly two adjacent highest bottles", pairOK);
  check("a tilted top row has at most three shelves", shelvesOK);

  // A deterministic random sweep of floor arrangements, each with every
  // adjacent pair at least 2R apart, to reach combinations no single drag does.
  const rand = rng(20261212);
  let randomLevelOK = true, randomPairOK = true, randomCases = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (const p of [0, 20, 60, 100]) {
      const s = C.start({ n, percent: p });
      const pic = C.picture(s);
      const low = pic.p1.x + pic.radius, high = pic.p2.x - pic.radius;
      const extra = high - low - (n - 1) * 2 * pic.radius;
      if (extra < 0) continue;
      for (let trial = 0; trial < 25; trial++) {
        const weights = Array.from({ length: n - 1 }, () => rand());
        const total = weights.reduce((a, b) => a + b, 0);
        const bottom = [{ x: low, y: pic.p1.y - pic.radius }];
        for (let i = 0; i < n - 1; i++) {
          bottom.push({ x: bottom[i].x + 2 * pic.radius + extra * weights[i] / total,
            y: pic.p1.y - pic.radius });
        }
        const setup = { n, p1: pic.p1, p2: pic.p2, radius: pic.radius, bottom };
        const rows = C.rowsOf(setup);
        const top = rows[2 * n - 2].filter(Boolean);
        if (top.length !== n) continue;
        randomCases++;
        const gaps = bottom.slice(1).map((c, i) => c.x - bottom[i].x);
        const condition = Math.max(...gaps) <= Math.sqrt(3) * 2 * pic.radius + 1e-9;
        const groups = C.levels(top, 1e-6);
        if ((groups.length === 1) !== condition) randomLevelOK = false;
        if (groups.length > 1) {
          const minY = Math.min(...top.map((c) => c.y));
          const highest = top.map((c, i) => [c, i]).filter(([c]) => Math.abs(c.y - minY) < 1e-6).map(([, i]) => i);
          if (highest.length !== 2 || highest[1] !== highest[0] + 1) randomPairOK = false;
        }
      }
    }
  }
  check(`the same holds for ${randomCases} random floor arrangements`, randomLevelOK);
  check("and the tilted ones still have one highest pair", randomPairOK);
}

/* ----------------------------------------------------- 5. the Bowler chain */

{
  let chainOK = true, firstBad = null;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let i = 0; i <= n - 2; i++) {
      const mine = C.chainFor(n, i);
      const lit = jChain(n, i);
      const myJoins = mine.joins.map((row) => row.map((p) => [p.x, p.y]));
      if (JSON.stringify(myJoins) !== JSON.stringify(lit.Joins) ||
        JSON.stringify(mine.otherSides) !== JSON.stringify(lit.OtherSides)) {
        chainOK = false;
        if (!firstBad) firstBad = { n, i };
      }
    }
  }
  check("the chain equals the literal CollectJoins/GrowJoins for every N and click", chainOK, JSON.stringify(firstBad));

  const connected = (edges) => {
    const adj = new Map();
    for (const [a, b] of edges) {
      const ka = a.join(","), kb = b.join(",");
      if (!adj.has(ka)) adj.set(ka, []);
      if (!adj.has(kb)) adj.set(kb, []);
      adj.get(ka).push(kb);
      adj.get(kb).push(ka);
    }
    const seen = new Set([[...adj.keys()][0]]);
    const stack = [...seen];
    while (stack.length) {
      for (const w of adj.get(stack.pop())) if (!seen.has(w)) { seen.add(w); stack.push(w); }
    }
    return seen.size === adj.size;
  };
  let chainConnected = true, endsOK = true, topPairOK = true, tangentOK = true, tangentCases = 0;
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    for (let i = 0; i <= n - 2; i++) {
      const ch = C.chainFor(n, i);
      const m = 2 * n - 1;
      if (!connected([...ch.bold, ...ch.thin])) chainConnected = false;
      const nodes = new Set([...ch.bold, ...ch.thin].flat().map((rc) => rc.join(",")));
      if (!nodes.has([0, i].join(",")) || !nodes.has([0, i + 1].join(","))) endsOK = false;
      const top = [...nodes].filter((k) => k.startsWith((m - 1) + ","));
      if (top.length !== 2) topPairOK = false;
      else if (Math.abs(Number(top[0].split(",")[1]) - Number(top[1].split(",")[1])) !== 1) topPairOK = false;
    }
  }
  check("the chain is one connected path from the clicked pair to the top", chainConnected);
  check("the chain starts at bottom bottles i and i+1", endsOK);
  check("the chain ends at two adjacent top bottles", topPairOK);

  for (const p of [0, 33, 66, 100]) {
    for (let n = C.N_MIN; n <= C.N_MAX; n++) {
      const s = C.start({ n, percent: p });
      const pic = C.picture(s);
      for (let i = 0; i <= n - 2; i++) {
        const ch = C.chainFor(n, i);
        for (const [a, b] of ch.bold) {
          const ca = pic.rows[a[0]] && pic.rows[a[0]][a[1]];
          const cb = pic.rows[b[0]] && pic.rows[b[0]][b[1]];
          if (!ca || !cb) { tangentOK = false; continue; }
          tangentCases++;
          if (!near(dist(ca, cb), 2 * pic.radius, 1e-6)) tangentOK = false;
        }
      }
    }
  }
  check(`every bold side of the chain joins touching bottles (${tangentCases} sides)`, tangentOK);

  const s = C.start({ n: 4 });
  check("no chain before a click; a click picks a bottle, null clears it",
    C.chain(s) === null && C.chain(C.pick(s, 2)).bold.length > 0 &&
    C.chain(C.pick(C.pick(s, 2), null)) === null);
  check("picking an out-of-range bottle clears instead", C.pick(C.pick(s, 1), 9).picked === null);
}

/* ------------------------------------------------ 6. dots and statement lines */

{
  const s = C.start({ n: 4 });
  const dots = C.dots(s);
  check("row 0 and the wall bottles get dots, the second row red",
    dots.filter((d) => d.row === 0).length === 4 &&
    dots.filter((d) => d.row === 1 && d.color === "red").length === 3 &&
    dots.filter((d) => d.row === 2).length === 2 &&
    dots.every((d) => d.color === "red" ? d.row === 1 : d.color === "yellow"));
  const lines = C.statementLines(s);
  const top = C.picture(s).rows[6];
  check("the statement draws two short lines above each top bottle",
    lines.length === 8 &&
    lines.every((l, k) => near(l[0].y, top[Math.floor(k / 2)].y - C.picture(s).radius - 1 - (k % 2)) &&
      near(l[0].y, l[1].y) && near(l[1].x - l[0].x, 2 * C.picture(s).radius)));
}

done("n-bottle-coloring");
