#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley-cardi/morley-cardi-core.js.
 *
 *   node porting/check-morley-cardi.mjs
 *
 * Part 1 is a second transcription of the applet's own bytecode:
 * SymmetricFunctions.GetSymmFuncs, MorleyCardiCanvas.DrawCardioid,
 * CircularCardioid.GetCardioidPoint / DrawTangentAt, Hypocycloid.Compute and
 * GeoSDoub.FindCircumcenter. It is compared with the core over 300
 * configurations x all five choices of four turns (1,500 cardioids), as well
 * as the fixed, evenly spaced opening position.
 *
 * Part 2 checks the page's claims without sampling: each cardioid really
 * touches the four directed tangents at u = t (zero signed distance and zero
 * derivative there), each centre equals S - (1 + 1/P)t_j, the five centres lie
 * on the circle the applet draws through three of them, the hypocycloid has
 * five cusps, and the cardioid's two coefficients have the ratio 2:1.
 *
 * Part 3 covers the options, the glider constraint, degenerate turns and the
 * demo's "done" state (no win and no loss).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley-cardi/morley-cardi-core.js", "MorleyCardiCore");

const Z = { x: 0, y: 0 };
const ONE = { x: 1, y: 0 };
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closeP = (a, b, tol) => !!a && !!b && close(a.x, b.x, tol) && close(a.y, b.y, tol);
const TAU = 2 * Math.PI;

/* ------------------------------------------------------------------------- *
 * A literal, independent transcription of the classes in classes.zip.
 * DoubComplex: Sum/Prod/Div/Times/Pow/Primary, with Div's s_Eps = 0.001.
 * ------------------------------------------------------------------------- */
const jSum = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const jDiff = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const jProd = (a, b) => ({ x: a.x * b.x - a.y * b.y, y: a.x * b.y + a.y * b.x });
const jDiv = (a, b) => {
  const q = b.x * b.x + b.y * b.y;
  if (q <= 0.001) return { x: Infinity, y: Infinity };
  return {
    x: (a.x * b.x + a.y * b.y) / q,
    y: (a.y * b.x - a.x * b.y) / q,
  };
};
const jTimes = (a, k) => ({ x: a.x * k, y: a.y * k });
const jPow = (a, n) => { let r = { ...ONE }; for (let i = 0; i < n; i++) r = jProd(r, a); return r; };
const jPrimary = (n, k) => ({ x: Math.cos((TAU * k) / n), y: Math.sin((TAU * k) / n) });
const jAbsSq = (a) => a.x * a.x + a.y * a.y;
const jAbs = (a) => Math.sqrt(jAbsSq(a));

/* SymmetricFunctions.GetSymmFuncs: Compute(a, k) for k = 0..n-1, then
 * ArrayToVector. Note the descending inner loop and the +z at j == 0. */
function jSymm(numbers) {
  const out = numbers.map(() => ({ ...Z }));
  for (let k = 0; k < numbers.length; k++) {
    if (k === 0) { out[0] = { ...numbers[0] }; continue; }
    for (let j = k; j >= 0; j--) {
      out[j] = j === 0
        ? jSum(out[j], numbers[k])
        : jSum(out[j], jProd(numbers[k], out[j - 1]));
    }
  }
  return out;
}

/* MorleyCardiCanvas.DrawCardioid: four turns plus (-1)/(their product), then
 * CircularCardioid.Draw with a = e1, b = -2e2/3, c = e3/3 and
 * GetCardioidPoint(u) = a + b/u + c/u^2. */
function jCardioid(four) {
  const product = four.reduce((a, b) => jProd(a, b), { ...ONE });
  const numbers = [...four, jDiv({ x: -1, y: 0 }, product)];
  const e = jSymm(numbers);
  const a = e[0], b = jTimes(e[1], -2 / 3), c = jTimes(e[2], 1 / 3);
  const point = (u) => jSum(a, jSum(jDiv(b, u), jDiv(c, jProd(u, u))));
  return { a, b, c, point, numbers };
}

