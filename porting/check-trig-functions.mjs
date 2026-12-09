#!/usr/bin/env node
"use strict";

/*
 * Logic test for trig-functions/trig-functions-core.js.
 *
 *   node porting/check-trig-functions.mjs
 *
 * Checks the applet's own starting values and angle loop, all 360 angles of
 * its diagram at five canvas sizes, and every formula the cut-the-knot page
 * states. The diagram points are built a second time with a literal port of
 * GeoSDoub.Intersect (a line-line cross product, the applet's own method)
 * instead of the core's sin/cos formulas, and the two are compared everywhere.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("trig-functions/trig-functions-core.js", "TrigFunctionsCore");

/* ------------------------------------------------------------ 1. the applet */

{
  const s = C.start({});
  equal("initial angle", s.angle, 20);
  equal("initial step", s.step, 2);
  equal("initial delay", s.tickMs, 50);
  equal("initial direction", s.plus, true);
  equal("initial animation", s.running, false);
  check("no function is on at the start", C.FUNCTIONS.every((n) => s.show[n] === false));
  check("start is not yet explored", C.result(s) === null);
  check("start asks the player to tick a function", /tick a function/.test(C.label(s)));
  check("start options are honoured", C.start({ angle: 45, plus: false, show: { sin: true } }).angle === 45 &&
    C.start({ angle: 45, plus: false, show: { sin: true } }).plus === false &&
    C.start({ angle: 45, show: { sin: true } }).show.sin === true);
}

/* ------------------------------------------- 2. the angle loop, exhaustively */

{
  let forward = true;
  let backward = true;
  let wrap = true;
  for (let a = 0; a < 360; a++) {
    const s = C.start({ angle: a });
    forward = forward && C.turn(s).angle === (a + 2) % 360;
    backward = backward && C.turn(s, false).angle === (a + 358) % 360;
    wrap = wrap && C.setAngle(s, C.turn(s, false).angle + 2).angle === a;
  }
  check("Start runs the angle forward by two degrees", forward);
  check("Minus runs the angle backward by two degrees", backward);
  check("one step each way returns to every angle", wrap);
  check("359 forward wraps to 1", C.turn(C.start({ angle: 359 })).angle === 1);
  check("1 backward wraps to 359", C.turn(C.start({ angle: 1 }), false).angle === 359);
  check("180 steps return to the start", C.advance(C.start({}), 180).angle === 20);
  check("angles are normalised like the Java remainder",
    [-721, -360, -1, 0, 359, 360, 361, 719.6].map((x) => C.normaliseAngle(x)).join(",") === "359,0,359,0,359,0,1,0");
  check("setAngle returns a position and leaves the old one alone", (() => {
    const base = C.start({});
    return C.setAngle(base, 90).angle === 90 && base.angle === 20;
  })());
  check("direction and toggles do not change the given state", (() => {
    const s = C.start({});
    const t = C.toggle(s, "sin");
    const d = C.setDirection(s, false);
    return s.show.sin === false && d.plus === false && s.plus === true && t.angle === s.angle;
  })());
  check("an unknown function is not a toggle", C.toggle(C.start({}), "bogus") === C.start({}) ||
    JSON.stringify(C.toggle(C.start({}), "bogus")) === JSON.stringify(C.start({})));
  check("exploration is done once any function is shown", C.result(C.toggle(C.start({}), "versin")) === "done");
  check("every checkbox can be turned off again", (() => {
    let s = C.start({});
    for (const name of C.FUNCTIONS) s = C.toggle(s, name);
    const allOn = C.FUNCTIONS.every((n) => s.show[n]) && C.result(s) === "done";
    for (const name of C.FUNCTIONS) s = C.toggle(s, name);
    return allOn && C.FUNCTIONS.every((n) => !s.show[n]) && C.result(s) === null;
  })());
}

/* ------------------------------------- 3. the values at right-angle markers */

