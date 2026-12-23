"use strict";

/*
 * UsefulExtraCore — Alexander Bogomolny's "Useful Extra" illustration.
 *
 * Four congruent right-angled triangles sit on the four sides of a square
 * ABCD.  The right-angle vertices are M (on side AB), N (on BC), P (on CD)
 * and Q (on DA).  Dragging any one of them slides it round the circle whose
 * diameter is its side of the square — so the angle at that vertex stays a
 * right angle — and the other three follow, turned through quarter turns,
 * so the four triangles stay the same shape throughout.  The surprise is
 * that M, N, P and Q always lie on one straight line.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, UsefulExtraCore, so the page loads it
 * with a plain <script> and porting/check-useful-extra.mjs loads it in Node.
 * The position is plain data (numbers and plain objects).
 *
 * Coordinates are board units comparing like with like across the page and
 * the tests.  The square is centred at (220, 200) with half side 100, on a
 * 440 by 400 board that leaves room for every point the construction can
 * reach, extra points included.  Screen y points down.  With
 * A = (120, 100), B = (120, 300), C = (320, 300) and D = (320, 100), write
 * v = M - A for the offset of M from A.  The other right-angle vertices are
 * the same offset turned, step by step: N is C with (-v.y, v.x) added,
 * P is C - v, and Q is A with (v.y, -v.x) added.  That one vector carries
 * the whole picture, which is why dragging any point determines the rest.
 */

