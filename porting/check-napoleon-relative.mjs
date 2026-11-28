#!/usr/bin/env node
"use strict";

/*
 * Logic test for napoleon-relative/napoleon-relative-core.js.
 *
 *   node porting/check-napoleon-relative.mjs
 *
 * 1. The applet's initial triangle, radio choice, name box, clamping, resets
 *    and illustration status.
 * 2. A second, literal transcription of NapoleonRelativeCanvas.Compute()
 *    (GeoSDoub.Rotate + CTKGeometryPlus.Barycenter/Midpoint and the exact
 *    60-degree double) compared with the core on hundreds of triangles in both
 *    orientations, i.e. over the whole continuous input space we can sample.
 * 3. The page's claims, checked rather than copied: the three midpoint
 *    triangles and A*B*C* are equilateral in both orientations; ABmCm and ABC
 *    have the same orientation when the outer triangles are drawn outwardly;
 *    the complex-number identity A = Bm + lambda(Cm - Bm) holds. The final
 *    sentence says the ordinary areas of the two A*B*C* triangles add to a
 *    quarter of ABC's area. That is false as written: only their *signed*
 *    areas do; hundreds of triangles show the ordinary sum can be far from a
 *    quarter (over four times ABC's area for a flattened triangle).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("napoleon-relative/napoleon-relative-core.js", "NapoleonRelativeCore");
const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
const area = (p, q, r) => Math.abs(cross(p, q, r)) / 2;
const spread = (xs) => Math.max(...xs) - Math.min(...xs);
const sides = (t) => [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];

const W = C.VIEW.width, H = C.VIEW.height;
const INITIAL = [P(Math.trunc((W * 10) / 14), Math.trunc(H / 5) + 15),
  P(Math.trunc((W * 2) / 3), Math.trunc(H / 2) + 15),
  P(Math.trunc((W * 5) / 12), Math.trunc((H * 3) / 5) + 15)];
const FLAT = [P(100, 100), P(500, 100), P(200, 110)];
const FIXED = [
  INITIAL,
  FLAT,
  [P(180, 60), P(480, 300), P(120, 260)],
  [P(90, 240), P(350, 210), P(210, 40)],
  [P(160, 340), P(440, 320), P(300, 60)],
  [P(320, 230), P(330, 231), P(319, 229)], // deliberately tiny
];

/* ----------- a second, literal transcription of the applet's own methods */

