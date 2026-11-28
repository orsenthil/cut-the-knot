#!/usr/bin/env node
"use strict";

/*
 * Logic test for mirabilis/mirabilis-core.js.
 *
 *   node porting/check-mirabilis.mjs
 *
 * The applet's own LogSpiral.UpdateConstants and Draw/DrawOneTurn bytecodes
 * are transcribed a second time below, straight from javap, and compared
 * with the core over a grid of centres, radii and directions: constants,
 * sampled line segments, turn counts and stop radius. The page's claims are
 * checked separately: the curve through the dragged point is unchanged or
 * rotated (over a grid of moves along the curve), two spirals with a shared
 * centre are rotations of one another, and their *drawn* segments overlap
 * where they are sampled densely (near the centre). The applet's r=0 and
 * r=1 edge cases are checked too.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("mirabilis/mirabilis-core.js", "MirabilisCore");
const TWO_PI = 6.283185307179586;
const EIGHT_PI = 25.132741228718345;
const close = (a, b, tol = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const samePoint = (p, q, tol = 1e-9) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* -------- second transcription: javap -p -c LogSpiral.class, no shortcuts -- */

function appletUpdateConstants(ox, oy, px, py, w, h) {
  const dx = px - ox, dy = py - oy;                   // 0..31
  const r = Math.sqrt(dx * dx + dy * dy);             // 32..42
  if (r === 0) return null;                           // 44..51: early return
  let phi0 = Math.acos(dx / r);                       // 52..59
  if (dy < 0) phi0 = TWO_PI - phi0;                   // 61..73
  const a = 1.1;
  const K = r / Math.pow(a, EIGHT_PI + phi0);         // 81..100
  const N = Math.abs(4.0 * Math.log(r));              // 103..117
  return { a, phi0, C: K, N, maxR: Math.sqrt(w * w + h * h) };
}

function appletDrawOneTurn(ox, oy, k, numPoints, turn) {
  const d2 = Math.PI / numPoints;                     // 0..9
  const d4 = Math.PI * turn;                          // 10..19
  const start = k.phi0 + d4;
  let x6 = ox + k.C * Math.pow(k.a, start) * Math.cos(start);   // 21..59
  let y6 = oy + k.C * Math.pow(k.a, start) * Math.sin(start);   // 61..99
  const segments = [];
  for (let i = 0; i <= numPoints; i++) {              // 104..281
    const phi = k.phi0 + i * d2 + d4;                 // 113..126
    const x = ox + k.C * Math.pow(k.a, phi) * Math.cos(phi);
    const y = oy + k.C * Math.pow(k.a, phi) * Math.sin(phi);
    const r2 = (x - ox) * (x - ox) + (y - oy) * (y - oy);       // 188..231
    if (r2 > 4.0) segments.push([Math.round(x6), Math.round(y6), Math.round(x), Math.round(y)]);
    x6 = x; y6 = y;
  }
  const endR = Math.sqrt((x6 - ox) * (x6 - ox) + (y6 - oy) * (y6 - oy)); // 284..330
  return { segments, endR };
}

/* Draw: NumOfPoints = (int)N, then round(N * 1.16^turn) until r >= MaxR. */
function appletDraw(ox, oy, k) {
  let numPoints = Math.trunc(k.N);
  let d = k.N, turn = 0;
  const segments = [], counts = [];
  for (let guard = 0; guard < 5000; guard++) {
    const one = appletDrawOneTurn(ox, oy, k, numPoints, turn);
    for (const s of one.segments) segments.push(s);
    counts.push(numPoints);
    if (one.endR >= k.maxR) return { segments, counts, turns: turn + 1, endR: one.endR };
    turn++;
    d *= 1.16;
    numPoints = Math.round(d);
  }
  return { segments, counts, turns: turn, endR: NaN };
}

/* Point-to-segment distance, for checking that the two drawings overlap. */
function distToSegment(p, s) {
  const a = { x: s[0], y: s[1] }, b = { x: s[2], y: s[3] };
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}
const rotate = (p, c, angle) => ({
  x: c.x + (p.x - c.x) * Math.cos(angle) - (p.y - c.y) * Math.sin(angle),
  y: c.y + (p.x - c.x) * Math.sin(angle) + (p.y - c.y) * Math.cos(angle),
});

