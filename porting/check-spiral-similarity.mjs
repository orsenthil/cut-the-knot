#!/usr/bin/env node
"use strict";

/*
 * Logic test for spiral-similarity/spiral-similarity-core.js.
 *
 *   node porting/check-spiral-similarity.mjs
 *
 * 1. the controls (ranges, buttons, limits, degenerate input);
 * 2. a second transcription of the applet's methods (Dial, UpgradeP,
 *    Transform.PerformTransform, Stretch, the canvas's chain, Reset, AddNGon),
 *    compared with the core over every whole degree, a grid of ratios and
 *    knob positions, and random chains of 1 to 20;
 * 3. every claim on the applet's page;
 * 4. the two-circle construction of the centre left unused in the applet.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("spiral-similarity/spiral-similarity-core.js", "SpiralSimilarityCore");

const near = (a, b, e = 1e-7) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, e) => near(p[0], q[0], e) && near(p[1], q[1], e);
const finiteAll = (stages) => stages.every((st) => st.every((poly) => poly.every((p) => p.every(Number.isFinite))));
const rand = rng(20261205);
const between = (lo, hi) => lo + rand() * (hi - lo);
const anySim = () => ({ x: Math.round(between(0, C.W)), y: Math.round(between(0, C.H)), deg: between(-180, 180), k: between(0.2, 2.5) });
const anyPoint = () => [between(-200, 700), between(-200, 700)];
const run = (sims, p) => sims.reduce((q, m) => C.apply(m, q), p);

/* ------------------------------------------------------------ 1. controls */
{
  let s = C.start(rng(7));
  equal("start: no shapes, one similarity, pentagon, lines off, drag controls on",
    [s.shapes.length, s.sims.length, s.sides, s.lines, s.drags], [0, 1, 5, false, true]);
  equal("start: dial at 30 degrees, ratio 1", [s.sims[0].deg, s.sims[0].k], [30, 1]);
  check("a demo never ends", C.result(s) === null);
  check("nothing to remove at the start", C.removeShape(s) === null);
  equal("similarities clamp to 1..20", [C.setCount(s, 0, rand).sims.length, C.setCount(s, 99, rand).sims.length, C.setCount(s, "x", rand).sims.length], [1, 20, 1]);
  equal("sides clamp to 3..20", [C.setSides(s, 2).sides, C.setSides(s, 99).sides, C.setSides(s, "").sides, C.setSides(s, "y").sides], [3, 20, 3, 5]);
  const five = C.setCount(s, 5, rand);
  const two = C.setCount(C.select(five, 4), 2, rand);
  equal("lowering the count keeps the first ones and moves the selection", [two.sims, two.sel], [five.sims.slice(0, 2), 1]);
  equal("raising it keeps the old ones", C.setCount(two, 4, rand).sims.slice(0, 2), two.sims);
  for (let n = 3; n <= 20; n++) {
    const t = C.addShape(C.setSides(s, n), rand);
    const pts = t.shapes[0].pts;
    const cx = pts.reduce((a, p) => a + p[0], 0) / n, cy = pts.reduce((a, p) => a + p[1], 0) / n;
    check(`regular ${n}-gon of radius 30`, pts.length === n && pts.every((p) => Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - 30) < 0.02));
  }
  let full = s;
  for (let i = 0; i < C.MAX_SHAPES; i++) full = C.addShape(C.setSides(full, 20), rand);
  check("the shape limit", C.addShape(full, rand) === null && full.shapes.length === C.MAX_SHAPES);
  const big = C.setCount(full, 20, rand);
  check("the largest saved position fits the record", JSON.stringify(big).length < 8000, String(JSON.stringify(big).length));
  check("input is not changed", s.shapes.length === 0 && s.sims.length === 1);
  s = C.addShape(s, rand);
  const pushed = C.moveShape(s, 0, 1e9, -1e9).shapes[0].pts;
  check("a whole shape stops at the edge", pushed.every((p) => p[0] <= C.W + 0.01 && p[1] >= -0.01));
  equal("centre and vertex stay on the board", [C.moveCenter(s, 0, -5, 9999).sims[0].x, C.moveCenter(s, 0, -5, 9999).sims[0].y, C.moveVertex(s, 0, 0, 9999, -9).shapes[0].pts[0]], [0, C.H, [C.W, 0]]);
  equal("dial clamps", [C.setDial(s, 0, 180, 99).sims[0].deg, C.setDial(s, 0, 180, 99).sims[0].k, C.setDial(s, 0, NaN, -1).sims[0].k, C.setDial(s, 0, NaN, -1).sims[0].deg], [-180, 3, 0, 30]);
  check("bad indices are refused", C.moveCenter(s, 5, 0, 0) === null && C.moveVertex(s, 0, 50, 0, 0) === null && C.moveShape(s, 3, 1, 1) === null && C.setDial(s, -1, 0, 1) === null && C.setFlag(s, "x", 1) === null);
}

