#!/usr/bin/env node
"use strict";

/*
 * Logic test for shutrick/shutrick-core.js.
 *
 *   node porting/check-shutrick.mjs
 *
 * The applet is an illustration: four points on a circle, the tangents at
 * them, and the four circles centred at neighbouring tangent intersections.
 * There is no win or loss, so this checks the geometry instead:
 *
 *  1. the start position, and that a picture counts as played when changed;
 *  2. a second, literal transcription of ShutrickCanvas.Compute (tangents,
 *     GeoSDoub.Intersect with the 35000 limit, the mean-radius circles and the
 *     external/internal common tangents), compared with the core over a grid
 *     of 16^4 drawings;
 *  3. every claim the geometry carries: the touching points are concyclic,
 *     the circles are orthogonal to the big circle, they touch, the number of
 *     outside touches is even, Pitot's identity holds for the quadrilateral
 *     of centres, and the big circle is its incircle;
 *  4. the page's corrected theorem - four circles touching in a ring have
 *     their touching points concyclic when the number of outside touches is
 *     even, and not when it is odd - on chains built and solved here.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("shutrick/shutrick-core.js", "ShutrickCore");

const TAU = Math.PI * 2;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const defined = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (a, b, tol) => {
  if (!defined(a) && !defined(b)) return true;
  if (!defined(a) || !defined(b)) return false;
  return Math.hypot(a.x - b.x, a.y - b.y) <= tol;
};

/* ------------------------------------------------ 1. the start position */

{
  const s = C.start({});
  check("the start has one circle", Number.isFinite(s.circle.r) && s.circle.r > 0);
  check("A, B, C, D all start on the circle",
    C.NAMES.every((n) => Math.abs(dist(s[n], s.circle) - s.circle.r) < 1e-9));
  const angle = (p) => Math.atan2(p.y - s.circle.y, p.x - s.circle.x);
  const turn = (a, target) => Math.abs(((a - target) % TAU + TAU + Math.PI) % TAU - Math.PI);
  check("A starts at angle 0", turn(angle(s.A), 0) < 1e-12);
  check("D starts at 1.2", turn(angle(s.D), 1.2) < 1e-12);
  check("C starts at 2.9", turn(angle(s.C), 2.9) < 1e-12);
  check("B starts at 4.5", turn(angle(s.B), 4.5) < 1e-12);
  check("the options start off", !s.showNames && !s.showCenters && !s.showTangents);
  check("the start draws the full ring", /touching points stay on the big circle/.test(C.describe(s)), C.describe(s));
  equal("a fresh picture is not finished", C.result(s), null);
  const after = C.move(s, { type: "option", key: "showNames", value: true });
  equal("changing it finishes the picture", C.result(after), "done");
  check("the option move set the box", after.showNames === true);
  check("a move counts", after.moves === 1);
  const reset = C.move(after, { type: "reset" });
  check("reset keeps the options", reset.showNames === true && reset.moves === 2);
  check("an unknown option is refused", C.move(s, { type: "option", key: "nope", value: true }) === null);
  const dragged = C.move(s, { type: "point", name: "A", point: { x: s.circle.x, y: s.circle.y } });
  check("a point dragged to the centre lands on the circle",
    Math.abs(dist(dragged.A, s.circle) - s.circle.r) < 1e-9);
}

/* ---------------------------- 2. the applet's own method, a second time */

/* A literal transcription of ShutrickCanvas.Compute and the methods it
 * calls, written straight from the bytecode with the applet's names. It uses
 * nothing from the core. */

function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

function appletTangentPoint(p, circle) {
  return { x: p.x - (p.y - circle.y), y: p.y + (p.x - circle.x) };
}

function appletTangentFromCircle(circle, q) {
  const d = Math.sqrt((circle.x - q.x) * (circle.x - q.x) + (circle.y - q.y) * (circle.y - q.y));
  if (Math.abs(d - circle.r) > 1) return null;
  return { x: q.x + (circle.y - q.y), y: q.y - (circle.x - q.x) };
}

function appletExternalTangent(c1, c2) {
  const r1 = c1.r, r2 = c2.r, sum = r1 + r2;
  const P = { x: c1.x + ((c2.x - c1.x) * r1) / sum, y: c1.y + ((c2.y - c1.y) * r1) / sum };
  const T = appletTangentFromCircle(c1, P);
  if (!T) return null;
  return { p: P, q: T };
}

function appletInternalTangent(c1, c2) {
  const r1 = c1.r, r2 = c2.r;
  const diff = Math.abs(r1 - r2);
  const small = r1 >= r2 ? c2 : c1;
  const big = r1 >= r2 ? c1 : c2;
  const smallR = r1 >= r2 ? r2 : r1;
  const P = {
    x: small.x + ((small.x - big.x) * smallR) / diff,
    y: small.y + ((small.y - big.y) * smallR) / diff,
  };
  const T = appletTangentFromCircle(small, P);
  if (!T) return null;
  return { p: P, q: T };
}

