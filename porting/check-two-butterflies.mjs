#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-butterflies/two-butterflies-core.js.
 *
 *   node porting/check-two-butterflies.mjs
 *
 * Three layers:
 *  1. The applet's own methods (GeoSDoub.Intersect with its |det| <= 1
 *     test, init()'s centre/radius/quadrant placement, and Finished()'s
 *     greedy first-three-dots scan with its 1.3 tolerance) are transcribed
 *     a second time straight from the bytecode and compared with the core
 *     over many seeds, canvas sizes and drags, including the greedy
 *     scan's own quirks (exact-1.3 is not a match, a red dot is used once,
 *     the fourth blue dot is never looked at).
 *  2. The page's main claim — if three corresponding dots coincide, the
 *     fourth pair coincides too — is tested by an independent
 *     construction: a red chain is built on the circle through the first
 *     three blue dots only (line/conic algebra written differently from
 *     both the core and the page's proof), and the fourth red dot, which
 *     the construction never touches, is compared with the fourth blue
 *     dot. Every choice of omitted side is tried, the porism below it
 *     (2n sides, n = 2, 3, 4), and the page's wider remarks: two different
 *     circles through A and B, A and B merely on the radical axis, and an
 *     ellipse in place of the circle. The polynomial relation in the
 *     page's first proof is checked and inverted to solve for the fourth
 *     coordinate. The reflection behind the "double butterfly" form is
 *     checked as a symmetry.
 *  3. Dragging (every one of the ten handles projected onto the circle),
 *     lineUp, reset, result and the degenerate parallel-side cases.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-butterflies/two-butterflies-core.js", "TwoButterfliesCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finitePt = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const samePoint = (p, q, tol) => {
  if (p == null || q == null) return p == null && q == null;
  if (Number.isNaN(p.x) || Number.isNaN(q.x)) return Number.isNaN(p.x) && Number.isNaN(q.x);
  return Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
};
const SIDES = [[0, 1], [1, 3], [3, 2], [2, 0]];
const CHAIN = [0, 1, 3, 2];

/* ------------- second transcription: the applet's methods, literally ---- */

/* GeoSDoub.Intersect: |det| <= 1 is "parallel" and yields a NaN point. */
function appIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) <= 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* Finished(): VP/VQ vectors, FindMatch scans in order for dist < 1.3,
 * first three VP entries only, matched VQ entries removed. A NaN dot
 * (parallel side, in the applet drawn as nothing) matches nothing. */
function appFinished(PP, QQ) {
  const vp = PP.slice();
  const vq = QQ.slice();
  if (!vp[0]) return false;
  for (let i = 0; i < 3; i++) {
    let found = null;
    for (const q of vq) {
      if (finitePt(vp[i]) && finitePt(q) && dist(vp[i], q) < 1.3) { found = q; break; }
    }
    if (!found) return false;
    vq.splice(vq.indexOf(found), 1);
  }
  return true;
}

function appMeasurements(s) {
  return {
    PP: SIDES.map(([i, j]) => appIntersect(s.P[i], s.P[j], s.A, s.B)),
    QQ: SIDES.map(([i, j]) => appIntersect(s.Q[i], s.Q[j], s.A, s.B)),
  };
}

/* ------------- independent geometry for the page's claims --------------- */

