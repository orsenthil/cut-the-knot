"use strict";

/*
 * PantogramCore — the pantograph linkage from Alexander Bogomolny's
 * Pantogram applet (cut-the-knot.org, "Pantograph").
 *
 * A pantograph is a jointed parallelogram used to copy a drawing at a larger
 * or smaller scale. Here the pencil at B draws and the pencil at C copies (or
 * the other way round), while A is the fixed pivot. Dragging any of B, C, D, E
 * or F bends the linkage; D slides along the line AF and E along the line CF.
 *
 * The one idea the code relies on: the linkage keeps BE parallel to AF and
 * BD parallel to CF. Then the triangles ACF and ABD are similar and
 * AB/AC = AD/AF, while the triangles ACF and CBE give EF/CF = AD/AF too. So
 * C is always the image of B under the homothety (a zoom) with centre A and
 * factor AF/AD = AC/AB. That is why the far pencil draws an exact, scaled copy.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, PantogramCore, so the page loads it with a plain
 * <script> and porting/check-pantogram.mjs loads it in Node. The position is
 * plain data (points {x, y} and the cached lengths the applet keeps), every
 * function returns a new position and none changes what it is given.
 */
const PantogramCore = (() => {
  const EPS = 1e-9;

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /**
   * The point of the infinite line through a and b nearest to p, exactly as
   * GeoSDoub.NearestPoint does it: within 0.1 of a, p is returned unchanged.
   */
  function nearestOnLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if ((p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y) < 0.1) return copy(p);
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return copy(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** Intersection of the infinite lines through a,b and c,d, or null. */
  function lineCross(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
    const det = rx * sy - ry * sx;
    if (Math.abs(det) < EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /**
   * The two intersection points of two circles, or null. This mirrors
   * GeoSDoub.Intersect(DoubCircle, DoubCircle), which solves in whichever
   * coordinate differs most; the mathematical answer is the same, so the
   * arithmetic here is the plain midpoint-and-offset form.
   */
  function circleCross(c0, r0, c1, r1) {
    const dx = c1.x - c0.x, dy = c1.y - c0.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-6 || d > r0 + r1 || d < Math.abs(r0 - r1)) return null;
    const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d);
    const h2 = r0 * r0 - a * a;
    if (h2 < 0) return null;
    const h = Math.sqrt(h2);
    const mx = c0.x + (dx * a) / d, my = c0.y + (dy * a) / d;
    const ux = -dy / d, uy = dx / d;
    return [
      { x: mx + ux * h, y: my + uy * h },
      { x: mx - ux * h, y: my - uy * h },
    ];
  }

  /** The applet takes the intersection with the smaller y (the upper one). */
  const upper = (pts) => (pts[0].y <= pts[1].y ? pts[0] : pts[1]);

  /* ---------------------- the applet's construction, point by point ---- */

  /** FfromD: F lies on the ray A->D at distance AF = ADF * AD. */
  const FfromD = (s) => ({ x: s.A.x + s.ADF * (s.D.x - s.A.x), y: s.A.y + s.ADF * (s.D.y - s.A.y) });

  /** DfromF: the inverse of FfromD. */
  const DfromF = (s) => ({ x: s.A.x + (s.F.x - s.A.x) / s.ADF, y: s.A.y + (s.F.y - s.A.y) / s.ADF });

  /** EfromD: F-E-D-B is a parallelogram, so E = F + (B - D). */
  const EfromD = (s) => ({ x: s.F.x + (s.B.x - s.D.x), y: s.F.y + (s.B.y - s.D.y) });

  /** CfromE: C lies on F->E with CF = ADF * EF. */
  const CfromE = (s) => ({ x: s.F.x + s.ADF * (s.E.x - s.F.x), y: s.F.y + s.ADF * (s.E.y - s.F.y) });

  /** BfromC: the inverse of the C = A + ADF (B - A) relation. */
  const BfromC = (s) => ({ x: s.A.x + (s.C.x - s.A.x) / s.ADF, y: s.A.y + (s.C.y - s.A.y) / s.ADF });

  /** EfromC: E lies on F->C with EF = CF / ADF. */
  const EfromC = (s) => ({ x: s.F.x + (s.C.x - s.F.x) / s.ADF, y: s.F.y + (s.C.y - s.F.y) / s.ADF });

  /** DfromB: D is the upper intersection of circles (A, AD) and (B, BD). */
  function DfromB(s) {
    const pts = circleCross(s.A, s.AD, s.B, s.BD);
    return pts ? upper(pts) : copy(s.D);
  }

  /** FfromC: F is the upper intersection of circles (A, AF) and (C, CF). */
  function FfromC(s) {
    const pts = circleCross(s.A, s.AF, s.C, s.CF);
    return pts ? upper(pts) : copy(s.F);
  }

  /**
   * BfromE: B is where the line through E parallel to AF meets the line
   * through D parallel to CF (GeoSDoub.GetParallelTo + Intersect).
   */
  function BfromE(s) {
    const e2 = { x: s.E.x + (s.A.x - s.F.x), y: s.E.y + (s.A.y - s.F.y) };
    const d2 = { x: s.D.x + (s.C.x - s.F.x), y: s.D.y + (s.C.y - s.F.y) };
    return lineCross(s.E, e2, s.D, d2);
  }

  /** Distances: the four lengths the linkage preserves while dragging. */
  function distances(s) {
    s.AD = distance(s.A, s.D);
    s.BD = distance(s.B, s.D);
    s.AF = distance(s.A, s.F);
    s.CF = distance(s.C, s.F);
    return s;
  }

  /* ------------------------------------------------ the public position ---- */

  /**
   * The position a new game starts from, laid out exactly as the applet's
   * init() does for a canvas of the given size. Defaults: 600 x 500.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 600 : o.width;
    const height = o.height === undefined ? 500 : o.height;
    const s = {
      A: { x: Math.floor(width / 12), y: Math.floor((11 * height) / 12) },
      B: { x: Math.floor(width / 4), y: Math.floor((10 * height) / 11) },
      C: { x: 0, y: 0 },
      D: { x: 0, y: Math.floor((2 * height) / 3) },
      E: { x: 0, y: 0 },
      F: { x: 0, y: 0 },
      ADF: 2,
      AD: 0,
      BD: 0,
      AF: 0,
      CF: 0,
    };
    s.D.x = (s.A.x + s.B.x) / 2;
    s.F = FfromD(s);
    s.E = EfromD(s);
    s.C = CfromE(s);
    return distances(s);
  }

  /** A deep copy of a position (points and cached lengths). */
  function clone(s) {
    return {
      A: copy(s.A), B: copy(s.B), C: copy(s.C), D: copy(s.D), E: copy(s.E), F: copy(s.F),
      ADF: s.ADF, AD: s.AD, BD: s.BD, AF: s.AF, CF: s.CF,
    };
  }

  /** The points the applet lets the player drag (A is fixed). */
  const draggable = ["B", "C", "D", "E", "F"];

  /**
   * The position after dragging `name` to `target`, following the applet's
   * AdjustPoints branch for that point. Returns null for A, an unknown name,
   * or a drag that would make the linkage degenerate (the applet has no such
   * guard and produces NaN there).
   */
  function drag(state, name, target) {
    if (!state || !target || draggable.indexOf(name) < 0) return null;
    const s = clone(state);
    if (name === "D") s.D = nearestOnLine(target, s.A, s.F);
    else if (name === "E") s.E = nearestOnLine(target, s.C, s.F);
    else s[name] = copy(target);

    if (name === "F") {
      s.D = DfromF(s);
      s.E = EfromD(s);
      s.C = CfromE(s);
      s.AD = distance(s.A, s.D);
      s.BD = distance(s.B, s.D);
      distances(s);
    } else if (name === "D") {
      s.AD = distance(s.A, s.D);
      if (s.AD < EPS) return null;
      s.ADF = distance(s.A, s.F) / s.AD;
      if (!Number.isFinite(s.ADF) || Math.abs(s.ADF) < EPS) return null;
      s.E = EfromD(s);
      s.C = CfromE(s);
      distances(s);
    } else if (name === "B") {
      s.D = DfromB(s);
      s.F = FfromD(s);
      s.E = EfromD(s);
      s.C = CfromE(s);
    } else if (name === "C") {
      s.F = FfromC(s);
      s.E = EfromC(s);
      s.B = BfromC(s);
      s.D = DfromF(s);
    } else if (name === "E") {
      s.ADF = s.CF / distance(s.E, s.F);
      if (!Number.isFinite(s.ADF) || Math.abs(s.ADF) < EPS) return null;
      s.D = DfromF(s);
      const b = BfromE(s);
      if (b) s.B = b;
      distances(s);
    }
    if (!valid(s)) return null;
    return s;
  }

  /** True when every point and cached length is a finite number. */
  function valid(s) {
    for (const k of ["A", "B", "C", "D", "E", "F"]) {
      if (!Number.isFinite(s[k].x) || !Number.isFinite(s[k].y)) return false;
    }
    for (const k of ["ADF", "AD", "BD", "AF", "CF"]) if (!Number.isFinite(s[k])) return false;
    return true;
  }

  /** Everything the page draws and says about the current position. */
  function measurements(s) {
    const AD = distance(s.A, s.D), AF = distance(s.A, s.F);
    const BD = distance(s.B, s.D), CF = distance(s.C, s.F);
    const AB = distance(s.A, s.B), AC = distance(s.A, s.C), EF = distance(s.E, s.F);
    return {
      AD, BD, AF, CF, EF, AB, AC,
      ADF: AF / AD,
      alpha: AD / AF,
    };
  }

  /**
   * The claims the applet's page makes, checked numerically at this position:
   * BE parallel AF, BD parallel CF, A, B, C collinear, and
   * AB/AC = AD/AF = EF/CF. Also the shape of the last one: C is the image of
   * B under the homothety with centre A and factor AF/AD.
   */
  function claims(s) {
    const m = measurements(s);
    const scale = Math.max(m.AF, m.CF, m.AB, m.AC, m.AD, m.BD, m.EF, 1);
    const tol = 1e-7 * scale;
    const parallel = (u, v, w, x) => {
      const a = { x: v.x - u.x, y: v.y - u.y };
      const b = { x: x.x - w.x, y: x.y - w.y };
      const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
      // A collapsed bar has no direction: the statement is vacuous, not false.
      if (la < EPS || lb < EPS) return true;
      return Math.abs(a.x * b.y - a.y * b.x) <= 1e-7 * la * lb;
    };
    const close = (u, v) => u !== null && v !== null && Number.isFinite(u) && Number.isFinite(v) &&
      Math.abs(u - v) <= 1e-7 * Math.max(1, Math.abs(u), Math.abs(v));
    const collinear = m.AC > EPS &&
      Math.abs((s.B.x - s.A.x) * (s.C.y - s.A.y) - (s.B.y - s.A.y) * (s.C.x - s.A.x)) / m.AC <= tol;
    const homothetic = (() => {
      const k = m.ADF;
      if (!Number.isFinite(k)) return false;
      const image = { x: s.A.x + k * (s.B.x - s.A.x), y: s.A.y + k * (s.B.y - s.A.y) };
      return distance(image, s.C) <= tol;
    })();
    const out = {
      beParallelAF: parallel(s.B, s.E, s.A, s.F),
      bdParallelCF: parallel(s.B, s.D, s.C, s.F),
      collinear,
      adOverAFequalsEFoverCF: close(m.AD / m.AF, m.EF / m.CF),
      abOverACequalsADOverAF: close(m.AB / m.AC, m.AD / m.AF),
      cIsHomotheticImageOfB: homothetic,
    };
    out.all = Object.values(out).every(Boolean);
    return out;
  }

  /** The linkage bars the applet draws, as pairs of point names. */
  const bars = [["A", "F"], ["F", "C"], ["D", "B"], ["B", "E"]];

  /** Nothing can be won or lost: it is an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    start, clone, drag, draggable, measurements, claims, bars, result,
    nearestOnLine, circleCross, distance,
  };
})();
