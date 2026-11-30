#!/usr/bin/env node
"use strict";

/*
 * Logic test for rendezvous/rendezvous-core.js.
 *
 *   node porting/check-rendezvous.mjs
 *
 * What is checked:
 *  1. the applet's own constants, controls and opening positions;
 *  2. a second transcription of Velocity(), Compute(), CreateMidPoint(-1) and
 *     Start() straight from RendezvousCanvas's bytecode, compared with the
 *     core over a grid of crossings, speeds, directions and traveller spots;
 *  3. every claim on the cut-the-knot page, swept over that grid: the equal
 *     arrival-time criterion, the constant distance ratio, triangle
 *     similarity, A0-A1 = v0-v1, and Fatland's angle-only collinearity test;
 *  4. the animation in all three frames, Fix lines, whole-picture dragging,
 *     Stop snapping, the accepted option values and the demo's "done" marker.
 *
 * The page's claims are all true in the two-traveller case the applet shows.
 * One difference is deliberate: the applet picks random opening vectors and
 * crossings, while the port fixes them so the page opens reproducibly.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("rendezvous/rendezvous-core.js", "RendezvousCore");

const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const same = (p, q, tol = 1e-9) => near(p.x, q.x, tol) && near(p.y, q.y, tol);

/** A state built from the applet's own parameters: radius and line fraction. */
function diagram(O, angles, radii, ts, frame = "stationary") {
  const A = angles.map((theta, i) => add(O, mul({ x: Math.cos(theta), y: Math.sin(theta) }, radii[i])));
  const T = A.map((a, i) => add(O, mul(sub(a, O), ts[i]))); // CreateMidPoint(t)
  return {
    O: { ...O }, A, T, frame, fixLines: false, showNames: false,
    running: false, tick: 0, explored: false, moves: 0,
  };
}

/* -------------------------------------------- applet methods, transcribed twice */

/** RendezvousCanvas$Velocity.Velocity(): new DoubPoint(Start.x-End.x, ...). */
function appletVelocity(s, i) {
  return { x: s.A[i].x - s.O.x, y: s.A[i].y - s.O.y };
}

/** DoubLine.CreateMidPoint(t): t*m1 + (1-t)*m2, with m1 = Start, m2 = End. */
function appletMidPoint(start, end, t) {
  return {
    x: start.x * t + end.x * (1 - t),
    y: start.y * t + end.y * (1 - t),
  };
}

/** Distance from a point to an infinite DoubLine, as GeoSDoub.Dist() does. */
function appletDistToLine(p, a, b) {
  const d = sub(b, a);
  const dd = dot(d, d);
  if (!(dd > 0)) return Infinity;
  return Math.abs(cross(sub(p, a), d)) / Math.sqrt(dd);
}

/**
 * RendezvousCanvas.Compute(): Lines[2] joins the vector tails; diff is
 * tail0-tail1; Lines[0] and Lines[1] pass through T0 and T1 along diff; the
 * mouseTracker's "full eye" flag is GeoS.Dist(T0, Lines[1]) < 0.4.
 */
function appletCompute(s) {
  const diff = sub(s.A[0], s.A[1]);
  const tailLine = [s.A[0], s.A[1]];
  const lines = s.T.map((t) => [t, add(t, diff)]);
  const fullEye = appletDistToLine(s.T[0], lines[1][0], lines[1][1]) < 0.4;
  return { diff, tailLine, lines, fullEye };
}

/**
 * RendezvousCanvas.Start(): the MovingDot list for one frame, at a tick count.
 * MovingDot.Move() adds Dir to a free dot, or to the MP a follower tracks.
 */
function appletStartDots(s, ticks = 0) {
  const S = 100;
  const v0 = appletVelocity(s, 0);
  const v1 = appletVelocity(s, 1);
  const free = (p, d, id) => ({ pos: add(p, mul(d, ticks)), dir: d, id });
  const follow = (p, d) => ({ pos: add(p, mul(d, ticks)), dir: d, base: p });
  if (s.frame === "stationary") {
    return [free(s.T[0], mul(v0, 1 / S), "1"), free(s.T[1], mul(v1, 1 / S), "2")];
  }
  if (s.frame === "two") {
    const drift = mul(v1, -1 / S);
    return [
      free(s.T[0], mul(sub(v0, v1), 1 / S), "1"),
      free(s.T[1], { x: 0, y: 0 }, "2"),
      follow(s.A[0], drift), follow(s.A[1], drift), follow(s.O, drift),
    ];
  }
  const drift = mul(v0, -1 / S);
  return [
    free(s.T[0], { x: 0, y: 0 }, "1"),
    free(s.T[1], mul(sub(v1, v0), 1 / S), "2"),
    follow(s.A[0], drift), follow(s.A[1], drift), follow(s.O, drift),
  ];
}

