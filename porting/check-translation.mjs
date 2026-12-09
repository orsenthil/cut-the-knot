#!/usr/bin/env node
"use strict";

/*
 * Logic test for translation/translation-core.js.
 *
 *   node porting/check-translation.mjs
 *
 * Checks (random seeds over many runs, and a full grid of integer cases):
 *  1. Option ranges: vectors 1..20, n-gon corners 3..20, Reset's rule for one vector.
 *  2. A second transcription of the applet's Translate()/DrawTranslations()
 *     (bytecode: new point = vertex + (head - tail), chained level by level)
 *     compared with the core over every shape size and vector count.
 *  3. Every claim on the page: T_V(P) = P + V; T_V T_-V = I; no fixed points
 *     for V != 0; PP' = QQ' for all pairs; orientation, distances and angles
 *     are preserved; lines map to parallel lines; lines parallel to V are
 *     fixed; T_V T_U = T_(V+U); translations commute (every order of up to
 *     five vectors gives the same last image); a chain is one translation.
 *  4. Dragging: ends, rotation near the head or tail keeps the length, a slide
 *     keeps the vector, everything stays on the canvas.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("translation/translation-core.js", "TranslationCore");

/* a small seeded random source, so a failure can be repeated */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const nearPt = (p, q, eps = 1e-9) => near(p.x, q.x, eps) && near(p.y, q.y, eps);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const area2 = (pts) => pts.reduce((s, p, i) => s + cross(p, pts[(i + 1) % pts.length]), 0);
function angleAt(a, v, b) {
  const x = sub(a, v), y = sub(b, v);
  return Math.atan2(Math.abs(cross(x, y)), x.x * y.x + x.y * y.y);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start(rng(1));
  check("a new page has one vector", s.vectors.length === 1 && s.n === 1);
  check("a new page has one pentagon", s.shapes.length === 1 && s.shapes[0].pts.length === 5);
  check("the demo has no result", C.result(s) === null);
  check("the canvas is 400 by 300", C.W === 400 && C.H === 300);
  check("five arrow styles, in the applet's order",
    JSON.stringify(C.KINDS) === JSON.stringify(["Line segment", "Full body", "Line arrow", "Filled arrow", "Fixed arrow head"]));

  // Vector count 1..20, clamped, grown and cut from the end.
  const r = rng(2);
  let t = C.setCount(s, 7, r);
  check("grow to 7 vectors", t.vectors.length === 7 && t.n === 7);
  equal("existing vectors are kept when growing", t.vectors[0], s.vectors[0]);
  const u = C.setCount(t, 3, r);
  equal("cut from the end", u.vectors, t.vectors.slice(0, 3));
  check("count clamps at 20", C.setCount(s, 99, r).vectors.length === 20);
  check("count clamps at 1", C.setCount(t, 0, r).vectors.length === 1);
  // Reset: one vector and a count of one makes a new vector.
  const again = C.setCount(s, 1, rng(77));
  check("Reset with one vector draws a fresh vector", JSON.stringify(again.vectors) !== JSON.stringify(s.vectors));
  // Shapes: 3..20 corners, last removed, nothing to remove -> refused.
  let q = s;
  for (let n = 3; n <= 20; n++) q = C.addNGon(q, n, r);
  check("n-gons of 3..20 corners are added", q.shapes.length === 19 && q.shapes.slice(1).every((sh, i) => sh.pts.length === i + 3));
  check("corner count clamps to 3..20", C.addNGon(s, 1, r).shapes[1].pts.length === 3 && C.addNGon(s, 50, r).shapes[1].pts.length === 20);
  equal("remove last takes the last shape", C.removeLast(q).shapes.length, 18);
  check("remove last with no shape is refused", C.removeLast(C.removeLast(s)) === null);
  check("functions do not change what they are given", s.shapes.length === 1 && s.vectors.length === 1 && q.shapes.length === 19);
  check("arrow style is clamped", C.setKind(s, 9).kind === 4 && C.setKind(s, -3).kind === 0 && C.setKind(s, 2).kind === 2);
  check("show-drag switch", C.setShowDrags(s, false).showDrags === false && s.showDrags === true);

  // AddNGon: regular, centre (133,75), radius 30.
  const sh = C.addNGon(s, 8, r).shapes[1];
  let regular = true;
  for (let k = 0; k < 8; k++) {
    regular = regular && near(dist(sh.pts[k], { x: 133, y: 75 }), 30) && near(dist(sh.pts[k], sh.pts[(k + 1) % 8]), 2 * 30 * Math.sin(Math.PI / 8));
  }
  check("an n-gon is regular, radius 30 about (133, 75)", regular);
  // Reset vectors start in the applet's range, as (30,50) arrows.
  let okVec = true;
  for (let seed = 0; seed < 400; seed++) {
    const v = C.setCount(C.setCount(s, 20, rng(seed)), 20, rng(seed + 1)).vectors;
    for (const w of v) {
      okVec = okVec && w.p.x >= 200 && w.p.x <= 1000 / 3 && w.p.y >= 150 && w.p.y <= 250 &&
        near(w.q.x - w.p.x, 30) && near(w.q.y - w.p.y, 50);
    }
  }
  check("new vectors start in the applet's range with offset (30, 50)", okVec);
}