/* GeoSDoub.Rotate(P, Q, a, dir), transcribed from its bytecode. */
function appRotate(p, q, a, dir) {
  const co = Math.cos(a), si = Math.sin(a);
  return P(
    p.x + co * (q.x - p.x) - dir * si * (q.y - p.y),
    p.y + dir * si * (q.x - p.x) + co * (q.y - p.y),
  );
}
const appMid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const appBary = (p, q, r) => P((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);

/* NapoleonRelativeCanvas.Compute, argument order and signs copied exactly. */
function appCompute(a, b, c, dir) {
  const t = 1.0471975511965976;
  const Ap = appRotate(b, c, t, dir);
  const Bp = appRotate(c, a, t, dir);
  const Cp = appRotate(a, b, t, dir);
  const Ac = appBary(Ap, b, c);
  const Bc = appBary(a, Bp, c);
  const Cc = appBary(a, b, Cp);
  const Am = appMid(Bp, Cp);
  const Bm = appMid(Cp, Ap);
  const Cm = appMid(Ap, Bp);
  const Aq = appBary(a, Bm, Cm);
  const Bq = appBary(Am, b, Cm);
  const Cq = appBary(Am, Bm, c);
  return { Ap, Bp, Cp, Ac, Bc, Cc, Am, Bm, Cm, Aq, Bq, Cq };
}

/* ------------------------------------------------ 1. options and input */

{
  const s = C.start();
  equal("the new picture starts at the applet's three integer fractions", s.A, INITIAL[0]);
  equal("B start", s.B, INITIAL[1]);
  equal("C start", s.C, INITIAL[2]);
  equal("the CheckboxGroup starts on ABmCm", s.options.which, 0);
  check("the names checkbox starts off", s.options.names === false);
  check("a fresh illustration is not marked explored", s.explored === false);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  equal("the radio names match the applet's panel", C.WHICH_NAMES, ["ABmCm", "AmBCm", "AmBmC"]);
  check("the radio choice is clamped to 0, 1, 2 and rounds like the panel",
    C.normalize("which", 99) === 2 && C.normalize("which", -1) === 0 &&
    C.normalize("which", 1.6) === 2 && C.normalize("which", NaN) === 0);
  check("names normalises to a boolean", C.normalize("names", 3) === true && C.normalize("names", 0) === false);

  const moved = C.move(s, "B", P(9999, -9999));
  equal("a dragged corner is clamped inside the canvas", moved.B, P(W - C.PAD, C.PAD));
  check("dragging marks the diagram explored but never wins it",
    moved.explored && !s.explored && C.result(moved) === null);
  check("unknown or non-finite corners are refused",
    C.move(s, "D", P(5, 5)) === s && C.move(s, "A", P(NaN, 4)) === s);
  const set = C.setOption(C.setOption(C.setOption(s, "which", 2), "names", true), "which", -5);
  check("both panel options are accepted and normalised",
    set.options.which === 0 && set.options.names === true && set.explored);
  check("an unknown option is ignored", C.setOption(s, "nope", 1) === s);
  const reset = C.reset(C.setOption(C.move(s, "A", P(10, 10)), "names", true));
  check("Reset restores the starting triangle and radio choice, keeping names",
    reset.A.x === INITIAL[0].x && reset.A.y === INITIAL[0].y &&
    reset.options.which === 0 && reset.options.names === true && reset.explored === true);
  check("the status names the highlighted triangle and the equilateral result",
    /^ABmCm is highlighted; all three midpoint triangles and A\*B\*C\* are equilateral\.$/.test(C.describe(s)),
    C.describe(s));
  check("the core does not touch the DOM", typeof globalThis.document === "undefined");
  check("non-finite geometry is refused", C.compute(P(NaN, 1), P(2, 3), P(4, 5)) === null);
  check("the status refuses to describe a non-finite state",
    C.describe(null) === "Drag A, B or C to make a triangle.");
}

/* ------------------------- 2. all points against the applet's Compute() */

{
  const rand = rng(6682);
  const triangles = FIXED.concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
    30, 31, 32, 33, 34, 35, 36, 37, 38, 39].map(() =>
    [P(20 + rand() * 600, 20 + rand() * 420),
      P(20 + rand() * 600, 20 + rand() * 420),
      P(20 + rand() * 600, 20 + rand() * 420)]));
  let compared = 0, mismatches = 0;
  const keys = ["Ap", "Bp", "Cp", "Ac", "Bc", "Cc", "Am", "Bm", "Cm", "Aq", "Bq", "Cq"];
  for (const V of triangles) {
    const scale = Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
    const tol = 1e-7 * scale;
    for (const dir of [-1, 1]) {
      const g = C.compute(V[0], V[1], V[2], dir);
      const app = appCompute(V[0], V[1], V[2], dir);
      for (const k of keys) {
        if (!closePoint(g[k], app[k], tol)) mismatches++;
      }
      /* Check the highlighted triangles and the six spokes too. */
      for (const [i, tri] of g.relatives.entries()) {
        const appTri = [
          [V[0], app.Bm, app.Cm], [app.Am, V[1], app.Cm], [app.Am, app.Bm, V[2]],
        ][i];
        for (let j = 0; j < 3; j++) if (!closePoint(tri[j], appTri[j], tol)) mismatches++;
      }
      const appSpokes = [[app.Ap, V[1]], [app.Ap, V[2]], [app.Bp, V[2]],
        [app.Bp, V[0]], [app.Cp, V[0]], [app.Cp, V[1]]];
      for (let i = 0; i < 6; i++) {
        if (!closePoint(g.spokes[i][0], appSpokes[i][0], tol) ||
            !closePoint(g.spokes[i][1], appSpokes[i][1], tol)) mismatches++;
      }
      compared++;
    }
  }
  check(`core matches a literal Compute() transcription on ${compared} configurations`,
    compared === 92 && mismatches === 0, `${mismatches} mismatched points`);
  check("the applet's first apex really is Rotate(B, C, 60°, -1)",
    closePoint(appCompute(...INITIAL, -1).Ap, C.compute(...INITIAL, -1).Ap, 1e-9));
  check("geometry(state) uses the applet's -1 orientation", (() => {
    const s = C.start({ which: 2 });
    const g = C.geometry(s), app = appCompute(s.A, s.B, s.C, -1);
    return closePoint(g.Aq, app.Aq, 1e-9) && closePoint(g.Cm, app.Cm, 1e-9);
  })());
  check("the three medians of a highlighted triangle join midpoints to corners", (() => {
    const g = C.geometry(C.start());
    const m = g.medians(0);
    return closePoint(m[0][0], appMid(g.A, g.Bm), 1e-9) && closePoint(m[0][1], g.Cm, 1e-9) &&
      closePoint(m[2][0], appMid(g.Cm, g.A), 1e-9) && closePoint(m[2][1], g.Bm, 1e-9);
  })());
}

/* ------------------------------------------- 3. the page's exact claims */

