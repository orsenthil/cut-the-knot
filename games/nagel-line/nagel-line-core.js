"use strict";

/*
 * Nagel Line — Alexander Bogomolny's applet NagelLine
 * (https://www.cut-the-knot.org/Curriculum/Geometry/NagelLine.shtml).
 *
 * The page claims: in any triangle ABC the incenter I, centroid G, Spieker
 * center S and Nagel point M are collinear, with IS = SM, IG = 2·GS and
 * MG = 2·IG. This is a different statement from the NagelPoint applet, which
 * only proves that the three cevians through the excircle touch points meet:
 * here the medial triangle DEF and the homothety at G with ratio -1/2 supply
 * the Spieker center and the ratios on the line.
 *
 * Compute() is transcribed from the applet: D, E, F are the midpoints;
 * CircleI and CircleS are GetIncircle(A,B,C) and GetIncircle(D,E,F); P,Q,R
 * are the projections of the three excenters on the opposite sides; Pm,Qm,Rm
 * do the same for DEF; M = Intersect(A,P,B,Q) and G = Intersect(A,D,B,E).
 * The GeoSDoub helpers keep the Java quirks (the |det| < 1 and SqDist < 0.1
 * guards). Draw() always shows the line I-M and the four dots; the eight
 * checkboxes are the applet's "In ABC / In DEF" switches.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, NagelLineCore, and the position is plain data.
 */
