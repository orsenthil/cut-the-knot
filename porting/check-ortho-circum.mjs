#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-circum/ortho-circum-core.js.
 *
 *   node porting/check-ortho-circum.mjs
 *
 * Checked: the applet's init (three vertices at multiples of 2π/3 and P at
 * their barycentre), its five checkboxes, point dragging and the mean-radius
 * circumcircle; a second, literal transcription of OrthoCircumCanvas's
 * DrawCircumcircle, DrawIntersects and DrawPedal (including GeoSDoub's
 * SqDist < 0.1 foot quirk) compared with the core on the start position,
 * structured triangles and 240 random configurations; and the two claims on
 * the page — pedal and circumcevian triangles are similar, and for P = H the
 * cevians bisect the angles of the circumcevian triangle — checked over
 * hundreds of configurations, not a few samples.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ortho-circum/ortho-circum-core.js", "OrthoCircumCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => Boolean(p && q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const same = (a, b, tol) => (Number.isNaN(a) && Number.isNaN(b)) || close(a, b, tol);
const samePt = (p, q, tol) => Boolean(p && q) && same(p.x, q.x, tol) && same(p.y, q.y, tol);
const finitePt = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

/* ----------- a second transcription, straight from the applet's bytecode ---- */

/* GeoSDoub.Intersect(P1,P2,P3,P4). */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x;
  const c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x;
  const c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* GeoSDoub.FindCircumcenter + DrawCircumcircle's (dA+dB+dC)/3 radius. */
function appletCircle(A, B, C) {
  const midAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const midBC = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
  const p = { x: midAB.x + (B.y - A.y), y: midAB.y - (B.x - A.x) };
  const q = { x: midBC.x + (C.y - B.y), y: midBC.y - (C.x - B.x) };
  const center = appletIntersect(midAB, p, midBC, q);
  const r = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
  return { x: center.x, y: center.y, r };
}

/* GeoSDoub.NearestPoint(P,X,Y), with its SqDist(X,P) < 0.1 early return. */
function appletFoot(P, X, Y) {
  if ((X.x - P.x) ** 2 + (X.y - P.y) ** 2 < 0.1) return { x: P.x, y: P.y };
  const dx = Y.x - X.x, dy = Y.y - X.y;
  const t = (dx * (P.x - X.x) + dy * (P.y - X.y)) / (dx * dx + dy * dy);
  return { x: X.x + dx * t, y: X.y + dy * t };
}

/* OrthoCircumCanvas.DrawIntersects: 2*foot - V. */
function appletCross(O, V, P) {
  const f = appletFoot(O, V, P);
  return { x: 2 * f.x - V.x, y: 2 * f.y - V.y };
}

/* OrthoCircumCanvas.DrawCircumcircle, DrawIntersects and DrawPedal, in order. */
function appletCompute(s) {
  const V = [s.A, s.B, s.C];
  const O = appletCircle(s.A, s.B, s.C);
  const feet = [0, 1, 2].map(() => ({ x: NaN, y: NaN }));
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    feet[k] = appletFoot(s.P, V[i], V[j]);
  }
  const cross = V.map((v) => appletCross(O, v, s.P));
  const pink = [0, 1, 2].map((i) => {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    return appletCircle(V[i], feet[k], feet[j]);
  });
  const arcs1 = [], arcs2 = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    arcs1.push(
      [V[i], s.P, V[j], 15], [V[i], s.P, V[k], 25],
      [feet[k], s.P, feet[j], 15], [feet[j], s.P, feet[k], 25],
    );
    arcs2.push(
      [V[i], V[k], cross[i], 15], [V[i], V[j], cross[i], 25],
      [cross[k], V[k], cross[i], 15], [cross[j], V[j], cross[i], 25],
    );
  }
  return { O, feet, cross, pink, arcs: [...arcs1, ...arcs2] };
}

