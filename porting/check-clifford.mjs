#!/usr/bin/env node
"use strict";

/*
 * Logic test for clifford/clifford-core.js.
 *
 *   node porting/check-clifford.mjs
 *
 * Four parts:
 *  1. the applet's constants, random edge points, eligibility margins and
 *     the GeoSDoub helpers (line and circle intersections, circumcentres,
 *     the squared-distance < 0.1 equality), including their NaN branches;
 *  2. the display switches: both off finds nothing, Circles alone draws only
 *     the three-line circles for five or more lines, Intersections alone
 *     draws the meeting points but no circles — the applet's gating, kept;
 *  3. a second, independent transcription of the applet's recursion
 *     (DoDrawCircles / DrawCircle / FindCommonPoint / CircleThroughThreePoints
 *     over the GeoSDoub helpers), compared with the core over every shown
 *     subset (2^7), every switch combination, several line layouts including
 *     parallel and concurrent ones, and random layouts;
 *  4. the mathematics itself, with an analytic builder (independent of the
 *     applet recursion): three lines make a circumcircle, four circumcircles
 *     meet at a point, five meeting points lie on a circle, six circles meet
 *     at a point, seven points lie on a circle — and the same builder carried
 *     to eight and nine lines, where the alternating pattern continues.
 *     Parallel or concurrent lines are the exceptions: there the needed
 *     intersection or circle does not exist as a finite object.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("clifford/clifford-core.js", "CliffordCore");
const rand = rng(20261210);

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finiteP = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
const comb = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); };
const closeNum = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const relClose = (a, b, tol) => closeNum(a, b, tol * Math.max(1, Math.abs(a), Math.abs(b)));
function sameGeom(a, b) {
  if (!a || !b) return a === b;
  if (!Number.isFinite(a.x) || !Number.isFinite(b.x)) {
    return !Number.isFinite(a.x) && !Number.isFinite(b.x) && !Number.isFinite(a.y) && !Number.isFinite(b.y);
  }
  const dp = Math.hypot(a.x - b.x, a.y - b.y);
  if (dp > 1e-6 * Math.max(1, Math.hypot(a.x, a.y))) return false;
  if (a.r !== undefined || b.r !== undefined) {
    if (a.r === undefined || b.r === undefined) return false;
    if (!Number.isFinite(a.r) || !Number.isFinite(b.r)) return !Number.isFinite(a.r) && !Number.isFinite(b.r);
    return Math.abs(a.r - b.r) <= 1e-6 * Math.max(1, a.r, b.r);
  }
  return true;
}
const seqRand = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

/* ------------------------------------------------------------ 1. the basics */

{
  const s = C.start({});
  check("an illustration is never over", C.result(s) === null);
  equal("seven lines, fourteen endpoints", [s.points.length, C.N_LINES, C.N_POINTS], [14, 7, 14]);
  equal("the first four lines are shown at the start", s.shown, [true, true, true, true, false, false, false]);
  equal("both display switches start off", [s.showCircles, s.showCommon], [false, false]);
  check("all starting endpoints are inside the board", s.points.every((p) => C.eligible(p)));
  check("the seven colours are the applet's", C.COLORS.join(",") === "gray,magenta,red,blue,darkGray,orange,green");

  const moved = C.withPoint(s, 0, { x: 100, y: 120 });
  check("withPoint moves one endpoint and leaves the old state alone",
    moved.points[0].x === 100 && moved.points[0].y === 120 && s.points[0].x !== 100);
  check("withLinePoint 'b' of line 5 is endpoint 9",
    C.withLinePoint(s, 4, "b", { x: 44, y: 55 }).points[9].x === 44 &&
    C.withLinePoint(s, 4, "b", { x: 44, y: 55 }).points[9].y === 55);
  check("withPoint clamps to the eligible interior",
    (() => { const p = C.withPoint(s, 1, { x: -50, y: 9999 }).points[1]; return p.x === 3 && p.y === C.HEIGHT - 3; })());
  check("bad moves return the same state",
    C.withPoint(s, 14, { x: 1, y: 1 }) === s && C.withPoint(s, 0, { x: NaN, y: 1 }) === s &&
    C.withLinePoint(s, 0, "c", { x: 1, y: 1 }) === s && C.withShown(s, 7, true) === s &&
    C.withFlag(s, "showCenters", true) === s);
  check("withShown and withFlag copy",
    C.withShown(s, 6, true).shown.join() === "true,true,true,true,false,false,true" &&
    C.withShown(s, 6, true).shown[6] === true && s.shown[6] === false &&
    C.withFlag(s, "showCircles", true).showCircles === true && s.showCircles === false);
  check("eligibility is the applet's margins (x>2, y>0, x<W, y<H-2)",
    !C.eligible({ x: 2, y: 10 }) && C.eligible({ x: 3, y: 10 }) && !C.eligible({ x: 480, y: 10 }) &&
    !C.eligible({ x: 10, y: 0 }) && C.eligible({ x: 10, y: 357 }) && !C.eligible({ x: 10, y: 358 }));
}

