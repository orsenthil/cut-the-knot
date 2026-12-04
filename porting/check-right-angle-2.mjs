#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-angle-2/right-angle-2-core.js.
 *
 *   node porting/check-right-angle-2.mjs
 *
 * Three independent descriptions are compared:
 *
 *  A. the core;
 *  B. `Applet` below, a second transcription written from the bytecode of
 *     RightAngle2Canvas and CTKGeometry's GeoSDoub (points are arrays, the two
 *     line-circle routines stay separate, acos is not clamped, as in Java);
 *  C. a closed formula for the exact walk, used to test the page's claims:
 *     with f the angle between the lines, L the step and t the direction of
 *     C to D measured from line OB, point k is L·sin(kf - t)/sin f along its
 *     line from O, and phantom point k is that distance along the line at kf.
 *
 * Every m (1..20) with every n (2..60) is run, from several starting steps,
 * for up to MAX_STEPS steps (a walk on coinciding lines never ends; and no
 * walk of this puzzle needs more than 120).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("right-angle-2/right-angle-2-core.js", "RightAngle2Core");
const MAX_STEPS = 130;

/* ------------------------------------------- B. the second transcription */

const d2 = (p, q) => (p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]);
const jdist = (p, q) => Math.sqrt(d2(p, q));

function findOrientation(p0, p1, p2) {
  const v = p2[0] * (p0[1] - p1[1]) + p2[1] * (p1[0] - p0[0]) + p0[0] * p1[1] - p1[0] * p0[1];
  return v > 0 ? 1 : -1;
}
function jrotate(o, p, a, s) {
  const c = Math.cos(a), n = Math.sin(a);
  return [o[0] + c * (p[0] - o[0]) - s * n * (p[1] - o[1]),
    o[1] + s * n * (p[0] - o[0]) + c * (p[1] - o[1])];
}
const computeAngle = (v, p, q) =>
  Math.acos((d2(v, p) + d2(v, q) - d2(p, q)) / 2.0 / jdist(v, p) / jdist(v, q));
function reflectPointInLine(p, a, b) {
  const angle = computeAngle(b, p, a);
  return jrotate(b, p, 2.0 * angle, findOrientation(b, p, a));
}
function intersectX(m1, m2, c, r) {
  const k = (m1[0] - m2[0]) / (m1[1] - m2[1]);
  const x0 = m2[0] - k * m2[1];
  const a = k * k + 1;
  const b = k * (x0 - c[0]) - c[1];
  const e = c[1] * c[1] + (x0 - c[0]) * (x0 - c[0]) - r * r;
  const disc = b * b - a * e;
  if (disc < 0) return null;
  const y1 = (-b + Math.sqrt(disc)) / a, y2 = (-b - Math.sqrt(disc)) / a;
  return [[k * y1 + x0, y1], [k * y2 + x0, y2]];
}
function intersectY(m1, m2, c, r) {
  const k = (m1[1] - m2[1]) / (m1[0] - m2[0]);
  const y0 = m2[1] - k * m2[0];
  const a = k * k + 1;
  const b = k * (y0 - c[1]) - c[0];
  const e = c[0] * c[0] + (y0 - c[1]) * (y0 - c[1]) - r * r;
  const disc = b * b - a * e;
  if (disc < 0) return null;
  const x1 = (-b + Math.sqrt(disc)) / a, x2 = (-b - Math.sqrt(disc)) / a;
  return [[x1, k * x1 + y0], [x2, k * x2 + y0]];
}
function intersect(m1, m2, c, r) {
  if (Math.abs(m1[1] - m2[1]) > 1) return intersectX(m1, m2, c, r);
  if (Math.abs(m1[0] - m2[0]) > 1) return intersectY(m1, m2, c, r);
  return null;
}
const along = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];

