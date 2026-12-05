"use strict";

/*
 * Six Points, Three Lines — the geometry behind Alexander Bogomolny's applet
 * SixPointsThreeLines, an illustration of the Pivot theorem and of Miquel's
 * theorem.
 *
 * Three lines a0, a1, a2 meet in three corners D0 = a1∩a2, D1 = a0∩a2 and
 * D2 = a0∩a1, and a point Ai slides on each line ai. The circles A1A2D0,
 * A2A0D1 and A0A1D2 always pass through one common point P; when A0, A1, A2
 * lie on one line, the circle D0D1D2 passes through P as well.
 *
 * The one idea the code relies on: two circles that share a point S meet
 * again at the mirror image of S in the line joining their centres, so P is
 * found without solving a quadratic, tangent circles included.
 *
 * Lines are stored as the applet stores them: two end points p1, p2 and the
 * parameter t of the point on the line, A = t·p1 + (1 − t)·p2. Dragging a
 * line keeps t, so its point rides along; dragging a point moves it anywhere
 * on the infinite line, while t is held inside [0, 1] (DoubLine.UpdateMidPoint).
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SixPointsThreeLinesCore, so the page loads it with a
 * plain <script> and porting/check-six-points-three-lines.mjs loads it in
 * Node. Positions are plain data, and functions return a new position without
 * changing what they were given.
 */
