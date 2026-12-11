"use strict";

/*
 * Limaçon — Alexander Bogomolny's applet Limacon.
 *
 * Four straight lines, each through two draggable dots. Taken three at a
 * time they make four triangles, and the four circles around those triangles
 * all pass through one point M (Miquel's theorem). Their four centres lie on
 * a fifth circle, which also passes through M (Johnson's circle). The curve
 * the applet draws is a limaçon, here always a cardioid: a point moving on a
 * circle under a quadratic map z(t) = a + b t + c t^2. Its cusp is M and it
 * touches all four triangle circles.
 *
 * The one idea the code relies on: every line is summarised by the reflection
 * R of the origin in it, and by w = conj(R)/R, a point of the unit circle that
 * remembers only the line's direction. The three complex coefficients are
 * then Lagrange-style sums  K_k = sum_i R_i w_i^(n-k) / P'(w_i)  with
 * P(w) = prod (w - w_i)  (LimaconCanvas.Coef and Products), and the applet
 * draws z(t) = K0 - 2 K1 t + K2 t^2 for t on the unit circle.
 *
 * That curve is a cardioid: |K1| = |K2| is the radius of Johnson's circle,
 * K0 is its centre, and the cusp is exactly the Miquel point M. It touches
 * all four triangle circles, which porting/check-limacon.mjs checks.
 *
 * This file is geometry only: no document, no window, no storage. It defines
 * one global, LimaconCore, so the page loads it with a plain <script> and
 * porting/check-limacon.mjs loads it in Node. The position is plain data, so
 * it can be saved and handed to the tutor as it is.
 */
