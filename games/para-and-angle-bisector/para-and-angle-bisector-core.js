"use strict";

/*
 * ParaAndAngleBisector — the geometry behind Alexander Bogomolny's Java
 * applet of the same name (Problem 2 of IMO 2007). ABCD is a parallelogram,
 * E is the circumcentre of triangle CFG, and the puzzle is to place the line
 * A-F-G so that E falls on the circle through B, C and D. The page then
 * proves that this happens exactly when the line bisects angle DAB.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. It follows the applet's bytecode, including its fixed centre, its
 * horizontal sides, the way dragging one corner reflects its opposite
 * corner, the coefficient that keeps G on line BC, and the applet's
 * one-pixel test for "E is on the circle". Positions are plain data.
 */
const ParaAndAngleBisectorCore = (() => {
  // ParaAndAngleBisectorCanvas.init(): the archived page embeds a 500x400
  // applet; getParameterInfo says 400 by 300 will do. Centre = (w/2, h/2),
  // and the four corners are built from s = floor(min(cx, cy)/2) = 100.
  const WIDTH = 500;
  const HEIGHT = 400;
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2;
  const S = Math.floor(Math.min(CX, CY) / 2);
  const COEF0 = -0.4;          // BC.CreateMidPoint(CoefG) in init()
  const PAD = 6;               // room for a handle inside the canvas
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect's pixel-scale test
  const FINISH_TOL = 1;        // PointOnCircle: |dist - radius| < 1
  const HANDLES = ["A", "B", "C", "D", "G"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  // init() first puts the centre at the rectangle's middle, builds the four
  // corners from it, then *replaces* it with midpoint(A, C). UpdatePoints()
  // uses that second value for the whole session.
  const reflect = (p, center) => ({ x: 2 * center.x - p.x, y: 2 * center.y - p.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

  /** DoubLine.CreateMidPoint(t), also used by UpdateG. */
  const along = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });

  const clampPoint = (p) => {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - PAD, Math.max(PAD, p.x)),
      y: Math.min(HEIGHT - PAD, Math.max(PAD, p.y)),
    };
  };

  /** GeoSDoub.Intersect(line a-b, segment c-d), with NaN for near-parallel. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GetCircle(): centre by FindCircumcenter, radius the mean of three arms. */
  function circumcircle(p, q, r) {
    if (!finite(p) || !finite(q) || !finite(r)) return null;
    const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const p2 = p.x * p.x + p.y * p.y;
    const q2 = q.x * q.x + q.y * q.y;
    const r2 = r.x * r.x + r.y * r.y;
    const c = {
      x: (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
      y: (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d,
    };
    if (!finite(c)) return null;
    return { center: c, radius: (dist(c, p) + dist(c, q) + dist(c, r)) / 3 };
  }

  /** Where p lies on line a-b, as a parameter: a is 0 and b is 1. */
  const segmentParam = (p, a, b) => {
    const d = sub(b, a), len2 = dot(d, d);
    if (!len2) return NaN;
    return dot(sub(p, a), d) / len2;
  };

  /** UpdateCoefG(): project the pointer onto line BC, then keep it on board. */
  function coefFromPoint(p, b, c, previous) {
    if (!finite(p)) return previous;
    const t = segmentParam(p, c, b);
    if (!Number.isFinite(t)) return previous;
    const dx = b.x - c.x, dy = b.y - c.y;
    let lo = -Infinity, hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (Math.abs(delta) < 1e-12) return start >= min && start <= max;
      let u = (min - start) / delta, v = (max - start) / delta;
      if (u > v) { const tmp = u; u = v; v = tmp; }
      lo = Math.max(lo, u);
      hi = Math.min(hi, v);
      return true;
    };
    if (!slab(c.x, dx, PAD, WIDTH - PAD) || !slab(c.y, dy, PAD, HEIGHT - PAD)) return previous;
    if (hi < lo) return previous;
    return Math.min(hi, Math.max(lo, t));
  }

  /** The angle at v between the rays to p and q, in degrees, in [0, 180]. */
  function angleDeg(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (!la || !lb) return NaN;
    const cos = Math.max(-1, Math.min(1, dot(a, b) / (la * lb)));
    return (Math.acos(cos) * 180) / Math.PI;
  }

  /** Every derived point of the drawing, in board units. */
  function compute(s) {
    const hit = intersect(s.A, s.G, s.D, s.C);
    // Compute() leaves F alone when the intersection is NaN: keep the last
    // good one, exactly as the applet's field does.
    const F = finite(hit) ? hit : (finite(s.F) ? s.F : null);
    const circleBCD = circumcircle(s.B, s.C, s.D);
    const circleCFG = F ? circumcircle(s.C, F, s.G) : null;
    const E = circleCFG ? circleCFG.center : null;
    const K = midpoint(s.C, s.G);
    const L = F ? midpoint(s.C, F) : null;
    const M = midpoint(s.B, s.D);
    const finished = !!circleBCD && !!E &&
      Math.abs(dist(circleBCD.center, E) - circleBCD.radius) < FINISH_TOL;
    const dag = angleDeg(s.A, s.D, s.G);
    const bag = angleDeg(s.A, s.B, s.G);
    return {
      A: s.A, B: s.B, C: s.C, D: s.D, G: s.G,
      F, E, K, L, M, circleBCD, circleCFG,
      finished,
      dag, bag,
      bisects: Number.isFinite(dag) && Number.isFinite(bag) && Math.abs(dag - bag) < 1e-6,
      angleGap: Number.isFinite(dag) && Number.isFinite(bag) ? Math.abs(dag - bag) : NaN,
      showHint: !!(s.hintWanted && finished),
    };
  }

  /** The opening picture: four corners, then G at t = -0.4 on line BC. */
  function start(options) {
    const o = options || {};
    let A = { x: CX - S, y: CY + S };
    let B = { x: CX + Math.round(1.2 * S), y: CY + S };
    let C = { x: CX + S, y: CY - Math.floor(S / 4) };
    let D = { x: CX - Math.round(1.2 * S), y: CY - Math.floor(S / 4) };
    for (const name of HANDLES.slice(0, 4)) {
      if (finite(o[name])) {
        const q = clampPoint(o[name]);
        if (name === "A") A = q;
        if (name === "B") B = q;
        if (name === "C") C = q;
        if (name === "D") D = q;
      }
    }
    const s = {
      A, B, C, D,
      center: midpoint(A, C),
      coef: Number.isFinite(o.coef) ? o.coef : COEF0,
      showNames: o.showNames === undefined ? true : !!o.showNames,
      hintWanted: !!o.hintWanted,
      moves: 0,
      explored: false,
      F: null,
    };
    if (finite(o.G)) s.coef = coefFromPoint(o.G, B, C, s.coef);
    s.coef = coefFromPoint(along(B, C, s.coef), B, C, s.coef);
    s.G = along(B, C, s.coef);
    const hit = intersect(A, s.G, D, C);
    s.F = finite(hit) ? hit : null;
    return s;
  }

  /** Applet's mouseDragged/mouseReleased: one corner moves, its mate mirrors. */
  function place(s, name, raw) {
    const p = clampPoint(raw);
    if (!p) return null;
    const next = { ...s };
    if (name === "A") {
      next.A = p;
      next.C = reflect(p, s.center);
      next.B = { x: s.B.x, y: p.y };
      next.D = { x: s.D.x, y: next.C.y };
    } else if (name === "B") {
      next.B = p;
      next.D = reflect(p, s.center);
      next.A = { x: s.A.x, y: p.y };
      next.C = { x: s.C.x, y: next.D.y };
    } else if (name === "C") {
      next.C = p;
      next.A = reflect(p, s.center);
      next.D = { x: s.D.x, y: p.y };
      next.B = { x: s.B.x, y: next.A.y };
    } else if (name === "D") {
      next.D = p;
      next.B = reflect(p, s.center);
      next.C = { x: s.C.x, y: p.y };
      next.A = { x: s.A.x, y: next.B.y };
    } else if (name === "G") {
      next.coef = coefFromPoint(p, s.B, s.C, s.coef);
    } else {
      return null;
    }
    // UpdateG: a corner drag keeps the stored coefficient; a G drag has just
    // recomputed it from the projected pointer.
    next.G = along(next.B, next.C, next.coef);
    const hit = intersect(next.A, next.G, next.D, next.C);
    if (finite(hit)) next.F = hit;
    return next;
  }

  /** The moves a player can make in this illustration. */
  function legalMoves(state) {
    const moves = HANDLES.map((name) => ({ type: "point", name, point: state[name] }));
    moves.push({ type: "names" });
    if (compute(state).finished) moves.push({ type: "hint" });
    moves.push({ type: "reset" });
    return moves;
  }

  /** The position after a move, or null when the applet would refuse it. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = place(state, m.name, m.point);
    } else if (m.type === "names") {
      next = { ...state, showNames: !state.showNames };
    } else if (m.type === "hint") {
      // The checkbox is disabled until Compute() finds the solution.
      if (!compute(state).finished) return null;
      next = { ...state, hintWanted: !state.hintWanted };
    } else if (m.type === "reset") {
      next = start({ showNames: state.showNames, hintWanted: state.hintWanted });
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A picture cannot be won or lost: it counts as explored after a change. */
  const result = (state) => (state && state.explored ? "done" : null);

  return {
    WIDTH, HEIGHT, CX, CY, S, COEF0, PAD, PARALLEL_EPS, FINISH_TOL, HANDLES,
    dist, finite, midpoint, reflect, dot, sub, along, clampPoint,
    intersect, circumcircle, segmentParam, coefFromPoint, angleDeg,
    compute, start, legalMoves, move, result,
  };
})();
