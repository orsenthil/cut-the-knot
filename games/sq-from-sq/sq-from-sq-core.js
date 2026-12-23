"use strict";

/*
 * Hinged Squares, from Alexander Bogomolny's applet SqFromSq ("A Problem of
 * Hinged Squares").
 *
 * Two squares OABC and OPQR share the corner O. M and N are their centres, K
 * is the midpoint of AP and L the midpoint of CR. KMLN is always a square
 * (the Finsler-Hadwiger theorem). The player drags O, A and P.
 *
 * The one idea the code relies on is a quarter turn. As in the applet, B is
 * O turned about A, C is A turned about B, Q is O turned about P and R is P
 * turned about Q; the two squares are turned opposite ways, so their letters
 * run round in opposite directions. The same quarter turn about O takes A to C
 * and R to P, so AR and CP are equal and at right angles, and the sides of
 * KMLN are halves of those two segments.
 *
 * Coordinates are the applet's: pixels on its 400 x 250 canvas, y downwards.
 * The three dragged points are whole numbers, so every other corner is too and
 * the quarter turns are exact. The applet lets the squares run off its canvas;
 * here a drag stops where a corner would leave the (larger) board.
 *
 * No document, no window, no storage. One global, SqFromSqCore. The position
 * is plain data; functions return new positions.
 */
