#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-69-pww/pyth-69-pww-core.js.
 *
 *    node porting/check-pyth-69-pww.mjs
 *
 * The second transcription below follows the applet's bytecode literally:
 * GeoSDoub.Rotate/Intersect/NearestPoint/FindCircumcenter, ComputeC, Compute,
 * Step and SlidingTriangle.Move. It is compared with the core on a grid of
 * angles and thousands of deterministic random triangles, at every frame of
 * a slide in both directions. The page's claims are checked separately:
 * three triangles slide rigidly, their translations are the three side
 * vectors, the frame at either end is two leg squares or the hypotenuse
 * square plus the same three triangles, and Move alternates the direction.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-69-pww/pyth-69-pww-core.js", "Pyth69PWWCore");
const R = rng(692024);
const TAU = Math.PI * 2;

/* ------------------------- a second, literal bytecode transcription ------- */

const pt = (x, y) => ({ x, y });
const minus = (p, q) => pt(p.x - q.x, p.y - q.y);
const length = (p) => Math.sqrt(p.x * p.x + p.y * p.y);

function refRotate(p, q, theta, dir) {
  const co = Math.cos(theta), si = Math.sin(theta);
  return pt(p.x + co * (q.x - p.x) - dir * si * (q.y - p.y),
            p.y + dir * si * (q.x - p.x) + co * (q.y - p.y));
}
function refIntersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return pt(NaN, NaN); // GeoSDoub's |det| < 1 test
  return pt((B1 * C2 - B2 * C1) / det, (C1 * A2 - C2 * A1) / det);
}
function refNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return pt(p.x, p.y);
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}
function refDist(p, q) { return length(minus(p, q)); }
function refAngle(p, q, r) {
  const d = (refDist(p, q) ** 2 + refDist(p, r) ** 2 - refDist(q, r) ** 2) / 2;
  return Math.acos(d / (refDist(p, q) * refDist(p, r)));
}
function refCircumcircle(a, b, c) {
  const m1 = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
  const m2 = pt((b.x + c.x) / 2, (b.y + c.y) / 2);
  const o = refIntersect(m1, pt(m1.x + b.y - a.y, m1.y - b.x + a.x),
                         m2, pt(m2.x + c.y - b.y, m2.y - c.x + b.x));
  return { o, r: (refDist(o, a) + refDist(o, b) + refDist(o, c)) / 3 };
}
function refComputeC(a, b, angleAtA) {
  // ComputeC: Rotate(A,B,AngleA,-1), Rotate(B,A,pi/2-AngleA,1), Intersect.
  return refIntersect(a, refRotate(a, b, angleAtA, -1),
                      b, refRotate(b, a, Math.PI / 2 - angleAtA, 1));
}
function refCompute(a, b, c) {
  const half = Math.PI / 2;
  const Cq = refRotate(b, c, half, 1), Aq = refRotate(c, b, half, -1);
  const Bq = refRotate(c, a, half, 1), Cp = refRotate(a, c, half, -1);
  const Ap = refRotate(b, a, half, 1), Bp = refRotate(a, b, half, -1);
  return {
    Cq, Aq, Bq, Cp, Ap, Bp,
    M: refNearest(c, a, b), Mp: refNearest(c, Ap, Bp),
    Mq: refIntersect(Cp, Bq, Aq, Cq),
    Cr: pt(a.x + b.x - c.x, a.y + b.y - c.y),
  };
}
function refTriangles(a, b, c, g, moveIn) {
  if (moveIn) return [
    { V: [c, g.Aq, g.Mq], Target: [b, g.Cq, g.Ap] },
    { V: [c, g.Bq, g.Mq], Target: [a, g.Cp, g.Bp] },
    { V: [a, b, c], Target: [g.Bp, g.Ap, g.Mq] },
  ];
  return [
    { V: [b, g.Cq, g.Ap], Target: [c, g.Aq, g.Mq] },
    { V: [a, g.Cp, g.Bp], Target: [c, g.Bq, g.Mq] },
    { V: [g.Bp, g.Ap, g.Mq], Target: [a, b, c] },
  ];
}
function refSlide(tris, step, mstep) {
  const t = step / mstep;
  return tris.map((tri) => tri.V.map((p, i) => pt(
    p.x + t * (tri.Target[i].x - p.x),
    p.y + t * (tri.Target[i].y - p.y))));
}
function refArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    s += p.x * q.y - p.y * q.x;
  }
  return Math.abs(s) / 2;
}

