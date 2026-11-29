#!/usr/bin/env node
"use strict";

/*
 * Logic test for radical-in-butterfly/radical-in-butterfly-core.js.
 *
 *   node porting/check-radical-in-butterfly.mjs
 *
 * The core is compared with a second, literal transcription of
 * RadicalInButterflyCanvas.Compute (and the GeoSDoub routines it calls) over a
 * lattice and thousands of random four-point pictures. Every claim made by the
 * cut-the-knot page is then checked on every regular picture, and separately on
 * the special "M is the midpoint of PQ" pictures that the page's proof needs.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("radical-in-butterfly/radical-in-butterfly-core.js", "RadicalInButterflyCore");
const P = (x, y) => ({ x, y });
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const f = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const max = (a, b) => Math.max(a, b);
const onCircle = (deg) => {
  const t = deg * Math.PI / 180;
  return P(C.CX + C.RADIUS * Math.cos(t), C.CY + C.RADIUS * Math.sin(t));
};

/* ------------------------------------------------------------------ 1. start */

const initial = C.start();
{
  check("initial circle is the applet's w/2, 11h/20, min(w,h)/3.5",
    initial.center.x === 210 && initial.center.y === 176 &&
    Math.abs(initial.radius - 320 / 3.5) < 1e-12);
  equal("the five fixed angles are the bytecode constants", C.ANGLES, {
    A: 5 * Math.PI / 4,
    C: 13 * Math.PI / 8,
    B: 20 * Math.PI / 9,
    D: 11 * Math.PI / 4,
  });
  check("all four starting points lie on the circle", C.NAMES.every((n) =>
    Math.abs(d(initial[n], initial.center) - initial.radius) < 1e-9));
  check("the checkboxes start as the applet leaves them: names, reflections and axes off",
    !initial.flags.names && !initial.flags.reflections && !initial.flags.radicals);
  check("the initial picture is not finished", C.result(initial) === null);
}

/* ------------------------------------------------------- 2. state transitions */

{
  const random = rng(99);
  let worst = 0;
  for (let i = 0; i < 400; i++) {
    const p = P(20 + random() * 380, 10 + random() * 300);
    worst = max(worst, Math.abs(d(C.onCircle(initial, p), initial.center) - initial.radius));
  }
  check("a dragged point is projected back onto the circle, 400 targets", worst < 1e-9,
    `worst radius error ${worst}`);

  const moved = C.move(initial, { type: "point", name: "A", point: P(200, 100) });
  check("a point move leaves the other three points and the flags alone",
    moved !== initial && d(moved.A, initial.A) > 0 &&
    ["B", "C", "D"].every((n) => moved[n] === initial[n]) &&
    JSON.stringify(moved.flags) === JSON.stringify(initial.flags));
  check("the moved point still lies on the circle",
    Math.abs(d(moved.A, initial.center) - initial.radius) < 1e-9);

  const withReflections = C.move(moved, { type: "flag", name: "reflections", value: true });
  const withAxes = C.move(withReflections, { type: "flag", name: "radicals", value: true });
  check("both checkboxes can be ticked", withAxes.flags.reflections && withAxes.flags.radicals);
  check("turning reflections off keeps the axes ticked but stops showing them",
    !C.move(withAxes, { type: "flag", name: "reflections", value: false }).flags.reflections &&
    C.move(withAxes, { type: "flag", name: "reflections", value: false }).flags.radicals);
  check("reset restores the fixed angles but keeps the checkbox states",
    C.move(withAxes, { type: "reset" }).flags.radicals &&
    d(C.move(withAxes, { type: "reset" }).A, initial.A) < 1e-12);
  check("unknown moves are refused",
    C.move(initial, null) === null && C.move(initial, { type: "jump", name: "A" }) === null &&
    C.move(initial, { type: "point", name: "M", point: P(1, 1) }) === null);
  check("the inputs are never mutated by a move",
    d(initial.A, onCircle(225)) < 1e-9 && initial.explored === false);
}

/* ------------------------------- 3. second transcription of the applet code */

/*
 * Literal GeoSDoub.Intersect(a,b,c,d): determinant threshold 1, NaN for
 * parallel lines. Kept separate from the core's vector helper.
 */
function jIntersect(a, b, c, dd) {
  const r1 = a.y - b.y, s1 = b.x - a.x, t1 = a.x * b.y - a.y * b.x;
  const r2 = c.y - dd.y, s2 = dd.x - c.x, t2 = c.x * dd.y - c.y * dd.x;
  const det = r1 * s2 - r2 * s1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((s1 * t2 - s2 * t1) / det, (t1 * r2 - t2 * r1) / det);
}

