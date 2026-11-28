"use strict";

/*
 * Pentagon in a Semicircle — the geometry in Alexander Bogomolny's Java
 * applet PentagonInSemicircle (cut-the-knot.org/Curriculum/Geometry/
 * PentagonInSemicircle.shtml; the live page still embeds the applet).
 *
 * The applet puts A and B at the ends of a horizontal diameter, center O, and
 * three draggable points X, Y, Z on the circle. P, Q, R, S are the feet of the
 * perpendiculars from Y onto AX, BX, AZ, BZ. By Simson's theorem P, Q and the
 * foot I of Y on AB are collinear, as are S, R, I; the acute angle between
 * those two lines is half the angle XOZ. This file transcribes that
 * construction: GeoSDoub.NearestPoint (including its 0.1 squared-distance
 * short circuit), GeoSDoub.Intersect (including its |det| < 1 NaN cutoff),
 * CTKGeometryPlus.Midpoint, CircleOnDiameter and the radial projection that
 * CTKMoveableDoub.UpdateLocation applies when a point is dragged.
 *
 * No document, no window, no storage: one global, positions as plain data in
 * the applet's board coordinates (600 by 500, y grows downwards).
 */
const PentagonInSemicircleCore = (() => {
  // The applet's init(): w/2, h*3/4 and min(w,h)/2, for the 600x500 page embed.
  const WIDTH = 600;
  const HEIGHT = 500;
  const CX = WIDTH / 2;
  const CY = (HEIGHT * 3) / 4;
  const RADIUS = Math.min(WIDTH, HEIGHT) / 2;
  const A = { x: CX - RADIUS, y: CY };
  const B = { x: CX + RADIUS, y: CY };
  const O = { x: CX, y: CY };
  const HANDLES = ["X", "Y", "Z"];
  const OPTIONS = ["showNames", "showHint", "showPremise"];

  // init() chooses Z in [pi/4, 3pi/8], X in [3pi/4, 7pi/8] and Y in
  // [5pi/8, 3pi/4], which makes A-X-Y-Z-B convex along the upper arc.
  const RANGE = {
    Z: [Math.PI / 4, (3 * Math.PI) / 8],
    X: [(3 * Math.PI) / 4, (7 * Math.PI) / 8],
    Y: [(5 * Math.PI) / 8, (3 * Math.PI) / 4],
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** Math.cos/sin with the applet's y-up-on-the-circle convention. */
  function pointAt(angle) {
    return { x: CX + RADIUS * Math.cos(angle), y: CY - RADIUS * Math.sin(angle) };
  }

  /** The angle of a board point about O, measured counter-clockwise in [0, 2pi). */
  function polarAngle(p) {
    const a = Math.atan2(CY - p.y, p.x - CX);
    return a < 0 ? a + 2 * Math.PI : a;
  }

  /** GeoSDoub.NearestPoint(p, u, v), with its SqDist(u,v) < 0.1 early return. */
  function nearestPoint(p, u, v) {
    if (sqDist(u, v) < 0.1) return copy(p);
    const d = sub(v, u);
    const t = dot(sub(p, u), d) / dot(d, d);
    return add(u, mul(d, t));
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its |determinant| < 1 NaN cutoff. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** CTKGeometryPlus.Midpoint and CircleOnDiameter (its radius is a sum/2). */
  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }
  function circleOnDiameter(p, q) {
    const c = midpoint(p, q);
    return { center: c, radius: (len(sub(c, p)) + len(sub(c, q))) / 2 };
  }

  /** A fresh picture from the applet's three random angle ranges. */
  function start(rng = Math.random, options = {}) {
    const uniform = typeof rng === "function" ? rng : Math.random;
    const angle = (name) => {
      const [lo, hi] = RANGE[name];
      return lo + uniform() * (hi - lo);
    };
    // init() draws its three random angles in Z, X, Y order; keep that order
    // so a seeded random stream gives the same picture as the applet.
    const tz = angle("Z");
    const tx = angle("X");
    const ty = angle("Y");
    return {
      X: pointAt(tx),
      Y: pointAt(ty),
      Z: pointAt(tz),
      showNames: options.showNames === true, // no ShowNames param on the page
      showHint: options.showHint === true,
      showPremise: options.showPremise === true,
      explored: false,
      moves: 0,
    };
  }

  /** A named starting picture, used by the page's New picture button and tests. */
  function atAngles(angles = {}, options = {}) {
    const tX = angles.X ?? (RANGE.X[0] + RANGE.X[1]) / 2;
    const tY = angles.Y ?? (RANGE.Y[0] + RANGE.Y[1]) / 2;
    const tZ = angles.Z ?? (RANGE.Z[0] + RANGE.Z[1]) / 2;
    return {
      X: pointAt(tX), Y: pointAt(tY), Z: pointAt(tZ),
      showNames: options.showNames === true,
      showHint: options.showHint === true,
      showPremise: options.showPremise === true,
      explored: false, moves: 0,
    };
  }

  /**
   * CTKMoveableDoub.UpdateLocation with a zero grab defect: shift the point
   * by the pointer delta, then project radially back onto the circle. A click
   * exactly on O has no defined projection, so it leaves the point alone.
   */
  function projectToCircle(p) {
    if (!finite(p)) return null;
    const d = sub(p, O);
    const r = len(d);
    if (r === 0 || !Number.isFinite(r)) return null;
    return add(O, mul(d, RADIUS / r));
  }

  function movePoint(state, name, p) {
    if (!HANDLES.includes(name)) return null;
    const q = projectToCircle(p);
    if (!q) return null;
    return {
      ...state, [name]: q,
      explored: true, moves: state.moves + 1,
    };
  }

  function setOption(state, key, value) {
    if (!OPTIONS.includes(key)) return null;
    return { ...state, [key]: !!value, explored: true, moves: state.moves + 1 };
  }

  /** The page-added reset keeps the three display options, as the reference ports do. */
  function reset(state, rng = Math.random) {
    const next = start(rng, state);
    return { ...next, explored: false, moves: state.moves + 1 };
  }

  /** The foot positions, the two Simson lines and the two circle intersections. */
  function compute(state) {
    const P = nearestPoint(state.Y, A, state.X);
    const Q = nearestPoint(state.Y, B, state.X);
    const R = nearestPoint(state.Y, A, state.Z);
    const S = nearestPoint(state.Y, B, state.Z);
    const I = intersect(P, Q, R, S);
    const C = intersect(A, state.Z, B, state.X);
    return {
      P, Q, R, S, I, C,
      circles: {
        YX: circleOnDiameter(state.Y, state.X),
        YZ: circleOnDiameter(state.Y, state.Z),
        YA: circleOnDiameter(state.Y, A),
        YB: circleOnDiameter(state.Y, B),
      },
    };
  }

  /** The ordinary (non-reflex) angle u-v-w, in radians. */
  function angle(u, v, w) {
    const a = sub(u, v), b = sub(w, v);
    const la = len(a), lb = len(b);
    if (!la || !lb || !Number.isFinite(la) || !Number.isFinite(lb)) return NaN;
    const cos = dot(a, b) / (la * lb);
    return Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  /** The acute angle between the infinite lines PQ and RS, in radians. */
  function acuteAngle(a, b, c, d) {
    const u = sub(b, a), v = sub(d, c);
    const lu = len(u), lv = len(v);
    if (!lu || !lv || !Number.isFinite(lu) || !Number.isFinite(lv)) return NaN;
    const cos = Math.abs(dot(u, v) / (lu * lv));
    return Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  /** The central angle XOZ; the page claims PQ^RS is exactly half of it. */
  function centralAngle(state) {
    return angle(state.X, O, state.Z);
  }

  /** Arc measures in radians along the upper semicircle from B (0) to A (pi). */
  function arcs(state) {
    const tx = polarAngle(state.X), ty = polarAngle(state.Y), tz = polarAngle(state.Z);
    return {
      AX: Math.PI - tx, AY: Math.PI - ty, BY: ty, BZ: tz, XZ: tx - tz,
      X: tx, Y: ty, Z: tz,
    };
  }

  /** True only for A-X-Y-Z-B convex on the upper semicircle, the page's premise. */
  function isConvex(state) {
    const { X, Y, Z } = arcs(state);
    return X > Y && Y > Z && Z > 0 && X < Math.PI &&
      Math.abs(Math.hypot(state.X.x - CX, state.X.y - CY) - RADIUS) < 1e-6 &&
      Math.abs(Math.hypot(state.Y.x - CX, state.Y.y - CY) - RADIUS) < 1e-6 &&
      Math.abs(Math.hypot(state.Z.x - CX, state.Z.y - CY) - RADIUS) < 1e-6;
  }

  /** The differences the logic test measures; zero means the page's claim holds. */
  function residuals(state) {
    const g = compute(state);
    const half = centralAngle(state) / 2;
    const ac = arcs(state);
    return {
      simson: Number.isFinite(half) && finite(g.I)
        ? acuteAngle(g.P, g.Q, g.R, g.S) - half : NaN,
      footOnAB: finite(g.I) ? Math.abs(g.I.y - CY) : NaN,
      collinearPQ: finite(g.I)
        ? Math.abs(cross(sub(g.P, g.I), sub(g.Q, g.I))) : NaN,
      collinearRS: finite(g.I)
        ? Math.abs(cross(sub(g.R, g.I), sub(g.S, g.I))) : NaN,
      pis: finite(g.I) ? angle(g.P, g.I, g.S) - half : NaN,
      piyPay: finite(g.I) ? angle(g.P, g.I, state.Y) - angle(g.P, A, state.Y) : NaN,
      siySby: finite(g.I) ? angle(g.S, g.I, state.Y) - angle(g.S, B, state.Y) : NaN,
      arcIdentity: ac.AY + ac.BY - ac.AX - ac.BZ - ac.XZ,
      // Solution 2 on the page subtracts angle RCB without taking the acute
      // angle: RCB is sometimes the supplement of QYR, making the page's
      // signed expression negative. The acute (absolute) difference is right.
      solution2: finite(g.C) && finite(g.I)
        ? Math.abs(angle(g.P, g.Q, state.Y) + angle(g.S, g.R, state.Y) -
          angle(g.R, g.C, B)) - half
        : NaN,
      solution2Signed: finite(g.C) && finite(g.I)
        ? angle(g.P, g.Q, state.Y) + angle(g.S, g.R, state.Y) -
          angle(g.R, g.C, B) - half
        : NaN,
    };
  }

  /** A plain-English reading of the current picture for the status line. */
  function describe(state) {
    const g = compute(state);
    const half = centralAngle(state) / 2;
    if (!isConvex(state)) {
      return "A, X, Y, Z, B no longer run in order along the semicircle. Drag X, Y and Z back above the diameter to return to the page's pentagon.";
    }
    if (!Number.isFinite(half) || !finite(g.I)) {
      return "Two of the construction lines coincide. Move X, Y or Z to separate them.";
    }
    const deg = (r) => ((r * 180) / Math.PI).toFixed(2);
    return "PQ and RS meet at " + deg(half) + "°. Angle XOZ is " + deg(2 * half) +
      "°, so half of it is " + deg(half) + "° — the same angle.";
  }

  /** An illustration has no winner: the first change counts as explored. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CX, CY, RADIUS, A, B, O, HANDLES, OPTIONS, RANGE,
    add, sub, dot, cross, len, finite, copy,
    pointAt, polarAngle, nearestPoint, intersect, midpoint, circleOnDiameter,
    start, atAngles, projectToCircle, movePoint, setOption, reset,
    compute, angle, acuteAngle, centralAngle, arcs, isConvex, residuals,
    describe, result,
  };
})();
