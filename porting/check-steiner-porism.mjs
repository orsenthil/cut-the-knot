#!/usr/bin/env node
"use strict";

/*
 * Logic test for steiner-porism/steiner-porism-core.js.
 *
 *   node porting/check-steiner-porism.mjs
 *
 * 1. The applet's own methods (init, GetCircle, Draw, InvLine.InvertCinC,
 *    TangentAt, CTKMoveableDoub.UpdateLocation with y fixed, run, SetColors'
 *    range) written a second time from the bytecode and compared with the core
 *    for every N from 3 to 40, all 60 animation frames and thousands of
 *    random positions of O, R, C, A.
 * 2. Inversion itself, by inverting points one at a time.
 * 3. Every claim on the cut-the-knot page, including each step of its proof.
 * 4. Degenerate positions: no crash, no NaN, honest status text.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("steiner-porism/steiner-porism-core.js", "SteinerPorismCore");

const random = rng(20261205);
const between = (lo, hi) => lo + (hi - lo) * random();
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const sameCircle = (u, v, tol = 1e-7) => close(u.x, v.x, tol) && close(u.y, v.y, tol) && close(u.r, v.r, tol);

/* ------------------------------------------- 1. the applet, a second time */

// SteinerPorismCanvas.init at the size on the page (600 x 450).
function appletInit(width, height) {
  const d2 = width / 2.0, d4 = height / 2.0;
  const O = { x: d2 / 5.0, y: d4 };
  const R = { x: (d2 * 6.0) / 5.0, y: O.y };
  const Cc = { x: (d2 * 23.0) / 24.0, y: O.y };
  const A = { x: (d2 * 9.0) / 8.0, y: O.y };
  return { O, R, C: Cc, A };
}

// GetCircle(i), with Rn computed as the applet does.
function appletGetCircle(i, N, Angle, Cc, radA) {
  const d2 = 3.141592653589793 / N;
  const d4 = Math.sin(d2);
  const Rn = (radA * d4) / (d4 + 1);
  const d8 = (6.283185307179586 * i) / N + Angle;
  return { x: Cc.x + (radA - Rn) * Math.cos(d8), y: Cc.y + (radA - Rn) * Math.sin(d8), r: Rn };
}

// InvLine.InvertCinC(target, false) with this.Circle = the mirror.
function appletInvert(mirror, target) {
  const d3 = target.r;
  const d5 = (mirror.x - target.x) ** 2 + (mirror.y - target.y) ** 2 - d3 * d3;
  const d9 = mirror.r * mirror.r;
  if (Math.abs(d5) > 100.0) {
    const d11 = d9 / d5;
    return {
      kind: "circle",
      x: mirror.x + (target.x - mirror.x) * d11,
      y: mirror.y + (target.y - mirror.y) * d11,
      r: d3 * Math.abs(d11),
    };
  }
  // The antipode-like point 2*centre - I, inverted, and TangentAt it.
  const px = 2.0 * target.x - mirror.x, py = 2.0 * target.y - mirror.y;
  const q = (px - mirror.x) ** 2 + (py - mirror.y) ** 2;
  const p = { x: mirror.x + ((px - mirror.x) * d9) / q, y: mirror.y + ((py - mirror.y) * d9) / q };
  const p2 = { x: p.x + 100.0 * (p.y - mirror.y), y: p.y - 100.0 * (p.x - mirror.x) };
  return { kind: "line", p, p2 };
}

// CTKMoveableDoub.UpdateLocation for Fix(2) = Y_FIXED: only x moves.
const appletMove = (pt, dx) => ({ x: pt.x + dx, y: pt.y });

{
  const a = appletInit(600, 450);
  const s = C.start();
  for (const k of C.NAMES) equal(`start point ${k} as in init`, s[k], a[k]);
  equal("N starts at the page's param, 5", s.n, 5);
  equal("range 3 to 40", [C.MIN_N, C.MAX_N], [3, 40]);
  check("animation starts off, angle 0", !s.animate && s.angle === 0);
  equal("withCount clamps below", C.withCount(s, -4).n, 3);
  equal("withCount clamps above", C.withCount(s, 99).n, 40);
  equal("withCount ignores nonsense", C.withCount(s, NaN).n, 5);
}