/* -------------------------------- comparisons and test data -------------- */

const close = (p, q, tol = 1e-7) => {
  if (!Number.isFinite(p.x) || !Number.isFinite(q.x)) return Number.isNaN(p.x) && Number.isNaN(q.x);
  return Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
};
const closePoly = (a, b, tol = 1e-7) =>
  a.length === b.length && a.every((p, i) => close(p, b[i], tol));
const closeSets = (a, b, tol = 1e-7) =>
  a.length === b.length && a.every((t, i) =>
    closePoly(t.V, b[i].V, tol) && closePoly(t.Target, b[i].Target, tol));
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
function randomTriangle() {
  const A = pt(40 + R() * 370, 40 + R() * 300);
  const B = pt(40 + R() * 370, 40 + R() * 300);
  const angle = 0.04 + R() * (Math.PI / 2 - 0.08);
  return { A, B, angle };
}
function goodStates(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = randomTriangle();
    const s = C.start(o);
    if (!C.geometry(s).noDraw && C.dist(o.A, o.B) > 8) out.push(s);
  }
  return out;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  check("opening A, B and 30 degrees match the applet's init()",
    close(s.A, pt(C.WIDTH / 3.8, (C.HEIGHT * 7) / 8)) &&
    close(s.B, pt(C.WIDTH - C.WIDTH / 3.8, (C.HEIGHT * 7) / 8)) &&
    near(s.angle, Math.PI / 6));
  check("the opening C makes a right angle at C",
    near(C.facts(s).rightDot, 0, 1e-8) && !C.facts(s).noDraw);
  check("the opening picture is not yet explored, with no animation running",
    C.result(s) === null && !s.running && s.moveIn && s.mstep === -1);
  const full = C.start({ complete: true });
  check("the applet's Complete=1 parameter changes the opening corners",
    close(full.A, pt(C.WIDTH / 3, (C.HEIGHT * 3) / 4)) &&
    close(full.B, pt((C.WIDTH * 2) / 3, (C.HEIGHT * 3) / 4)));
}

/* -------------------------------- 2. ComputeC against the bytecode ------- */

{
  let worst = 0, bad = 0, total = 0, badRight = 0, worstPyth = 0;
  const angles = [];
  for (let i = 0; i <= 200; i++) angles.push(0.01 + (i / 200) * (Math.PI / 2 - 0.02));
  const pairs = [];
  for (const angle of angles) {
    pairs.push([pt(118.42105263157896, 330.75), pt(331.57894736842104, 330.75), angle]);
  }
  for (let i = 0; i < 3000; i++) pairs.push([pt(40 + R() * 370, 40 + R() * 300),
    pt(40 + R() * 370, 40 + R() * 300), 0.02 + R() * (Math.PI / 2 - 0.04)]);
  for (const [A, B, angle] of pairs) {
    const mine = C.computeC(A, B, angle), theirs = refComputeC(A, B, angle);
    if (!C.finite(mine) !== Number.isNaN(theirs.x)) bad++;
    else if (C.finite(mine)) {
      worst = Math.max(worst, Math.abs(mine.x - theirs.x), Math.abs(mine.y - theirs.y));
      const rdot = C.dot(C.sub(A, mine), C.sub(B, mine));
      const a2 = C.sqDist(B, mine), b2 = C.sqDist(A, mine), c2 = C.sqDist(A, B);
      if (Math.abs(rdot) > 1e-6 * Math.max(1, c2)) badRight++;
      worstPyth = Math.max(worstPyth, Math.abs(a2 + b2 - c2) / c2);
    }
    total++;
  }
  check(`ComputeC matches the bytecode on ${total} positions (201 angle sweep + random)`,
    bad === 0 && worst < 1e-8, `${bad} mismatches, worst ${worst}`);
  check(`the rebuilt C is a right angle and a²+b²=c² on the same ${total} positions`,
    badRight === 0 && worstPyth < 1e-11, `${badRight} bad angles, worst ${worstPyth}`);
}