/* CircularCardioid.Draw's drawing centre and ShowCircle radius, in pixels. */
function jCardioidCenterAndRadius(card) {
  const centre = {
    x: 200 + 50 * card.a.x,
    y: 125 + 50 * card.a.y,
  };
  const far = card.point(jDiv(card.c, card.b));
  const radius = Math.hypot(centre.x - (200 + 50 * far.x), centre.y - (125 + 50 * far.y));
  return { centre, radius };
}

/* CircularCardioid.DrawTangentAt:  t -> line through the hypocycloid point
 * offset by a quarter turn of t/(1+t^5), with direction (w.y, -w.x). */
function jTangent(t) {
  const onCurve = jTimes(jDiff(jTimes(t, 4), jDiv(ONE, jPow(t, 4))), 1 / 3);
  const w = jTimes(jDiv(t, jSum(ONE, jPow(t, 5))), 50);
  const anchor = { x: 200 + 50 * onCurve.x + w.y, y: 125 + 50 * onCurve.y - w.x };
  return { p: anchor, dir: { x: w.y, y: -w.x } };
}

/* Hypocycloid.Compute(0, 1, 0, k) * SetScale + the canvas centre. */
function jHypocycloid(k) {
  const u = jPrimary(64, k);
  const z = jTimes(jDiff(jTimes(u, 4), jDiv(ONE, jPow(u, 4))), 1 / 3);
  return { x: 200 + 50 * z.x, y: 125 + 50 * z.y };
}

/* GeoSDoub.FindCircumcenter: two perpendicular bisectors, then Intersect. */
function jCircumcenter(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
  const p1 = { x: m1.x + a.y - b.y, y: m1.y - a.x + b.x };
  const p2 = { x: m2.x + a.y - c.y, y: m2.y - a.x + c.x };
  const rx = m1.x - p1.x, ry = m1.y - p1.y;
  const sx = m2.x - p2.x, sy = m2.y - p2.y;
  const den = rx * sy - sx * ry;
  if (Math.abs(den) < 1e-12) return { x: NaN, y: NaN };
  const t = ((m2.x - m1.x) * sy - (m2.y - m1.y) * sx) / den;
  return { x: m1.x + rx * t, y: m1.y + ry * t };
}

function jSignedDistance(p, line) {
  const vx = p.x - line.p.x, vy = p.y - line.p.y;
  return (vx * line.dir.y - vy * line.dir.x) / Math.hypot(line.dir.x, line.dir.y);
}

/* --------------------------------------------------- 1. the opening picture */

{
  equal("the applet's suggested canvas", C.VIEW, { x: 0, y: 0, width: 400, height: 250 });
  check("origin and scale match init()", C.ORIGIN.x === 200 && C.ORIGIN.y === 125 && C.SCALE === 50);
  equal("the control circle is R + A from the lower left", C.CONTROL, { x: 70, y: 180, r: 50 });
  check("m_nCusps = 5 and the hypocycloid gets order 4", C.CUSPS === 5 && C.N === 5);
  check("sampling matches Hypocycloid (64) and CircularCardioid (50)",
    C.HYPO_SAMPLES === 64 && C.CARDIOID_SAMPLES === 50);
  equal("the six selector labels match MorleyCardiPanel", C.OMIT_LABELS, [
    "Show all 5 lines", "Omit 1st tangent", "Omit 2nd tangent",
    "Omit 3rd tangent", "Omit 4th tangent", "Omit 5th tangent",
  ]);

  const s = C.start({});
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  check("the opening turn angles are evenly spread (the applet randomises them)",
    s.turns.every((t, i) => close(wrap(Math.atan2(t.y, t.x) - (-Math.PI / 7 + (TAU * i) / 5)), 0, 1e-12)));
  check("every opening turn is a unit complex number", s.turns.every((t) => close(jAbs(t), 1, 1e-12)));
  check("the opening picture shows all five tangents and no overlays",
    s.omit === null && !s.showCircles && !s.showCenters && !s.showMorley && s.explored === false);
  check("an unexplored demonstration has no result", C.result(s) === null);
  check("the applet's initial drawing has no selected glider", C.geometry(s).handles.length === 5);
}

/* ------------------------------------- 2. the core vs the applet's bytecode */

