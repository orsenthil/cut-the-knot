"use strict";

/*
 * Tangent Triangle to Ellipse, from Alexander Bogomolny's applet
 * TangentTriangleToEllipse (Euclidean Construction of Center of Ellipse).
 *
 * Pick two points A and B on an ellipse. The lines that just touch the curve
 * there meet at S; M is the midpoint of the chord AB. The line SM passes
 * through the ellipse's centre O. Do it with a second pair of points and the
 * two SM lines cross at O, which is how a ruler and compass find the centre.
 *
 * The applet keeps four draggable corners of a rectangle around the ellipse.
 * CTKEllipse derives its centre and half-axes from those corners, and every
 * dragged A or B is projected back onto the ellipse. TangentAt builds the
 * tangent by scaling the point onto a circle of radius 1000, taking the
 * circle's tangent there and mapping it back; this core uses the equivalent
 * gradient of the ellipse equation instead. Intersections use the applet's
 * GeoSDoub.Intersect, which returns NaN when its determinant is below 1.
 *
 * No DOM, no window, no storage: one global, TangentTriangleToEllipseCore,
 * loaded by a plain <script> here and by porting/check-... .mjs in Node. The
 * position is plain data, so it can be recorded and handed to the tutor.
 */
const TangentTriangleToEllipseCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2;
  // The applet's EllipseAt() arguments for the two starting points.
  const ANGLE_A = -2.356194490192345;
  const ANGLE_B = -1.4279966607226333;
  const POINTS = ["A", "B"];
  const CORNERS = ["V0", "V1", "V2", "V3"];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

  /** CTKEllipse's centre and signed half-axes, from the rectangle corners. */
  function ellipse(V) {
    return {
      center: { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 },
      a: (V[1].x - V[0].x) / 2,
      b: (V[1].y - V[2].y) / 2,
    };
  }

  /** CTKEllipse.EllipseAt(t) on a given ellipse. */
  function at(ell, t) {
    return { x: ell.center.x + ell.a * Math.cos(t), y: ell.center.y + ell.b * Math.sin(t) };
  }

  /** CTKEllipse.KeepOnEllipse: normalise the direction and return to the curve. */
  function project(ell, p) {
    const t = Math.atan2((p.y - ell.center.y) / ell.b, (p.x - ell.center.x) / ell.a);
    return at(ell, t);
  }

  /**
   * A second point on the tangent at p, using the ellipse equation's normal
   * ((p.x-cx)/a², (p.y-cy)/b²). The tangent is perpendicular to it. Returns a
   * NaN point when the ellipse has collapsed onto a line.
   */
  function tangentEnd(p, ell) {
    const nx = (p.x - ell.center.x) / (ell.a * ell.a);
    const ny = (p.y - ell.center.y) / (ell.b * ell.b);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || (!nx && !ny)) {
      return { x: NaN, y: NaN };
    }
    return { x: p.x - 1000 * ny, y: p.y + 1000 * nx };
  }

  /** GeoSDoub.Intersect(p,q,r,s): a determinant below 1 means NaN, NaN. */
  function intersect(p, q, r, s) {
    const t1 = p.x * q.y - p.y * q.x;
    const t2 = r.x * s.y - r.y * s.x;
    const ux = q.x - p.x, uy = q.y - p.y;
    const vx = s.x - r.x, vy = s.y - r.y;
    const den = ux * vy - uy * vx;
    if (!Number.isFinite(den) || Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (ux * t2 - vx * t1) / den, y: (uy * t2 - vy * t1) / den };
  }

  /** Everything TangentTriangleToEllipseCanvas.Compute() draws. */
  function compute(s) {
    const ell = ellipse(s.V);
    const ta = tangentEnd(s.A, ell);
    const tb = tangentEnd(s.B, ell);
    const S = intersect(s.A, ta, s.B, tb);
    const M = { x: (s.A.x + s.B.x) / 2, y: (s.A.y + s.B.y) / 2 };
    return {
      ell, center: ell.center, A: s.A, B: s.B, S, M, ta, tb,
      SM: { p: S, q: M }, chord: { p: s.A, q: s.B },
    };
  }

  /**
   * Repeat the construction for any two angles on the same ellipse. Used by
   * the logic test to check the page's second claim: two SM lines meet at O.
   */
  function pair(ell, t1, t2) {
    const A = at(ell, t1), B = at(ell, t2);
    const S = intersect(A, tangentEnd(A, ell), B, tangentEnd(B, ell));
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    return { A, B, S, M, line: { p: S, q: M } };
  }

  /** Where the two SM lines from two pairs cross; O when the claim holds. */
  function centerFromPairs(first, second) {
    return intersect(first.line.p, first.line.q, second.line.p, second.line.q);
  }

  /** Distance from the centre to the infinite line SM. */
  function lineError(f) {
    if (!finite(f.S) || !finite(f.M)) return NaN;
    const d = sub(f.M, f.S);
    const len = Math.hypot(d.x, d.y);
    if (!len) return NaN;
    return Math.abs(cross(d, sub(f.center, f.S))) / len;
  }

  /** The opening figure from TangentTriangleToEllipseCanvas.init(). */
  function start() {
    const dx = WIDTH / 5, dy = HEIGHT / 5;
    const V = [
      { x: CX - dx, y: CY + dy },
      { x: CX + dx, y: CY + dy },
      { x: CX + dx, y: CY - dy },
      { x: CX - dx, y: CY - dy },
    ];
    const ell = ellipse(V);
    return {
      V,
      A: at(ell, ANGLE_A),
      B: at(ell, ANGLE_B),
      showNames: false, // the applet's Checkbox("names") starts unchecked
    };
  }

  /** The applet's PointIsGood: a corner may not be within 10px of the centre. */
  function cornerAllowed(p) {
    return Math.abs(p.x - CX) > 10 || Math.abs(p.y - CY) > 10;
  }

  /** A dragged A or B stays on the ellipse. */
  function movePoint(s, name, p) {
    if (!POINTS.includes(name)) return s;
    return Object.assign({}, s, { [name]: project(ellipse(s.V), p) });
  }

  /**
   * CTKEllipse.MaintainRect mirrors the dragged corner about the old centre,
   * moves its neighbours with it, then KeepAllOnEllipse re-projects A and B.
   */
  function moveCorner(s, name, p) {
    if (!CORNERS.includes(name) || !cornerAllowed(p)) return s;
    const k = Number(name.slice(1));
    const old = ellipse(s.V);
    const dx = old.center.x - p.x, dy = old.center.y - p.y;
    const V = s.V.map((q) => ({ x: q.x, y: q.y }));
    V[k] = { x: p.x, y: p.y };
    if (k === 0) {
      V[1] = { x: old.center.x + dx, y: old.center.y - dy };
      V[2] = { x: old.center.x + dx, y: old.center.y + dy };
      V[3] = { x: old.center.x - dx, y: old.center.y + dy };
    } else if (k === 1) {
      V[0] = { x: old.center.x + dx, y: old.center.y - dy };
      V[2] = { x: old.center.x - dx, y: old.center.y + dy };
      V[3] = { x: old.center.x + dx, y: old.center.y + dy };
    } else if (k === 2) {
      V[0] = { x: old.center.x + dx, y: old.center.y + dy };
      V[1] = { x: old.center.x - dx, y: old.center.y + dy };
      V[3] = { x: old.center.x + dx, y: old.center.y - dy };
    } else {
      V[0] = { x: old.center.x - dx, y: old.center.y + dy };
      V[1] = { x: old.center.x + dx, y: old.center.y + dy };
      V[2] = { x: old.center.x + dx, y: old.center.y - dy };
    }
    const next = Object.assign({}, s, { V: V });
    const ell = ellipse(V);
    for (const n of POINTS) next[n] = project(ell, s[n]);
    return next;
  }

  /** The only option the applet's panel has: its "names" checkbox. */
  function option(s, name, value) {
    if (name !== "showNames") return s;
    return Object.assign({}, s, { showNames: !!value });
  }

  /** A status line for the figure: this is a demo, so no play ever ends. */
  function describe(s) {
    const f = compute(s);
    if (!f.ell.a || !f.ell.b) {
      return "The rectangle has collapsed, so there is no ellipse to draw.";
    }
    if (!finite(f.S)) {
      return "The two tangents are parallel, so they never meet at S and there is no line SM.";
    }
    const err = lineError(f);
    return "The tangents meet at S, and the line from S through the midpoint M of AB passes through the centre O" +
      (Number.isFinite(err) ? " (off by " + err.toFixed(2) + " units)." : ".");
  }

  return {
    WIDTH, HEIGHT, CX, CY, POINTS, CORNERS,
    start, ellipse, at, project, tangentEnd, intersect, compute, pair,
    centerFromPairs, lineError, cornerAllowed, movePoint, moveCorner,
    option, describe, finite,
  };
})();
