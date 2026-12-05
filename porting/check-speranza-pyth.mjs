#!/usr/bin/env node
"use strict";

/*
 * Logic test for speranza-pyth/speranza-pyth-core.js.
 *
 *   node porting/check-speranza-pyth.mjs
 *
 * (1) The opening figure and the three kinds of drag against the applet's
 * init() and mouse handlers. (2) SperanzaPythCanvas.Compute() transcribed a
 * second time from the bytecode (rotation by cos/sin of 1.5707963267948966,
 * Prorate, NearestPoint) and compared point by point for every pair of legs
 * -150..150 in steps of 1 or 3, all four orientations. (3) Every claim on the
 * cut-the-knot page, for every whole-number leg pair 1..200 a side.
 * (4) Collapsed legs, the board limits and the status line.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("speranza-pyth/speranza-pyth-core.js", "SperanzaPythCore");

/* ------------------------------------ the applet's methods, written again */

const T = {
  sqDist: (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y),
  dist: (p, q) => Math.sqrt(T.sqDist(p, q)),
  findOrientation(p0, p1, p2) {
    return p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + p0.x * p1.y - p1.x * p0.y > 0 ? 1 : -1;
  },
  rotate(o, p, angle, sign) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return {
      x: o.x + cos * (p.x - o.x) - sign * sin * (p.y - o.y),
      y: o.y + sign * sin * (p.x - o.x) + cos * (p.y - o.y),
    };
  },
  prorate(p, q, len) {
    const d = T.dist(p, q);
    if (d < 0.1) return p;
    const f = len / d;
    return { x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) };
  },
  nearestPoint(p, m1, m2) {
    const dx = m2.x - m1.x, dy = m2.y - m1.y;
    if (T.sqDist(m1, p) < 0.1) return p;
    const u = (dx * (p.x - m1.x) + dy * (p.y - m1.y)) / (dx * dx + dy * dy);
    return { x: m1.x + dx * u, y: m1.y + dy * u };
  },
  compute(A, B, Cc) {
    if (T.dist(A, Cc) < 1 || T.dist(B, Cc) < 1) return null;
    const s = -T.findOrientation(A, B, Cc), Q = 1.5707963267948966;
    const o = {};
    o.AC = T.rotate(Cc, A, Q, s);
    o.CA = T.rotate(A, Cc, Q, -s);
    o.AB = T.rotate(B, A, Q, -s);
    o.BA = T.rotate(A, B, Q, s);
    o.BC = T.rotate(Cc, B, Q, -s);
    o.CB = T.rotate(B, Cc, Q, s);
    o.Bp = T.prorate(B, Cc, T.dist(A, B));
    o.H = T.nearestPoint(B, A, o.Bp);
    o.HL = { x: Cc.x, y: o.H.y };
    o.HR = { x: o.AC.x, y: o.H.y };
    const d2 = (o.Bp.x - Cc.x) / 2.0;
    const d4 = Cc.y > A.y ? Math.abs(d2) : -Math.abs(d2);
    const X = new Array(11);
    X[0] = { x: B.x, y: o.CB.y + 2.0 * d4 };
    X[1] = { x: Cc.x, y: X[0].y };
    X[2] = { x: Cc.x + d2, y: X[0].y };
    X[3] = { x: Cc.x + 2.0 * d2, y: X[0].y };
    X[4] = { x: X[3].x, y: X[3].y - d4 };
    X[5] = { x: X[4].x, y: X[4].y - d4 };
    X[6] = { x: X[5].x - d2, y: X[5].y };
    X[7] = { x: X[4].x - d2, y: X[4].y };
    X[8] = { x: Cc.x + d2, y: Cc.y };
    X[9] = { x: B.x, y: o.CB.y + d4 };
    X[10] = { x: X[1].x, y: X[9].y };
    o.X = X;
    return o;
  },
};

const near = (p, q, tol = 1e-7) => Math.abs(p.x - q.x) < tol && Math.abs(p.y - q.y) < tol;
/* dx: B.x - C.x; dy: A.y - C.y. */
const pos = (dx, dy, cx = 250, cy = 234) => ({
  A: { x: cx, y: cy + dy }, B: { x: cx + dx, y: cy }, C: { x: cx, y: cy },
  names: false, hint: false, color: false,
});

/* ------------------------------------------------- 1. start and dragging */