/* --------------------------------- 3. every computed point, transcribed -- */

{
  const states = goodStates(4000);
  let worst = 0, bad = 0;
  for (const s of states) {
    const g = C.geometry(s);
    const r = refCompute(s.A, s.B, s.C);
    for (const name of ["Cq", "Aq", "Bq", "Cp", "Ap", "Bp", "M", "Mp", "Mq", "Cr"]) {
      if (!close(g[name], r[name], 1e-7)) bad++;
      else if (C.finite(g[name])) {
        worst = Math.max(worst, Math.abs(g[name].x - r[name].x), Math.abs(g[name].y - r[name].y));
      }
    }
  }
  check(`Compute's ten points match the bytecode on ${states.length} triangles`,
    bad === 0, `${bad} mismatches, worst ${worst}`);
}

/* ------------------------------- 4. the triangle sets, both directions --- */

{
  const states = goodStates(3000);
  let bad = 0;
  for (const s of states) {
    const g = refCompute(s.A, s.B, s.C);
    for (const moveIn of [true, false]) {
      if (!closeSets(C.triangleSet(s, moveIn), refTriangles(s.A, s.B, s.C, g, moveIn))) bad++;
    }
  }
  check("the three triangles and their targets match Compute()/Step() exactly",
    bad === 0, `${bad} mismatches`);
}

/* ------------------------------- 5. the whole slide, every frame -------- */

{
  const states = goodStates(120);
  let frames = 0, bad = 0;
  for (const s of states) {
    for (const moveIn of [true, false]) {
      const g = refCompute(s.A, s.B, s.C);
      const ref = refTriangles(s.A, s.B, s.C, g, moveIn);
      const mstep = Math.floor(C.dist(s.A, s.B) / 4);
      for (let k = 0; k <= mstep; k++) {
        const mine = C.slideAt({ mstep, triangles: ref.map((t) => ({ V: t.V, Target: t.Target })) }, k);
        if (!closeSets(mine.map((x, i) => ({ V: x, Target: ref[i].Target })),
                       ref.map((t) => ({ V: refSlide([t], k, mstep)[0], Target: t.Target })), 1e-7)) bad++;
        frames++;
      }
    }
  }
  check(`SlidingTriangle.Move matches the bytecode at all ${frames} frames`,
    bad === 0, `${bad} bad frames`);
}

/* ---------------------------- 6. a slide is a rigid translation ---------- */

{
  const states = goodStates(600);
  let bad = 0, checked = 0;
  for (const s of states) {
    const mstep = Math.floor(C.dist(s.A, s.B) / 4);
    for (const moveIn of [true, false]) {
      const tris = C.triangleSet(s, moveIn);
      const anim = { mstep, triangles: tris };
      for (const k of [0, 1, Math.floor(mstep / 2), mstep]) {
        const shown = C.slideAt(anim, k);
        shown.forEach((tri, i) => {
          const d0 = C.sub(tri[0], tris[i].V[0]);
          const d1 = C.sub(tri[1], tris[i].V[1]);
          const d2 = C.sub(tri[2], tris[i].V[2]);
          if (!close(d0, d1, 1e-7) || !close(d0, d2, 1e-7)) bad++;
          checked++;
        });
      }
    }
  }
  check(`all ${checked} frames move all three corners by the same vector`, bad === 0);
}

