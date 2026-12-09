#!/usr/bin/env node
"use strict";

/*
 * Logic test for tripolar-optimization/tripolar-optimization-core.js.
 *
 *   node porting/check-tripolar-optimization.mjs
 *
 * 1. The applet's own computation (perimeter, angles, circumcircle, tangent,
 *    circle constraint) is transcribed a second way with different formulas
 *    and compared with the core over a grid of positions.
 * 2. The page's claims are checked: the incenter configuration really has the
 *    maximum perimeter for a grid of radii, AP bisects the angle at a
 *    tangency, f(A) = AB + AC is constant on a confocal ellipse, its normal
 *    bisects the angle at A, there are two tangent ellipses (max and min),
 *    and a non-tangent crossing is not a local maximum.
 * 3. The options and the one way this illustration ends ("done") are checked.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("tripolar-optimization/tripolar-optimization-core.js", "TripolarOptimizationCore");

/* ---------------------------------------------------------------- helpers */

const D = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
const circle = (center, r, t) => ({ x: center.x + r * Math.cos(t), y: center.y + r * Math.sin(t) });
const close = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;

/* --------------------------------------------- 1. a second transcription  */

/*
 * Straight from the bytecode, with deliberately different algebra:
 *   GeoSDoub.Dist                 -> sqrt of squared coordinate differences
 *   GeoSDoub.ComputeAngle(p,q,r)  -> acos of the normalised dot product at p
 *   GeoSDoub.FindCircumcenter     -> intersection of two perpendicular bisectors
 *   RestrictToCircle             -> cos/sin of atan2 instead of vector normalising
 *   CTKGeometryPlus.Perp          -> midpoint plus ten times the rotated offset
 */
function applet(s) {
  const A = s.A, B = s.B, Cc = s.C, P = s.P;
  const perimeter = D(A, B) + D(B, Cc) + D(Cc, A);

  // Perpendicular bisectors of BC and AC, solved as two dot-product equations.
  const dx = Cc.x - B.x, dy = Cc.y - B.y;
  const ex = Cc.x - A.x, ey = Cc.y - A.y;
  const r1 = dx * (B.x + Cc.x) / 2 + dy * (B.y + Cc.y) / 2;
  const r2 = ex * (A.x + Cc.x) / 2 + ey * (A.y + Cc.y) / 2;
  const det = dx * ey - dy * ex;
  const center = { x: (r1 * ey - dy * r2) / det, y: (dx * r2 - r1 * ex) / det };
  const circumR = D(center, A);

  const dotAngle = (p, q, r) => {
    const ux = q.x - p.x, uy = q.y - p.y, vx = r.x - p.x, vy = r.y - p.y;
    const dot = ux * vx + uy * vy;
    const norm = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    return Math.acos(Math.max(-1, Math.min(1, dot / norm)));
  };

  const vert = s.circle;
  let a1 = null, a2 = null, finished = false, tangent = null;
  if (vert === "A") {
    a1 = dotAngle(A, B, P); a2 = dotAngle(A, P, Cc);
  } else if (vert === "B") {
    a1 = dotAngle(B, Cc, P); a2 = dotAngle(B, P, A);
  } else if (vert === "C") {
    a1 = dotAngle(Cc, A, P); a2 = dotAngle(Cc, P, B);
  }
  if (a1 !== null) {
    finished = Math.abs(a1 - a2) < C.TOLERANCE;
    const v = s[vert];
    tangent = {
      p: v,
      q: {
        x: (P.x + v.x) / 2 + C.PERP_SCALE * (P.y - v.y),
        y: (P.y + v.y) / 2 + C.PERP_SCALE * (v.x - P.x),
      },
    };
  }
  return { perimeter: perimeter, center: center, circumR: circumR, a1: a1, a2: a2, finished: finished, tangent: tangent };
}

/* -------------------------------------- 2. maximum perimeter at an incenter */

