"use strict";

/*
 * Integer Fractal, after Alexander Bogomolny's applet IntegerFractal
 * (cut-the-knot.org/Curriculum/Geometry/ArithDisguise.shtml).
 *
 * A square or triangular array of dots. The dot at column x and row y gets a
 * number from x and y combined by one of ten operations: bitwise OR, AND and
 * XOR, the remainder x MOD y, the sums and products x+y and x*y mixed in the
 * same way, and so on. In "modulo" mode that number is taken modulo the
 * number of colours; in "binary" mode every non-zero number becomes the last
 * colour. The colours are grey shades, index 0 black through index n-1 white.
 *
 * The one idea: every dot is a function of (x, y) alone, so the picture needs
 * no state - and the applet's loop order (it draws the lower triangle and
 * mirrors it into the upper half) only shows through in x MOD y, whose
 * mirrored half is y MOD x.
 *
 * This file is logic only: no document, no window, no storage. It defines one
 * global, IntegerFractalCore, which porting/check-integer-fractal.mjs loads in
 * Node and the page loads with a plain <script>.
 */
const IntegerFractalCore = (() => {
  /*
   * The ten operations, indexed by the applet's own Op constants:
   * OR = 0, AND = 1, XOR = 2, MOD = 3, POR = 4, PAND = 5, PXOR = 6,
   * PMOD = 7, SUM = 8, PSUM = 9. The labels are the applet's checkbox labels.
   */
  const OPS = Object.freeze([
    { id: "or", label: "x OR y", apply: (x, y) => x | y },
    { id: "and", label: "x AND y", apply: (x, y) => x & y },
    { id: "xor", label: "x XOR y", apply: (x, y) => x ^ y },
    // The applet writes 0 on row 0 instead of dividing by zero.
    { id: "mod", label: "x MOD y", apply: (x, y) => (y === 0 ? 0 : x % y) },
    { id: "por", label: "x*y OR x+y", apply: (x, y) => (x * y) | (x + y) },
    { id: "pand", label: "x*y AND x+y", apply: (x, y) => (x * y) & (x + y) },
    { id: "pxor", label: "x*y XOR x+y", apply: (x, y) => (x * y) ^ (x + y) },
    // When x+y is 0 (only x = y = 0) the applet uses x*y = 0.
    { id: "pmod", label: "x*y MOD x+y", apply: (x, y) => (x + y === 0 ? 0 : (x * y) % (x + y)) },
    { id: "sum", label: "x+y", apply: (x, y) => x + y },
    // When x*y is 0 the applet divides by 1 instead.
    {
      id: "psum",
      label: "x+y MOD x*y",
      apply: (x, y) => {
        const divisor = x * y === 0 ? 1 : x * y;
        return (x + y) % divisor;
      },
    },
  ].map((op) => Object.freeze(op)));

  /* The ranges of the applet's spin controls for # Rows and # Colors. */
  const LIMITS = Object.freeze({ rows: Object.freeze([2, 64]), colors: Object.freeze([2, 256]) });

  /* What the applet shows when the page passes rows=32, colors=31 and the
   * panel's initial choices: Square, x OR y, Modulus, colours not reversed. */
  const DEFAULTS = Object.freeze({
    shape: "square",
    rows: 32,
    colors: 31,
    op: 0,
    modulo: true,
    reverse: false,
  });

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  /** The position a new picture starts from, with the options cleaned up. */
  function start(options = {}) {
    const o = options || {};
    const whole = (v, fallback) => (Number.isFinite(v) ? Math.round(v) : fallback);
    return {
      shape: o.shape === "triangle" ? "triangle" : "square",
      rows: clamp(whole(o.rows, DEFAULTS.rows), LIMITS.rows[0], LIMITS.rows[1]),
      colors: clamp(whole(o.colors, DEFAULTS.colors), LIMITS.colors[0], LIMITS.colors[1]),
      op: clamp(whole(o.op, DEFAULTS.op), 0, OPS.length - 1),
      modulo: o.modulo === undefined ? DEFAULTS.modulo : Boolean(o.modulo),
      reverse: o.reverse === undefined ? DEFAULTS.reverse : Boolean(o.reverse),
    };
  }

  /** The bare number at column x, row y before it is turned into a shade. */
  function raw(op, x, y) {
    return OPS[op].apply(x, y);
  }

  /** The colour index the applet paints at column x, row y. */
  function shade(op, x, y, options) {
    const colors = options.colors;
    let v = raw(op, x, y);
    if (options.modulo) v %= colors;
    else if (v !== 0) v = colors - 1;
    if (options.reverse) v = colors - 1 - v;
    return v;
  }

  /**
   * The colour index finally seen at (x, y), or null where the triangular
   * shape draws nothing. The applet walks the lower triangle and mirrors each
   * dot into the upper half, so the upper half of the square shows the
   * operation with its arguments swapped.
   */
  function cell(x, y, options) {
    if (options.shape === "triangle" && x > y) return null;
    return x <= y ? shade(options.op, x, y, options) : shade(options.op, y, x, options);
  }

  /** Every row of colour indices (null for undrawn cells), top row first. */
  function grid(options) {
    const out = [];
    for (let y = 0; y < options.rows; y++) {
      const row = [];
      for (let x = 0; x < options.rows; x++) row.push(cell(x, y, options));
      out.push(row);
    }
    return out;
  }

  /**
   * The grey value of colour i, straight from the applet's colour array:
   * round(i * 255 / (n - 1)). One colour gives 0 (the applet divides 0 by 0
   * and rounds the NaN to 0).
   */
  function gray(i, colors) {
    if (colors <= 1) return 0;
    return Math.round((i * 255) / (colors - 1));
  }

  /** A demo has nothing to win or lose; exploring it is the whole play. */
  function result() {
    return null;
  }

  return Object.freeze({
    OPS,
    LIMITS,
    DEFAULTS,
    clamp,
    start,
    raw,
    shade,
    cell,
    grid,
    gray,
    result,
  });
})();