class Applet {
  constructor(tC = 0.4, tD = 0.3) {
    this.O = [650 / 2, 470 / 2];
    this.A = [20, 470 / 2];
    this.B = [650 / 2, 20];
    this.tC = tC;
    this.tD = tD;
    this.C = along(this.O, this.A, tC);
    this.D = along(this.O, this.B, tD);
    this.Eps = 1;
    this.SetAngle(1, 3);
  }
  Reset() {
    this.Steps = 0;
    this.V = [];
    this.Phantom = [];
    this.Announce = null;
  }
  SetAngle(m, n) {
    const angle = 180.0 * m / n;
    const s = findOrientation(this.O, this.A, this.B);
    this.B = jrotate(this.O, this.A, angle * Math.PI / 180.0, s);
    this.D = along(this.O, this.B, this.tD);
    this.Reset();
  }
  Other(hits, p) {
    if (hits === null) return null;
    if (jdist(hits[0], p) < this.Eps) return jdist(hits[1], p) > this.Eps ? hits[1] : null;
    return jdist(hits[0], p) > this.Eps ? hits[0] : null;
  }
  MakeOneStep() {
    if (this.Announce !== null) return false;
    if (this.V.length === 0) {
      this.V.push(this.C, this.D);
      this.Phantom.push(this.C, this.D);
      this.Steps++;
      this.Step = jdist(this.C, this.D);
    } else {
      const L = this.V.length % 2;
      const last = this.V[this.V.length - 1], before = this.V[this.V.length - 2];
      const end = L === 0 ? this.A : this.B;
      const X = this.Other(intersect(end, this.O, last, this.Step), before);
      if (X === null) {
        this.Announce = "Attempt to retrace!";
      } else {
        const back = !(jdist(X, this.C) > this.Eps);
        this.V.push(X);
        if (this.V.length === 3) this.Phantom.push(reflectPointInLine(X, this.O, last));
        else this.MakePhantomMove();
        this.Steps++;
        if (back) this.Announce = "Happily back where started!";
      }
    }
    return this.Announce === null;
  }
  MakePhantomMove() {
    const k = this.Phantom.length;
    if (k < 3) return;
    const p = this.Phantom[k - 2], q = this.Phantom[k - 1];
    const far = jdist(this.O, p) < 1 ? along(this.O, p, 1000) : p;
    const hits = intersect(this.O, far, q, this.Step);
    if (hits === null) { this.Announce = "Precision error"; return; }
    const X = this.Other(hits, p);
    if (X === null) throw new Error("the applet would throw here");
    let R = reflectPointInLine(X, this.O, q);
    if (Number.isNaN(R[0]) || Number.isNaN(R[1])) R = X;
    this.Phantom.push(R);
  }
}

/* ------------------------------------------------------------- helpers */

const same = (p, a, eps = 1e-6) => Math.hypot(p.x - a[0], p.y - a[1]) <= eps;
const sameList = (ps, as) => ps.length === as.length && ps.every((p, i) => same(p, as[i]));
function walkToEnd(state) {
  let s = state;
  for (let i = 0; i < MAX_STEPS; i++) {
    const r = C.step(s);
    s = r.state;
    if (!r.more) break;
  }
  return s;
}
const ALL = [];
for (let m = 1; m <= 20; m++) for (let n = 2; n <= 60; n++) ALL.push([m, n]);
equal("1180 settings of m and n", ALL.length, 1180);
const opened = (m, n, tC, tD) => C.setAngle(C.start({ tC, tD }), m, n);
function openedApplet(m, n, tC, tD) {
  const a = new Applet(tC, tD);
  a.SetAngle(m, n);
  return a;
}