/* ------------------------- 7. translations have lengths a, b and c ------ */

{
  const states = goodStates(2000);
  let worst = 0;
  for (const s of states) {
    const f = C.facts(s);
    const tris = C.triangleSet(s, true);
    [0, 1, 2].forEach((i) => {
      const d = C.sub(tris[i].Target[0], tris[i].V[0]);
      worst = Math.max(worst, Math.abs(C.dist(pt(0, 0), d) - [f.a, f.b, f.c][i]));
    });
  }
  check("the three slide vectors are the three side lengths BC, AC and AB",
    worst < 1e-8, `worst ${worst}`);
}

/* ---------------------- 8. the triangles are congruent copies ----------- */

{
  const states = goodStates(2000);
  let bad = 0;
  for (const s of states) {
    const f = C.facts(s);
    const sorted = [f.a, f.b, f.c].sort((x, y) => x - y);
    for (const moveIn of [true, false]) {
      for (const tri of C.triangleSet(s, moveIn)) {
        const sides = [
          C.dist(tri.V[0], tri.V[1]), C.dist(tri.V[1], tri.V[2]), C.dist(tri.V[2], tri.V[0]),
        ].sort((x, y) => x - y);
        if (!sides.every((v, i) => near(v, sorted[i], 1e-7)) ||
            !near(C.polygonArea(tri.V), f.triangleArea, 1e-6) ||
            !near(C.polygonArea(tri.V), f.a * f.b / 2, 1e-6)) bad++;
      }
    }
  }
  check("each sliding triangle is a copy of ABC with side lengths a, b, c and area ab/2",
    bad === 0, `${bad} bad triangles`);
}

/* ------------------------ 9. the page's claim, as an area identity ------ */

{
  const states = goodStates(5000);
  let worstPyth = 0, worstFrame = 0;
  for (const s of states) {
    const f = C.facts(s);
    worstPyth = Math.max(worstPyth, Math.abs(f.squareLegs - f.squareHyp) / Math.max(1, f.c * f.c));
    const expected = f.squareHyp + 3 * f.triangleArea;
    worstFrame = Math.max(worstFrame, Math.abs(f.frameArea - expected) / expected,
      Math.abs(f.frameArea - (f.squareLegs + 3 * f.triangleArea)) / expected);
  }
  check(`Pythagoras holds in ${states.length} right triangles made by ComputeC`,
    worstPyth < 1e-12, `relative error ${worstPyth}`);
  check(`the drawn frame is (two leg squares + three copies) = (hyp square + three copies)`,
    worstFrame < 1e-10, `relative error ${worstFrame}`);
}

/* -------------------------- 10. "back and forth" returns to the start --- */

{
  const states = goodStates(500);
  let bad = 0;
  for (const s of states) {
    let p = C.move(s, { type: "move" });
    while (p.running) p = C.move(p, { type: "tick" });
    let q = C.move(p, { type: "move" });
    while (q.running) q = C.move(q, { type: "tick" });
    if (q.moveIn !== s.moveIn || !closeSets(C.triangleSet(q, q.moveIn), C.triangleSet(s, s.moveIn)) ||
        q.angle !== s.angle || !close(q.C, s.C)) bad++;
  }
  check("two presses of Move return all three triangles to their starting places",
    bad === 0, `${bad} bad round trips`);
}

/* ---------------------------- 11. frame count and tiny triangles -------- */

{
  let bad = 0;
  for (let i = 0; i < 1000; i++) {
    const o = randomTriangle();
    const s = C.start(o);
    const p = C.move(s, { type: "move" });
    if (p.mstep !== Math.floor(C.dist(s.A, s.B) / 4)) bad++;
  }
  check("MStep is the applet's truncation (int)(|AB|/4)", bad === 0);
  const tiny = C.start({ A: pt(100, 100), B: pt(102, 100), angle: Math.PI / 4 });
  const anim = C.move(tiny, { type: "move" });
  check("a triangle with |AB| < 4 keeps the applet's division-by-zero quirk",
    anim.mstep === 0 && !C.finite(C.slideAt(anim.anim, 1)[0][0]));
}

