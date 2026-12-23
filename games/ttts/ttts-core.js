"use strict";

/*
 * TTTS — "Three Tangents, Three Secants", Alexander Bogomolny's applet.
 *
 * PQ is a diameter of a circle. C is outside it; the two tangents from C touch
 * the circle at A and B. The tangent to the circle at Q meets PA, PB and PC at
 * A', B' and C'. The surprising fact is that C' is the midpoint of A'B'.
 *
 * The one idea the code relies on is the applet's own Compute(): the circle is
 * built from P and Q, a point L = Q + (P.y-Q.y, -(P.x-Q.x)) fixes the tangent
 * at Q, the two tangency points come from a circle intersection, and the three
 * primed points are line intersections (with the applet's NaN sentinel for Ap
 * and Cp). P is draggable along a horizontal line, Q along a vertical one, and
 * C is free, exactly as the applet's Fix(1)/Fix(2) settings make them.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TttsCore, so the page loads it with a plain
 * <script> and porting/check-ttts.mjs loads it in Node. Positions are plain
 * objects in the SVG viewBox units; functions never change what they are given.
 */
const TttsCore = (() => {
  const VIEW = { width: 400, height: 300 };
  const PAD = 12;
  /** 1.2566370614359172 radians = 72 degrees, the applet's opening angle. */
  const START_ANGLE = 1.2566370614359172;
  /** The three checkboxes under the original applet. */
  const OPTION_NAMES = ["names", "hint", "statement"];
  const EPS = 1e-9;

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampPoint(p) {
    return point(
      Math.max(PAD, Math.min(VIEW.width - PAD, p.x)),
      Math.max(PAD, Math.min(VIEW.height - PAD, p.y)),
    );
  }

  /* GeoSDoub.Intersect(p1,p2,p3,p4): two lines in ax+by+c=0 form. Java's
   * Math.abs(det) < 1 test is part of the applet's behaviour: nearly parallel
   * lines produce (NaN, NaN), not a very distant crossing. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** Intersect() with the guard in TTTSCanvas.Intersect: NaN becomes a
   * far-away sentinel at x = P.x, y = -10000. Bp has no such guard. */
  function guardedIntersect(p1, p2, p3, p4, fallback) {
    const q = intersect(p1, p2, p3, p4);
    if (Number.isNaN(q.x) || Number.isNaN(q.y)) {
      return point(fallback.x, -10000);
    }
    return q;
  }

  /**
   * The two tangency points from `from` to the circle (centre, radius), in the
   * order Tangents.GetExternalTangents returns them: larger y first in its X
   * branch, larger x first in its Y branch. The closed form below is the
   * analytic version of Inversion.Tangent + GeoSDoub.IntersectCirclesX/Y.
   */
  function tangentPoints(centre, radius, from) {
    const power = sqDist(centre, from) - radius * radius;
    if (!(power > EPS)) return null;
    if (Math.abs(centre.x - from.x) <= 1 && Math.abs(centre.y - from.y) <= 1) {
      return [point(centre.x, centre.y), point(centre.x, centre.y)];
    }
    const vx = from.x - centre.x, vy = from.y - centre.y;
    const d2 = vx * vx + vy * vy;
    const sideways = radius * Math.sqrt(power) / d2;
    const along = radius * radius / d2;
    const base = point(centre.x + along * vx, centre.y + along * vy);
    const a = point(base.x - sideways * vy, base.y + sideways * vx);
    const b = point(base.x + sideways * vy, base.y - sideways * vx);
    if (Math.abs(centre.x - from.x) > 1) return a.y >= b.y ? [a, b] : [b, a];
    return a.x >= b.x ? [a, b] : [b, a];
  }

  function initialOptions() {
    // ShowNames is the only applet parameter whose default is "1".
    return { names: true, hint: false, statement: false };
  }

  /** The applet's Reset on a 400x300 canvas, scaled for any board size. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    const P = point(width / 3, height / 2);
    const Q = point(width - width / 3, height / 2);
    const M = midpoint(P, Q);
    const r = dist(P, Q) / 2;
    const C = point(
      M.x + 1.5 * r * Math.cos(START_ANGLE),
      M.y - 1.5 * r * Math.sin(START_ANGLE),
    );
    const opts = initialOptions();
    if (o.options) {
      for (const key of OPTION_NAMES) {
        if (o.options[key] !== undefined) opts[key] = !!o.options[key];
      }
    }
    return { width: width, height: height, P: P, Q: Q, C: C,
      options: opts, explored: false };
  }

  /** Reset restores the picture and keeps the board size and the checkboxes. */
  function reset(state) {
    const fresh = start({ width: state.width, height: state.height, options: state.options });
    fresh.explored = state.explored;
    return fresh;
  }

  /** P slides horizontally (Fix(1)), Q vertically (Fix(2)), C is free. */
  function movePoint(state, name, p) {
    if (OPTION_NAMES.indexOf(name) >= 0) return setOption(state, name, p);
    if (name !== "P" && name !== "Q" && name !== "C") return state;
    const q = clampPoint(point(p.x, p.y));
    let moved;
    if (name === "P") moved = point(q.x, state.P.y);
    else if (name === "Q") moved = point(state.Q.x, q.y);
    else moved = q;
    return Object.assign({}, state, { [name]: moved, explored: true });
  }

  function setOption(state, name, value) {
    if (OPTION_NAMES.indexOf(name) < 0) return state;
    const options = Object.assign({}, state.options, { [name]: !!value });
    return Object.assign({}, state, { options: options, explored: true });
  }

  /**
   * TTTSCanvas.Compute(). Everything the picture needs, recomputed from the
   * three handles. `ok` says whether the two tangents exist; the catch block
   * in the applet collapses A, B and all three crossings onto C in that case.
   */
  function compute(state) {
    const P = state.P, Q = state.Q, C = state.C;
    const centre = midpoint(P, Q);
    const radius = dist(P, Q) / 2;
    // A second point on the tangent at Q, perpendicular to the diameter PQ.
    const L = point(Q.x + (P.y - Q.y), Q.y - (P.x - Q.x));
    const tangents = tangentPoints(centre, radius, C);
    let A, B, Ap, Bp, Cp;
    let ok = false;
    if (tangents && tangents.length === 2) {
      A = tangents[0];
      B = tangents[1];
      Ap = guardedIntersect(P, A, Q, L, P);
      Bp = intersect(P, B, Q, L);
      Cp = guardedIntersect(P, C, Q, L, P);
      ok = true;
    } else {
      A = C; B = C;
      Ap = intersect(P, C, Q, L);
      Bp = Ap;
      Cp = Ap;
    }
    return {
      ok: ok, centre: centre, radius: radius, L: L,
      A: A, B: B, Ap: Ap, Bp: Bp, Cp: Cp,
    };
  }

  /** Inversion in a circle: centre + r²(p-centre)/|p-centre|². */
  function invert(inv, p) {
    const d2 = Math.max(sqDist(inv.c, p), EPS);
    const k = inv.r * inv.r / d2;
    return point(inv.c.x + (p.x - inv.c.x) * k, inv.c.y + (p.y - inv.c.y) * k);
  }

  /** Inversion of a circle not through the centre, as data for the proof. */
  function invertCircle(inv, circle) {
    const power = sqDist(inv.c, circle.c) - circle.r * circle.r;
    if (Math.abs(power) < EPS) return null;
    const k = inv.r * inv.r / power;
    return {
      c: point(inv.c.x + (circle.c.x - inv.c.x) * k,
        inv.c.y + (circle.c.y - inv.c.y) * k),
      r: Math.abs(k) * circle.r,
    };
  }

  /** The position saved for the player's record and the tutor, in board units. */
  function position(state, g) {
    const shown = g || compute(state);
    const data = (p) => (finite(p) ? point(p.x, p.y) : null);
    return {
      width: state.width, height: state.height,
      P: point(state.P.x, state.P.y), Q: point(state.Q.x, state.Q.y),
      C: point(state.C.x, state.C.y),
      centre: point(shown.centre.x, shown.centre.y),
      radius: shown.radius,
      A: data(shown.A), B: data(shown.B),
      Ap: data(shown.Ap), Bp: data(shown.Bp), Cp: data(shown.Cp),
      ok: shown.ok,
      options: Object.assign({}, state.options),
      explored: state.explored,
    };
  }

  /* A picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g.ok) return "The tangents have gone: move C outside the circle.";
    const primed = [g.Ap, g.Bp, g.Cp];
    const usable = primed.every((p) => finite(p) && Math.abs(p.y + 10000) > 1);
    if (!usable) {
      return "One of the secants runs parallel to the tangent at Q, so its crossing is far away. Move P, Q or C a little.";
    }
    const left = dist(g.Ap, g.Cp), right = dist(g.Cp, g.Bp);
    return `A'C' = ${left.toFixed(1)}, C'B' = ${right.toFixed(1)}: C' is the midpoint.`;
  }

  return {
    VIEW: VIEW, PAD: PAD, START_ANGLE: START_ANGLE, OPTION_NAMES: OPTION_NAMES, EPS: EPS,
    point: point, add: add, sub: sub, mul: mul, dist: dist, sqDist: sqDist,
    midpoint: midpoint, finite: finite, clampPoint: clampPoint,
    intersect: intersect, guardedIntersect: guardedIntersect,
    tangentPoints: tangentPoints, initialOptions: initialOptions,
    start: start, reset: reset, movePoint: movePoint, setOption: setOption,
    compute: compute, invert: invert, invertCircle: invertCircle,
    position: position, result: result, describe: describe,
  };
})();
