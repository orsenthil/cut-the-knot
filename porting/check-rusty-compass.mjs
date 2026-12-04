#!/usr/bin/env node
"use strict";

/*
 * Logic test for rusty-compass/rusty-compass-core.js.
 *
 *   node porting/check-rusty-compass.mjs
 *
 * 1. A second transcription of the applet (init, the scrollbar, FindOrientation,
 *    IntersectCirclesX/Y, Select and Draw, with its stale fields) written from
 *    the bytecode, compared with the core over every scrollbar value against
 *    every whole separation, every 3 degrees of direction, and 40,000 random
 *    pairs of whole-pixel points. The only differences allowed are the ones the
 *    page states: A on top of B, an opening within 0.1 of AB, and the applet
 *    taking D for C when the two are less than a pixel apart.
 * 2. Every claim on the cut-the-knot page, checked against constructions made
 *    from 60-degree turns, not from circle intersections.
 * 3. The controls, the status sentences and the position.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("rusty-compass/rusty-compass-core.js", "RustyCompassCore");
const K = C.constants;

/* ---------------------------------------- the applet, transcribed again -- */

const jDist = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

function jOrient(p0, p1, p2) {
  const v = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + p0.x * p1.y - p1.x * p0.y;
  return v > 0 ? 1 : -1;
}

function jCirclesX(a, b) {
  const l2 = -(a.y - b.y) / (a.x - b.x);
  const l4 = (a.x * a.x - b.x * b.x + a.y * a.y - b.y * b.y - a.R * a.R + b.R * b.R) / 2.0 / (a.x - b.x);
  const l6 = l4 - a.x;
  const l8 = l2 * l2 + 1;
  const l10 = l2 * l6 - a.y;
  const l12 = l6 * l6 + a.y * a.y - a.R * a.R;
  const l14 = l10 * l10 - l8 * l12;
  if (l14 < 0) return null;
  const l16 = Math.sqrt(l14);
  const l18 = (-l10 + l16) / l8, l20 = (-l10 - l16) / l8;
  return [{ x: l2 * l18 + l4, y: l18 }, { x: l2 * l20 + l4, y: l20 }];
}

function jCirclesY(a, b) {
  const l2 = -(a.x - b.x) / (a.y - b.y);
  const l4 = (a.y * a.y - b.y * b.y + a.x * a.x - b.x * b.x - a.R * a.R + b.R * b.R) / 2.0 / (a.y - b.y);
  const l6 = l4 - a.y;
  const l8 = l2 * l2 + 1;
  const l10 = l2 * l6 - a.x;
  const l12 = l6 * l6 + a.x * a.x - a.R * a.R;
  const l14 = l10 * l10 - l8 * l12;
  if (l14 < 0) return null;
  const l16 = Math.sqrt(l14);
  const l18 = (-l10 + l16) / l8, l20 = (-l10 - l16) / l8;
  return [{ x: l18, y: l2 * l18 + l4 }, { x: l20, y: l2 * l20 + l4 }];
}

function jIntersect(a, b) {
  if (Math.abs(a.x - b.x) > 1) return jCirclesX(a, b);
  if (Math.abs(a.y - b.y) > 1) return jCirclesY(a, b);
  const p = { x: a.x, y: a.y };
  return [p, p];
}

function jSelect(want, a, b) {
  const pts = jIntersect(a, b);
  if (pts === null) return null;
  return jOrient(pts[0], a, b) === want ? pts[0] : pts[1];
}

const jCircle = (p, R) => ({ x: p.x, y: p.y, R });

/** A canvas that keeps its fields between repaints, as the applet's does. */
function applet() {
  const me = { c1: null, c2: null, c3: null, c4: null, c5: null, C: null, D: null, E: null, F: null };
  me.draw = (A, B, R) => {
    const l2 = jDist(A, B);
    if (2 * R > l2) {
      me.c1 = jCircle(A, R);
      me.c2 = jCircle(B, R);
      let computed = false;
      if (Math.abs(R - l2) > 0.1) {
        const meet = jIntersect(me.c1, me.c2);
        if (meet === null) return null;
        me.c3 = jCircle(meet[0], R);
        me.D = { x: me.c3.x, y: me.c3.y };
        const turn = jOrient(me.c3, me.c1, me.c2);
        const e = jSelect(turn, me.c3, me.c2);
        if (e === null) return null;
        me.E = { ...e };
        me.c4 = jCircle(e, R);
        const f = jSelect(turn, me.c1, me.c3);
        if (f === null) return null;
        me.F = { ...f };
        me.c5 = jCircle(f, R);
        const last = jIntersect(me.c4, me.c5);
        const c = jDist(last[0], me.c3) < 1 ? last[1] : last[0];
        me.C = { ...c };
        computed = true;
      }
      return { five: true, computed };
    }
    me.c1 = jCircle(A, R);
    me.c2 = jCircle(B, R);
    return { five: false, computed: false };
  };
  return me;
}

