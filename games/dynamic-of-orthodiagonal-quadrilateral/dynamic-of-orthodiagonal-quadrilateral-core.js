"use strict";

/*
 * Dynamic of an Orthodiagonal Quadrilateral: a four-sided figure ABCD whose
 * diagonals AC and BD cross at right angles at P, drawn as four hinged
 * sides. Dragging a corner comes in two kinds. In "Change lengths" the
 * corner slides along its own diagonal line, so the two diagonal lines never
 * move and the sides grow and shrink. In "Change location" the four side
 * lengths are frozen when a corner is grabbed; the two neighbouring corners
 * are then rebuilt as the meeting points of pairs of circles round the
 * grabbed corner and the opposite corner, staying on the same side of the
 * grabbed-to-opposite diagonal as before, so the hinged sides keep their
 * lengths while the figure flexes.
 *
 * The one idea the picture relies on: with sides a = AB, b = BC, c = CD and
 * d = DA, a quadrilateral is orthodiagonal exactly when a^2 + c^2 = b^2 + d^2
 * (provided neither diagonal has collapsed to a point). Freezing the sides
 * therefore freezes that equality, and the right angle at P survives every
 * flex of the hinge.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, DynamicOfOrthodiagonalQuadrilateralCore,
 * so the page loads it with a plain <script> and
 * porting/check-dynamic-of-orthodiagonal-quadrilateral.mjs loads it in Node.
 * The position is plain data, so it can be saved for the tutor as it is.
 *
 * Two edge cases are settled the way the picture's own rule settles them,
 * rather than by the nearest formula. When the grabbed corner is dragged so
 * far that the two circles for a neighbouring corner never meet, that corner
 * (and, if the first pair fails, both neighbours) stays where it was: a
 * hinge that cannot reach does not stretch. And when the grabbed and
 * opposite corners coincide, the meeting points are not determined, so the
 * neighbours likewise stay put instead of collapsing onto the grabbed corner.
 */
