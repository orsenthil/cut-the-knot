#!/usr/bin/env node
"use strict";

/*
 * Logic test for newton-conics/newton-conics-core.js.
 *
 *   node porting/check-newton-conics.mjs
 *
 * Part 1 writes the applet's own arithmetic a second time, straight from the
 * bytecode (GeoSDoub.Rotate / Intersect, NewtonConicsCanvas.init / Draw, the
 * Fix(2) horizontal drag of P and Q), and compares it with the core on every
 * whole-degree angle pair 0..360 and on many generated boards. Part 2 checks
 * the page's claim: the intersections of two homographic pencils lie on a
 * conic through both pencil vertices, except when both fixed angles are whole
 * half-turns (then the line through the vertices corresponds to itself and
 * the locus collapses onto the given line). That exception, the conic fit and
 * the passage through A and B are tried over a grid of 625 angle pairs and
 * hundreds of random setups, not one picture.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("newton-conics/newton-conics-core.js", "NewtonConicsCore");
const P = (x, y) => ({ x, y });
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const close = (a, b, tol = 1e-7) => {
  if (!finite(a) || !finite(b)) return !finite(a) && !finite(b);
  return Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
};
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const lineDist = (p, a, b) => (dist(a, b) ? Math.abs(cross(a, b, p)) / dist(a, b) : Infinity);
const rnd = rng(6752);
const between = (lo, hi) => lo + rnd() * (hi - lo);
const K = 0.017453292519943295;

/* ------------------------------------------------ the applet, transcribed twice */

/* GeoSDoub.Rotate(pivot, point, theta, 1), literal from the bytecode. */
function aRotate(pivot, point, theta) {
  const cos = Math.cos(theta), sin = Math.sin(theta);
  return P(
    pivot.x + cos * (point.x - pivot.x) - 1 * sin * (point.y - pivot.y),
    pivot.y + 1 * sin * (point.x - pivot.x) + cos * (point.y - pivot.y)
  );
}

/* GeoSDoub.Intersect(p1,p2,p3,p4), literal: s20 is the |det| < 1 guard. */
function aIntersect(a, b, c, d) {
  const s4 = a.y - b.y, s6 = b.x - a.x, s8 = a.x * b.y - a.y * b.x;
  const s10 = c.y - d.y, s12 = d.x - c.x, s14 = c.x * d.y - c.y * d.x;
  const s16 = s6 * s14 - s12 * s8;
  const s18 = s8 * s10 - s14 * s4;
  const s20 = s4 * s12 - s10 * s6;
  if (Math.abs(s20) < 1) return P(NaN, NaN);
  return P(s16 / s20, s18 / s20);
}

/* NewtonConicsCanvas.init(), literal: Java's int divisions and Math.random(). */
function aInit(width, height, r) {
  const sixth = Math.floor(width / 6), quarter = Math.floor(height / 4);
  const p = P(sixth, quarter), q = P(width + sixth, quarter);
  const a = P(width / 2 - r() * sixth / 2, height / 2 + r() * quarter / 6);
  const b = P(width / 2 + r() * sixth / 2, height / 2 + r() * quarter / 6);
  return { p, q, a, b };
}

/* NewtonConicsCanvas.Draw(), literal: rotate both rays, then GeoSDoub.Intersect. */
function aDrawPoint(A, B, p, angleA, angleB) {
  const qa = aRotate(A, p, angleA * K);
  const qb = aRotate(B, p, angleB * K);
  return aIntersect(A, qa, B, qb);
}

/* CTKMoveableDoub.UpdateLocation with Fix(2): x moves, y stays; Fix(0): both. */
function aDrag(point, target, fixed) {
  return P(
    fixed === 1 ? point.x : target.x,
    fixed === 2 ? point.y : target.y
  );
}

/* --------------------------------------------------------- 1. init and Rotate */

for (const [w, h] of [[400, 300], [320, 240], [375, 280], [640, 480], [1000, 700]]) {
  let seed = 17 + w;
  const theirsRnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let seed2 = 17 + w;
  const myRnd = () => { seed2 = (seed2 * 1664525 + 1013904223) >>> 0; return seed2 / 4294967296; };
  const mine = C.start({ width: w, height: h, rng: myRnd });
  const theirs = aInit(w, h, theirsRnd);
  check(`init at ${w}×${h}`,
    close(mine.P, theirs.p, 0) && close(mine.Q, theirs.q, 0) &&
    close(mine.A, theirs.a, 0) && close(mine.B, theirs.b, 0) &&
    mine.angleA === 30 && mine.angleB === 60 && mine.trace.length === 0,
    JSON.stringify(mine));
}

