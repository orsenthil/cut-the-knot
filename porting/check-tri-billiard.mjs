#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-billiard/tri-billiard-core.js.
 *
 *   node porting/check-tri-billiard.mjs
 *
 * The core is the applet's own method (a line through the ball cut with the
 * other two side lines, the hit that lies on its side to within 2 pixels,
 * the new direction from the mirror image of the old point in the normal).
 * Here it is compared with a second, independent transcription: a ray
 * tracer with exact segment hits that mirrors the direction vector in the
 * side. Then each claim on the cut-the-knot page is tried on grids of
 * triangles and starting points:
 *   - acute triangle, start parallel to an orthic side: the ball comes home
 *     after six legs, for some starting points, and then repeats;
 *   - obtuse triangle: closed paths of 18 legs and "9-gons", and a rare
 *     heptagon. (The grid finds 14 and 18 leg cycles and no 7 or 9: the
 *     maths section says so.)
 *   - the ball stops on a revisit (2 pixel bins), or, with "Stop at
 *     beginning", only when it is home again.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tri-billiard/tri-billiard-core.js", "TriBilliardCore");
const rand = rng(20261208);

/* ------------------------- the second transcription: an exact ray tracer */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const footOf = (a, b, c) => {
  const d = sub(c, b);
  const u = dot(sub(a, b), d) / dot(d, d);
  return [b[0] + u * d[0], b[1] + u * d[1]];
};

// Points of the path (start first), `legs` legs, or fewer if the ball is lost.
function ray(P, t, legs) {
  const Q = P.map((p) => [p.x, p.y]);
  const F2 = footOf(Q[2], Q[0], Q[1]);
  const F0 = footOf(Q[0], Q[1], Q[2]);
  let cur = [Q[0][0] + t * (Q[1][0] - Q[0][0]), Q[0][1] + t * (Q[1][1] - Q[0][1])];
  let d = sub(F0, F2);
  let side = 2;
  const pts = [cur];
  const angles = []; // cos of the angle between each leg and the side it hits
  for (let k = 0; k < legs; k++) {
    let best = null;
    for (let tries = 0; tries < 2 && !best; tries++) {
      for (const s of [0, 1, 2]) {
        if (s === side) continue;
        const a = Q[(s + 1) % 3], e = sub(Q[(s + 2) % 3], a);
        const den = cross(d, e);
        if (Math.abs(den) < 1e-12) continue;
        const w = sub(a, cur);
        const tt = cross(w, e) / den, uu = cross(w, d) / den;
        if (tt > 1e-9 && uu >= -1e-9 && uu <= 1 + 1e-9 && (!best || tt < best.tt)) best = { tt, s, e };
      }
      if (!best) {
        if (k > 0) break;
        d = [-d[0], -d[1]]; // the first leg may point out of the triangle
      }
    }
    if (!best) break;
    cur = [cur[0] + best.tt * d[0], cur[1] + best.tt * d[1]];
    const n = [-best.e[1], best.e[0]];
    angles.push({ side: best.s, cos: Math.abs(dot(d, best.e)) / Math.hypot(...d) / Math.hypot(...best.e) });
    const f = (2 * dot(d, n)) / dot(n, n);
    d = [d[0] - f * n[0], d[1] - f * n[1]];
    side = best.s;
    pts.push(cur);
  }
  return { pts, angles };
}

// First repeated point: [index of the earlier visit, cycle length], or null.
function cycle(pts, eps = 1e-6) {
  for (let i = 1; i < pts.length; i++)
    for (let j = 0; j < i; j++)
      if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < eps) return [j, i - j];
  return null;
}

// The ball is home when it comes back to its first point.
function homeAfter(pts, eps = 1e-6) {
  for (let i = 1; i < pts.length; i++)
    if (Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]) < eps) return i;
  return 0;
}

// Is the point within r of a corner? Near a corner the applet's 2-pixel
// tolerance decides what happens, and the exact tracer rightly differs.
const nearCorner = (P, p, r) => P.some((q) => Math.hypot(q.x - p[0], q.y - p[1]) < r);

/* ------------------------------------------------ a triangle from its angles */

