#!/usr/bin/env node
"use strict";

/*
 * Logic test for watt/watt-core.js.
 *
 *   node porting/check-watt.mjs
 *
 * Part 1 transcribes the applet's own construction a second time, straight
 * from WattCanvas's bytecode (init, FindC, DfromB, BfromD, Distances) and from
 * GeoSDoub (Intersect of two circles, FindOrientation, ComputeSignedAngle),
 * and compares it with the core over a whole grid of linkages and angles.
 *
 * Part 2 checks the page's claims about the midpoint's curve: it satisfies
 * the sixth-degree equation of the midpoint locus, it crosses itself exactly
 * when the rods can lie in one straight line, and near that crossing it hugs a
 * straight line quadratically with the measured coefficient.
 *
 * Part 3 drives the port's own moves: rigid rods, both hinges, the pivots,
 * the middle point, the three boxes, the trace and every refusal.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("watt/watt-core.js", "WattCore");

const near = (p, q, tol = 1e-9) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;
const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

/* --------------------------- a second transcription of the Java applet ---- */

/* GeoSDoub.FindOrientation, exactly as in the bytecode. */
function appletOrientation(p, q, r) {
  const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
  return v > 0 ? 1 : -1;
}

/* GeoSDoub.ComputeSignedAngle: law of cosines, sign from FindOrientation.
   The bytecode's acos > 0.99 special case tests a negative square, so it can
   never fire; it is left out. No clamp, as in Java. */
function appletSignedAngle(o, p, q) {
  const sq = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const t = ((sq(o, p) + sq(o, q) - sq(p, q)) / 2) / Math.sqrt(sq(o, p)) / Math.sqrt(sq(o, q));
  const ang = Math.acos(t);
  return appletOrientation(o, p, q) === 1 ? ang : -ang;
}

/* GeoSDoub.Intersect(circle, circle): the radical axis is written x = m*y + b
   (or y = m*x + b), then the same discriminant and root order as the bytecode. */
function appletIntersectY(c1, r1, c2, r2) {
  const m = (c2.x - c1.x) / (c1.y - c2.y);
  const b = (c1.y ** 2 - c2.y ** 2 + c1.x ** 2 - c2.x ** 2 - r1 * r1 + r2 * r2) /
    (2 * (c1.y - c2.y));
  const aa = m * (b - c1.y) - c1.x;
  const cc = c1.x ** 2 + (b - c1.y) ** 2 - r1 * r1;
  const disc = aa * aa - (m * m + 1) * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x0 = (-aa + root) / (m * m + 1), x1 = (-aa - root) / (m * m + 1);
  return [{ x: x0, y: m * x0 + b }, { x: x1, y: m * x1 + b }];
}
function appletIntersectX(c1, r1, c2, r2) {
  const m = (c2.y - c1.y) / (c1.x - c2.x);
  const b = (c1.x ** 2 - c2.x ** 2 + c1.y ** 2 - c2.y ** 2 - r1 * r1 + r2 * r2) /
    (2 * (c1.x - c2.x));
  const aa = m * (b - c1.x) - c1.y;
  const cc = c1.y ** 2 + (b - c1.x) ** 2 - r1 * r1;
  const disc = aa * aa - (m * m + 1) * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y0 = (-aa + root) / (m * m + 1), y1 = (-aa - root) / (m * m + 1);
  return [{ x: m * y0 + b, y: y0 }, { x: m * y1 + b, y: y1 }];
}
function appletIntersect(c1, r1, c2, r2) {
  if (Math.abs(c1.x - c2.x) > 1) return appletIntersectX(c1, r1, c2, r2);
  if (Math.abs(c1.y - c2.y) > 1) return appletIntersectY(c1, r1, c2, r2);
  return [{ ...c1 }, { ...c2 }];
}

/* WattCanvas.DfromB(): circles (B,BD) and (E,DE), keep the side by the angle
   (D,B,E). The bytecode throws "Oy" when the meeting is missing or [0] null. */
function appletDfromB(s) {
  const pts = appletIntersect(s.B, s.BD, s.E, s.DE);
  if (!pts || !pts[0]) return null;
  if (!pts[1]) return { ...pts[0] };
  const ref = appletSignedAngle(s.D, s.B, s.E);
  const a0 = appletSignedAngle(pts[0], s.B, s.E);
  const a1 = appletSignedAngle(pts[1], s.B, s.E);
  return Math.abs(ref - a0) < Math.abs(ref - a1) ? { ...pts[0] } : { ...pts[1] };
}

