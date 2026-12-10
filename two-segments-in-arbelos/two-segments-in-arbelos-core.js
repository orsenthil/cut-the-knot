"use strict";

/*
 * Two Segments In Arbelos, from Alexander Bogomolny's applet
 * TwoSegmentsInArbelos.
 *
 * A point C sits on the segment AB, and semicircles are drawn on AB, AC and
 * BC, all on the same side of AB. L is the line through C perpendicular to
 * AB. S is the largest circle that fits in the part of the arbelos to the
 * right of L: it is tangent to L, to the semicircle on BC and, from inside,
 * to the semicircle on AB. D is where S touches the semicircle on BC.
 * Extending the diameter of S through D meets L at E. The claim is that DE
 * and AC have the same length.
 *
 * The one idea is the radius of S. Write a = AC/2, b = BC/2 and R = AB/2,
 * so R = a + b. If F is the centre of S, r its radius and M its projection
 * on AB, then CM = r, GM = b - r, GF = b + r and FH = R - r = a + b - r.
 * Pythagoras in the right triangles FGM and FHM gives FM^2 = 4*b*r and
 * FM^2 = 4*a*(b - r), hence
 *
 *     r = a*b / (a + b),   FM = 2*sqrt(b*r).
 *
 * The left-hand twin, tangent to L, to the semicircle on AC and to the big
 * semicircle, has the same radius and centre height 2*sqrt(a*r). Similar
 * triangles then give DE = 2*a = AC (see the page's "Look for the math").
 *
 * Coordinates are screen coordinates on a 400x300 board: the baseline is
 * horizontal at y = BASE_Y, and "above" the baseline means smaller y. (The
 * applet's own suggested canvas is 400x250 with a 60-unit margin; here the
 * board is taller, with A and B at x = 70 and 330, so that E stays inside
 * the picture even when C is dragged to either end.)
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TwoSegmentsInArbelosCore, so the page
 * loads it with a plain <script> and
 * porting/check-two-segments-in-arbelos.mjs loads it in Node. The position
 * is plain data and every function returns a new position.
 */
