#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-line-pencils/two-line-pencils-core.js.
 *
 *   node porting/check-two-line-pencils.mjs
 *
 * Three parts:
 *
 *  1. A second, literal transcription of the applet's own code: the Compute
 *     loop (TwoLinePencilsCanvas.Compute) and GeoSDoub.Intersect, written
 *     straight from the bytecode, compared with the core over the whole
 *     option space - N = 5..200, Shift = -40..60, Circle and Hyperbola.
 *
 *  2. The claims the applet's page makes ("Circle and Hyperbola As Lighthouse
 *     Curves II"), checked numerically over the same whole space:
 *       - Circle mode: every highlighted crossing lies on ONE circle through
 *         the two pencil vertices (so the base-angle argument does hold);
 *       - the angle at a crossing is the fixed angle between matched lines,
 *         delta, or its supplement on the other arc - the honest version of
 *         the page's "third angle also constant";
 *       - Hyperbola mode: every crossing solves one conic equation whose
 *         quadratic part has discriminant 4, i.e. is a hyperbola, and the
 *         conic passes through both vertices. It degenerates into two lines
 *         exactly when 2*Shift/N is a whole number.
 *
 *  3. The edges: parallel pairs give the applet's NaN point, the option
 *     ranges clamp, the vertices stay ordered and apart, and the extreme
 *     options still draw N pairs.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("two-line-pencils/two-line-pencils-core.js", "TwoLinePencilsCore");

const TAU = 2 * Math.PI;
const W = 600;
const H = 550;
const DIST = 200;

/* ------------------------------------------------------------------ helpers */

