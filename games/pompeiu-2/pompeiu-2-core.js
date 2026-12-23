"use strict";

/*
 * Pompeiu's theorem, second applet — the geometry behind Alexander Bogomolny's
 * Java applet Pompeiu2 (cut-the-knot.org/Curriculum/Geometry/Pompeiu2.shtml;
 * the live page still embeds the applet).
 *
 * The base triangle ABC is the applet's fixed equilateral triangle: centre
 * (width/2, height/2 - 20), radius min(width, height)/4, vertices at angles
 * 0, 120 and 240 degrees. P is the only draggable point; it starts 20 pixels
 * to the right of the centre. Through P the applet draws two parallels to
 * each side, cutting BC, CA and AB in A', B', C' and A'', B'', C''. Both
 * A'B'C' and A''B''C'' have side lengths PA, PB and PC (Pompeiu's triangle);
 * they differ by a 60-degree turn about P and their propeller midpoints are
 * the midpoints of PA, PB and PC.
 *
 * This file is logic only: no document, no window, no storage, one global.
 * Positions are plain data in board units. The intersection and circumcircle
 * routines follow GeoSDoub.Intersect, GetParallelTo and FindCircumcenter from
 * the bytecode, including the applet's |determinant| < 1 parallel cut-off.
 */

const Pompeiu2Core = (() => {
  // The applet's getParameterInfo calls 400 by 250 optimal.
  const WIDTH = 400;
  const HEIGHT = 250;
  const EDGE = 1e-6;                 // PointIsEligible keeps strict bounds
  const THIRD_TURN = (2 * Math.PI) / 3; // the bytecode's 2.0943951023931953d

  const CENTRE = { x: WIDTH / 2, y: HEIGHT / 2 - 20 };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 4;

  const START = {
    A: { x: CENTRE.x + RADIUS, y: CENTRE.y },
    B: { x: CENTRE.x + RADIUS * Math.cos(THIRD_TURN), y: CENTRE.y + RADIUS * Math.sin(THIRD_TURN) },
    C: { x: CENTRE.x + RADIUS * Math.cos(2 * THIRD_TURN), y: CENTRE.y + RADIUS * Math.sin(2 * THIRD_TURN) },
    P: { x: CENTRE.x + 20, y: CENTRE.y },
  };

  // The five checkboxes of Pompeiu2Panel, in the order the panel adds them.
  // The panel prints "properller"; the label is kept as the applet's quirk.
  const OPTIONS = ["names", "first", "second", "propeller", "hint"];
  const OPTION_LABELS = {
    names: "names", first: "A'B'C'", second: "A''B''C''",
    propeller: "properller", hint: "hint",
  };
  const FIRST_NAMES = ["Ap", "Bp", "Cp"];
  const SECOND_NAMES = ["Aq", "Bq", "Cq"];
  const MID_NAMES = ["At", "Bt", "Ct"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** PointIsEligible: x > rect.x + 2, y > rect.y, x < width, y < height - 2. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(2 + EDGE, p.x)),
      y: Math.min(HEIGHT - 2 - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d): the line through a,b meets the line c,d. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same crossing without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.GetParallelTo(p, u, v): p + 100 * (u - v). */
  function parallelTo(p, u, v) {
    return { x: p.x + 100 * (u.x - v.x), y: p.y + 100 * (u.y - v.y) };
  }

  /** Pompeiu2Canvas.ParallelToIntersectionWith: the crossing used by Compute. */
  function parallelIntersection(p, u, v, lineA, lineB) {
    return intersect(p, parallelTo(p, u, v), lineA, lineB);
  }

  /** GeoSDoub.FindCircumcenter, from the perpendicular bisectors of AB and BC. */
  function findCircumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const q1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const q2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, q1, m2, q2);
  }

  /** The applet's GetCircumcircle: centre from above, radius the mean distance. */
  function circumcircle(a, b, c) {
    const centre = findCircumcenter(a, b, c);
    const r = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
    return { centre, r };
  }

  /** The angle at `vertex` between the rays to p and q, in radians [0, PI]. */
  function angleAt(vertex, p, q) {
    const u = sub(p, vertex), v = sub(q, vertex);
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (!nu || !nv) return 0;
    const cos = Math.max(-1, Math.min(1, dot(u, v) / (nu * nv)));
    return Math.acos(cos);
  }

  /** Rotate p about centre by `turn` radians (a positive turn is y-down here). */
  function rotate(p, centre, turn) {
    const q = sub(p, centre), c = Math.cos(turn), s = Math.sin(turn);
    return { x: centre.x + c * q.x - s * q.y, y: centre.y + s * q.x + c * q.y };
  }

  /** Is p inside (or on) the triangle abc? Cross-product signs must agree. */
  function insideTriangle(p, a, b, c) {
    const signs = [
      cross(sub(b, a), sub(p, a)),
      cross(sub(c, b), sub(p, b)),
      cross(sub(a, c), sub(p, c)),
    ];
    const scale = Math.max(1, ...[a, b, c].map((v) => Math.max(Math.abs(v.x), Math.abs(v.y))));
    const eps = 1e-9 * scale * scale;
    return signs.every((s) => s >= -eps) || signs.every((s) => s <= eps);
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {
      A: { ...START.A }, B: { ...START.B }, C: { ...START.C }, P: { ...START.P },
      show: { names: false, first: false, second: false, propeller: false, hint: false },
      explored: false, moves: 0,
    };
    for (const name of ["A", "B", "C", "P"]) {
      if (finite(o[name])) s[name] = name === "P" ? clampPoint(o[name]) : { ...o[name] };
    }
    if (o.show) {
      for (const key of OPTIONS) {
        if (typeof o.show[key] === "boolean") s.show[key] = o.show[key];
      }
    }
    return s;
  }

  /** The moves a player can make: one handle, five toggles and a new picture. */
  function legalMoves(state) {
    return [
      { type: "point", name: "P", point: state.P },
      ...OPTIONS.map((name) => ({ type: "toggle", name, value: !state.show[name] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (m.name !== "P" || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, P: p };
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, show: { ...state.show, [m.name]: m.value } };
    } else if (m.type === "reset") {
      // Reset restores the picture but keeps the checkboxes the player chose.
      next = { ...start({ show: state.show }), moves: state.moves };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* ------------------------------------------------------------ construction */

  /**
   * The whole construction at one position, in board units. `first` and
   * `second` are the applet's A'B'C' and A''B''C''; `mids` are the propeller
   * midpoints At, Bt, Ct. `lengths` holds the three distances from P which
   * appear as the sides of both Pompeiu triangles.
   */
  function compute(s) {
    const { A, B, C, P } = s;
    const Ap = parallelIntersection(P, A, B, B, C);
    const Bp = parallelIntersection(P, B, C, C, A);
    const Cp = parallelIntersection(P, C, A, A, B);
    const Aq = parallelIntersection(P, A, C, B, C);
    const Bq = parallelIntersection(P, B, A, C, A);
    const Cq = parallelIntersection(P, C, B, A, B);
    const At = midpoint(Bq, Cp);
    const Bt = midpoint(Cq, Ap);
    const Ct = midpoint(Aq, Bp);
    const first = { Ap, Bp, Cp };
    const second = { Aq, Bq, Cq };
    const mids = { At, Bt, Ct };
    const lengths = { PA: dist(P, A), PB: dist(P, B), PC: dist(P, C), side: dist(B, C) };
    const circle = circumcircle(A, B, C);
    const scale = Math.max(1, lengths.PA, lengths.PB, lengths.PC, lengths.side);
    const sides = [lengths.PA, lengths.PB, lengths.PC].sort((x, y) => x - y);
    const slack = sides[1] + sides[2] - sides[0]; // >= 0 exactly when a triangle exists
    const longestGap = lengths.PA + lengths.PB + lengths.PC - 2 * Math.max(lengths.PA, lengths.PB, lengths.PC);
    return {
      A, B, C, P, first, second, mids, lengths, circle,
      firstSides: { ApBp: dist(Ap, Bp), BpCp: dist(Bp, Cp), CpAp: dist(Cp, Ap) },
      secondSides: { AqBq: dist(Aq, Bq), BqCq: dist(Bq, Cq), CqAq: dist(Cq, Aq) },
      slack, longestGap, scale,
      onCircle: Math.abs(dist(P, circle.centre) - circle.r) < 1e-6 * scale,
      degenerate: Math.abs(longestGap) < 1e-6 * scale,
      angleAtA: angleAt(Ap, Bp, Cp),
      angleBPC: angleAt(P, B, C),
    };
  }

  /**
   * Independent (non-applet) measurements of the page's claims: the triangle
   * inequalities, the equality on the circumcircle, and the angle identity at
   * A' of Pompeiu's triangle against the angle BPC.
   */
  function residuals(s) {
    const d = [dist(s.P, s.A), dist(s.P, s.B), dist(s.P, s.C)].sort((x, y) => x - y);
    const g = compute(s);
    return {
      shortestTwo: d[0] + d[1],
      longest: d[2],
      inequality: d[2] - d[0] - d[1],        // <= 0 always; = 0 on the circumcircle
      angleGap: g.angleAtA - (g.angleBPC - Math.PI / 3),
      angleBPC: g.angleBPC,
      inside: insideTriangle(s.P, s.A, s.B, s.C),
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, CENTRE, RADIUS, START, OPTIONS, OPTION_LABELS,
    FIRST_NAMES, SECOND_NAMES, MID_NAMES,
    start, move, legalMoves, result, compute, residuals,
    clampPoint, intersect, intersectExact, parallelTo, parallelIntersection,
    findCircumcenter, circumcircle, midpoint, rotate, angleAt, insideTriangle,
    add, sub, mul, dot, cross, dist, finite,
  };
})();
