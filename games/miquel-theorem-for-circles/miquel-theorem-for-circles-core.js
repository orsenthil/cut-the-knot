"use strict";

/*
 * Miquel Theorem For Circles — Alexander Bogomolny's applet MiquelTheoremForCircles.
 *
 * Two triples of points A0,A1,A2 and B0,B1,B2 are dragged freely. The applet
 * draws six circles: A0B1B2, B0A1B2, B0B1A2 (called CircleA here) and
 * B0A1A2, A0B1A2, A0A1B2 (CircleB). The page's claim is conditional: when
 * the three CircleA circles pass through one point V (not one of the six),
 * the three CircleB circles pass through one point W as well. Unlike the
 * familiar Miquel picture there is no given triangle here — inversion at V
 * turns the first three circles into the sides of a triangle with the A'
 * points on them, and the ordinary Miquel theorem supplies W.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, MiquelTheoremForCirclesCore, so the page
 * loads it with a plain <script> and porting/check-miquel-theorem-for-circles.mjs
 * can load it in Node. The position is plain data (two triples of points and
 * an explored flag), ready for Track.state and the tutor.
 *
 * Deliberately kept from the bytecode: the radius of a circle is the mean of
 * the three distances to its circumcentre (GetCircle), GeoSDoub.Intersect
 * ignores line pairs whose determinant is under 1, circle intersections use
 * the X branch before the Y branch, IsConcyclic uses a 1-pixel tolerance,
 * and CrossCircles returns the FIRST of two crossings even when the second
 * is the point on the third circle. The last quirk is a bug in the applet's
 * yellow dot; the theorem itself is unaffected. It is exercised by the test.
 */