const close = (a, b, tol) => Math.abs(a - b) <= tol;
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Interior angle at q of the triangle p-q-r. */
function angleAt(q, p, r) {
  const u = { x: p.x - q.x, y: p.y - q.y };
  const v = { x: r.x - q.x, y: r.y - q.y };
  const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

/** Circle through three points (they are never collinear when it is called). */
function circumcircle(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const centre = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  return { centre, radius: Math.hypot(a.x - centre.x, a.y - centre.y) };
}

/** Is 2*shift/n a whole number? (the case where Circle mode has no crossings) */
const parallelAll = (n, shift) => (((2 * shift) % n) + n) % n === 0;

/* -------------------- 1. the applet's own code, transcribed a second time */

/* TwoLinePencilsCanvas.Compute: F[0] = ((W-Dist)/2, H/2), F[1] = F[0] + (Dist, 0);
   theta = i*step; phi = Circle ? (i+Shift)*step : (-i+Shift+N)*step; each line is
   its vertex plus 1000*(cos, sin) of its angle. */
function appletPencils(NLines, Dist, Shift, Circle, width, height) {
  const left = { x: (width - Dist) / 2, y: height / 2 };
  const right = { x: left.x + Dist, y: left.y };
  const step = 6.283185307179586 / NLines;
  const out = [];
  for (let i = 0; i < NLines; i++) {
    const theta = i * step;
    const phi = Circle ? (i + Shift) * step : (-i + Shift + NLines) * step;
    out.push({
      leftA: { x: left.x, y: left.y },
      leftB: { x: left.x + 1000 * Math.cos(theta), y: left.y + 1000 * Math.sin(theta) },
      rightA: { x: right.x, y: right.y },
      rightB: { x: right.x + 1000 * Math.cos(phi), y: right.y + 1000 * Math.sin(phi) },
    });
  }
  return out;
}

/* GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint), line for line. */
function appletIntersect(p0, p1, p2, p3) {
  const d4 = p0.y - p1.y;
  const d6 = p1.x - p0.x;
  const d8 = p0.x * p1.y - p0.y * p1.x;
  const d10 = p2.y - p3.y;
  const d12 = p3.x - p2.x;
  const d14 = p2.x * p3.y - p2.y * p3.x;
  const d16 = d6 * d14 - d12 * d8;
  const d18 = d8 * d10 - d14 * d4;
  const d20 = d4 * d12 - d10 * d6;
  if (Math.abs(d20) < 1) return { x: NaN, y: NaN };
  return { x: d16 / d20, y: d18 / d20 };
}

/* ----------------------------------------------------- the sweep they share */

const SWEEP = []; // every (n, shift, mode), made once and used by all sections
for (let n = 5; n <= 200; n++) {
  for (let shift = -40; shift <= 60; shift++) {
    SWEEP.push({ n, shift, mode: "circle" }, { n, shift, mode: "hyperbola" });
  }
}

/* ------------------- 1. the core against the applet's literal transcription */

{
  let maxFocus = 0;
  let maxDirection = 0;
  let maxEnd = 0;
  let maxCross = 0;
  let badFlags = 0;
  let pairs = 0;
  for (const { n, shift, mode } of SWEEP) {
    const app = appletPencils(n, DIST, shift, mode === "circle", W, H);
    const core = C.pairs(C.start({ mode, n, shift, width: W, height: H }));
    if (core.length !== n) badFlags++;
    for (let i = 0; i < n; i++) {
      const a = app[i];
      const k = core[i];
      pairs++;
      maxFocus = Math.max(
        maxFocus,
        Math.abs(a.leftA.x - k.left.from.x), Math.abs(a.leftA.y - k.left.from.y),
        Math.abs(a.rightA.x - k.right.from.x), Math.abs(a.rightA.y - k.right.from.y),
      );
      const ad = Math.atan2(a.leftB.y - a.leftA.y, a.leftB.x - a.leftA.x);
      const cd = Math.atan2(k.left.to.y - k.left.from.y, k.left.to.x - k.left.from.x);
      maxDirection = Math.max(maxDirection, Math.abs(wrapPi(ad - cd)));
      const adR = Math.atan2(a.rightB.y - a.rightA.y, a.rightB.x - a.rightA.x);
      const cdR = Math.atan2(k.right.to.y - k.right.from.y, k.right.to.x - k.right.from.x);
      maxDirection = Math.max(maxDirection, Math.abs(wrapPi(adR - cdR)));
      maxEnd = Math.max(
        maxEnd,
        Math.abs(a.leftB.x - k.left.to.x), Math.abs(a.leftB.y - k.left.to.y),
        Math.abs(a.rightB.x - k.right.to.x), Math.abs(a.rightB.y - k.right.to.y),
      );
      const ai = appletIntersect(a.leftA, a.leftB, a.rightA, a.rightB);
      if (Number.isNaN(ai.x) !== !C.isPoint(k.point) || Number.isNaN(ai.y) !== !C.isPoint(k.point)) {
        badFlags++;
      } else if (!Number.isNaN(ai.x)) {
        maxCross = Math.max(maxCross, Math.abs(ai.x - k.point.x), Math.abs(ai.y - k.point.y));
      }
    }
  }
  check(`the whole option space is swept (${SWEEP.length} settings)`, SWEEP.length === 39592);
  check(`the core draws N pairs everywhere (${pairs} pairs compared)`, badFlags === 0);
  check("the vertices match the applet's Compute exactly", maxFocus === 0, `off by ${maxFocus}`);
  check("the line directions match the applet exactly", maxDirection < 1e-12, `off by ${maxDirection}`);
  check("the second point matches the applet exactly", maxEnd < 1e-9, `off by ${maxEnd}`);
  check("the crossings match GeoSDoub.Intersect exactly", maxCross < 1e-9, `off by ${maxCross}`);
}

/* --------------------- 2a. Circle mode: the page's circle claim, every case */

{
  let settings = 0;
  let points = 0;
  let angles = 0;
  let badMissing = 0;
  let maxRel = 0;
  let maxAngle = 0;
  for (let n = 5; n <= 200; n++) {
    for (let shift = -40; shift <= 60; shift++) {
      const state = C.start({ mode: "circle", n, shift, width: W, height: H });
      const F = C.foci(state);
      const pts = C.crossings(state).filter(C.isPoint);
      const parallel = parallelAll(n, shift);
      if (!pts.length) {
        if (!parallel) badMissing++;
        continue;
      }
      if (parallel) badMissing++;
      /* A point off the base line gives a well-conditioned circle through F1, F2. */
      let best = null;
      let far = 0;
      for (const p of pts) {
        const d = Math.abs(p.y - F[0].y);
        if (d > far) { far = d; best = p; }
      }
      const { centre, radius } = circumcircle(F[0], F[1], best);
      const delta = (shift * TAU / n) % Math.PI;
      for (const p of pts) {
        maxRel = Math.max(maxRel, Math.abs(Math.hypot(p.x - centre.x, p.y - centre.y) - radius) / Math.max(1, radius));
        /* At i = 0 the axis line meets the second line exactly at its vertex:
           the triangle F1-P-F2 is degenerate there, so it has no angle at P. */
        const dx0 = p.x - F[0].x, dy0 = p.y - F[0].y;
        const dx1 = p.x - F[1].x, dy1 = p.y - F[1].y;
        if (dx0 * dx0 + dy0 * dy0 < 1e-18 || dx1 * dx1 + dy1 * dy1 < 1e-18) continue;
        maxAngle = Math.max(maxAngle, Math.abs(Math.abs(Math.cos(angleAt(p, F[0], F[1]))) - Math.abs(Math.cos(delta))));
        angles++;
      }
      settings++;
      points += pts.length;
    }
  }
  check(`circle mode: ${points} crossings over ${settings} settings, all on one circle`,
    settings > 19000 && badMissing === 0 && maxRel < 1e-6, `max relative error ${maxRel}`);
  check(`circle mode: the angle at ${angles} crossings is delta or its supplement`,
    angles > 900000 && maxAngle < 1e-6, `max error ${maxAngle}`);
}

/* ----------------- 2b. Hyperbola mode: the page's hyperbola claim, every case */

{
  let settings = 0;
  let points = 0;
  let maxResidual = 0;
  let badType = 0;
  let badDegenerate = 0;
  let badVertex = 0;
  for (let n = 5; n <= 200; n++) {
    for (let shift = -40; shift <= 60; shift++) {
      const state = C.start({ mode: "hyperbola", n, shift, width: W, height: H });
      const F = C.foci(state);
      const d = F[1].x - F[0].x;
      const pts = C.crossings(state).filter(C.isPoint);
      if (!pts.length) continue;
      const c = (n + shift) * TAU / n;
      const s = Math.sin(c);
      const co = Math.cos(c);
      /* The conic, scaled to stay finite: sinC*(X^2 - Y^2 - dX) - cosC*(2XY - dY) = 0 */
      const g = (X, Y) => s * (X * X - Y * Y - d * X) - co * (2 * X * Y - d * Y);
      const scale = (X, Y) => X * X + Y * Y + d * d;
      for (const p of pts) {
        const X = p.x - F[0].x;
        const Y = p.y - F[0].y;
        maxResidual = Math.max(maxResidual, Math.abs(g(X, Y)) / scale(X, Y));
      }
      /* Quadratic part: A = s, B = -2co, C = -s, so B^2 - 4AC = 4 always. */
      const disc = 4 * co * co - 4 * s * (-s);
      if (Math.abs(disc - 4) > 1e-9) badType++;
      /* Degenerate (two lines) exactly when sin C = 0, i.e. 2*Shift/N whole. */
      const degenerate = Math.abs(s) < 1e-12;
      if (degenerate !== parallelAll(n, shift)) badDegenerate++;
      if (!close(g(0, 0), 0, 0) || !close(g(d, 0), 0, 0)) badVertex++;
      settings++;
      points += pts.length;
    }
  }
  check(`hyperbola mode: ${points} crossings over ${settings} settings solve one conic`,
    settings > 19000 && maxResidual < 1e-9, `max relative residual ${maxResidual}`);
  check("hyperbola mode: that conic is always a hyperbola (B^2-4AC = 4)", badType === 0);
  check("hyperbola mode: it degenerates to two lines exactly when 2*Shift/N is whole",
    badDegenerate === 0);
  check("hyperbola mode: the conic passes through both pencil vertices", badVertex === 0);
}

/* ------------------------------------------------ 2c. the two modes differ */

{
  let compared = 0;
  let bad = 0;
  for (const n of [5, 7, 12, 41, 100, 199, 200]) {
    for (const shift of [-40, -7, 0, 1, 5, 60]) {
      const circle = C.crossings(C.start({ mode: "circle", n, shift, width: W, height: H })).filter(C.isPoint);
      if (circle.length < 4) continue;
      const F = C.foci(C.start({ mode: "circle", n, shift, width: W, height: H }));
      const far = circle.reduce((a, b) => (Math.abs(b.y - F[0].y) > Math.abs(a.y - F[0].y) ? b : a));
      const { centre, radius } = circumcircle(F[0], F[1], far);
      const hyper = C.crossings(C.start({ mode: "hyperbola", n, shift, width: W, height: H })).filter(C.isPoint);
      if (hyper.length < 4) continue;
      const off = hyper.some((p) => Math.abs(Math.hypot(p.x - centre.x, p.y - centre.y) - radius) > 1e-3 * Math.max(1, radius));
      if (!off) bad++;
      compared++;
    }
  }
  check(`hyperbola crossings are not on the circle crossings' circle (${compared} settings)`,
    compared >= 30 && bad === 0, `${bad} settings were concyclic`);
}

/* --------------------------------------------------------------- 3. edges */

{
  const parallel = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 });
  check("parallel lines give the applet's NaN point", Number.isNaN(parallel.x) && Number.isNaN(parallel.y));
  check("a NaN point is not a crossing", !C.isPoint(parallel));

  const tight = C.start({ n: 1, shift: -999 });
  check("N and Shift clamp to the panel's ranges", tight.n === 5 && tight.shift === -40);
  const loose = C.start({ n: 999, shift: 999 });
  check("N and Shift clamp at the top too", loose.n === 200 && loose.shift === 60);

  const moved = C.moveFocus(C.start(), "left", 10000);
  check("a vertex cannot pass the right one", moved.left === moved.right - C.LIMITS.gap, `${moved.left} vs ${moved.right}`);
  const moved2 = C.moveFocus(C.start(), "right", -10000);
  check("nor the right one pass the left one", moved2.right === moved2.left + C.LIMITS.gap);

  const appletCanvas = C.start({ width: 600, height: 550 });
  const F = C.foci(appletCanvas);
  check("on the page's 600x550 applet the vertices sit where Compute puts them",
    F[0].x === 200 && F[0].y === 275 && F[1].x === 400 && F[1].y === 275);

  const noDots = C.crossings(C.start({ mode: "circle", n: 12, shift: 6 }));
  check("a whole-number 2*Shift/N leaves Circle mode with no crossings", noDots.every((p) => !C.isPoint(p)));
  const someDots = C.crossings(C.start({ mode: "circle", n: 12, shift: 5 }));
  check("one step away there are crossings again", someDots.filter(C.isPoint).length === 12);

  const max = C.start({ n: 200 });
  check("the largest option still gives 200 pairs", C.pairs(max).length === 200);

  const degenerateState = C.start({ mode: "hyperbola", n: 12, shift: 6 });
  const DF = C.foci(degenerateState);
  const dd = DF[1].x - DF[0].x;
  const degenerate = C.crossings(degenerateState).filter(C.isPoint);
  check("Hyperbola mode with 2*Shift/N whole still has points, on two lines",
    degenerate.length > 0 &&
      degenerate.every((p) => Math.abs(p.y - DF[0].y) < 1e-9 || Math.abs(p.x - (DF[0].x + dd / 2)) < 1e-9));
}

done("two-line-pencils");