/* ------------------------------------------------------- 1. the opening */
{
  const s = C.start();
  const a = new Applet();
  equal("opens with m = 1, n = 3", [s.m, s.n], [1, 3]);
  check("opening points", same(s.O, a.O) && same(s.A, a.A) && same(s.B, a.B) && same(s.C, a.C) && same(s.D, a.D));
  check("A is left of O and C on that side", s.A.y === s.O.y && s.A.x < s.C.x && s.C.x < s.O.x);
  equal("all six boxes off", Object.values(s.flags), [false, false, false, false, false, false]);
  equal("fan dots at the fifths of the width, y 120",
    C.FOCUS_NAMES.map((k) => [s.focus[k].x, s.focus[k].y]), [[130, 120], [260, 120], [390, 120], [520, 120]]);
  equal("empty walk", [s.V.length, s.steps, s.announce, C.result(s)], [0, 0, null, null]);
  equal("spin ranges", [C.MIN_M, C.MAX_M, C.MIN_N, C.MAX_N, C.EPSILON], [1, 20, 2, 60, 1]);
  const wild = C.setAngle(s, 99, -4);
  equal("spins clamp", [wild.m, wild.n], [20, 2]);
  const blank = C.setAngle(wild, "", "x");
  equal("an empty box keeps the value", [blank.m, blank.n], [20, 2]);
}

/* ------------------- 2. core against the second transcription, all m, n */
const STARTS = [[0.4, 0.3], [0, 0.3], [0.7, 0.2], [0.25, 0.9], [-0.5, 0.35], [0.31, -0.45]];
{
  let walks = 0, points = 0, nanOnly = 0, thrown = 0;
  const messages = new Set();
  for (const [tC, tD] of STARTS) {
    const bad = [];
    for (const [m, n] of ALL) {
      let s = opened(m, n, tC, tD);
      const a = openedApplet(m, n, tC, tD);
      if (!same(s.B, a.B) || !same(s.D, a.D)) bad.push([m, n, "SetAngle"]);
      for (let i = 0; i < MAX_STEPS; i++) {
        const r = C.step(s);
        s = r.state;
        let more;
        try { more = a.MakeOneStep(); } catch (e) { thrown++; break; }
        walks += i === 0 ? 1 : 0;
        points++;
        // Unclamped acos gives NaN in Java's first mirror when the lines
        // coincide; the core's clamp then differs, and that walk is left here.
        if (a.Phantom.some((p) => Number.isNaN(p[0]))) {
          nanOnly++;
          if (C.ratio(m, n).q !== 1 && tC !== 0) bad.push([m, n, "NaN off coinciding lines"]);
          break;
        }
        if (!sameList(s.V, a.V) || !sameList(s.phantom, a.Phantom) || s.steps !== a.Steps
            || s.announce !== a.Announce || r.more !== more) {
          bad.push([m, n, i, s.announce, a.Announce]);
          break;
        }
        if (s.announce) messages.add(s.announce);
        if (!more) break;
      }
    }
    equal(`core = transcription for every m, n from tC=${tC}, tD=${tD}`, bad.slice(0, 5), []);
  }
  check("walks compared", walks >= 6900, `${walks}`);
  check("points compared", points > 100000, `${points}`);
  check("the skipped NaN walks are few", nanOnly < 200, `${nanOnly}`);
  equal("the transcription never reached the applet's crash", thrown, 0);
  equal("all three messages occurred", [...messages].sort(),
    ["Attempt to retrace!", "Happily back where started!", "Precision error"]);
}

/* ------------------------- 3. SetAngle depends on the spin history, too */
{
  const random = rng(77);
  let s = C.start();
  const a = new Applet();
  const bad = [];
  let m = 1, n = 3;
  for (let i = 0; i < 4000; i++) {
    const up = random() < 0.5 ? -1 : 1;
    if (random() < 0.5) m = Math.min(20, Math.max(1, m + up));
    else n = Math.min(60, Math.max(2, n + up));
    s = C.setAngle(s, m, n);
    a.SetAngle(m, n);
    if (!same(s.B, a.B) || !same(s.D, a.D)) bad.push([i, m, n]);
    const angle = Math.acos(Math.max(-1, Math.min(1,
      ((s.A.x - s.O.x) * (s.B.x - s.O.x) + (s.A.y - s.O.y) * (s.B.y - s.O.y)) / 305 / 305)));
    if (Math.abs(Math.cos(angle) - Math.cos(Math.PI * m / n)) > 1e-9) bad.push([i, "angle"]);
  }
  equal("4000 single spin clicks: B and D as in the applet, angle 180m/n", bad.slice(0, 3), []);
}

