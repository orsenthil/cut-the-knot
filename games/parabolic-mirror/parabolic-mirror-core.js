"use strict";

/*
 * Parabolic Mirror — the geometry behind Alexander Bogomolny's Java applet
 * ParabolicMirror (cut-the-knot.org/Curriculum/Geometry/ParabolicMirror.shtml;
 * the live page still embeds the applet).
 *
 * The applet draws a fixed dish on a 400x300 canvas: Parabola(x) = x*x/(4*A)
 * with A = 50, so the curve has vertex (200, 250) and focal length A. Rays are
 * drawn from a red source at (200, 50) to equally spaced points on the dish,
 * then vertically up to the top edge — a sketch of the mirror property. Its
 * only control is the N scrollbar (0..60, starting at 5); its Dn spacing is
 * max(4, (width/2)/N). The fields P, PT, Tt = 120 and T are leftovers from the
 * "Parabolic Mirror, Theory" sibling: the illustration never moves them.
 *
 * This port follows the page's statement: the source starts at the *true*
 * focus (200, 200), one focal length above the vertex, where the reflected
 * rays really are parallel to the axis. "Original spot" restores the red dot
 * at (200, 50), and the unused Tt = 120 is reused as the starting spot of a
 * point that can be dragged along the dish.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them.
 */

