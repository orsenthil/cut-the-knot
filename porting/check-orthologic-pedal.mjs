#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthologic-pedal/orthologic-pedal-core.js.
 *
 *   node porting/check-orthologic-pedal.mjs
 *
 * The applet's Compute() is written a second time from javap output (the
 * GeoSDoub.NearestPoint / Intersect / FindCircumcenter / ComputeSignedAngle
 * helpers and OrthologicPedalCanvas.init/Compute/AngleToShow), and the two are
 * compared over board sizes, all four draggable points and hundreds of random
 * configurations. The page's two claims are checked independently: the three
 * perpendiculars from A, B, C to the pedal sides are concurrent at P', and P'
 * is the isogonal conjugate of P. The cyclic quadrilateral used in the page's
 * proof, the three classical special points and the Simson-line degeneracy
 * are checked as well.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthologic-pedal/orthologic-pedal-core.js", "OrthologicPedalCore");
const TOL = 1e-7;
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
const same = (a, b, tol = TOL) => finite(a) && finite(b) && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const max = (xs) => xs.some((x) => !Number.isFinite(x)) ? NaN : Math.max(...xs);
const maxFinite = (xs) => {
  const good = xs.filter(Number.isFinite);
  return good.length ? Math.max(...good) : NaN;
};
/** Angles of *lines*, not rays: supplementaries have equal sines. */
const lineAngle = (o, p, q) => Math.abs(Math.sin(C.signedAngle(o, p, q)));

/* ------------------------------------------- 1. the applet's opening figure */

{
  const s = C.start();
  check("the archived applet's board is 600 by 450", s.width === 600 && s.height === 450);
  check("all three display options start unchecked",
    !s.showNames && !s.showRightAngles && !s.showIsogonal);
  const radius = 450 / 3;
  check("A, B and C use the applet's −1.6, −4.0 and −0.2 radians at radius 150",
    [["A", -1.6], ["B", -4.0], ["C", -0.2]].every(([name, angle]) =>
      same(s[name], { x: 300 + radius * Math.cos(angle), y: 225 + radius * Math.sin(angle) }, 1e-12)));
  check("the opening P is the circumcentre of the three starting points",
    same(s.P, { x: 300, y: 225 }, 1e-9));
  const d = C.compute(s);
  check("the opening P' is finite and differs from P", finite(d.Pp) && !same(d.Pp, s.P, 1e-3));
  check("the opening P' is the orthocentre", same(d.Pp, C.orthocenter(s.A, s.B, s.C), 1e-8));
  check("the opening perpendiculars from A, B, C concur", C.concurrencyError(s, d) < TOL);
  check("the opening P' is isogonal to P", max(C.isogonalError(s, d)) < TOL);
  check("the pedal feet are right angles", max(C.pedalRightAngles(s, d)) < TOL);
  check("the status line describes the meeting point", /meet at P'/.test(C.describe(s, d)));
}

/* ----------------------- 2. a second transcription of the applet's bytecode */

/* GeoSDoub.Intersect: ax+by+c=0, |determinant| < 1 is the Java NaN branch. */
function jIntersect(p1, p2, p3, p4) {
  const alpha = p1.y - p2.y;
  const beta = p2.x - p1.x;
  const gamma = p1.x * p2.y - p1.y * p2.x;
  const delta = p3.y - p4.y;
  const epsilon = p4.x - p3.x;
  const zeta = p3.x * p4.y - p3.y * p4.x;
  // Written out again to keep the instruction order of the javap listing:
  // numeratorX = beta*zeta - epsilon*gamma, numeratorY = gamma*delta - zeta*alpha.
  const numeratorX = beta * zeta - epsilon * gamma;
  const numeratorY = gamma * delta - zeta * alpha;
  const det = alpha * epsilon - delta * beta;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: numeratorX / det, y: numeratorY / det };
}

/* GeoSDoub.NearestPoint: dx,dy are taken from the second point to the third. */
function jFoot(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const squared = (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
  if (squared < 0.1) return { x: p.x, y: p.y };
  const projection = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * projection, y: a.y + dy * projection };
}

function jDistance(p, q) { return Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2); }
function jMid(p, q) { return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }

/* GeoSDoub.FindCircumcenter: two perpendicular bisectors through their midpoints. */
function jCircumcenter(a, b, c) {
  const ab = jMid(a, b), bc = jMid(b, c);
  const throughAB = { x: ab.x + b.y - a.y, y: ab.y - (b.x - a.x) };
  const throughBC = { x: bc.x + c.y - b.y, y: bc.y - (c.x - b.x) };
  return jIntersect(ab, throughAB, bc, throughBC);
}

