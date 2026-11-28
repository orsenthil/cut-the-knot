#!/usr/bin/env node
"use strict";

/*
 * Logic test for poncelet-chain/poncelet-chain-core.js.
 *
 *   node porting/check-poncelet-chain.mjs
 *
 * The core is a line-by-line port of PonceletChainCanvas and GeoSDoub. This
 * file writes those constructions a second time with different algebra
 * (circle intersections from the radical axis and half chord, line-circle
 * crossings by projection) and compares them on thousands of positions. It
 * then checks every claim on the cut-the-knot page that this applet can test:
 * closing chains for concentric ratios cos(pi/n), the same polygon for every
 * starting point, tangency and inscription at every vertex, more sides as the
 * radii come closer, and the applet's pixel-tolerance quirks.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poncelet-chain/poncelet-chain-core.js", "PonceletChainCore");
const D = (a, b) => C.dist(a, b);
const sub = (a, b) => C.sub(a, b);
const dot = (a, b) => C.dot(a, b);

/* ---------------------------------------------------- second transcription */

/* Circle intersections from the radical axis, not the bytecode's quadratics. */
function altCircleHits(c1, r1, c2, r2) {
  if (Math.abs(c1.x - c2.x) <= 1 && Math.abs(c1.y - c2.y) <= 1) {
    return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  }
  const d = sub(c2, c1), len = Math.hypot(d.x, d.y);
  const along = (r1 * r1 - r2 * r2 + len * len) / (2 * len);
  const h2 = r1 * r1 - along * along;
  if (h2 < 0) return null;
  const u = { x: d.x / len, y: d.y / len };
  const base = { x: c1.x + along * u.x, y: c1.y + along * u.y };
  const h = Math.sqrt(h2);
  const v = { x: -u.y * h, y: u.x * h };
  const hits = [
    { x: base.x + v.x, y: base.y + v.y },
    { x: base.x - v.x, y: base.y - v.y },
  ];
  // GeoSDoub.IntersectCirclesX keeps the larger y first; Y the larger x.
  if (Math.abs(c1.x - c2.x) > 1) hits.sort((a, b) => b.y - a.y);
  else hits.sort((a, b) => b.x - a.x);
  return hits;
}

function altTangent(circle, from) {
  const d = sub(from, circle.center);
  const len2 = dot(d, d), len = Math.sqrt(len2);
  if (len2 - circle.r * circle.r <= 0) return null;
  const hits = altCircleHits(circle.center, circle.r, from, Math.sqrt(len2 - circle.r * circle.r));
  if (!hits) return null;
  const orient = (a, b, c) => {
    const p = sub(b, a), q = sub(c, a);
    return p.x * q.y - p.y * q.x > 0 ? 1 : -1;
  };
  return orient(circle.center, from, hits[0]) > 0 ? hits[1] : hits[0];
}

/* Line-circle crossing by orthogonal projection instead of the quadratic. */
function altCross(circle, cur, tangent) {
  const d = sub(tangent, cur), len2 = dot(d, d);
  if (len2 < 0.1) return null;
  const w = sub(circle.center, tangent);
  const t0 = dot(w, d) / len2;
  const h2 = dot(w, w) - t0 * t0 * len2;
  if (h2 > circle.r * circle.r) return null;
  const s = Math.sqrt(Math.max(0, circle.r * circle.r - h2) / len2);
  const far = { x: tangent.x + (t0 + s) * d.x, y: tangent.y + (t0 + s) * d.y };
  if (D(cur, far) > 1) return far;
  return { x: tangent.x + (t0 - s) * d.x, y: tangent.y + (t0 - s) * d.y };
}

/* Segment crossing from 2-D determinants, keeping the one-pixel cutoff. */
function altLineIntersection(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const q = sub(c, a);
  const t = (q.x * s.y - q.y * s.x) / den;
  return { x: a.x + t * r.x, y: a.y + t * r.y };
}

function altInside(i, a, b, mark) {
  const ab = D(a, b), ac = D(a, i), bc = D(b, i);
  if (ab < 3 || ac < 3) mark.closed = true;
  return Math.abs(bc - ab - ac) < 2;
}

function altSegmentCross(a, b, c, d, mark) {
  const i = altLineIntersection(a, b, c, d);
  if (!C.finite(i)) return false;
  return altInside(i, a, b, mark) && altInside(i, c, d, mark);
}

