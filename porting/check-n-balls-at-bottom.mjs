#!/usr/bin/env node
"use strict";

/*
 * Logic test for n-balls-at-bottom/n-balls-at-bottom-core.js.
 *
 *   node porting/check-n-balls-at-bottom.mjs
 *
 * Section 1 transcribes the applet's own methods a second time, almost line by
 * line from NBallsAtBottomCanvas/NBallsAtBottomPanel and GeoSDoub.Intersect,
 * and compares it with the core over every N (3..10) and Percent (0..105), plus
 * hundreds of random drags. Section 2 checks the cut-the-knot page's claims:
 * the snug-row midpoint theorem and the reflected broken lines for every N,
 * and what is actually true of the applet's slider (which cannot make a snug
 * row). Section 3 covers clamps, flags and a gap too wide to stack a ball in.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("n-balls-at-bottom/n-balls-at-bottom-core.js", "NBallsAtBottomCore");

const close = (a, b, eps = 1e-8) => Math.abs(a - b) <= eps;
function samePoint(a, b, eps = 1e-8) {
  return !!a && !!b && close(a.x, b.x, eps) && close(a.y, b.y, eps);
}
const NS = [3, 4, 5, 6, 7, 8, 9, 10];
const PS = Array.from({ length: 106 }, (_, i) => i);

/* ------------------------------------------------------------------------- *
 * A second transcription, straight from the Java bytecode. Deliberately uses
 * different variable names and a different algebra for the circle intersection
 * so an error in the core's vector formula cannot be copied into the oracle.
 * ------------------------------------------------------------------------- */

function jRack(N, W, H) {
  const S2 = W / 10;
  const S3 = (W - S2) / (N + 1);
  const S4 = (W - S3 * (N + 1)) / 2 + 1;
  return { P1: { x: S4, y: 0.9 * H }, P2: { x: W - S4, y: 0.9 * H } };
}

function jRadius(N, Percent, P1, P2) {
  const S3 = (P2.x - P1.x) / 2 / N;
  const S5 = (P2.x - P1.x) / 2 / (N + 1);
  return S5 + (S5 - S3) * Percent / 100;
}

function jReset(N, Percent, W, H) {
  const { P1, P2 } = jRack(N, W, H);
  const Radius = jRadius(N, Percent, P1, P2);
  const B = [];
  for (let i = 0; i < N; i++) {
    const x = i === 0 ? P1.x + Radius
      : i === N - 1 ? P2.x - Radius
        : P1.x + Radius + (P2.x - P1.x) / N * i;
    B.push({ x, y: P1.y - Radius });
  }
  return { P1, P2, Radius, B };
}

function jPushLeft(B, i, stop, r) {
  while (i > stop) {
    if (B[i].x - B[i - 1].x < 2 * r) B[i - 1] = { x: B[i].x - 2 * r, y: B[i - 1].y };
    i--;
  }
}

function jPushRight(B, i, stop, r) {
  while (i < stop) {
    if (B[i + 1].x - B[i].x < 2 * r) B[i + 1] = { x: B[i].x + 2 * r, y: B[i + 1].y };
    i++;
  }
}

function jUpgrade(B, N, P1, P2, r) {
  const out = B.map((p) => ({ x: p.x, y: P1.y - r }));
  out[0] = { x: P1.x + r, y: out[0].y };
  out[N - 1] = { x: P2.x - r, y: out[N - 1].y };
  for (let i = N - 2; i >= 0; i--) jPushRight(out, i, N - 2, r);
  for (let i = N - 1; i >= 0; i--) jPushLeft(out, i, 0, r);
  return out;
}

function jDrag(B, i, x, N, P1, P2, r) {
  const out = B.map((p) => ({ x: p.x, y: p.y }));
  if (x < P1.x + 2 * r * i + r) {
    out[i] = { x: out[i].x + 3, y: out[i].y };
    return out;
  }
  if (P2.x - x < 2 * r * (N - 1 - i) + r) {
    out[i] = { x: out[i].x - 3, y: out[i].y };
    return out;
  }
  out[i] = { x, y: out[i].y };
  jPushLeft(out, i, 1, r);
  jPushRight(out, i, N - 2, r);
  return out;
}