{
  let worstPath = 0, worstCentre = 0, worstRadius = 0, worstTangent = 0, worstHypo = 0;
  let worstCircum = 0, compared = 0;
  const rand = rng(8675309);

  const configurations = [C.start({}).turns];
  for (let k = 0; k < 300; k++) {
    // Fixed angles, wide spreads, near-coincident turns and free random ones:
    // all of them are legal positions of the five gliders on the control circle.
    const spread = [0.01, 0.2, 1, TAU][k % 4];
    const angles = [];
    for (let i = 0; i < 5; i++) {
      angles.push(k < 4
        ? -Math.PI / 7 + (TAU * i) / 5 + spread * (i % 2 ? 1 : -1)
        : rand() * TAU);
    }
    configurations.push(angles.map((a) => ({ x: Math.cos(a), y: Math.sin(a) })));
  }

  for (let cfg = 0; cfg < configurations.length; cfg++) {
    const turns = configurations[cfg];
    const s = { ...C.start({}), turns, explored: true };

    // The fixed curve: 65 samples against Hypocycloid.Compute.
    for (let k = 0; k <= 64; k++) {
      worstHypo = Math.max(worstHypo, d(C.hypocycloidPoint(k), jHypocycloid(k)));
    }

    // The five directed tangents against DrawTangentAt. A turn within 0.03
    // radians of a cusp has |1 + t^5|^2 <= 0.001: DoubComplex.Div returns
    // Infinity there in both programs, so there is no finite line to compare.
    for (const t of turns) {
      const core = C.tangentAt(t), applet = jTangent(t);
      if (!Number.isFinite(core.p.x) || !Number.isFinite(applet.p.x)) continue;
      worstTangent = Math.max(worstTangent, d(core.p, applet.p), d(core.dir, applet.dir));
    }

    for (const omit of [null, 0, 1, 2, 3, 4]) {
      const used = omit === null ? turns : turns.filter((_, i) => i !== omit);
      for (const four of omit === null
        ? turns.map((_, j) => turns.filter((_, i) => i !== j))
        : [used]) {
        const coreCard = C.cardioidFor(four);
        const appletCard = jCardioid(four);
        // Compare e1..e3 directly through the sampled curve, which uses all three.
        for (let k = 0; k <= 50; k++) {
          const u = jPrimary(50, k);
          const p = {
            x: 200 + 50 * appletCard.point(u).x,
            y: 125 + 50 * appletCard.point(u).y,
          };
          const q = C.toBoard(coreCard.point(u));
          worstPath = Math.max(worstPath, d(p, q));
        }
        const cc = jCardioidCenterAndRadius(appletCard);
        worstCentre = Math.max(worstCentre, d(C.toBoard(coreCard.centre), cc.centre));
        if (coreCard.generating && Number.isFinite(cc.radius)) {
          worstRadius = Math.max(worstRadius, Math.abs(coreCard.generating.radius - cc.radius));
        }
        compared++;
      }
    }

    // The applet draws the 5-point circle from centres 0, 1, 2 and centre 4.
    const centres = turns.map((_, j) => {
      const card = jCardioid(turns.filter((_, i) => i !== j));
      return jCardioidCenterAndRadius(card).centre;
    });
    const circ = jCircumcenter(centres[0], centres[1], centres[2]);
    if (Number.isFinite(circ.x)) {
      const g = C.geometry({ ...s, showMorley: true });
      if (g.morleyCircle) worstCircum = Math.max(worstCircum, d(g.morleyCircle.centre, circ),
        Math.abs(g.morleyCircle.radius - d(circ, centres[4])));
    }
  }

  check(`cardioid curves match DrawCardioid/GetCardioidPoint in ${compared} cases`,
    worstPath < 1e-9, `worst ${worstPath}`);
  check("cardioid centres match the applet's pixel centre", worstCentre < 1e-9, `worst ${worstCentre}`);
  check("generating-circle radii match ShowCircle", worstRadius < 1e-9, `worst ${worstRadius}`);
  check("all 65 hypocycloid points match Hypocycloid.Compute", worstHypo < 1e-9, `worst ${worstHypo}`);
  check("all five tangent lines match DrawTangentAt", worstTangent < 1e-9, `worst ${worstTangent}`);
  check("the 5-point circle matches the applet's circumcircle", worstCircum < 1e-8, `worst ${worstCircum}`);
}

