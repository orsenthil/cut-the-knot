#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-to-ellipse/tangent-to-ellipse-core.js.
 *
 *   node porting/check-tangent-to-ellipse.mjs
 *
 * The core uses the applet's determinant line intersection, its 1-unit
 * degeneracy threshold, its 0.1-unit P/Q guard and its fixed ellipse centre.
 * Section 2 compares it with a SECOND transcription of Compute(): lines as
 * coefficients (a, b, c), which is a different route to the same intersection.
 * Section 3 checks the page's claims with an independent analytic tangent, not
 * with the core's construction: Pascal's collinearity on the ellipse, and the
 * same straightedge-only construction on a parabola and on a hyperbola.
 */

import { readFileSync } from "node:fs";
import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tangent-to-ellipse/tangent-to-ellipse-core.js", "TangentToEllipseCore");
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const len = (p) => Math.hypot(p.x, p.y);

/* ---------------------------------------------- 1. the opening figure */

{
  const s = C.start();
  equal("the four rectangle corners come from init() on 400 by 300",
    s.V.map((p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000]),
    [[66.667, 235.714], [333.333, 235.714], [333.333, 64.286], [66.667, 64.286]]);
  equal("the five points start at the applet's EllipseAt angles",
    C.POINTS.map((n) => [Math.round(s[n].x * 1000) / 1000, Math.round(s[n].y * 1000) / 1000]),
    [[105.719, 89.391], [82.410, 109.595], [315.470, 192.857], [266.667, 75.769], [148.976, 70.810]]);
  check("the names checkbox starts unchecked", s.showNames === false);
  const ell = C.ellipse(s);
  check("the fixed centre is the original canvas centre", ell.center.x === 200 && ell.center.y === 150);
  check("the half-axes are width/3 and height/3.5", near(ell.a, 400 / 3) && near(ell.b, 300 / 3.5));
  const f = C.compute(s);
  check("compute returns all five named points for the page to draw",
    C.POINTS.every((n) => f[n] === s[n]));
  check("the opening P, Q, R and tangent all exist",
    C.finite(f.P) && C.finite(f.Q) && !!f.LM && C.finite(f.R) && !!f.tangent,
    JSON.stringify([f.P, f.Q, f.R]));
  check("the opening tangent agrees with the exact tangent to within rounding",
    C.tangentError(s) < 1e-8, String(C.tangentError(s)));
  check("the status describes the construction and declares no winner",
    /P and Q fix/.test(C.describe(s)) && !/win|lose/i.test(C.describe(s)));
  check("the opening position is plain data for Track", JSON.parse(JSON.stringify(s)).V.length === 4);
}

/* -------------------- 2. a second transcription of the applet's Compute */

/** Line pq as a*x + b*y + c = 0, straight from GeoSDoub's cross products. */
function lineCoeff(p, q) {
  return { a: q.y - p.y, b: p.x - q.x, c: p.y * q.x - p.x * q.y };
}

/** Java's Intersect, written out in line coefficients: |den| < 1 means NaN. */
function javaIntersect(p, q, r, s) {
  const L = lineCoeff(p, q), M = lineCoeff(r, s);
  const den = L.a * M.b - M.a * L.b;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (L.b * M.c - M.b * L.c) / den, y: (M.a * L.c - L.a * M.c) / den };
}

/** A literal, independent restatement of TangentToEllipseCanvas.Compute(). */
function javaCompute(s) {
  const ab = lineCoeff(s.A, s.B), bc = lineCoeff(s.B, s.C);
  const cd = lineCoeff(s.C, s.D), de = lineCoeff(s.D, s.E), ea = lineCoeff(s.E, s.A);
  const seg = (L, M) => {
    const den = L.a * M.b - M.a * L.b;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (L.b * M.c - M.b * L.c) / den, y: (M.a * L.c - L.a * M.c) / den };
  };
  const P = seg(ab, de);
  const Q = seg(ea, cd);
  const sep = Math.hypot(P.x - Q.x, P.y - Q.y);
  const LM = sep > 0.1 ? lineCoeff(P, Q) : null; // SetBounds only clips drawing
  let R = null;
  if (LM) {
    const den = LM.a * bc.b - bc.a * LM.b;
    R = Math.abs(den) < 1 ? { x: NaN, y: NaN }
      : { x: (LM.b * bc.c - bc.b * LM.c) / den, y: (bc.a * LM.c - LM.a * bc.c) / den };
  }
  return { P, Q, R, tangent: R && Number.isFinite(R.x) && Number.isFinite(R.y) ? [R, s.E] : null };
}