const LimaconCore = (() => {
  /* The applet's getParameterInfo says 400x250 is the optimal canvas. */
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const N_LINES = 4;
  const SAMPLES = 240;          // points of the drawn curve

  /* LimaconCanvas.POINTS: four lines, two dots each. */
  const POINTS = [
    [80, 10], [50, -10],
    [90, 10], [10, -10],
    [10, 25], [-10, 70],
    [10, 50], [-10, 40],
  ];

  /* A point and a complex number are both {x, y}; these are the DoubComplex
   * operations the applet uses, written out. */
  const point = (x, y) => ({ x: x, y: y });
  const add = (a, b) => point(a.x + b.x, a.y + b.y);
  const sub = (a, b) => point(a.x - b.x, a.y - b.y);
  const mul = (a, b) => point(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  const div = (a, b) => {
    const d = b.x * b.x + b.y * b.y;
    return point((a.x * b.x + a.y * b.y) / d, (a.y * b.x - a.x * b.y) / d);
  };
  const conj = (a) => point(a.x, -a.y);
  const times = (a, k) => point(a.x * k, a.y * k);
  const abs = (a) => Math.hypot(a.x, a.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /* Java's integer division, which Reset() relies on (25 * 250 / 100 is 62). */
  const jdiv = (a, b) => Math.trunc(a / b);

  /* LimaconCanvas.PointIsEligible keeps a dot on the canvas: x in (2, width),
   * y in (0, height - 2). Clamping does the same job for a port. */
  function clampToView(p) {
    return point(
      Math.min(Math.max(p.x, VIEW.x + 2), VIEW.x + VIEW.width),
      Math.min(Math.max(p.y, VIEW.y), VIEW.y + VIEW.height - 2),
    );
  }

  /** The position a fresh picture starts from: LimaconCanvas.Reset(). */
  function start() {
    const points = [];
    for (let i = 0; i < N_LINES; i++) {
      const a = POINTS[2 * i], b = POINTS[2 * i + 1];
      if (i < N_LINES / 2) {
        /* The applet scales the y of these two dots by the canvas WIDTH; for a
         * landscape canvas that puts them below it, out of reach. The port uses
         * the height, so all eight dots can be grabbed. */
        points.push(point(jdiv(VIEW.width * a[0], 100), a[1] > 0 ? a[1] : VIEW.height + a[1]));
        points.push(point(jdiv(VIEW.width * b[0], 100), b[1] > 0 ? b[1] : VIEW.height + b[1]));
      } else {
        points.push(point(a[0] > 0 ? a[0] : VIEW.width + a[0], jdiv(a[1] * VIEW.height, 100)));
        points.push(point(b[0] > 0 ? b[0] : VIEW.width + b[0], jdiv(b[1] * VIEW.height, 100)));
      }
    }
    return { points: points, explored: false };
  }

  /** Reset restores the opening dots and keeps whether the picture was seen. */
  function reset(state) {
    const s = start();
    s.explored = !!(state && state.explored);
    return s;
  }

  /** Dragging dot `index` to p; unknown dots and missing points are refused. */
  function movePoint(state, index, p) {
    if (!Number.isInteger(index) || index < 0 || index >= state.points.length || !p) return state;
    const points = state.points.slice();
    points[index] = clampToView(point(p.x, p.y));
    return { points: points, explored: true };
  }

  /** The four lines, each as its pair of dots. */
  function lines(state) {
    const out = [];
    for (let i = 0; i < N_LINES; i++) out.push([state.points[2 * i], state.points[2 * i + 1]]);
    return out;
  }

  /**
   * DoubLine.ComputeReflection: the reflection of the origin in the line ab.
   * The applet treats any line less than one unit from vertical as vertical;
   * that shortcut is kept, since the port follows the applet here.
   */
  function reflectionOfOrigin(a, b) {
    if (Math.abs(a.x - b.x) < 1) return point(2 * a.x, 0);
    const v = sub(b, a);
    const t = -((a.x * v.x + a.y * v.y) / (v.x * v.x + v.y * v.y));
    return point(2 * (a.x + t * v.x), 2 * (a.y + t * v.y));
  }

  /**
   * GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint): where the
   * lines p1p2 and q1q2 meet. The applet gives up when the determinant is
   * below 1, which only happens for nearly parallel lines; null is the port's
   * "no point" (the applet's is (NaN, NaN)).
   */
  function intersectLines(p1, p2, q1, q2) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = q1.y - q2.y, b2 = q2.x - q1.x, c2 = q1.x * q2.y - q1.y * q2.x;
    const den = a1 * b2 - a2 * b1;
    if (!Number.isFinite(den) || Math.abs(den) < 1) return null;
    return point((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
  }

  /** GeoSDoub.FindCircumcenter: the two perpendicular bisectors meet. */
  function circumcircle(a, b, c) {
    const m1 = point((a.x + b.x) / 2, (a.y + b.y) / 2);
    const m2 = point((b.x + c.x) / 2, (b.y + c.y) / 2);
    const o = intersectLines(
      m1, point(m1.x + (a.y - b.y), m1.y - (a.x - b.x)),
      m2, point(m2.x + (b.y - c.y), m2.y - (b.x - c.x)),
    );
    if (!o) return null;
    return { c: o, r: dist(o, a) };
  }

  /** The 0, 1 or 2 points shared by two circles. */
  function intersectCircles(c1, c2) {
    const d = dist(c1.c, c2.c);
    if (!Number.isFinite(d) || d < 1e-12 || d > c1.r + c2.r || d < Math.abs(c1.r - c2.r)) return [];
    const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, c1.r * c1.r - a * a));
    const ux = (c2.c.x - c1.c.x) / d, uy = (c2.c.y - c1.c.y) / d;
    const base = point(c1.c.x + a * ux, c1.c.y + a * uy);
    return [point(base.x - h * uy, base.y + h * ux), point(base.x + h * uy, base.y - h * ux)];
  }

  /**
   * The applet's complex coefficients, LimaconCanvas.DoDrawLimacon: for each
   * line its reflection R of the origin and w = conj(R)/R, then
   * K_k = sum_i R_i w_i^(n-k) / prod_{j!=i} (w_i - w_j).  Null when a dot
   * makes two lines parallel (the applet divides by zero there).
   */
  function coefficients(ls) {
    const n = ls.length;
    const refl = ls.map((l) => reflectionOfOrigin(l[0], l[1]));
    if (!refl.every((z) => abs(z) > 1e-12)) return null;
    const w = refl.map((z) => div(conj(z), z));
    const denom = w.map((wi, i) => {
      let pr = point(1, 0);
      for (let j = 0; j < n; j++) if (j !== i) pr = mul(pr, sub(wi, w[j]));
      return pr;
    });
    if (!denom.every((d) => abs(d) > 1e-9)) return null;
    const K = [];
    for (let k = 1; k <= 3; k++) {
      let sum = point(0, 0);
      for (let i = 0; i < n; i++) {
        let pw = point(1, 0);
        for (let e = 0; e < n - k; e++) pw = mul(pw, w[i]);
        sum = add(sum, div(mul(refl[i], pw), denom[i]));
      }
      if (!Number.isFinite(sum.x) || !Number.isFinite(sum.y)) return null;
      K.push(sum);
    }
    return K;
  }

  /** The cardioid the applet draws: z(t) = K0 - 2 K1 t + K2 t^2. */
  function cardioid(K) {
    if (!K) return null;
    const card = { a: K[0], b: times(K[1], -2), c: K[2] };
    card.cusp = cuspOf(card);
    return card;
  }

  /** The cusp of z(t) = a + b t + c t^2: where the derivative vanishes. */
  function cuspOf(card) {
    return sub(card.a, div(mul(card.b, card.b), times(card.c, 4)));
  }

  /** A point of z(t) = a + b t + c t^2 for t on the unit circle. */
  function cardioidPoint(card, t) {
    return add(add(card.a, mul(card.b, t)), mul(card.c, mul(t, t)));
  }

  /** The drawn curve as a closed polyline. */
  function cardioidPath(card, steps) {
    const n = steps || SAMPLES;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const th = (2 * Math.PI * i) / n;
      pts.push(cardioidPoint(card, point(Math.cos(th), Math.sin(th))));
    }
    return pts;
  }

  /**
   * Everything the page draws from a position, in one record: the four lines,
   * the four triangle circles, Johnson's circle through their centres, the
   * Miquel point M and the cardioid with its cusp at M. Fields are null or
   * empty when the lines are too nearly parallel to meet.
   */
  function geometry(state) {
    const ls = lines(state);
    const g = { lines: ls, circles: [], johnson: null, miquel: null, coefficients: null, cardioid: null };
    const circles = [];
    for (let i = 0; i < N_LINES; i++) {
      const tri = ls.filter((_, j) => j !== i);
      const a = intersectLines(tri[0][0], tri[0][1], tri[1][0], tri[1][1]);
      const b = intersectLines(tri[1][0], tri[1][1], tri[2][0], tri[2][1]);
      const c = intersectLines(tri[2][0], tri[2][1], tri[0][0], tri[0][1]);
      if (!a || !b || !c) return g;
      const circle = circumcircle(a, b, c);
      if (!circle) return g;
      circles.push(circle);
    }
    g.circles = circles;
    g.johnson = circumcircle(g.circles[0].c, g.circles[1].c, g.circles[2].c);
    /* Circles 0 and 1 share the vertex of lines 3 and 4; M is the other meeting. */
    const shared = intersectLines(ls[2][0], ls[2][1], ls[3][0], ls[3][1]);
    const pair = intersectCircles(g.circles[0], g.circles[1]);
    if (pair.length === 2) {
      g.miquel = dist(pair[0], shared) <= dist(pair[1], shared) ? pair[1] : pair[0];
    } else if (pair.length === 1) {
      g.miquel = pair[0];
    }
    g.coefficients = coefficients(ls);
    g.cardioid = cardioid(g.coefficients);
    return g;
  }

  /** A sentence for the status line. */
  function describe(state) {
    if (!state || !state.points) return "";
    if (!state.explored) return "Drag any dot: the four lines, the four circles and the curve all follow it.";
    return "The four circles still meet at M, and the curve still touches every one of them.";
  }

  return {
    VIEW: VIEW,
    N_LINES: N_LINES,
    SAMPLES: SAMPLES,
    POINTS: POINTS,
    start: start,
    reset: reset,
    movePoint: movePoint,
    clampToView: clampToView,
    lines: lines,
    reflectionOfOrigin: reflectionOfOrigin,
    intersectLines: intersectLines,
    circumcircle: circumcircle,
    intersectCircles: intersectCircles,
    coefficients: coefficients,
    cardioid: cardioid,
    cuspOf: cuspOf,
    cardioidPoint: cardioidPoint,
    cardioidPath: cardioidPath,
    geometry: geometry,
    describe: describe,
  };
})();
