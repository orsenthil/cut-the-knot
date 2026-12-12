#!/usr/bin/env node
"use strict";

/*
 * Logic test for quadri-h/quadri-h-core.js.
 *
 *   node porting/check-quadri-h.mjs
 *
 * QuadriH has no win, loss or opponent: it draws a complete quadrilateral and
 * the theorems on its page.  The real parameter space is continuous, so the
 * "whole space" here is every ordered choice of four lines from a pool of ten
 * (5,040 configurations), plus 400 random placements of the eight points:
 *
 *   - section 3 transcribes the applet's arithmetic a second time, straight
 *     from the bytecode: GeoSDoub.Intersect with its |det| < 1 guard,
 *     FindAltitude, FindCircumcenter, NearestPoint, the canvas' Barycenter and
 *     MidPoint, CreatePoly's translated triangles, and DrawOrthocenter /
 *     DrawCircumcenter / DrawCentroid, and compares every drawn point with
 *     the core on every configuration;
 *   - section 4 checks each claim of the page numerically and independently
 *     of the core's own claim flags: the three diagonal midpoints are
 *     collinear; the four orthocentres are collinear and the ortholine is
 *     perpendicular to the midline (Gauss-Bodenmiller); the ortholine is the
 *     common radical axis of the three circles on the diagonals as diameters,
 *     and their meeting points lie on it; the four circumcircles meet in the
 *     Miquel point; the perpendiculars from the nine-point centres to the
 *     omitted lines meet on the ortholine; if one Euler line is parallel to
 *     its omitted line all four are; and each diagonal is cut harmonically;
 *   - section 5 finds a configuration where the Euler-line condition really
 *     holds, by bisection, so the "all four at once" claim is not vacuous.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("quadri-h/quadri-h-core.js", "QuadriHCore");

const P = (x, y) => ({ x, y });
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const add = (p, q) => P(p.x + q.x, p.y + q.y);
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const same = (p, q, tol) => finite(p) && finite(q)
  && Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
function distToLine(p, a, b) {
  const u = sub(b, a), n = Math.hypot(u.x, u.y);
  return n ? Math.abs(cross(sub(p, a), u)) / n : dist(p, a);
}

/* ----------------------------------------- the applet's arithmetic, javap */

/* GeoSDoub.Intersect(P1,P2,P3,P4): ax+by+c=0 coefficients, NaN when |det|<1. */
function apIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, a2 = p2.x - p1.x, a3 = p1.x * p2.y - p1.y * p2.x;
  const b1 = p3.y - p4.y, b2 = p4.x - p3.x, b3 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - b1 * a2;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((a2 * b3 - b2 * a3) / det, (a3 * b1 - b3 * a1) / det);
}

/* GeoSDoub.FindAltitude(P,A,B): the perpendicular from P to AB. */
function apAltitude(p, a, b) {
  return apIntersect(p, P(p.x + b.y - a.y, p.y - b.x + a.x), a, b);
}

/* GeoSDoub.FindCircumcenter(A,B,C): two perpendicular bisectors, in order. */
function apCircumcenter(a, b, c) {
  const m1 = mid(a, b), m2 = mid(b, c);
  return apIntersect(m1, P(m1.x + b.y - a.y, m1.y - (b.x - a.x)),
    m2, P(m2.x + c.y - b.y, m2.y - (c.x - b.x)));
}

/* GeoSDoub.NearestPoint(P,A,B), with the SqDist < 0.1 early return. */
function apNearest(p, a, b) {
  if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return P(p.x, p.y);
  const dx = b.x - a.x, dy = b.y - a.y, den = dx * dx + dy * dy;
  if (den <= 1e-12) return P(a.x, a.y);
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / den;
  return P(a.x + dx * t, a.y + dy * t);
}

/* QuadriHCanvas.Barycenter and MidPoint. */
function apBarycenter(a, b, c) {
  return P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
}
function apMidPoint(a, b) {
  return P((a.x + b.x) / 2, (a.y + b.y) / 2);
}

/* DrawOrthocenter: three altitudes, three pairwise meetings, their barycentre. */
function apOrthocenter(a, b, c) {
  const l1 = apAltitude(a, b, c), l2 = apAltitude(b, a, c), l3 = apAltitude(c, a, b);
  const p1 = apIntersect(a, l1, b, l2);
  const p2 = apIntersect(b, l2, c, l3);
  const p3 = apIntersect(c, l3, a, l1);
  if (!finite(p1) || !finite(p2) || !finite(p3)) return P(NaN, NaN);
  return apBarycenter(p1, p2, p3);
}

