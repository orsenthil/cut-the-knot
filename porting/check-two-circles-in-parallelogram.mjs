#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circles-in-parallelogram/two-circles-in-parallelogram-core.js.
 *
 *   node porting/check-two-circles-in-parallelogram.mjs
 *
 * The applet's own method (coefficient on the bisector, foot-of-perpendicular
 * radius, circle/line intersections, farthest-from-the-corner dot) is
 * transcribed a second time below with different algebra — centres from unit
 * bisector directions, intersections from the quadratic in the diagonal
 * parameter — and compared with the core over a grid of parallelograms and
 * coefficients. The page's claims are then tested directly:
 *
 *  - each circle meets the diagonal line twice;
 *  - the kept dot is farther from its corner, and closer to its centre;
 *  - the dots can always be made to coincide (construct centres through a
 *    chosen point P of the diagonal), and then the homothety at P sends
 *    A to C, O to Q, and the circles are externally tangent at P;
 *  - "coincide" implies tangent the other way too (bisection on coefQ);
 *  - the page's "initially the circles are separated" is FALSE for the
 *    full circles the applet draws: they already overlap at the start.
 *    What is separated initially is the pair of yellow dots.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-circles-in-parallelogram/two-circles-in-parallelogram-core.js", "TwoCirclesInParallelogramCore");
const rand = rng(20261209);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-6) => !!p && !!q && C.dist(p, q) <= tol;

/* Independent little geometry helpers (second transcription). */
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const unit = (p) => { const n = Math.hypot(p.x, p.y); return { x: p.x / n, y: p.y / n }; };
const cross2 = (a, b) => a.x * b.y - a.y * b.x;
function lineX(a, b, c, d) {
  const den = cross2(sub(b, a), sub(d, c));
  if (Math.abs(den) < 1e-12) return null;
  const t = cross2(sub(c, a), sub(d, c)) / den;
  return add(a, mul(sub(b, a), t));
}
/** Centre on the bisector at V, at signed distance parameter s along the
 *  (unnormalised) unit-sum direction, with dist(centre, side line) = s*k. */
function centreThrough(V, pSide, qSide, P) {
  const bis = add(unit(sub(pSide, V)), unit(sub(qSide, V)));
  const u = unit(sub(pSide, V));
  const k = Math.abs(cross2(bis, u));
  const v0 = sub(V, P);
  const a = bis.x * bis.x + bis.y * bis.y - k * k;
  const b = 2 * (v0.x * bis.x + v0.y * bis.y);
  const c = v0.x * v0.x + v0.y * v0.y;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const roots = [(-b + Math.sqrt(disc)) / (2 * a), (-b - Math.sqrt(disc)) / (2 * a)]
    .filter((s) => s > 0).sort((x, y) => x - y);
  if (!roots.length) return null;
  return add(V, mul(bis, roots[0])); // the near root: centre between vertex and meet
}
function coefOf(V, meet, P) {
  const d = sub(meet, V);
  return 1 - ((P.x - V.x) * d.x + (P.y - V.y) * d.y) / (d.x * d.x + d.y * d.y);
}
function randPara() {
  const A = { x: 90 + 50 * rand(), y: 190 + 40 * rand() };
  const u = { x: 150 + 40 * rand(), y: -20 + 40 * rand() };
  const v = { x: -80 + 100 * rand(), y: -140 + 50 * rand() };
  return {
    A: A,
    B: add(A, u),
    C: add(add(A, u), v),
    D: add(A, v),
  };
}
/* The applet's method a second time: unit-sum bisector meets the opposite
 * side; centre = coef*vertex + (1-coef)*meet; radius = distance to the side
 * line; diagonal intersections from the quadratic in t along AC; the dot is
 * the intersection farther from the corner. */
