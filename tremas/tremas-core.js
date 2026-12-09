"use strict";

/*
 * Tremas, from Alexander Bogomolny's applet of the same name.
 *
 * The Sierpinski gasket can be made by removing "tremas" (the removed pieces).
 * The usual trema is the open middle triangle. Professor McWorter's way uses
 * squares: split a square into four, remove the south-eastern one, and repeat
 * on the three that are left. After step k the picture is a grid of 2^(k-1)
 * by 2^(k-1) cells, and the cells removed AT step k are exactly the cells
 * (i, j) with (i AND j) == 1 (bit by bit). That is the applet's own test.
 * The code relies on that one line, and on the fact that the cells never
 * overlap, so each step only paints the new tremas on top of the old picture.
 *
 * This file is the logic and nothing else: no document, no window. It defines
 * one global, TremasCore. The position is plain data: the step shown, the
 * palette (0 black on white, 1 white on black, 2 colours) and the round (it
 * picks the colours, which the applet drew at random).
 */
const TremasCore = (() => {
  const BW = 0;
  const WB = 1;
  const COLOR = 2;
  const PALETTES = 3;

  /**
   * The applet's init(): from a canvas of w by h pixels, the side of the
   * square (a power of two) and the step count at which it wraps round.
   * A click past the last step goes back to step 1 with the next palette.
   */
  function layout(w, h) {
    let size = Math.floor(Math.min(w, h) / 2);
    let abs = 0;
    while (Math.floor(size / 2) >= 1) {
      size = Math.floor(size / 2);
      abs++;
    }
    for (let i = 0; i < abs; i++) size *= 2;
    abs += 3;
    size *= 2;
    return { size, absMaxStep: abs, lastStep: abs - 1 };
  }

  const LAYOUT = layout(300, 300); // side 256, steps 1..9
  const SIZE = LAYOUT.size;
  const LAST_STEP = LAYOUT.lastStep;

  /** The position a new game starts from. */
  function start() {
    return { step: 1, palette: BW, round: 0 };
  }

  /** Cells per side at a step. */
  function gridSide(step) {
    return 2 ** (step - 1);
  }

  /** Side of one cell, in pixels, at a step. */
  function cellSize(step) {
    return SIZE / gridSide(step);
  }

  /** The cells (i, j) removed at exactly this step. Step 1 removes none. */
  function tremas(step) {
    const n = gridSide(step);
    const out = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if ((i & j) === 1) out.push([i, j]);
      }
    }
    return out;
  }

  /** The applet's mouse click: next step; past the last, step 1 and the next palette. */
  function next(state) {
    let step = state.step + 1;
    let palette = state.palette;
    let round = state.round;
    if (step > LAST_STEP) {
      step = 1;
      palette = (palette + 1) % PALETTES;
      round += 1;
    }
    return { step, palette, round };
  }

  /** The slider: show a given step (1 to the last), keeping palette and round. */
  function setStep(state, step) {
    if (!Number.isInteger(step) || step < 1 || step > LAST_STEP) return null;
    return { step, palette: state.palette, round: state.round };
  }

  /** Choose a palette without changing the step. */
  function setPalette(state, palette) {
    if (!Number.isInteger(palette) || palette < 0 || palette >= PALETTES) return null;
    return { step: state.step, palette, round: state.round };
  }

  /** The colour of the tremas of a step in the colour palette: hue in degrees. */
  function hue(state, step) {
    return (step * 137 + state.round * 61 + 23) % 360;
  }

  /**
   * What to paint, in order, for a position: the applet's Draw() for steps 1..k.
   * Colours are "fg" (the foreground), "bg" (the background) or {hue}.
   * Step 1 fills the whole square (foreground for white-on-black, background
   * otherwise) and draws its outline in the foreground.
   */
  function paintOps(state) {
    const ops = [];
    for (let k = 1; k <= state.step; k++) {
      if (k === 1) ops.push({ op: "fill", color: state.palette === WB ? "fg" : "bg" });
      const color = state.palette === COLOR ? { hue: hue(state, k) } : state.palette === BW ? "fg" : "bg";
      const s = cellSize(k);
      for (const [i, j] of tremas(k)) ops.push({ op: "rect", x: s * i, y: s * j, w: s, h: s, color, step: k });
      if (k === 1) ops.push({ op: "outline", color: "fg" });
    }
    return ops;
  }

  /** The cells of the square construction still standing after a step (grid of 2^(step-1)). */
  function standing(step) {
    const n = gridSide(step);
    const removed = new Set();
    for (let k = 2; k <= step; k++) {
      const m = gridSide(k);
      const f = n / m;
      for (const [i, j] of tremas(k)) {
        for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) removed.add((i * f + a) * n + (j * f + b));
      }
    }
    const out = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!removed.has(i * n + j)) out.push([i, j]);
    return out;
  }

  /**
   * The triangle version: right triangles (x, y, s) with the right angle at
   * (x, y) and legs of length s along +x and +y, after m rounds of removing
   * the open middle triangle. Coordinates are in units of 1/2^m.
   */
  function triangles(m) {
    let list = [{ x: 0, y: 0, s: 2 ** m }];
    for (let r = 0; r < m; r++) {
      const next = [];
      for (const t of list) {
        const h = t.s / 2;
        next.push({ x: t.x, y: t.y, s: h }, { x: t.x + h, y: t.y, s: h }, { x: t.x, y: t.y + h, s: h });
      }
      list = next;
    }
    return list;
  }

  /** Area removed after step k (k >= 1) as a fraction of the square: [numerator, denominator]. */
  function removedArea(step) {
    const den = 4 ** (step - 1);
    let num = 0;
    for (let k = 2; k <= step; k++) num += tremas(k).length * 4 ** (step - k);
    return [num, den];
  }

  return {
    BW, WB, COLOR, PALETTES, SIZE, LAST_STEP, LAYOUT,
    layout, start, gridSide, cellSize, tremas, next, setStep, setPalette, hue,
    paintOps, standing, triangles, removedArea,
  };
})();
