#!/usr/bin/env node
"use strict";

/*
 * Logic test for simpson/simpson-core.js.
 *
 *   node porting/check-simpson.mjs
 *
 * Two independent transcriptions of SimpsonCanvas.DrawPerp are compared over a
 * grid of triangles and positions for P, plus random drawings: the core uses
 * GeoSDoub's bisector intersection and a projection coefficient, the reference
 * here solves the equal-distance equations with Cramer's rule and projects with
 * a unit vector. Then each claim on the cut-the-knot page is tested, with the
 * page's over-statements corrected to what is actually true:
 *   - the pedal feet are collinear exactly when P is ON the circumcircle, but
 *     the applet draws its red circle and extended line for the whole 1-unit
 *     band |Dist(P,O) − r| < 1, where the feet are not yet collinear;
 *   - angles such as ∠APC = ∠B and the ∠A'PC = … = ∠AB'C' chain hold only as
 *     directed angles mod 180°, so as ordinary angles they are equal OR
 *     supplementary (their sum is 180° on one of the two arcs);
 *   - the extended Simson line is clipped to one pair of opposite edges of the
 *     400×250 canvas (left/right OR top/bottom), never to all four sides.
 * The three cyclic quadrilaterals and the converse about three concurrent
 * circles are verified too. The sqrt(0.1) foot snap is kept as a stated quirk.
 * For the pure-geometry sweeps the state is built directly (place) because
 * SimpsonCore.compute works on any points, while start/withPoint keep the
 * draggable points inside the canvas like the applet's PointIsEligible.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("simpson/simpson-core.js", "SimpsonCore");

const TAU = 2 * Math.PI;
const near = (a, b, eps = 1e-7) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const ptOn = (center, r, a) => ({ x: center.x + r * Math.cos(a), y: center.y + r * Math.sin(a) });
const hyp = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const norm = (a) => { let t = a % TAU; if (t < 0) t += TAU; return t; };

/** Unsigned angle vp-vq at v, in radians. */
function angle(v, p, q) {
  const a = { x: p.x - v.x, y: p.y - v.y };
  const b = { x: q.x - v.x, y: q.y - v.y };
  const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
  if (n === 0) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / n)));
}

/*
 * Directed-angle equality modulo 180 degrees. The page's proof uses directed
 * angles: two of its ordinary unsigned angles are equal mod PI when they are
 * equal OR supplementary (a + b = PI). On one arc cut off by AC the ordinary
 * angles match; on the other they sum to 180 degrees. (The old expression
 * min(|a−b|, |PI−|a−b||) only spotted the equal case and wrongly reported a
 * large error for a supplementary pair.)
 */
function modPiError(a, b) {
  return Math.min(Math.abs(a - b), Math.abs(a + b - Math.PI));
}

/* A state with the four points exactly as given (no canvas clamp): compute is
 * pure geometry, while start/withPoint keep draggable points inside the board
 * like the applet's PointIsEligible. Theorem sweeps use place(). */
const place = (A, B, C, P) => ({ A, B, C, P });

/* ------------------------------------------------------------------------- *
 * Second, independent transcription of the applet's geometry. Nothing below
 * calls a function from the core.
 * ------------------------------------------------------------------------- */