/* DrawCircumcenter: three midpoints, then FindCircumcenter(A,B,C). */
function apDrawCircumcenter(a, b, c) {
  apMidPoint(a, b); apMidPoint(b, c); apMidPoint(c, a);
  return apCircumcenter(a, b, c);
}

/* DrawCentroid: the three midpoints, then the barycentre of A, B, C. */
function apDrawCentroid(a, b, c) {
  apMidPoint(a, b); apMidPoint(b, c); apMidPoint(c, a);
  return apBarycenter(a, b, c);
}

/* DrawOnePoly's nine-point centre: MidPoint(orthocentre, circumcentre). */
function apNinePoint(a, b, c) {
  const h = apOrthocenter(a, b, c), o = apDrawCircumcenter(a, b, c);
  return finite(h) && finite(o) ? apMidPoint(h, o) : P(NaN, NaN);
}

/* DrawCircumcircle: radius is the mean of the distances to the vertices. */
function apCircumRadius(o, a, b, c) {
  return (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
}

/* CreatePoly(i, L1, L2, L3): the translated triangle, centred on
 * (W*(i+1), H): vertex V becomes V - barycentre + offset. */
function apCreatePoly(i, l1, l2, l3) {
  const v1 = apIntersect(l2[0], l2[1], l3[0], l3[1]);
  const v2 = apIntersect(l3[0], l3[1], l1[0], l1[1]);
  const v3 = apIntersect(l1[0], l1[1], l2[0], l2[1]);
  const b = apBarycenter(v1, v2, v3);
  return [v1, v2, v3].map((v) => P(v.x - b.x + C.W * (i + 1), v.y - b.y + C.H));
}

/** The whole applet picture from four lines, with the applet's arithmetic. */
function appletPicture(lines) {
  const x = (i, j) => apIntersect(lines[i][0], lines[i][1], lines[j][0], lines[j][1]);
  const triangles = [0, 1, 2, 3].map((omitted) => {
    const other = [0, 1, 2, 3].filter((k) => k !== omitted);
    const v = [x(other[0], other[1]), x(other[1], other[2]), x(other[2], other[0])];
    return {
      omitted, other, vertices: v,
      orthocenters: apOrthocenter(v[0], v[1], v[2]),
      circumcenters: apDrawCircumcenter(v[0], v[1], v[2]),
      centroids: apDrawCentroid(v[0], v[1], v[2]),
      ninePoints: apNinePoint(v[0], v[1], v[2]),
    };
  });
  return { x, triangles };
}

/* ---------------------------------------------------- the line pool and grid */

/**
 * Ten lines, each through a centre with a different direction, so every pair
 * crosses well inside the arithmetic's comfort zone.  Every ordered choice of
 * four of them is one configuration: 10*9*8*7 = 5,040 of them.
 */
const POOL = (() => {
  const lines = [];
  for (let k = 0; k < 10; k++) {
    const angle = 0.11 + k * Math.PI / 10;
    const c = P(320 + 170 * Math.cos(k * 2.399963), 230 + 150 * Math.sin(k * 2.399963));
    const u = P(Math.cos(angle), Math.sin(angle));
    lines.push([add(c, P(-u.x * 280, -u.y * 280)), add(c, P(u.x * 280, u.y * 280))]);
  }
  return lines;
})();

function gridConfigs() {
  const out = [];
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 10; j++) {
      if (j === i) continue;
      for (let k = 0; k < 10; k++) {
        if (k === i || k === j) continue;
        for (let l = 0; l < 10; l++) {
          if (l === i || l === j || l === k) continue;
          out.push([POOL[i], POOL[j], POOL[k], POOL[l]]);
        }
      }
    }
  }
  return out;
}

function randomConfigs(count) {
  const rand = rng(20261212);
  const out = [];
  for (let n = 0; n < count; n++) {
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push(P(20 + rand() * 600, 20 + rand() * 420));
    const lines = [];
    for (let i = 0; i < 4; i++) lines.push([pts[2 * i], pts[2 * i + 1]]);
    out.push(lines);
  }
  return out;
}

const stateOf = (lines) => ({
  points: lines.flatMap((l) => [l[0], l[1]]),
  options: {},
  explored: false,
});

/* -------------------------------------------------- 1. start and constants */