const MiquelTheoremForCirclesCore = (() => {
  /* The page embeds the applet at 500x540; the canvas is the upper part. The
   * initial radius is min(width, height) * 7 / 12 in init(), and the B points
   * sit halfway out, turned by 30 degrees (PI/6). */
  const VIEW = { x: 0, y: 0, width: 500, height: 500 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const RADIUS = Math.min(VIEW.width, VIEW.height) * 7 / 24;
  const TWO_PI_THIRDS = 2.0943951023931953;
  const OFFSET = 0.5235987755982988; // PI/6
  const PAD = 10;                     // keep a handle and its label visible
  const CROSS_TOL = 1;                // GeoSDoub.Intersect / IsConcyclic

  const point = (x, y) => ({ x: x, y: y });
  const sub = (a, b) => point(a.x - b.x, a.y - b.y);
  const add = (a, b) => point(a.x + b.x, a.y + b.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const polar = (c, r, a) => point(c.x + r * Math.cos(a), c.y + r * Math.sin(a));

  const HOME = {
    A: [0, 1, 2].map((i) => polar(CENTER, RADIUS, TWO_PI_THIRDS * i)),
    B: [0, 1, 2].map((i) => polar(CENTER, RADIUS / 2, TWO_PI_THIRDS * i + OFFSET)),
  };

  function clampPoint(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** A fresh drawing: the applet's six initial points, none explored yet. */
  function start(options) {
    const o = options || {};
    const copy = (list) => (list || []).slice(0, 3).map((p) => point(p.x, p.y));
    const A = o.A ? copy(o.A) : HOME.A.map((p) => point(p.x, p.y));
    const B = o.B ? copy(o.B) : HOME.B.map((p) => point(p.x, p.y));
    if (A.length !== 3 || B.length !== 3) return start({});
    return { A: A, B: B, explored: !!(o && o.explored) };
  }

  /** Reset restores the initial six points, as the applet's init() does. */
  function reset(state) {
    const s = start({});
    s.explored = !!(state && state.explored);
    return s;
  }

  /** Drag one of the six points. `family` is "A" or "B", `i` is 0,1,2. */
  function movePoint(state, family, i, p) {
    if (!state || (family !== "A" && family !== "B") || !Number.isInteger(i)
        || i < 0 || i > 2 || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    const next = start(state);
    next[family][i] = clampPoint(point(p.x, p.y));
    next.explored = true;
    return next;
  }

  /* GeoSDoub.Intersect(p1,p2,p3,p4): line equations with a 1-unit test for
   * near-parallel lines, returning NaN coordinates in that case. */
  function intersectLines(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < CROSS_TOL) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
  }

  /* GeoSDoub.FindCircumcenter: the perpendicular bisectors of p1p2 and p2p3. */
  function circumcenter(p, q, r) {
    const m1 = point((p.x + q.x) / 2, (p.y + q.y) / 2);
    const m2 = point((q.x + r.x) / 2, (q.y + r.y) / 2);
    return intersectLines(
      m1, point(m1.x + (q.y - p.y), m1.y - (q.x - p.x)),
      m2, point(m2.x + (r.y - q.y), m2.y - (r.x - q.x)),
    );
  }

  /** MiquelCanvas.GetCircle: centre plus the mean of the three distances. */
  function getCircle(p, q, r) {
    const c = circumcenter(p, q, r);
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
    const radius = (dist(c, p) + dist(c, q) + dist(c, r)) / 3;
    if (!Number.isFinite(radius) || radius < 1e-9) return null;
    return { c: c, r: radius };
  }

  /* GeoSDoub.IntersectCirclesX: solve the quadratic in y. */
  function intersectCirclesX(a, b) {
    const m = -(a.c.y - b.c.y) / (a.c.x - b.c.x);
    const q = (a.c.x * a.c.x - b.c.x * b.c.x + a.c.y * a.c.y - b.c.y * b.c.y
              - a.r * a.r + b.r * b.r) / (2 * (a.c.x - b.c.x));
    const d = q - a.c.x, k = 1 + m * m, c = m * d - a.c.y;
    const disc = c * c - k * (d * d + a.c.y * a.c.y - a.r * a.r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [point(m * ((-c + root) / k) + q, (-c + root) / k),
            point(m * ((-c - root) / k) + q, (-c - root) / k)];
  }

  /* GeoSDoub.IntersectCirclesY: the same quadratic in x. */
  function intersectCirclesY(a, b) {
    const m = -(a.c.x - b.c.x) / (a.c.y - b.c.y);
    const q = (a.c.y * a.c.y - b.c.y * b.c.y + a.c.x * a.c.x - b.c.x * b.c.x
              - a.r * a.r + b.r * b.r) / (2 * (a.c.y - b.c.y));
    const d = q - a.c.y, k = 1 + m * m, c = m * d - a.c.x;
    const disc = c * c - k * (d * d + a.c.x * a.c.x - a.r * a.r);
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [point((-c + root) / k, m * ((-c + root) / k) + q),
            point((-c - root) / k, m * ((-c - root) / k) + q)];
  }

  /** GeoSDoub.Intersect(DoubCircle,DoubCircle): X first, then Y, then centre. */
  function intersectCircles(a, b) {
    if (!a || !b) return null;
    if (Math.abs(a.c.x - b.c.x) > CROSS_TOL) return intersectCirclesX(a, b);
    if (Math.abs(a.c.y - b.c.y) > CROSS_TOL) return intersectCirclesY(a, b);
    return [point(a.c.x, a.c.y), point(a.c.x, a.c.y)];
  }

  /** MiquelCanvas.IsConcyclic: within one screen unit of the circumference. */
  function isConcyclic(p, circle) {
    if (!p || !circle || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
    return Math.abs(dist(p, circle.c) - circle.r) < CROSS_TOL;
  }

  /** MiquelCanvas.CrossCircles, including its first-candidate quirk. */
  function crossCircles(circles) {
    const pair = intersectCircles(circles[0], circles[1]);
    if (!pair || !pair[0] || !pair[1]) return null;
    if (isConcyclic(pair[0], circles[2]) || isConcyclic(pair[1], circles[2])) return pair[0];
    return null;
  }

  /** True common point of three circles, independent of the yellow-dot quirk. */
  function commonPoint(circles) {
    const pair = intersectCircles(circles[0], circles[1]);
    if (!pair) return null;
    let best = null;
    for (const p of pair) {
      const gap = Math.max.apply(null, circles.map((c) => Math.abs(dist(p, c.c) - c.r)));
      if (!best || gap < best.gap) best = { point: p, gap: gap };
    }
    return best;
  }

  /** The six circles, the applet's V/W dots, and the honest common points. */
  function geometry(state) {
    if (!state) return null;
    const A = state.A, B = state.B;
    const circlesA = [0, 1, 2].map((i) =>
      getCircle(B[(i + 1) % 3], B[(i + 2) % 3], A[i]));
    const circlesB = [0, 1, 2].map((i) =>
      getCircle(A[(i + 1) % 3], A[(i + 2) % 3], B[i]));
    const V = circlesA.every(Boolean) ? crossCircles(circlesA) : null;
    const W = V && circlesB.every(Boolean) ? crossCircles(circlesB) : null;
    const concurA = circlesA.every(Boolean) ? commonPoint(circlesA) : null;
    const concurB = circlesB.every(Boolean) ? commonPoint(circlesB) : null;
    return {
      A: A, B: B, circlesA: circlesA, circlesB: circlesB,
      V: V, W: W, concurA: concurA, concurB: concurB,
    };
  }

  /** Deterministic search for a drawing where both triples truly concur and
   * the applet's yellow dots land on the true points, for the demo button.
   * The applet had no such button; this is a way to reach its interesting
   * configuration, not a change to the theorem. */
  function makeConcur(state) {
    const B0 = state && state.B ? state.B : HOME.B;
    const v = point(
      (B0[0].x + B0[1].x + B0[2].x) / 3,
      (B0[0].y + B0[1].y + B0[2].y) / 3,
    );
    const rings = [0.38, 0.55, 0.7, 0.8];
    const spreads = [0.35, 0.7, 1.2, -0.6, -1.1];
    for (let attempt = 0; attempt < rings.length * spreads.length; attempt++) {
      const ring = RADIUS * rings[attempt % rings.length];
      const spread = spreads[Math.floor(attempt / rings.length)];
      const B = [0, 1, 2].map((i) => polar(v, ring, TWO_PI_THIRDS * i + 0.15));
      const ca = [0, 1, 2].map((i) => getCircle(v, B[(i + 1) % 3], B[(i + 2) % 3]));
      if (ca.some((c) => !c)) continue;
      const A = [0, 1, 2].map((i) => {
        const away = Math.atan2(v.y - ca[i].c.y, v.x - ca[i].c.x) + Math.PI;
        return polar(ca[i].c, ca[i].r, away + spread * (i - 1));
      });
      if ([].concat(A, B).some((p) => dist(p, v) < 12)) continue;
      const s = start({ A: A, B: B, explored: true });
      const g = geometry(s);
      if (!g.concurA || !g.concurB || g.concurA.gap > 1e-4 || g.concurB.gap > 1e-4) continue;
      if (dist(g.concurA.point, v) > 1e-4) continue;
      if (!g.V || dist(g.V, v) > 1) continue;
      if (!g.W || !g.concurB || dist(g.W, g.concurB.point) > 1) continue;
      if (g.W.x < PAD + 15 || g.W.x > VIEW.width - PAD - 15
          || g.W.y < PAD + 15 || g.W.y > VIEW.height - PAD - 15) continue;
      return s;
    }
    return start(state);
  }

  /* An illustration, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g || g.circlesA.some((c) => !c) || g.circlesB.some((c) => !c)) {
      return "Move the points until all six circles can be drawn.";
    }
    if (g.V && g.W) {
      return "The three red circles share V, and the three purple circles share W.";
    }
    if (g.V) return "The red circles share V. Slide the purple points to bring the purple circles together.";
    return "Slide the six points. When the three red circles share one spot, the purple ones will too.";
  }

  return {
    VIEW: VIEW, CENTER: CENTER, RADIUS: RADIUS, HOME: HOME, PAD: PAD,
    CROSS_TOL: CROSS_TOL, TWO_PI_THIRDS: TWO_PI_THIRDS, OFFSET: OFFSET,
    point: point, add: add, sub: sub, dist: dist, polar: polar,
    clampPoint: clampPoint, start: start, reset: reset, movePoint: movePoint,
    intersectLines: intersectLines, circumcenter: circumcenter, getCircle: getCircle,
    intersectCirclesX: intersectCirclesX, intersectCirclesY: intersectCirclesY,
    intersectCircles: intersectCircles, isConcyclic: isConcyclic,
    crossCircles: crossCircles, commonPoint: commonPoint, geometry: geometry,
    makeConcur: makeConcur, result: result, describe: describe,
  };
})();
