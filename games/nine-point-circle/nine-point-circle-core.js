"use strict";

/*
 * Nine Point Circle — the geometry behind Bogomolny's applet NinePointCircle
 * (cut-the-knot.org/Curriculum/Geometry/NinePointCircle.shtml).
 *
 * Three corners A, B, C of a triangle can be dragged. The applet drops the
 * three altitude feet (Ha, Hb, Hc), finds the orthocenter H, builds the side
 * midpoints (Ma, Mb, Mc) and the midpoints of H to each vertex (Hma, Hmb, Hmc),
 * and draws one circle through all nine. Its centre N is the circumcenter of
 * the medial triangle Ma Mb Mc; its radius is the *mean* of the distances from
 * N to Ma, Mb and Mc (the applet's own way of writing R/2). The page claims
 * that all nine points lie on that circle; its proof uses three rectangles
 * whose diagonals meet at N, then a right angle at each altitude foot.
 *
 * This is different from NinePointBradley: that applet studies the Fermat
 * point F and the nine-point centres of ABF, BCF, CAF (an equilateral triangle
 * T_aT_bT_c and a circle with diameter FG). Here there is no Fermat point at
 * all — just one triangle and the elementary existence proof sent to
 * Bogomolny by Hubert Shutrick.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, NinePointCircleCore, so the page loads it
 * with a plain <script> and porting/check-nine-point-circle.mjs loads it in
 * Node. Positions are plain data; every function returns a new value and
 * never changes what it was given.
 */