{
  // GetCircle and Draw's inner circle for every N and every animation frame.
  let bad = 0, inner = 0, count = 0;
  for (let n = 3; n <= 40; n++) {
    let s = C.withAnimate(C.withCount(C.start(), n), true);
    let I = 0, Angle = 0;
    for (let f = 0; f <= 61; f++) {
      const g = C.ring(s);
      const radA = dist(s.C, s.A);
      for (let i = 0; i < n; i++) {
        count++;
        if (!sameCircle(g.chain[i], appletGetCircle(i, n, Angle, s.C, radA), 1e-12)) bad++;
      }
      const Rn = appletGetCircle(0, n, 0, s.C, radA).r;
      if (!close(g.inner.r, radA - 2.0 * Rn, 1e-12)) inner++;
      // run(): I = (I+1) % Max; Angle = 2 pi I / Max.
      I = (I + 1) % 60;
      Angle = (6.283185307179586 * I) / 60;
      s = C.tick(s);
    }
  }
  check(`chain circles as GetCircle (${count})`, bad === 0, `${bad} differ`);
  check("inner rim as Draw", inner === 0, `${inner} differ`);
  const still = C.start();
  check("no tick while Animate is off", C.tick(still) === still);
  let s = C.withAnimate(still, true);
  for (let i = 0; i < 7; i++) s = C.tick(s);
  s = C.withAnimate(s, false);
  s = C.tick(C.withAnimate(s, true));
  equal("the frame is kept across a pause", s.frame, 8);
}

{
  // Dragging: any of the four points, y never changes.
  let bad = 0;
  let s = C.start();
  for (let t = 0; t < 4000; t++) {
    const k = C.NAMES[t % 4];
    const x = between(C.EDGE, 600 - C.EDGE), y = between(-100, 600);
    const want = appletMove(s[k], x - s[k].x);
    s = C.withPoint(s, k, { x, y });
    if (!close(s[k].x, want.x, 1e-12) || s[k].y !== want.y) bad++;
  }
  check("points slide along the axis only", bad === 0);
  equal("clamped to the board", C.withPoint(s, "O", { x: -1e9, y: 0 }).O.x, C.EDGE);
  check("an unknown point is ignored", C.withPoint(s, "Q", { x: 1, y: 1 }) === s);
}