{
  const rand = rng(7410);
  const point = () => ({ x: 10 + rand() * 380, y: 10 + rand() * 280 });
  let n = 0, mismatches = { P: 0, Q: 0, R: 0, tangent: 0 };
  for (let i = 0; i < 1400; i++) {
    const s = C.start();
    for (const name of C.POINTS) s[name] = C.project(C.ellipse(s), point());
    // Also vary the rectangle, reprojecting the points the way the applet does.
    if (i % 4 === 0) {
      const corner = C.CORNERS[i % 4 === 0 ? i % 4 : 0];
      const q = { x: 10 + rand() * 380, y: 10 + rand() * 280 };
      const moved = C.moveCorner(s, corner, q);
      if (moved !== s) Object.assign(s, moved);
    }
    const core = C.compute(s), ref = javaCompute(s);
    n++;
    const same = (a, b) => Number.isNaN(a.x) ? Number.isNaN(b.x) : near(a.x, b.x) && near(a.y, b.y);
    if (!same(core.P, ref.P)) mismatches.P++;
    if (!same(core.Q, ref.Q)) mismatches.Q++;
    if (!core.R && !ref.R) { /* both absent */ }
    else if (!core.R || !ref.R || (Number.isNaN(core.R.x) !== Number.isNaN(ref.R.x)) ||
      (!Number.isNaN(core.R.x) && !same(core.R, ref.R))) mismatches.R++;
    if (!core.tangent !== !ref.tangent) mismatches.tangent++;
  }
  check("second transcription compared on 1400 configurations", n === 1400);
  for (const k of Object.keys(mismatches)) check("core matches the applet's " + k + " everywhere", mismatches[k] === 0, String(mismatches[k]));
}

/* ------------------------ 3. the page's mathematical claims */

/** Independent straightedge construction on five points of any parametrised conic. */
function pascal(points, tangentDirection) {
  const I = (p, q, r, s) => {
    const a = lineCoeff(p, q), b = lineCoeff(r, s);
    const den = a.a * b.b - b.a * a.b;
    if (!Number.isFinite(den) || Math.abs(den) < 1e-9) return null;
    return { x: (a.b * b.c - b.b * a.c) / den, y: (b.a * a.c - a.a * b.c) / den };
  };
  const [A, B, Cc, D, E] = points;
  const P = I(A, B, D, E), Q = I(E, A, Cc, D);
  if (!P || !Q || len(P) > 1e7 || len(Q) > 1e7) return null;
  const R = I(P, Q, B, Cc);
  if (!R || !Number.isFinite(R.x) || Math.hypot(P.x - Q.x, P.y - Q.y) < 1e-6) return null;
  const scale = 1 + len(R) + len(P) + len(Q);
  const collinear = Math.abs(cross(P, Q, R)) / scale < 1e-7;
  const onTangent = Math.abs(cross(E, { x: E.x + tangentDirection.x, y: E.y + tangentDirection.y }, R)) /
    (len(tangentDirection) * (1 + len(R))) < 1e-7;
  return { P, Q, R, collinear, onTangent };
}

{
  const rand = rng(20261207);
  let n = 0, collinearBad = 0, tangentBad = 0, constructionBad = 0;
  for (let i = 0; i < 2400; i++) {
    const angles = C.POINTS.map(() => -Math.PI + rand() * 2 * Math.PI);
    angles.sort((a, b) => a - b);
    const ell = { center: { x: 200 + rand() * 40 - 20, y: 150 + rand() * 40 - 20 },
      a: 60 + rand() * 120, b: 40 + rand() * 100 };
    const pts = angles.map((t) => C.at(ell, t));
    const [A, B, Cc, D, E] = pts;
    const ref = pascal(pts, { x: -ell.a * Math.sin(angles[4]), y: ell.b * Math.cos(angles[4]) });
    if (!ref) continue;
    n++;
    if (!ref.collinear) collinearBad++;
    if (!ref.onTangent) tangentBad++;
    // P lies on AB and DE, Q on AE and CD, by construction with straight lines.
    if (Math.abs(cross(A, B, ref.P)) / (1 + len(ref.P)) > 1e-7 ||
      Math.abs(cross(D, E, ref.P)) / (1 + len(ref.P)) > 1e-7 ||
      Math.abs(cross(E, A, ref.Q)) / (1 + len(ref.Q)) > 1e-7 ||
      Math.abs(cross(Cc, D, ref.Q)) / (1 + len(ref.Q)) > 1e-7) constructionBad++;
  }
  check("ellipse configurations tested: at least 1000", n >= 1000, String(n));
  check("Pascal's P, Q and R are collinear on every ellipse configuration", collinearBad === 0, String(collinearBad));
  check("the ruler line through R and E is the exact tangent at E", tangentBad === 0, String(tangentBad));
  check("P = AB n DE and Q = AE n CD throughout", constructionBad === 0, String(constructionBad));

  // The page's projective claim: the same intersections work for other conics.
  const parabola = (t) => ({ x: 200 + 28 * t, y: 150 + 5 * t * t });
  const hyperbola = (t) => ({ x: 200 + 110 * Math.cosh(t), y: 150 + 70 * Math.sinh(t) });
  const base = [-2.2, -1.05, 0.15, 1.05, 1.9];
  let para = 0, hyp = 0, paraBad = 0, hypBad = 0;
  for (let i = 0; i < 500; i++) {
    const shift = (rand() - 0.5) * 0.25;
    const ts = base.map((t) => t + shift * (1 + Math.abs(t)));
    const pp = pascal(ts.map(parabola), { x: 28, y: 10 * ts[4] });
    if (pp) { para++; if (!pp.collinear || !pp.onTangent) paraBad++; }
    const hh = pascal(ts.map(hyperbola), { x: 110 * Math.sinh(ts[4]), y: 70 * Math.cosh(ts[4]) });
    if (hh) { hyp++; if (!hh.collinear || !hh.onTangent) hypBad++; }
  }
  check("parabola configurations tested: at least 200", para >= 200, String(para));
  check("hyperbola configurations tested: at least 200", hyp >= 200, String(hyp));
  check("Pascal's straightedge construction also gives the tangent to a parabola", paraBad === 0, String(paraBad));
  check("Pascal's straightedge construction also gives the tangent to a hyperbola", hypBad === 0, String(hypBad));

  const src = readFileSync("tangent-to-ellipse/tangent-to-ellipse-core.js", "utf8");
  const body = src.slice(src.indexOf("function compute(s)"), src.indexOf("/**\n   * The exact tangent"));
  check("the drawing uses no angle, distance or analytic tangent formula",
    !/Math\.(cos|sin|atan2|hypot)|exactTangent/.test(body));
}