{
  let bad = 0;
  for (let degrees = 0; degrees <= 360; degrees++) {
    const pivot = P(between(-100, 100), between(-100, 100));
    const point = P(between(-100, 100), between(-100, 100));
    const mine = C.rotate(pivot, point, degrees);
    const theirs = aRotate(pivot, point, degrees * K);
    if (!close(mine, theirs, 1e-9)) bad++;
  }
  check("all 361 whole-degree rotations match the bytecode", bad === 0, `${bad} differences`);
  check("rotation is a rigid turn", close(
    dist(C.rotate(P(10, 20), P(50, 60), 90), P(10, 20)),
    dist(P(10, 20), P(50, 60)), 1e-9));
}

{
  let bad = 0, guards = 0;
  for (let i = 0; i < 4000; i++) {
    const a = P(between(-200, 200), between(-200, 200));
    const b = P(between(-200, 200), between(-200, 200));
    const c = P(between(-200, 200), between(-200, 200));
    const d = i % 20 === 0 ? P(c.x + 0.01, c.y + 0.02) : P(between(-200, 200), between(-200, 200));
    const mine = C.intersect(a, b, c, d);
    const theirs = aIntersect(a, b, c, d);
    if (!close(mine, theirs, 1e-7)) bad++;
    if (!finite(mine)) guards++;
  }
  check("4000 intersections match GeoSDoub.Intersect", bad === 0, `${bad} differences`);
  check("the |det| < 1 guard fires on near-parallel lines", guards > 0, `${guards} NaN cases`);
}

/* ----------------------------------- 2. the whole angle space, against Draw */

{
  const A = P(150, 155), B = P(250, 165);
  const p = P(66, 75);
  let bad = 0, badDefault = 0;
  for (let a = 0; a <= 360; a++) {
    for (let b = 0; b <= 360; b++) {
      const state = { ...C.start({}), A, B, P: p, angleA: a, angleB: b };
      const mine = C.compute(state).X;
      const theirs = aDrawPoint(A, B, p, a, b);
      if (!close(mine, theirs, 1e-7)) bad++;
      if (a === 30 && b === 60 && !close(mine, theirs, 1e-9)) badDefault++;
    }
  }
  check("all 130321 angle pairs match Draw", bad === 0, `${bad} differences`);
  check("the applet's 30°/60° default matches exactly", badDefault === 0);
}

{
  let bad = 0;
  for (let i = 0; i < 200; i++) {
    const s = C.start({ rng: rnd });
    s.A = P(between(100, 300), between(100, 220));
    s.B = P(between(100, 300), between(100, 220));
    s.P = P(between(0, 120), between(40, 120));
    s.Q = P(between(300, 480), between(40, 120));
    s.angleA = Math.floor(between(0, 361));
    s.angleB = Math.floor(between(0, 361));
    for (let j = 0; j < 4; j++) {
      const u = C.pointOnLine(s, between(-0.2, 1.2));
      const r = C.rays(s, u);
      const mine = C.intersect(r.a.p, r.a.q, r.b.p, r.b.q);
      const theirs = aDrawPoint(s.A, s.B, u, s.angleA, s.angleB);
      if (!close(mine, theirs, 1e-7)) bad++;
    }
  }
  check("800 more intersections on random boards match Draw", bad === 0, `${bad} differences`);
}

/* --------------------------------------------------------- 3. drag semantics */

{
  let bad = 0;
  for (let i = 0; i < 200; i++) {
    const s = C.start({ rng: rnd });
    const target = P(between(-20, 500), between(-20, 350));
    const who = i % 3 === 0 ? "P" : i % 3 === 1 ? "Q" : "M";
    const got = C.move(s, who, target);
    if (who === "P") {
      const theirs = aDrag(s.P, target, 2);
      if (!close(got.P, theirs, 0) || !close(got.Q, s.Q, 0)) bad++;
    } else if (who === "Q") {
      const theirs = aDrag(s.Q, target, 2);
      if (!close(got.Q, theirs, 0) || !close(got.P, s.P, 0)) bad++;
    } else {
      const mid = C.pointOnLine(s, 0.5);
      const dx = target.x - mid.x, dy = target.y - mid.y;
      if (!close(got.P, P(s.P.x + dx, s.P.y + dy), 1e-9) ||
          !close(got.Q, P(s.Q.x + dx, s.Q.y + dy), 1e-9)) bad++;
    }
    if (!got.dragging || (who === "M" && !got.lineFree)) bad++;
  }
  check("200 drags follow Fix(2) and the whole-line translation", bad === 0, `${bad} differences`);

  const s = C.start({ rng: rnd });
  const dragged = C.move(s, "P", P(s.P.x + 10, s.P.y + 100));
  check("dragging P collects a dot", dragged.trace.length === 1);
  const released = C.endDrag(dragged);
  check("releasing clears the dot trail like repaint()", released.trace.length === 0 && !released.lineFree);
  const movedA = C.move(s, "A", P(180, 160));
  check("moving A leaves a single dot", movedA.trace.length === 1 && !movedA.dragging);
  check("the starting picture has no dots", s.trace.length === 0);
}

