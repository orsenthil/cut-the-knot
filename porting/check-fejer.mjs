#!/usr/bin/env node
"use strict";

/*
 * Logic test for fejer/fejer-core.js.
 *
 *   node porting/check-fejer.mjs
 *
 * Sections: (1) the opening picture and the moves that are refused; (2) the
 * core against a second, literal transcription of the applet (init,
 * CheckMidPoint, UpdateMidPoint, ComputeReflection, FindAltitude) over every
 * drag target on the board and long seeded drag sequences; (3) every claim in
 * the Fejér section of the page, on every acute, right and obtuse triangle of
 * a whole grid of shapes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("fejer/fejer-core.js", "FejerCore");
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const same = (p, q, tol = 1e-6) => near(p.x, q.x, tol) && near(p.y, q.y, tol);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the corners of a 500 by 350 canvas", [s.A, s.B, s.C], [{ x: 174, y: 87 }, { x: 87, y: 263 }, { x: 261, y: 176 }]);
  equal("the opening ratios and no hint", [s.tP, s.tQ, s.tR, s.hint], [0.4, 0.4, 0.3, false]);
  check("the opening triangle is acute", C.measure(s).acute);
  check("the opening points are on their sides", C.measure(s).inside);
  check("the opening path is not yet straight", !C.measure(s).isStraight);
  check("a corner cannot land on another", C.moveVertex(s, "A", s.B) === null);
  check("P is not a corner", C.moveVertex(s, "P", s.B) === null);
  check("A does not slide", C.slide(s, "A", s.B) === null);
  equal("corners move in whole units inside the box", C.moveVertex(s, "A", { x: -50.4, y: 999 }).A, { x: 3, y: 347 });
  check("the old position is not changed", s.A.x === 174);
  check("the hint switches", C.setHint(s, true).hint === true && C.setHint(C.setHint(s, true), false).hint === false);
}

/* ----------------------------- 2. the same answers as the applet's own method */

class Applet {
  constructor(width, height) {
    const L2 = Math.min(Math.trunc(height / 4), Math.trunc(width / 4));
    this.pts = [[2 * L2, L2], [L2, height - L2], [3 * L2, height - 2 * L2]].map(([x, y]) => ({ x, y }));
    this.lines = [];
    this.lines[2] = this.line(this.pts[0], this.pts[1], 0.3);
    this.lines[0] = this.line(this.pts[1], this.pts[2], 0.4);
    this.lines[1] = this.line(this.pts[2], this.pts[0], 0.4);
  }
  line(m1, m2, t) {
    return { m1, m2, t, mid: { x: m1.x * t + m2.x * (1 - t), y: m1.y * t + m2.y * (1 - t) } };
  }
  place(l) {
    l.mid.x = l.m1.x * l.t + l.m2.x * (1 - l.t);
    l.mid.y = l.m1.y * l.t + l.m2.y * (1 - l.t);
  }
  /* moving: 0..2 a corner, 3..5 one of P, Q, R */
  drag(moving, x, y) {
    if (!(x > 2 && y > 0 && x < 500 && y < 350 - 2)) return;
    const p = moving < 3 ? this.pts[moving] : this.lines[moving - 3].mid;
    p.x = x;
    p.y = y;
    if (moving < 3) {
      for (const [i, a, b] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
        if (i === moving) continue;
        this.lines[i].m1 = this.pts[a];
        this.lines[i].m2 = this.pts[b];
        this.place(this.lines[i]);
      }
    } else {
      const l = this.lines[moving - 3];
      const dx = l.m1.x - l.m2.x, dy = l.m1.y - l.m2.y;
      const d2 = dx * dx + dy * dy;
      const v4 = dx * (l.m2.x - p.x) + dy * (l.m2.y - p.y);
      l.t = -v4 / d2; // not held to the segment
      this.place(l);
    }
  }
  reflection(p1, p2, p3) {
    if (Math.abs(p2.x - p3.x) < 1) return { x: 2 * p2.x - p1.x, y: p1.y };
    const v4 = { x: p3.x - p1.x, y: p3.y - p1.y };
    const v5 = { x: p2.x - p3.x, y: p2.y - p3.y };
    const v6 = -(v4.x * v5.x + v4.y * v5.y) / (v5.x * v5.x + v5.y * v5.y);
    return { x: 2 * (p3.x + v6 * v5.x) - p1.x, y: 2 * (p3.y + v6 * v5.y) - p1.y };
  }
  altitude(a, b, c) {
    const d = { x: a.x + (c.y - b.y), y: a.y - (c.x - b.x) };
    const A1 = a.y - d.y, B1 = d.x - a.x, C1 = a.x * d.y - a.y * d.x;
    const A2 = b.y - c.y, B2 = c.x - b.x, C2 = b.x * c.y - b.y * c.x;
    const det = A1 * B2 - A2 * B1;
    return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
  }
  picture() {
    const [A, B, Cc] = this.pts;
    const [P, Q, R] = this.lines.map((l) => l.mid);
    return {
      P, Q, R,
      P1: this.reflection(P, A, Cc),
      P2: this.reflection(P, A, B),
      feet: [this.altitude(A, B, Cc), this.altitude(B, A, Cc), this.altitude(Cc, B, A)],
    };
  }
}