function appletCommonTangent(c1, c2) {
  if (c1.r < 0.1 || c2.r < 0.1) return null;
  const d = dist(c1, c2);
  if (d < c1.r || d < c2.r) return appletInternalTangent(c1, c2);
  return appletExternalTangent(c1, c2);
}

function appletCompute(state) {
  const circle = state.circle;
  const tangent = (P) => ({ p: { x: P.x, y: P.y }, q: appletTangentPoint(P, circle) });
  const L1 = tangent(state.A), L2 = tangent(state.B);
  const L3 = tangent(state.C), L4 = tangent(state.D);
  const LIMIT = 35000;
  const limit = (P) => P && !Number.isNaN(P.x) && !Number.isNaN(P.y)
    && Math.abs(P.x) < LIMIT && Math.abs(P.y) < LIMIT;
  let AB = null, BC = null, CD = null, DA = null;
  // The applet keeps the last good value when a new intersection is rejected;
  // this transcription is of a fresh canvas, where the field is still null.
  let P = appletIntersect(L1.p, L1.q, L2.p, L2.q);
  if (limit(P)) AB = P;
  P = appletIntersect(L2.p, L2.q, L3.p, L3.q);
  if (limit(P)) BC = P;
  P = appletIntersect(L3.p, L3.q, L4.p, L4.q);
  if (limit(P)) CD = P;
  P = appletIntersect(L4.p, L4.q, L1.p, L1.q);
  if (limit(P)) DA = P;
  const circleAt = (M, X, Y) => (M ? { x: M.x, y: M.y, r: (dist(M, X) + dist(M, Y)) / 2 } : null);
  const CircleA = circleAt(AB, state.A, state.B);
  const CircleB = circleAt(BC, state.B, state.C);
  const CircleC = circleAt(CD, state.C, state.D);
  const CircleD = circleAt(DA, state.D, state.A);
  const common = (c1, c2) => (c1 && c2 ? appletCommonTangent(c1, c2) : null);
  return {
    tangents: { A: L1, B: L2, C: L3, D: L4 },
    AB, BC, CD, DA,
    CircleA, CircleB, CircleC, CircleD,
    TangentAB: common(CircleA, CircleB),
    TangentBC: common(CircleB, CircleC),
    TangentCD: common(CircleC, CircleD),
    TangentDA: common(CircleD, CircleA),
  };
}

{
  const circle = C.start({}).circle;
  const N = 16; // pi/8 steps: every quarter turn, every coincidence, every half turn
  const angles = Array.from({ length: N }, (_, i) => (i * TAU) / N);
  let cases = 0, complete = 0;
  let badCenter = 0, badCircle = 0, badTangent = 0, badCommon = 0;
  const TOL = 1e-6;
  for (const a of angles) {
    for (const b of angles) {
      for (const c of angles) {
        for (const d of angles) {
          const state = {
            circle,
            A: C.pointOnCircle(circle, a),
            B: C.pointOnCircle(circle, b),
            C: C.pointOnCircle(circle, c),
            D: C.pointOnCircle(circle, d),
          };
          const mine = C.compute(state);
          const theirs = appletCompute(state);
          cases++;
          if (theirs.AB && theirs.BC && theirs.CD && theirs.DA) complete++;
          for (const k of ["AB", "BC", "CD", "DA"]) {
            if (!near(mine.centers[k], theirs[k], TOL)) badCenter++;
          }
          for (const k of ["A", "B", "C", "D"]) {
            const m = mine.circles[k], t = theirs["Circle" + k];
            if (!near(m, t, TOL) || (m && Math.abs(m.r - t.r) > TOL)) badCircle++;
          }
          for (const k of ["A", "B", "C", "D"]) {
            if (!near(mine.tangents[k].p, theirs.tangents[k].p, TOL)
              || !near(mine.tangents[k].q, theirs.tangents[k].q, TOL)) badTangent++;
          }
          for (const k of ["AB", "BC", "CD", "DA"]) {
            const m = mine.commonTangents[k], t = theirs["Tangent" + k];
            if (!near(m && m.p, t && t.p, TOL) || !near(m && m.q, t && t.q, TOL)) badCommon++;
          }
        }
      }
    }
  }
  check(`Compute matches the bytecode on all ${cases} drawings`, badCenter + badCircle + badTangent + badCommon === 0,
    `centres ${badCenter}, circles ${badCircle}, tangents ${badTangent}, common tangents ${badCommon}`);
  check("most grid drawings have the full construction", complete > cases / 2, `${complete} of ${cases}`);
}

/* ------------------------------------- 3. the geometry's own claims */