/*
 * If P is the incenter, a sin(A/2) = b sin(B/2) = c sin(C/2) = r and the
 * three half-angles add to pi/2. Bisect for r, then place the vertices using
 * the angles APB = pi - (A+B)/2 and APC = pi - (A+C)/2.
 */
function incenterState(a, b, c) {
  const g = (r) => Math.asin(r / a) + Math.asin(r / b) + Math.asin(r / c) - Math.PI / 2;
  let lo = 0, hi = Math.min(a, b, c) * (1 - 1e-12);
  if (!(g(hi) > 0)) return null;
  for (let i = 0; i < 160; i++) {
    const m = (lo + hi) / 2;
    if (g(m) < 0) lo = m; else hi = m;
  }
  const r = (lo + hi) / 2;
  const A = 2 * Math.asin(r / a), B = 2 * Math.asin(r / b);
  const tB = Math.PI - (A + B) / 2;
  const tC = -(Math.PI - (A + 2 * Math.asin(r / c)) / 2);
  const P = { x: 0, y: 0 };
  const s = C.start();
  s.P = P;
  s.A = circle(P, a, 0);
  s.B = circle(P, b, tB);
  s.C = circle(P, c, tC);
  s.radii = { A: a, B: b, C: c };
  s.circle = null;
  s.active = null;
  return s;
}

/** Independent brute-force maximum of AB + BC + CA over the three circles. */
function bruteMax(a, b, c, n = 96) {
  const P = { x: 0, y: 0 };
  const A = circle(P, a, 0);
  let best = -Infinity, tb = 0, tc = 0;
  for (let i = 0; i < n; i++) {
    const B = circle(P, b, (2 * Math.PI * i) / n);
    for (let j = 0; j < n; j++) {
      const Cc = circle(P, c, (2 * Math.PI * j) / n);
      const p = D(A, B) + D(B, Cc) + D(Cc, A);
      if (p > best) { best = p; tb = (2 * Math.PI * i) / n; tc = (2 * Math.PI * j) / n; }
    }
  }
  // Coordinate descent to refine the grid answer.
  let step = (2 * Math.PI) / n;
  for (let k = 0; k < 80 && step > 1e-10; k++) {
    let improved = false;
    for (const [dt, du] of [[step, 0], [-step, 0], [0, step], [0, -step],
                            [step, step], [step, -step], [-step, step], [-step, -step]]) {
      const B = circle(P, b, tb + dt), Cc = circle(P, c, tc + du);
      const p = D(A, B) + D(B, Cc) + D(Cc, A);
      if (p > best + 1e-13) { best = p; tb += dt; tc += du; improved = true; }
    }
    if (!improved) step /= 2;
  }
  return { best: best, B: circle(P, b, tb), Cc: circle(P, c, tc) };
}

/* ------------------------------------------- 3. ellipse (mirror) property */

function ellipseAt(e, t) {
  // Local x is the foci direction (semi-major a), local y is perpendicular.
  const x = e.major * Math.cos(t), y = e.minor * Math.sin(t);
  return {
    x: e.center.x + x * Math.cos(e.rotation) - y * Math.sin(e.rotation),
    y: e.center.y + x * Math.sin(e.rotation) + y * Math.cos(e.rotation),
  };
}

/* ------------------------------------------------------------ 1. defaults  */

{
  const s = C.start();
  check("the applet starts in Move points mode", s.mode === "move");
  check("names are hidden initially", s.showNames === false);
  check("the hint is off initially", s.showHint === false);
  check("no circle is tracked before a press", s.circle === null);
  check("P starts at the triangle's centroid", close(s.P.x, (s.A.x + s.B.x + s.C.x) / 3) &&
    close(s.P.y, (s.A.y + s.B.y + s.C.y) / 3));
  check("the initial perimeter equals AB + BC + CA", close(C.compute(s).perimeter,
    D(s.A, s.B) + D(s.B, s.C) + D(s.C, s.A)));
  check("the applet's half-degree tolerance", close(C.TOLERANCE, Math.PI / 360, 1e-15));
  check("the un-tangled start is not finished", C.result(s) === null);
}