/* ------------------------------------------------- 4. folds, all m and n */
{
  const bad = [];
  for (const [m, n] of ALL) {
    const { q } = C.ratio(m, n);
    const folds = C.computeFolds({ x: 325, y: 235 }, m, n);
    if (folds.length !== (q === 1 ? 0 : q)) bad.push([m, n, folds.length]);
    folds.forEach(([from, to], i) => {
      if (!same(to, [from.x + 100 * Math.cos(Math.PI * i / q), from.y + 100 * Math.sin(Math.PI * i / q)])) bad.push([m, n, i]);
    });
  }
  equal("ComputeFolds: n/gcd lines at multiples of 180/(n/gcd), none for 1", bad.slice(0, 3), []);
}

/* ----------------------------------- 5. buttons, dragging, clearing */
{
  const s = C.start();
  const three = C.run(s, 3);
  equal("Three steps", [three.made, three.state.steps], [3, 3]);
  const ten = C.run(three.state, 10);
  equal("Ten steps stops at the end (6 steps for 60 degrees)",
    [ten.made, ten.state.steps, ten.state.announce, C.result(ten.state)], [3, 6, C.HAPPY, "done"]);
  equal("no step after the end", C.step(ten.state).moved, false);
  const cleared = C.reset(ten.state);
  equal("Reset", [cleared.V.length, cleared.phantom.length, cleared.steps, cleared.announce], [0, 0, 0, null]);
  const dragged = C.movePoint(ten.state, "C", { x: 100, y: 400 });
  equal("dragging C clears the walk and keeps C on OA", [dragged.steps, dragged.C], [0, { x: 100, y: 235 }]);
  check("tC follows", Math.abs(dragged.tC - 225 / 305) < 1e-12);
  const turned = C.setAngle(dragged, 1, 2);
  check("C stays and D keeps its share of OB", turned.C.x === 100 && Math.abs(C.dist(turned.D, turned.O) - 0.3 * 305) < 1e-9);
  const dd = C.movePoint(s, "D", { x: 600, y: 10 });
  const cross = (dd.D.x - 325) * (dd.B.y - 235) - (dd.D.y - 235) * (dd.B.x - 325);
  check("D slides along the endless line OB", Math.abs(cross) < 1e-6 && Math.abs(dd.tD) > 0);
  check("a dragged D stays on the board", dd.D.x >= 5 && dd.D.x <= 645 && dd.D.y >= 5 && dd.D.y <= 465);
  const atO = C.movePoint(s, "C", { x: 322, y: 250 });
  equal("C snaps onto O when moved close", [atO.C, atO.tC], [{ x: 325, y: 235 }, 0]);
  equal("a drag stays snapped near O", C.movePoint(atO, "C", { x: 322, y: 235 }).C, { x: 325, y: 235 });
  const off = C.movePoint(atO, "C", { x: 322, y: 235 }, true);
  equal("an arrow key can leave O", off.C, { x: 322, y: 235 });
  equal("and come back to it", C.movePoint(off, "C", { x: 325, y: 235 }, true).C, { x: 325, y: 235 });
  check("D does not snap", C.dist(C.movePoint(s, "D", { x: 325, y: 237 }).D, s.O) > 0.5);
  const fanMoved = C.movePoint(ten.state, "distances", { x: 700, y: -3 });
  equal("a fan dot moves freely and keeps the walk",
    [fanMoved.focus.distances, fanMoved.steps], [{ x: 645, y: 5 }, 6]);
  equal("A, B and O cannot be dragged", ["O", "A", "B"].map((k) => C.movePoint(s, k, { x: 1, y: 1 })), [null, null, null]);
  for (const name of C.FLAG_NAMES) {
    const t = C.toggle(ten.state, name, true);
    check(`box ${name} keeps the walk`, t.flags[name] === true && t.steps === 6);
  }
  check("moves do not mutate", s.V.length === 0 && s.steps === 0 && s.C.x === 203);
}