/* --------------------------------------- 2. the applet's methods, again */

/* GeoSDoub */
const sq = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
const dist = (a, b) => Math.sqrt(sq(a, b));
const orientation = (a, b, c) => (c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y) > 0 ? 1 : -1);
function signedAngle(a, b, c) {
  const num = sq(a, b) + sq(a, c) - sq(b, c);
  const t = Math.acos(num / 2 / dist(a, b) / dist(a, c));
  return orientation(a, b, c) === 1 ? t : -t;
}
function rotate(c, p, a, sign) {
  const cos = Math.cos(a), sin = Math.sin(a);
  return {
    x: c.x + cos * (p.x - c.x) - sign * sin * (p.y - c.y),
    y: c.y + sign * sin * (p.x - c.x) + cos * (p.y - c.y),
  };
}
/* Dial: radius 20, knob P, reference point E to the right of the centre */
const R = 20;
function upgradeP(dial, knob) {
  const E = { x: dial.x + R, y: dial.y };
  return { P: knob, Angle: (signedAngle(dial, E, knob) * 180) / 3.141592653589793 };
}
/* Transform.PerformTransform + Stretch */
function performTransform(T, dial, pts) {
  const centre = { x: Math.trunc(T.x), y: Math.trunc(T.y) };
  const angle = Number.isNaN(dial.Angle) ? 0 : Math.floor(dial.Angle + 0.5);
  const turned = pts.map((p) => rotate(centre, p, (angle * 3.141592653589793) / 180, 1));
  const c = dist(dial.P, dial) / R;
  return turned.map((q) => ({ x: T.x + c * (q.x - T.x), y: T.y + c * (q.y - T.y) }));
}

{
  const dial = { x: 60, y: 380 };
  const first = upgradeP(dial, { x: dial.x + R * Math.sin(Math.PI * 60 / 180), y: dial.y + R * Math.cos(Math.PI * 60 / 180) });
  check("applet's new dial: knob on the circle", near(dist(first.P, dial), R));
  check("applet's new dial reads 30 degrees (not the 60 in its field)", near(first.Angle, 30));

  /* every knob position on a half-integer grid round the dial */
  let n = 0, bad = 0, nan = 0;
  for (let dx = -60; dx <= 60; dx += 0.5) {
    for (let dy = -60; dy <= 60; dy += 0.5) {
      const a = upgradeP(dial, { x: dial.x + dx, y: dial.y + dy });
      const b = C.fromKnob(dx, dy, R);
      n++;
      if (Number.isNaN(a.Angle)) { nan++; if (dy !== 0) bad++; continue; }
      /* acos loses precision close to 0 and 180 degrees */
      if (Math.abs(C.normDeg(a.Angle - b.deg)) > 1e-5 || !near(dist(a.P, dial) / R, b.k)) bad++;
    }
  }
  check(`knob -> angle and ratio agree at ${n} positions`, bad === 0, `${bad} differ`);
  check("the applet's formula fails only on the dial's axis (centre or rounding)", nan >= 1);
  equal("knob on the centre: no turn, ratio 0", C.fromKnob(0, 0, R), { deg: 0, k: 0 });
  equal("knob straight left reads -180", C.fromKnob(-R, 0, R).deg, -180);
  check("the applet reads -180 there too", near(upgradeP(dial, { x: dial.x - R, y: dial.y }).Angle, -180));
}