{
  const s = C.start();
  const w = 500, h = 500 - 22 - 10, t = Math.trunc;
  equal("canvas", [C.WIDTH, C.HEIGHT], [w, h]);
  equal("opening A", s.A, { x: t(w / 2), y: t(h / 3) });
  equal("opening B", s.B, { x: t(w / 2) - t(w / 8), y: t((h * 4) / 7) });
  equal("opening C", s.C, { x: s.A.x, y: s.B.y });
  equal("opening numbers", [s.A, s.B, s.C], [{ x: 250, y: 156 }, { x: 188, y: 267 }, { x: 250, y: 267 }]);
  equal("boxes start unticked", [s.names, s.hint, s.color], [false, false, false]);
  check("opening figure fits the board", C.fits(s));
  const a = C.drag(s, "A", { x: 17, y: 120 });
  equal("A slides only up and down", [a.A, a.B, a.C], [{ x: 250, y: 120 }, s.B, s.C]);
  const b = C.drag(s, "B", { x: 150, y: 9 });
  equal("B slides only left and right", [b.A, b.B, b.C], [s.A, { x: 150, y: 267 }, s.C]);
  const c = C.drag(s, "C", { x: 270, y: 250 });
  equal("C carries A.x and B.y", [c.A, c.B, c.C], [{ x: 270, y: 156 }, { x: 188, y: 250 }, { x: 270, y: 250 }]);
  equal("the position given is untouched", s, C.start());
  check("unknown point and option refused", C.drag(s, "H", { x: 1, y: 1 }) === null && C.option(s, "size", true) === null);
  check("NaN refused", C.move(s, "A", { x: NaN, y: 1 }) === null);
  for (const name of C.OPTIONS) {
    check(`option ${name} on and off`, C.option(s, name, true)[name] === true && C.option(C.option(s, name, true), name, false)[name] === false);
  }
}

/* ------------------------------------- 2. the same points as the applet */

{
  const legs = [];
  for (let v = -150; v <= 150; v += 3) legs.push(v);
  legs.push(-2, -1, 1, 2);
  let n = 0, bad = 0, flatBad = 0;
  for (const dx of legs) {
    for (const dy of legs) {
      const s = pos(dx, dy);
      const mine = C.compute(s), theirs = T.compute(s.A, s.B, s.C);
      if (!mine || !theirs) { if (mine || theirs) flatBad++; continue; }
      n++;
      const keys = ["AC", "CA", "AB", "BA", "BC", "CB", "Bp", "H", "HL", "HR"];
      if (!keys.every((k) => near(mine[k], theirs[k])) || !theirs.X.every((p, i) => near(mine.X[i], p))) bad++;
    }
  }
  check("compared over ten thousand figures", n > 10000, String(n));
  check("every point equals the applet's", bad === 0, `${bad} differ`);
  check("flat exactly where the applet returns early", flatBad === 0);
  const r = rng(7);
  let off = 0;
  for (let i = 0; i < 5000; i++) {
    const s = pos(Math.round(r() * 400 - 200) || 1, Math.round(r() * 400 - 200) || 1, r() * 500, r() * 468);
    const mine = C.compute(s), theirs = T.compute(s.A, s.B, s.C);
    if (!theirs.X.every((p, i2) => near(mine.X[i2], p, 1e-6)) || !near(mine.H, theirs.H, 1e-6)) off++;
  }
  check("random fractional positions agree", off === 0, String(off));
}

/* --------------------------------------- 3. every claim on the page */

