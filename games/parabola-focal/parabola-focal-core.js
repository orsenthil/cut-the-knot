"use strict";

/*
 * Parabola Focal — the geometry behind Alexander Bogomolny's Java applet
 * ParabolaFocal (cut-the-knot.org/Curriculum/Geometry/ParabolaFocal.shtml).
 *
 * The applet draws y = x²/(4a) with a = 50 board units, vertex at
 * (W/2, H-a-Dh), focus at (W/2, H-2a-Dh) and a horizontal directrix at
 * y = H-Dh (Dh = 10). A slider with value t puts A at x = W/2+t; the applet
 * rounds the parabola's y to a whole pixel with integer division, trunc(t²/200).
 * It also computes the foot A' of A on the directrix, T the midpoint of FA',
 * the tangent through A with slope -t/(2a), and the equal-angle arcs at A.
 * Its six "Show" checkboxes only control what is painted; it has no game,
 * no win and no loss. The slider's whole range is -250 to 260, starting at 50.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. Moves
 * return a new position; they never change the one they were given.
 */

const ParabolaFocalCore = (() => {
  // ParabolaFocalCanvas constructor, DrawParabola and ParabolaFocalPanel.
  const WIDTH = 400;
  const HEIGHT = 300;
  const FOCAL = 50;          // A in the bytecode: the focal length
  const DH = 10;             // the directrix sits this far above the bottom
  const DT = 2;              // the curve's drawing step
  const N = 5;               // the applet's unused arc-count field
  const T_START = 50;        // Scrollbar(HORIZONTAL, 50, 10, -250, 260)
  const T_MIN = -250;
  const T_MAX = 260;
  const TOGGLES = ["names", "focus", "axes", "directrix", "tangent", "statement"];
  const SHOW = {
    names: false, focus: false, axes: false,
    directrix: false, tangent: false, statement: false,
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (a, b) => a.x * b.y - a.y * b.x;

  /** ParabolaFocalCanvas.Parabola(t): Java int division, truncating to zero. */
  function parabola(t) {
    return Math.trunc((t * t) / (4 * FOCAL));
  }

  /** ParabolaFocalCanvas.Compute(height, t). */
  function computeY(height, t) {
    return height - FOCAL - parabola(t) - DH;
  }

  /** The unrounded curve, used only to measure the page's mathematical claims. */
  function idealY(t) {
    return HEIGHT - FOCAL - DH - (t * t) / (4 * FOCAL);
  }

  function clampT(t) {
    if (!Number.isFinite(t)) return T_START;
    return clamp(Math.round(t), T_MIN, T_MAX);
  }

  /** Keep the drawn point A in the saved position, as plain data. */
  function withP(s) {
    return { ...s, P: { x: WIDTH / 2 + s.t, y: computeY(HEIGHT, s.t) } };
  }

  /** The opening picture: the scrollbar's initial value and six off switches. */
  function start(options) {
    const o = options || {};
    const s = {
      t: Number.isFinite(o.t) ? clampT(o.t) : T_START,
      ...SHOW,
      moves: 0,
      explored: false,
    };
    for (const name of TOGGLES) {
      if (typeof o[name] === "boolean") s[name] = o[name];
    }
    return withP(s);
  }

  /** GeoSDoub.ComputeAngle(p,q,r) — angle at p, in degrees. */
  function angleDeg(p, q, r) {
    const pq = dist(p, q), pr = dist(p, r);
    if (!pq || !pr) return NaN; // at the vertex T coincides with A
    const cos = (dist(p, q) ** 2 + dist(p, r) ** 2 - dist(q, r) ** 2) / (2 * pq * pr);
    return (Math.acos(clamp(cos, -1, 1)) * 180) / Math.PI;
  }

  /** GeoSDoub.FindOrientation(p,q,r): +1 for one turn, -1 for the other. */
  function orientation(p, q, r) {
    const a = sub(q, p), b = sub(r, p);
    return cross(a, b) > 0 ? 1 : -1;
  }

  /** The whole construction at `state`, in the applet's 400x300 board units. */
  function compute(state) {
    const s = state || start();
    const t = s.t;
    const origin = { x: WIDTH / 2, y: HEIGHT - FOCAL - DH };
    const focus = { x: WIDTH / 2, y: HEIGHT - 2 * FOCAL - DH };
    const P = { x: WIDTH / 2 + t, y: computeY(HEIGHT, t) };
    const AP = { x: P.x, y: HEIGHT - DH };
    const T = { x: (focus.x + AP.x) / 2, y: (focus.y + AP.y) / 2 };
    const slope = -t / (2 * FOCAL);       // dy/dx of the tangent
    const PT = { x: P.x + FOCAL, y: P.y - FOCAL * (t / (2 * FOCAL)) };

    // DrawParabola: x from -min(W/2, round(sqrt(4a(H-a)))+1) to +that, step Dt.
    const reach = Math.min(WIDTH / 2, Math.round(Math.sqrt(4 * FOCAL * (HEIGHT - FOCAL))) + 1);
    const curve = [];
    for (let x = -reach; x <= reach; x += DT) {
      curve.push({ x: WIDTH / 2 + x, y: computeY(HEIGHT, x) });
    }

    return {
      t, origin, focus, P, AP, T, PT, slope, curve,
      directrixY: HEIGHT - DH,
      focusRadius: 3,
      // The angle the statement draws at A, between AA' and the bisector AT.
      angleDeg: angleDeg(P, AP, T),
      orientation: orientation(P, AP, T),
      show: Object.fromEntries(TOGGLES.map((name) => [name, !!s[name]])),
    };
  }

  /**
   * Independent continuous measurements, straight from the page's claims.
   * All of these use the exact curve, not the applet's pixel-rounded drawing.
   */
  function ideal(t) {
    const x = t;
    const y = idealY(t);
    const A = { x, y };
    const F = { x: 0, y: HEIGHT - 2 * FOCAL - DH };
    const AP = { x, y: HEIGHT - DH };
    const T = { x: x / 2, y: HEIGHT - FOCAL - DH };
    const tangent = { x: 1, y: -t / (2 * FOCAL) };
    const AF = dist(A, F), AAp = dist(A, AP);
    const tangentRay = { x: A.x + tangent.x, y: A.y + tangent.y };
    const halfAF = angleDeg(A, tangentRay, F);
    const halfAAp = angleDeg(A, tangentRay, AP);
    // Signed side of the tangent: negative is the focus's side.
    const side = (u) => {
      const B = { x: u, y: idealY(u) };
      return cross(tangent, sub(B, A)) / Math.hypot(tangent.x, tangent.y);
    };
    return {
      A, F, AP, T, tangent, AF, AAp,
      equidistanceError: Math.abs(AF - AAp),
      angleErrorDeg: Math.abs(halfAF - halfAAp),
      bisectorErrorDeg: t === 0 ? 0 :
        Math.abs(angleDeg(T, A, F) - 90) + Math.abs(angleDeg(T, A, AP) - 90),
      halfAF, halfAAp,
      perpendicularDot: dot(tangent, sub(F, AP)),
      tangentAtMidpoint: (T.y - A.y) - tangent.y * (T.x - A.x),
      focusSide: cross(tangent, sub(F, A)) / Math.hypot(tangent.x, tangent.y), side,
    };
  }

  /** The moves a player can make: the slider, dragging A, six switches, reset. */
  function legalMoves(state) {
    return [
      { type: "slider", min: T_MIN, max: T_MAX },
      { type: "point", name: "A" },
      ...TOGGLES.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /** A pointer on the board becomes the nearest slider value, snapped to the curve. */
  function sliderFromPoint(p) {
    if (!finite(p)) return null;
    return clampT(p.x - WIDTH / 2);
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "slider") {
      if (!Number.isInteger(m.t) || m.t < T_MIN || m.t > T_MAX) return null;
      next = { ...state, t: clampT(m.t) };
    } else if (m.type === "point") {
      if (m.name !== "A") return null;
      const t = sliderFromPoint(m.point);
      if (t === null) return null;
      next = { ...state, t };
    } else if (m.type === "toggle") {
      if (!TOGGLES.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "reset") {
      // The applet has no reset; this one restores the slider and keeps the
      // six Show switches, as the other illustrated ports keep their view.
      next = { ...start(), ...Object.fromEntries(TOGGLES.map((n) => [n, state[n]])) };
    }
    if (!next) return null;
    return withP({ ...next, moves: (state.moves || 0) + 1, explored: true });
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, FOCAL, DH, DT, N, T_START, T_MIN, T_MAX, TOGGLES, SHOW,
    parabola, computeY, idealY, clampT, start, compute, ideal, angleDeg,
    orientation, legalMoves, sliderFromPoint, move, result,
    clamp, finite, sub, dot, dist, cross,
  };
})();
