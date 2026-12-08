"use strict";

/*
 * Euclidean Construction of Tangent to Ellipse, from Alexander Bogomolny's
 * applet TangentToEllipse.
 *
 * Four points A, B, C, D and the point E are dragged along an axis-aligned
 * ellipse. Pascal's theorem for the hexagon A B C D E E (E counted twice)
 * says that the intersections P = AB n DE, Q = AE n CD and
 * R = BC n (tangent at E) lie on one line. So the applet draws only straight
 * lines: P and Q fix the line PQ, it cuts BC at R, and ER is the tangent.
 *
 * The geometry follows the bytecode, not a textbook: the ellipse keeps the
 * fixed centre of the original 400 by 300 canvas, dragging a rectangle corner
 * mirrors it about that centre, a dragged point is projected back on the
 * ellipse along its normalised direction, intersections whose determinant is
 * below 1 are reported as NaN, and the line PQ is only built when P and Q are
 * more than 0.1 apart. This file has no DOM: it defines one global,
 * TangentToEllipseCore, and its position is plain data so the record and the
 * tutor can keep it.
 */
const TangentToEllipseCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;

  // The ellipse's centre is fixed at construction time in CTKEllipse; the
  // four rectangle corners are V0 bottom-left, V1 bottom-right, V2 top-right,
  // V3 top-left, laid out from the canvas size as in TangentToEllipseCanvas.init().
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2; // (V0.y + V2.y) / 2 = h/2

  // The applet's EllipseAt() arguments for A, B, C, D, E, in radians.
  const ANGLES = {
    A: -2.356194490192345,
    B: -2.650718801466388,
    C: 0.5235987755982988,
    D: -1.0471975511965976,
    E: -1.9634954084936207,
  };
  const POINTS = ["A", "B", "C", "D", "E"];
  const CORNERS = ["V0", "V1", "V2", "V3"];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /**
   * GeoSDoub.Intersect of the lines pq and rs. Its determinant threshold is
   * 1 (not a tiny epsilon): a near-parallel pair returns NaN, NaN, which the
   * applet's Compute() explicitly checks for at R.
   */
  function intersect(p, q, r, s) {
    const t1 = p.x * q.y - p.y * q.x;
    const t2 = r.x * s.y - r.y * s.x;
    const rx = q.x - p.x, ry = q.y - p.y;
    const sx = s.x - r.x, sy = s.y - r.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (rx * t2 - sx * t1) / den, y: (ry * t2 - sy * t1) / den };
  }

  /** CTKEllipse's centre and signed half-axes, from the current rectangle. */
  function ellipse(s) {
    return {
      center: { x: CX, y: CY },
      a: (s.V[1].x - s.V[0].x) / 2,
      b: (s.V[1].y - s.V[2].y) / 2,
    };
  }

  /** CTKEllipse.EllipseAt(t). */
  function at(ell, t) {
    return { x: ell.center.x + ell.a * Math.cos(t), y: ell.center.y + ell.b * Math.sin(t) };
  }

  /** CTKEllipse.KeepOnEllipse: the angle of (p-centre)/axes, then EllipseAt. */
  function project(ell, p) {
    const t = Math.atan2((p.y - ell.center.y) / ell.b, (p.x - ell.center.x) / ell.a);
    return at(ell, t);
  }

  /** The opening figure: TangentToEllipseCanvas.init() on a 400 by 300 canvas. */
  function start() {
    const w3 = WIDTH / 3;       // m_Rect.width / 3
    const h35 = HEIGHT / 3.5;   // m_Rect.height / 3.5
    const top = CY - h35, bottom = CY + h35;
    const left = CX - w3, right = CX + w3;
    const ell = { center: { x: CX, y: CY }, a: w3, b: h35 };
    const s = {
      V: [
        { x: left, y: bottom },
        { x: right, y: bottom },
        { x: right, y: top },
        { x: left, y: top },
      ],
      showNames: false, // the applet's Checkbox("names") starts unchecked
    };
    for (const name of POINTS) s[name] = at(ell, ANGLES[name]);
    return s;
  }

  /**
   * TangentToEllipseCanvas.Compute(): P, Q, the blue line PQ, R and the
   * tangent ER. Missing points stay null/NaN rather than being invented: the
   * original would fail to draw a line in the same configurations.
   */
  function compute(s) {
    const AB = { p: s.A, q: s.B };
    const BC = { p: s.B, q: s.C };
    const CD = { p: s.C, q: s.D };
    const DE = { p: s.D, q: s.E };
    const EA = { p: s.E, q: s.A };
    const P = intersect(AB.p, AB.q, DE.p, DE.q);
    const Q = intersect(EA.p, EA.q, CD.p, CD.q);
    const LM = dist(P, Q) > 0.1 ? { p: P, q: Q } : null;
    const R = LM ? intersect(LM.p, LM.q, BC.p, BC.q) : null;
    const tangent = finite(R) ? { p: R, q: s.E } : null;
    return { A: s.A, B: s.B, C: s.C, D: s.D, E: s.E, AB, BC, CD, DE, EA, P, Q, LM, R, tangent };
  }

  /**
   * The exact tangent at E of the ellipse's equation, used to check the
   * ruler construction (the drawing itself never uses this formula).
   * Returns the second point of that tangent 100 units from E.
   */
  function exactTangent(s) {
    const ell = ellipse(s);
    const rx = (s.E.x - ell.center.x) / (ell.a * ell.a);
    const ry = (s.E.y - ell.center.y) / (ell.b * ell.b);
    const len = Math.hypot(rx, ry);
    if (!len || !ell.a || !ell.b) return null;
    return { p: s.E, q: { x: s.E.x - (100 * ry) / len, y: s.E.y + (100 * rx) / len } };
  }

  /** Angle in degrees between the ruler line and the exact tangent at E. */
  function tangentError(s) {
    const f = compute(s);
    const exact = exactTangent(s);
    if (!f.tangent || !exact) return null;
    const u = { x: f.tangent.q.x - f.tangent.p.x, y: f.tangent.q.y - f.tangent.p.y };
    const v = { x: exact.q.x - exact.p.x, y: exact.q.y - exact.p.y };
    const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
    return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  }

  /** The applet's PointIsGood guard for rectangle corners: 10px from the canvas centre. */
  function cornerAllowed(p) {
    return Math.abs(p.x - WIDTH / 2) > 10 && Math.abs(p.y - HEIGHT / 2) > 10;
  }

  /** A dragged point keeps its direction from the ellipse centre, but lands on the curve. */
  function movePoint(s, name, p) {
    if (!POINTS.includes(name)) return s;
    const next = Object.assign({}, s, { [name]: project(ellipse(s), p) });
    return next;
  }

  /**
   * CTKEllipse.MaintainRect followed by KeepAllOnEllipse: the corner is
   * mirrored about the fixed centre, its neighbours follow, and all five
   * points are re-projected in the order the applet's mover holds them.
   */
  function moveCorner(s, name, p) {
    if (!CORNERS.includes(name) || !cornerAllowed(p)) return s;
    const k = Number(name.slice(1));
    const dx = CX - p.x, dy = CY - p.y;
    const mirror = { x: CX + dx, y: CY + dy }; // opposite corner
    const V = s.V.map((q) => ({ x: q.x, y: q.y }));
    V[k] = { x: p.x, y: p.y };
    if (k === 0) {
      V[1] = { x: CX + dx, y: CY - dy };
      V[2] = mirror;
      V[3] = { x: CX - dx, y: CY + dy };
    } else if (k === 1) {
      V[0] = { x: CX + dx, y: CY - dy };
      V[2] = { x: CX - dx, y: CY + dy };
      V[3] = mirror;
    } else if (k === 2) {
      V[0] = mirror;
      V[1] = { x: CX - dx, y: CY + dy };
      V[3] = { x: CX + dx, y: CY - dy };
    } else {
      V[0] = { x: CX - dx, y: CY + dy };
      V[1] = mirror;
      V[2] = { x: CX + dx, y: CY - dy };
    }
    const next = Object.assign({}, s, { V: V });
    const ell = ellipse(next);
    for (const n of POINTS) next[n] = project(ell, s[n]);
    return next;
  }

  /** The only option the applet panel has: its "names" checkbox. */
  function option(s, name, value) {
    if (name !== "showNames") return s;
    return Object.assign({}, s, { showNames: !!value });
  }

  /** The status line: a demo has no winner, so it describes the construction. */
  function describe(s) {
    const f = compute(s);
    if (!finite(f.P) || !finite(f.Q)) {
      return "Two of the sides are parallel, so P or Q is missing: the ruler line cannot be drawn.";
    }
    if (!f.LM) return "P and Q are less than 0.1 apart: the line through them is not drawn.";
    if (!finite(f.R)) return "Line PQ is parallel to BC, so R is missing and there is no line through E.";
    const error = tangentError(s);
    return "P and Q fix the blue line. It meets BC at R, and ER is the tangent at E" +
      (error === null ? "." : " (" + error.toFixed(2) + "° from the exact tangent).");
  }

  return {
    WIDTH, HEIGHT, CX, CY, POINTS, CORNERS,
    start, ellipse, at, project, compute, exactTangent, tangentError,
    intersect, dist, finite, cornerAllowed, movePoint, moveCorner, option, describe,
  };
})();
