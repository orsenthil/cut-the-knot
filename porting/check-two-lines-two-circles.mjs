#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-lines-two-circles/two-lines-two-circles-core.js.
 *
 *   node porting/check-two-lines-two-circles.mjs
 *
 * The page's claim is the 2009 USA Mathematical Olympiad statement: with
 * C(E) through X, Y, R and C(F) through X, Y, P, Q the second meeting of
 * line PE with C(F) and S the second meeting of line RF with C(E), if
 * P, Q, R, S lie on a circle then its centre lies on XY. The proof on the
 * page goes through the perpendiculars PQ ⟂ FO and RS ⟂ EO, the altitudes
 * of triangle EFO, their meeting point H (the orthocenter), and H as the
 * radical centre of the three circles. All of that is checked here on exact
 * concyclic configurations found by solving for the two dashed centres to
 * coincide (the applet's own "finished" test), because centre coincidence
 * plus the shared point P forces the two radii to be equal, so the dashed
 * circles really are one circle.
 *
 * How far the checks go:
 *  - every grid pair (P, R) for the opening X, Y (77 x 77 positions) and
 *    3000 seeded random positions are compared against a second,
 *    independent computation: circumcentres by the determinant formula and
 *    Q, S by the parametric second-intersection formula, instead of the
 *    core's perpendicular-bisector and IntersectX/IntersectY methods;
 *  - the centre-distance bound |r1 - r2| <= dc and the concyclicity error
 *    <= 2*dc are asserted on every sampled configuration, which is what
 *    makes the 0.6 finished tolerance honest (within 1.2 units, not exact);
 *  - the applet's guard (pairs closer than 2 units) is checked for each of
 *    its five pairs, at 1.9 and at exactly 2;
 *  - exact solutions of the coalescence equations are refined from a 6x6
 *    grid of seeds in Move-points mode, and the full proof chain
 *    (perpendiculars, altitudes, orthocenter, radical powers, O on XY,
 *    the three right angles of the hint) is asserted on each solution.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "two-lines-two-circles/two-lines-two-circles-core.js",
  "TwoLinesTwoCirclesCore"
);

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dotUV = (u, v) => u.x * v.x + u.y * v.y;
const normDot = (a, b, c, d) => {
  const u = sub(b, a), v = sub(d, c);
  const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
  if (nu < 1e-9 || nv < 1e-9) return null;
  return Math.abs(dotUV(u, v)) / (nu * nv);
};
const distToLine = (p, a, b) => {
  const d = dist(a, b);
  if (d < 1e-12) return NaN;
  return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / d;
};
const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const closePt = (p, q, tol) => finitePt(p) && finitePt(q) && dist(p, q) <= tol;
const pt = (x, y) => ({ x, y });

/* ------------------------------------------- 1. the start and the guards */