/* Line/line intersection by parameters (not the core's determinant form). */
function paramIntersect(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  const scale = Math.hypot(rx, ry) * Math.hypot(sx, sy);
  if (!Number.isFinite(den) || Math.abs(den) <= 1e-12 * Math.max(1, scale)) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

/* A conic A x^2 + B xy + C y^2 + D x + E y + F = 0. */
const conicCircle = (cx, cy, r) => ({
  A: 1, B: 0, Cc: 1, D: -2 * cx, E: -2 * cy, F: cx * cx + cy * cy - r * r,
});
const conicEllipse = (cx, cy, a, b) => ({
  A: 1 / (a * a), B: 0, Cc: 1 / (b * b), D: 0, E: -2 * cy / (b * b),
  F: (cy * cy) / (b * b) - 1,
});
const conicValue = (k, p) =>
  k.A * p.x * p.x + k.B * p.x * p.y + k.Cc * p.y * p.y + k.D * p.x + k.E * p.y + k.F;

/* The other intersection of line(known, through) with the conic, given
 * that `known` is on it: substituting known + t*dir gives t*(A2*t + B2)
 * = 0, whose non-zero root is t = -B2/A2. */
function conicOther(k, known, through) {
  const dx = through.x - known.x, dy = through.y - known.y;
  if (Math.hypot(dx, dy) < 1e-12) return null;
  const A2 = k.A * dx * dx + k.B * dx * dy + k.Cc * dy * dy;
  const B2 = (2 * k.A * known.x + k.B * known.y + k.D) * dx +
             (k.B * known.x + 2 * k.Cc * known.y + k.E) * dy;
  if (Math.abs(A2) < 1e-18) return null;
  const t = -B2 / A2;
  if (Math.abs(t) < 1e-15) return null;
  return { x: known.x + t * dx, y: known.y + t * dy };
}

/* Intersections of the four sides of a chain (4 vertices in chain order)
 * with the line AB, recomputed independently. */
function chainDots(chain, A, B) {
  return chain.map((v, i) => paramIntersect(v, chain[(i + 1) % chain.length], A, B));
}

const chainOf = (verts) => CHAIN.map((i) => verts[i]);
const vertsOf = (chain) => {
  const v = [null, null, null, null];
  CHAIN.forEach((idx, i) => { v[idx] = chain[i]; });
  return v;
};

/* Build a chain on a conic through the given dots, in order, starting
 * at `start`. Returns null if any step is degenerate. */
function buildChain(k, start, dots) {
  const chain = [start];
  for (const dot of dots) {
    const next = conicOther(k, chain[chain.length - 1], dot);
    if (!next) return null;
    chain.push(next);
  }
  return chain;
}

/* Is this intersection far inside the ill-conditioned zone? (kept honest:
 * such cases are skipped and counted, never asserted on) */
function wellConditioned(dots, A, B, centre, radius) {
  if (!dots.every(Boolean)) return false;
  return dots.every((p) => dist(p, centre) <= 8 * radius) &&
    dots.every((p) => dist(p, A) >= 1e-9 && dist(p, B) >= 1e-9);
}

/* ------------------------------------- 1. start(): the applet's init() --- */

{
  const s = C.start();
  check("the default canvas is the applet's 400 x 300 (WIDTH/HEIGHT hints)", s.width === 400 && s.height === 300);
  check("centre and radius follow init(): (w/2, h/2), int(min(w,h)/3)",
    s.center.x === 200 && s.center.y === 150 && s.radius === 100 && s.circle.r === 100);
  const sizesOk = [[640, 414], [300, 400], [401, 299], [1000, 200], [123, 456]].every(([w, h]) => {
    const t = C.start({ width: w, height: h, seed: 5 });
    return t.center.x === Math.trunc(w / 2) && t.center.y === Math.trunc(h / 2) &&
      t.radius === Math.trunc(Math.min(w, h) / 3);
  });
  check("centre/radius formulas hold at five other canvas sizes", sizesOk);

  const pts = [...s.P, ...s.Q, s.A, s.B];
  check("all ten starting points lie on the circle", pts.every((p) => Math.abs(dist(p, s.center) - s.radius) < 1e-9));

  let rangesOk = true;
  for (let seed = 1; seed <= 300; seed++) {
    const t = C.start({ seed });
    for (let i = 0; i < 4; i++) {
      const aP = C.angleOf(t.center, t.P[i]), aQ = C.angleOf(t.center, t.Q[i]);
      if (!(aP >= i * Math.PI / 2 && aP < (i + 1) * Math.PI / 2)) rangesOk = false;
      if (!(aQ >= i * Math.PI / 2 && aQ < (i + 1) * Math.PI / 2)) rangesOk = false;
    }
    const aA = C.angleOf(t.center, t.A), aB = C.angleOf(t.center, t.B);
    if (!(aA >= 3 * Math.PI / 8 && aA < 5 * Math.PI / 8)) rangesOk = false;
    if (!(aB >= 11 * Math.PI / 8 && aB < 13 * Math.PI / 8)) rangesOk = false;
  }
  check("seeded starts keep the applet's quadrant ranges for P, Q, A and B (300 seeds)", rangesOk);

  check("the opening figure is not already finished", C.finished(s) === false && C.result(s) === null);
  check("the position is plain JSON data", JSON.parse(JSON.stringify(s)).P.length === 4 &&
    JSON.parse(JSON.stringify(s)).Q[2].x === s.Q[2].x);

  const explicit = C.start({ angles: { P: [0.2, 2.0, 3.4, 5.0], Q: [0.7, 1.9, 4.0, 5.5], A: 1.2, B: 4.4 } });
  check("explicit angles are honoured", Math.abs(C.angleOf(explicit.center, explicit.P[2]) - 3.4) < 1e-12 &&
    Math.abs(C.angleOf(explicit.center, explicit.A) - 1.2) < 1e-12 &&
    Math.abs(C.angleOf(explicit.center, explicit.B) - 4.4) < 1e-12);
}

/* ----------------- 2. measurements and Finished() against the applet ---- */

{
  let ok = true, compared = 0, defined = 0;
  for (const [w, h] of [[400, 300], [640, 414], [300, 401], [401, 299]]) {
    for (let seed = 1; seed <= 80; seed++) {
      const s = C.start({ width: w, height: h, seed });
      const mine = C.measurements(s);
      const theirs = appMeasurements(s);
      const tol = 1e-7 * Math.max(1, s.radius);
      for (let i = 0; i < 4; i++) {
        if (!samePoint(mine.PP[i] === null ? { x: NaN, y: NaN } : mine.PP[i], theirs.PP[i], tol)) ok = false;
        if (!samePoint(mine.QQ[i] === null ? { x: NaN, y: NaN } : mine.QQ[i], theirs.QQ[i], tol)) ok = false;
        compared += 2;
      }
      if (mine.defined) defined++;
      if (mine.finished !== appFinished(theirs.PP, theirs.QQ)) ok = false;
    }
  }
  check("PP/QQ dots match a literal GeoSDoub.Intersect transcription (4 sizes x 80 seeds)", ok && compared === 2560);
  check("most of those figures have all eight dots defined", defined > 280);
}

{
  /* Hand-built dot sets for the greedy scan itself. */
  const z = { x: 0, y: 0 };
  check("a dot exactly 1.3 away does not match (the test is < 1.3, not <=)",
    C.greedyMatches([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }],
      [{ x: 1.3, y: 0 }, { x: 10.2, y: 0 }, { x: 20.2, y: 0 }]).finished === false);
  check("a red dot can cover only one blue dot (matched dots are removed)",
    C.greedyMatches([z, { x: 0.4, y: 0 }, { x: 20, y: 0 }],
      [{ x: 0.2, y: 0 }, { x: 20.2, y: 0 }, { x: 99, y: 99 }]).finished === false);
  const greedy = C.greedyMatches(
    [{ x: 0, y: 0 }, { x: 0, y: 5 }, { x: 50, y: 0 }, { x: 90, y: 90 }],
    [{ x: 0.5, y: 0 }, { x: 0, y: 1.1 }, { x: 50.4, y: 0 }]);
  check("the scan is greedy, not optimal: taking the first match can strand a later dot",
    greedy.finished === false && greedy.matched === 1);
  const fourthIgnored = C.greedyMatches(
    [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 500, y: 500 }],
    [{ x: 0.5, y: 0 }, { x: 10.5, y: 0 }, { x: 20.5, y: 0 }, { x: 900, y: 900 }]);
  check("Finished() never looks at the fourth blue dot (applet quirk, kept)",
    fourthIgnored.finished === true && fourthIgnored.matched === 3);
  check("a missing (null) blue dot cannot match", C.greedyMatches([null, z, z], [z, z, z]).finished === false);
}

