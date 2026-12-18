#!/usr/bin/env node
"use strict";

/*
 * Logic test for seesaw/seesaw-core.js.
 *
 *   node porting/check-seesaw.mjs
 *
 * Section 1 checks the state API: start, clamping, purity, display options,
 * and the demo's absence of a win/loss result.
 *
 * Section 2 transcribes SeeSawCanvas.Draw() and Perp() a second time using
 * Cramer's rule (matching GeoSDoub.Intersect) and compares every constructed
 * point (A, B, Y, E, F, G) and radius R across a grid + random sample of
 * (O, X) pairs.
 *
 * Section 3 checks every mathematical claim from the cut-the-knot.org page
 * (https://www.cut-the-knot.org/Curriculum/Geometry/SeeSaw.shtml):
 *   - Hint: equal tangents AE = EX and BF = FX
 *   - Claim 1: AF, BE, XY are concurrent at G (G lies on XY)
 *   - Claim 2 (Statement 1): XY bisects angle EYF (angle EYX = angle FYX)
 *   - Claim 3 (Statement 2): GX = GY (G is the midpoint of XY)
 *   - Claim 4 (Statement 3): EO is orthogonal to FO (angle EOF = 90 deg)
 *   - Claim 5: XY is the harmonic mean of AE and BF
 *   - Claim 6: OA (= OB = R) is the geometric mean of AE and BF
 *   - Plus lower-semicircle symmetry and degenerate input rejection.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const Core = loadCore("seesaw/seesaw-core.js", "SeesawCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;

/* ------------------------------------------------------------ 1. the state */

{
  const st = Core.start();
  check("a new position has O and X on the board",
    [st.O, st.X].every((p) => finite(p) &&
      p.x >= 0 && p.x <= Core.VIEW.width && p.y >= 0 && p.y <= Core.VIEW.height));
  check("the starting point X is above O with a non-trivial radius",
    st.X.y < st.O.y && dist(st.O, st.X) > 50);
  check("an illustration has no win or loss", Core.result(st) === null);
  check("default options have names on and overlay none",
    st.options.names === true && st.options.overlay === "none");

  const moved = Core.movePoint(st, "X", { x: -50, y: 9000 });
  check("dragging a point clamps to the board margins",
    moved.X.x === 12 && moved.X.y === Core.VIEW.height - 12);
  check("moving a point does not mutate the old state",
    st.X.x === Core.START.X.x && moved.X !== st.X);
  check("unknown point names or NaN coordinates are ignored",
    Core.movePoint(st, "Z", { x: 50, y: 50 }) === st &&
    Core.movePoint(st, "O", { x: NaN, y: 50 }) === st);

  const st1 = Core.setOption(st, "overlay", "statement1");
  const stNames = Core.setOption(st1, "names", false);
  check("options update cleanly without touching O or X",
    st1.options.overlay === "statement1" &&
    stNames.options.names === false &&
    stNames.O === st.O &&
    Core.setOption(st, "overlay", "bogus") === st &&
    Core.setOption(st, "unknown", true) === st);

  const g = Core.compute(st);
  check("the start position produces a valid construction", g.valid === true);
  check("compute does not mutate its argument",
    st.O.x === Core.START.O.x && st.X.y === Core.START.X.y);
}

/* --------------------- 2. literal transcription of SeeSawCanvas.Draw() --- */

const J = (() => {
  const jDist = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);

  // SeeSawCanvas.Perp(p1, p2)
  function perp(p1, p2) {
    const p3 = {
      x: p1.x + (p2.y - p1.y) * 10.0,
      y: p1.y - (p2.x - p1.x) * 10.0,
    };
    return [p1, p3];
  }

  // GeoSDoub.Intersect(a, b, c, d) via Cramer's rule
  function intersect(a, b, c, d) {
    const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
    const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
    const det = A1 * B2 - A2 * B1;
    if (Math.abs(det) < 1e-9) return { x: NaN, y: NaN };
    return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
  }

  // GeoSDoub.NearestPoint(p, a, b)
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  function draw(O, X) {
    const R = jDist(O, X);
    const A = { x: O.x - R, y: O.y };
    const L11 = perp(A, O);
    const B = { x: O.x + R, y: O.y };
    const L12 = perp(B, O);
    const L13 = perp(X, O);
    const Y = nearestPoint(X, A, B);
    const E = intersect(L11[0], L11[1], L13[0], L13[1]);
    const F = intersect(L12[0], L12[1], L13[0], L13[1]);
    const G = intersect(B, E, A, F);
    return { R, A, B, Y, E, F, G };
  }

  return { draw };
})();

const cases = [];
for (const ox of [120, 200, 280]) {
  for (const oy of [150, 210, 250]) {
    for (const r of [35, 70, 105]) {
      for (let k = 1; k <= 17; k++) {
        const theta = (Math.PI * k) / 18; // 10 deg .. 170 deg
        cases.push([
          { x: ox, y: oy },
          { x: ox + r * Math.cos(theta), y: oy - r * Math.sin(theta) },
        ]);
      }
    }
  }
}
const rand = rng(20261218);
for (let i = 0; i < 600; i++) {
  const O = { x: 80 + rand() * 240, y: 120 + rand() * 140 };
  const r = 20 + rand() * 110;
  const theta = 0.08 + rand() * (Math.PI - 0.16);
  const X = { x: O.x + r * Math.cos(theta), y: O.y - r * Math.sin(theta) };
  cases.push([O, X]);
}