function jCircleRadius(o, a, b, c) {
  return (jDistance(o, a) + jDistance(o, b) + jDistance(o, c)) / 3;
}

/* GeoSDoub.FindOrientation + ComputeSignedAngle, in the bytecode's order. */
function jOrientation(o, p, q) {
  const value = q.x * (o.y - p.y) + q.y * (p.x - o.x) + o.x * p.y - p.x * o.y;
  return value > 0 ? 1 : -1;
}
function jSignedAngle(o, p, q) {
  const numerator = (o.x - p.x) ** 2 + (o.y - p.y) ** 2
    + (o.x - q.x) ** 2 + (o.y - q.y) ** 2
    - (p.x - q.x) ** 2 - (p.y - q.y) ** 2;
  const cosine = numerator / 2 / jDistance(o, p) / jDistance(o, q);
  const angle = Math.acos(cosine);
  if (angle > 0.99 && (p.x - o.x) ** 2 + (p.y - o.y) ** 2 < 0) return Math.PI;
  return jOrientation(o, p, q) === 1 ? angle : -angle;
}
function jAngleToShow(a, b, p, q) {
  const first = jSignedAngle(a, b, p), second = jSignedAngle(a, b, q);
  return Math.abs(first) < Math.abs(second) ? first : second;
}

/* OrthologicPedalCanvas.Compute(), exactly in the order of its bytecode. */
function jCompute(s) {
  const Ap = jFoot(s.P, s.B, s.C);
  const Bp = jFoot(s.P, s.C, s.A);
  const Cp = jFoot(s.P, s.A, s.B);
  const Aa = jFoot(s.A, Bp, Cp);
  const Bb = jFoot(s.B, Ap, Cp);
  const Cc = jFoot(s.C, Bp, Ap);
  const Pp = jIntersect(s.A, Aa, s.B, Bb);
  return { Ap, Bp, Cp, Aa, Bb, Cc, Pp };
}