{
  const circle = C.start({}).circle;
  const N = 12;
  const angles = Array.from({ length: N }, (_, i) => (i * TAU) / N + 0.13);
  const max = { concyclic: 0, orthogonal: 0, equalTangent: 0, touchError: 0, collinear: 0, pitot: 0, incircle: 0, tangentAtContact: 0 };
  const outsideCounts = new Map();
  let tested = 0, pitotTested = 0;
  for (const a of angles) {
    for (const b of angles) {
      for (const c of angles) {
        for (const d of angles) {
          const state = {
            circle,
            A: C.pointOnCircle(circle, a), B: C.pointOnCircle(circle, b),
            C: C.pointOnCircle(circle, c), D: C.pointOnCircle(circle, d),
          };
          const drawing = C.compute(state);
          if (!["AB", "BC", "CD", "DA"].every((n) => drawing.centers[n])) continue;
          tested++;
          const cl = C.claims(state);
          if (Number.isFinite(cl.pitot)) pitotTested++;
          for (const k of Object.keys(max)) if (Number.isFinite(cl[k])) max[k] = Math.max(max[k], cl[k]);
          outsideCounts.set(cl.external, (outsideCounts.get(cl.external) || 0) + 1);
        }
      }
    }
  }
  check("the touching points are concyclic", max.concyclic < 1e-9, String(max.concyclic));
  check("every touching circle is orthogonal to the big one", max.orthogonal < 1e-6, String(max.orthogonal));
  check("each circle passes through its two points", max.equalTangent < 1e-9, String(max.equalTangent));
  check("neighbours really touch", max.touchError < 1e-9, String(max.touchError));
  check("each touching point is on the line of centres", max.collinear < 1e-9, String(max.collinear));
  check("Pitot: the sums of opposite sides agree", max.pitot < 1e-9, String(max.pitot));
  check("the big circle is the incircle of the quadrilateral of centres", max.incircle < 1e-9, String(max.incircle));
  check("the common tangent passes through the touching point", max.tangentAtContact < 1e-9, String(max.tangentAtContact));
  const parityEven = [...outsideCounts.keys()].every((k) => k % 2 === 0);
  check("the number of outside touches is always even", parityEven,
    [...outsideCounts.entries()].map(([k, v]) => `${k}: ${v}`).join(", "));
  check("both parities 0/2/4 can occur", outsideCounts.size >= 2, [...outsideCounts.keys()].join(","));
  check("the claims were tested on many drawings", tested > 1000, String(tested));
  check("Pitot was tested on drawings with all touches outside", pitotTested > 100, String(pitotTested));
}

/* ------------------------- 4. the page's corrected theorem, on chains */

