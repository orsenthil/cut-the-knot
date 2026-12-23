"use strict";

/*
 * Graph of a polynomial, from Alexander Bogomolny's applet PolynomialTest
 * (with its canvas PolynomialTestCanvas and its curve DisplayPolynomial).
 *
 * P(x) = c0 + c1 x + ... + c(d-1) x^(d-1), coefficients stored low to high.
 * The degree d starts at 3 and is kept between 1 and 10; the coefficients
 * start as random integers in -5..5. The picture is drawn in a window whose
 * bounds minX, maxX, minY, maxY can be changed one at a time. Nothing is won
 * or lost: it is an illustration to play with.
 *
 * The one idea the code relies on is a pair of linear scales. GetScale maps a
 * math coordinate onto a pixel: a math extent [lo, hi] becomes [offset,
 * length]. Its inverse turns a pixel back into a math coordinate. The curve
 * is sampled every STEP pixels: for a pixel x, map it to math x, evaluate the
 * polynomial there by Horner's rule, map the value back to a pixel y, and join
 * the rounded points. A segment longer than Y_LIMIT pixels is left out.
 *
 * The position is plain data ({ coef, minX, maxX, minY, maxY }), so it can be
 * saved and handed to the tutor as it is. Every function returns a new
 * position and never changes the one it is given.
 */
