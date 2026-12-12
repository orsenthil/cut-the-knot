"use strict";

/*
 * Para For Quadri - Alexander Bogomolny's applet ParaForQuadri, on the
 * cut-the-knot page "Siamese Triangles II"
 * (https://www.cut-the-knot.org/Curriculum/Geometry/Siamese2.shtml).
 *
 * Four lines, three of them meeting at A and the fourth crossing them at D,
 * C and B.  Every choice of three lines is a triangle: ABC, ACD and ABD are
 * proper, and the fourth choice (the three lines through A) is just the
 * point A.  For each triangle the applet can draw
 *
 *   - its altitudes and orthocenter H,
 *   - its perpendicular bisectors and circumcenter O,
 *   - its medians and centroid G,
 *   - and the line through each center parallel to the line the triangle
 *     leaves out.
 *
 * The page's claim is the last one: for each of H, O and G, the parallel
 * through that center of ABC (parallel to AD) and the parallel through the
 * same center of ACD (parallel to AB) meet on the base line BD.  The applet
 * also offers the third triangle ABD (parallel through its center to AC),
 * and that line goes through the same meeting point.
 *
 * The one idea: writing A as the origin and B, C, D as vectors on one line,
 * the meeting point of the three centroid-parallels is (B + C + D)/3 - an
 * affine function of C, so as C slides along BD the meeting point slides
 * along BD too.  For H and O the same thing is checked numerically over the
 * whole grid in porting/check-para-for-quadri.mjs.
 *
 * This file is geometry and nothing else: no document, no window, no
 * storage.  It defines one global, ParaForQuadriCore, so the page loads it
 * with a plain <script> and the logic test loads it in Node.  The position
 * is plain data (points are {x, y} in the SVG's viewBox units), and every
 * function takes a position and returns a new one instead of changing it.
 */