{
  // DrawCircle: the inverse of every circle, over random positions and all N.
  let circles = 0, circleBad = 0, band = 0, exact = 0;
  for (let t = 0; t < 6000; t++) {
    let s = C.withCount(C.start(), 3 + (t % 38));
    for (const k of C.NAMES) s = C.withPoint(s, k, { x: between(12, 588), y: 0 });
    s = Object.assign({}, s, { angle: (2 * Math.PI * (t % 60)) / 60 });
    const d = C.compute(s);
    const mirror = { x: s.O.x, y: s.O.y, r: dist(s.O, s.R) };
    const originals = [d.outer, d.inner, ...d.chain];
    const images = [d.images.outer, d.images.inner, ...d.images.chain];
    originals.forEach((c, i) => {
      const a = appletInvert(mirror, c);
      if (a.kind === "circle") {
        if (mirror.r > 1e-6 && d.outer.r > 1e-6) {
          circles++;
          const v = images[i];
          if (!v || v.kind !== "circle" || !sameCircle(v, a, 1e-9)) circleBad++;
        }
      } else band++;
    });
  }
  check(`images as InvertCinC outside its 100-unit band (${circles})`, circleBad === 0, `${circleBad} differ`);

  // Through the centre exactly: the applet's line and the core's are the same.
  let lineBad = 0;
  for (let t = 0; t < 3000; t++) {
    const m = { x: between(0, 600), y: 225, r: between(5, 500) };
    const th = between(0, 2 * Math.PI), r = between(1, 200);
    const c = { x: m.x + r * Math.cos(th), y: m.y + r * Math.sin(th), r };
    const a = appletInvert(m, c);
    const v = C.invert(m, c);
    if (a.kind !== "line" || v.kind !== "line") { lineBad++; continue; }
    exact++;
    const off = (p) => Math.abs((p.x - v.x) * v.nx + (p.y - v.y) * v.ny);
    const along = { x: a.p.x + (a.p2.x - a.p.x) / 100, y: a.p.y + (a.p2.y - a.p.y) / 100 };
    if (off(a.p) > 1e-6 || off(along) > 1e-6) lineBad++;
  }
  check(`a circle through O gives the applet's straight line (${exact})`, lineBad === 0, `${lineBad} differ`);
  check("the random sweep also met the applet's early-line band", band > 0, String(band));

  // The intentional change: the applet draws a line for any |power| <= 100,
  // even for a small circle that merely surrounds O. The core keeps the circle.
  const m = { x: 100, y: 225, r: 200 };
  const small = { x: 103, y: 225, r: 8 };
  equal("applet: a line for a small circle round O", appletInvert(m, small).kind, "line");
  const v = C.invert(m, small);
  check("core: the true circle", v.kind === "circle" && v.r > 5000, JSON.stringify(v));
  let off = 0;
  for (let k = 0; k < 360; k++) {
    const th = (k * Math.PI) / 180;
    const px = small.x + small.r * Math.cos(th) - m.x, py = small.y + small.r * Math.sin(th) - m.y;
    const f = (m.r * m.r) / (px * px + py * py);
    off = Math.max(off, Math.abs(dist({ x: m.x + px * f, y: m.y + py * f }, v) - v.r));
  }
  check("and its points really lie on it", off < 1e-6, String(off));
}

/* -------------------------------------------- 2. inversion, point by point */

const invertPoint = (m, p) => {
  const dx = p.x - m.x, dy = p.y - m.y, f = (m.r * m.r) / (dx * dx + dy * dy);
  return { x: m.x + dx * f, y: m.y + dy * f };
};
const offImage = (v, p) => (v.kind === "line"
  ? Math.abs((p.x - v.x) * v.nx + (p.y - v.y) * v.ny)
  : Math.abs(dist(p, v) - v.r) / Math.max(1, v.r));

{
  let worst = 0, n = 0;
  for (let t = 0; t < 5000; t++) {
    const m = { x: between(0, 600), y: between(0, 450), r: between(5, 400) };
    let c = { x: between(0, 600), y: between(0, 450), r: between(1, 200) };
    if (t % 5 === 0) c.r = dist(m, c);
    const v = C.invert(m, c);
    for (let k = 0; k < 12; k++) {
      const p = { x: c.x + c.r * Math.cos(k + 0.1), y: c.y + c.r * Math.sin(k + 0.1) };
      if (dist(p, m) < 1) continue;
      n++;
      worst = Math.max(worst, offImage(v, invertPoint(m, p)));
    }
  }
  check(`inverted points lie on the inverted circle (${n})`, worst < 1e-5, String(worst));
}

/* ------------------------------------------------------ 3. the page's claims */

const TAU = 2 * Math.PI;

