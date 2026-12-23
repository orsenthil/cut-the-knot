"use strict";

/*
 * Radical Axes In Triangle — the geometry of Alexander Bogomolny's applet
 * RadicalAxesInTriangle (Two Circles on a Side of a Triangle, cut-the-knot.org).
 *
 * P rides on side AB. Circle A goes through A and P and touches AC at A;
 * circle B goes through B and P and touches BC at B. Their second meeting Q
 * lies on the circumcircle of ABC, and the line PQ always passes through the
 * same second point X of that circumcircle, the one where CX is parallel to AB.
 *
 * The construction below follows RadicalAxesInTriangleCanvas.Compute and its
 * helpers in the applet bytecode: GetCircle uses the perpendicular bisector of
 * AP and the perpendicular to AC at A; GeoSDoub.Intersect treats |det| < 1 as
 * parallel; Other takes whichever circle crossing is at least one pixel from
 * the reference point; and when P and Q fall within one pixel the applet draws
 * the perpendicular to PA at P instead of PQ. Those quirks are kept.
 *
 * This file is only the logic: no document, no window, no storage. It defines
 * one global, RadicalAxesInTriangleCore, so the page loads it with a plain
 * <script> and porting/check-radical-axes-in-triangle.mjs loads it in Node.
 * Positions are plain data; every function returns a new value.
 */