{
  let ok = true, episodes = 0;
  const random = rng(777);
  for (let i = 0; i < 500; i++) {
    let s = C.start({ seed: 1000 + i });
    if (i % 2 === 0) s = C.lineUp(s);
    /* a few random drags, then compare Finished() with the transcription */
    const name = C.POINT_NAMES[Math.floor(random() * 10)];
    const ang = random() * 2 * Math.PI;
    s = C.withPoint(s, name, {
      x: s.center.x + 140 * Math.cos(ang), y: s.center.y + 140 * Math.sin(ang),
    });
    const theirs = appMeasurements(s);
    if (C.finished(s) !== appFinished(theirs.PP, theirs.QQ)) ok = false;
    episodes++;
  }
  check("Finished() matches the transcription after 500 random drags (half from lined-up figures)", ok && episodes === 500);
}

/* ----------------------------------- 3. dragging, lineUp, reset -------- */

{
  let ok = true, count = 0;
  const random = rng(31337);
  for (let trial = 0; trial < 60; trial++) {
    const s = C.start({ seed: 500 + trial });
    const before = JSON.stringify(s);
    for (const name of C.POINT_NAMES) {
      const ang = random() * 2 * Math.PI;
      const raw = { x: s.center.x + (80 + random() * 120) * Math.cos(ang),
                    y: s.center.y + (80 + random() * 120) * Math.sin(ang) };
      const t = C.withPoint(s, name, raw);
      const moved = C.getPoint(t, name);
      if (Math.abs(dist(moved, t.center) - t.radius) > 1e-9) ok = false;
      if (samePoint(moved, C.getPoint(s, name), 1e-12)) ok = false; /* it really moved */
      for (const otherName of C.POINT_NAMES) {
        if (otherName !== name && !samePoint(C.getPoint(t, otherName), C.getPoint(s, otherName), 0)) ok = false;
      }
      count++;
    }
    if (JSON.stringify(s) !== before) ok = false; /* input untouched */
  }
  check("every one of the ten handles drags onto the circle, moving only itself, without mutating the input",
    ok && count === 600);
  const s = C.start({ seed: 9 });
  check("an unknown handle name is refused", C.withPoint(s, "Z9", { x: 0, y: 0 }) === s);
  check("dragging onto the centre lands on the angle-0 point",
    samePoint(C.onCircle(s.circle, s.center), { x: s.center.x + s.radius, y: s.center.y }, 0));
}

