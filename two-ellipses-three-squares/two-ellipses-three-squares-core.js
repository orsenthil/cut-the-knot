"use strict";

/*
 * Two Ellipses Three Squares -- the geometry of Alexander Bogomolny's
 * applet TwoEllipsesThreeSquares (cut-the-knot.org/Curriculum/Geometry/
 * TwoEllipsesThreeSquares.shtml).
 *
 * Two congruent ellipses sit side by side on a common bottom tangent line.
 * On that line stand two blocks of width t, and a third block of width t
 * sits centred on top of them. Point B, the top right corner of the pair of
 * ellipses' bounding box, slides up and down one vertical line (Fix(1):
 * its x never changes). Its position sets
 *
 *   m  = (Oy - By) / A,          tm = m * t,
 *
 * where A is the applet's canvas scale (min(width, height) - 60), Oy is the
 * bottom tangent line and By is B's y (screen y grows downwards). The
 * ellipses have width A/2 and height m*A; the three blocks have width t and
 * height tm. The four outer/top corners of the blocks lie on the ellipses
 * for every m: in units of the ellipses' semi-axes their offsets are
 * (3/5, 4/5) and (4/5, 3/5), a 3-4-5 triangle.
 *
 * Two positions are special, and the applet fills them in cyan:
 *   m = 1    the blocks are squares (tm = t) and the ellipses are twice as
 *            tall as wide -- in the problem's letters a = 2b and t = a/5;
 *   m = 1/2  the ellipses are circles, and extra dashed proof segments
 *            appear. This is the squeezed picture used in the proof.
 *
 * This file is pure geometry and state: no document, no window, no storage.
 * It defines one global, TwoEllipsesThreeSquaresCore.
 */
