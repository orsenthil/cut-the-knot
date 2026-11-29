#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-loomis-25g/pyth-loomis-25g-core.js.
 *
 *   node porting/check-pyth-loomis-25g.mjs
 *
 * What is checked:
 *  1. the applet's opening A, B, C and AngleA, its three point drags, its
 *     circumcircle drag, its whole-triangle drag, "hint" switch, Reset,
 *     refusal of bad moves and the A/B swap in UpgradePoints;
 *  2. every claim on the cut-the-knot page: the dissection works for all
 *     right triangles, so five pieces from the leg squares have the same
 *     total area as the square on the hypotenuse, the translated copies
 *     tile that square, and a² + b² = c².  This is swept over integer
 *     angles and lengths and thousands of seeded random triangles, with
 *     grid tests of the tilings; the page's "all" is corrected by the
 *     applet's empty CollectEqual case and its |cross| < 1 NaN threshold;
 *  3. a second transcription of PythLoomis25GCanvas.Compute/ComputeC/
 *     CollectAIsGreater/CollectBIsGreater/UpgradePoints, using parametric
 *     line intersections and complex-number rotations, compared with the
 *     core on every swept and random position and on random moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-loomis-25g/pyth-loomis-25g-core.js", "PythLoomis25GCore");
const W = 550, H = 500;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const samePoint = (p, q, tol = 1e-7) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (near(p.x, q.x, tol) && near(p.y, q.y, tol));
const samePoly = (p, q, tol = 1e-7) =>
  p.length === q.length && p.every((pt, i) => samePoint(pt, q[i], tol));
const samePolys = (p, q, tol = 1e-7) =>
  p.length === q.length && p.every((poly, i) => samePoly(poly, q[i], tol));
const sameLines = (p, q, tol = 1e-7) =>
  p.length === q.length && p.every((line, i) =>
    samePoint(line[0], q[i][0], tol) && samePoint(line[1], q[i][1], tol));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const clampPoint = (p) => ({
  x: Math.min(W - C.EDGE, Math.max(C.EDGE, p.x)),
  y: Math.min(H - C.EDGE, Math.max(C.EDGE, p.y)),
});
const signedArea = (pts) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) s += cross(pts[i], pts[(i + 1) % pts.length]);
  return s / 2;
};

/* -------------------------------------------- second transcription (applet) */

/** GeoSDoub.Rotate via complex multiplication by exp(i * angle * sense). */
function refRotate(p, q, angle, sense) {
  const phi = angle * sense;
  const co = Math.cos(phi), si = Math.sin(phi);
  const dx = q.x - p.x, dy = q.y - p.y;
  return { x: p.x + co * dx - si * dy, y: p.y + si * dx + co * dy };
}

/** GeoSDoub.Intersect via the parametric form of the two infinite lines. */
function refIntersect(p, q, r, s) {
  const v = sub(q, p), w = sub(s, r);
  const den = cross(v, w);
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const t = cross(sub(r, p), w) / den;
  return { x: p.x + v.x * t, y: p.y + v.y * t };
}

function refParallel(anchor, p, q) {
  return { x: anchor.x + (q.x - p.x) * 100, y: anchor.y + (q.y - p.y) * 100 };
}