/* WattCanvas.BfromD(): Intersect(circle(A,AB), circle(D,BD)), keep by the
   angle (B,D,A). */
function appletBfromD(s) {
  const pts = appletIntersect(s.A, s.AB, s.D, s.BD);
  if (!pts || !pts[0]) return null;
  if (!pts[1]) return { ...pts[0] };
  const ref = appletSignedAngle(s.B, s.D, s.A);
  const a0 = appletSignedAngle(pts[0], s.D, s.A);
  const a1 = appletSignedAngle(pts[1], s.D, s.A);
  return Math.abs(ref - a0) < Math.abs(ref - a1) ? { ...pts[0] } : { ...pts[1] };
}

/* WattCanvas.FindC(): C = B + (D-B)*BCD, in the bytecode's order. */
function appletFindC(s) {
  return {
    x: s.B.x + (s.D.x - s.B.x) * s.BCD,
    y: s.B.y + (s.D.y - s.B.y) * s.BCD,
  };
}

/* WattCanvas.init(): the opening picture from the panel size. */
function appletInit(width, height) {
  const S1 = width, S2 = Math.min(width / 4, height / 4);
  const L3 = width / 2, L4 = height / 2;
  const A = { x: L3 - S2 - S2 / 2, y: L4 + S2 / 2 };
  const B = { x: L3, y: A.y };
  const Cc = { x: L3, y: L4 };
  const D = { x: L3, y: L4 - S2 / 2 };
  const E = { x: L3 + S2 + S2 / 2, y: D.y };
  return { A, B, C: Cc, D, E };
}

/* ------------------------------------------------- 1. the opening picture */

{
  const s = C.start({});
  const java = appletInit(C.WIDTH, C.HEIGHT);
  for (const name of ["A", "B", "C", "D", "E"]) {
    check(`init ${name} matches the applet`, near(s[name], java[name]), JSON.stringify(s[name]));
  }
  check("init lengths are AB = DE = 180, BD = 120, BC = 60",
    close(s.AB, 180) && close(s.DE, 180) && close(s.BD, 120) && close(s.BC, 60),
    `${s.AB} ${s.DE} ${s.BD} ${s.BC}`);
  check("the middle point starts at the midpoint of BD", close(s.BCD, 0.5));
  check("the three boxes start as the applet's: names on, trace and set points off",
    s.showNames === true && s.trace === false && s.setPoints === false);
  check("a new picture is not finished", C.result(s) === null);
}

/* ------------- 2. the same answers as the applet's own methods, everywhere */