/* ------------------------------------- 6. the fans (DrawAtFocus), all m,n */
{
  const bad = [];
  for (const [m, n] of ALL) {
    const s = walkToEnd(opened(m, n));
    for (const name of C.FOCUS_NAMES) {
      const walk = name.startsWith("phantom") ? s.phantom : s.V;
      const segs = C.fan(s, name);
      if (segs.length !== Math.min(s.V.length, walk.length) - 1) bad.push([m, n, name, "count"]);
      segs.forEach(([from, to], j) => {
        const i = j + 1;
        const dx = walk[i].x - walk[i - 1].x, dy = walk[i].y - walk[i - 1].y;
        const long = name.endsWith("istances") ? Math.hypot(walk[i].x - 325, walk[i].y - 235) : Math.hypot(dx, dy);
        const k = long / Math.hypot(dx, dy);
        if (from !== s.focus[name] || !same(to, [from.x + k * dx, from.y + k * dy])) bad.push([m, n, name, i]);
      });
    }
  }
  equal("fans: step vectors, or the step's direction with the distance from O", bad.slice(0, 3), []);
}

/* -------------------- 7. claims: distances from O, the circle, 180 - 2f */
function exact(state, k) {
  // C. the closed formula, for point k of the walk (point 0 is C). t is the
  // direction of C->D and f the angle of OA, both measured from line OB. Even
  // points lie on OA (direction f), odd ones on OB (direction 0).
  const O = state.O;
  const base = Math.atan2(state.B.y - O.y, state.B.x - O.x);
  let f = Math.atan2(state.A.y - O.y, state.A.x - O.x) - base;
  f = Math.atan2(Math.sin(f), Math.cos(f));
  const t = Math.atan2(state.D.y - state.C.y, state.D.x - state.C.x) - base;
  const s = C.dist(state.C, state.D) * Math.sin(k * f - t) / Math.sin(f);
  const direction = base + (k % 2 === 0 ? f : 0);
  return { real: [O.x + s * Math.cos(direction), O.y + s * Math.sin(direction)] };
}
{
  const badReal = [], badSame = [], badCircle = [], badAngle = [];
  let compared = 0;
  for (const [tC, tD] of [[0.4, 0.3], [0, 0.3], [0.7, 0.2]]) {
    for (const [m, n] of ALL) {
      const { q } = C.ratio(m, n);
      if (q === 1) continue;
      const start = opened(m, n, tC, tD);
      const s = walkToEnd(start);
      const f = Math.PI * m / n;
      const L = s.stepLength;
      s.V.forEach((p, k) => {
        compared++;
        if (!same(p, exact(start, k).real, 1e-5)) badReal.push([m, n, k]);
      });
      s.phantom.forEach((p, k) => {
        // (a pass close to O costs the applet's unfolding a few digits)
        if (Math.abs(C.dist(p, s.O) - C.dist(s.V[k], s.O)) > 1e-3) badSame.push([m, n, k]);
        if (k >= 1 && Math.abs(C.dist(p, s.phantom[k - 1]) - L) > 1e-3) badCircle.push([m, n, k, "side"]);
        if (k >= 1 && k + 1 < s.phantom.length) {
          const a = s.phantom[k - 1], c = s.phantom[k + 1];
          const cos = ((a.x - p.x) * (c.x - p.x) + (a.y - p.y) * (c.y - p.y)) / C.dist(a, p) / C.dist(c, p);
          if (Math.abs(cos - Math.cos(Math.PI - 2 * f)) > 1e-4) badAngle.push([m, n, k]);
        }
      });
      // One circle through O of radius L / (2 sin f) holds every phantom corner.
      const [a, b] = [s.phantom[0], s.phantom[1]];
      if (a && b && tC !== 0) {
        const D = 2 * ((a.x - s.O.x) * (b.y - s.O.y) - (a.y - s.O.y) * (b.x - s.O.x));
        const aa = (a.x - s.O.x) ** 2 + (a.y - s.O.y) ** 2, bb = (b.x - s.O.x) ** 2 + (b.y - s.O.y) ** 2;
        const centre = { x: s.O.x + ((b.y - s.O.y) * aa - (a.y - s.O.y) * bb) / D,
          y: s.O.y + ((a.x - s.O.x) * bb - (b.x - s.O.x) * aa) / D };
        const R = L / (2 * Math.sin(f));
        if (Math.abs(C.dist(centre, s.O) - Math.abs(R)) > 1e-5) badCircle.push([m, n, "radius"]);
        s.phantom.forEach((p, k) => {
          if (Math.abs(C.dist(centre, p) - Math.abs(R)) > 1e-2) badCircle.push([m, n, k]);
        });
      }
    }
  }
  check("exact formula compared on many points", compared > 40000, `${compared}`);
  equal("the core's real points are the formula's", badReal.slice(0, 3), []);
  equal("claim true: phantom and real points are equally far from O", badSame.slice(0, 3), []);
  equal("claim true: equal phantom sides, all corners on one circle through O", badCircle.slice(0, 3), []);
  equal("claim true: angle between phantom sides is 180 - 2f (as a cosine)", badAngle.slice(0, 3), []);
}