const Ref = (() => {
  // Circumcentre by the equal-distance equations 2(b−a)·O = |b|²−|a|²,
  // 2(c−a)·O = |c|²−|a|², solved with Cramer's rule (not bisector intersection).
  function circle(a, b, c) {
    const p = 2 * (b.x - a.x), q = 2 * (b.y - a.y);
    const s = b.x * b.x + b.y * b.y - a.x * a.x - a.y * a.y;
    const u = 2 * (c.x - a.x), v = 2 * (c.y - a.y);
    const w = c.x * c.x + c.y * c.y - a.x * a.x - a.y * a.y;
    const det = p * v - u * q;
    if (Math.abs(det) < 1e-12) return { x: NaN, y: NaN, r: NaN };
    const o = { x: (s * v - w * q) / det, y: (p * w - u * s) / det };
    const r = (Math.hypot(o.x - a.x, o.y - a.y)
      + Math.hypot(o.x - b.x, o.y - b.y)
      + Math.hypot(o.x - c.x, o.y - c.y)) / 3;
    return { x: o.x, y: o.y, r };
  }

  // Projection through a unit direction vector, with the same snap as
  // GeoSDoub.NearestPoint (SqDist(A,P) < 0.1 gives P back).
  function foot(p, x, y) {
    if ((x.x - p.x) ** 2 + (x.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
    const dx = y.x - x.x, dy = y.y - x.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return { x: x.x, y: x.y };
    const along = ((p.x - x.x) * dx + (p.y - x.y) * dy) / len;
    return { x: x.x + (dx / len) * along, y: x.y + (dy / len) * along };
  }

  function compute(state) {
    const { A, B, C, P } = state;
    const o = circle(A, B, C);
    const f = [foot(P, B, C), foot(P, C, A), foot(P, A, B)];
    const on = Math.abs(Math.hypot(P.x - o.x, P.y - o.y) - o.r) < 1;
    return { o, f, on };
  }
  return { circle, foot, compute };
})();

/* ----------------------------------------------------------- 1. the opening */

{
  const s = C.start();
  const names = ["A", "B", "C"];
  const angles = names.map((n) => Math.atan2(s[n].y - 125, s[n].x - 200));
  check("the three vertices use the applet's −1.6, −4 and −0.2 radians",
    angles.every((a, i) => near(norm(a), norm(C.START_ANGLES[names[i]]), 1e-9)));
  check("the radius is min(400,250)/3 with integer division",
    near(C.dist(s.A, { x: 200, y: 125 }), 83, 1e-9));
  check("P opens at the centroid of ABC, not on the circle",
    near(s.P.x, (s.A.x + s.B.x + s.C.x) / 3, 1e-9)
    && near(s.P.y, (s.A.y + s.B.y + s.C.y) / 3, 1e-9)
    && C.compute(s).onCircle === false);
  check("all three panel switches start unticked",
    s.showNames === false && s.showPerps === false && s.showPedal === false);
  check("an illustration has no result before it is explored", C.result(s) === null);
  check("the opening pedal triangle is not a line", Math.abs(C.lineError(s)) > 1e-2);
  const moved = C.withPoint(s, "P", { x: 280, y: 125 });
  check("moving a point finishes the exploration", C.result(moved) === "done" && moved.moves === 1);
  check("a switch also finishes the exploration", C.result(C.withOption(s, "showPedal", true)) === "done");
  check("reset returns to an unexplored picture", C.result(C.start()) === null);
  check("unknown points and switches are ignored",
    C.withPoint(s, "Q", { x: 1, y: 2 }) === s && C.withOption(s, "showExtra", true) === s);
  check("a dragged point stays inside the viewBox", (() => {
    const p = C.withPoint(s, "A", { x: -500, y: 999 }).A;
    return p.x === C.EDGE && p.y === C.VIEW.height - C.EDGE;
  })());
  check("options are booleans in both directions", (() => {
    let t = C.start();
    for (const key of C.OPTION_KEYS) {
      t = C.withOption(t, key, true);
      if (t[key] !== true) return false;
      t = C.withOption(t, key, false);
      if (t[key] !== false) return false;
    }
    return true;
  })());
}

/* -------------------------- 2. the two transcriptions, over the whole space */

{
  const rnd = rng(20261104);
  const cases = [];
  // A systematic sweep: eight rotations of a well-spaced triangle, P all the
  // way round and at six distances from the circle (on it, inside the 1-unit
  // band, and outside it). Each case remembers its dr so the exact-circle and
  // band-only drawings can be told apart. Then 400 wholly random drawings.
  for (let k = 0; k < 8; k++) {
    const base = (k * TAU) / 8;
    const A = ptOn({ x: 200, y: 125 }, 83, base);
    const B = ptOn({ x: 200, y: 125 }, 83, base + 2.1);
    const Cc = ptOn({ x: 200, y: 125 }, 83, base + 4.3);
    const o = Ref.circle(A, B, Cc);
    for (let i = 0; i < 36; i++) {
      const a = (i * TAU) / 36;
      for (const dr of [0, 0.2, 0.9, 1.1, 4, -4]) {
        cases.push({ s: C.start({ A, B, C: Cc, P: ptOn(o, o.r + dr, a) }), dr });
      }
    }
  }
  for (let i = 0; i < 400; i++) {
    cases.push({
      s: C.start({
        A: { x: 30 + rnd() * 340, y: 20 + rnd() * 210 },
        B: { x: 30 + rnd() * 340, y: 20 + rnd() * 210 },
        C: { x: 30 + rnd() * 340, y: 20 + rnd() * 210 },
        P: { x: 30 + rnd() * 340, y: 20 + rnd() * 210 },
      }),
      dr: null,
    });
  }

  let circleErr = 0, footErr = 0, bandMismatch = 0;
  let linesCompared = 0, badLines = 0;
  let exactCount = 0, exactErr = 0, bandOnly = 0, bandMin = Infinity;
  for (const { s, dr } of cases) {
    const mine = C.compute(s), ref = Ref.compute(s);
    circleErr = Math.max(circleErr, Math.abs(mine.circle.x - ref.o.x), Math.abs(mine.circle.y - ref.o.y), Math.abs(mine.circle.r - ref.o.r));
    for (let i = 0; i < 3; i++) {
      footErr = Math.max(footErr, hyp(mine.feet[i], ref.f[i]));
    }
    if (mine.onCircle !== ref.on) bandMismatch++;
    if (mine.onCircle) {
      linesCompared++;
      if (!mine.simson || mine.simson.length !== 2
        || !mine.simson.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) {
        badLines++;
      } else if (dr !== null) {
        // Only exactly on the circle are all three feet collinear, so only
        // there does the extended line run through C' as well as A' and B'.
        const le = Math.abs(C.lineError(s));
        if (dr === 0) { exactCount++; exactErr = Math.max(exactErr, le); }
        else { bandOnly++; bandMin = Math.min(bandMin, le); }
      }
    }
  }
  check(`circumcentre and radius match the second transcription in all ${cases.length} drawings`, circleErr < 1e-6, `max error ${circleErr}`);
  check(`all three feet match the second transcription in all ${cases.length} drawings`, footErr < 1e-6, `max error ${footErr}`);
  check("the |Dist(P,O) − r| < 1 test agrees everywhere", bandMismatch === 0, `${bandMismatch} mismatches`);
  check(`the extended line is drawn in every one of the ${linesCompared} drawings the applet flags as on-circle (the 1-unit band)`, linesCompared > 500 && badLines === 0, `bad ${badLines}`);
  check(`the three feet are collinear (the Simson line runs through all of them) at all ${exactCount} exact-circle points`, exactCount > 200 && exactErr < 1e-6, `max ${exactErr}`);
  check(`inside the 1-unit band but off the circle the applet still draws a line though the ${bandOnly} feet are NOT collinear`, bandOnly > 500 && bandMin > 1e-3, `min ${bandMin}`);
}

/* ------------------------- 3. the page's central iff claim, swept densely */

{
  const rnd = rng(77001);
  const tris = [];
  for (let k = 0; k < 18; k++) {
    const base = (k * TAU) / 18;
    const A = ptOn({ x: 200, y: 125 }, 83, base);
    const B = ptOn({ x: 200, y: 125 }, 83, base + 2.0);
    const Cc = ptOn({ x: 200, y: 125 }, 83, base + 4.1);
    tris.push([A, B, Cc]);
  }
  for (let i = 0; i < 30; i++) {
    tris.push([
      { x: 50 + rnd() * 300, y: 25 + rnd() * 200 },
      { x: 50 + rnd() * 300, y: 25 + rnd() * 200 },
      { x: 50 + rnd() * 300, y: 25 + rnd() * 200 },
    ]);
  }
  let onCases = 0, offCases = 0, onMax = 0, offMin = Infinity;
  let bandBetween = 0, farOutside = 0, badBandLine = 0, badFarLine = 0, badOnLine = 0;
  for (const [A, B, Cc] of tris) {
    const o = Ref.circle(A, B, Cc);
    if (!Number.isFinite(o.r) || o.r < 20 || o.r > 500) continue;
    const vertexAngles = [A, B, Cc].map((p) => norm(Math.atan2(p.y - o.y, p.x - o.x)));
    for (let i = 0; i < 32; i++) {
      const a = (i * TAU) / 32;
      // Keep the foot-snap zone near a vertex out of the theorem sweep.
      if (vertexAngles.some((v) => {
        const d = Math.abs(norm(a) - v);
        return Math.min(d, TAU - d) < 0.08;
      })) continue;
      const s1 = place(A, B, Cc, ptOn(o, o.r, a));
      const d1 = C.compute(s1);
      onCases++;
      onMax = Math.max(onMax, Math.abs(C.lineError(s1)));
      if (!d1.onCircle || !d1.simson) badOnLine++;
      for (const dr of [-0.5, 0.5]) {
        const s2 = place(A, B, Cc, ptOn(o, o.r + dr, a));
        const d2 = C.compute(s2);
        bandBetween++;
        if (!d2.onCircle || Math.abs(C.lineError(s2)) < 1e-3) badBandLine++;
      }
      for (const dr of [-6, 6]) {
        const s3 = place(A, B, Cc, ptOn(o, o.r + dr, a));
        const d3 = C.compute(s3);
        offCases++;
        farOutside++;
        offMin = Math.min(offMin, Math.abs(C.lineError(s3)));
        if (d3.onCircle || d3.simson) badFarLine++;
      }
    }
  }
  check(`compute reports the on-circle drawing (circle + line) at all ${onCases} points of the circumcircle`, badOnLine === 0, `${badOnLine} misses`);
  check(`pedal feet are collinear for all ${onCases} points on the circumcircle`, onMax < 1e-8, `max |area|/R ${onMax}`);
  check(`pedal feet are NOT collinear for all ${offCases} points off the circle`, offMin > 1e-3, `min |area|/R ${offMin}`);
  check(`the applet draws a line in all ${bandBetween} points inside its 1-unit band, off the exact circle`, badBandLine === 0 && bandBetween > 500, `${badBandLine} misses`);
  check("a point 6 units off the circle never draws a Simson line", badFarLine === 0 && farOutside === offCases);
  const startErr = Math.abs(C.lineError(C.start()));
  check("the opening point P at the centroid makes a real pedal triangle", startErr > 1e-2);
}

/* ------------------------- 4. the page's angle chain and cyclic quads */

{
  let sameArc = 0, otherArc = 0;
  let apcEq = 0, apcSupp = 0, feetEq = 0, feetSupp = 0;
  let maxApc = 0, maxFeet = 0, maxQuad = 0, maxChain = 0;
  const A = ptOn({ x: 200, y: 125 }, 83, -1.6);
  const B = ptOn({ x: 200, y: 125 }, 83, -4.0);
  const Cc = ptOn({ x: 200, y: 125 }, 83, -0.2);
  const o = Ref.circle(A, B, Cc);
  const vertexAngles = [A, B, Cc].map((p) => norm(Math.atan2(p.y - o.y, p.x - o.x)));
  // B and P are on the same arc cut off by AC exactly when the inscribed
  // angles APC and ABC are equal rather than supplementary.
  const bAngle = norm(Math.atan2(B.y - o.y, B.x - o.x));
  const aAngle = norm(Math.atan2(A.y - o.y, A.x - o.x));
  const cAngle = norm(Math.atan2(Cc.y - o.y, Cc.x - o.x));
  const arcAC = (t) => t > Math.min(aAngle, cAngle) && t < Math.max(aAngle, cAngle);
  for (let i = 0; i < 72; i++) {
    const t = (i * TAU) / 72;
    if (vertexAngles.some((v) => Math.min(Math.abs(norm(t) - v), TAU - Math.abs(norm(t) - v)) < 0.08)) continue;
    const P = ptOn(o, o.r, t);
    const s = C.start({ A, B, C: Cc, P });
    const [Ap, Bp, Cp] = C.compute(s).feet;
    const abc = angle(B, A, Cc), apc = angle(P, A, Cc);
    const aPcP = angle(P, Ap, Cp);
    const aPc = angle(P, Ap, Cc), apCp = angle(P, A, Cp);
    const aBpC = angle(Bp, Ap, Cc), abpCp = angle(Bp, A, Cp);
    const sameSide = arcAC(bAngle) === arcAC(norm(t));
    if (sameSide) { sameArc++; maxApc = Math.max(maxApc, modPiError(apc, abc)); }
    else { otherArc++; maxApc = Math.max(maxApc, Math.abs(apc + abc - Math.PI)); }
    maxFeet = Math.max(maxFeet, modPiError(apc, aPcP));
    maxChain = Math.max(maxChain,
      modPiError(aPc, apCp), modPiError(aPc, aBpC), modPiError(apCp, abpCp),
      modPiError(aBpC, abpCp));
    if (Math.abs(aBpC - abpCp) < 1e-6) feetEq++; else feetSupp++;
    if (Math.abs(apc - abc) < 1e-6) apcEq++; else apcSupp++;
    // The three cyclic quadrilaterals named on the page.
    for (const [x, y, z] of [[Ap, B, Cp], [Ap, Bp, Cc], [A, Bp, Cp]]) {
      const q = Ref.circle(x, y, z);
      maxQuad = Math.max(maxQuad, Math.abs(hyp(P, q) - q.r) / q.r);
    }
  }
  check("both arcs cut off by AC were sampled", sameArc > 5 && otherArc > 5, `${sameArc}/${otherArc}`);
  check("∠APC = ∠B on one arc and their sum is 180° on the other", maxApc < 1e-7, `max error ${maxApc}`);
  check(`the ordinary ∠APC = ∠B equality really fails for ${apcSupp} positions`, apcSupp > 0 && apcEq > 0);
  check("∠APC = ∠A'PC' for every sampled P on the circle", maxFeet < 1e-7, `max error ${maxFeet}`);
  check("∠A'PC = ∠APC' = ∠A'B'C = ∠AB'C' modulo 180°", maxChain < 1e-7, `max error ${maxChain}`);
  check(`the page's ordinary ∠A'B'C = ∠AB'C' fails for ${feetSupp} positions; they are supplements`, feetEq > 0 && feetSupp > 0);
  check("P lies on the circumcircles of A'BC', A'B'C and AB'C'", maxQuad < 1e-7, `max residual ${maxQuad}`);
}

/* ---------------- 5. the page's converse about three concurrent circles */

{
  // Circle through three points, with a centre found by a different formula
  // from the core's (a 3x3 determinant for the circumcircle).
  function circle3(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-12) return null;
    return {
      x: ((a.x ** 2 + a.y ** 2) * (b.y - c.y) + (b.x ** 2 + b.y ** 2) * (c.y - a.y) + (c.x ** 2 + c.y ** 2) * (a.y - b.y)) / d,
      y: ((a.x ** 2 + a.y ** 2) * (c.x - b.x) + (b.x ** 2 + b.y ** 2) * (a.x - c.x) + (c.x ** 2 + c.y ** 2) * (b.x - a.x)) / d,
    };
  }
  // The two intersections of two circles; pick the one that is not the common
  // point P. Standard radical-axis construction, independent of the core.
  function otherIntersection(c1, r1, c2, r2, P) {
    const d = hyp(c1, c2);
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    if (h2 < 0) return null;
    const ux = (c2.x - c1.x) / d, uy = (c2.y - c1.y) / d;
    const base = { x: c1.x + a * ux, y: c1.y + a * uy };
    const h = Math.sqrt(h2);
    const one = { x: base.x - h * uy, y: base.y + h * ux };
    const two = { x: base.x + h * uy, y: base.y - h * ux };
    return hyp(one, P) < hyp(two, P) ? two : one;
  }
  const rnd = rng(99311);
  let cases = 0, worstQ = 0, worstCenters = 0;
  for (let i = 0; i < 60; i++) {
    const P = { x: 40 + rnd() * 320, y: 20 + rnd() * 210 };
    const yLine = 30 + rnd() * 190;
    const Qs = [40 + rnd() * 60, 140 + rnd() * 60, 250 + rnd() * 55]
      .map((x) => ({ x, y: yLine }));
    const pairs = [[0, 1], [1, 2], [0, 2]];
    const circles = pairs.map(([j, k]) => {
      const o = circle3(P, Qs[j], Qs[k]);
      return o && { o, r: hyp(o, P) };
    });
    if (circles.some((c) => !c)) continue;
    const others = pairs.map(([j, k], idx) => {
      const other = otherIntersection(circles[idx].o, circles[idx].r,
        circles[(idx + 1) % 3].o, circles[(idx + 1) % 3].r, P);
      return other;
    });
    // Pick pairwise others consistently: circle0∩circle1→Q2 etc. is not the
    // labelling used above, so check that the three recovered points are the
    // three chosen Q's in some order and lie on one line.
    if (others.some((q) => !q)) continue;
    const matched = others.every((q) => Qs.some((Q) => hyp(q, Q) < 1e-5));
    if (!matched) continue;
    const cross = (others[1].x - others[0].x) * (others[2].y - others[0].y)
      - (others[1].y - others[0].y) * (others[2].x - others[0].x);
    worstQ = Math.max(worstQ, Math.abs(cross) / 10000);
    const centerCircle = circle3(circles[0].o, circles[1].o, circles[2].o);
    if (!centerCircle) continue;
    const r = hyp(centerCircle, circles[0].o);
    worstCenters = Math.max(worstCenters, Math.abs(hyp(P, centerCircle) - r) / r);
    cases++;
  }
  check(`the recovered intersections were collinear in ${cases} concurrent-circle drawings`, cases > 10 && worstQ < 1e-6, `max ${worstQ}`);
  check("their three centres and the common point are concyclic", worstCenters < 1e-8, `max residual ${worstCenters}`);
}

/* ------------------------------- 6. the applet's own quirks, kept faithfully */

{
  const s = C.start();
  // GeoSDoub.NearestPoint returns P itself within sqrt(0.1) of a side's first
  // endpoint: here the foot on BC when P is essentially at B.
  const snapped = C.withPoint(s, "P", { x: s.B.x + 0.1, y: s.B.y });
  check("a foot snaps to P near a side's first endpoint (applet quirk)",
    C.compute(snapped).feet[0].x === snapped.P.x && C.compute(snapped).feet[0].y === snapped.P.y);
  // Within 1 unit of the circle the applet draws the red circle and the
  // extended Simson line even though the feet are not yet exactly collinear.
  const o = C.compute(s).circle;
  const nearP = C.withPoint(s, "P", ptOn(o, o.r + 0.6, 0.3));
  const d = C.compute(nearP);
  check("a point 0.6 units off the circle still gets the Simson line (1-unit band)",
    d.onCircle && !!d.simson && Math.abs(C.lineError(nearP)) > 1e-4);
  const farP = C.withPoint(s, "P", ptOn(o, o.r + 1.6, 0.3));
  check("at 1.6 units off, the pedal triangle is drawn instead",
    !C.compute(farP).onCircle && C.compute(farP).simson === null);
  check("the extended line is clipped edge-to-edge across the 400×250 board", (() => {
    const ends = C.compute(nearP).simson;
    const W = C.VIEW.width, H = C.VIEW.height;
    if (!ends || ends.length !== 2 || !ends.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return false;
    const xEdge = (p) => near(p.x, 0) || near(p.x, W);
    const yEdge = (p) => near(p.y, 0) || near(p.y, H);
    // DoubLine.SetBounds draws the segment from one edge to the opposite edge:
    // both ends lie on the boundary, on the SAME pair of opposite edges
    // (left/right OR top/bottom) — never one of each.
    return ends.every((p) => xEdge(p) || yEdge(p))
      && ((xEdge(ends[0]) && xEdge(ends[1])) || (yEdge(ends[0]) && yEdge(ends[1])))
      && hyp(ends[0], ends[1]) > 1;
  })());
}

done("simpson");