const NagelLineCore = (() => {
  /** The applet on the page is declared 500 x 450, with ShowNames = 1. */
  const WIDTH = 500;
  const HEIGHT = 450;
  const GAP = 70;
  const ANGLE = Math.PI / 3;

  const EPS = 1e-9;
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, t) => ({ x: p.x * t, y: p.y * t });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /* ---- GeoSDoub methods, transcribed from the applet's bytecode ---- */

  /** GeoSDoub.ComputeAngle: the angle at p; the clamp only guards rounding. */
  function angleAt(p, q, r) {
    const pq = dist(p, q), pr = dist(p, r);
    if (pq * pr < EPS) return NaN;
    const co = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / (2 * pq * pr);
    return Math.acos(Math.max(-1, Math.min(1, co)));
  }

  /** GeoSDoub.FindOrientation: +1 when (q-p) x (r-p) is positive. */
  function orientation(p, q, r) {
    return cross(sub(q, p), sub(r, p)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: turn q about center by theta in the triangle's sense. */
  function rotate(center, q, theta, sense) {
    const co = Math.cos(theta), si = Math.sin(theta);
    const dx = q.x - center.x, dy = q.y - center.y;
    return {
      x: center.x + co * dx - sense * si * dy,
      y: center.y + sense * si * dx + co * dy,
    };
  }

  /** GeoSDoub.Intersect: Java returns NaN when |determinant| < 1. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x;
    const c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x;
    const c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindIncenter: intersect two internal angle bisectors. */
  function findIncenter(p, q, r) {
    const atP = angleAt(p, q, r) / 2;
    const atQ = angleAt(q, r, p) / 2;
    const sense = orientation(p, q, r);
    return intersect(p, rotate(p, q, atP, sense), q, rotate(q, r, atQ, sense));
  }

  /** GeoSDoub.FindExcenter: excenter opposite p, from the outer bisectors. */
  function findExcenter(p, q, r) {
    const atQ = (Math.PI - angleAt(q, p, r)) / 2;
    const atR = (Math.PI - angleAt(r, p, q)) / 2;
    const sense = orientation(q, p, r);
    return intersect(q, rotate(q, r, atQ, sense), r, rotate(r, q, atR, -sense));
  }

  /** GeoSDoub.NearestPoint: projection on the whole line; Java keeps p if close. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return { x: p.x, y: p.y };
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** NagelLineCanvas.GetIncircle: center plus the average of three radii. */
  function incircle(p, q, r) {
    const center = findIncenter(p, q, r);
    const f1 = nearestPoint(center, q, r);
    const f2 = nearestPoint(center, r, p);
    const f3 = nearestPoint(center, p, q);
    const radius = (dist(center, f1) + dist(center, f2) + dist(center, f3)) / 3;
    return { center, radius, feet: [f1, f2, f3] };
  }

  /** NagelLineCanvas.GetExcircle: excenter opposite p, radius to side qr. */
  function excircle(p, q, r) {
    const center = findExcenter(p, q, r);
    const foot = nearestPoint(center, q, r);
    return { center, radius: dist(center, foot), foot };
  }

  /** NagelLineCanvas.Midpoint. */
  function mid(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /* ----------------------------------- position ---------------------------------- */

  /**
   * NagelLineCanvas.init():
   *   cx = w/2, cy = h/2, u = w/8, gap = 70
   *   A = (w/6, 5h/6), B = (5w/6, cy)
   *   C = (cx + u cos60 - u/2, cy - u sin60 - gap)
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const cx = width / 2, cy = height / 2, u = width / 8;
    return {
      width, height,
      A: { x: width / 6, y: (5 * height) / 6 },
      B: { x: (5 * width) / 6, y: cy },
      C: {
        x: cx + u * Math.cos(ANGLE) - u / 2,
        y: cy - u * Math.sin(ANGLE) - GAP,
      },
      showNames: o.showNames === undefined ? true : !!o.showNames,
      showIncircle: o.showIncircle === undefined ? false : !!o.showIncircle,
      showBary: o.showBary === undefined ? false : !!o.showBary,
      showNagel: o.showNagel === undefined ? false : !!o.showNagel,
      showSpieker: o.showSpieker === undefined ? false : !!o.showSpieker,
      showIncircleM: o.showIncircleM === undefined ? false : !!o.showIncircleM,
      showBaryM: o.showBaryM === undefined ? false : !!o.showBaryM,
      showNagelM: o.showNagelM === undefined ? false : !!o.showNagelM,
    };
  }

  /** Reset rebuilds ABC and keeps the view and the eight applet switches. */
  function reset(state, options) {
    const o = options || {};
    const keys = ["showNames", "showIncircle", "showBary", "showNagel",
      "showSpieker", "showIncircleM", "showBaryM", "showNagelM"];
    const kept = {};
    for (const key of keys) kept[key] = o[key] === undefined ? state[key] : o[key];
    return start({ width: state.width, height: state.height, ...kept });
  }

  /** Move one draggable corner; nothing else changes. */
  function withPoint(state, name, point) {
    if (!["A", "B", "C"].includes(name)) return state;
    return { ...state, [name]: { x: point.x, y: point.y } };
  }

  /** Toggle one of the applet's eight checkboxes. */
  function withOption(state, name, value) {
    const key = {
      names: "showNames", incircle: "showIncircle", centroid: "showBary",
      nagel: "showNagel", spieker: "showSpieker", incircleM: "showIncircleM",
      centroidM: "showBaryM", nagelM: "showNagelM",
    }[name];
    return key ? { ...state, [key]: !!value } : state;
  }

  /* ----------------------------------- geometry ---------------------------------- */

  /** NagelLineCanvas.Compute(), with the applet's own order and names. */
  function compute(state) {
    const { A, B, C } = state;
    const D = mid(B, C), E = mid(C, A), F = mid(A, B);

    const CircleS = incircle(D, E, F);
    const CircleI = incircle(A, B, C);
    const ExCircleA = excircle(A, B, C);
    const ExCircleB = excircle(B, C, A);
    const ExCircleC = excircle(C, A, B);
    const ExCircleD = excircle(D, E, F);
    const ExCircleE = excircle(E, F, D);
    const ExCircleF = excircle(F, D, E);

    const P = nearestPoint(ExCircleA.center, B, C);
    const Q = nearestPoint(ExCircleB.center, C, A);
    const R = nearestPoint(ExCircleC.center, A, B);
    const Pm = nearestPoint(ExCircleD.center, E, F);
    const Qm = nearestPoint(ExCircleE.center, F, D);
    const Rm = nearestPoint(ExCircleF.center, D, E);

    const M = intersect(A, P, B, Q);
    const G = intersect(A, D, B, E);
    const I = CircleI.center; // the applet uses CircleI itself as a DoubPoint
    const S = CircleS.center;

    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const area = Math.abs(cross(sub(B, A), sub(C, A))) / 2;
    const points = [A, B, C, D, E, F, P, Q, R, Pm, Qm, Rm, M, G, I, S,
      ExCircleA.center, ExCircleB.center, ExCircleC.center,
      ExCircleD.center, ExCircleE.center, ExCircleF.center];
    const guards = [
      [B, ExCircleA.center], [C, ExCircleA.center],
      [C, ExCircleB.center], [A, ExCircleB.center],
      [A, ExCircleC.center], [B, ExCircleC.center],
      [E, ExCircleD.center], [F, ExCircleD.center],
      [F, ExCircleE.center], [D, ExCircleE.center],
      [D, ExCircleF.center], [E, ExCircleF.center],
      [B, I], [C, I], [A, I], [E, S], [F, S], [D, S],
    ];
    const circles = [CircleI, CircleS, ExCircleA, ExCircleB, ExCircleC,
      ExCircleD, ExCircleE, ExCircleF];
    const valid = area > 1e-6 && points.every(finite)
      && circles.every((o) => Number.isFinite(o.radius) && o.radius > 1e-6)
      && guards.every(([p, q]) => sqDist(p, q) >= 0.1)
      && [a, b, c].every((len) => len > 1e-3);

    return {
      A, B, C, D, E, F, P, Q, R, Pm, Qm, Rm, M, G, I, S,
      CircleI, CircleS,
      ExCircleA, ExCircleB, ExCircleC, ExCircleD, ExCircleE, ExCircleF,
      sides: { a, b, c, s: (a + b + c) / 2 },
      area, valid,
    };
  }

  /* ------------------------------------ claims ----------------------------------- */

  /** Barycentric combination of A,B,C, normalised to sum 1. */
  function bary(A, B, C, u, v, w) {
    const t = u + v + w;
    return {
      x: (u * A.x + v * B.x + w * C.x) / t,
      y: (u * A.y + v * B.y + w * C.y) / t,
    };
  }

  /** True when p lies on the infinite line qr (relative to the diagram size). */
  function onLine(p, q, r, tol, size) {
    const len = dist(q, r);
    if (len < EPS) return false;
    return Math.abs(cross(sub(p, q), sub(r, q))) / len <= tol * size;
  }

  /** Where p sits on the line from I to M: 0 at I, 1 at M. */
  function parameter(p, I, M) {
    const d = sub(M, I);
    const len2 = dot(d, d);
    if (len2 < EPS) return NaN;
    return dot(sub(p, I), d) / len2;
  }

  /**
   * Check the page's four statements and the homothety steps in its proof.
   * Returns null for a flat triangle where the applet's own guards fail.
   */
  function claims(state, tolerance) {
    const m = compute(state);
    if (!m.valid) return null;
    const tol = tolerance === undefined ? 1e-6 : tolerance;
    const { A, B, C, I, G, S, M } = m;
    const { a, b, c, s } = m.sides;
    const size = Math.max(a, b, c);
    const close = (x, y) => Math.abs(x - y) <= tol * size;
    const near = (p, q) => dist(p, q) <= tol * size;

    // The applet's four drawn points.
    const Iabc = bary(A, B, C, a, b, c);
    const centroid = bary(A, B, C, 1, 1, 1);
    const Spieker = bary(A, B, C, b + c, c + a, a + b);
    const nagel = bary(A, B, C, s - a, s - b, s - c);
    const centers = near(I, Iabc) && near(G, centroid) && near(S, Spieker) && near(M, nagel);
    // The Spieker center is the incenter of DEF; the Nagel point of DEF is I.
    const d = dist(m.E, m.F), e = dist(m.D, m.F), f = dist(m.D, m.E);
    const medialSemiperimeter = (d + e + f) / 2;
    const spiekerDef = near(S, bary(m.D, m.E, m.F, d, e, f));
    const nagelMedial = bary(m.D, m.E, m.F,
      medialSemiperimeter - d, medialSemiperimeter - e, medialSemiperimeter - f);
    const nagelOfMedial = spiekerDef && near(nagelMedial, I);

    // The homothety with centre G and coefficient -1/2: A,B,C -> D,E,F.
    const homothety = near(m.D, add(G, scale(sub(A, G), -0.5)))
      && near(m.E, add(G, scale(sub(B, G), -0.5)))
      && near(m.F, add(G, scale(sub(C, G), -0.5)));

    // The exact collinearity and the three ratios quoted on the page.
    const collinear = onLine(G, I, M, tol, size) && onLine(S, I, M, tol, size);
    const tG = parameter(G, I, M), tS = parameter(S, I, M);
    const ratios = Number.isFinite(tG) && Number.isFinite(tS)
      && Math.abs(tG - 1 / 3) <= tol && Math.abs(tS - 1 / 2) <= tol
      && close(dist(I, S), dist(S, M))
      && close(dist(I, G), 2 * dist(G, S))
      && close(dist(M, G), 2 * dist(I, G));
    const order = tG > 0 && tG < tS && tS < 1;
    const midpointIS = near(S, scale(add(I, M), 0.5));

    // The excircle touch cevians really meet at M, and the medians at G.
    const cevians = near(M, intersect(A, m.P, B, m.Q))
      && onLine(M, C, m.R, tol, size)
      && near(G, intersect(A, m.D, B, m.E))
      && onLine(G, C, m.F, tol, size);

    const all = centers && nagelOfMedial && homothety && collinear && ratios
      && order && midpointIS && cevians;

    return {
      centers, spiekerDef, nagelOfMedial, homothety, collinear, ratios,
      order, midpointIS, cevians, all,
    };
  }

  return {
    WIDTH, HEIGHT, GAP, ANGLE,
    start, reset, withPoint, withOption, compute, claims,
    // Geometry helpers are exported so the logic test can compare them.
    add, sub, scale, dot, cross, dist, sqDist, finite, midpoint,
    angleAt, orientation, rotate, intersect, findIncenter, findExcenter,
    nearestPoint, incircle, excircle, mid, bary, onLine, parameter,
  };
})();