/* ------------------------------- 2. options and the circle constraint      */

{
  let s = C.start();
  s = C.option(s, "mode", "adjust");
  s = C.option(s, "showNames", true);
  s = C.option(s, "showHint", true);
  check("mode, names and hint can all be turned on", s.mode === "adjust" && s.showNames && s.showHint);
  s = C.option(s, "mode", "move");
  s = C.option(s, "showNames", false);
  s = C.option(s, "showHint", false);
  check("mode, names and hint can all be turned off", s.mode === "move" && !s.showNames && !s.showHint);
  check("an unknown option changes nothing", C.option(s, "other", 7) === s);

  const r = s.radii.A;
  const dragged = C.move(s, "A", { x: 380, y: 275 });
  check("Move points keeps A on its circle", close(D(dragged.P, dragged.A), r, 1e-10));
  check("Move points keeps the other radii", close(dragged.radii.A, r, 1e-10) &&
    close(dragged.radii.B, s.radii.B, 1e-10));
  const adjusted = C.move(C.option(s, "mode", "adjust"), "A", { x: 380, y: 275 });
  check("Adjust circles changes only A's radius", !close(adjusted.radii.A, r, 1e-6) &&
    close(adjusted.radii.B, s.radii.B, 1e-10));
  const movedP = C.move(s, "P", { x: 100, y: 100 });
  check("dragging P recomputes all three radii",
    close(movedP.radii.A, D(movedP.P, movedP.A), 1e-10) &&
    close(movedP.radii.B, D(movedP.P, movedP.B), 1e-10) &&
    close(movedP.radii.C, D(movedP.P, movedP.C), 1e-10));
  check("dragging P does not track a circle", movedP.circle === null && C.compute(movedP).finished === false);
  const pressed = C.press(s, "C");
  check("a press tracks that point's circle", pressed.circle === "C" && pressed.active === "C");
  check("release keeps the tracked circle as the applet does", C.release(pressed).circle === "C");
  check("a bad point argument changes nothing", C.move(s, "A", { x: NaN, y: 0 }) === s);
}

/* -------------- 3. the core against a second transcription, over a grid    */

{
  let compared = 0, finishedMatches = 0;
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 7; j++) {
      for (const name of C.VERTICES) {
        let s = C.start();
        s = C.move(s, "P", { x: 150 + 14 * i, y: 130 + 12 * j });
        s = C.move(s, "A", { x: 90 + 19 * j, y: 70 + 11 * i });
        s = C.move(s, "B", { x: 250 + 9 * i, y: 210 + 7 * j });
        s = C.move(s, "C", { x: 130 + 11 * i, y: 240 - 5 * j });
        s = C.press(s, name);
        const core = C.compute(s);
        const second = applet(s);
        compared++;
        if (!close(core.perimeter, second.perimeter, 1e-9)) throw new Error("perimeter mismatch");
        if (!close(core.circum.radius, second.circumR, 1e-8)) throw new Error("circumradius mismatch");
        if (!close(core.circum.center.x, second.center.x, 1e-7) ||
            !close(core.circum.center.y, second.center.y, 1e-7)) throw new Error("circumcentre mismatch");
        if (core.angle1 === null || second.a1 === null ||
            !close(core.angle1, second.a1, 1e-9) || !close(core.angle2, second.a2, 1e-9)) {
          throw new Error("angle mismatch");
        }
        if (Math.abs(Math.abs(core.angle1 - core.angle2) - C.TOLERANCE) > 1e-8) {
          if (core.finished !== second.finished) throw new Error("tangency mismatch");
          finishedMatches++;
        }
        if (!close(core.tangent.q.x, second.tangent.q.x, 1e-9) ||
            !close(core.tangent.q.y, second.tangent.q.y, 1e-9)) throw new Error("tangent mismatch");
      }
    }
  }
  check("core and second transcription agree on 147 grid positions", compared === 147);
  check("their tangency decisions agree away from the tolerance boundary", finishedMatches > 100);
  const trackedStart = C.start();
  trackedStart.circle = "A";
  check("the opening figure is not tangency even when A's circle is tracked",
    C.compute(trackedStart).finished === false);
}