/* ---------------------- 12. the |det| < 1 parallel cut-off -------------- */

{
  const A = pt(242.97615191704068, 297.6318952554444);
  const B = pt(229.91859015674598, 282.9627095828377);
  const s = C.start({ A, B, angle: 1.5707010704652962 });
  const r = refCompute(A, B, s.C);
  check("a nearly collapsed picture makes Mq NaN in both transcriptions",
    Number.isNaN(C.geometry(s).Mq.x) === Number.isNaN(r.Mq.x) &&
    Number.isNaN(C.geometry(s).Mq.x) && C.geometry(s).noDraw);
  const collapsed = C.move(C.start({}), { type: "point", name: "B",
    point: pt(118.92105263157896, 330.95) });
  check("putting B on A makes C NaN, the applet's 'Please reload the applet' state",
    !C.finite(collapsed.C) && C.facts(collapsed).noDraw &&
    Number.isNaN(refComputeC(collapsed.A, collapsed.B, collapsed.angle).x));
}

/* -------------------------- 13. dragging C on its circle ---------------- */

{
  let bad = 0, right = 0, total = 0;
  for (const s of goodStates(300)) {
    for (const target of [pt(s.C.x + 17, s.C.y - 13), pt(s.C.x - 25, s.C.y + 9)]) {
      const next = C.move(s, { type: "point", name: "C", point: target });
      if (!next) { bad++; continue; }
      const circle = refCircumcircle(next.A, next.B, next.C);
      const f = C.facts(next);
      if (!near(refDist(circle.o, next.C), circle.r, 1e-6)) bad++;
      if (!near(f.rightDot, 0, Math.max(1e-6, f.c))) bad++;
      // UpgradePoints stores the angle at the old A and only then swaps
      // A and B when the orientation flipped, so compare before the swap.
      if (!near(next.angle, refAngle(s.A, s.B, next.C), 1e-9)) bad++;
      if (C.orientation(next.A, next.B, next.C) !== -1) bad++;
      total++;
      if (Math.abs(f.rightDot) < 1e-6) right++;
    }
  }
  check(`dragging C keeps the right angle and circle on ${total} positions`,
    bad === 0 && right === total, `${bad} bad drags`);
}

/* ----------------------- 14. dragging A/B keeps the angle --------------- */

{
  let bad = 0;
  for (const s of goodStates(400)) {
    for (const name of ["A", "B"]) {
      const target = name === "A"
        ? pt(s.A.x + 9, s.A.y + 5) : pt(s.B.x - 11, s.B.y - 7);
      const next = C.move(s, { type: "point", name, point: target });
      const rebuilt = refComputeC(next.A, next.B, s.angle);
      if (!near(next.angle, s.angle, 1e-12) || !close(next.C, rebuilt, 1e-7) ||
          !near(C.facts(next).rightDot, 0, 1e-6) ||
          C.orientation(next.A, next.B, next.C) !== -1) bad++;
    }
  }
  check("dragging A or B reconstructs C from the remembered angle at A", bad === 0);
}

/* ----------------------------- 15. orientation swap --------------------- */

{
  const s = C.start({});
  // Drag C around the circumcircle to the far side of AB: A-B-C now turns
  // the other way, so UpgradePoints swaps A and B and keeps that angle.
  const target = pt(225, 420);
  const flipped = C.move(s, { type: "point", name: "C", point: target });
  check("a flipped orientation swaps A and B, as UpgradePoints does",
    !!flipped && C.orientation(flipped.A, flipped.B, flipped.C) === -1 &&
    close(flipped.A, s.B) && close(flipped.B, s.A) &&
    !close(flipped.C, s.C) && near(flipped.angle, refAngle(s.A, s.B, flipped.C), 1e-9));
}