const RadicalAxesInTriangleCore = (() => {
  // The applet on the page is 450x400; its 22-pixel control strip leaves a
  // 450x378 drawing canvas, which is the board used here.
  const WIDTH = 450;
  const HEIGHT = 378;
  const START_COEF = 0.7;             // DoubLine.CreateMidPoint(coefP) in init()
  const END_GUARD = 2;                // Compute(): dist(P, A/B) < 2 hides the circles
  const PIXEL = 1;                    // Other() and the two fallback tests
  const PARALLEL = 1;                 // GeoSDoub.Intersect's |det| < 1 test
  const HANDLES = ["A", "B", "C", "P"];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const d = sub(p, q);
    return d.x * d.x + d.y * d.y;
  };
  const between = (p, a, b) => dot(sub(p, a), sub(p, b)) <= 0; // InsideTest.IsInside
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const nanPoint = () => ({ x: NaN, y: NaN });

  /** Perp(p, q) in the canvas: rotate q-p a quarter turn about p. */
  const perp = (p, q) => ({ x: p.x + q.y - p.y, y: p.y - q.x + p.x });

  /** GeoSDoub.Intersect of two lines; a determinant below 1 gives NaN. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL) return nanPoint();
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * Circle through p and q, tangent to the line p-r at p: the centre is where
   * the perpendicular bisector of pq meets the perpendicular to pr at p.
   */
  function tangentCircle(p, q, r) {
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const centre = intersect(mid, perp(mid, p), p, perp(p, r));
    return { c: centre, r: (dist(centre, p) + dist(centre, q)) / 2 };
  }

  /** GeoSDoub.Intersect(Circle, Circle), with the applet's x/y branch test. */
  function intersectCircles(a, b) {
    if (Math.abs(a.c.x - b.c.x) > PIXEL) {
      const m = -(a.c.y - b.c.y) / (a.c.x - b.c.x);
      const k = (a.c.x * a.c.x - b.c.x * b.c.x + a.c.y * a.c.y - b.c.y * b.c.y -
        a.r * a.r + b.r * b.r) / 2 / (a.c.x - b.c.x);
      const u = k - a.c.x;
      const B = m * u - a.c.y, C = u * u + a.c.y * a.c.y - a.r * a.r;
      const D = B * B - (m * m + 1) * C;
      if (D < 0) return null;
      const s = Math.sqrt(D), A = m * m + 1;
      return [
        { x: m * (-B + s) / A + k, y: (-B + s) / A },
        { x: m * (-B - s) / A + k, y: (-B - s) / A },
      ];
    }
    if (Math.abs(a.c.y - b.c.y) > PIXEL) {
      const m = -(a.c.x - b.c.x) / (a.c.y - b.c.y);
      const k = (a.c.x * a.c.x - b.c.x * b.c.x + a.c.y * a.c.y - b.c.y * b.c.y -
        a.r * a.r + b.r * b.r) / 2 / (a.c.y - b.c.y);
      const u = k - a.c.y;
      const B = m * u - a.c.x, C = u * u + a.c.x * a.c.x - a.r * a.r;
      const D = B * B - (m * m + 1) * C;
      if (D < 0) return null;
      const s = Math.sqrt(D), A = m * m + 1;
      return [
        { x: (-B + s) / A, y: m * (-B + s) / A + k },
        { x: (-B - s) / A, y: m * (-B - s) / A + k },
      ];
    }
    return [{ x: a.c.x, y: a.c.y }, { x: a.c.x, y: a.c.y }];
  }

  /** Other(points, ref): the crossing at least one pixel away from ref. */
  function other(points, ref) {
    if (!points) return nanPoint();
    if (dist(points[0], ref) < PIXEL) return points[1];
    return points[0];
  }

  /** GetCircumcircle: centre from two perpendicular bisectors, mean radius. */
  function circumcircle(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const centre = intersect(m1, perp(m1, a), m2, perp(m2, b));
    return { c: centre, r: (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3 };
  }

  /** GeoSDoub.Intersect(DoubLine, DoubCircle), solved in x or in y. */
  function intersectLineCircle(p, q, circle) {
    if (Math.abs(p.y - q.y) > PIXEL) {
      const m = (p.x - q.x) / (p.y - q.y), k = q.x - m * q.y;
      const A = m * m + 1, B = m * (k - circle.c.x) - circle.c.y;
      const C = (k - circle.c.x) * (k - circle.c.x) + circle.c.y * circle.c.y - circle.r * circle.r;
      const D = B * B - A * C;
      if (D < 0) return null;
      const s = Math.sqrt(D);
      return [
        { x: m * (-B + s) / A + k, y: (-B + s) / A },
        { x: m * (-B - s) / A + k, y: (-B - s) / A },
      ];
    }
    if (Math.abs(p.x - q.x) > PIXEL) {
      const m = (p.y - q.y) / (p.x - q.x), k = q.y - m * q.x;
      const A = m * m + 1, B = m * (k - circle.c.y) - circle.c.x;
      const C = (k - circle.c.y) * (k - circle.c.y) + circle.c.x * circle.c.x - circle.r * circle.r;
      const D = B * B - A * C;
      if (D < 0) return null;
      const s = Math.sqrt(D);
      return [
        { x: (-B + s) / A, y: m * (-B + s) / A + k },
        { x: (-B - s) / A, y: m * (-B - s) / A + k },
      ];
    }
    return null;
  }

  /** DoubCircle.Tangent(p): the quarter turn about p; null if p is far off. */
  function tangentPoint(p, circle) {
    if (Math.abs(dist(circle.c, p) - circle.r) > PIXEL) return null;
    return { x: p.x + circle.c.y - p.y, y: p.y - circle.c.x + p.x };
  }

  /** The position init() starts from, reproduced in board units. */
  function start() {
    const u = WIDTH / 5, v = HEIGHT / 5;
    const A = { x: u, y: u };
    const B = { x: WIDTH / 2, y: HEIGHT - v };
    const C = { x: WIDTH - u, y: 1.5 * v };
    const P = {
      x: START_COEF * A.x + (1 - START_COEF) * B.x,
      y: START_COEF * A.y + (1 - START_COEF) * B.y,
    };
    return {
      A: A, B: B, C: C, P: P, coefP: START_COEF,
      showNames: true, showHint: true, moves: 0,
    };
  }

  /** Keep a dragged handle on the board, with a small margin. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.max(2.000001, Math.min(WIDTH - 2.000001, p.x)),
      y: Math.max(2.000001, Math.min(HEIGHT - 2.000001, p.y)),
    };
  }

  /** The applet's UpgradePoints coefficient when P itself is dragged. */
  function coefficient(a, b, p) {
    const len = sqDist(a, b);
    if (!(len > 0)) return NaN;
    return dot(sub(p, b), sub(a, b)) / len;
  }

  const lerp = (a, b, t) => ({
    x: t * a.x + (1 - t) * b.x,
    y: t * a.y + (1 - t) * b.y,
  });

  /**
   * The full construction. `noDraw` is the union of the applet's Compute()
   * early return (P within two pixels of an endpoint) and the NoDraw flag its
   * drag handlers set when P leaves side AB. `fallbackPQ` and `fallbackCX`
   * record the two one-pixel substitutions the applet makes.
   */
  function compute(state) {
    const { A, B, C, P } = state;
    if (!finite(A) || !finite(B) || !finite(C) || !finite(P)) return { noDraw: true };
    if (dist(P, A) < END_GUARD || dist(P, B) < END_GUARD || !between(P, A, B)) {
      return { noDraw: true };
    }
    try {
      const circleA = tangentCircle(A, P, C);
      const circleB = tangentCircle(B, P, C);
      const Q = other(intersectCircles(circleA, circleB), P);
      if (!finite(Q)) return { noDraw: true };
      const fallbackPQ = dist(P, Q) < PIXEL;
      const line = fallbackPQ ? [P, perp(P, A)] : [P, Q];
      const circleQ = circumcircle(A, B, Q);
      const X = other(intersectLineCircle(line[0], line[1], circleQ), Q);
      if (!finite(X)) return { noDraw: true };
      const fallbackCX = dist(C, X) <= PIXEL;
      const tangent = fallbackCX ? tangentPoint(C, circleQ) : null;
      if (fallbackCX && !tangent) return { noDraw: true };
      const cx = fallbackCX ? [C, tangent] : [C, X];
      return {
        noDraw: false, circleA: circleA, circleB: circleB, circleQ: circleQ,
        Q: Q, X: X, line: line, cx: cx,
        fallbackPQ: fallbackPQ, fallbackCX: fallbackCX,
      };
    } catch (e) {
      return { noDraw: true };
    }
  }

  function legalMoves() {
    return HANDLES.concat(["names", "hint", "reset"]);
  }

  /** Return the next position, or null for a move the applet has no way to do. */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "reset") {
      const fresh = start();
      return Object.assign(fresh, {
        showNames: state.showNames, showHint: state.showHint,
        moves: state.moves + 1,
      });
    }
    if (m.type === "names" || m.type === "hint") {
      const key = m.type === "names" ? "showNames" : "showHint";
      const value = typeof m.value === "boolean" ? m.value : !state[key];
      return Object.assign({}, state, { [key]: value, moves: state.moves + 1 });
    }
    if (m.type !== "point" || HANDLES.indexOf(m.name) < 0) return null;
    const p = clampPoint(m.point);
    if (!p) return null;
    const next = Object.assign({}, state, { moves: state.moves + 1 });
    if (m.name === "P") {
      const t = coefficient(state.A, state.B, p);
      if (!Number.isFinite(t) || sqDist(state.A, state.B) === 0) return null;
      next.coefP = t;
      next.P = lerp(state.A, state.B, t);
      return next;
    }
    next[m.name] = p;
    if (m.name === "A" || m.name === "B") {
      next.P = lerp(next.A, next.B, state.coefP); // UpgradePoints keeps coefP
    }
    return next;
  }

  /** This is an illustration: the first change counts as explored. */
  function result(state) {
    return state && state.moves > 0 ? "done" : null;
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, HANDLES: HANDLES, START_COEF: START_COEF,
    start: start, clampPoint: clampPoint, coefficient: coefficient,
    compute: compute, legalMoves: legalMoves, move: move, result: result,
    finite: finite, inside: between, dist: dist, dot: dot, sub: sub,
    perp: perp, lerp: lerp, tangentCircle: tangentCircle,
    intersect: intersect, intersectCircles: intersectCircles,
    circumcircle: circumcircle, intersectLineCircle: intersectLineCircle,
    other: other, tangentPoint: tangentPoint,
  };
})();
