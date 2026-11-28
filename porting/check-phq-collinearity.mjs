#!/usr/bin/env node
"use strict";

/*
 * Logic test for phq-collinearity/phq-collinearity-core.js.
 *
 *   node porting/check-phq-collinearity.mjs
 *
 * 1. The applet's opening coordinates (integer division!), the rider
 *    coefficients CoefB = 0.6 and CoefC = 0.5, all five handles, the four
 *    checkboxes and every move.
 * 2. A second transcription of PHQCollinearityCanvas.Compute, its feet,
 *    orthocenter, diameter circles, P/Q ordering, hint circle and dragging
 *    routines, compared with the core across thousands of random positions.
 * 3. The page's claims: P, Q and H are collinear; BH·HH_b = CH·HH_c; the
 *    acute-triangle requirement is spurious; the two circles' powers at H
 *    agree, making H the radical centre of three cevian-diameter circles.
 *    The first two are checked over a lattice of triangle shapes and rider
 *    positions, and over random pictures (including obtuse ones), using an
 *    independent exact circle intersection rather than the applet's branchy
 *    one. Degenerate pictures are counted separately.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("phq-collinearity/phq-collinearity-core.js", "PhqCollinearityCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-8) => {
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.isNaN(a) && Number.isNaN(b);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
};
const nearPt = (p, q, tol = 1e-8) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sameState = (a, b, tol = 1e-8) =>
  ["A", "B", "C", "M", "N"].every((n) => nearPt(a[n], b[n], tol)) &&
  near(a.tM, b.tM, tol) && near(a.tN, b.tN, tol) &&
  ["names", "premise", "statement", "hint"].every((k) => a.opts[k] === b.opts[k]);
const W = 650, H = 600;
const clamp = (p) => ({ x: Math.max(4, Math.min(W - 4, p.x)), y: Math.max(4, Math.min(H - 4, p.y)) });
const along = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });
const obtuse = (s) =>
  dot(sub(s.A, s.B), sub(s.C, s.B)) < 0 ||
  dot(sub(s.B, s.A), sub(s.C, s.A)) < 0 ||
  dot(sub(s.A, s.C), sub(s.B, s.C)) < 0;

/* -------------------------- a second, literal transcription of the applet */

/** PHQCollinearityCanvas.init(): int arithmetic, then CreateMidPoint. */
function refStart(options) {
  const o = options || {};
  const A = { x: Math.floor((7 * W) / 30), y: Math.floor(H / 6) };
  const B = { x: Math.floor(W / 6), y: Math.floor((15 * H) / 22) };
  const Cpt = { x: Math.floor((5 * W) / 6), y: Math.floor((15 * H) / 22) };
  const CoefB = 0.6, CoefC = 0.5;
  const tM = 1 - CoefB, tN = 1 - CoefC;
  const s = {
    A: o.A ? clamp(o.A) : A,
    B: o.B ? clamp(o.B) : B,
    C: o.C ? clamp(o.C) : Cpt,
    tM: Number.isFinite(o.tM) ? o.tM : tM,
    tN: Number.isFinite(o.tN) ? o.tN : tN,
    opts: { names: false, premise: false, statement: false, hint: false },
    explored: false, moves: 0,
  };
  if (o.opts) Object.assign(s.opts, o.opts);
  s.M = along(s.A, s.B, s.tM);
  s.N = along(s.A, s.C, s.tN);
  return s;
}

