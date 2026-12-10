#!/usr/bin/env node
"use strict";

/*
 * Logic test for viviani-isosceles/viviani-isosceles-core.js.
 *
 *   node porting/check-viviani-isosceles.mjs
 *
 * Checked, over whole grids rather than samples:
 *  - the start position and the moves (A slides and carries the base, B
 *    and C mirror each other in the altitude from A, P is held on the
 *    base segment, and P is pulled back onto the base when the base
 *    shrinks);
 *  - the stated proposition on every combination of four heights, four
 *    half-bases and 21 positions of P on the base: PS + PT equals the
 *    altitude BT' and does not vary with P, the feet are perpendicular,
 *    the areas of ABP and ACP add to ABC and give the weighted equation
 *    AB*PS + AC*PT = AC*BT', and (away from P = B) the hint lengths
 *    PS = BS' and PT = S'T', the rectangle S'T'TP, BA'P isosceles,
 *    A' on the segment AB and S' between B and T';
 *  - the feet lie on the side segments themselves for acute-apex
 *    triangles in the grid;
 *  - the limits of the proposition: a non-isosceles triangle whose sum
 *    really does change as P moves, and P off the base segment;
 *  - Viviani's theorem for an equilateral triangle: the three side
 *    distances of every point of a barycentric grid inside or on the
 *    triangle add to the altitude, while an outside point's do not;
 *  - the final group is a second, literal transcription of the applet's
 *    Compute (feet as intersections with perpendiculars, A' as the
 *    intersection of the parallel through P with AB, S' as the
 *    intersection of BT' with PA', with the same too-close-to-B guard),
 *    compared with the core on the whole grid and on rotated isosceles
 *    triangles.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("viviani-isosceles/viviani-isosceles-core.js", "VivianiIsoscelesCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) =>
  (p === null && q === null) ||
  (p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol));
const state = (A, B, Cc, P) => ({ A: { ...A }, B: { ...B }, C: { ...Cc }, P: { ...P } });

/* ------------------------------------------- the applet's Compute, again */

/* GeoSDoub.Intersect, in the ax + by + c = 0 form; NaN when parallel. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-12) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - b2 * c1) / det,
    y: (c1 * a2 - c2 * a1) / det,
  };
}

/* A nearest point, found as the meeting of the side with the perpendicular. */
function appletFoot(P, A, B) {
  const perp = { x: P.x - (B.y - A.y), y: P.y + (B.x - A.x) };
  return appletIntersect(P, perp, A, B);
}

function appletCompute(s) {
  if (dist(s.P, s.B) < 1) return { hint: null };
  const Ap = appletIntersect(
    s.P, { x: s.P.x + (s.C.x - s.A.x), y: s.P.y + (s.C.y - s.A.y) },
    s.A, s.B,
  );
  if (!Number.isFinite(Ap.x) || !Number.isFinite(Ap.y)) return { hint: null };
  const Tp = appletFoot(s.B, s.A, s.C);
  return {
    S: appletFoot(s.P, s.A, s.B),
    T: appletFoot(s.P, s.A, s.C),
    Tp,
    Ap,
    Sp: appletIntersect(s.B, Tp, s.P, Ap),
    hint: true,
  };
}

/* -------------------------------------------------- 1. start and the moves */

{
  const s = C.start();
  equal("start position", s, {
    A: { x: 200, y: 42 }, B: { x: 338, y: 258 },
    C: { x: 62, y: 258 }, P: { x: 269, y: 258 },
  });
  check("P starts a quarter of the way from B to C", close(s.P.x, (3 * s.B.x + s.C.x) / 4, 1e-12));
  check("a fresh diagram has no result", C.result(s) === null);
  check("the starting triangle is isosceles", C.measurements(s).isosceles);
  check("every claim passes at the start", Object.values(C.claims(s)).every(Boolean),
    JSON.stringify(C.claims(s)));

  const movedA = C.withPoint(s, "A", { x: 250, y: 999 });
  equal("A slides horizontally and carries B, C and P", movedA, {
    A: { x: 250, y: 42 }, B: { x: 388, y: 258 },
    C: { x: 112, y: 258 }, P: { x: 319, y: 258 },
  });
  check("the triangle stays isosceles when A slides",
    close(dist(movedA.A, movedA.B), dist(movedA.A, movedA.C), 1e-12));

  const movedB = C.withPoint(s, "B", { x: 300, y: 999 });
  equal("B slides on the base and C mirrors it (C.x = 2*A.x - B.x)", movedB, {
    A: { x: 200, y: 42 }, B: { x: 300, y: 258 },
    C: { x: 100, y: 258 }, P: { x: 269, y: 258 },
  });

  const movedC = C.withPoint(s, "C", { x: 120, y: -5 });
  equal("C slides on the base and B mirrors it", movedC.B, { x: 280, y: 258 });

  equal("P dragged past B (the right-hand end) stops at B",
    C.withPoint(s, "P", { x: 1000, y: 0 }).P, { x: 338, y: 258 });
  equal("P dragged past C (the left-hand end) stops at C",
    C.withPoint(s, "P", { x: -100, y: 0 }).P, { x: 62, y: 258 });

  const shrunk = C.withPoint(s, "B", { x: 220, y: 258 });
  equal("shrinking the base pulls P back onto it", shrunk.P, { x: 220, y: 258 });

  const crossed = C.withPoint(s, "B", { x: 150, y: 258 });
  check("B past the middle mirrors C past the middle, P still on the base",
    close(crossed.C.x, 250, 1e-12) && crossed.P.x >= 150 && crossed.P.x <= 250);

  equal("an unknown handle name leaves the position unchanged",
    C.withPoint(s, "Z", { x: 1, y: 2 }), s);
  check("withPoint does not change the position it was given",
    s.A.x === 200 && s.B.x === 338 && s.P.x === 269);
}