/* --------------------------- 16. refused moves -------------------------- */

{
  const s = C.start({});
  const before = JSON.stringify(s);
  const refused = [
    { type: "point", name: "C", point: pt(NaN, 3) },
    { type: "point", name: "D", point: pt(3, 3) },
    { type: "tick" },
    { type: "toggle", option: "nope" },
  ];
  check("impossible moves are refused and leave the position untouched",
    refused.every((m) => C.move(s, m) === null) && JSON.stringify(s) === before);
  const moving = C.move(s, { type: "move" });
  check("Move is refused while a slide is running", C.move(moving, { type: "move" }) === null);
  check("Stop clears the animation without changing the current direction",
    C.move(moving, { type: "stop" }).moveIn === moving.moveIn &&
    !C.move(moving, { type: "stop" }).running);
}

/* ------------------------- 17. options, reset and result ---------------- */

{
  const s = C.start({});
  const names = C.move(s, { type: "toggle", option: "showNames" });
  check("Show names toggles both ways", names.showNames && !C.move(names, { type: "toggle", option: "showNames" }).showNames);
  const moved = C.move(C.move(s, { type: "point", name: "A", point: pt(210, 260) }),
    { type: "toggle", option: "complete" });
  check("changing Complete restarts the opening triangle of that parameter value",
    moved.complete && close(moved.A, pt(C.WIDTH / 3, (C.HEIGHT * 3) / 4)) && near(moved.angle, Math.PI / 6));
  const reset = C.move(names, { type: "reset" });
  check("Reset restores the opening picture and keeps the switches",
    reset.showNames && close(reset.A, s.A) && close(reset.C, s.C) && reset.moves > 0);
  check("a picture is 'done' after any move and is never win or lose",
    [names, moved, reset].every((x) => C.result(x) === "done") && C.result(s) === null);
}

/* ------------------------------ 18. immutability ------------------------ */

{
  const s = C.start({});
  const snapshot = JSON.stringify(s);
  let p = C.move(s, { type: "move" });
  while (p.running) p = C.move(p, { type: "tick" });
  C.move(p, { type: "point", name: "A", point: pt(200, 200) });
  C.triangleSet(s, true);
  C.geometry(s);
  check("moves never mutate the position they are given", JSON.stringify(s) === snapshot);
}

/* -------------------------- 19. legal moves cover the controls ---------- */

{
  const s = C.start({});
  const types = C.legalMoves(s).map((m) => m.type);
  check("every control has a plain-data move",
    ["point", "move", "tick", "stop", "toggle", "reset"].every((t) => types.includes(t)) &&
    C.legalMoves(s).length === 9);
  check("the animation runs for at least one frame and ends at the target",
    (() => {
      let p = C.move(s, { type: "move" });
      let frames = 0;
      while (p.running && frames < 1000) { p = C.move(p, { type: "tick" }); frames++; }
      return frames === p.mstep + 1 && !p.running &&
        close(C.slideAt(C.move(s, { type: "move" }).anim, p.mstep)[0][0],
              C.triangleSet(p, p.moveIn)[0].V[0], 1e-7);
    })());
}

/* ----------------------------------- 20. range of options --------------- */

{
  let bad = 0;
  for (let i = 0; i < 500; i++) {
    const o = { A: pt(30 + R() * 390, 30 + R() * 320),
      B: pt(30 + R() * 390, 30 + R() * 320), angle: TAU / 8 + R() * (Math.PI / 2 - TAU / 8) };
    const s = C.start(o);
    if (!close(s.A, C.clampPoint(o.A)) || !close(s.B, C.clampPoint(o.B))) bad++;
    if (C.legalMoves(s).some((m) => m.type === "point" && C.move(s, m) === null)) bad++;
  }
  check("positions are clamped into the 450x378 canvas and handle moves accepted", bad === 0);
}

done("pyth-69-pww");
