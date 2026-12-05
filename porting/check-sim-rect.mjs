#!/usr/bin/env node
"use strict";

/*
 * Logic test for sim-rect/sim-rect-core.js.
 *
 *   node porting/check-sim-rect.mjs
 *
 * 1. A second transcription of SimRectCanvas (init, UpdateRect1, UpdateRect2,
 *    both UpdateSecondRect methods with CTKMoveableDoub's circle gliding,
 *    SqueezeR, UpdateSecondCenter, FindCenter and its two branches, with
 *    GeoSDoub.Intersect, Rotate, ComputeSignedAngle, FindCircumcenter and
 *    IntersectCircles) works on eight bare points and is compared with the core
 *    over sweeps of corners, targets, turns and sizes, and over long random
 *    sessions mixing all the moves.
 * 2. Where the applet and the core are meant to differ, the difference is
 *    shown: the 180-degree flicker after a big corner crosses the centre, and
 *    the places where the applet's construction finds no point at all.
 * 3. Every claim on the cut-the-knot page is tested, including the ones that
 *    need a correction: equal rectangles shifted sideways have no common point;
 *    equal unsigned ratios do not by themselves force P = Q; the four circles
 *    are one per corner whichever pair of sides one starts from; equal
 *    inclination of the sides is not enough for a mirrored copy.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sim-rect/sim-rect-core.js", "SimRectCore");
const PI = Math.PI;
const rand = rng(20261205);
const between = (a, b) => a + (b - a) * rand();
const hyp = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (p, q, e = 1e-6) => !!p && !!q && hyp(p, q) <= e;

/* ------------------------------------------------------------------------- *
 * The applet, transcribed a second time. Nothing here calls the core.
 * ------------------------------------------------------------------------- */