/* GeoSDoub.IntersectCirclesX, from its bytecode (x = a*y + b). */
function jIntersectX(c1, r1, c2, r2) {
  const a = -(c1.y - c2.y) / (c1.x - c2.x);
  const b = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y
    - r1 * r1 + r2 * r2) / 2 / (c1.x - c2.x);
  const c = b - c1.x;
  const d = a * a + 1;
  const e = a * c - c1.y;
  const f = c * c + c1.y * c1.y - r1 * r1;
  const g = e * e - d * f;
  if (g < 0) return null;
  const s = Math.sqrt(g);
  const y1 = (-e + s) / d, y2 = (-e - s) / d;
  return [{ x: a * y1 + b, y: y1 }, { x: a * y2 + b, y: y2 }];
}

/* GeoSDoub.IntersectCirclesY, the same line of code with x and y exchanged. */
function jIntersectY(c1, r1, c2, r2) {
  const a = -(c1.x - c2.x) / (c1.y - c2.y);
  const b = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x
    - r1 * r1 + r2 * r2) / 2 / (c1.y - c2.y);
  const c = b - c1.y;
  const d = a * a + 1;
  const e = a * c - c1.x;
  const f = c * c + c1.x * c1.x - r1 * r1;
  const g = e * e - d * f;
  if (g < 0) return null;
  const s = Math.sqrt(g);
  const x1 = (-e + s) / d, x2 = (-e - s) / d;
  return [{ x: x1, y: a * x1 + b }, { x: x2, y: a * x2 + b }];
}

function jIntersect(c1, r1, c2, r2) {
  if (Math.abs(c1.x - c2.x) > 1) return jIntersectX(c1, r1, c2, r2);
  if (Math.abs(c1.y - c2.y) > 1) return jIntersectY(c1, r1, c2, r2);
  return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
}

/* Applet DownTangentToTwo (identical bytecode to TangentToTwo). */
function jDownTangent(c1, c2, r) {
  const big1 = { center: c1.center, r1: 2 * r };
  const big2 = { center: c2.center, r1: 2 * r };
  const pts = jIntersect(big1.center, big1.r1, big2.center, big2.r1);
  if (!pts) return null;
  const chosen = pts[0].y - big1.center.y < 0 ? pts[0] : pts[1];
  return { center: { x: chosen.x, y: chosen.y }, r };
}

/* Applet Compute(). */
function jCompute(B, N, r) {
  const rows = [B.map((p) => ({ center: { x: p.x, y: p.y }, r }))];
  for (let k = 1; k < N; k++) {
    const row = [];
    for (let j = 0; j < N - k; j++) {
      row.push(jDownTangent(rows[k - 1][j], rows[k - 1][j + 1], r));
    }
    rows.push(row);
    if (row.some((c) => c === null)) break;
  }
  return rows;
}

/* ------------------------------- 1. core vs the applet's own methods -------- */

{
  let checked = 0;
  for (const n of NS) {
    for (const p of PS) {
      const core = C.start({ n, percent: p });
      const java = jReset(n, p, C.WIDTH, C.HEIGHT);
      if (!close(core.radius, java.Radius) ||
          !close(core.left, java.P1.x) ||
          !close(core.right, java.P2.x) ||
          !close(core.baseY, java.P1.y) ||
          core.balls.length !== n ||
          core.balls.some((b, i) => !samePoint(b, java.B[i]))) {
        check(`start matches Reset for N=${n} percent=${p}`, false);
      }
      checked++;
    }
  }
  check(`start matches Reset over all ${checked} N/Percent settings`, true);
}