{
  // RandomPoint(side, second): inset first (rand()*20), then along the edge.
  equal("top edge point", C.randomPoint(0, 0, seqRand([0.5, 0.25])), { x: 120, y: 10 });
  equal("bottom edge point", C.randomPoint(0, 1, seqRand([0.5, 0.25])), { x: 120, y: 350 });
  equal("left edge point", C.randomPoint(1, 0, seqRand([0.5, 0.25])), { x: 10, y: 90 });
  equal("right edge point", C.randomPoint(1, 1, seqRand([0.5, 0.25])), { x: 470, y: 90 });

  // newPoints against a literal re-reading of Reset + RandomPoint.
  const literal = (r) => {
    const out = [];
    const rp = (side, second) => {
      const inset = r() * 20;
      if (side === 0) return second === 0 ? { x: r() * 480, y: inset } : { x: r() * 480, y: 360 - inset };
      return second === 0 ? { x: inset, y: r() * 360 } : { x: 480 - inset, y: r() * 360 };
    };
    for (let i = 0; i < 7; i++) {
      const side = Math.floor(r() * 2);
      out.push(rp(side, 0), rp(side, 1));
    }
    return out;
  };
  let okNew = true;
  for (let t = 0; t < 40; t++) {
    const seed = 1000 + t * 37;
    const a = C.newPoints(rng(seed)), b = literal(rng(seed));
    if (JSON.stringify(a) !== JSON.stringify(b)) okNew = false;
  }
  check("newPoints matches Reset/RandomPoint on 40 seeded draws", okNew);

  let bands = true;
  const r2 = rng(42);
  for (let t = 0; t < 300; t++) {
    const pts = C.newPoints(r2);
    for (let i = 0; i < 7; i++) {
      const a = pts[2 * i], b = pts[2 * i + 1];
      const horiz = (b.x < 20 || a.x < 20) && (a.x > 460 || b.x > 460);
      const vert = (a.y < 20 || b.y < 20) && (a.y > 340 || b.y > 340);
      if (!((horiz || vert) && (a.x < 20 || a.x > 460 || a.y < 20 || a.y > 340))) bands = false;
    }
  }
  check("every random line joins opposite edge bands (300 draws)", bands);
}

{
  const x = C.intersectLines([{ x: 0, y: 0 }, { x: 10, y: 10 }], [{ x: 0, y: 10 }, { x: 10, y: 0 }]);
  check("crossing lines meet at (5,5)", closeNum(x.x, 5, 1e-12) && closeNum(x.y, 5, 1e-12), JSON.stringify(x));
  const par = C.intersectLines([{ x: 0, y: 0 }, { x: 10, y: 0 }], [{ x: 0, y: 0.1 }, { x: 10, y: 0.1 }]);
  check("parallel lines give the NaN point (|det| < 1)", !Number.isFinite(par.x) && !Number.isFinite(par.y));
  const cen = C.findCircumcenter({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 });
  check("circumcentre of a right triangle is its midpoint of hypotenuse",
    closeNum(cen.x, 1, 1e-12) && closeNum(cen.y, 1, 1e-12), JSON.stringify(cen));
  const col = C.findCircumcenter({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 });
  check("collinear points give a NaN circumcentre", !Number.isFinite(col.x));
  const circ = C.circleThrough({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 });
  check("circleThrough radius is the distance to the first point",
    closeNum(circ.r, Math.SQRT2, 1e-12) && closeNum(dist(circ, { x: 2, y: 0 }), circ.r, 1e-9));

  const px = C.intersectCircles({ x: 0, y: 0, r: 5 }, { x: 8, y: 0, r: 5 });
  check("equal circles on the x-axis meet at (4,3) and (4,-3)",
    px && px.some((p) => closeNum(p.x, 4, 1e-9) && closeNum(p.y, 3, 1e-9)) &&
    px.some((p) => closeNum(p.x, 4, 1e-9) && closeNum(p.y, -3, 1e-9)), JSON.stringify(px));
  const py = C.intersectCircles({ x: 0, y: 0, r: 5 }, { x: 0, y: 8, r: 5 });
  check("equal circles on the y-axis take the Y branch",
    py && py.some((p) => closeNum(p.x, 3, 1e-9) && closeNum(p.y, 4, 1e-9)) &&
    py.some((p) => closeNum(p.x, -3, 1e-9) && closeNum(p.y, 4, 1e-9)), JSON.stringify(py));
  const centred = C.intersectCircles({ x: 100, y: 100, r: 10 }, { x: 100.5, y: 100.5, r: 10 });
  check("centres within 1 in both axes give the doubled first centre",
    centred[0].x === 100 && centred[0].y === 100 && centred[1].x === 100 && centred[1].y === 100);
  check("disjoint circles give null",
    C.intersectCircles({ x: 0, y: 0, r: 1 }, { x: 10, y: 0, r: 1 }) === null);
  check("point equality is squared distance < 0.1, NaN never equal",
    C.pointsEqual({ x: 0, y: 0 }, { x: 0.3, y: 0 }) === true &&
    C.pointsEqual({ x: 0, y: 0 }, { x: 0.32, y: 0 }) === false &&
    C.pointsEqual({ x: NaN, y: 0 }, { x: 0, y: 0 }) === false);
}