const Ref = (() => {
  const P = (x, y) => ({ x, y });
  const dist = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
  const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);

  function intersect(p0, p1, p2, p3) {
    const a = p0.y - p1.y, b = p1.x - p0.x, c = p0.x * p1.y - p0.y * p1.x;
    const d = p2.y - p3.y, e = p3.x - p2.x, f = p2.x * p3.y - p2.y * p3.x;
    const nx = b * f - e * c, ny = c * d - f * a, det = a * e - d * b;
    if (Math.abs(det) < 1) return P(NaN, NaN);
    return P(nx / det, ny / det);
  }
  function rotate(o, p, t, s) {
    const c = Math.cos(t), n = Math.sin(t);
    return P(o.x + c * (p.x - o.x) - s * n * (p.y - o.y), o.y + s * n * (p.x - o.x) + c * (p.y - o.y));
  }
  function signedAngle(o, p, q) {
    const cos = (sq(o, p) + sq(o, q) - sq(p, q)) / 2 / dist(o, p) / dist(o, q);
    const orient = q.x * (o.y - p.y) + q.y * (p.x - o.x) + (o.x * p.y - p.x * o.y) > 0 ? 1 : -1;
    const t = Math.acos(cos); // NaN when rounding pushes |cos| past 1, as in Java
    // (the applet's "return PI" branch tests |p - o|^2 < 0 and can never run)
    return orient === 1 ? t : -t;
  }
  function circumcenter(a, b, c) {
    const m = P((a.x + b.x) / 2, (a.y + b.y) / 2), n = P((b.x + c.x) / 2, (b.y + c.y) / 2);
    return intersect(m, P(m.x + b.y - a.y, m.y - (b.x - a.x)), n, P(n.x + c.y - b.y, n.y - (c.x - b.x)));
  }
  function circle(a, b, c) {
    const o = circumcenter(a, b, c);
    return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }
  function circlesMeet(c0, c1) {
    const solve = (u, v) => { // u is the coordinate with the bigger separation
      const w = u === "x" ? "y" : "x";
      const m = -(c0[w] - c1[w]) / (c0[u] - c1[u]);
      const q = (c0.x * c0.x - c1.x * c1.x + c0.y * c0.y - c1.y * c1.y - c0.r * c0.r + c1.r * c1.r) / 2 /
        (c0[u] - c1[u]);
      const d = q - c0[u], A = m * m + 1, B = m * d - c0[w], K = d * d + c0[w] * c0[w] - c0.r * c0.r;
      const D = B * B - A * K;
      if (D < 0) return null;
      return [(-B + Math.sqrt(D)) / A, (-B - Math.sqrt(D)) / A].map((t) => {
        const o = {};
        o[u] = m * t + q;
        o[w] = t;
        return P(o.x, o.y);
      });
    };
    if (Math.abs(c0.x - c1.x) > 1) return solve("x");
    if (Math.abs(c0.y - c1.y) > 1) return solve("y");
    return [P(c0.x, c0.y), P(c0.x, c0.y)];
  }

  /** CTKMoveableDoub.SetLocation of a point gliding on the circle (m_Fixed 3). */
  function glide(p, x, y, con) {
    const d = Math.sqrt((x - con.x) ** 2 + (y - con.y) ** 2);
    p.x = ((x - con.x) * con.r) / d + con.x;
    p.y = ((y - con.y) * con.r) / d + con.y;
  }

  function init(width, height) {
    let cx = Math.trunc(width / 2), cy = Math.trunc(height / 2);
    const center = P(cx, cy);
    let w = Math.trunc(width / 3), h = Math.trunc(height / 3);
    const quad = () => [P(cx - w, cy - h), P(cx - w, cy + h), P(cx + w, cy + h), P(cx + w, cy - h)];
    const big = quad();
    w *= 0.6;
    h *= 0.6;
    cx += 20;
    cy += 20;
    const small = quad();
    const con = { x: (small[0].x + small[2].x) / 2, y: (small[0].y + small[2].y) / 2,
      r: dist(small[0], small[2]) / 2 };
    return { width, height, center, big, small, con, sc: P(cx, cy), K: 0.6 };
  }

  /** mouseDragged on big corner i: UpdateRect1 then UpdateSecondRect(S7 K, S9 K). */
  function dragBig(s, i, m) {
    const cx = s.width / 2, cy = s.height / 2;
    const sel = s.big[i];
    sel.x = m.x;
    sel.y = m.y;
    const left = i < 2, top = i === 0 || i === 3;
    const S7 = left ? cx - sel.x : sel.x - cx, S9 = top ? cy - sel.y : sel.y - cy;
    const at = [[cx - S7, cy - S9], [cx - S7, cy + S9], [cx + S7, cy + S9], [cx + S7, cy - S9]];
    at.forEach(([x, y], j) => { if (j !== i) { s.big[j].x = x; s.big[j].y = y; } });
    secondRect(s, S7 * s.K, S9 * s.K);
  }

  function secondRect(s, a, b) {
    const q = s.small;
    const mid = P((q[2].x + q[3].x) / 2, (q[2].y + q[3].y) / 2);
    const angle = signedAngle(s.sc, P(s.sc.x + 200, s.sc.y), mid);
    [[-a, -b], [-a, b], [a, b], [a, -b]].forEach(([u, v], j) => glide(q[j], s.sc.x + u, s.sc.y + v, s.con));
    if (Number.isNaN(angle) || Math.abs(angle) < 0.1 || Math.abs(PI - angle) < 0.1 ||
        Math.abs(PI + angle) < 0.1) return;
    for (let j = 0; j < 4; j++) {
      const t = rotate(s.sc, q[j], angle, 1);
      glide(q[j], t.x, t.y, s.con);
    }
  }

  /** mouseDragged on small corner i (it stays on the circle; the rest follow). */
  function dragSmall(s, i, m) {
    const q = s.small;
    glide(q[i], m.x, m.y, s.con);
    const x2 = 2 * s.sc.x, y2 = 2 * s.sc.y;
    const t = signedAngle(s.big[1], s.big[0], s.big[3]);
    const redefine = (p, o, ang, sign) => {
      const u = rotate(p, o, ang, sign), v = rotate(o, p, PI / 2 - ang, -sign);
      return intersect(p, u, o, v);
    };
    const set = (j, p) => { q[j].x = p.x; q[j].y = p.y; };
    const opposite = (i + 2) % 4;
    set(opposite, P(x2 - q[i].x, y2 - q[i].y));
    if (i === 0 || i === 2) {
      set(1, redefine(q[0], q[2], t, 1));
      set(3, redefine(q[0], q[2], PI / 2 - t, -1));
    } else {
      set(0, redefine(q[1], q[3], t, -1));
      set(2, redefine(q[1], q[3], PI / 2 - t, 1));
    }
  }

  /** mouseDragged on the small rectangle: translate, then UpdateSecondCenter. */
  function slide(s, dx, dy) {
    for (const p of s.small) { p.x += dx; p.y += dy; }
    const x = (s.small[0].x + s.small[2].x) / 2, y = (s.small[0].y + s.small[2].y) / 2;
    s.sc.x = x; s.sc.y = y; s.con.x = x; s.con.y = y;
  }

  /** The scrollbar: K = value/100, UpdateSecondRect(), SqueezeR. */
  function scroll(s, value) {
    s.K = value / 100;
    s.con.r = (dist(s.big[0], s.big[2]) / 2) * s.K;
    for (const p of s.small) {
      const d = dist(p, s.con);
      p.x = s.con.x + ((p.x - s.con.x) / d) * s.con.r;
      p.y = s.con.y + ((p.y - s.con.y) / d) * s.con.r;
    }
  }

  function findCenter(s) {
    const A = s.big, Z = s.small;
    const valid = (p) => !!p && !Number.isNaN(p.x) && !Number.isNaN(p.y);
    const parallel = () => {
      const found = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const p = intersect(A[i], Z[i], A[j], Z[j]);
        if (valid(p)) found.push(p);
      }
      if (!found.length) return { point: null, circles: null };
      return { point: P(found.reduce((t, p) => t + p.x, 0) / found.length,
        found.reduce((t, p) => t + p.y, 0) / found.length), circles: null };
    };
    if (Math.abs(Z[1].y - Z[2].y) < 1) return parallel();
    const X = intersect(A[0], A[3], Z[0], Z[3]);
    if (!valid(X)) return parallel();
    const circles = [circle(A[0], Z[0], X), null, null, circle(A[3], Z[3], X)];
    const two = circlesMeet(circles[0], circles[3]);
    if (!two) return { point: null, circles: null, threw: true };
    const p = dist(two[0], X) < 0.1 ? two[1] : two[0];
    circles[1] = circle(A[1], Z[1], p);
    circles[2] = circle(A[2], Z[2], p);
    return { point: p, circles, X };
  }

  return { P, dist, intersect, circle, init, dragBig, dragSmall, slide, scroll, findCenter };
})();

