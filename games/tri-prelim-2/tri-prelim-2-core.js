"use strict";

/*
 * TriPrelim2 - the illustration behind the second exercise of Bogomolny's
 * "The Star of David": a triangle, a point P gliding on the side AC, and a
 * cevian point M (the centroid at the start).
 *
 * The picture is built with nothing but parallels and intersections:
 *
 *   q1 = line through P parallel AB, met with BC
 *   q2 = line through q1 parallel CM, met with AB
 *   r1 = line through P parallel CM, met with AB
 *   r2 = line through r1 parallel MA, met with BC
 *   r3 = line through r2 parallel MB, met with AC
 *   s1 = line through q2 parallel MB, met with AC
 *   s2 = line through s1 parallel MA, met with BC
 *
 * and then eight segments join them in a ring
 * q2 -> q1 -> P -> r1 -> r2 -> r3 -> s2 -> s1 -> q2.  The last one drawn,
 * r3 -> s2, turns out to be parallel to AB wherever the points are: that is
 * the droodle's point.  With M at the centroid it is also exactly at the
 * level (5 + t) / 8 of the way from AB to C, where t is P's weight of A on AC
 * (P = t A + (1-t) C, the applet's m_T, 0.7 at the start).
 *
 * One idea the code relies on: every construction step is an intersection of
 * two lines, and every line is given by a point and a direction.  So the whole
 * figure is a fixed recipe of cross products - no trigonometry, no lengths -
 * and a parallel is just a shared direction vector.
 *
 * This file is logic and nothing else: no document, no window, no storage.
 * It defines one global, TriPrelim2Core, so the page loads it with a plain
 * <script> and porting/check-tri-prelim-2.mjs loads it in Node.  Functions
 * take plain data (points are {x, y}) and return new objects; nothing passed
 * in is changed.
 */
