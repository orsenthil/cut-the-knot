"use strict";

/*
 * Nine Point Bradley — the illustration on Bogomolny's "Fermat point and
 * 9-point Centers" page, drawn from C. Bradley's The Fermat Point Configuration
 * (Math Gazette 2008, pp. 214–222). Let F be the Fermat point of ABC (the
 * intersection of the cevians to the apices of the Napoleon triangles). For
 * each triangle made from F and two corners, take its nine-point centre T and
 * its centroid G. The page claims: the three Euler lines T–G are parallel to
 * the cevians from the omitted corner, they meet at the centroid of ABC,
 * the three T points form an equilateral triangle, and F, the centroid and
 * the three T points lie on one circle with FG as a diameter.
 *
 * This is a different theorem from the ordinary nine-point circle: there we
 * take the nine midpoints/feet of *one* triangle; here we take three different
 * nine-point circles built with F and study the circle through their centres.
 *
 * The arithmetic follows NinePointBradleyCanvas.Compute from the applet's
 * bytecode, including GeoSDoub.Rotate, GeoSDoub.Intersect with its |det| < 1
 * guard, GeoSDoub.FindCircumcenter and the applet's radius
 * (d(O,p) + d(O,q) + d(O,r)) / 3. The only deliberate change is that every
 * redraw recomputes everything; the applet kept stale drawings when a corner
 * had not moved far, which is a painting optimization, not the theorem.
 *
 * This file is logic only: no document, no window, no storage. It defines one
 * global, NinePointBradleyCore. Positions are plain data and the functions
 * never change the position they are given.
 */