/** Literal GeoSDoub.IntersectY / IntersectX for a circle and a line. */
function jCircleLine(circle, R, x1, y1, x2, y2) {
  if (Math.abs(y1 - y2) <= 1) { // IntersectY
    const a = (y1 - y2) / (x1 - x2);
    const b = y2 - a * x2;
    const k = a * a + 1;
    const h = a * (b - circle.y) - circle.x;
    const q = circle.x * circle.x + (b - circle.y) * (b - circle.y) - R * R;
    const disc = h * h - k * q;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const xa = (-h + root) / k, xb = (-h - root) / k;
    return [P(xa, a * xa + b), P(xb, a * xb + b)];
  }
  // IntersectX
  const a = (x1 - x2) / (y1 - y2);
  const b = x2 - a * y2;
  const k = a * a + 1;
  const h = a * b - a * circle.y - circle.x;
  const q = circle.y * circle.y + (b - circle.x) * (b - circle.x) - R * R;
  const disc = h * h - k * q;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const yA = (-h + root) / k, yB = (-h - root) / k;
  return [P(a * yA + b, yA), P(a * yB + b, yB)];
}

function jOrientation(a, b, c) {
  const t = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return t > 0 ? 1 : -1;
}

function jCircumcenter(a, b, c) {
  const ab = P((a.x + b.x) / 2, (a.y + b.y) / 2);
  const bc = P((b.x + c.x) / 2, (b.y + c.y) / 2);
  const p3 = P(ab.x + (b.y - a.y), ab.y - (b.x - a.x));
  const p4 = P(bc.x + (c.y - b.y), bc.y - (c.x - b.x));
  return jIntersect(ab, p3, bc, p4);
}

function jCircleCircle(c, r, o, r2) {
  /* Literal GeoSDoub.IntersectCirclesX / IntersectCirclesY. */
  if (Math.abs(c.x - o.x) > 1) {
    const a = -(c.y - o.y) / (c.x - o.x);
    const b = (c.x * c.x - o.x * o.x + c.y * c.y - o.y * o.y -
      r * r + r2 * r2) / (2 * (c.x - o.x));
    const q = b - c.x;
    const k = a * a + 1;
    const h = a * q - c.y;
    const disc = h * h - k * (q * q + c.y * c.y - r * r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-h + root) / k, y2 = (-h - root) / k;
    return [P(a * y1 + b, y1), P(a * y2 + b, y2)];
  }
  if (Math.abs(c.y - o.y) > 1) {
    const a = -(c.x - o.x) / (c.y - o.y);
    const b = (c.y * c.y - o.y * o.y + c.x * c.x - o.x * o.x -
      r * r + r2 * r2) / (2 * (c.y - o.y));
    const q = b - c.y;
    const k = a * a + 1;
    const h = a * q - c.x;
    const disc = h * h - k * (q * q + c.x * c.x - r * r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x1 = (-h + root) / k, x2 = (-h - root) / k;
    return [P(x1, a * x1 + b), P(x2, a * x2 + b)];
  }
  // Concentric circles: GeoSDoub returns two copies of the centre.
  return [P(c.x, c.y), P(c.x, c.y)];
}

/** RadicalInButterflyCanvas.Compute(), transcribed from the bytecode. */
function appletCompute(s) {
  const names = ["A", "B", "C", "D"];
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (d(s[names[i]], s[names[j]]) < 4) return { early: true, finished: false };
    }
  }
  const M = jIntersect(s.A, s.B, s.C, s.D);
  if (!f(M)) return { early: true, finished: false };
  const cut = jCircleLine(s.center, s.radius, M.x, M.y, M.x + 200, M.y);
  let P0, Q0, chord = false;
  if (!cut) {
    P0 = P(0, M.y);
    Q0 = P(s.width, M.y);
  } else {
    const side = jOrientation(M, s.A, s.D);
    const same = jOrientation(M, s.A, cut[0]) === side;
    P0 = same ? cut[0] : cut[1];
    Q0 = same ? cut[1] : cut[0];
    chord = true;
  }
  const X = jIntersect(P0, Q0, s.A, s.D);
  const Y = jIntersect(P0, Q0, s.B, s.C);
  const Bp = P(2 * M.x - s.B.x, 2 * M.y - s.B.y);
  const Cp = P(2 * M.x - s.C.x, 2 * M.y - s.C.y);
  const T = P(2 * M.x - s.center.x, 2 * M.y - s.center.y);
  const o = jCircumcenter(s.A, Bp, s.D);
  const S = f(o) ? (d(o, s.A) + d(o, Bp) + d(o, s.D)) / 3 : NaN;
  const hits = jCircleCircle(s.center, s.radius, T, s.radius);
  let matches = false;
  if (hits && f(hits[0]) && f(hits[1])) {
    matches = d(P0, hits[0]) + d(Q0, hits[1]) < 4 ||
      d(Q0, hits[0]) + d(P0, hits[1]) < 4;
  }
  return {
    early: false, M, P: P0, Q: Q0, X, Y, Bp, Cp, T,
    S: f(o) ? { center: o, radius: S } : null,
    matches,
    finished: Boolean(chord && f(o) && f(X) && f(Y) && s.flags.reflections &&
      s.flags.radicals && matches),
  };
}