{
  const LENGTHS = [80, 120, 180, 240];
  const MIDDLES = [40, 80, 120, 160];
  const HALF_PIVOTS = [60, 120, 180, 240, 300];
  const STEPS = 360;
  let cases = 0, skipped = 0, badD = 0, badB = 0, badC = 0, badAngle = 0;
  let anglesCompared = 0, worstD = 0, worstB = 0;

  for (const L of LENGTHS) {
    for (const M of MIDDLES) {
      for (const a of HALF_PIVOTS) {
        const A = { x: 300 - a, y: 260 };
        const E = { x: 300 + a, y: 260 };
        for (let k = 0; k < STEPS; k++) {
          const th = (2 * Math.PI * k) / STEPS;
          const B = { x: A.x + L * Math.cos(th), y: A.y + L * Math.sin(th) };
          const meetings = C.circleIntersections(B, M, E, L);
          if (!meetings.length) continue;
          const D = meetings[0];
          const base = C.configure({ A, B, D, E, BCD: 0.5 });
          cases++;

          // GeoSDoub picks the x formula when |dx| > 1, else the y one, so the
          // axis it picked is the one that must be well separated. Each
          // intersection has its own pair of centres, and the radical-axis
          // formula loses all precision near tangency.
          const fit = (c1, c2, r1, r2) => {
            const dx = Math.abs(c1.x - c2.x), dy = Math.abs(c1.y - c2.y);
            const d = Math.hypot(dx, dy);
            const tangent = Math.abs(d - (r1 + r2)) < 1e-6 ||
              Math.abs(d - Math.abs(r1 - r2)) < 1e-6;
            return !tangent && (dx > 20 || (dx <= 1 && dy > 20));
          };
          let compared = false;
          if (fit(base.B, base.E, base.BD, base.DE)) {
            compared = true;
            const ownD = C.dFromB(base), javaD = appletDfromB(base);
            if (!ownD || !javaD) badD++;
            else worstD = Math.max(worstD, Math.hypot(ownD.x - javaD.x, ownD.y - javaD.y));
          }
          if (fit(base.A, base.D, base.AB, base.BD)) {
            compared = true;
            const ownB = C.bFromD(base), javaB = appletBfromD(base);
            if (!ownB || !javaB) badB++;
            else worstB = Math.max(worstB, Math.hypot(ownB.x - javaB.x, ownB.y - javaB.y));
          }
          if (!compared) { skipped++; continue; }

          for (const BCD of [0.2, 0.5, 0.8]) {
            const s2 = { ...base, BCD };
            const ownC = C.findC(s2), javaC = appletFindC(s2);
            if (!near(ownC, javaC, 1e-12)) badC++;
          }

          // The angle helper itself, away from its round-off limit.
          const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
          const cos = ((sq(D, B) + sq(B, E) - sq(D, E)) / 2) /
            Math.sqrt(sq(D, B)) / Math.sqrt(sq(B, E));
          if (Math.abs(Math.abs(cos) - 1) >= 1e-9) {
            anglesCompared++;
            if (!close(C.signedAngle(D, B, E), appletSignedAngle(D, B, E), 1e-9)) badAngle++;
          }
        }
      }
    }
  }

  check("the comparison really covered the grid", cases > 3000, `${cases} linkages`);
  check("DfromB matches the applet's circle meeting and side choice", badD === 0,
    `${badD} wrong, worst drift ${worstD}`);
  check("BfromD matches the applet's circle meeting and side choice", badB === 0,
    `${badB} wrong, worst drift ${worstB}`);
  check("FindC matches the bytecode for every fraction tried", badC === 0, `${badC} wrong`);
  check("ComputeSignedAngle agrees away from the round-off limit",
    badAngle === 0 && anglesCompared > 1000, `${badAngle} wrong of ${anglesCompared}, ${skipped} skipped`);
}

/* -------------------- 3. the page's claims about the midpoint's curve ---- */

const L = 5, M = 2;

/** Every C reachable with pivots at (-a,0) and (a,0), both assemblies, midpoint. */
function midpointLocus(a, steps = 1440) {
  const A = { x: -a, y: 0 }, E = { x: a, y: 0 };
  const points = [];
  for (let k = 0; k < steps; k++) {
    const th = (2 * Math.PI * k) / steps;
    const B = { x: A.x + L * Math.cos(th), y: A.y + L * Math.sin(th) };
    for (const D of C.circleIntersections(B, M, E, L)) {
      points.push(C.configure({ A, B, D, E, BCD: 0.5 }).C);
    }
  }
  return points;
}

