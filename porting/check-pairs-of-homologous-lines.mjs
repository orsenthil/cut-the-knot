#!/usr/bin/env node
"use strict";

/*
 * Logic test for pairs-of-homologous-lines/pairs-of-homologous-lines-core.js.
 *
 *   node porting/check-pairs-of-homologous-lines.mjs
 *
 * The page claims that the two homologous-line triangles are directly
 * similar, that their spiral-similarity centre lies on the circle of
 * similitude, and that both triangles are perspective to the three centres
 * of similitude from points on that circle. There is no board to enumerate,
 * so all three claims are checked on a dense grid of dial angles and
 * coefficients plus 240 seeded random configurations. Section 3 is an
 * independent, literal second transcription of the applet's Compute() and
 * of GeoSDoub's circle and line intersections; it is compared with the core
 * point by point on every configuration.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pairs-of-homologous-lines/pairs-of-homologous-lines-core.js", "PairsOfHomologousLinesCore");
const PI = Math.PI;

/* ---------------------------------------------------------------- helpers */

const D = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const maxErr = (p, q) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const collinear = (a, b, p) => Math.abs(cross(a, b, p)) <= 1e-5 * Math.max(1, D(a, b));

/** A spiral similarity about `o`, through angle degrees and scale k. */
function spiral(o, angle, k, p) {
  const a = angle * PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const dx = p.x - o.x, dy = p.y - o.y;
  return { x: o.x + k * (cs * dx - sn * dy), y: o.y + k * (sn * dx + cs * dy) };
}

/** The angle and ratio of the direct similarity taking u->u', v->v'. */
function similarityFrom(u, v, u2, v2) {
  const a = { x: v.x - u.x, y: v.y - u.y };
  const b = { x: v2.x - u2.x, y: v2.y - u2.y };
  return {
    angle: Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * 180 / PI,
    scale: Math.hypot(b.x, b.y) / Math.hypot(a.x, a.y),
  };
}

const base = C.start();

/** Dense grid + seeded perturbations; every state is plain data. */
function configurations() {
  const states = [];
  const angles = [-150, -90, -30, 0, 30, 60, 120, 170];
  const scales = [0.5, 0.8, 1, 1.2, 1.8];
  for (const a0 of angles) {
    for (const a1 of angles) {
      for (const k of scales) {
        states.push({
          A: base.A.map((p) => ({ ...p })),
          centres: base.centres.map((p) => ({ ...p })),
          dials: [{ angle: a0, scale: k }, { angle: a1, scale: 2 - k }],
        });
      }
    }
  }
  const rnd = rng(20261128);
  for (let n = 0; n < 240; n++) {
    const spin = rnd() * 2 * PI;
    const radius = 40 + rnd() * 80;
    const A = [0, 1, 2].map((i) => {
      const a = spin + i * 2 * PI / 3 + (rnd() - 0.5) * 0.5;
      return { x: 260 + radius * Math.cos(a), y: 210 + radius * Math.sin(a) };
    });
    states.push({
      A,
      centres: [
        { x: 70 + rnd() * 150, y: 200 + rnd() * 160 },
        { x: 330 + rnd() * 150, y: 40 + rnd() * 160 },
      ],
      dials: [
        { angle: -180 + rnd() * 360, scale: 0.5 + rnd() * 1.5 },
        { angle: -180 + rnd() * 360, scale: 0.5 + rnd() * 1.5 },
      ],
    });
  }
  return states;
}

/* -------------------------------- 1. the rules and the moves (no game here) */