/* A lattice of four points on the circle, plus many random pictures. */
const samples = [initial];
for (const a of [180, 205, 230, 255]) {
  for (const b of [10, 35, 60, 85]) {
    for (const c of [120, 145, 170, 195]) {
      for (const dd of [290, 315, 340, 365]) {
        samples.push(C.start({ A: onCircle(a), B: onCircle(b), C: onCircle(c), D: onCircle(dd),
          flags: { reflections: true, radicals: true } }));
      }
    }
  }
}
const random = rng(20261128);
for (let i = 0; i < 3000; i++) {
  const angles = [0, 1, 2, 3].map(() => random() * 360);
  samples.push(C.start({
    A: onCircle(angles[0]), B: onCircle(angles[1]),
    C: onCircle(angles[2]), D: onCircle(angles[3]),
    flags: { reflections: i % 2 === 0, radicals: i % 3 === 0 },
  }));
}

const regular = samples.filter((s) => C.compute(s).defined && C.compute(s).chord);
{
  let nM = 0, nPQ = 0, nXY = 0, nRef = 0, nS = 0, nFinish = 0;
  for (const s of regular) {
    const a = C.compute(s), b = appletCompute(s);
    nM = max(nM, d(a.M, b.M));
    nPQ = max(nPQ, d(a.P, b.P), d(a.Q, b.Q));
    nXY = max(nXY, d(a.X, b.X), d(a.Y, b.Y));
    nRef = max(nRef, d(a.Bp, b.Bp), d(a.Cp, b.Cp), d(a.T.center, b.T));
    nS = max(nS, d(a.S.center, b.S.center), Math.abs(a.S.radius - b.S.radius));
    if (a.finished !== b.finished) nFinish++;
  }
  check(`M from the second transcription agrees on ${regular.length} pictures`, nM < 1e-7,
    `worst ${nM}`);
  check("P and Q, including the applet's orientation swap, agree", nPQ < 1e-7, `worst ${nPQ}`);
  check("X and Y agree", nXY < 1e-7, `worst ${nXY}`);
  check("B', C' and the reflected circle's centre agree", nRef < 1e-7, `worst ${nRef}`);
  check("the circle through A, B', D agrees", nS < 1e-7, `worst ${nS}`);
  check("CompareCircles' finished flag agrees", nFinish === 0, `${nFinish} disagreements`);
}

/* --------------------------------------------- 4. the page's claims, checked */

{
  let powerGap = 0, reflectedGap = 0;
  let cyclicFails = 0, midpointTrue = 0, reflectTrue = 0;
  for (const s of regular) {
    const g = C.compute(s);
    const mA = d(s.A, g.M), mB = d(s.B, g.M);
    const mC = d(s.C, g.M), mD = d(s.D, g.M);
    powerGap = max(powerGap, Math.abs(mA * mB - mC * mD));
    reflectedGap = max(reflectedGap,
      Math.abs(mA * d(g.Bp, g.M) - d(g.Cp, g.M) * mD));
    if (!g.claims.cyclic) cyclicFails++;
    if (g.claims.midpointPQ) midpointTrue++;
    if (g.claims.reflectedCircle) reflectTrue++;
  }
  check(`AM x BM = CM x DM (power of M) on ${regular.length} pictures`,
    powerGap < 1e-6, `worst gap ${powerGap}`);
  check("AM x B'M = C'M x DM after the reflections", reflectedGap < 1e-6,
    `worst gap ${reflectedGap}`);
  check("A, B', C', D really are cyclic", cyclicFails === 0, `${cyclicFails} failures`);
  /* The page assumes M is the midpoint of PQ. The applet instead cuts the
   * circle with the horizontal line through M, so this is false in general. */
  check(`the page's "M is the midpoint of PQ" fails on ${regular.length - midpointTrue} pictures`,
    midpointTrue < regular.length / 10, `${midpointTrue} of ${regular.length} satisfied it`);
  check(`T' does not pass through P and Q in ${regular.length - reflectTrue} pictures`,
    reflectTrue < regular.length / 10, `${reflectTrue} of ${regular.length} satisfied it`);
  check("the starting picture itself has neither midpoint PQ nor the butterfly equality",
    !C.compute(initial).claims.midpointPQ && !C.compute(initial).claims.reflectedCircle &&
    !C.compute(initial).claims.midpointXY);
}

