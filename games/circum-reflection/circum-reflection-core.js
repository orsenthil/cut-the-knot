"use strict";

/*
 * Circum Reflection — Alexander Bogomolny's applet CircumReflection, the
 * picture on his "Circles and Reflections in a Triangle" page.
 *
 * Drag a triangle ABC and a point P in its plane. Reflect P in the three
 * side lines: K_a in BC, K_b in CA and K_c in AB. The claim on the page is
 * that the circumcircles of ABC, A K_b K_c, B K_c K_a and C K_a K_b all pass
 * through one point Q (the second meeting of the first two circles).
 *
 * The applet's own arithmetic is kept where it is visible in the bytecode:
 * GeoSDoub.Intersect refuses determinants below 1, FindCircumcenter goes
 * through two perpendicular bisectors, GetCircle averages the three centre
 * distances, ReflectPointInLine is the rotation of the point about a side
 * end by twice an angle (here computed as 2*foot - P, the same point), the
 * circle–circle Other() test uses a distance of 2, and the opening points
 * sit at angles -1.6, -4.0 and -0.2 on a circle of radius min(W,H)/5 with P
 * at radius-20 and a random angle between pi/4 and 3pi/8 (fixed at the
 * middle of that range here so the opening picture repeats).
 *
 * The panel's four switches, in the applet's wording, are perpendiculars
 * (off), circles (on), cross points (off) and names (on, from the page's
 * ShowNames parameter). There is no win or loss: a first move counts as
 * exploring the picture.
 *
 * This file is the logic only: no document, no window, no storage. It
 * defines one global, CircumReflectionCore, so the page loads it with a
 * plain <script> and porting/check-circum-reflection.mjs loads it in Node.
 * Positions are plain data and nothing here mutates them.
 */