/* ------------------------------------- 2. the proposition, on the whole grid */

const heights = [60, 120, 216, 320];
const halves = [35, 90, 150, 210];
let gridCount = 0;

for (const h of heights) {
  for (const half of halves) {
    const A = { x: 200, y: 42 };
    const B = { x: 200 + half, y: 42 + h };
    const Cc = { x: 200 - half, y: 42 + h };
    const sums = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const P = { x: B.x + (Cc.x - B.x) * t, y: B.y };
      const s = state(A, B, Cc, P);
      const m = C.measurements(s);
      const cl = C.claims(s);
      const tol = 1e-7 * m.scale;
      sums.push(m.lengths.sum);
      gridCount++;
      const bad = [];
      if (!cl.perpendicularFeet) bad.push("perpendicularFeet");
      if (!cl.sumEqualsAltitude) bad.push("sumEqualsAltitude");
      if (!cl.areaDecomposition) bad.push("areaDecomposition");
      if (!cl.areaEquation) bad.push("areaEquation");
      if (close(m.lengths.sum, m.lengths.BTp, tol) === false) bad.push("sum!=BTp");
      if (i > 0) { // the hint has no meaning at P = B itself
        if (!cl.hintLengths) bad.push("hintLengths");
        if (!cl.hintRectangle) bad.push("hintRectangle");
        if (!cl.baPrimeIsosceles) bad.push("baPrimeIsosceles");
        if (!cl.apOnSegment) bad.push("apOnSegment");
        if (!cl.spBetween) bad.push("spBetween");
      } else if (m.Ap !== null || m.Sp !== null) {
        bad.push("hint should be null at P=B");
      }
      if (h >= half) { // acute apex: the feet fall on the segments
        for (const key of ["SOnAB", "TOnAC", "TpOnAC"]) {
          const v = m.params[key];
          if (!(v >= -1e-9 && v <= 1 + 1e-9)) bad.push(key + " outside its segment");
        }
      }
      if (bad.length) {
        check(`grid h=${h} half=${half} t=${t}: ${bad.join(",")}`, false,
          JSON.stringify({ lengths: m.lengths, params: m.params }));
      }
    }
    const spread = Math.max(...sums) - Math.min(...sums);
    check(`h=${h} half=${half}: PS+PT does not move as P crosses the base`, spread < 1e-6,
      `spread ${spread}`);
  }
}
check(`the whole grid ran (${gridCount} positions)`, gridCount === heights.length * halves.length * 21);

/* --------------------------- 3. where the proposition stops being true */

{
  const A = { x: 150, y: 42 };
  const B = { x: 338, y: 258 };
  const Cc = { x: 62, y: 258 };
  const sums = [];
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const P = { x: B.x + (Cc.x - B.x) * t, y: B.y };
    sums.push(C.measurements(state(A, B, Cc, P)).lengths.sum);
  }
  check("without AB = AC the sum really changes as P moves",
    Math.max(...sums) - Math.min(...sums) > 10,
    `sums ${sums.join(", ")}`);
  const mid = state(A, B, Cc, { x: 200, y: 258 });
  const cl = C.claims(mid);
  check("a non-isosceles triangle fails sumEqualsAltitude", cl.sumEqualsAltitude === false);
  check("a non-isosceles triangle fails PS = BS'", cl.hintLengths === false);
  check("a non-isosceles triangle fails BA'P isosceles", cl.baPrimeIsosceles === false);
  check("the area split itself still holds off the isosceles case", cl.areaDecomposition === true);

  const iso = C.start();
  const offBase = state(iso.A, iso.B, iso.C, { x: iso.B.x + (iso.C.x - iso.B.x) * 1.5, y: iso.B.y });
  const mOff = C.measurements(offBase);
  check("P beyond the base is not 'on the base'", mOff.onBase === false);
  check("off the base segment the unsigned sum is not the altitude",
    Math.abs(mOff.lengths.sum - mOff.lengths.BTp) > 10);
  check("off the base the area decomposition claim is not made",
    C.claims(offBase).areaDecomposition === false);
}