/* ------------------------------------------------------- 4. option ranges */

{
  let bad = 0;
  for (const v of [-1000, -181, -1, 0, 1, 30, 179, 180, 181, 359, 360, 361, 1000, NaN]) {
    const s = C.setAngles(C.start({}), v, v);
    if (s.angleA < 0 || s.angleA > 360 || s.angleB < 0 || s.angleB > 360 ||
        !Number.isInteger(s.angleA) || !Number.isInteger(s.angleB)) bad++;
  }
  check("both spin boxes stay on whole degrees 0..360", bad === 0, `${bad} out of range`);
  equal("default spinner values", [C.start({}).angleA, C.start({}).angleB], [30, 60]);
  equal("the illustration cannot end", C.result(C.start({})), null);
  equal("five draggable objects", C.legalMoves(), C.HANDLES);
}

/* --------------------------- an independent conic fit for the claim checks */

function solveAgain(M, rhs) {
  const n = rhs.length;
  const a = M.map((row, i) => row.slice().concat([rhs[i]]));
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[pivot][i])) pivot = r;
    if (Math.abs(a[pivot][i]) < 1e-14) return null;
    const tmp = a[i]; a[i] = a[pivot]; a[pivot] = tmp;
    for (let r = i + 1; r < n; r++) {
      const factor = a[r][i] / a[i][i];
      for (let c = i; c <= n; c++) a[r][c] -= factor * a[i][c];
    }
  }
  const v = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = a[i][n];
    for (let j = i + 1; j < n; j++) sum -= a[i][j] * v[j];
    v[i] = sum / a[i][i];
  }
  return v;
}

function fitAgain(points) {
  const pts = points.filter(finite);
  if (pts.length < 6) return null;
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const sc = Math.max(1, ...pts.map((p) => Math.hypot(p.x - cx, p.y - cy)));
  const rows = pts.map((p) => {
    const x = (p.x - cx) / sc, y = (p.y - cy) / sc;
    return [x * x, x * y, y * y, x, y, -1];
  });
  const M = Array.from({ length: 5 }, (_, i) =>
    Array.from({ length: 5 }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)));
  const rhs = Array.from({ length: 5 }, (_, i) => rows.reduce((s, r) => s + r[i] * r[5], 0));
  const v = solveAgain(M, rhs);
  if (!v) return null;
  const distance = (p) => {
    const x = (p.x - cx) / sc, y = (p.y - cy) / sc;
    const f = v[0] * x * x + v[1] * x * y + v[2] * y * y + v[3] * x + v[4] * y + 1;
    const gx = 2 * v[0] * x + v[1] * y + v[3], gy = v[1] * x + 2 * v[2] * y + v[4];
    return Math.abs(f) / (Math.hypot(gx, gy) || 1) * sc;
  };
  let worst = 0;
  for (const p of pts) worst = Math.max(worst, distance(p));
  return { worst, distance, discriminant: v[1] * v[1] - 4 * v[0] * v[2] };
}

function randomSetup() {
  let s = C.start({ rng: rnd });
  s.A = P(between(70, 240), between(90, 200));
  s.B = P(between(160, 330), between(90, 200));
  s.P = P(between(20, 100), between(40, 110));
  s.Q = P(between(350, 470), between(40, 110));
  return s;
}

/* ----------------------------- 5. the page's claim: the locus is a conic */

{
  let cases = 0, ellipses = 0, hyperbolas = 0, worst = 0, worstThrough = 0, bad = 0;
  for (let n = 0; n < 260; n++) {
    let s = randomSetup();
    s = C.setAngles(s, Math.floor(between(1, 360)), Math.floor(between(1, 360)));
    if (s.angleA % 180 === 0 && s.angleB % 180 === 0) continue;
    s = C.tracePath(s, 32);
    const visible = s.trace.filter((p) => finite(p) && Math.abs(p.x) < 3000 && Math.abs(p.y) < 3000);
    if (visible.length < 10) continue;
    const verdict = C.classify({ ...s, trace: visible });
    const again = fitAgain(visible);
    const through = again ? Math.max(again.distance(s.A), again.distance(s.B)) : Infinity;
    if (!verdict.passes || !again || again.worst > 0.5 || through > 0.5) bad++;
    cases++;
    worst = Math.max(worst, verdict.maxResidual, again ? again.worst : Infinity);
    worstThrough = Math.max(worstThrough, through);
    if (verdict.passes) {
      if (verdict.discriminant < 0) ellipses++; else hyperbolas++;
    }
  }
  check("260 random setups gave conics", bad === 0 && cases >= 200,
    `${cases} cases, ${bad} failures`);
  check("independent conic fit agrees with the core", worst < 0.5, `worst ${worst}`);
  check("the conic passes through both pencil vertices", worstThrough < 0.5,
    `worst distance ${worstThrough}`);
  check("both oval and open conics occur", ellipses > 0 && hyperbolas > 0,
    `${ellipses} ellipses, ${hyperbolas} hyperbolas`);
}