// Claim: concentric circles either have a closed chain or not, and if they do
// it may start anywhere. Build the chain circle by circle from any start.
{
  let closedBad = 0, openBad = 0, startBad = 0;
  for (let n = 3; n <= 40; n++) {
    for (let turns = 1; turns < n / 2; turns++) {
      const q = Math.sin((Math.PI * turns) / n);
      const R = 100, r = (R * (1 - q)) / (1 + q);
      const rho = (R - r) / 2, mid = (R + r) / 2;
      const step = 2 * Math.asin(rho / mid);
      const from = between(0, TAU);
      let th = from;
      for (let i = 0; i < n; i++) th += step;
      if (!close(th - from, TAU * turns, 1e-9)) closedBad++;
      const p = { x: mid * Math.cos(from), y: mid * Math.sin(from) };
      const nx = { x: mid * Math.cos(from + step), y: mid * Math.sin(from + step) };
      if (!close(dist(p, nx), 2 * rho, 1e-9)) startBad++;
    }
  }
  check("rim ratio sin(pi m/n) closes after n circles and m turns", closedBad === 0, String(closedBad));
  check("neighbours touch wherever the chain starts", startBad === 0, String(startBad));
  // A ring that fits no whole number: the chain does not close, from any start.
  const step = 2 * Math.asin(0.5); // pi/3 closes; nudge the ratio off it
  const off = 2 * Math.asin(0.5017);
  for (let n = 1; n <= 200; n++) {
    const k = (n * off) / TAU;
    if (Math.abs(k - Math.round(k)) < 1e-9) openBad++;
  }
  check("an in-between ring does not close in 200 circles", openBad === 0 && close(step * 6, TAU));
  // The applet's own ring: the ratio is exactly the closing one for its N.
  let bad = 0;
  for (let n = 3; n <= 40; n++) {
    const g = C.ring(C.withCount(C.start(), n));
    const q = (g.outer.r - g.inner.r) / (g.outer.r + g.inner.r);
    if (!close(q, Math.sin(Math.PI / n), 1e-12)) bad++;
    for (let i = 0; i < n; i++) {
      const u = g.chain[i], w = g.chain[(i + 1) % n];
      if (!close(dist(u, w), u.r + w.r, 1e-9)) bad++;
      if (!close(dist(u, g.outer) + u.r, g.outer.r, 1e-9)) bad++;
      if (!close(dist(u, g.inner) - u.r, g.inner.r, 1e-9)) bad++;
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        if (dist(u, g.chain[j]) < u.r + g.chain[j].r - 1e-9) bad++;
      }
    }
  }
  check("every N: the applet's chain closes, touches and never overlaps", bad === 0, String(bad));
}

// Tangency survives the reflection (lines included).
const gapTouch = (u, v) => {
  if (u.kind === "line" && v.kind === "line") {
    return Math.abs(u.nx * v.ny - u.ny * v.nx); // parallel: touch at infinity
  }
  if (v.kind === "line") return gapTouch(v, u);
  if (u.kind === "line") {
    return Math.abs(Math.abs((v.x - u.x) * u.nx + (v.y - u.y) * u.ny) - v.r) / Math.max(1, v.r);
  }
  const d = dist(u, v);
  return Math.min(Math.abs(d - u.r - v.r), Math.abs(d - Math.abs(u.r - v.r))) / Math.max(1, u.r, v.r);
};

function imageChainBad(s) {
  const d = C.compute(s);
  const { outer, inner, chain } = d.images;
  let worst = 0;
  chain.forEach((c, i) => {
    worst = Math.max(worst, gapTouch(c, chain[(i + 1) % chain.length]), gapTouch(c, outer), gapTouch(c, inner));
  });
  return worst;
}

{
  // Claim: the same holds for the non-concentric pair: closed at every angle.
  let worst = 0, cases = 0;
  for (let t = 0; t < 4000; t++) {
    let s = C.withCount(C.start(), 3 + (t % 38));
    s = C.withPoint(s, "O", { x: between(12, 588), y: 0 });
    s = Object.assign({}, s, { angle: between(0, TAU) });
    const d = C.compute(s);
    if (d.nearly) continue;
    cases++;
    worst = Math.max(worst, imageChainBad(s));
  }
  check(`the reflected chain stays closed and touching (${cases})`, worst < 1e-6, String(worst));
}