/* -------------------- 2. the same answers as the applet's own method (twice) */

// Second transcription, straight from TranslationCanvas.Translate / DrawTranslations:
//   v = vector.GetVector(); for each poly: new poly with (x + v.x, y + v.y) for each vertex;
//   shapes = Translate(vec_k, shapes) for k = 1..N, and each result is drawn.
function appletImages(shapes, vectors) {
  let shown = shapes;
  const drawn = [];
  for (let k = 0; k < vectors.length; k++) {
    const vx = vectors[k].q.x - vectors[k].p.x, vy = vectors[k].q.y - vectors[k].p.y;
    const result = [];
    for (let i = 0; i < shown.length; i++) {
      const np = [];
      for (let j = 0; j < shown[i].pts.length; j++) np.push({ x: shown[i].pts[j].x + vx, y: shown[i].pts[j].y + vy });
      result.push({ pts: np, hue: shown[i].hue });
    }
    shown = result;
    drawn.push(shown);
  }
  return drawn;
}

{
  let agree = true, cases = 0;
  for (let nv = 1; nv <= 20; nv++) {
    for (let sides = 3; sides <= 20; sides++) {
      const r = rng(nv * 100 + sides);
      let s = C.setCount(C.start(r), nv, r);
      s = C.addNGon(s, sides, r);
      const lv = C.levels(s);
      const ref = appletImages(s.shapes, s.vectors);
      agree = agree && lv.length === nv + 1 && JSON.stringify(lv[0]) === JSON.stringify(s.shapes);
      for (let k = 0; k < nv; k++) agree = agree && JSON.stringify(lv[k + 1]) === JSON.stringify(ref[k]);
      cases++;
    }
  }
  check("levels() equals the applet's Translate chain (20 vector counts x 18 n-gons)", agree && cases === 360);
}

/* ------------------------------------------------- 3. the page's claims */

const randVec = (r) => ({ p: { x: r() * 400, y: r() * 300 }, q: { x: r() * 400, y: r() * 300 } });
const randShape = (r, n) => ({ pts: Array.from({ length: n }, () => ({ x: r() * 400, y: r() * 300 })), hue: 0 });

{
  const r = rng(11);
  let ok = true;
  for (let t = 0; t < 2000; t++) {
    const V = randVec(r), S = randShape(r, 3 + Math.floor(r() * 6));
    const d = C.vectorOf(V);
    const img = C.translateShape(V, S);
    // T_V(P) = P + V, so P'P = V for every vertex.
    ok = ok && S.pts.every((p, i) => nearPt(sub(img.pts[i], p), d, 1e-9));
  }
  check("PP' equals V for every point (T_V(P) = P + V)", ok);
}

{
  const r = rng(12);
  let inv = true, fixedFree = true, same = true;
  for (let t = 0; t < 2000; t++) {
    const V = randVec(r), S = randShape(r, 4);
    const minus = { p: V.q, q: V.p }; // -V
    const back = C.translateShape(minus, C.translateShape(V, S));
    inv = inv && S.pts.every((p, i) => nearPt(p, back.pts[i], 1e-9));
    fixedFree = fixedFree && S.pts.every((p, i) => dist(p, C.translateShape(V, S).pts[i]) > 0);
    // PP' = QQ' for any two points P, Q of S.
    const im = C.translateShape(V, S);
    same = same && nearPt(sub(im.pts[0], S.pts[0]), sub(im.pts[3], S.pts[3]), 1e-9);
  }
  check("T_V T_-V is the identity", inv);
  check("a nonzero translation has no fixed point", fixedFree);
  check("PP' = QQ' for any two points of the shape", same);
  // the zero vector is the one exception: everything is fixed.
  const Z = { p: { x: 5, y: 5 }, q: { x: 5, y: 5 } }, S = randShape(r, 4);
  check("the zero vector fixes everything", JSON.stringify(C.translateShape(Z, S).pts) === JSON.stringify(S.pts));
}