/* ------------- 8. claims about closing, tested on the exact walk (no pixel) */

/** The exact walk: index of the first return to point 0, or of the dead end. */
function exactEnd(state) {
  const p0 = exact(state, 0).real;
  for (let k = 1; k <= MAX_STEPS; k++) {
    const here = exact(state, k).real;
    // Point k+1 would equal point k-1: the next step can only retrace.
    if (Math.hypot(here[0] - p0[0], here[1] - p0[1]) < 1e-7) return { steps: k, how: "back" };
    const next = exact(state, k + 1).real, before = exact(state, k - 1).real;
    if (Math.hypot(next[0] - before[0], next[1] - before[1]) < 1e-7) return { steps: k, how: "stuck" };
  }
  return { steps: MAX_STEPS, how: "never" };
}
{
  // exactEnd counts points: V[k] is reached after k steps, the first being C->D.
  const offBad = [], oddBad = [], evenBad = [], flatBad = [], shapeBad = [];
  for (const [m, n] of ALL) {
    const { p, q } = C.ratio(m, n);
    const off = exactEnd(opened(m, n, 0.4, 0.3));
    const atO = exactEnd(opened(m, n, 0, 0.3));
    if (q === 1) {
      // coinciding lines: the walk marches away along them
      const s = C.run(opened(m, n, 0.4, 0.3), MAX_STEPS).state;
      if (s.announce === C.HAPPY) flatBad.push([m, n]);
      continue;
    }
    if (off.how !== "back" || off.steps !== 2 * q) offBad.push([m, n, off]);
    if (q % 2) {
      if (atO.how !== "back" || atO.steps !== q) oddBad.push([m, n, atO]);
      const s = walkToEnd(opened(m, n, 0, 0.3));
      if (s.announce !== C.HAPPY || s.steps !== q) oddBad.push([m, n, s.announce, s.steps]);
    } else {
      if (atO.how !== "stuck" || atO.steps !== q / 2) evenBad.push([m, n, atO]);
      const s = walkToEnd(opened(m, n, 0, 0.3));
      if (s.announce !== C.RETRACE || s.steps !== q / 2) evenBad.push([m, n, s.announce, s.steps]);
      // The maths section: that last step is at right angles to the line it left.
      const [from, to] = [s.V[s.V.length - 2], s.V[s.V.length - 1]];
      const left = (s.V.length - 2) % 2 ? s.B : s.A;
      const cos = ((to.x - from.x) * (left.x - s.O.x) + (to.y - from.y) * (left.y - s.O.y))
        / C.dist(from, to) / C.dist(left, s.O);
      if (Math.abs(cos) > 1e-9) evenBad.push([m, n, "not square", cos]);
    }
    // The phantom closes after q sides and each side turns by 2f: p whole turns.
    const s = walkToEnd(opened(m, n, 0.4, 0.3));
    s.phantom.forEach((point, k) => {
      if (k >= q && C.dist(point, s.phantom[k - q]) > 1e-3) shapeBad.push([m, n, k]);
    });
    if (Math.abs(((2 * Math.PI * m / n) * q) / (2 * Math.PI) - p) > 1e-9) shapeBad.push([m, n, "turns"]);
  }
  equal("coinciding lines never come happily back from C off O", flatBad, []);
  equal("exact walk from off O is back after exactly 2q steps", offBad.slice(0, 3), []);
  equal("from O with q odd: back after q steps (page claim true), core too", oddBad.slice(0, 3), []);
  equal("from O with q even: PAGE CLAIM FALSE, stuck after q/2 steps, core too", evenBad.slice(0, 3), []);
  equal("the phantom has period q (so is traced twice in 2q steps)", shapeBad.slice(0, 3), []);
  const s = walkToEnd(opened(1, 4, 0, 0.3));
  equal("the maths section's example: m=1, n=4 from O", [s.announce, s.steps], [C.RETRACE, 2]);
}
{
  // Starts that are special: an exact walk is never back before 2q (off O).
  const random = rng(5);
  const bad = [];
  let stuck = 0, back = 0;
  for (let m = 1; m <= 20; m++) {
    for (let n = 2; n <= 60; n++) {
      const { q } = C.ratio(m, n);
      if (q === 1) continue;
      // C->D at a multiple of 90/q degrees to line OB, where coincidences live.
      const base = C.setAngle(C.start(), m, n);
      const j = 1 + Math.floor(random() * (4 * q - 1));
      const t = j * Math.PI / (2 * q);
      const b = Math.atan2(base.B.y - base.O.y, base.B.x - base.O.x);
      const D = { x: base.O.x + 90 * Math.cos(b), y: base.O.y + 90 * Math.sin(b) };
      const a = Math.atan2(base.A.y - base.O.y, base.A.x - base.O.x);
      const ux = Math.cos(a), uy = Math.sin(a), vx = Math.cos(b + t), vy = Math.sin(b + t);
      // C = D - L v lies on line OA
      const den = ux * vy - uy * vx;
      if (Math.abs(den) < 1e-9) continue;
      const along1 = ((D.x - base.O.x) * vy - (D.y - base.O.y) * vx) / den;
      const Cpt = { x: base.O.x + along1 * ux, y: base.O.y + along1 * uy };
      const L = (D.x - Cpt.x) * vx + (D.y - Cpt.y) * vy;
      if (L < 1 || Math.abs(along1) < 1e-6) continue;
      const e = exactEnd({ ...base, C: Cpt, D });
      if (e.how === "back") { back++; if (e.steps !== 2 * q) bad.push([m, n, j, e]); }
      else if (e.how === "stuck") stuck++;
      else bad.push([m, n, j, e]);
    }
  }
  equal("special starts (sampled, one per m,n): back only at 2q, otherwise stuck", bad.slice(0, 3), []);
  check("both kinds seen", back > 50 && stuck > 50, `${back} back, ${stuck} stuck`);
}

