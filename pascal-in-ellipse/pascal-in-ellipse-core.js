"use strict";

/*
 * Pascal in Ellipse — the geometry behind Alexander Bogomolny's Java applet
 * PascalInEllipse (cut-the-knot.org/Curriculum/Geometry/PascalInEllipse.shtml;
 * the live page now shows a GeoGebra picture, but the archived page embeds
 * the applet at WIDTH=450 HEIGHT=400 with ShowNames=0).
 *
 * The applet fixes an ellipse with a draggable rectangle whose four corners
 * mirror about a fixed centre. Six draggable points A..F on the ellipse form a
 * hexagon. The intersections of its three pairs of opposite sides,
 *   P = AB ∩ DE,   Q = FA ∩ CD,   R = EF ∩ BC,
 * always lie on one line: Pascal's theorem. The "Show names" checkbox only
 * adds the letters A..F and P,Q,R; it changes no geometry.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. The
 * arithmetic follows the bytecode literally: CTKEllipse.EllipseAt /
 * KeepOnEllipse / MaintainRect, GeoSDoub.ComputeSignedAngle and Intersect
 * (with its |det| < 1 parallel cut-off), and Compute's Dist(P,Q) > 0.1 guard
 * that leaves the previous blue line on screen when P and Q collide.
 */

