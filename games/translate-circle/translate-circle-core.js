"use strict";

/*
 * Translate Circle, from Alexander Bogomolny's applet TranslateCircle
 * (cut-the-knot.org/Curriculum/Geometry/TranslateCircle.shtml).
 *
 * The puzzle: two circles C(O) and C(O') and a line L are given, and so is a
 * length a. Find the segments PP' of length a, parallel to L, with P on C(O)
 * and P' on C(O'). The applet packs L and a into one vector v (parallel to L,
 * of length a). The key idea is the translation by v: if P' = P + v lies on
 * C(O') and P lies on C(O), then P' lies on C(O'') as well, where C(O'') is
 * C(O) moved by v. So every solution P' is an intersection of the two circles
 * C(O') and C(O''), and P = P' - v. The vector can point either way along L,
 * so there are two translations and up to 2 + 2 = 4 solutions.
 *
 * The applet draws one translation at a time (the arrow Vs -> Ve). It meets
 * the circles with GeoSDoub.Intersect: a radical-axis method that is ported
 * as `intersect` below, quirks included.
 *
 * Pure geometry, no DOM or storage. It defines one global, TranslateCircleCore.
 * The position is plain data: the six points (Vs, Ve, C1 with its radius
 * point R1, C3 with R3), the two checkboxes, and the last solution found.
 */