{
  let ok = true, cases = 0, nearParallel = 0;
  const random = rng(90210);
  for (let i = 0; i < 400; i++) {
    const s = C.start({ seed: 2000 + i, width: 400, height: 300 });
    const up = C.lineUp(s);
    const m = C.measurements(up);
    if (!m.finished || C.result(up) !== "done") ok = false;
    if (!m.firstThreeCorresponding) ok = false;
    if (m.allFourCorresponding) {
      /* the usual case */
    } else if (!m.defined) {
      /* The applet's |det| <= 1 test blanks a near-parallel fourth dot;
       * the exact intersection still has to land on the blue one. */
      nearParallel++;
      const pp3 = C.intersectExact(up.P[2], up.P[0], up.A, up.B);
      const qq3 = C.intersectExact(up.Q[2], up.Q[0], up.A, up.B);
      if (pp3 && qq3 && dist(pp3, qq3) > 1e-4) ok = false;
    } else {
      ok = false;
    }
    /* Q0 is the free parameter: lineUp keeps it where it was. */
    if (!samePoint(up.Q[0], s.Q[0], 1e-12)) ok = false;
    if (!samePoint(up.A, s.A, 0) || !up.P.every((p, j) => samePoint(p, s.P[j], 0))) ok = false;
    /* the independent construction, from independently computed dots */
    const PPind = chainDots(chainOf(s.P), s.A, s.B);
    const chain = buildChain(conicCircle(s.center.x, s.center.y, s.radius), s.Q[0],
      [PPind[0], PPind[1], PPind[2]]);
    if (!chain) continue;
    const expectedQ = vertsOf(chain);
    for (let j = 0; j < 4; j++) if (!samePoint(up.Q[j], expectedQ[j], 1e-6)) ok = false;
    cases++;
  }
  check("lineUp builds exactly the chain the independent construction builds (400 seeds)", ok && cases > 380);
  check("after lineUp the fourth corresponding pair matches too (the theorem at work)", ok && nearParallel <= 5);
  check("the applet's pixel test blanks the fourth dot in at most a handful of those seeds", nearParallel <= 5);

  const again = C.lineUp(C.start({ seed: 26 }));
  const reLined = C.lineUp(again);
  check("lineUp is idempotent on an already lined-up figure",
    again.Q.every((p, j) => samePoint(p, reLined.Q[j], 1e-9)));

  const r1 = C.reset(C.start({ seed: 26 }));
  check("Reset advances the seed and keeps the canvas size",
    r1.seed === 27 && r1.width === 400 && r1.height === 300 &&
    r1.P.every((p) => Math.abs(dist(p, r1.center) - r1.radius) < 1e-9));
}