// Angles A (at P0) and C (at P2), in degrees; P0P1 has length 100; `rot` picks
// which vertex plays the part of P0, so every side gets to be the starting side.
function triangle(Adeg, Cdeg, rot = 0) {
  const a = (Adeg * Math.PI) / 180, c = (Cdeg * Math.PI) / 180, b = Math.PI - a - c;
  const x = (100 * Math.sin(b) * Math.cos(a)) / Math.sin(c);
  const y = (100 * Math.sin(b) * Math.sin(a)) / Math.sin(c);
  const base = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x, y }];
  return [0, 1, 2].map((i) => base[(i + rot) % 3]);
}

function randomState() {
  let s = C.start();
  for (let i = 0; i < 3; i++) s = C.withVertex(s, i, { x: 20 + rand() * 360, y: 20 + rand() * 210 });
  return s;
}

const stateOf = (P, t, extra = {}) =>
  Object.assign({}, C.start(), { pts: P.map((p) => ({ x: p.x, y: p.y })), t }, extra);

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("the start is an acute triangle", C.kind(s), "acute");
  equal("the default number of legs is 8", s.n, 8);
  equal("the starting point is 0.3 of the way along P0P1", s.t, 0.3);
  equal("none of the check boxes is on", [s.orthic, s.altitudes, s.stopAtStart], [false, false, false]);
  const a = s.pts[0], b = s.pts[1];
  const p = C.startPoint(s);
  check("the starting point is on side P0P1",
    Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) < 1e-9 &&
    Math.hypot(p.x - a.x, p.y - a.y) < Math.hypot(b.x - a.x, b.y - a.y));
  const r = C.trace(s);
  equal("the default path is home after 6 legs and stops there", [r.legs, r.reason], [6, "revisit"]);
}

/* ------------------------------------------------- 2. limits of the options */

{
  equal("the number of legs is at least 1", C.withN(C.start(), -5).n, 1);
  equal("the number of legs is at most 100", C.withN(C.start(), 1000).n, 100);
  equal("a number of legs is rounded", C.withN(C.start(), 7.4).n, 7);
  equal("t stays on the side (low)", C.withT(C.start(), -1).t, 0);
  equal("t stays on the side (high)", C.withT(C.start(), 5).t, 1);
  let ok = true;
  for (let n = 1; n <= 100; n += 3) {
    const t = C.trace(Object.assign(C.start(), { n, stopAtStart: true }));
    if (t.legs > n) ok = false;
  }
  check("a path never has more legs than asked for", ok);
  const v = C.withVertex(C.start(), 0, { x: -50, y: 900 }).pts[0];
  check("a corner cannot leave the board", v.x >= C.BOARD.margin && v.y <= C.BOARD.height - C.BOARD.margin);
}

/* ---------------------------- 3. the core against the second transcription */

{
  let compared = 0, bad = 0, lost = 0, lostB = 0, longRuns = 0;
  for (let k = 0; k < 4000; k++) {
    const s = randomState();
    const t = 0.02 + 0.96 * rand();
    const st = C.withT(s, t);
    if (C.kind(st) === "flat") continue;
    const a = C.trace(Object.assign({}, st, { n: 10, stopAtStart: true }));
    const b = ray(st.pts, t, 10);
    // compare up to the first point that falls near a corner
    let m = Math.min(a.points.length, b.pts.length);
    for (let i = 0; i < m; i++) if (nearCorner(st.pts, b.pts[i], 5) || nearCorner(st.pts, [a.points[i].x, a.points[i].y], 5)) { m = i; break; }
    compared++;
    if (m === 11) longRuns++;
    for (let i = 0; i < m; i++)
      if (Math.hypot(a.points[i].x - b.pts[i][0], a.points[i].y - b.pts[i][1]) > 1e-5) { bad++; break; }
    // the core only loses the ball next to a corner, or when the next leg
    // grazes the side (the applet calls two lines parallel when the cross
    // product of their direction vectors is below 1)
    if (a.reason === "stuck" && b.pts.length > a.points.length) {
      const m = a.points.length - 1;
      const cur = b.pts[m], nxt = b.pts[m + 1];
      const prevLen = m > 0 ? Math.hypot(cur[0] - b.pts[m - 1][0], cur[1] - b.pts[m - 1][1]) : 100 * Math.hypot(1, 1) * 10;
      let sin = 1, len = 1;
      for (let j = 0; j < 3; j++) {
        const A0 = st.pts[(j + 1) % 3], B0 = st.pts[(j + 2) % 3];
        const e = [B0.x - A0.x, B0.y - A0.y];
        if (Math.abs(cross(e, [nxt[0] - A0.x, nxt[1] - A0.y])) / Math.hypot(...e) < 1e-6) {
          const dir = [nxt[0] - cur[0], nxt[1] - cur[1]];
          sin = Math.abs(cross(dir, e)) / Math.hypot(...dir) / Math.hypot(...e);
          len = Math.hypot(...e);
        }
      }
      const grazing = prevLen * len * sin < 1.5;
      if (!grazing && !a.points.some((q) => nearCorner(st.pts, [q.x, q.y], 8)) && !nearCorner(st.pts, nxt, 8)) lost++;
    }
    if (b.pts.length < a.points.length && !nearCorner(st.pts, b.pts[b.pts.length - 1], 8)) lostB++;
  }
  check("the core and the ray tracer agree on the first 10 legs of 4000 random games", bad === 0, `${bad} differ of ${compared}`);
  check("the core loses the ball only next to a corner or on a grazing leg (the applet's tolerances)", lost === 0, `${lost}`);
  check("the exact tracer loses no ball the core keeps", lostB === 0, `${lostB}`);
  check("most of the games were compared over all 10 legs", longRuns > 1500, String(longRuns));
}