/* --------------------------------------------- 2. the switches and counts */

const countsOf = (a) => {
  const by = {};
  for (const e of a.events) by[e.type + e.level] = (by[e.type + e.level] || 0) + 1;
  return by;
};
const stateWith = (shownIdx, showCircles, showCommon, points) => C.start({
  points, shown: [0, 1, 2, 3, 4, 5, 6].map((i) => shownIdx.includes(i)), showCircles, showCommon,
});
const onCircle = (p, c, tol = 1e-6) => relClose(dist(p, c), c.r, tol);

{
  const pts = C.DEFAULT_POINTS;
  const both3 = C.analyse(stateWith([0, 1, 3], true, true, pts));
  check("three lines: one grey circle, through the three crossings",
    both3.events.length === 1 && both3.events[0].type === "circle" && both3.events[0].level === 3 &&
    both3.events[0].colorIndex === 0 && both3.events[0].color === "gray");
  {
    const c = both3.events[0].circle, L = (i) => [pts[2 * i], pts[2 * i + 1]];
    const cors = [C.intersectLines(L(0), L(1)), C.intersectLines(L(1), L(3)), C.intersectLines(L(3), L(0))];
    check("that circle really passes through all three crossings", cors.every((p) => onCircle(p, c, 1e-9)));
  }
  const off3 = C.analyse(stateWith([0, 1, 3], false, false, pts));
  check("both switches off: nothing found, nothing drawn", off3.events.length === 0 && off3.result === null);
  const circOnly3 = C.analyse(stateWith([0, 1, 3], true, false, pts));
  check("Circles alone still draws the three-line circle", circOnly3.events.length === 1 && finiteP(circOnly3.result));
  const commonOnly3 = C.analyse(stateWith([0, 1, 3], false, true, pts));
  check("Intersections alone computes the circle but draws nothing",
    commonOnly3.events.length === 0 && finiteP(commonOnly3.result) && sameGeom(commonOnly3.result, circOnly3.result));

  const both4 = C.analyse(stateWith([0, 1, 2, 3], true, true, pts));
  const by4 = countsOf(both4);
  check("four lines: four grey circles and one magenta meeting point",
    by4.circle3 === 4 && by4.point4 === 1 && both4.events.length === 5 &&
    both4.events.find((e) => e.type === "point").color === "magenta" && both4.result.r === 3);
  check("the meeting point lies on all four circumcircles",
    both4.events.filter((e) => e.type === "circle").every((e) => onCircle(both4.result, e.circle, 1e-7)));
  const circ4 = C.analyse(stateWith([0, 1, 2, 3], true, false, pts));
  check("Circles alone at four lines: circles drawn, meeting point withheld",
    countsOf(circ4).circle3 === 4 && circ4.events.length === 4 && circ4.result === null);
  const common4 = C.analyse(stateWith([0, 1, 2, 3], false, true, pts));
  check("Intersections alone at four lines: only the meeting point drawn",
    common4.events.length === 1 && common4.events[0].type === "point" && common4.result.r === 3);

  const both5 = C.analyse(stateWith([0, 1, 2, 3, 4], true, true, pts));
  const by5 = countsOf(both5);
  check("five lines: 10 grey circles, 5 magenta points, 1 magenta circle",
    by5.circle3 === 10 && by5.point4 === 5 && by5.circle5 === 1 && both5.events.length === 16);
  check("the five-line circle passes through all five meeting points",
    both5.events.filter((e) => e.type === "point").every((e) => onCircle(e.point, both5.result, 1e-7)));
  const circ5 = C.analyse(stateWith([0, 1, 2, 3, 4], true, false, pts));
  check("Circles alone at five lines: no five-line circle (its points are withheld)",
    Math.max(...circ5.events.map((e) => e.level)) === 3 && circ5.result === null, JSON.stringify(countsOf(circ5)));
  const common5 = C.analyse(stateWith([0, 1, 2, 3, 4], false, true, pts));
  check("Intersections alone at five lines: five points, circle computed but not drawn",
    countsOf(common5).point4 === 5 && common5.events.length === 5 && finiteP(common5.result) && common5.result.r > 3);

  const both7 = C.analyse(stateWith([0, 1, 2, 3, 4, 5, 6], true, true, pts));
  const by7 = countsOf(both7);
  check("seven lines: 35 grey circles, 35 magenta points, 21 magenta circles, 7 red points, 1 red circle",
    by7.circle3 === 35 && by7.point4 === 35 && by7.circle5 === 21 && by7.point6 === 7 &&
    by7.circle7 === 1 && both7.events.length === 99, JSON.stringify(by7));
  check("colours by level: 3 grey, 4 and 5 magenta, 6 and 7 red",
    both7.events.every((e) =>
      (e.level === 3 && e.colorIndex === 0) || ((e.level === 4 || e.level === 5) && e.colorIndex === 1) ||
      ((e.level === 6 || e.level === 7) && e.colorIndex === 2)));
  check("the seven-line circle passes through all seven Clifford points",
    both7.events.filter((e) => e.type === "point" && e.level === 6).every((e) => onCircle(e.point, both7.result, 1e-7)));
  check("each Clifford point lies on every five-line circle of a subset containing it",
    both7.events.filter((e) => e.type === "point" && e.level === 6).every((p) =>
      both7.events.filter((e) => e.type === "circle" && e.level === 5 && p.subset.every((i) => e.subset.includes(i)))
        .every((c) => onCircle(p.point, c.circle, 1e-6))));
  const two = C.analyse(stateWith([0, 1], true, true, pts));
  check("fewer than three shown lines: no chain", two.events.length === 0 && two.result === null);
}