/* ----------------------- 4. the main theorem, independently built ------- */

function theoremCases({ trials, quadrantStyle, random }) {
  let ok = true, valid = 0;
  const circle = { x: 0, y: 0, r: 100 };
  const conic = conicCircle(0, 0, 100);
  for (let i = 0; i < trials; i++) {
    const aA = random() * 2 * Math.PI;
    let aB = random() * 2 * Math.PI;
    if (Math.abs(Math.sin(aB - aA)) < 0.3) continue;
    const A = C.pointOnCircle(circle, aA), B = C.pointOnCircle(circle, aB);
    const P = [];
    for (let j = 0; j < 4; j++) {
      const ang = quadrantStyle ? (Math.PI / 2) * (j + random()) : random() * 2 * Math.PI;
      P.push(C.pointOnCircle(circle, ang));
    }
    const PP = chainDots(chainOf(P), A, B);
    if (!wellConditioned(PP, A, B, circle, 100)) continue;
    const startPt = C.pointOnCircle(circle, random() * 2 * Math.PI);
    const chain = buildChain(conic, startPt, [PP[0], PP[1], PP[2]]);
    if (!chain || chain.some((p) => Math.abs(conicValue(conic, p)) > 1e-6)) continue;
    const QQ = chainDots(chain, A, B);
    if (!QQ.every(Boolean) || !wellConditioned(QQ, A, B, circle, 100)) continue;
    valid++;
    for (let j = 0; j < 3; j++) if (dist(QQ[j], PP[j]) > 1e-5) ok = false;
    if (dist(QQ[3], PP[3]) > 1e-5) ok = false; /* the predicted fourth dot */
  }
  return { ok, valid };
}

{
  const random = rng(13579);
  const a = theoremCases({ trials: 3000, quadrantStyle: true, random });
  check("main theorem: a red chain through the first three blue dots puts its fourth dot on the fourth blue dot (quadrant starts)", a.ok);
  check("…on at least 1,500 well-conditioned quadrant cases", a.valid > 1500);
  const b = theoremCases({ trials: 3000, quadrantStyle: false, random });
  check("main theorem also holds for fully random vertex angles (not just quandrants)", b.ok);
  check("…on at least 1,500 well-conditioned random cases", b.valid > 1500);
}

{
  /* Whichever of the four corresponding dots is left out, the chain
   * built through the other three predicts it. */
  let ok = true;
  const counts = [0, 0, 0, 0];
  const random = rng(24680);
  const circle = { x: 0, y: 0, r: 100 };
  const conic = conicCircle(0, 0, 100);
  for (let i = 0; i < 2400; i++) {
    const omitted = i % 4;
    const A = C.pointOnCircle(circle, random() * 2 * Math.PI);
    const B = C.pointOnCircle(circle, random() * 2 * Math.PI);
    if (Math.abs(Math.sin(C.angleOf(circle, B) - C.angleOf(circle, A))) < 0.3) continue;
    const P = Array.from({ length: 4 }, () => C.pointOnCircle(circle, random() * 2 * Math.PI));
    const PP = chainDots(chainOf(P), A, B);
    if (!wellConditioned(PP, A, B, circle, 100)) continue;
    /* dots in chain order starting just after the omitted side */
    const order = [0, 1, 2, 3].map((j) => PP[(omitted + 1 + j) % 4]);
    const startPt = C.pointOnCircle(circle, random() * 2 * Math.PI);
    const built = buildChain(conic, startPt, order);
    if (!built) continue;
    /* `built` is the chain rotated: rotate it back so side j is again
     * between chain vertices j and j+1. */
    const chain = built.map((_, j) => built[(j - (omitted + 1) % 4 + 4) % 4 + (omitted + 1) % 4 - (omitted + 1) % 4]);
    /* simpler and unambiguous: rebuild the vertex list directly */
    const rotated = [null, null, null, null];
    for (let j = 0; j < 4; j++) rotated[(omitted + 1 + j) % 4] = built[j];
    const QQ = chainDots(rotated, A, B);
    if (!QQ.every(Boolean)) continue;
    counts[omitted]++;
    for (let j = 0; j < 4; j++) if (dist(QQ[j], PP[j]) > 1e-5) ok = false;
    void chain;
  }
  check("the theorem holds whichever one of the four dots is omitted", ok);
  check("…with at least 300 cases omitting each side", counts.every((n) => n > 300));
}