/* Compare every value the applet draws with the core's value. */
function compareWithApplet(label, s) {
  const core = C.compute(s);
  const applet = appletCompute(s);
  const scale = Math.max(1, Math.abs(s.circle.r));
  const tol = 1e-7 * scale;
  const diffs = [];
  let worst = 0;
  const note = (name, a, b) => {
    if (Number.isNaN(a.x) && Number.isNaN(b.x)) return; // both give NaN: not a mismatch
    const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs((a.r ?? 0) - (b.r ?? 0)));
    worst = Math.max(worst, d);
    if (!samePt(a, b, tol) || !same(a.r ?? 0, b.r ?? 0, tol)) diffs.push(name);
  };
  note("circle", core.O, applet.O);
  for (let i = 0; i < 3; i++) {
    note(`foot${i}`, core.feet[i], applet.feet[i]);
    note(`cross${i}`, core.cross[i], applet.cross[i]);
    note(`hintCircle${i}`, core.hint1Circles[i], applet.pink[i]);
  }
  const arcs = [...core.hint1Arcs, ...core.hint2Arcs];
  for (let i = 0; i < arcs.length; i++) {
    if (arcs[i].r !== applet.arcs[i][3]) diffs.push(`arcRadius${i}`);
    if (!samePt(arcs[i].vertex, applet.arcs[i][0], tol) ||
        !samePt(arcs[i].p, applet.arcs[i][1], tol) ||
        !samePt(arcs[i].q, applet.arcs[i][2], tol)) diffs.push(`arc${i}`);
  }
  check(`${label}: core matches applet drawing (max ${worst.toExponential(1)})`,
    diffs.length === 0, diffs.join(", "));
}

/* A configuration: three vertices on a circle and P either random, the
   circumcenter, the orthocenter, or almost at a vertex. */
function configuration(rand, mode) {
  const O = { x: 120 + rand() * 160, y: 90 + rand() * 70 };
  const R = 50 + rand() * 40;
  const onCircle = (a) => ({ x: O.x + R * Math.cos(a), y: O.y + R * Math.sin(a) });
  const a = rand() * 2 * Math.PI;
  const b = a + 0.8 + rand() * 2.0;
  const c = b + 0.8 + rand() * 2.0;
  const A = onCircle(a), B = onCircle(b), C = onCircle(c);
  let P;
  if (mode === "H") {
    P = { x: A.x + B.x + C.x - 2 * O.x, y: A.y + B.y + C.y - 2 * O.y };
  } else if (mode === "O") {
    P = { x: O.x, y: O.y };
  } else if (mode === "vertex") {
    P = { x: A.x + 0.05, y: A.y - 0.08 }; // inside the applet's SqDist < 0.1 zone
  } else {
    const t = rand() * 2 * Math.PI;
    const r = (rand() * 1.8 - 0.2) * R; // inside and outside the circle
    P = { x: O.x + r * Math.cos(t), y: O.y + r * Math.sin(t) };
  }
  return {
    A, B, C, P, circle: { x: O.x, y: O.y, r: R },
    showNames: true, showPedal: false, showCircum: false, hint1: false, hint2: false,
  };
}

/* -------------------------------- 1. the applet's starting state and options */