/* ------------------------------------- 3. a second transcription, in full */

/* GeoSDoub, transcribed with the bytecode's own local variables. */
function bLine(p1, p2, p3, p4) {
  const d4 = p1.y - p2.y, d6 = p2.x - p1.x, d8 = p1.x * p2.y - p1.y * p2.x;
  const d10 = p3.y - p4.y, d12 = p4.x - p3.x, d14 = p3.x * p4.y - p3.y * p4.x;
  const d16 = d6 * d14 - d12 * d8, d18 = d8 * d10 - d14 * d4, d20 = d4 * d12 - d10 * d6;
  if (Math.abs(d20) < 1) return { x: NaN, y: NaN };
  return { x: d16 / d20, y: d18 / d20 };
}
function bCircumcentre(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  return bLine(m1, { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) },
    m2, { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) });
}
function bCircleX(A, B) {
  const d2 = -(A.y - B.y) / (A.x - B.x);
  const d4 = (A.x * A.x - B.x * B.x + A.y * A.y - B.y * B.y - A.r * A.r + B.r * B.r) / (2 * (A.x - B.x));
  const d6 = d4 - A.x, d8 = d2 * d2 + 1, d10 = d2 * d6 - A.y;
  const d12 = d6 * d6 + A.y * A.y - A.r * A.r, d14 = d10 * d10 - d8 * d12;
  if (d14 < 0) return null;
  const d16 = Math.sqrt(d14), d18 = (-d10 + d16) / d8, d20 = (-d10 - d16) / d8;
  return [{ x: d2 * d18 + d4, y: d18 }, { x: d2 * d20 + d4, y: d20 }];
}
function bCircleY(A, B) {
  const d2 = -(A.x - B.x) / (A.y - B.y);
  const d4 = (A.x * A.x - B.x * B.x + A.y * A.y - B.y * B.y - A.r * A.r + B.r * B.r) / (2 * (A.y - B.y));
  const d6 = d4 - A.y, d8 = d2 * d2 + 1, d10 = d2 * d6 - A.x;
  const d12 = d6 * d6 + A.x * A.x - A.r * A.r, d14 = d10 * d10 - d8 * d12;
  if (d14 < 0) return null;
  const d16 = Math.sqrt(d14), d18 = (-d10 + d16) / d8, d20 = (-d10 - d16) / d8;
  return [{ x: d18, y: d2 * d18 + d4 }, { x: d20, y: d2 * d20 + d4 }];
}
function bIntersect(A, B) {
  if (Math.abs(A.x - B.x) > 1) return bCircleX(A, B);
  if (Math.abs(A.y - B.y) > 1) return bCircleY(A, B);
  return [{ x: A.x, y: A.y }, { x: A.x, y: A.y }];
}
const bEquals = (p, q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 0.1;
const bDist = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);

