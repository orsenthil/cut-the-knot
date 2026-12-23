"use strict";

/*
 * Three Parabola Tangents, from Alexander Bogomolny's applet ThreeParabolaTangents.
 *
 * Take any three points A, B, C on a parabola and draw the tangent lines at
 * those three points. The three tangents form a triangle SVU whose circumcircle
 * always passes through the focus F of the parabola (Lambert's theorem).
 *
 * In coordinates with the vertex at (W/2, H - a - Dh) and opening upward,
 * the parabola is y = y_V - t^2 / (4a), with focus at (W/2, y_V - a) and
 * directrix at y = y_V + a. The tangent at t_i has slope -t_i / (2a) in
 * screen coordinates, and the tangents at t_i and t_j meet at
 * ((t_i + t_j) / 2, y_V - t_i * t_j / (4a)).
 *
 * This file is the geometry and state logic and nothing else: no document,
 * no window, no storage. It defines one global, ThreeParabolaTangentsCore,
 * so the page loads it with a plain <script> and
 * porting/check-three-parabola-tangents.mjs loads it in Node.
 */
const ThreeParabolaTangentsCore = (() => {
  const WIDTH = 520;
  const HEIGHT = 440;
  const A = 60;
  const DH = 100;
  const DT = 2;
  const T_MIN = -250;
  const T_MAX = 250;
  const INITIAL_T = [180, -130, 40]; // [A, B, C] with B <= C <= A

  const AXIS_X = WIDTH / 2;
  const DIRECTRIX_Y = HEIGHT - DH;
  const VERTEX_Y = HEIGHT - A - DH;
  const FOCUS_Y = HEIGHT - 2 * A - DH;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Screen y-coordinate on the parabola for horizontal offset t from the axis. */
  function parabolaY(t) {
    return VERTEX_Y - (t * t) / (4 * A);
  }

  /** Point on the parabola at horizontal offset t from the axis. */
  function pointOnParabola(t) {
    return { x: AXIS_X + t, y: parabolaY(t) };
  }

  /** Second point on the tangent at t (50 units to the right, as in the applet). */
  function tangentPoint(t) {
    const dx = 50;
    const slope = t / (2 * A);
    return { x: AXIS_X + t + dx, y: parabolaY(t) - dx * slope };
  }

  /** Intersection of the lines (a, b) and (c, d), or null if parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const u = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * u, y: a.y + ry * u };
  }

  /** Circumcircle of three points, or null if collinear / coincident. */
  function circumcircle(p1, p2, p3) {
    const ax = p1.x, ay = p1.y;
    const bx = p2.x, by = p2.y;
    const cx = p3.x, cy = p3.y;
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    const center = { x: ux, y: uy };
    const radius = (dist(center, p1) + dist(center, p2) + dist(center, p3)) / 3;
    return { center, radius };
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-12) return null;
    const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * u, y: a.y + dy * u };
  }

  /** Reflection of p across the line through a and b. */
  function reflect(p, a, b) {
    const f = foot(p, a, b);
    if (!f) return null;
    return { x: 2 * f.x - p.x, y: 2 * f.y - p.y };
  }

  /** Undirected angle at vertex between rays vertex->p and vertex->q, in degrees. */
  function angleDeg(vertex, p, q) {
    const ax = p.x - vertex.x, ay = p.y - vertex.y;
    const bx = q.x - vertex.x, by = q.y - vertex.y;
    const na = Math.hypot(ax, ay);
    const nb = Math.hypot(bx, by);
    if (na < 1e-12 || nb < 1e-12) return null;
    const cos = clamp((ax * bx + ay * by) / (na * nb), -1, 1);
    return (Math.acos(cos) * 180) / Math.PI;
  }

  /** Build the initial state, enforcing B <= C <= A within [T_MIN, T_MAX]. */
  function start(options) {
    const o = options || {};
    let t = Array.isArray(o.t) && o.t.length === 3
      ? o.t.map((v) => clamp(Math.round(Number(v)), T_MIN, T_MAX))
      : INITIAL_T.slice();
    // Ensure B (t[1]) <= C (t[2]) <= A (t[0])
    if (t[0] < t[1]) {
      const tmp = t[0];
      t[0] = t[1];
      t[1] = tmp;
    }
    t[2] = clamp(t[2], t[1], t[0]);
    return {
      t,
      showNames: Boolean(o.showNames),
      showCircle: Boolean(o.showCircle),
      showAngles: Boolean(o.showAngles),
    };
  }

  /**
   * Return a new state with parameter t[index] moved, preserving the applet's
   * ordering constraint B (index 1) <= C (index 2) <= A (index 0).
   */
  function withT(state, index, value) {
    if (index < 0 || index > 2 || !Number.isFinite(value)) return state;
    const next = state.t.slice();
    const v = clamp(Math.round(value), T_MIN, T_MAX);
    if (index === 0) {
      next[0] = Math.max(v, next[2]);
    } else if (index === 1) {
      next[1] = Math.min(v, next[2]);
    } else {
      next[2] = clamp(v, next[1], next[0]);
    }
    return {
      t: next,
      showNames: state.showNames,
      showCircle: state.showCircle,
      showAngles: state.showAngles,
    };
  }

  /** Return a new state with one display flag updated. */
  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showCircle" && flag !== "showAngles") return state;
    return {
      t: state.t.slice(),
      showNames: flag === "showNames" ? Boolean(value) : state.showNames,
      showCircle: flag === "showCircle" ? Boolean(value) : state.showCircle,
      showAngles: flag === "showAngles" ? Boolean(value) : state.showAngles,
    };
  }

  /** Compute all points, tangents, circumcircle, angles, pedal feet and reflections. */
  function compute(state) {
    const F = { x: AXIS_X, y: FOCUS_Y };
    const t = state.t;
    const points = t.map(pointOnParabola);
    const tangentPts = t.map(tangentPoint);

    // AP[0] = S (tan A & tan B), AP[1] = V (tan B & tan C), AP[2] = U (tan C & tan A)
    const vertices = [0, 1, 2].map((i) => {
      const j = (i + 1) % 3;
      return lineIntersection(points[i], tangentPts[i], points[j], tangentPts[j]);
    });

    const degenerate = vertices.some((v) => v === null);
    const circle = degenerate ? null : circumcircle(vertices[0], vertices[1], vertices[2]);
    const focusOnCircleError = circle ? Math.abs(dist(F, circle.center) - circle.radius) : null;

    const feet = [0, 1, 2].map((i) => foot(F, points[i], tangentPts[i]));
    const reflections = [0, 1, 2].map((i) => reflect(F, points[i], tangentPts[i]));

    // The two triples of equal angles marked by the applet when ShowAngles is on:
    //   2-arc group: ∠FAS, ∠FSB (same as ∠FSV), ∠FUC (same as ∠FUV)
    //   3-arc group: ∠FBV (same as ∠FBS), ∠FVC (same as ∠FVU), ∠FSA (same as ∠FSU)
    let angles = null;
    if (!degenerate) {
      const [A0, B1, C2] = points;
      const [S, V, U] = vertices;
      angles = {
        group2: {
          FAS: angleDeg(A0, F, S),
          FSB: angleDeg(S, F, B1),
          FUC: angleDeg(U, F, C2),
        },
        group3: {
          FBS: angleDeg(B1, F, V),
          FVU: angleDeg(V, F, C2),
          FSU: angleDeg(S, F, A0),
        },
      };
    }

    return {
      F,
      directrixY: DIRECTRIX_Y,
      vertexY: VERTEX_Y,
      points,
      tangentPts,
      vertices,
      degenerate,
      circle,
      focusOnCircleError,
      feet,
      reflections,
      angles,
    };
  }

  /** Sample points along the parabola across [T_MIN, T_MAX] for drawing. */
  function parabolaCurve() {
    const pts = [];
    for (let x = T_MIN; x <= T_MAX; x += DT) {
      pts.push(pointOnParabola(x));
    }
    return pts;
  }

  return {
    WIDTH,
    HEIGHT,
    A,
    DH,
    DT,
    T_MIN,
    T_MAX,
    AXIS_X,
    INITIAL_T,
    parabolaY,
    pointOnParabola,
    tangentPoint,
    lineIntersection,
    circumcircle,
    foot,
    reflect,
    angleDeg,
    start,
    withT,
    withFlag,
    compute,
    parabolaCurve,
  };
})();