// RustyCompass.init and RustyCompassCanvas.init, with the page's applet tag.
function jInit() {
  const appletW = 500, appletH = 450;
  const canvasW = appletW, canvasH = appletH - 50 /* panel */ - 10 /* imprint */;
  const R = Math.trunc(Math.min(appletW, appletH) / 6);
  const bar = { value: R, visible: Math.trunc(R / 5), min: Math.trunc(R / 2), max: R * 3 };
  const x = Math.trunc(canvasW / 2), y = Math.trunc(canvasH / 3);
  const spread = Math.trunc(Math.min(canvasW, canvasH) / 6);
  return { canvasW, canvasH, R, bar, A: { x: x - spread, y }, B: { x: x + spread, y } };
}

/* ------------------------------------------------------------- helpers --- */

const close = (p, q, tol = 1e-6) => Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const turnBy = (v, deg) => {
  const t = deg * Math.PI / 180;
  return { x: v.x * Math.cos(t) - v.y * Math.sin(t), y: v.x * Math.sin(t) + v.y * Math.cos(t) };
};
const crossSign = (a, b, p) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
const degrees = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  const c = (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y));
  return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
};
const equilateral = (A, B, P, tol = 1e-5) =>
  near(jDist(A, P), jDist(A, B), tol) && near(jDist(B, P), jDist(A, B), tol);

/** One named claim tallied over many cases, reported as a single check. */
const tallies = new Map();
function tally(name, ok, where) {
  let t = tallies.get(name);
  if (!t) tallies.set(name, (t = { n: 0, bad: 0, first: "" }));
  t.n++;
  if (!ok) {
    t.bad++;
    if (!t.first) t.first = where;
  }
}

const seen = { cases: 0, built: 0, apart: 0, touch: 0, same: 0, nearEqual: 0, snapped: 0, inside: 0, beyond: 0 };

/* ------------------------------------------------- every case, one by one -- */

