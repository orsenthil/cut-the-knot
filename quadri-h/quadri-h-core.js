"use strict";

/*
 * Complete Quadrilateral — Alexander Bogomolny's applet QuadriH, from its
 * page "The Complete Quadrilateral: an Interactive Gadget"
 * (Curriculum/Geometry/CompleteQuadrilateral.shtml, where the applet is
 * embedded at 640x460).
 *
 * Four straight lines in general position make a complete quadrilateral:
 * six crossing points, three diagonals joining opposite crossings, and four
 * triangles, one for each line left out.  The page claims, and this drawing
 * shows:
 *
 *   - the midpoints of the three diagonals are collinear (the Newton line);
 *   - the four orthocentres are collinear (the ortholine) and the ortholine
 *     is perpendicular to the midline of the three midpoints
 *     (Gauss-Bodenmiller);
 *   - the ortholine is the common radical axis of the three circles drawn on
 *     the diagonals as diameters, so when those circles meet, all three meet
 *     in two points on the ortholine;
 *   - the four circumcircles meet in one point (the Miquel point);
 *   - the perpendiculars from the four triangles' nine-point centres to the
 *     lines left out meet in a point on the ortholine;
 *   - when one triangle's Euler line is parallel to its omitted line, the
 *     other three are too;
 *   - each diagonal is cut harmonically by the other two.
 *
 * The four triangles are also shown as translated copies, centred at
 * (width/5*(i+1), 100), so each can be read on its own; hovering one
 * highlights it.
 *
 * The arithmetic follows the applet's bytecode: the same start points
 * (Java integer division), the same W = width/5 and H = 100, the same
 * Intersect guard |det| < 1 from GeoSDoub (a pair of nearly parallel lines
 * is treated as not meeting), the same order of the triangle vertices, and
 * the same mean-distance radius for the drawn circumcircle.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, QuadriHCore, so the page loads it with a
 * plain <script> and porting/check-quadri-h.mjs loads it in Node.  The
 * position is plain data (eight points and the checkbox flags).
 */