function jStart(width, height) {
  const cx = width / 2, cy = height / 2;
  const radius = Math.floor(Math.min(width, height) / 3);
  const at = (angle) => ({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
  const A = at(-1.6), B = at(-4.0), Cc = at(-0.2);
  const o = jCircumcenter(A, B, Cc);
  return { width, height, A, B, C: Cc,
    P: { x: o.x, y: o.y }, r: jCircleRadius(o, A, B, Cc) };
}

function sameDerived(label, actual, expected) {
  let worst = 0, bad = "";
  const keys = ["Ap", "Bp", "Cp", "Aa", "Bb", "Cc", "Pp"];
  for (const key of keys) {
    const a = actual[key], b = expected[key];
    if (finite(a) !== finite(b)) {
      check(label + " matches the bytecode at " + key, false, `finite ${finite(a)} vs ${finite(b)}`);
      return;
    }
    if (!finite(a)) continue;
    const error = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    if (error > worst) { worst = error; bad = key; }
  }
  check(label + " matches the bytecode", worst <= 1e-6, `worst ${bad}=${worst}`);
}

{
  const s = C.start(), j = jStart(600, 450);
  check("the opening circumcircle matches GetCircle's centre and mean radius",
    same(s.P, j.P, 1e-9) && near(C.circumcircle(s.A, s.B, s.C).r, j.r, 1e-9));
  sameDerived("the opening Compute()", C.compute(s), jCompute(j));
}

/* -------------------------- 3. board sizes and a grid of draggable points */

{
  let n = 0, worst = 0;
  for (const width of [320, 400, 600, 800]) {
    for (const height of [240, 300, 450, 600]) {
      const s = C.start({ width, height }), j = jStart(width, height);
      check(`opening figure ${width}×${height} matches the bytecode`,
        same(s.A, j.A, 1e-9) && same(s.B, j.B, 1e-9) && same(s.C, j.C, 1e-9) && same(s.P, j.P, 1e-9));
      sameDerived(`Compute() at ${width}×${height}`, C.compute(s), jCompute(j));
      n++;
    }
  }
  check("16 board sizes from the applet's parameters were compared", n === 16);

  const rnd = rng(7012);
  const names = ["A", "B", "C", "P"];
  let drags = 0;
  for (let k = 0; k < 240; k++) {
    const width = [400, 600, 800][k % 3], height = [300, 450, 600][k % 3];
    let s = C.start({ width, height }), j = jStart(width, height);
    for (let step = 0; step < 3; step++) {
      const name = names[Math.floor(rnd() * names.length)];
      const q = { x: 20 + rnd() * (width - 40), y: 20 + rnd() * (height - 40) };
      s = C.movePoint(s, name, q);
      j[name] = { x: q.x, y: q.y };
      sameDerived(`drag ${k}.${step} ${name}`, C.compute(s), jCompute(j));
      const d = C.compute(s);
      if (finite(d.Pp)) worst = Math.max(worst, C.concurrencyError(s, d));
      drags++;
    }
  }
  check("720 random drags of all four points were compared", drags === 720);
  check(`the third perpendicular meets P' in every finite drag (max ${worst})`, worst < 1e-7);
}

/* ------------------- 4. the page's claims over a grid of configurations */

{
  let cases = 0, degenerate = 0, worstConcurrency = 0, worstIsogonal = 0;
  let worstRight = 0, cyclicFailures = 0;
  for (const ax of [120, 200, 280, 360, 440, 500]) {
    for (const ay of [50, 100, 150, 200]) {
      for (const px of [140, 220, 300, 380, 460]) {
        for (const py of [70, 120, 170, 220]) {
          let s = C.start();
          s = C.movePoint(s, "A", { x: ax, y: ay });
          s = C.movePoint(s, "B", { x: 80, y: 320 });
          s = C.movePoint(s, "C", { x: 520, y: 300 });
          s = C.movePoint(s, "P", { x: px, y: py });
          const d = C.compute(s);
          if (!finite(d.Pp)) { degenerate++; continue; }
          cases++;
          worstConcurrency = Math.max(worstConcurrency, C.concurrencyError(s, d));
          const iso = maxFinite(C.isogonalError(s, d));
          if (Number.isFinite(iso)) worstIsogonal = Math.max(worstIsogonal, iso);
          worstRight = Math.max(worstRight, max(C.pedalRightAngles(s, d)));
          // AB'PC' is cyclic. Its inscribed angles over arc AC' are equal when
          // P and B' are on the same side, supplementary otherwise; the sine
          // is the same in both configurations (and is angle of a line).
          // P on side AB makes C' = P and that particular angle undefined.
          const phi = lineAngle(s.P, s.A, d.Cp), psi = lineAngle(d.Bp, s.A, d.Cp);
          if (Number.isFinite(phi) && Number.isFinite(psi) && !near(phi, psi, 1e-7)) cyclicFailures++;
        }
      }
    }
  }
  check("the grid supplied at least 450 finite configurations", cases >= 450);
  check("the grid also hit non-finite P' cases", degenerate > 0);
  check(`the perpendiculars from A, B, C always concur (max ${worstConcurrency})`, worstConcurrency < 1e-7);
  check(`P' is always the isogonal partner of P (max ${worstIsogonal})`, worstIsogonal < 1e-7);
  check(`AB'PC' always has right angles at B' and C' (max ${worstRight})`, worstRight < 1e-7);
  check("every grid case has the page's equal inscribed angles", cyclicFailures === 0);
}

/* ------------------------- 5. classical special cases and their conjugates */

{
  const rnd = rng(31415);
  let n = 0, w0 = 0, w1 = 0, w2 = 0;
  for (let k = 0; k < 120; k++) {
    let s = C.start();
    s = C.movePoint(s, "A", { x: 180 + rnd() * 240, y: 60 + rnd() * 130 });
    s = C.movePoint(s, "B", { x: 50 + rnd() * 150, y: 280 + rnd() * 110 });
    s = C.movePoint(s, "C", { x: 400 + rnd() * 160, y: 260 + rnd() * 120 });
    if (!finite(s.P)) continue;
    const O = C.circumcenter(s.A, s.B, s.C), H = C.orthocenter(s.A, s.B, s.C);
    const I = C.incenter(s.A, s.B, s.C);
    if (![O, H, I].every(finite)) continue;
    const scale = Math.max(1, C.dist(s.A, s.B));
    for (const [p, target] of [[O, H], [H, O], [I, I]]) {
      const d = C.compute(C.movePoint(s, "P", p));
      if (!finite(d.Pp)) continue;
      n++;
      const error = C.dist(d.Pp, target) / scale;
      if (p === O) w0 = Math.max(w0, error);
      else if (p === H) w1 = Math.max(w1, error);
      else w2 = Math.max(w2, error);
    }
  }
  check("the 120 triangle shapes supplied the special points", n >= 300);
  check(`circumcenter P gives the orthocenter P' (max ${w0})`, w0 < 1e-6);
  check(`orthocenter P gives the circumcenter P' (max ${w1})`, w1 < 1e-6);
  check(`incenter P is its own isogonal partner (max ${w2})`, w2 < 1e-6);
}

/* ------------------ 6. the angle arcs drawn for the second statement */

{
  const rnd = rng(2718);
  let worst = 0, n = 0, arcError = 0;
  for (let k = 0; k < 200; k++) {
    let s = C.start();
    s = C.movePoint(s, "A", { x: 160 + rnd() * 260, y: 60 + rnd() * 140 });
    s = C.movePoint(s, "B", { x: 40 + rnd() * 170, y: 270 + rnd() * 130 });
    s = C.movePoint(s, "C", { x: 390 + rnd() * 170, y: 250 + rnd() * 140 });
    s = C.movePoint(s, "P", { x: 120 + rnd() * 350, y: 90 + rnd() * 220 });
    const d = C.compute(s);
    if (!finite(d.Pp)) continue;
    n++;
    worst = Math.max(worst,
      Math.abs(C.angleToShow(s.A, s.B, s.P, d.Pp) - jAngleToShow(s.A, s.B, s.P, d.Pp)),
      Math.abs(C.angleToShow(s.B, s.C, s.P, d.Pp) - jAngleToShow(s.B, s.C, s.P, d.Pp)),
      Math.abs(C.angleToShow(s.C, s.A, s.P, d.Pp) - jAngleToShow(s.C, s.A, s.P, d.Pp)));
    // The reflected *line* AP' makes the same angle with the other side as AP.
    // Sines remove the ray-versus-line ambiguity when P' is far outside.
    for (const [v, u, w] of [["A", "B", "C"], ["B", "C", "A"], ["C", "A", "B"]]) {
      arcError = Math.max(arcError,
        Math.abs(lineAngle(s[v], s[u], s.P) - lineAngle(s[v], d.Pp, s[w])));
    }
  }
  check("200 angle configurations were compared", n >= 190);
  check(`AngleToShow matches its bytecode transcription (max ${worst})`, worst < 1e-8);
  check(`the arcs at A, B, C are equal pairs (max ${arcError})`, arcError < 1e-7);
}

/* ---------------------------- 7. faithful degeneracies and immutability */

{
  const s = C.start();
  const circle = C.circumcircle(s.A, s.B, s.C);
  let onCircle = 0, simson = 0, nanPp = 0, worstArea = 0;
  for (let k = 0; k < 48; k++) {
    const angle = k * Math.PI / 24;
    const t = C.movePoint(s, "P", {
      x: circle.x + circle.r * Math.cos(angle),
      y: circle.y + circle.r * Math.sin(angle),
    });
    const d = C.compute(t), j = jStart(600, 450);
    j.P = { x: t.P.x, y: t.P.y };
    const jd = jCompute(j);
    if (finite(d.Pp) !== finite(jd.Pp)) break;
    onCircle++;
    if (!finite(d.Pp)) nanPp++;
    worstArea = Math.max(worstArea, C.pedalArea(t, d) / Math.max(1, circle.r ** 2));
    if (C.pedalArea(t, d) / Math.max(1, circle.r ** 2) < 1e-8) simson++;
  }
  check("48 points on the circumcircle were compared with the bytecode", onCircle === 48);
  check("each one gives the applet's non-finite P'", nanPp === 48);
  check("the pedal feet are collinear there - the Simson line", simson === 48, `max ${worstArea}`);
  check("the status line explains the Simson-line case",
    /runs away/.test(C.describe(C.movePoint(s, "P", {
      x: circle.x + circle.r, y: circle.y,
    }))));

  const atVertex = C.movePoint(s, "P", { x: s.A.x, y: s.A.y });
  check("dragging P onto a vertex does not throw and keeps the triangle",
    same(atVertex.A, s.A) && same(atVertex.B, s.B));
  check("movePoint leaves the position it was given untouched",
    same(s.P, { x: 300, y: 225 }) && !same(atVertex.P, s.P));
  check("setFlag changes only the drawing options",
    C.setFlag(s, "names", true).showNames === true &&
    same(C.compute(C.setFlag(s, "isogonal", true)).Pp, C.compute(s).Pp, 1e-12));

  const again = C.start();
  check("start is reproducible", ["A", "B", "C", "P"].every((k) => same(again[k], s[k])));
  check("plain points, not arrays or objects with methods, are stored",
    ["A", "B", "C", "P"].every((k) => typeof s[k].x === "number" && typeof s[k].y === "number"));
}

done("orthologic-pedal");