/* ---------------------------------------- 4. every point is on a side, and
   every bounce obeys the law of reflection */

{
  let off = 0, law = 0, bounces = 0;
  for (let k = 0; k < 1500; k++) {
    const s = C.withT(randomState(), 0.05 + 0.9 * rand());
    const t = C.trace(Object.assign({}, s, { n: 12, stopAtStart: true }));
    for (const p of t.points) {
      let best = Infinity;
      for (let i = 0; i < 3; i++) {
        const a = s.pts[(i + 1) % 3], b = s.pts[(i + 2) % 3];
        const dx = b.x - a.x, dy = b.y - a.y;
        const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(a.x + u * dx - p.x, a.y + u * dy - p.y));
      }
      if (best > C.SIDE_TOL + 1e-9) off++;
    }
    for (let i = 1; i + 1 < t.points.length; i++) {
      // the bounce at point i: find its side as the side line nearest to it
      const p = t.points[i], u = t.points[i - 1], w = t.points[i + 1];
      if ([u, p, w].some((q) => nearCorner(s.pts, [q.x, q.y], 6))) continue;
      let side = 0, bestD = Infinity;
      for (let j = 0; j < 3; j++) {
        const a = s.pts[(j + 1) % 3], b = s.pts[(j + 2) % 3];
        const e = [b.x - a.x, b.y - a.y];
        const dd = Math.abs(cross(e, [p.x - a.x, p.y - a.y])) / Math.hypot(...e);
        if (dd < bestD) { bestD = dd; side = j; }
      }
      const a = s.pts[(side + 1) % 3], b = s.pts[(side + 2) % 3];
      const e = [b.x - a.x, b.y - a.y];
      const din = [p.x - u.x, p.y - u.y], dout = [w.x - p.x, w.y - p.y];
      const cIn = dot(din, e) / Math.hypot(...din), cOut = dot(dout, e) / Math.hypot(...dout);
      bounces++;
      // along the side the direction is kept, across it the direction flips
      if (Math.abs(cIn - cOut) > 1e-6 * Math.hypot(...e) + 1e-6) law++;
    }
  }
  check("every point of every path lies on a side, to the applet's 2 pixels", off === 0, `${off} off`);
  check("the angle of incidence equals the angle of reflection at every bounce", law === 0, `${law} of ${bounces}`);
  check("many bounces were tested", bounces > 5000, String(bounces));
}

/* ------------------------------------------------ 5. acute: the six-leg path */

