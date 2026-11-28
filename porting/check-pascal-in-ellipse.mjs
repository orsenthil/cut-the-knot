#!/usr/bin/env node
"use strict";

/*
 * Logic test for pascal-in-ellipse/pascal-in-ellipse-core.js.
 *
 *   node porting/check-pascal-in-ellipse.mjs
 *
 * 1. The applet's opening picture (450x400, centre (225,200), half-axes
 *    150/133, six dots at init's angles), all ten handles, the centre guard,
 *    the "Show names" checkbox, Check, Reset and the refused moves.
 * 2. The page's claims: Pascal collinearity on every 6-subset of a 12-point
 *    angle lattice, thousands of random ellipses/hexagons, a circle, random
 *    projective maps of a circle, a hyperbola and a parabola. The live page
 *    now embeds GeoGebra; the archived 2014 page embeds this Java applet.
 * 3. A second, independent transcription of the bytecode (GeoSDoub.Intersect,
 *    ComputeSignedAngle, CTKEllipse.EllipseAt / KeepOnEllipse / MaintainRect
 *    and PascalInEllipseCanvas.Compute) compared with the core over the whole
 *    angle lattice and thousands of random pictures and drags.
 * 4. Edges: parallel opposite sides, the Dist(P,Q) <= 0.1 stale blue line,
 *    a dot dragged to the centre, non-finite input and the "done" result.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pascal-in-ellipse/pascal-in-ellipse-core.js", "PascalInEllipseCore");
const BASE_V = C.start().V;

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const copy = (p) => ({ x: p.x, y: p.y });
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const near = (p, q, tol = 1e-6) => finite(p) && finite(q) &&
  close(p.x, q.x, tol) && close(p.y, q.y, tol);
/** Both NaN from the applet's parallel test, or the same point to a relative tolerance. */
const same = (p, q, tol = 1e-7) => {
  if (!finite(p) || !finite(q)) return !finite(p) && !finite(q) &&
    Number.isNaN(p.x) === Number.isNaN(q.x) && Number.isNaN(p.y) === Number.isNaN(q.y);
  const scale = Math.max(1, Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y));
  return dist(p, q) <= tol * scale;
};
const nearSet = (a, b, tol = 1e-6) => a && b && a.length === b.length &&
  a.every((p) => b.some((q) => near(p, q, tol))) &&
  b.every((q) => a.some((p) => near(p, q, tol)));

/** Independent perpendicular distance from p to line ab. */
function distToLine(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!len) return Infinity;
  return Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / len;
}

/** Exact line intersection (no applet pixel cut-off), for the page's claims. */
function exactIntersect(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-14) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  return P(a.x + rx * t, a.y + ry * t);
}

/* -------------------------------- the applet's arithmetic, transcribed twice */

/** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
function appletIntersect(a, b, c, d) {
  const s4 = a.y - b.y;
  const s6 = b.x - a.x;
  const s8 = a.x * b.y - a.y * b.x;
  const s10 = c.y - d.y;
  const s12 = d.x - c.x;
  const s14 = c.x * d.y - c.y * d.x;
  const det = s4 * s12 - s10 * s6;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((s6 * s14 - s12 * s8) / det, (s8 * s10 - s14 * s4) / det);
}

/** GeoSDoub.FindOrientation, literal from the bytecode. */
function appletOrientation(a, b, c) {
  return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
}

/** GeoSDoub.ComputeSignedAngle, literal (no cosine clamp, unlike the core). */
function appletSignedAngle(a, b, c) {
  const sq = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2;
  const cosine = (sq(a, b) + sq(a, c) - sq(b, c)) /
    (2 * Math.sqrt(sq(a, b)) * Math.sqrt(sq(a, c)));
  const angle = Math.acos(cosine);
  return appletOrientation(a, b, c) === 1 ? angle : -angle;
}

/** CTKEllipse(V) and EllipseUpdated, literal. */
function appletEllipse(V) {
  const center = P((V[0].x + V[1].x) / 2, (V[1].y + V[2].y) / 2);
  return { center, inf: P(center.x + 200, center.y),
    A: (V[1].x - V[0].x) / 2, B: (V[1].y - V[2].y) / 2 };
}

/** CTKEllipse.EllipseAt(t), literal. */
function appletEllipseAt(e, t) {
  return P(e.center.x + e.A * Math.cos(t), e.center.y + e.B * Math.sin(t));
}