{
  // The porism without using the construction: take the two reflected rims,
  // start a circle anywhere, find each next one by bisection, and close up.
  let bad = 0, runs = 0;
  for (const n of [3, 4, 5, 7, 12]) {
    for (const ox of [60, 140, 200, 420, 520]) {
      const s = C.withPoint(C.withCount(C.start(), n), "O", { x: ox, y: 225 });
      const d = C.compute(s);
      const U = d.images.outer, V = d.images.inner;
      if (U.kind !== "circle" || V.kind !== "circle") continue;
      // O outside the ring: one reflected rim sits inside the other.
      const big = U.r > V.r ? U : V, little = big === U ? V : U;
      if (dist(big, little) + little.r > big.r + 1e-9) continue;
      // The chain circle touching both rims in direction th from little's centre.
      const circleAt = (th) => {
        const ux = Math.cos(th), uy = Math.sin(th);
        const wx = little.x - big.x, wy = little.y - big.y;
        // |w + (little.r + p) u| = big.r - p, solved for p.
        const wu = wx * ux + wy * uy, ww = wx * wx + wy * wy;
        const p = (big.r * big.r - ww - 2 * little.r * wu - little.r * little.r) /
          (2 * (wu + little.r + big.r));
        return { x: little.x + (little.r + p) * ux, y: little.y + (little.r + p) * uy, r: p };
      };
      for (const from of [0, 0.7, 2.2, 4.4]) {
        let th = from;
        const first = circleAt(from);
        let cur = first;
        for (let i = 0; i < n; i++) {
          let lo = th + 1e-9, hi = th + Math.PI * 1.999;
          // The next tangent circle: the first sign change going round.
          const f = (x) => { const c = circleAt(x); return dist(c, cur) - c.r - cur.r; };
          let prev = lo, found = false;
          for (let k = 1; k <= 2000; k++) {
            const x = th + (k / 2000) * Math.PI * 1.999;
            if (f(x) >= 0) { lo = prev; hi = x; found = true; break; }
            prev = x;
          }
          if (!found) { bad++; break; }
          for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
          th = hi;
          cur = circleAt(th);
        }
        runs++;
        if (!sameCircle(cur, first, 1e-6) || !close(th - from, TAU, 1e-6)) bad++;
      }
    }
  }
  check(`non-concentric rims: a chain built from any start closes (${runs})`, runs > 20 && bad === 0, `${bad} of ${runs}`);
}

// The page's proof, step by step, for two circles on the line y = 0.
const power = (p, c) => dist(p, c) ** 2 - c.r * c.r;
function limitPoints(c1, c2) {
  // Radical axis x = a; the circles centred (a, k) orthogonal to both all pass
  // through (a +- t, 0) where t is the tangent length from (a, 0).
  const d = c2.x - c1.x;
  const a = c1.x + (d * d + c1.r * c1.r - c2.r * c2.r) / (2 * d);
  const t = Math.sqrt(power({ x: a, y: 0 }, c1));
  return { a, t, p: [{ x: a - t, y: 0 }, { x: a + t, y: 0 }] };
}
function disjointPair(nested) {
  const r1 = between(20, 100);
  const c1 = { x: between(-100, 100), y: 0, r: r1 };
  if (nested) {
    const r2 = between(2, r1 * 0.8);
    const off = between(0.5, (r1 - r2) * 0.95) * (random() < 0.5 ? -1 : 1);
    return [c1, { x: c1.x + off, y: 0, r: r2 }];
  }
  const r2 = between(5, 100);
  return [c1, { x: c1.x + r1 + r2 + between(1, 150), y: 0, r: r2 }];
}

{
  // Claim: any two non-intersecting circles can be inverted into concentric ones.
  let bad = 0;
  for (let t = 0; t < 4000; t++) {
    const [c1, c2] = disjointPair(t % 2 === 0);
    const L = limitPoints(c1, c2);
    for (const p of L.p) {
      const m = { x: p.x, y: p.y, r: 50 };
      const u = C.invert(m, c1), v = C.invert(m, c2);
      if (u.kind !== "circle" || v.kind !== "circle" || dist(u, v) > 1e-6 * Math.max(1, u.r, v.r)) bad++;
    }
  }
  check("two disjoint circles, nested or apart, invert to concentric ones", bad === 0, String(bad));
  // Touching circles do not: inverting at the touch point gives two parallels.
  const u = C.invert({ x: 0, y: 0, r: 10 }, { x: -5, y: 0, r: 5 });
  const v = C.invert({ x: 0, y: 0, r: 10 }, { x: 8, y: 0, r: 8 });
  check("touching circles only become parallel lines", u.kind === "line" && v.kind === "line" && Math.abs(u.ny) + Math.abs(v.ny) < 1e-12);
  const tl = limitPoints({ x: 0, y: 0, r: 30 }, { x: 50, y: 0, r: 20 });
  check("and their two limit points merge", tl.t < 1e-5);
}