{
  const v = (a) => C.values(a);
  check("sin and cos at 0", v(0).sin === 0 && v(0).cos === 1);
  check("tan, sec and csc at 0", v(0).tan === 0 && v(0).sec === 1 && Number.isNaN(v(0).csc) && Number.isNaN(v(0).cot));
  check("sin and cos at 90", v(90).sin === 1 && v(90).cos === 0);
  check("tan and sec are undefined at 90", Number.isNaN(v(90).tan) && Number.isNaN(v(90).sec));
  check("cot and csc at 90", v(90).cot === 0 && v(90).csc === 1);
  check("sin and cos at 180", v(180).sin === 0 && v(180).cos === -1 && v(180).versin === 2);
  check("sin at 270", v(270).sin === -1 && v(270).csc === -1 && v(270).cot === 0 && Number.isNaN(v(270).tan));
}

/* ----------------------------------------- 4. the page's triangle formulas */

{
  const close = (a, b) => Math.abs(a - b) < 1e-12;
  let ratio = true;
  let six = true;
  let versin = true;
  for (let alpha = 1; alpha <= 89; alpha++) {
    const a = C.values(alpha).sin;
    const b = C.values(alpha).cos;
    const c = 1;
    const beta = 90 - alpha;
    ratio = ratio && close(a / c, C.values(alpha).sin) && close(b / c, C.values(alpha).cos) &&
      close(a / c, C.values(beta).cos) && close(b / c, C.values(beta).sin);
    six = six && close(C.values(alpha).tan, a / b) && close(C.values(alpha).cot, b / a) &&
      close(C.values(alpha).sec, c / b) && close(C.values(alpha).csc, c / a);
    versin = versin && close(C.values(alpha).versin, (c - b) / c);
  }
  check("a/c = sin(alpha) = cos(beta) and b/c = sin(beta) = cos(alpha), all acute angles", ratio);
  check("tan=a/b, cot=b/a, sec=c/b, csc=c/a, all acute angles", six);
  check("versin=(c-b)/c, all acute angles", versin);
}

/* ------------------------------- 5. the page's extension rules, exhaustively */

{
  const close = (a, b) => Math.abs(a - b) < 1e-11 * Math.max(1, Math.abs(a), Math.abs(b));
  let period = true;
  let shift = true;
  let piPeriod = true;
  let oddEven = true;
  let versinEven = true;
  let reciprocal = true;
  for (let a = -720; a <= 720; a++) {
    const t = C.values(a);
    const p = C.values(a + 360);
    period = period && close(p.sin, t.sin) && close(p.cos, t.cos);
    const h = C.values(a + 90);
    const f = C.values(a + 180);
    shift = shift && close(h.sin, t.cos) && close(h.cos, -t.sin) &&
      close(f.sin, -t.sin) && close(f.cos, -t.cos);
    oddEven = oddEven && close(C.values(-a).sin, -t.sin) && close(C.values(-a).cos, t.cos);
    versinEven = versinEven && close(C.values(-a).versin, t.versin);
    if (Math.abs(Math.cos((a * Math.PI) / 180)) > 1e-6 && Math.abs(Math.sin((a * Math.PI) / 180)) > 1e-6) {
      const q = C.values(a + 180);
      piPeriod = piPeriod && close(q.tan, t.tan) && close(q.cot, t.cot);
      oddEven = oddEven && close(C.values(-a).tan, -t.tan) && close(C.values(-a).cot, -t.cot);
    }
    if (!Number.isNaN(t.cos) && Math.abs(t.cos) > 1e-9) reciprocal = reciprocal && close(t.sec, 1 / t.cos);
    if (!Number.isNaN(t.sin) && Math.abs(t.sin) > 1e-9) reciprocal = reciprocal && close(t.csc, 1 / t.sin);
  }
  check("sin and cos have period 2*pi", period);
  check("the four quarter-turn rules hold", shift);
  check("tan and cot have period pi", piPeriod);
  check("sin, tan and cot are odd and cos is even", oddEven);
  check("versin is even, so versin(-alpha)=1-cos(alpha)", versinEven);
  check("sec and csc are the reciprocals of cos and sin", reciprocal);
}

