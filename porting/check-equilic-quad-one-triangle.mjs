#!/usr/bin/env node
"use strict";

/*
 * Logic test for equilic-quad-one-triangle/equilic-quad-one-triangle-core.js.
 *
 *   node porting/check-equilic-quad-one-triangle.mjs
 *
 * Applet EuilicQuad1Tri. This file writes the applet's init(), AdjustC/D,
 * Compute() (GeoSDoub.Rotate), the circle and line gliders and
 * UpgradeDistance() a second time, from the bytecode, and compares them with
 * the core for S at every quarter degree of the circle and many signed
 * lengths. Then it tests what the page says:
 *   - ABQ is equilateral and Q is the middle of the 240-degree arc (true
 *     there, for every length; false for S on the other 120 degrees, where
 *     the applet also lets S go);
 *   - the triangle on CD is drawn away from AB (true for a convex ABCD);
 *   - C + D = 240 degrees;
 *   - the rotation proof (60 degrees about Q takes D to C and A to B);
 *   - "one of C, D is inside ABQ, the other outside" (true for a convex
 *     ABCD except S at Q; once the sides cross both can be outside).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("equilic-quad-one-triangle/equilic-quad-one-triangle-core.js",
  "EquilicQuadOneTriangleCore");

const P = (x, y) => ({ x, y });
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, t = 1e-7) => Math.abs(a - b) <= t;
const closeP = (p, q, t = 1e-7) => close(p.x, q.x, t) && close(p.y, q.y, t);
const cross = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
const dot = (v, p, q) => (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y);
const angle = (v, p, q) => Math.acos(Math.max(-1, Math.min(1,
  dot(v, p, q) / (d(v, p) * d(v, q))))) * 180 / Math.PI;

/* --------------------------------------- the applet, straight from bytecode */

const W = 400, H = 300;
const centre = P(Math.trunc(W / 2), Math.trunc((H * 11) / 20));
const radius = Math.min(W, H) / 2.7;
const fromCircle = (a) => P(centre.x + radius * Math.cos(a), centre.y + radius * Math.sin(a));
const A = fromCircle(2.6179938779914944);
const B = fromCircle(0.5235987755982988);

function locatePoint(len, p, q) {
  const dx = q.x - p.x, dy = q.y - p.y;
  const k = len / Math.sqrt(dx * dx + dy * dy);
  return P(p.x + k * dx, p.y + k * dy);
}
function appletRotate(c, p, a, o) {
  const cs = Math.cos(a), sn = Math.sin(a);
  return P(c.x + cs * (p.x - c.x) - o * sn * (p.y - c.y),
    c.y + o * sn * (p.x - c.x) + cs * (p.y - c.y));
}
function appletInit() {
  const S = fromCircle(5.711986642890533);
  return { S, len: Math.min(d(A, S), d(B, S)) / 2 };
}
function appletCompute(st) {
  const Cc = locatePoint(st.len, B, st.S), Dd = locatePoint(st.len, A, st.S);
  return { C: Cc, D: Dd, Q: appletRotate(Dd, Cc, 1.0471975511965976, -1) };
}
function glideCircle(p) {
  const n = d(p, centre);
  return P((p.x - centre.x) * radius / n + centre.x, (p.y - centre.y) * radius / n + centre.y);
}
function nearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return P(a.x + dx * t, a.y + dy * t);
}
function appletDrag(st, name, p) {
  if (name === "S") return { S: glideCircle(p), len: st.len };
  const from = name === "C" ? B : A;
  const q = nearest(p, from, st.S);
  const sign = (from.x - q.x) * (from.x - st.S.x) + (from.y - q.y) * (from.y - st.S.y) <= 0 ? -1 : 1;
  return { S: st.S, len: d(from, q) * sign };
}

/* ---------------------------------------------------- 1. start and options */