const NinePointCircleCore = (() => {
  // The applet's getParameterInfo suggests 400×250; the canvas reports its
  // own size, so our SVG viewBox fixes it at 400×250. Its init() puts A at
  // (width/2 - 40, 20), B at (20, height - 40) and C at (width - 40,
  // height - 40): the computed height/2 is never actually used.
  const VIEW = { width: 400, height: 250 };
  const INSET = 20;
  const BACK = 40;
  const NAMES = ["A", "B", "C"];
  // NinePointCirclePanel's four checkboxes, in the order they are added.
  // Ar, Br, Cr are in one CheckboxGroup: exactly one rectangle is highlighted.
  const OPTIONS = ["Ar", "Br", "Cr", "showNames"];
  const RECTANGLES = ["Ar", "Br", "Cr"];

  const copy = (p) => ({ x: p.x, y: p.y });
  // GeoSDoub.Dist is sqrt(SqDist), not Math.hypot: keep the same arithmetic.
  const dist = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  /**
   * GeoSDoub.Intersect(P1,P2,P3,P4). Lines are ax+by+c=0; a determinant with
   * |det| < 1 (parallel or nearly so) produces (NaN, NaN), as in the applet.
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y;
    const b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y;
    const b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindAltitude(P,A,B): the foot of the perpendicular from P to AB. */
  function findAltitude(p, a, b) {
    const q = { x: p.x + b.y - a.y, y: p.y - b.x + a.x };
    return intersect(p, q, a, b);
  }

  /** GeoSDoub.FindCircumcenter(A,B,C): two perpendicular bisectors meet. */
  function findCircumcenter(a, b, c) {
    const m1 = midpoint(a, b);
    const m2 = midpoint(b, c);
    const p = { x: m1.x + b.y - a.y, y: m1.y - b.x + a.x };
    const q = { x: m2.x + c.y - b.y, y: m2.y - c.x + b.x };
    return intersect(m1, p, m2, q);
  }

  /** The opening picture, and the applet's checkbox defaults. */
  function start(options) {
    const o = options || {};
    const width = typeof o.width === "number" ? o.width : VIEW.width;
    const height = typeof o.height === "number" ? o.height : VIEW.height;
    const cx = width / 2;
    const base = {
      width, height,
      A: { x: cx - BACK, y: INSET },
      B: { x: INSET, y: height - 2 * INSET },
      C: { x: width - 2 * INSET, y: height - 2 * INSET },
      // Ar starts ticked. ShowNames is only true when the applet parameter
      // ShowNames="1"; the live cut-the-knot page does not set it.
      Ar: true, Br: false, Cr: false, showNames: false,
      moves: 0, explored: false,
    };
    for (const name of NAMES) {
      const p = (o.points && o.points[name]) || o[name];
      if (finite(p)) base[name] = { x: clamp(p.x, 0, width), y: clamp(p.y, 0, height) };
    }
    for (const key of OPTIONS) {
      if (typeof o[key] === "boolean") base[key] = o[key];
    }
    return base;
  }

  /**
   * NinePointCircleCanvas.Compute, as one plain-data construction. The order
   * is the bytecode's: three altitude feet, H, the six midpoints, N from the
   * circumcenter of Ma Mb Mc, then the mean of N's three distances.
   */
  function compute(state) {
    const { A, B, C } = state;
    const Ha = findAltitude(A, B, C);
    const Hb = findAltitude(B, C, A);
    const Hc = findAltitude(C, A, B);
    const H = intersect(A, Ha, B, Hb);
    const Ma = midpoint(B, C);
    const Mb = midpoint(C, A);
    const Mc = midpoint(A, B);
    const Hma = midpoint(H, A);
    const Hmb = midpoint(H, B);
    const Hmc = midpoint(H, C);
    const N = findCircumcenter(Ma, Mb, Mc);
    const r = (dist(N, Ma) + dist(N, Mb) + dist(N, Mc)) / 3;

    // Useful for the status line and the logic test, not drawn by the applet.
    const O = findCircumcenter(A, B, C);
    const R = (dist(O, A) + dist(O, B) + dist(O, C)) / 3;
    const nineMid = midpoint(O, H);

    // DrawAltitudes draws twelve pieces: the three sides at each foot, the
    // three vertex-to-H pieces and the three H-to-foot pieces.
    const altitudes = [
      [B, Ha], [C, Ha], [B, Hc], [A, Hc], [A, Hb], [C, Hb],
      [A, H], [B, H], [C, H], [H, Ha], [H, Hb], [H, Hc],
    ];

    // DrawThinAr/Br/Cr: four sides (ink) and both diagonals (accent) of the
    // rectangle for that vertex, in the bytecode's own order.
    const rectangles = {
      Ar: {
        // Page order Mb-Mc-Hmb-Hmc: the diagonals are Mb-Hmb and Mc-Hmc.
        sides: [[Mb, Mc], [Mc, Hmb], [Hmb, Hmc], [Hmc, Mb]],
        diagonals: [[Mb, Hmb], [Mc, Hmc]],
        // The two lines the bytecode paints blue in DrawThinAr.
        accent: [[Mc, Hmc], [Mb, Hmb]],
      },
      Br: {
        sides: [[Mc, Ma], [Ma, Hmc], [Hmc, Hma], [Hma, Mc]],
        diagonals: [[Mc, Hmc], [Ma, Hma]],
        accent: [[Mc, Hmc], [Ma, Hma]],
      },
      Cr: {
        // Page order Ma-Mb-Hma-Hmb: diagonals Ma-Hma and Mb-Hmb.
        sides: [[Ma, Mb], [Mb, Hma], [Hma, Hmb], [Hmb, Ma]],
        diagonals: [[Ma, Hma], [Mb, Hmb]],
        accent: [[Ma, Hma], [Mb, Hmb]],
      },
    };

    // The nine points of the page, plus H and N.
    const dots = {
      Ha, Hb, Hc, Ma, Mb, Mc, Hma, Hmb, Hmc, H, N,
    };

    const degenerate = !finite(H) || !finite(N) || !Number.isFinite(r)
      || r < 1e-6 || Math.abs(cross(A, B, C)) < 1;
    return {
      A, B, C, Ha, Hb, Hc, H, Ma, Mb, Mc, Hma, Hmb, Hmc, N, r,
      O, R, nineMid, altitudes, rectangles, dots, degenerate,
      circle: { x: N.x, y: N.y, r },
    };
  }

  /**
   * Residuals for each statement on the page, scaled to be comparable. All
   * are zero (up to floating point) when the claim holds.
   */
  function residuals(g) {
    if (g.degenerate) return null;
    const eps = 1e-9 * Math.max(1, g.r);
    // A cosine is meaningless when a right-triangle leg collapses to a point
    // (a right triangle has H at a vertex); those cases are simply skipped.
    const cosine = (vertex, arm1, arm2) => {
      const a = dist(vertex, arm1), b = dist(vertex, arm2);
      if (a < eps || b < eps) return 0;
      return Math.abs(dot({ x: arm1.x - vertex.x, y: arm1.y - vertex.y },
        { x: arm2.x - vertex.x, y: arm2.y - vertex.y })) / (a * b);
    };
    const nine = [g.Ma, g.Mb, g.Mc, g.Ha, g.Hb, g.Hc, g.Hma, g.Hmb, g.Hmc];
    const onCircle = Math.max(...nine.map((p) => Math.abs(dist(g.N, p) - g.r))) / g.r;
    const rects = [g.rectangles.Ar, g.rectangles.Br, g.rectangles.Cr];
    const rectRight = Math.max(...rects.map((rect) => {
      const [first, second] = rect.sides;
      return cosine(first[1], first[0], second[1]);
    }));
    const rectCenter = Math.max(...rects.map((rect) => {
      const d1 = rect.diagonals[0], d2 = rect.diagonals[1];
      // A right triangle makes one rectangle collapse to a segment; there is
      // no corner to measure there, as in the applet's drawing.
      if (dist(d1[0], d1[1]) < 1e-6 * Math.max(1, g.r)
        || dist(d2[0], d2[1]) < 1e-6 * Math.max(1, g.r)) return 0;
      return dist(midpoint(d1[0], d1[1]), midpoint(d2[0], d2[1])) / g.r;
    }));
    const commonCenter = Math.max(
      dist(midpoint(g.Ma, g.Hma), g.N),
      dist(midpoint(g.Mb, g.Hmb), g.N),
      dist(midpoint(g.Mc, g.Hmc), g.N),
    ) / g.r;
    // Thales: the angle at Ha in triangle Hma-Ha-Ma is right, and Hma-Ma is a
    // diameter of the nine-point circle. The other two are the same.
    const rightAtFeet = Math.max(...[
      [g.Hma, g.Ha, g.Ma], [g.Hmb, g.Hb, g.Mb], [g.Hmc, g.Hc, g.Mc],
    ].map(([h, f, m]) => cosine(f, h, m)));
    const diameter = Math.max(...[
      [g.Hma, g.Ma], [g.Hmb, g.Mb], [g.Hmc, g.Mc],
    ].map(([h, m]) => dist(midpoint(h, m), g.N) / g.r));
    const halfCircumradius = Math.abs(g.r - g.R / 2) / g.R;
    const midOH = dist(g.N, g.nineMid) / g.r;
    return {
      onCircle, rectRight, rectCenter, commonCenter,
      rightAtFeet, diameter, halfCircumradius, midOH,
    };
  }

  /** A dragged corner: the applet only clamps to its canvas. */
  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !finite(p)) return state;
    return {
      ...state,
      [name]: { x: clamp(p.x, 0, state.width), y: clamp(p.y, 0, state.height) },
      moves: state.moves + 1, explored: true,
    };
  }

  /**
   * NinePointCirclePanel.itemStateChanged, literally: the clicked checkbox's
   * own state is copied, and each of the other two gets its complement. In
   * the AWT CheckboxGroup the clicked box is always true, so one rectangle
   * stays highlighted; a false press (unreachable by a real radio click) is
   * kept here because the bytecode does exactly that.
   */
  function selectRectangle(state, name, value) {
    if (!RECTANGLES.includes(name)) return state;
    const on = Boolean(value);
    const next = { ...state, Ar: false, Br: false, Cr: false, moves: state.moves + 1, explored: true };
    for (const key of RECTANGLES) next[key] = key === name ? on : !on;
    return next;
  }

  /** The Names checkbox is independent of the rectangle group. */
  function withOption(state, key, value) {
    if (RECTANGLES.includes(key)) return selectRectangle(state, key, value);
    if (key !== "showNames") return state;
    return { ...state, showNames: Boolean(value), moves: state.moves + 1, explored: true };
  }

  /** Every press a player can make, for tests and for the page's dispatcher. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...RECTANGLES.map((name) => ({ type: "rectangle", name, value: true })),
      { type: "option", key: "showNames", value: !state.showNames },
      { type: "reset" },
    ];
  }

  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") return withPoint(state, m.name, m.point);
    if (m.type === "rectangle") return selectRectangle(state, m.name, m.value);
    if (m.type === "option") return withOption(state, m.key, m.value);
    if (m.type === "reset") {
      return {
        ...start({
          width: state.width, height: state.height,
          Ar: state.Ar, Br: state.Br, Cr: state.Cr, showNames: state.showNames,
        }),
        moves: state.moves + 1,
        explored: state.explored,
      };
    }
    return null;
  }

  /** An illustration has no win and no loss; a touch marks it as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    VIEW, INSET, BACK, NAMES, OPTIONS, RECTANGLES,
    copy, dist, dot, cross, midpoint, clamp, finite,
    intersect, findAltitude, findCircumcenter,
    start, compute, residuals,
    withPoint, selectRectangle, withOption, legalMoves, move, result,
  };
})();