function verify(A, B, R) {
  const where = `A(${A.x},${A.y}) B(${B.x},${B.y}) R=${R}`;
  const state = { A, B, R };
  const g = C.compute(state);
  const d = jDist(A, B);
  seen.cases++;

  const first = jIntersect(jCircle(A, R), jCircle(B, R));
  const ours = C.intersect({ center: A, r: R }, { center: B, r: R });
  tally("GeoSDoub.Intersect: same points in the same order",
    first === null ? ours === null : !!ours && close(ours[0], first[0]) && close(ours[1], first[1]), where);

  if (Math.abs(A.x - B.x) <= 1 && Math.abs(A.y - B.y) <= 1) {
    seen.same++;
    tally("A on top of B builds nothing", g.stage === "same" && !g.ready, where);
    return;
  }

  const a = applet();
  const drawn = a.draw(A, B, R);
  tally("applet draws five circles exactly when 2R > AB, as the core does",
    drawn !== null && drawn.five === g.ready && g.ready === (2 * R > d), where);

  // "With an opening of more than half, the two circles meet in two points."
  const meets = first !== null && jDist(first[0], first[1]) > 1e-4;
  if (2 * R > d) tally("claim: opening over half of AB gives two meeting points", meets, where);
  else if (2 * R < d) tally("below half the first two circles do not meet", first === null, where);

  if (!g.ready) {
    if (2 * R === d) seen.touch++; else seen.apart++;
    tally("not built is reported as touch exactly at half, else apart",
      g.stage === (2 * R === d ? "touch" : "apart") && !g.D && !g.C, where);
    return;
  }
  seen.built++;
  const nearEqual = Math.abs(R - d) <= 0.1;

  if (drawn.computed) {
    tally("core D, E, F are the applet's", close(g.D, a.D) && close(g.E, a.E) && close(g.F, a.F), where);
    if (close(g.C, a.C, 1e-4)) {
      tally("core C is the applet's C", true, where);
    } else {
      // The applet's "closer than 1 to D, take the other" test fired on C itself.
      seen.snapped++;
      tally("where C differs, the applet put C on D, less than a pixel from the true C",
        jDist(a.C, a.D) < 1e-4 && jDist(g.C, g.D) < 1 && !equilateral(A, B, a.C, 1e-3), where);
    }
  } else {
    seen.nearEqual++;
    tally("applet skips the update only when |R - AB| <= 0.1", nearEqual, where);
  }

  // D from the right triangle on half of AB; the rest from 60-degree turns.
  const h = Math.sqrt(R * R - d * d / 4);
  const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const normal = { x: -(B.y - A.y) / d, y: (B.x - A.x) / d };
  const s = crossSign(A, B, g.D);
  tally("D is a meeting point of the circles about A and B",
    close(g.D, { x: mid.x + normal.x * h * s, y: mid.y + normal.y * h * s }, 1e-5), where);
  tally("E is B + (D - B) turned 60 degrees", close(g.E, add(g.B, turnBy(sub(g.D, g.B), -60 * s)), 1e-5), where);
  tally("F is A + (D - A) turned 60 degrees back", close(g.F, add(g.A, turnBy(sub(g.D, g.A), 60 * s)), 1e-5), where);
  tally("C is the apex of the equilateral triangle on AB", close(g.C, add(A, turnBy(sub(B, A), 60 * s)), 1e-5), where);

  tally("claim: all five circles have the same radius",
    [g.c1, g.c2, g.c3, g.c4, g.c5].every((c) => c.r === R), where);
  tally("claim: the third circle passes through A and B", near(jDist(g.D, A), R) && near(jDist(g.D, B), R), where);
  tally("claim: E is on circles 2 and 3, F on circles 1 and 3",
    near(jDist(B, g.E), R) && near(jDist(g.D, g.E), R) && near(jDist(A, g.F), R) && near(jDist(g.D, g.F), R), where);
  tally("claim: the circles about E and F pass through D and C",
    near(jDist(g.E, g.D), R) && near(jDist(g.F, g.D), R) &&
    near(jDist(g.E, g.C), R, 1e-5) && near(jDist(g.F, g.C), R, 1e-5), where);
  tally("claim: ABC is equilateral", equilateral(A, B, g.C), where);
  tally("claim: AC = BC and the angle at C is 60", near(jDist(A, g.C), jDist(B, g.C), 1e-5) &&
    near(degrees(g.C, A, B), 60, 1e-4), where);
  tally("claim: the angle BED is 60", near(degrees(g.E, B, g.D), 60, 1e-5), where);
  tally("C and D are on the same side of AB", crossSign(A, B, g.C) === s, where);

  // By symmetry: the mirror in the bisector of AB swaps E and F, keeps C and D.
  const mirror = (p) => {
    const u = { x: (B.x - A.x) / d, y: (B.y - A.y) / d };
    const along = (p.x - mid.x) * u.x + (p.y - mid.y) * u.y;
    return { x: p.x - 2 * along * u.x, y: p.y - 2 * along * u.y };
  };
  tally("claim: the figure is symmetric about the bisector of AB",
    close(mirror(g.E), g.F, 1e-5) && close(mirror(g.C), g.C, 1e-5) && close(mirror(g.D), g.D, 1e-5), where);

  // "Inscribed angle BCD is 30, and ACD too": only while C is farther than D.
  if (Math.abs(R - d) >= 1) {
    const want = R < d ? 30 : 150;
    if (R < d) seen.inside++; else seen.beyond++;
    tally("angles BCD and ACD are 30 when the opening is under AB, 150 when over",
      near(degrees(g.C, B, g.D), want, 1e-4) && near(degrees(g.C, A, g.D), want, 1e-4), where);

    // "E and F" are not any choice: of the four pairs, two make the triangle.
    const es = jIntersect(jCircle(g.D, R), jCircle(B, R));
    const fs = jIntersect(jCircle(A, R), jCircle(g.D, R));
    const apexes = [];
    for (const e of es) for (const f of fs) apexes.push({ x: e.x + f.x - g.D.x, y: e.y + f.y - g.D.y });
    const good = apexes.filter((p) => equilateral(A, B, p, 1e-4));
    tally("of the four choices of E and F exactly two give an equilateral ABC, one each side of AB",
      good.length === 2 && crossSign(A, B, good[0]) === -crossSign(A, B, good[1]), where);
  }

  // "Let D be one of them": the other D gives the mirror triangle.
  const D2 = first[1];
  const t2 = jOrient(D2, A, B);
  const e2 = jSelect(t2, jCircle(D2, R), jCircle(B, R));
  const f2 = jSelect(t2, jCircle(A, R), jCircle(D2, R));
  const C2 = { x: e2.x + f2.x - D2.x, y: e2.y + f2.y - D2.y };
  tally("claim: either meeting point may serve as D",
    equilateral(A, B, C2) && crossSign(A, B, C2) === -s, where);
}

