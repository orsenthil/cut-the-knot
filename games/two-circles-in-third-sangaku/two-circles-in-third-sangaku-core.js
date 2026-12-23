"use strict";

/*
 * Two Circles In Third Sangaku, from Alexander Bogomolny's applet
 * TwoCirclesInThirdSangaku.
 *
 * A circle C with centre V meets a horizontal chord L in E and F. X is a
 * point of the chord. On opposite sides of the chord, two circles touch the
 * chord at X and touch C from inside: the upper circle (centre U, radius a)
 * and the lower circle (centre Wl, radius b). The sangaku claim is that the
 * ratio a/b does not depend on where X sits on the chord: with R the radius
 * of C and d the signed vertical distance from V to the chord,
 * a/b = (R - d)/(R + d).
 *
 * The applet's own computation (GetUpperCircle/GetLowerCircle) is ported
 * literally: with p = Vx - Xx and d = Vy - Ey (screen y grows downwards),
 * a = (R^2 - p^2 - d^2)/2(R + d) and b = (R^2 - p^2 - d^2)/2(R - d).
 * M and N are the points of tangency with C, found by the applet's Extend
 * (from V through the small centre, out by the small radius); R and S are
 * the top and bottom of C; P and Q are the far ends of the small diameters
 * through X; T is PR meet QS and lies on the chord; W is RS meet the chord.
 *
 * Three handles are draggable: V (the centre), E (one end of the chord)
 * and X (the point on the chord). Dragging X or E keeps X on the chord:
 * after the drag X.y is set to E.y, exactly as in the applet's mouse handlers.
 * The applet draws nothing when |VE| < 1, and its Get*Circle returns null
 * (which the applet turns into NoDraw) when a radius comes out negative,
 * i.e. when X has left the circle.
 *
 * No document, no window, no storage: this file defines one global so the
 * page loads it with a plain <script> and Node loads it in the logic test.
 */