{
  const s = C.start();
  check("a new figure has three vertices, two centres and two dials",
    s.A.length === 3 && s.centres.length === 2 && s.dials.length === 2);
  check("dials start at the applet's 30 degrees and coefficient 1",
    s.dials[0].angle === 30 && s.dials[1].angle === 30 && s.dials[0].scale === 1 && s.dials[1].scale === 1);
  check("the default figure is constructible", C.geometry(s).valid);
  const moved = C.movePoint(s, "A1", { x: 10, y: 20 });
  check("dragging a vertex changes only that vertex, not the given state",
    moved.A[1].x === 10 && s.A[1].x === 350 &&
    moved.A[0].x === s.A[0].x && moved.centres[0].x === s.centres[0].x);
  check("dragging the centroid translates the whole triangle",
    (() => {
      const c = C.centroid(s.A), q = C.movePoint(s, "centroid", { x: c.x + 10, y: c.y - 5 });
      return q.A.every((p, i) => Math.abs(p.x - s.A[i].x - 10) < 1e-9 && Math.abs(p.y - s.A[i].y + 5) < 1e-9);
    })());
  check("dragging either centre is allowed",
    C.movePoint(s, "S1", { x: 1, y: 2 }).centres[1].x === 1 &&
    C.movePoint(s, "S0", { x: 3, y: 4 }).centres[0].y === 4);
  check("an unknown handle leaves the position alone", C.movePoint(s, "X", { x: 0, y: 0 }) === s);
  const turned = C.setDial(s, 0, 190, 99);
  check("dial angle wraps at +/-180 and coefficient stays inside its range",
    turned.dials[0].angle === -170 && turned.dials[0].scale === C.SCALE_MAX &&
    C.setDial(s, 1, -200, -3).dials[1].angle === 160 &&
    C.setDial(s, 1, -200, -3).dials[1].scale === C.SCALE_MIN);
  check("setDial does not mutate the given state", s.dials[0].angle === 30 && s.dials[0].scale === 1);
  check("the dial control point sits at radius k*r on the dial ray",
    Math.abs(D(C.controlPoint(s, 1), s.centres[1]) - s.dials[1].scale * C.DIAL_RADIUS) < 1e-9);
  check("dragging a dial control recovers its angle and coefficient",
    (() => {
      const p = C.controlPoint(s, 1);
      const t = C.setDialFromControl(s, 1, p);
      return Math.abs(t.dials[1].angle - 30) < 1e-9 && Math.abs(t.dials[1].scale - 1) < 1e-9;
    })());
  check("the status sentence reports the current dial numbers",
    /turn 30/.test(C.describe(s, C.geometry(s))) && /scale 1\./.test(C.describe(s, C.geometry(s))));
}

/* ------------------------------------------- 2. the page's claims, densely */

{
  const states = configurations();
  let valid = 0, well = 0, quirks = 0, unexplained = 0;
  let simError = 0, centreOnCircle = 0, sightOnCircle = 0;
  let perspectiveError = 0, spiralError = 0, pairingError = 0, centreSpread = 0;
  let distinct = true, positiveRadius = true;
  for (const s of states) {
    const g = C.geometry(s);
    if (!g.valid) continue;
    valid++;
    // The two centres of similitude generate the second and third triangles.
    for (let i = 0; i < 2; i++) {
      for (let v = 0; v < 3; v++) {
        const target = spiral(s.centres[i], s.dials[i].angle, s.dials[i].scale, g.shapes[i][v]);
        simError = Math.max(simError, maxErr(target, g.shapes[i + 1][v]));
      }
    }
    // Shapes 0 and 2 share a direct similarity centred at the computed point.
    const f = similarityFrom(g.shapes[0][0], g.shapes[0][1], g.shapes[2][0], g.shapes[2][1]);
    for (let i = 0; i < 3; i++) spiralError = Math.max(spiralError,
      maxErr(spiral(g.spiral[0], f.angle, f.scale, g.shapes[0][i]), g.shapes[2][i]));
    centreSpread = Math.max(centreSpread, maxErr(g.spiral[0], g.spiral[1]));

    // GetSpiSim's Other() uses a tolerance of 1, not 0: when the true centre
    // lies within one unit of X the applet picks X itself. Those few cases
    // are kept as a quirk, not counted as a failure of the theorem.
    const estimates = [], explained = [];
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      const x = C.intersect(g.D[0][i], g.D[0][j], g.D[1][i], g.D[1][j]);
      const candidate = C.getSpiSim(g.D[0][i], g.D[1][i], g.D[0][j], g.D[1][j], x);
      estimates.push(candidate);
      const pts = C.circleCrossings(
        C.getCircle(g.D[0][i], g.D[1][i], x), C.getCircle(g.D[0][j], g.D[1][j], x));
      explained.push(!!pts && pts.some((p) => D(p, x) < 1 && maxErr(p, candidate) > 1e-3));
    }
    const spread3 = Math.max(
      maxErr(estimates[0], estimates[1]), maxErr(estimates[1], estimates[2]));
    if (spread3 > 1e-3) {
      quirks++;
      if (!explained.some(Boolean)) unexplained++;
      continue;
    }
    well++;
    // The two triangles D0, D1 are directly similar, centred at Main.
    const t = similarityFrom(g.D[0][0], g.D[0][1], g.D[1][0], g.D[1][1]);
    for (let i = 0; i < 3; i++) pairingError = Math.max(pairingError,
      maxErr(spiral(g.Main, t.angle, t.scale, g.D[0][i]), g.D[1][i]));
    centreOnCircle = Math.max(centreOnCircle,
      Math.abs(D(g.Main, g.circle.c) - g.circle.r) / g.circle.r);
    sightOnCircle = Math.max(sightOnCircle,
      Math.abs(D(g.V, g.circle.c) - g.circle.r) / g.circle.r,
      Math.abs(D(g.W, g.circle.c) - g.circle.r) / g.circle.r);
    for (let i = 0; i < 3; i++) {
      if (!collinear(g.O[i], g.D[0][i], g.V)) perspectiveError++;
      if (!collinear(g.O[i], g.D[1][i], g.W)) perspectiveError++;
    }
    positiveRadius = positiveRadius && g.circle.r > 0 && Number.isFinite(g.circle.r);
    distinct = distinct && D(g.V, g.W) > 1;
  }
  check("at least 150 of the sampled configurations are constructible", valid >= 150, `${valid} of ${states.length}`);
  check("at least 250 are well-conditioned enough to test the theorem", well >= 250, `${well} well-conditioned`);
  check("every large deviation in the sample is explained by the 1-unit quirk", unexplained === 0,
    `${quirks} quirks, ${unexplained} unexplained`);
  check("each dial's turn and scale really produce the next figure", simError < 1e-8, `max ${simError}`);
  check("the second circle crossing is the centre of the A-to-C spiral similarity", spiralError < 1e-7, `max ${spiralError}`);
  check("the two computations of that centre agree (the applet's overwrite is harmless)", centreSpread < 1e-6, `max ${centreSpread}`);
  check("the two D triangles are directly similar about one point", pairingError < 1e-5, `max ${pairingError}`);
  check("the similarity centre lies on the circle of similitude", centreOnCircle < 1e-5, `max relative ${centreOnCircle}`);
  check("both perspective points lie on the circle of similitude", sightOnCircle < 1e-5, `max relative ${sightOnCircle}`);
  check("each sighting point is collinear with its O_i and D_i or D'_i", perspectiveError === 0, `${perspectiveError} misses`);
  check("the two perspective points are distinct on generic figures", distinct);
  check("the circle of similitude has a positive finite radius", positiveRadius);
}