/** CTKEllipse.KeepOnEllipse(p), literal. */
function appletKeepOnEllipse(e, p) {
  const u = P((p.x - e.center.x) / e.A, (p.y - e.center.y) / e.B);
  const onUnitCircle = P(e.center.x + u.x, e.center.y + u.y);
  return appletEllipseAt(e, appletSignedAngle(e.center, e.inf, onUnitCircle));
}

/** CTKEllipse.MaintainRect, literal, one branch per dragged corner. */
function appletMaintainRect(V, index, p) {
  const center = appletEllipse(V).center;
  const dx = center.x - p.x, dy = center.y - p.y;
  const v = V.map(copy);
  v[index] = copy(p);
  const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
  if (index === 0) {
    set(1, center.x + dx, center.y - dy);
    set(2, center.x + dx, center.y + dy);
    set(3, center.x - dx, center.y + dy);
  } else if (index === 1) {
    set(0, center.x + dx, center.y - dy);
    set(2, center.x - dx, center.y + dy);
    set(3, center.x + dx, center.y + dy);
  } else if (index === 2) {
    set(0, center.x + dx, center.y + dy);
    set(1, center.x - dx, center.y + dy);
    set(3, center.x + dx, center.y - dy);
  } else {
    set(0, center.x - dx, center.y + dy);
    set(1, center.x + dx, center.y + dy);
    set(2, center.x + dx, center.y - dy);
  }
  return v;
}

/** PascalInEllipseCanvas.Compute, literal: sides AB,BC,CD,DE,EF,FA and P,Q,R. */
function appletCompute(state) {
  const at = (n) => state.P[n];
  const sides = C.SIDES.map(([u, v]) => [at(u), at(v)]);
  const inter = (l, m) => appletIntersect(l[0], l[1], m[0], m[1]);
  return { P: inter(sides[0], sides[3]), Q: inter(sides[5], sides[2]),
    R: inter(sides[4], sides[1]) };
}

/** An independent picture from six angles on any ellipse. */
function picture(e, angles) {
  const names = C.POINT_NAMES;
  const P6 = {};
  angles.forEach((t, i) => {
    P6[names[i]] = P(e.center.x + e.A * Math.cos(t), e.center.y + e.B * Math.sin(t));
  });
  return P6;
}

/*
 * Relative Pascal residual, computed in homogeneous coordinates so that a
 * crossing at infinity is handled exactly like any other point. A line is the
 * cross product of its two points (x,y,1); a crossing is the cross product of
 * two lines; collinearity is the determinant of the three crossings, divided
 * by the product of their lengths. Zero means the theorem holds.
 */
function residual(P6) {
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hom = (p) => [p.x, p.y, 1];
  const sides = C.SIDES.map(([u, v]) => cross(hom(P6[u]), hom(P6[v])));
  const p = cross(sides[0], sides[3]);
  const q = cross(sides[5], sides[2]);
  const r = cross(sides[4], sides[1]);
  const norm = (v) => Math.hypot(v[0], v[1], v[2]);
  const triple = r[0] * (p[1] * q[2] - p[2] * q[1]) +
    r[1] * (p[2] * q[0] - p[0] * q[2]) +
    r[2] * (p[0] * q[1] - p[1] * q[0]);
  const scale = norm(p) * norm(q) * norm(r);
  return scale ? Math.abs(triple) / scale : Infinity;
}