function appletSecond(s) {
  const meetOf = (V, p, q) => {
    const bis = add(unit(sub(p, V)), unit(sub(q, V)));
    return lineX(V, add(V, bis), p, q);
  };
  const mO = meetOf(s.A, s.D, s.B);
  const mQ = meetOf(s.C, s.B, s.D);
  const O = { x: s.coefO * s.A.x + (1 - s.coefO) * mO.x, y: s.coefO * s.A.y + (1 - s.coefO) * mO.y };
  const Q = { x: s.coefQ * s.C.x + (1 - s.coefQ) * mQ.x, y: s.coefQ * s.C.y + (1 - s.coefQ) * mQ.y };
  const distLine = (P, a, b) => Math.abs(cross2(sub(b, a), sub(P, a))) / Math.hypot(b.x - a.x, b.y - a.y);
  const rO = distLine(O, s.A, s.B);
  const rQ = distLine(Q, s.C, s.D);
  const farDot = (cen, r, corner) => {
    const d = sub(s.C, s.A);
    const w = sub(s.A, cen);
    const aq = d.x * d.x + d.y * d.y;
    const bq = 2 * (w.x * d.x + w.y * d.y);
    const cq = w.x * w.x + w.y * w.y - r * r;
    const disc = bq * bq - 4 * aq * cq;
    if (disc < 0) return { dot: null, n: 0 };
    const sq = Math.sqrt(disc);
    const pts = [(-bq + sq) / (2 * aq), (-bq - sq) / (2 * aq)].map((t) => add(s.A, mul(d, t)));
    const far = C.dist(pts[0], corner) >= C.dist(pts[1], corner) ? pts[0] : pts[1];
    return { dot: far, n: disc === 0 ? 1 : 2 };
  };
  const so = farDot(O, rO, s.A);
  const sq = farDot(Q, rQ, s.C);
  return { O: O, Q: Q, rO: rO, rQ: rQ, S: so.dot, T: sq.dot, nO: so.n, nQ: sq.n };
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start({});
  equal("opening A", s.A, { x: 125, y: 225 });
  equal("opening B", s.B, { x: 313, y: 225 });
  equal("opening C", s.C, { x: 275, y: 75 });
  equal("opening D", s.D, { x: 87, y: 75 });
  check("opening coefficients are the applet's 0.3 and 0.2", s.coefO === 0.3 && s.coefQ === 0.2);
  check("a fresh start is not done and has no hint move",
    C.result(s) === null && !C.legalMoves(s).some((m) => m.type === "hint"));
  check("names start shown (the page passes ShowNames=1)", s.showNames === true);
}

/* ------------------------------------- 2. core against the applet's method */

{
  let worst = 0, compared = 0, bad = "";
  const paras = [C.start({})];
  for (let i = 0; i < 40; i++) paras.push(C.start({ ...randPara(), coefO: 0.3, coefQ: 0.2 }));
  const coefs = [-0.3, -0.1, 0, 0.2, 0.3, 0.5, 0.8, 0.95];
  for (const base of paras) {
    for (const co of coefs) {
      for (const cq of coefs) {
        const s = { ...base, coefO: co, coefQ: cq };
        const c = C.compute(s);
        const w = appletSecond(s);
        if (!c.O || !c.S || !c.T) { bad = "core lost a centre or dot"; continue; }
        compared++;
        worst = Math.max(worst,
          C.dist(c.O, w.O), C.dist(c.Q, w.Q), Math.abs(c.rO - w.rO), Math.abs(c.rQ - w.rQ),
          C.dist(c.S, w.S), C.dist(c.T, w.T));
      }
    }
  }
  check(`second transcription agrees over ${compared} configurations`,
    compared > 2000 && worst < 1e-6, `worst=${worst} ${bad}`);
}

/* ----------------------------------- 3. the page's claims about the dots */