{
  const s = C.start();
  check("the board is the applet tag's 640x460",
    C.VIEW.width === 640 && C.VIEW.height === 460);
  check("W = width/5 = 128 and H = 100, as init() computes them", C.W === 128 && C.H === 100);
  check("the eight start points use Java's integer division (640/6 = 106)",
    C.START_POINTS[0].x === 106 && C.START_POINTS[1].x === 534
    && C.START_POINTS[4].x === 358 && C.START_POINTS[6].x === 504
    && C.START_POINTS[7].x === 296
    && C.START_POINTS[0].y === 20 && C.START_POINTS[1].y === 440);
  check("all fifteen checkboxes start unticked, with the applet's own words",
    C.OPTION_KEYS.length === 15 && C.OPTION_KEYS.every((k) => s.options[k] === false)
    && C.OPTION_LABELS.morleys === "Morley's"
    && C.OPTION_LABELS.ninePointCenters === "9 point centers"
    && C.OPTION_LABELS.perpBisectors === "Perp bisectors");
  check("a fresh drawing has not been explored", !s.explored);
  check("a demonstration has no result", C.result(s) === null);
  check("the core has no DOM", typeof globalThis.document === "undefined");
  check("the four lines of the start state are non-degenerate",
    (() => { const g = C.compute(s); return !!g && g.valid && g.claims.all; })());
}

/* ------------------------------------------- 2. moves, options, messages */

{
  const s = C.start();
  const m = C.movePoint(s, 1, P(300, 300));
  check("a move leaves the old state alone", s.points[1].x === 534 && m.points[1].x === 300);
  check("a move marks the drawing explored", m.explored && !s.explored);
  check("a point is kept on the board", (() => {
    const p = C.movePoint(s, 0, P(-500, 9000)).points[0];
    return p.x === C.PAD && p.y === C.VIEW.height - C.PAD;
  })());
  check("an unknown index or a broken point is ignored",
    C.movePoint(s, 8, P(1, 1)) === s && C.movePoint(s, -1, P(1, 1)) === s
    && C.movePoint(s, 0, P(NaN, 1)) === s);
  const moved = C.moveLine(s, 2, P(10, 10));
  check("dragging a line moves both its points by the same amount",
    moved.points[4].x === s.points[4].x + 10 && moved.points[5].x === s.points[5].x + 10
    && moved.points[4].y === s.points[4].y + 10 && moved.points[5].y === s.points[5].y + 10);
  check("a line cannot be dragged off the board", (() => {
    const far = C.moveLine(s, 0, P(9999, -9999));
    return far.points[1].x === C.VIEW.width - C.PAD && far.points[0].y === C.PAD
      && far.points.every((p) => p.x >= C.PAD && p.x <= C.VIEW.width - C.PAD
        && p.y >= C.PAD && p.y <= C.VIEW.height - C.PAD);
  })());
  check("setLine puts a line back", (() => {
    const back = C.setLine(moved, 2, s.points[4], s.points[5]);
    return back.points[4].x === s.points[4].x && back.points[5].y === s.points[5].y;
  })());

  let t = s;
  for (const key of C.OPTION_KEYS) t = C.setOption(t, key, true);
  check("each checkbox toggles independently", C.OPTION_KEYS.every((k) => t.options[k]));
  check("an unknown checkbox is ignored", C.setOption(s, "nope", true) === s);
  check("a checkbox can be turned off again", !C.setOption(t, "morleys", false).options.morleys);
  check("ticking a box marks the drawing explored", t.explored && !s.explored);

  const r = C.reset(t);
  equal("Reset restores the eight points", r.points, C.START_POINTS);
  check("Reset keeps the checkboxes and the explored flag",
    C.OPTION_KEYS.every((k) => r.options[k]) && r.explored);
  check("the status names the shown layers", /Showing: .*morley/.test(C.describe(t)));
  check("the status invites a drag at the start", /Drag a dot/.test(C.describe(s)));
  check("a broken state still has a status", typeof C.describe({}) === "string");

  check("insideTriangle accepts the inside and rejects the outside", (() => {
    const a = P(0, 0), b = P(100, 0), c = P(0, 100);
    return C.insideTriangle(P(10, 10), a, b, c) && C.insideTriangle(P(50, 50), a, b, c)
      && !C.insideTriangle(P(80, 80), a, b, c) && !C.insideTriangle(P(-1, 5), a, b, c);
  })());
}

/* ------------------- 3. the core against a second bytecode transcription */