/** The eight corners of the applet and of the core agree. */
function same(ref, s, eps = 1e-6) {
  const d = C.compute(s);
  return ref.big.every((p, i) => close(p, d.big[i], eps)) && ref.small.every((p, i) => close(p, d.small[i], eps));
}
const worst = (ref, s) => {
  const d = C.compute(s);
  return Math.max(...ref.big.map((p, i) => hyp(p, d.big[i])), ...ref.small.map((p, i) => hyp(p, d.small[i])));
};
const fresh = () => Ref.init(C.VIEW.width, C.VIEW.height);

/* ------------------------------------------------------- 1. start and range */

{
  const s = C.start();
  check("the opening picture is SimRectCanvas.init", same(fresh(), s, 1e-9));
  equal("slider starts at 60, circles and lines off", [s.k, s.showCircles, s.extendLines], [60, false, false]);
  equal("scrollbar range is 10..100", [C.setK(s, -5).k, C.setK(s, 10).k, C.setK(s, 100).k, C.setK(s, 400).k],
    [10, 10, 100, 100]);
  check("opening centre of similitude is (350, 245)", close(C.compute(s).point, { x: 350, y: 245 }, 1e-9));
  check("not explored until something is done", C.result(s) === null && C.result(C.setK(s, 50)) === "done");
  const frozen = JSON.stringify(s);
  C.dragBig(s, 0, { x: 50, y: 50 }); C.turnSmall(s, 1, { x: 10, y: 10 });
  C.moveSmall(s, { x: 1, y: 1 }); C.setK(s, 20); C.withOption(s, "showCircles", true);
  check("moves do not change the position they are given", JSON.stringify(s) === frozen);
  check("junk is refused", C.dragBig(s, 7, { x: 1, y: 1 }) === s && C.moveSmall(s, { x: NaN, y: 0 }) === s &&
    C.turnSmall(s, 0, { x: s.x, y: s.y }) === s && C.setK(s, NaN) === s && C.withOption(s, "k", 1) === s);
}

/* ------------------------------------------- 2. the moves, applet vs core */

