"use strict";

/*
 * Poncelet Theorem, after Alexander Bogomolny's Java applet Poncelet.
 *
 * Two n-gons are inscribed in the same circle. Their sides are paired (side i
 * of one with side i of the other), and the applet keeps paired sides
 * parallel: when you drag a corner, it rebuilds the polygon you dragged from
 * the side directions of the other one (auto update), or moves the matching
 * corner of the other polygon so that one pair becomes parallel (manual).
 * With n-1 pairs parallel, the last pair cannot stay ordinary: the page's
 * claim is that it is parallel when n is even and has equal length when n is
 * odd. That is the Poncelet-theorem droodle.
 *
 * The construction below follows PonceletCanvas bytecode exactly:
 * CreateBasePolygon puts N draggable points on the circle; dragging one is
 * projected back onto the circle (CTKMoveableDoub); ManualUpdate walks the
 * dragged polygon forwards and backwards from the dragged index, and
 * ManualUpdateOfOther moves one corner of the other polygon. The geometric
 * step is GeoSDoub.GetParallelTo + NearestPoint + reflection: the chord from
 * a point on the circle parallel to a given segment ends at the reflection of
 * that point in the foot of the perpendicular from the centre.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, PonceletCore. The position is plain data (numbers, arrays and
 * plain objects) and every function returns a new position instead of
 * changing the one it is given.
 */
const PonceletCore = (() => {
  // PonceletPanel: MinN = 3, MaxN = 34; PonceletCanvas falls back to 5.
  const MIN_N = 3;
  const MAX_N = 34;
  const DEFAULT_N = 5;
  const TAU = Math.PI * 2;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copyPoint = (p) => ({ x: p.x, y: p.y });
  const clone = (position) => ({
    n: position.n,
    auto: position.auto,
    circle: { x: position.circle.x, y: position.circle.y, r: position.circle.r },
    points: position.points.map(copyPoint),
    second: position.second.map(copyPoint),
  });

  /** Nearest point on the circle: what RestrictToCircle's drag does. */
  function clampToCircle(circle, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    const dx = p.x - circle.x, dy = p.y - circle.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-9) return { x: circle.x + circle.r, y: circle.y };
    return { x: circle.x + (dx / d) * circle.r, y: circle.y + (dy / d) * circle.r };
  }

  /** The regular n-gon CreateBasePolygon builds, starting at the top. */
  function regular(n, circle, phase) {
    const start = phase === undefined ? -Math.PI / 2 : phase;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = start + (i * TAU) / n;
      pts.push({ x: circle.x + circle.r * Math.cos(a), y: circle.y + circle.r * Math.sin(a) });
    }
    return pts;
  }

  /**
   * The other end of the chord from p (on the circle) parallel to a->b.
   * This is GeoSDoub.GetParallelTo(p, a, b), NearestPoint(circle, ...) and the
   * reflection 2*m - p of ManualUpdate, with its 0.1 guard kept.
   */
  function chordEnd(circle, p, a, b) {
    const dx = a.x - b.x, dy = a.y - b.y;
    if (Math.hypot(p.x - circle.x, p.y - circle.y) < 0.1) {
      return { x: 2 * circle.x - p.x, y: 2 * circle.y - p.y };
    }
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-12) return copyPoint(p);
    const t = ((circle.x - p.x) * dx + (circle.y - p.y) * dy) / len2;
    const m = { x: p.x + t * dx, y: p.y + t * dy };
    return { x: 2 * m.x - p.x, y: 2 * m.y - p.y };
  }

  /** The position Reset() builds: two copies of a regular n-gon. */
  function start(options) {
    const o = options || {};
    const circle = o.circle
      ? { x: Number(o.circle.x), y: Number(o.circle.y), r: Number(o.circle.r) }
      : { x: 180, y: 130, r: 105 };
    const n = clamp(Math.round(Number(o.n) || DEFAULT_N), MIN_N, MAX_N);
    const points = regular(n, circle);
    return {
      n,
      auto: o.auto === undefined ? true : !!o.auto,
      circle,
      points,
      second: points.map(copyPoint),
    };
  }

  /**
   * PonceletCanvas.ManualUpdate: after dragging A[index], rebuild the rest of
   * A so every side i (i != n-1) is parallel to side i of B. The loops run
   * forwards to n-2 and backwards to 1, so the pair (n-1, 0) is never forced.
   */
  function autoUpdate(position, which, index) {
    const pos = clone(position);
    const A = which === "second" ? pos.second : pos.points;
    const B = which === "second" ? pos.points : pos.second;
    const n = pos.n;
    for (let i = index; i < n - 1; i++) {
      A[i + 1] = chordEnd(pos.circle, A[i], B[i], B[i + 1]);
    }
    for (let i = index; i > 0; i--) {
      A[i - 1] = chordEnd(pos.circle, A[i], B[i], B[i - 1]);
    }
    return pos;
  }

  /**
   * PonceletCanvas.ManualUpdateOfOther: move one corner of the other polygon
   * so that its side j->index is parallel to the dragged side j->index.
   */
  function manualUpdate(position, which, index) {
    const pos = clone(position);
    const A = which === "second" ? pos.second : pos.points;
    const B = which === "second" ? pos.points : pos.second;
    const n = pos.n;
    const j = index === 0 ? 1 : (index - 1 + n) % n;
    B[index] = chordEnd(pos.circle, B[j], A[j], A[index]);
    return pos;
  }

  /** Move corner `index` of `which` ("points" or "second") to `point`. */
  function drag(position, which, index, point) {
    if (which !== "points" && which !== "second") return null;
    if (!Number.isInteger(index) || index < 0 || index >= position.n) return null;
    const p = clampToCircle(position.circle, point);
    if (!p) return null;
    const pos = clone(position);
    (which === "second" ? pos.second : pos.points)[index] = p;
    return pos.auto ? autoUpdate(pos, which, index) : manualUpdate(pos, which, index);
  }

  /** Reset to a regular n-gon, keeping the circle, the mode and the setting. */
  function setN(position, n) {
    return start({ n, auto: position.auto, circle: position.circle });
  }

  function setAuto(position, on) {
    const pos = clone(position);
    pos.auto = !!on;
    return pos;
  }

  /** For every paired side: parallel? equal length? and the two lengths. */
  function pairs(position) {
    const { n, points, second } = position;
    const out = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = points[j].x - points[i].x, ay = points[j].y - points[i].y;
      const bx = second[j].x - second[i].x, by = second[j].y - second[i].y;
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      const cross = Math.abs(ax * by - ay * bx);
      const parallel = cross <= 1e-7 * Math.max(1e-12, la * lb);
      const equal = Math.abs(la - lb) <= 1e-7 * Math.max(1, la, lb);
      out.push({ index: i, parallel, equal, lengthA: la, lengthB: lb });
    }
    return out;
  }

  /** Counts for the status line: parallel, equal-but-not-parallel, rest. */
  function summary(position) {
    let parallel = 0, equalOnly = 0, broken = 0;
    const open = [];
    for (const pair of pairs(position)) {
      if (pair.parallel) parallel++;
      else if (pair.equal) equalOnly++;
      else broken++;
      if (!pair.parallel) open.push(pair.index);
    }
    return { n: position.n, parallel, equalOnly, broken, open };
  }

  /** Angle of p round the circle, in radians from the positive x axis. */
  function angle(p, circle) {
    return Math.atan2(p.y - circle.y, p.x - circle.x);
  }

  return {
    MIN_N, MAX_N, DEFAULT_N,
    start, drag, setN, setAuto,
    pairs, summary, angle,
    chordEnd, clampToCircle, regular,
  };
})();