/* ------------------------------------------------ 6. the calculus claim */

{
  const h = 1e-5; // radians
  let derivatives = true;
  for (let a = -350; a <= 350; a += 5) {
    const d = Math.abs(((a % 180) + 180) % 180 - 90);
    if (d < 1) continue; // cos is zero there
    const at = (degrees) => (degrees * Math.PI) / 180;
    const f = (degrees) => Math.sin(at(degrees));
    const g = (degrees) => Math.cos(at(degrees));
    const step = (h * 180) / Math.PI;
    const ds = (f(a + step) - f(a - step)) / (2 * h);
    const dc = (g(a + step) - g(a - step)) / (2 * h);
    derivatives = derivatives && Math.abs(ds - C.values(a).cos) < 1e-6 &&
      Math.abs(dc + C.values(a).sin) < 1e-6;
  }
  check("sin' = cos and cos' = -sin, by central differences", derivatives);
}

/* -------------------------- 7. the applet's own method, transcribed twice */

/* GeoSDoub.Intersect(p1,p2,p3,p4), from the bytecode: a cross-product of the
   two lines, with |denominator| < 1 reported as NaN. DoubCircle is a DoubPoint
   holding the centre, which is why the circle can be passed as an endpoint. */
function javaIntersect(p1, p2, p3, p4) {
  const a = p1.y - p2.y;
  const b = p2.x - p1.x;
  const c = p1.x * p2.y - p1.y * p2.x;
  const d = p3.y - p4.y;
  const e = p4.x - p3.x;
  const f = p3.x * p4.y - p3.y * p4.x;
  const den = a * e - d * b;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b * f - e * c) / den, y: (c * d - f * a) / den };
}

/* The Java Compute() method, step by step, without using sin/cos ratios. */
function javaCompute(degrees, width, height) {
  const r = Math.min(Math.trunc(height / 5), Math.trunc(width / 5));
  const cx = Math.trunc(width / 2);
  const cy = Math.trunc(height / 2);
  const circle = { x: cx, y: cy, r };
  const t = (degrees * Math.PI) / 180;
  const P = { x: cx + r * Math.cos(t), y: cy - r * Math.sin(t) };
  const X = { x: P.x, y: cy };
  const Y = { x: cx, y: P.y };
  const A = { x: cx - r, y: cy };
  const B = { x: cx + r, y: cy };
  const T = javaIntersect(circle, P, B, { x: B.x, y: B.y + 200 });
  const tangent = { x: P.x + P.y - cy, y: P.y - (P.x - cx) };
  const S = javaIntersect(P, tangent, circle, B);
  const V = javaIntersect(P, tangent, circle, { x: cx, y: cy - r });
  const S1 = { x: cx, y: cy + 2 };
  const S2 = { x: S.x, y: S.y + 2 };
  const aim = { x: cx + P.y - cy, y: cy + cx - P.x };
  const C = javaIntersect(circle, aim, A, { x: A.x, y: A.y + 200 });
  return { cx, cy, r, P, X, Y, A, B, T, S, V, C, S1, S2, tangent, aim };
}