{
  let bad = 0, total = 0;
  for (let deg = -180; deg < 180; deg++) {
    for (const k of [0, 0.05, 0.5, 1, 1.4142135, 2, 3]) {
      for (const frac of [-0.5, -0.49, 0, 0.49]) {
        const knobDeg = deg + frac;
        if (knobDeg < -180) continue;
        const t = (knobDeg * Math.PI) / 180;
        const sim = { x: 137, y: 291, deg: C.normDeg(knobDeg), k };
        const dial = { x: 0, y: 0, P: { x: R * k * Math.cos(t), y: R * k * Math.sin(t) }, Angle: sim.deg };
        const pts = [{ x: 320, y: 220 }, { x: -41.5, y: 7.25 }, { x: 137, y: 291 }];
        const a = performTransform(sim, dial, pts);
        pts.forEach((p, i) => {
          total++;
          const b = C.apply(sim, [p.x, p.y]);
          if (!nearP([a[i].x, a[i].y], b)) bad++;
        });
      }
    }
  }
  check(`one similarity agrees with the applet in ${total} cases`, bad === 0, `${bad} differ`);

  /* a fractional centre: the applet turns about the truncated point and
     stretches from the exact one; the port keeps centres whole */
  const T = { x: 100.9, y: 100.9 };
  const dial = { x: 0, y: 0, P: { x: -R, y: 0 }, Angle: -180 };
  const img = performTransform(T, dial, [{ x: T.x, y: T.y }])[0];
  check("applet quirk: a fractional centre is not quite fixed", dist(img, T) > 1);
  const r = C.randomSim(rand);
  check("the port's centres are whole numbers", Number.isInteger(r.x) && Number.isInteger(r.y));
}

{
  let bad = 0;
  for (let n = 1; n <= 20; n++) {
    for (let trial = 0; trial < 60; trial++) {
      let s = C.setCount(C.start(rand), n, rand);
      s = C.addShape(C.setSides(s, 3 + (trial % 18)), rand);
      s = C.addShape(s, rand);
      s.sims = Array.from({ length: n }, anySim);
      /* canvas.PerformTransform, once per similarity, each on the last result */
      let polys = s.shapes.map((p) => p.pts.map((q) => ({ x: q[0], y: q[1] })));
      const mine = C.stages(s);
      s.sims.forEach((m, i) => {
        const t = (m.deg * Math.PI) / 180;
        const dial = { x: 0, y: 0, P: { x: R * m.k * Math.cos(t), y: R * m.k * Math.sin(t) }, Angle: m.deg };
        polys = polys.map((pts) => performTransform(m, dial, pts));
        polys.forEach((pts, j) => pts.forEach((p, v) => { if (!nearP([p.x, p.y], mine[i + 1][j][v], 1e-6)) bad++; }));
      });
    }
  }
  check("chains of 1 to 20 similarities agree with the applet", bad === 0, `${bad} differ`);
}

{
  /* Reset() when the count goes up, and AddNGon, with the applet's formulas */
  for (let t = 0; t < 500; t++) {
    const a = rand(), b = rand();
    const seq = () => { const v = [a, b]; let i = 0; return () => v[i++]; };
    const w = C.W, h = C.H;
    const x = ((a - 0.5) / 2) * w + Math.floor(w / 2), y = ((b - 0.5) / 2) * h + Math.floor(h / 2);
    const m = C.randomSim(seq());
    check("new centre", m.x === Math.round(x) && m.y === Math.round(y) && x >= w / 4 && x <= (3 * w) / 4);
    const n = 3 + (t % 18);
    const got = C.addShape(C.setSides(C.start(rand), n), seq()).shapes[0].pts;
    const cx = Math.trunc(Math.floor((w * 2) / 3) + a * 30 - 15), cy = Math.trunc(Math.floor(h / 2) + b * 30 - 15);
    const step = 6.283185307179586 / n;
    check("AddNGon", got.every((p, i) => Math.abs(p[0] - (cx + 30 * Math.cos(step * i))) <= 0.0051 && Math.abs(p[1] - (cy + 30 * Math.sin(step * i))) <= 0.0051));
  }
}

/* --------------------------------------------------- 3. the page's claims */
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const angleAt = (v, p, q) => Math.atan2(cross(v, p, q), (p[0] - v[0]) * (q[0] - v[0]) + (p[1] - v[1]) * (q[1] - v[1]));