{
  const s = C.start({});
  check("the opening points are the applet's fractional positions",
    JSON.stringify([s.X, s.Y, s.P, s.R]) === JSON.stringify([
      { x: 280, y: 240 }, { x: 305, y: 320 }, { x: 168, y: 280 }, { x: 308, y: 160 },
    ]), JSON.stringify(s));
  check("the applet's boxes start as in the applet: Move points, no names, no hint",
    s.mode === "movePoints" && s.showNames === false && s.showHint === false &&
    C.MODES.length === 2 && C.OPTION_KEYS.length === 2);
  check("a new diagram is not finished", C.result(s) === null);

  const g = C.compute(s);
  check("the opening diagram can be drawn", g.valid === true);
  check("opening centres E and F are where the fractions put them",
    closePt(g.E, pt(414.05, 242.02), 0.02) && closePt(g.F, pt(237.30, 297.25), 0.02) &&
    Math.abs(g.circleE.r - 134.06) < 0.02 && Math.abs(g.circleF.r - 71.42) < 0.02,
    JSON.stringify({ E: g.E, F: g.F, rE: g.circleE.r, rF: g.circleF.r }));
  check("opening Q and S are the second intersections",
    closePt(g.Q, pt(298.18, 259.90), 0.02) && closePt(g.S, pt(285.70, 203.30), 0.02));
  check("opening dashed centres are 138.28 units apart, so not finished",
    Math.abs(g.centreDistance - 138.28) < 0.02 && g.finished === false);
  check("the status line quotes that distance",
    C.describe(g, s).includes("138.3"));

  const badPoint = C.movePoint(s, "Z", pt(10, 10));
  check("an unknown point name is refused", badPoint === s);
  const clamped = C.movePoint(s, "X", pt(99999, -50));
  check("dragging clamps to the board and counts the move",
    clamped.X.x === C.VIEW.width - C.MARGIN && clamped.X.y === C.MARGIN &&
    clamped.moves === 1 && s.X.x === 280);
  check("options and mode switch without moving the points",
    C.setOption(s, "showNames", true).showNames === true &&
    C.setMode(s, "adjustCircles").mode === "adjustCircles" &&
    C.setMode(s, "sideways") === s && C.setOption(s, "nope", true) === s &&
    C.setOption(s, "showHint", true).P.x === s.P.x);

  // The five guard pairs, each at 1.9 units: P-X, P-Y, R-X, R-Y, X-Y.
  const variants = [
    { P: pt(281.9, 240) }, { P: pt(306.9, 320) },
    { R: pt(281.9, 240) }, { R: pt(306.9, 320) },
    { Y: pt(281.9, 240) },
  ];
  check("each guard pair closer than 2 units stops the drawing",
    variants.every((v) => {
      const gv = C.compute(C.start(v));
      return gv.valid === false && gv.reason === "too-close";
    }));
  check("a pair at exactly 2 units passes the guard",
    C.compute(C.start({
      X: pt(200, 200), Y: pt(202, 200), P: pt(150, 260), R: pt(280, 140),
    })).valid === true);
  check("three collinear points give no circle",
    C.compute(C.start({
      X: pt(200, 200), Y: pt(300, 240), R: pt(250, 220), P: pt(180, 300),
    })).reason === "no-circle");
  check("the too-close status line says so",
    C.describe(C.compute(C.start({ P: pt(281.9, 240) })), s).includes("too close"));
}

/* ------------------------------- 2. Move points against Adjust circles */

{
  const s = C.start({});
  const g0 = C.compute(s);

  const movedP = C.movePoint(s, "P", pt(s.P.x + 70, s.P.y - 45));
  const gp = C.compute(movedP);
  check("in Move points mode P lands on the fixed circle C(F)",
    Math.abs(dist(movedP.P, g0.F) - g0.circleF.r) < 0.01,
    `P=${JSON.stringify(movedP.P)} dist=${dist(movedP.P, g0.F)} r=${g0.circleF.r}`);
  check("in Move points mode C(F) itself does not move",
    closePt(gp.circleF.c, g0.circleF.c, 0.01) &&
    Math.abs(gp.circleF.r - g0.circleF.r) < 0.01 &&
    closePt(gp.circleE.c, g0.circleE.c, 0.01));

  const movedR = C.movePoint(s, "R", pt(s.R.x + 40, s.R.y + 30));
  const gr = C.compute(movedR);
  check("in Move points mode R lands on the fixed circle C(E), which does not move",
    Math.abs(dist(movedR.R, g0.E) - g0.circleE.r) < 0.01 &&
    closePt(gr.circleE.c, g0.circleE.c, 0.01) &&
    Math.abs(gr.circleE.r - g0.circleE.r) < 0.01);

  const adj = C.setMode(s, "adjustCircles");
  const movedAdjP = C.movePoint(adj, "P", pt(s.P.x + 70, s.P.y - 45));
  const ga = C.compute(movedAdjP);
  check("in Adjust circles mode P is free and C(F) follows it, C(E) does not",
    movedAdjP.P.x === 238 && movedAdjP.P.y === 235 &&
    dist(ga.circleF.c, g0.circleF.c) > 1 &&
    closePt(ga.circleE.c, g0.circleE.c, 0.01));

  const movedX = C.movePoint(s, "X", pt(330, 260));
  const gx = C.compute(movedX);
  check("dragging X moves both circles",
    dist(gx.circleE.c, g0.circleE.c) > 1 && dist(gx.circleF.c, g0.circleF.c) > 1);

  // Projecting the centre itself is refused (the direction is undefined).
  const ontoCentre = C.clampForMove(s, "P", g0.F);
  check("asking P to be at F keeps it where it was",
    closePt(ontoCentre, s.P, 0.001), JSON.stringify(ontoCentre));
}

/* --------------------- 3. a second, independent computation of the whole */

