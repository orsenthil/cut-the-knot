#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-trip/pyth-trip-core.js.
 *
 *   node porting/check-pyth-trip.mjs
 *
 * What is checked, and how far:
 *
 *  1. The rules: the opening picture (the page's snapToGrid=yes, the applet's
 *     slope (3,2)), each kind of move, the ones that must be refused, the
 *     clamps on the dot, the centre and the scale, and the degenerate case.
 *  2. The mathematics exhaustively: for every whole slope pair in -30..30,
 *     X^2 + Y^2 = Z^2, Q = (X/Z, Y/Z) is on the unit circle and on the line
 *     through (-1,0), Z - X = 2b^2 and Z + X = 2a^2, the parity of X, Y, Z, and
 *     exactly when the triple is primitive (gcd(a,b) = 1 and a, b of opposite
 *     parity). Every primitive triple with hypotenuse up to 500 is generated,
 *     exactly four times; every reduced slope gives a different rational
 *     point, and every rational point with small denominators is reached.
 *  3. A second, independent transcription of PythTripCanvas.DrawTriangle and
 *     PythTripSlate.Draw, straight from the bytecode (Java's truncation and
 *     string building), compared with the core over the whole parameter space.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("pyth-trip/pyth-trip-core.js", "PythTripCore");

const P0 = { x: 150, y: 210 };
const L0 = 72;

/** A position built directly: the core's queries are pure functions of it. */
function plain(over) {
  return { ...C.start(), ...over };
}

/* ------------------------------------------------------------------ 0. the
   applet's own method, a second time, as literally as the bytecode allows. */

const jround = (v) => Math.floor(v + 0.5);
const jint = (v) => Math.trunc(v); // d2i / d2l: truncation toward zero

/** PythTripCanvas.DrawTriangle, lines 42-200: the slope numbers and the triple. */
function appletTriangle(snap, slope, dot, point10) {
  let L6, L8;
  if (snap) {
    L6 = slope.x + 1;
    L8 = slope.y;
  } else {
    L6 = dot.x - point10.x;
    L8 = point10.y - dot.y;
  }
  const X = jint(L6 * L6 - L8 * L8);
  const Y = jint(2.0 * L6 * L8);
  const Z = jint(L6 * L6 + L8 * L8);
  return { L6, L8, X, Y, Z };
}

/** PythTripSlate.StringEnclose. */
function appletEnclose(n) {
  return n >= 0 ? String(n) : "(" + n + ")";
}

/** PythTripSlate.Draw, the first block: the line equation. */
function appletLineText(dx, dy) {
  let b = "";
  let l7 = dx;
  let l9 = dy;
  if (l7 < 0 && l9 > 0) {
    l9 = -l9;
    l7 = -l7;
  }
  if (l7 === -1) b += "-";
  else if (l7 !== 1) b += appletEnclose(l7);
  if (l9 > 0) {
    b += "y -";
    if (l9 !== 1) b += l9;
  } else {
    b += "y +";
    if (l9 !== -1) b += -l9;
  }
  return b + "(x + 1) = 0";
}

/** PythTripSlate.Draw, the third block: (X)2 +Y 2 =Z 2 with superscripts. */
function appletTripleText(X, Y, Z) {
  return appletEnclose(X) + "\u00b2 +" + appletEnclose(Y) + "\u00b2 =" + Z + "\u00b2";
}

/* -------------------------------------------------------------- the helpers */

const igcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
const gcd3 = (a, b, c) => igcd(igcd(a, b), c);

function near(label, actual, expected, eps = 1e-9) {
  check(label, Math.abs(actual - expected) <= eps, `expected ${expected}, got ${actual}`);
}