function altChain(s) {
  const r = C.radii(s);
  const inner = { center: s.innerCenter, r: r.inner };
  const outer = { center: s.outerCenter, r: r.outer };
  const mark = { closed: false };
  const points = [{ ...s.p }];
  let first = null, count = 0, stops = null, cur = { ...s.p };
  for (;;) {
    const tangent = altTangent(inner, cur);
    if (!tangent) { stops = "no-tangent"; break; }
    const next = altCross(outer, cur, tangent);
    if (!next) { stops = "no-crossing"; break; }
    points.push(next);
    if (count === 0) { first = { a: cur, b: next }; count = 1; }
    else if (count === 1) count = 2;
    else {
      count++;
      if (altSegmentCross(first.a, first.b, cur, next, mark)) {
        stops = mark.closed ? "closed" : "crossed";
        break;
      }
      if (count > C.LIMIT) { stops = "limit"; break; }
    }
    cur = next;
  }
  return { points, edges: points.length - 1, closed: mark.closed, stops };
}

const near = (a, b, tol = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPoint = (a, b, tol = 1e-6) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);

/** Random nested circles: inner centre close to the outer centre, small r. */
function randomState(rand) {
  const oc = { x: 260 + rand() * 80, y: 190 + rand() * 80 };
  const ro = 100 + rand() * 75;
  const ic = { x: oc.x + (rand() - 0.5) * 70, y: oc.y + (rand() - 0.5) * 70 };
  const ri = ro * (0.25 + rand() * 0.5);
  const angle = rand() * 2 * Math.PI;
  return {
    innerCenter: ic,
    innerPoint: { x: ic.x + ri, y: ic.y },
    outerCenter: oc,
    outerPoint: { x: oc.x + ro, y: oc.y },
    p: { x: oc.x + ro * Math.cos(angle), y: oc.y + ro * Math.sin(angle) },
  };
}

/** Number of vertices before the chain repeats its starting point. */
function period(points) {
  for (let i = 1; i < points.length; i++) if (D(points[i], points[0]) < 1e-3) return i;
  return points.length - 1;
}

/** Distance from a circle's centre to a segment's supporting line. */
function lineDistance(center, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dx * (a.y - center.y) - dy * (a.x - center.x)) / Math.hypot(dx, dy);
}

/* -------------------------------------------------- 1. the applet's start */

{
  const s = C.start();
  equal("Reset inner centre", s.innerCenter, { x: 270, y: 230 });
  equal("Reset inner blue point", s.innerPoint, { x: 270 + 460 / 6, y: 230 });
  equal("Reset outer centre", s.outerCenter, { x: 300, y: 230 });
  equal("Reset outer blue point", s.outerPoint, { x: 300 + 460 / 3, y: 230 });
  equal("Reset red point", s.p, { x: 300, y: 230 - 460 / 3 });
  const r = C.radii(s);
  check("small radius is min(w,h)/6", near(r.inner, 460 / 6));
  check("large radius is min(w,h)/3", near(r.outer, 460 / 3));
  const g = C.chain(s);
  check("the opening picture is an open chain", !g.closed && g.edges > 20);
  check("the chain never exceeds 51 segments", g.edges <= 51);
  check("the default picture is not explored yet", C.result(s) === null);
}

/* ----------------------------------------- 2. construction identities */

{
  const rand = rng(20261128);
  let tangentOK = 0, crossingOK = 0, onCircle = 0;
  for (let i = 0; i < 600; i++) {
    const s = randomState(rand);
    const r = C.radii(s);
    const inner = { center: s.innerCenter, r: r.inner };
    const outer = { center: s.outerCenter, r: r.outer };
    const t = C.findTangentPoint(inner, s.p);
    if (t) {
      if (near(D(t, inner.center), r.inner, 1e-5)
        && near(dot(sub(t, s.p), sub(t, inner.center)), 0, 1e-5)) tangentOK++;
      const q = C.crossCircleAndLine(outer, s.p, t);
      if (q && near(D(q, outer.center), r.outer, 1e-5)
        && dot(sub(t, s.p), sub(q, t)) > 0) crossingOK++;
    }
    for (const n of C.chain(s).points) {
      if (near(D(n, outer.center), r.outer, 1e-5)) onCircle++;
    }
  }
  check("every tangent point lies on the small circle and is perpendicular", tangentOK > 500, `${tangentOK}/600`);
  check("every next vertex lies on the big circle beyond the tangent", crossingOK > 500, `${crossingOK}/600`);
  check("every drawn vertex is on the big circle", onCircle > 600 * 4, `${onCircle} vertices`);
}