/* ------------------------ 3. an independent transcription of the bytecode */

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), offsets 482-582. */
function jIntersect(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - b1 * a2;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindCircumcenter, offsets 123-207. */
function jCircumcenter(a, b, c) {
  const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const q = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const u = { x: p.x + (b.y - a.y), y: p.y + (a.x - b.x) };
  const v = { x: q.x + (c.y - b.y), y: q.y + (b.x - c.x) };
  return jIntersect(p, u, q, v);
}

/** Compute()'s GetCircle, offsets from the canvas class. */
function jCircle(a, b, c) {
  const o = jCircumcenter(a, b, c);
  return { c: o, r: (D(o, a) + D(o, b) + D(o, c)) / 3 };
}

/** GeoSDoub.IntersectCirclesX, offsets 945-1102. */
function jCirclesX(A, B) {
  const slope = -(A.c.y - B.c.y) / (A.c.x - B.c.x);
  const intercept = ((A.c.x * A.c.x - B.c.x * B.c.x) +
    (A.c.y * A.c.y - B.c.y * B.c.y) - (A.r * A.r - B.r * B.r)) / 2 / (A.c.x - B.c.x);
  const b = intercept - A.c.x;
  const t = slope * b - A.c.y;
  const rest = b * b + A.c.y * A.c.y - A.r * A.r;
  const disc = t * t - (1 + slope * slope) * rest;
  if (disc < 0 || !Number.isFinite(disc)) return null;
  const root = Math.sqrt(disc);
  const y1 = (-t + root) / (1 + slope * slope);
  const y2 = (-t - root) / (1 + slope * slope);
  return [{ x: slope * y1 + intercept, y: y1 }, { x: slope * y2 + intercept, y: y2 }];
}

/** GeoSDoub.IntersectCirclesY, offsets 1103-1260. */
function jCirclesY(A, B) {
  const slope = -(A.c.x - B.c.x) / (A.c.y - B.c.y);
  const intercept = ((A.c.y * A.c.y - B.c.y * B.c.y) +
    (A.c.x * A.c.x - B.c.x * B.c.x) - (A.r * A.r - B.r * B.r)) / 2 / (A.c.y - B.c.y);
  const b = intercept - A.c.y;
  const t = slope * b - A.c.x;
  const rest = b * b + A.c.x * A.c.x - A.r * A.r;
  const disc = t * t - (1 + slope * slope) * rest;
  if (disc < 0 || !Number.isFinite(disc)) return null;
  const root = Math.sqrt(disc);
  const x1 = (-t + root) / (1 + slope * slope);
  const x2 = (-t - root) / (1 + slope * slope);
  return [{ x: x1, y: slope * x1 + intercept }, { x: x2, y: slope * x2 + intercept }];
}

/** GeoSDoub.Intersect(DoubCircle,DoubCircle), offsets 900-944. */
function jCircleCross(A, B) {
  if (Math.abs(A.c.x - B.c.x) > 1) return jCirclesX(A, B);
  if (Math.abs(A.c.y - B.c.y) > 1) return jCirclesY(A, B);
  return [{ x: A.c.x, y: A.c.y }, { x: A.c.x, y: A.c.y }];
}

function jOther(pts, ref) {
  return D(pts[0], ref) < 1 ? pts[1] : pts[0];
}

/** GetSpiSim, offsets 292-417, and Compute()'s calls to it. */
function jSpiSim(p, pPrime, q, qPrime, x) {
  const A = jCircle(p, pPrime, x);
  const B = jCircle(q, qPrime, x);
  const pts = jCircleCross(A, B);
  if (!pts) return null;
  return jOther(pts, x);
}

/** GeoSDoub.Rotate(p,centre,angle,1) then SpiralSimilarity.Stretch. */
function jTransform(points, dial, centre) {
  const a = dial.angle * PI / 180;
  const cs = Math.cos(a), sn = Math.sin(a);
  return points.map((p) => {
    const dx = p.x - centre.x, dy = p.y - centre.y;
    const rx = centre.x + cs * dx - sn * dy;
    const ry = centre.y + sn * dx + cs * dy;
    return {
      x: centre.x + dial.scale * (rx - centre.x),
      y: centre.y + dial.scale * (ry - centre.y),
    };
  });
}

/** A literal Compute() from the applet's bytecode, with its second-centre quirk. */
function jCompute(state) {
  const shapes = [state.A.map((p) => ({ x: p.x, y: p.y }))];
  shapes[1] = jTransform(shapes[0], state.dials[0], state.centres[0]);
  shapes[2] = jTransform(shapes[1], state.dials[1], state.centres[1]);
  const side = shapes.map((sh) => [[sh[0], sh[1]], [sh[0], sh[2]]]);
  const dd = [[], []];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    for (let t = 0; t < 2; t++) dd[t][i] = jIntersect(side[j][t][0], side[j][t][1], side[k][t][0], side[k][t][1]);
  }
  if (!dd[0].every(ok) || !dd[1].every(ok)) return { valid: false };
  const first = jSpiSim(shapes[2][0], shapes[0][0], shapes[2][1], shapes[0][1], dd[0][1]);
  const second = jSpiSim(shapes[2][0], shapes[0][0], shapes[2][2], shapes[0][2], dd[1][1]);
  if (!ok(first) || !ok(second)) return { valid: false };
  // Bytecode 450-453 stores local 2 (the FIRST answer) in slot 1 again.
  const pair = [first, first];
  const O = [state.centres[1], { x: (pair[0].x + pair[1].x) / 2, y: (pair[0].y + pair[1].y) / 2 }, state.centres[0]];
  const estimates = [];
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    const x = jIntersect(dd[0][i], dd[0][j], dd[1][i], dd[1][j]);
    estimates.push(jSpiSim(dd[0][i], dd[1][i], dd[0][j], dd[1][j], x));
  }
  if (!estimates.every(ok)) return { valid: false };
  const Main = {
    x: (estimates[0].x + estimates[1].x + estimates[2].x) / 3,
    y: (estimates[0].y + estimates[1].y + estimates[2].y) / 3,
  };
  const little = [0, 1, 2].map((i) => jCircle(dd[0][i], dd[1][i], Main));
  const circle = jCircle(O[0], O[1], O[2]);
  const perspective = [[], []];
  for (let i = 0; i < 3; i++) {
    for (let t = 0; t < 2; t++) {
      perspective[t][i] = D(O[i], dd[t][i]) > 1 ? [O[i], dd[t][i]] : null;
    }
  }
  const mean = (a, b, c) => ({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 });
  if (![0, 1].every((t) => [0, 1, 2].every((i) => perspective[t][i]))) return { valid: false };
  const pairMeet = (t) => mean(
    jIntersect(perspective[t][0][0], perspective[t][0][1], perspective[t][1][0], perspective[t][1][1]),
    jIntersect(perspective[t][1][0], perspective[t][1][1], perspective[t][2][0], perspective[t][2][1]),
    jIntersect(perspective[t][2][0], perspective[t][2][1], perspective[t][0][0], perspective[t][0][1]),
  );
  return { valid: true, shapes, dd, O, Main, little, circle, V: pairMeet(0), W: pairMeet(1) };
}

