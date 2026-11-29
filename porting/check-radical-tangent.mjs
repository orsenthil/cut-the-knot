#!/usr/bin/env node
"use strict";

/*
 * Logic test for radical-tangent/radical-tangent-core.js.
 *
 *   node porting/check-radical-tangent.mjs
 *
 * What is checked:
 *  1. the bytecode's opening picture, its five point handles, the draggable
 *     circle, the two checkboxes and the Reset button, including the 10000
 *     radius guard and the 0.5-pixel tangency test;
 *  2. every page claim that can be swept: J = PQ ∩ RS is the radical centre,
 *     IJ² = PJ·QJ = RJ·SJ, every point of the hint circle gives touching
 *     circles, the common tangent passes through J, and a point on PQ or RS
 *     makes the corresponding circle degenerate;
 *  3. a second transcription of init, PointOnCircle, GetCircle, Compute and
 *     the applet's ShowNames test, compared with the core on thousands of
 *     random cyclic quadrilaterals, both with J inside and outside C;
 *  4. the page's last sentence is false: inside/outside C does not decide
 *     external/internal tangency. Deterministic counterexamples and a sweep
 *     of all four combinations are asserted, with the true criterion checked.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("radical-tangent/radical-tangent-core.js", "RadicalTangentCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const near = (p, q, tol = 1e-7) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const samePoint = (a, b) => near(a, b, 1e-6);
const rel = (a, b) => Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------ the applet's own methods, transcribed twice */

const R = 70, O = { x: 200, y: 140 };
// The applet is a 600 by 460 <applet> with a 46-pixel control strip, so its
// canvas radius is 103.5. Its "20 pixels right of centre" becomes this on the
// 70-unit board.
const APPLET_OFFSET = (20 * R) / (((460 - 46) / 4));
const SCALED_EPS = (0.5 * R) / (((460 - 46) / 4));
const ANG = { P: (7 * Math.PI) / 8, Q: Math.PI / 8, R: -Math.PI / 8, S: -Math.PI / 2 };

/** CTKMoveableDoub.RestrictToCircle / UpdateLocation's glider branch. */
function restrict(p, c, r) {
  const d = dist(p, c);
  if (!Number.isFinite(d) || d === 0) return { x: NaN, y: NaN };
  return { x: c.x + ((p.x - c.x) * r) / d, y: c.y + ((p.y - c.y) * r) / d };
}

/** PointOnCircle(circle, angle), then SetPoint()'s RestrictToCircle. */
function appletInit() {
  const points = {};
  for (const n of ["P", "Q", "R", "S"]) {
    points[n] = restrict({ x: O.x + R * Math.cos(ANG[n]), y: O.y + R * Math.sin(ANG[n]) }, O, R);
  }
  points.T = { x: O.x + APPLET_OFFSET, y: O.y };
  return { ...points, center: O, showNames: false, showHint: false, moves: 0 };
}

/** GeoSDoub.Intersect(a,b,c,d) with its |det| < 1 parallel test. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindCircumcenter followed by GetCircle's average radius. */
function appletCircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const u = { x: m1.x + b.y - a.y, y: m1.y + a.x - b.x };
  const v = { x: m2.x + c.y - b.y, y: m2.y + b.x - c.x };
  const center = appletIntersect(m1, u, m2, v);
  const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
  return { center, radius, valid: Number.isFinite(center.x) && Number.isFinite(radius) && radius < 10000 };
}

/** RadicalTangentCanvas.Compute(): J, the lines and the hint circle. */
function appletCompute(s, pqOld, rsOld) {
  const pqTry = appletCircle(s.P, s.Q, s.T);
  const rsTry = appletCircle(s.R, s.S, s.T);
  const pq = pqTry.valid ? pqTry : pqOld;
  const rs = rsTry.valid ? rsTry : rsOld;
  // Compute calls GeoSDoub.Intersect(P,Q,R,S) — the crossing of lines PQ and
  // RS, which is the radical centre. The lines PQJ and RSJ are PQ and RS;
  // TJ joins T to J. If J is not finite Compute returns before drawing.
  const j = appletIntersect(s.P, s.Q, s.R, s.S);
  if (!Number.isFinite(j.x) || !Number.isFinite(j.y)) return { j: null, pq, rs, locus: null, name: "T" };
  const radius = Math.sqrt(dist(j, s.P) * dist(j, s.Q));
  const d = pq && rs ? dist(pq.center, rs.center) : NaN;
  const sum = pq && rs ? pq.radius + rs.radius : NaN;
  const dif = pq && rs ? Math.abs(pq.radius - rs.radius) : NaN;
  return {
    j, pq, rs, locus: { center: j, radius },
    tj: [s.T, j],
    // ShowNames() checks the two circles with a 0.5-applet-pixel tolerance,
    // scaled with the board.
    name: Math.abs(d - sum) < SCALED_EPS || Math.abs(d - dif) < SCALED_EPS ? "I" : "T",
  };
}

