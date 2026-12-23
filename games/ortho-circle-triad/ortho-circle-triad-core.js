"use strict";

/*
 * Ortho Circle Triad — the geometry behind Bogomolny's applet of Quang Tuan
 * Bui's theorem. In a triangle ABC with orthocenter H, mirror each vertex in
 * the two altitudes through the other vertices. The circumcircles of
 * A·Cb·Bc, B·Ac·Ca and C·Ba·Ab are congruent. The reason is that the mirror
 * images X, Y, Z of the circumcenter O in the three altitudes are the
 * circumcenters of the reflected copies of ABC, that H is equidistant from
 * O, X, Y, Z, and that the three circles are congruent to that common circle.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, OrthoCircleTriadCore, so the page loads it
 * with a plain <script> and porting/check-ortho-circle-triad.mjs loads it in
 * Node. Positions are plain data; every function returns new objects.
 */
const OrthoCircleTriadCore = (() => {
  const EPS = 1e-9;

  /* The applet's four checkboxes; only names starts checked (parameter 1). */
  const OPTION_KEYS = ["names", "altitudes", "circumcircles", "triangles"];
  const DEFAULT_OPTIONS = {
    names: true, altitudes: false, circumcircles: false, triangles: false,
  };

  function options(given) {
    const out = { ...DEFAULT_OPTIONS };
    if (given) for (const key of OPTION_KEYS) if (key in given) out[key] = Boolean(given[key]);
    return out;
  }

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDistance = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const dot = (u, v) => u.x * v.x + u.y * v.y;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const same = (p, q, tol) => finite(p) && finite(q)
    && Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;

  /** The applet's init() gives A=(w/2, h/5), B=(w/3, 2h/3), C=(3w/4, 2h/3). */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return { A: { ...o.points.A }, B: { ...o.points.B }, C: { ...o.points.C } };
    }
    const w = o.width === undefined ? 400 : o.width;
    const h = o.height === undefined ? 300 : o.height;
    return {
      A: { x: w / 2, y: h / 5 },
      B: { x: w / 3, y: (2 * h) / 3 },
      C: { x: (3 * w) / 4, y: (2 * h) / 3 },
    };
  }

  function sides(s) {
    return { a: distance(s.B, s.C), b: distance(s.C, s.A), c: distance(s.A, s.B) };
  }

  function doubleArea(s) {
    return Math.abs(cross(s.A, s.B, s.C));
  }

  function isDegenerate(s) {
    if (!s || !finite(s.A) || !finite(s.B) || !finite(s.C)) return true;
    const l = sides(s);
    const scale = Math.max(l.a, l.b, l.c);
    return scale < EPS || doubleArea(s) < 1e-9 * scale * scale;
  }

  /*
   * GeoSDoub.NearestPoint(p, x, y): the projection of p onto the infinite line
   * xy. The applet returns p itself when x is within sqrt(0.1) of p; that
   * guard only matters for almost-coincident points, so the core omits it.
   * A degenerate line has no applet answer (NaN); here we mirror about x so
   * the diagram degrades gracefully at a right triangle (H is then a vertex).
   */
  function nearestPoint(p, x, y) {
    const d = sub(y, x);
    const len2 = dot(d, d);
    if (len2 <= EPS * EPS) return { x: x.x, y: x.y };
    const t = dot(sub(p, x), d) / len2;
    return { x: x.x + t * d.x, y: x.y + t * d.y };
  }

  /** Reflect p in the line xy, as the applet's ReflectPointInLine does. */
  function reflect(p, x, y) {
    const foot = nearestPoint(p, x, y);
    return { x: 2 * foot.x - p.x, y: 2 * foot.y - p.y };
  }

  /* GeoSDoub.Intersect on two lines, with a relative rather than the applet's
     fixed |det| < 1 cut-off (which fails for very small triangles). */
  function lineIntersection(p1, p2, p3, p4) {
    const d1 = sub(p2, p1), d2 = sub(p4, p3);
    const det = d1.x * d2.y - d1.y * d2.x;
    const scale = Math.max(Math.hypot(d1.x, d1.y) * Math.hypot(d2.x, d2.y), EPS * EPS);
    if (!Number.isFinite(det) || Math.abs(det) <= EPS * scale) return null;
    const w = sub(p3, p1);
    const t = (w.x * d2.y - w.y * d2.x) / det;
    return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
  }

  /*
   * The applet's GetCircle: GeoSDoub.FindCircumcenter (the two perpendicular
   * bisectors, intersected by GeoSDoub.Intersect) and a radius that is the
   * mean of the three distances to the vertices.
   */
  function circumcircle(p, q, r) {
    if (!p || !q || !r) return null;
    const a1 = q.x - p.x, b1 = q.y - p.y;
    const c1 = (q.x * q.x + q.y * q.y - p.x * p.x - p.y * p.y) / 2;
    const a2 = r.x - q.x, b2 = r.y - q.y;
    const c2 = (r.x * r.x + r.y * r.y - q.x * q.x - q.y * q.y) / 2;
    const det = a1 * b2 - a2 * b1;
    const scale = Math.max(distance(p, q), distance(q, r), distance(r, p));
    if (!(scale > EPS) || !Number.isFinite(det) || Math.abs(det) <= EPS * scale * scale) return null;
    const center = {
      x: (c1 * b2 - c2 * b1) / det,
      y: (a1 * c2 - a2 * c1) / det,
    };
    const radius = (distance(center, p) + distance(center, q) + distance(center, r)) / 3;
    if (!Number.isFinite(radius) || !finite(center)) return null;
    return { center, radius };
  }

  /** The applet's Orthocenter(): three altitude feet, three intersections,
      then their barycenter. */
  function orthocenter(s) {
    if (isDegenerate(s)) return null;
    const Ha = nearestPoint(s.A, s.B, s.C);
    const Hb = nearestPoint(s.B, s.C, s.A);
    const Hc = nearestPoint(s.C, s.A, s.B);
    const cuts = [
      lineIntersection(s.A, Ha, s.B, Hb),
      lineIntersection(s.B, Hb, s.C, Hc),
      lineIntersection(s.C, Hc, s.A, Ha),
    ].filter(finite);
    if (!cuts.length) return null;
    const H = {
      x: cuts.reduce((sum, p) => sum + p.x, 0) / cuts.length,
      y: cuts.reduce((sum, p) => sum + p.y, 0) / cuts.length,
    };
    return { point: H, feet: { Ha, Hb, Hc }, cuts };
  }

  /** Everything the applet's Compute() builds, in its own order. */
  function compute(s) {
    if (isDegenerate(s)) return { valid: false, A: s.A, B: s.B, C: s.C };
    const abc = circumcircle(s.A, s.B, s.C);
    const ortho = orthocenter(s);
    if (!abc || !ortho) return { valid: false, A: s.A, B: s.B, C: s.C };
    const O = abc.center, R = abc.radius, H = ortho.point;

    const Ab = reflect(s.A, s.B, H);
    const Ac = reflect(s.A, s.C, H);
    const Ba = reflect(s.B, s.A, H);
    const Bc = reflect(s.B, s.C, H);
    const Ca = reflect(s.C, s.A, H);
    const Cb = reflect(s.C, s.B, H);

    const X = reflect(O, s.A, H);
    const Y = reflect(O, s.B, H);
    const Z = reflect(O, s.C, H);

    const circleA = circumcircle(s.A, Cb, Bc);
    const circleB = circumcircle(s.B, Ac, Ca);
    const circleC = circumcircle(s.C, Ba, Ab);
    const circleH = finite(X) && finite(Y) && finite(Z) ? circumcircle(X, Y, Z) : null;
    /* The applet draws a triad circle only when both its new points are more
       than 1 board unit from the vertex; the math does not need that guard. */
    const guarded = (p, q, r) =>
      distance(p, q) > 1 && distance(p, r) > 1 ? circumcircle(p, q, r) : null;
    const drawn = {
      A: guarded(s.A, Cb, Bc), B: guarded(s.B, Ac, Ca), C: guarded(s.C, Ba, Ab),
    };

    return {
      valid: true, A: s.A, B: s.B, C: s.C,
      O, R, abc, H, feet: ortho.feet,
      reflected: { Ab, Ac, Ba, Bc, Ca, Cb },
      X, Y, Z,
      reflectedCircles: {
        X: finite(X) ? { center: X, radius: R } : null,
        Y: finite(Y) ? { center: Y, radius: R } : null,
        Z: finite(Z) ? { center: Z, radius: R } : null,
      },
      circles: { A: circleA, B: circleB, C: circleC, H: circleH },
      drawn,
      /* Auxiliary points can collapse at a right triangle, where H is a
         vertex and the mirror line through H has no direction. */
      auxiliary: finite(X) && finite(Y) && finite(Z),
    };
  }

  /*
   * Every statement on the article, checked at one triangle with tolerances
   * relative to the circumradius. `auxiliary` says whether the proof's X, Y,
   * Z construction exists at all; the headline claim does not need it.
   */
  function claims(s) {
    const d = compute(s);
    const no = {
      circumcenter: false, altitudeFeet: false, reflections: false,
      headline: false, radiusIsHO: false, HOequalsHXHYHZ: false,
      lengthIdentities: false, congruentTriangles: false, auxiliary: false,
    };
    if (!d.valid) return no;
    const tol = 1e-6 * Math.max(d.R, 1);
    const near = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
    const { Ab, Ac, Ba, Bc, Ca, Cb } = d.reflected;
    const { Ha, Hb, Hc } = d.feet;

    /* A reflection keeps each endpoint of its mirror line fixed in distance
       and has its midpoint on that line. */
    const mirrors = [
      [s.A, Ab, s.B, d.H], [s.A, Ac, s.C, d.H],
      [s.B, Ba, s.A, d.H], [s.B, Bc, s.C, d.H],
      [s.C, Ca, s.A, d.H], [s.C, Cb, s.B, d.H],
    ];
    const reflections = mirrors.every(([p, q, x, y]) =>
      near(distance(p, x), distance(q, x)) && near(distance(p, y), distance(q, y))
      && Math.abs(cross(x, y, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })) <= tol * distance(x, y));

    const trio = [d.circles.A, d.circles.B, d.circles.C];
    const headline = trio.every(Boolean) && near(trio[0].radius, trio[1].radius)
      && near(trio[1].radius, trio[2].radius);
    const radiusIsHO = headline && near(trio[0].radius, distance(d.H, d.O));
    const aux = d.auxiliary && Boolean(d.circles.H);
    const HOequalsHXHYHZ = aux && near(distance(d.H, d.O), distance(d.H, d.X))
      && near(distance(d.H, d.O), distance(d.H, d.Y))
      && near(distance(d.H, d.O), distance(d.H, d.Z))
      && near(d.circles.H.radius, distance(d.H, d.O));

    /* The proof's three length identities. */
    const lengthIdentities = aux
      && near(distance(d.O, d.X), distance(s.B, Ca)) && near(distance(d.O, d.X), distance(s.C, Ba))
      && near(distance(d.O, d.Y), distance(s.C, Ab)) && near(distance(d.O, d.Y), distance(s.A, Cb))
      && near(distance(d.O, d.Z), distance(s.A, Bc)) && near(distance(d.O, d.Z), distance(s.B, Ac));

    /* The three triangle congruences: sorted side lengths agree. */
    const sorted = (p, q, r) => [distance(p, q), distance(q, r), distance(r, p)].sort((a, b) => a - b);
    const congruent = (u, v) => u.every((n, i) => near(n, v[i]));
    const congruentTriangles = aux && [
      [sorted(s.A, Cb, Bc), sorted(d.O, d.Y, d.Z)],
      [sorted(s.B, Ac, Ca), sorted(d.O, d.Z, d.X)],
      [sorted(s.C, Ba, Ab), sorted(d.O, d.X, d.Y)],
    ].every(([u, v]) => congruent(u, v));

    return {
      circumcenter: near(distance(d.O, s.A), d.R) && near(distance(d.O, s.B), d.R)
        && near(distance(d.O, s.C), d.R),
      altitudeFeet: Math.abs(cross(s.B, s.C, Ha)) <= tol * distance(s.B, s.C)
        && Math.abs(cross(s.C, s.A, Hb)) <= tol * distance(s.C, s.A)
        && Math.abs(cross(s.A, s.B, Hc)) <= tol * distance(s.A, s.B),
      reflections, headline, radiusIsHO, HOequalsHXHYHZ,
      lengthIdentities, congruentTriangles, auxiliary: aux,
    };
  }

  /** A new position with one corner moved; the other two stay put. */
  function withPoint(s, name, p) {
    const next = { A: { ...s.A }, B: { ...s.B }, C: { ...s.C } };
    if (!next[name]) return next;
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** A mathematical illustration cannot be won or lost. */
  function result(/* state */) {
    return null;
  }

  return {
    OPTION_KEYS, DEFAULT_OPTIONS, options,
    start, withPoint, result,
    distance, sqDistance, cross, dot, sub, finite, isDegenerate, sides, doubleArea,
    nearestPoint, reflect, lineIntersection, circumcircle, orthocenter, compute, claims,
  };
})();