const TriPrelim2Core = (() => {
  /* The applet's own constants (TriPrelim2Canvas.init). */
  const THETA = 2.0943951023931953; // 2*PI/3, the angle between the vertices
  const START_WEIGHT = 0.7;         // m_T: P = 0.7 A + 0.3 C at the start
  const BOARD_W = 460;             // the cut-the-knot page embeds 460 x 300
  const BOARD_H = 300;

  const EPS = 1e-12;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });

  /** Twice the signed area of the triangle p q r. */
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  /**
   * Intersection of the line through p,q with the line through r,s, or null
   * when they are parallel.  Same two lines as GeoSDoub.Intersect; the applet
   * rejects a determinant smaller than 1 (AWT pixel units), here the test is
   * relative, so it depends on the directions and not on the board size.
   */
  function intersect(p, q, r, s) {
    const d = sub(q, p);
    const e = sub(s, r);
    const det = d.x * e.y - d.y * e.x;
    const size = Math.hypot(d.x, d.y) * Math.hypot(e.x, e.y);
    if (!(Math.abs(det) > 1e-9 * size) || !Number.isFinite(det)) return null;
    const w = sub(r, p);
    const t = (w.x * e.y - w.y * e.x) / det;
    return { x: p.x + d.x * t, y: p.y + d.y * t };
  }

  /** A second point on the line through p parallel to ab (GeoSDoub.GetParallelTo, unit length). */
  const parallelTo = (p, a, b) => add(p, sub(b, a));

  /** The centroid of the triangle, which is where M starts. */
  function centroid(s) {
    return {
      x: (s.A.x + s.B.x + s.C.x) / 3,
      y: (s.A.y + s.B.y + s.C.y) / 3,
    };
  }

  /** P, the point gliding on line AC: weight t of A plus (1-t) of C. */
  function pointP(s) {
    return { x: s.A.x * s.u + s.C.x * (1 - s.u), y: s.A.y * s.u + s.C.y * (1 - s.u) };
  }

  /**
   * The starting position, laid out exactly as TriPrelim2Canvas.init does:
   * the three vertices on a circle of radius min(w/2, 2h/3)/2 about (w/2, 2h/3),
   * 120 degrees apart, with m_Points[(i+1) % 3] taking the i-th point.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? BOARD_W : o.width;
    const height = o.height === undefined ? BOARD_H : o.height;
    const X0 = width / 2.0;
    const Y0 = (height * 2.0) / 3.0;
    const R = Math.min(X0, Y0) / 2.0;
    const points = [];
    for (let i = 0; i < 3; i++) {
      const j = i - 1;
      const x = X0 + R * Math.sin(THETA * j);
      const y = Y0 - R * Math.cos(THETA * j);
      points[(i + 1) % 3] = { x: x, y: y };
    }
    const s = { A: points[0], B: points[1], C: points[2], u: START_WEIGHT, M: null, showCevians: false };
    s.M = centroid(s);
    return s;
  }

  /** A copy of the position with one vertex moved; P keeps its weight on AC. */
  function withVertex(s, name, p) {
    if (!["A", "B", "C"].includes(name)) return { ...s };
    const next = { ...s, A: { ...s.A }, B: { ...s.B }, C: { ...s.C }, M: { ...s.M } };
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** Move P: its new weight is the projection of p on AC (the applet's m_T). */
  function withP(s, p) {
    const d = sub(s.A, s.C);
    const len2 = d.x * d.x + d.y * d.y;
    let u = s.u;
    if (len2 > EPS) u = ((p.x - s.C.x) * d.x + (p.y - s.C.y) * d.y) / len2;
    return { ...s, u: u };
  }

  /** Move the cevian point; it is free (only the canvas limits it). */
  function withM(s, p) {
    return { ...s, M: { x: p.x, y: p.y } };
  }

  /** The "Show Cevians" checkbox. */
  function toggleCevians(s) {
    return { ...s, showCevians: !s.showCevians };
  }

  /** True when M still sits at the centroid, so the cevians are the medians. */
  function atCentroid(s) {
    const g = centroid(s);
    return Math.hypot(s.M.x - g.x, s.M.y - g.y) < 1e-9 * (1 + Math.hypot(g.x, g.y));
  }

  /**
   * The whole construction as plain data.  Points that the applet would have
   * drawn as NaN (parallel lines) are null here.  `ring` is the closed octagon
   * in drawing order; `segments` are the eight drawn pieces, grouped by the
   * colour the applet gives them.
   */
  function construction(s) {
    const A = s.A, B = s.B, C = s.C, M = s.M;
    const P = pointP(s);
    const q1 = intersect(P, parallelTo(P, A, B), B, C);
    const q2 = q1 ? intersect(q1, parallelTo(q1, C, M), A, B) : null;
    const r1 = intersect(P, parallelTo(P, C, M), A, B);
    const r2 = r1 ? intersect(r1, parallelTo(r1, M, A), B, C) : null;
    const r3 = r2 ? intersect(r2, parallelTo(r2, M, B), A, C) : null;
    const s1 = q2 ? intersect(q2, parallelTo(q2, M, B), A, C) : null;
    const s2 = s1 ? intersect(s1, parallelTo(s1, M, A), B, C) : null;
    const ring = [q2, q1, P, r1, r2, r3, s2, s1];
    return {
      P: P,
      M: { x: M.x, y: M.y },
      q1: q1, q2: q2, r1: r1, r2: r2, r3: r3, s1: s1, s2: s2,
      ring: ring,
      closing: r3 && s2 ? [r3, s2] : null,
      segments: {
        accent: [[P, q1], [q1, q2], [r1, P], [r3, s2]],
        ink: [[r2, r1], [r3, r2]],
        muted: [[s1, q2], [s2, s1]],
      },
      cevians: s.showCevians ? cevians(s) : null,
    };
  }

  /**
   * The "Show Cevians" drawing.  X2 = AM & BC, X3 = BM & CA, X4 = CM & AB.
   * The applet draws the six vertex-to-opposite-foot segments, which lie on the
   * sides of the triangle, and then the three cevians and the three spokes to M.
   */
  function cevians(s) {
    const A = s.A, B = s.B, C = s.C, M = s.M;
    const X2 = intersect(A, M, B, C);
    const X3 = intersect(B, M, C, A);
    const X4 = intersect(C, M, A, B);
    return {
      X2: X2, X3: X3, X4: X4,
      sides: X2 && X3 && X4
        ? [[A, X3], [A, X4], [B, X2], [B, X4], [C, X2], [C, X3]]
        : [],
      cevians: X2 && X3 && X4 ? [[A, X2], [B, X3], [C, X4]] : [],
      spokes: [[A, M], [B, M], [C, M]],
    };
  }

  /** Numbers the page can show: levels of the closing side and the angle to AB. */
  function measurements(s) {
    const g = construction(s);
    const out = {
      ...g,
      centroid: centroid(s),
      atCentroid: atCentroid(s),
      weight: s.u,
      levelAC: null,
      levelBC: null,
      expectedLevel: (5 + s.u) / 8,
      angleToBase: null,
      medianRatioAM: null,
      medianRatioBM: null,
      medianRatioCM: null,
    };
    if (g.r3 && Math.abs(s.C.x - s.A.x) + Math.abs(s.C.y - s.A.y) > EPS) {
      const d = sub(s.C, s.A);
      const len2 = d.x * d.x + d.y * d.y;
      out.levelAC = ((g.r3.x - s.A.x) * d.x + (g.r3.y - s.A.y) * d.y) / len2;
    }
    if (g.s2 && Math.abs(s.C.x - s.B.x) + Math.abs(s.C.y - s.B.y) > EPS) {
      const d = sub(s.C, s.B);
      const len2 = d.x * d.x + d.y * d.y;
      out.levelBC = ((g.s2.x - s.B.x) * d.x + (g.s2.y - s.B.y) * d.y) / len2;
    }
    if (g.closing) {
      const d = sub(g.closing[1], g.closing[0]);
      const base = sub(s.B, s.A);
      const nd = Math.hypot(d.x, d.y), nb = Math.hypot(base.x, base.y);
      if (nd > EPS && nb > EPS) {
        const sin = Math.abs(d.x * base.y - d.y * base.x) / (nd * nb);
        out.angleToBase = (Math.asin(Math.min(1, sin)) * 180) / Math.PI;
      }
    }
    /* The centroid divides each median 2:1: |vertex G| = 2 |G foot|. */
    if (atCentroid(s)) {
      const ratio = (vertex) => {
        const other = vertex === "A" ? [s.B, s.C] : vertex === "B" ? [s.C, s.A] : [s.A, s.B];
        const foot = intersect(s[vertex], s.M, other[0], other[1]);
        if (!foot) return null;
        const far = Math.hypot(s[vertex].x - s.M.x, s[vertex].y - s.M.y);
        const near = Math.hypot(s.M.x - foot.x, s.M.y - foot.y);
        return near > EPS ? far / near : null;
      };
      out.medianRatioAM = ratio("A");
      out.medianRatioBM = ratio("B");
      out.medianRatioCM = ratio("C");
    }
    return out;
  }

  /** Each claim the picture makes, checked at this position. */
  function claims(s) {
    const m = measurements(s);
    const tol = 1e-7 * (1 + Math.hypot(s.B.x - s.A.x, s.B.y - s.A.y));
    const onSide = (p, x, y) => p && Math.abs(cross(x, y, p)) <= tol;
    const c = {
      drawn: Boolean(m.closing && m.q1 && m.q2 && m.r1 && m.r2 && m.r3 && m.s1 && m.s2),
      closingParallelToBase: Boolean(m.closing) && m.angleToBase !== null && m.angleToBase < 1e-7,
      closingEndsOnSides: onSide(m.r3, s.A, s.C) && onSide(m.s2, s.B, s.C),
      closingEndsAtSameLevel:
        m.levelAC !== null && m.levelBC !== null && Math.abs(m.levelAC - m.levelBC) < 1e-9,
      centroidLevel: !m.atCentroid || (m.levelAC !== null && Math.abs(m.levelAC - m.expectedLevel) < 1e-9),
      centroidDividesMedians:
        !m.atCentroid ||
        [m.medianRatioAM, m.medianRatioBM, m.medianRatioCM].every((r) => r !== null && Math.abs(r - 2) < 1e-9),
    };
    if (m.cevians) {
      const { X2, X3, X4 } = m.cevians;
      c.ceviansConcurrent =
        onSide(s.M, s.A, X2) && onSide(s.M, s.B, X3) && onSide(s.M, s.C, X4);
      c.cevianFeetAreMidpoints =
        !m.atCentroid ||
        (X2 && X3 && X4 &&
          Math.abs(Math.hypot(X2.x - s.B.x, X2.y - s.B.y) - Math.hypot(X2.x - s.C.x, X2.y - s.C.y)) < 1e-9 &&
          Math.abs(Math.hypot(X3.x - s.C.x, X3.y - s.C.y) - Math.hypot(X3.x - s.A.x, X3.y - s.A.y)) < 1e-9 &&
          Math.abs(Math.hypot(X4.x - s.A.x, X4.y - s.A.y) - Math.hypot(X4.x - s.B.x, X4.y - s.B.y)) < 1e-9);
    }
    return c;
  }

  /** Nothing can be won or lost: the applet is a draggable picture. */
  function result(/* state */) {
    return null;
  }

  return {
    THETA, START_WEIGHT, BOARD_W, BOARD_H,
    start, pointP, centroid, withVertex, withP, withM, toggleCevians, atCentroid,
    intersect, parallelTo, construction, cevians, measurements, claims, result,
  };
})();
