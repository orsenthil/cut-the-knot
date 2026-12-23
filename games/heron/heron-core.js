"use strict";

/*
 * Heron's Problem, from Alexander Bogomolny's applet Heron
 * (cut-the-knot.org/Curriculum/Geometry/HeronsProblem.shtml; the live page
 * now shows still images in place of the Java applet, which an archived
 * 2007 copy embeds as <APPLET CODE="Heron" ... Heron.zip>).
 *
 * Two points A and B lie on the same side of a fixed straight line l. Slide
 * C along l to make the broken path A-C-B as short as possible. The trick is
 * to reflect A and B in l: A-C-BB' and B-C-AA' are straight exactly when C
 * is their crossing point K, and that is the shortest path.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, HeronCore. A position is plain data, so
 * it can be handed to the player's record and the tutor as it is. Functions
 * take a position and return a new one; they never change their argument.
 */
const HeronCore = (() => {
  /* The applet's WIDTH=400, HEIGHT=300 defaults; its line is y = HEIGHT/2. */
  const WIDTH = 400;
  const HEIGHT = 300;
  const MID = HEIGHT / 2;
  const INSET = 10;
  /* CheckFinished uses GeoSDoub.Dist(C, K) < 1. */
  const SNAP = 1;
  const NAMES = ["A", "B", "C"];

  const pt = (x, y) => ({ x, y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** A mirror image in the horizontal line y = lineY. */
  const reflect = (p, lineY = MID) => pt(p.x, 2 * lineY - p.y);

  /*
   * The applet folds a dragged A or B back above the line: when its new y
   * is greater than MID it is replaced by 2*MID - y, otherwise it is kept.
   */
  const fold = (y) => (y > MID ? 2 * MID - y : y);

  /**
   * Intersection of the two lines through p0,p1 and p2,p3, written from the
   * cross-product form rather than GeoSDoub.Intersect's line coefficients.
   * The applet's guard (|det| < 1 gives NaN) is kept by the logic test.
   */
  function intersect(p0, p1, p2, p3) {
    const rx = p1.x - p0.x, ry = p1.y - p0.y;
    const sx = p3.x - p2.x, sy = p3.y - p2.y;
    const det = rx * sy - ry * sx;
    if (Math.abs(det) < 1e-12) return null;
    const t = ((p2.x - p0.x) * sy - (p2.y - p0.y) * sx) / det;
    return pt(p0.x + rx * t, p0.y + ry * t);
  }

  /**
   * The optimal C: the intersection of A-BB' and B-AA'. With heights
   * dA = MID - A.y and dB = MID - B.y above the line this is the weighted
   * average (A.x*dB + B.x*dA)/(dA+dB), which the logic test checks against
   * the applet's Intersect and ReflectPointInLine calls.
   */
  function crossing(A, B, lineY = MID) {
    const dA = lineY - A.y, dB = lineY - B.y;
    // When A and B have the same x the two helper lines coincide, and the
    // applet's Intersect returns NaN for them. Report no crossing as well.
    if (Math.abs(A.x - B.x) < 1e-12 ||
        !Number.isFinite(dA + dB) || Math.abs(dA + dB) < 1e-12) return null;
    return pt((A.x * dB + B.x * dA) / (dA + dB), lineY);
  }

  /** The derived picture the applet recomputes on every repaint. */
  function derive(state) {
    const AA = reflect(state.A);
    const BB = reflect(state.B);
    const K = crossing(state.A, state.B);
    return {
      ...state,
      AA,
      BB,
      K,
      close: K !== null && dist(state.C, K) < SNAP,
    };
  }

  /*
   * The applet fills its three random numbers with Math.random, so every
   * opening is different. A fixed sequence is used here instead, so the
   * page, the screenshots and the tutor's example are reproducible; the
   * fractions are fed through the applet's own formulas. They are chosen so
   * that C does not start on the crossing point.
   */
  const OPENING = [0.3, 0.82, 0.35];

  /**
   * The applet's opening: A at x=WIDTH/4 and B at 3*WIDTH/4, both with a
   * height between MID/4 and MID/2 above the line; C at a fraction of the
   * line. `random` and `t` let the logic test choose them.
   */
  function start(options = {}) {
    let pick = 0;
    const random = typeof options.random === "function" ? options.random : () => OPENING[pick++ % OPENING.length];
    const dropA = Math.floor(random() * (MID / 4) + MID / 4);
    const dropB = Math.floor(random() * (MID / 4) + MID / 4);
    const t = Number.isFinite(options.t) ? clamp(options.t, 0, 1) : random();
    const A = pt(WIDTH / 4, MID - dropA);
    const B = pt((3 * WIDTH) / 4, MID - dropB);
    const C = pt(INSET * t + (WIDTH - INSET) * (1 - t), MID);
    return derive({
      A, B, C, t,
      showHelpers: options.showHelpers !== false,
    });
  }

  /**
   * The position after dragging a named point, or null if refused. As in
   * mouseDragged: C is projected onto the line (it cannot leave it), and a
   * dragged A or B is folded above the line. The page's handles keep the
   * points on the board; the core does not clamp, exactly like the applet.
   */
  function move(state, name, to) {
    if (!NAMES.includes(name) || !to || !Number.isFinite(to.x) || !Number.isFinite(to.y)) {
      return null;
    }
    if (name === "C") {
      return derive({
        ...state,
        C: pt(to.x, MID),
        t: (WIDTH - INSET - to.x) / (WIDTH - 2 * INSET),
      });
    }
    return derive({ ...state, [name]: pt(to.x, fold(to.y)) });
  }

  /** A presentation-only hint: put C on the crossing point K. */
  function snap(state) {
    if (!state.K) return null;
    return move(state, "C", state.K);
  }

  function setFlag(state, flag, on) {
    if (flag !== "showHelpers") return null;
    return { ...state, showHelpers: Boolean(on) };
  }

  /** The angle a segment at C makes with the line's perpendicular, in degrees. */
  function fromNormal(C, P) {
    const dx = P.x - C.x, dy = P.y - C.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return 0;
    const dot = -dy / len; // the upward normal is (0, -1) on screen
    return (Math.acos(clamp(dot, -1, 1)) * 180) / Math.PI;
  }

  /** Everything the status line and the logic test need to know. */
  function measure(state) {
    const C = state.C, K = state.K;
    const gap = K ? dist(C, K) : null;
    const sum = dist(state.A, C) + dist(state.B, C);
    const best = K ? dist(state.A, K) + dist(state.B, K) : null;
    const incoming = fromNormal(C, state.A);
    const outgoing = fromNormal(C, state.B);
    return {
      AA: state.AA,
      BB: state.BB,
      K,
      gap,
      sum,
      best,
      reflectedSum: dist(state.A, C) + dist(state.BB, C),
      straight: dist(state.A, state.BB),
      incoming,
      outgoing,
      anglesEqual: Math.abs(incoming - outgoing) < 1e-6,
      close: state.close,
    };
  }

  /** The applet has no win and no loss; its eyes open when C is within 1 of K. */
  const result = (state) => (state.close ? "done" : null);

  return {
    WIDTH, HEIGHT, MID, INSET, SNAP, NAMES,
    pt, clamp, dist, reflect, fold, intersect, crossing, derive,
    start, move, snap, setFlag, fromNormal, measure, result,
  };
})();