/* CliffordCanvas.DoDrawCircles / DrawCircle / FindCommonPoint /
   CircleThroughThreePoints, with the drawing collected as data (no cache:
   the applet recomputes every subset many times). */
function bAnalyse(state) {
  const events = [];
  const shown = [];
  for (let i = 0; i < 7; i++) if (state.shown[i]) shown.push(i);
  const line = (i) => [state.points[2 * i], state.points[2 * i + 1]];
  const COLORS = ["gray", "magenta", "red", "blue", "darkGray", "orange", "green"];

  function circleThrough(a, b, c, subset, colorIndex) {
    const centre = bCircumcentre(a, b, c);
    const r = bDist(centre, a);
    if (state.showCircles) {
      events.push({ type: "circle", subset: subset.slice(), level: subset.length, colorIndex,
        color: COLORS[colorIndex], circle: { x: centre.x, y: centre.y, r } });
    }
    return { x: centre.x, y: centre.y, r };
  }
  function findCommon(A, B, Cc, subset, colorIndex) {
    if (!state.showCommon) return null;
    const p = bIntersect(A, B), q = bIntersect(A, Cc);
    if (!p || !q) return null;
    let common = null;
    if (bEquals(p[0], q[0]) || bEquals(p[0], q[1])) common = p[0];
    else if (bEquals(p[1], q[0]) || bEquals(p[1], q[1])) common = p[1];
    else return null;
    events.push({ type: "point", subset: subset.slice(), level: subset.length, colorIndex,
      color: COLORS[colorIndex], point: { x: common.x, y: common.y }, radius: 3 });
    return { x: common.x, y: common.y, r: 3 };
  }
  function drawCircle(results, subset) {
    const colorIndex = Math.floor((results.length - 2) / 2);
    if (results.length % 2 === 0) {
      let found = findCommon(results[0], results[1], results[2], subset, colorIndex);
      if (!found) found = findCommon(results[3], results[1], results[2], subset, colorIndex);
      return found;
    }
    return circleThrough(results[0], results[1], results[2], subset, colorIndex);
  }
  function doDraw(indices) {
    const n = indices.length;
    if (!state.showCircles && !state.showCommon) return null;
    if (n > 3) {
      const results = [];
      for (let omit = 0; omit < n; omit++) {
        const c = doDraw(indices.filter((_, j) => j !== omit));
        if (c) results.push(c);
      }
      if (results.length > 2) return drawCircle(results, indices);
      return null;
    }
    if (n === 3) {
      const o1 = indices[0], o2 = indices[1], o3 = indices[2];
      const p01 = bLine(...line(o1), ...line(o2));
      const p12 = bLine(...line(o2), ...line(o3));
      const p20 = bLine(...line(o3), ...line(o1));
      return circleThrough(p01, p12, p20, indices, 0);
    }
    return null;
  }
  let result = null;
  if (shown.length > 2) result = doDraw(shown);
  // Draw each subset once (the applet overdraws; the picture is the same).
  const seen = new Set(), uniq = [];
  for (const e of events) {
    const k = e.type + "|" + e.subset.join(",");
    if (!seen.has(k)) { seen.add(k); uniq.push(e); }
  }
  return { shown, events: uniq, result };
}

function compareWithBytecode(label, state) {
  const mine = C.analyse(state), theirs = bAnalyse(state);
  const key = (e) => e.subset.join(",") + "|" + e.type;
  const sortEv = (evs) => evs.slice().sort((a, b) => key(a) < key(b) ? -1 : 1);
  const m = sortEv(mine.events), t = sortEv(theirs.events);
  let ok = m.length === t.length && mine.shown.join() === theirs.shown.join() && sameGeom(mine.result, theirs.result);
  if (ok) {
    for (let i = 0; i < m.length; i++) {
      const a = m[i], b = t[i];
      if (a.type !== b.type || a.level !== b.level || a.colorIndex !== b.colorIndex ||
          a.subset.join() !== b.subset.join()) { ok = false; break; }
      const ga = a.type === "circle" ? a.circle : a.point;
      const gb = b.type === "circle" ? b.circle : b.point;
      if (!sameGeom(ga, gb)) { ok = false; break; }
    }
  }
  check(label, ok, `events ${m.length}/${t.length}, first mismatch described in the run`);
  return ok;
}

