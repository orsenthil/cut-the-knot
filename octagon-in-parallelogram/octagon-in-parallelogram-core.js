"use strict";

/*
 * Octagon in Parallelogram — Alexander Bogomolny's applet OctagonInParallelogram.
 *
 * ABCD is a parallelogram, M,N,P,Q the midpoints of its sides.  Each midpoint
 * is joined to the two opposite vertices; the eight segments cut an octagon
 * X1...X8 out of the middle.  The page claims its area is always 1/6 of the
 * parallelogram's area.  The key idea is that the four odd X are centroids of
 * triangles (e.g. X1 = (A+B+D)/3, two thirds of the way from D to M) and the
 * four even X are midpoints of A-N, B-P, C-Q, D-M.  Those give the triangles
 * of areas 1/12 and 1/8 used in Solution 1, and the inner parallelogram of
 * area 1/9 used in Solution 2.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, OctagonInParallelogramCore, so the page
 * loads it with a plain <script> and porting/check-octagon-in-parallelogram.mjs
 * loads it in Node.  Positions are plain data in the SVG viewBox units.
 *
 * Faithfulness note: the applet's Java array X[0]..X[7] is numbered one lower
 * than the page's X1..X8.  The core keeps the applet's zero-based array and
 * the page script labels its dots X1..X8.  The applet's radio buttons are
 * literally labelled "0", "1", "2": 0 draws the lines, 1 shades the eight
 * triangles of Solution 1, 2 shades the inner parallelogram and four
 * triangles of Solution 2 (and draws O).  There is no win or loss.
 */