{
  let worst = 0, cases = 0;
  const rand = rng(20261128);
  for (const n of NS) {
    for (const p of PS) {
      let state = C.start({ n, percent: p });
      const { P1, P2, Radius } = jReset(n, p, C.WIDTH, C.HEIGHT);
      let javaBalls = jReset(n, p, C.WIDTH, C.HEIGHT).B;
      for (let step = 0; step < 12; step++) {
        const i = Math.floor(rand() * n);
        const x = P1.x + rand() * (P2.x - P1.x);
        state = C.moveBall(state, i, x);
        javaBalls = jDrag(javaBalls, i, x, n, P1, P2, Radius);
        for (let k = 0; k < n; k++) {
          worst = Math.max(worst, Math.abs(state.balls[k].x - javaBalls[k].x),
            Math.abs(state.balls[k].y - javaBalls[k].y));
        }
        cases++;
      }
    }
  }
  check(`moveBall matches mouseDragged in all ${cases} random drags`, worst < 1e-9, `worst ${worst}`);
}

{
  let worst = 0;
  let cases = 0;
  for (const n of NS) {
    for (const p of PS) {
      const state = C.start({ n, percent: p });
      const { P1, P2, Radius, B } = jReset(n, p, C.WIDTH, C.HEIGHT);
      const q = (p + 37) % 106;
      const result = C.setPercent(state, q);
      const upgraded = jUpgrade(B, n, P1, P2, Radius);
      const newRadius = jRadius(n, q, P1, P2);
      worst = Math.max(worst, Math.abs(result.radius - newRadius));
      for (let i = 0; i < n; i++) {
        worst = Math.max(worst, Math.abs(result.balls[i].x - upgraded[i].x),
          Math.abs(result.balls[i].y - upgraded[i].y));
      }
      cases++;
    }
  }
  check(`setPercent matches UpgradeForRadius then SetPercent in ${cases} settings`, worst < 1e-9, `worst ${worst}`);
}

{
  let worst = 0, stacks = 0, omitted = 0;
  const rand = rng(6702);
  for (const n of NS) {
    for (const p of PS) {
      let state = C.start({ n, percent: p });
      const java = jReset(n, p, C.WIDTH, C.HEIGHT);
      const rows = [state.balls.map((b) => b), ...Array.from({ length: 9 }, () => [])];
      for (let step = 0; step < 6; step++) {
        const i = Math.floor(rand() * n);
        const x = java.P1.x + rand() * (java.P2.x - java.P1.x);
        state = C.moveBall(state, i, x);
        java.B = jDrag(java.B, i, x, n, java.P1, java.P2, java.Radius);
        const coreRows = C.stack(state);
        const javaRows = jCompute(java.B, n, java.Radius);
        for (let k = 0; k < coreRows.length; k++) {
          if (!javaRows[k] || coreRows[k].length !== javaRows[k].length) continue;
          for (let j = 0; j < coreRows[k].length; j++) {
            const a = coreRows[k][j], b = javaRows[k][j];
            if (a === null || b === null) { omitted++; continue; }
            worst = Math.max(worst, Math.abs(a.x - b.center.x), Math.abs(a.y - b.center.y));
            stacks++;
          }
        }
      }
    }
  }
  // Java's line-based circle intersection and the core's vector formula differ
  // in the last few rounding bits, so compare at 1e-5 user units.
  check(`stack matches Compute for ${stacks} upper balls (${omitted} unbridgeable gaps)`, worst < 1e-5, `worst ${worst}`);
}

/* ---------------------------- 2. the page's claims -------------------------- */

{
  let allEqual = true;
  for (const n of NS) {
    const t = C.theorem(C.snug(C.start({ n })));
    allEqual = allEqual && t.possible && t.equal &&
      close(t.distLeft, t.distRight) && close(t.offset, 0);
  }
  check("the page's midpoint claim holds for every snug row, N = 3..10", allEqual);
}

{
  // A snug row's top is exactly (N-1)r to the right of the leftmost centre.
  let ok = true;
  for (const n of NS) {
    const s = C.snug(C.start({ n }));
    const t = C.theorem(s);
    ok = ok && close(t.top.x, t.left.x + (n - 1) * s.radius) &&
      close(t.top.y, t.left.y - (n - 1) * Math.sqrt(3) * s.radius, 1e-7);
  }
  check("a snug stack's top is (N-1)r across and (N-1)r*sqrt(3) up", ok);
}

