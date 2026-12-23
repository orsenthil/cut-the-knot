"use strict";

/*
 * Proizvolov's Brainteaser — the geometry behind the Java applet
 * ProizvolovBrainteaser (cut-the-knot.org/Curriculum/Geometry/ProizvolovBrainteaser.shtml;
 * the live page still embeds the applet twice, with ShowNames set on the lower copy).
 *
 * The applet draws a rectangle ABCD (A bottom-left, B bottom-right, C top-right,
 * D top-left in screen coordinates), X = midpoint(B,C), Y = midpoint(C,D),
 * P = DX ∩ BY. It asks why angle XAY equals angle DPY. Dragging a corner also
 * moves its two neighbours: UpgradePoints keeps B.y = A.y, D.x = A.x, and so
 * on, so the four handles always remain an axis-aligned rectangle. Compute()
 * refuses to rebuild X, Y, P, S, T and the circle when AB or AD is shorter
 * than 2 pixels; the old construction stays on the screen. That quirk is kept.
 *
 * The page ends with "the problem is equivalent to saying that A, X, P, Y are
 * concyclic". That is false: P lies inside the circle through A, X and Y for
 * every genuine rectangle. The extra circle the applet actually draws passes
 * through A, S and T, where S = AY ∩ DX and T = AX ∩ BY, and P is on that one.
 * The logic test checks both statements over a grid and random rectangles.
 *
 * This file holds only the position and the construction: no document, no
 * window, no storage, one global. Positions are plain data so the page and the
 * tutor can share them.
 */

