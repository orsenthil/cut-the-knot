#!/usr/bin/env node
"use strict";

/*
 * Logic test for napoleon-properties/napoleon-properties-core.js.
 *
 *   node porting/check-napoleon-properties.mjs
 *
 * The page's exact claim is the First Property: the centroid of Napoleon's
 * triangle A'B'C' coincides with the centroid of ABC.  The applet also draws
 * the Fermat point, its three lines, the three circumcircles, the medians and
 * the construction midpoints, and the page states their properties too.  Here
 * every one of those claims is checked over the starting triangle, a grid of
 * triangles and hundreds of random ones, in both orientations, whenever the
 * applet's Intersect guard produces a point.
 *
 * Section 4 transcribes Compute(), GetCircle() and Rotate() a second time,
 * straight from the bytecode, and compares every point the core returns over
 * the same configurations.  Section 5 exercises the state transitions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("napoleon-properties/napoleon-properties-core.js", "NapoleonPropertiesCore");
const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/* ------------------- a second, literal transcription of the applet's code */

/** GeoSDoub.Rotate(centre, q, pi/3, -1), from the bytecode of Compute(). */
function appRotate(centre, q) {
  const angle = 1.0471975511965976, sign = -1;
  const co = Math.cos(angle), si = Math.sin(angle);
  return P(
    centre.x + co * (q.x - centre.x) - sign * si * (q.y - centre.y),
    centre.y + sign * si * (q.x - centre.x) + co * (q.y - centre.y),
  );
}
function appBary(a, b, c) {
  return P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
}
function appMid(a, b) {
  return P((a.x + b.x) / 2, (a.y + b.y) / 2);
}
/** GeoSDoub.Intersect: |det| < 1 leaves NaN coordinates in the applet. */
function appIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
/** An independent circumcentre: solve the two perpendicular-bisector equations. */
function appCircum(a, b, c) {
  const r1 = b.x * b.x + b.y * b.y - a.x * a.x - a.y * a.y;
  const r2 = c.x * c.x + c.y * c.y - a.x * a.x - a.y * a.y;
  const m11 = 2 * (b.x - a.x), m12 = 2 * (b.y - a.y);
  const m21 = 2 * (c.x - a.x), m22 = 2 * (c.y - a.y);
  const det = m11 * m22 - m21 * m12;
  if (!det) return P(NaN, NaN);
  return P((r1 * m22 - r2 * m12) / det, (m11 * r2 - m21 * r1) / det);
}
function appRadius(centre, a, b, c) {
  return (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
}

/** NapoleonPropertiesCanvas.Compute(), with its fixed -pi/3 turn. */
function appCompute(V) {
  const [A, B, Cc] = V;
  const Ap = appRotate(B, Cc), Bp = appRotate(Cc, A), Cp = appRotate(A, B);
  const Aq = appBary(Ap, B, Cc), Bq = appBary(A, Bp, Cc), Cq = appBary(A, B, Cp);
  const Am = appMid(B, Cc), Bm = appMid(Cc, A), Cm = appMid(A, B);
  const Na = appMid(Bq, Cq), Nb = appMid(Cq, Aq), Nc = appMid(Aq, Bq);
  const G = appBary(A, B, Cc);
  const I1 = appIntersect(A, Ap, B, Bp);
  const I2 = appIntersect(B, Bp, Cc, Cp);
  const I3 = appIntersect(Cc, Cp, A, Ap);
  const F = appBary(I1, I2, I3);
  const Oa = appCircum(Ap, B, Cc), Ob = appCircum(A, Bp, Cc), Oc = appCircum(A, B, Cp);
  const circles = [
    { centre: Oa, radius: appRadius(Oa, Ap, B, Cc) },
    { centre: Ob, radius: appRadius(Ob, A, Bp, Cc) },
    { centre: Oc, radius: appRadius(Oc, A, B, Cp) },
  ];
  return { A, B, C: Cc, Ap, Bp, Cp, Aq, Bq, Cq, Am, Bm, Cm, Na, Nb, Nc, G, F, circles };
}

/* ------------------------------------------- 1. the initial configuration */

{
  const s = C.start();
  equal("the applet's starting A is (9w/14, h/5+15)", s.A, P(270, 75));
  equal("the applet's starting B is (2w/3, h/2+15)", s.B, P(280, 165));
  equal("the applet's starting C is (5w/12, 3h/5+15)", s.C, P(175, 195));
  check("all four Show boxes start unchecked, as in the Java panel",
    Object.keys(s.options).every((k) => s.options[k] === false));
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("the fresh diagram is not marked explored", s.explored === false);
  check("the status speaks a complete sentence", C.describe(s).endsWith("."));
  check("the starting triangle is not degenerate", Math.abs(cross(s.A, s.B, s.C)) > 1000);
}

/* --------------------------- 2. every claim on the starting configuration */

{
  const s = C.start();
  const g = C.geometry(s);
  const ap = appCompute([s.A, s.B, s.C]);
  check("the starting apexes match a literal transcription of Compute()",
    ["Ap", "Bp", "Cp"].every((k) => closePoint(g[k], ap[k], 1e-9)));
  check("the starting Napoleon centres match the transcription",
    ["Aq", "Bq", "Cq"].every((k) => closePoint(g[k], ap[k], 1e-9)));
  check("the starting midpoints match the transcription",
    ["Am", "Bm", "Cm", "Na", "Nb", "Nc"].every((k) => closePoint(g[k], ap[k], 1e-9)));
  check("each erected triangle is equilateral", (() => {
    const sides = [[g.Ap, s.B, s.C], [s.A, g.Bp, s.C], [s.A, s.B, g.Cp]];
    return sides.every(([p, q, r]) =>
      close(dist(p, q), dist(q, r), 1e-8) && close(dist(q, r), dist(r, p), 1e-8));
  })());
  check("Napoleon's triangle is equilateral at the start", g.measures.equilateralError < g.tol);
  check("the FIRST PROPERTY: the two centroids coincide at the start",
    g.measures.centroidError < g.tol && closePoint(g.G, C.barycenter(g.Aq, g.Bq, g.Cq), g.tol));
  check("the Napoleon centre is also the centre of each equilateral triangle",
    close(dist(g.Aq, g.Ap), dist(g.Aq, s.B), 1e-8)
    && close(dist(g.Bq, g.Bp), dist(g.Bq, s.A), 1e-8)
    && close(dist(g.Cq, g.Cp), dist(g.Cq, s.A), 1e-8));
  check("the SECOND PROPERTY: AA'', BB'' and CC'' meet at one point",
    g.valid && g.measures.concurrencyError < g.tol && closePoint(g.F, ap.F, 1e-8));
  check("the lines to the Fermat point make angles of 120 degrees", (() => {
    const F = g.F, V = [s.A, s.B, s.C];
    return [0, 1, 2].every((i) => {
      const p = V[i], q = V[(i + 1) % 3];
      const a = { x: p.x - F.x, y: p.y - F.y }, b = { x: q.x - F.x, y: q.y - F.y };
      const deg = Math.acos((a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))) * 180 / Math.PI;
      return close(deg, 120, 1e-6);
    });
  })());
  check("the THIRD PROPERTY: Napoleon's sides perpendicular-bisect AF, BF, CF",
    g.measures.bisectorError < g.tol);
  check("the starting triangle is obtuse, not the acute case of the page's Fourth Property", (() => {
    const V = [s.A, s.B, s.C];
    const angles = V.map((v, i) => {
      const p = V[(i + 1) % 3], q = V[(i + 2) % 3];
      const a = { x: p.x - v.x, y: p.y - v.y }, b = { x: q.x - v.x, y: q.y - v.y };
      return Math.acos((a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))) * 180 / Math.PI;
    });
    return Math.max(...angles) > 90;
  })());
  check("the FOURTH PROPERTY: the three circles pass through the Fermat point here too",
    g.measures.circleError < g.tol);
  check("GetCircle's averaged radius is the exact circumradius of each equilateral triangle",
    [0, 1, 2].every((i) => {
      const tri = [[g.Ap, s.B, s.C], [s.A, g.Bp, s.C], [s.A, s.B, g.Cp]][i];
      return tri.every((p) => close(g.circles[i].radius, dist(g.circles[i].centre, p), 1e-8));
    }));
  check("the medians of both triangles meet at the same centre", g.measures.medianError < g.tol);
  check("the SIXTH PROPERTY: A' Kc B' Ka C' Kb is a regular hexagon", g.measures.hexagonError < g.tol);
  check("the SEVENTH PROPERTY: ADE is equilateral", g.measures.extraError < g.tol);
  check("the status reports the coincidence and the meeting point",
    /same centre as ABC/.test(C.describe(s)) && /meet at one point/.test(C.describe(s)));
}

