"use strict";

/*
 * Missed Bottema — the illustration behind Bogomolny's applet MissedBottema.
 *
 * On the sides BC and CA of a triangle ABC the applet erects outward
 * equilateral triangles A'BC and AB'C. On AB it erects a third one, ABC',
 * turned the other way. The page claims that the centre M' of ABC' satisfies
 * A'M' = B'M' and that angle A'M'B' is 120 degrees. Both are true: two turns
 * of 60 degrees about A and then about B carry B' to A', and their product is
 * a turn of 120 degrees whose fixed point is M'.
 *
 * The code follows MissedBottemaCanvas.Compute from the applet bytecode,
 * including GeoSDoub.Rotate, GeoSDoub.NearestPoint and GeoSDoub.Intersect, the
 * two-vertex minimum before anything is drawn, and the two checkboxes.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, MissedBottemaCore, so the page loads it with
 * a plain <script> and porting/check-missed-bottema.mjs loads it in Node.
 * Positions are plain data and no function changes the object it is given.
 */
const MissedBottemaCore = (() => {
  const ANGLE = Math.PI / 3;          // the applet's 1.0471975511965976
  const MIN_SIDE = 2;                 // Compute's NoDraw threshold, in pixels
  const EPS = 1e-9;

  /* GeoSDoub.Rotate(P, Q, angle, orientation) from the bytecode: the second
   * point Q turns about the first point P. The applet's canvas has y growing
   * downwards, so orientation +1 is a clockwise turn on the screen. */
  function rotate(pivot, point, angle, orientation) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const dx = point.x - pivot.x, dy = point.y - pivot.y;
    return {
      x: pivot.x + cs * dx - orientation * sn * dy,
      y: pivot.y + orientation * sn * dx + cs * dy,
    };
  }

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const vec = (p, q) => ({ x: q.x - p.x, y: q.y - p.y });
  const dot = (u, v) => u.x * v.x + u.y * v.y;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

  function closePoint(p, q, tol) {
    return finite(p) && finite(q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
  }

  /* GeoSDoub.NearestPoint(P, Q, R): the foot of the perpendicular from P onto
   * the line QR. The 0.1-squared shortcut is in the original bytecode. */
  function nearestPoint(p, q, r) {
    if (sqDist(q, p) < 0.1) return { x: p.x, y: p.y };
    const dx = r.x - q.x, dy = r.y - q.y;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / (dx * dx + dy * dy);
    return { x: q.x + t * dx, y: q.y + t * dy };
  }

  /* GeoSDoub.Intersect(P,Q,R,S): where the two infinite lines meet. Java
   * returns a NaN point for a determinant below 1; a missing point is null
   * here so a caller can simply refuse to draw it. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return null;
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /**
   * The diagram MissedBottemaCanvas.init places on its preferred 400x250
   * canvas: dx = min(width,height)/2.5, A near the left of the base, B one dx
   * to its right, C at mid-width and three quarters of the height divided by
   * 2.5. The "names" checkbox starts on only with the ShowNames=1 parameter;
   * "hint" always starts off.
   */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return {
        A: { ...o.points.A }, B: { ...o.points.B }, C: { ...o.points.C },
        showNames: Boolean(o.showNames), showHint: Boolean(o.showHint),
      };
    }
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 250 : o.height;
    const dx = Math.min(width, height) / 2.5;
    const upper = (height * 3) / 4;
    const ax = (width - dx * 0.9) / 2;
    return {
      A: { x: ax, y: upper },
      B: { x: ax + dx, y: upper },
      C: { x: width / 2, y: upper / 2.5 },
      showNames: Boolean(o.showNames),
      showHint: false,
    };
  }

  /** A new position with one of A, B, C moved; the checkboxes stay as they are. */
  function withPoint(state, name, p) {
    const next = {
      A: { ...state.A }, B: { ...state.B }, C: { ...state.C },
      showNames: Boolean(state.showNames), showHint: Boolean(state.showHint),
    };
    if (Object.prototype.hasOwnProperty.call(next, name)) next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** The applet's two independent checkboxes. */
  function withOption(state, name, value) {
    const next = withPoint(state, "", state.A);
    if (name === "showNames" || name === "showHint") next[name] = Boolean(value);
    return next;
  }

  /**
   * MissedBottemaCanvas.Compute: A' = B turned about C, B' = C turned about
   * A, C' = A turned about B, all through 60 degrees in the applet's forward
   * direction. M and M' are the intersections of two altitudes of ABC and
   * ABC'. If any side is shorter than 2 units, or a line intersection fails,
   * the applet draws nothing (NoDraw).
   */
  function figure(state) {
    const { A, B, C } = state;
    const blank = {
      A, B, C, Ap: null, Bp: null, Cp: null, M: null, Mp: null, noDraw: true,
    };
    if (distance(C, A) < MIN_SIDE || distance(C, B) < MIN_SIDE ||
        distance(A, B) < MIN_SIDE) return blank;
    try {
      const Ap = rotate(B, C, ANGLE, 1);
      const Bp = rotate(C, A, ANGLE, 1);
      const Cp = rotate(B, A, ANGLE, 1);
      const footA = nearestPoint(A, B, C);
      const footB = nearestPoint(B, C, A);
      const M = intersect(A, footA, B, footB);
      const footA3 = nearestPoint(A, B, Cp);
      const footB3 = nearestPoint(B, Cp, A);
      const Mp = intersect(A, footA3, B, footB3);
      if (!finite(M) || !finite(Mp)) return blank;
      return { A, B, C, Ap, Bp, Cp, M, Mp, noDraw: false };
    } catch (e) {
      return blank;
    }
  }

  /** Signed area sign, to check that ABC' faces the other way from the others. */
  function orientation(p, q, r) {
    const cross = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    return cross > 0 ? 1 : cross < 0 ? -1 : 0;
  }

  /** The unsigned angle at the centre, in degrees. */
  function angleAt(vertex, p, q) {
    const u = vec(vertex, p), v = vec(vertex, q);
    const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
    if (lu < EPS || lv < EPS) return NaN;
    const ratio = Math.max(-1, Math.min(1, dot(u, v) / (lu * lv)));
    return (Math.acos(ratio) * 180) / Math.PI;
  }

  /**
   * Every claim on the article's page, checked at this position. The first
   * three are the stated theorem; the rest are the construction and the proof
   * the page gives for it.
   */
  function claims(state) {
    const f = figure(state);
    if (f.noDraw) {
      return {
        equalArms: false, angle120: false, rotationProduct: false,
        equilateral: false, oppositeOrientation: false, centreIsCentroid: false,
      };
    }
    const { A, B, C, Ap, Bp, Cp, Mp } = f;
    const base = Math.max(distance(A, B), distance(B, C), distance(C, A));
    const tol = 1e-7 * base;
    const arms = [distance(Ap, Mp), distance(Bp, Mp)];
    const toA = rotate(B, rotate(A, Bp, ANGLE, 1), ANGLE, 1);
    const aroundCentre = rotate(Mp, Bp, 2 * ANGLE, 1);
    const centroid = {
      x: (A.x + B.x + Cp.x) / 3,
      y: (A.y + B.y + Cp.y) / 3,
    };
    const o1 = orientation(A, Bp, C), o2 = orientation(Ap, B, C), o3 = orientation(A, B, Cp);
    const sides = (p, q, r) => close(distance(p, q), distance(q, r), tol) &&
      close(distance(q, r), distance(r, p), tol);
    return {
      /* "If M' is the center of ABC', then A'M' = B'M'" */
      equalArms: close(arms[0], arms[1], tol),
      /* "and angle A'M'B' = 120 degrees" */
      angle120: close(angleAt(Mp, Ap, Bp), 120, 1e-5),
      /* Two 60-degree turns about A and then B carry B' to A'; their product
       * is a 120-degree turn about M'. */
      rotationProduct: closePoint(toA, Ap, tol) && closePoint(aroundCentre, Ap, tol) &&
        closePoint(rotate(Mp, Mp, 2 * ANGLE, 1), Mp, tol),
      /* The three flanks are equilateral. */
      equilateral: sides(A, Bp, C) && sides(Ap, B, C) && sides(A, B, Cp),
      /* ABC' is built with the orientation opposite to the other two. */
      oppositeOrientation: o1 !== 0 && o2 !== 0 && o3 !== 0 && o1 === o2 && o3 === -o1,
      /* The altitude intersection really is the equilateral triangle's centre. */
      centreIsCentroid: closePoint(Mp, centroid, tol),
    };
  }

  /**
   * MissedBottemaCanvas.ShowHint: the eight groups of hatch marks the applet
   * draws with LineID(2,4,4) — three ticks on the equal arms, one on the rays
   * through A, two on the rays through B. The angle arcs at M' are drawn by
   * the page from angleAt().
   */
  function hint(state) {
    const f = figure(state);
    if (f.noDraw) return [];
    const { A, B, C, Ap, Bp, Mp } = f;
    return [
      { p: Mp, q: Ap, n: 3 }, { p: Mp, q: Bp, n: 3 },
      { p: A, q: Bp, n: 1 }, { p: A, q: C, n: 1 }, { p: C, q: Bp, n: 1 },
      { p: B, q: Ap, n: 2 }, { p: B, q: C, n: 2 }, { p: C, q: Ap, n: 2 },
    ];
  }

  /** An illustration has no result: nothing is won and nothing is lost. */
  function result(/* state */) {
    return null;
  }

  return {
    ANGLE, MIN_SIDE, rotate, distance, nearestPoint, intersect, orientation,
    angleAt, start, withPoint, withOption, figure, claims, hint, result,
  };
})();