const PolynomialTestCore = (() => {
  const MIN_DEGREE = 1; // CTKNumberLim.SetLimits(1, 10) on the degree number
  const MAX_DEGREE = 10;
  const START_DEGREE = 3; // N = 4 coefficients
  const COEF_MIN = -5; // (int)(Math.random() * 11 - 5)
  const COEF_MAX = 5;
  const STEP = 4; // LStep
  const Y_LIMIT = 30000; // Draw skips a segment past this many pixels
  const DEFAULT_Y = 10; // ReferenceFrame.SetYExtent(-10, 10)

  /** Java's (int) cast: truncate towards zero. */
  const toInt = (v) => Math.trunc(v);

  /** One random coefficient, exactly as Reset does it: (int)(Math.random()*11 - 5). */
  function randomCoef(random) {
    return toInt(random() * 11 - 5);
  }

  /** A list of n random coefficients. */
  function randomCoefs(n, random) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(randomCoef(random));
    return out;
  }

  /**
   * The position a new picture starts from. `width` and `height` are the
   * drawing size: the x extent is 10 * width / height (an integer division,
   * as in the applet), the y extent is -10..10.
   */
  function start(options) {
    const o = options || {};
    const width = o.width || 600;
    const height = o.height || 380;
    const halfX = toInt((10 * width) / height);
    const random = o.random || Math.random;
    const degree = o.degree == null ? START_DEGREE : o.degree;
    const n = Math.max(MIN_DEGREE, Math.min(MAX_DEGREE, toInt(degree))) + 1;
    const coef = Array.isArray(o.coef) && o.coef.length === n
      ? o.coef.map((v) => toInt(Number(v)))
      : randomCoefs(n, random);
    return {
      coef,
      minX: o.minX == null ? -halfX : toInt(o.minX),
      maxX: o.maxX == null ? halfX : toInt(o.maxX),
      minY: o.minY == null ? -DEFAULT_Y : toInt(o.minY),
      maxY: o.maxY == null ? DEFAULT_Y : toInt(o.maxY),
    };
  }

  /** The degree: one less than the number of coefficients. */
  function degree(state) {
    return state.coef.length - 1;
  }

  /** DisplayPolynomial.Value's polynomial part: Horner's rule, high to low. */
  function value(coef, x) {
    let acc = coef[coef.length - 1];
    for (let i = coef.length - 2; i >= 0; i--) acc = acc * x + coef[i];
    return acc;
  }

  /**
   * The applet's GetScale(Point extent, int offset, int length): the linear
   * map with extent.x at `offset` and extent.y at `length`.
   */
  function getScale(extentX, extentY, offset, length) {
    const k = (length - offset) / (extentY - extentX);
    return { a: k, b: -k * extentX + offset };
  }

  /** Scale.Do. */
  function apply(scale, v) {
    return scale.a * v + scale.b;
  }

  /** Scale.Reverse. */
  function reverse(scale, v) {
    return (v - scale.b) / scale.a;
  }

  /** Scale.Inverse. */
  function inverse(scale) {
    return { a: 1 / scale.a, b: -scale.b / scale.a };
  }

  /** The two scales of the window, pixels to maths: [x, y]. */
  function pixelScales(state, width, height) {
    return [
      inverse(getScale(state.minX, state.maxX, 0, width)),
      inverse(getScale(state.maxY, state.minY, 0, height)),
    ];
  }

  /**
   * DisplayPolynomial.Value: a pixel x in, a pixel y out. The pixel x is read
   * as a math x, the polynomial is evaluated there, and the value is mapped to
   * a pixel y by ScaleY.Reverse (the y scale is upside down, so the graph is the
   * right way up). NaN when a range is empty (min = max), where the Java code
   * would divide by zero.
   */
  function valueAtPixel(state, px, width, height) {
    const [sx, sy] = pixelScales(state, width, height);
    return reverse(sy, value(state.coef, apply(sx, px)));
  }

  /**
   * DisplayPolynomial.Draw: the line segments of the curve, [x1, y1, x2, y2],
   * sampled every `step` pixels. A segment is left out when either end is more
   * than Y_LIMIT pixels from the axis.
   */
  function sample(state, width, height, step) {
    const dx = step || STEP;
    const out = [];
    let x = 0;
    let y1 = Math.round(valueAtPixel(state, x, width, height));
    while (x < width) {
      x += dx;
      const y2 = Math.round(valueAtPixel(state, x, width, height));
      if (Math.abs(y1) <= Y_LIMIT && Math.abs(y2) <= Y_LIMIT) out.push([x - dx, y1, x, y2]);
      y1 = y2;
    }
    return out;
  }

  /** CTKNumber.IsHit: strictly inside the border rectangle. */
  function isHit(box, x, y) {
    return x > box.x && y > box.y && x < box.x + box.width && y < box.y + box.height;
  }

  /** CTKNumber.IsHit's side test: the right of the middle line is "up". */
  function isUp(box, x) {
    return x > box.x + box.width / 2;
  }

  /**
   * One click on a number: `target` says which number, the box where it is
   * drawn says which half was clicked. Returns the new position, whether the
   * click landed, and which way it went.
   */
  function press(state, target, box, x, y, options) {
    if (!isHit(box, x, y)) return { hit: false, up: false, state };
    const up = isUp(box, x);
    return { hit: true, up, state: change(state, { ...target, up }, options) };
  }

  /**
   * One step of a number, up or down. Kinds of target:
   *   { kind: "coef", index }   a coefficient, one more or less, no limit
   *   { kind: "degree" }       the degree, kept in 1..10; a change redraws the
   *                            coefficients at random, as Reset(true) does
   *   { kind: "bound", which }  one of minX, maxX, minY, maxY, one more or
   *                            less, no limit
   */
  function change(state, target, options) {
    const up = !!target.up;
    const step = up ? 1 : -1;
    if (target.kind === "coef") {
      if (!(target.index >= 0 && target.index < state.coef.length)) return state;
      const coef = state.coef.slice();
      coef[target.index] += step;
      return { ...state, coef };
    }
    if (target.kind === "degree") {
      // CTKNumberLim keeps the degree in 1..10; PolynomialTestCanvas then calls
      // Reset(), which draws fresh random coefficients even at a limit.
      const d = Math.max(MIN_DEGREE, Math.min(MAX_DEGREE, degree(state) + step));
      const random = (options && options.random) || Math.random;
      return { ...state, coef: randomCoefs(d + 1, random) };
    }
    if (target.kind === "bound" && ["minX", "maxX", "minY", "maxY"].includes(target.which)) {
      return { ...state, [target.which]: state[target.which] + step };
    }
    return state;
  }

  /** The window back to the applet's opening one (bounds only). */
  function resetView(state, width, height) {
    const halfX = toInt((10 * (width || 600)) / (height || 380));
    return { ...state, minX: -halfX, maxX: halfX, minY: -DEFAULT_Y, maxY: DEFAULT_Y };
  }

  const SUP = ["", "", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹", "¹⁰"];

  /**
   * The terms of the formula, highest power first, shaped like the applet's
   * DrawFormula: a "+" before a term only when it is not the leading one and
   * the coefficient is not negative (a negative number carries its own sign).
   */
  function terms(state) {
    const n = state.coef.length;
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      out.push({
        index: i,
        power: i,
        coef: state.coef[i],
        op: i !== n - 1 && state.coef[i] >= 0 ? "+" : "",
        sup: i > 1 ? SUP[i] : "",
      });
    }
    return out;
  }

  /** The formula as one line of text: "P(x) = 2x³ + -1x² + 0x + 5". */
  function formula(state) {
    let s = "P(x) =";
    for (const t of terms(state)) {
      if (t.op) s += " " + t.op;
      s += " " + t.coef;
      if (t.power > 0) s += "x" + t.sup;
    }
    return s;
  }

  return {
    MIN_DEGREE,
    MAX_DEGREE,
    START_DEGREE,
    COEF_MIN,
    COEF_MAX,
    STEP,
    Y_LIMIT,
    DEFAULT_Y,
    randomCoef,
    randomCoefs,
    start,
    degree,
    value,
    getScale,
    apply,
    reverse,
    inverse,
    pixelScales,
    valueAtPixel,
    sample,
    isHit,
    isUp,
    press,
    change,
    resetView,
    terms,
    formula,
  };
})();
