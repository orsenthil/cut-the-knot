"use strict";

/*
 * Van Lamoen — the illustration behind vanLamoenCanvas.
 *
 * Two squares share the corner C of a triangle ABC: on BC the square is
 * B-A_b-A_c-C, and on CA the square is C-B_c-B_a-A. Bottema's theorem says
 * the midpoint of A_b-B_a does not move when C moves. At 45 degrees that
 * midpoint is the point the applet marks. For other slider angles theta two
 * further points appear: M_l, the apex of the isosceles triangle on AB whose
 * base angles are theta (and, at the same time, the midpoint of X_l-Y_l),
 * and M_u, the apex of the isosceles triangle on A_c-B_c whose base angles
 * are 90-theta (and the midpoint of X_u-Y_u). Van Lamoen's claim is that
 * C, M_l and M_u always lie on one straight line, with
 * M_l - C = tan(theta) * (M_u - C).
 *
 * The one idea the code relies on: everything is built from quarter turns.
 * GeoSDoub.Rotate turns a point about a pivot; the two ways of turning C
 * cancel in a midpoint sum, and multiplying that cancellation by
 * t = tan(theta) (or 1/t) only scales the result. That is why the
 * isosceles-triangle points and the X/Y midpoints agree, and why the ratio
 * above is exactly t.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, VanLamoenCore, so the page loads it with a
 * plain <script> and porting/check-van-lamoen.mjs loads it in Node. The
 * position is plain data (numbers, strings, booleans, plain objects), so it
 * can be saved and handed to the tutor as it is. Functions take a position
 * and return new objects; nothing passed in is changed.
 */
