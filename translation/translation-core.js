"use strict";

/*
 * Translation, from Alexander Bogomolny's applet Translation.
 *
 * A translation by a vector V = (vx, vy) moves every point P to P' = P + V.
 * The applet lets you build polygons (an n-gon is added around a fixed centre)
 * and a row of N vectors, each given by a tail point and a head point. The
 * picture is built exactly as in the applet's DrawTranslations: the shapes are
 * drawn, then translated by vector 1 and drawn, then THAT image is translated
 * by vector 2 and drawn, and so on. Every image is the vertex-by-vertex sum
 * "vertex + (head - tail)", which is all a translation of a polygon needs.
 *
 * The one idea the code relies on: a translation is just vector addition, so
 * the k-th image of a vertex is vertex + V1 + ... + Vk. That is why the order
 * of the vectors does not change the final image, and why a chain of
 * translations is itself one translation by the sum.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TranslationCore. The position is plain data:
 *   { w, h, n (number of vectors), vectors: [{p:{x,y}, q:{x,y}}],
 *     shapes: [{pts:[{x,y}], hue}], kind (0..4), showDrags }
 * Functions take a position and return a new one. Randomness is passed in
 * (a function returning [0,1)), so the core is repeatable under test.
 */
const TranslationCore = (() => {
  const W = 400, H = 300;                 // the applet's canvas (400 x 300)
  const MIN_VECTORS = 1, MAX_VECTORS = 20; // PVSpin NSpin: min 1, max 20, start 1
  const MIN_SIDES = 3, MAX_SIDES = 20;     // PVSpin PSpin: min 3, max 20, start 5
  const DEFAULT_SIDES = 5;
  const KINDS = ["Line segment", "Full body", "Line arrow", "Filled arrow", "Fixed arrow head"];
  const SHAPE_RADIUS = 30;                 // AddNGon: radius 30 about a fixed centre
  const DEFAULT_OFFSET = { x: 30, y: 50 }; // Reset: head = tail + (30, 50)

  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || lo));
  const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copyPt = (p) => ({ x: p.x, y: p.y });
  const clone = (s) => JSON.parse(JSON.stringify(s));

  /** The vector as a displacement: head minus tail (MoveableVector.GetVector). */
  function vectorOf(v) {
    return { x: v.q.x - v.p.x, y: v.q.y - v.p.y };
  }

  /** A random vector as the applet's Reset makes it (tail in the right-hand middle). */
  function randomVector(rand) {
    const p = {
      x: ((rand() * 2) / 3 + 1) * W / 2,
      y: ((rand() * 2) / 3 + 1) * H / 2,
    };
    return { p, q: { x: p.x + DEFAULT_OFFSET.x, y: p.y + DEFAULT_OFFSET.y } };
  }

  /**
 * A regular n-gon as AddNGon builds it. The applet centres it at (2W/3, H/2),
 * where the copies run off the canvas at once; here it is centred at (W/3, H/4).
 */
  function ngon(n, rand) {
    const step = (2 * Math.PI) / n;
    const cx = Math.floor(W / 3), cy = Math.floor(H / 4);
    const pts = [];
    for (let k = 0; k < n; k++) {
      pts.push({ x: cx + SHAPE_RADIUS * Math.cos(step * k), y: cy + SHAPE_RADIUS * Math.sin(step * k) });
    }
    return { pts, hue: Math.floor(rand() * 360) };
  }

  /** The position a new page starts from: one vector and one pentagon. */
  function start(rand) {
    const r = rand || Math.random;
    return {
      w: W, h: H, n: 1,
      vectors: [randomVector(r)],
      shapes: [ngon(DEFAULT_SIDES, r)],
      kind: 0,
      showDrags: true,
    };
  }

  /**
   * The applet's Reset after the vector count changes: with one vector and a
   * count of one, the vector is cleared and made again; otherwise the list is
   * grown with new random vectors or cut from the end.
   */
  function setCount(state, n, rand) {
    const r = rand || Math.random;
    const next = clone(state);
    next.n = clampInt(n, MIN_VECTORS, MAX_VECTORS);
    if (next.vectors.length === 1 && next.n === 1) next.vectors = [];
    while (next.vectors.length < next.n) next.vectors.push(randomVector(r));
    while (next.vectors.length > next.n) next.vectors.pop();
    return next;
  }

  /** Add an n-gon (3..20 corners) to the shapes. */
  function addNGon(state, n, rand) {
    const next = clone(state);
    next.shapes.push(ngon(clampInt(n, MIN_SIDES, MAX_SIDES), rand || Math.random));
    return next;
  }

  /** Remove the last shape; null when there is none (the button is off then). */
  function removeLast(state) {
    if (!state.shapes.length) return null;
    const next = clone(state);
    next.shapes.pop();
    return next;
  }

  function setKind(state, kind) {
    const next = clone(state);
    next.kind = clampInt(kind, 0, KINDS.length - 1);
    return next;
  }

  function setShowDrags(state, on) {
    const next = clone(state);
    next.showDrags = !!on;
    return next;
  }

  /** Keep a point on the canvas. */
  function clampPoint(p) {
    return { x: clampNum(p.x, 0, W), y: clampNum(p.y, 0, H) };
  }

  /** Move one end ("p" tail, "q" head) of a vector. */
  function moveVectorEnd(state, i, end, pt) {
    if (!state.vectors[i] || (end !== "p" && end !== "q")) return state;
    const next = clone(state);
    next.vectors[i][end] = clampPoint(pt);
    return next;
  }

  /**
   * Which way a vector is grabbed: near the head ("head") or tail ("tail") it
   * rotates, near the middle ("move") it slides, as the page describes.
   */
  function grabMode(vec, pt) {
    const dx = vec.q.x - vec.p.x, dy = vec.q.y - vec.p.y, len2 = dx * dx + dy * dy;
    if (!len2) return "move";
    const t = ((pt.x - vec.p.x) * dx + (pt.y - vec.p.y) * dy) / len2;
    if (t > 0.75) return "head";
    if (t < 0.25) return "tail";
    return "move";
  }

  /**
   * The vector `orig` after a drag that started at `from` and is now at `to`.
   * "move" slides it (kept on the canvas), "head" turns it about its tail and
   * "tail" about its head, keeping its length.
   */
  function dragVector(orig, mode, from, to) {
    if (mode === "move") {
      let dx = to.x - from.x, dy = to.y - from.y;
      const xs = [orig.p.x, orig.q.x], ys = [orig.p.y, orig.q.y];
      dx = clampNum(dx, -Math.min(...xs), W - Math.max(...xs));
      dy = clampNum(dy, -Math.min(...ys), H - Math.max(...ys));
      return { p: { x: orig.p.x + dx, y: orig.p.y + dy }, q: { x: orig.q.x + dx, y: orig.q.y + dy } };
    }
    const anchor = mode === "head" ? orig.p : orig.q;
    const moving = mode === "head" ? orig.q : orig.p;
    const len = Math.hypot(moving.x - anchor.x, moving.y - anchor.y);
    const d = Math.hypot(to.x - anchor.x, to.y - anchor.y);
    if (!d) return { p: copyPt(orig.p), q: copyPt(orig.q) };
    const turned = clampPoint({ x: anchor.x + ((to.x - anchor.x) * len) / d, y: anchor.y + ((to.y - anchor.y) * len) / d });
    return mode === "head" ? { p: copyPt(anchor), q: turned } : { p: turned, q: copyPt(anchor) };
  }

  function replaceVector(state, i, vec) {
    if (!state.vectors[i]) return state;
    const next = clone(state);
    next.vectors[i] = { p: copyPt(vec.p), q: copyPt(vec.q) };
    return next;
  }

  /** Move one corner of one shape. */
  function moveVertex(state, s, v, pt) {
    if (!state.shapes[s] || !state.shapes[s].pts[v]) return state;
    const next = clone(state);
    next.shapes[s].pts[v] = clampPoint(pt);
    return next;
  }

  /** Shape `orig` slid by (dx, dy), held on the canvas. */
  function slideShape(orig, dx, dy) {
    const xs = orig.pts.map((p) => p.x), ys = orig.pts.map((p) => p.y);
    const ddx = clampNum(dx, -Math.min(...xs), W - Math.max(...xs));
    const ddy = clampNum(dy, -Math.min(...ys), H - Math.max(...ys));
    return { pts: orig.pts.map((p) => ({ x: p.x + ddx, y: p.y + ddy })), hue: orig.hue };
  }

  function replaceShape(state, s, shape) {
    if (!state.shapes[s]) return state;
    const next = clone(state);
    next.shapes[s] = clone(shape);
    return next;
  }

  /** The translation T_V of one shape: every corner plus the vector. */
  function translateShape(vec, shape) {
    const d = vectorOf(vec);
    return { pts: shape.pts.map((p) => ({ x: p.x + d.x, y: p.y + d.y })), hue: shape.hue };
  }

  /**
   * The picture, level by level: levels[0] is the shapes themselves and
   * levels[k] is levels[k-1] translated by vector k (DrawTranslations).
   */
  function levels(state) {
    const out = [state.shapes.map(clone)];
    let cur = state.shapes;
    for (const v of state.vectors) {
      cur = cur.map((s) => translateShape(v, s));
      out.push(cur);
    }
    return out;
  }

  /** The sum of the first k vectors (all of them when k is omitted). */
  function totalVector(state, k) {
    const m = k === undefined ? state.vectors.length : k;
    let x = 0, y = 0;
    for (let i = 0; i < m; i++) {
      const d = vectorOf(state.vectors[i]);
      x += d.x; y += d.y;
    }
    return { x, y };
  }

  /** The demo has no result: there is nothing to win or lose. */
  function result() {
    return null;
  }

  return {
    W, H, MIN_VECTORS, MAX_VECTORS, MIN_SIDES, MAX_SIDES, DEFAULT_SIDES, KINDS,
    start, setCount, addNGon, removeLast, setKind, setShowDrags,
    clampPoint, moveVectorEnd, grabMode, dragVector, replaceVector,
    moveVertex, slideShape, replaceShape,
    vectorOf, translateShape, levels, totalVector, result,
  };
})();
