#!/usr/bin/env node
"use strict";

/*
 * Logic test for newton-theorem/newton-theorem-core.js.
 *
 *   node porting/check-newton-theorem.mjs
 *
 * Checks the applet's starting configuration and circle projection, then the
 * page's exact claim over a grid of touch-point angles and two thousand random
 * ones: the centre of the incircle lies on Newton's line (the midpoints of the
 * diagonals), the tangent lengths make AB+CD = BC+AD, and the four triangle
 * areas around the centre balance.  An independent construction of a tangent
 * quadrilateral verifies those statements without using the core.
 *
 * Finally the whole drawing is transcribed a second time, literally from the
 * applet's GeoSDoub.FindCircumcenter(), GeoSDoub.Intersect(), GetCircle(),
 * GetTangent() and DrawConfiguration() bytecode, and compared with the core at
 * every grid case and every random case.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("newton-theorem/newton-theorem-core.js", "NewtonTheoremCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const close = (a, b, t) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= t;
const closePoint = (p, q, t) => !!p && !!q && close(p.x, q.x, t) && close(p.y, q.y, t);
const circlePoint = (O, R, a) => P(O.x + R * Math.cos(a), O.y + R * Math.sin(a));
function distToLine(p, a, b) {
  const v = sub(b, a);
  return Math.hypot(v.x, v.y) > 1e-12
    ? Math.abs(cross(sub(p, a), v)) / Math.hypot(v.x, v.y)
    : dist(p, a);
}

/* ---------------------------------------- the applet's arithmetic, bytecode */

/* GeoSDoub.Intersect(DoubPoint p1, p2, p3, p4), line by line from the class
 * file: locals a4,a6,a8 for the first line, b10,b12,b14 for the second, and
 * NaN when |det| < 1. */
function appletIntersect(p1, p2, p3, p4) {
  const a4 = p1.y - p2.y;
  const a6 = p2.x - p1.x;
  const a8 = p1.x * p2.y - p1.y * p2.x;
  const b10 = p3.y - p4.y;
  const b12 = p4.x - p3.x;
  const b14 = p3.x * p4.y - p3.y * p4.x;
  const det = a4 * b12 - b10 * a6;
  let x, y;
  if (Math.abs(det) < 1) {
    x = NaN; y = NaN;
  } else {
    x = (a6 * b14 - b12 * a8) / det;
    y = (a8 * b10 - b14 * a4) / det;
  }
  return P(x, y);
}

/* GeoSDoub.FindCircumcenter(): midpoint AB and BC, then the two perpendicular
 * rays (m1.x + (B.y-A.y), m1.y - (B.x-A.x)) and
 * (m2.x + (C.y-B.y), m2.y - (C.x-B.x)). */