{
  const s = C.start(), a = appletInit(), v = C.view(s), av = appletCompute(a);
  check("A and B are the applet's", closeP(C.A, A) && closeP(C.B, B));
  check("S and the shared length start as in init()", closeP(s.S, a.S) && close(s.length, a.len));
  check("C, D and Q start as the applet draws them",
    closeP(s.C, av.C) && closeP(s.D, av.D) && closeP(v.Q, av.Q));
  check("the long arc from A to B is 240 degrees (S sees AB at 60)",
    close(angle(s.S, A, B), 60, 1e-6) && v.longArc);
  check("names start on, construction and hint off",
    s.options.names && !s.options.construction && !s.options.hint);
  equal("a picture has no result", C.result(s), null);
  check("a fresh picture is not explored", !s.explored);

  const both = C.setOption(C.setOption(s, "construction", true), "hint", true);
  check("the hint hides the construction, as update() does",
    C.view(both).showHint && !C.view(both).showConstruction);
  const only = C.setOption(s, "construction", true);
  check("construction alone shows", C.view(only).showConstruction && only.explored);
  check("an unknown option is refused", C.setOption(s, "nope", true) === s);
  check("an unknown handle is refused", C.move(s, "A", P(1, 1)) === s);
  check("a non-finite pointer is refused", C.move(s, "C", P(NaN, 1)) === s);
  check("S is refused on A and on B", C.move(s, "S", A) === s && C.move(s, "S", B) === s);
  check("S is refused at the centre", C.move(s, "S", P(200, 165)) === s);
  const back = C.reset(C.move(both, "S", P(100, 60)));
  check("Reset restores the picture and keeps the boxes",
    closeP(back.S, s.S) && close(back.length, s.length) && back.options.hint && back.explored);
}

/* ------------------------------------ 2. the applet's method, all over */

{
  let states = 0, bad = 0;
  const same = (s, a) => {
    const v = C.view(s), av = appletCompute(a);
    states++;
    if (!(closeP(s.S, a.S) && close(s.length, a.len) && closeP(s.C, av.C)
      && closeP(s.D, av.D) && closeP(v.Q, av.Q))) bad++;
  };
  for (let i = 0; i < 1440; i++) {
    const t = (i / 4) * Math.PI / 180;
    const target = P(200 + 140 * Math.cos(t), 165 + 140 * Math.sin(t));
    if (d(glideCircle(target), A) < 1 || d(glideCircle(target), B) < 1) continue;
    const s = C.move(C.start(), "S", target), a = appletDrag(appletInit(), "S", target);
    same(s, a);
    for (let k = -4; k <= 8; k++) {
      for (const name of ["C", "D"]) {
        const from = name === "C" ? B : A;
        const p = P(from.x + (k / 5) * (a.S.x - from.x) + 3, from.y + (k / 5) * (a.S.y - from.y) - 2);
        same(C.move(s, name, p), appletDrag(a, name, p));
      }
    }
  }
  check(`${states} drags and drawings match the bytecode transcription`,
    states > 30000 && bad === 0, `${bad} differ`);
}

/* ------------------------------- 3. the theorem on the 240-degree arc */

const apex = P(200, 165 - radius);          // the middle of the long arc
const lengths = [];
for (let L = -150; L <= 250; L += 5) lengths.push(L);
const at = (deg, len) => {
  const S = fromCircle(deg * Math.PI / 180);
  return { S, length: len, C: C.locate(len, B, S), D: C.locate(len, A, S),
    options: {}, explored: true };
};

{
  let cases = 0, notEq = 0, moved = 0, proof = 0, adbc = 0, lean = 0;
  for (let deg = 151; deg <= 389; deg++) {
    for (const len of lengths) {
      const s = at(deg, len), v = C.view(s);
      cases++;
      if (!v.equilateral || !v.longArc) notEq++;
      if (!closeP(v.Q, apex, 1e-6)) moved++;
      if (!close(d(A, s.D), d(B, s.C), 1e-6)) adbc++;
      /* the valid proof: one 60-degree turn about Q takes D to C and A to B */
      if (!(closeP(appletRotate(v.Q, s.D, Math.PI / 3, -1), s.C, 1e-6)
        && closeP(appletRotate(v.Q, A, Math.PI / 3, -1), B, 1e-6))) proof++;
      if (len !== 0 && !close(angle(P(0, 0), P(s.D.x - A.x, s.D.y - A.y),
        P(s.C.x - B.x, s.C.y - B.y)), 60, 1e-5)) lean++;
    }
  }
  check(`ABQ is equilateral in all ${cases} cases on the long arc`, notEq === 0, `${notEq}`);
  check("Q never moves: it is the middle of the long arc", moved === 0, `${moved}`);
  check("AD = BC throughout", adbc === 0);
  check("AD and BC, read from A and B, are 60 degrees apart", lean === 0, `${lean}`);
  check("the turn about Q takes D to C and A to B (the valid proof)", proof === 0, `${proof}`);
  check("Q is on the circle and as far from A as from B",
    close(d(apex, centre), radius) && close(d(apex, A), d(apex, B))
    && close(d(apex, A), d(A, B)));
}