{
  let orient = 0, angles = 0, parallel = 0, ratio = 0;
  for (let t = 0; t < 20000; t++) {
    const m = anySim(), a = anyPoint(), b = anyPoint(), c = anyPoint(), d = anyPoint();
    const [A, B, Cc] = [a, b, c].map((p) => C.apply(m, p));
    if (Math.abs(cross(a, b, c)) > 1 && Math.sign(cross(A, B, Cc)) !== Math.sign(cross(a, b, c))) orient++;
    if (!near(Math.cos(angleAt(a, b, c)), Math.cos(angleAt(A, B, Cc)), 1e-6) || !near(Math.sin(angleAt(a, b, c)), Math.sin(angleAt(A, B, Cc)), 1e-6)) angles++;
    const e = [d[0] + 1.7 * (b[0] - a[0]), d[1] + 1.7 * (b[1] - a[1])];
    const D = C.apply(m, d), E = C.apply(m, e);
    if (Math.abs((B[0] - A[0]) * (E[1] - D[1]) - (B[1] - A[1]) * (E[0] - D[0])) > 1e-6 * Math.hypot(B[0] - A[0], B[1] - A[1]) * Math.hypot(E[0] - D[0], E[1] - D[1])) parallel++;
    if (!near(Math.hypot(B[0] - A[0], B[1] - A[1]), m.k * Math.hypot(b[0] - a[0], b[1] - a[1]))) ratio++;
  }
  check("claim: orientation is preserved (ratio above 0)", orient === 0);
  check("claim: angles are preserved (ratio above 0)", angles === 0);
  check("claim: parallel lines go to parallel lines (ratio above 0)", parallel === 0);
  check("every length is multiplied by the ratio", ratio === 0);
  const flat = [[0, 0], [10, 0], [0, 10]].map((p) => C.apply({ x: 50, y: 60, deg: 40, k: 0 }, p));
  check("ratio 0 is the exception: everything lands on the centre", flat.every((p) => nearP(p, [50, 60])));
}

{
  /* one fixed point, unless identity: every whole degree and a spread of ratios */
  let bad = 0;
  for (let deg = -180; deg < 180; deg++) {
    for (const k of [0, 0.25, 0.999, 1, 1.001, 2, 3]) {
      const m = { x: 200, y: 150, deg, k };
      const identity = deg === 0 && k === 1;
      if (!nearP(C.apply(m, [200, 150]), [200, 150])) bad++;
      for (let t = 0; t < 4; t++) {
        const p = anyPoint();
        const fixed = Math.hypot(C.apply(m, p)[0] - p[0], C.apply(m, p)[1] - p[1]) < 1e-9;
        if (fixed !== identity) bad++;
      }
    }
  }
  check("claim: a single fixed point, the centre, except for the identity", bad === 0, `${bad}`);
  const h = { x: 0, y: 0, deg: 0, k: 2 };
  check("a zero angle alone is not the identity: ratio 2 moves points", nearP(C.apply(h, [3, 4]), [6, 8]));
}

{
  /* successive similarities: a spiral similarity, or a slide */
  let bad = 0, spirals = 0, slides = 0;
  for (let t = 0; t < 4000; t++) {
    const n = 1 + (t % 6);
    const sims = Array.from({ length: n }, anySim);
    if (t % 2) { /* force total turn 0 and total ratio 1 */
      const last = { x: 11, y: 22, deg: 0, k: 1 };
      let turn = 0, k = 1;
      for (const m of sims) { turn += C.turnOf(m); k *= m.k; }
      last.deg = C.normDeg(-turn); last.k = 1 / k;
      sims.push(last);
    }
    const f = C.composite(sims);
    const p = anyPoint(), q = run(sims, p);
    if (f.kind === "slide" || f.kind === "identity") {
      slides++;
      if (!nearP(q, [p[0] + f.shift[0], p[1] + f.shift[1]], 1e-6)) bad++;
    } else {
      spirals++;
      const c = f.center;
      const one = { x: c[0], y: c[1], deg: f.turn, k: f.k };
      if (!nearP(C.apply(one, p), q, 1e-5) || !nearP(run(sims, c), c, 1e-5)) bad++;
    }
  }
  check("claim: a chain is a spiral similarity or a slide", bad === 0 && spirals > 1000 && slides >= 2000, `${bad} ${spirals} ${slides}`);
  const slide = C.composite([{ x: 100, y: 100, deg: 90, k: 1 }, { x: 200, y: 100, deg: -90, k: 1 }]);
  check("two quarter turns, opposite ways, give a slide", slide.kind === "slide" && slide.length > 100);
  const h = C.composite([{ x: 100, y: 100, deg: 0, k: 2 }, { x: 200, y: 100, deg: 0, k: 0.5 }]);
  check("ratios 2 and 1/2 with no turn give a slide", h.kind === "slide" && nearP(h.shift, [50, 0]));
  check("a similarity and its inverse give the identity", C.composite([{ x: 7, y: 9, deg: 50, k: 2 }, { x: 7, y: 9, deg: -50, k: 0.5 }]).kind === "identity");
  const pt = C.composite([{ x: 100, y: 100, deg: 20, k: 0 }, { x: 200, y: 100, deg: 90, k: 1 }]);
  check("a ratio of 0 sends everything to one point", pt.kind === "point" && nearP(run([{ x: 100, y: 100, deg: 20, k: 0 }, { x: 200, y: 100, deg: 90, k: 1 }], [5, 5]), pt.center));
  check("twelve turns of 30 degrees: back to the start", C.composite(Array(12).fill({ x: 5, y: 6, deg: 30, k: 1 })).kind === "identity");
  check("twenty at ratio 3: finite", Number.isFinite(C.composite(Array.from({ length: 20 }, () => ({ x: 5, y: 6, deg: 77, k: 3 }))).center[0]));
}