function refCircum(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 2) return null; // |area| < 0.5: skinny, like the core's guard
  const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
}
function refCircle(a, b, c) {
  const o = refCircum(a, b, c);
  if (!o) return null;
  const r = dist(o, a);
  return Number.isFinite(r) && r > 0 ? { c: o, r } : null;
}
function refSecond(p, through, circle) {
  const d = sub(through, p), pf = sub(p, circle.c);
  const dd = dotUV(d, d);
  if (dd < 1e-12) return null;
  const t = (-2 * dotUV(d, pf)) / dd;
  return { x: p.x + t * d.x, y: p.y + t * d.y };
}
function refLineMeet(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  return { x: a.x + t * r.x, y: a.y + t * r.y };
}
function refCompute(X, Y, P, R) {
  if (dist(P, X) < 2 || dist(P, Y) < 2 || dist(R, X) < 2 || dist(R, Y) < 2 ||
      dist(X, Y) < 2) return { valid: false };
  const circleE = refCircle(R, X, Y);
  const circleF = refCircle(P, X, Y);
  if (!circleE || !circleF) return { valid: false };
  const Q = refSecond(P, circleE.c, circleF);
  const S = refSecond(R, circleF.c, circleE);
  if (!Q || !S) return { valid: false };
  const circlePRQ = refCircle(P, R, Q);
  const circlePRS = refCircle(P, R, S);
  if (!circlePRQ || !circlePRS) return { valid: false };
  return {
    valid: true, Q, S, E: circleE.c, F: circleF.c, circleE, circleF,
    circlePRQ, circlePRS,
    U: refLineMeet(P, Q, circlePRS.c, circleF.c),
    V: refLineMeet(R, S, circlePRS.c, circleE.c),
    W: refLineMeet(X, Y, circleE.c, circleF.c),
    H: refLineMeet(P, Q, R, S),
    dc: dist(circlePRQ.c, circlePRS.c),
  };
}