/** UpgradePoints / UpdateM / UpdateN, from the mouse listeners. */
function refMove(s, m) {
  if (!s || !m) return null;
  if (m.type === "reset") return { ...refStart({ opts: s.opts }), moves: s.moves + 1, explored: true };
  if (m.type === "option") {
    if (!["names", "premise", "statement", "hint"].includes(m.option) || typeof m.value !== "boolean") return null;
    return { ...s, opts: { ...s.opts, [m.option]: m.value }, moves: s.moves + 1, explored: true };
  }
  if (m.type !== "point" || !["A", "B", "C", "M", "N"].includes(m.name) || !m.point) return null;
  if (!Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const p = clamp(m.point);
  const next = { ...s, opts: { ...s.opts }, moves: s.moves + 1, explored: true };
  if (m.name === "M" || m.name === "N") {
    const first = m.name === "M" ? next.A : next.A;
    const second = m.name === "M" ? next.B : next.C;
    const dx = first.x - second.x, dy = first.y - second.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return null;
    // DoubLine.UpdateMidPoint: m_T = -(m1-m2)·(m2-p)/|m1-m2|².
    const t = -(dx * (second.x - p.x) + dy * (second.y - p.y)) / len2;
    if (m.name === "M") next.tM = t;
    else next.tN = t;
  } else {
    next[m.name] = p;
  }
  const tM = next.tM, tN = next.tN;
  next.M = along(next.A, next.B, tM);
  next.N = along(next.A, next.C, tN);
  return next;
}

/** GeoSDoub.NearestPoint(p,a,b). */
function refFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/** GeoSDoub.Intersect(a,b,c,d), including |det| < 1. */
function refLineHit(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

/** GetCircleD: centre is the midpoint, radius half the distance. */
function refDiameter(a, b) {
  return { c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, r: Math.hypot(a.x - b.x, a.y - b.y) / 2 };
}

/** GeoSDoub.IntersectCircles, with its axis choice and coincident-centre case. */
function refCircleHit(A, B) {
  if (Math.abs(A.c.x - B.c.x) > 1) {
    const m = -(A.c.y - B.c.y) / (A.c.x - B.c.x);
    const b = (A.c.x ** 2 - B.c.x ** 2 + A.c.y ** 2 - B.c.y ** 2 - A.r ** 2 + B.r ** 2) /
      (2 * (A.c.x - B.c.x));
    const d = b - A.c.x, aa = m * m + 1, bb = m * d - A.c.y;
    const cc = d * d + A.c.y ** 2 - A.r ** 2;
    if (bb * bb - aa * cc < 0) return null;
    const root = Math.sqrt(bb * bb - aa * cc);
    const u1 = (-bb + root) / aa, u2 = (-bb - root) / aa;
    return [{ x: m * u1 + b, y: u1 }, { x: m * u2 + b, y: u2 }];
  }
  if (Math.abs(A.c.y - B.c.y) > 1) {
    const m = -(A.c.x - B.c.x) / (A.c.y - B.c.y);
    const b = (A.c.y ** 2 - B.c.y ** 2 + A.c.x ** 2 - B.c.x ** 2 - A.r ** 2 + B.r ** 2) /
      (2 * (A.c.y - B.c.y));
    const d = b - A.c.y, aa = m * m + 1, bb = m * d - A.c.x;
    const cc = d * d + A.c.x ** 2 - A.r ** 2;
    if (bb * bb - aa * cc < 0) return null;
    const root = Math.sqrt(bb * bb - aa * cc);
    const u1 = (-bb + root) / aa, u2 = (-bb - root) / aa;
    return [{ x: u1, y: m * u1 + b }, { x: u2, y: m * u2 + b }];
  }
  return [{ x: A.c.x, y: A.c.y }, { x: A.c.x, y: A.c.y }];
}

/** FindCircumcenter + GetCircle. */
function refCircumcircle(a, b, c) {
  const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const q = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const v = { x: p.x + b.y - a.y, y: p.y - (b.x - a.x) };
  const w = { x: q.x + c.y - b.y, y: q.y - (c.x - b.x) };
  const centre = refLineHit(p, v, q, w);
  const radius = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
  return { c: centre, r: radius };
}

/** PHQCollinearityCanvas.Compute(): H, circles, P/Q and the hint circle. */
function refCompute(s) {
  const Ha = refFoot(s.A, s.B, s.C);
  const Hb = refFoot(s.B, s.C, s.A);
  const Hc = refFoot(s.C, s.A, s.B);
  const i1 = refLineHit(s.A, Ha, s.B, Hb);
  const i2 = refLineHit(s.B, Hb, s.C, Hc);
  const i3 = refLineHit(s.C, Hc, s.A, Ha);
  const H = { x: (i1.x + i2.x + i3.x) / 3, y: (i1.y + i2.y + i3.y) / 3 };
  const circleBN = refDiameter(s.B, s.N);
  const circleCM = refDiameter(s.C, s.M);
  const hits = refCircleHit(circleBN, circleCM);
  let P = { x: NaN, y: NaN }, Q = { x: NaN, y: NaN };
  if (hits) {
    if (hits[0].y < hits[1].y) { P = hits[0]; Q = hits[1]; }
    else { P = hits[1]; Q = hits[0]; }
  }
  const circle = dist(s.B, Hc) < dist(s.C, Hb)
    ? refCircumcircle(s.B, s.C, Hb)
    : refCircumcircle(s.B, s.C, Hc);
  return { Ha, Hb, Hc, H, circleBN, circleCM, P, Q, hits, circle };
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  const ref = refStart({});
  equal("integer-division opening points", [s.A, s.B, s.C], [ref.A, ref.B, ref.C]);
  equal("the riders start at CoefB 1-0.6 and CoefC 1-0.5", [s.tM, s.tN], [0.4, 0.5]);
  check("opening M and N are on AB and AC", nearPt(s.M, along(s.A, s.B, 0.4)) && nearPt(s.N, along(s.A, s.C, 0.5)));
  equal("five draggable points", C.HANDLES, ["A", "B", "C", "M", "N"]);
  equal("four checkboxes, all off as the page's Show=0", s.opts, { names: false, premise: false, statement: false, hint: false });
  check("an unexplored picture has no result yet", C.result(s) === null);
  check("Show=1 would switch names on", C.start({ opts: { names: true } }).opts.names === true);
  check("a picture counts as explored after any change", C.result(C.move(s, { type: "reset" })) === "done");
}

/* ------------------------------------------- 2. every move and every option */

{
  const s = C.start({});
  check("an unknown handle is refused", C.move(s, { type: "point", name: "X", point: { x: 1, y: 2 } }) === null);
  check("a non-finite handle is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null);
  check("an unknown checkbox is refused", C.move(s, { type: "option", option: "bogus", value: true }) === null);
  check("a non-boolean checkbox value is refused", C.move(s, { type: "option", option: "hint", value: 1 }) === null);
  check("a refused move changes nothing", C.legalMoves(s).length === 10 && C.move(s, { type: "wat" }) === null);

  const moved = C.move(s, { type: "point", name: "B", point: { x: 200, y: 380 } });
  check("dragging B keeps M on the new AB", near(C.cross(sub(moved.M, moved.A), sub(moved.B, moved.A)), 0, 1e-8));
  const draggedM = C.move(s, { type: "point", name: "M", point: { x: 0, y: 600 } });
  check("dragging M keeps it on AB", near(C.cross(sub(draggedM.M, draggedM.A), sub(draggedM.B, draggedM.A)), 0, 1e-7));
  check("dragging M past B is a faithful quirk, not clamped", draggedM.tM < 0);
  const draggedN = C.move(s, { type: "point", name: "N", point: { x: 20, y: 20 } });
  check("dragging N changes only its own coefficient", draggedN.tN !== s.tN && draggedN.tM === s.tM);
  for (const option of C.OPTIONS) {
    const next = C.move(s, { type: "option", option, value: true });
    check(`${option} checkbox turns on`, next.opts[option] === true && C.OPTIONS.every((k) => k === option || next.opts[k] === false));
  }
  const toggled = C.move(s, { type: "option", option: "hint", value: true });
  const reset = C.move(toggled, { type: "reset" });
  check("reset restores the points but keeps the checkboxes", sameState(reset, C.start({ opts: { hint: true } })));
}

/* ----------------------------- 3. the same answers as the applet's own code */

{
  const next = rng(3110);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  let moveMatches = 0, computeMatches = 0;
  for (let i = 0; i < 4000; i++) {
    const spec = {
      A: { x: rnd(10, 640), y: rnd(10, 590) },
      B: { x: rnd(10, 640), y: rnd(10, 590) },
      C: { x: rnd(10, 640), y: rnd(10, 590) },
      tM: rnd(-0.5, 1.5), tN: rnd(-0.5, 1.5),
      opts: { names: i % 2 === 0, premise: i % 3 === 0, statement: i % 5 === 0, hint: i % 7 === 0 },
    };
    const core = C.start(spec);
    const ref = refStart(spec);
    if (!sameState(core, ref, 1e-10)) throw new Error(`start differs at ${i}`);

    const moves = C.legalMoves(core);
    const m = moves[Math.floor(next() * moves.length)];
    if (m.type === "point") m.point = { x: rnd(-20, 670), y: rnd(-20, 620) };
    const a = C.move(core, m), b = refMove(ref, m);
    if (!a || !b || !sameState(a, b, 1e-8)) throw new Error(`move ${JSON.stringify(m)} differs at ${i}`);
    moveMatches++;

    const g = C.compute(a), h = refCompute(b);
    for (const key of ["Ha", "Hb", "Hc", "H", "P", "Q"]) {
      if (!nearPt(g[key], h[key], 1e-7)) throw new Error(`${key} differs at ${i}: ${JSON.stringify(g[key])} vs ${JSON.stringify(h[key])}`);
    }
    for (const key of ["circleBN", "circleCM", "circle"]) {
      if (!nearPt(g[key].c, h[key].c, 1e-7) || !near(g[key].r, h[key].r, 1e-7)) throw new Error(`${key} differs at ${i}`);
    }
    if ((g.hits === null) !== (h.hits === null)) throw new Error(`circle hit differs at ${i}`);
    computeMatches++;
  }
  check(`${moveMatches} random moves match the applet's own handlers`, moveMatches === 4000);
  check(`${computeMatches} constructions match a second Compute transcription`, computeMatches === 4000);
  check("the circle-hit branch is exercised", C.compute(C.start()).hits !== null);
}

/* --------------------------------------- 4. the page's claims, by lattice */

{
  let acuteCases = 0, obtuseCases = 0, hits = 0, acuteHits = 0, obtuseHits = 0;
  let maxCol = 0, maxChord = 0, maxPower = 0;
  let pOnCircles = 0, qOnCircles = 0;
  for (const ax of [200, 250, 300, 350, 400, 450]) {
    for (const ay of [40, 80, 120, 160, 200, 260, 300, 320]) {
      for (let i = 1; i <= 9; i++) {
        for (let j = 1; j <= 9; j++) {
          const s = C.start({
            A: { x: ax, y: ay }, B: { x: 100, y: 480 }, C: { x: 550, y: 480 },
            tM: i / 10, tN: j / 10,
          });
          if (obtuse(s)) obtuseCases++; else acuteCases++;
          const r = C.residuals(s);
          if (!r.points || !r.points.every(C.finite)) continue;
          hits++;
          if (obtuse(s)) obtuseHits++; else acuteHits++;
          if (!C.finite(C.compute(s).H)) continue;
          maxCol = Math.max(maxCol, r.collinearity);
          maxChord = Math.max(maxChord, r.chordGap);
          maxPower = Math.max(maxPower, r.powerGap);
          const g = C.compute(s);
          if (Math.abs(dist(r.points[0], g.circleBN.c) - g.circleBN.r) < 1e-7 &&
              Math.abs(dist(r.points[0], g.circleCM.c) - g.circleCM.r) < 1e-7) pOnCircles++;
          if (Math.abs(dist(r.points[1], g.circleBN.c) - g.circleBN.r) < 1e-7 &&
              Math.abs(dist(r.points[1], g.circleCM.c) - g.circleCM.r) < 1e-7) qOnCircles++;
        }
      }
    }
  }
  check(`lattice covered ${acuteCases} acute and ${obtuseCases} obtuse pictures`, acuteCases + obtuseCases === 3888 && obtuseCases > 0);
  check(`all ${hits} lattice pictures have two real crossings`, hits === 3888);
  check(`all ${acuteHits} acute pictures have two crossings`, acuteHits === acuteCases);
  check(`all ${obtuseHits} obtuse pictures also intersect: the acute requirement is spurious`, obtuseHits === obtuseCases);
  check(`P,Q,H collinear across the lattice (largest error ${maxCol.toExponential(2)})`, maxCol < 1e-7);
  check(`BH·HH_b = CH·HH_c across the lattice (largest error ${maxChord.toExponential(2)})`, maxChord < 1e-7);
  check(`powers of H in both circles agree across the lattice (${maxPower.toExponential(2)})`, maxPower < 1e-7);
  check(`both exact crossings lie on both diameter circles (${pOnCircles}/${qOnCircles})`, pOnCircles === hits && qOnCircles === hits);
}

/* ------------------------ 5. random and degenerate cases, radical centre */

{
  const next = rng(99173);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  let tested = 0, obtuseHits = 0, maxCol = 0, maxPower = 0, maxThird = 0;
  for (let i = 0; i < 12000; i++) {
    const s = C.start({
      A: { x: rnd(30, 620), y: rnd(30, 570) },
      B: { x: rnd(30, 620), y: rnd(30, 570) },
      C: { x: rnd(30, 620), y: rnd(30, 570) },
      tM: rnd(0, 1), tN: rnd(0, 1),
    });
    const r = C.residuals(s);
    if (!r.points || !C.finite(C.compute(s).H)) continue;
    tested++;
    if (obtuse(s)) obtuseHits++;
    maxCol = Math.max(maxCol, r.collinearity);
    maxPower = Math.max(maxPower, r.powerGap);
    // A third cevian from A to a point R on BC gives a circle on which H
    // has the same power: H is the radical centre of the three circles.
    const t = rnd(0, 1);
    const R = along(s.B, s.C, t);
    const g = C.compute(s);
    const third = dot(sub(g.H, s.A), sub(g.H, R));
    maxThird = Math.max(maxThird, Math.abs(third - r.powerBN) / (r.scale * r.scale));
  }
  check(`random pictures with real crossings: ${tested}`, tested > 5000);
  check(`obtuse random pictures with real crossings: ${obtuseHits}`, obtuseHits > 500);
  check(`random collinearity error below 1e-8 (${maxCol.toExponential(2)})`, maxCol < 1e-8);
  check(`random power error below 1e-8 (${maxPower.toExponential(2)})`, maxPower < 1e-8);
  check(`H is the radical centre of three cevian circles (${maxThird.toExponential(2)})`, maxThird < 1e-8);
}

{
  // The applet's odd branch for nearly coincident centres: it returns two
  // copies of the first centre, so P and Q collapse there.
  const circle = { c: { x: 200, y: 200 }, r: 50 };
  const other = { c: { x: 200.5, y: 200.5 }, r: 50 };
  const coreHits = C.intersectCirclesX(circle, other);
  const refHits = refCircleHit(circle, other);
  check("coincident-centre quirk matches the bytecode", coreHits.length === 2 && nearPt(coreHits[0], refHits[0]) && nearPt(coreHits[1], refHits[1]));
  check("the two returned points are the same centre", nearPt(coreHits[0], coreHits[1]));

  const far = { c: { x: 450, y: 450 }, r: 10 };
  check("disjoint circles have no crossings", C.intersectCirclesX(circle, far) === null);

  const coincident = C.start({ B: { x: 151, y: 100 } });
  const g = C.compute(coincident);
  check("a collapsed corner gives non-finite H rather than a crash", !C.finite(g.H));
  const disjoint = C.start({
    A: { x: 416.05, y: 113.47 }, B: { x: 539.49, y: 426.23 }, C: { x: 496.48, y: 272.90 },
    tM: 0.32273, tN: 0.78962,
  });
  const noHits = C.compute(disjoint);
  check("non-finite P and Q are hidden by the page when circles miss", noHits.hits === null && !C.finite(noHits.P) && !C.finite(noHits.Q));

  const endpoint = C.start({ tM: 1, tN: 0 });
  check("M=A and N=C are legal rider positions", nearPt(endpoint.M, endpoint.A) && nearPt(endpoint.N, endpoint.C));
  const outside = C.start({ tM: 1.5, tN: -0.5 });
  check("riders may be dragged past the ends, as in the applet", outside.tM === 1.5 && outside.tN === -0.5);
  check("the hint circle is centred on BC's midpoint for the opening picture",
    nearPt(C.compute(C.start()).circle.c, { x: 324.5, y: 409 }, 1e-6));
}

done("phq-collinearity");