{
  const r = rng(13);
  let orient = true, iso = true, angles = true, parallel = true, fixedLines = true;
  for (let t = 0; t < 2000; t++) {
    const V = randVec(r), n = 3 + Math.floor(r() * 6), S = randShape(r, n);
    const im = C.translateShape(V, S);
    orient = orient && near(area2(S.pts), area2(im.pts), 1e-6) &&
      Math.sign(area2(S.pts)) === Math.sign(area2(im.pts));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) iso = iso && near(dist(S.pts[i], S.pts[j]), dist(im.pts[i], im.pts[j]), 1e-9);
      const a = (i + n - 1) % n, b = (i + 1) % n;
      angles = angles && near(angleAt(S.pts[a], S.pts[i], S.pts[b]), angleAt(im.pts[a], im.pts[i], im.pts[b]), 1e-9);
      // a line (i, b) and its image are parallel (cross of directions is 0).
      parallel = parallel && near(cross(sub(S.pts[b], S.pts[i]), sub(im.pts[b], im.pts[i])), 0, 1e-6);
    }
    // A line through P parallel to V is carried onto itself: P + V is on it.
    const d = C.vectorOf(V), P = S.pts[0], Pp = im.pts[0];
    fixedLines = fixedLines && near(cross(d, sub(Pp, P)), 0, 1e-6);
  }
  check("orientation (signed area) is preserved", orient);
  check("distances are preserved (isometry)", iso);
  check("angles are preserved", angles);
  check("a line and its image are parallel", parallel);
  check("lines parallel to V are fixed (P' lies on the line through P along V)", fixedLines);
}

{
  const r = rng(14);
  let sum = true, commute = true, chain = true, perms = true;
  for (let t = 0; t < 1000; t++) {
    const V = randVec(r), U = randVec(r), S = randShape(r, 5);
    const dv = C.vectorOf(V), du = C.vectorOf(U);
    const both = C.translateShape(V, C.translateShape(U, S));
    const sumVec = { p: { x: 0, y: 0 }, q: add(dv, du) };
    sum = sum && both.pts.every((p, i) => nearPt(p, C.translateShape(sumVec, S).pts[i], 1e-9));
    const other = C.translateShape(U, C.translateShape(V, S));
    commute = commute && both.pts.every((p, i) => nearPt(p, other.pts[i], 1e-9));
  }
  check("T_V T_U = T_(V+U)", sum);
  check("T_U T_V = T_V T_U (two translations commute)", commute);

  // A whole chain: the last level is one translation by the total vector,
  // and every order of up to five vectors gives the same last image.
  const permute = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => permute([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  for (let nv = 1; nv <= 5; nv++) {
    const r2 = rng(100 + nv);
    let s = C.setCount(C.start(r2), nv, r2);
    s.vectors = Array.from({ length: nv }, () => randVec(r2));
    const last = C.levels(s)[nv];
    const tot = C.totalVector(s);
    const one = C.translateShape({ p: { x: 0, y: 0 }, q: tot }, s.shapes[0]);
    chain = chain && last[0].pts.every((p, i) => nearPt(p, one.pts[i], 1e-9));
    for (const order of permute(s.vectors)) {
      const t2 = { ...s, vectors: order };
      perms = perms && C.levels(t2)[nv][0].pts.every((p, i) => nearPt(p, last[0].pts[i], 1e-9));
    }
  }
  check("a chain of translations is one translation by the sum of the vectors", chain);
  check("the last image is the same in every order of the vectors (all permutations, 1..5 vectors)", perms);
  check("totalVector of the first k vectors", (() => {
    const s2 = { vectors: [{ p: { x: 0, y: 0 }, q: { x: 1, y: 2 } }, { p: { x: 5, y: 5 }, q: { x: 8, y: 4 } }] };
    return JSON.stringify(C.totalVector(s2)) === JSON.stringify({ x: 4, y: 1 }) && JSON.stringify(C.totalVector(s2, 1)) === JSON.stringify({ x: 1, y: 2 });
  })());
}

/* -------- exhaustive on an integer grid: translating a triangle by every small vector */
{
  let ok = true, cases = 0;
  const tri = { pts: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 1, y: 3 }], hue: 0 };
  for (let ax = -6; ax <= 6; ax++) for (let ay = -6; ay <= 6; ay++) for (let bx = -6; bx <= 6; bx += 3) for (let by = -6; by <= 6; by += 3) {
    const V = { p: { x: 0, y: 0 }, q: { x: ax, y: ay } }, U = { p: { x: 0, y: 0 }, q: { x: bx, y: by } };
    const a = C.translateShape(V, C.translateShape(U, tri)).pts, b = C.translateShape(U, C.translateShape(V, tri)).pts;
    const w = C.translateShape({ p: { x: 0, y: 0 }, q: { x: ax + bx, y: ay + by } }, tri).pts;
    ok = ok && JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) === JSON.stringify(w);
    cases++;
  }
  check(`exact integer check of commutativity and V+U over ${cases} vector pairs`, ok);
}