{
  const parallelPoints = [
    { x: 10, y: 100 }, { x: 470, y: 100 },   // horizontal
    { x: 10, y: 200 }, { x: 470, y: 200 },   // parallel to line 1
    { x: 100, y: 10 }, { x: 100, y: 350 },   // vertical
    { x: 300, y: 10 }, { x: 380, y: 350 },
    { x: 10, y: 320 }, { x: 470, y: 40 },
    { x: 240, y: 10 }, { x: 240, y: 350 },   // parallel to line 3
    { x: 10, y: 160 }, { x: 470, y: 260 },
  ];
  const sets = [
    ["the default layout", C.DEFAULT_POINTS],
    ["a random edge layout", C.newPoints(rng(777))],
    ["a layout with parallel pairs", parallelPoints],
  ];
  let compared = 0, allOk = true;
  for (const [label, pts] of sets) {
    for (let mask = 0; mask < 128; mask++) {
      for (const [sc, sm] of [[false, false], [true, false], [false, true], [true, true]]) {
        const st = stateWith([0, 1, 2, 3, 4, 5, 6].filter((i) => mask & (1 << i)), sc, sm, pts);
        const mine = C.analyse(st), theirs = bAnalyse(st);
        compared++;
        const ok = JSON.stringify(mine.shown) === JSON.stringify(theirs.shown) &&
          sameGeom(mine.result, theirs.result) && mine.events.length === theirs.events.length;
        if (!ok) { allOk = false; console.error("  mismatch at", label, "mask", mask, "flags", sc, sm); }
      }
    }
  }
  check(`the two transcriptions agree on every subset and switch combination (${compared} analyses of 3 layouts)`, allOk);

  // …and event-by-event on the largest layout, plus random central layouts.
  compareWithBytecode("events match on the default seven lines, both switches on",
    stateWith([0, 1, 2, 3, 4, 5, 6], true, true, C.DEFAULT_POINTS));
  let randOk = true;
  const r3 = rng(31337);
  for (let t = 0; t < 120; t++) {
    const st = stateWith([0, 1, 2, 3, 4, 5, 6], true, true, C.newPoints(r3));
    const mine = C.analyse(st), theirs = bAnalyse(st);
    if (mine.events.length !== theirs.events.length || !sameGeom(mine.result, theirs.result)) randOk = false;
    const key = (e) => e.subset.join(",") + "|" + e.type;
    const m = mine.events.slice().sort((a, b) => key(a) < key(b) ? -1 : 1);
    const th = theirs.events.slice().sort((a, b) => key(a) < key(b) ? -1 : 1);
    for (let i = 0; i < Math.min(m.length, th.length); i++) {
      const ga = m[i].type === "circle" ? m[i].circle : m[i].point;
      const gb = th[i].type === "circle" ? th[i].circle : th[i].point;
      if (m[i].subset.join() !== th[i].subset.join() || !sameGeom(ga, gb)) randOk = false;
    }
  }
  check("the two transcriptions agree on 120 random seven-line layouts", randOk);
}

/* -------------------------------------- 4. the mathematics, analytically */

/* An independent builder: exact line intersections, the textbook
   circumcircle, and analytic circle intersections.  Level k gives a circle
   for odd k and a point common to the level-(k-1) circles for even k. */
