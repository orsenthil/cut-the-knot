"use strict";

/*
 * Three Tangents, Three Chords in Ellipse — the geometry of Bogomolny's applet.
 *
 * Three touch points T0,T1,T2 slide on an ellipse. The tangents there meet in
 * pairs at A2 = t0∩t1, A0 = t1∩t2, A1 = t2∩t0: a triangle circumscribed about
 * the ellipse, with A[i] opposite T[i]. The line through A[i] and A[j] is the
 * remaining tangent t[k] ({i,j,k} = {0,1,2}), so the point M[i] where chord
 * T[i]T[j] meets A[i]A[j] is exactly the intersection of that chord with t[k].
 * The page's claim is that M[0], M[1], M[2] are always collinear (the degenerate
 * Pascal hexagon; the three cevians A[i]T[i] concur at S, labelled G in the
 * applet). This file implements those constructions with the applet's own
 * arithmetic: the ellipse is a circle of radius 1000 stretched by (A,B), the
 * tangent is DoubCircle.Tangent mapped back, and lines meet with GeoSDoub's
 * Cramer solve, whose |det| < 1 guard yields NaN.
 *
 * No document, no window, no storage: one global, TttsInEllipseCore. The
 * position is plain data, so it can be saved for the player and the tutor.
 */
const TttsInEllipseCore = (() => {
  const EPS = 1e-9;
  const VIEW = { width: 400, height: 300 };
  /* CTKEllipse.EllipseAt's arguments in TTTSinEllipseCanvas.init(). */
  const START_ANGLES = [
    0.15707963267948966,          // π/20
    -1.3463968515384828,
    2.0943951023931953,           // 2π/3
  ];
  const POINT_NAMES = ["T1", "T2", "T3"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** CTKEllipse(MoveablePoint[]) and EllipseUpdated (half-widths from V). */
  function ellipseFrom(V) {
    const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
    /* CTKEllipse keeps a reference point 200 units right of the centre. */
    return {
      center,
      inf: { x: center.x + 200, y: center.y },
      A: (V[1].x - V[0].x) / 2,
      B: (V[1].y - V[2].y) / 2,
    };
  }

  /** CTKEllipse.EllipseAt(t). */
  function pointAt(e, t) {
    return { x: e.center.x + e.A * Math.cos(t), y: e.center.y + e.B * Math.sin(t) };
  }

  /** GeoSDoub.FindOrientation(a,b,c): +1 for a left turn, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle(a,b,c), used by CTKEllipse.KeepOnEllipse. */
  function signedAngle(a, b, c) {
    const cosv = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * dist(a, b) * dist(a, c));
    const angle = Math.acos(Math.max(-1, Math.min(1, cosv)));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** CTKEllipse.KeepOnEllipse: snap a dragged point back onto the ellipse. */
  function keepOnEllipse(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return copy(p);
    const u = { x: (p.x - e.center.x) / e.A, y: (p.y - e.center.y) / e.B };
    if (sqDist(u, { x: 0, y: 0 }) < EPS * EPS) return pointAt(e, 0);
    const onUnitCircle = { x: e.center.x + u.x, y: e.center.y + u.y };
    return pointAt(e, signedAngle(e.center, e.inf, onUnitCircle));
  }

  /** CTKEllipse.KeepAllOnEllipse, called after a frame corner moves. */
  function keepAllOnEllipse(e, points) {
    return points.map((p) => keepOnEllipse(e, p));
  }

  /** CTKEllipse.MaintainRect: mirroring a frame corner keeps the centre fixed. */
  function maintainRect(V, index, p) {
    const center = ellipseFrom(V).center;
    const dx = center.x - p.x, dy = center.y - p.y;
    const v = V.map(copy);
    v[index] = copy(p);
    const set = (i, x, y) => { v[i].x = x; v[i].y = y; };
    if (index === 0) {
      set(1, center.x + dx, center.y - dy);
      set(2, center.x + dx, center.y + dy);
      set(3, center.x - dx, center.y + dy);
    } else if (index === 1) {
      set(0, center.x + dx, center.y - dy);
      set(2, center.x - dx, center.y + dy);
      set(3, center.x + dx, center.y + dy);
    } else if (index === 2) {
      set(0, center.x + dx, center.y + dy);
      set(1, center.x - dx, center.y + dy);
      set(3, center.x + dx, center.y - dy);
    } else if (index === 3) {
      set(0, center.x - dx, center.y + dy);
      set(1, center.x + dx, center.y + dy);
      set(2, center.x + dx, center.y - dy);
    }
    return v;
  }

  /** DoubLine(p, q). */
  const line = (p, q) => ({ p: copy(p), q: copy(q) });

  /**
   * GeoSDoub.Intersect(a,b,c,d): Cramer's rule on the two line equations.
   * The applet returns NaN when |det| < 1.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = b1 * a2 - b2 * a1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
  }

  const intersectLines = (l, m) => intersect(l.p, l.q, m.p, m.q);

  /** DoubCircle(0,0,1000).Tangent(u), the direction point on the circle. */
  function circleTangent(u) {
    const len = dist(u, { x: 0, y: 0 });
    if (Math.abs(len - 1000) > 1) return null;
    return { x: u.x + u.y, y: u.y - u.x };
  }

  /** CTKEllipse.TangentAt(p) as a DoubLine from p to its second point. */
  function tangentAt(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return null;
    const u = {
      x: ((p.x - e.center.x) / e.A) * 1000,
      y: ((p.y - e.center.y) / e.B) * 1000,
    };
    const t = circleTangent(u);
    if (!t) return null;
    return line(p, {
      x: e.center.x + (t.x * e.A) / 1000,
      y: e.center.y + (t.y * e.B) / 1000,
    });
  }

  /** Signed distance from p to the infinite line through a,b. */
  function distToLine(p, a, b) {
    const len = dist(a, b);
    if (len < EPS) return Infinity;
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  }

  const barycenter = (p, q, r) => ({
    x: (p.x + q.x + r.x) / 3,
    y: (p.y + q.y + r.y) / 3,
  });

  /** InsideTest.IsInside(a,b,c): (a-b)·(c-b) <= 0. */
  const isInside = (a, b, c) =>
    (a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y) <= 0;

  /** CTKGeometryPlus.DefineLine, including its odd pair choice. */
  function defineLine(a, b, c) {
    if (isInside(b, a, c)) return line(a, c);
    if (isInside(c, a, b)) return line(a, b);
    return line(b, c);
  }

  /**
   * TTTSinEllipseCanvas.Compute: three tangents, the tangent triangle A2/A0/A1
   * in the bytecode's order, the cevians A[i]—T[i] and their barycentre S (the
   * applet's "G"), the three chord/tangent crossings M[i], and the line the
   * applet draws through them. A null tangent or a NaN crossing is what makes
   * the applet set NoDraw and hide those lines and dots.
   */
  function compute(state) {
    const e = ellipseFrom(state.V);
    const tangents = state.T.map((p) => tangentAt(e, p));
    if (!tangents.every(Boolean)) {
      return {
        ellipse: e, tangents, vertices: [], sides: [], cevians: [], meetings: [],
        S: null, M: [null, null, null], line: null, noDraw: true,
      };
    }
    const vertices = [
      intersectLines(tangents[1], tangents[2]),
      intersectLines(tangents[2], tangents[0]),
      intersectLines(tangents[0], tangents[1]),
    ];
    const sides = [0, 1, 2].map((i) => line(state.T[i], state.T[(i + 1) % 3]));
    const cevians = vertices.map((p, i) => line(p, state.T[i]));
    const meetings = [
      intersectLines(cevians[0], cevians[1]),
      intersectLines(cevians[1], cevians[2]),
      intersectLines(cevians[2], cevians[0]),
    ];
    const S = meetings.every(finite) ? barycenter(meetings[0], meetings[1], meetings[2]) : null;
    /* M[i] = T[i]T[j] ∩ A[i]A[j]; A[i]A[j] is the tangent at the third point. */
    const M = [0, 1, 2].map((i) => {
      const j = (i + 1) % 3;
      const p = intersect(state.T[i], state.T[j], vertices[i], vertices[j]);
      return finite(p) ? p : null;
    });
    let resultLine = null, noDraw = true;
    if (M.every(Boolean)) {
      resultLine = defineLine(M[0], M[1], M[2]);
      noDraw = false;
    }
    return {
      ellipse: e, tangents, vertices, sides, cevians, meetings, S, M,
      line: resultLine, noDraw,
    };
  }

  /**
   * The starting frame from init(): Rectangle(0,0,w,h) with corners at
   * (cx±⌊w/15⌋, cy±⌊h/12⌋), then EllipseAt at the three starting angles.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    if (o.V && o.T) {
      return {
        view: { width, height },
        V: o.V.map(copy), T: o.T.map(copy),
        explored: Boolean(o.explored),
        names: o.names === undefined ? true : Boolean(o.names),
      };
    }
    const cx = width / 2, cy = height / 2;
    const rx = Math.floor(width / 15), ry = Math.floor(height / 12);
    const V = [
      { x: cx - rx, y: cy + ry },
      { x: cx + rx, y: cy + ry },
      { x: cx + rx, y: cy - ry },
      { x: cx - rx, y: cy - ry },
    ];
    const e = ellipseFrom(V);
    return {
      view: { width, height },
      V,
      T: START_ANGLES.map((t) => pointAt(e, t)),
      explored: false,
      names: true, // the applet's "Show" parameter defaults to "1"
    };
  }

  /** Keep a handle inside the drawing area, with a small margin. */
  function clamp(p, state) {
    const view = (state && state.view) || VIEW;
    return {
      x: Math.max(6, Math.min(view.width - 6, p.x)),
      y: Math.max(6, Math.min(view.height - 6, p.y)),
    };
  }

  /**
   * PointIsGood refuses a frame drag within 10 px of a centre line; this is
   * the same limit applied as a clamp so keyboard steps cannot collapse it.
   */
  function clampCorner(p, state) {
    const q = clamp(p, state);
    const e = ellipseFrom(state.V);
    const dx = q.x - e.center.x, dy = q.y - e.center.y;
    const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    return {
      x: e.center.x + sx * Math.max(11, Math.abs(dx)),
      y: e.center.y + sy * Math.max(11, Math.abs(dy)),
    };
  }

  /** Move one named handle: V0..V3 reshape the ellipse, T1..T3 slide on it. */
  function move(state, name, p) {
    const next = {
      view: { ...state.view }, V: state.V.map(copy), T: state.T.map(copy),
      explored: state.explored, names: state.names,
    };
    if (name[0] === "V") {
      const index = Number(name.slice(1));
      if (!Number.isInteger(index) || index < 0 || index > 3) return next;
      next.V = maintainRect(next.V, index, p);
      next.T = keepAllOnEllipse(ellipseFrom(next.V), next.T);
    } else {
      const index = POINT_NAMES.indexOf(name);
      if (index < 0) return next;
      next.T[index] = keepOnEllipse(ellipseFrom(next.V), p);
    }
    return next;
  }

  const legalMoves = () => ["V0", "V1", "V2", "V3", ...POINT_NAMES];

  /**
   * The page's claims, measured on the current diagram: tangency, the two
   * tangents that contain each tangent-triangle corner, the concurrence of
   * A[i]T[i] at S, and — the heart of the page — the collinearity of M[0..2].
   */
  function claims(state) {
    const g = compute(state);
    const scale = Math.max(1, g.ellipse.center.x, g.ellipse.center.y,
      Math.abs(g.ellipse.A), Math.abs(g.ellipse.B)) * 4;
    const tol = 1e-5 * scale;
    const verticesFinite = g.vertices.length === 3 && g.vertices.every(finite);
    const tangentsFinite = g.tangents.every(Boolean);

    let tangentsTouch = tangentsFinite;
    for (let i = 0; tangentsTouch && i < 3; i++) {
      const l = g.tangents[i], p = state.T[i];
      const onTangent = (q) => Math.abs(
        ((p.x - g.ellipse.center.x) * (q.x - g.ellipse.center.x)) / (g.ellipse.A * g.ellipse.A) +
        ((p.y - g.ellipse.center.y) * (q.y - g.ellipse.center.y)) / (g.ellipse.B * g.ellipse.B) - 1,
      ) < 1e-5;
      tangentsTouch = onTangent(l.p) && onTangent(l.q);
    }

    /* Each corner is the intersection of the two tangents at its neighbours. */
    let verticesOnTangents = verticesFinite && tangentsFinite;
    for (let i = 0; verticesOnTangents && i < 3; i++) {
      const j = (i + 1) % 3;
      verticesOnTangents =
        distToLine(g.vertices[i], g.tangents[j].p, g.tangents[j].q) < tol &&
        distToLine(g.vertices[i], g.tangents[(j + 1) % 3].p, g.tangents[(j + 1) % 3].q) < tol;
    }

    const meetingsFinite = g.meetings.length === 3 && g.meetings.every(finite);
    const concurrent = Boolean(meetingsFinite && g.S) && g.cevians.every((l) =>
      distToLine(g.S, l.p, l.q) < tol);

    /* A[i]A[j] must be the tangent at the remaining touch point. */
    let cornerLinesAreTangents = verticesFinite && tangentsFinite;
    for (let i = 0; cornerLinesAreTangents && i < 3; i++) {
      const j = (i + 1) % 3;
      const k = (i + 2) % 3;
      cornerLinesAreTangents =
        distToLine(state.T[k], g.vertices[i], g.vertices[j]) < tol;
    }

    const crossingsFinite = g.M.every(finite);
    const collinear = Boolean(crossingsFinite && g.line) && g.M.every((p) =>
      distToLine(p, g.line.p, g.line.q) < tol);

    return {
      tangentsTouch, verticesOnTangents, concurrent, collinear, cornerLinesAreTangents,
      verticesFinite, meetingsFinite, tangentsFinite, crossingsFinite,
      S: g.S, M: g.M, geometry: g,
    };
  }

  /** Status text for an illustration; there is nothing to win or lose. */
  function describe(state) {
    const c = claims(state);
    if (c.geometry.noDraw || !c.crossingsFinite) {
      return "Keep the three touch points apart so all three crossings exist.";
    }
    if (state.explored && c.collinear) {
      return "The three crossings lie on one straight line. The hexagon story in Pascal's theorem says they must.";
    }
    return `Three crossings: (${Math.round(c.M[0].x)}, ${Math.round(c.M[0].y)}), ` +
      `(${Math.round(c.M[1].x)}, ${Math.round(c.M[1].y)}), ` +
      `(${Math.round(c.M[2].x)}, ${Math.round(c.M[2].y)}). Press Check the theorem.`;
  }

  /** The position handed to Track, in board units. */
  function position(state) {
    const c = claims(state);
    return {
      V: state.V.map(copy), T: state.T.map(copy),
      ellipse: c.geometry.ellipse, S: c.S, M: c.M, line: c.geometry.line,
      explored: state.explored, names: state.names,
    };
  }

  /** An illustration cannot be won or lost. */
  function result(/* state */) {
    return null;
  }

  return {
    EPS, VIEW, POINT_NAMES, START_ANGLES,
    ellipseFrom, pointAt, orientation, signedAngle, keepOnEllipse,
    keepAllOnEllipse, maintainRect, line, intersect, intersectLines,
    circleTangent, tangentAt, distToLine, barycenter, isInside, defineLine,
    compute, start, clamp, clampCorner, move, legalMoves, claims, describe,
    position, result,
  };
})();