{
  let bad = 0, n = 0;
  for (let i = 0; i < 4; i++) {
    for (let deg = -179; deg <= 180; deg += 1) {
      const ref = fresh(); const s = C.start();
      const m = { x: s.x + 90 * Math.cos((deg * PI) / 180 + 0.001), y: s.y + 90 * Math.sin((deg * PI) / 180 + 0.001) };
      Ref.dragSmall(ref, i, m);
      const t = C.turnSmall(s, i, m);
      n++;
      if (!same(ref, t)) bad++;
    }
  }
  check(`dragging each small corner all round (${n} drags)`, bad === 0, `${bad} differ`);
}

{
  let bad = 0, n = 0, max = 0;
  for (let k = 10; k <= 100; k++) {
    for (const deg of [0, 17, 90, 133, 179, 180, -45, -90]) {
      const ref = fresh(); let s = C.start();
      if (deg) {
        const rest = Math.atan2(-1 * 130, -1 * 200);
        const m = { x: s.x + 80 * Math.cos(rest + (deg * PI) / 180), y: s.y + 80 * Math.sin(rest + (deg * PI) / 180) };
        Ref.dragSmall(ref, 0, m); s = C.turnSmall(s, 0, m);
      }
      Ref.scroll(ref, k); s = C.setK(s, k);
      n++; max = Math.max(max, worst(ref, s));
      if (!same(ref, s)) bad++;
    }
  }
  check(`every slider value at eight turns (${n} cases)`, bad === 0, `${bad} differ, ${max}`);
}

{
  // Big corners to a grid of places in their own quadrant, from several turns.
  let bad = 0, n = 0;
  for (let i = 0; i < 4; i++) {
    for (const deg of [0, 3, 5.7, 5.8, 30, 90, 150, 174.2, 174.4, 180, -4, -60, -178]) {
      for (let a = 12; a <= 290; a += 23) {
        for (let b = 12; b <= 186; b += 19) {
          const ref = fresh(); let s = C.start();
          if (deg) {
            const rest = Math.atan2(C.SIGNS[2][1] * 130, C.SIGNS[2][0] * 200);
            const m = { x: s.x + 80 * Math.cos(rest + (deg * PI) / 180), y: s.y + 80 * Math.sin(rest + (deg * PI) / 180) };
            Ref.dragSmall(ref, 2, m); s = C.turnSmall(s, 2, m);
          }
          const m = { x: 300 + C.SIGNS[i][0] * a, y: 195 + C.SIGNS[i][1] * b };
          Ref.dragBig(ref, i, m); s = C.dragBig(s, i, m);
          n++;
          // A turn of exactly 180 degrees can come out of Math.acos as NaN: same outcome.
          if (!same(ref, s)) bad++;
        }
      }
    }
  }
  check(`dragging each big corner over a grid from 13 turns (${n} drags)`, bad === 0, `${bad} differ`);
}

{
  let s = C.start();
  s = C.turnSmall(s, 2, { x: s.x, y: s.y + 100 });
  const before = s.theta;
  check("a turn well away from 0 and 180 survives a big drag", C.dragBig(s, 2, { x: 450, y: 300 }).theta === before);
  check("a turn within 0.1 rad of 0 is dropped", C.dragBig(C.rotate(C.start(), 0.099), 2, { x: 450, y: 300 }).theta === 0);
  check("a turn just over 0.1 rad is kept", C.dragBig(C.rotate(C.start(), 0.101), 2, { x: 450, y: 300 }).theta !== 0);
  check("a half turn is dropped too (applet quirk, kept)",
    C.dragBig(C.rotate(C.start(), PI - 0.05), 2, { x: 450, y: 300 }).theta === 0);
  const grown = C.dragBig(C.start(), 2, { x: 592, y: 382 });
  check("a big drag keeps the copy's half diagonal, not the slider ratio",
    Math.abs(grown.r - C.start().r) < 1e-12 && grown.k === 60 && Math.abs(C.ratio(grown) - 0.6) > 0.1);
  const tiny = C.dragBig(C.start(), 0, { x: 300, y: 195 });
  check("a corner dragged to the centre stops short of it", Math.abs(tiny.w) === C.MIN_HALF && Math.abs(tiny.h) === C.MIN_HALF);
  check("a shrunk big rectangle can be smaller than its 'small' copy", C.ratio(tiny) > 1);
}

