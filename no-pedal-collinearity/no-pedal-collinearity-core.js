"use strict";

/*
 * No-Pedal Collinearity, from Alexander Bogomolny's applet NoPedalCollinearity.
 *
 * The page states: let a transversal meet BC, CA and AB at P, Q and R. For any
 * point O off the sides, let the cevians AO, BO, CO meet those sides at A',
 * B', C'. Then AP ∩ B'C', BQ ∩ C'A' and CR ∩ A'B' are three points on one
 * line. No circumcenter, no pedal circles and no need for O to lie on the
 * transversal: the earlier Griffiths picture is only a special case.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, NoPedalCollinearityCore, so the page loads
 * it with a plain <script> and porting/check-no-pedal-collinearity.mjs loads
 * it in Node. Positions are plain points in the 500 by 400 viewBox. Every
 * computation follows the applet's Compute(): GeoSDoub.Intersect for all nine
 * crossings, then CTKGeometryPlus.DefineLine for the final line.
 */
const NoPedalCollinearityCore = (() => {
  // The page embeds the applet at 500 by 400 (its own parameter info says
  // 400 by 250 "seems optimal"). The old canvas lost a few pixels to the
  // checkbox row; that does not change the construction.
  const VIEW = { width: 500, height: 400 };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const mul = (p, t) => ({ x: p.x * t, y: p.y * t });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const distanceToLine = (p, a, b) =>
    distance(a, b) < 1e-12 ? distance(p, a) : Math.abs(cross(a, b, p)) / distance(a, b);

  function clampPoint(p) {
    return {
      x: clamp(Number(p.x) || 0, 0, VIEW.width),
      y: clamp(Number(p.y) || 0, 0, VIEW.height),
    };
  }

  /** GeoSDoub.Intersect(DoubLine, DoubLine): Cramer's rule, null if |det| < 1. */
  function lineIntersection(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return null;
    const x = (b1 * c2 - b2 * c1) / det;
    const y = (c1 * a2 - c2 * a1) / det;
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }

  /** InsideTest.IsInside(a,b,c): the angle at a is at least a right angle. */
  function inside(a, b, c) {
    return (a.x - b.x) * (a.x - c.x) + (a.y - b.y) * (a.y - c.y) <= 0;
  }

  /** CTKGeometryPlus.DefineLine(p0,p1,p2): use the two outer points. */
  function defineLine(p0, p1, p2) {
    if (inside(p1, p0, p2)) return [p0, p2];
    if (inside(p2, p0, p1)) return [p0, p1];
    return [p1, p2];
  }

  /** DoubLine.SetBounds: extend a line to the four sides of the canvas. */
  function clipLine(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) < 1e-12) return null;
    let lo = -Infinity, hi = Infinity;
    if (Math.abs(dx) >= 1e-12) {
      const t0 = -a.x / dx, t1 = (VIEW.width - a.x) / dx;
      lo = Math.max(lo, Math.min(t0, t1));
      hi = Math.min(hi, Math.max(t0, t1));
    }
    if (Math.abs(dy) >= 1e-12) {
      const t0 = -a.y / dy, t1 = (VIEW.height - a.y) / dy;
      lo = Math.max(lo, Math.min(t0, t1));
      hi = Math.min(hi, Math.max(t0, t1));
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo < 1e-12) return null;
    return [
      { x: a.x + dx * lo, y: a.y + dy * lo },
      { x: a.x + dx * hi, y: a.y + dy * hi },
    ];
  }

  /** Canvas.init(): (10, 9h/10) to (w-10, h/10), the transversal's ends. */
  function initialLine() {
    return [{ x: 10, y: VIEW.height * 9 / 10 },
      { x: VIEW.width - 10, y: VIEW.height / 10 }];
  }

  /** The starting triangle, O and transversal, straight from Canvas.init(). */
  function start(options) {
    const cx = VIEW.width / 2, cy = VIEW.height / 2;
    const s = Math.min(VIEW.width, VIEW.height) / 5;
    const at = (angle, scale) => ({
      x: cx + scale * s * Math.cos(angle),
      y: cy + scale * s * Math.sin(angle),
    });
    return {
      A: at(-1.6, 1), B: at(-4.0, 1), C: at(0.5, 1.1),
      O: { x: cx, y: cy },
      line: initialLine(),
      options: Object.assign({ names: false }, options || {}),
      explored: false,
    };
  }

  /** Move a vertex, O, a line end, or slide the whole line. */
  function move(state, name, point) {
    if (!["A", "B", "C", "O", "line1", "line2", "lineMid"].includes(name)) return state;
    const p = clampPoint(point);
    const next = Object.assign({}, state, { explored: true });
    if (name === "A" || name === "B" || name === "C" || name === "O") {
      next[name] = p;
    } else if (name === "line1") {
      next.line = clipLine(p, state.line[1]) || state.line;
    } else if (name === "line2") {
      next.line = clipLine(state.line[0], p) || state.line;
    } else {
      const d = sub(p, midpoint(state.line[0], state.line[1]));
      next.line = clipLine(add(state.line[0], d), add(state.line[1], d)) || state.line;
    }
    return next;
  }

  function setOption(state, name, value) {
    if (name !== "names") return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { names: Boolean(value) }),
      explored: true,
    });
  }

  function reset(state) {
    return start(state.options);
  }

  function legalMoves() {
    return ["A", "B", "C", "O", "line1", "line2", "lineMid"];
  }

  /** This is a picture, not a game: exploring it finishes the record. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /** Compute(), method for method, on a plain-data state. */
  function geometry(state) {
    const sides = [[state.B, state.C], [state.C, state.A], [state.A, state.B]];
    const [l0, l1] = state.line;

    // The transversal's three crossings: P on BC, Q on CA, R on AB.
    const P = lineIntersection(state.B, state.C, l0, l1);
    const Q = lineIntersection(state.C, state.A, l0, l1);
    const R = lineIntersection(state.A, state.B, l0, l1);

    // The cevians through O: A' on BC, B' on CA, C' on AB. The applet calls
    // these Feet, a leftover from the pedal-circle version of the theorem.
    const Ap = lineIntersection(state.A, state.O, state.B, state.C);
    const Bp = lineIntersection(state.B, state.O, state.C, state.A);
    const Cp = lineIntersection(state.C, state.O, state.A, state.B);

    // X = AP ∩ B'C', Y = BQ ∩ C'A', Z = CR ∩ A'B'.
    const X = P && Bp && Cp ? lineIntersection(state.A, P, Bp, Cp) : null;
    const Y = Q && Cp && Ap ? lineIntersection(state.B, Q, Cp, Ap) : null;
    const Z = R && Ap && Bp ? lineIntersection(state.C, R, Ap, Bp) : null;

    let collinear = null;
    if (X && Y && Z) {
      const pair = defineLine(X, Y, Z);
      if (distance(pair[0], pair[1]) > 1e-9) collinear = clipLine(pair[0], pair[1]);
    }

    return {
      A: state.A, B: state.B, C: state.C, O: state.O, line: state.line,
      P, Q, R, Ap, Bp, Cp, X, Y, Z, collinear, options: state.options,
    };
  }

  function describe(state) {
    const g = geometry(state);
    if (!g.P || !g.Q || !g.R) {
      return "The crossing line is parallel to a side, so P, Q or R is missing. Move the middle handle a little.";
    }
    const offSide = sides => sides.some(([a, b]) => distanceToLine(state.O, a, b) < 1e-6);
    if (offSide([[state.B, state.C], [state.C, state.A], [state.A, state.B]])) {
      return "O is on a side, so one of the cevians is not defined. Move O off the sides.";
    }
    if (!g.X || !g.Y || !g.Z) {
      return "Two construction lines are parallel here. Move a point a little and try again.";
    }
    if (!g.collinear) {
      return "The three new points have come together, so there is no line to draw. Move a point.";
    }
    return g.options.names
      ? "P, Q and R meet the sides; A', B' and C' follow O; X, Y and Z lie on one straight line."
      : "The three new points lie on one straight line, whatever the triangle, the point O and the crossing line.";
  }

  return {
    VIEW: VIEW, clamp: clamp, add: add, sub: sub, mul: mul, dot: dot,
    cross: cross, distance: distance, midpoint: midpoint,
    distanceToLine: distanceToLine, clampPoint: clampPoint,
    lineIntersection: lineIntersection, inside: inside, defineLine: defineLine,
    clipLine: clipLine, initialLine: initialLine,
    start: start, reset: reset, move: move, setOption: setOption,
    legalMoves: legalMoves, result: result, geometry: geometry, describe: describe,
  };
})();