{
  let triangles = 0, withSix = 0, sixOk = 0, repeat = 0, repeatTried = 0, anglesOk = 0, anglesTried = 0, otherSmall = 0;
  let sixStarts = 0, starts = 0;
  for (let k = 0; k < 150; k++) {
    const A = 30 + rand() * 60, Cc = 30 + rand() * 60;
    const B = 180 - A - Cc;
    if (B <= 30 || B >= 85 || A >= 85 || Cc >= 85) continue;
    triangles++;
    const P = triangle(A, Cc, k % 3);
    let found = false;
    for (let j = 1; j < 400; j++) {
      const t = j / 400;
      const r = ray(P, t, 30);
      const h = homeAfter(r.pts);
      starts++;
      if (h === 6) {
        found = true; sixStarts++;
        // it then repeats the same itinerary
        repeatTried++;
        let same = r.pts.length >= 13;
        for (let i = 0; i < 6 && same; i++)
          if (Math.hypot(r.pts[i + 6][0] - r.pts[i][0], r.pts[i + 6][1] - r.pts[i][1]) > 1e-6) same = false;
        if (same) repeat++;
        // the core agrees (it counts "home" as within 3 pixels, so ask the tracer the same)
        if (C.period(stateOf(P, t), 20) === homeAfter(r.pts, C.BACK_TOL) ||
            r.pts.slice(0, 7).some((q) => nearCorner(P, q, 8))) sixOk++;
        // each of the six legs meets its side at angle A, B or C
        anglesTried++;
        const want = [A, B, Cc].map((x) => Math.cos((x * Math.PI) / 180));
        if (r.angles.slice(0, 6).every((g) => want.some((w) => Math.abs(Math.abs(w) - g.cos) < 1e-6))) anglesOk++;
      } else if (h > 0 && h < 6) otherSmall++;
    }
    if (found) withSix++; 
  }
  check("an acute triangle always has starting points with a six-leg path", withSix === triangles, `${withSix} of ${triangles}`);
  check("every six-leg path repeats the same six legs", repeat === repeatTried && repeatTried > 3000, `${repeat} of ${repeatTried}`);
  check("the core sees the return where the exact tracer does (within 3 pixels)", sixOk === repeatTried, `${sixOk} of ${repeatTried}`);
  check("in a six-leg path every leg meets its side at angle A, B or C", anglesOk === anglesTried, `${anglesOk} of ${anglesTried}`);
  check("no acute path comes home in fewer than 6 legs", otherSmall === 0, String(otherSmall));
  check("but not every starting point gives six legs (some do not close)", sixStarts < starts, `${sixStarts} of ${starts}`);
}

/* ------- the start at the foot of the altitude: the orthic triangle itself */

{
  let tried = 0, three = 0;
  for (let k = 0; k < 300; k++) {
    const A = 35 + rand() * 50, Cc = 35 + rand() * 50;
    if (180 - A - Cc < 35 || 180 - A - Cc > 85) continue;
    const P = triangle(A, Cc, 0);
    // foot of the altitude from P2 on side P0P1
    const f = footOf([P[2].x, P[2].y], [P[0].x, P[0].y], [P[1].x, P[1].y]);
    const t = (f[0] - P[0].x) / (P[1].x - P[0].x);
    tried++;
    const h = homeAfter(ray(P, t, 12).pts);
    if (h === 3) three++;
  }
  check("started at the foot of the altitude the ball runs round the orthic triangle (3 legs)", tried > 50 && three === tried, `${three} of ${tried}`);
}

/* ------------------------------------------------ 6. obtuse: 18, "9" and 7 */

{
  const found = {};
  let tried = 0;
  const grid = [];
  for (let Cc = 100; Cc <= 170; Cc += 2) for (let A = 2; A < 180 - Cc; A += 3) grid.push([A, Cc]);
  grid.push([27, 111]);
  for (const [A, Cc] of grid)
    for (let rot = 0; rot < 3; rot++) {
      const P = triangle(A, Cc, rot);
      if (C.kind(stateOf(P, 0.5)) !== "obtuse") continue;
      for (let j = 1; j < 80; j++) {
        tried++;
        const cy = cycle(ray(P, j / 80, 36).pts);
        if (cy && cy[1] > 2) found[cy[1]] = (found[cy[1]] || 0) + 1;
      }
    }
  check("the obtuse grid is large", tried > 20000, String(tried));
  check("an obtuse triangle has a closed path of 18 legs", (found[18] || 0) > 0, JSON.stringify(found));
  check("an obtuse triangle has a closed path of 14 legs", (found[14] || 0) > 0, JSON.stringify(found));
  check("no closed path of 9 legs turned up in the obtuse grid", !found[9], JSON.stringify(found));
  check("no closed path of 7 legs turned up in the obtuse grid", !found[7], JSON.stringify(found));
  check("no obtuse path closes after 6 legs", !found[6], JSON.stringify(found));
}