const QuadriHCore = (() => {
  const VIEW = { x: 0, y: 0, width: 640, height: 460 };  // the applet tag's size
  const N = 4;                                          // four lines
  const PAD = 10;                                       // room for a handle
  const W = Math.trunc(VIEW.width / 5);                  // init(): width/5 = 128
  const H = 100;                                        // init(): H = 100

  const OPTION_KEYS = [
    "orthocenters", "circumcenters", "centroids", "ninePointCenters",
    "altitudes", "perpBisectors", "medians", "eulerLines", "ortholine",
    "circumcircles", "diagonals", "diagonalCircles", "midDiagonals",
    "midline", "morleys",
  ];
  // QuadriHPanel's own checkbox words, in the panel's order.
  const OPTION_LABELS = {
    orthocenters: "Orthocenters",
    circumcenters: "Circumcenters",
    centroids: "Centroids",
    ninePointCenters: "9 point centers",
    altitudes: "Altitudes",
    perpBisectors: "Perp bisectors",
    medians: "Medians",
    eulerLines: "Euler lines",
    ortholine: "Ortholine",
    circumcircles: "Circumcircles",
    diagonals: "Diagonals",
    diagonalCircles: "Diagonal circles",
    midDiagonals: "Mid diagonals",
    midline: "Midline",
    morleys: "Morley's",
  };
  // The letters beside the eight draggable points: line i is AB, CD, EF, GH.
  const POINT_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"];

  /* ------------------------------------------------------------ basic maths */

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const barycenter = (a, b, c) => point((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function clampPoint(p) {
    return point(
      clamp(p.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD),
      clamp(p.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD),
    );
  }

  /**
   * Intersection of the lines through (a,b) and (c,d), or null.
   * GeoSDoub.Intersect works with ax+by+c=0 coefficients and returns NaN when
   * |det| < 1; the same guard is kept here so a pair of nearly parallel lines
   * is treated as not meeting, exactly as in the applet.
   */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const det = cross(r, s);
    if (Math.abs(det) < 1) return null;
    const t = cross(sub(c, a), s) / det;
    const p = add(a, mul(r, t));
    return finite(p) ? p : null;
  }

  /** GeoSDoub.NearestPoint(P,A,B): the foot of the perpendicular, or P when
   *  it is within sqrt(0.1) of A (the applet's SqDist guard). */
  function nearestPoint(p, a, b) {
    if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return point(p.x, p.y);
    const u = sub(b, a);
    const len2 = dot(u, u);
    if (len2 <= 1e-12) return point(a.x, a.y);
    const t = dot(sub(p, a), u) / len2;
    return add(a, mul(u, t));
  }

  /** GeoSDoub.FindAltitude(P,A,B): the line through P perpendicular to AB. */
  function altitudeLine(p, a, b) {
    return [p, point(p.x + b.y - a.y, p.y - b.x + a.x)];
  }

  /** The foot of the altitude from p onto the side ab. */
  function altitudeFoot(p, a, b) {
    const l = altitudeLine(p, a, b);
    return intersect(l[0], l[1], a, b);
  }

  /** The three altitude lines of a triangle. */
  function altitudes(a, b, c) {
    return [altitudeLine(a, b, c), altitudeLine(b, a, c), altitudeLine(c, a, b)];
  }

  /** Orthocentre: the meeting of two altitudes (the applet draws all three
   *  and averages their pairwise meetings; they agree). */
  function orthocenter(a, b, c) {
    const l = altitudes(a, b, c);
    return intersect(l[0][0], l[0][1], l[1][0], l[1][1]);
  }

  /** Perpendicular bisector of pq. */
  function bisector(p, q) {
    const m = midpoint(p, q);
    return [m, point(m.x + q.y - p.y, m.y - (q.x - p.x))];
  }

  /** Circumcentre: the meeting of two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const l = bisector(a, b), m = bisector(b, c);
    return intersect(l[0], l[1], m[0], m[1]);
  }

  const centroid = barycenter;

  /** Nine-point centre: the midpoint of the orthocentre and circumcentre. */
  function ninePointCenter(a, b, c) {
    const h = orthocenter(a, b, c), o = circumcenter(a, b, c);
    return h && o ? midpoint(h, o) : null;
  }

  /** The drawn circumcircle: centre O, radius the mean of OA, OB, OC
   *  (QuadriHCanvas.DrawCircumcircle divides that sum by 3). */
  function circumcircle(a, b, c) {
    const o = circumcenter(a, b, c);
    if (!o) return null;
    const radius = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    return { center: o, radius: radius };
  }

  /** Every centre of one triangle. */
  function triangleCenters(a, b, c) {
    const h = orthocenter(a, b, c);
    const o = circumcenter(a, b, c);
    const g = centroid(a, b, c);
    return {
      orthocenter: h,
      circumcenter: o,
      centroid: g,
      ninePointCenter: h && o ? midpoint(h, o) : null,
      circumcircle: circumcircle(a, b, c),
    };
  }

  /** Two circles' meeting points: 0, 1 or 2 of them. */
  function circleIntersection(c1, r1, c2, r2) {
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (!d || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
    const t = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h2 = r1 * r1 - t * t;
    if (h2 < 0) return [];
    const h = Math.sqrt(h2);
    const base = point(c1.x + (dx * t) / d, c1.y + (dy * t) / d);
    if (h < 1e-9) return [base];
    return [
      point(base.x - (dy * h) / d, base.y + (dx * h) / d),
      point(base.x + (dy * h) / d, base.y - (dx * h) / d),
    ];
  }

  /** Distance from p to the line through a and b. */
  function distToLine(p, a, b) {
    const u = sub(b, a), n = Math.hypot(u.x, u.y);
    if (!n) return dist(p, a);
    return Math.abs(cross(sub(p, a), u)) / n;
  }

  /** The two farthest apart of some points: a stable line to fit through
   *  them, where the first two might coincide (two triangles can share an
   *  orthocentre to rounding). */
  function farthestPair(points) {
    let best = null, bestD = -1;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        if (!finite(points[i]) || !finite(points[j])) continue;
        const d = dist(points[i], points[j]);
        if (d > bestD) { bestD = d; best = [points[i], points[j]]; }
      }
    }
    return bestD > 0 ? best : null;
  }

  /** How far the points stray from the line through their farthest pair. */
  function collinearityError(points) {
    const pair = farthestPair(points);
    if (!pair) return Infinity;
    return points.reduce((worst, p) => (finite(p) ? Math.max(worst, distToLine(p, pair[0], pair[1])) : Infinity), 0);
  }

  /** Is p inside (or on) the triangle a, b, c?  The applet's hover test. */
  function insideTriangle(p, a, b, c) {
    const d1 = cross(sub(b, a), sub(p, a));
    const d2 = cross(sub(c, b), sub(p, b));
    const d3 = cross(sub(a, c), sub(p, c));
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  }

  /* -------------------------------------------------------------- the state */

  /**
   * QuadriHCanvas.init(): P1[i] = (width/6*(i+1), 20) and
   * P2[i] = (width-width/6*(i+1), height-20) with Java's integer division
   * (640/6 = 106), then three hand-placed x shifts.
   */
  const START_POINTS = (() => {
    const w6 = Math.trunc(VIEW.width / 6);
    const pts = [];
    for (let i = 0; i < N; i++) {
      pts.push(point(w6 * (i + 1), 20));
      pts.push(point(VIEW.width - w6 * (i + 1), VIEW.height - 20));
    }
    pts[4].x += 40;
    pts[6].x += 80;
    pts[7].x += 80;
    return pts;
  })();

  function freshOptions(options) {
    const o = options || {};
    const out = {};
    for (const key of OPTION_KEYS) out[key] = o[key] === undefined ? false : !!o[key];
    return out;
  }

  /** A new drawing: the applet's eight points, every checkbox unticked. */
  function start(options) {
    return {
      points: START_POINTS.map((p) => point(p.x, p.y)),
      options: freshOptions(options),
      explored: false,
    };
  }

  /** Reset puts the points back; the checkboxes and the explored flag stay. */
  function reset(state) {
    const s = start(state && state.options);
    s.explored = !!(state && state.explored);
    return s;
  }

  /** Drag one of the eight points (0..7: line i uses 2i and 2i+1). */
  function movePoint(state, index, p) {
    if (!state || !Number.isInteger(index) || index < 0 || index >= 2 * N) return state;
    if (!finite(p)) return state;
    const points = state.points.slice();
    points[index] = clampPoint(point(p.x, p.y));
    return Object.assign({}, state, { points: points, explored: true });
  }

  /**
   * Drag a whole line: both its points move by the same delta, kept inside the
   * board so both handles stay reachable (the applet lets a line be dragged
   * anywhere away from its points).
   */
  function moveLine(state, i, delta) {
    if (!state || !Number.isInteger(i) || i < 0 || i >= N || !finite(delta)) return state;
    const a = state.points[2 * i], b = state.points[2 * i + 1];
    let loX = -Infinity, hiX = Infinity, loY = -Infinity, hiY = Infinity;
    for (const p of [a, b]) {
      loX = Math.max(loX, VIEW.x + PAD - p.x);
      hiX = Math.min(hiX, VIEW.x + VIEW.width - PAD - p.x);
      loY = Math.max(loY, VIEW.y + PAD - p.y);
      hiY = Math.min(hiY, VIEW.y + VIEW.height - PAD - p.y);
    }
    const dx = clamp(delta.x, Math.min(loX, 0), Math.max(hiX, 0));
    const dy = clamp(delta.y, Math.min(loY, 0), Math.max(hiY, 0));
    const points = state.points.slice();
    points[2 * i] = point(a.x + dx, a.y + dy);
    points[2 * i + 1] = point(b.x + dx, b.y + dy);
    return Object.assign({}, state, { points: points, explored: true });
  }

  /** Put a line back where it started (its two points), for a Reset by line. */
  function setLine(state, i, a, b) {
    if (!state || !Number.isInteger(i) || i < 0 || i >= N || !finite(a) || !finite(b)) return state;
    const points = state.points.slice();
    points[2 * i] = clampPoint(point(a.x, a.y));
    points[2 * i + 1] = clampPoint(point(b.x, b.y));
    return Object.assign({}, state, { points: points, explored: true });
  }

  function setOption(state, key, on) {
    if (!state || OPTION_KEYS.indexOf(key) < 0) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [key]: !!on }),
      explored: true,
    });
  }

  /* ------------------------------------------------------------ the picture */

  /**
   * Everything the drawing can show, computed from the eight points.
   * Returns null only for a state with no points.  Fields that a degenerate
   * configuration cannot produce (parallel lines) are null, as the applet's
   * NaN guard leaves them undrawn.
   */
  function compute(state) {
    if (!state || !Array.isArray(state.points) || state.points.length !== 2 * N) return null;
    const pts = state.points;
    if (!pts.every(finite)) return null;

    const lines = [];
    for (let i = 0; i < N; i++) lines.push([pts[2 * i], pts[2 * i + 1]]);

    /* The six crossings X[i][j] = Line i meet Line j (DrawDiagonals' S2..S7). */
    const X = [];
    for (let i = 0; i < N; i++) {
      X.push([]);
      for (let j = 0; j < N; j++) X[i].push(i === j ? null : undefined);
    }
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const p = intersect(lines[i][0], lines[i][1], lines[j][0], lines[j][1]);
        X[i][j] = p;
        X[j][i] = p;
      }
    }
    const valid = (() => {
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (!X[i][j]) return false;
      return true;
    })();

    /* The four triangles, in the applet's order: triangle i omits line i and
     * takes its vertices as (other0,other1), (other1,other2), (other2,other0). */
    const triangles = [];
    for (let omitted = 0; omitted < N; omitted++) {
      const other = [0, 1, 2, 3].filter((k) => k !== omitted);
      const vertices = [
        X[other[0]][other[1]], X[other[1]][other[2]], X[other[2]][other[0]],
      ];
      const centers = vertices.every(finite) ? triangleCenters(vertices[0], vertices[1], vertices[2]) : null;
      triangles.push({ omitted, other, vertices, centers });
    }
    const orthocenters = triangles.map((t) => (t.centers ? t.centers.orthocenter : null));

    /* The translated copies of the triangles, centred on (W*(i+1), H):
     * CreatePoly puts vertex V at V - barycentre + offset. */
    const copies = [];
    for (let i = 0; i < N; i++) {
      const t = triangles[i];
      const offset = point(W * (i + 1), H);
      if (!t.vertices.every(finite)) { copies.push({ index: i, offset, vertices: [null, null, null], centers: null }); continue; }
      const b = barycenter(t.vertices[0], t.vertices[1], t.vertices[2]);
      const vertices = t.vertices.map((v) => add(sub(v, b), offset));
      copies.push({ index: i, offset, vertices, centers: triangleCenters(vertices[0], vertices[1], vertices[2]) });
    }

    /* The three diagonals (DrawDiagonals): X02-X13, X12-X03, X01-X23. */
    const diagonalPairs = [[0, 2, 1, 3], [1, 2, 0, 3], [0, 1, 2, 3]];
    const diagonals = diagonalPairs.map(([a, b, c, d]) => {
      const p = X[a][b], q = X[c][d];
      const m = p && q ? midpoint(p, q) : null;
      return {
        a, b, c, d, from: p, to: q, midpoint: m,
        circle: m ? { center: m, radius: dist(p, q) / 2 } : null,
      };
    });

    /* The midline of the three diagonal midpoints, in the applet's draw order
     * S8 = mid(X01,X23), S9 = mid(X02,X13), S10 = mid(X12,X03). */
    const midpoints = [diagonals[2].midpoint, diagonals[0].midpoint, diagonals[1].midpoint];
    const midline = farthestPair(midpoints);

    /* The ortholine through the four orthocentres. */
    const orthoLine = farthestPair(orthocenters);

    /* The Miquel point: the circumcircles of triangles 0 and 1 share the
     * crossing X23, and their other meeting is Miquel's point. */
    let miquel = null;
    if (triangles[0].centers && triangles[1].centers && X[2][3]) {
      const c0 = triangles[0].centers.circumcircle, c1 = triangles[1].centers.circumcircle;
      if (c0 && c1) {
        const hits = circleIntersection(c0.center, c0.radius, c1.center, c1.radius);
        if (hits.length === 1) miquel = hits[0];
        else if (hits.length === 2) miquel = dist(hits[0], X[2][3]) >= dist(hits[1], X[2][3]) ? hits[0] : hits[1];
      }
    }

    /* The perpendicular from each nine-point centre to the line it omits. */
    const ninePerpendiculars = triangles.map((t, i) => {
      const n = t.centers ? t.centers.ninePointCenter : null;
      if (!n) return null;
      const u = sub(lines[i][1], lines[i][0]);
      return [n, point(n.x - u.y, n.y + u.x)];
    });
    let nineMeet = null;
    for (let i = 0; i < N && !nineMeet; i++) {
      for (let j = i + 1; j < N && !nineMeet; j++) {
        const li = ninePerpendiculars[i], lj = ninePerpendiculars[j];
        if (li && lj) nineMeet = intersect(li[0], li[1], lj[0], lj[1]);
      }
    }

    /* Euler line of triangle i against the omitted line i. */
    const euler = triangles.map((t, i) => {
      if (!t.centers || !t.centers.orthocenter || !t.centers.circumcenter) return { line: null, sin: Infinity };
      const h = t.centers.orthocenter, o = t.centers.circumcenter;
      const e = sub(o, h), u = sub(lines[i][1], lines[i][0]);
      const n = Math.hypot(e.x, e.y) * Math.hypot(u.x, u.y);
      return { line: [h, o], sin: n ? Math.abs(cross(e, u)) / n : Infinity };
    });

    /* Each diagonal against the other two: a harmonic range. */
    const harmonic = diagonals.map((d, i) => {
      if (!d.from || !d.to) return null;
      const others = [0, 1, 2].filter((k) => k !== i).map((k) => diagonals[k]);
      if (!others.every((o) => o.from && o.to)) return null;
      const cuts = others.map((o) => intersect(d.from, d.to, o.from, o.to));
      if (!cuts.every(finite)) return null;
      const u = sub(d.to, d.from), len2 = dot(u, u);
      const t = cuts.map((p) => dot(sub(p, d.from), u) / len2);
      const ratio = (t0) => t0 / (t0 - 1);
      return {
        cuts: cuts,
        crossRatio: ratio(t[0]) / ratio(t[1]),
      };
    });

    /* ----------------------------------------------------- the page's claims
     * Each measure is a distance-like error; a claim holds when it is small
     * against the size of the figure. */
    const allPoints = pts.concat(
      X.flat().filter(finite),
      orthocenters.filter(finite),
      midpoints.filter(finite),
      miquel ? [miquel] : [],
    );
    const scale = allPoints.reduce((s, p) => Math.max(s, Math.abs(p.x), Math.abs(p.y)), 1);
    const tol = 1e-7 * scale;

    const measures = {
      midpointsCollinear: collinearityError(midpoints),
      orthocentersCollinear: collinearityError(orthocenters),
      ortholinePerpendicular: orthoLine && midline
        ? Math.abs(dot(sub(orthoLine[1], orthoLine[0]), sub(midline[1], midline[0])))
          / (dist(orthoLine[0], orthoLine[1]) * dist(midline[0], midline[1]))
        : Infinity,
      radicalAxis: 0,
      circlesOnOrtholine: 0,
      miquelOnCircles: Infinity,
      ninePointConcurrent: Infinity,
      ninePointOnOrtholine: Infinity,
      harmonic: Infinity,
    };

    /* Radical axis: at two points of the ortholine the powers of every pair of
     * diagonal circles agree. */
    if (orthoLine && diagonals.every((d) => d.circle)) {
      const samples = [orthoLine[0], add(orthoLine[0], sub(orthoLine[1], orthoLine[0]))];
      let worst = 0;
      for (const p of samples) {
        for (let i = 1; i < 3; i++) {
          const c0 = diagonals[0].circle, ci = diagonals[i].circle;
          const p0 = (p.x - c0.center.x) ** 2 + (p.y - c0.center.y) ** 2 - c0.radius ** 2;
          const pi = (p.x - ci.center.x) ** 2 + (p.y - ci.center.y) ** 2 - ci.radius ** 2;
          worst = Math.max(worst, Math.abs(p0 - pi));
        }
      }
      const size = diagonals.reduce((s, d) => Math.max(s, d.circle.radius), 1);
      measures.radicalAxis = worst / (size * size);
    }
    /* Wherever two of the circles meet, their points are on the ortholine. */
    if (orthoLine) {
      let worst = 0;
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          const ci = diagonals[i].circle, cj = diagonals[j].circle;
          if (!ci || !cj) continue;
          for (const p of circleIntersection(ci.center, ci.radius, cj.center, cj.radius)) {
            worst = Math.max(worst, distToLine(p, orthoLine[0], orthoLine[1]));
          }
        }
      }
      measures.circlesOnOrtholine = worst;
    }
    if (miquel) {
      let worst = 0;
      for (const t of triangles) {
        const c = t.centers && t.centers.circumcircle;
        if (!c) { worst = Infinity; break; }
        worst = Math.max(worst, Math.abs(dist(miquel, c.center) - c.radius));
      }
      measures.miquelOnCircles = worst;
    }
    if (nineMeet) {
      measures.ninePointConcurrent = ninePerpendiculars.reduce(
        (worst, l) => (l ? Math.max(worst, distToLine(nineMeet, l[0], l[1])) : Infinity), 0);
      measures.ninePointOnOrtholine = orthoLine
        ? distToLine(nineMeet, orthoLine[0], orthoLine[1]) : Infinity;
    }
    if (harmonic.every((h) => h)) {
      measures.harmonic = harmonic.reduce((worst, h) => Math.max(worst, Math.abs(h.crossRatio + 1)), 0);
    }

    const claims = {
      midpointsCollinear: measures.midpointsCollinear <= tol,
      orthocentersCollinear: measures.orthocentersCollinear <= tol,
      ortholinePerpendicular: measures.ortholinePerpendicular <= 1e-7,
      radicalAxis: measures.radicalAxis <= 1e-7,
      circlesOnOrtholine: measures.circlesOnOrtholine <= tol,
      miquelOnCircles: measures.miquelOnCircles <= tol,
      ninePointConcurrent: measures.ninePointConcurrent <= tol,
      ninePointOnOrtholine: measures.ninePointOnOrtholine <= tol,
      harmonicDiagonals: measures.harmonic <= 1e-6,
      /* The Euler line condition is a knife edge: all four are parallel or
       * none is.  The values are sines, so the agreement is decided with a
       * band well above rounding and well below a real angle. */
      eulerParallelAgree: euler.every((e) => e.sin < 1e-7) || euler.every((e) => e.sin > 1e-7),
    };
    claims.all = Object.keys(claims).every((k) => claims[k]);

    return {
      points: pts, lines, crossings: X, valid,
      triangles, orthocenters, copies, diagonals, midpoints, midline,
      ortholine: orthoLine, miquel, ninePerpendiculars, nineMeet, euler, harmonic,
      measures, claims, tol, scale,
    };
  }

  /** compute() from the state, with a short name. */
  function geometry(state) {
    return compute(state);
  }

  /* An illustration: no win, no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g || !g.valid) return "Move a point so the four lines cross six times.";
    const shown = OPTION_KEYS.filter((k) => state.options && state.options[k])
      .map((k) => OPTION_LABELS[k].toLowerCase());
    let text = "Drag a dot, or a whole line. The four triangles' special points always fall on one line.";
    if (shown.length) text += " Showing: " + shown.join(", ") + ".";
    if (g.miquel) text += " The four circumcircles meet at the Miquel point.";
    return text;
  }

  return {
    VIEW, N, W, H, PAD, START_POINTS, POINT_NAMES, OPTION_KEYS, OPTION_LABELS,
    point, add, sub, mul, dot, cross, dist, midpoint, barycenter, finite,
    clamp, clampPoint, intersect, nearestPoint, altitudeLine, altitudeFoot,
    altitudes, orthocenter, bisector, circumcenter, centroid, ninePointCenter,
    circumcircle, triangleCenters, circleIntersection, distToLine, farthestPair,
    collinearityError, insideTriangle,
    start, reset, movePoint, moveLine, setLine, setOption,
    compute, geometry, result, describe,
  };
})();