/* ---------------------------------------- 4. the page's maximum claim      */

{
  const radii = [0.6, 1, 1.7, 2.6];
  let worst = 0, cases = 0;
  for (const a of radii) {
    for (const b of radii) {
      for (const c of radii) {
        const s = incenterState(a, b, c);
        if (!s) continue;
        const p = D(s.A, s.B) + D(s.B, s.C) + D(s.C, s.A);
        const search = bruteMax(a, b, c, 72);
        worst = Math.max(worst, Math.abs(p - search.best));
        cases++;
        // At an incenter every vertex satisfies the applet's tangency test.
        for (const name of C.VERTICES) {
          const t = C.press(s, name);
          if (!C.compute(t).finished) throw new Error("incenter failed " + name + " " + [a, b, c]);
        }
      }
    }
  }
  check("the incenter configuration exists for every tested radius triple", cases === radii.length ** 3);
  check("the incenter has the maximum perimeter over all three circles (" + cases + " triples)", worst < 1e-6,
    "worst gap " + worst);
  check("all three vertices pass the applet's bisector test there", true);
}

/* -------------------------- 5. ellipse claims: level sets and mirror       */

{
  const s = C.press(C.start(), "A");
  const f = C.compute(s);
  const e = f.ellipse;
  const [B, Cc] = [s.B, s.C];
  let spread = 0;
  for (let i = 0; i < 64; i++) {
    const p = ellipseAt(e, (2 * Math.PI * i) / 64);
    const sum = D(p, B) + D(p, Cc);
    spread = Math.max(spread, Math.abs(sum - 2 * e.major));
  }
  check("AB + AC is constant on the confocal ellipse", spread < 1e-9, "spread " + spread);

  // At a point of the ellipse the normal (the gradient of the sum of the two
  // focal distances) bisects the angle between the rays to the foci.
  const point = s.A;
  const n = {
    x: (point.x - B.x) / D(point, B) + (point.x - Cc.x) / D(point, Cc),
    y: (point.y - B.y) / D(point, B) + (point.y - Cc.y) / D(point, Cc),
  };
  const ang = (u, v) => Math.acos(Math.max(-1, Math.min(1,
    (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)))));
  const uB = { x: B.x - point.x, y: B.y - point.y };
  const uC = { x: Cc.x - point.x, y: Cc.y - point.y };
  check("the ellipse normal bisects the angle between its foci",
    close(ang(n, uB), ang(n, uC), 1e-9));
  // The applet's Perp() is only approximately perpendicular to AP: it goes
  // from the vertex towards the midpoint of PA plus ten times the rotated
  // offset, an error of atan(1/20) ~ 2.86 degrees. Keep that quirk honest.
  const exactPerp = { x: point.y - s.P.y, y: s.P.x - point.x };
  const drawn = { x: f.tangent.q.x - f.tangent.p.x, y: f.tangent.q.y - f.tangent.p.y };
  const drawnErr = Math.min(ang(drawn, exactPerp), Math.PI - ang(drawn, exactPerp));
  check("the applet's drawn tangent is within 3 degrees of the true perpendicular to AP",
    drawnErr < (3 * Math.PI) / 180, (drawnErr * 180) / Math.PI + " degrees");

  // At a tangency AP bisects the angle, so the radius AP is parallel to the
  // ellipse normal n and the two tangents are parallel. (At the starting
  // point above there is no tangency, so this is checked at the position
  // where AB+AC is largest on A's circle.)
  let bestT = 0, bestV = -Infinity;
  for (let i = 0; i < 1440; i++) {
    const t = (2 * Math.PI * i) / 1440;
    const q = { x: s.P.x + s.radii.A * Math.cos(t), y: s.P.y + s.radii.A * Math.sin(t) };
    const v = D(q, B) + D(q, Cc);
    if (v > bestV) { bestV = v; bestT = t; }
  }
  const tang = C.press(C.start(), "A",
    { x: s.P.x + s.radii.A * Math.cos(bestT), y: s.P.y + s.radii.A * Math.sin(bestT) });
  const tp = tang.A;
  const tn = {
    x: (tp.x - B.x) / D(tp, B) + (tp.x - Cc.x) / D(tp, Cc),
    y: (tp.y - B.y) / D(tp, B) + (tp.y - Cc.y) / D(tp, Cc),
  };
  const radius = { x: tp.x - tang.P.x, y: tp.y - tang.P.y };
  const radAngle = Math.min(ang(radius, tn), Math.PI - ang(radius, tn));
  check("at the tangency AP is parallel to the ellipse normal (within 1 degree)",
    radAngle < Math.PI / 180);
  check("at the tangency the applet reports finished",
    C.compute(tang).finished === true);
  check("the hint draws a family of confocal ellipses", e.family.length >= 3);
  check("one hint ellipse passes through the dragged point", e.family.some((x) => x.through));
}