/* ---------------------------------------------- 3. the page's claims, exactly */

{
  const rand = rng(424242);
  let worstTouch = 0, worstDerivative = 0, worstCentreFormula = 0, worstCircle = 0;
  let worstRatio = 0, worstCusp = 0, tested = 0;
  const cases = [C.start({}).turns];
  for (let k = 0; k < 250; k++) {
    const angles = Array.from({ length: 5 }, (_, i) =>
      k < 5 ? -Math.PI / 7 + (TAU * i) / 5 + 0.0001 * k : rand() * TAU);
    cases.push(angles.map((a) => ({ x: Math.cos(a), y: Math.sin(a) })));
  }
  for (const turns of cases) {
    const state = { ...C.start({}), turns, explored: true };
    const all = C.claims(state);
    check("the five centres lie on one circle", all.centresOnCircle);
    check("each centre is S - (1 + 1/P)t_j", all.centreFormula);
    check("each cardioid touches all four of its lines", all.tangentToFourLines);

    const product = turns.reduce((a, b) => jProd(a, b), { ...ONE });
    const total = turns.reduce((a, b) => jSum(a, b), { ...Z });
    const factor = jSum(ONE, jDiv(ONE, product));
    for (let j = 0; j < 5; j++) {
      const four = turns.filter((_, i) => i !== j);
      const card = C.cardioidFor(four);
      worstCentreFormula = Math.max(worstCentreFormula, d(card.centre, jDiff(total, jProd(turns[j], factor))));
      worstRatio = Math.max(worstRatio, Math.abs(jAbs(card.b) - 2 * jAbs(card.c)));
      for (const t of four) {
        const line = jTangent(t);
        if (!Number.isFinite(line.dir.x)) continue; // cusp: the applet's line is at infinity
        const h = 1e-6;
        const angle = Math.atan2(t.y, t.x);
        const before = C.toBoard(card.point({ x: Math.cos(angle - h), y: Math.sin(angle - h) }));
        const after = C.toBoard(card.point({ x: Math.cos(angle + h), y: Math.sin(angle + h) }));
        const at = C.toBoard(card.point(t));
        worstTouch = Math.max(worstTouch, Math.abs(jSignedDistance(at, line)));
        worstDerivative = Math.max(worstDerivative,
          Math.abs(jSignedDistance(after, line) - jSignedDistance(before, line)) / (2 * h));
      }
    }
    const centres = turns.map((_, j) => C.toBoard(C.cardioidFor(turns.filter((_, i) => i !== j)).centre));
    const circ = jCircumcenter(centres[0], centres[1], centres[2]);
    if (Number.isFinite(circ.x)) {
      const radius = d(circ, centres[4]);
      worstCircle = Math.max(worstCircle, ...centres.map((c) => Math.abs(d(c, circ) - radius)));
    }
    tested++;
  }
  check(`zero signed distance at all 4 x 5 tangencies over ${tested} configurations`,
    worstTouch < 1e-9, `worst ${worstTouch}`);
  check("the signed distance has zero derivative there (touching, not crossing)",
    worstDerivative < 1e-7, `worst ${worstDerivative}`);
  check("the closed centre formula agrees with the drawn centres", worstCentreFormula < 1e-9,
    `worst ${worstCentreFormula}`);
  check("the five drawn centres are equidistant from the circumcentre", worstCircle < 1e-8,
    `worst ${worstCircle}`);
  check("|b| = 2|c|: the cardioid is a circle rolling on an equal circle",
    worstRatio < 1e-9, `worst ${worstRatio}`);

  // Five cusps: z'(u) = 4i(u + u^-4) vanishes exactly when u^5 = -1.
  for (let k = 0; k < 5; k++) {
    const angle = (Math.PI + TAU * k) / 5;
    const u = { x: Math.cos(angle), y: Math.sin(angle) };
    const h = 1e-7;
    const before = jHypocycloidIndex(Math.cos(angle - h), Math.sin(angle - h));
    const after = jHypocycloidIndex(Math.cos(angle + h), Math.sin(angle + h));
    worstCusp = Math.max(worstCusp,
      Math.hypot(after.x - before.x, after.y - before.y) / (2 * h * 50));
  }
  check("the hypocycloid has cusps at the five roots of u^5 = -1",
    worstCusp < 1e-5, `worst normalised speed ${worstCusp}`);
}