/* ------------------------------------- 5. the porism (2n sides) --------- */

{
  /* Page claim: for P1..P_{2n} on AB, if one starting point K closes a
   * 2n-step chain through them on the circle, every starting point does. */
  let ok = true;
  const counts = {};
  const random = rng(112233);
  const circle = { x: 0, y: 0, r: 100 };
  const conic = conicCircle(0, 0, 100);
  for (const n of [2, 3, 4]) {
    counts[n] = 0;
    for (let i = 0; i < 700; i++) {
      const A = C.pointOnCircle(circle, random() * 2 * Math.PI);
      const B = C.pointOnCircle(circle, random() * 2 * Math.PI);
      if (Math.abs(Math.sin(C.angleOf(circle, B) - C.angleOf(circle, A))) < 0.3) continue;
      /* a closing chain: random vertices, dots are their side crossings */
      const V = Array.from({ length: 2 * n }, () => C.pointOnCircle(circle, random() * 2 * Math.PI));
      const dots = V.map((v, j) => paramIntersect(v, V[(j + 1) % (2 * n)], A, B));
      if (!wellConditioned(dots, A, B, circle, 100)) continue;
      /* a different start must close through the same dots */
      const startPt = C.pointOnCircle(circle, random() * 2 * Math.PI);
      let cur = startPt, bad = false;
      for (const dot of dots) {
        const next = conicOther(conic, cur, dot);
        if (!next) { bad = true; break; }
        cur = next;
      }
      if (bad) continue;
      counts[n]++;
      if (dist(cur, startPt) > 1e-4) ok = false;
    }
  }
  check("the porism holds for 2n = 4, 6 and 8 sides: any start closes once one start does", ok);
  check("…on at least 300 cases for each n", counts[2] > 300 && counts[3] > 300 && counts[4] > 300);
}

/* -------- 6. wider remarks: other circles, radical axis, other conics -- */

function conicTheorem({ blueConic, bluePoint, redConic, redPoint, A, B, trials, random }) {
  let ok = true, valid = 0;
  for (let i = 0; i < trials; i++) {
    const P = Array.from({ length: 4 }, () => bluePoint(random));
    const PP = chainDots(chainOf(P), A, B);
    if (!PP.every(Boolean)) continue;
    if (PP.some((p) => dist(p, { x: 0, y: 0 }) > 800)) continue;
    const chain = buildChain(redConic, redPoint(random), [PP[0], PP[1], PP[2]]);
    if (!chain || chain.some((p) => Math.abs(conicValue(redConic, p)) > 1e-7)) continue;
    const QQ = chainDots(chain, A, B);
    if (!QQ.every(Boolean) || QQ.some((p) => dist(p, { x: 0, y: 0 }) > 800)) continue;
    valid++;
    if (dist(QQ[3], PP[3]) > 1e-4) ok = false;
    for (let j = 0; j < 3; j++) if (dist(QQ[j], PP[j]) > 1e-4) ok = false;
  }
  return { ok, valid };
}

