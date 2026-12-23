"use strict";

/*
 * From 500_2 -- the geometry behind Alexander Bogomolny's applet From500_2,
 * the general-circle sibling of From500 ("A Tangent in Concurrency",
 * cut-the-knot.org/Curriculum/Geometry/From500.shtml).
 *
 * Three points A, B and X lie on a circle. Draw the tangent at each of them.
 * The line XB meets the tangent at A at Y, and the line XA meets the tangent
 * at B at Z. The applet then draws the line YZ, and marks P where YZ meets
 * the tangent at X, plus the three points where pairs of tangents meet:
 * U = tangents at A and X, V = tangents at X and B, W = tangents at A and B.
 *
 * The claim the picture makes, however A, B and X are moved: the tangent at
 * X, the line YZ and the line AB are always either concurrent (P is on AB)
 * or all parallel. From 500's page proves it for the semicircle with AB as a
 * diameter; the key idea here is that it is true for any three points on a
 * circle, because by pole-polar duality the pole of YZ is the symmedian point
 * of triangle ABX, and the poles of the tangent at X and of AB are X and W,
 * which lie together on the X-symmedian.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, From5002Core, so the page loads it with a
 * plain <script> and porting/check-from-500-2.mjs loads it in Node. Positions
 * are plain data in board units (the applet's declared default size, 400 by
 * 300), so they can be saved and handed to the tutor as they are.
 */
