"use strict";

/*
 * Similar Rectangles, from Alexander Bogomolny's applet SimRect ("Point common
 * to two similar rectangles").
 *
 * A big rectangle ABCD stays centred on the board; a smaller copy A'B'C'D' of
 * it can be pushed about, turned and resized. Each point of the big rectangle
 * has a twin in the copy, and (unless the two are the same size and the same
 * way up) exactly one point P is its own twin.
 *
 * The one idea the code relies on: the map from the big rectangle to the copy
 * is f(z) = c + k·R(θ)·(z − O), with O the board's centre, c the copy's centre,
 * k the size ratio and θ the turn. P solves the two linear equations P = f(P).
 * The applet finds the same point by drawing: lines AA', BB', ... when the
 * sides are parallel, two circles otherwise. porting/check-sim-rect.mjs
 * transcribes those constructions and the applet's three kinds of dragging and
 * compares them with this file.
 *
 * The big rectangle has signed half sides w and h (dragging a corner past the
 * centre mirrors the labels, as in the applet). The copy keeps its own half
 * diagonal r, so its ratio is r / |(w, h)|.
 *
 * Logic only: no document, no window, no storage. It defines one global,
 * SimRectCore. A position is plain data, and functions return a new position.
 */
const SimRectCore = (() => {
  const VIEW = { width: 600, height: 390 }; // canvas of the 600 x 450 applet, about
  const O = { x: 300, y: 195 }; // the big rectangle's fixed centre
  const START_W = Math.floor(VIEW.width / 3); // Java integer division
  const START_H = Math.floor(VIEW.height / 3);
  const START_OFFSET = 20; // iinc 2,20; iinc 3,20
  const K_MIN = 10; // Scrollbar(value 60, visible 5, min 10, max 105): 10..100
  const K_MAX = 100;
  const K_START = 60;
  const SNAP = 0.1; // UpdateSecondRect: a turn within 0.1 rad of 0 or pi is dropped
  const BAND = 1; // FindCenter: |B'.y - C'.y| < 1 means "parallel"
  const EDGE = 8; // a dragged big corner stays this far inside the board
  const MIN_HALF = 8; // and this far from the centre lines (the applet allowed 0)
  const NONE = 1e-6; // |1 - k e^(i theta)| below this: no single fixed point
  const SAME = 1e-4; // translation shorter than this: the rectangles coincide
  const EXACT = 1e-9; // |sin theta| below this: exactly parallel
  const NAMES = ["A", "B", "C", "D"];
  const SIGNS = [[-1, -1], [-1, 1], [1, 1], [1, -1]]; // A, B, C, D (y runs down)
  const OPTION_KEYS = ["showCircles", "extendLines"];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const isIndex = (i) => i === 0 || i === 1 || i === 2 || i === 3;

  /** An angle brought into (-pi, pi], with rounding dust at 0 and pi removed. */
  function normAngle(t) {
    let a = Math.atan2(Math.sin(t), Math.cos(t));
    if (Math.abs(a) < EXACT) a = 0;
    if (Math.PI - Math.abs(a) < EXACT) a = Math.PI;
    return a;
  }

  function start() {
    return {
      w: START_W,
      h: START_H,
      x: O.x + START_OFFSET,
      y: O.y + START_OFFSET,
      r: (K_START / 100) * Math.hypot(START_W, START_H),
      theta: 0,
      k: K_START, // the slider, in hundredths
      showCircles: false,
      extendLines: false,
      moves: 0,
      explored: false,
    };
  }

  const ratio = (s) => s.r / Math.hypot(s.w, s.h);

  /** The corners A, B, C, D of the big rectangle. */
  function bigCorners(s) {
    return SIGNS.map(([i, j]) => ({ x: O.x + i * s.w, y: O.y + j * s.h }));
  }

  /** The similarity that carries the big rectangle onto the copy. */
  function image(s, z) {
    const k = ratio(s), c = Math.cos(s.theta), n = Math.sin(s.theta);
    const u = z.x - O.x, v = z.y - O.y;
    return { x: s.x + k * (c * u - n * v), y: s.y + k * (n * u + c * v) };
  }

  const smallCorners = (s) => bigCorners(s).map((p) => image(s, p));

  /**
   * The point that is its own twin. kind: "point" (there is exactly one),
   * "translation" (there is none) or "identity" (every point is one).
   */
  function fixedPoint(s) {
    const k = ratio(s);
    const a = 1 - k * Math.cos(s.theta), b = k * Math.sin(s.theta);
    const qx = s.x - k * (Math.cos(s.theta) * O.x - Math.sin(s.theta) * O.y);
    const qy = s.y - k * (Math.sin(s.theta) * O.x + Math.cos(s.theta) * O.y);
    const det = a * a + b * b;
    if (Math.sqrt(det) < NONE) {
      const shift = Math.hypot(s.x - O.x, s.y - O.y);
      return { kind: shift < SAME ? "identity" : "translation", point: null };
    }
    return { kind: "point", point: { x: (a * qx - b * qy) / det, y: (b * qx + a * qy) / det } };
  }

  /** The circle through three points, or null when they are (nearly) in line. */
  function circumcircle(p, a, b) {
    const ax = a.x - p.x, ay = a.y - p.y, bx = b.x - p.x, by = b.y - p.y;
    const d = 2 * (ax * by - ay * bx);
    const a2 = ax * ax + ay * ay, b2 = bx * bx + by * by;
    if (a2 < 1e-12 || b2 < 1e-12 || Math.abs(d) <= 1e-12 * Math.sqrt(a2 * b2)) return null;
    const ux = (by * a2 - ay * b2) / d, uy = (ax * b2 - bx * a2) / d;
    return { x: p.x + ux, y: p.y + uy, r: Math.hypot(ux, uy) };
  }

  /** Is z inside (or on) the big rectangle? */
  function inBig(s, z, slack) {
    const e = slack === undefined ? 1e-7 : slack;
    return Math.abs(z.x - O.x) <= Math.abs(s.w) + e && Math.abs(z.y - O.y) <= Math.abs(s.h) + e;
  }

  /** Is z inside (or on) the copy? */
  function inSmall(s, z, slack) {
    const e = slack === undefined ? 1e-7 : slack;
    const k = ratio(s), c = Math.cos(s.theta), n = Math.sin(s.theta);
    const u = c * (z.x - s.x) + n * (z.y - s.y), v = -n * (z.x - s.x) + c * (z.y - s.y);
    return Math.abs(u) <= k * Math.abs(s.w) + e && Math.abs(v) <= k * Math.abs(s.h) + e;
  }

  /** Everything the drawing and the status line need. */
  function compute(s) {
    const big = bigCorners(s);
    const small = smallCorners(s);
    const f = fixedPoint(s);
    const exact = Math.abs(Math.sin(s.theta)) < EXACT;
    const parallel = exact ||
      (Math.abs(small[1].y - small[2].y) < BAND && Math.abs(Math.cos(s.theta)) > 0.5);
    const circles = f.point && !parallel
      ? big.map((p, i) => circumcircle(f.point, p, small[i]))
      : null;
    return {
      big, small, ratio: ratio(s),
      kind: f.kind, point: f.point,
      parallel, exact,
      halfTurned: Math.cos(s.theta) < 0,
      circles,
      nested: small.every((p) => inBig(s, p)),
      pointInside: !!f.point && inSmall(s, f.point),
      onBoard: !!f.point && f.point.x >= 0 && f.point.x <= VIEW.width &&
        f.point.y >= 0 && f.point.y <= VIEW.height,
    };
  }

  /** The line through p and q cut to the board, or null if it misses or p = q. */
  function clipLine(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    if (Math.hypot(dx, dy) < 1e-9) return null;
    let lo = -Infinity, hi = Infinity;
    for (const [from, step, max] of [[p.x, dx, VIEW.width], [p.y, dy, VIEW.height]]) {
      if (step === 0) {
        if (from < 0 || from > max) return null;
        continue;
      }
      const a = (0 - from) / step, b = (max - from) / step;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    }
    if (!(lo <= hi) || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
    return [{ x: p.x + lo * dx, y: p.y + lo * dy }, { x: p.x + hi * dx, y: p.y + hi * dy }];
  }

  const touched = (s) => ({ ...s, moves: s.moves + 1, explored: true });

  /** Keep a half side at least MIN_HALF long, on the side it was dragged to. */
  function half(raw, before) {
    if (Math.abs(raw) >= MIN_HALF) return raw;
    const sign = raw > 0 ? 1 : raw < 0 ? -1 : Math.sign(before) || 1;
    return sign * MIN_HALF;
  }

  /**
   * Drag corner i of the big rectangle (UpdateRect1 + UpdateSecondRect). The
   * rectangle stays centred; the copy takes the new shape but keeps its half
   * diagonal, and a turn within 0.1 rad of straight or upside down is dropped.
   */
  function dragBig(s, i, p) {
    if (!isIndex(i) || !finite(p)) return s;
    const x = clamp(p.x, EDGE, VIEW.width - EDGE), y = clamp(p.y, EDGE, VIEW.height - EDGE);
    const w = half((x - O.x) * SIGNS[i][0], s.w);
    const h = half((y - O.y) * SIGNS[i][1], s.h);
    const flat = Math.abs(s.theta) < SNAP || Math.PI - Math.abs(s.theta) < SNAP;
    return touched({ ...s, w, h, theta: flat ? 0 : s.theta });
  }

  /**
   * Drag corner i of the copy (UpdateRect2): the corner stays on the copy's own
   * circle, so the copy turns about its centre to point that corner at p.
   */
  function turnSmall(s, i, p) {
    if (!isIndex(i) || !finite(p)) return s;
    if (Math.hypot(p.x - s.x, p.y - s.y) < 1e-9) return s;
    const rest = Math.atan2(SIGNS[i][1] * s.h, SIGNS[i][0] * s.w);
    return touched({ ...s, theta: normAngle(Math.atan2(p.y - s.y, p.x - s.x) - rest) });
  }

  /** Turn the copy by an angle (the keyboard's way of dragging its corners). */
  function rotate(s, delta) {
    if (!Number.isFinite(delta)) return s;
    return touched({ ...s, theta: normAngle(s.theta + delta) });
  }

  /** Slide the copy so that its centre is at p (dragging the blue rectangle). */
  function moveSmall(s, p) {
    if (!finite(p)) return s;
    return touched({ ...s, x: clamp(p.x, 0, VIEW.width), y: clamp(p.y, 0, VIEW.height) });
  }

  /** The scrollbar: set the copy's size to value/100 of the big rectangle. */
  function setK(s, value) {
    if (!Number.isFinite(value)) return s;
    const k = Math.round(clamp(value, K_MIN, K_MAX));
    return touched({ ...s, k, r: (k / 100) * Math.hypot(s.w, s.h) });
  }

  function withOption(s, key, value) {
    if (!OPTION_KEYS.includes(key)) return s;
    return touched({ ...s, [key]: Boolean(value) });
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  const result = (s) => (s.explored ? "done" : null);

  return {
    VIEW, O, NAMES, SIGNS, OPTION_KEYS, K_MIN, K_MAX, K_START, SNAP, BAND, EDGE, MIN_HALF,
    start, ratio, bigCorners, smallCorners, image, fixedPoint, circumcircle, inBig, inSmall,
    compute, clipLine, dragBig, turnSmall, rotate, moveSmall, setK, withOption, result,
    normAngle, finite, dist,
  };
})();