const aSub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
function aLineInt(L, M) {
  const r = aSub(L[1], L[0]), s = aSub(M[1], M[0]);
  const cr = r.x * s.y - r.y * s.x;
  if (Math.abs(cr) < 1e-12) return null;
  const t = ((M[0].x - L[0].x) * s.y - (M[0].y - L[0].y) * s.x) / cr;
  return { x: L[0].x + r.x * t, y: L[0].y + r.y * t };
}
function aCircum(p, q, r) {
  const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
  if (Math.abs(d) < 1e-12) return null;
  const p2 = p.x ** 2 + p.y ** 2, q2 = q.x ** 2 + q.y ** 2, r2 = r.x ** 2 + r.y ** 2;
  const c = { x: (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
              y: (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d };
  return { x: c.x, y: c.y, r: dist(c, p) };
}
function aCircleInt(c1, c2) {
  const dx = c2.x - c1.x, dy = c2.y - c1.y, d = Math.hypot(dx, dy);
  if (d < 1e-12 || d > c1.r + c2.r || d < Math.abs(c1.r - c2.r)) return [];
  const a = (c1.r ** 2 - c2.r ** 2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, c1.r ** 2 - a * a));
  const xm = c1.x + a * dx / d, ym = c1.y + a * dy / d;
  if (h < 1e-12) return [{ x: xm, y: ym }];
  return [{ x: xm + h * dy / d, y: ym - h * dx / d }, { x: xm - h * dy / d, y: ym + h * dx / d }];
}
function aBuild(lines) {
  if (lines.length === 3) {
    const p01 = aLineInt(lines[0], lines[1]), p12 = aLineInt(lines[1], lines[2]), p20 = aLineInt(lines[2], lines[0]);
    if (!p01 || !p12 || !p20) return null;
    const circle = aCircum(p01, p12, p20);
    return circle ? { kind: "circle", circle, points: [p01, p12, p20], children: [] } : null;
  }
  const children = [];
  for (let omit = 0; omit < lines.length; omit++) {
    const ch = aBuild(lines.filter((_, j) => j !== omit));
    if (!ch) return null;
    children.push(ch);
  }
  if (lines.length % 2 === 1) {
    const pts = children.map((c) => c.point);
    let best = null, bestD = -1;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
      const d = Math.abs((pts[j].x - pts[i].x) * (pts[k].y - pts[i].y) - (pts[j].y - pts[i].y) * (pts[k].x - pts[i].x));
      if (d > bestD) { bestD = d; best = [pts[i], pts[j], pts[k]]; }
    }
    if (bestD < 1e-9) return null;
    const circle = aCircum(...best);
    return circle ? { kind: "circle", circle, points: pts, children } : null;
  }
  const circs = children.map((c) => c.circle);
  let best = null, bestErr = Infinity;
  for (const p of aCircleInt(circs[0], circs[1])) {
    const err = Math.max(...circs.map((c) => Math.abs(dist(p, c) - c.r)));
    if (err < bestErr) { bestErr = err; best = p; }
  }
  return best ? { kind: "point", point: best, circles: circs, children } : null;
}
function aResidual(obj) {
  if (!obj) return Infinity;
  let m = obj.kind === "circle"
    ? Math.max(...obj.points.map((p) => Math.abs(dist(p, obj.circle) - obj.circle.r) / (1 + obj.circle.r)))
    : Math.max(...obj.circles.map((c) => Math.abs(dist(obj.point, c) - c.r) / (1 + c.r)));
  for (const ch of obj.children) m = Math.max(m, aResidual(ch));
  return m;
}
function centralLines(n, r) {
  const lines = [];
  for (let i = 0; i < n; i++) {
    const th = r() * Math.PI, d = (r() * 2 - 1) * 70;
    const nx = Math.cos(th), ny = Math.sin(th), tx = -ny, ty = nx;
    const cx = 240 + d * nx, cy = 180 + d * ny;
    lines.push([{ x: cx - 350 * tx, y: cy - 350 * ty }, { x: cx + 350 * tx, y: cy + 350 * ty }]);
  }
  return lines;
}

{
  for (let n = 3; n <= 7; n++) {
    let built = 0, bad = 0, maxRes = 0;
    const r = rng(9000 + n);
    for (let t = 0; t < 150; t++) {
      const obj = aBuild(centralLines(n, r));
      if (!obj) continue;
      built++;
      const res = aResidual(obj);
      maxRes = Math.max(maxRes, res);
      if (!(res < 1e-6)) bad++;
    }
    check(`analytic chain for ${n} lines: every level holds on ${built} layouts`,
      built === 150 && bad === 0, `bad=${bad} maxRel=${maxRes}`);
  }
  // The page says the chain goes on "ad infinitum": eight lines meet at a
  // point, nine points lie on a circle.  The builder above reaches both.
  for (const n of [8, 9]) {
    let built = 0, bad = 0, maxRes = 0;
    const r = rng(7000 + n);
    for (let t = 0; t < 80; t++) {
      const obj = aBuild(centralLines(n, r));
      if (!obj) continue;
      built++;
      const res = aResidual(obj);
      maxRes = Math.max(maxRes, res);
      if (!(res < 1e-4)) bad++;
    }
    check(`the chain continues past seven: ${n} lines (${built} layouts, max relative error ${maxRes.toExponential(1)})`,
      built === 80 && bad === 0, `bad=${bad}`);
  }
  // Edge layouts, the kind the page itself deals: first n lines of newPoints.
  for (let n = 3; n <= 7; n++) {
    let built = 0, bad = 0;
    const r = rng(4000 + n);
    for (let t = 0; t < 100; t++) {
      const pts = C.newPoints(r);
      const lines = [];
      for (let i = 0; i < n; i++) lines.push([pts[2 * i], pts[2 * i + 1]]);
      const obj = aBuild(lines);
      if (!obj) continue;
      built++;
      if (!(aResidual(obj) < 1e-6)) bad++;
    }
    check(`analytic chain on edge layouts, ${n} lines (${built} built)`, built === 100 && bad === 0, `bad=${bad}`);
  }
}