{
  const s = C.start();
  const radius = Math.min(Math.floor(C.VIEW.width / 3), Math.floor(C.VIEW.height / 3));
  const onCircle = (a) => ({
    x: C.VIEW.width / 2 + radius * Math.cos(a),
    y: C.VIEW.height / 2 + radius * Math.sin(a),
  });
  equal("start A is init's cos/sin(−2π/3)", s.A, onCircle(-C.ANGLE_STEP));
  equal("start B is init's cos/sin(0)", s.B, onCircle(0));
  equal("start C is init's cos/sin(2π/3)", s.C, onCircle(C.ANGLE_STEP));
  const circle = appletCircle(s.A, s.B, s.C);
  check("start circle matches the applet's DrawCircumcircle", closePt(s.circle, circle, 1e-9),
    JSON.stringify([s.circle, circle]));
  check("start P is the barycenter of V", closePt(s.P, {
    x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3,
  }, 1e-12));
  check("the three vertices lie on the circle and P is its centre",
    ["A", "B", "C"].every((n) => close(dist(s[n], s.circle), s.circle.r, 1e-9)) &&
    closePt(s.P, s.circle, 1e-9));
  check("only names start checked", s.showNames &&
    !s.showPedal && !s.showCircum && !s.hint1 && !s.hint2);
  check("an illustration has no result", C.result(s) === null);
  check("the view is the applet's 400x250", C.VIEW.width === 400 && C.VIEW.height === 250);
  check("the step is the applet's 2.0943951023931953", C.ANGLE_STEP === 2.0943951023931953);
}

/* ------------------------- 2. options and dragging -------------------------- */

{
  let s = C.start();
  for (const k of C.OPTIONS) {
    const off = C.withOption(s, k, false);
    const t = C.withOption(off, k, true);
    check(`option ${k} switches on`, t[k] === true && off[k] === false);
    check(`option ${k} switches off again`, C.withOption(t, k, false)[k] === false);
  }
  check("an unknown option is ignored", C.withOption(s, "nope", true) === s);
  const moved = C.withPoint(s, "P", { x: 210, y: 130 });
  check("dragging P keeps the other points", moved.A === s.A && moved.B === s.B && moved.C === s.C);
  check("dragging P gives a new point", moved.P.x === 210 && moved.P.y === 130);
  const draggedA = C.withPoint(s, "A", { x: 100, y: 40 });
  check("dragging A recomputes the circumcircle",
    draggedA.A.x === 100 && !close(draggedA.circle.x, s.circle.x, 1e-9));
  check("an unknown handle is ignored", C.withPoint(s, "Q", { x: 1, y: 2 }) === s);
  check("the start position is unchanged by all that",
    s.P.x === (s.A.x + s.B.x + s.C.x) / 3 && s.A.x !== 100);
}

/* --------------------- 3. the second transcription over many drawings ------ */

{
  const rand = rng(20261128);
  compareWithApplet("start", C.start());
  const modes = ["rand", "H", "O", "vertex"];
  for (let i = 0; i < 240; i++) compareWithApplet(`random ${i}`, configuration(rand, modes[i % 4]));
  check("the applet's foot quirk returns P near a vertex", (() => {
    const P = { x: 10, y: 10 }, X = { x: 10.1, y: 10.1 }, Y = { x: 80, y: 60 };
    const a = appletFoot(P, X, Y), b = C.nearestPoint(P, X, Y);
    return a.x === P.x && a.y === P.y && b.x === P.x && b.y === P.y;
  })());
}

/* -------------------------- 4. the page's two claims ----------------------- */