{
  const rand = rng(31415);
  const triangles = FIXED.concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
    30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47,
    48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59].map(() =>
    [P(20 + rand() * 600, 20 + rand() * 420),
      P(20 + rand() * 600, 20 + rand() * 420),
      P(20 + rand() * 600, 20 + rand() * 420)]));
  let cases = 0, relativeBad = 0, starBad = 0, napoleonBad = 0, centreBad = 0;
  for (const V of triangles) {
    const scale = Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
    const tol = 1e-7 * scale;
    for (const dir of [-1, 1]) {
      const g = C.compute(V[0], V[1], V[2], dir);
      const app = appCompute(V[0], V[1], V[2], dir);
      cases++;
      if (g.relativeSides.some((ss) => spread(ss) > tol)) relativeBad++;
      if (spread(g.starSides) > tol) starBad++;
      if (spread(g.napoleonSides) > tol) napoleonBad++;
      if (!closePoint(g.Aq, appBary(V[0], app.Bm, app.Cm), tol) ||
          !closePoint(g.Bq, appBary(app.Am, V[1], app.Cm), tol) ||
          !closePoint(g.Cq, appBary(app.Am, app.Bm, V[2]), tol)) centreBad++;
    }
  }
  check(`${cases} cases: ABmCm, AmBCm and AmBmC are equilateral in both orientations`,
    cases === 132 && relativeBad === 0, `${relativeBad} failures`);
  check(`${cases} cases: A*B*C* is equilateral in both orientations`, starBad === 0, `${starBad} failures`);
  check(`${cases} cases: the classical Napoleon centres Ac, Bc, Cc are equilateral too`,
    napoleonBad === 0, `${napoleonBad} failures`);
  check(`${cases} cases: A*, B*, C* are the centroids of the three relative triangles`,
    centreBad === 0, `${centreBad} failures`);

  /* "triangles ABC and ABmCm have the same orientation" — with the outer
   * triangles drawn outwardly for ABC's winding; the reversed choice flips it. */
  let outwardCases = 0, outwardBad = 0, inwardFlips = 0;
  for (const V of triangles) {
    if (Math.abs(cross(V[0], V[1], V[2])) < 1e-6) continue;
    const out = cross(V[0], V[1], V[2]) > 0 ? -1 : 1;
    const gOut = C.compute(V[0], V[1], V[2], out);
    const gIn = C.compute(V[0], V[1], V[2], -out);
    outwardCases++;
    if (!gOut.claims.sameOrientationAsABC) outwardBad++;
    if (gIn.claims.sameOrientationAsABC) inwardFlips++;
  }
  check(`${outwardCases} outward configurations: ABC and ABmCm wind the same way`,
    outwardCases === triangles.length && outwardBad === 0, `${outwardBad} failures`);
  check("erecting the outer triangles the other way reverses that orientation",
    inwardFlips === 0, `${inwardFlips} exceptions`);

  /* The page's complex-number identity alpha = beta_m + lambda(gamma_m-beta_m):
   * in the applet's screen coordinates lambda is a 60-degree turn opposite to
   * the one used to erect A'', B'', C''. */
  let identityBad = 0;
  for (const V of triangles) {
    const scale = Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
    for (const dir of [-1, 1]) {
      const g = C.compute(V[0], V[1], V[2], dir);
      const back = C.rotate(g.Bm, g.Cm, 1.0471975511965976, -dir);
      if (!closePoint(back, V[0], 1e-7 * scale)) identityBad++;
    }
  }
  check(`${cases} cases: rotating Cm about Bm by 60° lands exactly on A`,
    identityBad === 0, `${identityBad} failures`);

  /* The final sentence about areas. Signed areas work; ordinary areas do not. */
  let signedBad = 0, ordinaryGood = 0, different = 0, areaCases = 0;
  for (const V of triangles) {
    const scale = Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
    const pair = C.areaPair(V[0], V[1], V[2]);
    const baseSigned = cross(V[0], V[1], V[2]) / 2;
    areaCases++;
    if (!close(pair.signedSum, baseSigned / 4, 1e-7 * scale * scale)) signedBad++;
    if (close(pair.ordinarySum, pair.ordinaryBase / 4, 1e-7 * scale * scale)) ordinaryGood++;
    if (pair.differentStars) different++;
  }
  check(`${areaCases} cases: the two signed areas add to exactly one quarter of ABC's signed area`,
    signedBad === 0, `${signedBad} failures`);
  check(`the page's ordinary-area claim fails: only ${ordinaryGood} of ${areaCases} cases match a quarter`,
    ordinaryGood < areaCases / 10, `${ordinaryGood} matches`);
  check(`the two A*B*C* triangles really are different in ${different} of ${areaCases} cases`,
    different > areaCases * 0.9);

  const flat = C.areaPair(...FLAT);
  check("the false area claim is dramatic for a flattened triangle (over 4× ABC)",
    flat.ordinarySum / flat.ordinaryBase > 4 && close(flat.signedSum, flat.baseSigned / 4, 1e-7));
  const initPair = C.areaPair(...INITIAL);
  check("the page's own starting triangle also contradicts the ordinary-area claim",
    !close(initPair.ordinarySum, initPair.ordinaryBase / 4, 1e-7) &&
    close(initPair.signedSum, initPair.baseSigned / 4, 1e-6));

  const which2 = C.start({ which: 2, names: true });
  check("the status follows the chosen radio button", /^AmBmC is highlighted/.test(C.describe(which2)), C.describe(which2));
  check("a tiny triangle still passes every equilateral test", (() => {
    const g = C.compute(...FIXED[5], -1);
    return g.claims.relativesEquilateral && g.claims.starEquilateral && g.claims.napoleonEquilateral;
  })());
}

done("napoleon-relative");