const centres = [{ x: 200, y: 200 }, { x: 120, y: 250 }, { x: 280, y: 160 }];
const radii = [2, 5, 21.945305979171575, 50, 120, 180];
const angles = [0, 0.4, 1.2, Math.PI / 2, 2.7, Math.PI, 3.9, 4.8, 5.7];
const configurations = [];
for (const center of centres) for (const r of radii) for (const a of angles) {
  configurations.push({ center, point: { x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) } });
}

/* -------------------------------------------------- 1. start and constants */

{
  const s = C.start();
  equal("the applet's growth per radian is 1.1", C.A, 1.1);
  equal("the applet's sample growth is 1.16", C.T, 1.16);
  equal("the constructor's scale is 2", C.C0, 2);
  equal("the constructor's phase is 2*pi", C.BASE_PHI, TWO_PI);
  equal("the point is placed 8*pi along the spiral", C.POINT_PHI, EIGHT_PI);
  equal("the applet's default canvas is 400 by 400", [s.width, s.height], [400, 400]);
  check("both spirals start at the centre of the canvas", samePoint(s.center, { x: 200, y: 200 }));
  const startR = C.POINT_PHI === EIGHT_PI ? 2 * Math.pow(1.1, EIGHT_PI) : NaN;
  check("the two control points start 2*a^(8*pi) right of O",
    samePoint(s.point, { x: 200 + startR, y: 200 }) && samePoint(s.second, s.point));
  check("the second spiral starts hidden", s.showSecond === false);
  const k = C.constants(s, "point");
  check("the starting point gives the constructor's scale C = 2", close(k.C, 2, 1e-12));
  const onCurve = C.pointAt(s, "point", k.phi0 + EIGHT_PI);
  check("the start point really lies four turns along its spiral",
    close(onCurve.r, startR, 1e-9) && samePoint(onCurve, s.point, 1e-9));
  check("this illustration has no win and no loss", C.result(s) === null);
  const fresh = C.start();
  check("reset restores the constructor state", JSON.stringify(C.reset(s)) === JSON.stringify(fresh));
  check("the diagonal cutoff is sqrt(w^2+h^2)", close(k.maxR, Math.hypot(400, 400), 1e-12));
  check("the sample gate is r^2 > 4", C.INWARD_CUTOFF2 === 4);
  check("a point outside the canvas is ignored", C.withPoint(s, "point", { x: 0, y: 200 }) === s &&
    C.withPoint(s, "point", { x: 200, y: 401 }) === s && C.withPoint(s, "second", { x: -5, y: 200 }) === s);
  const moved = C.withPoint(s, "point", { x: 260, y: 90 });
  check("an eligible drag moves only the named point", moved !== s && samePoint(moved.point, { x: 260, y: 90 }) &&
    samePoint(moved.second, s.second) && samePoint(moved.center, s.center));
  const movedCentre = C.withPoint(s, "center", { x: 150, y: 150 });
  check("moving O moves the shared centre of both spirals",
    samePoint(movedCentre.center, { x: 150, y: 150 }) &&
    samePoint(C.constants(movedCentre, "point") && movedCentre.center, { x: 150, y: 150 }));
  const polar = C.withPolar(s, "second", 90, -Math.PI / 6);
  check("the radius/phase controls place the second point at the given radius and direction",
    close(C.radius(polar.second, polar.center), 90, 1e-12) && polar.second.y < polar.center.y);
  const shown = C.withShowSecond(s, true), shownAgain = C.withShowSecond(shown, true);
  check("the checkbox only toggles visibility", shown.showSecond === true &&
    samePoint(shown.point, s.point) && samePoint(shown.second, s.second) &&
    C.withShowSecond(shown, false).showSecond === false && shownAgain === shown);
}

/* ----------------------- 2. UpdateConstants against the bytecode, exhaustively */