{
  // The exact equation of the midpoint locus for symmetric pivots, derived by
  // eliminating the half-rod u between |C+u-A| = L, |C-u-E| = L, |u| = M/2:
  //   r^2 (K - r^2)^2 + 4 a^2 x^2 (N - r^2) - M^2 a^2 y^2 = 0,
  //   N = L^2 - M^2/4, K = N - a^2, r^2 = x^2 + y^2.
  const onCurve = (a, p) => {
    const N = L * L - M * M / 4, K = N - a * a;
    const r2 = p.x * p.x + p.y * p.y;
    return r2 * (K - r2) ** 2 + 4 * a * a * p.x * p.x * (N - r2) - M * M * a * a * p.y * p.y;
  };
  let worst = 0, count = 0;
  for (const a of [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7]) {
    for (const p of midpointLocus(a, 360)) {
      worst = Math.max(worst, Math.abs(onCurve(a, p)));
      count++;
    }
  }
  check("every traced midpoint lies on the locus equation", worst < 1e-9,
    `worst residual ${worst} over ${count} points`);

  // The path crosses itself (the waist of the 8) exactly when the rods can
  // be folded into one straight line: AE = 2L - M. The crossing is where both
  // branches pass the centre, one with x > 0 and one with x < 0. (At the other
  // straight position, AE = 2L + M, the curve only pinches the centre from one
  // side, so it does not count.)
  const crossing = (a) => {
    const signs = new Set();
    for (const p of midpointLocus(a, 2880)) {
      if (Math.hypot(p.x, p.y) < 0.05) signs.add(Math.sign(p.x));
    }
    return signs.has(1) && signs.has(-1);
  };
  let wrong = 0, detail = "";
  for (let i = 0; i <= 36; i++) {
    const a = 1 + i * 0.25;
    // At AE = 2L + M the rods are fully stretched: the curve only pinches the
    // centre there, so it is neither a crossing nor a plain miss.
    if (close(a, L + M / 2, 1e-12)) continue;
    const pts = midpointLocus(a, 2880);
    const min = pts.length ? Math.min(...pts.map((p) => Math.hypot(p.x, p.y))) : Infinity;
    if (close(a, L - M / 2, 1e-12)) {
      if (!(min < 1e-9)) { wrong++; detail += ` a=${a}: crossing missed (${min})`; }
    } else if (pts.length && min < 1e-4) { wrong++; detail += ` a=${a}: came within ${min}`; }
  }
  check("the 8's waist appears exactly when the rods fold into a line", wrong === 0, detail);

  // Near the waist, |x| = c y^2 with c = sqrt(M / (2 a L^2)): the curve is
  // tangent to a straight line, and its drift is quadratic, not linear.
  let ratioBad = 0, trendBad = 0;
  for (const a of [L - M / 2]) {
    const c = Math.sqrt(M / (2 * a * L * L));
    const N = L * L - M * M / 4, K = N - a * a;
    const F = (x, y) => {
      const r2 = x * x + y * y;
      return r2 * (K - r2) ** 2 + 4 * a * a * x * x * (N - r2) - M * M * a * a * y * y;
    };
    // Solve F = 0 for x at small y, scanning both sides of the waist.
    const rootAt = (y) => {
      let prev = F(-1, y), px = -1;
      for (let k = 1; k <= 20000; k++) {
        const x = -1 + (2 * k) / 20000, v = F(x, y);
        if (prev * v < 0) {
          let l = px, r = x;
          for (let j = 0; j < 80; j++) {
            const m = (l + r) / 2;
            if (F(l, y) * F(m, y) <= 0) r = m; else l = m;
          }
          return (l + r) / 2;
        }
        prev = v; px = x;
      }
      return NaN;
    };
    const ratios = [0.01, 0.02, 0.05, 0.1].map((y) => {
      const x = rootAt(y);
      return Math.abs(x) / (y * y);
    });
    if (!ratios.every((r) => close(r, c, 5e-4))) { ratioBad++; }
    // The ratio drifts towards c as y shrinks: the error is O(y^2).
    if (!(Math.abs(ratios[0] - c) <= Math.abs(ratios[3] - c) + 1e-12)) trendBad++;
  }
  check("at the waist the drift is quadratic with coefficient sqrt(M/(2aL^2))",
    ratioBad === 0 && trendBad === 0, `ratio ${ratioBad}, trend ${trendBad}`);
}

/* -------------------------------- 4. the port's moves and its refusals ---- */