/** The grid used for the transcription comparisons. */
const origins = [{ x: 215, y: 150 }, { x: 130, y: 95 }];
const angles = [0.35, 1.7, 2.9, 4.6];
const radii = [26, 37.5, 54];
const fractions = [-0.5, -1, -1.8];
let states = 0;
const cases = [];
for (const O of origins) {
  for (const a0 of angles) for (const a1 of angles) {
    for (const r0 of radii) for (const r1 of radii) {
      for (const t0 of fractions) for (const t1 of fractions) {
        cases.push(diagram(O, [a0, a1], [r0, r1], [t0, t1]));
        states++;
      }
    }
  }
}

/* ------------------------------------------------------------- 1. constants */

equal("canvas size and vector length", [C.WIDTH, C.HEIGHT, C.VECTOR_LENGTH], [400, 300, 37.5]);
equal("animation constants", [C.ANIM_SCALE, C.ANIM_MS], [100, 20]);
equal("three frames, in the panel's order", C.FRAMES, ["stationary", "one", "two"]);
equal("frame labels as printed", C.LABELS, { stationary: "stationary", one: "#1", two: "#2" });
equal("the Animate button's two labels", C.CONTROL_LABELS,
  { go: " Let them go", stop: "     Stop" });

/* ------------------------------------------- 2. the opening and the core API */

{
  const s = C.start();
  const g = C.geometry(s);
  check("opening is not finished until explored", C.result(s) === null);
  check("opening travellers are the DoubLine(-1) mirror points",
    same(s.T[0], C.mirroredTraveler(s.A[0], s.O)) && same(s.T[1], C.mirroredTraveler(s.A[1], s.O)));
  check("initial distances equal speeds", near(g.distances[0], g.speeds[0]) && near(g.distances[1], g.speeds[1]));
  check("initial arrival times are both 1", near(g.times[0], 1) && near(g.times[1], 1));
  check("the opening diagram is a rendezvous", g.meeting && g.collinear && g.similar);
  check("every point of the opening is on the board",
    [s.O, ...s.A, ...s.T].every((p) => p.x >= 0 && p.x <= C.WIDTH && p.y >= 0 && p.y <= C.HEIGHT));
  const moved = C.move(s, { type: "names", value: true });
  check("the first move marks the picture explored", C.result(moved) === "done" && moved.moves === 1);
}

/* ------------------------------- 3. transcription of Velocity and Compute */

{
  let badVelocity = 0, badMid = 0, badDiff = 0, badLines = 0, badEye = 0;
  for (const s of cases) {
    const g = C.geometry(s);
    const ap = appletCompute(s);
    for (let i = 0; i < 2; i++) {
      if (!same(g.v[i], appletVelocity(s, i))) badVelocity++;
      if (!same(appletMidPoint(s.A[i], s.O, diagramFrac(s, i)), s.T[i])) badMid++;
      if (!same(g.relativeLines[i][0], ap.lines[i][0]) || !same(g.relativeLines[i][1], ap.lines[i][1])) badLines++;
    }
    if (!same(g.rel, ap.diff)) badDiff++;
    // The applet's 0.4-pixel eye flag is an absolute tolerance; the core's is
    // relative. Skip positions right on the boundary, where the two differ.
    const d = appletDistToLine(s.T[0], ap.lines[1][0], ap.lines[1][1]);
    if ((d < 0.3 || d > 0.5) && g.collinear !== ap.fullEye) badEye++;
  }
  check(`Velocity() matched the core on all ${states} states`, badVelocity === 0, `${badVelocity} bad`);
  check(`CreateMidPoint(t) matched all ${states} traveller pairs`, badMid === 0, `${badMid} bad`);
  check(`Compute()'s relative vector matched all ${states} states`, badDiff === 0, `${badDiff} bad`);
  check(`Compute()'s two road lines matched all ${states} states`, badLines === 0, `${badLines} bad`);
  check(`the applet's 0.4-pixel eye flag matched the core`, badEye === 0, `${badEye} bad`);
}