function refTranslate(poly, dx, dy) {
  return poly.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

function refAngle(a, b, c) {
  const ab = dist(a, b), ac = dist(a, c), bc = dist(b, c);
  return Math.acos((ab * ab + ac * ac - bc * bc) / (2 * ab * ac));
}

function refComputeC(a, b, angle) {
  return refIntersect(a, refRotate(a, b, angle, -1),
    b, refRotate(b, a, Math.PI / 2 - angle, 1));
}

function refOrientation(a, b, c) {
  return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
}

function refCircumcircle(a, b, c) {
  const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return {
    center,
    radius: (dist(center, a) + dist(center, b) + dist(center, c)) / 3,
  };
}

function refOnCircle(point, a, b, c) {
  const circle = refCircumcircle(a, b, c);
  const dx = point.x - circle.center.x, dy = point.y - circle.center.y;
  const d = Math.hypot(dx, dy);
  if (!d) return { x: c.x, y: c.y };
  return {
    x: circle.center.x + dx / d * circle.radius,
    y: circle.center.y + dy / d * circle.radius,
  };
}

/** Compute + CollectAIsGreater / CollectBIsGreater / ShowHint, independently. */
function refPicture(s) {
  const { A: a, B: b, C: c } = s;
  const half = Math.PI / 2;
  const Cq = refRotate(b, c, half, 1), Aq = refRotate(c, b, half, -1);
  const Bq = refRotate(c, a, half, 1), Cp = refRotate(a, c, half, -1);
  const Ap = refRotate(b, a, half, -1), Bp = refRotate(a, b, half, 1);
  const bc = dist(b, c), ac = dist(a, c);
  const aIsGreater = bc > ac, legsAreEqual = Math.abs(bc - ac) < 0.5;
  const poly = [], transPoly = [], hints = [];
  if (aIsGreater) {
    const p2 = refIntersect(Aq, c, Cq, refParallel(Cq, a, b));
    const p4 = refIntersect(p2, refParallel(p2, b, Ap), b, c);
    poly.push([b, Cq, p2, p4]);
    transPoly.push(refTranslate(poly[0], b.x - Cq.x, b.y - Cq.y));
    poly.push([Cq, p2, Aq]);
    transPoly.push(refTranslate(poly[1], Ap.x - Cq.x, Ap.y - Cq.y));
    poly.push([p2, p4, c]);
    transPoly.push(refTranslate(poly[2], b.x - p2.x, b.y - p2.y));
    const p5 = refIntersect(c, Bq, a, Bp);
    poly.push([c, p5, a]);
    transPoly.push(refTranslate(poly[3], Bp.x - a.x, Bp.y - a.y));
    poly.push([p5, a, Cp, Bq]);
    transPoly.push(refTranslate(poly[4], Ap.x - a.x, Ap.y - a.y));
    if (s.hint) {
      const h6 = refIntersect(a, p5, Bq, Cp);
      const h7 = refIntersect(p2, p4, Cq, Aq);
      const h8 = refIntersect(Bq, Cp, Cq, Aq);
      hints.push([h7, p2], [h8, Aq], [h6, p5], [h8, Bq], [h8, c]);
    }
  } else if (!legsAreEqual) {
    const p2 = refIntersect(Bq, c, Cp, refParallel(Cp, a, b));
    const p4 = refIntersect(p2, refParallel(p2, a, Bp), a, c);
    poly.push([a, Cp, p2, p4]);
    transPoly.push(refTranslate(poly[0], a.x - Cp.x, a.y - Cp.y));
    poly.push([Cp, p2, Bq]);
    transPoly.push(refTranslate(poly[1], Bp.x - Cp.x, Bp.y - Cp.y));
    poly.push([p2, p4, c]);
    transPoly.push(refTranslate(poly[2], a.x - p2.x, a.y - p2.y));
    const p5 = refIntersect(c, Aq, b, Ap);
    poly.push([c, p5, b]);
    transPoly.push(refTranslate(poly[3], Ap.x - b.x, Ap.y - b.y));
    poly.push([p5, b, Cq, Aq]);
    transPoly.push(refTranslate(poly[4], Bp.x - b.x, Bp.y - b.y));
    if (s.hint) {
      const h6 = refIntersect(b, p5, Aq, Cq);
      const h7 = refIntersect(p2, p4, Cp, Bq);
      const h8 = refIntersect(Aq, Cq, Cp, Bq);
      hints.push([h7, p2], [h8, Bq], [h6, p5], [h8, Aq], [h8, c]);
    }
  }
  return {
    A: a, B: b, C: c, Ap, Aq, Bp, Bq, Cp, Cq,
    aIsGreater, legsAreEqual, poly, transPoly, hints,
    squares: {
      legA: [a, c, Bq, Cp],
      legB: [b, c, Aq, Cq],
      hyp: [a, b, Ap, Bp],
    },
  };
}

function refStart() {
  const a = { x: W / 3, y: H * 9 / 16 };
  const b = { x: W - W / 3 - 20, y: H * 9 / 16 };
  const angle = 0.5235987755982988;
  return { A: a, B: b, C: refComputeC(a, b, angle), angle, hint: false, moves: 0, explored: false };
}

/** UpgradePoints and the four move kinds, transcribed independently. */
function refMove(s, m) {
  let next = null;
  if (m.type === "point") {
    const p = clampPoint(m.point);
    next = { ...s };
    if (m.name === "A") {
      next.A = p;
      next.C = refComputeC(p, s.B, s.angle);
    } else if (m.name === "B") {
      next.B = p;
      next.C = refComputeC(s.A, p, s.angle);
    } else {
      next.C = refOnCircle(p, s.A, s.B, s.C);
      next.angle = refAngle(s.A, s.B, next.C);
    }
    if (refOrientation(next.A, next.B, next.C) === 1) {
      const old = next.A; next.A = next.B; next.B = old;
    }
  } else if (m.type === "shape") {
    next = { ...s };
    for (const name of C.HANDLES) next[name] = clampPoint({
      x: s[name].x + m.dx, y: s[name].y + m.dy,
    });
  } else if (m.type === "toggle") {
    next = { ...s, hint: !s.hint };
  } else if (m.type === "reset") {
    next = { ...refStart(), hint: s.hint };
  }
  return next && { ...next, moves: s.moves + 1, explored: true };
}

const sameState = (p, q) =>
  C.HANDLES.every((n) => samePoint(p[n], q[n])) &&
  near(p.angle, q.angle) && p.hint === q.hint;

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("opening A", s.A, { x: W / 3, y: H * 9 / 16 });
  equal("opening B", s.B, { x: W - W / 3 - 20, y: H * 9 / 16 });
  check("opening C from ComputeC", samePoint(s.C, refStart().C));
  check("opening angle is 30 degrees", near(s.angle, 0.5235987755982988));
  check("hint off and unexplored at the start", !s.hint && !s.explored && C.result(s) === null);
  check("opening right angle at C", Math.abs(dot(sub(s.A, s.C), sub(s.B, s.C))) < 1e-7);
  check("opening angle at A is the stored angle", near(C.computeAngle(s.A, s.B, s.C), s.angle));
  check("opening triangle is not the equal-legs exception", C.facts(s).pieces === 5);
}