/* ------------------------------------------- 4. Viviani's equilateral case */

{
  const hgt = 140 * Math.sqrt(3);
  const A = { x: 200, y: 40 };
  const B = { x: 60, y: 40 + hgt };
  const Cc = { x: 340, y: 40 + hgt };
  const tri = { A, B, C: Cc };
  const altitude = C.distToLine(A, B, Cc);
  let worst = 0;
  let n = 0;
  for (let i = 0; i <= 20; i++) {
    for (let j = 0; j <= 20 - i; j++) {
      const u = i / 20, v = j / 20, w = 1 - u - v;
      const Q = {
        x: u * A.x + v * B.x + w * Cc.x,
        y: u * A.y + v * B.y + w * Cc.y,
      };
      worst = Math.max(worst, Math.abs(C.sideDistanceSum(tri, Q) - altitude));
      n++;
    }
  }
  check(`all ${n} grid points inside or on the equilateral triangle sum to the altitude`,
    n === 231 && worst < 1e-9, `worst error ${worst}`);
  check("a point outside the equilateral triangle does not sum to the altitude",
    Math.abs(C.sideDistanceSum(tri, { x: 200, y: 10 }) - altitude) > 1);
  check("the altitude is the same from every vertex",
    close(C.distToLine(B, Cc, A), altitude, 1e-9) && close(C.distToLine(Cc, A, B), altitude, 1e-9));
}

/* ------------------------------------- 5. degenerate input is handled safely */

{
  const flat = state({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 15, y: 0 });
  check("collinear points are degenerate", C.isDegenerate(flat));
  check("no claim passes for a degenerate triangle",
    !Object.values(C.claims(flat)).some(Boolean));
  check("no hint points for a degenerate triangle",
    C.measurements(flat).Ap === null && C.measurements(flat).Sp === null);
  const dup = state({ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 100, y: 100 }, { x: 50, y: 50 });
  check("coincident points are degenerate", C.isDegenerate(dup));
  check("a fresh diagram is not degenerate", !C.isDegenerate(C.start()));
}

/* --------------------- 6. the core against the second transcription, everywhere */

{
  let compared = 0;
  const compare = (s, label) => {
    const m = C.measurements(s);
    const a = appletCompute(s);
    const tol = 1e-6 * Math.max(1, m.scale);
    // Too close to B the transcription stops before computing any feet,
    // so there is nothing to compare there but the empty hint.
    const okFeet = !a.hint ||
      (closePoint(m.S, a.S, tol) && closePoint(m.T, a.T, tol) && closePoint(m.Tp, a.Tp, tol));
    const okHint = a.hint
      ? closePoint(m.Ap, a.Ap, tol) && closePoint(m.Sp, a.Sp, tol)
      : m.Ap === null && m.Sp === null;
    if (!okFeet || !okHint) {
      check(`${label}: core and transcription disagree`, false,
        `core S${JSON.stringify(m.S)} T${JSON.stringify(m.T)} Tp${JSON.stringify(m.Tp)} ` +
        `Ap${JSON.stringify(m.Ap)} Sp${JSON.stringify(m.Sp)}; applet ${JSON.stringify(a)}`);
    }
    compared++;
  };

  for (const h of heights) {
    for (const half of halves) {
      const A = { x: 200, y: 42 };
      const B = { x: 200 + half, y: 42 + h };
      const Cc = { x: 200 - half, y: 42 + h };
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        compare(state(A, B, Cc, { x: B.x + (Cc.x - B.x) * t, y: B.y }), `grid h=${h} half=${half} t=${t}`);
      }
    }
  }

  const rand = rng(7693);
  for (let trial = 0; trial < 400; trial++) {
    const ang = rand() * Math.PI * 2;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const vx = -uy, vy = ux;
    const Mx = 20 + rand() * 360, My = 20 + rand() * 260;
    const half = 20 + rand() * 160;
    const h = 20 + rand() * 200;
    const B = { x: Mx + half * ux, y: My + half * uy };
    const Cc = { x: Mx - half * ux, y: My - half * uy };
    const A = { x: Mx + h * vx, y: My + h * vy };
    const t = rand();
    const P = { x: B.x + (Cc.x - B.x) * t, y: B.y + (Cc.y - B.y) * t };
    compare(state(A, B, Cc, P), `rotated ${trial}`);
    const s = state(A, B, Cc, P);
    const cl = C.claims(s);
    const m = C.measurements(s);
    if (dist(P, B) >= 1) {
      check(`rotated ${trial}: sum, hint lengths and BA'P hold`,
        cl.sumEqualsAltitude && cl.hintLengths && cl.baPrimeIsosceles &&
        cl.hintRectangle && cl.apOnSegment && cl.spBetween,
        JSON.stringify({ cl, lengths: m.lengths }));
    }
  }
  check(`core and second transcription agree on ${compared} positions`, compared >= 400 + 656);
}

done("viviani-isosceles");