function nearPoint(label, actual, expected, eps = 1e-9) {
  check(label, Math.hypot(actual.x - expected.x, actual.y - expected.y) <= eps, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  check("a new picture is not over", C.result(s) === null);
  check("snapping is on, as the page's snapToGrid=yes had it", s.snap === true);
  equal("the centre opens where the port puts it", s.origin, P0);
  equal("the scale opens at 72 units", s.scale, L0);
  equal("the dot opens at the applet's slope (3,2)", C.toModel(s, s.dot), { x: 3, y: 2 });
  const sol = C.solution(s);
  equal("the opening triple is (12,16,20)", [sol.X, sol.Y, sol.Z], [12, 16, 20]);
  equal("the opening point is (3/5,4/5)", [sol.q.x, sol.q.y], [0.6, 0.8]);

  const d = C.move(s, { type: "dot", x: 1, y: 1 });
  equal("dragging the dot to (1,1) gives the 3-4-5 triple", [C.solution(d).X, C.solution(d).Y, C.solution(d).Z], [3, 4, 5]);
  check("a move marks the demo done", C.result(d) === "done" && d.moves === 1 && d.explored === true);
  check("the old position is untouched", s.dot.x !== d.dot.x && s.moves === 0);
  const corner = C.move(s, { type: "dot", x: 999, y: 999 });
  const corner2 = C.move(s, { type: "dot", x: -999, y: -999 });
  check("the dot is clamped inside the board",
    corner.dot.x <= C.BOARD.w - C.MARGIN && corner.dot.y >= C.MARGIN &&
    corner2.dot.x >= C.MARGIN && corner2.dot.y <= C.BOARD.h - C.MARGIN);

  const o = C.move(s, { type: "origin", x: 120, y: 180 });
  equal("dragging the centre moves it", o.origin, { x: 120, y: 180 });
  nearPoint("and the dot keeps its slope", C.toModel(o, o.dot), C.toModel(s, s.dot));
  const pushed = C.move(s, { type: "origin", x: 450, y: 300 });
  check("a dot pushed off the board is pulled back", pushed.dot.x <= C.BOARD.w - C.MARGIN && pushed.dot.y <= C.BOARD.h - C.MARGIN && pushed.dot.x >= C.MARGIN && pushed.dot.y >= C.MARGIN);
  const oc = C.move(s, { type: "origin", x: -50, y: 9999 });
  check("the centre is clamped to the board", oc.origin.x >= C.MARGIN && oc.origin.y <= C.BOARD.h - C.MARGIN);

  const u = C.move(s, { type: "unit", x: 300 });
  equal("dragging (1,0) sets the scale to its distance from the centre", u.scale, 150);
  equal("and works on the left too", C.move(s, { type: "unit", x: 100 }).scale, 50);
  equal("the scale stops at the page's MinGridScale", C.move(s, { type: "unit", x: 152 }).scale, C.MIN_SCALE);
  const big = C.move(s, { type: "unit", x: 460 });
  check("and the unit point stays on the board", C.unitPoint(big).x <= C.BOARD.w - C.MARGIN);

  const free = C.move(C.move(s, { type: "snap", value: false }), { type: "dot", x: 2.3, y: 0.7 });
  nearPoint("with snapping off the dot keeps its exact place", C.toModel(free, free.dot), { x: 2.3, y: 0.7 });
  const back = C.move(free, { type: "snap", value: true });
  equal("ticking it again snaps the dot to the grid", C.toModel(back, back.dot), { x: 2, y: 1 });
  const halfDot = C.move(s, { type: "dot", x: -0.5, y: 0.5 });
  equal("snapping rounds halves up, as Java's Math.round does", C.toModel(halfDot, halfDot.dot), { x: jround(-0.5), y: jround(0.5) });

  check("bad moves are refused", C.move(s, null) === null && C.move(s, { type: "snap", value: 1 }) === null && C.move(s, { type: "dot", x: NaN, y: 1 }) === null && C.move(s, { type: "nope" }) === null);

  const r = C.move(C.move(s, { type: "dot", x: 2, y: 1 }), { type: "reset" });
  equal("reset restores the opening picture", [r.dot, r.scale, r.origin, r.moves], [s.dot, s.scale, s.origin, 0]);
  equal("reset keeps the snapping box", C.move(C.move(s, { type: "snap", value: false }), { type: "reset" }).snap, false);

  const deg = C.move(s, { type: "dot", x: -1, y: 0 });
  check("the dot at (-1,0) has no second point", C.solution(deg).degenerate === true && C.solution(deg).q === null);
  check("and the slate says so", C.slate(deg).sections[1].lines[0] === "x = ?");
  check("moving away brings the point back", !C.solution(C.move(deg, { type: "dot", x: -1, y: 1 })).degenerate);
  check("a tangent line is described as one", /tangent/.test(C.describe(C.move(s, { type: "dot", x: -1, y: 2 }))));
  check("an ordinary picture names its triple", C.describe(s).includes("12\u00b2 +16\u00b2 =20\u00b2"));

  equal("the applet's line equation for slope 2", C.lineText(1, 2), "y -2(x + 1) = 0");
  equal("negative slope", C.lineText(1, -2), "y +2(x + 1) = 0");
  equal("horizontal-ish slope", C.lineText(2, 1), "2y -(x + 1) = 0");
  equal("vertical line keeps the applet's 0y", C.lineText(0, 3), "0y -3(x + 1) = 0");
}

/* --------------------------------- 2. the mathematics, over the whole square */

{
  let bad = 0;
  let n = 0;
  for (let a = -30; a <= 30; a++) {
    for (let b = -30; b <= 30; b++) {
      if (a === 0 && b === 0) continue;
      n++;
      const { X, Y, Z } = C.triple(a, b);
      if (X * X + Y * Y !== Z * Z) bad++; // the triple
      if (Math.abs((X / Z) ** 2 + (Y / Z) ** 2 - 1) > 1e-12) bad++; // Q on the unit circle
      if (Math.abs(b * (X / Z) - a * (Y / Z) + b) > 1e-9) bad++; // Q on the line through (-1,0)
      if (Z - X !== 2 * b * b || Z + X !== 2 * a * a) bad++; // the two squares
      if (Y % 2 !== 0) bad++; // the even leg
    }
  }
  equal(`every slope pair in -30..30 gives a triple, a point on circle and line (${n})`, bad, 0);

  // Primitive exactly when a and b are coprime and of opposite parity.
  bad = 0;
  n = 0;
  for (let a = -40; a <= 40; a++) {
    for (let b = -40; b <= 40; b++) {
      if (a === 0 && b === 0) continue;
      n++;
      const { X, Y, Z } = C.triple(a, b);
      const primitive = gcd3(X, Y, Z) === 1;
      if (primitive !== (igcd(a, b) === 1 && (a + b) % 2 !== 0)) bad++;
      if (primitive) {
        if (X % 2 === 0 || Y % 2 !== 0 || Z % 2 === 0) bad++; // odd leg, even leg, odd hypotenuse
      }
      const d = igcd(a, b);
      const formula = d * d * ((Math.abs(a / d) % 2 === 1 && Math.abs(b / d) % 2 === 1) ? 2 : 1);
      if (gcd3(X, Y, Z) !== formula) bad++;
    }
  }
  equal(`the triple is primitive exactly for coprime, opposite-parity slopes (${n})`, bad, 0);

  // Every primitive triple with hypotenuse up to 500 is generated, four times.
  const R = 25; // |a|,|b| <= R covers every hypotenuse up to 500
  const seen = new Map();
  for (let a = 1; a <= R; a++) {
    for (let b = -R; b <= R; b++) {
      if (b === 0 || igcd(a, b) !== 1) continue;
      const { X, Y, Z } = C.triple(a, b);
      if (gcd3(X, Y, Z) !== 1) continue;
      const ax = Math.abs(X);
      const ay = Math.abs(Y);
      const key = [Math.min(ax, ay), Math.max(ax, ay), Z].join(",");
      seen.set(key, (seen.get(key) || 0) + 1);
    }
  }
  const brute = new Set();
  for (let x = 1; x <= 500; x++) {
    for (let y = x; y <= 500; y++) {
      const z = Math.round(Math.hypot(x, y));
      if (z > 500) break;
      if (z * z === x * x + y * y && igcd(igcd(x, y), z) === 1) brute.add([x, y, z].join(","));
    }
  }
  const missing = [...brute].filter((k) => !seen.has(k));
  const extra = [...seen.keys()].filter((k) => !brute.has(k) && Number(k.split(",")[2]) <= 500);
  check(`every primitive triple with hypotenuse up to 500 is generated (${brute.size} of them)`, missing.length === 0 && extra.length === 0, `missing ${missing.slice(0, 3)} extra ${extra.slice(0, 3)}`);
  check("each primitive triple comes from exactly four slopes", [...seen.entries()].filter(([k]) => Number(k.split(",")[2]) <= 500).every(([, v]) => v === 4));

  // Reduced slopes give distinct rational points; the inverse map returns the slope.
  const points = new Map();
  bad = 0;
  n = 0;
  for (let q = 1; q <= 40; q++) {
    for (let p = -40; p <= 40; p++) {
      if (igcd(Math.abs(p), q) !== 1) continue;
      n++;
      const x = q * q - p * p;
      const y = 2 * p * q;
      const z = q * q + p * p;
      const g = gcd3(x, y, z);
      const key = [x / g, y / g, z / g].join(",");
      if (points.has(key)) bad++; // same point from two reduced slopes
      points.set(key, { p, q });
      // t = y/(x+1) must come back as p/q
      const t = y / (x + z); // y / (x + z) = y/(x+1) with x = x', 1 = z/z
      if (Math.abs(t - p / q) > 1e-12) bad++;
    }
  }
  equal(`reduced slopes -40..40 give distinct points and invert back (${n})`, bad, 0);

  // Every rational point with denominator up to 12 is reached.
  let missingPoints = 0;
  let wanted = 0;
  for (let m = -12; m <= 12; m++) {
    for (let k = -12; k <= 12; k++) {
      for (let z = 1; z <= 12; z++) {
        if (m * m + k * k !== z * z || igcd(igcd(Math.abs(m), Math.abs(k)), z) !== 1) continue;
        if (m === -z && k === 0) continue; // (-1,0) is the slope infinity
        wanted++;
        if (!points.has([m, k, z].join(","))) missingPoints++;
      }
    }
  }
  check(`every rational point with denominator up to 12 is reached (${wanted})`, missingPoints === 0);
}

/* ---------------------- 3. the same answers as the applet's own methods */

{
  // Snapping on: every grid dot in -20..20, against the literal transcription.
  let bad = 0;
  let n = 0;
  for (let mx = -20; mx <= 20; mx++) {
    for (let my = -20; my <= 20; my++) {
      n++;
      const board = { x: P0.x + L0 * mx, y: P0.y - L0 * my };
      const s = plain({ dot: board });
      const got = C.solution(s);
      const want = appletTriangle(true, { x: mx, y: my }, board, { x: P0.x - L0, y: P0.y });
      if (got.a !== want.L6 || got.b !== want.L8 || got.X !== want.X || got.Y !== want.Y || got.Z !== want.Z) bad++;
    }
  }
  equal(`snapping: the core agrees with DrawTriangle on every grid dot (${n})`, bad, 0);

  // Snapping off: every dot on an 11-unit grid of the board.
  bad = 0;
  n = 0;
  for (let x = 10; x <= C.BOARD.w - 10; x += 11) {
    for (let y = 10; y <= C.BOARD.h - 10; y += 11) {
      n++;
      const s = plain({ snap: false, dot: { x, y } });
      const got = C.solution(s);
      const want = appletTriangle(false, null, s.dot, { x: P0.x - L0, y: P0.y });
      if (got.a !== want.L6 || got.b !== want.L8 || got.X !== want.X || got.Y !== want.Y || got.Z !== want.Z) bad++;
    }
  }
  equal(`free: the core agrees with DrawTriangle on every sampled dot (${n})`, bad, 0);

  // The line equation, for every slope pair in -60..60.
  bad = 0;
  n = 0;
  for (let dx = -60; dx <= 60; dx++) {
    for (let dy = -60; dy <= 60; dy++) {
      n++;
      if (C.lineText(dx, dy) !== appletLineText(dx, dy)) bad++;
    }
  }
  equal(`the line equation matches the applet's string building (${n})`, bad, 0);

  // The triple string, over a square.
  bad = 0;
  n = 0;
  for (let X = -50; X <= 50; X += 1) {
    for (let Y = -50; Y <= 50; Y += 1) {
      n++;
      const Z = 97;
      if (C.tripleText(X, Y, Z) !== appletTripleText(X, Y, Z)) bad++;
    }
  }
  equal(`the triple string matches the applet's (${n})`, bad, 0);
}

done("pyth-trip");
