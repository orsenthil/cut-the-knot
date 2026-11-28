"use strict";

/*
 * PowerAndAltitudes: the construction behind Bogomolny's "Altitudes and the
 * Power of a Point" droodle, kept free of the DOM.
 *
 * A and B are the ends of a diameter. C and D slide on the circle (the Java
 * applet used MoveablePoint.RestrictToCircle), E = AC ∩ BD, F = AD ∩ BC,
 * H = EF ∩ AB and G is the intersection of EF with the circle selected by
 * PowerAndAltitudesCanvas.Compute(). The whole picture is plain point data so
 * the logic test can reproduce every configuration.
 *
 * The invariant is GH² = EH·FH = AH·BH: the power of H with respect to the
 * circle. It makes E the midpoint of GH exactly when G is the midpoint of FH.
 */

const PowerAndAltitudesCore = (function () {
  const WIDTH = 480;
  const HEIGHT = 400;
  const START_C = -Math.PI / 5;       // the applet's -0.6283185307179586
  const START_D = -11 * Math.PI / 20; // the applet's -1.727875959474386
  const HANDLES = ["C", "D"];
  const OPTIONS = ["names", "statement", "premise", "hint"];
  const POINTS = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const TOL = 1; // the applet's one-pixel eye/midpoint tolerance

  const p = (x, y) => ({ x: x, y: y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const finite = (q) => !!q && Number.isFinite(q.x) && Number.isFinite(q.y);

  /** The applet's DoubCircle: centre is the midpoint of AB, radius half of AB. */
  function circleOf(s) {
    return {
      x: (s.A.x + s.B.x) / 2,
      y: s.A.y,
      r: dist(s.B, s.A) / 2,
    };
  }

  function fromCircle(c, angle) {
    return p(c.x + c.r * Math.cos(angle), c.y + c.r * Math.sin(angle));
  }

  /** CTKMoveableDoub's circle glider: the nearest point of the full circle. */
  function onCircle(q, c) {
    if (!finite(q)) return null;
    const dx = q.x - c.x, dy = q.y - c.y;
    const d = Math.hypot(dx, dy);
    if (!(d > 0)) return p(c.x + c.r, c.y);
    return p(c.x + (dx * c.r) / d, c.y + (dy * c.r) / d);
  }

  /** GeoSDoub.Intersect(a,b,c,d), with the applet's |det| < 1 refusal. */
  function intersect(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return p(NaN, NaN);
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return p(NaN, NaN);
    return p((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /*
   * GeoSDoub.Intersect(DoubCircle, DoubLine) solves the circle in the line's
   * direction (numerically steadier than the applet's slope form, with the
   * same roots). It keeps the applet's refusal when EF is shorter than a pixel
   * in both x and y. Root 0 is the lower one, as in IntersectX.
   */
  function circleLine(c, a, b) {
    if (!finite(a) || !finite(b) || c.r <= 0) return null;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dy) <= 1 && Math.abs(dx) <= 1) return null;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const fx = a.x - c.x, fy = a.y - c.y;
    const half = fx * ux + fy * uy;
    const disc = half * half - (fx * fx + fy * fy - c.r * c.r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const roots = [-half + root, -half - root].map(function (t) {
      return p(a.x + ux * t, a.y + uy * t);
    });
    // IntersectX numbers the larger y first, IntersectY the larger x first.
    if (Math.abs(dy) > 1) { if (roots[1].y > roots[0].y) roots.reverse(); }
    else if (roots[1].x > roots[0].x) roots.reverse();
    return roots;
  }

  /** InsideTest.IsInside(q,a,b): the dot product of q->a and q->b is <= 0. */
  function between(q, a, b) {
    return dot(p(a.x - q.x, a.y - q.y), p(b.x - q.x, b.y - q.y)) <= 0;
  }

  /** The branch in Compute() that picks G from the two circle crossings. */
  function pickG(roots, e, f) {
    if (!roots) return null;
    return roots[0].y < e.y || roots[0].y < f.y ? roots[0] : roots[1];
  }

  /** The applet's opening picture for a canvas of w by h pixels. */
  function starting(w, h) {
    const A = p(Math.floor(w / 4), (h * 5) / 6);
    const B = p(w - A.x, A.y);
    const c = circleOf({ A: A, B: B });
    return {
      width: w, height: h, A: A, B: B,
      C: fromCircle(c, START_C), D: fromCircle(c, START_D),
      names: false, statement: false, premise: false, hint: false,
      explored: false,
    };
  }

  function start() { return starting(WIDTH, HEIGHT); }

  /** Every point and length the drawing needs, from a plain-data position. */
  function compute(s) {
    const c = circleOf(s);
    const empty = {
      ok: false, circle: c, E: null, F: null, G: null, H: null,
      eMid: false, gMidEH: false, gMidFH: false, found: false,
    };
    if (!finite(s.A) || !finite(s.B) || !finite(s.C) || !finite(s.D) || c.r <= 0) return empty;
    // Compute() refuses near-coincident handles: everything below 2 px apart.
    if (dist(s.C, s.D) < 2 || dist(s.A, s.C) < 2 || dist(s.B, s.C) < 2 ||
        dist(s.A, s.D) < 2 || dist(s.B, s.D) < 2) return empty;

    const E = intersect(s.A, s.C, s.B, s.D);
    const F = intersect(s.A, s.D, s.B, s.C);
    const H = intersect(E, F, s.A, s.B);
    if (!finite(E) || !finite(F) || !finite(H)) return empty;
    const G = pickG(circleLine(c, E, F), E, F);
    if (!finite(G)) return { ok: false, circle: c, E: E, F: F, G: null, H: H,
      eMid: false, gMidEH: false, gMidFH: false, found: false };

    const d = {
      GE: dist(G, E), EH: dist(E, H), GH: dist(G, H),
      GF: dist(G, F), FH: dist(F, H), AH: dist(s.A, H), BH: dist(s.B, H),
    };
    // The two eye tests in Compute(); the second (G inside E..H) is a dead
    // branch for this construction, but is kept for bytecode fidelity.
    const eMid = between(E, G, H) && Math.abs(d.GE - d.EH) < TOL;
    const gMidEH = between(G, E, H) && Math.abs(d.GE - d.GH) < TOL;
    // The page's claim: G lies between F and H, so this is the live test.
    const gMidFH = between(G, F, H) && Math.abs(d.GF - d.GH) < TOL;
    return {
      ok: true, circle: c, E: E, F: F, G: G, H: H, lengths: d,
      gh2: d.GH * d.GH, ehfh: d.EH * d.FH, ahbh: d.AH * d.BH,
      ahOverEh: d.AH / d.EH, fhOverBh: d.FH / d.BH,
      eMid: eMid, gMidEH: gMidEH, gMidFH: gMidFH,
      valid: eMid || gMidEH, found: eMid || gMidFH,
    };
  }

  /** One move: a handle slides along the circle, a toggle flips, or reset. */
  function move(s, m) {
    const next = Object.assign({}, s);
    if (!m) return null;
    if (m.type === "reset") {
      const fresh = starting(s.width, s.height);
      // As in the other illustration ports, Reset restores the picture but
      // leaves the player's switches where they were.
      for (const key of OPTIONS) fresh[key] = s[key];
      return fresh;
    }
    if (m.type === "option") {
      if (!OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
      next[m.key] = m.value;
      next.explored = true;
      return next;
    }
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const q = onCircle(m.point, circleOf(s));
      if (!q) return null;
      next[m.name] = q;
      next.explored = true;
      return next;
    }
    return null;
  }

  /** The illustration is "done" once the player has explored it. */
  function result(s) { return s && s.explored ? "done" : null; }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, HANDLES: HANDLES, OPTIONS: OPTIONS,
    POINTS: POINTS, TOL: TOL, START_C: START_C, START_D: START_D,
    start: start, starting: starting, circleOf: circleOf, fromCircle: fromCircle,
    onCircle: onCircle, intersect: intersect, circleLine: circleLine,
    between: between, compute: compute, move: move, result: result,
    dist: dist, finite: finite,
  };
})();