/** Applet drag: point gliders, whole-circle translation, and the checkboxes. */
function appletMove(s, m, pqOld, rsOld) {
  if (!m) return null;
  if (m.type === "point") {
    if (!C.HANDLES.includes(m.name) || !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
    const next = { ...s };
    if (m.name === "T") {
      const glider = s.showHint ? appletCompute(s, pqOld, rsOld).locus : null;
      next.T = glider ? restrict(m.point, glider.center, glider.radius)
        : { x: m.point.x, y: m.point.y };
    } else next[m.name] = restrict(m.point, s.center, R);
    if (!next[m.name] || !Number.isFinite(next[m.name].x)) return null;
    return { ...next, moves: s.moves + 1, explored: true };
  }
  if (m.type === "circle") {
    if (!Number.isFinite(m.center.x) || !Number.isFinite(m.center.y)) return null;
    const dx = m.center.x - s.center.x, dy = m.center.y - s.center.y;
    const shift = (p) => ({ x: p.x + dx, y: p.y + dy });
    const next = {
      ...s, center: shift(s.center),
      P: shift(s.P), Q: shift(s.Q), R: shift(s.R), S: shift(s.S), T: shift(s.T),
    };
    for (const n of ["P", "Q", "R", "S"]) next[n] = restrict(next[n], next.center, R);
    if (s.showHint) {
      const glider = appletCompute(s, pqOld, rsOld).locus;
      if (glider) next.T = restrict(next.T, { x: glider.center.x + dx, y: glider.center.y + dy }, glider.radius);
    }
    return { ...next, moves: s.moves + 1, explored: true };
  }
  if (m.type === "toggle") {
    if (m.key === "names") return { ...s, showNames: !s.showNames, moves: s.moves + 1, explored: true };
    if (m.key === "hint") return { ...s, showHint: !s.showHint, moves: s.moves + 1, explored: true };
    return null;
  }
  if (m.type === "reset") {
    const fresh = appletInit();
    return { ...fresh, showNames: s.showNames, showHint: s.showHint, moves: s.moves + 1, explored: true };
  }
  return null;
}

const next = rng(19950404);
const rnd = (a, b) => a + next() * (b - a);

/* --------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  const a = appletInit();
  check("the opening circle is min(400,280)/4 at the canvas centre",
    C.WIDTH === 400 && C.HEIGHT === 280 && C.BASE_RADIUS === 70 &&
    samePoint(s.center, O) && Math.abs(dist(s.P, s.center) - 70) < 1e-12);
  check("P, Q, R, S sit at 7π/8, π/8, −π/8 and −π/2",
    ["P", "Q", "R", "S"].every((n) => samePoint(s[n], a[n])) &&
    Math.abs(s.P.x - 135.32843272420993) < 1e-9 &&
    Math.abs(s.S.y - 70) < 1e-9);
  const startGeometry = C.geometry(s);
  check("T starts at the applet's scaled 20-pixel offset, clearly off the hint circle",
    samePoint(s.T, { x: 200 + APPLET_OFFSET, y: 140 }) &&
    samePoint(s.T, a.T) && !startGeometry.touch && startGeometry.name === "T" &&
    Math.abs(Math.sqrt(startGeometry.JT2) - startGeometry.radius) > 1);
  check("both applet checkboxes are off and a fresh picture is not over",
    s.showNames === false && s.showHint === false && C.result(s) === null && s.moves === 0);
  equal("five point handles, a circle, two checkboxes and reset are offered",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.key ? ":" + m.key : "")),
    ["point:P", "point:Q", "point:R", "point:S", "point:T",
      "circle", "toggle:names", "toggle:hint", "reset"]);
  check("unknown handles, toggles and moves are refused",
    C.move(s, { type: "point", name: "X", point: s.P }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 4 } }) === null &&
    C.move(s, { type: "circle", center: { x: Infinity, y: 0 } }) === null &&
    C.move(s, { type: "toggle", key: "other" }) === null &&
    C.move(s, { type: "nonsense" }) === null);
  const moved = C.move(s, { type: "point", name: "P", point: { x: 100, y: 100 } });
  check("dragging P slides it along the base circle and marks the picture done",
    moved && Math.abs(dist(moved.P, moved.center) - 70) < 1e-9 &&
    samePoint(moved.Q, s.Q) && C.result(moved) === "done" && C.result(s) === null);
  check("the original point is not mutated by a drag", samePoint(s.P, a.P) && s.moves === 0);
  check("with hint off, T follows the pointer freely",
    samePoint(C.move(s, { type: "point", name: "T", point: { x: 311, y: 93 } }).T, { x: 311, y: 93 }));
  const on = C.move(s, { type: "toggle", key: "hint" });
  const snapped = C.move(on, { type: "point", name: "T", point: { x: 250, y: 40 } });
  const g = C.geometry(on);
  check("with hint on, a T drag snaps radially onto the locus circle",
    on.showHint && g.locus && snapped &&
    Math.abs(dist(snapped.T, g.locus.center) - g.locus.radius) < 1e-8);
  const off = C.move(snapped, { type: "toggle", key: "hint" });
  const free = C.move(off, { type: "point", name: "T", point: { x: 275, y: 80 } });
  check("switching hint off leaves T where it was but frees future drags",
    !off.showHint && samePoint(off.T, snapped.T) && samePoint(free.T, { x: 275, y: 80 }));
  const shifted = C.move(s, { type: "circle", center: { x: 240, y: 160 } });
  check("dragging the circle translates every point and keeps its radius",
    shifted && samePoint(shifted.center, { x: 240, y: 160 }) &&
    ["P", "Q", "R", "S", "T"].every((n) => samePoint(shifted[n], {
      x: s[n].x + 40, y: s[n].y + 20,
    })) && Math.abs(dist(shifted.P, shifted.center) - dist(s.P, s.center)) < 1e-12);
  const reset = C.move(C.move(s, { type: "toggle", key: "names" }), { type: "reset" });
  check("Reset restores the opening picture and keeps the chosen options",
    reset && reset.showNames === true && reset.showHint === false &&
    ["P", "Q", "R", "S", "T", "center"].every((n) => samePoint(reset[n], s[n])));
}

/* ------------------------- 2. the page's claims over a full angle sweep */

{
  // A convex cyclic quadrilateral: four ordered angles, assigned in the
  // page's order S, R, Q, P. Then PQ and RS are opposite sides and J is
  // outside the base circle, as Problem 4 requires.
  const GRID = 16;
  let sweep = 0, powerMax = 0, locusMax = 0, tangentMax = 0, tangentCount = 0, degenerate = 0;
  let outsideExternal = 0, outsideInternal = 0, insideExternal = 0, insideInternal = 0;
  let criterionChecked = 0, criterionWrong = 0;
  for (let i = 0; i < GRID; i++) for (let j = i + 1; j < GRID; j++)
    for (let k = j + 1; k < GRID; k++) for (let l = k + 1; l < GRID; l++) {
      const angles = [i, j, k, l].map((n) => ((n + 0.5) * 2 * Math.PI) / GRID);
      const at = (a) => ({ x: O.x + R * Math.cos(a), y: O.y + R * Math.sin(a) });
      const s = C.start({ S: at(angles[0]), R: at(angles[1]), Q: at(angles[2]), P: at(angles[3]) });
      const g = C.geometry(s);
      if (!g.jOK) continue;
      sweep++;
      powerMax = Math.max(powerMax, rel(dist(g.j, s.P) * dist(g.j, s.Q), dist(g.j, s.R) * dist(g.j, s.S)));
      if (dist(g.j, s.center) <= R) throw new Error("a convex PQRS gave J inside C");
      for (let m = 0; m < 12; m++) {
        const a = (m * 2 * Math.PI) / 12;
        const t = { x: g.j.x + g.radius * Math.cos(a), y: g.j.y + g.radius * Math.sin(a) };
        const q = C.move(s, { type: "point", name: "T", point: t });
        // On the two lines PQ and RS the circumcircle degenerates into a
        // straight line; the page says so, and those spots are not tangencies.
        if (!C.circleThrough(q.P, q.Q, q.T).valid || !C.circleThrough(q.R, q.S, q.T).valid) {
          degenerate++;
          continue;
        }
        const h = C.geometry(q);
        if (!h.touch) continue;
        tangentCount++;
        locusMax = Math.max(locusMax, rel(h.JT2, h.power), rel(h.JT2, h.JRJS));
        // The two new circles are orthogonal to the hint circle, so their
        // radius at T is parallel to JT: the tangent passes through J.
        const radial = sub(q.T, h.pq.center);
        const toJ = sub(h.j, q.T);
        // The tangent is perpendicular to the radius, so JT must be
        // perpendicular to the radius too: their dot product is zero.
        tangentMax = Math.max(tangentMax, Math.abs(toJ.x * radial.x + toJ.y * radial.y) /
          Math.max(1, dist(h.j, q.T) * dist(h.pq.center, q.T)));
        if (h.tInside) {
          if (h.kind === "external") insideExternal++; else insideInternal++;
        } else if (h.kind === "external") outsideExternal++;
        else outsideInternal++;
        // Independent check of the corrected external/internal rule.
        const sp = Math.sign(cross(sub(q.T, h.j), sub(s.P, h.j)));
        const sr = Math.sign(cross(sub(q.T, h.j), sub(s.R, h.j)));
        if (sp && sr) {
          criterionChecked++;
          if ((sp !== sr ? "external" : "internal") !== h.kind) criterionWrong++;
        }
      }
    }
  check("J = PQ ∩ RS is the radical centre over every 16-grid quadrilateral",
    sweep >= 1600 && powerMax < 1e-9, `${sweep} pictures, max power error ${powerMax}`);
  check("every sampled non-degenerate point of the hint circle gives touching circles",
    tangentCount + degenerate === sweep * 12, `${tangentCount} tangent, ${degenerate} degenerate`);
  check("IJ² = PJ·QJ = RJ·SJ all around the hint circle",
    locusMax < 1e-9, `max relative error ${locusMax}`);
  check("the common tangent at I passes through J",
    tangentMax < 1e-8, `max cross-product residual ${tangentMax}`);
  check("both touch types occur both inside and outside C (page's last claim is false)",
    insideExternal > 0 && insideInternal > 0 && outsideExternal > 0 && outsideInternal > 0,
    `inside ext/int ${insideExternal}/${insideInternal}, outside ext/int ${outsideExternal}/${outsideInternal}`);
  check("the side-of-JT rule reproduces every tangency type in the sweep",
    criterionChecked > 11000 && criterionWrong === 0,
    `${criterionChecked} positions, ${criterionWrong} wrong`);

  // Deterministic counterexamples on the applet's own opening configuration.
  const s0 = C.start();
  const g0 = C.geometry(s0);
  const at = (deg) => ({ x: g0.j.x + g0.radius * Math.cos((deg * Math.PI) / 180),
    y: g0.j.y + g0.radius * Math.sin((deg * Math.PI) / 180) });
  const inside = C.geometry(C.move(s0, { type: "point", name: "T", point: at(170) }));
  const outside = C.geometry(C.move(s0, { type: "point", name: "T", point: at(10) }));
  check("counterexample: I inside C at 170° but the circles touch internally",
    inside.tInside && inside.touch && inside.kind === "internal");
  check("counterexample: I outside C at 10° but the circles touch externally",
    !outside.tInside && outside.touch && outside.kind === "external");
  check("the true rule is the side of line JT that P and R occupy",
    inside.kind === "internal" && outside.kind === "external" &&
    C.cross(C.sub(at(170), g0.j), C.sub(s0.P, g0.j)) *
      C.cross(C.sub(at(170), g0.j), C.sub(s0.R, g0.j)) > 0 &&
    C.cross(C.sub(at(10), g0.j), C.sub(s0.P, g0.j)) *
      C.cross(C.sub(at(10), g0.j), C.sub(s0.R, g0.j)) < 0);

  // The page's degeneracy claim: a point on PQ makes IPQ a line.
  const onPQ = C.move(s0, { type: "point", name: "T",
    point: { x: (s0.P.x + s0.Q.x) / 2, y: (s0.P.y + s0.Q.y) / 2 } });
  const onRS = C.move(s0, { type: "point", name: "T",
    point: { x: (s0.R.x + s0.S.x) / 2, y: (s0.R.y + s0.S.y) / 2 } });
  check("T on PQ gives a circumcircle with NaN centre (an infinite radius)",
    !C.circleThrough(onPQ.P, onPQ.Q, onPQ.T).valid &&
    Number.isNaN(C.circumcenter(onPQ.P, onPQ.Q, onPQ.T).x));
  check("T on RS gives the same degeneration for the other circle",
    !C.circleThrough(onRS.R, onRS.S, onRS.T).valid);
  check("Compute keeps the last good circle when the new one is unusable",
    C.geometry(onPQ).pq !== null && samePoint(C.geometry(onPQ).pq.center, g0.pq.center));

  // The 10000-radius guard: a near-collinear triple would make a huge circle.
  const mid = { x: (s0.P.x + s0.Q.x) / 2, y: (s0.P.y + s0.Q.y) / 2 };
  const tiny = C.move(s0, { type: "point", name: "T", point: { x: mid.x, y: mid.y + 0.1 } });
  const guarded = { ...tiny, pqCache: g0.pq };
  const huge = C.circleThrough(guarded.P, guarded.Q, guarded.T).radius;
  check("a circumradius above 10000 is rejected and the good circle is kept",
    huge > C.MAX_RADIUS && samePoint(C.geometry(guarded).pq.center, g0.pq.center),
    `radius ${huge}`);

  // A parallel pair breaks the problem's hypothesis; Compute returns early.
  const y1 = 20, y2 = 40;
  const x1 = Math.sqrt(70 * 70 - y1 * y1), x2 = Math.sqrt(70 * 70 - y2 * y2);
  const parallel = C.start({
    P: { x: O.x + x1, y: O.y + y1 }, Q: { x: O.x - x1, y: O.y + y1 },
    R: { x: O.x + x2, y: O.y + y2 }, S: { x: O.x - x2, y: O.y + y2 },
  });
  const pg = C.geometry(parallel);
  check("parallel PQ and RS make J non-finite and no hint circle is built",
    !pg.jOK && pg.locus === null && pg.j === null &&
    Number.isNaN(C.intersect(parallel.P, parallel.Q, parallel.R, parallel.S).x));
}

/* ------------------- 3. the core against the applet's own bytecode, in bulk */

{
  let moves = 0, geometries = 0, names = 0;
  for (let k = 0; k < 7000; k++) {
    // Half in the page's convex order, half arbitrary (J can be inside C).
    const ang = [rnd(-Math.PI, Math.PI), rnd(-Math.PI, Math.PI),
      rnd(-Math.PI, Math.PI), rnd(-Math.PI, Math.PI)];
    if (k % 2 === 0) ang.sort((a, b) => a - b);
    const center = { x: rnd(80, 320), y: rnd(80, 200) };
    const at = (a) => ({ x: center.x + R * Math.cos(a), y: center.y + R * Math.sin(a) });
    const s = C.start({
      center, S: at(ang[0]), R: at(ang[1]), Q: at(ang[2]), P: at(ang[3]),
      T: { x: rnd(0, 400), y: rnd(0, 280) },
      showNames: k % 3 === 0, showHint: k % 5 === 0,
    });
    const a = {
      ...s, center: { ...center },
      P: at(ang[3]), Q: at(ang[2]), R: at(ang[1]), S: at(ang[0]),
      T: { x: s.T.x, y: s.T.y },
    };
    const pqOld = a.pqCache, rsOld = a.rsCache;
    const g = C.geometry(s), h = appletCompute(a, pqOld, rsOld);
    const jMismatch = !!g.j !== !!h.j || (g.j && !samePoint(g.j, h.j));
    if (jMismatch || (!!g.locus !== !!h.locus) ||
      (g.locus && Math.abs(g.locus.radius - h.locus.radius) > 1e-6) ||
      (g.pq && h.pq && !samePoint(g.pq.center, h.pq.center, 1e-6)) ||
      (g.rs && h.rs && !samePoint(g.rs.center, h.rs.center, 1e-6)) ||
      g.name !== h.name) {
      check("Compute matches the second transcription", false, `sample ${k}`);
      break;
    }
    geometries++;
    if (g.name === "I") names++;

    // One drag of each kind, compared with the gliders and the checkboxes.
    const m = k % 4 === 0
      ? { type: "point", name: C.HANDLES[k % 5], point: { x: rnd(10, 390), y: rnd(10, 270) } }
      : k % 4 === 1
        ? { type: "circle", center: { x: rnd(80, 320), y: rnd(80, 200) } }
        : k % 4 === 2
          ? { type: "toggle", key: k % 2 ? "names" : "hint" }
          : { type: "reset" };
    const got = C.move(s, m);
    const want = appletMove(a, m, pqOld, rsOld);
    if (!got || !want || !["center", ...C.HANDLES].every((n) => samePoint(got[n], want[n], 1e-6)) ||
      got.showNames !== want.showNames || got.showHint !== want.showHint) {
      check("a move matches the applet's drag/checkbox transcription", false,
        `sample ${k}, ${JSON.stringify(m)}`);
      break;
    }
    moves++;
  }
  check("Compute agrees with the second transcription on 7000 random pictures",
    geometries === 7000, `${geometries} pictures, ${names} labelled I`);
  check("drags, box toggles and reset agree on all 7000 positions", moves === 7000, `${moves} moves`);
}

done("radical-tangent");