const ProizvolovBrainteaserCore = (() => {
  // The applet's getParameterInfo suggests 400 by 300; its page embeds it at
  // 450 by 400. init() uses width/2, height/2, width/3 and height/2.5.
  const WIDTH = 450;
  const HEIGHT = 400;
  const HALF_W = Math.trunc(WIDTH / 2);          // 225
  const HALF_H = Math.trunc(HEIGHT / 2);         // 200
  const THIRD_W = Math.trunc(WIDTH / 3);         // 150
  const HEIGHT_25 = HEIGHT / 2.5;                // 160
  const MARGIN = 6;                              // keep handles reachable on a phone
  const MIN_SIDE = 2;                            // Compute(): Dist(A,B), Dist(A,D) < 2
  const PARALLEL_EPS = 1;                        // GeoSDoub.Intersect

  const CORNERS = ["A", "B", "C", "D"];
  const OPTIONS = ["names", "premise", "statement", "extra"];
  const DEFAULT_OPTIONS = { names: true, premise: false, statement: false, extra: false };

  const START = {
    A: { x: HALF_W - THIRD_W, y: HALF_H + HEIGHT_25 },
    B: { x: HALF_W + THIRD_W, y: HALF_H + HEIGHT_25 },
    C: { x: HALF_W + THIRD_W, y: HALF_H - HEIGHT_25 },
    D: { x: HALF_W - THIRD_W, y: HALF_H - HEIGHT_25 },
  };

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const copyPoint = (p) => ({ x: p.x, y: p.y });

  /** Keep every handle inside the drawing, without changing the applet's geometry. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - MARGIN, Math.max(MARGIN, p.x)),
      y: Math.min(HEIGHT - MARGIN, Math.max(MARGIN, p.y)),
    };
  }

  /** UpgradePoints(): a dragged corner pulls its two neighbours into line. */
  function constrainCorners(s, names) {
    for (const name of names) {
      if (name === "A") {
        s.B.y = s.A.y;
        s.D.x = s.A.x;
      } else if (name === "B") {
        s.C.x = s.B.x;
        s.A.y = s.B.y;
      } else if (name === "C") {
        s.B.x = s.C.x;
        s.D.y = s.C.y;
      } else if (name === "D") {
        s.A.x = s.D.x;
        s.C.y = s.D.y;
      }
    }
    return s;
  }

  /** GeoSDoub.Intersect, line by line from the bytecode (|det| < 1 is parallel). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter, as used by GetCircle(A,S,T). */
  function findCircumcenter(a, b, c) {
    const m1 = midpoint(a, b);
    const m2 = midpoint(b, c);
    const u = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
    const v = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
    return intersect(m1, u, m2, v);
  }

  /**
   * Compute(): build X, Y, P, S, T and the circle through A, S, T. When the
   * rectangle has a side shorter than two units the applet returns early and
   * the previous construction stays on the screen; frozen says that happened.
   */
  function derive(s, previous) {
    const guard = dist(s.A, s.B) >= MIN_SIDE && dist(s.A, s.D) >= MIN_SIDE;
    if (!guard) {
      return previous
        ? Object.assign({}, previous, { frozen: true })
        : { X: null, Y: null, P: null, S: null, T: null,
            circle: { center: null, radius: NaN, valid: false }, frozen: true };
    }
    const X = midpoint(s.B, s.C);
    const Y = midpoint(s.C, s.D);
    const P = intersect(s.D, X, s.B, Y);
    const S = intersect(s.A, Y, s.D, X);
    const T = intersect(s.A, X, s.B, Y);
    const center = findCircumcenter(s.A, S, T);
    // GetCircle averages the three centre-to-point distances rather than
    // taking one of them. On a circle they agree; keep the applet's arithmetic.
    const radius = (dist(center, s.A) + dist(center, S) + dist(center, T)) / 3;
    const valid = finite(X) && finite(Y) && finite(P) && finite(S) && finite(T)
      && finite(center) && Number.isFinite(radius);
    return { X, Y, P, S, T, circle: { center, radius, valid }, frozen: false };
  }

  /** A fresh position; corner overrides and option values are both plain data. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of CORNERS) s[name] = copyPoint(START[name]);
    for (const name of CORNERS) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    constrainCorners(s, CORNERS);
    s.options = {};
    for (const name of OPTIONS) {
      s.options[name] = typeof o[name] === "boolean" ? o[name] : DEFAULT_OPTIONS[name];
    }
    const g = derive(s, null);
    Object.assign(s, g);
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /** The construction at this position (recomputed from the four corners). */
  function compute(state) {
    if (!state) return null;
    return derive(state, state);
  }

  /** A move: drag a corner, toggle one of the four checkboxes, or reset. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      const p = clampPoint(m.point);
      if (!CORNERS.includes(m.name) || !p) return null;
      next = {};
      for (const name of CORNERS) next[name] = copyPoint(state[name]);
      next.options = Object.assign({}, state.options);
      next[m.name] = p;
      constrainCorners(next, [m.name]);
      Object.assign(next, derive(next, state));
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = Object.assign({}, state, { options: Object.assign({}, state.options, { [m.name]: m.value }) });
    } else if (m.type === "reset") {
      // There is no reset in the applet; this button restores its starting
      // rectangle while keeping the four Show checkboxes as the player left them.
      next = start(state.options);
    } else {
      return null;
    }
    return Object.assign(next, {
      moves: (state.moves || 0) + 1,
      explored: true,
    });
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  function legalMoves(state) {
    return [
      ...CORNERS.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "option", name, value: !state.options[name] })),
      { type: "reset" },
    ];
  }

  /** Unsigned angle at `vertex` between the rays to p and q, in radians. */
  function angle(vertex, p, q) {
    if (!finite(vertex) || !finite(p) || !finite(q)) return NaN;
    const a = { x: p.x - vertex.x, y: p.y - vertex.y };
    const b = { x: q.x - vertex.x, y: q.y - vertex.y };
    const na = Math.hypot(a.x, a.y), nb = Math.hypot(b.x, b.y);
    if (!na || !nb) return NaN;
    const c = (a.x * b.x + a.y * b.y) / (na * nb);
    return Math.acos(Math.max(-1, Math.min(1, c)));
  }

  /** Signed circle equation x²+y²+dx+ey+f, zero on the circle through a,b,c. */
  function circleEquation(a, b, c) {
    const o = findCircumcenter(a, b, c);
    return {
      center: o,
      radius: dist(o, a),
      at: (p) => p.x * p.x + p.y * p.y - 2 * o.x * p.x - 2 * o.y * p.y
        + 2 * o.x * a.x + 2 * o.y * a.y - a.x * a.x - a.y * a.y,
    };
  }

  /** How far p sits from the circle through a, b, c, in board units. */
  function circleResidual(p, a, b, c) {
    const o = findCircumcenter(a, b, c);
    return dist(p, o) - dist(a, o);
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_SIDE, PARALLEL_EPS,
    CORNERS, OPTIONS, DEFAULT_OPTIONS, START,
    finite, dist, midpoint, clampPoint, constrainCorners,
    intersect, findCircumcenter, derive, start, compute, move, result,
    legalMoves, angle, circleEquation, circleResidual,
  };
})();