{
  // Radical axis: equal tangents; circle centred there is orthogonal to both;
  // any two of those meet at the limit points; inverting there gives two lines
  // through the image T' of the other point, which centres both circles.
  let tangents = 0, ortho = 0, meet = 0, lines = 0;
  for (let t = 0; t < 2000; t++) {
    const [c1, c2] = disjointPair(false);
    const L = limitPoints(c1, c2);
    const ks = [between(-200, -1), between(1, 200)];
    const gs = ks.map((k) => {
      const at = { x: L.a, y: k };
      if (!close(power(at, c1), power(at, c2), 1e-8)) tangents++;
      const g = { x: L.a, y: k, r: Math.sqrt(power(at, c1)) };
      for (const c of [c1, c2]) if (!close(dist(g, c) ** 2, g.r * g.r + c.r * c.r, 1e-8)) ortho++;
      for (const p of L.p) if (!close(dist(p, g), g.r, 1e-8)) meet++;
      return g;
    });
    const m = { x: L.p[0].x, y: 0, r: 60 };
    const images = gs.map((g) => C.invert(m, g));
    const T = invertPoint(m, L.p[1]);
    for (const l of images) if (l.kind !== "line" || offImage(l, T) > 1e-5) lines++;
    for (const c of [c1, c2]) if (dist(C.invert(m, c), T) > 1e-5) lines++;
  }
  check("radical axis points have equal tangents", tangents === 0, String(tangents));
  check("the circle of tangent radius is orthogonal to both", ortho === 0, String(ortho));
  check("any two such circles meet, at the same two points", meet === 0, String(meet));
  check("inverting there: two lines through T', both circles centred at T'", lines === 0, String(lines));
}

{
  // Claim: inversion centred in the ring between nested circles separates them.
  let bad = 0, kept = 0;
  for (let t = 0; t < 4000; t++) {
    const [c1, c2] = disjointPair(true);
    let p;
    do p = { x: c1.x + between(-c1.r, c1.r), y: between(-c1.r, c1.r) };
    while (!(dist(p, c1) < c1.r - 0.5 && dist(p, c2) > c2.r + 0.5));
    const m = { x: p.x, y: p.y, r: 40 };
    const u = C.invert(m, c1), v = C.invert(m, c2);
    if (!(dist(u, v) > u.r + v.r)) bad++;
    // And a centre outside the ring leaves them nested.
    const q = { x: c1.x + c1.r + between(1, 100), y: between(-50, 50), r: 40 };
    const a = C.invert(q, c1), b = C.invert(q, c2);
    if (!(dist(a, b) + Math.min(a.r, b.r) < Math.max(a.r, b.r))) kept++;
  }
  check("a centre in the ring separates nested circles", bad === 0, String(bad));
  check("a centre outside leaves them nested", kept === 0, String(kept));
}

/* ------------------------------------------------- 4. degenerate positions */

const finiteImage = (v) => v === null || Object.values(v).every((x) => typeof x === "string" || Number.isFinite(x));
const allFinite = (s) => {
  const d = C.compute(s);
  return [d.outer, d.inner, ...d.chain].every(finiteImage) &&
    [d.images.outer, d.images.inner, ...d.images.chain].every(finiteImage);
};
const say = (s) => C.describe(s, C.compute(s));
const at = (s, k, x) => C.withPoint(s, k, { x, y: 225 });