{
  let worstPhi = 0, worstC = 0, worstN = 0, worstR = 0, count = 0;
  for (const center of centres) for (const r of radii) for (const a of angles) {
    const p = { x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) };
    const mine = C.constantsFor(center, p, 400, 400);
    const theirs = appletUpdateConstants(center.x, center.y, p.x, p.y, 400, 400);
    if (!mine || !theirs) throw new Error("a non-degenerate configuration returned null");
    worstPhi = Math.max(worstPhi, Math.abs(mine.phi0 - theirs.phi0));
    worstC = Math.max(worstC, Math.abs(mine.C - theirs.C));
    worstN = Math.max(worstN, Math.abs(mine.N - theirs.N));
    worstR = Math.max(worstR, Math.abs(mine.radius - r));
    count++;
  }
  check(`UpdateConstants matches the bytecode in ${count} configurations`,
    worstPhi === 0 && worstC === 0 && worstN === 0 && worstR < 1e-12,
    `phi ${worstPhi}, C ${worstC}, N ${worstN}, r ${worstR}`);
  const upper = C.constantsFor({ x: 200, y: 200 }, { x: 200 + 3, y: 200 - 4 }, 400, 400);
  check("the acos fix-up puts a downward point in the second half-turn",
    upper.phi0 > Math.PI && upper.phi0 < TWO_PI && close(upper.phi0, TWO_PI - Math.acos(3 / 5)));
  const zero = { x: 200, y: 200 };
  check("a point on O leaves the old constants alone, as the bytecode's early return does",
    C.constantsFor(zero, zero, 400, 400) === null && appletUpdateConstants(200, 200, 200, 200, 400, 400) === null);
  check("the same point keeps the same scale on every canvas size", (() => {
    for (const w of [300, 400, 800]) for (const h of [200, 400, 600]) {
      const p = { x: 100 + 30 * Math.cos(0.7), y: 80 + 30 * Math.sin(0.7) };
      const a = C.constantsFor({ x: 100, y: 80 }, p, w, h);
      if (!close(a.C, C.constantsFor({ x: 100, y: 80 }, p, 400, 400).C)) return false;
      if (!close(a.maxR, Math.hypot(w, h))) return false;
    }
    return true;
  })());
}

/* ---------------------- 3. Draw/DrawOneTurn against the bytecode, exhaustively */

{
  let compared = 0, bad = "";
  for (const center of centres) for (const r of radii) for (const a of angles) {
    const p = { x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) };
    const s = C.start({ center, point: p });
    const k = C.constants(s, "point");
    const mine = C.trace(k, center);
    const theirs = appletDraw(center.x, center.y, appletUpdateConstants(center.x, center.y, p.x, p.y, 400, 400));
    compared++;
    if (JSON.stringify(mine.segments) !== JSON.stringify(theirs.segments) ||
        JSON.stringify(mine.counts) !== JSON.stringify(theirs.counts) ||
        mine.turns !== theirs.turns || !close(mine.endR, theirs.endR, 1e-9)) {
      bad = `r=${r}, a=${a}, center=${JSON.stringify(center)}`;
      break;
    }
  }
  check(`every sampled segment matches DrawOneTurn in ${compared} configurations`, bad === "", bad);
  const s = C.start();
  const t = C.trace(C.constants(s, "point"), s.center);
  check("the stop radius reaches the canvas diagonal", t.endR >= C.constants(s, "point").maxR && !t.degenerate);
  check("the sample count grows by about 1.16 each half-turn", (() => {
    for (let i = 1; i < t.counts.length; i++) {
      const ratio = t.counts[i] / t.counts[i - 1];
      if (ratio < 1.1 || ratio > 1.23) return false;
    }
    return t.counts.length > 2;
  })());
  check("drawLine's r^2 > 4 gate leaves no segment ending more than a pixel inside it", (() => {
    for (const seg of t.segments) {
      if (Math.hypot(seg[2] - s.center.x, seg[3] - s.center.y) < 1) return false;
    }
    return t.segments.length > 0;
  })());
  check("the drawing is bounded", t.segments.length < C.WIDTH * C.HEIGHT && t.turns < 100);
  check("the second spiral uses the same routine", (() => {
    const q = C.withPolar(C.withShowSecond(s, true), "second", 80, 2);
    const drawn = C.segments(q, "second");
    const theirs = appletDraw(q.center.x, q.center.y,
      appletUpdateConstants(q.center.x, q.center.y, q.second.x, q.second.y, 400, 400));
    return drawn.length > 0 && JSON.stringify(drawn) === JSON.stringify(theirs.segments);
  })());
}