const NAMES = ["A", "B", "C", "P", "Q", "R"];
function agree(a, s) {
  const x = a.picture(), y = C.measure(s);
  return ["P", "Q", "R", "P1", "P2"].every((k) => same(x[k], y[k])) &&
    x.feet.every((f, i) => same(f, y.feet[i])) &&
    ["A", "B", "C"].every((k, i) => same(a.pts[i], s[k]));
}
const onBoard = (p) => p.x >= -1e-6 && p.x <= 500 + 1e-6 && p.y >= -1e-6 && p.y <= 350 + 1e-6;

check("the opening picture matches the applet", agree(new Applet(500, 350), C.start()));

{
  /* Every target on a fine grid, for each of the six points, from the start. */
  let tried = 0, bad = 0, kept = 0;
  for (let n = 0; n < 6; n++) {
    for (let x = 3; x <= 499; x += 4) {
      for (let y = 1; y <= 347; y += 3) {
        const a = new Applet(500, 350);
        const s = C.start();
        if (n < 3 && ["A", "B", "C"].some((v, i) => i !== n && s[v].x === x && s[v].y === y)) continue;
        const next = n < 3 ? C.moveVertex(s, NAMES[n], { x, y }) : C.slide(s, NAMES[n], { x, y });
        a.drag(n, x, y);
        tried++;
        // The one change: a side point stops at the edge of the board.
        if (n >= 3 && !onBoard(a.lines[n - 3].mid)) {
          kept++;
          const q = C.sidePoint(next, NAMES[n]);
          if (!onBoard(q)) bad++;
        } else if (!agree(a, next)) bad++;
      }
    }
  }
  check(`${tried} single drags match the applet (${kept} stopped at the edge)`, bad === 0, `${bad} differ`);
  check("the grid was large", tried > 80000);
}

{
  const rand = rng(20240);
  let steps = 0, bad = 0;
  for (let run = 0; run < 600; run++) {
    const a = new Applet(500, 350);
    let s = C.start();
    for (let i = 0; i < 60; i++) {
      const n = Math.floor(rand() * 6);
      const x = 3 + Math.floor(rand() * 497), y = 1 + Math.floor(rand() * 347);
      if (n < 3) {
        const next = C.moveVertex(s, NAMES[n], { x, y });
        if (!next) continue;
        s = next;
        a.drag(n, x, y);
      } else {
        s = C.slide(s, NAMES[n], { x, y });
        a.drag(n, x, y);
        if (!onBoard(a.lines[n - 3].mid)) {
          a.lines[n - 3].t = s[C.SIDE[NAMES[n]].t];
          a.place(a.lines[n - 3]);
        }
      }
      steps++;
      const m = C.measure(s);
      // Nearly collinear corners make huge coordinates; compare to scale.
      const x1 = a.picture();
      if (!["P", "Q", "R", "P1", "P2"].every((k) => same(x1[k], m[k], 1e-5))) bad++;
    }
  }
  check(`${steps} steps of long drag sequences match the applet`, bad === 0, `${bad} differ`);
}

{
  /* With whole-unit corners the applet's vertical shortcut is an exact mirror. */
  let bad = 0;
  for (let y = -20; y <= 20; y++) {
    for (let x = -20; x <= 20; x++) {
      const p = { x: 7, y: 11 }, a = { x: 0, y: 0 }, c = { x, y };
      if (!x && !y) continue;
      const r = C.reflect(p, a, c);
      const mid = { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 };
      if (!near(mid.x * y - mid.y * x, 0, 1e-9) || !near((r.x - p.x) * x + (r.y - p.y) * y, 0, 1e-9)) bad++;
    }
  }
  check("reflect() is a true mirror for every whole-unit side", bad === 0, `${bad} wrong`);
}