/*
 * Four circles touching in a ring. Build a chain: circle 1 is the unit circle
 * at the origin, circle 2 touches it outside, circle 3 touches circle 2
 * outside, circle 4 touches circle 3 outside; the angle where circle 4 meets
 * circle 1 is solved so the ring closes. Then the four touching points are
 * concyclic exactly when the last touch is outside too (an even number of
 * outside touches), which is the page's correction.
 */
{
  const contact = (c1, r1, c2, r2, external) => {
    const d = dist(c1, c2);
    const u = { x: (c2.x - c1.x) / d, y: (c2.y - c1.y) / d };
    if (external) return { x: c1.x + r1 * u.x, y: c1.y + r1 * u.y };
    if (r1 > r2) return { x: c1.x + r1 * u.x, y: c1.y + r1 * u.y };
    return { x: c1.x - r1 * u.x, y: c1.y - r1 * u.y };
  };
  const det3 = (a, b, c) => a[0] * (b[1] * c[2] - b[2] * c[1])
    - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  const concyclicResidual = (p1, p2, p3, p4) => {
    const row = (p) => [p.x, p.y, p.x * p.x + p.y * p.y, 1];
    const m = [row(p1), row(p2), row(p3), row(p4)];
    const det = -det3(m[0], m[1], m[2]) + det3(m[0], m[1], m[3]) - det3(m[0], m[2], m[3]) + det3(m[1], m[2], m[3]);
    const scale = Math.max(...m.flat().map(Math.abs)) ** 4;
    return Math.abs(det) / scale;
  };

  /** The closing chain, with the last touch outside or inside. */
  function chain(closingExternal) {
    const r1 = 1, r2 = 0.7, r3 = 0.4, r4 = 0.5, phi = 2.5;
    const c1 = { x: 0, y: 0 };
    const c2 = { x: 1 + r2, y: 0 };
    const u = { x: Math.cos(phi), y: Math.sin(phi) };
    const T23 = { x: c2.x + r2 * u.x, y: c2.y + r2 * u.y };
    const c3 = { x: T23.x + r3 * u.x, y: T23.y + r3 * u.y };
    const target = closingExternal ? r1 + r4 : r1 - r4;
    const place = (psi) => {
      const v = { x: Math.cos(psi), y: Math.sin(psi) };
      const T34 = { x: c3.x + r3 * v.x, y: c3.y + r3 * v.y };
      const c4 = { x: T34.x + r4 * v.x, y: T34.y + r4 * v.y };
      return { psi, T34, c4, error: dist(c4, c1) - target };
    };
    // Find a sign change on a fine scan, then bisect it.
    const steps = 4000;
    let prev = place(0), root = null;
    for (let k = 1; k <= steps && !root; k++) {
      const cur = place((k / steps) * TAU);
      if (prev.error * cur.error <= 0) {
        let lo = prev, hi = cur;
        for (let i = 0; i < 80; i++) {
          const mid = place((lo.psi + hi.psi) / 2);
          if (lo.error * mid.error <= 0) hi = mid; else lo = mid;
        }
        root = place((lo.psi + hi.psi) / 2);
      }
      prev = cur;
    }
    const T12 = contact(c1, r1, c2, r2, true);
    const T41 = contact(root.c4, r4, c1, r1, closingExternal);
    // The page's angle chase ends in opposite angles that agree (mod PI),
    // the cyclic criterion for the quadrilateral of touching points.
    const directed = (v, p, q) => {
      const a = { x: p.x - v.x, y: p.y - v.y }, b = { x: q.x - v.x, y: q.y - v.y };
      return Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
    };
    const diff = directed(T12, T23, T41) - directed(root.T34, T23, T41);
    const m = ((diff % Math.PI) + Math.PI) % Math.PI;
    const angleCriterion = Math.min(m, Math.PI - m);
    return { residual: concyclicResidual(T12, T23, root.T34, T41), closure: Math.abs(root.error), angleCriterion };
  }

  const even = chain(true);
  check("an even chain closes", even.closure < 1e-9, String(even.closure));
  check("an even chain has concyclic touching points", even.residual < 1e-12, String(even.residual));
  check("an even chain passes the page's angle criterion", even.angleCriterion < 1e-9, String(even.angleCriterion));
  const odd = chain(false);
  check("an odd chain closes", odd.closure < 1e-9, String(odd.closure));
  check("an odd chain does NOT have concyclic touching points", odd.residual > 1e-3, String(odd.residual));
  check("an odd chain fails the page's angle criterion", odd.angleCriterion > 1e-3, String(odd.angleCriterion));
}

/* ----------------------------- 5. the circumcircle and the initial circle */

{
  const random = rng(7);
  let worst = 0;
  for (let i = 0; i < 200; i++) {
    const a = { x: (random() - 0.5) * 200, y: (random() - 0.5) * 200 };
    let b, c;
    do {
      b = { x: (random() - 0.5) * 200, y: (random() - 0.5) * 200 };
      c = { x: (random() - 0.5) * 200, y: (random() - 0.5) * 200 };
    } while (Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) < 10);
    const got = C.circumcircle(a, b, c);
    // An independent centre: solve |p-a|^2 = |p-b|^2 and |p-a|^2 = |p-c|^2.
    const eq1 = { x: 2 * (b.x - a.x), y: 2 * (b.y - a.y), r: b.x ** 2 + b.y ** 2 - a.x ** 2 - a.y ** 2 };
    const eq2 = { x: 2 * (c.x - a.x), y: 2 * (c.y - a.y), r: c.x ** 2 + c.y ** 2 - a.x ** 2 - a.y ** 2 };
    const det = eq1.x * eq2.y - eq2.x * eq1.y;
    const o = { x: (eq1.r * eq2.y - eq2.r * eq1.y) / det, y: (eq1.x * eq2.r - eq2.x * eq1.r) / det };
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    worst = Math.max(worst, Math.abs(got.x - o.x), Math.abs(got.y - o.y), Math.abs(got.r - r));
  }
  check("the circumcircle matches a direct perpendicular-bisector solve", worst < 1e-9, String(worst));
}

/* --------------------------- 6. the applet keeps a stale centre, the port does not */

{
  const circle = { x: 0, y: 0, r: 100 };
  const good = { circle, A: C.pointOnCircle(circle, 0), B: C.pointOnCircle(circle, 1), C: C.pointOnCircle(circle, 2), D: C.pointOnCircle(circle, 3) };
  const bad = { ...good, B: { ...good.A } }; // A and B coincide: their tangents are one line
  const first = appletCompute(good);
  const second = appletCompute(bad);
  // Simulating the applet's fields: AB only changes when the new point is accepted.
  const staleAB = second.AB || first.AB;
  check("the applet keeps the old centre after a degenerate frame", defined(staleAB) && !defined(second.AB));
  check("the port recomputes and reports no centre instead", C.compute(bad).centers.AB === null);
}

done("shutrick");