/* --------------------------------------- 9. McWorter's count of directions */
{
  const bad = [];
  const directions = (segs) => {
    const seen = [];
    for (const [a, b] of segs) {
      const t = Math.atan2(b.y - a.y, b.x - a.x);
      if (!seen.some((u) => Math.abs(Math.atan2(Math.sin(t - u), Math.cos(t - u))) < 1e-4)) seen.push(t);
    }
    return seen;
  };
  for (const [m, n] of ALL) {
    const { q } = C.ratio(m, n);
    if (q === 1) continue;
    for (const tC of [0.4, 0]) {
      const s = walkToEnd(opened(m, n, tC, 0.3));
      if (s.announce !== C.HAPPY || s.steps !== (tC ? 2 * q : q)) continue;
      const real = directions(C.fan(s, "steps")), ghost = directions(C.fan(s, "phantomSteps"));
      if (real.length !== (tC ? 2 * q : q) || ghost.length !== q) bad.push([m, n, tC, real.length, ghost.length]);
    }
  }
  equal("real steps point 2q ways off O (q ways from O), phantom steps q ways", bad.slice(0, 3), []);
}

/* ------------------- 10. the one-pixel rule: the maths section's numbers */
{
  let flat = 0, right = 0, early = 0, stuck = 0, lost = 0;
  const bad = [];
  for (const [m, n] of ALL) {
    const { q } = C.ratio(m, n);
    if (q === 1) { flat++; continue; }
    const s = walkToEnd(opened(m, n));
    const k = s.V.length - 1;
    if (s.announce === C.HAPPY && s.steps === 2 * q) right++;
    else if (s.announce === C.HAPPY) {
      early++;
      const miss = C.dist(s.V[k], s.C);
      if (!(s.steps < 2 * q && miss > 1e-3 && miss <= 1)) bad.push([m, n, miss]);
    } else if (s.announce === C.RETRACE) {
      stuck++;
      // the exact next point is a different one, but within a pixel or so
      const next = exact(opened(m, n), k + 1).real;
      const gap = C.dist(s.V[k - 1], { x: next[0], y: next[1] });
      if (!(gap > 1e-6 && gap <= 1 + 1e-6)) bad.push([m, n, gap]);
    } else if (s.announce === C.PRECISION) {
      lost++;
      const near = Math.min(...s.V.map((p) => C.dist(p, s.O)));
      if (near > 1.5) bad.push([m, n, near]);
    } else bad.push([m, n, s.announce]);
  }
  equal("default C and D: coinciding / happy at 2q / early / retrace / precision",
    [flat, right, early, stuck, lost], [46, 888, 122, 118, 6]);
  equal("each early end is a within-a-pixel event", bad.slice(0, 3), []);
  const s = walkToEnd(opened(4, 21));
  equal("m=4, n=21 stops after 10 steps", [s.announce, s.steps, 2 * C.ratio(4, 21).q], [C.HAPPY, 10, 42]);
  check("about half a pixel from C", Math.abs(C.dist(s.V[10], s.C) - 0.55) < 0.01);
  const star = walkToEnd(opened(2, 5));
  const five = walkToEnd(opened(2, 5, 0, 0.3));
  equal("the tip: m=2, n=5 takes 10 steps, 5 from O", [star.steps, star.announce, five.steps, five.announce],
    [10, C.HAPPY, 5, C.HAPPY]);
}

/* --------------------------------------------- 11. what the tutor is told */
{
  let s = opened(2, 2); // coinciding lines: the walk grows for ever
  s = C.run(s, 400).state;
  for (const name of C.FLAG_NAMES) s = C.toggle(s, name, true);
  const text = JSON.stringify(C.position(s));
  check("position stays well under Track's 8000 characters", text.length < 3000, `${text.length}`);
  const p = C.position(s);
  equal("position keeps the last points only", [p.recent.length, p.recentPhantom.length, p.steps], [8, 8, 400]);
  let replay = C.start({ m: p.m, n: p.n });
  replay = { ...replay, O: p.O, A: p.A, B: p.B, C: p.C, D: p.D };
  replay = C.run(replay, p.steps).state;
  check("O, A, B, C, D and steps replay the walk",
    replay.steps === 400 && C.dist(replay.V[400], p.recent[7]) < 0.01);
}

done("right-angle-2");