const PascalInEllipseCore = (() => {
  const VIEW = { width: 450, height: 400 };
  const EPS = 1e-9;
  const PARALLEL_EPS = 1;        // GeoSDoub.Intersect: |det| < 1 means NaN
  const LINE_MIN = 0.1;          // PascalInEllipseCanvas.Compute: Dist(P,Q) > .1
  const CENTRE_GUARD = 10;       // PointIsGood: both |x-cx| and |y-cy| <= 10
  const CORNER_NAMES = ["V0", "V1", "V2", "V3"];
  const POINT_NAMES = ["A", "B", "C", "D", "E", "F"];
  const CROSS_NAMES = ["P", "Q", "R"];
  const HANDLES = [...CORNER_NAMES, ...POINT_NAMES];
  /* The six angles passed to CTKEllipse.EllipseAt in the applet's init(). */
  const START_ANGLES = [
    -2.356194490192345,        // -3π/4
    1.5707963267948966,        //  π/2
    -0.5235987755982988,       // -π/6
    2.356194490192345,         //  3π/4
    -1.5707963267948966,       // -π/2
    1.0471975511965976,        //  π/3
  ];
  const SIDES = [
    ["A", "B"], ["B", "C"], ["C", "D"], ["D", "E"], ["E", "F"], ["F", "A"],
  ];

  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** CTKEllipse(MoveablePoint[]) and EllipseUpdated. */
  function ellipseFrom(V) {
    const center = { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 };
    return {
      center,
      /* CTKEllipse.Inf, 200 units to the right of the centre. */
      inf: { x: center.x + 200, y: center.y },
      A: (V[1].x - V[0].x) / 2,
      B: (V[1].y - V[2].y) / 2,
    };
  }

  /** CTKEllipse.EllipseAt(t). */
  function pointAt(e, t) {
    return { x: e.center.x + e.A * Math.cos(t), y: e.center.y + e.B * Math.sin(t) };
  }

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise. */
  function orientation(a, b, c) {
    return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle, used by CTKEllipse.KeepOnEllipse. */
  function signedAngle(a, b, c) {
    const cosine = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) /
      (2 * dist(a, b) * dist(a, c));
    const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** CTKEllipse.KeepOnEllipse: slide a dragged dot back onto the ellipse. */
  function keepOnEllipse(e, p) {
    if (Math.abs(e.A) < EPS || Math.abs(e.B) < EPS) return copy(p);
    const u = { x: (p.x - e.center.x) / e.A, y: (p.y - e.center.y) / e.B };
    if (sqDist(u, { x: 0, y: 0 }) < EPS * EPS) return pointAt(e, 0);
    /* The applet builds centre+u before taking the signed angle. */
    const onUnitCircle = { x: e.center.x + u.x, y: e.center.y + u.y };
    return pointAt(e, signedAngle(e.center, e.inf, onUnitCircle));
  }

  /** CTKEllipse.KeepAllOnEllipse, after a rectangle corner is moved. */
  function keepAllOnEllipse(e, points) {
    if (Array.isArray(points)) return points.map((p) => keepOnEllipse(e, p));
    /* The state keeps the dots by name, so return the same shape. */
    return Object.fromEntries(POINT_NAMES.map((n) => [n, keepOnEllipse(e, points[n])]));
  }

  /**
   * CTKEllipse.MaintainRect: one corner dragged, the other three mirror about
   * the centre. The centre and the ellipse itself never move during a drag.
   */
  function maintainRect(V, index, p) {
    const center = ellipseFrom(V).center;
    const dx = center.x - p.x, dy = center.y - p.y;
    const v = V.map(copy);
    v[index] = copy(p); // Mover.UpdateLocation has already moved the selected point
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

  /** DoubLine(p,q): the applet stores two points, not line coefficients. */
  const line = (p, q) => ({ p: copy(p), q: copy(q) });

  /**
   * GeoSDoub.Intersect(a,b,c,d) from the bytecode. Cramer's rule with the
   * applet's |det| < 1 test: nearly parallel sides produce NaN, not null.
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  const intersectLines = (l, m) => intersect(l.p, l.q, m.p, m.q);

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distToLine(p, a, b) {
    const len = dist(a, b);
    if (!len) return Infinity;
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  }

  /**
   * PascalInEllipseCanvas.Compute: the three crossings and the blue line
   * through P and Q. When P and Q are closer than 0.1 units the applet keeps
   * the LM line it had before, so `previous` is threaded through here too.
   */
  function geometry(state, previous) {
    const e = ellipseFrom(state.V);
    const sides = SIDES.map(([u, v]) => line(state.P[u], state.P[v]));
    const P = intersectLines(sides[0], sides[3]);       // AB ∩ DE
    const Q = intersectLines(sides[5], sides[2]);       // FA ∩ CD
    const R = intersectLines(sides[4], sides[1]);       // EF ∩ BC
    const fresh = finite(P) && finite(Q) && dist(P, Q) > LINE_MIN
      ? line(P, Q) : null;
    return {
      ellipse: e, sides, P, Q, R,
      pascalLine: fresh || previous || null,
      freshLine: Boolean(fresh),
      stale: !fresh && !!previous,
      nan: !finite(P) || !finite(Q) || !finite(R),
    };
  }

  /** The opening picture: rectangle centred on the board, six points at init's angles. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : VIEW.width;
    const height = Number.isFinite(o.height) ? o.height : VIEW.height;
    const cx = Math.trunc(width / 2), cy = Math.trunc(height / 2);
    const a = Math.trunc(width / 3), b = Math.trunc(height / 3); // Java int / 3
    const V = [
      { x: cx - a, y: cy + b }, { x: cx + a, y: cy + b },
      { x: cx + a, y: cy - b }, { x: cx - a, y: cy - b },
    ];
    const e = ellipseFrom(V);
    const P = {};
    START_ANGLES.forEach((t, i) => { P[POINT_NAMES[i]] = pointAt(e, t); });
    const s = {
      view: { width, height }, V, P,
      names: o.names === true, explored: false, moves: 0, lastLine: null,
    };
    if (o.V && o.V.length === 4 && o.V.every(finite)) s.V = o.V.map(copy);
    if (o.points) {
      for (const name of POINT_NAMES) {
        if (finite(o.points[name])) s.P[name] = copy(o.points[name]);
      }
    }
    if (typeof o.names === "boolean") s.names = o.names;
    s.lastLine = geometry(s, null).pascalLine;
    return s;
  }

  /** The moves the illustration accepts: ten handles, a names toggle, Check and Reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "handle", name,
        point: name[0] === "V" ? state.V[Number(name[1])] : state.P[name] })),
      { type: "names" }, { type: "check" }, { type: "reset" },
    ];
  }

  /**
   * Move one handle, or press one button. Corner drags obey PointIsGood's
   * 10-pixel centre guard; dot drags are projected back onto the ellipse.
   */
  function move(state, name, p) {
    if (name === "names") {
      return { ...state, names: !state.names, moves: state.moves + 1 };
    }
    if (name === "check") {
      return { ...state, explored: true, moves: state.moves + 1 };
    }
    if (name === "reset") {
      return { ...start({ width: state.view.width, height: state.view.height,
        names: state.names }), moves: state.moves + 1 };
    }
    if (!finite(p)) return null;
    const next = {
      view: { ...state.view }, V: state.V.map(copy),
      P: Object.fromEntries(POINT_NAMES.map((n) => [n, copy(state.P[n])])),
      names: state.names, explored: state.explored, moves: state.moves + 1,
      lastLine: null,
    };
    if (name[0] === "V") {
      const i = Number(name.slice(1));
      if (!Number.isInteger(i) || i < 0 || i > 3) return null;
      const e = ellipseFrom(state.V);
      if (Math.abs(p.x - e.center.x) <= CENTRE_GUARD &&
          Math.abs(p.y - e.center.y) <= CENTRE_GUARD) return null;
      next.V = maintainRect(next.V, i, p);
      next.P = keepAllOnEllipse(ellipseFrom(next.V), next.P);
    } else {
      if (!POINT_NAMES.includes(name)) return null;
      next.P[name] = keepOnEllipse(ellipseFrom(next.V), p);
    }
    next.explored = true;
    next.lastLine = geometry(next, state.lastLine).pascalLine;
    return next;
  }

  /** The page's claim, measured on the current diagram. */
  function claims(state, previous) {
    const g = geometry(state, previous === undefined ? state.lastLine : previous);
    const scale = Math.max(1, g.ellipse.center.x, g.ellipse.center.y,
      Math.abs(g.ellipse.A), Math.abs(g.ellipse.B)) * 4;
    const tol = 1e-5 * scale;
    const collinear = finite(g.R) && finite(g.P) && finite(g.Q) &&
      distToLine(g.R, g.P, g.Q) < tol;
    return { geometry: g, collinear, tol,
      crossingsFinite: finite(g.P) && finite(g.Q) && finite(g.R) };
  }

  /** What the status line says about the picture; no win or loss exists. */
  function describe(state) {
    const c = claims(state);
    if (c.geometry.nan) {
      return "A pair of opposite sides is nearly parallel. Move a dot so all three crossings come back.";
    }
    if (!c.geometry.freshLine) {
      return "P and Q are almost on top of each other, so the blue line stays where it was. Move a dot to separate them.";
    }
    if (state.explored && c.collinear) {
      return "P, Q and R lie on one blue line. Pascal's theorem holds for this hexagon too.";
    }
    return "The blue line through P and Q also passes through R. Drag the dots to test Pascal's theorem.";
  }

  /** The plain position saved for the player's record and the tutor. */
  function position(state) {
    const g = geometry(state, state.lastLine);
    return {
      view: { ...state.view }, V: state.V.map(copy),
      P: Object.fromEntries(POINT_NAMES.map((n) => [n, copy(state.P[n])])),
      crossings: { P: copy(g.P), Q: copy(g.Q), R: copy(g.R) },
      pascalLine: g.pascalLine
        ? { p: copy(g.pascalLine.p), q: copy(g.pascalLine.q) } : null,
      names: state.names, explored: state.explored, moves: state.moves,
    };
  }

  /** An illustration has no win or loss; it counts as done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    VIEW, EPS, PARALLEL_EPS, LINE_MIN, CENTRE_GUARD,
    CORNER_NAMES, POINT_NAMES, CROSS_NAMES, HANDLES, START_ANGLES, SIDES,
    ellipseFrom, pointAt, orientation, signedAngle, keepOnEllipse,
    keepAllOnEllipse, maintainRect, line, intersect, intersectLines,
    distToLine, geometry, start, legalMoves, move, claims, describe,
    position, result, dist, finite, copy,
  };
})();
