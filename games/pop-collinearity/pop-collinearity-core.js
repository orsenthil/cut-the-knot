"use strict";

/*
 * PoPCollinearity — the construction behind Bogomolny's "Collinearity via
 * Concyclicity" applet (cut-the-knot.org/Curriculum/Geometry/PoPCollinearity.shtml;
 * the live page still embeds the Java applet).
 *
 * The applet opens with A, B, C a triangle, D on AB and E on AC at the same
 * fraction (0.6 of the way from A), so DE is parallel to BC, and P at the
 * centroid of A, D, E. F = DE ∩ BP, G = DE ∩ CP. Two grey circles pass through
 * P,D,G and P,F,E; their second meeting is Q; M and N are the second meetings
 * of those circles with AB and AC. The theorem is that A, P, Q are collinear.
 *
 * Dragging A or B rebuilds D and E from their stored fractions; dragging C
 * rebuilds only E; dragging D or E projects that point onto its side, clamps
 * it to the segment and gives BOTH points the same new fraction (that is the
 * applet's CoefB/CoefC quirk). P is free. Four checkbox options only change
 * which auxiliary objects are named or drawn: names, premises, statement,
 * hint. There is no win or loss; the picture counts as explored once changed.
 *
 * The intersection and circle helpers mirror the applet's GeoSDoub bytecode:
 * a line-line determinant smaller than 1 means parallel, "Other" uses a
 * 1-unit tolerance, circle centres within 1 unit in both coordinates are
 * reported as coincident, and circumcircles take the mean of three distances
 * as their radius. Those quirks are kept, not corrected.
 *
 * This file has no document, no window and one global. A position is plain
 * data, so the page, the tutor and the logic test can all share it.
 */