{
  const configs = gridConfigs().concat(randomConfigs(400));
  let compared = 0, mismatches = 0, worst = 0, worstRel = 0, usable = 0, skipped = 0;
  let copiesCompared = 0, copiesMismatch = 0;
  /* The applet's |det| < 1 guard turns some intersections into NaN; the core
   * keeps the same guard on line crossings, but computes a triangle's
   * orthocentre from two altitudes where the applet needs all three to be
   * finite.  A point the applet cannot draw is therefore skipped, not failed. */
  let tol = 1e-7;                       // 1e-9 of the figure's size, at least 1e-7
  const compare = (p, q) => {
    compared++;
    if (!finite(q)) { skipped++; return true; }
    if (!finite(p)) { mismatches++; return false; }
    worst = Math.max(worst, dist(p, q));
    worstRel = Math.max(worstRel, dist(p, q) / tol);
    if (!same(p, q, tol)) { mismatches++; return false; }
    return true;
  };
  for (const lines of configs) {
    const g = C.compute(stateOf(lines));
    if (!g) { mismatches++; continue; }
    tol = Math.max(1e-7, 1e-9 * g.scale);
    const ap = appletPicture(lines);
    let ok = true;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        ok = compare(g.crossings[i][j], ap.x(i, j)) && ok;
      }
      const t = g.triangles[i], t2 = ap.triangles[i];
      for (let k = 0; k < 3; k++) ok = compare(t.vertices[k], t2.vertices[k]) && ok;
      ok = compare(t.centers && t.centers.orthocenter, t2.orthocenters) && ok;
      ok = compare(t.centers && t.centers.circumcenter, t2.circumcenters) && ok;
      ok = compare(t.centers && t.centers.centroid, t2.centroids) && ok;
      ok = compare(t.centers && t.centers.ninePointCenter, t2.ninePoints) && ok;
      const c1 = t.centers && t.centers.circumcircle;
      if (c1 && finite(t2.circumcenters)) {
        compared++;
        const r2 = apCircumRadius(t2.circumcenters, ...t2.vertices);
        worst = Math.max(worst, Math.abs(c1.radius - r2));
        worstRel = Math.max(worstRel, Math.abs(c1.radius - r2) / tol);
        if (Math.abs(c1.radius - r2) > tol) { mismatches++; ok = false; }
      }
      /* The translated copy: CreatePoly's three vertices, then Draw's centres.
       * CreatePoly numbers them (L2L3, L3L1, L1L2), a cyclic shift of the
       * core's (L1L2, L2L3, L3L1) order. */
      const copy = g.copies[i];
      const v = apCreatePoly(i, ...t.other.map((o) => lines[o]));
      for (let k = 0; k < 3; k++) {
        copiesCompared++;
        const p = copy.vertices[(k + 1) % 3], q = v[k];
        if (!finite(q)) continue;
        if (!finite(p)) { copiesMismatch++; continue; }
        worst = Math.max(worst, dist(p, q));
        worstRel = Math.max(worstRel, dist(p, q) / tol);
        if (!same(p, q, tol)) copiesMismatch++;
      }
      if (copy.centers) {
        for (const [p, q] of [
          [copy.centers.orthocenter, apOrthocenter(v[0], v[1], v[2])],
          [copy.centers.circumcenter, apDrawCircumcenter(v[0], v[1], v[2])],
          [copy.centers.centroid, apDrawCentroid(v[0], v[1], v[2])],
          [copy.centers.ninePointCenter, apNinePoint(v[0], v[1], v[2])],
        ]) {
          copiesCompared++;
          if (!finite(q)) continue;
          if (!finite(p)) { copiesMismatch++; continue; }
          worst = Math.max(worst, dist(p, q));
          worstRel = Math.max(worstRel, dist(p, q) / tol);
          if (!same(p, q, tol)) copiesMismatch++;
        }
      }
    }
    if (ok) usable++;
  }
  check("every drawn point matches the second bytecode transcription",
    mismatches === 0, `${mismatches} mismatches in ${compared} comparisons`);
  check("the translated triangles match CreatePoly and Draw",
    copiesMismatch === 0, `${copiesMismatch} mismatches in ${copiesCompared} comparisons`);
  check("the worst pointwise difference stays within the rounding tolerance",
    worstRel <= 1, `worst ${worst} (${worstRel.toFixed(3)} of the tolerance)`);
  check("the grid is the whole discretised space: 5,440 configurations, all usable",
    configs.length === 5440 && usable === configs.length, `${usable} of ${configs.length}`);
  check("almost every applet intersection is drawable (the guard skips few)",
    skipped < compared / 100, `${skipped} skipped of ${compared}`);
}

