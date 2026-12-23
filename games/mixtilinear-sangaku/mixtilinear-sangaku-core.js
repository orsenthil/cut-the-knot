"use strict";

/*
 * Mixtilinear Sangaku — the one-circle temple problem from Alexander
 * Bogomolny's applet MixtilinearSangaku.
 *
 * B and C are the ends of a diameter, so A sits on the circle and angle A is
 * a right angle. The small circle touches the two sides through A and the big
 * circle from inside. The page asks for its radius r1: it is twice the
 * incircle's radius r, and also the two legs added minus the diameter.
 *
 * The one idea the code relies on is the applet's construction: the line
 * through the incenter I perpendicular to IA cuts AB and AC at the two contact
 * points D and E. Perpendiculars to those sides at D and E meet at the small
 * circle's centre K, and |KD| is its radius. That is a straight transcription
 * of MixtilinearSangakuCanvas.Compute and GetIncircle. The check script
 * transcribes those bytecode methods a second way and compares them over
 * hundreds of positions of A, then tests the page's formulas independently.
 *
 * No document, no window, no storage: one global, plain-data positions, and
 * functions that never change the object they are given.
 */
const MixtilinearSangakuCore = (() => {
  const EPS = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => scale(add(p, q), 0.5);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Perpendicular to the segment p→q at p, scaled by ten as in the applet. */
  const perp = (p, q) => ({ x: p.x - (p.y - q.y) * 10, y: p.y + (p.x - q.x) * 10 });

  /** Foot of the perpendicular from p onto the infinite line a→b. */
  function foot(p, a, b) {
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (len2 < EPS) return { ...a };
    return add(a, scale(d, dot(sub(p, a), d) / len2));
  }

  /** Distance from p to the infinite line a→b. */
  function distToLine(p, a, b) {
    const len = dist(a, b);
    if (len < EPS) return Infinity;
    return Math.abs(cross(sub(b, a), sub(p, a))) / len;
  }

  /** Intersection of the infinite lines a→b and c→d; null if parallel. */
  function lineIntersection(a, b, c, d) {
    const u = sub(b, a), v = sub(d, c);
    const den = cross(u, v);
    if (!Number.isFinite(den) || Math.abs(den) < EPS) return null;
    const p = add(a, scale(u, cross(sub(c, a), v) / den));
    return finite(p) ? p : null;
  }

  /** Angle at vertex q, in radians in [0, PI]. */
  function angle(p, q, r) {
    const den = dist(q, p) * dist(q, r);
    if (!(den > EPS)) return NaN;
    const c = dot(sub(p, q), sub(r, q)) / den;
    return Math.acos(Math.max(-1, Math.min(1, c)));
  }

  /** The circumcircle of any three non-collinear points. */
  function circumcircle(A, B, C) {
    const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    if (!Number.isFinite(d) || Math.abs(d) < EPS) return null;
    const a2 = dot(A, A), b2 = dot(B, B), c2 = dot(C, C);
    const center = {
      x: (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d,
      y: (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d,
    };
    const radius = dist(center, A);
    return finite(center) && Number.isFinite(radius) ? { center, radius } : null;
  }

  /** The incenter, as the side-length-weighted average of the vertices. */
  function incenter(A, B, C) {
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const sum = a + b + c;
    if (!(sum > EPS)) return null;
    const center = scale(add(add(scale(A, a), scale(B, b)), scale(C, c)), 1 / sum);
    return finite(center) ? center : null;
  }

  /** The true incircle, used by the page's claim r1 = 2r. */
  function incircle(A, B, C) {
    const center = incenter(A, B, C);
    if (!center) return null;
    const radius = (distToLine(center, A, B) + distToLine(center, B, C) +
      distToLine(center, C, A)) / 3;
    return Number.isFinite(radius) ? { center, radius } : null;
  }

  /**
   * GetIncircle's own blue circle: it averages the distances from I to the
   * lines IA, BC and CA. The first is zero, so the applet draws a circle of
   * radius 2r/3. Its centre I is still the incenter the construction needs.
   */
  function drawnIncircle(A, B, C) {
    const ci = incircle(A, B, C);
    if (!ci) return null;
    const radius = (distToLine(ci.center, A, ci.center) + distToLine(ci.center, B, C) +
      distToLine(ci.center, C, A)) / 3;
    return Number.isFinite(radius) ? { center: ci.center, radius } : null;
  }

  /** Applet init(): a 500×400 drawing area, diameter BC, A on the arc above it. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 500 : o.width;
    const height = o.height === undefined ? 400 : o.height;
    const B = { x: width / 4, y: height / 2 };
    const C = { x: (3 * width) / 4, y: B.y };
    const O = mid(B, C);
    const R = dist(O, B);
    // The applet draws theta from pi/4 + random*pi/2. A fixed middle angle
    // makes the page reproducible; callers may ask for any angle on the arc.
    let theta = o.angle === undefined ? Math.PI / 2 : o.angle;
    theta = Math.max(0.08 * Math.PI, Math.min(0.92 * Math.PI, theta));
    const A = { x: O.x + R * Math.cos(theta), y: O.y - R * Math.sin(theta) };
    if (o.points) {
      return {
        A: { ...o.points.A }, B: { ...o.points.B }, C: { ...o.points.C },
        showNames: !!o.showNames, showHint: !!o.showHint,
      };
    }
    return { A, B, C, showNames: !!o.showNames, showHint: !!o.showHint };
  }

  /** The fixed circumcircle of a position (BC is always its diameter). */
  function diameterCircle(state) {
    return { center: mid(state.B, state.C), radius: dist(state.B, state.C) / 2 };
  }

  /** Restrict a dragged A to the circle, away from B and C as in init(). */
  function projectA(state, q) {
    if (!finite(q)) return null;
    const O = mid(state.B, state.C);
    const dx = q.x - O.x, dy = q.y - O.y;
    const len = Math.hypot(dx, dy);
    if (!(len > EPS)) return { ...state.A };
    let theta = Math.atan2(-dy / len, dx / len);
    if (theta < 0) theta += 2 * Math.PI;
    theta = Math.max(0.08 * Math.PI, Math.min(0.92 * Math.PI, theta));
    const R = dist(O, state.B);
    return { x: O.x + R * Math.cos(theta), y: O.y - R * Math.sin(theta) };
  }

  /** Move a named handle. Only A is draggable; B and C are fixed in the applet. */
  function move(state, m) {
    if (!m || m.point !== "A" || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
    const A = projectA(state, m);
    if (!A) return null;
    return { ...state, A };
  }

  /** Everything the drawing and the status line need; all plain data. */
  function figure(state) {
    const { A, B, C } = state;
    const circle = diameterCircle(state);
    const ci = incircle(A, B, C);
    const drawn = drawnIncircle(A, B, C);
    const cc = circumcircle(A, B, C);
    const alpha = angle(B, A, C);
    const legs = dist(A, B) + dist(A, C);
    const result = {
      circle, circumcircle: cc, incenter: ci ? ci.center : null,
      inradius: ci ? ci.radius : null, drawnIncircle: drawn, alpha, legs,
      D: null, E: null, mixtilinear: null, valid: false,
    };
    if (!ci || !cc) return result;

    // Compute(): the line through I perpendicular to IA meets AB at D and AC at E.
    const P = perp(ci.center, A);
    const D = lineIntersection(ci.center, P, A, B);
    const E = lineIntersection(ci.center, P, A, C);
    if (!D || !E) return result;
    const K = lineIntersection(D, perp(D, A), E, perp(E, A));
    if (!K) return result;
    const radius = dist(K, D);
    if (!Number.isFinite(radius) || !(radius > EPS)) return result;

    result.D = D;
    result.E = E;
    result.mixtilinear = { center: K, radius };
    result.valid = true;
    result.ratio = ci.radius > EPS ? radius / ci.radius : NaN;
    result.legsMinusDiameter = legs - dist(B, C);
    result.tangentGap = dist(K, circle.center) + radius - circle.radius;
    result.circleGap = Math.abs(dist(K, E) - radius);
    return result;
  }

  /** This is a droodle: there is no win, loss or finish condition. */
  function result(state) {
    return null;
  }

  /** Plain-data copy of the position for the player's record and the tutor. */
  function position(state) {
    return {
      A: { ...state.A }, B: { ...state.B }, C: { ...state.C },
      showNames: !!state.showNames, showHint: !!state.showHint,
    };
  }

  return {
    start, move, figure, result, position, diameterCircle, projectA,
    add, sub, scale, dot, cross, dist, mid, foot, distToLine, lineIntersection,
    angle, circumcircle, incenter, incircle, drawnIncircle, perp,
  };
})();
