"use strict";

/*
 * Shimmer Illusion - Alexander Bogomolny's applet "Simmer" (cut-the-knot.org).
 *
 * The applet stacks nested squares on top of each other. Square number i has
 * n = NLines - i*NToSkip lines across, a side of n*(2*LineWidth + 1 + Dist) +
 * LineWidth + 1, and is centred in the canvas. Inside it are parallel stripes
 * at 45 degrees, one every 2*LineWidth + 1 + Dist units: LineWidth lines are
 * drawn side by side for each stripe, and Dist is the empty gap between two
 * stripes. Even squares get stripes along one diagonal, odd squares along the
 * other, so each square's stripes cross its neighbour's at a right angle.
 * Ticking "Squares" draws a thin square outline inside every square, made of
 * SqWidth lines on each side. All of the lines are perfectly straight and
 * parallel within a square; the shimmer and the tilt are what the eye makes
 * of them.
 *
 * The page that embeds the applet is cut-the-knot.org/Curriculum/Geometry/
 * Shimmer.shtml ("Shimmer illusion"), which is why the manifest's name match,
 * looking for a page called Simmer, found nothing.
 *
 * The applet has no messages, no score and no win or loss: it is a picture
 * that changes as the six settings change. The settings are the position.
 *
 * This file is the drawing and nothing else: no document, no window, no
 * storage. It defines one global, SimmerCore, so the page loads it with a
 * plain <script> and porting/check-simmer.mjs loads it in Node. The position
 * is plain data - the six settings, numbers and one boolean - so it can be
 * saved and handed to the tutor as it is.
 */