/* diagramFrac recovers the t used to build a case, for the midpoint check. */
function diagramFrac(s, i) {
  const v = sub(s.A[i], s.O);
  const t = dot(sub(s.T[i], s.O), v) / dot(v, v);
  return t;
}

/* --------------------------------------- 4. transcription of Start() dots */

{
  let bad = 0, compared = 0;
  for (const s of cases) {
    if (s.O.x !== 215) continue; // one grid is enough for the animation sweep
    for (const frame of C.FRAMES) {
      for (const ticks of [0, 1, 37, 100, 173]) {
        const state = { ...s, frame, running: true, tick: ticks };
        const expected = appletStartDots(state, ticks);
        const actual = C.movingDots(state);
        compared++;
        if (actual.length !== expected.length) { bad++; continue; }
        for (let i = 0; i < expected.length; i++) {
          const e = expected[i], a = actual[i];
          if ((e.id || null) !== (a.id || null) || !same(e.pos, a.pos) || !same(e.dir, a.dir)) bad++;
          if (e.base && !same(e.base, a.base)) bad++;
        }
      }
    }
  }
  check(`Start()'s dot lists matched the core in ${compared} frame/tick cases`, bad === 0, `${bad} differences`);
}

/* --------------------------------------- 5. the arrival-time claim, swept */

{
  const O = { x: 215, y: 150 };
  let casesSeen = 0, badTimes = 0, badRatio = 0, badSimilar = 0;
  for (const a0 of angles) for (const a1 of angles) {
    if (Math.abs(Math.sin(a1 - a0)) < 1e-6) continue; // parallel velocities
    for (const r0 of [24, 37.5, 61]) for (const r1 of [24, 37.5, 61]) {
      for (let i = -12; i <= -1; i++) {
        for (let j = -12; j <= -1; j++) {
          const s = diagram(O, [a0, a1], [r0, r1], [i / 4, j / 4]);
          const g = C.geometry(s);
          const criterion = near(g.times[0], g.times[1], 1e-7);
          casesSeen++;
          if (g.meeting !== criterion) badTimes++;
          const ratiosEqual = near(g.ratios.distance, g.ratios.speed, 1e-7);
          if (ratiosEqual !== criterion) badRatio++;
          if (g.similar !== criterion) badSimilar++;
        }
      }
    }
  }
  check(`d1/v1 = d2/v2 decided the meeting in all ${casesSeen} layouts`, badTimes === 0, `${badTimes} bad`);
  check(`d1/d2 = v1/v2 was equivalent in all ${casesSeen} layouts`, badRatio === 0, `${badRatio} bad`);
  check(`the two triangles were similar exactly for a rendezvous`, badSimilar === 0, `${badSimilar} bad`);
}

/* -------------------------------- 6. Fatland's relative-motion claim */

{
  const O = { x: 215, y: 150 };
  let seen = 0, badCollinear = 0, badAngle = 0, badEndpoints = 0;
  for (const a0 of angles) for (const a1 of angles) {
    if (Math.abs(Math.sin(a1 - a0)) < 1e-6) continue;
    for (const r0 of [30, 37.5, 52]) for (const r1 of [30, 37.5, 52]) {
      for (let i = -12; i <= -1; i++) for (let j = -12; j <= -1; j++) {
        const s = diagram(O, [a0, a1], [r0, r1], [i / 4, j / 4]);
        const g = C.geometry(s);
        seen++;
        if (g.collinear !== g.meeting) badCollinear++;
        if (g.angleOnly !== g.meeting) badAngle++;
        // The segment joining the velocity tips is exactly v0 - v1.
        if (!same(sub(s.A[0], s.A[1]), sub(g.v[0], g.v[1]))) badEndpoints++;
      }
    }
  }
  check(`the relative line through traveller 1 hits traveller 2 exactly on a rendezvous (${seen} cases)`,
    badCollinear === 0, `${badCollinear} bad`);
  check(`the same held when the relative velocity was reduced to its angle only`, badAngle === 0, `${badAngle} bad`);
  check(`the velocity tips' segment equalled v0-v1 in every case`, badEndpoints === 0, `${badEndpoints} bad`);
}

/* --------------------------------- 7. the animation in the three frames */