{
  // (a) each circle meets the diagonal line twice, and the kept dot is the
  // farther intersection and is closer to its centre than to its corner.
  let total = 0, twoTwice = 0, farOk = 0, closerOk = 0, onBisector = 0;
  const coefs = [-0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9, 0.95];
  for (let i = 0; i < 60; i++) {
    const base = C.start(randPara());
    for (const co of coefs) {
      for (const cq of coefs) {
        const s = { ...base, coefO: co, coefQ: cq };
        const c = C.compute(s);
        if (!c.O) continue;
        total++;
        if (c.intsO.length === 2 && c.intsQ.length === 2) twoTwice++;
        if (c.S && C.dist(c.S, s.A) >= C.dist(c.Snear, s.A) - 1e-9 &&
            c.T && C.dist(c.T, s.C) >= C.dist(c.Tnear, s.C) - 1e-9) farOk++;
        if (c.S && c.T && C.dist(c.S, c.O) < C.dist(c.S, s.A) &&
            C.dist(c.T, c.Q) < C.dist(c.T, s.C)) closerOk++;
        // centres are equidistant from the two side lines of their angle
        if (near(C.distToLine(c.O, s.A, s.B), C.distToLine(c.O, s.A, s.D), 1e-9) &&
            near(C.distToLine(c.Q, s.C, s.B), C.distToLine(c.Q, s.C, s.D), 1e-9)) onBisector++;
      }
    }
  }
  check(`each circle meets the diagonal line twice (${twoTwice}/${total})`, twoTwice === total);
  check(`the kept dot is the farther intersection (${farOk}/${total})`, farOk === total);
  check(`each kept dot is closer to its centre than to its corner (${closerOk}/${total})`, closerOk === total);
  check(`centres sit on the bisectors, equidistant from both sides (${onBisector}/${total})`, onBisector === total);
}

{
  // (b) "Initially, the circles are separated" — tested honestly: false for
  // the full circles. The yellow dots, however, are well separated.
  const c = C.compute(C.start({}));
  check("correction: at the start the full circles already overlap (dOQ < rO+rQ)",
    c.dOQ < c.sumR, `dOQ=${c.dOQ.toFixed(1)} sum=${c.sumR.toFixed(1)}`);
  check("at the start the two yellow dots are far apart", c.distST > 60,
    `distST=${c.distST.toFixed(1)}`);
  check("at the start the hint is disabled, as in the applet", !c.hintEnabled && !c.coincident);
}

/* ----------------------- 4. making the dots coincide, for any chosen point */

{
  // For P anywhere inside the diagonal, centres through P on the two
  // bisectors with radius = dist(centre, P) make both dots land on P.
  let cases = 0, coincide = 0, tangent = 0, external = 0, collinear = 0, homothety = 0, radiusRatio = 0;
  const ts = [0.06, 0.15, 0.3, 0.5, 0.7, 0.85, 0.94];
  const paras = [C.start({})];
  for (let i = 0; i < 25; i++) paras.push(C.start(randPara()));
  for (const base of paras) {
    const { A, B, C: Cc, D } = base;
    for (const t of ts) {
      const P = add(A, mul(sub(Cc, A), t));
      const Oc = centreThrough(A, B, D, P);
      const Qc = centreThrough(Cc, D, B, P);
      if (!Oc || !Qc) continue;
      const meetO = C.bisectorMeet(A, D, B);
      const meetQ = C.bisectorMeet(Cc, B, D);
      const s = C.start({
        A: A, B: B, C: Cc, D: D,
        coefO: coefOf(A, meetO, Oc), coefQ: coefOf(Cc, meetQ, Qc),
      });
      const c = C.compute(s);
      cases++;
      if (nearPt(c.S, P, 1e-6) && nearPt(c.T, P, 1e-6) && c.coincident) coincide++;
      if (near(c.dOQ, c.sumR, 1e-6) || near(c.dOQ, c.diffR, 1e-6)) tangent++;
      if (near(c.dOQ, c.sumR, 1e-6)) external++;
      if (Math.abs(cross2(sub(c.Q, c.O), sub(P, c.O))) < 1e-6) collinear++;
      // Homothety at P with factor -PC/PA (P interior) sends A to C and O to Q.
      const k = -C.dist(P, Cc) / C.dist(P, A);
      const imgO = add(P, mul(sub(c.O, P), k));
      if (nearPt(imgO, c.Q, 1e-6)) homothety++;
      if (near(c.rQ / c.rO, C.dist(Cc, P) / C.dist(P, A), 1e-9)) radiusRatio++;
    }
  }
  check(`centre-through-P construction makes the dots coincide (${coincide}/${cases})`,
    cases > 100 && coincide === cases);
  check(`at coincidence the circles are tangent (${tangent}/${cases})`, tangent === cases);
  check(`... and the tangency is external, d(OQ) = rO + rQ (${external}/${cases})`, external === cases);
  check(`the common dot lies on the line of centres (${collinear}/${cases})`, collinear === cases);
  check(`the homothety at the dot sends A to C and O to Q (${homothety}/${cases})`, homothety === cases);
  check(`radius ratio rQ/rO = PC/PA at the common dot (${radiusRatio}/${cases})`, radiusRatio === cases);
}