/** What the core sees: the applet's crossings, with its 1-pixel det cut-off. */
function coreResidual(P6) {
  const g = C.geometry({ V: BASE_V, P: P6 }, null);
  if (!finite(g.P) || !finite(g.Q) || !finite(g.R)) return Infinity;
  const scale = Math.max(1, Math.abs(g.P.x), Math.abs(g.P.y),
    Math.abs(g.Q.x), Math.abs(g.Q.y), Math.abs(g.R.x), Math.abs(g.R.y));
  return distToLine(g.R, g.P, g.Q) / scale;
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------------------------------ 1. rules and handles */

{
  const s = C.start();
  equal("the applet's board is 450 by 400", s.view, { width: 450, height: 400 });
  const e = C.ellipseFrom(s.V);
  check("the ellipse is centred at (225,200) with half-axes 150 and 133",
    near(e.center, P(225, 200)) && close(e.A, 150, 1e-12) && close(e.B, 133, 1e-12));
  check("V0..V3 are the four corners Java int division places on the board",
    near(s.V[0], P(75, 333)) && near(s.V[1], P(375, 333)) &&
    near(s.V[2], P(375, 67)) && near(s.V[3], P(75, 67)));
  check("the six dots start at the applet's six EllipseAt angles",
    C.POINT_NAMES.every((n, i) => near(s.P[n], appletEllipseAt(e, C.START_ANGLES[i]), 1e-9)));
  check("the applet's names checkbox starts unchecked", s.names === false);
  check("ten handles plus names, Check and Reset are the legal moves",
    C.legalMoves(s).length === 13 &&
    C.HANDLES.every((n, i) => C.legalMoves(s)[i].name === n) &&
    C.legalMoves(s)[10].type === "names" && C.legalMoves(s)[11].type === "check" &&
    C.legalMoves(s)[12].type === "reset");
  check("an untouched picture has no result; Check or a drag marks it done",
    C.result(s) === null && C.result(C.move(s, "check")) === "done" &&
    C.result(C.move(s, "A", P(150, 100))) === "done");
  check("unknown handles and non-finite points are refused, without changing state",
    C.move(s, "V9", P(20, 20)) === null && C.move(s, "G", P(20, 20)) === null &&
    C.move(s, "A", P(NaN, 20)) === null && C.move(s, "A", P(20, Infinity)) === null &&
    s.moves === 0 && !s.explored);
  check("PointIsGood refuses a corner drag within 10 px of the centre on both axes",
    C.move(s, "V0", P(230, 205)) === null && C.move(s, "V2", P(220, 195)) === null &&
    C.move(s, "V0", P(240, 205)) !== null);
  for (const name of C.CORNER_NAMES) {
    const i = Number(name[1]);
    const target = P(50 + i * 25, 360 - i * 15);
    const got = C.move(s, name, target);
    check(`${name} mirrors the other corners and keeps the centre fixed`,
      got && near(got.V[i], target) && near(C.ellipseFrom(got.V).center, e.center) &&
      got.V.every((v, j) => j === i || near(v, appletMaintainRect(s.V, i, target)[j])),
      `got ${JSON.stringify(got && got.V)}`);
  }
  const dragged = C.move(s, "A", P(150, 60));
  check("a dragged dot is snapped back onto the ellipse and the others stay put",
    dragged && Math.abs(((dragged.P.A.x - 225) / 150) ** 2 +
      ((dragged.P.A.y - 200) / 133) ** 2 - 1) < 1e-8 &&
    C.POINT_NAMES.slice(1).every((n) => near(dragged.P[n], s.P[n])) &&
    dragged.explored === true);
  check("Show names toggles plainly and Reset keeps that choice without erasing the record",
    C.move(s, "names").names === true && C.move(C.move(s, "names"), "names").names === false &&
    C.move(dragged, "reset").names === false && C.move(dragged, "reset").moves === dragged.moves + 1 &&
    near(C.move(dragged, "reset").P.A, s.P.A));
  check("positions are plain data that survive a JSON round trip",
    JSON.stringify(JSON.parse(JSON.stringify(C.position(s)))) === JSON.stringify(C.position(s)));
}

/* ----------------------------------------- 2. the page's mathematical claims */

{
  const e = C.ellipseFrom(C.start().V);
  const angles = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 12);
  let lattice = 0, latticeMax = 0, coreCases = 0, coreMax = 0, appletParallel = 0;
  /* Every 6-subset of the 12-angle lattice, in cyclic order: C(12,6)=924. */
  for (let a = 0; a < 7; a++) for (let b = a + 1; b < 8; b++)
    for (let c = b + 1; c < 9; c++) for (let d = c + 1; d < 10; d++)
      for (let f = d + 1; f < 11; f++) for (let g = f + 1; g < 12; g++) {
        const P6 = picture(e, [angles[a], angles[b], angles[c], angles[d], angles[f], angles[g]]);
        const r = residual(P6);
        latticeMax = Math.max(latticeMax, r);
        lattice++;
        const cr = coreResidual(P6);
        if (!Number.isFinite(cr)) { appletParallel++; continue; }
        coreMax = Math.max(coreMax, cr);
        coreCases++;
      }
  check("P, Q and R are collinear for every 6-subset of the angle lattice",
    lattice === 924 && latticeMax < 1e-9,
    `${lattice} hexagons, max relative residual ${latticeMax.toExponential(2)}`);
  check("the core agrees wherever the applet's 1-pixel parallel test reports crossings",
    coreCases + appletParallel === 924 && coreCases > 700 && coreMax < 1e-9,
    `${coreCases} finite pictures, ${appletParallel} hidden by the applet's cutoff`);

  let random = 0, randomMax = 0, skipped = 0;
  for (let k = 0; k < 4000; k++) {
    const rx = rnd(40, 300), ry = rnd(40, 300);
    const E = { center: P(rnd(150, 300), rnd(150, 250)), A: rx, B: ry };
    const t = Array.from({ length: 6 }, () => rnd(-Math.PI, Math.PI));
    if (t.some((v, i) => i && Math.abs(v - t[i - 1]) < 0.03)) { skipped++; continue; }
    const r = residual(picture(E, t));
    if (!Number.isFinite(r)) { skipped++; continue; }
    randomMax = Math.max(randomMax, r);
    random++;
  }
  check("the page's 'always collinear' claim holds on thousands of random ellipses",
    random > 3500 && randomMax < 1e-8,
    `${random} pictures, max relative residual ${randomMax.toExponential(2)}, ${skipped} skipped`);

  // A circle (a = b) is the special case the page mentions first.
  let circleMax = 0, circleN = 0;
  for (let k = 0; k < 500; k++) {
    const E = { center: P(225, 200), A: 120, B: 120 };
    const t = Array.from({ length: 6 }, () => rnd(-Math.PI, Math.PI));
    const r = residual(picture(E, t));
    if (!Number.isFinite(r)) continue;
    circleMax = Math.max(circleMax, r);
    circleN++;
  }
  check("the circle illustration of Pascal's theorem also holds", circleN > 490 && circleMax < 1e-9);

  // "Projective in nature": random projectivities of six points on a circle
  // must keep the collinearity of the three crossings of opposite sides.
  let proj = 0, projMax = 0, projSkip = 0;
  for (let k = 0; k < 600; k++) {
    const m = [rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-40, 40),
      rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-40, 40),
      rnd(-0.002, 0.002), rnd(-0.002, 0.002)];
    const map = (p) => {
      const z = m[6] * p.x + m[7] * p.y + 1;
      if (Math.abs(z) < 0.05) return null;
      return P((m[0] * p.x + m[1] * p.y + m[2]) / z,
        (m[3] * p.x + m[4] * p.y + m[5]) / z);
    };
    const t = Array.from({ length: 6 }, () => rnd(-Math.PI, Math.PI));
    const q = t.map((v) => map(P(Math.cos(v), Math.sin(v))));
    if (q.some((p) => !p)) { projSkip++; continue; }
    const sides = C.SIDES.map(([u, v]) => [q[C.POINT_NAMES.indexOf(u)], q[C.POINT_NAMES.indexOf(v)]]);
    const pp = exactIntersect(...sides[0], ...sides[3]);
    const qq = exactIntersect(...sides[5], ...sides[2]);
    const rr = exactIntersect(...sides[4], ...sides[1]);
    if (!pp || !qq || !rr) { projSkip++; continue; }
    const scale = Math.max(1, ...[pp, qq, rr].map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    projMax = Math.max(projMax, distToLine(rr, pp, qq) / scale);
    proj++;
  }
  check("Pascal's theorem survives random projective maps of a circle",
    proj > 500 && projMax < 1e-8,
    `${proj} maps, max relative residual ${projMax.toExponential(2)}, ${projSkip} skipped`);
  check("the projective test actually used non-affine maps",
    proj > 500 && projSkip < 100);

  // The page names hyperbolas and parabolas as other conics where it works.
  let hyp = 0, hypMax = 0;
  for (let k = 0; k < 600; k++) {
    const t = Array.from({ length: 6 }, () => rnd(-0.85, 0.85));
    if (t.some((v) => Math.abs(Math.abs(v) - 1) < 0.05)) continue;
    const P6 = {};
    t.forEach((v, i) => {
      P6[C.POINT_NAMES[i]] = P(2 * (1 + v * v) / (1 - v * v), 6 * v / (1 - v * v));
    });
    const r = residual(P6);
    if (!Number.isFinite(r)) continue;
    hypMax = Math.max(hypMax, r);
    hyp++;
  }
  check("the page's hyperbola claim holds for x²/4 − y²/9 = 1",
    hyp > 580 && hypMax < 1e-8, `${hyp} hexagons, max ${hypMax.toExponential(2)}`);

  let par = 0, parMax = 0;
  for (let k = 0; k < 600; k++) {
    const t = Array.from({ length: 6 }, () => rnd(-4, 4));
    const P6 = {};
    t.forEach((v, i) => { P6[C.POINT_NAMES[i]] = P(v, v * v / 4); });
    const r = residual(P6);
    if (!Number.isFinite(r)) continue;
    parMax = Math.max(parMax, r);
    par++;
  }
  check("the page's parabola claim holds for y = x²/4",
    par > 590 && parMax < 1e-8, `${par} hexagons, max ${parMax.toExponential(2)}`);

  const opening = C.claims(C.start());
  check("the opening hexagon has three finite crossings on one blue line",
    opening.crossingsFinite && opening.collinear && Boolean(opening.geometry.freshLine) &&
    near(opening.geometry.P, P(162.86796564403576, 200), 1e-6) &&
    near(opening.geometry.Q, P(221.3858881058508, 224.3406893516652), 1e-6));
}