const TwoSegmentsInArbelosCore = (() => {
  /** The board: 400x300 units, baseline y = 260, A and B 70 units in. */
  const VIEW = { width: 400, height: 300 };
  const BASE_Y = 260;
  const A = { x: 70, y: BASE_Y };
  const B = { x: 330, y: BASE_Y };
  /** PointIsEligible in the applet keeps C this far from A and B. */
  const GAP = 10;
  /*
   * The applet starts C at A.x*u + B.x*(1-u) with u = random()/2 + 0.2, in
   * [0.2, 0.7). Fix u = 0.45, the middle of that range, so the drawing is
   * the same every time it opens.
   */
  const START_U = 0.45;
  const START_X = A.x * START_U + B.x * (1 - START_U);

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /*
   * The point at distance d from p on the ray p -> q. This is the applet's
   * Extend(p, q, d): from a circle's centre towards another centre it gives
   * the point where the two circles touch.
   */
  function extend(p, q, d) {
    const len = distance(p, q);
    if (!(len > 0) || !Number.isFinite(d)) return null;
    const t = d / len;
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
  }

  /** Intersection of the infinite lines a--b and c--d; null if parallel. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /*
   * C is the only point the player drags. The applet's Fix(2) holds its y
   * (it starts on AB), and PointIsEligible refuses a drag that lands within
   * 10 units of A or B, so C is projected onto the baseline and clamped.
   */
  function project(p) {
    if (!finite(p)) return null;
    return {
      x: Math.max(A.x + GAP, Math.min(B.x - GAP, p.x)),
      y: BASE_Y,
    };
  }

  /** The position a new drawing starts from. */
  function start() {
    return {
      C: project({ x: START_X, y: BASE_Y }),
      names: true,
      hint: true,
      explored: false,
    };
  }

  /** Drag C. A drag that changes nothing leaves the position alone. */
  function move(state, p) {
    const C = project(p);
    if (!C) return state;
    if (C.x === state.C.x && C.y === state.C.y) return state;
    return { ...state, C, explored: true };
  }

  /** The two display options of the sketch: point names and helping lines. */
  function setOption(state, name, value) {
    if (name !== "names" && name !== "hint") return state;
    if (state[name] === !!value) return state;
    return { ...state, [name]: !!value };
  }

  /** Reset restores C but keeps the player's display choices. */
  function reset(state) {
    return { ...start(), names: state.names, hint: state.hint };
  }

  /** A finished drawing is "done"; nothing is won or lost. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  function legalMoves() {
    return ["C"];
  }

  /**
   * The whole construction from three points on one horizontal line, with
   * A.x < C.x < B.x, in board units. Every claim in the text can be read
   * off the returned points and lengths. Returns null outside that domain
   * (the endpoints themselves, where a semicircle has radius 0, are out).
   */
  function construct(a, b, c) {
    if (!finite(a) || !finite(b) || !finite(c)) return null;
    if (Math.abs(a.y - b.y) > 1e-9 || Math.abs(b.y - c.y) > 1e-9) return null;
    if (!(a.x < c.x && c.x < b.x)) return null;

    const K = midpoint(a, c); // centre of the semicircle on AC
    const G = midpoint(c, b); // centre of the semicircle on BC
    const H = midpoint(a, b); // centre of the semicircle on AB
    const lenA = distance(K, c); // the text's a = AC/2
    const lenB = distance(G, c); // the text's b = BC/2
    const lenR = distance(H, a); // the text's R = AB/2
    if (!(lenA > 0) || !(lenB > 0) || !(lenR > 0)) return null;

    // The right twin S: tangent to L (so CM = r), externally tangent to the
    // BC circle (GF = b + r) and internally tangent to the big circle
    // (FH = R - r). Pythagoras in FGM and FHM forces r = a*b/(a+b) and the
    // centre height FM = 2*sqrt(b*r) above the baseline.
    const r = lenA * lenB / (lenA + lenB);
    const F = { x: c.x + r, y: a.y - 2 * Math.sqrt(lenB * r) };
    // The left twin is the same construction with a and b swapped.
    const FLeft = { x: c.x - r, y: a.y - 2 * Math.sqrt(lenA * r) };

    const M = { x: F.x, y: a.y }; // projection of F on AB
    const D = extend(G, F, lenB); // S touching the BC semicircle
    const T = extend(H, F, lenR); // S touching the big semicircle
    if (!D || !T) return null;

    // E is where the line G--F (the diameter of S through D) meets L, the
    // upright line through C. Any second point on L will do for the line.
    const E = intersect(F, G, c, { x: c.x, y: c.y - 1 });
    if (!E) return null;

    return {
      A: a, B: b, C: c, K: K, G: G, H: H,
      a: lenA, b: lenB, R: lenR, r: r,
      F: F, FLeft: FLeft, M: M, D: D, E: E, T: T,
      w: distance(D, E), // the text's w = DE
      y: distance(F, M), // FM, the centre height of S
      circles: {
        big: { c: H, r: lenR },
        left: { c: K, r: lenA },
        right: { c: G, r: lenB },
        twin: { c: F, r: r },
        twinLeft: { c: FLeft, r: r },
      },
    };
  }

  /** The construction for the current position. */
  function geometry(state) {
    return construct(A, B, state.C);
  }

  /** What the status line says under the picture. */
  function describe(state) {
    const g = geometry(state);
    if (!g) return "Drag C between A and B.";
    const units = (v) => Math.round(v * 10) / 10;
    return "AC is " + units(2 * g.a) + " units and DE is " + units(g.w) +
      " units: the two lengths match. Drag C and watch them change together.";
  }

  return {
    VIEW, BASE_Y, A, B, GAP, START_U, START_X,
    start, move, setOption, reset, result, legalMoves,
    project, construct, geometry, describe,
    distance, midpoint, intersect, extend,
  };
})();