{
  const fail = {};
  const claim = (name, ok) => { if (!ok) fail[name] = (fail[name] || 0) + 1; };
  const area = (p) => Math.abs(p.reduce((s, u, i) => {
    const v = p[(i + 1) % p.length];
    return s + u.x * v.y - v.x * u.y;
  }, 0)) / 2;
  const box = (p, q) => ({ w: Math.abs(p.x - q.x), h: Math.abs(p.y - q.y) });
  let n = 0;
  for (let a = 1; a <= 200; a++) {
    for (let b = 1; b <= 200; b++) {
      const s = pos(a % 2 ? -a : a, b % 3 ? -b : b);
      const g = C.compute(s), c = Math.hypot(a, b), m = (c - a) / 2, tol = 1e-6;
      n++;
      claim("B' on line BC, past C", Math.abs(g.Bp.y - s.C.y) < tol && (s.C.x - s.B.x) * (g.Bp.x - s.C.x) > 0);
      claim("BB' = AB", Math.abs(T.dist(s.B, g.Bp) - c) < tol);
      claim("BH is an altitude", Math.abs((g.H.x - s.B.x) * (g.Bp.x - s.A.x) + (g.H.y - s.B.y) * (g.Bp.y - s.A.y)) < 1e-5);
      claim("H is the midpoint of AB'", T.dist(g.H, { x: (s.A.x + g.Bp.x) / 2, y: (s.A.y + g.Bp.y) / 2 }) < tol);
      claim("m = half of BB' - BC", Math.abs(Math.abs(g.m) - (T.dist(s.B, g.Bp) - a) / 2) < tol);
      const foot = { x: g.H.x, y: s.C.y };
      const h = T.dist(g.H, foot);
      claim("the foot is X8", near(foot, g.X[8], tol));
      claim("pieces of BB' are a + m and m", Math.abs(T.dist(s.B, foot) - (a + m)) < tol && Math.abs(T.dist(foot, g.Bp) - m) < tol);
      claim("h^2 = (a+m)m = am + m^2", Math.abs(h * h - (a + m) * m) < 1e-5 && Math.abs((a + m) * m - (a * m + m * m)) < 1e-6);
      claim("h = b/2", Math.abs(h - b / 2) < tol);
      claim("Qb = 4h^2", Math.abs(b * b - 4 * h * h) < 1e-5);
      const f = C.fills(g);
      claim("squares on the sides", Math.abs(area(f[0].points) - c * c) < 1e-5 && Math.abs(area(f[1].points) - b * b) < 1e-5 && Math.abs(area(f[2].points) - a * a) < 1e-5);
      const big = [s.B, g.Bp, g.X[3], g.X[0]];
      claim("square on BB' has area Qc", Math.abs(area(big) - c * c) < 1e-5 && Math.abs(box(s.B, g.X[3]).w - box(s.B, g.X[3]).h) < tol);
      const regs = C.regions(g);
      const rs = regs.filter((r) => r.name === "R"), qs = regs.filter((r) => r.name === "Q" && !r.sub);
      claim("four R are a by m", rs.length === 4 && rs.every((r) => {
        const d = box(r.from, r.to);
        return Math.abs(Math.max(d.w, d.h) - Math.max(a, m)) < tol && Math.abs(Math.min(d.w, d.h) - Math.min(a, m)) < tol;
      }));
      claim("four Q are m by m", qs.length === 4 && qs.every((r) => {
        const d = box(r.from, r.to);
        return Math.abs(d.w - m) < tol && Math.abs(d.h - m) < tol;
      }));
      /* the nine pieces tile the square: inside it, disjoint, areas add up */
      const pieces = rs.concat(qs, regs.filter((r) => r.sub === "a")).map((r) => ({
        x0: Math.min(r.from.x, r.to.x), x1: Math.max(r.from.x, r.to.x),
        y0: Math.min(r.from.y, r.to.y), y1: Math.max(r.from.y, r.to.y),
      }));
      const X0 = Math.min(s.B.x, g.Bp.x), X1 = Math.max(s.B.x, g.Bp.x), Y0 = Math.min(s.B.y, g.X[3].y), Y1 = Math.max(s.B.y, g.X[3].y);
      const inside = pieces.every((p) => p.x0 >= X0 - tol && p.x1 <= X1 + tol && p.y0 >= Y0 - tol && p.y1 <= Y1 + tol);
      const disjoint = pieces.every((p, i) => pieces.every((q, j) => i >= j ||
        Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) < tol || Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) < tol));
      const sum = pieces.reduce((t, p) => t + (p.x1 - p.x0) * (p.y1 - p.y0), 0);
      claim("Qa + 4R + 4Q tiles the square on BB'", pieces.length === 9 && inside && disjoint && Math.abs(sum - c * c) < 1e-5);
      claim("Qc = Qa + 4am + 4m^2", Math.abs(c * c - (a * a + 4 * a * m + 4 * m * m)) < 1e-5);
      claim("Qc = Qa + Qb", a * a + b * b === Math.round(c * c));
      claim("colour fills: magenta is 4R, orange 4Q", Math.abs(area(f[3].points) + area(f[4].points) - 4 * a * m) < 1e-5 && Math.abs(area(f[5].points) - 4 * m * m) < 1e-5);
      claim("measured pieces are axis-parallel", pieces.length === 9 && [s.B, g.Bp, g.X[3], g.X[0]].every((p, i, l) => {
        const q = l[(i + 1) % 4];
        return Math.abs(p.x - q.x) < tol || Math.abs(p.y - q.y) < tol;
      }));
      claim("dashed line through H halves Qb", Math.abs(Math.abs(g.H.y - s.C.y) - b / 2) < tol);
      claim("squares lie outside the triangle", C.orientation(s.B, s.C, s.A) !== C.orientation(s.B, s.C, g.BC) &&
        C.orientation(s.C, s.A, s.B) !== C.orientation(s.C, s.A, g.AC) && C.orientation(s.A, s.B, s.C) !== C.orientation(s.A, s.B, g.AB));
    }
  }
  const names = ["B' on line BC, past C", "BB' = AB", "BH is an altitude", "H is the midpoint of AB'", "m = half of BB' - BC",
    "the foot is X8", "pieces of BB' are a + m and m", "h^2 = (a+m)m = am + m^2", "h = b/2", "Qb = 4h^2",
    "squares on the sides", "square on BB' has area Qc", "four R are a by m", "four Q are m by m",
    "Qa + 4R + 4Q tiles the square on BB'", "Qc = Qa + 4am + 4m^2", "Qc = Qa + Qb", "colour fills: magenta is 4R, orange 4Q",
    "measured pieces are axis-parallel", "dashed line through H halves Qb", "squares lie outside the triangle"];
  for (const name of names) check(`${name} (${n} triangles)`, !fail[name], `${fail[name]} failures`);
}