/* ------------------- 4. the page's claims, independently of the core flags */

{
  const configs = gridConfigs().concat(randomConfigs(400));
  let checked = 0;
  const fails = {};
  const bump = (k) => { fails[k] = (fails[k] || 0) + 1; };
  let circleMeetings = 0;
  let worstMid = 0, worstOrtho = 0, worstPerp = 0, worstRadical = 0;
  let worstMiquel = 0, worstNine = 0, worstNineLine = 0, worstHarmonic = 0;
  for (const lines of configs) {
    const g = C.compute(stateOf(lines));
    if (!g || !g.valid) continue;
    if (!g.triangles.every((t) => t.centers && t.centers.orthocenter
      && t.centers.circumcenter && t.centers.ninePointCenter)) continue;
    checked++;
    const scale = g.scale;
    const m = g.midpoints;
    const hs = g.orthocenters;
    const ortho = C.farthestPair(hs);
    const midPair = C.farthestPair(m);
    /* 1. The three diagonal midpoints are collinear. */
    worstMid = Math.max(worstMid, C.collinearityError(m));
    /* 2. The four orthocentres are collinear, and the ortholine is
     *    perpendicular to the midline. */
    worstOrtho = Math.max(worstOrtho, C.collinearityError(hs));
    worstPerp = Math.max(worstPerp, Math.abs(dot(sub(ortho[1], ortho[0]), sub(midPair[1], midPair[0])))
      / (dist(ortho[0], ortho[1]) * dist(midPair[0], midPair[1])));
    /* 3. The ortholine is the common radical axis of the three diameter
     *    circles, and their meeting points lie on it. */
    if (g.diagonals.every((d) => d.circle)) {
      const c = g.diagonals.map((d) => d.circle);
      for (const p of ortho) {
        for (let i = 1; i < 3; i++) {
          const p0 = (p.x - c[0].center.x) ** 2 + (p.y - c[0].center.y) ** 2 - c[0].radius ** 2;
          const pi = (p.x - c[i].center.x) ** 2 + (p.y - c[i].center.y) ** 2 - c[i].radius ** 2;
          worstRadical = Math.max(worstRadical, Math.abs(p0 - pi) / (c[0].radius * c[0].radius));
        }
      }
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          /* Only well-conditioned meetings: near a tangency the meeting point
           * is ill-conditioned and says nothing about the line. */
          const d = dist(c[i].center, c[j].center);
          const a = (c[i].radius ** 2 - c[j].radius ** 2 + d * d) / (2 * d);
          const h2 = c[i].radius ** 2 - a * a;
          if (!(h2 > (1e-3 * Math.min(c[i].radius, c[j].radius)) ** 2)) continue;
          for (const p of C.circleIntersection(c[i].center, c[i].radius, c[j].center, c[j].radius)) {
            circleMeetings++;
            if (distToLine(p, ortho[0], ortho[1]) > 1e-6 * scale) bump("circlesOnOrtholine");
          }
        }
      }
    }
    /* 4. The four circumcircles meet in one point. */
    if (g.miquel) {
      for (const t of g.triangles) {
        const cc = t.centers.circumcircle;
        worstMiquel = Math.max(worstMiquel, Math.abs(dist(g.miquel, cc.center) - cc.radius));
      }
    } else bump("miquel");
    /* 5. The nine-point perpendiculars meet, on the ortholine. */
    if (g.nineMeet) {
      for (let i = 0; i < 4; i++) {
        const l = g.ninePerpendiculars[i];
        if (!l) { bump("ninePerp"); continue; }
        worstNine = Math.max(worstNine, distToLine(g.nineMeet, l[0], l[1]));
      }
      worstNineLine = Math.max(worstNineLine, distToLine(g.nineMeet, ortho[0], ortho[1]));
    } else bump("nineMeet");
    /* 6. The Euler-line condition: all four or none.  A generic figure has
     *    four clearly non-parallel lines; near the knife edge the four sines
     *    are all tiny together (section 5 pins that down). */
    const sins = g.euler.map((e) => e.sin);
    if (!(sins.every((v) => v < 1e-6) || sins.every((v) => v > 1e-6))) bump("eulerParallel");
    /* 7. Each diagonal is cut harmonically by the other two. */
    for (const h of g.harmonic) {
      if (!h) { bump("harmonicMissing"); continue; }
      worstHarmonic = Math.max(worstHarmonic, Math.abs(h.crossRatio + 1));
    }
  }
  check("every page claim holds on every configuration in the grid",
    Object.keys(fails).length === 0, JSON.stringify(fails));
  check("the diagonal midpoints are collinear", worstMid < 1e-6, `worst ${worstMid}`);
  check("the orthocentres are collinear", worstOrtho < 1e-6, `worst ${worstOrtho}`);
  check("the ortholine is perpendicular to the midline", worstPerp < 1e-9, `worst ${worstPerp}`);
  check("the ortholine is the common radical axis", worstRadical < 1e-6, `worst ${worstRadical}`);
  check("the diameter circles meet on the ortholine", circleMeetings > 0,
    `${circleMeetings} well-conditioned meeting points`);
  check("the Miquel point is on all four circumcircles", worstMiquel < 1e-4, `worst ${worstMiquel}`);
  check("the nine-point perpendiculars meet on the ortholine",
    worstNine < 1e-6 && worstNineLine < 1e-6, `worst ${worstNine}, ${worstNineLine}`);
  check("the diagonals are cut harmonically", worstHarmonic < 1e-6, `worst ${worstHarmonic}`);
  check("the grid really checked thousands of figures", checked > 5000, `${checked} figures`);
}