/* ------------------------------------------- 7. when the applet stops the ball */

{
  let sound = 0, soundTried = 0, backOk = 0, backTried = 0, prefixOk = 0, prefixTried = 0;
  const key = (p) => Math.trunc(Math.floor(p.x + 0.5) / 2) + "," + Math.trunc(Math.floor(p.y + 0.5) / 2);
  for (let k = 0; k < 2000; k++) {
    const s = C.withN(C.withT(randomState(), 0.05 + 0.9 * rand()), 100);
    if (C.kind(s) === "flat") continue;
    const t = C.trace(s);
    soundTried++;
    const bins = t.points.map(key);
    const last = bins[bins.length - 1];
    const earlier = bins.slice(0, -1);
    const distinct = new Set(earlier).size === earlier.length;
    // "revisit": every point but the last is new, and the last one is old;
    // "limit": 100 new points; "stuck": the ball found no side
    if (t.reason === "revisit" ? distinct && earlier.includes(last)
      : t.reason === "limit" ? distinct && !earlier.includes(last) && t.legs === 100
        : t.reason === "stuck" ? distinct : false) sound++;
    // with Stop at beginning the path is a prefix of the same ball's long path
    const u = C.trace(Object.assign({}, s, { stopAtStart: true }));
    prefixTried++;
    let same = true;
    for (let i = 0; i < Math.min(u.points.length, t.points.length); i++)
      if (Math.hypot(u.points[i].x - t.points[i].x, u.points[i].y - t.points[i].y) > 1e-9) same = false;
    if (same) prefixOk++;
    backTried++;
    const o = C.startPoint(s), e = u.points[u.points.length - 1];
    if (u.reason === "back") {
      const near = u.points.slice(1, -1).every((p) => Math.hypot(p.x - o.x, p.y - o.y) >= C.BACK_TOL);
      if (Math.hypot(e.x - o.x, e.y - o.y) < C.BACK_TOL && near) backOk++;
    } else if (u.reason === "limit" || u.reason === "stuck") {
      // never home: no point of the path (but the start) is within 3 pixels of the start
      if (u.points.slice(1).every((p) => Math.hypot(p.x - o.x, p.y - o.y) >= C.BACK_TOL)) backOk++;
    }
  }
  check("without Stop at beginning the ball stops exactly when it revisits a 2-pixel bin", sound === soundTried, `${sound} of ${soundTried}`);
  check("Stop at beginning follows the same path", prefixOk === prefixTried, `${prefixOk} of ${prefixTried}`);
  check("with Stop at beginning the ball stops only when home within 3 pixels", backOk === backTried, `${backOk} of ${backTried}`);
  const s = C.withN(C.start(), 100);
  const a = C.trace(Object.assign({}, s, { stopAtStart: true }));
  equal("the default triangle: Stop at beginning ends home after 6 legs", [a.legs, a.reason], [6, "back"]);
  equal("period() finds the 6", C.period(s, 50), 6);
}

/* ---------------------------------------------------- 8. the kind of triangle */

{
  let bad = 0, n = 0;
  for (let k = 0; k < 3000; k++) {
    const s = randomState();
    const k0 = C.kind(s);
    if (k0 === "flat") continue;
    const P = s.pts;
    const d = (i, j) => Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
    const sq = [d(1, 2) ** 2, d(2, 0) ** 2, d(0, 1) ** 2].sort((x, y) => x - y);
    const diff = sq[2] - sq[0] - sq[1];
    const want = Math.abs(diff) < 1e-9 ? "right" : diff > 0 ? "obtuse" : "acute";
    n++;
    if (want !== k0) bad++;
  }
  check("kind() agrees with a^2 + b^2 against c^2", bad === 0, `${bad} of ${n}`);
  const flat = C.withVertex(C.withVertex(C.withVertex(C.start(), 0, { x: 50, y: 50 }), 1, { x: 100, y: 100 }), 2, { x: 150, y: 150 });
  equal("three corners in a line are flat", C.kind(flat), "flat");
  const t = C.trace(flat);
  check("a flat triangle does not hang or throw", t.legs <= 8);
}

done("tri-billiard");