/* --------------------------------------------------------------- sweeps --- */

// Every scrollbar value against every whole separation the board allows.
for (let R = K.R_MIN; R <= K.R_MAX; R++) {
  for (let d = 0; d <= K.WIDTH - 2 * K.EDGE; d++) verify({ x: 10, y: 130 }, { x: 10 + d, y: 130 }, R);
}
// Every direction (both Intersect branches), with whole-pixel ends.
for (let deg = 0; deg < 360; deg += 3) {
  for (const len of [2, 20, 64, 74, 75, 76, 100, 130, 149, 151, 175]) {
    const A = { x: 250, y: 195 };
    const B = {
      x: A.x + Math.round(len * Math.cos(deg * Math.PI / 180)),
      y: A.y + Math.round(len * Math.sin(deg * Math.PI / 180)),
    };
    for (const R of [37, 38, 50, 75, 76, 100, 150, 209, 210]) verify(A, B, R);
  }
}
// Exactly vertical, nearly vertical, and nearly on top of each other.
for (let dx = -2; dx <= 2; dx++) {
  for (let dy = -90; dy <= 90; dy++) {
    for (const R of [37, 45, 75, 90]) verify({ x: 200, y: 200 }, { x: 200 + dx, y: 200 + dy }, R);
  }
}
const next = rng(20041101);
const pick = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
for (let i = 0; i < 40000; i++) {
  verify({ x: pick(10, 490), y: pick(10, 380) }, { x: pick(10, 490), y: pick(10, 380) }, pick(K.R_MIN, K.R_MAX));
}

for (const [name, t] of tallies) {
  check(`${name} (${t.n} cases)`, t.bad === 0, `${t.bad} failed, first ${t.first}`);
}
for (const [name, n] of Object.entries(seen)) check(`the sweep reached "${name}"`, n > 0);

/* --------------------------------------------- exactly half, off the page -- */

{
  // The page asks for MORE than half. At exactly half the circles touch, D is
  // the midpoint, and the same steps still reach the apex; the applet draws
  // only the two circles.
  let all = true;
  for (let R = K.R_MIN; R <= K.R_MAX; R++) {
    const A = { x: 0, y: 0 }, B = { x: 2 * R, y: 0 }, D = { x: R, y: 0 };
    const turn = jOrient(D, A, B);
    const e = jSelect(turn, jCircle(D, R), jCircle(B, R));
    const f = jSelect(turn, jCircle(A, R), jCircle(D, R));
    all = all && equilateral(A, B, { x: e.x + f.x - D.x, y: e.y + f.y - D.y });
  }
  check("at exactly half the five-circle steps would still give the apex", all);
}

/* ------------------------------------------- exactly half, on a slant --- */

{
  // Every whole-pixel AB on the board that is exactly twice a slider value,
  // in every direction. A rounded length can fall just short of 2R here.
  const spanX = K.WIDTH - 2 * K.EDGE, spanY = K.HEIGHT - 2 * K.EDGE;
  let cases = 0, bad = 0, first = "";
  for (let R = K.R_MIN; R <= K.R_MAX; R++) {
    for (let dx = -spanX; dx <= spanX; dx++) {
      const dy = Math.round(Math.sqrt(Math.max(0, 4 * R * R - dx * dx)));
      if (dx * dx + dy * dy !== 4 * R * R || dy > spanY) continue;
      for (const sy of dy ? [1, -1] : [1]) {
        const A = { x: dx < 0 ? K.WIDTH - K.EDGE : K.EDGE, y: sy < 0 ? K.HEIGHT - K.EDGE : K.EDGE };
        const s = C.start({ A, B: { x: A.x + dx, y: A.y + sy * dy }, R });
        cases++;
        let stage;
        try { stage = C.compute(s).stage; C.describe(s); } catch (e) { stage = e.message; }
        if (stage !== "touch") { bad++; first = first || `${JSON.stringify(s)}: ${stage}`; }
      }
    }
  }
  check(`an opening of exactly half AB reads as touching at every slant (${cases} cases)`,
    cases > 1000 && bad === 0, `${bad} failed, first ${first}`);
}

