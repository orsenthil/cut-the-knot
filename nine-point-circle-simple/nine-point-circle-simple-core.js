"use strict";

/*
 * Nine Point Circle Simple — the geometry behind Bogomolny's applet
 * NinePointCircleSimple (cut-the-knot.org/Curriculum/Geometry/
 * NinePointCircleSimple.shtml).
 *
 * Three corners A, B, C can be dragged. NinePointCircleSimpleCanvas.Compute
 * builds the side midpoints Ma, Mb, Mc, the altitude feet Ha, Hb, Hc, the
 * orthocenter H and the midpoints Sa, Sb, Sc of HA, HB, HC. It also builds
 * Ka, Kb, Kc (H reflected in each side) and D, E, F (the antipodes of A, B, C
 * in the circumcircle), then sets N to the midpoint of the circumcenter O and
 * H. The nine-point circle is the circumcircle of Ma Mb Mc; the page claims
 * its centre is N, its radius is half the circumradius, and HN = NO.
 *
 * This is NOT the sibling applet NinePointCircle. That one proves existence
 * with three rectangles (Hubert Shutrick's proof) and finds N as the
 * circumcenter of the medial triangle with a mean radius. This applet uses
 * Vladimir Nikolin's antipode/parallelogram proof: N is written directly as
 * (O + H)/2, and antipodes and reflections are drawn for the hint.
 *
 * Two bytecode quirks are kept: Compute first writes the centroid into N and
 * then overwrites it with midpoint(O, H); CTKGeometryPlus.Prorate returns its
 * start point unchanged when the two inputs are less than 0.1 apart, so the
 * reflections and antipodes collapse when a side or radius is tiny.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, NinePointCircleSimpleCore, so the page loads
 * it with a plain <script> and porting/check-nine-point-circle-simple.mjs
 * loads it in Node. Positions are plain data; functions return new values and
 * never change what they were given.
 */