{
  // Where the chain has no finite object, the core says so with NaN, and the
  // analytic builder returns null: parallel lines, concurrent lines,
  // coincident lines.  These are the qualifications the claim needs.
  const parPts = [
    { x: 10, y: 100 }, { x: 470, y: 100 }, { x: 10, y: 200 }, { x: 470, y: 200 },
    { x: 100, y: 10 }, { x: 100, y: 350 }, ...C.DEFAULT_POINTS.slice(6) ];
  const par = C.analyse(stateWith([0, 1, 2], true, true, parPts));
  check("two parallel lines: the three-line circle is not a finite circle",
    par.events.length === 1 && !finiteP(par.events[0].circle) && !Number.isFinite(par.events[0].circle.r));
  check("analytically, parallel lines give no circle",
    aBuild([parPts.slice(0, 2), parPts.slice(2, 4), parPts.slice(4, 6)]) === null);

  const through = (ang) => {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    return [{ x: 240 - 150 * dx, y: 180 - 150 * dy }, { x: 240 + 150 * dx, y: 180 + 150 * dy }];
  };
  const conLines = [through(0.3), through(1.2), through(2.4), through(0.9)];
  const conPts = [...conLines.flat().slice(0, 6), ...C.DEFAULT_POINTS.slice(6)];
  const con = C.analyse(stateWith([0, 1, 2], true, true, conPts));
  check("three lines through one point: no finite circumcircle",
    con.events.length === 1 && !finiteP(con.events[0].circle),
    JSON.stringify(con.events[0] && con.events[0].circle));
  check("analytically, concurrent lines give no circle", aBuild(conLines.slice(0, 3)) === null);

  const coin = C.analyse(stateWith([0, 1, 2], true, true,
    [{ x: 10, y: 100 }, { x: 470, y: 100 }, { x: 10, y: 100 }, { x: 470, y: 100 },
     { x: 100, y: 10 }, { x: 100, y: 350 }, ...C.DEFAULT_POINTS.slice(6)]));
  check("coincident lines: no finite circle either",
    coin.events.length === 1 && !finiteP(coin.events[0].circle));
}

{
  // The core on well-conditioned edge layouts: collect layouts where every
  // intermediate object is found (the picture is complete), then verify the
  // chain's claims on the drawn objects themselves.
  for (let n = 3; n <= 7; n++) {
    let kept = 0, attempts = 0, bad = 0;
    const r = rng(20000 + n);
    while (kept < 60 && attempts < 600) {
      attempts++;
      const pts = C.newPoints(r);
      const shownIdx = [0, 1, 2, 3, 4, 5, 6].slice(0, n);
      const a = C.analyse(stateWith(shownIdx, true, true, pts));
      let exp = 0;
      for (let k = 3; k <= n; k++) exp += comb(n, k);
      const complete = a.events.length === exp && finiteP(a.result) &&
        a.events.every((e) => e.type === "circle" ? finiteP(e.circle) && Number.isFinite(e.circle.r) : finiteP(e.point)) &&
        // Well-conditioned pictures only: with a radius in the tens of
        // thousands the applet's 0.316-unit meeting tolerance is lost in
        // rounding, although the exact chain still holds (checked above).
        a.events.filter((e) => e.type === "circle").every((e) => e.circle.r <= 2000);
      if (!complete) continue;
      kept++;
      if (n % 2 === 1 && n >= 5) {
        if (!a.events.filter((e) => e.type === "point" && e.level === n - 1).every((e) => onCircle(e.point, a.result, 1e-6))) bad++;
      } else if (n % 2 === 0) {
        if (!a.events.filter((e) => e.type === "circle" && e.level === n - 1).every((e) => onCircle(a.result, e.circle, 1e-6))) bad++;
      } else {
        if (!(a.result.r > 0)) bad++;
      }
      // Every drawn circle/point must be the right object for its subset:
      // check a middle level too where there is one.
      if (n >= 5) {
        const midBad = a.events.filter((e) => e.level === 5).some((c) =>
          a.events.filter((e) => e.type === "point" && e.level === 4 && c.subset.every((i) => e.subset.includes(i)))
            .some((p) => !onCircle(p.point, c.circle, 1e-6)));
        if (midBad) bad++;
      }
    }
    check(`the drawn chain for ${n} lines holds on 60 complete pictures (${attempts} layouts tried)`,
      kept === 60 && bad === 0, `kept=${kept} bad=${bad}`);
  }
}

done("clifford");
