"use strict";

/*
 * Six Concyclic Points — the geometry behind Alexander Bogomolny's applet
 * SixConcyclicPoints, on the cut-the-knot page "Six Concyclic Points"
 * (Curriculum/Geometry/SixConcyclicPoints.shtml).
 *
 * Take a triangle ABC, any point P, and points A′, B′, C′ on the lines PA, PB,
 * PC. Three circles, through {P, B′, C′}, {P, C′, A′} and {P, A′, B′}, cross
 * the side lines BC, CA and AB in two points each: A1 A2, B1 B2, C1 C2. All six
 * lie on one circle. The key idea: P has the same power (zero) in all three
 * small circles and two of them share a second point on a cevian, so each
 * cevian is a radical axis, and each corner of ABC has equal power in the two
 * circles whose axis runs through it.
 *
 * This is a transcription of SixConcyclicPointsCanvas (init, Compute,
 * UpgradePoints) with GeoSDoub.FindCircumcenter, Intersect and NearestPoint
 * and DoubLine.CreateMidPoint / UpdateMidPoint:
 *   - each cevian point remembers a fraction t: S = A + t·(P − A), starting at
 *     0.3, 0.4 and 0.5. Dragging a corner moves only its own cevian point,
 *     dragging P moves all three;
 *   - a dragged cevian point slides along the whole line PA, but the fraction
 *     it remembers is cut to the range 0..1, so it jumps back to the segment
 *     the next time P or its corner moves;
 *   - a circle through three points does not exist when twice the area of
 *     their triangle is under 1 square unit;
 *   - the big circle is drawn through the first crossing point on each of the
 *     three side lines, and only when all three exist.
 * One deliberate difference: when a small circle stops existing the applet
 * went on using the last one it had; here it is simply absent.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SixConcyclicPointsCore, so the page loads it with a
 * plain <script> and porting/check-six-concyclic-points.mjs loads it in Node.
 * Positions are plain data, and functions return a new position without
 * changing what they got.
 */