const ParaForQuadriCore = (() => {
  /* The applet's canvas is 400x300; the port keeps the same units. */
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 14;

  /* ------------------------------------------------------------ points */

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const perp = (p) => point(-p.y, p.x);

  /**
   * Where the line through p1,p2 meets the line through p3,p4, or null.
   * This is GeoSDoub.Intersect from the applet's shared geometry library,
   * including its absolute test |det| < 1 for (nearly) parallel lines.
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return null;
    const p = point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
    return finite(p) ? p : null;
  }

  const line = (p, q) => ({ p: p, q: q });
  const lineIntersect = (l, m) => intersect(l.p, l.q, m.p, m.q);

  /** The line through p parallel to l (the applet's GeoSDoub.GetParallelTo). */
  const parallelThrough = (p, l) => line(p, add(p, sub(l.q, l.p)));

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a), len2 = dot(d, d);
    if (!len2) return a;
    return add(a, mul(d, dot(sub(p, a), d) / len2));
  }

  /* ----------------------------------------------- triangle centers */

  /** Orthocenter: where two altitudes meet (each vertex, opposite side). */
  function orthocenter(a, b, c) {
    const fa = intersect(a, add(a, perp(sub(c, b))), b, c);
    const fb = intersect(b, add(b, perp(sub(c, a))), c, a);
    const fc = intersect(c, add(c, perp(sub(b, a))), a, b);
    if (!fa || !fb || !fc) return null;
    return intersect(a, fa, b, fb);
  }

  /** Circumcenter: where two perpendicular bisectors meet. */
  function circumcenter(a, b, c) {
    const mab = midpoint(a, b), mbc = midpoint(b, c);
    return intersect(mab, add(mab, perp(sub(b, a))), mbc, add(mbc, perp(sub(c, b))));
  }

  /** Centroid: the average of the three vertices. */
  const centroid = (a, b, c) => point((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);

  /**
   * A triangle's vertices and centers.  Null only when a vertex is missing;
   * a center is null when a side is too short for the applet's arithmetic
   * (GeoSDoub.Intersect gives up when |det| < 1), exactly as in the applet.
   * `feet` are the altitude feet, `mids` the side midpoints.
   */
  function triangle(a, b, c) {
    if (!finite(a) || !finite(b) || !finite(c)) return null;
    return {
      vertices: [a, b, c],
      H: orthocenter(a, b, c),
      O: circumcenter(a, b, c),
      G: centroid(a, b, c),
      feet: [foot(a, b, c), foot(b, c, a), foot(c, a, b)],
      mids: [midpoint(b, c), midpoint(c, a), midpoint(a, b)],
    };
  }

  /* ------------------------------------------------------- the position */

  /*
   * The applet's six draggable points, on its 400x300 canvas:
   *   A       = P1[0], shared by the three lines through it
   *   E       = P1[1], one point of the fourth line
   *   Q0..Q2  = P2[0..2], each pinning one of the three lines through A
   *   Q3      = P2[3], the other point of the fourth line
   * with Q0 = (320,280), Q1 = (240,280), Q2 = (160,280), Q3 = (20,280),
   * E = (380,150) and A = (160,40).
   */
  const POINT_NAMES = ["A", "E", "Q0", "Q1", "Q2", "Q3"];

  const OPTION_NAMES = [
    "orthocenters", "circumcenters", "centroids",
    "altitudes", "perpBisectors", "medians",
    "parallelsH", "parallelsO", "parallelsG",
    "abd", "names",
  ];

  function start(options) {
    const o = options || {};
    const at = { A: point(160, 40), E: point(380, 150), Q0: point(320, 280), Q1: point(240, 280), Q2: point(160, 280), Q3: point(20, 280) };
    const points = {};
    for (const n of POINT_NAMES) points[n] = at[n];
    const opts = {};
    for (const n of OPTION_NAMES) opts[n] = o[n] === undefined ? defaultOption(n) : !!o[n];
    return { points: points, options: opts, explored: false };
  }

  /* The applet starts with every Show box off, "ABC, ACD" selected and the
   * names hidden; the port shows the names from the start. */
  function defaultOption(name) {
    return name === "names";
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  function move(state, name, p) {
    if (!Object.prototype.hasOwnProperty.call(state.points, name) || !finite(p)) return state;
    const points = Object.assign({}, state.points);
    points[name] = clamp(point(p.x, p.y));
    return Object.assign({}, state, { points: points, explored: true });
  }

  function setOption(state, name, on) {
    if (!Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    const options = Object.assign({}, state.options);
    options[name] = !!on;
    return Object.assign({}, state, { options: options, explored: true });
  }

  /* --------------------------------------------------- the whole picture */

  function lines(state) {
    const p = state.points;
    return [
      line(p.A, p.Q0),
      line(p.A, p.Q1),
      line(p.A, p.Q2),
      line(p.E, p.Q3),
    ];
  }

  /**
   * Everything the drawing needs, from the control points.  Returns
   *   lines   the four lines,
   *   B, C, D the crossings of the fourth line with lines 2, 1, 0,
   *   A       the shared point,
   *   triangles  ABC, ACD, ABD, with the center null when a side is
   *              too short for the applet's arithmetic,
   *   fourth  the line each triangle leaves out,
   *   parallels  for H, O, G: the parallel through each triangle's center,
   *   meets   for H, O, G: where those parallels meet (null if they do not),
   *   claims  what the page asserts, as booleans,
   *   measures  the same, as distances.
   */
  function compute(state) {
    const p = (state && state.points) || {};
    for (const n of POINT_NAMES) if (!finite(p[n])) return null;
    const L = lines(state);
    const A = p.A;

    /* Every pair of lines must meet: no two of them parallel (or equal). */
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (!lineIntersect(L[i], L[j])) return null;
      }
    }
    const D = lineIntersect(L[0], L[3]);
    const C = lineIntersect(L[1], L[3]);
    const B = lineIntersect(L[2], L[3]);

    const tri = {
      ABC: triangle(A, B, C),
      ACD: triangle(A, C, D),
      ABD: triangle(A, B, D),
    };
    if (!tri.ABC || !tri.ACD || !tri.ABD) return null;

    /* The fourth line of each triangle: what its center-parallel follows. */
    const fourth = { ABC: L[0], ACD: L[2], ABD: L[1] };

    const parallels = { H: {}, O: {}, G: {} };
    for (const key of ["ABC", "ACD", "ABD"]) {
      for (const center of ["H", "O", "G"]) {
        const c = tri[key][center];
        parallels[center][key] = finite(c) ? parallelThrough(c, fourth[key]) : null;
      }
    }

    /* Meeting points and how far the third parallel is from them. */
    const meets = { H: null, O: null, G: null };
    const measures = {
      onBD: { H: Infinity, O: Infinity, G: Infinity },
      third: { H: Infinity, O: Infinity, G: Infinity },
      euler: { ABC: Infinity, ACD: Infinity, ABD: Infinity },
      equalRadius: { ABC: Infinity, ACD: Infinity, ABD: Infinity },
    };
    for (const center of ["H", "O", "G"]) {
      const l1 = parallels[center].ABC, l2 = parallels[center].ACD, l3 = parallels[center].ABD;
      const m = l1 && l2 ? lineIntersect(l1, l2) : null;
      if (m) {
        meets[center] = m;
        measures.onBD[center] = distanceToLine(m, L[3].p, L[3].q);
        measures.third[center] = l3 ? distanceToLine(m, l3.p, l3.q) : Infinity;
      }
    }
    for (const key of ["ABC", "ACD", "ABD"]) {
      const t = tri[key];
      measures.euler[key] = distanceToLine(t.G, t.H, t.O);
      if (t.O) {
        const r = dist(t.O, t.vertices[0]);
        measures.equalRadius[key] = Math.max(
          Math.abs(dist(t.O, t.vertices[1]) - r), Math.abs(dist(t.O, t.vertices[2]) - r));
      }
    }

    const scale = Math.max(1, ...L.map((l) => dist(l.p, l.q)));
    const tol = 1e-7 * scale;
    const on = (d) => d <= tol;

    const claims = {
      /* The page: B, C, D on one base line, and AC shared by ABC and ACD. */
      baseLine: on(distanceToLine(B, L[3].p, L[3].q)) && on(distanceToLine(C, L[3].p, L[3].q)) && on(distanceToLine(D, L[3].p, L[3].q)),
      sharedSide: on(distanceToLine(A, L[1].p, L[1].q)) && on(distanceToLine(C, L[1].p, L[1].q)),
      /* The page's claim: the parallels meet on BD, for each center. */
      meetOnBD: { H: on(measures.onBD.H), O: on(measures.onBD.O), G: on(measures.onBD.G) },
      /* The applet's third triangle goes through the same meeting point. */
      thirdThroughMeet: { H: on(measures.third.H), O: on(measures.third.O), G: on(measures.third.G) },
      /* Euler: H, O, G of a triangle are collinear. */
      euler: { ABC: on(measures.euler.ABC), ACD: on(measures.euler.ACD), ABD: on(measures.euler.ABD) },
      /* O is the circumcenter: equally far from all three vertices. */
      equalRadius: { ABC: on(measures.equalRadius.ABC), ACD: on(measures.equalRadius.ACD), ABD: on(measures.equalRadius.ABD) },
    };

    return {
      A: A, B: B, C: C, D: D,
      lines: L, triangles: tri, fourth: fourth,
      parallels: parallels, meets: meets,
      claims: claims, measures: measures, tolerance: tol,
    };
  }

  /** Distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return Infinity;
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    return len > 0 ? Math.abs(cross(sub(p, a), d)) / len : dist(p, a);
  }

  /* This is an illustration, not a game: no win and no loss. */
  function result() {
    return null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g) return "Two of the lines are parallel. Move a point so the four lines cross.";
    const c = g.claims;
    const meet = c.meetOnBD;
    if (meet.H && meet.O && meet.G) {
      let text = "The parallels through H, O and G all meet on the line BD.";
      if (state.options && state.options.abd
        && c.thirdThroughMeet.H && c.thirdThroughMeet.O && c.thirdThroughMeet.G) {
        text += " Triangle ABD's parallels pass through the same point.";
      }
      return text;
    }
    return "Move a point: the parallels through H, O and G meet on BD.";
  }

  return {
    VIEW: VIEW, PAD: PAD, POINT_NAMES: POINT_NAMES, OPTION_NAMES: OPTION_NAMES,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, perp: perp,
    intersect: intersect, line: line, lineIntersect: lineIntersect,
    parallelThrough: parallelThrough, foot: foot,
    orthocenter: orthocenter, circumcenter: circumcenter, centroid: centroid,
    triangle: triangle, distanceToLine: distanceToLine,
    start: start, reset: reset, clamp: clamp, move: move, setOption: setOption,
    lines: lines, compute: compute, result: result, describe: describe,
  };
})();