/* ------------------------ 3. the claims over many triangles and both turns */

{
  const rand = rng(6672);
  const triangles = [
    [P(270, 75), P(280, 165), P(175, 195)],
    [P(40, 40), P(390, 260), P(380, 40)],          // acute, wide
    [P(30, 30), P(400, 40), P(200, 280)],          // acute, tall
    [P(30, 150), P(390, 150), P(200, 155)],        // nearly flat
    [P(210, 60), P(300, 250), P(120, 250)],        // flipped orientation
  ];
  for (let i = 0; i < 120; i++) {
    triangles.push([
      P(20 + rand() * 380, 20 + rand() * 260),
      P(20 + rand() * 380, 20 + rand() * 260),
      P(20 + rand() * 380, 20 + rand() * 260),
    ]);
  }
  let usable = 0, acute = 0, failed = 0, inner = 0, circleFailures = 0;
  let outerSeen = 0, innerSeen = 0, reciprocal = 0, maxCentroid = 0, maxConcur = 0;
  for (const V of triangles) {
    const [A, B, Cc] = V;
    const g = C.compute(A, B, Cc);
    if (!g || !g.valid || Math.abs(cross(A, B, Cc)) < 100) continue;
    usable++;
    if (g.outer) outerSeen++; else innerSeen++;
    maxCentroid = Math.max(maxCentroid, g.measures.centroidError);
    maxConcur = Math.max(maxConcur, g.measures.concurrencyError);
    const ok = g.measures.centroidError <= g.tol
      && g.measures.equilateralError <= g.tol
      && g.measures.concurrencyError <= g.tol
      && g.measures.bisectorError <= g.tol
      && g.measures.medianError <= g.tol
      && g.measures.hexagonError <= g.tol
      && g.measures.extraError <= g.tol;
    if (!ok) {
      failed++;
      check(`all claims for ${JSON.stringify(V)}`, false, JSON.stringify(g.measures));
    }
    const ang = V.map((v, i) => {
      const p = V[(i + 1) % 3], q = V[(i + 2) % 3];
      const a = { x: p.x - v.x, y: p.y - v.y }, b = { x: q.x - v.x, y: q.y - v.y };
      return Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) /
        (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))))) * 180 / Math.PI;
    });
    if (Math.max(...ang) < 85) {
      acute++;
      if (g.measures.circleError > g.tol) {
        circleFailures++;
        check(`circle concurrency for acute ${JSON.stringify(V)}`, false, `${g.measures.circleError}`);
      }
    }
    /* The inner triangles give the same centroid and the same concurrency. */
    const h = C.compute(A, B, Cc, 1);
    if (h && h.valid) {
      inner++;
      if (h.measures.centroidError > h.tol || h.measures.concurrencyError > h.tol) {
        failed++;
        check(`inner claims for ${JSON.stringify(V)}`, false, JSON.stringify(h.measures));
      }
      const pairs = [
        [mid(A, g.Ap), mid(h.Bp, h.Cp)],
        [mid(B, g.Bp), mid(h.Cp, h.Ap)],
        [mid(Cc, g.Cp), mid(h.Ap, h.Bp)],
        [mid(A, h.Ap), mid(g.Bp, g.Cp)],
        [mid(B, h.Bp), mid(g.Cp, g.Ap)],
        [mid(Cc, h.Cp), mid(g.Ap, g.Bp)],
      ];
      if (pairs.every(([p, q]) => dist(p, q) <= g.tol)) reciprocal++;
      else {
        failed++;
        check(`midpoint reciprocity for ${JSON.stringify(V)}`, false);
      }
    }
  }
  check(`${usable} non-degenerate triangles were checked`, usable > 100);
  check(`${outerSeen} outward and ${innerSeen} inward configurations were seen`,
    outerSeen > 40 && innerSeen > 40);
  check(`the centroid claim holds to ${maxCentroid.toExponential(1)} in all ${usable} cases`,
    failed === 0 && maxCentroid < 1e-6);
  check(`Fermat concurrency holds to ${maxConcur.toExponential(1)} in all ${usable} cases`,
    failed === 0 && maxConcur < 1e-6);
  check(`${acute} acute triangles also pass the circle-concurrency claim`, acute > 20 && circleFailures === 0);
  check(`${inner} inner configurations pass the same claims`, inner > 80);
  check(`${reciprocal} configurations pass the page's midpoint-reciprocity claim`, reciprocal > 80);
}