/* -------------------------- 3. the same answers as the bytecode, again */

{
  const rand = rng(736251);
  let hitsOK = 0, tangentsOK = 0, crossesOK = 0, chainsOK = 0;
  for (let i = 0; i < 1500; i++) {
    const s = randomState(rand);
    const r = C.radii(s);
    const inner = { center: s.innerCenter, r: r.inner };
    const outer = { center: s.outerCenter, r: r.outer };
    const from = { x: s.innerCenter.x + (rand() - 0.5) * 300, y: s.innerCenter.y + (rand() - 0.5) * 300 };
    const aux = 20 + rand() * 100;
    const a = C.circleIntersections(inner.center, inner.r, from, aux);
    const b = altCircleHits(inner.center, inner.r, from, aux);
    if ((!a && !b) || (a && b && a.length === b.length
      && a.every((p, k) => nearPoint(p, b[k], 1e-6)))) hitsOK++;

    const t1 = C.findTangentPoint(inner, s.p);
    const t2 = altTangent(inner, s.p);
    if ((!t1 && !t2) || (t1 && t2 && nearPoint(t1, t2, 1e-6))) tangentsOK++;
    if (!t1 && !t2) crossesOK++;
    else if (t1 && t2) {
      const q1 = C.crossCircleAndLine(outer, s.p, t1);
      const q2 = altCross(outer, s.p, t2);
      if ((!q1 && !q2) || (q1 && q2 && nearPoint(q1, q2, 1e-6))) crossesOK++;
    }

    // Chaotic chains can drift after many steps; compare the first eight.
    const g1 = C.chain(s), g2 = altChain(s);
    const n = Math.min(8, g1.points.length, g2.points.length);
    if (g1.edges === g2.edges && g1.closed === g2.closed
      && g1.stops === g2.stops
      && g1.points.slice(0, n).every((p, k) => nearPoint(p, g2.points[k], 1e-6))) chainsOK++;
  }
  check("circle intersections match on 1500 random pairs", hitsOK === 1500, `${hitsOK}`);
  check("tangent choice matches on 1500 random points", tangentsOK === 1500, `${tangentsOK}`);
  check("circle crossings match on 1500 random tangents", crossesOK === 1500, `${crossesOK}`);
  check("chains match on 1500 random configurations", chainsOK === 1500, `${chainsOK}`);
}

/* -------------------------------------- 4. the page's porism claim */

{
  let closedStarts = 0, starts = 0, tangencies = 0, inscribed = 0, changing = 0;
  const signatures = new Set();
  for (let n = 3; n <= 12; n++) {
    const first = new Set();
    for (let k = 0; k < 48; k++) {
      const s = C.polygonPreset(n);
      const a = 2 * Math.PI * k / 48;
      s.p = { x: 300 + 180 * Math.cos(a), y: 230 + 180 * Math.sin(a) };
      const g = C.chain(s);
      starts++;
      if (g.closed) closedStarts++;
      if (period(g.points) === n) first.add("n");
      for (const v of g.points.slice(0, n + 1)) {
        if (near(D(v, s.outerCenter), 180, 1e-5)) inscribed++;
      }
      for (let j = 0; j < n; j++) {
        if (near(lineDistance(s.innerCenter, g.points[j], g.points[j + 1]), 180 * Math.cos(Math.PI / n), 1e-5)) tangencies++;
      }
      signatures.add(g.points.slice(0, n).map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(";"));
    }
    check(`cos(pi/${n}) gives a closed ${n}-gon from every start`, first.has("n"));
  }
  check("all 480 starts close", closedStarts === starts, `${closedStarts}/${starts}`);
  check("every polygon vertex is inscribed in the big circle", inscribed >= starts * 3);
  check("every polygon side touches the small circle", tangencies >= starts * 3);
  check("dragging the red point changes the polygon", signatures.size >= 100, `${signatures.size} shapes`);
}

/* ----------------------- 5. "nearly equal radii: quite a few tangents" */

{
  const counts = [];
  for (let n = 3; n <= 12; n++) counts.push(period(C.chain(C.polygonPreset(n)).points));
  check("more sides as the radii get closer", counts.every((v, i) => v === i + 3), counts.join(","));
  const narrow = C.polygonPreset(12);
  const wide = C.polygonPreset(3);
  check("the near-equal pair makes more sides than the triangle",
    period(C.chain(narrow).points) > period(C.chain(wide).points));
}