{
  // Long random sessions of all four moves; big corners stay in their quadrant.
  let bad = 0, n = 0, max = 0;
  for (let run = 0; run < 400; run++) {
    const ref = fresh(); let s = C.start();
    for (let step = 0; step < 60; step++) {
      const what = Math.floor(rand() * 4), i = Math.floor(rand() * 4);
      if (what === 0) {
        const m = { x: 300 + C.SIGNS[i][0] * between(60, 290), y: 195 + C.SIGNS[i][1] * between(50, 185) };
        Ref.dragBig(ref, i, m); s = C.dragBig(s, i, m);
      } else if (what === 1) {
        const m = { x: between(0, 600), y: between(0, 390) };
        Ref.dragSmall(ref, i, m); s = C.turnSmall(s, i, m);
      } else if (what === 2) {
        const to = { x: between(100, 500), y: between(60, 330) };
        Ref.slide(ref, to.x - s.x, to.y - s.y); s = C.moveSmall(s, to);
      } else {
        const k = 10 + Math.floor(rand() * 91);
        Ref.scroll(ref, k); s = C.setK(s, k);
      }
      n++; max = Math.max(max, worst(ref, s));
      if (!same(ref, s, 1e-5)) { bad++; break; }
    }
  }
  check(`random sessions of all moves (${n} steps)`, bad === 0, `${bad} sessions differ, worst ${max}`);
}

{
  // The applet reads the copy's turn from the middle of side C'D'. Once the big
  // rectangle is mirrored that is 180 degrees off, so a turned copy flips on
  // every further mouse event. The core keeps the turn.
  const ref = fresh(); let s = C.start();
  const m = { x: s.x, y: s.y + 100 };
  Ref.dragSmall(ref, 2, m); s = C.turnSmall(s, 2, m);
  const cross = { x: 180, y: 300 }; // corner C taken left of the centre
  Ref.dragBig(ref, 2, cross); s = C.dragBig(s, 2, cross);
  check("crossing the centre: applet and core agree on the first event", same(ref, s));
  const first = ref.small.map((p) => ({ ...p }));
  Ref.dragBig(ref, 2, cross);
  const flipped = ref.small.every((p, i) => close(p, { x: 2 * s.x - first[i].x, y: 2 * s.y - first[i].y }, 1e-6));
  check("applet quirk: the second identical event turns the copy by 180 degrees", flipped);
  const again = C.dragBig(s, 2, cross);
  check("core: an identical event changes nothing", C.compute(again).small.every((p, i) => close(p, first[i])));
  check("mirrored big rectangle still gives a directly similar copy",
    C.compute(s).small.every((p, i) => close(p, C.image(s, C.compute(s).big[i]))) && s.w < 0);
}

/* ----------------------------------------- 3. the point: applet construction */

function randomState(options = {}) {
  let s = C.start();
  s.w = between(60, 280) * (options.mirror && rand() < 0.3 ? -1 : 1);
  s.h = between(40, 180) * (options.mirror && rand() < 0.3 ? -1 : 1);
  s = C.setK(s, options.k || 10 + Math.floor(rand() * 86));
  s = C.rotate(s, between(-PI, PI));
  s = C.moveSmall(s, { x: between(150, 450), y: between(100, 290) });
  return s;
}
const eight = (s) => {
  const d = C.compute(s);
  return { big: d.big, small: d.small };
};

{
  let n = 0, bad = 0, badCircle = 0, skipped = 0;
  for (let t = 0; t < 20000; t++) {
    const s = randomState({ mirror: true });
    const d = C.compute(s);
    const a = Ref.findCenter(eight(s));
    // Away from the applet's own thresholds, where its two circles are well conditioned.
    if (d.parallel || Math.abs(Math.sin(s.theta)) < 0.15 || !a.point ||
        Math.min(...d.big.map((p, i) => Math.min(hyp(p, d.point), hyp(d.small[i], a.X)))) < 3 ||
        hyp(a.X, d.point) < 3) { skipped++; continue; }
    n++;
    if (!close(a.point, d.point, 1e-3)) bad++;
    if (!a.circles.every((c, i) => d.circles[i] && close(c, d.circles[i], 1e-2) &&
        Math.abs(c.r - d.circles[i].r) < 1e-2)) badCircle++;
  }
  check(`the applet's circle construction finds the same point (${n} cases, ${skipped} near its limits)`, n > 12000 && bad === 0, `${bad} differ`);
  check("and the same four circles", badCircle === 0, `${badCircle} differ`);
}

