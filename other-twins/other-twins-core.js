"use strict";

/*
 * Other Twins, from Alexander Bogomolny's applet OtherTwins and its page
 * "Another Pair of Twins in Arbelos".
 *
 * An arbelos is a big semicircle on AB with two small ones on AC and CB. Let
 * C be where the small arcs meet and D the top of the upright through C. The
 * page states three things: Archimedes' two circles on the sides of CD are
 * equal; the circle with diameter CD has the area of the arbelos (Book of
 * Lemmas, Proposition 4); and the smallest circle enclosing the twins is
 * equal to that "big brother". All three are checked over thousands of
 * positions in porting/check-other-twins.mjs.
 *
 * The Java applet's ApolloniusCircle built its BigCircle with radius |AB|,
 * twice the radius of the drawn big arc. Its four computed circles were then
 * 8/3 times too big and partly off the canvas. This core keeps the page's
 * geometry; the check script has a literal transcription of the applet's
 * arithmetic and records the difference.
 *
 * This file is only the logic: no document, no window, no storage. It defines
 * one global, OtherTwinsCore. The position is plain JSON data: the x
 * coordinates of the three draggable points A, C and B on a fixed baseline.
 */
const OtherTwinsCore = (() => {
  // OtherTwinsCanvas.init() with the page's <applet WIDTH=500 HEIGHT=400>:
  // w/2 = 250, min(w,h)/2 - margin = 200/2 - 30 = 170, baseline = floor(5h/6).
  const WIDTH = 500;
  const HEIGHT = 400;
  const MARGIN = 30;
  const GAP = 5; // PointIsEligible's local "5"
  const BASE_Y = Math.floor(HEIGHT * 5 / 6); // 333
  const HALF_SPAN = Math.min(WIDTH, HEIGHT) / 2 - MARGIN; // 170
  const START_AX = WIDTH / 2 - HALF_SPAN; // 80
  const START_BX = WIDTH / 2 + HALF_SPAN; // 420
  // C = 0.3*A.x + 0.7*B.x = 318 (the applet's own starting weighting).
  const START_CX = 0.3 * START_AX + 0.7 * START_BX;

  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const number = (v, fallback) => (Number.isFinite(v) ? v : fallback);

  /** Put three x coordinates on the board with C between A and B. */
  function arrange(ax, bx, cx) {
    const a = clamp(number(ax, START_AX), GAP, WIDTH - GAP);
    const b = clamp(number(bx, START_BX), GAP, WIDTH - GAP);
    const lo = Math.min(a, b), hi = Math.max(a, b);
    return {
      ax: a, bx: b,
      cx: clamp(number(cx, START_CX), lo + GAP, hi - GAP),
    };
  }

  /** The opening position, or a caller's position clamped the same way. */
  function start(options) {
    const o = options || {};
    return arrange(
      o.ax === undefined ? START_AX : o.ax,
      o.bx === undefined ? START_BX : o.bx,
      o.cx === undefined ? START_CX : o.cx);
  }

  /**
   * Drag one point along the baseline. PointIsEligible fixes which of its
   * neighbours it may pass; a drag beyond a neighbour stops at the gap.
   * Never change the given position.
   */
  function setPoint(state, name, x) {
    const s = start(state);
    const v = number(x, s.ax);
    if (name === "A") return { ax: clamp(v, GAP, s.cx - GAP), bx: s.bx, cx: s.cx };
    if (name === "B") return { ax: s.ax, bx: clamp(v, s.cx + GAP, WIDTH - GAP), cx: s.cx };
    if (name === "C") return { ax: s.ax, bx: s.bx, cx: clamp(v, s.ax + GAP, s.bx - GAP) };
    return s;
  }

  /** The applet's strict inequalities, before a drag is accepted. */
  function eligible(state, name, x) {
    const s = start(state);
    if (!Number.isFinite(x)) return false;
    if (name === "A") return x > GAP && x < s.cx - GAP;
    if (name === "B") return x > s.cx + GAP && x < WIDTH - GAP;
    if (name === "C") return x > s.ax + GAP && x < s.bx - GAP;
    return false;
  }

  /** Everything the page draws and reports, derived from the three x's. */
  function geometry(state) {
    const s = start(state);
    const a = s.cx - s.ax;
    const b = s.bx - s.cx;
    const r1 = a / 2;
    const r2 = b / 2;
    const r = r1 + r2;
    const A = { x: s.ax, y: BASE_Y };
    const B = { x: s.bx, y: BASE_Y };
    const C = { x: s.cx, y: BASE_Y };
    const O = { x: (s.ax + s.bx) / 2, y: BASE_Y };
    const O1 = { x: (s.ax + s.cx) / 2, y: BASE_Y };
    const O2 = { x: (s.cx + s.bx) / 2, y: BASE_Y };

    // Book of Lemmas, Proposition 5. Each twin touches the upright through
    // C, so its centre is t from C sideways and 2*sqrt(r_i*t) above the base.
    const t = r > 0 ? (r1 * r2) / r : 0;
    const leftTwin = {
      center: { x: C.x - t, y: BASE_Y - 2 * Math.sqrt(Math.max(0, r1 * t)) },
      radius: t,
    };
    const rightTwin = {
      center: { x: C.x + t, y: BASE_Y - 2 * Math.sqrt(Math.max(0, r2 * t)) },
      radius: t,
    };

    // ComputePointsAndCircles() takes the two outermost points on the line
    // joining the twin centres; their midpoint and separation give the
    // smallest circle enclosing both equal twins.
    const dx = leftTwin.center.x - rightTwin.center.x;
    const dy = leftTwin.center.y - rightTwin.center.y;
    const separation = Math.hypot(dx, dy);
    const outerLeft = separation > 0 ? {
      x: leftTwin.center.x + (dx / separation) * t,
      y: leftTwin.center.y + (dy / separation) * t,
    } : leftTwin.center;
    const outerRight = separation > 0 ? {
      x: rightTwin.center.x - (dx / separation) * t,
      y: rightTwin.center.y - (dy / separation) * t,
    } : rightTwin.center;
    const enclosing = {
      center: { x: (outerLeft.x + outerRight.x) / 2, y: (outerLeft.y + outerRight.y) / 2 },
      radius: (separation + t + t) / 2,
      diameterEnds: [outerLeft, outerRight],
    };

    // ComputePointsAndCircles(): D is where the upright through C meets the
    // big arc, so CD = sqrt(AC*CB). Proposition 4's circle has diameter CD.
    const height = Math.sqrt(Math.max(0, a * b));
    const D = { x: C.x, y: BASE_Y - height };
    const brother = {
      center: { x: (C.x + D.x) / 2, y: (C.y + D.y) / 2 },
      radius: height / 2,
      diameterEnds: [C, D],
    };

    // Semicircles, so the arbelos is half the full-annulus difference.
    const arbelosArea = Math.PI * (r * r - r1 * r1 - r2 * r2) / 2;
    return {
      a: a, b: b, r1: r1, r2: r2, r: r, t: t,
      A: A, B: B, C: C, D: D, O: O, O1: O1, O2: O2,
      leftTwin: leftTwin, rightTwin: rightTwin,
      enclosing: enclosing, brother: brother,
      height: height,
      arbelosArea: arbelosArea,
      brotherArea: Math.PI * brother.radius * brother.radius,
      enclosingArea: Math.PI * enclosing.radius * enclosing.radius,
      twinArea: Math.PI * t * t,
    };
  }

  /** A compact, JSON-safe position for Track.state and the tutor. */
  function position(state) {
    const s = start(state);
    const g = geometry(s);
    const round = (v) => Number(v.toFixed(6));
    return {
      A: { x: round(g.A.x), y: round(g.A.y) },
      C: { x: round(g.C.x), y: round(g.C.y) },
      B: { x: round(g.B.x), y: round(g.B.y) },
      r1: round(g.r1), r2: round(g.r2), r: round(g.r),
      twinRadius: round(g.t),
      brotherRadius: round(g.brother.radius),
      enclosingRadius: round(g.enclosing.radius),
      arbelosArea: round(g.arbelosArea),
      brotherArea: round(g.brotherArea),
    };
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, MARGIN: MARGIN, GAP: GAP, BASE_Y: BASE_Y,
    HALF_SPAN: HALF_SPAN, DIAMETER: 2 * HALF_SPAN,
    START_AX: START_AX, START_BX: START_BX, START_CX: START_CX,
    arrange: arrange, start: start, setPoint: setPoint, eligible: eligible,
    geometry: geometry, position: position,
  };
})();