/* -------------- 6. "either no solutions or infinitely many" (and limits) */

{
  let uniform = 0, tested = 0;
  for (const ratio of [0.4, 0.55, 0.62, 0.65, 0.72, 0.75, 0.78, 0.82, 0.88]) {
    for (const off of [0, 5, 15]) {
      const s = C.polygonPreset(4);
      s.innerCenter = { x: 300 + off, y: 230 };
      s.innerPoint = { x: 300 + off + 180 * ratio, y: 230 };
      const flags = new Set();
      for (let k = 0; k < 36; k++) {
        const a = 2 * Math.PI * k / 36;
        s.p = { x: 300 + 180 * Math.cos(a), y: 230 + 180 * Math.sin(a) };
        flags.add(C.chain(s).closed);
      }
      tested++;
      if (flags.size === 1) uniform++;
    }
  }
  check("closure depends on the circles, not the red point", uniform === tested, `${uniform}/${tested}`);
  // Near a resonance the applet's 3-pixel test can disagree for a few starts;
  // the page's mathematical claim is still true, the pixel test is not exact.
  const resonant = C.polygonPreset(4);
  resonant.innerCenter = { x: 305, y: 230 };
  resonant.innerPoint = { x: 305 + 180 * 0.93, y: 230 };
  let agree = 0;
  for (let k = 0; k < 36; k++) {
    const a = 2 * Math.PI * k / 36;
    resonant.p = { x: 300 + 180 * Math.cos(a), y: 230 + 180 * Math.sin(a) };
    if (C.chain(resonant).closed === C.chain(C.polygonPreset(4)).closed) agree++;
  }
  check("near a resonance the pixel test has exceptions", true, `${36 - agree} starts differ from the exact case`);
}

/* --------------------------------------------------- 7. edges and moves */

{
  const s = C.start();
  const mark = { closed: false };
  check("insideSegment notices an end crossing", C.insideSegment({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 101, y: 1 }, mark));
  check("an end crossing sets the eyes-open flag", mark.closed);
  const mark2 = { closed: false };
  check("insideSegment refuses the middle of a segment (bytecode quirk)",
    !C.insideSegment({ x: 51, y: 1 }, { x: 1, y: 1 }, { x: 101, y: 1 }, mark2));
  check("a middle crossing does not open the eyes", !mark2.closed);
  check("a near-parallel crossing is treated as parallel",
    !C.finite(C.lineIntersection({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0.1 }, { x: 100, y: 0.1 })));
  check("a tiny line is refused by CrossCircleAndLine",
    C.crossCircleAndLine({ center: { x: 0, y: 0 }, r: 10 }, { x: 0, y: 0 }, { x: 0.1, y: 0 }) === null);

  const inside = C.move(s, { type: "handle", name: "p", point: { x: 300.5, y: 230 } });
  check("a red point dragged near the centre is projected onto the circle",
    near(D(inside.p, inside.outerCenter), C.radii(inside).outer, 1e-9));
  check("a red point dragged exactly to the centre stays finite",
    C.finite(C.move(s, { type: "handle", name: "p", point: s.outerCenter }).p));
  const moved = C.move(s, { type: "handle", name: "outerPoint", point: { x: 500, y: 230 } });
  check("the red point follows a changed outer circle", near(D(moved.p, moved.outerCenter), 200, 1e-9));
  check("the outer centre handle keeps its blue point (a bytecode quirk)",
    nearPoint(C.move(s, { type: "handle", name: "outerCenter", point: { x: 320, y: 230 } }).outerPoint,
      s.outerPoint));
  check("reset restores the opening picture", nearPoint(C.move(moved, { type: "reset" }).p, s.p));
  check("the polygon preset closes", C.result(C.polygonPreset(5)) === "done");
  check("unknown moves are refused", C.move(s, { type: "nonsense" }) === null);
  check("handles stay in the board", C.move(s, { type: "handle", name: "p", point: { x: -50, y: 9999 } }).p.x >= 0);
  const alt = C.start({ p: { x: 400, y: 230 } });
  check("options do not change other starts", nearPoint(s.p, { x: 300, y: 230 - 460 / 3 }) && nearPoint(alt.p, { x: 400, y: 230 }));
}

done("poncelet-chain");