const SixPointsThreeLinesCore = (() => {
  // The page embeds the applet at 500×450; 22 of the height is the checkbox
  // row and 10 the imprint, which leaves this canvas.
  const VIEW = { width: 500, height: 418 };
  const COEF = 0.7; // SixPointsThreeLinesCanvas.Coef
  const COLLINEAR_SIN = 0.01; // AreCollinear: |sin of the angle at A0|
  const COINCIDE = 1; // AreCollinear: a distance from A0 below this
  const END_ZONE = 0.1; // MoveableLineAdvanced.Inside: t < 0.1 or t > 0.9 rotates
  const GRAB = 5; // ... and within 5 units of the line
  const EDGE = 10; // a dragged point stays this far inside the picture
  const MIN_LENGTH = 20; // the two ends of a line may not close up further
  const REACH = 3000; // how far from the picture a line's end may be carried
  const FLAT_RADIUS = 20000; // a circle this large is drawn as a straight line
  const MEETS = 1.5; // the fourth circle "passes through P" within this

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const inView = (p, pad) => finite(p) && p.x >= (pad || 0) && p.y >= (pad || 0) &&
    p.x <= VIEW.width - (pad || 0) && p.y <= VIEW.height - (pad || 0);

  /** GeoSDoub.Intersect: lines p–q and r–s; null where the applet gets NaN. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (!(Math.abs(det) >= 1)) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** FindCircumcenter and the canvas's GetCircle (mean of the three radii). */
  function circumcircle(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const o = intersect(m1, { x: m1.x + b.y - a.y, y: m1.y - b.x + a.x },
      m2, { x: m2.x + c.y - b.y, y: m2.y - c.x + b.x });
    if (!o) return null;
    return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** The parameter of p's projection: p ≈ t·p1 + (1 − t)·p2. */
  function paramOf(line, p) {
    const dx = line.p1.x - line.p2.x, dy = line.p1.y - line.p2.y;
    const len2 = dx * dx + dy * dy;
    return len2 > 0 ? (dx * (p.x - line.p2.x) + dy * (p.y - line.p2.y)) / len2 : 0;
  }

  /** DoubLine.CreateMidPoint. */
  const atParam = (line, t) => ({
    x: line.p1.x * t + line.p2.x * (1 - t),
    y: line.p1.y * t + line.p2.y * (1 - t),
  });

  /**
   * The parameters between which the line runs inside the picture, shrunk by
   * `pad`, as [lo, hi]; null when it misses the picture.
   */
  function visibleRange(line, pad) {
    const start = line.p2;
    const d = { x: line.p1.x - line.p2.x, y: line.p1.y - line.p2.y };
    let lo = -Infinity, hi = Infinity;
    for (const [axis, size] of [["x", VIEW.width], ["y", VIEW.height]]) {
      if (Math.abs(d[axis]) < 1e-12) {
        if (start[axis] < pad || start[axis] > size - pad) return null;
        continue;
      }
      const a = (pad - start[axis]) / d[axis];
      const b = (size - pad - start[axis]) / d[axis];
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    }
    return lo <= hi && Number.isFinite(lo) && Number.isFinite(hi) ? [lo, hi] : null;
  }

  /** Where an end of the line can be shown: the end, or the picture's edge. */
  function endPosition(line, end) {
    const t = end === 1 ? 1 : 0;
    const range = visibleRange(line, EDGE);
    return atParam(line, range ? clamp(t, range[0], range[1]) : t);
  }

  /**
   * MoveableLineAdvanced.Inside: what a press at m takes hold of. "end1" and
   * "end2" rotate the line about the other end; "middle" slides it.
   */
  function grabZone(line, m, tolerance) {
    const dx = line.p1.x - line.p2.x, dy = line.p1.y - line.p2.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return null;
    const mx = line.p1.x - m.x, my = line.p1.y - m.y;
    const along = dx * mx + dy * my;
    const s = along / len2; // 0 at p1, 1 at p2
    const away = Math.sqrt(Math.max(0, mx * mx + my * my - (along * along) / len2));
    if (!(away < (tolerance === undefined ? GRAB : tolerance))) return null;
    return s < END_ZONE ? "end1" : s > 1 - END_ZONE ? "end2" : "middle";
  }

  /** SixPointsThreeLinesCanvas.init. */
  function start(options) {
    const o = options || {};
    const w = VIEW.width, h = VIEW.height;
    const cx = w / 2, cy = h / 2;
    const ends = [
      [{ x: cx + Math.floor(w / 10), y: 0 }, { x: cx, y: h }],
      [{ x: 0, y: cy }, { x: w, y: cy }],
      [{ x: 0, y: cy - 100 }, { x: w, y: cy + Math.floor(h / 4) }],
    ];
    const lines = ends.map(([p1, p2]) => ({ p1, p2, t: COEF }));
    return {
      lines,
      A: lines.map((l) => atParam(l, l.t)),
      // The applet reads a parameter "show", which the page does not set (it
      // sets "ShowNames" to 0): either way the names start hidden.
      showNames: o.showNames === true,
      moves: 0,
      explored: false,
    };
  }

  const touched = (state, changes) =>
    Object.assign({}, state, changes, { moves: state.moves + 1, explored: true });

  /** Point Ai dragged towards p: it stays on its line, inside the picture. */
  function withPoint(state, i, p) {
    const line = state.lines[i];
    if (!line || !finite(p)) return state;
    let s = paramOf(line, p);
    const range = visibleRange(line, EDGE) || visibleRange(line, 0);
    if (range) s = clamp(s, range[0], range[1]);
    const lines = state.lines.slice();
    lines[i] = { p1: line.p1, p2: line.p2, t: clamp(s, 0, 1) };
    const A = state.A.slice();
    A[i] = atParam(line, s);
    return touched(state, { lines, A });
  }

  /** An arrow key on Ai: a full step along the line, towards the arrow. */
  function stepPoint(state, i, dx, dy) {
    const line = state.lines[i];
    if (!line) return state;
    const ux = line.p2.x - line.p1.x, uy = line.p2.y - line.p1.y;
    const len = Math.hypot(ux, uy), step = Math.hypot(dx, dy);
    if (!(len > 0) || !(step > 0)) return state;
    const dot = (ux * dx + uy * dy) / (len * step);
    if (Math.abs(dot) < 0.05) return state; // the arrow points across the line
    const k = (Math.sign(dot) * step) / len;
    return withPoint(state, i, { x: state.A[i].x + ux * k, y: state.A[i].y + uy * k });
  }

  /**
   * Line i dragged by (dx, dy): part "end1" or "end2" moves that end alone,
   * "middle" moves both. The point Ai goes to the line's parameter t. A move
   * that would close the ends up or lose the line from the picture is
   * refused (the same state comes back).
   */
  function withLine(state, i, part, dx, dy) {
    const line = state.lines[i];
    if (!line || !["end1", "end2", "middle"].includes(part)) return state;
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return state;
    const shift = (p, on) => (on ? { x: p.x + dx, y: p.y + dy } : copy(p));
    const next = {
      p1: shift(line.p1, part !== "end2"),
      p2: shift(line.p2, part !== "end1"),
      t: line.t,
    };
    const near = (p) => p.x >= -REACH && p.y >= -REACH &&
      p.x <= VIEW.width + REACH && p.y <= VIEW.height + REACH;
    if (dist(next.p1, next.p2) < MIN_LENGTH || !near(next.p1) || !near(next.p2) ||
      !visibleRange(next, 2 * EDGE)) return state;
    const lines = state.lines.slice();
    lines[i] = next;
    const A = state.A.slice();
    A[i] = atParam(next, next.t);
    return touched(state, { lines, A });
  }

  /** AreCollinear. */
  function collinear(a, b, c) {
    const ab = dist(a, b), ac = dist(a, c);
    if (ab < COINCIDE || ac < COINCIDE) return true;
    const sine = ((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / ab / ac;
    return Math.abs(sine) < COLLINEAR_SIN;
  }

  /** GetLine: the two of the three points that have the third between them. */
  function spanOf(a, b, c) {
    const between = (p, q, r) => (p.x - q.x) * (p.x - r.x) + (p.y - q.y) * (p.y - r.y) <= 0;
    if (between(b, a, c)) return [a, c];
    if (between(c, a, b)) return [a, b];
    return [b, c];
  }

  /** Where circles (or straight "circles") X and Y meet again, away from S. */
  function secondMeeting(X, Y, s) {
    if (X.circle && Y.circle) {
      const a = X.circle, b = Y.circle;
      const ux = b.x - a.x, uy = b.y - a.y, len2 = ux * ux + uy * uy;
      const scale = Math.max(1, a.r);
      if (!(len2 > 1e-12 * scale * scale)) return null; // one and the same circle
      const k = (ux * (s.x - a.x) + uy * (s.y - a.y)) / len2;
      return { x: 2 * (a.x + ux * k) - s.x, y: 2 * (a.y + uy * k) - s.y };
    }
    const flat = X.flat ? X : Y.flat ? Y : null;
    const round = X.circle ? X : Y.circle ? Y : null;
    if (!flat || !round) return null;
    const ux = flat.flat[1].x - flat.flat[0].x, uy = flat.flat[1].y - flat.flat[0].y;
    const len2 = ux * ux + uy * uy;
    if (!(len2 > 1e-12)) return null;
    const k = (-2 * (ux * (s.x - round.circle.x) + uy * (s.y - round.circle.y))) / len2;
    return { x: s.x + ux * k, y: s.y + uy * k };
  }

  /** SixPointsThreeLinesCanvas.Compute: everything the picture shows. */
  function compute(state) {
    const A = state.A, L = state.lines;
    const D = [], rings = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      // The applet keeps the last D when lines turn parallel; here it is gone.
      D[i] = intersect(L[j].p1, L[j].p2, L[k].p1, L[k].p2);
      rings[i] = {
        circle: D[i] ? circumcircle(A[j], A[k], D[i]) : null,
        // With D at infinity the circle through it is the line AjAk.
        flat: !D[i] && dist(A[j], A[k]) > 1e-6 ? [A[j], A[k]] : null,
      };
    }
    const estimates = [];
    if (D.some(Boolean)) {
      for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) {
        const p = secondMeeting(rings[x], rings[y], A[3 - x - y]);
        if (finite(p)) estimates.push(p);
      }
    }
    const P = estimates.length ? {
      x: estimates.reduce((s, p) => s + p.x, 0) / estimates.length,
      y: estimates.reduce((s, p) => s + p.y, 0) / estimates.length,
    } : null;
    const inLine = collinear(A[0], A[1], A[2]);
    const parallel = D.map((d) => !d);
    const concurrent = D.every(Boolean) &&
      Math.max(dist(D[0], D[1]), dist(D[1], D[2]), dist(D[2], D[0])) < 1;
    const fourth = inLine && D.every(Boolean) && !concurrent
      ? circumcircle(D[0], D[1], D[2]) : null;
    const miss = fourth && P ? Math.abs(dist(P, fourth) - fourth.r) : null;
    return {
      D,
      circles: rings.map((r) => r.circle),
      flats: rings.map((r) => r.flat),
      estimates,
      P,
      parallel,
      concurrent,
      collinear: inLine,
      span: inLine ? spanOf(A[0], A[1], A[2]) : null,
      fourth,
      miss,
    };
  }

  /**
   * Not in the applet: moves one point along its line (A2 if possible, else
   * A1, else A0) onto the line through the other two. Null if none can go.
   */
  function lineUp(state) {
    for (const k of [2, 1, 0]) {
      const a = state.A[(k + 1) % 3], b = state.A[(k + 2) % 3];
      if (dist(a, b) < COINCIDE) continue;
      const line = state.lines[k];
      const p = intersect(a, b, line.p1, line.p2);
      if (!inView(p, EDGE) || dist(p, a) < 8 || dist(p, b) < 8) continue;
      const next = withPoint(state, k, p);
      return { state: next, moved: k };
    }
    return null;
  }

  function withNames(state, on) {
    return touched(state, { showNames: Boolean(on) });
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, COEF, COLLINEAR_SIN, END_ZONE, GRAB, EDGE, MIN_LENGTH, FLAT_RADIUS, MEETS,
    copy, finite, dist, clamp, inView, intersect, circumcircle, paramOf, atParam,
    visibleRange, endPosition, grabZone, start, withPoint, stepPoint, withLine,
    withNames, collinear, spanOf, secondMeeting, compute, lineUp, touched, result,
  };
})();