/* --------------------------- 5. coincident dots imply tangency, backwards */

{
  // Fix coefO, bisect coefQ until the two far dots meet (core only), then
  // check tangency and collinearity at the solution: no construction used.
  let solved = 0, tangentOk = 0, collinearOk = 0;
  const paras = [C.start({}), C.start(randPara()), C.start(randPara())];
  for (const base of paras) {
    for (const co of [0.1, 0.3, 0.5, 0.7]) {
      const g = (cq) => {
        const c = C.compute({ ...base, coefO: co, coefQ: cq });
        return c.paramT - c.paramS;
      };
      let lo = -0.3, hi = 0.98;
      if (!(g(lo) < 0 && g(hi) > 0)) continue;
      for (let i = 0; i < 70; i++) {
        const mid = (lo + hi) / 2;
        if (g(mid) > 0) hi = mid; else lo = mid;
      }
      const c = C.compute({ ...base, coefO: co, coefQ: (lo + hi) / 2 });
      solved++;
      if (c.distST < 1e-6 && near(c.dOQ, c.sumR, 1e-4)) tangentOk++;
      const P = c.S;
      if (P && Math.abs(cross2(sub(c.Q, c.O), sub(P, c.O))) < 1e-4) collinearOk++;
    }
  }
  check(`bisected coincidences are externally tangent (${tangentOk}/${solved})`,
    solved >= 10 && tangentOk === solved);
  check(`bisected coincidences put the dot on the centre line (${collinearOk}/${solved})`,
    collinearOk === solved);
}

/* ------------------------------------------------------- 6. dragging rules */

{
  // Corner drags: opposite corner reflects through the fixed centre, the
  // neighbouring corners level, and the shape stays a parallelogram.
  let total = 0, good = 0;
  const centredPara = () => {
    // A parallelogram centred on the canvas centre, as the applet keeps it.
    const A = { x: 70 + 90 * rand(), y: 170 + 70 * rand() };
    const B = { x: 230 + 110 * rand(), y: 170 + 70 * rand() };
    return { A: A, B: B, C: C.reflect(A, C.CENTER), D: C.reflect(B, C.CENTER) };
  };
  for (let i = 0; i < 40; i++) {
    const s0 = C.start(centredPara());
    const edit = C.compute(s0);
    const target = { x: 20 + 360 * rand(), y: 20 + 260 * rand() };
    for (const name of ["A", "B", "C", "D"]) {
      const s1 = C.place(s0, name, target);
      const c1 = C.compute(s1);
      total++;
      const isPara = nearPt(add(s1.B, s1.D), add(s1.A, s1.C), 1e-9);
      const midCentre = nearPt(C.midpoint(s1.A, s1.C), C.CENTER, 1e-9) &&
        nearPt(C.midpoint(s1.B, s1.D), C.CENTER, 1e-9);
      const moved = nearPt(s1[name], C.clampPoint(target), 1e-9);
      const centresRebuilt = !c1.O || (near(C.distToLine(c1.O, s1.A, s1.B),
        C.distToLine(c1.O, s1.A, s1.D), 1e-9));
      const srcBefore = JSON.stringify(s0.A) === JSON.stringify(edit.A);
      if (isPara && midCentre && moved && centresRebuilt && srcBefore) good++;
    }
  }
  check(`corner drags keep a centred parallelogram and rebuild O, Q (${good}/${total})`,
    total === 160 && good === total);

  // Centre drags: the centre lands on its bisector, whatever the pointer does.
  let cTotal = 0, cGood = 0;
  for (let i = 0; i < 40; i++) {
    const s0 = C.start(randPara());
    for (const name of ["O", "Q"]) {
      const raw = { x: 400 * rand(), y: 300 * rand() };
      const s1 = C.place(s0, name, raw);
      const c1 = C.compute(s1);
      const cen = name === "O" ? c1.O : c1.Q;
      const V = name === "O" ? s1.A : s1.C;
      const pSide = name === "O" ? s1.D : s1.B;
      const qSide = name === "O" ? s1.B : s1.D;
      const bis = add(unit(sub(pSide, V)), unit(sub(qSide, V)));
      const onLine = Math.abs(cross2(bis, sub(cen, V))) < 1e-7;
      cTotal++;
      if (onLine) cGood++;
    }
  }
  check(`centre drags stay on the bisector (${cGood}/${cTotal})`, cGood === cTotal);

  check("placing an unknown handle is refused",
    C.place(C.start({}), "Z", { x: 100, y: 100 }) === null);
  check("placing a non-finite point is refused",
    C.place(C.start({}), "A", { x: NaN, y: 0 }) === null &&
    C.move(C.start({}), { type: "point", name: "O", point: { x: Infinity, y: 1 } }) === null);
}