const CircumReflectionCore = (() => {
  // The page runs the picture at 500 by 450 including its panel; this
  // 480 by 360 board keeps the same init() proportions (radius min(W,H)/5,
  // P at radius-20) at a size where the four handles stay apart on a phone.
  const WIDTH = 480;
  const HEIGHT = 360;
  const PAD = 12;          // room for a handle and its label
  const MIN_GAP = 16;      // two corners closer than this are refused
  const NAMES = ["A", "B", "C", "P"];
  const OPTION_KEYS = ["perpendiculars", "circles", "crossPoints", "names"];
  const OPENING_ANGLES = { A: -1.6, B: -4.0, C: -0.2 };
  const P_ANGLE = (Math.PI / 4 + (3 * Math.PI) / 8) / 2; // mid random range
  const P_INSET = 20;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => point(
    clamp(p.x, PAD, WIDTH - PAD),
    clamp(p.y, PAD, HEIGHT - PAD),
  );
  const twiceArea = (a, b, c) => cross(sub(b, a), sub(c, a));

  /** GeoSDoub.Intersect: NaN when |det| < 1, exactly as in the applet. */
  function intersect(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return point(NaN, NaN);
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.FindCircumcenter, through two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const ab = midpoint(a, b), bc = midpoint(b, c);
    const p = point(ab.x + (b.y - a.y), ab.y - (b.x - a.x));
    const q = point(bc.x + (c.y - b.y), bc.y - (c.x - b.x));
    return intersect(ab, p, bc, q);
  }

  /**
   * Canvas.GetCircle(a,b,c): centre from FindCircumcenter, radius the mean
   * of the three distances from that centre (the applet's own definition).
   */
  function getCircle(a, b, c) {
    const center = circumcenter(a, b, c);
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    const valid = finite(center) && Number.isFinite(radius) && radius > 1e-12;
    return { center, radius, valid };
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    if (![p, a, b].every(finite)) return point(NaN, NaN);
    // GeoSDoub.NearestPoint returns p itself within 0.1 of a squared.
    if (sqDist(a, p) < 0.1) return point(p.x, p.y);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return point(NaN, NaN);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return point(a.x + dx * t, a.y + dy * t);
  }

  /**
   * Reflection of p in the line through a and b. The applet rotates p
   * about b by twice the angle at b; that point is 2*foot - p.
   */
  function reflectInLine(p, a, b) {
    if (![p, a, b].every(finite)) return point(NaN, NaN);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return point(NaN, NaN);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return point(2 * (a.x + dx * t) - p.x, 2 * (a.y + dy * t) - p.y);
  }

  /** The smaller angle at v between the rays to p and q, in [0, PI]. */
  function angleAt(v, p, q) {
    const u = sub(p, v), w = sub(q, v);
    const lu = Math.hypot(u.x, u.y), lw = Math.hypot(w.x, w.y);
    if (!lu || !lw) return NaN;
    return Math.acos(clamp(dot(u, w) / (lu * lw), -1, 1));
  }

  /** Points common to two circles: none, one (tangent) or two. */
  function circleIntersections(c1, c2) {
    if (!c1.valid || !c2.valid) return [];
    const d = dist(c1.center, c2.center);
    if (!(d > 1e-12) || d > c1.radius + c2.radius || d < Math.abs(c1.radius - c2.radius)) return [];
    const a = (c1.radius ** 2 - c2.radius ** 2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, c1.radius ** 2 - a * a));
    const base = point(
      c1.center.x + (a * (c2.center.x - c1.center.x)) / d,
      c1.center.y + (a * (c2.center.y - c1.center.y)) / d,
    );
    if (h < 1e-12) return [base];
    const off = point(
      (-(c2.center.y - c1.center.y) * h) / d,
      ((c2.center.x - c1.center.x) * h) / d,
    );
    return [add(base, off), sub(base, off)];
  }

  /**
   * Canvas.Other(p, points): the applet picks points[1] when points[0] is
   * within 2 units of p, and points[0] otherwise.
   */
  function otherPoint(p, points) {
    if (!points || points.length < 2) return null;
    return dist(p, points[0]) < 2 ? points[1] : points[0];
  }

  /** The orthocenter, from two altitudes, or null when there is none. */
  function orthocenter(a, b, c) {
    const fa = foot(a, b, c), fb = foot(b, c, a);
    const h = intersect(a, fa, b, fb);
    return finite(h) ? h : null;
  }

  /** Canvas.init(): A, B, C on a small circle, P just inside it. */
  function opening() {
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    const r = Math.min(WIDTH, HEIGHT) / 5;
    const at = (t, d) => point(cx + d * Math.cos(t), cy + d * Math.sin(t));
    return {
      A: at(OPENING_ANGLES.A, r),
      B: at(OPENING_ANGLES.B, r),
      C: at(OPENING_ANGLES.C, r),
      P: at(P_ANGLE, r - P_INSET),
    };
  }

  const DEFAULT_POINTS = opening();

  /** The position a new illustration starts from. */
  function start(options) {
    const o = options || {};
    const s = { moves: 0, explored: false };
    for (const name of NAMES) {
      s[name] = clampPoint(finite(o[name]) ? o[name] : DEFAULT_POINTS[name]);
    }
    s.perpendiculars = o.perpendiculars === undefined ? false : !!o.perpendiculars;
    s.circles = o.circles === undefined ? true : !!o.circles;
    s.crossPoints = o.crossPoints === undefined ? false : !!o.crossPoints;
    s.names = o.names === undefined ? true : !!o.names;
    return s;
  }

  function reset(state) {
    const s = start({
      perpendiculars: state.perpendiculars, circles: state.circles,
      crossPoints: state.crossPoints, names: state.names,
    });
    s.explored = state.explored;
    return s;
  }

  /** Move one dot, tick one of the applet's four boxes, or reset. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (m.name !== "P" && ["A", "B", "C"].some((n) =>
        n !== m.name && dist(p, state[n]) < MIN_GAP)) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = reset(state);
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A small arrow-key step for one dot. */
  function nudge(state, name, dx, dy) {
    const p = state && state[name];
    return finite(p) ? move(state, { type: "point", name, point: add(p, point(dx, dy)) }) : null;
  }

  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** A demo has nothing to win: a move counts as exploring it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /**
   * The whole construction at a position. K_a, K_b, K_c are the reflections
   * of P in BC, CA, AB. The "cross" points are where the lines P-K_a,
   * P-K_b and P-K_c meet the sidelines (the applet's cross-points option).
   * Q is the second meeting of the circumcircle and the circle through
   * A, K_b and K_c, the point the applet marks when its circles are shown.
   */
  function compute(state) {
    if (!state || !NAMES.every((n) => finite(state[n]))) {
      return { degenerate: true, reason: "points" };
    }
    const { A, B, C, P } = state;
    const K = {
      a: reflectInLine(P, B, C),
      b: reflectInLine(P, C, A),
      c: reflectInLine(P, A, B),
    };
    const feet = {
      a: foot(P, B, C),
      b: foot(P, C, A),
      c: foot(P, A, B),
    };
    const cross = [
      intersect(P, K.a, B, A), intersect(P, K.a, A, C),
      intersect(P, K.b, A, B), intersect(P, K.b, B, C),
      intersect(P, K.c, A, C), intersect(P, K.c, C, B),
    ];
    const circles = {
      circum: getCircle(A, B, C),
      a: getCircle(A, K.b, K.c),
      b: getCircle(B, K.c, K.a),
      c: getCircle(C, K.a, K.b),
    };
    const H = orthocenter(A, B, C);

    let Q = null;
    let qState = "ok";
    const cs = circles;
    if (!cs.circum.valid || !cs.a.valid) {
      qState = "no-circle";
    } else {
      const scale = Math.max(1, cs.circum.radius, cs.a.radius);
      const sameCentre = dist(cs.circum.center, cs.a.center) < 1e-9 * scale;
      const sameRadius = Math.abs(cs.circum.radius - cs.a.radius) < 1e-9 * scale;
      if (sameCentre && sameRadius) {
        qState = "coincident";
      } else {
        const pts = circleIntersections(cs.a, cs.circum);
        if (pts.length === 0) {
          qState = "none";
        } else if (pts.length === 1) {
          qState = "tangent";
          Q = pts[0];
        } else {
          // The meeting other than A (the applet's Other() test, by size).
          Q = dist(pts[0], A) >= dist(pts[1], A) ? pts[0] : pts[1];
        }
      }
    }

    const invalidCircles = Object.keys(circles).filter((k) => !circles[k].valid);
    const qGap = {};
    for (const k of Object.keys(circles)) {
      qGap[k] = Q && circles[k].valid
        ? Math.abs(dist(circles[k].center, Q) - circles[k].radius)
        : NaN;
    }
    const gaps = Object.values(qGap).filter(Number.isFinite);
    return {
      degenerate: false,
      A, B, C, P, K, feet, cross, circles, H, Q, qState,
      invalidCircles,
      qGap,
      maxQGap: gaps.length ? Math.max(...gaps) : NaN,
      triangleDegenerate: Math.abs(twiceArea(A, B, C)) < 1e-9,
    };
  }

  /**
   * How far the construction is from the page's claim. Every finite entry
   * is zero when the claim holds for the circles that are defined.
   */
  function residuals(state, g) {
    if (!state || !g || g.degenerate) return null;
    const { A, B, C, P, K, feet, Q, circles, H } = g;
    const scale = Math.max(1, dist(A, B), dist(B, C), dist(C, A));
    const rel = (v) => (Number.isFinite(v) ? v / scale : NaN);
    const qOn = {};
    for (const k of Object.keys(circles)) qOn[k] = rel(g.qGap[k]);
    const finiteGaps = Object.values(qOn).filter(Number.isFinite);
    const midGap = (k) => dist(midpoint(P, K[k]), feet[k]) / scale;
    return {
      qOn,
      concur: finiteGaps.length ? Math.max(...finiteGaps) : NaN,
      // A corner is on the mirror lines, so it stays as far from each
      // reflection as from P itself.
      vertexDistances: Math.max(
        Math.abs(dist(A, K.b) - dist(A, P)), Math.abs(dist(A, K.c) - dist(A, P)),
        Math.abs(dist(B, K.c) - dist(B, P)), Math.abs(dist(B, K.a) - dist(B, P)),
        Math.abs(dist(C, K.a) - dist(C, P)), Math.abs(dist(C, K.b) - dist(C, P)),
      ) / scale,
      // Each foot is the midpoint of P and its reflection.
      midpoints: Math.max(midGap("a"), midGap("b"), midGap("c")),
      atOrthocenter: H && finite(P) ? dist(P, H) / scale : NaN,
    };
  }

  const CIRCLE_NAMES = {
    circum: "the circle through A, B and C",
    a: "the circle through A, K_b and K_c",
    b: "the circle through B, K_c and K_a",
    c: "the circle through C, K_a and K_b",
  };

  /** The status line: what the drawing shows, in plain words. */
  function describe(state) {
    const g = compute(state);
    if (g.degenerate) return "Move A, B, C or P to draw the construction.";
    if (g.triangleDegenerate || !g.circles.circum.valid) {
      return "The three corners lie on one line; move one to make a triangle.";
    }
    if (g.qState === "coincident") {
      return "P is at the orthocenter: the reflections lie on the triangle's circle, so all four circles are one circle and Q is not a single point. Drag P away to split them.";
    }
    if (g.invalidCircles.length) {
      const missing = g.invalidCircles.map((k) => CIRCLE_NAMES[k]).join("; ");
      return `One circle is not drawn (${missing}): three of its points are in a line or together. Move P or a corner a little.`;
    }
    if (g.Q && Number.isFinite(g.maxQGap)) {
      return `All four circles pass through Q (largest gap ${g.maxQGap.toFixed(4)} board units). Drag A, B, C or P — Q follows.`;
    }
    return "Drag A, B, C or P to draw the construction.";
  }

  /** The plain-data snapshot saved for the player's record and the tutor. */
  function position(state) {
    const s = { moves: state.moves || 0, explored: !!state.explored };
    for (const name of NAMES) s[name] = finite(state[name]) ? { ...state[name] } : null;
    for (const key of OPTION_KEYS) s[key] = !!state[key];
    return s;
  }

  return {
    WIDTH, HEIGHT, PAD, MIN_GAP, NAMES, OPTION_KEYS,
    OPENING_ANGLES, P_ANGLE, P_INSET, DEFAULT_POINTS,
    point, add, sub, mul, dot, cross, sqDist, dist, midpoint, finite,
    clamp, clampPoint, twiceArea, intersect, circumcenter, getCircle,
    foot, reflectInLine, angleAt, circleIntersections, otherPoint,
    orthocenter, opening, start, reset, move, nudge, legalMoves, result,
    compute, residuals, describe, position,
  };
})();
