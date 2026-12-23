"use strict";

/*
 * Two Butterflies 2 — the geometry in Alexander Bogomolny's applet
 * TwoButterflies2 (cut-the-knot.org/Curriculum/Geometry/TwoButterflies2.shtml).
 *
 * Two different circles both pass through A and B, so A and B are where they
 * meet. A blue quadrilateral is inscribed in the blue circle and a red one in
 * the red circle; the order of the vertices is 0-1-3-2 in both, so each is a
 * self-crossing "butterfly". Every side meets the line AB in a dot: four blue
 * dots and four red dots. The applet asks you to overlay the blue and red
 * dots on the black line, and turns its watchful eyes full (and the dots
 * orange) as soon as the first three blue dots each coincide, to within
 * 1.3 pixels, with a different red dot.
 *
 * The theorem behind the picture (Nathan Bowler's observation, quoted on the
 * page) is that the two butterflies need not live on the same circle, as long
 * as both circles pass through A and B: if three of the dots coincide in the
 * order of the sides, the fourth does too, and either butterfly can be
 * rebuilt through any four points of the line AB. Dragging the blue or red
 * extra point B' (BP/BQ here) rebuilds its circle as the circumcircle of
 * A, B and that point, exactly as the applet's UpdateCircle did, and the
 * four rim points are then slid radially onto the new circle.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoButterflies2Core, so the page loads it
 * with a plain <script> and porting/check-two-butterflies-2.mjs loads it in
 * Node. The position is plain data; every function returns a new position
 * and leaves its input alone.
 */