{
  let n = 0, bad = 0;
  for (let k = 10; k <= 99; k++) {
    for (const theta of [0, PI]) {
      for (const x of [180, 260, 300, 330, 420]) {
        for (const y of [120, 195, 215, 290]) {
          let s = C.setK(C.start(), k);
          s = C.moveSmall(C.rotate(s, theta), { x, y });
          const d = C.compute(s), a = Ref.findCenter(eight(s));
          n++;
          // All four lines AA' etc. collapse only when the point is a shared corner pattern.
          if (a.point ? !close(a.point, d.point, 1e-5) : x !== 300 || y !== 195) bad++;
          if (d.circles !== null || !d.parallel) bad++;
        }
      }
    }
  }
  check(`parallel and half-turned copies: the lines AA', BB' meet at the same point (${n} cases)`, bad === 0, `${bad} differ`);
}

{
  // Where the applet's drawing fails, the point still exists and the core shows it.
  const onCorner = { ...C.start() };
  const corner = C.bigCorners(onCorner)[0];
  onCorner.theta = 0.7;
  const at = C.image({ ...onCorner, x: 0, y: 0 }, corner);
  onCorner.x = corner.x - at.x; onCorner.y = corner.y - at.y; // A' lands on A
  const d = C.compute(onCorner);
  check("A' on A: the common point is A", close(d.point, corner, 1e-8));
  const a = Ref.findCenter(eight(onCorner));
  check("applet quirk: with A' on A its construction yields nothing", !a.point || Number.isNaN(a.point.x));
  check("core: that corner's circle is dropped and no number is NaN",
    d.circles[0] === null && d.circles.slice(1).every((c) => c && Number.isFinite(c.r)));
  let s = C.setK(C.start(), 100);
  s = C.rotate(s, 0.002);
  const near = C.compute(s), b = Ref.findCenter(eight(s));
  check("nearly translated equal rectangles: the point is real but far away",
    near.kind === "point" && !near.onBoard && hyp(near.point, C.O) > 5000 && near.parallel);
  check("applet: its nearly-parallel shortcut only approximates that far point",
    !b.point || !close(b.point, near.point, 1));
}

/* ------------------------------------------------ 4. the claims on the page */

{
  // A smaller copy lying inside: one of its points sits on its own twin.
  let n = 0, bad = 0, same_ = 0;
  for (let t = 0; t < 200000; t++) {
    const s = randomState({ mirror: true });
    const d = C.compute(s);
    if (d.nested && d.ratio < 1) { n++; if (!d.pointInside || !C.inBig(s, d.point)) bad++; }
    if (d.pointInside !== C.inBig(s, d.point)) {
      if (Math.min(Math.abs(Math.abs(d.point.x - 300) - Math.abs(s.w)), Math.abs(Math.abs(d.point.y - 195) - Math.abs(s.h))) > 1e-5) same_++;
    }
  }
  check(`claim: a copy inside the big rectangle has a point on its twin (${n} nested cases)`, n > 5000 && bad === 0, `${bad} fail`);
  check("P lies in the copy exactly when it lies in the big rectangle (200000 cases)", same_ === 0, `${same_}`);
}

{
  let bad = 0, badIter = 0;
  for (let t = 0; t < 5000; t++) {
    const s = randomState({ mirror: true });
    const d = C.compute(s);
    if (!close(C.image(s, d.point), d.point, 1e-6)) bad++;
    // Uniqueness: any other point is moved by at least (1 - k) times its distance from P.
    const q = { x: between(-500, 1100), y: between(-500, 900) };
    if (hyp(C.image(s, q), q) < (1 - d.ratio) * hyp(q, d.point) - 1e-6) bad++;
    if (d.ratio < 0.9) {
      let z = { x: 0, y: 0 };
      for (let i = 0; i < 300; i++) z = C.image(s, z);
      if (!close(z, d.point, 1e-6)) badIter++;
    }
  }
  check("claim: the point is its own twin, and the only one when sizes differ", bad === 0, `${bad}`);
  check("map inside map inside map closes down on P", badIter === 0, `${badIter}`);
}