const NinePointBradleyCore = (() => {
  /** The applet's literal rotation constant (60 degrees, as a Java double). */
  const TURN = 1.0471975511965976;
  /** The applet's init(): a 480x360 drawing area, with Java int division. */
  const WIDTH = 480;
  const HEIGHT = 360;
  const START = {
    A: { x: Math.trunc((WIDTH * 12) / 13), y: Math.trunc((HEIGHT * 4) / 5) },
    B: { x: Math.trunc(WIDTH / 15), y: Math.trunc(HEIGHT / 14) },
    C: { x: Math.trunc(WIDTH / 12), y: Math.trunc((HEIGHT * 9) / 10) },
  };

  const point = (x, y) => ({ x: x, y: y });
  const copy = (p) => point(p.x, p.y);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const midpoint3 = (p, q, r) => point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const crossVec = (a, b) => a.x * b.y - a.y * b.x;
  const dotVec = (a, b) => a.x * b.x + a.y * b.y;
  const sub = (a, b) => point(a.x - b.x, a.y - b.y);
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.Rotate(P, Q, theta, s): turn Q around P by s * theta. */
  function rotate(p, q, theta, s) {
    const c = Math.cos(theta), n = Math.sin(theta);
    const dx = q.x - p.x, dy = q.y - p.y;
    return point(p.x + c * dx - s * n * dy, p.y + s * n * dx + c * dy);
  }

  /** GeoSDoub.Intersect: NaN for parallel lines (the applet's |det| < 1). */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.FindCircumcenter: intersection of two perpendicular bisectors. */
  function circumcenter(p, q, r) {
    const m1 = midpoint(p, q), m2 = midpoint(q, r);
    const v1 = point(m1.x + q.y - p.y, m1.y - (q.x - p.x));
    const v2 = point(m2.x + r.y - q.y, m2.y - (r.x - q.x));
    return intersect(m1, v1, m2, v2);
  }

  /** The applet's GetCircle(): centre plus the average of three distances. */
  function circleFrom(p, q, r) {
    const center = circumcenter(p, q, r);
    const radius = (distance(center, p) + distance(center, q) + distance(center, r)) / 3;
    return { center: center, radius: radius };
  }

  /** The ordinary angle at o between a and b, in radians. */
  function angle(a, o, b) {
    const u = distance(o, a), v = distance(o, b), w = distance(a, b);
    if (!u || !v || !w) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, (u * u + v * v - w * w) / (2 * u * v))));
  }

  /** The position a visitor starts from, or one supplied point-for-point. */
  function start(options) {
    const o = options || {};
    let A, B, C;
    if (o.points) {
      A = copy(o.points.A); B = copy(o.points.B); C = copy(o.points.C);
    } else {
      /* init() uses the canvas size and Java integer division throughout. */
      const w = o.width === undefined ? WIDTH : Math.trunc(o.width);
      const h = o.height === undefined ? HEIGHT : Math.trunc(o.height);
      A = point(Math.trunc((w * 12) / 13), Math.trunc((h * 4) / 5));
      B = point(Math.trunc(w / 15), Math.trunc(h / 14));
      C = point(Math.trunc(w / 12), Math.trunc((h * 9) / 10));
    }
    return {
      A: A, B: B, C: C,
      showNames: o.showNames === undefined ? true : Boolean(o.showNames),
      showPremise: Boolean(o.showPremise),
      showStatement: Boolean(o.showStatement),
    };
  }

  /** Move one corner. `name` is "A", "B" or "C"; the old position is kept. */
  function withPoint(pos, name, p) {
    const next = start({
      points: { A: pos.A, B: pos.B, C: pos.C },
      showNames: pos.showNames, showPremise: pos.showPremise,
      showStatement: pos.showStatement,
    });
    next[name] = copy(p);
    return next;
  }

  /** Set the applet's three checkboxes; the corners are kept. */
  function withOptions(pos, options) {
    const o = options || {};
    const pick = (key) => (o[key] === undefined ? pos[key] : Boolean(o[key]));
    return start({
      points: { A: pos.A, B: pos.B, C: pos.C },
      showNames: pick("showNames"), showPremise: pick("showPremise"),
      showStatement: pick("showStatement"),
    });
  }

  /**
   * Every point Compute() makes. Ap[i] is the apex of the equilateral
   * triangle on the side opposite A[i]; M[i] is that side's midpoint; N[i]
   * is the midpoint of F A[i]; G[i] is the centroid of the triangle made by F
   * and the side opposite A[i]; T[i] is its nine-point circle; Euler[i] is
   * the line through T[i]'s centre and G[i]; Gr is the centroid of ABC.
   */
  function measure(pos) {
    const A = [pos.A, pos.B, pos.C];
    const Ap = [], M = [], N = [], G = [], T = [], Euler = [];
    let i, j, k;

    for (i = 0; i < 3; i++) {
      j = (i + 1) % 3;
      k = (i + 2) % 3;
      Ap[i] = rotate(A[j], A[k], TURN, 1);
    }
    const F = midpoint3(
      intersect(A[0], Ap[0], A[1], Ap[1]),
      intersect(A[1], Ap[1], A[2], Ap[2]),
      intersect(A[2], Ap[2], A[0], Ap[0]),
    );
    for (i = 0; i < 3; i++) {
      j = (i + 1) % 3;
      k = (i + 2) % 3;
      M[i] = midpoint(A[j], A[k]);
      N[i] = midpoint(F, A[i]);
      G[i] = midpoint3(F, A[j], A[k]);
    }
    const Gr = midpoint3(
      intersect(A[0], M[0], A[1], M[1]),
      intersect(A[1], M[1], A[2], M[2]),
      intersect(A[2], M[2], A[0], M[0]),
    );
    for (i = 0; i < 3; i++) {
      j = (i + 1) % 3;
      k = (i + 2) % 3;
      T[i] = circleFrom(M[i], N[j], N[k]);
      Euler[i] = { p: T[i].center, q: G[i] };
    }
    const Circle = circleFrom(T[0].center, T[1].center, T[2].center);
    return { A: A, Ap: Ap, F: F, Gr: Gr, M: M, N: N, G: G, T: T, Euler: Euler, Circle: Circle };
  }

  /**
   * The page's four claims, plus the two intermediate facts from its proof.
   * Every residual is divided by a length (or an area) so it is scale-free.
   */
  function claims(pos) {
    const m = measure(pos);
    const scale = Math.max(distance(m.A[0], m.A[1]), distance(m.A[1], m.A[2]), distance(m.A[2], m.A[0]));
    const usable = scale > 0 &&
      Math.abs(cross(m.A[0], m.A[1], m.A[2])) > 1e-6 * scale * scale &&
      [m.F, m.Gr, m.Circle.center].every(finite) &&
      m.Ap.every(finite) && m.M.every(finite) && m.N.every(finite) && m.G.every(finite) &&
      m.T.every((c) => finite(c.center) && Number.isFinite(c.radius));

    const parallel = [0, 1, 2].map((i) =>
      Math.abs(crossVec(sub(m.A[i], m.F), sub(m.G[i], m.T[i].center))) / (scale * scale));
    const throughG = [0, 1, 2].map((i) =>
      Math.abs(cross(m.Gr, m.T[i].center, m.G[i])) / (scale * scale));
    const sides = [distance(m.T[0].center, m.T[1].center),
      distance(m.T[1].center, m.T[2].center), distance(m.T[2].center, m.T[0].center)];
    const equilateral = (Math.max(...sides) - Math.min(...sides)) / scale;
    const center = midpoint(m.F, m.Gr);
    const radius = distance(m.F, m.Gr) / 2;
    const concyclic = [0, 1, 2].map((i) => Math.abs(distance(m.T[i].center, center) - radius) / scale);
    const feet = [0, 1, 2].map((i) =>
      Math.abs(dotVec(sub(m.T[i].center, m.F), sub(m.A[i], m.F))) / (scale * scale));
    const fAngles = [angle(m.A[0], m.F, m.A[1]), angle(m.A[1], m.F, m.A[2]), angle(m.A[2], m.F, m.A[0])];
    const cornerAngles = [angle(m.A[1], m.A[0], m.A[2]), angle(m.A[2], m.A[1], m.A[0]), angle(m.A[0], m.A[2], m.A[1])];
    return {
      usable: usable,
      parallel: parallel, throughG: throughG, equilateral: equilateral,
      concyclic: concyclic, feet: feet, fAngles: fAngles, cornerAngles: cornerAngles,
      circleCenter: center, circleRadius: radius,
      /* The page's four claims and the perpendicular-foot step of its proof. */
      eulerParallel: parallel.every((v) => v <= 1e-9),
      eulerConcurrent: throughG.every((v) => v <= 1e-9),
      tEquilateral: equilateral <= 1e-9,
      fiveConcyclic: concyclic.every((v) => v <= 1e-9),
      feetOfPerpendiculars: feet.every((v) => v <= 1e-9),
      /* F is the distance-minimising Fermat point only below 120 degrees. */
      isFermat: fAngles.every((a) => Math.abs(a - (2 * Math.PI) / 3) <= 1e-7),
    };
  }

  /** An illustration has no win, loss or finished round. */
  function result(pos) {
    return null;
  }

  return {
    TURN: TURN, WIDTH: WIDTH, HEIGHT: HEIGHT, START: START,
    point: point, copy: copy, distance: distance, midpoint: midpoint,
    midpoint3: midpoint3, cross: cross, crossVec: crossVec, dotVec: dotVec,
    sub: sub, finite: finite, rotate: rotate, intersect: intersect,
    circumcenter: circumcenter, circleFrom: circleFrom, angle: angle,
    start: start, withPoint: withPoint, withOptions: withOptions,
    measure: measure, claims: claims, result: result,
  };
})();