const TwoButterflies2Core = (() => {
  const EPS = 1e-9;

  /* The applet's side order for both quadrilaterals: 0-1, 1-3, 3-2, 2-0. */
  const SIDES = [[0, 1], [1, 3], [3, 2], [2, 0]];

  /* Finished()'s pixel tolerance, from FindMatch in the bytecode. */
  const MATCH_TOL = 1.3;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clone = (p) => ({ x: p.x, y: p.y });
  const cloneAll = (pts) => pts.map(clone);

  /* mulberry32: a small, repeatable stand-in for the applet's Math.random. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /*
   * GeoSDoub.Intersect(P1,P2,P3,P4), transcribed from the shared library's
   * bytecode: write each line as a*x + b*y + c = 0 and divide by the
   * determinant. The applet treats |det| <= 1 as parallel and produces a
   * non-finite point; this port returns null there instead.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) <= 1) return null;
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** GeoSDoub.FindCircumcenter, then GetCircle's average of the three radii. */
  function circumcircle(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    const center = {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
    if (!finite(center)) return null;
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    if (!Number.isFinite(radius) || radius <= EPS) return null;
    return { x: center.x, y: center.y, r: radius };
  }

  /** PlaceOnCircle: slide a point radially onto a circle (the applet's guard). */
  function placeOnCircle(p, circle) {
    const d = dist(p, circle);
    if (d < 0.1) return clone(p);
    const k = circle.r / d;
    return { x: circle.x + k * (p.x - circle.x), y: circle.y + k * (p.y - circle.y) };
  }

  /** RestrictToCircle during a drag: project the dragged point onto the circle. */
  function onCircle(circle, p) {
    const dx = p.x - circle.x, dy = p.y - circle.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return { x: circle.x + circle.r, y: circle.y };
    return { x: circle.x + circle.r * dx / d, y: circle.y + circle.r * dy / d };
  }

  function pointOnCircle(circle, angle) {
    return {
      x: circle.x + circle.r * Math.cos(angle),
      y: circle.y + circle.r * Math.sin(angle),
    };
  }

  /*
   * UpdateCircle(circle, points, X): the new circle is the circumcircle of
   * A, B, X, and every rim point is placed on it radially. A degenerate
   * triangle (A, B, X collinear) has no circumcircle; the applet divided by
   * zero and smeared NaNs over the picture, so this port keeps the old
   * circle and points instead. Returns null in that case.
   */
  function updatedCircle(s, which) {
    const extra = which === "P" ? s.BP : s.BQ;
    const circle = circumcircle(s.A, s.B, extra);
    if (!circle) return null;
    const points = (which === "P" ? s.P : s.Q).map((p) => placeOnCircle(p, circle));
    return { circle, points };
  }

  /**
   * init(), as in the bytecode. The applet size is 400x300 ("400 will do",
   * "300 will do"); the radius is int(min(w,h)/3), the centre (w/2, h/2).
   * The eight rim points start one in each quadrant of the initial circle,
   * at angle (pi/2)*(i + random). A and B start on that circle at
   * (pi/4)*random + 3pi/8 and (pi/4)*random + 11pi/8. BP is the east point
   * of the circle and BQ, the applet's leftover constant 30 units west of
   * the west point, is too; the red circle is then rebuilt as the
   * circumcircle of A, B and BQ and the red points placed on it. The blue
   * circle is left as drawn (A, B and BP all lie on it).
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 300 : o.height;
    const seed = o.seed === undefined ? 7653 : o.seed >>> 0;
    const random = o.random || rng(seed);
    const cx = width / 2, cy = height / 2;
    const radius = Math.trunc(Math.min(width, height) / 3);
    const circleP = { x: cx, y: cy, r: radius };
    const P = [];
    for (let i = 0; i < 4; i++) {
      P.push(pointOnCircle(circleP, (Math.PI / 2) * (i + random())));
    }
    let circleQ = { x: cx, y: cy, r: radius };
    let Q = [];
    for (let i = 0; i < 4; i++) {
      Q.push(pointOnCircle(circleQ, (Math.PI / 2) * (i + random())));
    }
    const A = pointOnCircle(circleP, (Math.PI / 4) * random() + 1.1780972450961724);
    const B = pointOnCircle(circleP, (Math.PI / 4) * random() + 4.319689898685965);
    const BP = { x: cx + radius, y: cy };
    const BQ = { x: cx - radius + 30, y: cy };
    const base = { width, height, seed, A, B, BP, BQ, P, Q, circleP, circleQ };
    const rebuilt = updatedCircle(base, "Q");
    if (rebuilt) {
      base.circleQ = rebuilt.circle;
      base.Q = rebuilt.points;
    }
    return base;
  }

  /**
   * UpdateConfig after a drag, as in the bytecode: dragging A or B rebuilds
   * both circles, dragging BP or BQ rebuilds only its own, and dragging a
   * rim point only slides it along its circle.
   */
  function withPoint(s, name, p) {
    if (!finite(p)) return s;
    const rim = /^(P|Q)([0-3])$/.exec(name);
    if (rim) {
      const key = rim[1];
      const i = Number(rim[2]);
      const circle = key === "P" ? s.circleP : s.circleQ;
      const points = (key === "P" ? s.P : s.Q).slice();
      points[i] = onCircle(circle, p);
      return { ...s, [key]: points };
    }
    if (name === "A" || name === "B") {
      const next = { ...s, [name]: clone(p), P: cloneAll(s.P), Q: cloneAll(s.Q) };
      const blue = updatedCircle(next, "P");
      if (blue) { next.circleP = blue.circle; next.P = blue.points; }
      const red = updatedCircle(next, "Q");
      if (red) { next.circleQ = red.circle; next.Q = red.points; }
      return next;
    }
    if (name === "BP" || name === "BQ") {
      const which = name === "BP" ? "P" : "Q";
      const next = { ...s, [name]: clone(p) };
      const rebuilt = updatedCircle(next, which);
      if (!rebuilt) return next;
      if (which === "P") { next.circleP = rebuilt.circle; next.P = rebuilt.points; }
      else { next.circleQ = rebuilt.circle; next.Q = rebuilt.points; }
      return next;
    }
    return s;
  }

  /** The four points where a quadrilateral's sides meet the line AB. */
  function dotsFor(s, points) {
    return SIDES.map(([i, j]) => intersect(points[i], points[j], s.A, s.B));
  }

  /** The applet's Finished(): greedy matching of the first three blue dots. */
  function appletFinished(dotsP, dotsQ) {
    if (!dotsP[0]) return false;
    if (dotsP.slice(0, 3).some((p) => !p) || dotsQ.some((p) => !p)) return false;
    const pool = dotsQ.slice();
    for (let i = 0; i < 3; i++) {
      const k = pool.findIndex((q) => dist(dotsP[i], q) < MATCH_TOL);
      if (k < 0) return false;
      pool.splice(k, 1);
    }
    return true;
  }

  function measurements(s) {
    const dotsP = dotsFor(s, s.P);
    const dotsQ = dotsFor(s, s.Q);
    const gaps = dotsP.map((p, i) => (p && dotsQ[i] ? dist(p, dotsQ[i]) : NaN));
    return {
      dotsP, dotsQ, gaps,
      defined: dotsP.every(Boolean) && dotsQ.every(Boolean),
      matched: gaps.filter((g) => Number.isFinite(g) && g < MATCH_TOL).length,
      finished: appletFinished(dotsP, dotsQ),
    };
  }

  /** The claims the page makes, measured on this exact position. */
  function claims(s) {
    const m = measurements(s);
    const scale = Math.max(1, s.circleP.r, s.circleQ.r);
    const tol = 1e-6 * scale;
    const onCircleTol = (circle, p) => Math.abs(dist(circle, p) - circle.r) <= tol;
    const throughAB =
      onCircleTol(s.circleP, s.A) && onCircleTol(s.circleP, s.B) &&
      onCircleTol(s.circleQ, s.A) && onCircleTol(s.circleQ, s.B);
    const inscribed =
      s.P.every((p) => onCircleTol(s.circleP, p)) &&
      s.Q.every((p) => onCircleTol(s.circleQ, p));
    return {
      defined: m.defined,
      throughAB,
      inscribed,
      gaps: m.gaps,
      matched: m.matched,
      finished: m.finished,
      /* The theorem's hypothesis, in the order of the sides. */
      firstThreeMatch: m.defined && m.gaps.slice(0, 3).every((g) => g < MATCH_TOL),
      fourthGap: m.gaps[3],
    };
  }

  /**
   * The second intersection with a circle of the line through a point on the
   * circle and a second point: the step that builds a butterfly through
   * given points of the line AB. Null when the line is degenerate or tangent.
   */
  function secondOnCircle(circle, onPt, throughPt) {
    const dx = throughPt.x - onPt.x, dy = throughPt.y - onPt.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = -2 * ((onPt.x - circle.x) * dx + (onPt.y - circle.y) * dy) / len2;
    if (Math.abs(t) < EPS) return null;
    const p = { x: onPt.x + t * dx, y: onPt.y + t * dy };
    return finite(p) ? p : null;
  }

  /**
   * Build the red butterfly through the blue dots: keep Q0, then take each
   * next vertex where the line through the previous vertex and the next blue
   * dot meets the red circle again. Bowler's theorem says the closing side
   * then runs through the fourth blue dot. Returns the four red points in
   * index order [0,1,2,3], or null when a step is degenerate.
   */
  function partnerPoints(s) {
    const m = measurements(s);
    if (!m.defined) return null;
    const dots = m.dotsP;
    const r0 = clone(s.Q[0]);
    const r1 = secondOnCircle(s.circleQ, r0, dots[0]);
    if (!r1) return null;
    const r3 = secondOnCircle(s.circleQ, r1, dots[1]);
    if (!r3) return null;
    const r2 = secondOnCircle(s.circleQ, r3, dots[2]);
    if (!r2) return null;
    return [r0, r1, r2, r3];
  }

  /** A new position whose red butterfly runs through the blue dots. */
  function withPartner(s) {
    const Q = partnerPoints(s);
    if (!Q) return s;
    return { ...s, Q };
  }

  /** What partnerPoints would close on: the fourth dot's gap after matching. */
  function partnerGap(s) {
    const Q = partnerPoints(s);
    if (!Q) return NaN;
    const fourth = intersect(Q[2], Q[0], s.A, s.B);
    const blue = dotsFor(s, s.P)[3];
    return fourth && blue ? dist(fourth, blue) : NaN;
  }

  /** The applet's eyes: the picture is finished when the dots overlay. */
  function result(s) {
    return measurements(s).finished ? "done" : null;
  }

  return {
    EPS, SIDES, MATCH_TOL, dist, finite,
    intersect, circumcircle, placeOnCircle, onCircle, pointOnCircle,
    updatedCircle, start, withPoint, dotsFor, measurements, claims,
    secondOnCircle, partnerPoints, withPartner, partnerGap, result, rng,
  };
})();