/* --------------------------------------------------- 3. the page's claims */

/* Every triangle with B and C fixed and A on a grid above them. */
const shapes = { acute: [], right: [], obtuse: [] };
for (let ax = 20; ax <= 480; ax += 10) {
  for (let ay = 20; ay <= 290; ay += 10) {
    const s = { A: { x: ax, y: ay }, B: { x: 150, y: 300 }, C: { x: 350, y: 300 }, tP: 0.4, tQ: 0.4, tR: 0.3, hint: false };
    const { A, B, C: Cc } = s;
    const dots = [
      (B.x - A.x) * (Cc.x - A.x) + (B.y - A.y) * (Cc.y - A.y),
      (A.x - B.x) * (Cc.x - B.x) + (A.y - B.y) * (Cc.y - B.y),
      (A.x - Cc.x) * (B.x - Cc.x) + (A.y - Cc.y) * (B.y - Cc.y),
    ];
    const low = Math.min(...dots);
    shapes[low > 0 ? "acute" : low === 0 ? "right" : "obtuse"].push(s);
  }
}
check("the grid has all three kinds", shapes.acute.length > 100 && shapes.right.length > 5 && shapes.obtuse.length > 100,
  `${shapes.acute.length}/${shapes.right.length}/${shapes.obtuse.length}`);

const all = [...shapes.acute, ...shapes.right, ...shapes.obtuse];
const PS = [-0.5, 0.1, 0.25, 0.5, 0.75, 0.9, 1.4];
const QS = [-0.3, 0, 0.2, 0.5, 0.8, 1, 1.3];

{
  let n = 0, sum = 0, floor = 0, ap = 0, turn = 0, interior = 0, len = 0;
  for (const base of all) {
    const A = base.A;
    const u = { x: base.B.x - A.x, y: base.B.y - A.y }, v = { x: base.C.x - A.x, y: base.C.y - A.y };
    const angleA = Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y);
    for (const tP of PS) {
      let m;
      for (const tQ of QS) {
        for (const tR of QS) {
          m = C.measure({ ...base, tP, tQ, tR });
          n++;
          if (!near(m.perimeter, m.path)) sum++;
          if (m.path < m.straight - 1e-6) floor++;
        }
      }
      if (!near(dist(A, m.P1), dist(A, m.P)) || !near(dist(A, m.P2), dist(A, m.P))) ap++;
      const a1 = Math.atan2(m.P1.y - A.y, m.P1.x - A.x), a2 = Math.atan2(m.P2.y - A.y, m.P2.x - A.x);
      const between = Math.abs(Math.atan2(Math.sin(a1 - a2), Math.cos(a1 - a2)));
      if (!near(Math.cos(between), Math.cos(2 * angleA))) turn++;
      if (angleA < Math.PI / 2 && !near(between, 2 * angleA)) interior++;
      if (!near(m.straight, 2 * dist(A, m.P) * Math.sin(angleA))) len++;
    }
  }
  check(`PQR is as long as P'Q + QR + RP'' (${n} cases, off the sides too)`, sum === 0, `${sum}`);
  check("that path is never shorter than P'P''", floor === 0, `${floor}`);
  check("AP' = AP = AP''", ap === 0, `${ap}`);
  check("P' turns into P'' by twice angle A, wherever P is", turn === 0, `${turn}`);
  check("angle P'AP'' = 2A when A is acute", interior === 0, `${interior}`);
  check("P'P'' = 2 AP sin A", len === 0, `${len}`);
}