const PoPCollinearityCore = (() => {
  // getAppletInfo / the page's <APPLET WIDTH=650 HEIGHT=600>.
  const WIDTH = 650;
  const HEIGHT = 600;
  const COEF = 0.6;              // CoefB and CoefC in the canvas constructor
  const PARALLEL_EPS = 1;        // GeoSDoub.Intersect, IntersectX/Y, circles

  const HANDLES = ["A", "B", "C", "D", "E", "P"];
  const TOGGLES = [
    ["names", "names"],
    ["premises", "premises"],
    ["statement", "statement"],
    ["hint", "hint"],
  ];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const nanPoint = () => ({ x: NaN, y: NaN });

  /** DoubLine.CreateMidPoint(t): t*p + (1-t)*q (the applet's naming is odd). */
  const along = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });

  /** The starting triangle and riders. The y coordinates use the WIDTH. */
  function initialPoints() {
    const A = { x: (7 * WIDTH) / 30, y: WIDTH / 6 };
    const B = { x: WIDTH / 6, y: (15 * WIDTH) / 22 };
    const C = { x: (5 * WIDTH) / 6, y: (15 * WIDTH) / 22 };
    const D = along(A, B, 1 - COEF);
    const E = along(A, C, 1 - COEF);
    const P = { x: (A.x + D.x + E.x) / 3, y: (A.y + D.y + E.y) / 3 };
    return { A, B, C, D, E, P };
  }

  function start(options) {
    const o = options || {};
    const p = initialPoints();
    for (const name of ["A", "B", "C", "P"]) if (finite(o[name])) p[name] = { x: o[name].x, y: o[name].y };
    const coefB = Number.isFinite(o.coefB) ? o.coefB : COEF;
    const coefC = Number.isFinite(o.coefC) ? o.coefC : COEF;
    // The applet's init builds D and E from the endpoints and the two
    // coefficients; no saved rider position is restored.
    p.D = along(p.A, p.B, 1 - coefB);
    p.E = along(p.A, p.C, 1 - coefC);
    const show = { names: true, premises: false, statement: false, hint: false };
    if (o.show) for (const [key] of TOGGLES) if (typeof o.show[key] === "boolean") show[key] = o.show[key];
    return {
      ...p,
      coefB,
      coefC,
      show,
      explored: !!o.explored,
      moves: Number.isFinite(o.moves) ? o.moves : 0,
    };
  }

  /** Keep A/B/C/P inside the view so a keyboard step cannot lose a handle. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - 0.001, Math.max(0.001, p.x)),
      y: Math.min(HEIGHT - 0.001, Math.max(0.001, p.y)),
    };
  }

  /** DoubLine.UpdateMidPoint(p): project p back onto the side, clamped. */
  function projectParameter(p, first, second) {
    const d = sub(first, second);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || !len2) return null;
    return -dot(d, sub(second, p)) / len2;
  }

  /** Apply one move. A refused move returns null and leaves the state alone. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "reset") {
      const next = start({ show: state.show, explored: state.explored });
      next.moves = state.moves + 1;
      return next;
    }
    if (m.type === "toggle") {
      if (!state.show || !(m.key in state.show) || typeof m.value !== "boolean") return null;
      const next = { ...state, show: { ...state.show, [m.key]: m.value }, moves: state.moves + 1 };
      next.explored = true;
      return next;
    }
    if (m.type !== "point" || !HANDLES.includes(m.name) || !finite(m.point)) return null;
    const p = { x: m.point.x, y: m.point.y };
    const next = { ...state, show: { ...state.show }, moves: state.moves + 1, explored: true };
    if (m.name === "A" || m.name === "B" || m.name === "C" || m.name === "P") {
      const q = clampPoint(p);
      if (!q) return null;
      next[m.name] = q;
      // UpgradePoints: A or B -> UpdateM + UpdateN; C -> UpdateN only.
      if (m.name === "A" || m.name === "B") {
        next.D = along(next.A, next.B, 1 - next.coefB);
        next.E = along(next.A, next.C, 1 - next.coefC);
      } else if (m.name === "C") {
        next.E = along(next.A, next.C, 1 - next.coefC);
      }
      return next;
    }
    const first = m.name === "D" ? next.A : next.A;
    const second = m.name === "D" ? next.B : next.C;
    const tRaw = projectParameter(p, first, second);
    if (tRaw === null) return null;
    const t = Math.min(1, Math.max(0, tRaw));
    // The applet writes 1 - t into BOTH coefficients, then rebuilds both
    // riders, whichever of D and E was dragged.
    next.coefB = 1 - t;
    next.coefC = 1 - t;
    next.D = along(next.A, next.B, 1 - next.coefB);
    next.E = along(next.A, next.C, 1 - next.coefC);
    return next;
  }

  /** Canvas.Collinear: abs(cross) < 1, i.e. "nearly on one line" in pixels. */
  function collinear(p, q, r) {
    if (!finite(p) || !finite(q) || !finite(r)) return false;
    const value = (r.y - p.y) * (q.x - p.x) - (r.y - q.y) * (p.x - q.x);
    return Math.abs(value) < PARALLEL_EPS;
  }

  /** GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint). */
  function lineIntersection(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return nanPoint();
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** Intersection without the 1-unit pixel cut-off, for exact claims. */
  function lineIntersectionExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = r.x * s.y - r.y * s.x;
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
    return add(a, { x: r.x * t, y: r.y * t });
  }

  /** DoubPoint distance in GeoSDoub.Other, with its 1-unit tolerance. */
  function other(points, known) {
    if (!points || points.length < 2) return null;
    return dist(points[0], known) < PARALLEL_EPS ? points[1] : points[0];
  }

  /** GeoSDoub.FindCircumcenter + the applet's averaged radius. */
  function circumcircle(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const p2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    const center = lineIntersection(m1, p1, m2, p2);
    if (!finite(center)) return { center, r: NaN };
    return { center, r: (dist(center, a) + dist(center, b) + dist(center, c)) / 3 };
  }

  /** GeoSDoub.Intersect(DoubLine, DoubCircle), X variant (non-vertical line). */
  function circleLineX(line, circle) {
    const [p, q] = line;
    const k = (p.x - q.x) / (p.y - q.y);
    const b = q.x - k * q.y;
    const A = k * k + 1;
    const B = k * (b - circle.center.x) - circle.center.y;
    const C = (b - circle.center.x) * (b - circle.center.x) +
      circle.center.y * circle.center.y - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const y1 = (-B + s) / A, y2 = (-B - s) / A;
    return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
  }

  /** Y variant, used when the line runs more horizontally. */
  function circleLineY(line, circle) {
    const [p, q] = line;
    const k = (p.y - q.y) / (p.x - q.x);
    const b = q.y - k * q.x;
    const A = k * k + 1;
    const B = k * (b - circle.center.y) - circle.center.x;
    const C = (b - circle.center.y) * (b - circle.center.y) +
      circle.center.x * circle.center.x - circle.r * circle.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const x1 = (-B + s) / A, x2 = (-B - s) / A;
    return [{ x: x1, y: k * x1 + b }, { x: x2, y: k * x2 + b }];
  }

  function circleLine(line, circle) {
    if (Math.abs(line[0].y - line[1].y) > PARALLEL_EPS) return circleLineX(line, circle);
    if (Math.abs(line[0].x - line[1].x) > PARALLEL_EPS) return circleLineY(line, circle);
    return null;
  }

  /** GeoSDoub.IntersectCirclesX: radical line solved for y. */
  function circlesX(c1, c2) {
    const k = -(c1.center.y - c2.center.y) / (c1.center.x - c2.center.x);
    const b = (c1.center.x ** 2 - c2.center.x ** 2 + c1.center.y ** 2 - c2.center.y ** 2 -
      c1.r ** 2 + c2.r ** 2) / (2 * (c1.center.x - c2.center.x));
    const d = b - c1.center.x;
    const A = k * k + 1;
    const B = k * d - c1.center.y;
    const C = d * d + c1.center.y ** 2 - c1.r ** 2;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const y1 = (-B + s) / A, y2 = (-B - s) / A;
    return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
  }

  /** Y variant, used when the centres are stacked vertically. */
  function circlesY(c1, c2) {
    const k = -(c1.center.x - c2.center.x) / (c1.center.y - c2.center.y);
    const b = (c1.center.y ** 2 - c2.center.y ** 2 + c1.center.x ** 2 - c2.center.x ** 2 -
      c1.r ** 2 + c2.r ** 2) / (2 * (c1.center.y - c2.center.y));
    const d = b - c1.center.y;
    const A = k * k + 1;
    const B = k * d - c1.center.x;
    const C = d * d + c1.center.x ** 2 - c1.r ** 2;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const x1 = (-B + s) / A, x2 = (-B - s) / A;
    return [{ x: x1, y: k * x1 + b }, { x: x2, y: k * x2 + b }];
  }

  function circleCircle(c1, c2) {
    if (Math.abs(c1.center.x - c2.center.x) > PARALLEL_EPS) return circlesX(c1, c2);
    if (Math.abs(c1.center.y - c2.center.y) > PARALLEL_EPS) return circlesY(c1, c2);
    // GeoSDoub's odd coincident-centre result: two copies of centre 1.
    return [{ x: c1.center.x, y: c1.center.y }, { x: c1.center.x, y: c1.center.y }];
  }

  /**
   * Canvas.Compute(). The applet returns without drawing if P is on BC or DE,
   * keeping its previous points; here `ok:false` says to keep the last picture.
   */
  function compute(state) {
    const s = state || start();
    if (collinear(s.P, s.B, s.C) || collinear(s.P, s.D, s.E)) return { ok: false };
    const F = lineIntersection(s.D, s.E, s.B, s.P);
    const G = lineIntersection(s.D, s.E, s.C, s.P);
    const circlePDG = circumcircle(s.P, s.D, G);
    const circlePFE = circumcircle(s.P, F, s.E);
    const pair = circleCircle(circlePDG, circlePFE);
    const Q = other(pair, s.P);
    const mPair = circleLine([s.A, s.B], circlePDG);
    const M = other(mPair, s.D);
    const nPair = circleLine([s.A, s.C], circlePFE);
    const N = other(nPair, s.E);
    const hintCircle = circumcircle(s.B, s.C, s.P);
    if (![F, G, Q, M, N].every(finite)) return { ok: false };
    return { ok: true, F, G, Q, M, N, circlePDG, circlePFE, hintCircle };
  }

  /** Distances from A, P, Q to one exact line; zero means collinear. */
  function collinearResidual(a, p, q) {
    const r = sub(q, a), v = sub(p, a);
    const len = Math.hypot(r.x, r.y);
    if (!len) return NaN;
    return (r.x * v.y - r.y * v.x) / len;
  }

  /** The page's two power equalities and the DE||BC ratio, in exact form. */
  function claims(state, geometry) {
    const s = state, g = geometry || compute(s);
    if (!g || !g.ok) return null;
    return {
      APQ: collinearResidual(s.A, s.P, g.Q),
      powerAD: s.A && g.M ? dist(s.A, s.D) * dist(s.A, g.M) : NaN,
      powerAE: s.A && g.N ? dist(s.A, s.E) * dist(s.A, g.N) : NaN,
      powerAB: s.A && g.M ? dist(s.A, s.B) * dist(s.A, g.M) : NaN,
      powerAC: s.A && g.N ? dist(s.A, s.C) * dist(s.A, g.N) : NaN,
      ratioD: dist(s.A, s.D) / dist(s.A, s.B),
      ratioE: dist(s.A, s.E) / dist(s.A, s.C),
      parallel: Math.abs((s.D.x - s.E.x) * (s.B.y - s.C.y) -
        (s.D.y - s.E.y) * (s.B.x - s.C.x)),
    };
  }

  /** The record has no win or loss: once touched, the picture is explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, COEF, HANDLES, TOGGLES,
    initialPoints, start, move, clampPoint, collinear,
    lineIntersection, lineIntersectionExact, other, circumcircle,
    circleLine, circleLineX, circleLineY, circlesX, circlesY, circleCircle,
    along, projectParameter, dist, finite,
    compute, collinearResidual, claims, result,
  };
})();
