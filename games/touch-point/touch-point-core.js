"use strict";

/*
 * Touch Point, from Alexander Bogomolny's applet TouchPoint.
 *
 * A point P slides along the side BC of a triangle ABC. The line AP cuts the
 * triangle into ABP and ACP. In "incircles" mode the applet draws the incircle
 * of each; in "excircles" mode, the excircle of each opposite P. Each circle
 * touches the line AP at one point. The idea: the two circles touch AP at the
 * same point exactly when P is the point where the incircle (respectively the
 * excircle opposite A) of ABC touches BC; at that moment the applet also draws
 * that circle of ABC. More generally the gap between the two touch points on
 * AP is the distance from P to that touch point on BC (Theorem 1').
 *
 * The position is plain data: the corners A, B, C, the fraction t of the way
 * from B to C at which P sits (the applet keeps P at the same fraction when B
 * or C is dragged), and the mode. Nothing here touches the page.
 * Defines one global, TouchPointCore.
 */
const TouchPointCore = (() => {
  const W = 400, H = 300;          // the area the corners may be dragged in
  const MARGIN = 10;
  const R = Math.min(W, H) / 6;    // the applet's start size unit (here scaled up by SCALE)
  const SCALE = 1.9;
  const START_T = 0.3;             // the applet's CreateMidPoint(0.3)
  const SNAP = 1;                  // the applet's CheckPoint: within 1 pixel
  const MODES = ["in", "ex"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const pt = (p) => ({ x: p.x, y: p.y });
  const area2 = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function foot(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    if (!l2) return pt(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** The circle tangent to the three side lines of p,q,r that lies inside (kind "in") or opposite p ("ex"). */
  function circleOf(kind, p, q, r) {
    if (Math.abs(area2(p, q, r)) < 1e-9) return null;
    const a = dist(q, r), b = dist(r, p), c = dist(p, q);
    let w, den;
    if (kind === "in") { w = [a, b, c]; den = a + b + c; }
    else { w = [-a, b, c]; den = -a + b + c; }       // excenter opposite p
    const center = {
      x: (w[0] * p.x + w[1] * q.x + w[2] * r.x) / den,
      y: (w[0] * p.y + w[1] * q.y + w[2] * r.y) / den,
    };
    const radius = Math.abs(area2(p, q, r)) / Math.abs(den);
    return { center, radius };
  }

  function start() {
    const cx = W / 2, cy = H / 2, r = R * SCALE;
    return {
      A: { x: cx + r / 2, y: cy - r },
      B: { x: cx - r, y: cy + r },
      C: { x: cx + r, y: cy + r },
      t: START_T,
      mode: "in",
    };
  }

  const pOf = (s) => ({ x: s.B.x + (s.C.x - s.B.x) * s.t, y: s.B.y + (s.C.y - s.B.y) * s.t });

  function clampPoint(p) {
    return { x: clampN(p.x, MARGIN, W - MARGIN), y: clampN(p.y, MARGIN, H - MARGIN) };
  }

  /** Move corner "A", "B" or "C" (clamped to the area). P keeps its fraction along BC. */
  function withCorner(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "C") return state;
    const next = Object.assign({}, state);
    next[name] = clampPoint(p);
    return next;
  }

  /** Move P to the point of BC nearest to p. */
  function withP(state, p) {
    const dx = state.C.x - state.B.x, dy = state.C.y - state.B.y, l2 = dx * dx + dy * dy;
    const t = l2 ? clampN(((p.x - state.B.x) * dx + (p.y - state.B.y) * dy) / l2, 0, 1) : 0;
    return Object.assign({}, state, { t });
  }

  function withMode(state, mode) {
    return MODES.indexOf(mode) < 0 ? state : Object.assign({}, state, { mode });
  }

  /** Everything the page draws, and the facts about it. */
  function compute(state) {
    const { A, B, C, mode } = state;
    const P = pOf(state);
    const a = dist(B, C), b = dist(C, A), c = dist(A, B), s = (a + b + c) / 2;
    // the applet's CheckPoint: distance from B to where the circle of ABC touches BC
    const target = mode === "in" ? s - b : s - c;
    const gapToT = Math.abs(target - dist(B, P));
    const finished = gapToT < SNAP;
    const inMode = mode === "in";
    const cB = inMode ? circleOf("in", A, B, P) : circleOf("ex", P, A, B);
    const cC = inMode ? circleOf("in", A, C, P) : circleOf("ex", P, A, C);
    const touch = (circ) => (circ ? foot(circ.center, A, P) : null);
    const out = {
      P, a, b, c, s, mode, finished,
      circleB: cB, circleC: cC,
      touchB: touch(cB), touchC: touch(cC),
      whole: null, touchBC: null,
      target, gapToT,
    };
    if (finished) {
      out.whole = circleOf(mode, A, B, C);
      if (out.whole) out.touchBC = foot(out.whole.center, B, C);
    }
    // the gap between the two touch points on AP, and the distance from P to the touch point on BC
    if (out.touchB && out.touchC) out.touchGap = dist(out.touchB, out.touchC);
    const whole = circleOf("in", A, B, C);
    out.incircleTouch = whole ? foot(whole.center, B, C) : null;
    const wex = circleOf("ex", A, B, C);
    out.excircleTouch = wex ? foot(wex.center, B, C) : null;
    return out;
  }

  return { W, H, SNAP, MODES, start, pOf, withCorner, withP, withMode, compute, circleOf, foot, dist };
})();