{
  const s = C.start({});

  // Rigid rods: sweep B round its circle through the port's own move() and
  // check that A, E and the rod lengths never change and D never jumps.
  let state = s, swept = 0, refused = 0, maxRods = 0, maxJump = 0, prevD = s.D;
  for (let k = 0; k < 720; k++) {
    const th = (2 * Math.PI * k) / 720;
    const target = { x: s.A.x + s.AB * Math.cos(th), y: s.A.y + s.AB * Math.sin(th) };
    const next = C.move(state, { type: "point", which: "B", point: target });
    // A refusal means the rods cannot close at that angle: the assembly has
    // to stop, and the next accepted position may be on the far side.
    if (!next) { refused++; prevD = null; continue; }
    state = next; swept++;
    maxRods = Math.max(maxRods,
      Math.abs(state.AB - s.AB),
      Math.abs(state.BD - s.BD),
      Math.abs(state.DE - s.DE));
    if (prevD) maxJump = Math.max(maxJump, Math.hypot(state.D.x - prevD.x, state.D.y - prevD.y));
    prevD = state.D;
    if (!near(state.C, C.findC(state), 1e-9)) maxRods = Infinity;
    if (!near(state.A, s.A, 1e-12) || !near(state.E, s.E, 1e-12)) maxRods = Infinity;
  }
  check("a hinge sweep covers the arc the rods allow", swept > 150, `${swept} moved, ${refused} refused`);
  check("normal dragging keeps every rod length and both pivots", maxRods < 1e-9, `worst ${maxRods}`);
  check("the assembly never jumps to the other side", maxJump < 30, `largest step ${maxJump}`);
  check("the sweep ends explored", C.result(state) === "done");

  // A target the rods cannot reach is refused, and refused cleanly.
  const far = C.move(s, { type: "point", which: "B", point: { x: s.A.x - 400, y: s.A.y } });
  check("a hinge target out of reach is refused", far === null);

  // The pivots are free and change the rods.
  const movedA = C.move(s, { type: "point", which: "A", point: { x: s.A.x - 30, y: s.A.y + 10 } });
  check("dragging pivot A moves it and changes AB",
    near(movedA.A, { x: s.A.x - 30, y: s.A.y + 10 }) && !close(movedA.AB, s.AB));
  check("dragging A leaves the other points alone",
    near(movedA.B, s.B) && near(movedA.D, s.D) && near(movedA.C, s.C));
  const movedE = C.move(s, { type: "point", which: "E", point: { x: s.E.x + 12, y: s.E.y - 20 } });
  check("dragging pivot E changes DE", !close(movedE.DE, s.DE));

  // The middle point slides along the rod and changes the fraction.
  const slid = C.move(s, { type: "point", which: "C", point: { x: s.C.x + 40, y: s.C.y + 15 } });
  check("sliding C keeps it on BD", Math.abs(
    (slid.C.x - slid.B.x) * (slid.D.y - slid.B.y) - (slid.C.y - slid.B.y) * (slid.D.x - slid.B.x)) < 1e-9);
  check("sliding C changes the fraction BC/BD", !close(slid.BCD, 0.5));

  // Set points: the hinges move freely and the rods change length.
  const set = C.move(s, { type: "option", key: "setPoints", value: true });
  const freeB = C.move(set, { type: "point", which: "B", point: { x: set.B.x + 45, y: set.B.y - 25 } });
  check("Set points lets B leave its circle and changes the rods", !close(freeB.AB, s.AB));
  check("Set points turns tracing off", set.trace === false && set.tracePoints.length === 0);
  check("tracing cannot be switched on while Set points is on",
    C.move(set, { type: "option", key: "trace", value: true }) === null);

  // Trace: hinge drags record C, and only when it is on.
  const tracing = C.move(s, { type: "option", key: "trace", value: true });
  const traced = C.move(tracing, { type: "point", which: "D", point: { x: s.D.x + 8, y: s.D.y + 6 } });
  check("a traced hinge drag appends C", traced.tracePoints.length === 1 &&
    near(traced.tracePoints[0], traced.C));
  const pivotDrag = C.move(traced, { type: "point", which: "A", point: { x: 130, y: 290 } });
  check("a pivot drag adds nothing to the trace", pivotDrag.tracePoints.length === 1);
  const cleared = C.move(pivotDrag, { type: "clearTrace" });
  check("Clear trace empties the trace", cleared.tracePoints.length === 0);
  const untraced = C.move(tracing, { type: "option", key: "trace", value: false });
  check("unticking Trace clears it", untraced.tracePoints.length === 0 && !untraced.trace);

  // Boxes and names.
  const hidden = C.move(s, { type: "option", key: "showNames", value: false });
  check("the names can be hidden and shown again",
    hidden.showNames === false && C.move(hidden, { type: "option", key: "showNames", value: true }).showNames);

  // Reset: the opening picture again.
  const reset = C.move(state, { type: "reset" });
  check("Reset restores the opening picture",
    near(reset.A, s.A) && near(reset.B, s.B) && near(reset.D, s.D) && close(reset.BCD, 0.5));
  check("Reset keeps the demo's finished mark", C.result(reset) === "done");

  // Malformed moves and bad targets.
  check("unknown moves are refused",
    C.move(s, { type: "nonsense" }) === null && C.move(s, { type: "point", which: "X", point: s.A }) === null);
  check("a target that is not a number is refused",
    C.move(s, { type: "point", which: "B", point: { x: NaN, y: 1 } }) === null);
  check("a non-boolean box value is refused",
    C.move(s, { type: "option", key: "trace", value: 1 }) === null);
  check("legalMoves lists all five points and three boxes",
    ["A", "B", "C", "D", "E"].every((w) => C.legalMoves(s).some((m) => m.type === "point" && m.which === w)) &&
    ["showNames", "trace", "setPoints"].every((k) => C.legalMoves(s).some((m) => m.type === "option" && m.key === k)));
}

done("watt");