const SqFromSqCore = (() => {
  /** The applet's preferred canvas ("400 seems optimal", "250 seems optimal"). */
  const WIDTH = 400;
  const HEIGHT = 250;
  /** The board's viewBox, and how close to its edge a point may come. */
  const VIEW = { x: -60, y: -90, width: 500, height: 400 };
  const MARGIN = 14;
  const BOUNDS = {
    minX: VIEW.x + MARGIN, maxX: VIEW.x + VIEW.width - MARGIN,
    minY: VIEW.y + MARGIN, maxY: VIEW.y + VIEW.height - MARGIN,
  };
  const FREE = ["O", "A", "P"];
  const CORNERS = ["O", "A", "B", "C", "P", "Q", "R"];

  const point = (x, y) => ({ x: x + 0, y: y + 0 });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** GeoSDoub.Rotate(pivot, q, PI/2, s): q turned a quarter about pivot. */
  function quarter(pivot, q, s) {
    return point(pivot.x - s * (q.y - pivot.y), pivot.y + s * (q.x - pivot.x));
  }

  /** The applet's init() on a canvas of the given size. */
  function start() {
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    return {
      O: point(cx, cy),
      A: point(cx - 100, cy + 80),
      P: point(cx + 120, cy + 40),
      explored: false,
    };
  }

  /** FormSquares and the four midpoints of DrawSquares. */
  function figure(state) {
    const O = point(state.O.x, state.O.y);
    const A = point(state.A.x, state.A.y);
    const P = point(state.P.x, state.P.y);
    const B = quarter(A, O, -1);
    const C = quarter(B, A, -1);
    const Q = quarter(P, O, 1);
    const R = quarter(Q, P, 1);
    return {
      O, A, B, C, P, Q, R,
      M: midpoint(A, C),
      N: midpoint(P, R),
      K: midpoint(A, P),
      L: midpoint(C, R),
    };
  }

  /** What can be measured on the figure; every length is in board units. */
  function measure(state) {
    const f = figure(state);
    const u = { x: f.M.x - f.K.x, y: f.M.y - f.K.y };
    const v = { x: f.N.x - f.K.x, y: f.N.y - f.K.y };
    const KM = Math.hypot(u.x, u.y), KN = Math.hypot(v.x, v.y);
    const angle = KM && KN
      ? Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y) * 180 / Math.PI
      : null;
    return {
      KM, KN,
      ML: distance(f.M, f.L),
      LN: distance(f.L, f.N),
      angle,
      area: KM * KM,
      AR: distance(f.A, f.R),
      CP: distance(f.C, f.P),
    };
  }

  const inside = (p) =>
    p.x >= BOUNDS.minX && p.x <= BOUNDS.maxX && p.y >= BOUNDS.minY && p.y <= BOUNDS.maxY;

  /** True when all seven corners are on the board. */
  function fits(state) {
    const f = figure(state);
    return CORNERS.every((name) => inside(f[name]));
  }

  const withPoint = (state, name, p) => ({
    O: point(state.O.x, state.O.y),
    A: point(state.A.x, state.A.y),
    P: point(state.P.x, state.P.y),
    explored: state.explored,
    [name]: point(p.x, p.y),
  });

  /*
   * Every corner is an affine function of the dragged point h, so "all corners
   * on the board" is a list of half-planes a*h.x + b*h.y <= c: a convex
   * polygon. The nearest allowed place for h is the target itself, or its
   * projection on one of the edges, or a vertex of that polygon.
   */
  function halfPlanes(state, name) {
    const at = (x, y) => figure(withPoint(state, name, { x, y }));
    const z = at(0, 0), ex = at(1, 0), ey = at(0, 1);
    const planes = [];
    for (const corner of CORNERS) {
      for (const [axis, lo, hi] of [["x", BOUNDS.minX, BOUNDS.maxX], ["y", BOUNDS.minY, BOUNDS.maxY]]) {
        const a = ex[corner][axis] - z[corner][axis];
        const b = ey[corner][axis] - z[corner][axis];
        const c0 = z[corner][axis];
        if (!a && !b) continue;
        planes.push({ a, b, c: hi - c0 }, { a: -a, b: -b, c: c0 - lo });
      }
    }
    return planes;
  }

  /** The whole-number place nearest `target` where `name` may go. */
  function nearest(state, name, target) {
    const want = point(Math.round(target.x), Math.round(target.y));
    if (fits(withPoint(state, name, want))) return want;
    const planes = halfPlanes(state, name);
    const found = [];
    for (let i = 0; i < planes.length; i++) {
      const p = planes[i];
      const t = (p.a * target.x + p.b * target.y - p.c) / (p.a * p.a + p.b * p.b);
      found.push({ x: target.x - p.a * t, y: target.y - p.b * t });
      for (let j = i + 1; j < planes.length; j++) {
        const q = planes[j];
        const det = p.a * q.b - p.b * q.a;
        if (det) found.push({ x: (p.c * q.b - p.b * q.c) / det, y: (p.a * q.c - p.c * q.a) / det });
      }
    }
    let best = state[name], bestD = distance(best, target);
    for (const s of found) {
      if (planes.some((p) => p.a * s.x + p.b * s.y > p.c + 1e-7)) continue;
      if (distance(s, target) >= bestD + 1.5) continue;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const w = point(Math.round(s.x) + dx, Math.round(s.y) + dy);
          const d = distance(w, target);
          if (d < bestD && fits(withPoint(state, name, w))) { best = w; bestD = d; }
        }
      }
    }
    return point(best.x, best.y);
  }

  /** The moves are drags of O, A or P, and Reset. */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "reset") return start();
    if (m.type !== "drag" || FREE.indexOf(m.name) < 0) return null;
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
    const next = withPoint(state, m.name, nearest(state, m.name, { x: m.x, y: m.y }));
    next.explored = true;
    return next;
  }

  /** An illustration: nothing is won or lost, it is "done" once explored. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  const show = (v) => v.toFixed(1);
  const same = (p, q) => p.x === q.x && p.y === q.y;

  /** What the picture shows, in words, with the degenerate cases named. */
  function describe(state) {
    const f = figure(state), m = measure(state);
    const aGone = same(f.A, f.O), pGone = same(f.P, f.O);
    if (aGone && pGone) {
      return "A and P both sit on O, so both squares have shrunk to a point and so has KMLN.";
    }
    if (same(f.C, f.P)) {
      return "P sits on C, so the two squares lie on top of each other and K, M, L and N meet in one point.";
    }
    const sides = `Each side of KMLN is ${show(m.KM)}, half of AR and of CP (${show(m.AR)}), ` +
      `and angle MKN is ${show(m.angle)}°: KMLN is a square.`;
    if (aGone) return "A sits on O, so square OABC has shrunk to a point. " + sides;
    if (pGone) return "P sits on O, so square OPQR has shrunk to a point. " + sides;
    return sides;
  }

  return {
    WIDTH, HEIGHT, VIEW, MARGIN, BOUNDS, FREE, CORNERS,
    quarter, start, figure, measure, fits, nearest, move, result, describe,
  };
})();