const UsefulExtraCore = (() => {
  const VIEW = { x: 0, y: 0, width: 440, height: 400 };
  const CENTER = { x: 220, y: 200 };
  const HALF = 100; // half a side of the square
  const SIDE = 2 * HALF;

  const A = { x: CENTER.x - HALF, y: CENTER.y - HALF };
  const B = { x: CENTER.x - HALF, y: CENTER.y + HALF };
  const C = { x: CENTER.x + HALF, y: CENTER.y + HALF };
  const D = { x: CENTER.x + HALF, y: CENTER.y - HALF };
  const CORNERS = { A: A, B: B, C: C, D: D };

  // Each movable point lives on the circle with diameter its side.
  const SIDES = {
    M: [A, B],
    N: [B, C],
    P: [C, D],
    Q: [D, A],
  };
  const WHICH = ["M", "N", "P", "Q"];

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  /** Rotate a vector through a quarter turn: (x, y) -> (-y, x). */
  const rot = (v) => point(-v.y, v.x);

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const e = sub(b, a);
    const len2 = dot(e, e);
    if (!len2) return point(a.x, a.y);
    const t = dot(sub(p, a), e) / len2;
    return point(a.x + e.x * t, a.y + e.y * t);
  }

  /** The four right-angle vertices for the offset v = M - A. */
  function pointsFromV(v) {
    return {
      M: add(A, v),
      N: add(C, rot(v)),
      P: sub(C, v),
      Q: sub(A, rot(v)),
    };
  }

  /** The offset v = M - A that a placed vertex `which` at `p` corresponds to. */
  function vFrom(which, p) {
    if (which === "M") return sub(p, A);
    if (which === "N") {
      const r = sub(p, C); // r = rot(v), so v = (-r.y, r.x) turned back
      return point(r.y, -r.x);
    }
    if (which === "P") return sub(C, p);
    // Q: p - A = -rot(v), so rot(v) = A - p and v = ((A - p).y, -(A - p).x)
    const r = sub(A, p);
    return point(r.y, -r.x);
  }

  /** The circle with diameter the side that `which` belongs to. */
  function circleFor(which) {
    const side = SIDES[which];
    return { c: midpoint(side[0], side[1]), r: HALF };
  }

  /**
   * Slide a target point onto `which`'s circle, along the radius from the
   * circle's centre through the target.  A target at the centre itself has
   * no direction, so the point then stays where it is (`fallback`).
   */
  function project(which, target, fallback) {
    const circle = circleFor(which);
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) {
      return point(fallback.x, fallback.y);
    }
    const d = sub(target, circle.c);
    const n = Math.hypot(d.x, d.y);
    if (n < 1e-9) return point(fallback.x, fallback.y);
    return point(circle.c.x + (d.x / n) * circle.r, circle.c.y + (d.y / n) * circle.r);
  }

  /** The opening picture: v = (-sqrt(t (2h - t)), t) with t a third of h. */
  function startV() {
    const t = HALF / 3;
    const dx = -Math.sqrt(t * (SIDE - t));
    return point(dx, t);
  }

  /** The position a new drawing opens with (both show-boxes unticked). */
  function start(options) {
    const o = options || {};
    const pts = pointsFromV(startV());
    return {
      M: pts.M, N: pts.N, P: pts.P, Q: pts.Q,
      options: {
        names: o.names === undefined ? false : !!o.names,
        extra: o.extra === undefined ? false : !!o.extra,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  /**
   * Drag vertex `which` towards `target`: the vertex is kept on its circle,
   * and the other three follow through their quarter turns.
   */
  function move(state, which, target) {
    if (WHICH.indexOf(which) < 0) return state;
    const placed = project(which, target, state[which]);
    const pts = pointsFromV(vFrom(which, placed));
    return Object.assign({}, state, pts, { explored: true });
  }

  function setOption(state, name, value) {
    if (name !== "names" && name !== "extra") return state;
    const options = Object.assign({}, state.options);
    options[name] = !!value;
    return Object.assign({}, state, { options: options, explored: true });
  }

  /**
   * The extra construction, when it is shown.  R completes the parallelogram
   * on BC with N, and S completes the one on DA with Q, so triangles BCR and
   * ADS are the mirror images of BNC and DAQ.  U is the foot from Q to BN and
   * V the foot from N to QD; the points N, U, Q, V are the corners of a
   * square, as are P, R, M, S.
   */
  function extraPoints(state) {
    const R = point(B.x + C.x - state.N.x, B.y + C.y - state.N.y);
    const S = point(D.x + A.x - state.Q.x, D.y + A.y - state.Q.y);
    const U = foot(state.Q, B, state.N);
    const V = foot(state.N, state.Q, D);
    return { R: R, S: S, U: U, V: V };
  }

  /**
   * Which of the extra dashed segments are drawn.  The choice depends on
   * which half of its circle M is on and which half of side AB it is in:
   * the segments that would lie on top of a triangle edge already drawn, or
   * that fall foul of the flipped triangles, are left out.
   */
  function extraSegmentKeys(state) {
    const left = [];
    if (state.M.x < A.x) {
      left.push(["R", "B"], ["R", "C"], ["S", "A"], ["S", "D"]);
      if (2 * state.M.y < A.y + B.y) left.push(["Q", "U"], ["N", "V"]);
      else left.push(["N", "U"], ["Q", "V"]);
    } else {
      left.push(["A", "U"], ["C", "V"], ["B", "U"], ["D", "V"]);
      if (2 * state.M.y < A.y + B.y) left.push(["R", "B"], ["S", "D"], ["R", "P"], ["S", "M"]);
      else left.push(["R", "M"], ["S", "P"]);
    }
    return left;
  }

  /** Every point and segment of the picture, from the four vertices. */
  function geometry(state) {
    const pts = { A: A, B: B, C: C, D: D, M: state.M, N: state.N, P: state.P, Q: state.Q };
    const extra = extraPoints(state);
    const all = Object.assign({}, pts, extra);
    // The straight line is drawn through MN, unless M and N have come so
    // close together that the line through the equally close pair P and Q
    // is the steadier one to draw.
    const linePair = dist(state.M, state.N) > 10 ? "MN" : "PQ";
    const pair = linePair === "MN" ? [state.M, state.N] : [state.P, state.Q];
    const segments = extraSegmentKeys(state).map((keys) => ({
      a: keys[0], b: keys[1], p: all[keys[0]], q: all[keys[1]],
    }));
    return {
      A: A, B: B, C: C, D: D,
      M: state.M, N: state.N, P: state.P, Q: state.Q,
      R: extra.R, S: extra.S, U: extra.U, V: extra.V,
      center: CENTER,
      half: HALF,
      circles: {
        M: circleFor("M"), N: circleFor("N"), P: circleFor("P"), Q: circleFor("Q"),
      },
      linePair: linePair,
      lineEnds: pair,
      extraSegments: segments,
      // The two squares of the extra construction, in corner order.
      outerSquare: [state.P, extra.R, state.M, extra.S],
      innerSquare: [state.N, extra.U, state.Q, extra.V],
      // Dot products are zero exactly where the angle is a right angle.
      corners: {
        M: dot(sub(A, state.M), sub(B, state.M)),
        N: dot(sub(B, state.N), sub(C, state.N)),
        P: dot(sub(C, state.P), sub(D, state.P)),
        Q: dot(sub(D, state.Q), sub(A, state.Q)),
      },
    };
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  /** What the status line says. */
  function describe(state) {
    if (state.options.extra) {
      return "The extra points R and S mirror triangles BNC and DAQ, and PRMS and NUQV are squares "
        + "sharing the square's centre. Their diagonals lie on the line through M, N, P and Q.";
    }
    return "M, N, P and Q lie on one straight line. Drag any of them: the line turns, "
      + "but the four points stay on it and the four triangles stay the same.";
  }

  return {
    VIEW: VIEW, CENTER: CENTER, HALF: HALF, SIDE: SIDE,
    A: A, B: B, C: C, D: D, CORNERS: CORNERS, SIDES: SIDES, WHICH: WHICH,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, rot: rot, foot: foot,
    start: start, startV: startV, reset: reset, move: move, setOption: setOption,
    project: project, circleFor: circleFor, pointsFromV: pointsFromV, vFrom: vFrom,
    extraPoints: extraPoints, extraSegmentKeys: extraSegmentKeys,
    geometry: geometry, result: result, describe: describe,
  };
})();