/* --------------------------------- 4. the page's self-similarity claim */

{
  let n = 0, worstC = 0, worstPhi = 0;
  for (const center of centres) for (const r of [5, 21.945305979171575, 90, 180]) for (const a of angles) {
    const s = C.start({ center, point: { x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) } });
    const k = C.constants(s, "point");
    for (const delta of [-2.5, -1, -0.1, 0.1, 1, 2.5, TWO_PI]) {
      /* Walk delta radians along this very spiral: radius scales by 1.1^delta
       * and the direction advances by delta. The new point is on the same
       * curve, so the new C is the old C up to a whole turn of 1.1^(2*pi)
       * (the acos branch folds the direction back into [0, 2*pi)). */
      const phi = k.phi0 + EIGHT_PI + delta;
      const radius = k.C * Math.pow(k.A, phi);
      const moved = C.withPoint(s, "point", {
        x: center.x + radius * Math.cos(phi), y: center.y + radius * Math.sin(phi),
      });
      if (moved === s) continue; // a point outside the canvas cannot be dragged there
      const k2 = C.constants(moved, "point");
      let expected = k.phi0 + delta;
      expected = ((expected % TWO_PI) + TWO_PI) % TWO_PI;
      const wraps = Math.round((k.phi0 + delta - expected) / TWO_PI);
      worstC = Math.max(worstC, Math.abs(k2.C / k.C - Math.pow(k.A, TWO_PI * wraps)));
      worstPhi = Math.max(worstPhi, Math.abs(k2.phi0 - expected));
      n++;
    }
  }
  check(`moving the point along the curve leaves it the same curve in ${n} moves`,
    worstC < 1e-9 && worstPhi < 1e-9, `C drift ${worstC}, phase drift ${worstPhi}`);
  check("the page's exact claim is that moving the point leaves the spiral unchanged or rotated", (() => {
    const s = C.start();
    const along = C.pointAt(s, "point", C.constants(s, "point").phi0 + EIGHT_PI + 1);
    const moved = C.withPoint(s, "point", along);
    const gap = C.rotationGap({ ...s, second: moved.point });
    return Number.isFinite(gap) && Math.abs(Math.cos(gap) - 1) < 1e-12 && Math.abs(Math.sin(gap)) < 1e-12;
  })());

  /* Any two settings: r2(phi + gap) = r1(phi), where gap is the rotation. */
  let worst = 0, pairs = 0, gaps = true;
  const settings = [
    { center: centres[0], point: { x: 221.945305979171575, y: 200 } },
    { center: centres[0], point: { x: 230, y: 230 } },
    { center: centres[0], point: { x: 210, y: 150 } },
  ];
  for (let i = 0; i < settings.length; i++) for (let j = i + 1; j < settings.length; j++) {
    const s1 = C.start(settings[i]), s2 = C.start(settings[j]);
    const pair = { ...s1, second: s2.point };
    const gap = C.rotationGap(pair);
    const k1 = C.constants(s1, "point"), k2 = C.constants(s2, "point");
    const realGap = Math.log(k1.C / k2.C) / Math.log(k1.a);
    if (!close(gap, realGap)) gaps = false;
    for (let phi = 0; phi < 40; phi += 0.37) {
      const r1 = k1.C * Math.pow(k1.a, phi);
      const r2 = k2.C * Math.pow(k2.a, phi + realGap);
      worst = Math.max(worst, Math.abs(r1 - r2) / r1);
      pairs++;
    }
  }
  check("rotationGap reports the analytic phase between two spirals", gaps);
  check(`two spirals with one centre are the same curve rotated in ${pairs} samples`,
    worst < 1e-13, `worst relative radius error ${worst}`);
}

/* ----------------------- 5. the page's "spirals continue to overlap" claim */