const SimmerCore = (() => {
  // The applet's own starting values (SimmerCanvas's constructor) and the
  // ranges of its scrollbars (SimmerPanel's).
  //
  // AWT quirk kept out of the port: an AWT Scrollbar's value stops at
  // maximum - visible, so the original thumb could only reach 16 of NLines'
  // 20, 8 of LineWidth's 10, 16 of Dist's 20 and 8 of NToSkip's 10. The
  // declared ranges are used here, as min/max on a web slider mean exactly
  // that.
  const DEFAULTS = Object.freeze({
    nLines: 12,
    lineWidth: 5,
    dist: 10,
    nToSkip: 2,
    squares: false,
    sqWidth: 1,
  });
  const RANGES = Object.freeze({
    nLines: { min: 1, max: 20 },
    lineWidth: { min: 1, max: 10 },
    dist: { min: 0, max: 20 },
    nToSkip: { min: 1, max: 10 },
    sqWidth: { min: 0, max: 7 },
  });
  const KEYS = Object.freeze(["nLines", "lineWidth", "dist", "nToSkip", "squares", "sqWidth"]);

  // The drawing is centred, so the canvas size only decides how much of the
  // pattern is visible. 400x300 is the size the applet documents itself
  // ("(400 will do)", "(300 will do)"); the SVG scales to the page.
  const CANVAS = Object.freeze({ width: 400, height: 300 });

  /** One setting, rounded to a whole number and held inside its range. */
  function clamp(key, value) {
    if (key === "squares") return Boolean(value);
    const range = RANGES[key];
    if (!range) return value;
    const v = Math.round(Number(value));
    if (!Number.isFinite(v)) return DEFAULTS[key];
    return Math.min(range.max, Math.max(range.min, v));
  }

  /** The starting position: the applet's defaults, with any settings given. */
  function start(overrides = {}) {
    const p = { ...DEFAULTS };
    for (const key of KEYS) if (overrides[key] !== undefined) p[key] = clamp(key, overrides[key]);
    return p;
  }

  /** A new position with one setting changed. */
  function set(params, key, value) {
    const p = { ...params };
    if (key in DEFAULTS) p[key] = clamp(key, value);
    return p;
  }

  /** The distance between two stripes: 2*LineWidth + 1 + Dist. */
  function stripeGap(params) {
    return 2 * params.lineWidth + 1 + params.dist;
  }

  /*
   * The drawing, exactly as SimmerCanvas.Draw, DrawOneSquareLR,
   * DrawOneSquareUL and DrawFatRect do it. emit(kind, role, a, b, c, d) is
   * called for every operation in painting order: kind 0 is
   * fillRect(a, b, c, d) (x, y, width, height), kind 1 is drawLine(a, b, c, d).
   * role is "bg" for the fills, "lr"/"ul" for the two stripe colours and "fg"
   * for the square outlines.
   */
  function forEachOp(params, width, height, emit) {
    const { nLines, lineWidth, dist, nToSkip, squares, sqWidth } = params;
    const step = 2 * lineWidth + 1 + dist;

    for (let i = 0; i < nLines; i++) {
      const n = nLines - i * nToSkip;
      const size = n * step + lineWidth + 1;
      // Java's integer division truncates toward zero; (width - size) can be
      // negative when the pattern is wider than the canvas.
      const x = Math.trunc((width - size) / 2);
      const y = Math.trunc((height - size) / 2);
      if (size < 0) break;
      if (i % 2 === 1) squareLR(emit, size, x, y, n, lineWidth, dist);
      else squareUL(emit, size, x, y, n, lineWidth, dist);
      if (squares) {
        const w = Math.trunc((nToSkip * step) / 4);
        if (size - 2 * w > 0) fatRect(emit, x + w, y + w, size - 2 * w, size - 2 * w, sqWidth);
      }
    }
  }

  /*
   * DrawOneSquareLR: the fill, then stripes parallel to the anti-diagonal
   * (from the top-right corner to the bottom-left one).
   */
  function squareLR(emit, size, x, y, n, lw, dist) {
    emit(0, "bg", x, y, size, size);
    for (let i = 0; i <= lw; i++) emit(1, "lr", x, y + size - i, x + size - i, y);
    for (let i = 1; i <= lw; i++) emit(1, "lr", x + i, y + size, x + size, y + i);
    for (let i = 1; i <= n; i++) {
      const off = i * (dist + 2 * lw + 1) - 2 * lw;
      for (let j = 0; j <= 2 * lw; j++) {
        emit(1, "lr", x, y + size - lw - off - j, x + size - off - j - lw, y);
      }
      for (let j = 0; j <= 2 * lw; j++) {
        emit(1, "lr", x + lw + off + j, y + size, x + size, y + off + j + lw);
      }
    }
  }

  /*
   * DrawOneSquareUL: the fill, then stripes parallel to the main diagonal
   * (from the top-left corner to the bottom-right one).
   */
  function squareUL(emit, size, x, y, n, lw, dist) {
    emit(0, "bg", x, y, size, size);
    for (let i = 0; i <= lw; i++) emit(1, "ul", x, y + i, x + size - i, y + size);
    for (let i = 1; i <= lw; i++) emit(1, "ul", x + i, y, x + size, y + size - i);
    for (let i = 1; i <= n; i++) {
      const off = i * (dist + 2 * lw + 1) - 2 * lw;
      for (let j = 0; j <= 2 * lw; j++) {
        emit(1, "ul", x + lw + off + j, y, x + size, y + size - off - j - lw);
      }
      for (let j = 0; j <= 2 * lw; j++) {
        emit(1, "ul", x, y + lw + off + j, x + size - off - j - lw, y + size);
      }
    }
  }

  /*
   * DrawFatRect: a rectangle outline thickened by drawing SqWidth lines on
   * each side of it (2*SqWidth + 1 lines per side).
   */
  function fatRect(emit, x, y, w, h, sqWidth) {
    for (let i = -sqWidth; i <= sqWidth; i++) {
      emit(1, "fg", x + i, y + i, x + w - i, y + i);
      emit(1, "fg", x + w - i, y + i, x + w - i, y + h - i);
      emit(1, "fg", x + w + i, y + h + i, x - i, y + h + i);
      emit(1, "fg", x + i, y + h - i, x + i, y + i);
    }
  }

  /**
   * The operations of one drawing as plain objects, in painting order:
   * { t: "f", role, x, y, w, h } or { t: "l", role, x1, y1, x2, y2 }.
   */
  function ops(params, width = CANVAS.width, height = CANVAS.height) {
    const out = [];
    forEachOp(params, width, height, (kind, role, a, b, c, d) => {
      if (kind === 0) out.push({ t: "f", role, x: a, y: b, w: c, h: d });
      else out.push({ t: "l", role, x1: a, y1: b, x2: c, y2: d });
    });
    return out;
  }

  return { DEFAULTS, RANGES, KEYS, CANVAS, start, set, stripeGap, forEachOp, ops };
})();