/* ------------------- 6. every 15° angle pair: conic or the stated exception */

{
  const setup = randomSetup();
  let conics = 0, lines = 0, bad = 0, worstLine = 0, worstThrough = 0;
  for (let a = 0; a <= 360; a += 15) {
    for (let b = 0; b <= 360; b += 15) {
      const s = C.tracePath(C.setAngles(setup, a, b), 24);
      const degenerate = a % 180 === 0 && b % 180 === 0;
      const verdict = C.classify(s);
      if (degenerate) {
        lines++;
        const off = Math.max(...s.trace.map((p) => lineDist(p, s.P, s.Q)));
        if (verdict.kind !== "line" || !verdict.passes || off > 1e-6) bad++;
        worstLine = Math.max(worstLine, off);
      } else {
        conics++;
        if (verdict.kind !== "conic" || !verdict.passes) bad++;
        worstThrough = Math.max(worstThrough, verdict.throughA, verdict.throughB);
      }
    }
  }
  check("all 625 angle pairs are classified as the page says", bad === 0,
    `${bad} wrong out of ${conics + lines}`);
  check("the half-turn exception gives points on line PQ", lines === 9 && worstLine < 1e-6,
    `${lines} pairs, worst ${worstLine}`);
  check("all non-exceptional conics pass through A and B", conics === 616 && worstThrough < 0.5,
    `${conics} pairs, worst ${worstThrough}`);
}

/* ----------------- 7. the half-turn exception over many random boards too */

{
  let bad = 0, checked = 0;
  for (let i = 0; i < 80; i++) {
    const s0 = randomSetup();
    for (const [a, b] of [[0, 0], [180, 0], [0, 180], [180, 180], [360, 360], [180, 360]]) {
      const s = C.setAngles(s0, a, b);
      const off = Math.max(...Array.from({ length: 17 }, (_, i) => {
        const u = C.pointOnLine(s, 0.06 + 0.88 * i / 16);
        return dist(C.compute({ ...s, P: u }).X, u);
      }));
      const verdict = C.classify(C.tracePath(s, 16));
      if (off > 1e-6 || !verdict.degenerate || !verdict.passes ||
          verdict.maxResidual > 1e-6) bad++;
      checked++;
    }
  }
  check("both half-turn angles always collapse the locus onto PQ", bad === 0,
    `${bad} failures in ${checked} cases`);
}

/* ------------------------------ 8. trail, saved position and the UI contract */

{
  const s0 = C.start({ rng: () => 0.4 });
  const full = C.tracePath(s0, 70);
  check("the Trace path helper makes one dot per sampled position", full.trace.length === 71);
  check("all traced points are finite board data", full.trace.every(finite));
  const verdict = C.classify(full);
  check("the default 30°/60° setup traces a conic", verdict.kind === "conic" && verdict.passes,
    JSON.stringify(verdict));
  const pos = C.position(full);
  const back = JSON.parse(JSON.stringify(pos));
  check("the saved position survives a JSON round trip", JSON.stringify(back) === JSON.stringify(pos));
  check("the saved position keeps the five points and both angles",
    finite(back.P) && finite(back.Q) && finite(back.A) && finite(back.B) &&
    back.angleA === 30 && back.angleB === 60);
  check("the saved trail is short", back.trace.length === 24);
  check("the status sentence reports the crossing and the angles",
    /The crossing is at \(-?\d+, -?\d+\)\. Angle A 30°, angle B 60°\./.test(C.describe(full)));
  const parallel = C.intersect(P(0, 10), P(100, 10), P(0, 11), P(100, 11));
  check("parallel rays give NaN in the core", !finite(parallel));
  check("the flags are independent of the geometry",
    C.setFlag(s0, "names", true).names && C.setFlag(s0, "showAngles", true).showAngles &&
    !C.setFlag(s0, "names", false).names);
}

done("newton-conics");