{
  // With equal gaps the x of the top ball is the binomial average of the row.
  let ok = true;
  for (const n of NS) {
    const t = C.theorem(C.snug(C.start({ n })));
    const left = t.left.x, r = C.snug(C.start({ n })).radius;
    let sum = 0, coeff = 1;
    for (let i = 0; i < n; i++) {
      sum += coeff * (left + 2 * r * i);
      coeff = Math.round(coeff * (n - 1 - i) / (i + 1));
    }
    ok = ok && close(sum / 2 ** (n - 1), t.top.x, 1e-7);
  }
  check("binomial weighting of the bottom row gives the top centre", ok);
}

{
  // Heavy broken lines: each left edge is the same translate; right edges are
  // its mirror in the vertical line through the midpoint.
  let ok = true;
  for (const n of NS) {
    const t = C.theorem(C.snug(C.start({ n })));
    const { left, right } = C.brokenLines(C.snug(C.start({ n })));
    const r = C.snug(C.start({ n })).radius;
    for (let k = 0; k + 1 < left.length; k++) {
      ok = ok && close(left[k + 1].x - left[k].x, r) &&
        close(left[k + 1].y - left[k].y, -Math.sqrt(3) * r, 1e-7) &&
        close(right[k + 1].x - right[k].x, -r) &&
        close(right[k + 1].y - right[k].y, -Math.sqrt(3) * r, 1e-7) &&
        close(right[k].x + left[k].x, 2 * t.midX);
    }
  }
  check("the page's reflected-and-translated broken lines, N = 3..10", ok);
}

{
  // Every upper ball must really touch the two below it. Gaps wider than 4r
  // have no upper ball at all, and GeoSDoub's |dx|<=1 branch is a Java quirk.
  let ok = true, pairs = 0, skipped = 0;
  for (const n of NS) {
    for (const p of PS) {
      const layers = C.stack(C.start({ n, percent: p }));
      for (let k = 1; k < layers.length; k++) {
        for (let j = 0; j < layers[k].length; j++) {
          const c = layers[k][j];
          if (!c) continue;
          const a = layers[k - 1][j], b = layers[k - 1][j + 1];
          if (Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1) { skipped++; continue; }
          ok = ok && close(Math.hypot(c.x - a.x, c.y - a.y), 2 * c.r, 1e-5) &&
            close(Math.hypot(c.x - b.x, c.y - b.y), 2 * c.r, 1e-5);
          pairs++;
        }
      }
    }
  }
  check(`every upper ball touches both below it (${pairs} tangencies, ${skipped} Java-quirk pairs skipped)`, ok);
}

{
  // The applet's radius DECREASES with the slider. The page's rack "capable of
  // holding N, but not N+1" is therefore outside the slider's range: a faithful
  // deviation, but the midpoint result below still holds for every row drawn.
  let monotone = true, holdsN = 0, holdsNplus1 = 0, snugReachable = false;
  for (const n of NS) {
    let previous = Infinity;
    for (const p of PS) {
      const s = C.start({ n, percent: p });
      const w = s.right - s.left;
      monotone = monotone && s.radius < previous;
      previous = s.radius;
      if (2 * n * s.radius > w && 2 * (n + 1) * s.radius <= w) holdsN++;
      if (2 * (n + 1) * s.radius <= w + 1e-9) holdsNplus1++;
      if (close(s.radius, w / (2 * n), 1e-9)) snugReachable = true;
    }
  }
  check("radius decreases across the whole 0..105 slider, all N", monotone);
  check("no slider setting gives the page's snug N-bottle rack", !snugReachable);
  check("every slider setting leaves room for N+1 bottles", holdsNplus1 === NS.length * PS.length && holdsN === 0,
    `holds N: ${holdsN}, holds N+1: ${holdsNplus1}`);
}