{
  /* commuting */
  let same = 0, differ = 0;
  for (let t = 0; t < 5000; t++) {
    const a = anySim(), b = anySim(), p = anyPoint();
    const c = { ...b, x: a.x, y: a.y };
    if (!nearP(run([a, c], p), run([c, a], p), 1e-6)) same++;
    const moves = Math.hypot(run([a, b], p)[0] - run([b, a], p)[0], run([a, b], p)[1] - run([b, a], p)[1]) > 1e-9;
    const trivial = (m) => C.turnOf(m) === 0 && m.k === 1;
    if (moves !== ((a.x !== b.x || a.y !== b.y) && !trivial(a) && !trivial(b))) differ++;
  }
  check("claim: a common centre means the two commute", same === 0);
  check("claim: not commutative in general (different centres, neither the identity)", differ === 0, `${differ}`);
}

{
  /* drawing stays finite in every corner case */
  let s = C.setCount(C.addShape(C.start(rand), rand), 20, rand);
  for (const k of [0, 3]) {
    for (let i = 0; i < 20; i++) s = C.setDial(s, i, -180 + i * 19, k);
    check(`twenty at ratio ${k}: no NaN`, finiteAll(C.stages(s)) && Number.isFinite(C.outside(s)));
  }
  /* collinear and coincident vertices */
  let t = C.addShape(C.setSides(C.start(rand), 3), rand);
  for (let v = 0; v < 3; v++) t = C.moveVertex(t, 0, v, 100, 100);
  check("a shape squashed to one point is drawn", finiteAll(C.stages(t)));
  const still = C.setDial(t, 0, 0, 1);
  equal("identity leaves nothing outside", C.outside(still), 0);
}

/* ------------------- 4. the applet's unused construction of the centre */
{
  const meet = (a, b, c, d) => {
    const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
    const den = r[0] * s[1] - r[1] * s[0];
    const u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
    return [a[0] + u * r[0], a[1] + u * r[1]];
  };
  const circum = (a, b, c) => {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    const n = (p) => p[0] * p[0] + p[1] * p[1];
    return [(n(a) * (b[1] - c[1]) + n(b) * (c[1] - a[1]) + n(c) * (a[1] - b[1])) / d,
      (n(a) * (c[0] - b[0]) + n(b) * (a[0] - c[0]) + n(c) * (b[0] - a[0])) / d];
  };
  let tried = 0, bad = 0;
  for (let t = 0; t < 5000; t++) {
    const sims = [anySim(), anySim()];
    const f = C.composite(sims);
    if (f.kind !== "spiral" || Math.abs(Math.sin(f.turn * Math.PI / 180)) < 0.2) continue;
    const a0 = anyPoint(), a1 = anyPoint(), b0 = run(sims, a0), b1 = run(sims, a1);
    if (Math.hypot(a0[0] - f.center[0], a0[1] - f.center[1]) < 20 || Math.hypot(a1[0] - f.center[0], a1[1] - f.center[1]) < 20 || Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) < 50) continue;
    const P = meet(a0, a1, b0, b1);
    const o = circum(a0, b0, P), q = circum(a1, b1, P);
    if (![...o, ...q].every(Number.isFinite) || Math.hypot(o[0] - q[0], o[1] - q[1]) < 5) continue;
    /* the second meeting point of the circles is P mirrored in the line of centres */
    const ux = q[0] - o[0], uy = q[1] - o[1];
    const w = ((P[0] - o[0]) * ux + (P[1] - o[1]) * uy) / (ux * ux + uy * uy);
    const other = [2 * (o[0] + w * ux) - P[0], 2 * (o[1] + w * uy) - P[1]];
    tried++;
    if (Math.hypot(other[0] - f.center[0], other[1] - f.center[1]) > 1e-3) bad++;
  }
  check(`two circles find the centre (${tried} cases)`, tried > 1000 && bad === 0, `${bad}`);
}

done("spiral-similarity");
