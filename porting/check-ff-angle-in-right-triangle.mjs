#!/usr/bin/env node
"use strict";

/*
 * Logic test for ff-angle-in-right-triangle/ff-angle-in-right-triangle-core.js.
 *
 *   node porting/check-ff-angle-in-right-triangle.mjs
 *
 * (1) the opening picture and the tick boxes; (2) the applet's own method,
 * transcribed a second time from its code (rotate, intersect, nearest
 * point, circumcircle, the drag of A, B, C and of the whole triangle),
 * compared with the core over every half degree and long seeded drags;
 * (3) every claim on the applet's page, over a fine sweep of angles and
 * placements, including the two lines of its proof that are wrong; (4) the
 * limits the port adds.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ff-angle-in-right-triangle/ff-angle-in-right-triangle-core.js", "FfAngleInRightTriangleCore");

const DEG = Math.PI / 180;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const same = (p, q, tol = 1e-6) => d(p, q) <= tol;
const ang = (v, p, q) => Math.acos(Math.max(-1, Math.min(1,
  ((p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)) / (d(v, p) * d(v, q))))) / DEG;

/* --------------------------------------- the applet's method, a second time */

const rotate = (p, q, a, s) => ({
  x: p.x + Math.cos(a) * (q.x - p.x) - s * Math.sin(a) * (q.y - p.y),
  y: p.y + s * Math.sin(a) * (q.x - p.x) + Math.cos(a) * (q.y - p.y),
});
function intersect(a, b, c, e) {
  const a1 = b.y - a.y, b1 = a.x - b.x, c1 = a1 * a.x + b1 * a.y;
  const a2 = e.y - c.y, b2 = c.x - e.x, c2 = a2 * c.x + b2 * c.y;
  const det = a1 * b2 - a2 * b1;
  return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
}
const orientation = (a, b, c) =>
  c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y) > 0 ? 1 : -1;
const computeAngle = (a, b, c) =>
  Math.acos((d(a, b) ** 2 + d(a, c) ** 2 - d(b, c) ** 2) / 2 / d(a, b) / d(a, c));
const findBisector = (a, b, c) =>
  intersect(a, rotate(a, b, computeAngle(a, b, c) / 2, orientation(a, b, c)), b, c);
function nearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (d(a, p) ** 2 < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
function circumcircle(a, b, c) {
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const perp = (p, q) => { const m = mid(p, q); return [m, { x: m.x - (q.y - p.y), y: m.y + (q.x - p.x) }]; };
  const o = intersect(...perp(a, b), ...perp(a, c));
  return { o, r: (d(o, a) + d(o, b) + d(o, c)) / 3 };
}

class Applet {
  constructor(w, h) {
    this.angleA = 0.5235987755982988;
    this.A = { x: w / 10, y: (h * 4) / 5 };
    this.B = { x: w - w / 10, y: (h * 4) / 5 };
    this.C = { x: 0, y: 0 };
    this.computeC();
  }
  computeC() {
    const l1 = rotate(this.A, this.B, this.angleA, -1);
    const l2 = rotate(this.B, this.A, Math.PI / 2 - this.angleA, 1);
    this.C = intersect(this.A, l1, this.B, l2);
  }
  upgrade(which) {
    if (which === this.C) this.angleA = computeAngle(this.A, this.B, this.C);
    else if (which === this.A || which === this.B) this.computeC();
    if (orientation(this.A, this.B, this.C) === 1) [this.A, this.B] = [this.B, this.A];
  }
  /* press, one drag to the target, release at the same spot */
  drag(name, to) {
    const pt = this[name];
    if (name === "C") {
      const circle = circumcircle(this.A, this.B, this.C);
      for (let i = 0; i < 2; i++) {
        const k = circle.r / d(to, circle.o);
        this.C.x = circle.o.x + (to.x - circle.o.x) * k;
        this.C.y = circle.o.y + (to.y - circle.o.y) * k;
        this.upgrade(this.C);
      }
    } else {
      pt.x = to.x; pt.y = to.y;
      this.upgrade(pt);
    }
  }
  translate(dx, dy) {
    for (const p of [this.A, this.B, this.C]) { p.x += dx; p.y += dy; }
  }
  figure() {
    const { A, B, C: c } = this;
    const P = findBisector(A, B, c), Q = findBisector(B, c, A);
    const M = nearest(P, A, B), N = nearest(Q, A, B), H = nearest(c, A, B);
    return { A, B, C: c, P, Q, M, N, H, X: circumcircle(c, M, N) };
  }
}

const matches = (applet, state, tol) => {
  const a = applet.figure(), f = C.figure(state);
  return ["A", "B", "C", "P", "Q", "M", "N", "H"].every((k) => same(a[k], f[k], tol)) &&
    same(a.X.o, f.L, tol) && near(a.X.r, f.radius, tol);
};

/* --------------------------------------------- 1. start and the tick boxes */
{
  const s = C.start();
  equal("the picture is the applet's canvas", [C.WIDTH, C.HEIGHT], [550, 418]);
  check("A and B open level, a tenth in from the sides",
    same(s.A, { x: 55, y: 334.4 }) && same(s.B, { x: 495, y: 334.4 }));
  check("the angle at A opens at 30 degrees", near(ang(s.A, s.B, s.C), 30));
  check("C is above AB", s.C.y < s.A.y);
  equal("all four boxes are off", s.show, { names: false, premises: false, hint: false, extra: false });
  equal("the four boxes", C.FLAGS, ["names", "premises", "hint", "extra"]);
  check("nothing is finished at the start", C.result(s) === null);
  check("moving alone does not finish", C.result(C.translate(s, 3, 0)) === null);
  check("a hint alone does not finish", C.result(C.setShow(s, "hint", true)) === null);
  const seen = C.setShow(C.setShow(C.translate(s, 3, 0), "extra", true), "extra", false);
  check("moved and looked is done, even after unticking", C.result(seen) === "done");
  check("an unknown box is refused", C.setShow(s, "no", true) === s);
  check("the start is not changed by a move", s.moved === false && C.start().show.hint === false);
}

/* -------------------------------- 2. the same answers as the applet's method */
{
  check("opening figures agree", matches(new Applet(550, 418), C.start(), 1e-6));

  let bad = 0, tried = 0;
  for (let half = 2; half <= 178; half++) {
    for (const side of [-1, 1]) {
      // drag C to the place where the angle at one end is half/2 degrees
      const applet = new Applet(550, 418);
      let s = C.start();
      applet.translate(0, -120); s = C.translate(s, 0, -120);
      const o = { x: 275, y: s.A.y }, t = (half / 2) * 2 * DEG;
      const to = { x: o.x - 300 * Math.cos(t), y: o.y + side * 300 * Math.sin(t) };
      const next = C.moveC(s, to);
      if (next === s) continue; // off the picture (checked below) or no change
      tried++;
      applet.drag("C", to);
      if (!matches(applet, next, 1e-5)) bad++;
      if (!near(applet.angleA, next.angleA, 1e-7)) bad++;
    }
  }
  check("C dragged all round the circle agrees with the applet", bad === 0 && tried > 200, `${bad} bad of ${tried}`);

  const random = rng(7);
  let wrong = 0, moves = 0, swaps = 0;
  for (let run = 0; run < 300; run++) {
    const applet = new Applet(550, 418);
    let s = C.start();
    for (let step = 0; step < 40; step++) {
      const kind = Math.floor(random() * 4);
      const to = { x: 20 + random() * 510, y: 20 + random() * 378 };
      let next;
      if (kind < 2) {
        const name = kind ? "B" : "A";
        next = C.moveEnd(s, name, to);
        if (next === s) continue;
        applet.drag(name, next[name]);
      } else if (kind === 2) {
        next = C.moveC(s, to);
        if (next === s) continue;
        // the port keeps the angles off 0 and 90; skip drags it had to hold
        if (next.angleA === C.MIN_ANGLE || next.angleA === C.MAX_ANGLE) break;
        if (!same(next.A, s.A)) swaps++;
        applet.drag("C", to);
      } else {
        next = C.translate(s, random() * 60 - 30, random() * 60 - 30);
        if (next === s) continue;
        applet.translate(next.A.x - s.A.x, next.A.y - s.A.y);
      }
      s = next;
      moves++;
      if (!matches(applet, s, 1e-3)) wrong++;
    }
  }
  check("long mixed drags agree with the applet", wrong === 0 && moves > 3000, `${wrong} of ${moves}`);
  check("the drags included crossings that swap A and B", swaps > 50, String(swaps));
}

/* ------------------------------------------------- 3. the claims of the page */
{
  const claims = {
    right: 0, mcn: 0, mln: 0, congruent: 0, kiteM: 0, kiteN: 0, incentre: 0, parallel: 0,
    hint: 0, order: 0, radius: 0, mn: 0, wrongCQ: 0, wrongAngle: 0,
  };
  let cases = 0;
  const places = [
    [{ x: 55, y: 334 }, { x: 495, y: 334 }], [{ x: 400, y: 60 }, { x: 90, y: 300 }],
    [{ x: 200, y: 350 }, { x: 260, y: 40 }], [{ x: 500, y: 200 }, { x: 40, y: 200 }],
  ];
  for (const [A, B] of places) {
    for (let a = 1; a <= 89; a += 0.5) {
      cases++;
      const s = { A, B, C: C.apex(A, B, a * DEG) };
      const f = C.figure(s);
      const { P, Q, M, N, H, L } = f, c = s.C;
      const fail = (k, ok) => { if (!ok) claims[k]++; };
      fail("right", near(ang(c, A, B), 90) && near(ang(A, B, c), a));
      fail("mcn", near(ang(c, M, N), 45, 1e-5));
      fail("mln", near(ang(L, M, N), 90, 1e-5));
      fail("congruent", near(d(c, P), d(P, M)) && near(d(A, c), d(A, M)));
      const dot = (p, q, r, t) => ((q.x - p.x) * (t.x - r.x) + (q.y - p.y) * (t.y - r.y)) / (d(p, q) * d(r, t));
      fail("kiteM", near(dot(A, P, c, M), 0));
      fail("kiteN", near(dot(B, Q, c, N), 0) && near(d(c, Q), d(Q, N)) && near(d(B, c), d(B, N)));
      const sides = [d(B, c), d(c, A), d(A, B)], per = sides[0] + sides[1] + sides[2];
      const I = { x: (A.x * sides[0] + B.x * sides[1] + c.x * sides[2]) / per,
        y: (A.y * sides[0] + B.y * sides[1] + c.y * sides[2]) / per };
      fail("incentre", same(I, L, 1e-5) && same(C.meet(A, P, B, Q), L, 1e-5));
      const cross = (p, q) => ((H.x - c.x) * (q.y - p.y) - (H.y - c.y) * (q.x - p.x)) / (d(c, H) * d(p, q) || 1);
      fail("parallel", near(cross(P, M), 0, 1e-5) && near(cross(Q, N), 0, 1e-5));
      fail("hint", near(ang(c, H, M), ang(M, c, P), 1e-5) && near(ang(c, H, M), ang(c, B, M), 1e-5) &&
        near(ang(c, H, N), ang(N, c, Q), 1e-5) && near(ang(c, H, N), ang(c, A, N), 1e-5));
      fail("order", d(A, N) < d(A, H) && d(A, H) < d(A, M));
      const r = (sides[0] + sides[1] - sides[2]) / 2;
      fail("radius", near(f.radius, r * Math.SQRT2, 1e-5));
      fail("mn", near(d(M, N), 2 * r));
      // the page also says CQ = CN and angle CNQ = angle BCN
      if (!near(d(c, Q), d(c, N), 1e-6)) claims.wrongCQ++;
      if (!near(ang(N, c, Q), ang(c, B, N), 1e-6)) claims.wrongAngle++;
    }
  }
  check("the right angle stays at C", claims.right === 0 && cases === 708);
  check("page: angle MCN is 45 degrees", claims.mcn === 0, String(claims.mcn));
  check("page: angle MLN is 90 degrees", claims.mln === 0, String(claims.mln));
  check("page: CP = PM and AC = AM", claims.congruent === 0);
  check("page: AP is square to CM", claims.kiteM === 0);
  check("page: BQ is square to CN, with CQ = QN and BC = BN", claims.kiteN === 0);
  check("page: L is the incentre, where AP meets BQ, and the centre of CMN", claims.incentre === 0);
  check("page: CH, PM and QN are parallel", claims.parallel === 0);
  check("page: HCM = CMP = BCM and HCN = CNQ = ACN", claims.hint === 0, String(claims.hint));
  check("N, H, M lie in that order from A, so the angles add", claims.order === 0);
  check("the circle's radius is the inradius times root 2", claims.radius === 0);
  check("MN is twice the inradius", claims.mn === 0);
  check("page wrong: CQ = CN never holds", claims.wrongCQ === cases, `${claims.wrongCQ}/${cases}`);
  check("page wrong: CNQ = BCN never holds", claims.wrongAngle === cases, `${claims.wrongAngle}/${cases}`);
}

/* ----------------------------------------------- 4. the limits the port adds */
{
  const inside = (p) => p.x >= C.MARGIN - 1e-6 && p.x <= C.WIDTH - C.MARGIN + 1e-6 &&
    p.y >= C.MARGIN - 1e-6 && p.y <= C.HEIGHT - C.MARGIN + 1e-6;
  const random = rng(11);
  let s = C.start(), bad = 0;
  for (let i = 0; i < 20000; i++) {
    const to = { x: random() * 1000 - 200, y: random() * 900 - 200 };
    const k = Math.floor(random() * 4);
    s = k === 0 ? C.moveEnd(s, "A", to) : k === 1 ? C.moveEnd(s, "B", to) :
      k === 2 ? C.moveC(s, to) : C.translate(s, to.x - 300, to.y - 250);
    const ok = [s.A, s.B, s.C].every(inside) && d(s.A, s.B) >= C.MIN_AB - 1e-4 &&
      near(ang(s.C, s.A, s.B), 90, 1e-4) && orientation(s.A, s.B, s.C) === -1 &&
      s.angleA >= C.MIN_ANGLE && s.angleA <= C.MAX_ANGLE;
    if (!ok) bad++;
  }
  check("20000 wild drags keep a right triangle on the picture", bad === 0, String(bad));
  const o = C.start();
  check("B cannot be dropped on A", d(C.moveEnd(o, "B", o.A).A, C.moveEnd(o, "B", o.A).B) >= C.MIN_AB - 1e-4);
  check("C dragged onto A stops short", C.moveC(o, o.A).angleA === C.MAX_ANGLE);
  check("C dragged to the middle of AB stays", C.moveC(o, { x: 275, y: 334.4 }) === o);
  check("an unknown end is refused", C.moveEnd(o, "Z", o.A) === o);
  check("the position survives JSON", JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s));
}

done("ff-angle-in-right-triangle");