{
  // Brown's stronger claim: with the end balls against the walls, the top ball
  // lands above the middle even when the bottom row has gaps. Check every
  // reachable setting where a complete pyramid exists.
  let complete = 0, impossible = 0, maxOffset = 0;
  for (const n of NS) {
    for (const p of PS) {
      const t = C.theorem(C.start({ n, percent: p }));
      if (!t.possible) { impossible++; continue; }
      complete++;
      maxOffset = Math.max(maxOffset, Math.abs(t.offset));
      if (!t.equal || !close(t.distLeft, t.distRight, 1e-6)) {
        check(`midpoint claim at N=${n} percent=${p}`, false, `offset ${t.offset}`);
      }
    }
  }
  check(`the top centre is above the midpoint in all ${complete} complete slider rows`,
    maxOffset < 1e-8, `max offset ${maxOffset}`);
  check("wide gaps leave no upper ball to bridge, as in the applet", impossible === 117,
    `${impossible} settings`);
}

{
  // The same claim after hundreds of random drags, as long as the moved balls
  // are still distinct: GeoSDoub's |dx|<=1 shortcut is the only exception.
  const rand = rng(42);
  let good = 0, exceptional = 0, maxOffset = 0;
  for (const n of NS) {
    for (let k = 0; k < 200; k++) {
      let s = C.start({ n, percent: Math.floor(rand() * 106) });
      for (let step = 0; step < 8; step++) {
        s = C.moveBall(s, Math.floor(rand() * n), s.left + rand() * (s.right - s.left));
        const t = C.theorem(s);
        if (!t.possible) continue;
        const rows = C.stack(s);
        const degenerate = rows.slice(0, -1).some((row, lev) =>
          row.some((a, j) => row[j + 1] && Math.abs(a.x - row[j + 1].x) <= 1 &&
            Math.abs(a.y - row[j + 1].y) <= 1 && lev < rows.length - 1));
        if (degenerate) { exceptional++; continue; }
        good++;
        maxOffset = Math.max(maxOffset, Math.abs(t.offset));
      }
    }
  }
  check(`midpoint claim survives ${good} random drags (${exceptional} Java-quirk rows)`,
    maxOffset < 1e-7, `max offset ${maxOffset}`);
}

{
  const s = C.start({ n: 4, percent: 0 });
  const t = C.theorem(s);
  const w = s.right - s.left;
  check("Percent=0 is the N+1 snug radius W/(2(N+1))", close(s.radius, w / 10, 1e-9));
  check("Percent=105 sits below it", C.start({ n: 4, percent: 105 }).radius < s.radius);
  check("the default Percent=50 top ball is exactly over the rack middle",
    t.possible && close(t.top.x, (s.left + s.right) / 2, 1e-8) && t.equal, `offset ${t.offset}`);
  const odd = C.downTangent({ x: 10, y: 20 }, { x: 10.5, y: 20 }, 5);
  check("GeoSDoub's close-centres shortcut is reproduced", samePoint(odd, { x: 10, y: 20 }));
}

/* ------------------------------- 3. edges ---------------------------------- */

{
  check("N clamps to 3..10", C.start({ n: 1 }).n === 3 && C.start({ n: 99 }).n === 10);
  check("Percent clamps to 0..105",
    C.start({ percent: -20 }).percent === 0 && C.start({ percent: 999 }).percent === 105);
  check("setN keeps Percent, reset undoes dragging",
    C.setN(C.start({ n: 5, percent: 70 }), 8).percent === 70 &&
    samePoint(C.reset(C.moveBall(C.start({ n: 5 }), 2, 200)).balls[2],
      C.start({ n: 5 }).balls[2]));
  let state = C.start({ n: 4 });
  state = C.setFlag(state, "hint", true);
  state = C.setFlag(state, "statement", true);
  state = C.setFlag(state, "names", true);
  check("the three applet checkboxes survive a state change",
    state.hint && state.statement && state.showNames && C.position(state).hint);
  const bad = C.downTangent({ x: 0, y: 0 }, { x: 1000, y: 0 }, 5);
  check("no upper ball can bridge a gap wider than 4r", bad === null);
  const gaps = C.moveBall(C.start({ n: 3, percent: 0 }), 1, 180);
  check("the drag keeps the row inside the rack",
    gaps.balls.every((b) => b.x >= gaps.left + gaps.radius - 1e-6 && b.x <= gaps.right - gaps.radius + 1e-6));
}

done("n-balls-at-bottom");