const TranslateCircleCore = (() => {
  const BOARD = Object.freeze({ width: 640, height: 420 });

  const pt = (x, y) => ({ x, y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /**
   * GeoSDoub.Intersect(DoubCircle a, DoubCircle b): the two points where the
   * circles meet, as [first, second], or null if they do not meet. A tangent
   * pair gives the same point twice. If the centers are within 1 unit of each
   * other on both axes it returns a copy of a's center twice (a leftover
   * of the applet: it does not look at the radii).
   * Circles are {x, y, r}.
   */
  function intersect(a, b) {
    if (Math.abs(a.x - b.x) > 1) return radical(a, b, false);
    if (Math.abs(a.y - b.y) > 1) return radical(a, b, true);
    return [pt(a.x, a.y), pt(a.x, a.y)];
  }

  /**
   * IntersectCirclesX (swap = false) and IntersectCirclesY (swap = true).
   * The radical axis is written x = s*y + t and put into the first circle,
   * which gives A*y^2 + 2*B*y + C = 0. The Y version is the same with the
   * roles of x and y exchanged.
   */
  function radical(a, b, swap) {
    const A = swap ? { x: a.y, y: a.x, r: a.r } : a;
    const B = swap ? { x: b.y, y: b.x, r: b.r } : b;
    const s = -(A.y - B.y) / (A.x - B.x);
    const t =
      (A.x * A.x - B.x * B.x + A.y * A.y - B.y * B.y - A.r * A.r + B.r * B.r) / 2 / (A.x - B.x);
    const u = t - A.x;
    const qa = s * s + 1;
    const qb = s * u - A.y;
    const qc = u * u + A.y * A.y - A.r * A.r;
    const disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-qb + root) / qa;
    const y2 = (-qb - root) / qa;
    const p1 = pt(s * y1 + t, y1);
    const p2 = pt(s * y2 + t, y2);
    return swap ? [pt(p1.y, p1.x), pt(p2.y, p2.x)] : [p1, p2];
  }

  /** The vector v of the applet: Ve - Vs (MoveableVector.GetVector). */
  function vector(state) {
    return pt(state.ve.x - state.vs.x, state.ve.y - state.vs.y);
  }

  /** Radius of circle 1 or 3 (MoveableCircle.GetRadius). */
  function radius1(state) {
    return dist(state.c1, state.r1);
  }
  function radius3(state) {
    return dist(state.c3, state.r3);
  }

  /**
   * TranslateCircleCanvas.Compute for the arrow as it is now. It returns
   * { circle2, images, sources } (images are P', Q'; sources P, Q; each an
   * array of two points or null) or null in the cases where the applet
   * returns without touching its results: the vector shorter than 2, or a
   * circle of radius under 2.
   */
  function compute(state) {
    if (dist(state.vs, state.ve) < 2 || radius1(state) < 2 || radius3(state) < 2) return null;
    const v = vector(state);
    const r1 = radius1(state);
    const circle2 = { x: state.c1.x + v.x, y: state.c1.y + v.y, r: r1 };
    const circle3 = { x: state.c3.x, y: state.c3.y, r: radius3(state) };
    const images = intersect(circle2, circle3);
    const sources = images ? images.map((p) => pt(p.x - v.x, p.y - v.y)) : null;
    return { circle2, images, sources };
  }

  /** The state with its `sol` brought up to date (kept when the applet keeps it). */
  function refresh(state) {
    const fresh = compute(state);
    return Object.assign({}, state, { sol: fresh || state.sol || null });
  }

  /** The position a new game starts from (TranslateCircleCanvas.init, canvas 640 x 420). */
  function start() {
    const w = BOARD.width, h = BOARD.height;
    const vs = pt(Math.trunc(w / 2), Math.trunc(h / 8));
    const cy = Math.trunc((h * 1) / 2) + Math.trunc(h / 5);
    const c1 = pt(Math.trunc((w * 3) / 10), cy);
    const c3 = pt(Math.trunc((w * 7) / 10), cy);
    return refresh({
      vs,
      ve: pt(vs.x + 200, vs.y),
      c1,
      r1: pt(c1.x + 100, c1.y),
      c3,
      r3: pt(c3.x + 80, c3.y),
      showHint: false,
      showNames: false,
      sol: null,
    });
  }

  /* ---------------------------------------------------------------- moves */

  const clampPt = (p) => pt(
    Math.max(0, Math.min(BOARD.width, p.x)),
    Math.max(0, Math.min(BOARD.height, p.y))
  );

  /** Shift every named point by (dx, dy), but not past the board. */
  function shifted(state, names, dx, dy) {
    let lo = -Infinity, hi = Infinity, loy = -Infinity, hiy = Infinity;
    for (const n of names) {
      lo = Math.max(lo, -state[n].x);
      hi = Math.min(hi, BOARD.width - state[n].x);
      loy = Math.max(loy, -state[n].y);
      hiy = Math.min(hiy, BOARD.height - state[n].y);
    }
    const ddx = Math.max(lo, Math.min(hi, dx));
    const ddy = Math.max(loy, Math.min(hiy, dy));
    const next = Object.assign({}, state);
    for (const n of names) next[n] = pt(state[n].x + ddx, state[n].y + ddy);
    return refresh(next);
  }

  /** Drag one point alone: "vs", "ve", "c1" or "c3" (a center changes the radius). */
  function withPoint(state, name, p) {
    return refresh(Object.assign({}, state, { [name]: clampPt(p) }));
  }
  /** Drag the whole vector (both ends) by (dx, dy). */
  function moveVector(state, dx, dy) {
    return shifted(state, ["vs", "ve"], dx, dy);
  }
  /** Drag circle 1 or 3 as a whole (center and radius point). */
  function moveCircle(state, which, dx, dy) {
    return shifted(state, which === 1 ? ["c1", "r1"] : ["c3", "r3"], dx, dy);
  }
  function withOptions(state, o) {
    return Object.assign({}, state, {
      showHint: o.showHint === undefined ? state.showHint : !!o.showHint,
      showNames: o.showNames === undefined ? state.showNames : !!o.showNames,
    });
  }

  /* ------------------------------------------------------------- solutions */

  /**
   * Every solution for both directions of the vector, as segments
   * { from: P on C(O), to: P' on C(O'), dir: +1 | -1 }. A tangent pair counts
   * once. `infinite` is true when C(O'') and C(O') coincide for some
   * direction (then every point of C(O) is a solution).
   */
  function solutions(state) {
    const v = vector(state);
    const r1 = radius1(state), r3 = radius3(state);
    const out = [];
    let infinite = false;
    for (const dir of [1, -1]) {
      const m = pt(state.c1.x + dir * v.x, state.c1.y + dir * v.y);
      const d = dist(m, state.c3);
      if (d < 1e-9 && Math.abs(r1 - r3) < 1e-9) { infinite = true; continue; }
      const pts = circleCircle(m, r1, state.c3, r3);
      for (const q of pts) out.push({ from: pt(q.x - dir * v.x, q.y - dir * v.y), to: q, dir });
    }
    return { segments: out, infinite };
  }

  /** Textbook circle-circle meeting (centre line, chord): the second method. */
  function circleCircle(c1, r1, c2, r2) {
    const d = dist(c1, c2);
    if (d < 1e-12) return [];
    if (d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - a * a;
    const ux = (c2.x - c1.x) / d, uy = (c2.y - c1.y) / d;
    const bx = c1.x + a * ux, by = c1.y + a * uy;
    if (h2 < 1e-9 * Math.max(1, r1 * r1)) return [pt(bx, by)];
    const h = Math.sqrt(h2);
    return [pt(bx - uy * h, by + ux * h), pt(bx + uy * h, by - ux * h)];
  }

  /** One sentence for each count, as the page counts them. */
  function summary(state) {
    const s = solutions(state);
    if (s.infinite) return { count: Infinity, text: "infinitely many (the translated circle is C(O'))" };
    const n = s.segments.length;
    return { count: n, text: n === 0 ? "none" : String(n) };
  }

  return {
    BOARD, intersect, compute, start, refresh, vector, radius1, radius3,
    withPoint, moveVector, moveCircle, withOptions, solutions, summary, circleCircle,
  };
})();