{
  const X = pt(280, 240), Y = pt(305, 320);
  const coords = [];
  for (let v = 60; v <= 520; v += 46) coords.push(v);
  const rows = [];
  for (let v = 50; v <= 350; v += 50) rows.push(v);

  let compared = 0, mismatches = 0, worst = 0, exempt = 0;
  let boundChecked = 0, boundBad = 0;
  const tally = (st) => {
    const g = C.compute(st);
    const r = refCompute(st.X, st.Y, st.P, st.R);
    if (g.valid !== r.valid) {
      // Two honest exemptions. (1) A chord shorter than 1 unit: the
      // applet's Other, looking for the known point within 1 unit, can
      // return the known point itself, leaving a degenerate dashed circle
      // where the parametric formula finds a genuine second point.
      // (2) A skinny dashed triangle (area under 1): both methods reject
      // it, but at slightly different boundaries.
      const chordShort = r.valid && (dist(st.P, r.Q) < 1.5 || dist(st.R, r.S) < 1.5);
      const skinny = (a, b, c) =>
        Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2 < 1;
      const skinnyDashed = r.valid &&
        (skinny(st.P, st.R, r.Q) || skinny(st.P, st.R, r.S));
      if (chordShort || skinnyDashed) {
        exempt++;
      } else {
        mismatches++;
      }
      return;
    }
    if (!g.valid) return;
    boundChecked++;
    if (Math.abs(g.circlePRQ.r - g.circlePRS.r) > g.centreDistance + 1e-9) boundBad++;
    const errS = Math.abs(dist(g.circlePRQ.c, g.S) - g.circlePRQ.r);
    if (errS > 2 * g.centreDistance + 1e-9) boundBad++;
    const near = [g.E, g.F, g.Q, g.S, g.circlePRQ.c, g.circlePRS.c]
      .every((p) => Math.abs(p.x) < 2000 && Math.abs(p.y) < 2000);
    if (!near) return;
    compared++;
    const pairs = [
      [g.E, r.E], [g.F, r.F], [g.Q, r.Q], [g.S, r.S],
      [g.circlePRQ.c, r.circlePRQ.c], [g.circlePRS.c, r.circlePRS.c],
      [g.U, r.U], [g.V, r.V], [g.W, r.W], [g.H, r.H],
    ];
    for (const [a, b] of pairs) {
      if (a === null || b === null) {
        if (a !== b) worst = Math.max(worst, 1);
      } else {
        worst = Math.max(worst, dist(a, b));
      }
    }
    if (Math.abs(g.circleE.r - r.circleE.r) > 1e-7 ||
        Math.abs(g.circleF.r - r.circleF.r) > 1e-7 ||
        Math.abs(g.circlePRQ.r - r.circlePRQ.r) > 1e-7 ||
        Math.abs(g.circlePRS.r - r.circlePRS.r) > 1e-7 ||
        Math.abs(g.centreDistance - r.dc) > 1e-7) mismatches++;
    if (Math.abs(g.centreDistance - 0.6) > 1e-7 &&
        g.finished !== (r.dc < 0.6)) mismatches++;
  };

  for (const px of coords) for (const py of rows) {
    for (const rx of coords) for (const ry of rows) {
      tally(C.start({ X, Y, P: pt(px, py), R: pt(rx, ry), mode: "adjustCircles" }));
    }
  }
  const rand = rng(20261210);
  for (let i = 0; i < 3000; i++) {
    tally(C.start({
      X: pt(30 + rand() * 500, 30 + rand() * 340),
      Y: pt(30 + rand() * 500, 30 + rand() * 340),
      P: pt(30 + rand() * 500, 30 + rand() * 340),
      R: pt(30 + rand() * 500, 30 + rand() * 340),
      mode: "adjustCircles",
    }));
  }
  check("the applet's Other prefers the second point only when the first is the known one",
    closePt(C.other([pt(100, 100), pt(160, 100)], pt(100.4, 100)), pt(160, 100), 0.001) &&
    closePt(C.other([pt(100.6, 100), pt(100, 100)], pt(100, 100)), pt(100, 100), 0.001),
    "the second case is the short-chord quirk: within 1 unit of R, S comes back as R");
  check(`core and independent computation agree on ${compared} usable configurations`,
    compared > 2000 && mismatches === 0 && worst < 1e-5,
    `compared=${compared} mismatches=${mismatches} worst=${worst} exempt=${exempt}`);
  check(`|r1-r2| <= centre distance and concyclicity error <= 2x it, on ${boundChecked} configurations`,
    boundChecked > 2000 && boundBad === 0, `bad=${boundBad}`);

  // EF is the perpendicular bisector of XY whenever both centres exist.
  let perpChecked = 0, perpBad = 0;
  for (let i = 0; i < 500; i++) {
    const st = C.start({
      X: pt(30 + rand() * 500, 30 + rand() * 340),
      Y: pt(30 + rand() * 500, 30 + rand() * 340),
      P: pt(30 + rand() * 500, 30 + rand() * 340),
      R: pt(30 + rand() * 500, 30 + rand() * 340),
      mode: "adjustCircles",
    });
    const g = C.compute(st);
    if (!g.valid || dist(g.E, g.F) < 5) continue;
    perpChecked++;
    if (normDot(g.X, g.Y, g.E, g.F) > 1e-9) perpBad++;
    if (!closePt(g.E, g.F, 1e9)) perpBad++;
    if (Math.abs(dist(g.E, g.X) - dist(g.E, g.Y)) > 1e-6 ||
        Math.abs(dist(g.F, g.X) - dist(g.F, g.Y)) > 1e-6) perpBad++;
  }
  check(`line EF is perpendicular to XY and E, F are equidistant from X and Y (${perpChecked} cases)`,
    perpChecked > 300 && perpBad === 0, `bad=${perpBad}`);
}

/* ----------------------- 4. exact coalescence: the page's proof, in full */

function solveCoalescence() {
  const X = pt(280, 240), Y = pt(305, 320);
  const P0 = pt(168, 280), R0 = pt(308, 160);
  const circleF0 = refCircle(P0, X, Y);
  const circleE0 = refCircle(R0, X, Y);
  const at = (circle, a) => pt(
    circle.c.x + circle.r * Math.cos(a), circle.c.y + circle.r * Math.sin(a));
  const dcAt = (a, b) => {
    const r = refCompute(X, Y, at(circleF0, a), at(circleE0, b));
    return r.valid ? r.dc : 1e9;
  };
  const solutions = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    let a = (i * 1.07) % (2 * Math.PI), b = (j * 1.71 + 0.4) % (2 * Math.PI);
    let cur = dcAt(a, b), step = 0.25;
    for (let iter = 0; iter < 4000 && step > 1e-10; iter++) {
      let improved = false;
      for (const [da, db] of [[step, 0], [-step, 0], [0, step], [0, -step],
        [step, step], [-step, -step], [step, -step], [-step, step]]) {
        const v = dcAt(a + da, b + db);
        if (v < cur) { cur = v; a += da; b += db; improved = true; break; }
      }
      if (!improved) step /= 2;
    }
    if (cur < 1e-7) {
      const P = at(circleF0, a), R = at(circleE0, b);
      const dup = solutions.some((s2) => dist(s2.P, P) < 1 && dist(s2.R, R) < 1);
      if (!dup) solutions.push({ P, R, dc: cur });
    }
  }
  return { X, Y, solutions, circleE0, circleF0, at };
}