const NinePointCircleSimpleCore = (() => {
  // getParameterInfo suggests a 400×250 canvas; the applet sizes its own
  // canvas, so the web page fixes the same viewBox. init() places the corners
  // on a circle of radius min(width, height)/4 (integer division) about the
  // canvas centre, at angles -1.6, -4.0 and -0.2 radians.
  const VIEW = { width: 400, height: 250 };
  const ANGLES = { A: -1.6, B: -4.0, C: -0.2 };
  const NAMES = ["A", "B", "C"];
  // NinePointCircleSimplePanel's four independent checkboxes, in AWT order.
  const OPTIONS = ["altitudes", "bisectors", "hint", "showNames"];
  const SELECTABLE = ["A", "B", "C", null];

  const copy = (p) => ({ x: p.x, y: p.y });
  // GeoSDoub.Dist is sqrt(SqDist), not Math.hypot: keep the same arithmetic.
  const dist = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const crossLines = (a, b, c, d) =>
    (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const barycenter = (p, q, r) => ({
    x: (p.x + q.x + r.x) / 3,
    y: (p.y + q.y + r.y) / 3,
  });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  /**
   * CTKGeometryPlus.Prorate(P, Q, d). If Dist(P,Q) < 0.1 it returns P itself;
   * otherwise it returns P + (d / Dist(P,Q)) * (Q - P).
   */
  function prorate(p, q, d) {
    const length = dist(p, q);
    if (length < 0.1) return copy(p);
    const t = d / length;
    return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) };
  }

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

  /** NinePointCircleSimpleCanvas.GetCircle: mean of three distances to O. */
  function getCircle(a, b, c) {
    const o = findCircumcenter(a, b, c);
    return {
      x: o.x, y: o.y,
      r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3,
    };
  }

  /** The opening picture and the panel checkbox defaults. */
  function start(options) {
    const o = options || {};
    const width = typeof o.width === "number" ? o.width : VIEW.width;
    const height = typeof o.height === "number" ? o.height : VIEW.height;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.floor(Math.min(width, height) / 4);
    const base = {
      width, height,
      A: { x: cx + radius * Math.cos(ANGLES.A), y: cy + radius * Math.sin(ANGLES.A) },
      B: { x: cx + radius * Math.cos(ANGLES.B), y: cy + radius * Math.sin(ANGLES.B) },
      C: { x: cx + radius * Math.cos(ANGLES.C), y: cy + radius * Math.sin(ANGLES.C) },
      // The four AWT checkboxes start unticked. The applet only ticks Names
      // when the HTML page passes ShowNames="1"; the live page does not.
      altitudes: false, bisectors: false, hint: false, showNames: false,
      selected: null, moves: 0, explored: false,
    };
    for (const name of NAMES) {
      const p = (o.points && o.points[name]) || o[name];
      if (finite(p)) base[name] = { x: clamp(p.x, 0, width), y: clamp(p.y, 0, height) };
    }
    for (const key of OPTIONS) {
      if (typeof o[key] === "boolean") base[key] = o[key];
    }
    if (SELECTABLE.includes(o.selected)) base.selected = o.selected;
    return base;
  }

  /**
   * NinePointCircleCanvas.Compute in the bytecode's own order: side midpoints,
   * the centroid that is immediately overwritten, altitude feet, H, the three
   * H-to-vertex midpoints, reflections, circumcircle, antipodes, N = (O+H)/2
   * and finally the nine-point circle.
   */
  function compute(state) {
    const { A, B, C } = state;
    const Ma = midpoint(B, C);
    const Mb = midpoint(C, A);
    const Mc = midpoint(A, B);
    const centroid = barycenter(A, B, C); // written to N, then overwritten

    const Ha = findAltitude(A, B, C);
    const Hb = findAltitude(B, A, C);
    const Hc = findAltitude(C, B, A);
    const h = intersect(A, Ha, B, Hb);
    // The applet's guard leaves H unchanged when the intersection is NaN;
    // starting from a null H would throw, so downstream values stay NaN here.
    const H = finite(h) ? h : h;

    const Sa = midpoint(A, H);
    const Sb = midpoint(B, H);
    const Sc = midpoint(C, H);
    const Ka = prorate(H, Ha, 2 * dist(H, Ha));
    const Kb = prorate(H, Hb, 2 * dist(H, Hb));
    const Kc = prorate(H, Hc, 2 * dist(H, Hc));

    const Circle = getCircle(A, B, C);
    const O = { x: Circle.x, y: Circle.y };
    const D = prorate(A, Circle, 2 * dist(A, Circle));
    const E = prorate(B, Circle, 2 * dist(B, Circle));
    const F = prorate(C, Circle, 2 * dist(C, Circle));
    const N = midpoint(Circle, H);
    const NPCircle = getCircle(Ma, Mb, Mc);

    const R = Circle.r;
    const r = NPCircle.r;
    const guarded = dist(H, Ha) < 0.1 || dist(H, Hb) < 0.1 || dist(H, Hc) < 0.1
      || dist(A, Circle) < 0.1 || dist(B, Circle) < 0.1 || dist(C, Circle) < 0.1;

    // ShowHint's lines, in the order they are painted for each corner.
    const hints = {
      A: {
        rays: [[N, Ha], [N, Sa], [N, Ma]],
        lines: [[Sa, Ma], [N, Ha], [Ka, O], [D, H], [A, D]],
        extended: [A, Ka, H],
        dots: [Ma, D, Sa, Ka, Ha],
      },
      B: {
        rays: [[N, Hb], [N, Sb], [N, Mb]],
        lines: [[Sb, Mb], [N, Hb], [Kb, O], [E, H], [B, E]],
        extended: [B, Kb, H],
        dots: [Mb, E, Sb, Kb, Hb],
      },
      C: {
        rays: [[N, Hc], [N, Sc], [N, Mc]],
        lines: [[Sc, Mc], [N, Hc], [Kc, O], [F, H], [C, F]],
        extended: [C, Kc, H],
        dots: [Mc, F, Sc, Kc, Hc],
      },
    };

    const dots = {
      Ha, Hb, Hc, Ma, Mb, Mc, Sa, Sb, Sc, Ka, Kb, Kc, D, E, F, H, N, O,
    };
    const degenerate = !finite(H) || !finite(N) || !finite(Circle) || !finite(NPCircle)
      || !Number.isFinite(R) || !Number.isFinite(r) || r < 1e-6
      || Math.abs(cross(A, B, C)) < 1;

    return {
      A, B, C, Ha, Hb, Hc, Ma, Mb, Mc, Sa, Sb, Sc, Ka, Kb, Kc,
      D, E, F, H, N, O, centroid, Circle, NPCircle, R, r, hints, dots,
      guarded, degenerate,
      circle: { x: N.x, y: N.y, r },
    };
  }

  /**
   * Residuals for the page's statements, scaled by the circle's radius so
   * they can be compared. All are zero (up to floating point) when true.
   */
  function residuals(g) {
    if (g.degenerate) return null;
    const eps = 1e-9 * Math.max(1, g.r);
    const cosine = (vertex, arm1, arm2) => {
      const a = dist(vertex, arm1), b = dist(vertex, arm2);
      if (a < eps || b < eps) return 0;
      return Math.abs(dot({ x: arm1.x - vertex.x, y: arm1.y - vertex.y },
        { x: arm2.x - vertex.x, y: arm2.y - vertex.y })) / (a * b);
    };
    const nine = [g.Ma, g.Mb, g.Mc, g.Ha, g.Hb, g.Hc, g.Sa, g.Sb, g.Sc];
    const onCircle = Math.max(...nine.map((p) => Math.abs(dist(g.N, p) - g.r))) / g.r;
    const sameCenter = dist(g.N, g.NPCircle) / g.r;
    const halfCircumradius = Math.abs(g.r - g.R / 2) / g.R;
    const midOH = dist(g.N, midpoint(g.O, g.H)) / g.r;
    const equalHalves = Math.abs(dist(g.H, g.N) - dist(g.N, g.O)) / g.r;
    const collinear = Math.abs(cross(g.O, g.H, g.N)) / (g.R * g.R);
    const antipodes = Math.max(
      dist(g.D, { x: 2 * g.O.x - g.A.x, y: 2 * g.O.y - g.A.y }),
      dist(g.E, { x: 2 * g.O.x - g.B.x, y: 2 * g.O.y - g.B.y }),
      dist(g.F, { x: 2 * g.O.x - g.C.x, y: 2 * g.O.y - g.C.y }),
    ) / g.R;
    // When Prorate's 0.1 guard fires, the expected point is H itself, not the
    // ideal reflection; the guard is excluded from the page-claim samples.
    const reflected = (k, foot, guard) => guard ? g.H : {
      x: 2 * foot.x - g.H.x, y: 2 * foot.y - g.H.y,
    };
    const reflections = Math.max(
      dist(g.Ka, reflected(g.Ka, g.Ha, dist(g.H, g.Ha) < 0.1)),
      dist(g.Kb, reflected(g.Kb, g.Hb, dist(g.H, g.Hb) < 0.1)),
      dist(g.Kc, reflected(g.Kc, g.Hc, dist(g.H, g.Hc) < 0.1)),
    ) / g.R;
    const parallelograms = Math.max(
      dist(midpoint(g.H, g.D), g.Ma),
      dist(midpoint(g.H, g.E), g.Mb),
      dist(midpoint(g.H, g.F), g.Mc),
    ) / g.R;
    const midlineCF = Math.max(
      Math.abs(crossLines(g.Sc, g.Mc, g.C, g.F)) / (g.R * g.R),
      Math.abs(dist(g.Sc, g.Mc) - g.R) / g.R,
    );
    const midlineCD = Math.max(
      Math.abs(crossLines(g.Sc, g.Ma, g.C, g.D)) / (g.R * g.R),
      Math.abs(2 * dist(g.Sc, g.Ma) - dist(g.C, g.D)) / Math.max(g.R, dist(g.C, g.D)),
    );
    // Literal proof-text slips, kept so the test can prove they are slips.
    const literalHDMc = dist(midpoint(g.H, g.D), g.Mc) / g.R;
    const literalNF = Math.abs(dist(g.N, g.F) - g.R / 2) / g.R;
    const literalMcScCD = Math.abs(crossLines(g.Sc, g.Mc, g.C, g.D)) / (g.R * g.R);
    return {
      onCircle, sameCenter, halfCircumradius, midOH, equalHalves, collinear,
      antipodes, reflections, parallelograms, midlineCF, midlineCD,
      literalHDMc, literalNF, literalMcScCD,
    };
  }

  /** A dragged corner: the applet only clamps to its canvas. */
  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !finite(p)) return state;
    return {
      ...state,
      [name]: { x: clamp(p.x, 0, state.width), y: clamp(p.y, 0, state.height) },
      selected: name,
      moves: state.moves + 1,
      explored: true,
    };
  }

  /** The four independent checkboxes of NinePointCircleSimplePanel. */
  function withOption(state, key, value) {
    if (!OPTIONS.includes(key)) return state;
    return { ...state, [key]: Boolean(value), moves: state.moves + 1, explored: true };
  }

  /** Which corner the hint explains (the applet's Selected field). */
  function withSelected(state, name) {
    if (!SELECTABLE.includes(name) || name === state.selected) return state;
    return { ...state, selected: name, moves: state.moves + 1, explored: true };
  }

  /** Every press a player can make, for tests and the page's dispatcher. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((key) => ({ type: "option", key, value: !state[key] })),
      ...NAMES.map((name) => ({ type: "selected", name })),
      { type: "reset" },
    ];
  }

  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") return withPoint(state, m.name, m.point);
    if (m.type === "option") return withOption(state, m.key, m.value);
    if (m.type === "selected") return withSelected(state, m.name);
    if (m.type === "reset") {
      return {
        ...start({
          width: state.width, height: state.height,
          altitudes: state.altitudes, bisectors: state.bisectors,
          hint: state.hint, showNames: state.showNames, selected: state.selected,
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
    VIEW, ANGLES, NAMES, OPTIONS, SELECTABLE,
    copy, dist, dot, cross, crossLines, midpoint, barycenter, clamp, finite,
    prorate, intersect, findAltitude, findCircumcenter, getCircle,
    start, compute, residuals,
    withPoint, withOption, withSelected, legalMoves, move, result,
  };
})();
