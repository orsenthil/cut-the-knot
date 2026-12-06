#!/usr/bin/env node
"use strict";

/*
 * Logic test for square-circle-square/square-circle-square-core.js.
 *
 *   node porting/check-square-circle-square.mjs
 *
 * The applet's init(), Compute(), Corner() and Draw() are transcribed a second
 * time from the bytecode and compared with the core on every canvas size from
 * 0 to 260 by 0 to 260 (stepped) and at every scroll bar value. Then each
 * claim on the page is tested.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("square-circle-square/square-circle-square-core.js", "SquareCircleSquareCore");
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------------------------------ 1. the rules */

equal("starts at 0 degrees, the scroll bar's value", C.start({}), { angle: 0 });
// JScrollBar(0, 0, 5, 0, 50): reachable values are min .. max - extent.
equal("range is the scroll bar's 0 .. 50 - 5", [C.MIN_ANGLE, C.MAX_ANGLE], [0, 50 - 5]);
equal("clamping", [-1e9, -1, 0, 0.4, 22.6, 45, 46, 50, Infinity, -Infinity, NaN, "x", "7"].map(C.clampAngle),
  [0, 0, 0, 0, 23, 45, 45, 45, 45, 0, 0, 0, 7]);
equal("a step", C.move({ angle: 3 }, { by: 1 }), { angle: 4 });
equal("setting", C.move({ angle: 3 }, { angle: 45 }), { angle: 45 });
check("a step past either end is refused", C.move({ angle: 0 }, { by: -1 }) === null &&
  C.move({ angle: 45 }, { by: 5 }) === null && C.move({ angle: 3 }, null) === null && C.move({ angle: 3 }, {}) === null);
{
  const s = { angle: 3 };
  C.move(s, { by: 2 });
  equal("move does not change what it is given", s, { angle: 3 });
}
for (let a = 0; a <= 45; a++) {
  check(`result at ${a}`, C.result({ angle: a }) === (a === 45 ? "done" : null));
  const text = C.describe({ angle: a });
  check(`status at ${a} names the angle`, text.startsWith(`Turned ${a}°.`), text);
  check(`status at ${a} claims midpoints only at 45`, /corners are at the midpoints/.test(text) === (a === 45), text);
}
check("one degree short is said as such", /: 1 degree to go/.test(C.describe({ angle: 44 })));

/* ----------------------------- 2. the same answers as the applet's own method */

function applet(width, height, Angle) {
  // init()
  const d2 = Math.trunc(width / 2), d4 = Math.trunc(height / 2), d6 = Math.trunc(Math.min(width, height) / 3);
  const P = (x, y) => ({ x, y });
  const A = [P(d2 - d6, d4 - d6), P(d2 - d6, d4 + d6), P(d2 + d6, d4 + d6), P(d2 + d6, d4 - d6)];
  const M = [P(d2 - d6, d4), P(d2, d4 - d6), P(d2 + d6, d4), P(d2, d4 + d6)];
  const Circle = { x: d2, y: d4, r: d6 };
  // Compute()
  let l1 = (A[1].y - A[0].y) / 2.0;
  l1 = l1 / Math.sqrt(2.0); // stored and never read again
  const l3 = (3.141592653589793 * Angle) / 180.0;
  const B = [];
  for (let i = 0; i < 4; i++) {
    const theta = l3 + (i * 3.141592653589793) / 2.0 + 0.7853981633974483;
    B[i] = P(Circle.x + Circle.r * Math.cos(theta), Circle.y + Circle.r * Math.sin(theta));
  }
  // The colour of the circle: float arithmetic, black on white.
  const f = Math.fround;
  const l7 = f(f(Angle) / f(45)), l8 = f(f(1) - l7);
  const grey = Math.trunc(f(f(255 * l7) + f(0 * l8)));
  // Draw(): grey midlines only when Angle == 45, then the two squares.
  const lines = [];
  if (Angle === 45) lines.push([M[0], M[2]], [M[1], M[3]]);
  return { A, M, B, Circle, grey, lines, unused: l1 };
}

{
  let cases = 0, bad = null;
  const sizes = [0, 1, 2, 3, 4, 5, 6, 7, 11, 29, 30, 31, 64, 99, 100, 101, 199, 260, 333, 499, 500, 501, 640, 1000, 4001];
  for (const w of sizes) {
    for (const h of sizes) {
      for (let a = C.MIN_ANGLE; a <= C.MAX_ANGLE; a++) {
        const o = applet(w, h, a), g = C.geometry(a, w, h);
        const pts = (x, y) => x.every((p, i) => near(p.x, y[i].x) && near(p.y, y[i].y) &&
          Number.isFinite(y[i].x) && Number.isFinite(y[i].y));
        const ok = pts(o.A, g.A) && pts(o.M, g.M) && pts(o.B, g.B) && o.Circle.r === g.radius &&
          o.Circle.x === g.centre.x && o.Circle.y === g.centre.y && g.midlines === (o.lines.length === 2) &&
          Math.abs(255 * (1 - g.circleOpacity) - o.grey) < 1.001;
        if (!ok && !bad) bad = `${w}x${h} at ${a}`;
        cases++;
      }
    }
  }
  check(`the core matches the applet in all ${cases} cases`, bad === null, bad);
}
{
  const g = C.geometry(0);
  equal("the page's 500 x 500 applet: centre and half side", [g.centre, g.half], [{ x: 250, y: 250 }, 166]);
  check("circle is solid at 0 and gone at 45", C.circleOpacity(0) === 1 && C.circleOpacity(45) === 0 &&
    applet(500, 500, 0).grey === 0 && applet(500, 500, 45).grey === 255);
  check("the applet's unused local is the inner circle's radius, R / sqrt 2",
    near(applet(500, 500, 0).unused, 166 / Math.SQRT2));
}

