"use strict";

/*
 * Parallel Chords II — the geometry behind Alexander Bogomolny's Java applet
 * (cut-the-knot.org/Curriculum/Geometry/ParallelChords2.shtml; the page still
 * embeds ParallelChords2 twice, once without and once with ShowNames=1).
 *
 * The applet has four draggable dots: the vertices A, B, C of a triangle and a
 * fourth dot D. A circle through B, C and D cuts the lines AB and AC a second
 * time at P and Q. Moving D sweeps a family of circles through the fixed B and
 * C, and every chord PQ comes out parallel. The old chords are kept as a
 * fading history (at most ten) until A, B or C is dragged, which clears them.
 *
 * This file reproduces the applet's construction, including its pixel-scale
 * cut-offs (GeoSDoub.Intersect, the choice between IntersectX and IntersectY,
 * the one-pixel test in Other and the <1px guard before storing a chord) and
 * its averaged circle radius (GetCircle averages the three centre distances
 * instead of measuring to just one point). It is DOM-free: positions are
 * plain data in board units, shared with the page and the tutor.
 */

const ParallelChords2Core = (() => {
  // The live <APPLET> is 450x400; getParameterInfo calls 400x250 "optimal".
  const WIDTH = 450;
  const HEIGHT = 400;
  const EDGE = 1e-6;              // keep strict canvas inequalities strict
  const MIN_X = 2 + EDGE;         // PointIsEligible: x > rect.x + 2
  const MIN_Y = EDGE;             // ... y > rect.y
  const MAX_X = WIDTH - EDGE;     // ... x < rect.width
  const MAX_Y = HEIGHT - 2 - EDGE;// ... y < rect.height - 2
  const HANDLES = ["A", "B", "C", "D"];
  const MAX_LINES = 10;           // MaxNLinesToShow in the applet's constructor
  const PARALLEL_EPS = 1;         // GeoSDoub's one-pixel thresholds
  const NAMES_DEFAULT = true;     // the second applet on the page has ShowNames=1

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const cross = (p, q) => p.x * q.y - p.y * q.x;

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(MAX_X, Math.max(MIN_X, p.x)),
      y: Math.min(MAX_Y, Math.max(MIN_Y, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d): NaN when |det| < 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel cut-off (for tests). */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    if (!Number.isFinite(t)) return null;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.FindCircumcenter: two moved perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const p2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, p1, m2, p2);
  }

  /** ParallelChords2Canvas.GetCircle: centre plus the mean of three radii. */
  function getCircle(d, b, c) {
    const center = circumcenter(d, b, c);
    const r = (dist(center, d) + dist(center, b) + dist(center, c)) / 3;
    return { x: center.x, y: center.y, r };
  }

  /** GeoSDoub.Intersect(DoubLine,DoubCircle), with IntersectX / IntersectY. */
  function circleLine(circle, a, b) {
    const dy = a.y - b.y, dx = a.x - b.x;
    if (Math.abs(dy) > PARALLEL_EPS) {
      // IntersectX: x = m*y + k.
      const m = dx / dy;
      const k = b.x - m * b.y;
      const q = m * (k - circle.x) - circle.y;
      const aa = m * m + 1;
      const bb = circle.y * circle.y + (k - circle.x) * (k - circle.x) - circle.r * circle.r;
      const disc = q * q - aa * bb;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const y0 = (-q + root) / aa, y1 = (-q - root) / aa;
      return [{ x: m * y0 + k, y: y0 }, { x: m * y1 + k, y: y1 }];
    }
    if (Math.abs(dx) > PARALLEL_EPS) {
      // IntersectY: y = m*x + k.
      const m = dy / dx;
      const k = b.y - m * b.x;
      const q = m * (k - circle.y) - circle.x;
      const aa = m * m + 1;
      const bb = circle.x * circle.x + (k - circle.y) * (k - circle.y) - circle.r * circle.r;
      const disc = q * q - aa * bb;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const x0 = (-q + root) / aa, x1 = (-q - root) / aa;
      return [{ x: x0, y: m * x0 + k }, { x: x1, y: m * x1 + k }];
    }
    return null; // the applet returns null for a sub-pixel segment
  }

  /** Other(): discard B (or C) from a circle-line intersection pair. */
  function other(hits, known) {
    if (!hits) return null;
    return dist(hits[0], known) <= PARALLEL_EPS ? hits[1] : hits[0];
  }

  /** The chord the applet would draw now, plus everything that builds it. */
  function geometry(s) {
    const circle = getCircle(s.D, s.B, s.C);
    const hitsAB = circleLine(circle, s.A, s.B);
    const hitsAC = circleLine(circle, s.A, s.C);
    const P = other(hitsAB, s.B);
    const Q = other(hitsAC, s.C);
    const gap = P && Q ? dist(P, Q) : NaN;
    // Compute() returns early when the two new points are under one pixel
    // apart, leaving the previous P, Q and Line in place.
    const stale = Number.isFinite(gap) && gap < PARALLEL_EPS;
    const chord = !P || !Q || stale
      ? { a: null, b: null, nan: true, stale }
      : { a: P, b: Q, nan: !finite(P) || !finite(Q), stale: false };
    return {
      circle, hitsAB, hitsAC, P: P || { x: NaN, y: NaN }, Q: Q || { x: NaN, y: NaN },
      chord, gap,
      sides: [
        { name: "AB", a: s.A, b: s.B },
        { name: "AC", a: s.A, b: s.C },
        { name: "BC", a: s.B, b: s.C },
      ],
    };
  }

  /* ------------------------------------------------------------- positions */

  // init() puts A, B and C on a circle of radius min(w,h)/4 about the centre,
  // at angles -2*pi*i/3 + pi/2 - pi*random(). Its mean (random = 1/2) gives
  // the three spots below; a fixed picture makes tests and screenshots repeat.
  function initialTriangle() {
    const cx = WIDTH / 2, cy = HEIGHT / 2, r = Math.min(WIDTH, HEIGHT) / 4;
    const at = (i) => {
      const angle = (-2 * Math.PI * i) / 3;
      return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
    };
    return { A: at(0), B: at(1), C: at(2) };
  }

  function start(options) {
    const o = options || {};
    const tri = initialTriangle();
    const s = {
      A: tri.A, B: tri.B, C: tri.C,
      D: { x: (tri.B.x + tri.C.x) / 2, y: tri.B.y + HEIGHT / 4 },
      showNames: typeof o.showNames === "boolean" ? o.showNames : NAMES_DEFAULT,
      history: [], last: null,
      explored: false, moves: 0,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    const g = geometry(s);
    s.last = g.chord;
    if (!g.chord.nan) s.history = [g.chord];
    return s;
  }

  /** The moves a player can make: four handles, the checkbox and two buttons. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "names", value: !state.showNames },
      { type: "reset" },
      { type: "clear" },
    ];
  }

  /** The next position, or null for a move the applet would not accept. */
  function move(state, m) {
    if (!state || !m) return null;
    let next;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
      const g = geometry(next);
      next.last = g.chord.nan ? state.last : g.chord;
      // Dragging D adds a chord; dragging a triangle vertex clears the trail
      // before the fresh chord of the new triangle is drawn.
      next.history = m.name === "D" ? [...state.history] : [];
      if (!g.chord.nan) next.history = [...next.history, g.chord].slice(-MAX_LINES);
    } else if (m.type === "names") {
      if (typeof m.value !== "boolean") return null;
      next = { ...state, showNames: m.value };
    } else if (m.type === "reset") {
      next = { ...start(), showNames: state.showNames };
    } else if (m.type === "clear") {
      next = { ...state, history: [] };
    } else {
      return null;
    }
    return { ...next, explored: true, moves: (state.moves || 0) + 1 };
  }

  /** An illustration has no win or loss: one change makes it "done". */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Independent measurements of the page's claims, in board units. */
  function residuals(s) {
    // Exact circle through D, B and C, with no one-pixel cut-offs.
    const O = circumcenterExact(s.D, s.B, s.C);
    const r = O ? dist(O, s.B) : NaN;
    const p = secondExact(s.A, s.B, O, r);
    const q = secondExact(s.A, s.C, O, r);
    const chord = p && q ? sub(q, p) : null;
    // The side of the tangential triangle through A is the tangent to the
    // circumcircle of ABC at A.
    const OABC = circumcenterExact(s.A, s.B, s.C);
    const tangent = OABC ? { x: -(s.A.y - OABC.y), y: s.A.x - OABC.x } : null;
    const parallel = tangent && chord && (Math.hypot(tangent.x, tangent.y) > 0) &&
      (Math.hypot(chord.x, chord.y) > 0)
      ? Math.abs(cross(tangent, chord)) / (Math.hypot(tangent.x, tangent.y) * Math.hypot(chord.x, chord.y))
      : Infinity;
    // The angle between PQ and AB must equal the angle ACB.
    let angle = Infinity;
    if (chord && finite(p)) {
      const u = sub(s.B, s.A);
      const ca = sub(s.A, s.C), cb = sub(s.B, s.C);
      const sine = (a, b) => Math.abs(cross(a, b)) /
        (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) || 1);
      const lu = Math.hypot(u.x, u.y), lca = Math.hypot(ca.x, ca.y), lcb = Math.hypot(cb.x, cb.y);
      if (lu && lca && lcb) {
        angle = Math.abs(Math.asin(Math.min(1, sine(chord, u))) -
          Math.asin(Math.min(1, sine(ca, cb))));
      }
    }
    return { center: O, radius: r, P: p, Q: q, chord, tangent, parallel, angle };
  }

  /** An exact circumcenter, for the independent measurements only. */
  function circumcenterExact(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
  }

  /** The second intersection of the line through A and U with circle O,r. */
  function secondExact(a, u, O, r) {
    if (!O) return null;
    const d = sub(u, a);
    const len2 = d.x * d.x + d.y * d.y;
    if (!len2) return null;
    // Solve |a + t*d - O|² = r²; one root is U, the other is the new point.
    const w = sub(a, O);
    const b = w.x * d.x + w.y * d.y;
    const disc = b * b - len2 * (w.x * w.x + w.y * w.y - r * r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const roots = [(-b + root) / len2, (-b - root) / len2].map((t) => ({
      x: a.x + t * d.x, y: a.y + t * d.y,
    }));
    return dist(roots[0], u) <= dist(roots[1], u) ? roots[1] : roots[0];
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** Cyclic test: B, C, M, N concyclic iff A's powers match. */
  function cyclicResidual(s, M, N) {
    // M = A + tm*(B-A), N = A + tn*(C-A). Directed power of A is
    // tm*|AB|² = tn*|AC|², and the sign of t records "same side of A".
    const dAB = sub(s.B, s.A), dAC = sub(s.C, s.A);
    const nAB = dAB.x * dAB.x + dAB.y * dAB.y;
    const nAC = dAC.x * dAC.x + dAC.y * dAC.y;
    if (!nAB || !nAC) return Infinity;
    const tm = ((M.x - s.A.x) * dAB.x + (M.y - s.A.y) * dAB.y) / nAB;
    const tn = ((N.x - s.A.x) * dAC.x + (N.y - s.A.y) * dAC.y) / nAC;
    const left = tm * nAB, right = tn * nAC;
    return Math.abs(left - right) / Math.max(Math.abs(left), Math.abs(right), 1);
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_X, MIN_Y, MAX_X, MAX_Y,
    HANDLES, MAX_LINES, PARALLEL_EPS, NAMES_DEFAULT,
    start, compute: geometry, geometry, legalMoves, move, result,
    residuals, circumcenter, circumcenterExact, getCircle, circleLine,
    intersect, intersectExact, secondExact, other, distanceToLine,
    cyclicResidual, clampPoint, initialTriangle, finite, dist, cross, sub, add,
  };
})();