{
  let compared = 0;
  let maxErrR = 0, maxErrABY = 0, maxErrEF = 0, maxErrG = 0;
  for (const [O, X] of cases) {
    const g = Core.compute({ O, X });
    const app = J.draw(O, X);
    if (!g.valid || ![app.A, app.B, app.Y, app.E, app.F, app.G].every(finite)) continue;
    compared++;
    maxErrR = Math.max(maxErrR, Math.abs(g.R - app.R));
    maxErrABY = Math.max(maxErrABY, dist(g.A, app.A), dist(g.B, app.B), dist(g.Y, app.Y));
    maxErrEF = Math.max(maxErrEF, dist(g.E, app.E), dist(g.F, app.F));
    maxErrG = Math.max(maxErrG, dist(g.G, app.G));
  }
  check("comparison covered over 1,000 configurations", compared > 1000, `${compared} compared`);
  check("radius R matches the applet transcription", maxErrR < 1e-10, `max ${maxErrR}`);
  check("A, B, Y match the applet transcription", maxErrABY < 1e-10, `max ${maxErrABY}`);
  check("tangent intersections E and F match the applet transcription", maxErrEF < 1e-8, `max ${maxErrEF}`);
  check("diagonal crossing G matches the applet transcription", maxErrG < 1e-8, `max ${maxErrG}`);
}

/* --------------------- 3. all six claims on cut-the-knot.org ------------- */

{
  let worstTangents = 0;
  let worstConcurrency = 0;
  let worstMidpoint = 0;
  let worstBisector = 0;
  let worstOrtho = 0;
  let worstHarmonic = 0;
  let worstGeometric = 0;

  for (const [O, X] of cases) {
    const g = Core.compute({ O, X });
    if (!g.valid) continue;

    // Hint: AE = EX and BF = FX
    worstTangents = Math.max(
      worstTangents,
      Math.abs(g.AE - g.EX) / g.R,
      Math.abs(g.BF - g.FX) / g.R
    );

    // Claim 1: G lies on vertical line XY (G.x === X.x === Y.x)
    worstConcurrency = Math.max(worstConcurrency, Math.abs(g.G.x - g.X.x) / g.R);

    // Claim 3 (Statement 2): GX = GY = XY / 2
    worstMidpoint = Math.max(
      worstMidpoint,
      Math.abs(g.GX - g.GY) / g.R,
      Math.abs(g.GX - g.XY / 2) / g.R
    );

    // Claim 2 (Statement 1): XY bisects angle EYF
    worstBisector = Math.max(worstBisector, Math.abs(g.angleEYX - g.angleFYX));

    // Claim 4 (Statement 3): OE perpendicular to OF
    const oe = { x: g.E.x - g.O.x, y: g.E.y - g.O.y };
    const of = { x: g.F.x - g.O.x, y: g.F.y - g.O.y };
    const cosEOF = dot(oe, of) / (dist(g.O, g.E) * dist(g.O, g.F));
    worstOrtho = Math.max(worstOrtho, Math.abs(cosEOF), Math.abs(g.angleEOF - Math.PI / 2));

    // Claim 5: XY is the harmonic mean of AE and BF
    worstHarmonic = Math.max(worstHarmonic, Math.abs(g.XY - g.harmonicMean) / g.R);

    // Claim 6: R = OA = OB is the geometric mean of AE and BF
    worstGeometric = Math.max(worstGeometric, Math.abs(g.R - g.geometricMean) / g.R);
  }

  check("Hint: tangent segments match (AE = EX and BF = FX)", worstTangents < 1e-9, `max ${worstTangents}`);
  check("Claim 1: AF, BE and XY are concurrent at G", worstConcurrency < 1e-9, `max ${worstConcurrency}`);
  check("Claim 2 (Statement 1): XY bisects angle EYF", worstBisector < 1e-9, `max ${worstBisector}`);
  check("Claim 3 (Statement 2): G is the midpoint of XY (GX = GY)", worstMidpoint < 1e-9, `max ${worstMidpoint}`);
  check("Claim 4 (Statement 3): OE is orthogonal to OF (90 deg)", worstOrtho < 1e-9, `max ${worstOrtho}`);
  check("Claim 5: XY is the harmonic mean of AE and BF", worstHarmonic < 1e-9, `max ${worstHarmonic}`);
  check("Claim 6: OA (= OB = R) is the geometric mean of AE and BF", worstGeometric < 1e-9, `max ${worstGeometric}`);
}

{
  // Lower semicircle reflection (X below O) preserves all invariants.
  const low = Core.compute({ O: { x: 200, y: 120 }, X: { x: 245, y: 190 } });
  check("lower semicircle (X below O) is valid and preserves all invariants",
    low.valid &&
    low.upper === false &&
    Math.abs(low.G.x - low.X.x) < 1e-9 &&
    Math.abs(low.GX - low.GY) < 1e-9 &&
    Math.abs(low.angleEOF - Math.PI / 2) < 1e-9);

  // Degenerate cases are safely rejected without NaN.
  check("horizontal X (X.y === O.y) is rejected safely",
    Core.compute({ O: { x: 200, y: 200 }, X: { x: 120, y: 200 } }).valid === false);
  check("coincident O and X are rejected safely",
    Core.compute({ O: { x: 200, y: 200 }, X: { x: 200, y: 200 } }).valid === false);
}

done("seesaw");