function appletCircumcenter(a, b, c) {
  const m1 = mid(a, b);
  const m2 = mid(b, c);
  const v1 = P(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
  const v2 = P(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
  return appletIntersect(m1, v1, m2, v2);
}

/* NewtonTheoremCanvas.GetCircle(): centre + mean of the three distances. */
function appletGetCircle(a, b, c) {
  const O = appletCircumcenter(a, b, c);
  return { O: O, R: (dist(O, a) + dist(O, b) + dist(O, c)) / 3 };
}

/* NewtonTheoremCanvas.GetTangent(): a DoubLine through the touch point with
 * direction (P.x - (P.y-O.y), P.y + (P.x-O.x)). */
function appletGetTangent(p, circle) {
  return [
    P(p.x, p.y),
    P(p.x - (p.y - circle.O.y), p.y + (p.x - circle.O.x)),
  ];
}

/* DrawConfiguration(): the four tangents, their four intersections, the two
 * diagonal midpoints E=mid(V0,V2), F=mid(V1,V3), and the radius lines. */
function appletDrawConfiguration(a, b, c, d) {
  const circle = appletGetCircle(a, b, c);
  const tangents = [a, b, c, d].map((p) => appletGetTangent(p, circle));
  const V = [
    appletIntersect(...tangents[0], ...tangents[1]),
    appletIntersect(...tangents[1], ...tangents[2]),
    appletIntersect(...tangents[2], ...tangents[3]),
    appletIntersect(...tangents[3], ...tangents[0]),
  ];
  return { circle, tangents, V, E: mid(V[0], V[2]), F: mid(V[1], V[3]) };
}

/* ---------------------------------- an independent proof of the page's claim */

/* A tangent at angle t meets the tangent at angle u at
 *   O + R/cos((u-t)/2) * (cos((u+t)/2), sin((u+t)/2)).
 * This does not reuse either the core or the applet's line intersection. */
function independentConfiguration(O, R, ts) {
  const vertex = (i, j) => {
    const half = (ts[j] - ts[i]) / 2;
    const at = (ts[i] + ts[j]) / 2;
    const k = R / Math.cos(half);
    return P(O.x + k * Math.cos(at), O.y + k * Math.sin(at));
  };
  return [vertex(0, 1), vertex(1, 2), vertex(2, 3), vertex(3, 0)];
}

function independentClaims(O, R, ts) {
  const V = independentConfiguration(O, R, ts);
  const sides = [0, 1, 2, 3].map((i) => dist(V[i], V[(i + 1) % 4]));
  const pitot = Math.abs(sides[0] + sides[2] - sides[1] - sides[3]);
  const tri = (i, j) => Math.abs(cross(sub(V[i], O), sub(V[j], O))) / 2;
  const area = Math.abs(tri(0, 1) + tri(2, 3) - tri(1, 2) - tri(3, 0));
  const E = mid(V[0], V[2]), F = mid(V[1], V[3]);
  const line = distToLine(O, E, F);
  const tol = 1e-7 * Math.max(1, R);
  return {
    V: V, E: E, F: F, tol: tol,
    pitot: pitot, area: area, line: line,
    all: pitot <= tol && area <= tol && line <= tol,
  };
}

/* -------------------------------------------------------- 1. start and moves */

{
  const s = C.start({});
  equal("the centre is the canvas middle", s.center, P(250, 150));
  equal("the radius is min(500,300)/4", s.radius, 75);
  equal("A starts at angle 0", s.A, P(325, 150));
  check("B starts at angle 1.2", closePoint(s.B, circlePoint(s.center, 75, 1.2), 1e-12));
  check("C starts at angle 2.9", closePoint(s.C, circlePoint(s.center, 75, 2.9), 1e-12));
  check("D always starts at angle 4.5 (the random angle is unused)",
    closePoint(s.D, circlePoint(s.center, 75, 4.5), 1e-12));
  check("an illustration never wins or loses", C.result(s) === null);
  check("a fresh diagram is not marked explored", !s.explored);
  const g = C.geometry(s);
  check("the first diagram has a construction", !!g && !g.degenerate);
  check("the first diagram meets the page's claims",
    g && Object.keys(g.claims).every((k) => g.claims[k]));
  check("the status explains the red line", /red centre lies on the red Newton line/.test(C.describe(s)));
}

{
  const s = C.start();
  const moved = C.move(s, "A", P(400, 200));
  check("a dragged point stays on the circle",
    close(dist(moved.A, s.center), s.radius, 1e-10), `distance ${dist(moved.A, s.center)}`);
  check("the drag reports the direction the player asked for",
    moved.A.x > s.center.x && moved.A.y > s.center.y);
  check("a drag marks the diagram explored", moved.explored && !s.explored);
  check("the old position is left alone", s.A.x === 325 && s.A.y === 150);
  check("an unknown point is ignored", C.move(s, "E", P(10, 10)) === s);
  check("a non-finite point is ignored", C.move(s, "B", P(NaN, 4)) === s);
  check("a point at the centre is ignored", C.move(s, "B", s.center) === s);
  const r = C.reset(moved);
  check("Reset restores the four touch points",
    closePoint(r.A, s.A, 0) && closePoint(r.B, s.B, 0)
    && closePoint(r.C, s.C, 0) && closePoint(r.D, s.D, 0));
  check("Reset keeps the explored mark", r.explored && moved.explored);
  check("the status after a drag mentions dragging",
    /Drag A, B, C or D/.test(C.describe(moved)));
  check("a four-point angle move is still a construction", !!C.geometry(moved));
}

/* -------------------------------------- 2. the page's claim on fixed cases */

const fixedAngles = [
  [0, 1.2, 2.9, 4.5],
  [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2], // a square: opposite tangents parallel
  [0, 0.6, 2.5, 4.0],
  [0.4, 0.8, 1.3, 2.0],
  [0, 0.5, 1.6, 3.0],
  [0.1, 1.9, 3.7, 5.5],
];

{
  const O = P(250, 150), R = 75;
  let nonDegenerate = 0, inscribed = 0, parallelograms = 0;
  for (let i = 0; i < fixedAngles.length; i++) {
    const ts = fixedAngles[i];
    const pts = ts.map((t) => circlePoint(O, R, t));
    const g = C.compute(...pts);
    /* Adjacent touching points that are opposite make parallel tangents;
     * opposite vertices of a parallelogram are parallel but do meet. */
    const adjacentOpposite = ts.some((t, j) =>
      Math.abs(Math.cos(ts[(j + 1) % 4] - t) + 1) < 1e-9);
    check(`fixed ${i}: the core builds the drawing`, !!g);
    check(`fixed ${i}: parallel adjacent tangents are detected`,
      g.degenerate === adjacentOpposite, `core ${g.degenerate}, expected ${adjacentOpposite}`);
    if (!g.degenerate) {
      nonDegenerate++;
      check(`fixed ${i}: the centre lies on Newton's line`, g.claims.centreOnNewton,
        `error ${g.measures.lineError}`);
      check(`fixed ${i}: the circle touches all four tangents`, g.claims.tangentCircle);
      if (g.parallelogram) parallelograms++;
      if (g.inscribed && !g.parallelogram) {
        inscribed++;
        const ind = independentClaims(O, R, ts);
        check(`fixed ${i}: the tangent-length sum is equal`, g.claims.pitot,
          `error ${g.measures.pitotError}`);
        check(`fixed ${i}: the four areas balance`, g.claims.areaBalance,
          `error ${g.measures.areaError}`);
        check(`fixed ${i}: the independent construction agrees`, ind.all,
          `line ${ind.line}, pitot ${ind.pitot}, area ${ind.area}`);
        check(`fixed ${i}: the core and independent Newton line agree`,
          closePoint(g.E, ind.E, 1e-7) && closePoint(g.F, ind.F, 1e-7));
      } else if (!g.inscribed) {
        check(`fixed ${i}: the page's sum/area claims are not made for this shape`,
          !g.claims.pitot && !g.claims.areaBalance);
      } else {
        check(`fixed ${i}: a parallelogram still balances areas and sides`,
          g.claims.pitot && g.claims.areaBalance);
      }
    }
  }
  check("the fixed cases include real quadrilaterals and a parallelogram",
    inscribed >= 3 && parallelograms >= 1 && nonDegenerate >= 4);
}

/* -------------------------------- 3. every angle combination, and random ones */

{
  const O = P(37, -11), R = 2.5; // the claims do not depend on the board size
  const steps = [0, 0.7, 1.5, 2.4, 3.3, 4.2, 5.1];
  let tested = 0, degenerate = 0, inscribed = 0, failures = 0, mismatches = 0;
  for (const a of steps) {
    for (const b of steps) {
      for (const c of steps) {
        for (const d of steps) {
          const ts = [a, b, c, d];
          const pts = ts.map((t) => circlePoint(O, R, t));
          const g = C.compute(...pts);
          const art = appletDrawConfiguration(...pts);
          if (!g || !C.finite(art.circle.O) || !Number.isFinite(art.circle.R)) {
            /* Three coincident touch points leave no circle to draw. */
            degenerate++;
            continue;
          }
          if (g.degenerate || art.V.some((v) => !C.finite(v))) {
            degenerate++;
            /* Coincident touch points leave a drawn but collapsed figure in
             * the applet, so only compare line intersections otherwise. */
            if (!g.duplicate && g.degenerate !== art.V.some((v) => !C.finite(v))) failures++;
            continue;
          }
          tested++;
          const tol = 1e-9 * Math.max(1, R);
          /* The centre is on Newton's line for every complete quadrilateral
           * of four tangents, whether or not the circle is the incircle. */
          if (!g.claims.centreOnNewton || !g.claims.tangentCircle) failures++;
          if (g.inscribed && !g.parallelogram) {
            inscribed++;
            const ind = independentClaims(O, R, ts);
            if (!ind.all || !g.claims.pitot || !g.claims.areaBalance) failures++;
          }
          if (!closePoint(g.center, art.circle.O, tol)
            || !close(g.radius, art.circle.R, tol)
            || !closePoint(g.E, art.E, tol) || !closePoint(g.F, art.F, tol)
            || g.vertices.some((v, i) => !closePoint(v, art.V[i], tol))) mismatches++;
        }
      }
    }
  }
  check("the angle grid tests hundreds of configurations", tested > 600 && inscribed > 100,
    `${tested} non-degenerate, ${inscribed} inscribed, ${degenerate} degenerate`);
  check("the page's claim holds at every applicable grid configuration", failures === 0,
    `${failures} failures`);
  check("the core matches the applet's own arithmetic at every grid case", mismatches === 0,
    `${mismatches} mismatches`);
}

{
  const rand = rng(6174);
  let tested = 0, degenerate = 0, inscribed = 0, failures = 0, mismatches = 0;
  for (let trial = 0; trial < 2000; trial++) {
    const O = P(-120 + rand() * 400, -90 + rand() * 300);
    const R = 0.5 + rand() * 120;
    const ts = [0, 1, 2, 3].map(() => rand() * 2 * Math.PI);
    const pts = ts.map((t) => circlePoint(O, R, t));
    const g = C.compute(...pts);
    const art = appletDrawConfiguration(...pts);
    if (!g || !C.finite(art.circle.O) || !Number.isFinite(art.circle.R)) {
      /* Three nearly coincident touch points give the applet's bisector
       * intersection a zero determinant, so it draws no circle. */
      degenerate++;
      continue;
    }
    if (g.degenerate || art.V.some((v) => !C.finite(v))) {
      degenerate++;
      if (g.degenerate !== art.V.some((v) => !C.finite(v))) failures++;
      continue;
    }
    tested++;
    const scale = Math.max(1, R);
    const tol = 1e-8 * scale;
    if (!g.claims.centreOnNewton || !g.claims.tangentCircle) failures++;
    /* An independent check on the same four touch angles.  Sort them into
     * cyclic order: the incircle claim is about a convex tangential
     * quadrilateral, while the applet's drawing order is compared below. */
    if (g.inscribed && !g.parallelogram) {
      inscribed++;
      const ind = independentClaims(O, R, ts.slice().sort((x, y) => x - y));
      if (!ind.all || !g.claims.pitot || !g.claims.areaBalance) failures++;
    }
    if (!closePoint(g.center, art.circle.O, tol)
      || !close(g.radius, art.circle.R, tol)
      || !closePoint(g.E, art.E, tol) || !closePoint(g.F, art.F, tol)
      || g.vertices.some((v, i) => !closePoint(v, art.V[i], tol))) mismatches++;
  }
  check("two thousand random circles were exercised", tested > 800 && inscribed > 300,
    `${tested} non-degenerate, ${inscribed} inscribed, ${degenerate} degenerate`);
  check("the page's claim holds on every applicable random circle", failures === 0,
    `${failures} failures`);
  check("the core matches the bytecode transcription on random circles",
    mismatches === 0, `${mismatches} mismatches`);
}

/* ------------------------------------------- 4. the applet's own small quirks */

{
  const O = P(250, 150), R = 75;
  const pts = [0, Math.PI, 1.0, 2.0].map((t) => circlePoint(O, R, t));
  const art = appletDrawConfiguration(...pts);
  const g = C.compute(...pts);
  check("applet Intersect returns NaN for parallel tangents", !C.finite(art.V[0]));
  check("the core marks the same case degenerate", g.degenerate);
  check("the status explains the missing line", /tangents are parallel/.test(C.describe({
    A: pts[0], B: pts[1], C: pts[2], D: pts[3], center: O, radius: R, explored: true,
  })));
  /* The same quadrilateral with the four touch points in cyclic order is the
   * non-parallelogram the page's claim is about. */
  const ordered = [0, 1.2, 2.9, 4.5].map((t) => circlePoint(O, R, t));
  const good = C.compute(...ordered);
  check("a non-parallelogram tangential quadrilateral is not degenerate", !good.degenerate);
  check("and the page's claims hold there", good.inscribed
    && Object.keys(good.claims).every((k) => good.claims[k]));
  const square = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]
    .map((t) => circlePoint(O, R, t));
  const sq = C.compute(...square);
  check("a square is flagged as a parallelogram with no unique Newton line",
    sq.parallelogram && closePoint(sq.E, sq.F, 1e-9));
  check("the status says so", /parallelogram/.test(C.describe({
    A: square[0], B: square[1], C: square[2], D: square[3],
    center: O, radius: R, explored: true,
  })));
}

done("newton-theorem");