/* ------------------------------------------------------------ 4. dragging */
{
  const r = rng(21);
  const s = C.start(r);
  const moved = C.moveVectorEnd(s, 0, "q", { x: 10, y: 20 });
  equal("a vector end moves", moved.vectors[0].q, { x: 10, y: 20 });
  equal("the other end stays", moved.vectors[0].p, s.vectors[0].p);
  equal("an end is held on the canvas", C.moveVectorEnd(s, 0, "p", { x: -50, y: 999 }).vectors[0].p, { x: 0, y: 300 });
  check("a vertex moves", JSON.stringify(C.moveVertex(s, 0, 2, { x: 1, y: 2 }).shapes[0].pts[2]) === JSON.stringify({ x: 1, y: 2 }));

  let rot = true, slide = true, inside = true, modes = true;
  for (let t = 0; t < 3000; t++) {
    const V = randVec(r), len = dist(V.p, V.q);
    const pt = { x: r() * 400, y: r() * 300 };
    for (const mode of ["head", "tail"]) {
      const w = C.dragVector(V, mode, V.q, pt);
      const free = [{ x: w.p.x, y: w.p.y }, { x: w.q.x, y: w.q.y }].every((a) => a.x > 1e-6 && a.x < 400 - 1e-6 && a.y > 1e-6 && a.y < 300 - 1e-6);
      rot = rot && dist(w.p, w.q) <= len + 1e-6 && (!free || near(dist(w.p, w.q), len, 1e-6)) && (mode === "head" ? nearPt(w.p, V.p) : nearPt(w.q, V.q));
      inside = inside && [w.p, w.q].every((p) => p.x >= -1e-9 && p.x <= 400 + 1e-9 && p.y >= -1e-9 && p.y <= 300 + 1e-9);
    }
    const m = C.dragVector(V, "move", { x: 200, y: 150 }, { x: 200 + (r() - 0.5) * 300, y: 150 + (r() - 0.5) * 300 });
    slide = slide && nearPt(C.vectorOf(m), C.vectorOf(V), 1e-9);
    inside = inside && [m.p, m.q].every((p) => p.x >= -1e-9 && p.x <= 400 + 1e-9 && p.y >= -1e-9 && p.y <= 300 + 1e-9);
    // grab: near the head -> head, near the tail -> tail, middle -> move.
    modes = modes && C.grabMode(V, { x: V.p.x + (V.q.x - V.p.x) * 0.9, y: V.p.y + (V.q.y - V.p.y) * 0.9 }) === (len ? "head" : "move") &&
      C.grabMode(V, { x: V.p.x + (V.q.x - V.p.x) * 0.1, y: V.p.y + (V.q.y - V.p.y) * 0.1 }) === (len ? "tail" : "move") &&
      C.grabMode(V, C.dragVector(V, "move", { x: 0, y: 0 }, { x: 0, y: 0 }).p && { x: (V.p.x + V.q.x) / 2, y: (V.p.y + V.q.y) / 2 }) === "move";
  }
  check("rotating keeps the length (shorter only when it meets the canvas edge) and the other end", rot);
  check("sliding keeps the vector", slide);
  check("dragged vectors stay on the canvas", inside);
  check("grab mode: head, tail, middle", modes);

  let shapeOk = true;
  for (let t = 0; t < 2000; t++) {
    const S = randShape(r, 5);
    const dx = (r() - 0.5) * 800, dy = (r() - 0.5) * 600;
    const m = C.slideShape(S, dx, dy);
    shapeOk = shapeOk && m.pts.every((p) => p.x >= -1e-9 && p.x <= 400 + 1e-9 && p.y >= -1e-9 && p.y <= 300 + 1e-9) &&
      near(area2(m.pts), area2(S.pts), 1e-6) && nearPt(sub(m.pts[1], m.pts[0]), sub(S.pts[1], S.pts[0]), 1e-9);
  }
  check("sliding a shape keeps it whole and on the canvas", shapeOk);
}

done("translation");