{
  /* Acute: for each P the line P'P'' meets both sides, gives the mirror rule,
     and the shortest of all is at the foot of the altitude: the orthic
     triangle. */
  let off = 0, notStraight = 0, mirror = 0, orth = 0, beaten = 0, unique = 0;
  /* |cos| of the angle that the ray x -> to makes with the line ab. */
  const along = (x, to, a, b) => Math.abs(((to.x - x.x) * (b.x - a.x) + (to.y - x.y) * (b.y - a.y)) / (dist(x, to) * dist(a, b)));
  for (const base of shapes.acute) {
    const H = C.feet(base);
    const tFoot = dist(H[0], base.C) / dist(base.B, base.C);
    let shortest = Infinity;
    for (let i = 1; i < 40; i++) {
      const s = { ...base, tP: i / 40 };
      const t = C.best(s);
      if (!(t.tQ >= -1e-9 && t.tQ <= 1 + 1e-9 && t.tR >= -1e-9 && t.tR <= 1 + 1e-9)) off++;
      const m = C.measure({ ...s, ...t });
      if (!near(m.perimeter, m.straight) || !m.isStraight) notStraight++;
      // The two sides of PQR at Q make equal angles with CA; likewise at R.
      if (!near(along(m.Q, m.P, s.C, s.A), along(m.Q, m.R, s.C, s.A), 1e-6) ||
          !near(along(m.R, m.Q, s.A, s.B), along(m.R, m.P, s.A, s.B), 1e-6)) mirror++;
      for (const d of [-0.02, 0.02]) {
        if (C.measure({ ...s, tQ: t.tQ + d, tR: t.tR }).perimeter <= m.perimeter) unique++;
        if (C.measure({ ...s, tQ: t.tQ, tR: t.tR + d }).perimeter <= m.perimeter) unique++;
      }
      shortest = Math.min(shortest, m.perimeter);
    }
    const s = { ...base, tP: tFoot };
    const m = C.measure({ ...s, ...C.best(s) });
    if (!same(m.Q, H[1]) || !same(m.R, H[2])) orth++;
    if (shortest < m.perimeter - 1e-6) beaten++;
  }
  check("acute: P'P'' crosses CA and AB inside the sides", off === 0, `${off}`);
  check("acute: there PQR has length P'P''", notStraight === 0, `${notStraight}`);
  check("acute: that triangle has the mirror property at Q and R", mirror === 0, `${mirror}`);
  check("acute: moving Q or R away makes it longer", unique === 0, `${unique}`);
  check("acute: with AP an altitude, Q and R are the other two altitude feet", orth === 0, `${orth}`);
  check("acute: no other P gives a shorter triangle", beaten === 0, `${beaten}`);
}

{
  /* The page's remark on right and obtuse triangles: perimeters come as close
     as you like to twice the shortest altitude and never reach it. */
  let below = 0, reach = 0, close = 0;
  const wide = [...shapes.right, ...shapes.obtuse];
  for (const base of wide) {
    const H = C.feet(base);
    const h = Math.min(dist(base.A, H[0]), dist(base.B, H[1]), dist(base.C, H[2]));
    let low = Infinity;
    const N = 20;
    for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) for (let k = 1; k < N; k++) {
      const p = C.measure({ ...base, tP: i / N, tQ: j / N, tR: k / N }).perimeter;
      low = Math.min(low, p);
    }
    if (low < 2 * h - 1e-6) below++;
    if (near(low, 2 * h)) reach++;
    // Squeeze two corners towards the wide angle, third at the altitude's foot.
    const sides = [dist(base.B, base.C), dist(base.C, base.A), dist(base.A, base.B)];
    const w = sides.indexOf(Math.max(...sides));
    const e = 1e-7;
    const t = (v, one, two) => dist(v, two) / dist(one, two);
    const squeeze = [
      { tP: t(H[0], base.B, base.C), tQ: e, tR: 1 - e },
      { tP: 1 - e, tQ: t(H[1], base.C, base.A), tR: e },
      { tP: e, tQ: 1 - e, tR: t(H[2], base.A, base.B) },
    ][w];
    if (!near(C.measure({ ...base, ...squeeze }).perimeter, 2 * h, 1e-3)) close++;
  }
  check(`right or obtuse (${wide.length}): no inscribed triangle on a 19 cubed grid beats twice the shortest altitude`, below === 0, `${below}`);
  check("right or obtuse: none of them reaches it", reach === 0, `${reach}`);
  check("right or obtuse: squeezed triangles come within 0.001 of it", close === 0, `${close}`);
}

{
  let bad = 0;
  for (const s of shapes.obtuse) {
    const ends = [[s.B, s.C], [s.C, s.A], [s.A, s.B]];
    const outside = C.feet(s).filter((h, i) => dist(h, ends[i][0]) + dist(h, ends[i][1]) > dist(...ends[i]) + 1e-6);
    if (outside.length !== 2) bad++;
  }
  check("obtuse: exactly two altitude feet fall outside their sides", bad === 0, `${bad}`);
}

{
  const s = C.start();
  const sFoot = C.slide(s, "P", C.feet(s)[0]);
  const m = C.measure({ ...sFoot, ...C.best(sFoot) });
  check("from the start, P at the foot and Q, R on the line is found", m.atFoot && m.isStraight && m.acute && m.inside);
}

done("fejer");