/* ------------------------------------------------------ 2. legal and moves */

{
  const s = C.start();
  const a = C.move(s, { type: "point", name: "A", point: { x: 120, y: 200 } });
  check("dragging A keeps the angle at A", near(C.computeAngle(a.A, a.B, a.C), s.angle));
  check("dragging A keeps the right angle", Math.abs(dot(sub(a.A, a.C), sub(a.B, a.C))) < 1e-7);
  const b = C.move(s, { type: "point", name: "B", point: { x: 420, y: 340 } });
  check("dragging B keeps the angle at A", near(C.computeAngle(b.A, b.B, b.C), s.angle));
  check("dragging B keeps the right angle", Math.abs(dot(sub(b.A, b.C), sub(b.B, b.C))) < 1e-7);

  const c = C.move(s, { type: "point", name: "C", point: { x: 270, y: 450 } });
  const circle = C.circumcircle(s.A, s.B, s.C);
  check("dragging C stays on the circumcircle", near(dist(c.C, circle.center), circle.radius));
  check("dragging C updates the angle before the A/B swap",
    near(c.angle, C.computeAngle(s.A, s.B, c.C)));
  check("dragging C keeps the right angle", Math.abs(dot(sub(c.A, c.C), sub(c.B, c.C))) < 1e-7);

  const shape = C.move(s, { type: "shape", dx: 17, dy: -9 });
  check("shape drag translates all three vertices", C.HANDLES.every((n) =>
    near(shape[n].x - s[n].x, 17) && near(shape[n].y - s[n].y, -9)));
  check("shape drag keeps the angle", near(shape.angle, s.angle));

  const on = C.move(s, { type: "toggle", option: "hint" });
  check("hint checkbox turns on", on.hint && C.compute(on).hintLines.length === 5);
  check("hint checkbox turns off", !C.move(on, { type: "toggle", option: "hint" }).hint);
  const reset = C.move(on, { type: "reset" });
  check("Reset restores the opening picture but keeps hint",
    samePoint(reset.A, s.A) && samePoint(reset.B, s.B) && samePoint(reset.C, s.C) && reset.hint);

  check("a bad handle is refused", C.move(s, { type: "point", name: "D", point: s.A }) === null);
  check("a non-finite point is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null);
  check("an unknown option is refused", C.move(s, { type: "toggle", option: "names" }) === null);
  check("an unknown move is refused", C.move(s, { type: "boom" }) === null);
  check("a refused move leaves the position alone",
    s.A.x === W / 3 && s.moves === 0 && s.explored === false);
  check("any accepted move marks the demo done", C.result(a) === "done" && C.result(on) === "done");
  check("handles are clamped to the board", (() => {
    const q = C.move(s, { type: "point", name: "B", point: { x: -500, y: 9999 } });
    return q.B.x === C.EDGE && q.B.y === H - C.EDGE;
  })());

  // C below AB (A left of B) gives FindOrientation +1, so UpgradePoints swaps.
  const below = C.move(s, { type: "point", name: "C", point: { x: 270, y: 460 } });
  check("UpgradePoints swaps A and B after crossing the hypotenuse",
    near(below.A.x, s.B.x) && near(below.B.x, s.A.x));
}

/* --------------------------- 3. page claim: the dissection for right triangles */

function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (((a.y > p.y) !== (b.y > p.y)) &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Grid test: every interior test point is covered exactly once. */
function covers(quads, polys) {
  let tested = 0, wrong = 0;
  for (const quad of quads) {
    const xs = quad.map((p) => p.x), ys = quad.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
      const p = { x: x0 + (x1 - x0) * i / 16, y: y0 + (y1 - y0) * j / 16 };
      if (!quads.some((q) => inside(p, q))) continue;
      const count = polys.reduce((n, poly) => n + (inside(p, poly) ? 1 : 0), 0);
      tested++;
      if (count !== 1) wrong++;
    }
  }
  return { tested, wrong };
}

{
  const rand = rng(250925);
  let cases = 0, bad = 0, screen = 0, tileHyp = 0, tileLegs = 0;
  const sample = [];
  for (let deg = 6; deg <= 84; deg++) {
    for (const len of [60, 163.33, 320]) {
      const a = { x: 115, y: 250 }, b = { x: 115 + len, y: 250 };
      const c = C.computeC(a, b, deg * Math.PI / 180);
      if (!C.finite(c) || deg === 45) continue; // CollectEqual is a separate check
      sample.push({ A: a, B: b, C: c, angle: deg * Math.PI / 180, hint: true, moves: 0, explored: false });
    }
  }
  for (let i = 0; i < 3000; i++) {
    const a = { x: 40 + rand() * 430, y: 40 + rand() * 390 };
    const b = { x: 40 + rand() * 430, y: 40 + rand() * 390 };
    if (dist(a, b) < 40) continue;
    const angle = 0.1 + rand() * (Math.PI - 0.2);
    const c = C.computeC(a, b, angle);
    if (!C.finite(c) || Math.abs(dist(a, c) - dist(b, c)) < 0.5 ||
      dist(a, c) < 5 || dist(b, c) < 5 ||
      C.findOrientation(a, b, c) === 1) continue; // UpgradePoints would swap A and B
    sample.push({ A: a, B: b, C: c, angle, hint: i % 2 === 0, moves: 0, explored: false });
  }
  for (const s of sample) {
    const f = C.facts(s), g = C.compute(s), r = refPicture(s);
    const finite = g.finiteGeometry && r.poly.length === 5;
    const ok = finite &&
      Math.abs(f.rightAngle) <= 1e-7 * f.c * f.c &&
      Math.abs(f.pythResidual) <= 1e-7 * f.c * f.c &&
      Math.abs(f.polySum - f.hypSquare) <= 1e-7 * f.hypSquare &&
      Math.abs(f.transSum - f.hypSquare) <= 1e-7 * f.hypSquare &&
      Math.abs(f.legSquares - f.hypSquare) <= 1e-7 * f.hypSquare &&
      f.pieces === 5 && f.hintCount === (s.hint ? 5 : 0) &&
      g.poly.every((p, i) => Math.abs(Math.abs(signedArea(p)) -
        Math.abs(signedArea(g.transPoly[i]))) <= 1e-7 * f.hypSquare) &&
      g.colors.poly.every((v, i) => v === i % C.COLORS) &&
      g.colors.transPoly.every((v, i) => v === i % C.COLORS) &&
      samePolys(g.poly, r.poly) && samePolys(g.transPoly, r.transPoly) &&
      sameLines(g.hintLines, r.hints) &&
      [
        ["legA", g.squares.legA, r.squares.legA],
        ["legB", g.squares.legB, r.squares.legB],
        ["hyp", g.squares.hyp, r.squares.hyp],
      ].every(([, p, q]) => samePoly(p, q));
    cases++;
    if (!ok) bad++;
    if (screen < 60 && finite) {
      const hyp = covers([g.squares.hyp], g.transPoly);
      const legs = covers([g.squares.legA, g.squares.legB], g.poly);
      if (hyp.tested > 0 && hyp.wrong === 0) tileHyp++;
      if (legs.tested > 0 && legs.wrong === 0) tileLegs++;
      screen++;
    }
  }
  check(`all ${cases} right triangles satisfy the page's dissection claims`, bad === 0, `${bad} failed`);
  check("translated pieces tile the square on the hypotenuse", tileHyp === 60, `${tileHyp}/60`);
  check("original pieces tile the two leg squares", tileLegs === 60, `${tileLegs}/60`);
}

/* ------------------------------------------------- 4. the applet's quirks */

{
  // angle = 45 degrees makes the two legs equal, so Java's CollectEqual()
  // leaves both vectors empty even though the page says "all right triangles".
  const a = { x: 115, y: 250 }, b = { x: 300, y: 250 };
  const c = C.computeC(a, b, Math.PI / 4);
  const iso = { A: a, B: b, C: c, angle: Math.PI / 4, hint: true, moves: 0, explored: false };
  check("the legs are within the applet's 0.5 tolerance", Math.abs(dist(a, c) - dist(b, c)) < 0.5);
  equal("CollectEqual draws no pieces", C.compute(iso).poly, []);
  equal("CollectEqual draws no copies", C.compute(iso).transPoly, []);
  equal("CollectEqual draws no hint lines", C.compute(iso).hintLines, []);

  // GeoSDoub.Intersect returns NaN when a direction cross product is < 1:
  // at very thin angles the dissection survives, but a hint intersection
  // becomes NaN. The UI hides such a guide; the core keeps the quirk.
  const thin = {
    A: a, B: b, C: C.computeC(a, b, Math.PI / 180),
    angle: Math.PI / 180, hint: true, moves: 0, explored: false,
  };
  check("a one-degree triangle gives a NaN hint line, as in the applet",
    C.compute(thin).poly.length === 5 &&
    C.compute(thin).hintLines.some((line) => line.some((p) => !Number.isFinite(p.x))));
  const dead = C.start();
  check("a collapsed hypotenuse leaves C at NaN", !C.finite(C.computeC(dead.A, dead.A, dead.angle)));

  const moved = C.move(dead, { type: "point", name: "A", point: { x: 200, y: 150 } });
  const before = JSON.stringify(dead);
  C.compute(moved); C.facts(moved); C.move(moved, { type: "toggle", option: "hint" });
  check("core functions do not mutate the position they are given", JSON.stringify(dead) === before);
  check("legalMoves lists exactly the handles, hint and Reset", (() => {
    const list = C.legalMoves(dead);
    return list.length === 6 && list[0].name === "A" && list[2].name === "C" &&
      list[3].type === "shape" && list[4].option === "hint" && list[5].type === "reset";
  })());
}

/* --------------------------- 5. second transcription on moves and positions */

{
  const rand = rng(721091);
  let bad = 0, count = 0;
  const starts = [C.start(), C.start({ hint: true })];
  for (let deg = 6; deg <= 84; deg += 2) {
    const a = { x: 120, y: 260 }, b = { x: 120 + 260, y: 260 };
    starts.push({
      A: a, B: b, C: C.computeC(a, b, deg * Math.PI / 180),
      angle: deg * Math.PI / 180, hint: deg % 3 === 0, moves: 0, explored: false,
    });
  }
  for (let i = 0; i < 500; i++) {
    const a = { x: 50 + rand() * 420, y: 50 + rand() * 370 };
    const b = { x: 50 + rand() * 420, y: 50 + rand() * 370 };
    if (dist(a, b) < 40) continue;
    const angle = 0.1 + rand() * (Math.PI - 0.2);
    starts.push({
      A: a, B: b, C: C.computeC(a, b, angle), angle,
      hint: i % 2 === 0, moves: 0, explored: false,
    });
  }
  for (const s of starts) {
    const g = C.compute(s), r = refPicture(s);
    count++;
    if (!(samePolys(g.poly, r.poly) && samePolys(g.transPoly, r.transPoly) &&
      sameLines(g.hintLines, r.hints) && samePoly(g.squares.hyp, r.squares.hyp) &&
      samePoly(g.squares.legA, r.squares.legA) && samePoly(g.squares.legB, r.squares.legB) &&
      g.aIsGreater === r.aIsGreater && g.legsAreEqual === r.legsAreEqual)) bad++;
  }
  check(`second transcription agrees on all ${count} constructions`, bad === 0, `${bad} differed`);

  let moveBad = 0, moveCount = 0;
  for (const s of starts) {
    for (const m of [
      { type: "point", name: "A", point: { x: 170 + rand() * 200, y: 120 + rand() * 200 } },
      { type: "point", name: "B", point: { x: 170 + rand() * 200, y: 120 + rand() * 200 } },
      { type: "point", name: "C", point: { x: 120 + rand() * 280, y: 100 + rand() * 300 } },
      { type: "shape", dx: 12, dy: -7 },
      { type: "toggle", option: "hint" },
      { type: "reset" },
    ]) {
      const mine = C.move(s, m), theirs = refMove(s, m);
      moveCount++;
      if (!sameState(mine, theirs) || mine.moves !== theirs.moves ||
        mine.explored !== theirs.explored) moveBad++;
    }
  }
  check(`second transcription agrees on all ${moveCount} moves`, moveBad === 0, `${moveBad} differed`);
}

done("pyth-loomis-25g");