{
  const states = configurations();
  let compared = 0;
  let pointError = 0, radiusError = 0, flagMismatch = 0;
  for (const s of states) {
    const core = C.geometry(s);
    const ref = jCompute(s);
    if (core.valid !== ref.valid) { flagMismatch++; continue; }
    if (!ref.valid) continue;
    compared++;
    const pairs = [
      ...core.shapes.flatMap((t, i) => t.map((p, j) => [p, ref.shapes[i][j]])),
      ...core.D.flatMap((t, i) => t.map((p, j) => [p, ref.dd[i][j]])),
      ...core.O.map((p, i) => [p, ref.O[i]]),
      [core.Main, ref.Main], [core.V, ref.V], [core.W, ref.W],
      [core.circle.c, ref.circle.c],
      ...core.littleCircles.map((c, i) => [c.c, ref.little[i].c]),
      [core.spiral[0], ref.O[1]],
    ];
    for (const [a, b] of pairs) pointError = Math.max(pointError, maxErr(a, b));
    radiusError = Math.max(radiusError, Math.abs(core.circle.r - ref.circle.r),
      ...core.littleCircles.map((c, i) => Math.abs(c.r - ref.little[i].r)));
  }
  check("the core and the second transcription agree on constructibility", flagMismatch === 0, `${flagMismatch} mismatches`);
  check("over 150 configurations were compared with the bytecode", compared >= 150, `${compared} compared`);
  check("every point matches the bytecode transcription", pointError < 1e-7, `max ${pointError}`);
  check("every radius matches the bytecode transcription", radiusError < 1e-7, `max ${radiusError}`);
  check("the default circle of similitude agrees with the transcription",
    Math.abs(C.geometry(C.start()).circle.r - jCompute(C.start()).circle.r) < 1e-9);
}