function jHypocycloidIndex(x, y) {
  const u = { x, y };
  const z = jTimes(jDiff(jTimes(u, 4), jDiv(ONE, jPow(u, 4))), 1 / 3);
  return { x: 50 * z.x, y: 50 * z.y };
}

/* ------------------------------------- 4. options, gliders and the demo's end */

{
  const s = C.start({});
  check("there are 5 + 6 + 3 + 1 legal moves", C.legalMoves(s).length === 15);
  check("turn index and angle are both required",
    C.move(s, { type: "turn", index: 2, angle: 0.7 }).turns[2].x === Math.cos(0.7)
    && C.move(s, { type: "turn", index: 5, angle: 0.7 }) === null
    && C.move(s, { type: "turn", index: 2, angle: NaN }) === null);
  check("moving a turn leaves the old position untouched",
    s.turns[0].x === Math.cos(-Math.PI / 7) && C.move(s, { type: "turn", index: 0, angle: 1 }).turns[0].x === Math.cos(1));

  const omitted = C.move(s, { type: "omit", value: 2 });
  const og = C.geometry(omitted);
  check("omitting a tangent leaves four lines and one cardioid",
    omitted.omit === 2 && og.lines.filter(Boolean).length === 4 && og.cards.filter(Boolean).length === 1);
  check("the omitted tangent is the chosen one", og.lines[2] === null && !!og.cards[2]);
  const enabled = C.move({ ...s, showMorley: true }, { type: "omit", value: 0 });
  check("the panel clears the 5-point circle when a line is omitted", enabled.showMorley === false);
  check("the 5-point circle cannot be switched on while a line is omitted",
    C.move(enabled, { type: "toggle", key: "showMorley", value: true }) === null);
  const restored = C.move(enabled, { type: "omit", value: null });
  check("showing all lines makes three cardioids' circle available again",
    restored.omit === null && C.move(restored, { type: "toggle", key: "showMorley", value: true }).showMorley === true);
  check("the three checkboxes toggle all three overlays",
    ["showCircles", "showCenters", "showMorley"].every((key) =>
      C.move(s, { type: "toggle", key, value: true })[key] === true));
  check("bad options are refused",
    C.move(s, { type: "omit", value: 5 }) === null
    && C.move(s, { type: "toggle", key: "unknown", value: true }) === null
    && C.move(s, { type: "nope" }) === null && C.move(s, null) === null);
  check("reset restores the opening position", C.move(omitted, { type: "reset" }).omit === null);

  const raw = { x: CONTROL_X() + 13, y: CONTROL_Y() + 17 };
  const projected = C.clampHandle(raw);
  check("a glider stays on the control circle", close(d(projected, C.CONTROL), C.CONTROL.r, 1e-9));
  check("dragging keeps the glider's direction", close(Math.atan2(projected.y - 180, projected.x - 70),
    Math.atan2(17, 13), 1e-12));
  check("the angle is read back in board units", close(C.angleFrom(projected), Math.atan2(17, 13), 1e-12));
  check("a glider's handle point lies on the control circle",
    close(d(C.handlePoint(s.turns[3]), C.CONTROL), 50, 1e-9));

  check("an explored picture is finished without a win or a loss",
    C.result(omitted) === "done" && C.result(enabled) === "done" && C.result(C.move(s, { type: "reset" })) === null);
  check("the status describes the current number of lines and curves",
    C.describe(s).includes("5 tangents, 5 cardioids") && C.describe(omitted).includes("4 tangents, 1 cardioid"));

  // Nearly coincident turns are legal (the applet's gliders can overlap).
  const tight = { ...s, turns: Array.from({ length: 5 }, (_, i) => ({ x: Math.cos(i * 1e-8), y: Math.sin(i * 1e-8) })) };
  const tightClaims = C.claims(tight);
  check("nearly coincident turns do not create NaN geometry",
    Number.isFinite(C.geometry(tight).cards[0].path[7].x) && tightClaims.centreFormula);
}

function CONTROL_X() { return C.CONTROL.x; }
function CONTROL_Y() { return C.CONTROL.y; }

done("morley-cardi");
