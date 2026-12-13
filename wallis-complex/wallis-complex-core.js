"use strict";

/*
 * Wallis Complex: John Wallis' 1673 picture of "impossible" numbers, after
 * Alexander Bogomolny's applet WallisComplex.
 *
 * A is a point on a line and P a point above it; C is the foot of the
 * perpendicular from P down to the line.  The third draggable point T sets
 * the radius r = PB of the circle around P.  When r is at least PC the circle
 * cuts the line in two points B and B'.  When r is shorter than PC it misses
 * the line, so Wallis cuts it instead with the circle that has PC as its
 * diameter: B and B' are then off the line, still at distance r from P, and
 * the angle PBC is a right angle.  b and b' are the shadows of B and B' on
 * the line.
 *
 * The algebra behind the picture: with c = AC, d = PC and r = PB, the foot b
 * of B on the line satisfies x = Ab with x = c +/- sqrt(r^2 - d^2), i.e. x is
 * a root of x^2 - 2cx + (c^2 + d^2 - r^2) = 0.  The discriminant r^2 - d^2 is
 * the whole story: positive, the roots are real and B sits on the line;
 * negative, the roots are a complex pair and B sits off it.  Wallis' point is
 * that the off-line points are the picture of the complex roots.
 *
 * One global, WallisComplexCore; no document, no window, no storage.  The
 * position is plain data (points, booleans), so the page can save it and hand
 * it to the tutor as it is.  Functions return new positions, never change
 * the one they are given.
 */
const WallisComplexCore = (() => {
  const VIEW = { width: 480, height: 360 };
  const MARGIN = 14;
  // The applet's init(), scaled to the 480x360 board:
  // A = (W/5, 4H/5), P = (W/2, H/5), T = (W - W/10, 3H/5).
  const START = {
    A: { x: 96, y: 288 },
    P: { x: 240, y: 72 },
    T: { x: 432, y: 216 },
  };
  const POINTS = ["A", "P", "T"];
  const OPTIONS = ["names", "hint"];

  const point = (x, y) => ({ x, y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Keep a dragged point on the board, with a margin for its dot. */
  function clampPoint(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    return point(clamp(p.x, MARGIN, VIEW.width - MARGIN),
                 clamp(p.y, MARGIN, VIEW.height - MARGIN));
  }

  /** The position a new drawing opens with (the applet's init() values). */
  function start(options) {
    const o = options || {};
    return {
      A: point(START.A.x, START.A.y),
      P: point(START.P.x, START.P.y),
      T: point(START.T.x, START.T.y),
      options: {
        names: o.names === undefined ? true : !!o.names,
        hint: o.hint === undefined ? true : !!o.hint,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  /** Drag one of A, P or T; the applet lets all three move freely. */
  function move(state, name, p) {
    const q = clampPoint(p);
    if (!q || POINTS.indexOf(name) < 0) return state;
    return Object.assign({}, state, { [name]: q, explored: true });
  }

  function setOption(state, name, value) {
    if (OPTIONS.indexOf(name) < 0) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!value }),
      explored: true,
    });
  }

  /*
   * Everything the picture needs, from the three draggable points.  Ap is the
   * far end of the line (the applet's (canvas width, A.y)); C is the applet's
   * GeoSDoub.NearestPoint(P, A, Ap), which is the foot of the perpendicular.
   */
  function geometry(state) {
    const A = state.A, P = state.P, T = state.T;
    const Ap = point(VIEW.width, A.y);
    const C = point(P.x, A.y);
    const r = dist(P, T);                 // the applet's L4: the radius PB
    const d = dist(P, C);                 // the applet's L2: the distance PC
    const complex = r < d;                // the applet's Complex flag

    let B, Bp;
    if (!complex) {
      // The circle meets the line: the two points at distance sqrt(r^2-d^2)
      // from C.  At r = d they coincide with C.
      const s = Math.sqrt(Math.max(0, r * r - d * d));
      B = point(P.x - s, A.y);
      Bp = point(P.x + s, A.y);
    } else {
      // The circle misses the line: meet it with the circle on diameter PC.
      // Its centre is the midpoint of P and C and its radius is d/2; the two
      // circles are symmetric about the vertical through P, so their
      // intersections share one height y and have x = P.x -/+ h.
      const h = r * Math.sqrt(d * d - r * r) / d;
      const y = P.y + r * r * (A.y - P.y) / (d * d);
      B = point(P.x - h, y);
      Bp = point(P.x + h, y);
    }
    const b = point(B.x, A.y);
    const bp = point(Bp.x, A.y);

    // The right angles the applet's ShowHint marks: at B and B' when the
    // points are off the line, at C (both sides) when they are on it.
    const rightAngles = complex
      ? [{ vertex: B, p: C, q: P }, { vertex: Bp, p: C, q: P }]
      : [{ vertex: C, p: P, q: A }, { vertex: C, p: P, q: Ap }];

    return {
      A, P, T, Ap, C, B, Bp, b, bp,
      r, d, complex,
      circleP: { c: P, r },
      circlePC: complex ? { c: point(P.x, (P.y + A.y) / 2), r: d / 2 } : null,
      rightAngles,
      // Directed lengths along the line (positive to the right), for the
      // check and for the maths: Ab is the shadow of B on the line.
      AC: C.x - A.x,
      Ab: b.x - A.x,
      Abp: bp.x - A.x,
      CB: dist(C, B),
      // The SSA quadratic x^2 - 2AC x + (AC^2 + d^2 - r^2) = 0 for x = Ab.
      quadratic: { linear: -2 * (C.x - A.x), constant: (C.x - A.x) * (C.x - A.x) + d * d - r * r },
      discriminant: r * r - d * d,
    };
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result() {
    return null;
  }

  /** What the status line says: which case is on screen, in plain words. */
  function describe(state) {
    const g = geometry(state);
    const r = Math.round(g.r);
    const d = Math.round(g.d);
    if (Math.abs(g.r - g.d) < 0.5) {
      return `PB and PC are both about ${d}: the orange circle just touches the line at C, `
        + "so B and B′ merge there and the two roots of the quadratic merge into one.";
    }
    if (g.complex) {
      return `The orange circle (radius PB = ${r}) misses the line, which is PC = ${d} below P. `
        + "B and B′ are where it cuts the pink circle on PC, and the angle at B is a right angle.";
    }
    return `The orange circle (radius PB = ${r}) reaches the line, which is PC = ${d} below P. `
      + "It cuts the line at B and B′, and the angle at C is a right angle.";
  }

  return {
    VIEW, MARGIN, START, POINTS, OPTIONS,
    point, dist, clampPoint,
    start, reset, move, setOption, geometry, result, describe,
  };
})();