{
  const sizes = [[400, 300], [375, 812], [1200, 900], [101, 77], [500, 200]];
  const close = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const big = (p) => Math.abs(p.x) > 1e7 || Math.abs(p.y) > 1e7;
  const same = (a, b) => {
    if (!finite(a)) return !finite(b) || big(b);
    if (!finite(b)) return big(a);
    return close(a.x, b.x) && close(a.y, b.y);
  };
  let checked = 0;
  let allSame = true;
  let tanSame = true;
  let secSame = true;
  let cscSame = true;
  let cotSame = true;
  for (const [w, h] of sizes) {
    for (let a = 0; a < 360; a++) {
      const core = C.geometry(C.start({ angle: a }), w, h);
      const java = javaCompute(a, w, h);
      checked++;
      allSame = allSame && core.cx === java.cx && core.cy === java.cy && core.r === java.r &&
        same(core.P, java.P) && same(core.X, java.X) && same(core.Y, java.Y) &&
        same(core.A, java.A) && same(core.B, java.B) && same(core.S1, java.S1) &&
        close(core.tangent.x, java.tangent.x) && close(core.tangent.y, java.tangent.y) &&
        close(core.cotAim.x, java.aim.x) && close(core.cotAim.y, java.aim.y);
      tanSame = tanSame && same(core.T, java.T);
      secSame = secSame && same(core.S, java.S) && same(core.S2, java.S2);
      cscSame = cscSame && same(core.V, java.V);
      cotSame = cotSame && same(core.C, java.C);
    }
  }
  check(`core matches Compute() for the axes, circle and radius at all ${checked} cases`, allSame);
  check("core matches the tangent point T at every angle and size", tanSame);
  check("core matches the secant points S and S2 at every angle and size", secSame);
  check("core matches the cosecant point V at every angle and size", cscSame);
  check("core matches the cotangent point C at every angle and size", cotSame);
}

/* --------------------------- 8. the segments are the functions times r */

{
  const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sizes = [[400, 300], [375, 812], [1200, 900]];
  let sinSeg = true;
  let cosSeg = true;
  let tanSeg = true;
  let cotSeg = true;
  let secSeg = true;
  let cscSeg = true;
  let versinSeg = true;
  for (const [w, h] of sizes) {
    for (let a = 0; a < 360; a++) {
      if (a % 90 === 0) continue; // one of the six is undefined there
      const g = C.geometry(C.start({ angle: a }), w, h);
      const v = C.values(a);
      const near = (x, y) => Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(y));
      sinSeg = sinSeg && near(len(g.P, g.X), Math.abs(g.r * v.sin));
      cosSeg = cosSeg && near(len(g.P, g.Y), Math.abs(g.r * v.cos));
      tanSeg = tanSeg && near(len(g.B, g.T), Math.abs(g.r * v.tan));
      cotSeg = cotSeg && near(len(g.A, g.C), Math.abs(g.r * v.cot));
      secSeg = secSeg && near(len({ x: g.cx, y: g.cy }, g.S), Math.abs(g.r * v.sec));
      cscSeg = cscSeg && near(len({ x: g.cx, y: g.cy }, g.V), Math.abs(g.r * v.csc));
      versinSeg = versinSeg && near(len(g.B, g.X), g.r * v.versin);
    }
  }
  check("PX is r times sin", sinSeg);
  check("PY is r times cos", cosSeg);
  check("BT is r times tan", tanSeg);
  check("AC is r times cot", cotSeg);
  check("OS is r times sec", secSeg);
  check("OV is r times csc", cscSeg);
  check("BX is r times versin", versinSeg);
}

/* ---------------------------------------- 9. the draggable radius handle */

{
  const center = { x: 200, y: 150 };
  let snap = true;
  let angles = true;
  for (let a = 0; a < 360; a++) {
    const t = (a * Math.PI) / 180;
    const p = { x: center.x + 123 * Math.cos(t), y: center.y - 123 * Math.sin(t) };
    const q = C.onCircle(center, 60, p);
    const qa = C.angleOf(center, q);
    snap = snap && Math.abs(Math.hypot(q.x - center.x, q.y - center.y) - 60) < 1e-9;
    angles = angles && Math.min(Math.abs(qa - a), 360 - Math.abs(qa - a)) <= 1;
  }
  check("dragged points snap onto the circle", snap);
  check("the handle's angle is recovered from its point", angles);
  check("the centre has a defined snap point", JSON.stringify(C.onCircle(center, 60, center)) ===
    JSON.stringify({ x: 260, y: 150 }));
}

done("trig-functions");