{
  const { X, Y, solutions, circleE0, circleF0, at } = solveCoalescence();

  // Polish each solution against the core itself (the seeded search above
  // used the independent formulas), keep only well-conditioned ones --
  // moderate radius, genuine chords, a genuine triangle EFO -- and build
  // the states without the start() rounding to 3 decimals, which by itself
  // can move a far-away centre by more than the finished tolerance.
  const polished = [];
  for (const raw of solutions) {
    let a = Math.atan2(raw.P.y - circleF0.c.y, raw.P.x - circleF0.c.x);
    let b = Math.atan2(raw.R.y - circleE0.c.y, raw.R.x - circleE0.c.x);
    const coreDC = (aa, bb) => {
      const gg = C.compute({ ...C.start({ X, Y }), P: at(circleF0, aa), R: at(circleE0, bb) });
      return gg.valid ? gg.centreDistance : 1e9;
    };
    let cur = coreDC(a, b), step = 0.01;
    for (let iter = 0; iter < 3000 && step > 1e-13; iter++) {
      let improved = false;
      for (const [da, db] of [[step, 0], [-step, 0], [0, step], [0, -step],
        [step, step], [-step, -step], [step, -step], [-step, step]]) {
        const v = coreDC(a + da, b + db);
        if (v < cur) { cur = v; a += da; b += db; improved = true; break; }
      }
      if (!improved) step /= 2;
    }
    if (cur > 1e-7) continue;
    const sol = { P: at(circleF0, a), R: at(circleE0, b) };
    const g0 = C.compute({ ...C.start({ X, Y }), P: sol.P, R: sol.R });
    if (!g0.valid) continue;
    if (g0.circlePRQ.r > 400 || dist(g0.P, g0.Q) < 20 || dist(g0.R, g0.S) < 20 ||
        dist(g0.E, g0.F) < 20 || !g0.H ||
        Math.abs(g0.O.x) > 900 || Math.abs(g0.O.y) > 900) continue;
    const areaEFO = Math.abs((g0.F.x - g0.E.x) * (g0.O.y - g0.E.y) -
      (g0.F.y - g0.E.y) * (g0.O.x - g0.E.x)) / 2;
    if (areaEFO < 100) continue;
    if (polished.some((s2) => dist(s2.P, sol.P) < 2 && dist(s2.R, sol.R) < 2)) continue;
    polished.push(sol);
  }
  check(`coalescence equations solved from 36 seeds (${solutions.length} raw, ${polished.length} well-conditioned)`,
    polished.length >= 4, `found=${polished.length}`);

  let theoremBad = 0, proofBad = 0, hintBad = 0, used = 0;
  for (const sol of polished) {
    const st = { ...C.start({ X, Y, mode: "movePoints" }), P: sol.P, R: sol.R };
    const g = C.compute(st);
    if (!g.valid) { theoremBad++; continue; }
    const radErr = Math.abs(dist(g.circlePRQ.c, g.S) - g.circlePRQ.r);
    const dOxy = distToLine(g.O, g.X, g.Y);
    if (!(g.finished && radErr < 1e-3 && dOxy < 1e-3 &&
          C.result(st) === "done")) theoremBad++;
    if (!(Math.abs(g.circlePRQ.r - g.circlePRS.r) < 1e-3)) theoremBad++;

    // The proof's perpendiculars and altitudes of triangle EFO.
    const pqFo = normDot(g.P, g.Q, g.F, g.O);
    const rsEo = normDot(g.R, g.S, g.E, g.O);
    const ohEf = g.H && dist(g.H, g.O) > 1 ? normDot(g.H, g.O, g.E, g.F) : null;
    if (!(pqFo !== null && pqFo < 1e-5 && rsEo !== null && rsEo < 1e-5)) proofBad++;
    if (!(ohEf !== null && ohEf < 1e-5)) proofBad++;

    // H, the orthocenter, is the radical centre: equal powers in all three
    // circles, and it lies on XY (the radical axis of C(E) and C(F)).
    if (!g.H) { proofBad++; continue; }
    const powE = dist(g.H, g.E) ** 2 - g.circleE.r ** 2;
    const powF = dist(g.H, g.F) ** 2 - g.circleF.r ** 2;
    const powO = dist(g.H, g.O) ** 2 - g.circlePRQ.r ** 2;
    const powTol = 1e-6 * (1 + Math.abs(powE));
    if (!(Math.abs(powE - powF) < powTol + 1e-3 &&
          Math.abs(powE - powO) < powTol + 1e-3)) proofBad++;
    if (!(distToLine(g.H, g.X, g.Y) < 1e-3)) proofBad++;

    // The hint's three right angles at U, V and W.
    const angs = [
      [g.U, g.E, g.O], [g.V, g.F, g.O], [g.W, g.E, g.O],
    ];
    for (const [v, p, q] of angs) {
      if (!v || dist(v, p) < 5 || dist(v, q) < 5) continue;
      if (normDot(v, p, v, q) > 1e-6) hintBad++;
    }
    used++;
    const desc = C.describe(g, st);
    if (!desc.includes("coalesced") || !desc.includes("lies on line XY")) theoremBad++;
  }
  check(`on every solution: finished, equal radii, S on the PRQ circle, centre O on XY (${used} used)`,
    used >= 4 && theoremBad === 0, `bad=${theoremBad}`);
  check("on every solution: PQ perpendicular to FO, RS perpendicular to EO" +
    ", and OH perpendicular to EF (two altitudes and the third)", proofBad === 0);
  check("on every solution: H has equal powers in C(E), C(F) and C(O) and lies on XY",
    proofBad === 0);
  check("on every solution: the hint's right angles at U, V and W are right angles",
    hintBad === 0, `bad=${hintBad}`);

  // The tolerance is honest: perturb a solution until the centres are
  // about 0.3 apart (finished, nearly concyclic) and about 0.9 (not).
  if (polished.length) {
    const sol = polished[0];
    const base = { ...C.start({ X, Y, mode: "adjustCircles" }), P: sol.P, R: sol.R };
    const dcAtDelta = (d) => C.compute(C.movePoint(base, "R",
      pt(sol.R.x + d, sol.R.y + d * 0.37))).centreDistance;
    const nearDelta = (target) => {
      let lo = 0, hi = 8;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (dcAtDelta(mid) < target) lo = mid; else hi = mid;
      }
      return C.movePoint(base, "R", pt(sol.R.x + lo, sol.R.y + lo * 0.37));
    };
    const inside = nearDelta(0.3);
    const outside = nearDelta(0.9);
    const gi = C.compute(inside), go = C.compute(outside);
    check("0.3 units between centres counts as finished and S is within 1.2 of the circle",
      gi.centreDistance < 0.6 && gi.finished === true && C.result(inside) === "done" &&
      Math.abs(dist(gi.circlePRQ.c, gi.S) - gi.circlePRQ.r) < 1.2);
    check("0.9 units between centres does not count as finished",
      go.centreDistance >= 0.6 && go.finished === false && C.result(outside) === null,
      `dc=${go.centreDistance}`);
  }

  // The solution nearest the opening diagram, pinned for the play scenario:
  // P and R on their opening circles, centres coincident to drawing accuracy.
  if (polished.length) {
    const nearest = polished.reduce((best, s2) => {
      const d = dist(s2.P, pt(168, 280)) + dist(s2.R, pt(308, 160));
      return !best || d < best.d ? { ...s2, d } : best;
    }, null);
    const st = { ...C.start({ X, Y, mode: "movePoints" }), P: nearest.P, R: nearest.R };
    const g = C.compute(st);
    check("the nearest coalescence to the opening diagram is on both opening circles",
      g.valid && g.finished &&
      Math.abs(dist(nearest.P, g.F) - g.circleF.r) < 0.01 &&
      Math.abs(dist(nearest.R, g.E) - g.circleE.r) < 0.01,
      `P=${JSON.stringify(nearest.P)} R=${JSON.stringify(nearest.R)}`);
  }
}

done("two-lines-two-circles");