/* ------------------------- 3. core against the applet's own operations again */

{
  const s = C.start();
  const angles = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 12);
  let pairs = 0, mismatches = 0;
  for (let a = 0; a < 7; a++) for (let b = a + 1; b < 8; b++)
    for (let c = b + 1; c < 9; c++) for (let d = c + 1; d < 10; d++)
      for (let f = d + 1; f < 11; f++) for (let g = f + 1; g < 12; g++) {
        const P6 = picture(C.ellipseFrom(s.V),
          [angles[a], angles[b], angles[c], angles[d], angles[f], angles[g]]);
        const state = C.start({ points: P6 });
        const g2 = C.geometry(state, null);
        const h = appletCompute(state);
        if (!same(g2.P, h.P) || !same(g2.Q, h.Q) || !same(g2.R, h.R)) mismatches++;
        pairs += 3;
      }
  check("GeoSDoub.Intersect is reproduced on every triple of sides of the lattice",
    pairs === 3 * 924 && mismatches === 0,
    `${pairs} line intersections, ${mismatches} mismatches`);

  let kept = 0, keepMax = 0;
  for (let k = 0; k < 4000; k++) {
    const e = { center: P(rnd(-50, 500), rnd(-50, 500)),
      A: rnd(20, 300), B: rnd(20, 300), inf: null };
    e.inf = P(e.center.x + 200, e.center.y);
    const p = P(rnd(-200, 700), rnd(-200, 700));
    const a = C.keepOnEllipse(e, p), b = appletKeepOnEllipse(e, p);
    if (!finite(a) && !finite(b)) { kept++; continue; }
    if (!near(a, b, 1e-6)) {
      check("KeepOnEllipse agrees with the bytecode", false,
        `sample ${k}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
      break;
    }
    keepMax = Math.max(keepMax, dist(a, b));
    kept++;
  }
  check("CTKEllipse.KeepOnEllipse matches a literal transcription",
    kept === 4000 && keepMax < 1e-6, `${kept} drags, max difference ${keepMax.toExponential(2)}`);

  let rects = 0;
  for (let k = 0; k < 1000; k++) {
    const V = [P(rnd(0, 150), rnd(250, 400)), P(rnd(300, 450), rnd(250, 400)),
      P(rnd(300, 450), rnd(0, 150)), P(rnd(0, 150), rnd(0, 150))];
    const p = P(rnd(20, 430), rnd(20, 380));
    if (Math.abs(p.x - C.ellipseFrom(V).center.x) <= 10 &&
        Math.abs(p.y - C.ellipseFrom(V).center.y) <= 10) continue;
    for (let i = 0; i < 4; i++) {
      if (!C.maintainRect(V, i, p).every((v, j) => near(v, appletMaintainRect(V, i, p)[j]))) {
        check("MaintainRect agrees with the bytecode", false, `corner ${i}, sample ${k}`);
        break;
      }
      rects++;
    }
  }
  check("CTKEllipse.MaintainRect matches all four bytecode branches",
    rects > 3900, `${rects} corner drags`);

  let pictures = 0, moveMatch = 0, maxCross = 0;
  for (let k = 0; k < 3000; k++) {
    const rx = rnd(40, 260), ry = rnd(40, 260);
    const E = { center: P(rnd(120, 330), rnd(110, 290)), A: rx, B: ry };
    const t = Array.from({ length: 6 }, () => rnd(-Math.PI, Math.PI));
    const P6 = picture(E, t);
    const a = C.start({ points: P6 });
    const g = C.geometry(a, null), h = appletCompute(a);
    if (!same(g.P, h.P) || !same(g.Q, h.Q) || !same(g.R, h.R)) {
      check("both transcriptions find the same three crossings", false, `sample ${k}`);
      break;
    }
    maxCross = Math.max(maxCross,
      finite(g.P) && finite(h.P) ? dist(g.P, h.P) : 0,
      finite(g.Q) && finite(h.Q) ? dist(g.Q, h.Q) : 0,
      finite(g.R) && finite(h.R) ? dist(g.R, h.R) : 0);
    pictures++;

    // A point drag, written directly from UpdateLocation + KeepOnEllipse.
    const name = C.POINT_NAMES[k % 6];
    const target = P(rnd(0, 450), rnd(0, 400));
    const got = C.move(a, name, target);
    const want = { ...a, P: { ...a.P } };
    want.P[name] = appletKeepOnEllipse(appletEllipse(a.V), target);
    if (!same(got.P[name], want.P[name], 1e-7)) {
      check("point drags match UpdateLocation and KeepOnEllipse", false, `sample ${k}`);
      break;
    }
    moveMatch++;
  }
  check("Compute matches the bytecode on thousands of random hexagons",
    pictures === 3000 && maxCross < 1e-6, `${pictures} pictures`);
  check("a point drag matches the applet's projection onto the ellipse",
    moveMatch === 3000, `${moveMatch} drags`);
  check("the second transcription reproduces the opening crossings",
    same(appletCompute(C.start()).P, C.geometry(C.start(), null).P) &&
    same(appletCompute(C.start()).R, C.geometry(C.start(), null).R));
}

/* --------------------------------------------- 4. edges, quirks and endings */

{
  // Two opposite-side pairs meeting at the same point: P == Q, so no fresh line.
  const collide = C.start({ points: {
    A: P(1, 2), B: P(3, 6), C: P(1, 3), D: P(2, 6), E: P(3, 9), F: P(2, 4),
  } });
  const previous = { p: P(-1, -1), q: P(9, 9) };
  const collided = C.geometry(collide, previous);
  check("P == Q keeps the previous blue line, as Compute's 0.1 guard does",
    !collided.freshLine && collided.stale && collided.pascalLine === previous &&
    near(collided.P, P(0, 0), 1e-6) && near(collided.Q, P(0, 0), 1e-6));
  const noPrevious = C.geometry(collide, null);
  check("with no earlier line the applet draws nothing for a collapsed crossing",
    noPrevious.pascalLine === null && !noPrevious.freshLine);

  const parallel = C.start({ points: {
    A: P(0, 0), B: P(100, 0), C: P(50, 50), D: P(100, 50),
    E: P(0, 50), F: P(0, 100),
  } });
  const pg = C.geometry(parallel, previous);
  check("parallel opposite sides give NaN crossings and no new line",
    pg.nan && !pg.freshLine && pg.pascalLine === previous &&
    Number.isNaN(pg.P.x) && finite(pg.Q) && finite(pg.R));
  check("claims() reports the degenerate picture instead of claiming success",
    C.claims(parallel, previous).collinear === false &&
    C.claims(parallel, previous).crossingsFinite === false);

  const centred = C.move(C.start(), "A", P(225, 200));
  check("a dot dragged to the centre lands at the ellipse's right end, not NaN",
    centred && finite(centred.P.A) && near(centred.P.A, P(375, 200), 1e-8));
  check("non-collinear dots off the conic are not reported as a proof",
    C.claims(C.start({ points: {
      A: P(10, 20), B: P(90, 30), C: P(200, 80),
      D: P(300, 120), E: P(400, 300), F: P(30, 290),
    } })).collinear === false);
  check("result() is done only after a drag or Check, never at the opening",
    C.result(C.start()) === null &&
    C.result(C.move(C.move(C.start(), "A", P(200, 100)), "names")) === "done" &&
    C.result(C.move(C.start(), "check")) === "done");
  check("a non-finite or unknown move is refused and leaves the old line alone",
    C.move(C.start(), "V2", P(NaN, 20)) === null &&
    C.move(C.start(), "names2") === null &&
    C.legalMoves(C.start()).every((m) => m.type === "handle" || m.type === "names" ||
      m.type === "check" || m.type === "reset"));
}

done("pascal-in-ellipse");