/* --------------------- 6. two tangent ellipses, no maximum at a crossing   */

{
  const P = { x: 0, y: 0 }, r = 70;
  const B = { x: -60, y: 20 }, Cc = { x: 90, y: -10 };
  const f = (t) => {
    const A = circle(P, r, t);
    return D(A, B) + D(A, Cc);
  };
  let maxima = 0, minima = 0;
  const N = 720, values = [];
  for (let i = 0; i <= N; i++) values.push(f((2 * Math.PI * i) / N));
  for (let i = 0; i < N; i++) {
    if (values[i] > values[i - 1] && values[i] > values[i + 1]) maxima++;
    if (values[i] < values[i - 1] && values[i] < values[i + 1]) minima++;
  }
  // The live page says "in principle, there are two such ellipses". That is
  // not generally true: this plain example has four points where the circle
  // is tangent to a confocal ellipse (two local maxima of f, two minima),
  // only one of which is the global maximum. The test asserts the true count
  // and the maths section corrects the page.
  check("f on the circle can have two local maxima and two local minima (four tangent ellipses)",
    maxima === 2 && minima === 2, `${maxima} maxima, ${minima} minima`);
  check("the maximum value of f is bigger than its minimum", Math.max(...values) > Math.min(...values) + 1);

  // A transversal crossing cannot be a local maximum: at least one of the
  // two directions along the circle raises f.
  let crossings = 0, nonMax = 0;
  for (let i = 1; i < N; i++) {
    const t = (2 * Math.PI * i) / N;
    const eps = 1e-5;
    if (Math.abs(f(t + eps) - f(t - eps)) < 1e-6) continue; // a stationary point
    crossings++;
    const before = f(t - 0.001), after = f(t + 0.001);
    if (before > f(t) || after > f(t)) nonMax++;
  }
  check("at crossing points a small move can increase f", crossings > 500 && nonMax === crossings,
    `${nonMax}/${crossings}`);

  // At the applet's tangency f is a local maximum, not a minimum.
  const s = C.start();
  const best = (() => {
    let t = 0, val = -Infinity;
    for (let i = 0; i < 1440; i++) {
      const q = circle(s.P, s.radii.A, (2 * Math.PI * i) / 1440);
      const v = D(q, s.B) + D(q, s.C);
      if (v > val) { val = v; t = (2 * Math.PI * i) / 1440; }
    }
    return t;
  })();
  const tangency = C.press(s, "A", circle(s.P, s.radii.A, best));
  check("dragging to the maximum marks the position done",
    C.compute(tangency).finished && C.result(tangency) === "done");
  check("the tangency really is a local maximum of AB + AC",
    f !== null && D(circle(s.P, s.radii.A, best + 0.01), s.B) + D(circle(s.P, s.radii.A, best + 0.01), s.C) <
      D(tangency.A, s.B) + D(tangency.A, s.C));
}

done("tripolar-optimization");