const OctagonInParallelogramCore = (() => {
  const VIEW = { x: 0, y: 0, width: 500, height: 400 };
  const PAD = 12;
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  /* Canvas.init(): s = floor(min(center.x, center.y) / 2). */
  const R = Math.floor(Math.min(CENTER.x, CENTER.y) / 2);

  const point = (x, y) => ({ x, y });
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const centroid = (p, q, r) => point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /* The applet's GeoSDoub line intersections, used by Bui's quadrilateral
   * generalization in the note on the page. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return point(a.x + rx * t, a.y + ry * t);
  }

  /** Signed area of a polygon (positive for counter-clockwise in SVG units). */
  function signedArea(pts) {
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return sum / 2;
  }

  function area(pts) {
    return Math.abs(signedArea(pts));
  }

  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /*
   * Canvas.init() with the page's 500x450 applet (a 500x400 drawing canvas
   * above its control strip): center = (250,200), s = 100, and
   *   A = (cx-s, cy+s), B = (cx+round(1.5*s), cy+s),
   *   C = (cx+s, cy-s), D = (cx-round(1.5*s), cy-s).
   * The two checkboxes start unchecked; the "0" radio starts selected.
   */
  function start(options) {
    const o = options || {};
    const s = R;
    const halfX = Math.round(1.5 * s);
    return {
      A: point(CENTER.x - s, CENTER.y + s),
      B: point(CENTER.x + halfX, CENTER.y + s),
      C: point(CENTER.x + s, CENTER.y - s),
      D: point(CENTER.x - halfX, CENTER.y - s),
      options: {
        mode: o.mode === 1 || o.mode === 2 ? o.mode : 0,
        showNames: o.showNames === true,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state && state.options);
    s.explored = !!(state && state.explored);
    return s;
  }

  /*
   * mouseDragged()/mouseReleased() in the applet: UpdatePoints(moved, opposite)
   * reflects the opposite corner in Center, then the other two corners copy a
   * y coordinate in the order the bytecode gives:
   *   A moved: C = mirror, B.y = A.y, D.y = C.y
   *   B moved: D = mirror, A.y = B.y, C.y = D.y
   *   C moved: A = mirror, D.y = C.y, B.y = A.y
   *   D moved: B = mirror, C.y = D.y, A.y = B.y
   * That is why the pairs differ between a bottom-corner and a top-corner
   * drag: AB and CD stay horizontal whichever corner is moved.
   */
  function move(state, name, p) {
    if (!state || !Object.prototype.hasOwnProperty.call(state, name)) return state;
    if (!finite(p)) return state;
    const q = clamp(point(p.x, p.y));
    const mirror = point(2 * CENTER.x - q.x, 2 * CENTER.y - q.y);
    const next = Object.assign({}, state, { explored: true });
    if (name === "A") {
      next.A = q; next.C = mirror;
      next.B = point(next.B.x, q.y);
      next.D = point(next.D.x, mirror.y);
    } else if (name === "B") {
      next.B = q; next.D = mirror;
      next.A = point(next.A.x, q.y);
      next.C = point(next.C.x, mirror.y);
    } else if (name === "C") {
      next.C = q; next.A = mirror;
      next.D = point(next.D.x, q.y);
      next.B = point(next.B.x, mirror.y);
    } else {
      next.D = q; next.B = mirror;
      next.C = point(next.C.x, q.y);
      next.A = point(next.A.x, mirror.y);
    }
    return next;
  }

  function setOption(state, name, value) {
    if (!state || !state.options) return state;
    if (name === "mode") {
      if (value !== 0 && value !== 1 && value !== 2) return state;
    } else if (name === "showNames") {
      if (typeof value !== "boolean") return state;
    } else {
      return state;
    }
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: value }),
      explored: true,
    });
  }

  /* Canvas.Compute(), transcribed literally: Midpoint() writes into its first
   * argument and Centroid() into its first argument; here both return a new
   * point so a position is never mutated. */
  function compute(a, b, c, d) {
    const corners = [a, b, c, d];
    if (!corners.every(finite)) return null;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (dist(corners[i], corners[j]) < 1e-9) return null;
      }
    }

    const M = midpoint(a, b);
    const N = midpoint(b, c);
    const P = midpoint(c, d);
    const Q = midpoint(d, a);
    const O = midpoint(a, c);

    /* X is the applet's zero-based array; the page calls these X1..X8. */
    const X = [
      centroid(a, b, d), // page X1: centroid of ABD (median from D to M)
      midpoint(a, N),    // page X2: midpoint of AN and of BQ
      centroid(b, c, a), // page X3
      midpoint(b, P),    // page X4
      centroid(c, d, b), // page X5
      midpoint(c, Q),    // page X6
      centroid(d, a, c), // page X7
      midpoint(d, M),    // page X8
    ];

    /* The constructor's Tri12 and Tri8 arrays, in the applet's own order. */
    const tri12 = [
      [X[0], M, b], [X[2], N, c], [X[4], P, d], [X[6], Q, a],
    ];
    const tri8 = [
      [X[1], b, N], [X[3], c, P], [X[5], d, Q], [X[7], a, M],
    ];
    /* FillFourByFour()/Draw() for radio button "2". */
    const inner = {
      quad: [X[0], X[2], X[4], X[6]],
      triangles: [
        [X[0], X[1], X[2]], [X[2], X[3], X[4]],
        [X[4], X[5], X[6]], [X[6], X[7], X[0]],
      ],
      diagonals: [[X[0], X[4]], [X[2], X[6]]],
    };
    /* Draw(): the four sides and the eight midpoint-to-opposite-vertex lines. */
    const lines = [
      [a, b], [b, c], [c, d], [d, a],
      [a, N], [a, P], [b, P], [b, Q],
      [c, Q], [c, M], [d, M], [d, N],
    ];

    const paraArea = area([a, b, c, d]);
    const octArea = area(X);
    const tri8Areas = tri8.map(area);
    const tri12Areas = tri12.map(area);
    const innerArea = area(inner.quad);
    const ratio = paraArea > 1e-12 ? octArea / paraArea : null;
    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(d, a));
    const tol = 1e-9 * Math.max(paraArea, scale * scale);
    const near = (x, y) => Math.abs(x - y) <= tol;

    /* X1 divides D-M in the ratio 2:1; X3 divides A-N, X5 divides B-P,
     * X7 divides C-Q the same way. */
    const medianRatios = [
      dist(d, X[0]) / dist(X[0], M),
      dist(a, X[2]) / dist(X[2], N),
      dist(b, X[4]) / dist(X[4], P),
      dist(c, X[6]) / dist(X[6], Q),
    ];
    /* Each even X is the centre of one of the four small parallelograms
     * ABNQ, BCPM, CDQN, DAMP, so it cuts both of that parallelogram's
     * diagonals in half. */
    const evenMidpoints = [
      dist(X[1], midpoint(a, N)), dist(X[1], midpoint(b, Q)),
      dist(X[3], midpoint(b, P)), dist(X[3], midpoint(c, M)),
      dist(X[5], midpoint(c, Q)), dist(X[5], midpoint(d, N)),
      dist(X[7], midpoint(d, M)), dist(X[7], midpoint(a, P)),
    ].reduce((m, x) => Math.max(m, x), 0);

    const claims = {
      octagonOneSixth: ratio !== null && near(ratio, 1 / 6),
      eighthTriangles: tri8Areas.every((v) => near(v, paraArea / 8)),
      twelfthTriangles: tri12Areas.every((v) => near(v, paraArea / 12)),
      innerNinth: near(innerArea, paraArea / 9),
      mediansTwoToOne: medianRatios.every((v) => near(v, 2)),
      evenXsAreMidpoints: evenMidpoints <= tol,
      centreOfDiagonals: dist(O, midpoint(b, d)) <= tol,
    };

    return {
      A: a, B: b, C: c, D: d, M, N, P, Q, O, X,
      octagon: X.slice(),
      tri12, tri8, inner, lines,
      areas: { para: paraArea, octagon: octArea, tri8: tri8Areas, tri12: tri12Areas, inner: innerArea },
      ratio: ratio,
      measures: { medianRatios, evenMidpointError: evenMidpoints, tol },
      claims,
    };
  }

  function geometry(state) {
    if (!state) return null;
    return compute(state.A, state.B, state.C, state.D);
  }

  /*
   * The note on the page: for ANY convex quadrilateral take O = MP ∩ NQ,
   * X2,X4,X6,X8 = midpoints of OM,ON,OP,OQ, and
   *   X1 = QX2 ∩ MX8, X3 = MX4 ∩ NX2,
   *   X5 = NX6 ∩ PX4, X7 = PX8 ∩ QX6.
   * The resulting octagon is again one sixth of the quadrilateral.  This is
   * not what the applet draws; it is here so the logic test can check the
   * page's last claim independently.
   */
  function generalOctagon(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return null;
    const M = midpoint(a, b), N = midpoint(b, c);
    const P = midpoint(c, d), Q = midpoint(d, a);
    const O = intersect(M, P, N, Q);
    if (!O) return null;
    const x2 = midpoint(O, M), x4 = midpoint(O, N);
    const x6 = midpoint(O, P), x8 = midpoint(O, Q);
    const x1 = intersect(Q, x2, M, x8);
    const x3 = intersect(M, x4, N, x2);
    const x5 = intersect(N, x6, P, x4);
    const x7 = intersect(P, x8, Q, x6);
    if (![x1, x3, x5, x7].every(finite)) return null;
    const pts = [x1, x2, x3, x4, x5, x6, x7, x8];
    const outer = area([a, b, c, d]);
    return { O, points: pts, area: area(pts), outer, ratio: outer > 1e-12 ? area(pts) / outer : null };
  }

  /* An illustration has no win, loss or finished move. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g) return "Drag a corner away from the others to see the octagon again.";
    if (g.ratio === null) return "The parallelogram is flat; drag a corner to open it out.";
    let text;
    if (state.options.mode === 1) {
      text = "Four shaded triangles are 1/8 each and four are 1/12 each; the octagon left over is exactly 1/6 of the parallelogram.";
    } else if (state.options.mode === 2) {
      text = "The inner parallelogram is 1/9 and the four pale triangles add 1/18, so the octagon is exactly 1/6 of the whole.";
    } else {
      text = "The eight lines cut out an octagon with exactly 1/6 of the parallelogram's area.";
    }
    if (state.options.showNames) text += " The point names are shown.";
    return text;
  }

  return {
    VIEW, PAD, CENTER, R,
    point, midpoint, centroid, dist, intersect, area, signedArea, clamp,
    start, reset, move, setOption, compute, geometry, generalOctagon,
    result, describe,
  };
})();