const TwoEllipsesThreeSquaresCore = (() => {
  const WIDTH = 520;
  const HEIGHT = 400;
  const MARGIN = 30; // the applet's init margin: A = min(w, h) - 2*30
  const MIN_BY = 20; // keep the top of the ellipses inside the board
  const MAX_BY = 350; // keep a visible slice of ellipse (Oy is 370 here)

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function finiteOr(v, fallback) {
    const n = typeof v === "object" && v !== null ? Number(v.y) : Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  /**
   * The applet's exact layout from canvas dimensions (init):
   *   A = min(w, h) - 2*30,  b = A/2,  t = A/10,
   *   Ox = w/2,  Oy = (h + A)/2,  B starts at (Ox + b, Oy - A).
   * Here A, b and t are the applet's own names; b is the ellipse width
   * (twice the problem's semi-minor axis) and t the fixed block width.
   */
  function layoutFromSize(w, h) {
    const a = Math.min(w, h) - 2 * MARGIN;
    const b = a / 2;
    const t = a / 10;
    const ox = Math.floor(w / 2); // init divides width by 2 in integers
    const oy = (h + a) / 2;
    return { width: w, height: h, a, b, t, ox, oy, bx: ox + b, byStart: oy - a };
  }

  const LAYOUT = layoutFromSize(WIDTH, HEIGHT);
  const OX = LAYOUT.ox;
  const OY = LAYOUT.oy;
  const BX = LAYOUT.bx;
  const BY_START = LAYOUT.byStart;

  /** B's y for a given m on a layout, clamped inside the board. */
  function byForM(layout, m) {
    const by = layout.oy - m * layout.a;
    return layout === LAYOUT ? clamp(by, MIN_BY, MAX_BY) : by;
  }

  /** The starting picture: B at the top right corner, so m = 1. */
  function start(options) {
    const o = options || {};
    let by = BY_START;
    if (o.B !== undefined) by = finiteOr(o.B, BY_START);
    else if (o.by !== undefined) by = finiteOr(o.by, BY_START);
    else if (o.m !== undefined) by = finiteOr(o.m, 1) === 1 ? BY_START : OY - Number(o.m) * LAYOUT.a;
    by = clamp(by, MIN_BY, MAX_BY);
    return { B: { x: BX, y: by }, moves: 0, explored: false };
  }

  /** Mouse drags stay on B's vertical line (Fix(1)) and inside the board. */
  function clampHandle(q) {
    const y = q && Number.isFinite(Number(q.y)) ? Number(q.y) : BY_START;
    return { x: BX, y: clamp(y, MIN_BY, MAX_BY) };
  }

  function setHandle(state, name, point) {
    if (!state || name !== "B") return state;
    const y = clampHandle(point).y;
    if (state.B && state.B.y === y && state.B.x === BX) return state;
    return { B: { x: BX, y }, moves: (state.moves || 0) + 1, explored: true };
  }

  /** The same move, named by m instead of by B's position. */
  function withM(state, m) {
    if (!state || !Number.isFinite(Number(m))) return state;
    return setHandle(state, "B", { x: BX, y: OY - Number(m) * LAYOUT.a });
  }

  /**
   * All geometry for B at height `by` on `layout` -- init/Compute/Draw
   * transcribed: ellipses, the three blocks, their corners, the dashed
   * bounding box and contact line, the cyan highlights, and (only near
   * m = 1/2) the five extra proof segments of Draw.
   */
  function build(layout, by) {
    const { a, b, t, ox, oy } = layout;
    const halfT = t / 2;
    const m = (oy - by) / a; // Compute
    const tm = m * t; // LinCombT(m)
    const ellipseH = oy - by;
    const centreY = by + ellipseH / 2;
    const leftEllipse = { x: ox - b, y: by, w: b, h: ellipseH };
    const rightEllipse = { x: ox, y: by, w: b, h: ellipseH };
    const leftCentre = { x: ox - b / 2, y: centreY };
    const rightCentre = { x: ox + b / 2, y: centreY };
    const contact = { x: ox, y: centreY };

    // fillRect/drawRect blocks in Draw (screen y downwards).
    const lower = { x: ox - t, y: oy - tm, w: 2 * t, h: tm };
    const lowerLeft = { x: ox - t, y: oy - tm, w: t, h: tm };
    const lowerRight = { x: ox, y: oy - tm, w: t, h: tm };
    const upper = { x: ox - halfT, y: oy - 2 * tm, w: t, h: tm };

    const lowerLeftTop = { x: ox - t, y: oy - tm };
    const lowerRightTop = { x: ox + t, y: oy - tm };
    const upperTopLeft = { x: ox - halfT, y: oy - 2 * tm };
    const upperTopRight = { x: ox + halfT, y: oy - 2 * tm };
    const corners = [lowerLeftTop, lowerRightTop, upperTopLeft, upperTopRight];

    const semiX = b / 2;
    const semiY = ellipseH / 2;
    function ellipseValue(p, centre) {
      if (!semiX || !semiY) return NaN;
      const dx = (p.x - centre.x) / semiX;
      const dy = (p.y - centre.y) / semiY;
      return dx * dx + dy * dy;
    }

    const squaresHighlight = Math.abs(m - 1) < 0.01;
    const circlesHighlight = Math.abs(m - 0.5) < 0.01;

    // The five dashed proof segments Draw adds only near m = 1/2.
    const proofSegments = circlesHighlight ? [
      [{ x: ox + b / 2, y: oy }, { x: ox + b / 2, y: oy - b / 2 }],
      [{ x: ox + b / 2, y: oy - b / 2 }, { x: ox + halfT, y: oy - 2 * tm }],
      [{ x: ox + b / 2, y: oy - b / 2 }, { x: ox + t, y: oy - tm }],
      [{ x: ox + b / 2, y: oy - 2 * tm }, { x: ox + halfT, y: oy - 2 * tm }],
      [{ x: ox + b / 2, y: oy - tm }, { x: ox + t, y: oy - tm }],
    ] : [];

    return {
      layout,
      m, tm, halfT,
      B: { x: layout.bx, y: by },
      O: { x: ox, y: oy },
      leftEllipse, rightEllipse, leftCentre, rightCentre, contact,
      lower, lowerLeft, lowerRight, upper,
      divider: [{ x: ox, y: oy - tm }, { x: ox, y: oy }],
      upperSides: [
        [{ x: ox - halfT, y: oy - tm }, { x: ox - halfT, y: oy - 2 * tm }],
        [{ x: ox + halfT, y: oy - 2 * tm }, { x: ox + halfT, y: oy - tm }],
      ],
      corners,
      cornerValues: [
        ellipseValue(lowerLeftTop, leftCentre),
        ellipseValue(lowerRightTop, rightCentre),
        ellipseValue(upperTopLeft, leftCentre),
        ellipseValue(upperTopRight, rightCentre),
      ],
      semiX, semiY,
      // The problem's letters for this picture: vertical semi-axis a,
      // horizontal semi-axis b, block width t.
      problemA: semiY, problemB: semiX, tWidth: t,
      axisRatio: semiX ? semiY / semiX : NaN,
      squaresHighlight, circlesHighlight,
      squaresFill: squaresHighlight ? [lower, upper] : [],
      circlesFill: circlesHighlight ? [rightEllipse, leftEllipse] : [],
      dashedRect: { x: ox - b, y: by, w: 2 * b, h: ellipseH },
      contactLine: [{ x: ox, y: by }, { x: ox, y: oy }],
      proofSegments,
    };
  }

  /** Geometry of a state on the page's fixed board. */
  function compute(state) {
    const by = state && state.B ? finiteOr(state.B.y, BY_START) : BY_START;
    return build(LAYOUT, by);
  }

  /** What the status line says about the current picture. */
  function status(state, g) {
    const mText = g.m.toFixed(2);
    if (g.squaresHighlight) {
      return `m = ${mText}: the three blocks are squares, each outer corner is on an ellipse, ` +
        `and the ellipses are twice as tall as wide. Drag point B down to squeeze the picture.`;
    }
    if (g.circlesHighlight) {
      return `m = ${mText}: the ellipses are circles, and the extra dashed lines from the right centre ` +
        `are the ones used in the squeeze proof. Drag point B up to unsqueeze it.`;
    }
    return `m = ${mText}: the block corners still lie on the ellipses, but the blocks are rectangles ` +
      `and the ellipses are not circles. Point B is at m = 1 for squares and m = 0.50 for circles.`;
  }

  /** A picture with no win or loss: the record counts it once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_BY, MAX_BY,
    LAYOUT, OX, OY, BX, BY_START,
    layoutFromSize, byForM, start, clampHandle, setHandle, withM,
    build, compute, status, result,
  };
})();