const From5002Core = (() => {
  /* getParameterInfo: WIDTH "(400 will do)", HEIGHT "(300 will do)". */
  const WIDTH = 400;
  const HEIGHT = 300;
  /* The applet has no clamp; a port keeps the handles reachable instead. */
  const MARGIN = 8;
  const HANDLES = ["A", "B", "X"];
  const OPTION_KEYS = ["showNames"];
  /* Reset puts X at angle random()*PI/6 + PI/4 above the centre height. */
  const ANGLE_MIN = Math.PI / 4;
  const ANGLE_MAX = (5 * Math.PI) / 12;
  /* The applet picks a random angle; the port starts repeatably in the middle. */
  const ANGLE_START = (ANGLE_MIN + ANGLE_MAX) / 2;
  /* Reset's two fixed offsets from the centre height. */
  const A_DROP = 15;
  const B_DROP = 12;
  /* Reset's radius: the circle the three points are thrown around. */
  const RESET_RADIUS = 60;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const notAPoint = () => point(NaN, NaN);
  const clampToBoard = (p) =>
    point(clamp(p.x, MARGIN, WIDTH - MARGIN), clamp(p.y, MARGIN, HEIGHT - MARGIN));

  /* ------------------------------------------------------------- positions */

  /**
   * From500_2Canvas.Reset(), on a WIDTH by HEIGHT canvas:
   *   A = (W/3 - 60, 3H/4 - 15), B = (W/3 + 60, 3H/4 - 12),
   *   X = (W/3 + 60 cos t, 3H/4 - 60 sin t).
   */
  function resetPosition(angle) {
    const cx = WIDTH / 3;
    const cy = (HEIGHT * 3) / 4;
    return {
      A: point(cx - RESET_RADIUS, cy - A_DROP),
      B: point(cx + RESET_RADIUS, cy - B_DROP),
      X: point(cx + RESET_RADIUS * Math.cos(angle), cy - RESET_RADIUS * Math.sin(angle)),
    };
  }

  /** The opening picture. Optional A, B, X and angle make it repeatable in tests. */
  function start(options) {
    const o = options || {};
    let angle = ANGLE_START;
    if (typeof o.angle === "number" && Number.isFinite(o.angle)) {
      angle = clamp(o.angle, ANGLE_MIN, ANGLE_MAX);
    }
    const state = Object.assign(resetPosition(angle), {
      showNames: false,
      moves: 0,
      explored: false,
    });
    for (const name of HANDLES) {
      if (finite(o[name])) state[name] = clampToBoard(o[name]);
    }
    if (typeof o.showNames === "boolean") state.showNames = o.showNames;
    return state;
  }

  /** Dragging A, B or X, ticking the checkbox, and Reset -- the applet's controls. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = Object.assign({}, state, { [m.name]: clampToBoard(m.point) });
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = Object.assign({}, state, { [m.key]: m.value });
    } else if (m.type === "reset") {
      next = start();
      for (const key of OPTION_KEYS) next[key] = state[key]; // the checkbox survives Reset
    }
    if (!next) return null;
    return Object.assign(next, { moves: (state.moves || 0) + 1, explored: true });
  }

  /** A picture cannot be won or lost; it counts as done once it has been explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* ------------------------------------------------------------- the drawing */

  /**
   * From500_2Canvas.Perp(p, q): the line through p at right angles to pq,
   * built from the same second point the bytecode does, ten pixels out.
   */
  function perpLine(p, q) {
    return {
      p,
      q: point(p.x + (q.y - p.y) * 10, p.y - (q.x - p.x) * 10),
    };
  }

  function line(p, q) {
    return { p, q };
  }

  /**
   * GeoSDoub.Intersect(DoubLine, DoubLine), from the bytecode: general-form
   * coefficients a x + b y = c, and NaN when |det| < 1. The cut-off is a
   * pixel-scale test, not an algebraic one; the port keeps it so the picture
   * agrees with the applet about when two lines count as parallel.
   */
  function intersect(l, m) {
    const a1 = l.p.y - l.q.y;
    const b1 = l.q.x - l.p.x;
    const c1 = l.p.x * l.q.y - l.p.y * l.q.x;
    const a2 = m.p.y - m.q.y;
    const b2 = m.q.x - m.p.x;
    const c2 = m.p.x * m.q.y - m.p.y * m.q.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return notAPoint();
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /**
   * GeoSDoub.FindCircumcenter(a, b, c): the perpendicular bisectors of ab and
   * bc, each built as midpoint plus a right-angle offset, intersected.
   */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b);
    const m2 = midpoint(b, c);
    const p1 = point(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
    const p2 = point(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
    return intersect(line(m1, p1), line(m2, p2));
  }

  /**
   * From500_2Canvas.GetCircle(a, b, c): the circumcentre, and the radius as
   * the mean of the three distances to it (one distance on a real circle).
   */
  function circleThrough(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!finite(center)) return null;
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    if (!Number.isFinite(radius) || radius <= 0) return null;
    return { center, radius };
  }

  /** Everything From500_2Canvas.Draw() draws, from the three movable points. */
  function compute(state) {
    const base = {
      valid: false,
      reason: "invalid",
      A: state && state.A,
      B: state && state.B,
      X: state && state.X,
      parallel: false,
    };
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.X)) return base;
    const { A, B, X } = state;
    const circle = circleThrough(A, B, X);
    if (!circle) return Object.assign(base, { reason: "degenerate" });
    const O = circle.center;

    /* Draw(): Perp(A, circle), Perp(B, circle), Perp(X, circle); the lines
       XB and XA; Y and Z; the line YZ; then P, U, V and W. */
    const TA = perpLine(A, O);
    const TB = perpLine(B, O);
    const TX = perpLine(X, O);
    const XB = line(X, B);
    const XA = line(X, A);
    const Y = intersect(TA, XB);
    const Z = intersect(TB, XA);
    const YZ = line(Y, Z);
    const P = intersect(YZ, TX);
    const U = intersect(TA, TX);
    const V = intersect(TB, TX);
    const W = intersect(TA, TB);
    const AB = line(A, B);

    /* W is the one auxiliary point that can be missing while the rest is
       drawable: when A and B are antipodal, the tangents at A and B are
       parallel and W is at infinity -- exactly From 500's semicircle case. */
    const valid = finite(Y) && finite(Z) && finite(U) && finite(V);
    return {
      valid,
      reason: valid ? null : "degenerate",
      A, B, X, O,
      r: circle.radius,
      circle,
      TA, TB, TX, XA, XB, AB, YZ,
      Y, Z, P, U, V, W,
      /* P is the one point that may be missing while the rest is drawable. */
      parallel: !finite(P),
    };
  }

  function geometry(state) {
    return compute(state);
  }

  /* ---------------------------------------------------------- claim residuals */

  /** Perpendicular distance from a point to the infinite line p->q. */
  function distanceToLine(p, l) {
    const d = sub(l.q, l.p);
    const n = Math.hypot(d.x, d.y);
    return n < 1e-12 ? dist(p, l.p) : Math.abs(cross(d, sub(p, l.p))) / n;
  }

  /**
   * Relative residuals for each thing the construction claims, so the logic
   * test can check them all over thousands of pictures. Values are divided by
   * the circle radius where that makes sense, so they are scale-free.
   */
  function residuals(g) {
    if (!g || !g.valid) return null;
    const { A, B, X, O, r, Y, Z, P, U, V, W, TA, TB, TX, YZ } = g;
    const rel = (v) => Math.abs(v) / r;
    /* The tangent at p really is perpendicular to the radius Op. */
    const perpendicular = (p, l) =>
      Math.abs((p.x - O.x) * (l.q.x - l.p.x) + (p.y - O.y) * (l.q.y - l.p.y))
        / (r * dist(l.p, l.q));
    return {
      onCircleA: rel(Math.abs(dist(O, A) - r)),
      onCircleB: rel(Math.abs(dist(O, B) - r)),
      onCircleX: rel(Math.abs(dist(O, X) - r)),
      tangentAtA: perpendicular(A, TA),
      tangentAtB: perpendicular(B, TB),
      tangentAtX: perpendicular(X, TX),
      YOnTA: rel(distanceToLine(Y, TA)),
      YOnXB: rel(distanceToLine(Y, g.XB)),
      ZOnTB: rel(distanceToLine(Z, TB)),
      ZOnXA: rel(distanceToLine(Z, g.XA)),
      UOnTA: rel(distanceToLine(U, TA)),
      UOnTX: rel(distanceToLine(U, TX)),
      VOnTB: rel(distanceToLine(V, TB)),
      VOnTX: rel(distanceToLine(V, TX)),
      WOnTA: rel(distanceToLine(W, TA)),
      WOnTB: rel(distanceToLine(W, TB)),
      UAeqUX: rel(Math.abs(dist(U, A) - dist(U, X))),
      VBeqVX: rel(Math.abs(dist(V, B) - dist(V, X))),
      WAeqWB: rel(Math.abs(dist(W, A) - dist(W, B))),
      POnTX: g.parallel ? 0 : rel(distanceToLine(P, TX)),
      POnYZ: g.parallel ? 0 : rel(distanceToLine(P, YZ)),
      POnAB: g.parallel ? 0 : rel(distanceToLine(P, g.AB)),
      parallelTX: Math.abs(cross(sub(TX.q, TX.p), sub(B, A))) / (dist(TX.p, TX.q) * dist(A, B)),
      parallelYZ: Math.abs(cross(sub(YZ.q, YZ.p), sub(B, A))) / (dist(YZ.p, YZ.q) * dist(A, B)),
    };
  }

  /* ------------------------------------------------------------ page summary */

  /** One sentence for the status line: where the three lines meet, or why not. */
  function describe(state) {
    const g = compute(state);
    if (!g.valid) return "Move A, B or X so that the three points are not on one straight line.";
    if (g.parallel) {
      return "Here the tangent at X is parallel to AB, so the tangent, YZ and AB never meet.";
    }
    return `The tangent at X, the line YZ and the line AB all meet at P (${Math.round(g.P.x)}, ${Math.round(g.P.y)}).`;
  }

  /** Plain data for the player's record and the tutor. */
  function position(state) {
    const g = compute(state);
    return {
      A: state.A,
      B: state.B,
      X: state.X,
      showNames: state.showNames,
      meeting: !g.valid ? "invalid" : g.parallel ? "parallel" : "point",
      P: g.valid && !g.parallel ? { x: g.P.x, y: g.P.y } : null,
    };
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES, OPTION_KEYS,
    ANGLE_MIN, ANGLE_MAX, ANGLE_START, A_DROP, B_DROP, RESET_RADIUS,
    point, add, sub, cross, midpoint, dist, finite, clamp, clampToBoard,
    start, legalMoves, move, result,
    perpLine, line, intersect, circumcenter, circleThrough,
    compute, geometry, distanceToLine, residuals, describe, position,
  };
})();