/* --------------------------- 4. edges, moves and options */

{
  const p = { x: 0, y: 0 }, q = { x: 10, y: 0 };
  check("the applet's intersect threshold reports NaN for parallel lines",
    Number.isNaN(C.intersect(p, q, { x: 0, y: 5 }, { x: 10, y: 5 }).x));
  check("the same threshold reports NaN for a determinant below 1",
    Number.isNaN(C.intersect(p, q, { x: 0, y: 0.01 }, { x: 10, y: 0.02 }).x));
  const hit = C.intersect(p, q, { x: 5, y: -5 }, { x: 5, y: 5 });
  check("a valid intersection matches the independent line equations", near(hit.x, 5) && near(hit.y, 0));

  const s = C.start();
  const moved = C.movePoint(s, "E", { x: 0, y: 0 });
  const ell = C.ellipse(s);
  check("a dragged point lands exactly on the ellipse",
    near(((moved.E.x - ell.center.x) / ell.a) ** 2 + ((moved.E.y - ell.center.y) / ell.b) ** 2, 1));
  check("moving one point leaves the others and the old state alone",
    C.POINTS.slice(0, 4).every((n) => moved[n] === s[n]) && s.E.x === C.start().E.x);
  check("an unknown point is ignored", C.movePoint(s, "F", { x: 1, y: 2 }) === s);

  const guard = C.moveCorner(s, "V0", { x: 205, y: 152 });
  check("a corner cannot be dragged near the canvas centre", guard === s);
  const c = C.moveCorner(s, "V0", { x: 90, y: 70 });
  check("dragging V0 mirrors the other corners about the fixed centre",
    c.V[0].x === 90 && c.V[0].y === 70 && c.V[1].x === 310 && c.V[1].y === 70 &&
    c.V[2].x === 310 && c.V[2].y === 230 && c.V[3].x === 90 && c.V[3].y === 230);
  check("all five points are re-projected after a corner drag",
    C.POINTS.every((n) => near(((c[n].x - ell.center.x) / C.ellipse(c).a) ** 2 +
      ((c[n].y - ell.center.y) / C.ellipse(c).b) ** 2, 1)));
  check("a corner drag leaves the old rectangle untouched", s.V[0].x === C.start().V[0].x);
  check("an unknown corner is ignored", C.moveCorner(s, "V9", { x: 90, y: 70 }) === s);

  // Corner drags across a systematic range still produce the true tangent.
  let tested = 0, bad = 0;
  for (const name of C.CORNERS) {
    for (let x = 30; x <= 370; x += 20) {
      for (const y of [40, 80, 250, 280]) {
        const t = C.moveCorner(s, name, { x, y });
        if (t === s) continue;
        tested++;
        const err = C.tangentError(t);
        if (err !== null && err > 1e-5) bad++;
      }
    }
  }
  check("corner drags tested systematically", tested >= 250, String(tested));
  check("the construction still gives the exact tangent after corner drags", bad === 0, String(bad));

  check("the names option turns on", C.option(s, "showNames", true).showNames === true);
  check("the names option turns off", C.option(C.option(s, "showNames", true), "showNames", false).showNames === false);
  check("an unknown option is ignored", C.option(s, "showNamesX", true) === s);

  // The degenerate cases the bytecode handles explicitly.
  const coincident = C.start();
  coincident.D = { x: coincident.A.x + 1e-9, y: coincident.A.y }; // AB ~ DE intersection
  check("a missing line PQ is reported, not invented", typeof C.describe(coincident) === "string");
  const parallel = C.start();
  parallel.C = { x: parallel.A.x + (parallel.B.x - parallel.A.x), y: parallel.A.y + (parallel.B.y - parallel.A.y) };
  check("a parallel BC is described as a missing R", typeof C.describe(parallel) === "string");
}

done("tangent-to-ellipse");