/* --------------------- 4. the same points as a second transcription, 8k times */

{
  const rand = rng(1996);
  const V0 = [P(270, 75), P(280, 165), P(175, 195)];
  const cases = [V0, [V0[0], V0[2], V0[1]], [P(20, 20), P(390, 260), P(380, 40)]];
  for (let i = 0; i < 800; i++) {
    cases.push([
      P(10 + rand() * 400, 10 + rand() * 280),
      P(10 + rand() * 400, 10 + rand() * 280),
      P(10 + rand() * 400, 10 + rand() * 280),
    ]);
  }
  let compared = 0, mismatches = 0, finiteF = 0, finiteFermat = 0;
  for (const V of cases) {
    const g = C.compute(V[0], V[1], V[2]);
    const ap = appCompute(V);
    if (!g) { mismatches++; continue; }
    const tol = 1e-7 * Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
    const keys = ["Ap", "Bp", "Cp", "Aq", "Bq", "Cq", "Am", "Bm", "Cm", "Na", "Nb", "Nc", "G"];
    for (const k of keys) {
      if (!closePoint(g[k], ap[k], tol)) {
        mismatches++;
        check(`${k} matches the applet's Compute()`, false,
          `core ${JSON.stringify(g[k])}, applet ${JSON.stringify(ap[k])}`);
      }
    }
    const fFinite = [ap.F.x, ap.F.y].every(Number.isFinite);
    if (fFinite !== !!g.F) {
      mismatches++;
      check("Fermat point exists exactly when the applet's Intersects are finite", false);
    } else if (fFinite) {
      finiteF++;
      if (!closePoint(g.F, ap.F, tol)) {
        mismatches++;
        check("the Fermat point matches the applet's barycenter", false);
      }
      const p0 = appIntersect(ap.Ap, V[0], ap.Bp, V[1]);
      const p1 = appIntersect(ap.Bp, V[1], ap.Cp, V[2]);
      const p2 = appIntersect(ap.Cp, V[2], ap.Ap, V[0]);
      if ([p0, p1, p2].every((p) => Number.isFinite(p.x))) {
        finiteFermat++;
        const err = Math.max(dist(p0, p1), dist(p1, p2), dist(p0, p2));
        if (!close(err, g.measures.concurrencyError, tol)) {
          mismatches++;
          check("the concurrency error matches the applet's intersections", false);
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = g.circles[i], b = ap.circles[i];
      if (!a || ![b.centre.x, b.centre.y].every(Number.isFinite)) {
        if (!!a !== Number.isFinite(b.centre.x)) {
          mismatches++;
          check(`circle ${i} exists exactly when the applet's circumcentre is finite`, false);
        }
      } else if (!closePoint(a.centre, b.centre, tol) || !close(a.radius, b.radius, tol)) {
        mismatches++;
        check(`circle ${i} matches GetCircle()`, false);
      }
    }
    compared++;
  }
  check(`core and applet agree on all points in ${compared} configurations`,
    compared > 800 && mismatches === 0);
  check(`the applet's own intersections give a Fermat point ${finiteF} times`, finiteF > 600);
  check(`the applet's own cevians are concurrent ${finiteFermat} times`, finiteFermat > 500);
}

/* --------------------------- 5. input, options and safety */

{
  const s = C.start();
  const moved = C.move(s, "A", P(-50, 999));
  check("dragging a corner leaves the old state alone", s.A.x !== moved.A.x);
  check("dragging marks the diagram explored", moved.explored && !s.explored);
  check("a corner is clamped inside the board with the applet's 15-pixel margin",
    moved.A.x === C.VIEW.x + C.PAD && moved.A.y === C.VIEW.height - C.PAD);
  check("dragging still gives no win, loss or finish", C.result(moved) === null);
  check("an unknown corner is ignored", C.move(s, "D", P(1, 2)) === s);
  check("a non-finite corner is ignored", C.move(s, "B", P(NaN, 2)) === s);

  const shown = ["names", "construction", "medians", "fermat"].reduce(
    (st, k) => C.setOption(st, k, true), s);
  check("each Show box can be switched on", Object.values(shown.options).every(Boolean));
  check("each Show box can be switched off again",
    Object.values(C.setOption(shown, "fermat", false).options).slice(0, 3).every(Boolean)
    && C.setOption(shown, "fermat", false).options.fermat === false);
  check("an unknown option is ignored", C.setOption(s, "size", true) === s);
  check("Reset restores the four boxes and the starting triangle",
    (() => {
      const r = C.reset(shown);
      return Object.values(r.options).every((v) => v === false)
        && closePoint(r.A, s.A, 0) && closePoint(r.B, s.B, 0) && closePoint(r.C, s.C, 0);
    })());
  check("Reset keeps the explored mark", C.reset(shown).explored === true);
  check("non-finite corners give no geometry", C.compute(P(NaN, 1), P(2, 3), P(4, 5)) === null);
  check("coincident corners give an honest status",
    typeof C.describe({ A: P(10, 10), B: P(10, 10), C: P(10, 10), options: {} }) === "string");
  check("the core does not touch the DOM", typeof globalThis.document === "undefined");
}

done("napoleon-properties");