const SixConcyclicPointsCore = (() => {
  // A 500×450 applet, less its 22px checkbox panel and 10px imprint strip.
  const VIEW = { width: 500, height: 418 };
  const EDGE = 8; // keep a dragged handle inside the viewBox
  const CORNERS = ["A", "B", "C"];
  const CEVIAN = ["Ap", "Bp", "Cp"]; // A′, B′, C′
  const NAMES = CORNERS.concat("P", CEVIAN);
  const ANGLES = [0.39269908169872414, 4.71238898038469, 2.792526803190927]; // init
  const COEF = [0.3, 0.4, 0.5]; // weight of P in each cevian point
  const SNAP = 0.1; // NearestPoint: SqDist(m1, p) < 0.1 returns p
  const FLAT = 1; // GeoSDoub.Intersect: |det| < 1 has no intersection
  /*
   * Circle i passes through P, S[i] and S[i+1] and is intersected with the side
   * line from corner i to corner i+1. So circle 0 is Oc (on AB, points C1 C2),
   * circle 1 is Oa (on BC) and circle 2 is Ob (on CA).
   */
  const CIRCLES = [
    { name: "Oc", cevians: [0, 1], side: [0, 1], points: "C" },
    { name: "Oa", cevians: [1, 2], side: [1, 2], points: "A" },
    { name: "Ob", cevians: [2, 0], side: [2, 0], points: "B" },
  ];

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  /** The point dividing a→p: a at t = 0, p at t = 1. */
  const along = (a, p, t) => ({ x: p.x * t + a.x * (1 - t), y: p.y * t + a.y * (1 - t) });
  const onBoard = (p) => p.x >= 0 && p.x <= VIEW.width && p.y >= 0 && p.y <= VIEW.height;
  const clampToBoard = (p) => ({
    x: clamp(p.x, EDGE, VIEW.width - EDGE),
    y: clamp(p.y, EDGE, VIEW.height - EDGE),
  });

  /** GeoSDoub.Intersect for the lines p q and r s, or null. */
  function lineIntersection(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (!(Math.abs(det) >= FLAT)) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** FindCircumcenter, then GetCircle's mean of the three distances. */
  function circumcircle(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const u = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
    const v = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
    const o = lineIntersection(m1, u, m2, v);
    if (!finite(o)) return null;
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    return Number.isFinite(r) ? { x: o.x, y: o.y, r } : null;
  }

  /**
   * GeoSDoub.Intersect(circle, line m1 m2): two points on the whole line, or
   * null. IntersectX (used when the line rises more than 1 unit) lists the
   * point with the larger y first; IntersectY the one with the larger x.
   */
  function circleLine(circle, m1, m2) {
    const steep = Math.abs(m1.y - m2.y) > 1;
    if (!steep && !(Math.abs(m1.x - m2.x) > 1)) return null;
    const u = steep ? "y" : "x", v = steep ? "x" : "y"; // solve for u
    const k = (m1[v] - m2[v]) / (m1[u] - m2[u]);
    const n = m2[v] - k * m2[u];
    const q = k * k + 1;
    const half = k * (n - circle[v]) - circle[u];
    const rest = circle[u] * circle[u] + (n - circle[v]) * (n - circle[v]) - circle.r * circle.r;
    const disc = half * half - q * rest;
    if (!(disc >= 0)) return null;
    return [1, -1].map((sign) => {
      const w = (-half + sign * Math.sqrt(disc)) / q;
      return steep ? { x: k * w + n, y: w } : { x: w, y: k * w + n };
    });
  }

  /** The opening picture of SixConcyclicPointsCanvas.init. */
  function start(options) {
    const o = options || {};
    const cx = Math.floor(VIEW.width / 2), cy = Math.floor((VIEW.height * 13) / 20);
    const radius = Math.floor(Math.min(VIEW.width, VIEW.height) / 2);
    const state = {
      P: { x: cx, y: cy },
      t: COEF.slice(),
      showNames: typeof o.showNames === "boolean" ? o.showNames : false,
      moves: 0,
      explored: false,
    };
    CORNERS.forEach((name, i) => {
      state[name] = { x: cx + radius * Math.cos(ANGLES[i]), y: cy + radius * Math.sin(ANGLES[i]) };
    });
    CEVIAN.forEach((name, i) => { state[name] = along(state[CORNERS[i]], state.P, state.t[i]); });
    return state;
  }

  /** Everything the drawing needs, in SixConcyclicPointsCanvas.Compute's order. */
  function compute(state) {
    const corner = CORNERS.map((n) => state[n]);
    const S = CEVIAN.map((n) => state[n]);
    const circles = CIRCLES.map((c) =>
      circumcircle(state.P, S[c.cevians[0]], S[c.cevians[1]]));
    const crossings = CIRCLES.map((c, i) =>
      circles[i] ? circleLine(circles[i], corner[c.side[0]], corner[c.side[1]]) : null);
    const status = CIRCLES.map((c, i) => {
      if (!circles[i]) return "flat"; // no circle through P and the two points
      if (crossings[i]) return "ok";
      const [a, b] = c.side.map((k) => corner[k]);
      return Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1 ? "miss" : "noside";
    });
    const all = crossings.every(Boolean);
    const common = all ? circumcircle(crossings[0][0], crossings[1][0], crossings[2][0]) : null;
    const points = [];
    crossings.forEach((pair, i) => {
      if (pair) pair.forEach((p, j) => points.push({ name: CIRCLES[i].points + (j + 1), x: p.x, y: p.y }));
    });
    // How far the worst crossing point is from the big circle, in board units.
    const error = common
      ? Math.max(...points.map((p) => Math.abs(dist(p, common) - common.r))) : null;
    return {
      circles, crossings, status, common, points, error,
      offBoard: points.filter((p) => !onBoard(p)).length,
    };
  }

  /** The nearest point of the line P–A_i to q, kept on the board. */
  function slide(state, i, q) {
    const a = state[CORNERS[i]], p = state.P;
    const dx = p.x - a.x, dy = p.y - a.y, len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return { point: copy(p), t: state.t[i] };
    let t = ((q.x - a.x) * dx + (q.y - a.y) * dy) / len2;
    // Stay inside the board: A and P are on it, so 0..1 always qualifies.
    let lo = -Infinity, hi = Infinity;
    for (const [from, d, max] of [[a.x, dx, VIEW.width - EDGE], [a.y, dy, VIEW.height - EDGE]]) {
      if (d === 0) continue;
      const u = (EDGE - from) / d, w = (max - from) / d;
      lo = Math.max(lo, Math.min(u, w));
      hi = Math.min(hi, Math.max(u, w));
    }
    t = clamp(t, Math.min(lo, 0), Math.max(hi, 1));
    // NearestPoint leaves a point within √0.1 of P where it was put.
    const near = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < SNAP;
    return { point: near ? copy(q) : along(a, p, t), t: clamp(t, 0, 1) };
  }

  function afterAction(state) {
    return { ...state, moves: state.moves + 1, explored: true };
  }

  /** A new position with one of the seven draggable points moved. */
  function withPoint(state, name, q) {
    if (!NAMES.includes(name) || !finite(q)) return state;
    const next = { ...state, t: state.t.slice() };
    const s = CEVIAN.indexOf(name);
    if (s >= 0) {
      const moved = slide(state, s, q);
      next[name] = moved.point;
      next.t[s] = moved.t;
    } else {
      next[name] = clampToBoard(q);
      CEVIAN.forEach((point, i) => {
        if (name === "P" || name === CORNERS[i]) {
          next[point] = along(next[CORNERS[i]], next.P, next.t[i]);
        }
      });
    }
    return afterAction(next);
  }

  /** A new position with the applet's one switch, "names", changed. */
  function withOption(state, name, value) {
    if (name !== "showNames") return state;
    return afterAction({ ...state, showNames: Boolean(value) });
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, EDGE, CORNERS, CEVIAN, NAMES, CIRCLES, ANGLES, COEF, SNAP, FLAT,
    start, compute, withPoint, withOption, afterAction, result, slide,
    copy, dist, midpoint, finite, clamp, along, onBoard, clampToBoard,
    lineIntersection, circumcircle, circleLine,
  };
})();