/** Build the picture the page's proof assumes: a chord PQ bisected by M. */
function midpointPicture(dy, direction1, direction2) {
  const M = P(C.CX, C.CY + dy);
  const onRay = (deg) => {
    const t = deg * Math.PI / 180;
    const u = P(Math.cos(t), Math.sin(t));
    const f0 = P(M.x - C.CX, M.y - C.CY);
    const b = 2 * (f0.x * u.x + f0.y * u.y);
    const k = f0.x * f0.x + f0.y * f0.y - C.RADIUS * C.RADIUS;
    const root = Math.sqrt(b * b - 4 * k);
    return [
      P(M.x + (-b + root) / 2 * u.x, M.y + (-b + root) / 2 * u.y),
      P(M.x + (-b - root) / 2 * u.x, M.y + (-b - root) / 2 * u.y),
    ];
  };
  const [A, B] = onRay(direction1);
  const [Cc, D] = onRay(direction2);
  return C.start({ A, B, C: Cc, D, flags: { reflections: true, radicals: true } });
}

{
  let count = 0, failures = 0, worstMid = 0, worstConc = 0;
  for (const dy of [-50, -35, -20, -5, 5, 20, 35, 50]) {
    for (const t1 of [20, 60, 100, 140]) {
      for (const t2 of [200, 240, 280, 320]) {
        const s = midpointPicture(dy, t1, t2);
        const g = C.compute(s);
        if (!g.defined) continue;
        count++;
        worstMid = max(worstMid, g.residuals.midpointXY);
        worstConc = max(worstConc, g.residuals.concurrence);
        if (!(g.claims.midpointPQ && g.claims.reflectedCircle && g.claims.cyclic &&
          g.claims.concurrent && g.claims.midpointXY && g.finished &&
          C.result(s) === "done")) failures++;
      }
    }
  }
  check(`all page claims hold on ${count} pictures with M at the chord's midpoint`,
    count >= 90 && failures === 0, `${failures} failures`);
  check("the butterfly equality is exact to floating-point precision there",
    worstMid < 1e-6, `worst MX-MY midpoint gap ${worstMid}`);
  check("PQ, AD and B'C' concur there", worstConc < 1e-6, `worst gap ${worstConc}`);
}

/* ----------------------------------------------------------- 5. edges/quirks */

{
  const close = C.start({
    A: onCircle(10), B: onCircle(11), C: onCircle(200), D: onCircle(300),
  });
  check("two points under 4 apart stop Compute() before anything is drawn",
    !C.compute(close).defined);
  const parallel = C.start({
    A: onCircle(10), B: onCircle(190), C: onCircle(60), D: onCircle(240),
  });
  check("two diameters through the centre still give a point M", f(C.compute(parallel).M));
  const melted = C.compute(parallel);
  check("a degenerate reflected circle leaves the cyclic claim false, not null",
    melted.claims.cyclic === false && typeof melted.claims.cyclic === "boolean");

  /* Push M outside T: the horizontal line misses the circle and the applet
   * falls back to fake ends at x=0 and x=width. */
  let outside = null;
  const scan = rng(7);
  for (let i = 0; i < 2000 && !outside; i++) {
    const s = C.start({
      A: onCircle(scan() * 360), B: onCircle(scan() * 360),
      C: onCircle(scan() * 360), D: onCircle(scan() * 360),
      flags: { reflections: true, radicals: true },
    });
    const g = C.compute(s);
    if (f(g.M) && !g.chord && g.defined === false &&
      d(g.M, s.center) > s.radius) outside = { s, g };
  }
  check("an outside M makes the horizontal line miss the circle", Boolean(outside));
  if (outside) {
    check("the applet's fallback ends sit on the canvas edges, not on T",
      outside.g.P.x === 0 && outside.g.Q.x === outside.s.width &&
      outside.g.P.y === outside.g.M.y && outside.g.Q.y === outside.g.M.y);
    check("the fallback never satisfies CompareCircles", !outside.g.finished);
  }
  const finished = midpointPicture(30, 200, 340);
  check("the done flag is sticky when Compute returns early later",
    C.result(C.move(finished, { type: "reset", keepExplored: true })) === "done" &&
    C.result(C.start({ flags: { reflections: true, radicals: true } })) === null);
}

done("radical-in-butterfly");