/* ----------------------------------------------------- 3. the page's claims */

const g0 = C.geometry(0);
const R = g0.radius, O = g0.centre;
const big = C.area(g0.A);
equal("big square's area", big, (2 * R) ** 2);

{
  // "However one inscribes a square in a circle, the dimensions do not change."
  const random = rng(7);
  let bad = null;
  for (let n = 0; n < 20000; n++) {
    const a = n < 3601 ? n / 10 - 180 : random() * 1440 - 720;
    const g = C.geometry(a);
    const ok = g.B.every((p, i) => near(dist(p, O), R) && near(dist(p, g.B[(i + 1) % 4]), R * Math.SQRT2) &&
      near(dist(p, g.B[(i + 2) % 4]), 2 * R)) && near(C.area(g.B), big / 2, 1e-7);
    if (!ok) bad = bad ?? a;
  }
  check("claim: every inscribed square has the same size (20000 angles)", bad === null, String(bad));
}
{
  // Every cyclic quadrilateral with equal sides is such a square: search whole degrees.
  let found = 0, wrong = 0;
  for (let a = 1; a < 180; a++) for (let b = a + 1; b < 270; b++) for (let c = b + 1; c < 360; c++) {
    const side = (d) => Math.sin((d * Math.PI) / 360);
    const s = side(a);
    if (near(side(b - a), s) && near(side(c - b), s) && near(side(360 - c), s)) {
      found++;
      if (a !== 90 || b !== 180 || c !== 270) wrong++;
    }
  }
  check("claim: only a quarter turn between corners gives a square", found === 1 && wrong === 0, `${found} ${wrong}`);
}
{
  // "rotate the small square 45 degrees in either direction"
  const mids = C.geometry(0).M;
  const onMids = (a) => C.geometry(a).B.every((p) => mids.some((m) => dist(p, m) < 1e-9));
  check("claim: +45 puts the corners on the midpoints", onMids(45));
  check("claim: -45 puts the corners on the midpoints too", onMids(-45));
  const hits = [];
  for (let a = -180; a <= 180; a++) if (onMids(a)) hits.push(a);
  equal("only odd multiples of 45 do", hits, [-135, -45, 45, 135]);
  let none = true;
  for (let a = 0; a < 45; a++) if (onMids(a)) none = false;
  check("no other slider value does", none);
  check("at 44 a corner is still visibly short (about 2.9 units)",
    near(dist(C.geometry(44).B[0], mids[3]), 2 * R * Math.sin(Math.PI / 360)));
}
{
  // The Meno diagram: midlines and the inner square make 8 congruent triangles.
  const g = C.geometry(45);
  const [L, T, Rt, Bt] = g.M;
  const inner = [[g.centre, L, T], [g.centre, T, Rt], [g.centre, Rt, Bt], [g.centre, Bt, L]];
  const outer = [[g.A[0], L, T], [g.A[3], T, Rt], [g.A[2], Rt, Bt], [g.A[1], Bt, L]];
  const sides = (t) => [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])].sort((x, y) => x - y)
    .map((v) => v.toFixed(6)).join();
  check("Meno: eight congruent triangles", new Set([...inner, ...outer].map(sides)).size === 1);
  check("Meno: they fill the big square", near([...inner, ...outer].reduce((s, t) => s + C.area(t), 0), big, 1e-7));
  check("Meno: four make the small square", near(inner.reduce((s, t) => s + C.area(t), 0), C.area(g.B), 1e-7));
}
check("claim: S = 2s", near(big / C.area(g0.B), 2, 1e-12));
check("claim: a side is the square root of its square's area",
  near(Math.sqrt(big), dist(g0.A[0], g0.A[1])) && near(Math.sqrt(C.area(g0.B)), dist(g0.B[0], g0.B[1])));
check("claim: A = a sqrt 2", near(dist(g0.A[0], g0.A[1]), dist(g0.B[0], g0.B[1]) * Math.SQRT2));
{
  // The sister problem: a circle in the small square has half the big circle's area.
  let ok = true;
  for (let a = 0; a <= 45; a++) {
    const g = C.geometry(a);
    for (let i = 0; i < 4; i++) {
      const p = g.B[i], q = g.B[(i + 1) % 4];
      const r = dist(O, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      if (!near((Math.PI * R * R) / (Math.PI * r * r), 2, 1e-9)) ok = false;
    }
  }
  check("sister problem: the two circles' areas are 2 : 1 at every angle", ok);
}

/* ------------------------------------------------------------- 4. dragging */

{
  let ok = true;
  for (let a = 0; a <= 45; a++) {
    const p = C.geometry(a).B[0];
    for (const k of [0.05, 1, 3]) {
      const q = { x: O.x + (p.x - O.x) * k, y: O.y + (p.y - O.y) * k };
      if (C.angleFromPoint(q, O) !== a) ok = false;
    }
  }
  check("dragging onto a corner's ray gives its angle", ok);
  let range = true;
  for (let d = -720; d <= 720; d++) {
    const t = ((d + 45) * Math.PI) / 180;
    const got = C.angleFromPoint({ x: O.x + 100 * Math.cos(t), y: O.y + 100 * Math.sin(t) }, O);
    const n = ((d % 360) + 360) % 360; // 0 .. 359
    const want = n <= 45 ? n : n < 202 ? 45 : n > 203 ? 0 : got;
    if (got !== want || got < 0 || got > 45) range = false;
  }
  check("every direction gives the nearest end of the range", range);
  check("the centre itself is harmless", C.angleFromPoint(O, O) === 0);
}

done("square-circle-square");