const TwoCirclesInThirdSangakuCore = (() => {
  const HANDLES = ["V", "E", "X"];
  const DET_MIN = 1; // GeoSDoub.Intersect: |det| < 1 gives NaN

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Intersection of the infinite lines a-b and c-d (GeoSDoub.Intersect). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y;
    const b1 = b.x - a.x;
    const c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y;
    const b2 = d.x - c.x;
    const c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - b1 * a2;
    if (!(Math.abs(det) >= DET_MIN)) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - c1 * b2) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** The applet's Extend(outer, inner, r): from outer through inner, out by r. */
  function extend(outer, inner, r) {
    const dx = inner.x - outer.x;
    const dy = inner.y - outer.y;
    const len = Math.hypot(dx, dy);
    const t = (len + r) / len;
    return { x: outer.x + dx * t, y: outer.y + dy * t };
  }

  const nanPoint = () => ({ x: NaN, y: NaN });

  function emptyDerived() {
    return {
      R: NaN, F: nanPoint(),
      upper: null, lower: null,
      P: nanPoint(), Q: nanPoint(), Rp: nanPoint(), Sp: nanPoint(),
      T: nanPoint(), M: nanPoint(), N: nanPoint(), W: nanPoint(),
    };
  }

  /**
   * The applet's Compute. Returns a fresh state; when nothing can be drawn
   * (|VE| < 1, a negative radius, or a zero denominator) the previous derived
   * picture is kept but flagged noDraw, as the applet keeps its fields.
   */
  function recompute(state) {
    const { V, E, X } = state;
    const R = dist(V, E);
    const prev = state.derived || emptyDerived();
    if (!(R >= 1)) {
      return { ...state, noDraw: true, valid: false, derived: prev };
    }
    const d = V.y - E.y; // signed distance V -> chord, screen y downwards
    const p = V.x - X.x;
    const numerator = R * R - p * p - d * d;
    const a = numerator / (2 * (R + d));
    const b = numerator / (2 * (R - d));
    if (!(a >= 0) || !(b >= 0) || !Number.isFinite(a) || !Number.isFinite(b)) {
      return { ...state, noDraw: true, valid: false, derived: prev };
    }
    const upper = { x: X.x, y: X.y - a, radius: a };
    const lower = { x: X.x, y: X.y + b, radius: b };
    // Chord meets C again at F: horizontal line y = E.y, other intersection.
    const half = Math.sqrt(Math.max(0, R * R - d * d));
    const left = { x: V.x - half, y: E.y };
    const right = { x: V.x + half, y: E.y };
    const F = dist(left, E) < 1 ? right : left;
    const P = { x: upper.x, y: upper.y - a };
    const Q = { x: lower.x, y: lower.y + b };
    const Rp = { x: V.x, y: V.y - R };
    const Sp = { x: V.x, y: V.y + R };
    const T = intersect(P, Rp, Q, Sp);
    const M = extend(V, upper, a);
    const N = extend(V, lower, b);
    const W = intersect(Rp, Sp, E, F);
    return {
      ...state,
      noDraw: false,
      valid: true,
      derived: { R, F, upper, lower, P, Q, Rp, Sp, T, M, N, W },
    };
  }

  /** The starting picture of init(): V the canvas centre, E offset, X midway. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 480 : o.width;
    const height = o.height === undefined ? 320 : o.height;
    const V = { x: Math.trunc(width / 2), y: Math.trunc(height / 2) };
    const E = {
      x: V.x - Math.trunc(width / 5),
      y: V.y - Math.trunc(height / 8),
    };
    const X = { x: (V.x + E.x) / 2, y: E.y };
    const show = o.show === undefined ? false : !!o.show;
    return recompute({
      width, height, V, E, X,
      distX: (V.x + E.x) / 2,
      showNames: o.showNames === undefined ? show : !!o.showNames,
      showHint: o.showHint === undefined ? show : !!o.showHint,
      checked: false,
      drags: 0,
      derived: null,
    });
  }

  /**
   * A drag of V, E or X. Dragging E moves the chord and X follows its height;
   * dragging X slides it along the chord (its y is reset to E.y), as in the
   * applet's mouseDragged/mouseReleased handlers.
   */
  function withPoint(state, name, point) {
    const p = copy(point);
    let V = copy(state.V), E = copy(state.E), X = copy(state.X);
    if (name === "V") {
      V = p;
    } else if (name === "E") {
      E = p;
      X = { x: X.x, y: E.y };
    } else if (name === "X") {
      X = p;
      X.y = E.y;
    } else {
      return state;
    }
    return recompute({ ...state, V, E, X, checked: false, drags: state.drags + 1 });
  }

  function legalMoves(state) {
    return HANDLES.slice();
  }

  function move(state, m) {
    return m ? withPoint(state, m.name, m.point) : null;
  }

  /** Radii, signed distances and both sides of the page's ratio claim. */
  function measure(state) {
    const { V, E, X } = state;
    const der = state.derived || emptyDerived();
    const R = der.R;
    const d = V.y - E.y;
    const p = V.x - X.x;
    const a = der.upper ? der.upper.radius : NaN;
    const b = der.lower ? der.lower.radius : NaN;
    const ratio = a / b;
    const predicted = (R - d) / (R + d);
    const residual = Math.abs(ratio - predicted);
    const finite = state.valid && [a, b, ratio, predicted].every(Number.isFinite);
    return {
      R, d, p, a, b, ratio, predicted, residual,
      numerator: R * R - p * p - d * d,
      T: der.T, M: der.M, N: der.N, W: der.W,
      P: der.P, Q: der.Q, Rp: der.Rp, Sp: der.Sp,
      chordY: E.y,
      tOnChord: Number.isFinite(der.T.y) && Math.abs(der.T.y - E.y) < 1e-7,
      holds: finite && b !== 0 && residual < 1e-9,
      noDraw: state.noDraw,
    };
  }

  /** Mark the picture explored when the ratio identity is measurable. */
  function checkClaim(state) {
    const m = measure(state);
    return { ...state, checked: m.holds };
  }

  function result(state) {
    return state.checked ? "done" : null;
  }

  return {
    start, recompute, withPoint, legalMoves, move, measure, checkClaim, result,
    intersect, extend, dist,
  };
})();