{
  // The hint gate, exactly as the applet draws it.
  const s0 = C.start({});
  check("hint move refused before coincidence", C.move(s0, { type: "hint" }) === null);
  const solved = C.move(C.move(s0,
    { type: "point", name: "O", point: { x: 161.768286245186, y: 177.75557375579976 } }),
    { type: "point", name: "Q", point: { x: 238.231713754814, y: 122.24442624420024 } });
  const cs = C.compute(solved);
  check("the known solution coincides at the board centre",
    cs.coincident && nearPt(cs.S, { x: 200, y: 150 }, 1e-6) && nearPt(cs.T, { x: 200, y: 150 }, 1e-6));
  const hinted = C.move(solved, { type: "hint" });
  check("hint move works at coincidence and draws the bisectors",
    !!hinted && C.compute(hinted).showHint === true);
  const movedAway = C.move(hinted, { type: "point", name: "Q", point: { x: 230, y: 130 } });
  check("moving away hides the hint again (checkbox disabled in the applet)",
    C.compute(movedAway).showHint === false && !C.legalMoves(movedAway).some((m) => m.type === "hint"));
}

{
  // Names, reset, and the done bookkeeping.
  const s0 = C.start({});
  const noNames = C.move(s0, { type: "names" });
  check("names toggle flips and is kept by Reset",
    noNames.showNames === false &&
    C.move(noNames, { type: "reset" }).showNames === false);
  const reset = C.move(noNames, { type: "reset" });
  check("Reset restores the opening spots and coefficients",
    nearPt(reset.A, s0.A, 0) && nearPt(reset.B, s0.B, 0) &&
    nearPt(reset.C, s0.C, 0) && nearPt(reset.D, s0.D, 0) &&
    reset.coefO === 0.3 && reset.coefQ === 0.2);
  check("done only once explored or coincident",
    C.result(s0) === null && C.result(noNames) === "done");
  const frozen = JSON.stringify(C.start({}));
  const moved = C.move(C.start({}), { type: "point", name: "A", point: { x: 100, y: 200 } });
  check("moves never change the position they were given",
    JSON.stringify(C.start({})) === frozen && moved.A.x === 100);
}

{
  // Degenerate: B dragged onto A. Geometry must fail soft, not throw.
  const s = C.start({ A: { x: 200, y: 150 }, B: { x: 200, y: 150 } });
  const c = C.compute(s);
  check("a degenerate corner makes the construction quietly unavailable",
    c.O === null && c.S === null && c.coincident === false);
}

done("two-circles-in-parallelogram");