const DynamicOfOrthodiagonalQuadrilateralCore = (() => {
  // The picture is laid out on a 600 x 450 board, the proportions of the
  // 600 x 550 canvas it draws, panel included.
  const BOARD = { width: 600, height: 450 };
  const NAMES = ["A", "B", "C", "D"];
  const FLAGS = ["showNames", "showStatement", "showPremise"];
  // For each grabbed corner, the order [grabbed, neighbour, neighbour,
  // opposite]. The four frozen distances in that order are the four sides:
  // dist[0] and dist[1] run from the grabbed corner to its neighbours, and
  // dist[2] and dist[3] run from the opposite corner to the same neighbours.
  const ORDER = {
    A: ["A", "B", "D", "C"],
    B: ["B", "A", "C", "D"],
    C: ["C", "B", "D", "A"],
    D: ["D", "A", "C", "B"],
  };
  // Lines meeting with |det| below this are treated as parallel: their
  // crossing is reported as a point with NaN coordinates.
  const PARALLEL = 1;

  const copy = (p) => ({ x: p.x, y: p.y });
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const intDiv = (n, d) => Math.trunc(n / d);

  /** +1 when r lies to the left of the directed line p->q, otherwise -1. */
  function orientation(p, q, r) {
    const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
    return v > 0 ? 1 : -1;
  }

  /** Crossing of lines ab and cd, or a NaN point when they are parallel. */
  function lineIntersect(a, b, c, d) {
    const a1 = a.y - b.y;
    const b1 = b.x - a.x;
    const c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y;
    const b2 = d.x - c.x;
    const c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * The meeting points of circles (c1, r1) and (c2, r2): [], [p] when they
   * touch, or [p, q] on either side of the line of centres. Coincident
   * centres give [] here; callers keep the old points in that case.
   */
  function circleIntersections(c1, r1, c2, r2) {
    const dx = c2.x - c1.x;
    const dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (!(d > 0) || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const base = { x: c1.x + (dx * a) / d, y: c1.y + (dy * a) / d };
    if (h === 0) return [base];
    return [
      { x: base.x - (dy * h) / d, y: base.y + (dx * h) / d },
      { x: base.x + (dy * h) / d, y: base.y - (dx * h) / d },
    ];
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return copy(p);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** The four side lengths AB, BC, CD, DA of a set of corners. */
  function sidesOf(pts) {
    return [dist(pts.A, pts.B), dist(pts.B, pts.C), dist(pts.C, pts.D), dist(pts.D, pts.A)];
  }

  /** The four distances used by the hinge, in the given order's pairs. */
  function hingeDistances(order, pts) {
    return [
      dist(pts[order[0]], pts[order[1]]),
      dist(pts[order[0]], pts[order[2]]),
      dist(pts[order[3]], pts[order[1]]),
      dist(pts[order[3]], pts[order[2]]),
    ];
  }

  /** The position a new picture starts from: an orthodiagonal cross. */
  function start() {
    const w = BOARD.width;
    const h = BOARD.height;
    const pts = {
      A: { x: intDiv(w, 5), y: intDiv(h, 2) },
      B: { x: intDiv(w, 2), y: intDiv(7 * h, 8) },
      C: { x: intDiv(2 * w, 3), y: intDiv(h, 2) },
      D: { x: intDiv(w, 2), y: intDiv(h, 4) },
    };
    const order = ORDER.A.slice();
    return {
      ...pts,
      changeLengths: false,
      showNames: false,
      showStatement: false,
      showPremise: false,
      anchor: "A",
      order: order,
      dist: hingeDistances(order, pts),
    };
  }

  /** A copy with one of the three Show options set. */
  function withFlag(state, name, on) {
    if (!FLAGS.includes(name)) return state;
    return { ...state, [name]: !!on };
  }

  /**
   * Pick the candidate on the same side of p->q as the old point was. The
   * first candidate wins ties, as a direct comparison of the two sides does.
   */
  function pickSide(candidates, p, q, old) {
    if (candidates.length === 1) return copy(candidates[0]);
    const want = orientation(p, q, old);
    return copy(orientation(p, q, candidates[0]) === want ? candidates[0] : candidates[1]);
  }

  /**
   * Rebuild the two neighbouring corners of a hinge order from the grabbed
   * and opposite corners and the frozen distances. The first neighbour is
   * rebuilt first: if its circles never meet, neither neighbour moves; if
   * only the second pair fails, the first neighbour still moves.
   */
  function rebuild(pts, order, frozen) {
    const out = { A: copy(pts.A), B: copy(pts.B), C: copy(pts.C), D: copy(pts.D) };
    const m0 = order[0];
    const m1 = order[1];
    const m2 = order[2];
    const m3 = order[3];
    const first = circleIntersections(out[m0], frozen[0], out[m3], frozen[2]);
    if (!first.length) return { pts: out, failed: 1 };
    out[m1] = pickSide(first, out[m0], out[m3], pts[m1]);
    const second = circleIntersections(out[m0], frozen[1], out[m3], frozen[3]);
    if (!second.length) return { pts: out, failed: 2 };
    out[m2] = pickSide(second, out[m0], out[m3], pts[m2]);
    return { pts: out, failed: 0 };
  }

  /**
   * Switch between changing lengths and changing location. Switching to
   * location rebuilds the neighbours at once from the frozen distances, the
   * way a repaint after the switch does; switching to lengths leaves every
   * corner where it is.
   */
  function withMode(state, changeLengths) {
    const next = { ...state, changeLengths: !!changeLengths };
    if (next.changeLengths) return next;
    const order = ORDER[state.anchor] && state.order && state.order.length === 4 ? state.order : ORDER.A;
    const frozen = Array.isArray(state.dist) && state.dist.length === 4 && state.dist.every(Number.isFinite)
      ? state.dist.slice()
      : hingeDistances(order, state);
    const pts = { A: state.A, B: state.B, C: state.C, D: state.D };
    const rebuilt = rebuild(pts, order, frozen);
    return { ...next, ...rebuilt.pts, order: order.slice(), dist: frozen };
  }

  /** Freeze the hinge on a corner, as grabbing it does in location mode. */
  function grab(state, name) {
    if (!NAMES.includes(name) || state.changeLengths) return state;
    const order = ORDER[name].slice();
    const pts = { A: state.A, B: state.B, C: state.C, D: state.D };
    return { ...state, anchor: name, order: order, dist: hingeDistances(order, pts) };
  }

  /**
   * A copy with one corner moved to q. In lengths mode the corner is first
   * projected onto its diagonal line (the line through it and the opposite
   * corner as they stood), and the stored hinge distances are refreshed from
   * the new corners. In location mode the corner moves freely and the two
   * neighbours hinge after it under the distances frozen when the grab
   * began; a continued drag of the same corner keeps those frozen distances.
   */
  function withPoint(state, name, q) {
    if (!NAMES.includes(name) || !finite(q)) return state;
    const pts = { A: copy(state.A), B: copy(state.B), C: copy(state.C), D: copy(state.D) };
    if (state.changeLengths) {
      const pair = name === "A" || name === "C" ? ["A", "C"] : ["B", "D"];
      pts[name] = dist(state[pair[0]], state[pair[1]]) > 0
        ? foot(q, state[pair[0]], state[pair[1]])
        : copy(q);
      const order = state.order && state.order.length === 4 ? state.order.slice() : ORDER.A.slice();
      return { ...state, ...pts, anchor: state.anchor || "A", order: order, dist: hingeDistances(order, pts) };
    }
    const order = ORDER[name].slice();
    const continuing = state.anchor === name && Array.isArray(state.order) &&
      state.order.length === 4 && state.order.every((n, i) => n === order[i]) &&
      Array.isArray(state.dist) && state.dist.length === 4 && state.dist.every(Number.isFinite);
    const frozen = continuing ? state.dist.slice() : hingeDistances(order, pts);
    pts[name] = copy(q);
    const rebuilt = rebuild(pts, order, frozen);
    return { ...state, ...rebuilt.pts, anchor: name, order: order, dist: frozen };
  }

  /** Everything the picture draws, worked out from the stored corners. */
  function config(state) {
    const pts = { A: state.A, B: state.B, C: state.C, D: state.D };
    const P = lineIntersect(state.A, state.C, state.B, state.D);
    const sides = sidesOf(pts);
    const ac = { x: state.C.x - state.A.x, y: state.C.y - state.A.y };
    const bd = { x: state.D.x - state.B.x, y: state.D.y - state.B.y };
    const diagonalDot = dot(ac, bd);
    const lenAC = Math.hypot(ac.x, ac.y);
    const lenBD = Math.hypot(bd.x, bd.y);
    const finiteP = finite(P);
    const orthodiagonal = finiteP && lenAC > 0 && lenBD > 0 &&
      Math.abs(diagonalDot) <= 1e-7 * lenAC * lenBD;
    let hingeReaches = true;
    if (!state.changeLengths && Array.isArray(state.dist) && state.order && state.order.length === 4) {
      const sep = dist(state[state.order[0]], state[state.order[3]]);
      const reach1 = sep <= state.dist[0] + state.dist[2] && sep >= Math.abs(state.dist[0] - state.dist[2]);
      const reach2 = sep <= state.dist[1] + state.dist[3] && sep >= Math.abs(state.dist[1] - state.dist[3]);
      hingeReaches = sep > 0 && reach1 && reach2;
    }
    const convex = finiteP &&
      (state.A.x - P.x) * (state.C.x - P.x) + (state.A.y - P.y) * (state.C.y - P.y) < 0 &&
      (state.B.x - P.x) * (state.D.x - P.x) + (state.B.y - P.y) * (state.D.y - P.y) < 0;
    return {
      A: state.A, B: state.B, C: state.C, D: state.D, P: P,
      sides: sides,
      sideSquareDefect: (sides[0] * sides[0] + sides[2] * sides[2]) - (sides[1] * sides[1] + sides[3] * sides[3]),
      diagonalDot: diagonalDot,
      diagonalLengths: [lenAC, lenBD],
      finiteP: finiteP,
      orthodiagonal: orthodiagonal,
      hingeReaches: hingeReaches,
      convex: convex,
    };
  }

  /** Nothing here is won or lost: this is a picture to explore. */
  function result() {
    return null;
  }

  return {
    BOARD, NAMES, FLAGS, ORDER, PARALLEL,
    copy, dist, sqDist, dot, finite, orientation, lineIntersect,
    circleIntersections, foot, sidesOf, hingeDistances, start, withFlag,
    withMode, grab, withPoint, rebuild, config, result,
  };
})();