/* ------------------------------ 4. flat triangles, the board and the words */

{
  for (const s of [pos(0, -50), pos(-50, 0), pos(0, 0)]) {
    check("a flat triangle builds nothing", C.compute(s) === null);
    check("and says so without numbers", /flat/.test(C.describe(s)) && !/NaN|\d/.test(C.describe(s)));
    check("its bounds are finite", Object.values(C.bounds(s)).every(Number.isFinite));
  }
  check("a one-pixel sliver is built", C.compute(pos(-1, -150)) !== null && C.compute(pos(-150, -1)) !== null);
  check("3-4-5 is stated exactly", C.describe(pos(-30, -40)) ===
    "a = 30, b = 40, c = 50, m = 10. h² = (a + m)·m = 400. Qa + Qb = 2500 and Qc = 2500.", C.describe(pos(-30, -40)));
  check("rounded values are marked", /c ≈ 127\.14, m ≈ 32\.57\. h² = \(a \+ m\)·m = 3080\.25\. Qa \+ Qb = 16165 and Qc = 16165/.test(C.describe(C.start())), C.describe(C.start()));
  const r = rng(99);
  let s = C.start(), out = 0, broken = 0, stuck = 0, flats = 0;
  for (let i = 0; i < 20000; i++) {
    const name = "ABC"[Math.floor(r() * 3)];
    const target = r() < 0.15 ? (name === "A" ? { x: 0, y: s.C.y } : name === "B" ? { x: s.C.x, y: 0 } : { x: r() * 500, y: r() * 468 })
      : { x: r() * 900 - 200, y: r() * 900 - 200 };
    s = C.move(s, name, target);
    if (!C.fits(s)) out++;
    if (s.A.x !== s.C.x || s.B.y !== s.C.y) broken++;
    if (C.flat(s)) {
      flats++;
      /* a flat triangle can always be opened again by a small step */
      const which = Math.abs(s.B.x - s.C.x) < 1 ? "B" : "A";
      const p = s[which];
      const opens = [-2, 2].some((d) => {
        const q = C.move(s, which, which === "B" ? { x: p.x + d, y: p.y } : { x: p.x, y: p.y + d });
        return q[which].x !== p.x || q[which].y !== p.y;
      });
      if (!opens) stuck++;
    }
    const g = C.compute(s);
    if (g && !C.dots(g).concat(C.regions(g).map((x) => x.at)).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) broken++;
  }
  check("20000 wild drags never leave the board", out === 0, String(out));
  check("the right angle at C and finite points always", broken === 0, String(broken));
  check("flat positions were reached and can be reopened", flats > 100 && stuck === 0, `${flats} flat, ${stuck} stuck`);
  const edge = C.move(C.start(), "B", { x: -1000, y: 0 });
  check("a drag stops at the edge, not before", C.fits(edge) && !C.fits(C.drag(edge, "B", { x: edge.B.x - 1, y: 0 })));
}

done("speranza-pyth");
