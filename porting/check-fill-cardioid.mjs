#!/usr/bin/env node
"use strict";

/*
 * Logic test for fill-cardioid/fill-cardioid-core.js.
 *
 *   node porting/check-fill-cardioid.mjs
 *
 * (1) the opening position and the rules' edges; (2) the core against a
 * second, literal transcription of the applet's mousePressed, mouseDragged
 * and DrawShape, over every whole pointer position and long seeded mouse
 * sequences; (3) the claims: the cardioid is the envelope of the circles
 * through A centred on the black circle, the explanation's own inequality,
 * and the facts the maths section adds; (4) how far the whole-unit picture
 * is from the ideal one, over every dot that can be painted.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("fill-cardioid/fill-cardioid-core.js", "FillCardioidCore");

/* ----------------------------------------- a second transcription, literal */

const idiv = (a, b) => Math.trunc(a / b);
class Applet {
  constructor(width, height) {
    this.R = idiv(Math.min(width, height), 6);
    this.Cx = idiv(width, 2); this.Cy = idiv(height, 2);
    this.Ax = this.Cx + this.R; this.Ay = this.Cy;
    this.JustCleaned = true;
    this.CleanCanvas();
  }
  CleanCanvas() {
    this.Px = this.Ax; this.Py = this.Ay;
    this.image = [];                      // filled circles, in painting order
  }
  DrawShape() {
    const i = this.Px - this.Ax, j = this.Py - this.Ay;
    const k = Math.trunc(Math.sqrt((Math.imul(i, i) + Math.imul(j, j)) | 0));
    this.image.push([this.Px, this.Py, k]);
  }
  mousePressed(x, y) {
    const i = this.Cx - x, j = this.Cy - y;
    const d = Math.trunc(Math.sqrt(i * i + j * j));
    if (d > idiv(3 * this.R, 2)) this.CleanCanvas();
    this.JustCleaned = true;
  }
  mouseDragged(x, y) {
    if (this.JustCleaned) { this.JustCleaned = false; return; }
    const i = this.Cx - x, j = this.Cy - y;
    const t = Math.sqrt(i * i + j * j) / this.R;
    if (t > 0.5 && t < 2.0) {
      this.Px = Math.trunc(this.Cx - i / t);
      this.Py = Math.trunc(this.Cy - j / t);
      this.DrawShape();                   // repaint
    }
  }
  /** The picture with exact repeats removed, keeping the later copy. */
  picture() {
    const seen = new Set(), out = [];
    for (let n = this.image.length - 1; n >= 0; n--) {
      const key = this.image[n].join();
      if (!seen.has(key)) { seen.add(key); out.unshift(this.image[n]); }
    }
    return out;
  }
}
const asRows = (s) => C.circles(s).map((c) => [c.x, c.y, c.r]);

/* ------------------------------------------------------------ 1. the rules */

const O = C.CENTER, A = C.A, R = C.R;
{
  const a = new Applet(400, 370);
  equal("sizes as the applet computes them on 400 x 370",
    [R, O.x, O.y, A.x, A.y, C.WIPE_BEYOND], [a.R, a.Cx, a.Cy, a.Ax, a.Ay, 91]);
  const s = C.start();
  equal("nothing painted at the start, dot on A", [s.dots.length, s.dot], [0, A]);
  check("a new picture is not done", C.result(s) === null);
  const p = C.press(s, A.x, A.y);
  const q = C.drag(p, A.x, A.y - 20);
  equal("the first drag step after a press paints nothing", q.dots.length, 0);
  equal("the second paints one circle", C.drag(q, A.x, A.y - 20).dots.length, 1);
  check("press does not change what it is given", s.fresh === true && s.dots.length === 0);
  check("half a radius is too near", C.dotFor(O.x + 30, O.y) === null && C.dotFor(O.x + 31, O.y) !== null);
  check("two radii is too far", C.dotFor(O.x + 2 * R, O.y) === null && C.dotFor(O.x + 2 * R - 1, O.y) !== null);
  const painted = C.turn(C.turn(s, 30), 30);
  equal("a press 91 units out keeps the picture", C.press(painted, O.x + 91, O.y).dots.length, 2);
  equal("a press 92 units out wipes it", C.press(painted, O.x + 92, O.y).dots.length, 0);
  equal("a wipe puts the dot back on A", C.press(painted, 0, 0).dot, A);
}

