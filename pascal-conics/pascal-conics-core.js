"use strict";

/*
 * Pascal Conics — the geometry behind Alexander Bogomolny's Java applet
 * PascalConics (cut-the-knot.org/Curriculum/Geometry/PascalConics.shtml;
 * the live page still embeds the applet under CODE="PascalConics").
 *
 * The applet starts with an ellipse in a resizable rectangle. Five points
 * A..E ride on the ellipse and a free point X sits just outside its right
 * edge. With P = AB ∩ DE fixed, it builds XLine = PX, Q = PX ∩ CD,
 * R = PX ∩ BC, EF = ER, FA = AQ and F = EF ∩ FA. Pascal's theorem puts F
 * back on the same conic for every X.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. The
 * arithmetic follows the bytecode closely, including its quirks: the ellipse
 * fills a rectangle of Java-integer width/3 by height/3, not the whole canvas;
 * GeoSDoub.Intersect calls lines parallel at |determinant| < 1 pixel;
 * CTKEllipse.KeepOnEllipse snaps by a signed angle from the point (cx+200,cy);
 * the ellipse centre stays fixed when a rectangle corner is dragged; the
 * 10-pixel guard on those drags is a cross, not a disk; and names start hidden.
 */

const PascalConicsCore = (() => {
  // The applet tag on the live page is WIDTH=500 HEIGHT=450; getParameterInfo
  // mentions 400 by 300 only as an alternative suggestion.
  const WIDTH = 500;
  const HEIGHT = 450;
  const CENTRE_GUARD = 10;     // PointIsGood: a corner is refused within 10px
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect's pixel-scale cut-off
  const INF_OFFSET = 200;      // CTKEllipse.KeepOnEllipse uses (cx+200, cy)

  // CTKEllipse.EllipseAt's starting parameters in PascalConicsCanvas.init().
  const ANGLES = {
    A: -3 * Math.PI / 4,
    B: Math.PI / 2,
    C: -Math.PI / 6,
    D: 3 * Math.PI / 4,
    E: -Math.PI / 2,
    X: Math.PI / 3,
  };
  const CORNERS = ["V0", "V1", "V2", "V3"];
  const RIDERS = ["A", "B", "C", "D", "E"];
  const MOVABLE = [...RIDERS, "X"];
  const HANDLES = [...MOVABLE, ...CORNERS];
  const DERIVED = ["P", "Q", "R", "F"];
  const LINE_NAMES = ["AB", "BC", "CD", "DE", "EF", "FA", "XLine"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const nanPoint = () => ({ x: NaN, y: NaN });

  const EllipseFromCorners = (V) => ({
    center: { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 },
    a: (V[1].x - V[0].x) / 2,
    b: (V[1].y - V[2].y) / 2,
  });

  /** CTKEllipse.EllipseAt(t): centre + (a cos t, b sin t). */
  function ellipseAt(e, t) {
    return { x: e.center.x + e.a * Math.cos(t), y: e.center.y + e.b * Math.sin(t) };
  }

  const ellipse = (s) => ({ center: copy(s.center), a: s.a, b: s.b });

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return nanPoint();
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const den = cross(sub(b, a), sub(d, c));
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), sub(d, c)) / den;
    return add(a, mul(sub(b, a), t));
  }

  /** GeoSDoub.FindOrientation(o,a,b): +1 for a left turn, -1 otherwise. */
  function orientation(o, a, b) {
    return cross(sub(a, o), sub(b, o)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle(o,a,b): unsigned angle with a turn sign. */
  function signedAngle(o, a, b) {
    const oa = sub(a, o), ob = sub(b, o);
    const numerator = dot(oa, oa) + dot(ob, ob) - dot(sub(b, a), sub(b, a));
    const denom = 2 * Math.hypot(oa.x, oa.y) * Math.hypot(ob.x, ob.y);
    const angle = Math.acos(clamp(numerator / denom, -1, 1));
    return orientation(o, a, b) === 1 ? angle : -angle;
  }

  /**
   * CTKEllipse.KeepOnEllipse(m): normalise the dragged point to the circle
   * map, measure its signed angle from (cx+200, cy), and put it back on the
   * ellipse at that angle. The division by a zero axis is deliberately left
   * as NaN, as it is in Java.
   */
  function keepOnEllipse(p, e) {
    const u = (p.x - e.center.x) / e.a;
    const v = (p.y - e.center.y) / e.b;
    const q = { x: e.center.x + e.a * u, y: e.center.y + e.b * v };
    const inf = { x: e.center.x + INF_OFFSET, y: e.center.y };
    return ellipseAt(e, signedAngle(e.center, inf, q));
  }

  /** CTKEllipse.MaintainRect: the dragged corner moves, the others mirror. */
  function maintainRect(V, which, point, center) {
    const out = V.map(copy);
    const dx = center.x - point.x;
    const dy = center.y - point.y;
    out[which] = copy(point);
    if (which === 0) {
      out[1] = { x: center.x + dx, y: center.y - dy };
      out[2] = { x: center.x + dx, y: center.y + dy };
      out[3] = { x: center.x - dx, y: center.y + dy };
    } else if (which === 1) {
      out[0] = { x: center.x + dx, y: center.y - dy };
      out[2] = { x: center.x - dx, y: center.y + dy };
      out[3] = { x: center.x + dx, y: center.y + dy };
    } else if (which === 2) {
      out[0] = { x: center.x + dx, y: center.y + dy };
      out[1] = { x: center.x - dx, y: center.y + dy };
      out[3] = { x: center.x + dx, y: center.y - dy };
    } else if (which === 3) {
      out[0] = { x: center.x - dx, y: center.y + dy };
      out[1] = { x: center.x + dx, y: center.y + dy };
      out[2] = { x: center.x + dx, y: center.y - dy };
    }
    return out;
  }

  /** PascalConicsCanvas.Compute(), in the applet's own order. */
  function compute(s) {
    const P = intersect(s.A, s.B, s.D, s.E);      // AB ∩ DE
    const XLine = { a: P, b: s.X };
    const Q = intersect(P, s.X, s.C, s.D);       // PX ∩ CD
    const R = intersect(P, s.X, s.B, s.C);       // PX ∩ BC
    const EF = { a: s.E, b: R };
    const FA = { a: Q, b: s.A };
    const F = intersect(s.E, R, Q, s.A);         // ER ∩ AQ
    const lines = {
      AB: { a: s.A, b: s.B }, BC: { a: s.B, b: s.C },
      CD: { a: s.C, b: s.D }, DE: { a: s.D, b: s.E },
      EF, FA, XLine,
    };
    return {
      P, Q, R, F, lines,
      nan: {
        P: !finite(P), Q: !finite(Q), R: !finite(R), F: !finite(F),
        XLine: !finite(P) || !finite(s.X),
        EF: !finite(R), FA: !finite(Q),
      },
    };
  }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return Infinity;
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * Coefficients [A,B,C,D,E,F] of A*x² + B*x*y + C*y² + D*x + E*y + F = 0
   * through five points. Used by the logic test to check the page's conic
   * claim without reusing the ellipse equation the construction came from.
   */
  function conicThrough(points) {
    const rows = points.map((p) => [p.x * p.x, p.x * p.y, p.y * p.y, p.x, p.y, 1]);
    const m = rows.map((r) => r.slice());
    const pivots = [];
    let row = 0;
    for (let col = 0; col < 6 && row < 5; col++) {
      let pivot = -1, best = 1e-12;
      for (let i = row; i < 5; i++) {
        if (Math.abs(m[i][col]) > best) { best = Math.abs(m[i][col]); pivot = i; }
      }
      if (pivot < 0) continue;
      [m[row], m[pivot]] = [m[pivot], m[row]];
      const d = m[row][col];
      for (let j = col; j < 6; j++) m[row][j] /= d;
      for (let i = 0; i < 5; i++) {
        if (i === row || Math.abs(m[i][col]) < 1e-14) continue;
        const factor = m[i][col];
        for (let j = col; j < 6; j++) m[i][j] -= factor * m[row][j];
      }
      pivots.push(col);
      row++;
    }
    const free = [];
    for (let col = 0; col < 6; col++) if (!pivots.includes(col)) free.push(col);
    if (free.length !== 1) return null;
    const v = new Array(6).fill(0);
    v[free[0]] = 1;
    for (let i = row - 1; i >= 0; i--) {
      const col = pivots[i];
      let sum = 0;
      for (let j = col + 1; j < 6; j++) sum += m[i][j] * v[j];
      v[col] = -sum;
    }
    return v;
  }

  const conicValue = (c, p) =>
    c[0] * p.x * p.x + c[1] * p.x * p.y + c[2] * p.y * p.y + c[3] * p.x + c[4] * p.y + c[5];

  /** The opening picture, transcribed from PascalConicsCanvas.init(). */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const e = {
      center: finite(o.center) ? copy(o.center) : { x: width / 2, y: height / 2 },
      // Java int division in init(): width/3 and height/3.
      a: Number.isFinite(o.a) ? o.a : Math.trunc(width / 3),
      b: Number.isFinite(o.b) ? o.b : Math.trunc(height / 3),
    };
    const V = [
      { x: e.center.x - e.a, y: e.center.y + e.b },
      { x: e.center.x + e.a, y: e.center.y + e.b },
      { x: e.center.x + e.a, y: e.center.y - e.b },
      { x: e.center.x - e.a, y: e.center.y - e.b },
    ];
    const s = {
      width, height, V, center: e.center, a: e.a, b: e.b,
      showNames: o.showNames === true,
      moves: 0,
    };
    for (const name of RIDERS) {
      const angle = o.angles && Number.isFinite(o.angles[name]) ? o.angles[name] : ANGLES[name];
      s[name] = ellipseAt(e, angle);
    }
    // X = EllipseAt(π/3) + (width / 3.5, -trunc(height / 5)). With the
    // applet's 500x450 canvas this lands near (476, 265), inside the frame
    // but outside the ellipse, ready to be dragged.
    const defaultX = add(ellipseAt(e, ANGLES.X), {
      x: width / 3.5, y: -Math.trunc(height / 5),
    });
    s.X = finite(o.X) ? copy(o.X) : defaultX;
    return s;
  }

  /** The moves the illustration accepts: ten handles, a toggle and reset. */
  function legalMoves(state) {
    return [
      ...MOVABLE.map((name) => ({ type: "point", name, point: state[name] })),
      ...CORNERS.map((name) => ({ type: "corner", name, point: state[name] })),
      { type: "showNames", value: !state.showNames },
      { type: "reset" },
    ];
  }

  function handlePoint(state, name) {
    if (CORNERS.includes(name)) return state.V[CORNERS.indexOf(name)];
    if (MOVABLE.includes(name)) return state[name];
    return null;
  }

  /** Apply one move, returning a new position or null when it is refused. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "reset") {
      const fresh = start({ showNames: state.showNames });
      fresh.moves = state.moves + 1;
      return fresh;
    }
    if (m.type === "showNames") {
      return {
        ...state,
        showNames: typeof m.value === "boolean" ? m.value : !state.showNames,
        moves: state.moves + 1,
      };
    }
    if (!finite(m.point)) return null;
    const p = copy(m.point);
    const next = {
      ...state, center: copy(state.center), V: state.V.map(copy),
    };
    if (m.type === "point") {
      if (!MOVABLE.includes(m.name)) return null;
      next[m.name] = m.name === "X" ? p : keepOnEllipse(p, ellipse(state));
    } else if (m.type === "corner") {
      const which = CORNERS.indexOf(m.name);
      if (which < 0) return null;
      // PointIsGood rejects a corner within 10px of the centre in *either*
      // coordinate (an L-shaped guard, not a disk).
      if (Math.abs(p.x - state.center.x) <= CENTRE_GUARD ||
          Math.abs(p.y - state.center.y) <= CENTRE_GUARD) return null;
      next.V = maintainRect(state.V, which, p, state.center);
      const e = EllipseFromCorners(next.V);
      next.a = e.a;
      next.b = e.b;
      for (const name of RIDERS) next[name] = keepOnEllipse(state[name], ellipse(next));
    } else {
      return null;
    }
    next.moves = state.moves + 1;
    return next;
  }

  /** Nothing to win: the picture counts as explored after the first change. */
  function result(state) {
    return state && state.moves > 0 ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTRE_GUARD, PARALLEL_EPS, INF_OFFSET,
    ANGLES, CORNERS, RIDERS, MOVABLE, HANDLES, DERIVED, LINE_NAMES,
    start, legalMoves, move, result, handlePoint,
    compute, ellipse, ellipseAt, keepOnEllipse, maintainRect,
    intersect, intersectExact, orientation, signedAngle,
    distanceToLine, conicThrough, conicValue, EllipseFromCorners,
    add, sub, mul, dot, cross, dist, midpoint, copy, finite, clamp, nanPoint,
  };
})();
