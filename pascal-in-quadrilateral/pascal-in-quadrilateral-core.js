"use strict";

/*
 * Pascal in a Cyclic Quadrilateral — the geometry of Alexander Bogomolny's
 * Java applet PascalInQuadrilateral (the cut-the-knot page still embeds it).
 *
 * A, B and C are free points; D slides on their circumcircle. Let E be where
 * the perpendicular to BD at B meets the perpendicular to AC at C, and F
 * where the perpendicular to BD at D meets the perpendicular to AC at A.
 * Let X be the meeting point of the lines AB and CD. The page's claim is
 * that E, F, X and the circle's centre O lie on one line, and that O is the
 * midpoint of EF. Turning this into code needs only line intersections:
 * Perp(p,q) from the bytecode is p + (q.y-p.y, -(q.x-p.x)), which is at right
 * angles to q-p, and GeoSDoub.Intersect returns NaN when |determinant| < 1.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data, so the page and the tutor can share it. The
 * applet's quirks are kept: the circle radius is the mean of the three
 * centre-to-vertex distances; D is re-snapped to the new circle along the
 * line CD whenever A, B or C is dragged; and a nearly parallel intersection
 * (determinant below 1) is NaN rather than a point at infinity.
 */
const PascalInQuadrilateralCore = (() => {
  // The live page embeds the applet at 600 by 550; getParameterInfo says
  // 400 by 300 will also do, so both sizes are accepted by start().
  const WIDTH = 600;
  const HEIGHT = 550;
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect: |det| < 1 gives NaN
  const OTHER_EPS = 1;         // Other(): distance < 1 picks the second root
  const EDGE = 1e-6;
  const HANDLES = ["A", "B", "C", "D"];
  const OPTIONS = ["names", "statement", "hint"];

  const point = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clampPoint = (p, w = WIDTH, h = HEIGHT) => {
    if (!finite(p)) return null;
    return {
      x: Math.min(w - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(h - EDGE, Math.max(EDGE, p.y)),
    };
  };

  /** The applet's Perp(p,q): p.x + q.y-p.y, p.y - (q.x-p.x). */
  function perp(p, q) {
    return { x: p.x + q.y - p.y, y: p.y - (q.x - p.x) };
  }

  /** GeoSDoub.Intersect(P,Q,R,S), line by line from the bytecode. */
  function intersect(p, q, r, s) {
    if (![p, q, r, s].every(finite)) return { x: NaN, y: NaN };
    const a1 = p.y - q.y;
    const b1 = q.x - p.x;
    const c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y;
    const b2 = s.x - r.x;
    const c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter, with the applet's averaged radius quirk. */
  function circumcircle(A, B, C) {
    const mAB = mid(A, B);
    const mBC = mid(B, C);
    const dAB = { x: mAB.x + A.y - B.y, y: mAB.y - (A.x - B.x) };
    const dBC = { x: mBC.x + B.y - C.y, y: mBC.y - (B.x - C.x) };
    const o = intersect(mAB, dAB, mBC, dBC);
    return {
      x: o.x,
      y: o.y,
      r: (dist(o, A) + dist(o, B) + dist(o, C)) / 3,
    };
  }

  /** GeoSDoub.Intersect(DoubLine,DoubCircle): solve for x = m*y+b or y = m*x+b. */
  function lineCircle(p, q, c) {
    if (!finite(p) || !finite(q) || !finite(c) || !Number.isFinite(c.r)) return null;
    if (Math.abs(p.y - q.y) > 1) {
      const m = (p.x - q.x) / (p.y - q.y);
      const b = q.x - m * q.y;
      const aa = m * m + 1;
      const bb = m * (b - c.x) - c.y;
      const cc = c.y * c.y + (b - c.x) * (b - c.x) - c.r * c.r;
      const disc = bb * bb - aa * cc;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const t1 = (-bb + root) / aa;
      const t2 = (-bb - root) / aa;
      return [{ x: m * t1 + b, y: t1 }, { x: m * t2 + b, y: t2 }];
    }
    if (Math.abs(p.x - q.x) > 1) {
      const m = (p.y - q.y) / (p.x - q.x);
      const b = q.y - m * q.x;
      const aa = 1 + m * m;
      const bb = m * (b - c.y) - c.x;
      const cc = c.x * c.x + (b - c.y) * (b - c.y) - c.r * c.r;
      const disc = bb * bb - aa * cc;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const t1 = (-bb + root) / aa;
      const t2 = (-bb - root) / aa;
      return [{ x: t1, y: m * t1 + b }, { x: t2, y: m * t2 + b }];
    }
    return null;
  }

  /** CheckForABC(): keep the circle crossing of CD other than C. */
  function snapD(circle, C, D) {
    const pair = lineCircle(C, D, circle);
    if (!pair || pair.length < 2 || !pair.every(finite)) return point(D);
    return dist(pair[0], C) < OTHER_EPS ? point(pair[1]) : point(pair[0]);
  }

  /** CTKMoveableDoub.RestrictToCircle(): radial projection onto the circle. */
  function restrictToCircle(p, circle) {
    const d = dist(p, circle);
    if (!Number.isFinite(d) || d === 0 || !Number.isFinite(circle.r)) return null;
    return {
      x: circle.x + ((p.x - circle.x) * circle.r) / d,
      y: circle.y + ((p.y - circle.y) * circle.r) / d,
    };
  }

  /** The initial A, B, C, D from PascalInQuadrilateralCanvas.init(). */
  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : WIDTH;
    const h = Number.isFinite(o.height) ? o.height : HEIGHT;
    const A = { x: w / 2 - w / 5, y: h / 2 - h / 5 };
    const B = { x: w / 2, y: h / 2 + h / 5 };
    const C = { x: w / 2 + w / 5, y: h / 2 - h / 5 };
    const circle = circumcircle(A, B, C);
    // The applet places D h/6 (integer division) above A, then snaps it.
    const rawD = { x: A.x, y: A.y - Math.floor(h / 6) };
    return {
      width: w,
      height: h,
      A, B, C,
      D: snapD(circle, C, rawD),
      // The second applet on the page passes ShowNames=1; the first applet
      // uses Java's false default. Show names here, as in the explanation.
      names: o.names !== false,
      statement: o.statement === true,
      hint: o.hint === true,
      moves: 0,
      explored: false,
    };
  }

  /** The whole construction at one position, in board units. */
  function compute(s) {
    const circle = circumcircle(s.A, s.B, s.C);
    const noDraw = dist(s.B, s.D) < 1 || dist(s.A, s.C) < 1;
    const lines = {
      AB: { a: s.A, b: s.B },
      CD: { a: s.C, b: s.D },
      A: { a: s.A, b: perp(s.A, s.C) },   // perpendicular to AC through A
      B: { a: s.B, b: perp(s.B, s.D) },   // perpendicular to BD through B
      C: { a: s.C, b: perp(s.C, s.A) },   // perpendicular to AC through C
      D: { a: s.D, b: perp(s.D, s.B) },   // perpendicular to BD through D
    };
    const at = (key, k) => lines[key][k];
    const E = intersect(at("B", "a"), at("B", "b"), at("C", "a"), at("C", "b"));
    const F = intersect(at("A", "a"), at("A", "b"), at("D", "a"), at("D", "b"));
    const G = intersect(at("C", "a"), at("C", "b"), at("D", "a"), at("D", "b"));
    const H = intersect(at("A", "a"), at("A", "b"), at("B", "a"), at("B", "b"));
    const X = intersect(at("AB", "a"), at("AB", "b"), at("CD", "a"), at("CD", "b"));
    return {
      circle,
      noDraw,
      lines,
      E, F, G, H, X,
      Ap: { x: 2 * circle.x - s.A.x, y: 2 * circle.y - s.A.y },
      Dp: { x: 2 * circle.x - s.D.x, y: 2 * circle.y - s.D.y },
      lineEF: { a: E, b: F, nan: !finite(E) || !finite(F) },
      // GeoSDoub.Intersect gives NaN for parallel lines; SVG must hide those.
      nan: { E: !finite(E), F: !finite(F), G: !finite(G), H: !finite(H), X: !finite(X) },
    };
  }

  /** The moves a player can make: four handles, three options and reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "option", name, value: !state[name] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point, state.width, state.height);
      if (!p) return null;
      next = { ...state };
      if (m.name === "D") {
        const restricted = restrictToCircle(p, circumcircle(state.A, state.B, state.C));
        if (!restricted) return null;
        next.D = restricted;
      } else {
        next[m.name] = p;
        const circle = circumcircle(next.A, next.B, next.C);
        // The applet recomputes the circle and re-snaps D along CD. If the
        // new line misses the circle, its exception handler keeps old D.
        next.D = snapD(circle, next.C, state.D);
        if (!finite(next.D)) next.D = point(state.D);
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "reset") {
      // Reset restores the four points; the checkboxes keep their settings.
      next = {
        ...start({ width: state.width, height: state.height }),
        names: state.names, statement: state.statement, hint: state.hint,
      };
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has nothing to win: it counts as done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, PARALLEL_EPS, OTHER_EPS, HANDLES, OPTIONS,
    add, sub, mul, dist, mid, finite, clampPoint, point,
    perp, intersect, circumcircle, lineCircle, snapD, restrictToCircle,
    start, compute, legalMoves, move, result,
  };
})();