/* ----------------------------- 2. the same answers as the applet's own method */

{
  let bad = 0, n = 0;
  const dots = new Map();
  for (let y = -5; y <= 375; y++) {
    for (let x = -5; x <= 405; x++) {
      const a = new Applet(400, 370);
      a.mouseDragged(x, y);               // consumes JustCleaned
      a.mouseDragged(x, y);
      const mine = C.dotFor(x, y);
      const theirs = a.image.length ? a.image[0] : null;
      n++;
      if (!mine !== !theirs) bad++;
      else if (mine) {
        if (mine.x !== theirs[0] || mine.y !== theirs[1] || C.radiusAt(mine.x, mine.y) !== theirs[2]) bad++;
        dots.set(mine.x + "," + mine.y, mine);
      }
      a.JustCleaned = false;
      a.image = [[0, 0, 0]];
      a.mousePressed(x, y);
      if ((a.image.length === 0) !== C.wipes(x, y)) bad++;
    }
  }
  check(`every whole pointer position (${n}) gives the applet's dot, radius and wipe`, bad === 0, `${bad} differ`);

  const random = rng(7);
  let differ = 0;
  for (let run = 0; run < 300; run++) {
    const a = new Applet(400, 370);
    let s = C.start();
    for (let step = 0; step < 200; step++) {
      const x = Math.floor(random() * 400), y = Math.floor(random() * 370);
      if (random() < 0.08) { a.mousePressed(x, y); s = C.press(s, x, y); }
      else { a.mouseDragged(x, y); s = C.drag(s, x, y); }
    }
    if (JSON.stringify(a.picture()) !== JSON.stringify(asRows(s))) differ++;
  }
  check("300 mouse sequences leave the applet's picture", differ === 0, `${differ} differ`);
  equal("a fractional pointer is read as a whole pixel", C.dotFor(250.9, 100.9), C.dotFor(250, 100));

  /* every dot there is, and the biggest position the record can be asked to keep */
  const all = { ...C.start(), dots: [...dots.values()].map((d) => [d.x, d.y]), seen: 255 };
  check("a picture with every possible dot still fits the player's record",
    JSON.stringify(all).length <= 8000, `${all.dots.length} dots, ${JSON.stringify(all).length} chars`);

  /* ---------------------------------------- 4. whole units against the ideal */
  let offCircle = 0, missA = 0, outside = 0;
  for (const d of dots.values()) {
    offCircle = Math.max(offCircle, Math.abs(Math.hypot(d.x - O.x, d.y - O.y) - R));
    const r = C.radiusAt(d.x, d.y);
    missA = Math.max(missA, Math.hypot(d.x - A.x, d.y - A.y) - r);
    for (let k = 0; k < 720; k++) {
      const u = (k * Math.PI) / 360;
      const X = d.x + r * Math.cos(u) - A.x, Y = d.y + r * Math.sin(u) - A.y;
      const rho = Math.hypot(X, Y), f = Math.atan2(Y, X);
      outside = Math.max(outside, rho - 2 * R * (1 - Math.cos(f)));
    }
  }
  check("every dot is within 1.5 units of the black circle", offCircle < 1.5, offCircle.toFixed(3));
  check("every painted circle misses A by less than one unit", missA >= 0 && missA < 1, missA.toFixed(3));
  /* radially from A: no painted circle sticks out of the heart by more */
  check("no painted circle reaches more than 3 units beyond the ideal heart", outside < 3, outside.toFixed(3));
}

/* --------------------------------------------------------------- 3. claims */