/* ------------------------------------------------- 4. degenerate positions */

{
  const s = C.start();
  const squeezed = C.movePoint(s, "S0", s.centres[1]);
  const g = C.geometry(squeezed);
  check("coincident dial centres do not yield a bogus construction", !g.valid || [g.Main, g.V, g.W].every(ok));
  const thin = C.movePoint(C.movePoint(s, "A1", s.A[0]), "A2", s.A[0]);
  check("a collapsed triangle does not yield a bogus construction", !C.geometry(thin).valid);

  // A configuration where the direct-similarity centre falls within one unit
  // of the side crossing: the applet's Other() then returns the crossing
  // itself, so Main is pulled off the circle. The theorem fails here only
  // because of that pixel-sized tolerance, and the maths section says so.
  const near = {
    A: [{ x: 260, y: 120 }, { x: 350, y: 180 }, { x: 240, y: 260 }],
    centres: [{ x: 130, y: 300 }, { x: 390, y: 100 }],
    dials: [{ angle: 30, scale: 1 }, { angle: 60, scale: 1 }],
  };
  const gNear = C.geometry(near);
  let nearMiss = false;
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    const x = C.intersect(gNear.D[0][i], gNear.D[0][j], gNear.D[1][i], gNear.D[1][j]);
    const pts = C.circleCrossings(
      C.getCircle(gNear.D[0][i], gNear.D[1][i], x), C.getCircle(gNear.D[0][j], gNear.D[1][j], x));
    const chosen = C.getSpiSim(gNear.D[0][i], gNear.D[1][i], gNear.D[0][j], gNear.D[1][j], x);
    if (pts && pts.some((p) => D(p, x) < 1 && maxErr(p, chosen) > 1e-3)) nearMiss = true;
  }
  check("the 1-unit tolerance quirk is reproduced, not hidden",
    gNear.valid && nearMiss && Math.abs(D(gNear.Main, gNear.circle.c) - gNear.circle.r) / gNear.circle.r > 1e-4);
  check("even in that quirk case the two sighting points stay on the circle",
    [gNear.V, gNear.W].every((p) => Math.abs(D(p, gNear.circle.c) - gNear.circle.r) / gNear.circle.r < 1e-5));
}

done("pairs-of-homologous-lines");
