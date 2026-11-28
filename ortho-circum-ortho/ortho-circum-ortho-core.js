"use strict";

/*
 * Ortho Circum Ortho — Nagel's theorem, from Alexander Bogomolny's applet
 * OrthoCircumOrtho (cut-the-knot.org/Curriculum/Geometry/OrthoCircumOrtho.shtml).
 *
 * Three corners A, B, C can be dragged. D, E and F are the feet of the three
 * altitudes (D on BC from A, E on AC from B, F on AB from C). They form the
 * orthic triangle. The page's claim is that DE is perpendicular to CO, where
 * O is the circumcenter; since DE is one side of the orthic triangle, the same
 * holds for EF and AO and for FD and BO. The applet draws the radial line
 * through C and O, forms K = DE ∩ CO, and its "statement" checkbox marks the
 * right angle at K. Its "hint" checkbox adds the circle, the third altitude,
 * the equal angles at C that show O and H are isogonal conjugates, and right
 * angle marks at D and E.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, OrthoCircumOrthoCore. Positions are plain data, so the page and
 * the tutor can share them. The construction follows the applet's own
 * GeoSDoub.FindAltitude / FindCircumcenter / Intersect and GetCircumcircle
 * calls, including the applet's "if the determinant is under 1, there is no
 * intersection" test; porting/check-ortho-circum-ortho.mjs transcribes those
 * calls a second time and compares them over thousands of triangles.
 */

const OrthoCircumOrthoCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const NAMES = ["A", "B", "C"];
  const OPTION_KEYS = ["showNames", "showHint", "showStatement"];

  /* ---------------------------------------------------- small vector helpers */

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const unit = (p) => {
    const d = Math.hypot(p.x, p.y);
    return d ? { x: p.x / d, y: p.y / d } : { x: 0, y: 0 };
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const clampPoint = (p) => ({
    x: Math.max(6, Math.min(WIDTH - 6, round(p.x))),
    y: Math.max(6, Math.min(HEIGHT - 6, round(p.y))),
  });

  /**
   * GeoSDoub.Intersect(a,b,c,d), line through a,b with line through c,d.
   * The applet refuses a determinant smaller than 1; it then returns NaN and
   * its Compute() catches the exception and sets NoDraw. Keep that threshold.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindAltitude(a,b,c): the foot of the altitude from a onto BC. */
  function altitude(a, b, c) {
    const q = { x: a.x + (c.y - b.y), y: a.y - (c.x - b.x) };
    return intersect(a, q, b, c);
  }

  /** GeoSDoub.FindCircumcenter(a,b,c): two perpendicular bisectors, then intersect. */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const p = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const q = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, p, m2, q);
  }

  /** The applet's GetCircumcircle: circumcenter plus the mean of its three radii. */
  function circumcircle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!finite(center)) return null;
    return { center, radius: (dist(center, a) + dist(center, b) + dist(center, c)) / 3 };
  }

  /** Angle at v between the rays to p and q, in radians in [0, PI]. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    if (!dist(v, p) || !dist(v, q)) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y)))));
  }

  /** Twice the signed area; zero means the three corners lie in a line. */
  function twiceArea(a, b, c) {
    return cross(sub(b, a), sub(c, a));
  }

  /** Reflection of direction d in the internal angle bisector at v. */
  function isogonalDirection(v, p, q, d) {
    const b = add(unit(sub(p, v)), unit(sub(q, v)));
    if (Math.hypot(b.x, b.y) < 1e-12) return { x: NaN, y: NaN };
    const bis = unit(b);
    return sub(mul(bis, 2 * dot(d, bis)), d);
  }

  /* ------------------------------------------------------------- positions */

  /** The opening triangle, laid out exactly as OrthoCircumOrthoCanvas.init. */
  function start(options) {
    const o = options || {};
    const fifth = HEIGHT / 5;
    const state = {
      A: { x: WIDTH / 5, y: WIDTH / 5 },
      B: { x: WIDTH / 2, y: HEIGHT - fifth },
      C: { x: WIDTH - WIDTH / 5, y: 1.5 * fifth },
      // The page's second applet passes ShowNames=1 and the applet gives that
      // one value to BOTH the names and the hint checkbox (a quirk we keep).
      showNames: true,
      showHint: true,
      showStatement: false,
      moves: 0,
      explored: false,
    };
    for (const name of NAMES) if (o[name] && finite(o[name])) state[name] = clampPoint(o[name]);
    for (const key of OPTION_KEYS) if (typeof o[key] === "boolean") state[key] = o[key];
    return state;
  }

  /** Every object the applet's Compute() builds, or { degenerate: true }. */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C;
    if (![A, B, C].every(finite) || Math.abs(twiceArea(A, B, C)) < 1e-9) {
      return { degenerate: true };
    }
    const D = altitude(A, B, C);
    const E = altitude(B, A, C);
    const F = altitude(C, A, B);
    const H = intersect(A, D, B, E);
    const circle = circumcircle(A, B, C);
    if (!circle) return { degenerate: true };
    const O = circle.center;
    // DoubCircle is a DoubPoint, so the applet's Intersect(D,E,Circumcircle,C)
    // is the intersection of line DE with the radial line through O and C.
    const K = intersect(D, E, O, C);
    // In a right triangle two feet coincide with a corner, so an orthic side
    // has zero length; that is still a picture the applet draws. Only a
    // non-finite construction or a collapsed radius means NoDraw.
    if (![D, E, F, H, K].every(finite) || circle.radius < 1e-9 || dist(O, C) < 1e-9) {
      return { degenerate: true };
    }
    return { degenerate: false, A, B, C, D, E, F, H, O, r: circle.radius, circle, K };
  }

  /** Normalised |cos| between two directions: zero means perpendicular. */
  function perpResidual(p, q, r, s) {
    const l = dist(p, q) * dist(r, s) || 1;
    return Math.abs(dot(sub(q, p), sub(s, r))) / l;
  }

  /** Normalised area: zero means K lies on the line pq. */
  function onLine(K, p, q) {
    return Math.abs(cross(sub(K, p), sub(q, p))) / (dist(p, q) || 1);
  }

  /** Parallelism residual: zero means direction d is parallel to pq. */
  function parallelResidual(d, p, q) {
    return Math.abs(cross(d, sub(q, p))) / (dist(p, q) || 1);
  }

  /** Every claim on the page, as residuals for the logic test and the status. */
  function residuals(g) {
    if (g.degenerate) return null;
    const { A, B, C, D, E, F, O, H, K } = g;
    // At C the applet's hint marks angle ACO against angle BCF.
    const equalAngles = Math.max(
      Math.abs(angleAt(C, A, O) - angleAt(C, B, F)),
      Math.abs(angleAt(A, B, O) - angleAt(A, C, D)),
      Math.abs(angleAt(B, C, O) - angleAt(B, A, E)),
    );
    return {
      // The page's sentence: DE perpendicular to CO.
      nagel: perpResidual(D, E, O, C),
      // Its equivalent version: every orthic side against its radius vector.
      orthic: Math.max(
        perpResidual(E, F, O, A), perpResidual(F, D, O, B), perpResidual(D, E, O, C),
      ),
      // In a right triangle at A or B, K falls exactly on D or E and the
      // applet's little right-angle corner has no ray to measure.
      rightAtK: dist(K, D) < 1e-6 || dist(K, E) < 1e-6
        ? 0 : perpResidual(D, K, C, K),
      KOnDE: onLine(K, D, E),
      KOnCO: onLine(K, C, O),
      circle: Math.max(Math.abs(dist(O, A) - g.r), Math.abs(dist(O, B) - g.r),
        Math.abs(dist(O, C) - g.r)),
      altitudes: Math.max(onLine(H, A, D), onLine(H, B, E), onLine(H, C, F)),
      feet: Math.max(
        Math.abs(dot(sub(D, A), sub(C, B))),
        Math.abs(dot(sub(E, B), sub(A, C))),
        Math.abs(dot(sub(F, C), sub(B, A))),
      ),
      // O and H are isogonal conjugates: altitudes reflect into radius vectors.
      isogonal: Math.max(
        parallelResidual(isogonalDirection(A, B, C, unit(sub(D, A))), O, A),
        parallelResidual(isogonalDirection(B, A, C, unit(sub(E, B))), O, B),
        parallelResidual(isogonalDirection(C, A, B, unit(sub(F, C))), O, C),
      ),
      // Orthic sides are antiparallels of the opposite sides of ABC.
      antiparallel: Math.max(
        parallelResidual(isogonalDirection(A, B, C, unit(sub(F, E))), B, C),
        parallelResidual(isogonalDirection(B, A, C, unit(sub(D, F))), C, A),
        parallelResidual(isogonalDirection(C, A, B, unit(sub(E, D))), A, B),
      ),
      equalAngles,
    };
  }

  /* ----------------------------------------------------------- moves / demo */

  /** The moves a player can make: drag a corner, tick a box, or reset. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (NAMES.some((n) => n !== m.name && dist(p, state[n]) < 12)) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = { ...start(), ...Object.fromEntries(OPTION_KEYS.map((k) => [k, state[k]])) };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as played once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, NAMES, OPTION_KEYS,
    add, sub, mul, dot, cross, dist, midpoint, unit, finite, round, clampPoint,
    intersect, altitude, circumcenter, circumcircle, angleAt, twiceArea,
    isogonalDirection, start, compute, residuals, perpResidual, onLine,
    parallelResidual, legalMoves, move, result,
  };
})();