const VanLamoenCore = (() => {
  const HALF_PI = Math.PI / 2;
  const EPS = 1e-9;
  const VIEW = { width: 400, height: 250 }; // the canvas size the applet suggests
  // The panel's Scrollbar(value=45, visible=5, minimum=5, maximum=90):
  // AWT stops getValue() at maximum - visibleAmount, i.e. 85.
  const ANGLE = { min: 5, max: 85, initial: 45, scrollbarMaximum: 90, visible: 5 };

  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const vec = (p, q) => ({ x: q.x - p.x, y: q.y - p.y });
  const dot = (u, v) => u.x * v.x + u.y * v.y;
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
  const closePoint = (p, q, tol) =>
    Boolean(p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol));

  /** GeoSDoub.Rotate(P, Q, angle, orientation), in y-down screen coordinates. */
  function rotate(pivot, point, angle, orientation) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    const dx = point.x - pivot.x, dy = point.y - pivot.y;
    return {
      x: pivot.x + cs * dx - orientation * sn * dy,
      y: pivot.y + orientation * sn * dx + cs * dy,
    };
  }

  /** Canvas.CutPoint(P, Q, t): the point P + t (Q - P) on the line PQ. */
  function cutPoint(p, q, t) {
    return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) };
  }

  /**
   * Canvas.Isosceles(P, Q, degrees), transcribed: from the midpoint of PQ
   * step by (P - Q) scaled by tan(degrees)/2, turned through a quarter turn:
   * (mid.x + dy/2, mid.y - dx/2) with dx, dy already multiplied by the tangent.
   */
  function isosceles(p, q, degrees) {
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const dx = (p.x - q.x) * Math.tan((degrees * Math.PI) / 180);
    const dy = (p.y - q.y) * Math.tan((degrees * Math.PI) / 180);
    return { x: mx + dy / 2, y: my - dx / 2 };
  }

  /**
   * The starting diagram, placed exactly as vanLamoenCanvas.init places it on
   * its suggested 400x250 canvas. The three checkboxes start unchecked.
   */
  function start(options) {
    const o = options || {};
    const angle = Math.round(clamp(
      o.angle === undefined ? ANGLE.initial : o.angle, ANGLE.min, ANGLE.max));
    if (o.points) {
      return {
        A: copy(o.points.A), B: copy(o.points.B), C: copy(o.points.C),
        angle,
        showNames: Boolean(o.showNames),
        showLine: Boolean(o.showLine),
        extraLines: Boolean(o.extraLines),
      };
    }
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    const cx = width / 2, cy = height / 2;
    const dx = width / 8, dy = height / 3;
    return {
      A: { x: cx - dx, y: cy + dy / 2 },
      B: { x: cx + dx, y: cy + dy / 2 },
      C: {
        x: cx + dx * Math.cos(Math.PI / 3),
        y: cy - dx * Math.sin(Math.PI / 3),
      },
      angle,
      showNames: false,
      showLine: false,
      extraLines: false,
    };
  }

  /**
   * One redraw of vanLamoenCanvas.Draw / DrawMs / DrawExtra:
   *   FormSquare(B, C, A_b, A_c); FormSquare(C, A, B_c, B_a);
   *   X_l = B + t(A_b - B), Y_l = A + t(B_a - A)         (t = tan(angle))
   *   X_u = A_c + (1/t)(A_b - A_c), Y_u = B_c + (1/t)(B_a - B_c)
   *   M_l = Isosceles(A, B, -angle), M_u = Isosceles(B_c, A_c, 90 - angle).
   * The midpoints of X_lY_l and X_uY_u are returned too (MlMid, MuMid); the
   * theorem says they are the same points as M_l and M_u.
   */
  function figure(state) {
    const { A, B, C } = state;
    const Ab = rotate(B, C, HALF_PI, 1);
    const Ac = rotate(C, B, HALF_PI, -1);
    const Bc = rotate(C, A, HALF_PI, 1);
    const Ba = rotate(A, C, HALF_PI, -1);
    const t = Math.tan((state.angle * Math.PI) / 180);
    const Xl = cutPoint(B, Ab, t);
    const Yl = cutPoint(A, Ba, t);
    const Xl2 = cutPoint(Ac, Ab, 1 / t);
    const Yu = cutPoint(Bc, Ba, 1 / t);
    const Ml = isosceles(A, B, -state.angle);
    const Mu = isosceles(Bc, Ac, 90 - state.angle);
    return {
      A, B, C, Ab, Ac, Bc, Ba,
      Xl, Yl, Xu: Xl2, Yu,
      Ml, Mu,
      MlMid: midpoint(Xl, Yl),
      MuMid: midpoint(Xl2, Yu),
      bottemaMidpoint: midpoint(Ab, Ba),
      t,
    };
  }

  /** |cross| / dot for the unsigned angle at `vertex`: false when degenerate. */
  function tangentAt(vertex, p, q) {
    const u = vec(vertex, p), v = vec(vertex, q);
    const d = dot(u, v);
    if (Math.hypot(u.x, u.y) < EPS || Math.hypot(v.x, v.y) < EPS || d <= 0) return null;
    return Math.abs(cross(u, v)) / d;
  }

  /** The unsigned angle at `vertex`, in radians, or null when degenerate. */
  function angleAt(vertex, p, q) {
    const u = vec(vertex, p), v = vec(vertex, q);
    if (Math.hypot(u.x, u.y) < EPS || Math.hypot(v.x, v.y) < EPS) return null;
    return Math.atan2(Math.abs(cross(u, v)), dot(u, v));
  }

  /** Each claim made by the article, checked at this diagram. */
  function claims(state) {
    const f = figure(state);
    const pts = [f.A, f.B, f.C, f.Ab, f.Ac, f.Bc, f.Ba];
    const scale = Math.max(1, ...pts.map((p) => Math.hypot(p.x, p.y)));
    const tol = 1e-7 * scale;
    const base = distance(f.A, f.B);
    const m = f.bottemaMidpoint;
    const rightIsosceles = (apex, p, q) =>
      base > 1 && close(dot(vec(apex, p), vec(apex, q)), 0, tol * scale) &&
      close(distance(apex, p), distance(apex, q), tol);
    const tanEq = (got, want) => got !== null && close(got, want, 1e-7 * Math.max(1, Math.abs(want)));
    const tanXlCB = tangentAt(f.C, f.Xl, f.B);
    const tanMlAB = tangentAt(f.A, f.Ml, f.B);
    const tanXuCAc = tangentAt(f.C, f.Xu, f.Ac);
    const tanMuAcBc = tangentAt(f.Ac, f.Mu, f.Bc);
    const a1 = angleAt(f.B, f.Ml, f.A);
    const a2 = angleAt(f.C, f.Xl, f.B);
    // The closed form of Bottema's midpoint: only A and B appear. R is the
    // quarter turn (-y, x) in these coordinates, the turn that sends C to A_b
    // about B.
    const closed = {
      x: (f.A.x + f.B.x) / 2 - (f.A.y - f.B.y) / 2,
      y: (f.A.y + f.B.y) / 2 + (f.A.x - f.B.x) / 2,
    };
    return {
      squares:
        close(distance(f.B, f.Ab), distance(f.B, f.C), tol) &&
        close(distance(f.C, f.Ac), distance(f.C, f.B), tol) &&
        close(distance(f.C, f.Bc), distance(f.C, f.A), tol) &&
        close(distance(f.A, f.Ba), distance(f.A, f.C), tol) &&
        close(dot(vec(f.B, f.Ab), vec(f.B, f.C)), 0, tol * scale) &&
        close(dot(vec(f.A, f.Ba), vec(f.A, f.C)), 0, tol * scale),
      bottemaFormula: closePoint(m, closed, tol),
      bottemaRightIsosceles: rightIsosceles(m, f.A, f.B),
      bottemaOtherRightIsosceles: rightIsosceles(m, f.Ac, f.Bc),
      mlIsMidpoint: closePoint(f.Ml, f.MlMid, tol),
      muIsMidpoint: closePoint(f.Mu, f.MuMid, tol),
      collinear:
        close(cross(vec(f.C, f.Ml), vec(f.C, f.Mu)), 0, tol * scale * Math.max(1, base)),
      ratioVector: closePoint(f.Ml,
        { x: f.C.x + f.t * (f.Mu.x - f.C.x), y: f.C.y + f.t * (f.Mu.y - f.C.y) }, tol),
      parallel:
        close(cross(vec(f.Xl, f.Yl), vec(f.Xu, f.Yu)), 0, tol * scale * Math.max(1, base)),
      anglesEqual: a1 !== null && a2 !== null && close(a1, a2, 1e-9),
      tanXlCB: tanEq(tanXlCB, f.t),
      tanMlAB: tanEq(tanMlAB, f.t),
      tanXuCAc: tanEq(tanXuCAc, 1 / f.t),
      tanMuAcBc: tanEq(tanMuAcBc, 1 / f.t),
      at45: state.angle !== 45 ||
        (closePoint(f.Ml, m, tol) && closePoint(f.Mu, m, tol)),
    };
  }

  /** A new position with one of A, B, C moved; the options are carried over. */
  function withPoint(state, name, p) {
    const next = {
      A: copy(state.A), B: copy(state.B), C: copy(state.C),
      angle: state.angle,
      showNames: state.showNames,
      showLine: state.showLine,
      extraLines: state.extraLines,
    };
    if (next[name]) next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** With one of the applet's three checkboxes changed. */
  function withOption(state, name, value) {
    const next = withPoint(state, "", state.A);
    if (name === "showNames" || name === "showLine" || name === "extraLines") {
      next[name] = Boolean(value);
    }
    return next;
  }

  /** The slider, an integer angle from 5 to 85 degrees, as in the panel. */
  function withAngle(state, degrees) {
    const next = withPoint(state, "", state.A);
    next.angle = Math.round(clamp(degrees, ANGLE.min, ANGLE.max));
    return next;
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    HALF_PI, VIEW, ANGLE, rotate, distance, midpoint, cutPoint, isosceles,
    start, figure, claims, withPoint, withOption, withAngle, result,
  };
})();