{
  const T = (t) => ({ x: R * Math.cos(t), y: R * Math.sin(t) }); // centre at 0
  const a = { x: R, y: 0 };
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const M = (f) => ({ x: R + 2 * R * (1 - Math.cos(f)) * Math.cos(f), y: 2 * R * (1 - Math.cos(f)) * Math.sin(f) });
  let over = -Infinity, touch = 0, mirror = 0, segment = -Infinity, formula = 0;
  const N = 360;
  for (let i = 0; i < N; i++) {
    const t = (2 * Math.PI * i) / N, c = T(t), r = dist(c, a);
    for (let j = 0; j < N; j++) {
      const f = (2 * Math.PI * j) / N;
      const reach = 2 * R * (Math.cos(t - f) - Math.cos(f));
      const edge = 2 * R * (1 - Math.cos(f));
      over = Math.max(over, reach - edge);
      if (reach > 0) {                    // that point really is on circle t
        const p = { x: R + reach * Math.cos(f), y: reach * Math.sin(f) };
        formula = Math.max(formula, Math.abs(dist(p, c) - r));
      }
    }
    const m = M(t);
    touch = Math.max(touch, Math.abs(dist(m, c) - r));
    const n = { x: Math.cos(t), y: Math.sin(t) };
    const k = (a.x - c.x) * n.x + (a.y - c.y) * n.y;
    mirror = Math.max(mirror, dist(m, { x: a.x - 2 * k * n.x, y: a.y - 2 * k * n.y }));
    for (let s = 0; s <= 20; s++) {
      const p = { x: a.x + ((m.x - a.x) * s) / 20, y: a.y + ((m.y - a.y) * s) / 20 };
      segment = Math.max(segment, dist(c, p) - r);
    }
  }
  check("the reach formula lands on the circle it names", formula < 1e-9);
  check("no circle goes beyond the cardioid", over < 1e-9);
  check("circle t touches the cardioid in the direction t", touch < 1e-9);
  check("the touching point is A mirrored in the tangent at the centre", mirror < 1e-9);
  check("the explanation's step: all of segment AM is inside the circle at T", segment < 1e-9);

  /* every inside point is covered by some circle */
  let uncovered = 0;
  for (let j = 1; j < 200; j++) {
    const f = (2 * Math.PI * j) / 200;
    for (let s = 0; s <= 10; s++) {
      const rho = (s / 10) * 2 * R * (1 - Math.cos(f));
      const p = { x: R + rho * Math.cos(f), y: rho * Math.sin(f) };
      if (dist(p, T(f)) > R * 2 * Math.abs(Math.sin(f / 2)) + 1e-9) uncovered++;
    }
  }
  check("every point of the heart is inside a circle", uncovered === 0);

  let area = 0, length = 0, wide = 0, tall = 0;
  const K = 200000;
  let prev = M(0);
  for (let k = 1; k <= K; k++) {
    const m = M((2 * Math.PI * k) / K);
    area += (prev.x * m.y - m.x * prev.y) / 2;
    length += dist(prev, m);
    wide = Math.max(wide, a.x - m.x);
    tall = Math.max(tall, m.y);
    prev = m;
  }
  check("area is six black circles", Math.abs(area / (Math.PI * R * R) - 6) < 1e-6);
  check("the edge is sixteen radii long", Math.abs(length / R - 16) < 1e-6);
  check("from the point A to the far end is four radii", Math.abs(wide / R - 4) < 1e-9);
  check("it is 3 root 3 radii tall", Math.abs((2 * tall) / R - 3 * Math.sqrt(3)) < 1e-6);
  const cp = C.cardioidPoint(Math.PI / 2);
  check("the core's guide is the same curve", Math.abs(cp.x - A.x) < 1e-9 && Math.abs(A.y - cp.y - 2 * R) < 1e-9);
  let inside = true;
  for (let k = 0; k < 360; k++) {
    const p = C.cardioidPoint((k * Math.PI) / 180);
    if (p.x < 5 || p.x > C.WIDTH - 5 || p.y < 5 || p.y > C.HEIGHT - 5) inside = false;
  }
  check("the whole heart fits on the board", inside);
}

/* ---------------------------------------------------------------- keyboard */

{
  let s = C.start();
  const keys = new Set();
  for (let i = 0; i < 120; i++) { s = C.turn(s, 3); keys.add(s.dot.x + "," + s.dot.y); }
  equal("120 small key steps paint 120 different circles and come home", [keys.size, s.angle, s.dots.length], [120, 0, 120]);
  check("that is all the way round", C.result(s) === "done" && C.eighths(s) === 8);
  let t = C.start();
  for (let i = 0; i < 20; i++) t = C.turn(t, 15);
  check("not done with an eighth missing", C.result(t) === null && C.eighths(t) === 7, String(C.eighths(t)));
  for (let i = 0; i < 2; i++) t = C.turn(t, 15);
  check("done once the last eighth has a dot", C.result(t) === "done");
  equal("a clockwise step from the start goes below A", C.turn(C.start(), -15).dot.y > A.y, true);
}

done("fill-cardioid");