{
  let pairs = 0, worstGap = 0, worstDist = 0, failedOverlap = 0;
  for (const center of [centres[0], centres[1]]) for (const r1 of [5, 21.945305979171575, 90]) {
    for (const r2 of [5, 30, 80, 180]) for (const a2 of [0, 1.1, 2.4, 4.0, 5.5]) {
      const s = C.start({ center, showSecond: true });
      const p1 = { x: center.x + r1, y: center.y };
      const p2 = { x: center.x + r2 * Math.cos(a2), y: center.y + r2 * Math.sin(a2) };
      const both = C.withPoint(C.withPoint(s, "point", p1), "second", p2);
      const k1 = C.constants(both, "point"), k2 = C.constants(both, "second");
      const seg1 = C.segments(both, "point"), seg2 = C.segments(both, "second");
      if (!seg1.length || !seg2.length) { failedOverlap++; continue; }
      const gap = Math.log(k1.C / k2.C) / Math.log(k1.a);
      /* Both curves start at radius 2 px and end at the diagonal, so each
       * drawn arc covers at least one full turn of the same ideal curve. */
      const start1 = Math.log(2 / k1.C) / Math.log(k1.a), end1 = Math.log(k1.maxR / k1.C) / Math.log(k1.a);
      const start2 = Math.log(2 / k2.C) / Math.log(k2.a), end2 = Math.log(k2.maxR / k2.C) / Math.log(k2.a);
      const overlap = Math.min(end1, end2) - Math.max(start1, start2);
      if (overlap < TWO_PI) failedOverlap++;
      /* Both drawings exist from radius r/a^(8*pi) outwards; with these
       * settings that is at most 16 px. In the shared band 20..45 px the
       * samples are dense, so rotating a point of one drawing by the phase
       * must land on the other drawing. */
      const band = seg1.filter((q) => {
        const d = Math.hypot(q[2] - center.x, q[3] - center.y);
        return d >= 20 && d <= 45;
      });
      if (!band.length) failedOverlap++;
      for (let i = 0; i < band.length; i += Math.max(1, Math.floor(band.length / 18))) {
        const rotated = rotate({ x: band[i][2], y: band[i][3] }, center, gap);
        let nearest = Infinity;
        for (const seg of seg2) nearest = Math.min(nearest, distToSegment(rotated, seg));
        worstDist = Math.max(worstDist, nearest);
      }
      worstGap = Math.max(worstGap, Math.abs(gap) > 1e6 ? Infinity : 0);
      pairs++;
    }
  }
  check(`both drawn spirals cover a shared turn in all ${pairs} configurations`, failedOverlap === 0,
    `${failedOverlap} pairs failed`);
  check(`rotated points of one drawing lie on the other (worst ${worstDist.toFixed(2)} px)`,
    worstDist <= 2 && Number.isFinite(worstGap));
  check("showing the second spiral does not change the first", (() => {
    const s = C.start();
    const hidden = C.segments(s, "point");
    const shown = C.segments(C.withShowSecond(s, true), "point");
    return JSON.stringify(hidden) === JSON.stringify(shown);
  })());
}

/* ------------------------------------------- 6. the applet's edge cases */

{
  const s = C.start();
  const onO = C.withPoint(s, "point", s.center);
  /* PointIsEligible allows O, so the handle lands there; UpdateConstants then
   * returns without recalculating. The port keeps the last drawing instead. */
  check("a point dropped on O keeps the drawing that was there before",
    samePoint(onO.point, s.center) && C.constants(onO, "point") === null &&
    C.trace(C.constants(onO, "point"), onO.center).segments.length === 0);
  const exactOne = C.withPoint(s, "point", { x: s.center.x + 1, y: s.center.y });
  const k = C.constants(exactOne, "point");
  check("r = 1 gives N = 0, which would spin the applet forever", k.N === 0 && C.trace(k, s.center).degenerate &&
    C.trace(k, s.center).segments.length === 0);
  const nearOne = C.withPoint(s, "point", { x: s.center.x + 1.05, y: s.center.y });
  const k2 = C.constants(nearOne, "point");
  const t2 = C.trace(k2, s.center);
  check("r just above 1 gives too few samples to draw, and the port stops safely",
    k2.N > 0 && k2.N < 1 && t2.turns > 0 && t2.turns < C.WIDTH);
  check("the domain and range of the handle names are fixed",
    JSON.stringify(C.HANDLES) === JSON.stringify(["center", "point", "second"]) &&
    C.withPoint(s, "bogus", { x: 100, y: 100 }) === s);
  check("non-finite drag coordinates are ignored",
    C.withPoint(s, "point", { x: NaN, y: 100 }) === s && C.withPolar(s, "second", NaN, 0) === s);
}

done("mirabilis");