{
  // Parallel sides: P is on all four lines AA', BB', CC', DD' and divides them in the signed ratio.
  let bad = 0;
  for (let t = 0; t < 4000; t++) {
    let s = randomState({ k: 10 + Math.floor(rand() * 89), mirror: true });
    s.theta = rand() < 0.5 ? 0 : PI;
    const d = C.compute(s);
    const signed = (s.theta === 0 ? 1 : -1) * d.ratio;
    d.big.forEach((A, i) => {
      const u = { x: A.x - d.point.x, y: A.y - d.point.y };
      const v = { x: d.small[i].x - d.point.x, y: d.small[i].y - d.point.y };
      if (Math.hypot(v.x - signed * u.x, v.y - signed * u.y) > 1e-6) bad++;
    });
  }
  check("claim: with parallel sides P is the centre of the homothety, on AA', BB', CC', DD'", bad === 0, `${bad}`);
}

{
  // The page's step from AP/A'P = AQ/A'Q to P = Q needs signed ratios.
  const A = { x: 0, y: 0 }, A1 = { x: 1, y: 0 };
  const P = { x: 2, y: 0 }, Q = { x: 2 / 3, y: 0 };
  check("correction: two different points of line AA' have the same unsigned ratio",
    Math.abs(hyp(A, P) / hyp(A1, P) - 2) < 1e-12 && Math.abs(hyp(A, Q) / hyp(A1, Q) - 2) < 1e-12 && !close(P, Q, 0.1));
  // And "AA', BB' intersect at a finite point P" fails when they are one line.
  let s = C.setK(C.start(), 50);
  s = C.moveSmall(s, { x: 200, y: 195 + 0 });
  s = C.moveSmall(s, { x: 200, y: 195 + 65 }); // bottom sides on one line
  const d = C.compute(s);
  const flat = [d.big[1], d.big[2], d.small[1], d.small[2]].every((p) => Math.abs(p.y - d.big[1].y) < 1e-9);
  const lineBB = Math.abs(d.small[1].y - d.big[1].y) < 1e-9;
  check("correction: when A'B' lies along AB the two lines to the corners can coincide",
    flat && lineBB && Math.abs(d.point.y - d.big[1].y) < 1e-9);
}

{
  // Turned copies: spiral similarity, and exactly four circles whichever sides are used.
  let bad = 0, badChord = 0, badPair = 0, n = 0, badAngle = 0;
  const line = (p, q, r, t) => {
    const a = q.x - p.x, b = q.y - p.y, c = t.x - r.x, e = t.y - r.y;
    const det = a * e - b * c;
    const u = ((r.x - p.x) * e - (r.y - p.y) * c) / det;
    return { x: p.x + u * a, y: p.y + u * b };
  };
  const on = (c, p) => Math.abs(hyp(c, p) - c.r) <= 1e-6 * Math.max(1, c.r);
  for (let t = 0; t < 4000; t++) {
    const s = randomState({ mirror: true });
    if (Math.abs(Math.sin(s.theta)) < 0.1) continue;
    const d = C.compute(s);
    if (!d.circles || d.circles.some((c) => !c)) continue;
    n++;
    d.circles.forEach((c, i) => {
      if (!on(c, d.point) || !on(c, d.big[i]) || !on(c, d.small[i])) bad++;
      if (Math.abs(c.r - hyp(d.big[i], d.small[i]) / (2 * Math.abs(Math.sin(s.theta)))) > 1e-6 * c.r) badChord++;
      // Both sides at corner i meet their images on the very same circle.
      for (const j of [(i + 1) % 4, (i + 3) % 4]) {
        if (!on(c, line(d.big[i], d.big[j], d.small[i], d.small[j]))) badPair++;
      }
    });
    d.big.forEach((A, i) => {
      const B = d.big[(i + 1) % 4], A1 = d.small[i], B1 = d.small[(i + 1) % 4];
      const turn = Math.atan2(B1.y - A1.y, B1.x - A1.x) - Math.atan2(B.y - A.y, B.x - A.x);
      if (Math.abs(C.normAngle(turn - s.theta)) > 1e-7) badAngle++;
    });
  }
  check(`claim: four circles pass through the common point (${n} cases)`, n > 3000 && bad === 0, `${bad}`);
  check("circle through A, A', P has radius AA' / (2 sin turn)", badChord === 0, `${badChord}`);
  check("correction: starting from another pair of sides gives the same four circles", badPair === 0, `${badPair}`);
  check("claim: every pair of matching sides is inclined at the same angle", badAngle === 0, `${badAngle}`);
}