/* ----------------------------------- 5. the Euler-line condition for real */

{
  /* Rotate line 0 about a fixed point and bisect on the signed sine between
   * triangle 0's Euler line and line 0.  At that root the claim says the
   * other three are parallel too. */
  const base = [POOL[0], POOL[1], POOL[2], POOL[3]];
  const pivot = P(320, 230);
  const at = (theta) => {
    const u = P(Math.cos(theta), Math.sin(theta));
    return [[add(pivot, P(-u.x * 280, -u.y * 280)), add(pivot, P(u.x * 280, u.y * 280))],
      base[1], base[2], base[3]];
  };
  const signedSin = (g, i) => {
    if (!g || !g.euler[i] || !g.euler[i].line) return NaN;
    const u = sub(g.lines[i][1], g.lines[i][0]);
    const d = sub(g.euler[i].line[1], g.euler[i].line[0]);
    return cross(d, u) / (Math.hypot(d.x, d.y) * Math.hypot(u.x, u.y));
  };
  const f = (theta) => signedSin(C.compute(stateOf(at(theta))), 0);
  let root = null;
  let prevTheta = 0, prev = f(0);
  for (let k = 1; k <= 3600 && root === null; k++) {
    const theta = k * Math.PI / 3600;
    const v = f(theta);
    if (Number.isFinite(prev) && Number.isFinite(v) && prev * v < 0) {
      let lo = prevTheta, hi = theta, flo = prev;
      for (let n = 0; n < 100; n++) {
        const m = (lo + hi) / 2, fm = f(m);
        if (flo * fm <= 0) hi = m; else { lo = m; flo = fm; }
      }
      root = (lo + hi) / 2;
    }
    prevTheta = theta; prev = v;
  }
  check("a configuration with one Euler line parallel to its line was found", root !== null);
  if (root !== null) {
    const g = C.compute(stateOf(at(root)));
    check("then all four Euler lines are parallel to their lines",
      g.euler.every((e) => e.sin < 1e-9), g.euler.map((e) => e.sin).join(", "));
    check("the core's eulerParallelAgree claim agrees", g.claims.eulerParallelAgree);
  } else {
    check("then all four Euler lines are parallel to their lines", false, "no root found");
    check("the core's eulerParallelAgree claim agrees", false, "no root found");
  }
}

/* ------------------------------------------------ 6. degenerate figures */

{
  /* Two parallel lines: the applet's Intersect guard says they do not meet,
   * and nothing may crash. */
  const parallel = [[P(100, 100), P(500, 100)], [P(100, 300), P(500, 300)],
    [P(100, 100), P(300, 400)], [P(400, 100), P(600, 400)]];
  const g = C.compute(stateOf(parallel));
  check("parallel lines are reported as not meeting",
    C.intersect(parallel[0][0], parallel[0][1], parallel[1][0], parallel[1][1]) === null
    && g && g.crossings[0][1] === null && !g.valid);
  check("a degenerate figure still computes without crashing", !!g && g.claims.all === false);
  check("the translated copies survive what can be drawn",
    !!g && g.copies.length === 4 && g.triangles.length === 4);
  const none = C.compute(null);
  check("a missing state has no picture", none === null);
}

done("quadri-h");