{
  const s = C.start();
  check("opening: outside the ring, nested images", C.compute(s).place === "outside" && /one reflected rim is inside the other/.test(say(s)));
  const flat = at(s, "A", s.C.x);
  check("A on C: no ring", C.compute(flat).place === "flat" && /shrunk to a point/.test(say(flat)) && allFinite(flat));
  const none = at(s, "R", s.O.x);
  check("R on O: no mirror", C.compute(none).place === "nomirror" && C.compute(none).images.outer === null && /no size/.test(say(none)) && allFinite(none));
  check("both at once", allFinite(at(flat, "R", s.O.x)));
  const centred = at(s, "O", s.C.x);
  const dc = C.compute(centred);
  check("O at C: concentric images", dc.place === "centred" && dist(dc.images.outer, dc.images.inner) < 1e-9 && imageChainBad(centred) < 1e-9);
  const onOuter = at(s, "O", s.C.x - 50);
  const d1 = C.compute(onOuter);
  check("O on the outer rim: a line", d1.place === "onOuter" && d1.images.outer.kind === "line" && /outer rim/.test(say(onOuter)));
  check("and the chain still touches the line", imageChainBad(onOuter) < 1e-8, String(imageChainBad(onOuter)));
  const onInner = at(s, "O", s.C.x + C.ring(s).inner.r);
  const d2 = C.compute(onInner);
  check("O on the inner rim: a line", d2.place === "onInner" && d2.images.inner.kind === "line" && imageChainBad(onInner) < 1e-8);
  // N = 5, frame 0: circle 0 sits on the axis to the right of C.
  const rn = C.ring(s).chain[0].r;
  const mid = at(s, "O", s.C.x + 50 - rn);
  const dm = C.compute(mid);
  check("O inside a chain circle: said so", dm.place === "ring" && dm.holds.join() === "0" && /surrounds the others/.test(say(mid)));
  const im = dm.images;
  check("the rims then lie side by side", dist(im.outer, im.inner) > im.outer.r + im.inner.r);
  const c0 = im.chain[0];
  check("and that image surrounds the other images", im.chain.slice(1).concat(im.outer, im.inner).every((v) => dist(v, c0) + v.r <= c0.r + 1e-6));
  // A turned chain: O on a chain circle away from both rims.
  const turned = Object.assign({}, s, { angle: 0.2 });
  const c = C.ring(turned).chain[0];
  const edge = at(turned, "O", c.x - Math.sqrt(c.r * c.r - (c.y - 225) ** 2));
  const de = C.compute(edge);
  check("O on a chain circle: that image is a line", de.on.join() === "0" && de.images.chain[0].kind === "line" && /on a chain circle/.test(say(edge)), JSON.stringify([de.on, de.place]));
  check("and the other circles still touch it", imageChainBad(edge) < 1e-6, String(imageChainBad(edge)));
  const near = at(s, "O", s.C.x - 50.01);
  const dn = C.compute(near);
  check("a near miss is not called a line", dn.place === "outside" && dn.images.outer.kind === "circle" && dn.nearly && /only looks straight/.test(say(near)) && !/is on the/.test(say(near)));
  check("while animating, no flickering extra sentence", /turning\.$/.test(say(C.withAnimate(mid, true))));
}

{
  // Collisions of every pair of points, at every N: nothing breaks.
  let bad = 0;
  for (let n = 3; n <= 40; n++) {
    for (const a of C.NAMES) for (const b of C.NAMES) {
      let s = C.withCount(C.start(), n);
      s = at(s, a, s[b].x);
      if (!allFinite(s) || /NaN|undefined|Infinity/.test(say(s))) bad++;
    }
  }
  // Every half unit of O, where it passes the rims and chain circles.
  for (let x = C.EDGE; x <= 588; x += 0.5) {
    const s = at(C.start(), "O", x);
    if (!allFinite(s) || /NaN|undefined/.test(say(s))) bad++;
  }
  check("coincident points and every position of O: finite, readable", bad === 0, String(bad));
  const s = C.start();
  const t = C.withPoint(s, "O", { x: 100, y: 0 });
  check("positions are not changed in place", s.O.x === 60 && t.O.x === 100 && t.explored && t.moves === 1);
  check("position survives JSON", JSON.stringify(JSON.parse(JSON.stringify(t))) === JSON.stringify(t));
  equal("circle or circles", [C.countWord(1), C.countWord(5)], ["circle", "circles"]);
}

done("steiner-porism");