{
  const random = rng(445566);
  const A = { x: -100, y: 0 }, B = { x: 100, y: 0 };
  const onUnit100 = (r) => {
    const a = r() * 2 * Math.PI;
    return { x: 100 * Math.cos(a), y: 100 * Math.sin(a) };
  };
  const diffCircles = conicTheorem({
    blueConic: conicCircle(0, 0, 100), bluePoint: onUnit100,
    redConic: conicCircle(0, 40, Math.sqrt(11600)),
    redPoint: (r) => {
      const a = r() * 2 * Math.PI, rad = Math.sqrt(11600);
      return { x: rad * Math.cos(a), y: 40 + rad * Math.sin(a) };
    },
    A, B, trials: 1200, random,
  });
  check("two different circles through A and B: sharing three dots still forces the fourth", diffCircles.ok);
  check("…on at least 600 cases", diffCircles.valid > 600);

  /* Radical axis of (0,0,r=100) and (0,60,r=80) is the line y = 60;
   * A and B below are on it but on neither circle. */
  const A2 = { x: -40, y: 60 }, B2 = { x: 40, y: 60 };
  const power = (c, r, p) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 - r * r;
  check("the test's A and B really are on the radical axis and on neither circle",
    Math.abs(power({ x: 0, y: 0 }, 100, A2) - power({ x: 0, y: 60 }, 80, A2)) < 1e-9 &&
    Math.abs(power(A2, 0, A2)) >= 0 && power({ x: 0, y: 0 }, 100, A2) !== 0 &&
    power({ x: 0, y: 60 }, 80, A2) !== 0);
  const radical = conicTheorem({
    blueConic: conicCircle(0, 0, 100), bluePoint: onUnit100,
    redConic: conicCircle(0, 60, 80),
    redPoint: (r) => {
      const a = r() * 2 * Math.PI;
      return { x: 80 * Math.cos(a), y: 60 + 80 * Math.sin(a) };
    },
    A: A2, B: B2, trials: 1200, random,
  });
  check("circles that never meet: A and B on the radical axis is enough", radical.ok);
  check("…on at least 600 cases", radical.valid > 600);

  /* An ellipse through A and B in place of the second circle. */
  const ea = 120, eb = Math.sqrt(900 / (1 - (100 / 120) ** 2));
  const ellipseConic = conicEllipse(0, 30, ea, eb);
  check("the test ellipse really passes through A and B",
    Math.abs(conicValue(ellipseConic, A)) < 1e-12 && Math.abs(conicValue(ellipseConic, B)) < 1e-12);
  const onEllipse = conicTheorem({
    blueConic: conicCircle(0, 0, 100), bluePoint: onUnit100,
    redConic: ellipseConic,
    redPoint: (r) => {
      const a = r() * 2 * Math.PI;
      return { x: ea * Math.cos(a), y: 30 + eb * Math.sin(a) };
    },
    A, B, trials: 1200, random,
  });
  check("an ellipse may replace the circle (the claim is incidence-only)", onEllipse.ok);
  check("…on at least 600 cases", onEllipse.valid > 600);
}

/* ----------------- 7. the page's polynomial proof, checked numerically -- */

{
  /* With coordinates x measured along AB (A at 0, B at 1), the dots
   * p, q, r, s of one cyclic butterfly satisfy
   *   (a-p)(a-r)(b-q)(b-s) = (a-q)(a-s)(b-p)(b-r),
   * because both sides come from the circle equation restricted to AB
   * vanishing at A and at B. Rearranged, it solves for s. */
  let relationOk = true, solveOk = true, valid = 0;
  const random = rng(998877);
  const circle = { x: 0, y: 0, r: 100 };
  for (let i = 0; i < 3000; i++) {
    const A = C.pointOnCircle(circle, random() * 2 * Math.PI);
    const B = C.pointOnCircle(circle, random() * 2 * Math.PI);
    if (Math.abs(Math.sin(C.angleOf(circle, B) - C.angleOf(circle, A))) < 0.3) continue;
    const P = Array.from({ length: 4 }, () => C.pointOnCircle(circle, random() * 2 * Math.PI));
    const PP = chainDots(chainOf(P), A, B);
    if (!wellConditioned(PP, A, B, circle, 100)) continue;
    const L = dist(A, B);
    const u = { x: (B.x - A.x) / L, y: (B.y - A.y) / L };
    const coord = (p) => ((p.x - A.x) * u.x + (p.y - A.y) * u.y) / L;
    const [p, q, r, s] = PP.map(coord);
    if (![p, q, r, s].every((v) => Math.abs(v) < 10)) continue;
    const a = 0, b = 1;
    const lhs = (a - p) * (a - r) * (b - q) * (b - s);
    const rhs = (a - q) * (a - s) * (b - p) * (b - r);
    const tol = 1e-7 * (1 + Math.abs(lhs) + Math.abs(rhs));
    if (Math.abs(lhs - rhs) > tol) relationOk = false;
    const X = (a - p) * (a - r) * (b - q);
    const Y = (a - q) * (b - p) * (b - r);
    if (Math.abs(Y - X) < 1e-3) continue;
    const sSolved = (Y * a - X * b) / (Y - X);
    if (Math.abs(sSolved - s) > 1e-6) solveOk = false;
    valid++;
  }
  check("the polynomial relation between the four dot coordinates holds for random cyclic butterflies", relationOk);
  check("solving that relation for the fourth coordinate returns the actual fourth dot", solveOk);
  check("…on at least 1,500 cases", valid > 1500);
}