{
  const rand = rng(91127);
  let worstSimilar = 0, worstRatio = 0, worstBisect = 0, worstCross = 0, worstOnLine = 0;
  let count = 0, nonZeroAtRandom = 0;
  for (let i = 0; i < 400; i++) {
    const s = configuration(rand, i % 2 ? "H" : "rand");
    const d = C.compute(s);
    if (![d.O, ...d.feet, ...d.cross].every(finitePt) || !Number.isFinite(d.O.r)) continue;
    // The second crossing of VP with the circle is on the circle and on VP.
    for (let k = 0; k < 3; k++) {
      worstCross = Math.max(worstCross, Math.abs(dist(d.cross[k], d.O) - d.O.r) / d.O.r);
      const crossAB = (d.cross[k].x - s.P.x) * (d.V[k].y - s.P.y) -
        (d.cross[k].y - s.P.y) * (d.V[k].x - s.P.x);
      worstOnLine = Math.max(worstOnLine, Math.abs(crossAB) / d.O.r);
    }
    const angleErr = C.similarityError(s);
    const ratioErr = C.sideRatioSpread(s);
    if (!Number.isFinite(angleErr) || !Number.isFinite(ratioErr)) continue;
    worstSimilar = Math.max(worstSimilar, angleErr);
    worstRatio = Math.max(worstRatio, ratioErr);
    if (i % 2) worstBisect = Math.max(worstBisect, C.bisectorError(s));
    else if (C.bisectorError(s) > 1e-3) nonZeroAtRandom++;
    count++;
  }
  check(`${count} configurations tested`, count >= 380, String(count));
  check("pedal and circumcevian angles agree to 1e-8 rad", worstSimilar < 1e-8,
    worstSimilar.toExponential(2));
  check("corresponding side ratios agree to 1e-8", worstRatio < 1e-8,
    worstRatio.toExponential(2));
  check("for P = H the cevians bisect the angles (internal or exterior) to 1e-8 rad",
    worstBisect < 1e-8, worstBisect.toExponential(2));
  check("the bisector claim is not vacuous: a random P usually fails it", nonZeroAtRandom > 20,
    String(nonZeroAtRandom));
  check("every second crossing lies on the circumcircle", worstCross < 1e-9,
    worstCross.toExponential(2));
  check("every cevian line contains its crossing", worstOnLine < 1e-9,
    worstOnLine.toExponential(2));
}

/* ------------------------------- 5. named cases ---------------------------- */

{
  const s = C.start();
  const d = C.compute(s);
  check("starting triangle is equilateral: all feet and crossings are finite",
    [...d.feet, ...d.cross].every(finitePt));
  check("starting P is the orthocenter", closePt(C.orthocenter(s), s.P, 1e-9));
  check("starting bisectors are exact to 1e-12", C.bisectorError(s) < 1e-12,
    C.bisectorError(s).toExponential(2));
  check("starting triangles are similar to 1e-12", C.similarityError(s) < 1e-12,
    C.similarityError(s).toExponential(2));
  check("each starting crossing is the antipode of its vertex", (() => {
    for (let i = 0; i < 3; i++) {
      if (!closePt(d.cross[i], { x: 2 * d.O.x - d.V[i].x, y: 2 * d.O.y - d.V[i].y }, 1e-9)) return false;
    }
    return true;
  })());
  // A right triangle: H is the right-angle vertex, on the circumcircle.
  const right = {
    A: { x: 60, y: 40 }, B: { x: 300, y: 40 }, C: { x: 60, y: 200 },
    P: { x: 60, y: 40 },
    circle: { x: 180, y: 120, r: Math.hypot(120, 80) },
    showNames: true, showPedal: false, showCircum: false, hint1: false, hint2: false,
  };
  right.P = { x: C.orthocenter(right).x, y: C.orthocenter(right).y };
  check("right triangle has H at the right-angle vertex", closePt(right.P, right.A, 1e-9));
  check("right triangle still has angle bisectors", C.bisectorError(right) < 1e-8,
    C.bisectorError(right).toExponential(2));
  // The orthocenter formula gives altitudes perpendicular to the opposite sides.
  const rand = rng(7717);
  let worstAltitude = 0;
  for (let i = 0; i < 120; i++) {
    const s2 = configuration(rand, "H");
    const H = C.orthocenter(s2);
    const V = [s2.A, s2.B, s2.C];
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3, m = (k + 2) % 3;
      const v = { x: V[j].x - V[m].x, y: V[j].y - V[m].y };
      const w = { x: H.x - V[k].x, y: H.y - V[k].y };
      worstAltitude = Math.max(worstAltitude, Math.abs(v.x * w.x + v.y * w.y) /
        (Math.hypot(v.x, v.y) * Math.hypot(w.x, w.y)));
    }
  }
  check("H lies on all three altitudes", worstAltitude < 1e-9, worstAltitude.toExponential(2));
}

done("ortho-circum");