const ParabolicMirrorCore = (() => {
  // Applet defaults, straight from ParabolicMirrorCanvas and the panel.
  const WIDTH = 400;
  const HEIGHT = 300;
  const A = 50;             // Parabola(x) = x*x/4/A
  const DT = 2;             // step in DrawParabola
  const DH = 0;             // vertical offset in Compute
  const N_MIN = 0;
  const N_MAX = 60;
  const N_START = 5;        // Scrollbar(HORIZONTAL, 5, 5, 0, 60)
  const TT_START = 120;     // inherited from ParabolaMirror's Tt scrollbar
  const EDGE = 6;           // keep a handle visible inside the viewBox
  const DN_FLOOR = 4;       // SetN: Math.max(4.0, (width/2)/N)

  const finite = (v) => typeof v === "number" && Number.isFinite(v);
  const finitePoint = (p) => !!p && finite(p.x) && finite(p.y);
  const round = Math.round;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Parabola(x) in the applet, x measured sideways from the axis. */
  function parabola(s, x) {
    return (x * x) / (4 * s.A);
  }

  /** Compute(t, x) with t = H in DrawParabola: screen y at that offset. */
  function yAt(s, x) {
    return s.H - s.A - parabola(s, x) - s.Dh;
  }

  /** DrawParabola's L = min(W/2, round(sqrt(4*A*(H-A)))+1). Dh is not used. */
  function halfWidth(s) {
    const reach = s.H - s.A;
    const root = reach > 0 ? Math.sqrt(4 * s.A * reach) : 0;
    return Math.max(0, Math.min(s.W / 2, round(root) + 1));
  }

  /** The curve's geometric focus: one focal length A above its vertex. */
  function focus(s) {
    return { x: s.W / 2, y: s.H - 2 * s.A - s.Dh };
  }

  /** DrawFocus's red dot: H/2 - 2*A - Dh, at the rim height by default. */
  function originalSource(s) {
    return { x: s.W / 2, y: round(s.H / 2 - 2 * s.A - s.Dh) };
  }

  /** SetN: spacing of the sampled rays; N = 0 has no spacing to speak of. */
  function spacing(s) {
    return s.N > 0 ? Math.max(DN_FLOOR, (s.W / 2) / s.N) : Infinity;
  }

  /** DrawParabola's polyline, sampled exactly where the applet samples it. */
  function curve(s) {
    const L = halfWidth(s);
    const pts = [];
    for (let t = -L; t <= L; t += s.Dt) {
      pts.push({ x: s.W / 2 + t, y: round(yAt(s, t)) });
    }
    return pts;
  }

  /**
   * DrawRays' two loops. `incident` are the light-gray lines from the source
   * down to the dish, `outgoing` the vertical segments back up to y = 0, and
   * `central` the single vertical ray at the axis. N = 0 draws nothing.
   */
  function rays(s) {
    const incident = [];
    const outgoing = [];
    const step = spacing(s);
    const src = s.source;
    const L = s.W / 2;
    if (s.N === 0) return { incident, outgoing, central: null };
    // The applet's second loop starts at i = 0: that one vertical central ray
    // is also the first of the foreground segments it draws.
    const central = { from: src, to: { x: L, y: 0 } };
    outgoing.push(central);

    for (let i = 1; i < s.N; i++) {
      const off = i * step;
      const y = round(yAt(s, off));
      const xr = round(L + off);
      const xl = round(2 * L - xr);
      const right = { x: xr, y };
      const left = { x: xl, y };
      incident.push({ from: src, to: right }, { from: src, to: left });
      outgoing.push({ from: right, to: { x: xr, y: 0 } }, { from: left, to: { x: xl, y: 0 } });
    }
    return { incident, outgoing, central };
  }

  /**
   * The law of reflection at the dish point with sideways offset t, worked in
   * mathematical coordinates (y up). The tangent there has slope t/(2*A);
   * reflecting the incoming vector d across it gives
   * r = 2*(d·u)/(u·u)*u - d, with u = (1, t/(2*A)). For a source at the focus
   * r.x is exactly zero: the outgoing ray is parallel to the axis.
   */
  function reflection(s, t, sourcePoint) {
    const src = sourcePoint || s.source;
    const p = { x: s.W / 2 + t, y: yAt(s, t) };
    const d = { x: p.x - src.x, y: src.y - p.y };
    const u = { x: 1, y: t / (2 * s.A) };
    const k = (2 * (d.x * u.x + d.y * u.y)) / (u.x * u.x + u.y * u.y);
    return { x: k * u.x - d.x, y: k * u.y - d.y };
  }

  /** Angle of the outgoing ray away from "straight up", in radians. */
  function offAxis(s, t, sourcePoint) {
    const r = reflection(s, t, sourcePoint);
    return Math.atan2(Math.abs(r.x), r.y);
  }

  /**
   * The reverse path: a ray arriving from far away parallel to the axis
   * reflects through the focus. Return where that reflected ray crosses the
   * axis (mathematical y), for the logic test's check of the page's telescope
   * claim in reverse.
   */
  function axisCrossing(s, t) {
    if (Math.abs(t) < 1e-9) return focusMathY(s); // the vertex ray is the axis
    const p = { x: s.W / 2 + t, y: yAt(s, t) };
    const d = { x: 0, y: -1 };                 // straight down in math coords
    const u = { x: 1, y: t / (2 * s.A) };
    const k = (2 * (d.x * u.x + d.y * u.y)) / (u.x * u.x + u.y * u.y);
    const r = { x: k * u.x - d.x, y: k * u.y - d.y };
    if (Math.abs(r.x) < 1e-15) return focusMathY(s);
    const scale = -t / r.x;                    // travel from x = t to x = 0
    return -p.y + scale * r.y;
  }

  function focusMathY(s) {
    return -focus(s).y;
  }

  function clampSource(s, p) {
    if (!finitePoint(p)) return { ...s.source };
    return { x: s.W / 2, y: clamp(p.y, EDGE, s.H - s.A - s.Dh - EDGE) };
  }

  function clampOffset(s, t) {
    if (!finite(t)) return s.t;
    return clamp(t, -halfWidth(s), halfWidth(s));
  }

  function hitPoint(s) {
    return { x: s.W / 2 + s.t, y: yAt(s, s.t) };
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const s = {
      W: finite(o.width) ? o.width : WIDTH,
      H: finite(o.height) ? o.height : HEIGHT,
      A: finite(o.A) && o.A > 0 ? o.A : A,
      Dt: finite(o.Dt) && o.Dt > 0 ? o.Dt : DT,
      Dh: finite(o.Dh) ? o.Dh : DH,
      N: finite(o.N) ? clamp(round(o.N), N_MIN, N_MAX) : N_START,
      t: finite(o.t) ? o.t : TT_START,
      source: null,
      moves: 0,
      explored: false,
    };
    s.t = clampOffset(s, s.t);
    s.source = finitePoint(o.source)
      ? clampSource(s, o.source)
      : (o.originalSpot ? originalSource(s) : focus(s));
    return s;
  }

  /** The controls the player has, with their current settings. */
  function legalMoves(state) {
    return [
      { type: "rays", N: state.N },
      { type: "source", point: state.source },
      { type: "hit", t: state.t },
      { type: "focus" },
      { type: "original" },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "rays") {
      if (!finite(m.N)) return null;
      const N = round(m.N);
      if (N < N_MIN || N > N_MAX) return null;
      next = { ...state, N };
    } else if (m.type === "source") {
      if (!finitePoint(m.point)) return null;
      next = { ...state, source: clampSource(state, m.point) };
    } else if (m.type === "hit") {
      if (!finite(m.t)) return null;
      next = { ...state, t: clampOffset(state, m.t) };
    } else if (m.type === "focus") {
      next = { ...state, source: focus(state) };
    } else if (m.type === "original") {
      next = { ...state, source: originalSource(state) };
    } else if (m.type === "reset") {
      next = start({
        width: state.W, height: state.H, A: state.A,
        Dt: state.Dt, Dh: state.Dh,
      });
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win: it is done once it is explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  function atFocus(state) {
    const f = focus(state);
    return Math.abs(state.source.x - f.x) < 0.5 && Math.abs(state.source.y - f.y) < 0.5;
  }

  return {
    WIDTH, HEIGHT, A, DT, DH, N_MIN, N_MAX, N_START, TT_START, DN_FLOOR, EDGE,
    start, legalMoves, move, result, atFocus,
    parabola, yAt, halfWidth, focus, originalSource, spacing,
    curve, rays, reflection, offAxis, axisCrossing, focusMathY,
    clampSource, clampOffset, hitPoint,
  };
})();