/* ------------------------------------- 4. convex quadrilaterals */

{
  let cases = 0, towards = 0, sum = 0, split = 0, atQ = 0;
  /* +1 strictly inside the triangle, 0 on its edge, -1 strictly outside. */
  const where = (p, a, b, c) => {
    const turn = Math.sign(cross(a, b, c));
    const h = [[a, b], [b, c], [c, a]].map(([u, w]) => turn * cross(u, w, p) / d(u, w));
    const low = Math.min(...h);
    return low > 1e-6 ? 1 : low < -1e-6 ? -1 : 0;
  };
  for (let deg = 151; deg <= 389; deg++) {
    const S = fromCircle(deg * Math.PI / 180);
    const max = Math.min(d(A, S), d(B, S));
    for (let i = 1; i < 100; i++) {
      const s = at(deg, max * i / 100), v = C.view(s);
      cases++;
      const q = cross(s.C, s.D, v.Q);
      if (!(q * cross(s.C, s.D, A) < 0 && q * cross(s.C, s.D, B) < 0)) towards++;
      if (!close(angle(s.C, B, s.D) + angle(s.D, A, s.C), 240, 1e-5)) sum++;
      const pair = [where(s.C, A, B, v.Q), where(s.D, A, B, v.Q)];
      if (deg === 270) { if (pair[0] === 0 && pair[1] === 0) atQ++; }
      else if (pair[0] * pair[1] === -1) split++;
    }
  }
  check(`the triangle on CD points away from AB in ${cases} convex cases`, towards === 0, `${towards}`);
  check("C + D = 240 degrees", sum === 0, `${sum}`);
  equal("with S away from Q, one of C, D is inside ABQ and the other outside",
    split, cases - 99);
  equal("with S at Q, C and D both lie on the sides of ABQ", atQ, 99);

  /* The example behind the maths section: sides that cross. */
  const S = fromCircle(285 * Math.PI / 180);
  const s = at(285, 1.2 * Math.min(d(A, S), d(B, S)));
  check("past S (crossed sides) both C and D can be outside, and ABQ is still equilateral",
    where(s.C, A, B, apex) === -1 && where(s.D, A, B, apex) === -1 && C.view(s).equilateral);
}

/* ------------------------------------------- 5. the other 120 degrees */

{
  let cases = 0, equil = 0;
  for (let deg = 31; deg <= 149; deg++) {
    for (const len of lengths) {
      if (len === 0) continue;
      const s = at(deg, len), v = C.view(s);
      cases++;
      if (v.equilateral || v.longArc) equil++;
    }
  }
  check(`ABQ is not equilateral in any of ${cases} sampled cases with S below AB`, equil === 0, `${equil}`);
  check("the one other case below AB: S at the bottom with AD = BC = 1.5 radii, and the status says so",
    C.view(at(90, C.CIRCLE.r * 1.5)).equilateral && !C.view(at(90, C.CIRCLE.r * 1.5)).longArc
    && /yet triangle ABQ is equilateral/.test(C.describe(at(90, C.CIRCLE.r * 1.5))));
  check("with length 0, C = B, D = A and ABQ is equilateral even there",
    C.view(at(90, 0)).equilateral && closeP(C.view(at(90, 0)).Q, apex, 1e-6));
  check("below AB the sides lean the other way (120 degrees from A and B)", (() => {
    const s = at(90, 50);
    return close(angle(P(0, 0), P(s.D.x - A.x, s.D.y - A.y), P(s.C.x - B.x, s.C.y - B.y)), 120, 1e-6);
  })());
  check("the status says which case is on screen",
    /is equilateral and Q is the middle/.test(C.describe(C.start()))
    && /not equilateral/.test(C.describe(at(90, 50)))
    && /C and D are at B and A/.test(C.describe(at(90, 0))));
}

/* -------------------------------------------------- 6. random dragging */

{
  const rand = rng(7732);
  let s = C.start(), bad = 0;
  for (let i = 0; i < 5000; i++) {
    const name = C.HANDLES[Math.floor(rand() * 3)];
    s = C.move(s, name, C.clamp(P(rand() * 400, rand() * 300)));
    const v = C.view(s);
    if (![v.Q.x, v.Q.y, s.C.x, s.D.x, s.length].every(Number.isFinite)) bad++;
    if (v.longArc && !v.equilateral) bad++;
  }
  equal("5000 random drags stay finite and keep the theorem on the long arc", bad, 0);
}

done("equilic-quad-one-triangle");