/* ------------------- 8. reflection (Jones's double-butterfly form) ------ */

{
  /* Reflecting in the perpendicular bisector of AB swaps A and B and
   * reverses AB. A pair sharing three dots reflects to a pair sharing
   * the mirrored three, with distances from the ends exchanged — the
   * page's claim that the double form is the same theorem. */
  let ok = true, valid = 0;
  const random = rng(555444);
  const circle = { x: 0, y: 0, r: 100 };
  const conic = conicCircle(0, 0, 100);
  for (let i = 0; i < 800; i++) {
    const A = C.pointOnCircle(circle, random() * 2 * Math.PI);
    const B = C.pointOnCircle(circle, random() * 2 * Math.PI);
    if (Math.abs(Math.sin(C.angleOf(circle, B) - C.angleOf(circle, A))) < 0.3) continue;
    const P = Array.from({ length: 4 }, () => C.pointOnCircle(circle, random() * 2 * Math.PI));
    const PP = chainDots(chainOf(P), A, B);
    if (!wellConditioned(PP, A, B, circle, 100)) continue;
    const chain = buildChain(conic, C.pointOnCircle(circle, random() * 2 * Math.PI), [PP[0], PP[1], PP[2]]);
    if (!chain) continue;
    /* reflection across the perpendicular bisector of AB */
    const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const ux = (B.x - A.x) / dist(A, B), uy = (B.y - A.y) / dist(A, B);
    const reflect = (p) => {
      const t = (p.x - mid.x) * ux + (p.y - mid.y) * uy;
      return { x: p.x - 2 * t * ux, y: p.y - 2 * t * uy };
    };
    if (!samePoint(reflect(A), B, 1e-9) || !samePoint(reflect(B), A, 1e-9)) ok = false;
    const QQ = chainDots(chain, A, B);
    const PPm = PP.map(reflect), QQm = QQ.map(reflect);
    valid++;
    for (let j = 0; j < 4; j++) {
      /* mirrored blue dot j is as far from A as blue dot j was from B */
      if (Math.abs(dist(PPm[j], A) - dist(PP[j], B)) > 1e-7) ok = false;
      /* …and where corresponding dots coincided, their mirrors do too */
      if (dist(QQm[j], PPm[j]) > 1e-5) ok = false;
    }
  }
  check("reflection in the perpendicular bisector of AB exchanges the ends and preserves the coincidences", ok);
  check("…on at least 400 cases", valid > 400);
}

/* --------------------------- 9. degenerate and edge cases --------------- */

{
  /* A side through P0,P1 parallel to (but distinct from) AB: its dot is
   * undefined in the applet (NaN) and null here; nothing is finished. */
  const s = {
    width: 400, height: 300, seed: 0,
    center: { x: 50, y: 50 }, radius: 100, circle: { x: 50, y: 50, r: 100 },
    A: { x: 0, y: 0 }, B: { x: 100, y: 0 },
    P: [{ x: 0, y: 10 }, { x: 100, y: 10 }, { x: 50, y: 90 }, { x: 90, y: 50 }],
    Q: [{ x: 0, y: 20 }, { x: 100, y: 20 }, { x: 50, y: 80 }, { x: 80, y: 60 }],
  };
  const m = C.measurements(s);
  check("a side parallel to AB gives a null dot, not a crash", m.PP[0] === null && m.QQ[0] === null);
  check("…and such a figure is never finished", m.finished === false && C.result(s) === null);
  check("lineUp refuses to build through a missing dot and returns the same position", C.lineUp(s) === s);
  check("intersectApplet: parallel lines are null, ordinary lines agree with the parameter form",
    C.intersectApplet({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 }) === null &&
    samePoint(C.intersectApplet({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }),
      paramIntersect({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 }), 1e-12));
  check("intersectExact still finds that crossing where the applet's pixel test refuses near-parallel lines",
    C.intersectApplet({ x: 0, y: 0 }, { x: 100, y: 0.001 }, { x: 0, y: 1 }, { x: 100, y: 1.002 }) === null &&
    C.intersectExact({ x: 0, y: 0 }, { x: 100, y: 0.001 }, { x: 0, y: 1 }, { x: 100, y: 1.002 }) !== null);
}

done("two-butterflies");