{
  // Equal rectangles.
  const base = C.setK(C.start(), 100);
  check("claim: equal and half-turned is a point reflection", (() => {
    const s = C.moveSmall(C.rotate(base, PI), { x: 340, y: 235 });
    const d = C.compute(s);
    return close(d.point, { x: 320, y: 215 }, 1e-9) &&
      d.big.every((p, i) => close(d.small[i], { x: 640 - p.x, y: 430 - p.y }, 1e-9));
  })());
  const shifted = C.compute(base);
  check("claim: equal and parallel can be a translation", shifted.big.every((p, i) =>
    close(shifted.small[i], { x: p.x + 20, y: p.y + 20 }, 1e-9)));
  check("correction: a translation leaves no point on its twin", shifted.kind === "translation" && shifted.point === null && shifted.circles === null);
  check("applet: it then draws no point either", Ref.findCenter(eight(base)).point === null);
  const onTop = C.compute(C.moveSmall(base, C.O));
  check("coinciding rectangles: every point is its own twin", onTop.kind === "identity" && onTop.point === null && onTop.nested);
  let bad = 0;
  for (let deg = 1; deg < 360; deg++) {
    const s = C.moveSmall(C.rotate(base, (deg * PI) / 180), { x: 350, y: 170 });
    const d = C.compute(s);
    if (!d.point || d.big.some((p, i) => Math.abs(hyp(d.point, p) - hyp(d.point, d.small[i])) > 1e-6)) bad++;
  }
  check("claim: otherwise a rotation carries one equal rectangle onto the other (all whole degrees)", bad === 0, `${bad}`);
}

{
  // A mirrored copy: sides need not be equally inclined, and no spiral similarity fits.
  const d = C.compute(C.start());
  const mirrored = d.small.map((p) => ({ x: 640 - p.x, y: p.y }));
  const turn = (i) => {
    const j = (i + 1) % 4;
    return Math.atan2(mirrored[j].y - mirrored[i].y, mirrored[j].x - mirrored[i].x) -
      Math.atan2(d.big[j].y - d.big[i].y, d.big[j].x - d.big[i].x);
  };
  check("correction: for a flipped copy the matching sides turn by different angles",
    Math.abs(C.normAngle(turn(0) - turn(1))) > 3);
}

/* ------------------------------------------------- 5. degenerate and finite */

{
  let bad = 0, n = 0;
  const numbers = (v) => typeof v === "number" ? Number.isFinite(v)
    : v && typeof v === "object" ? Object.values(v).every(numbers) : true;
  for (const w of [-292, -8, 8, 200, 292]) {
    for (const h of [-187, -8, 8, 130, 187]) {
      for (const k of [10, 60, 100]) {
        for (const theta of [0, 1e-12, 1e-7, 0.005, PI / 2, PI - 1e-7, PI, -PI / 2]) {
          for (const at of [C.O, { x: 0, y: 0 }, { x: 600, y: 390 }, { x: 320, y: 215 }]) {
            let s = { ...C.start(), w, h };
            s = C.moveSmall(C.rotate(C.setK(s, k), theta), at);
            const d = C.compute(s);
            n++;
            if (!numbers(d) || !numbers(s)) bad++;
            if (d.point && !close(C.image(s, d.point), d.point, 1e-6 * Math.max(1, hyp(d.point, C.O)))) bad++;
          }
        }
      }
    }
  }
  check(`slivers, mirrors, equal sizes, off-board points: no NaN (${n} cases)`, bad === 0, `${bad}`);
  equal("clipLine: a horizontal line spans the board", C.clipLine({ x: 5, y: 7 }, { x: 6, y: 7 }),
    [{ x: 0, y: 7 }, { x: 600, y: 7 }]);
  check("clipLine: nothing for a doubled point or a line off the board",
    C.clipLine({ x: 1, y: 1 }, { x: 1, y: 1 }) === null && C.clipLine({ x: 0, y: -9 }, { x: 9, y: -9 }) === null &&
    C.clipLine({ x: -3, y: 0 }, { x: -3, y: 5 }) === null);
}

done("sim-rect");