{
  let badMeet = 0, badMiss = 0, badFixed = 0;
  for (const a0 of angles) for (const a1 of angles) {
    if (Math.abs(Math.sin(a1 - a0)) < 1e-6) continue;
    for (const frame of C.FRAMES) {
      const onTime = diagram({ x: 215, y: 150 }, [a0, a1], [37.5, 37.5], [-1, -1], frame);
      const d1 = C.movingDots(onTime, 100);
      if (!same(d1[0].pos, d1[1].pos, 1e-8)) badMeet++;
      const late = diagram({ x: 215, y: 150 }, [a0, a1], [37.5, 37.5], [-1, -1.5], frame);
      const dl = C.movingDots(late, 100);
      if (dist(dl[0].pos, dl[1].pos) < 1) badMiss++;
      if (frame !== "stationary") {
        const dots = C.movingDots(onTime, 57);
        dotLoop: for (const d of dots.slice(2)) {
          const base = d.base;
          const vRest = frame === "two" ? C.velocity(onTime, 1) : C.velocity(onTime, 0);
          if (!same(d.pos, add(base, mul(vRest, -57 / 100)), 1e-8)) { badFixed++; break dotLoop; }
        }
      }
    }
  }
  check("both dots meet after 100 ticks from the DoubLine(-1) start, in all frames", badMeet === 0, `${badMeet} bad`);
  check("a traveller moved off the right distance misses after 100 ticks", badMiss === 0, `${badMiss} bad`);
  check("the velocity diagram drifts with minus the resting traveller's velocity", badFixed === 0, `${badFixed} bad`);
}

/* --------------------------- 8. drags, Fix lines, options and Stop */

{
  const s = C.start();
  const tip = { x: 310, y: 40 };
  const locked = C.move(C.move(s, { type: "fixLines", value: true }), { type: "velocity", index: 0, point: tip });
  const before = sub(s.A[0], s.O);
  const after = sub(locked.A[0], locked.O);
  check("Fix lines keeps a dragged velocity tip on its road",
    Math.abs(cross(before, after)) < 1e-9 && len(after) > 0);
  check("Fix lines takes the shared crossing out of the draggable set",
    C.move(locked, { type: "crossing", point: { x: 90, y: 90 } }) === null);
  check("Fix lines also blocks dragging the whole diagram",
    C.move(locked, { type: "translate", delta: { x: 5, y: 5 } }) === null);

  const moved = C.move(s, { type: "translate", delta: { x: 33, y: -17 } });
  check("whole-diagram dragging moves every point by the same amount",
    same(moved.O, add(s.O, { x: 33, y: -17 })) &&
    moved.A.every((p, i) => same(p, add(s.A[i], { x: 33, y: -17 }))) &&
    moved.T.every((p, i) => same(p, add(s.T[i], { x: 33, y: -17 }))));
  check("translation preserves the rendezvous", C.geometry(moved).meeting);

  const off = C.move(s, { type: "traveler", index: 1, point: { x: 330, y: 240 } });
  check("a traveller drag stays on its road",
    Math.abs(cross(sub(off.T[1], off.O), sub(off.A[1], off.O))) < 1e-9);
  check("a traveller drag can break the rendezvous", !C.geometry(off).meeting);

  const crossing = C.move(s, { type: "crossing", point: { x: 175, y: 130 } });
  check("moving the crossing snaps both travellers onto their new roads",
    [0, 1].every((i) => Math.abs(cross(sub(crossing.T[i], crossing.O),
      sub(crossing.A[i], crossing.O))) < 1e-9));

  const running = C.move(s, { type: "animate" });
  const ticked = C.move(C.move(C.move(running, { type: "tick", n: 50 }), { type: "tick", n: 50 }), { type: "stop" });
  check("Start, ticks and Stop return the travellers to their roads",
    !ticked.running && [0, 1].every((i) =>
      Math.abs(cross(sub(ticked.T[i], ticked.O), sub(ticked.A[i], ticked.O))) < 1e-9));
  check("a tick is refused when the animation is stopped", C.move(s, { type: "tick" }) === null);
  check("an unknown frame is refused", C.move(s, { type: "frame", value: "mars" }) === null);
  check("an unknown move is refused", C.move(s, { type: "teleport" }) === null);
  check("non-finite drags are refused", C.move(s, { type: "traveler", index: 0, point: { x: NaN, y: 1 } }) === null);
  check("Reset restores the opening geometry but keeps the options",
    C.move(C.move(s, { type: "frame", value: "two" }), { type: "reset" }).frame === "two" &&
    same(C.move(s, { type: "reset" }).A[0], s.A[0]));
}

done("rendezvous");