/* -------------------------------------------------- start, controls, words -- */

{
  const j = jInit();
  const s = C.start();
  equal("board size is the applet's canvas", [K.WIDTH, K.HEIGHT], [j.canvasW, j.canvasH]);
  equal("starting points are the applet's", [s.A, s.B], [j.A, j.B]);
  equal("starting opening is the scrollbar value", s.R, j.R);
  equal("scrollbar runs from min to max - visible", [K.R_MIN, K.R_MAX], [j.bar.min, j.bar.max - j.bar.visible]);
  equal("start", s, {
    A: { x: 185, y: 130 }, B: { x: 315, y: 130 }, R: 75,
    showNames: false, showLines: false, showMoreLines: false, removeCircles: false,
  });
  check("the opening picture already has the triangle", C.compute(s).ready);

  const copy = JSON.stringify(s);
  const moved = C.move(s, { type: "point", name: "A", point: { x: 100.4, y: 90.6 } });
  equal("a drag lands on whole pixels", moved.A, { x: 100, y: 91 });
  check("moves leave the old position alone", JSON.stringify(s) === copy);
  equal("a drag stops at the border",
    C.move(s, { type: "point", name: "B", point: { x: 9000, y: -9000 } }).B, { x: 490, y: 10 });
  equal("slider values are clamped",
    [-5, 36, 37, 210, 211, 900].map((v) => C.move(s, { type: "radius", value: v }).R), [37, 37, 37, 210, 210, 210]);
  for (const name of C.OPTIONS) {
    const on = C.move(s, { type: "option", name, value: true });
    check(`${name} switches on and off`, on[name] === true &&
      C.move(on, { type: "option", name, value: false })[name] === false);
  }
  const messy = C.move(C.move(moved, { type: "radius", value: 120 }), { type: "option", name: "showLines", value: true });
  equal("Reset restores the start", C.move(messy, { type: "reset" }), s);
  equal("refused moves", [
    C.move(s, { type: "point", name: "C", point: { x: 1, y: 1 } }),
    C.move(s, { type: "radius", value: "" }),
    C.move(s, { type: "radius", value: "wide" }),
    C.move(s, { type: "option", name: "R", value: true }),
    C.move(s, { type: "fly" }),
  ], [null, null, null, null, null]);
  check("the position survives JSON", JSON.stringify(C.start(JSON.parse(JSON.stringify(messy)))) === JSON.stringify(messy));

  const say = (A, B, R) => C.describe({ A, B, R });
  const A = { x: 150, y: 100 }, at = (d) => ({ x: 150 + d, y: 100 });
  check("words: built, opening under AB", /BC is 130, CA is 130.*Angle BCD is 30°/.test(C.describe(s)), C.describe(s));
  check("words: opening over AB", /Angle BCD is 150°/.test(say(A, at(60), 100)), say(A, at(60), 100));
  check("words: opening equal to AB", /C and D are almost one point/.test(say(A, at(100), 100)));
  check("words: too narrow", /less than half of AB \(200\)/.test(say(A, at(200), 75)));
  check("words: exactly half", /exactly half of AB \(150\)/.test(say(A, at(150), 75)));
  check("words: A on B", /on top of each other/.test(say(A, at(1), 75)));
  check("words: C off the drawing", /C is off the edge/.test(say({ x: 20, y: 300 }, { x: 220, y: 300 }, 120)));
}

console.log(`  ${seen.cases} cases: ${seen.built} built (${seen.inside} with 30-degree angles, ` +
  `${seen.beyond} with 150-degree ones), ${seen.apart} apart, ${seen.touch} touching, ${seen.same} A on B, ` +
  `${seen.nearEqual} skipped by the applet as near-equal, ${seen.snapped} where the applet snapped C onto D`);
done("rusty-compass");
