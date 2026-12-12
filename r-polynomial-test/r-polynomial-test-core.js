"use strict";

/*
 * Taylor polynomials of cos, from Alexander Bogomolny's applet
 * RPolynomialTest (with its canvas RPolynomialTestCanvas and the curve class
 * RPolynomial).
 *
 * cos x has the Taylor series 1 - x^2/2! + x^4/4! - x^6/6! + ... . The applet
 * draws the first N partial sums T0 .. T(N-1), where Tk has degree 2k, on top
 * of the true cosine, in a window whose four bounds can be changed. N is kept
 * between 1 and 11, so the largest polynomial has degree 20 and there are
 * never more than 11 curves. Nothing is won or lost: it is an illustration.
 *
 * The idea the code relies on is a pair of linear scales, as in the sibling
 * applet PolynomialTest. GetScale maps a math extent [lo, hi] onto pixels
 * [offset, length]. For each pixel x the applet turns x into a math x, evaluates
 * the polynomial there by Horner's rule and maps the value back to a pixel y.
 * The curve is sampled every 4 pixels, and a segment is dropped when either end
 * is more than 30000 pixels from the axis. The cosine is drawn the same way.
 *
 * The position is plain data ({ n, minX, maxX, minY, maxY }), so it can be
 * saved and handed to the tutor as it is. Every function returns a new
 * position and never changes the one it is given.
 */
const RPolynomialTestCore = (() => {
  const N_MIN = 1; // CTKNumberLim.SetLimits(1, 11) on the N number
  const N_MAX = 11;
  const START_N = 3; // N = 3 in init()
  const MAX_DEGREE = 2 * (N_MAX - 1); // T10 has degree 20
  const STEP = 4; // LStep
  const Y_LIMIT = 30000; // RPolynomial.Draw skips a segment past this many pixels
  const DEFAULT_Y = 4; // ReferenceFrame.SetYExtent(-4, 4)

  /** Java's (int) cast: truncate towards zero. */
  const toInt = (v) => Math.trunc(v);

  /**
   * Java's (int) Math.round(double), which is what RPolynomial.Draw and
   * DrawCosine store: NaN rounds to 0, and +-Infinity becomes the low 32 bits
   * of +-Long.MAX_VALUE.
   */
  function javaRound(v) {
    if (Number.isNaN(v)) return 0;
    if (v === Infinity) return -1; // (int) Long.MAX_VALUE
    if (v === -Infinity) return 0; // (int) Long.MIN_VALUE
    return Math.round(v);
  }

  /**
   * The half width of the opening window. init() computes
   * Math.round((4 * width) / height) in integer arithmetic, so it truncates:
   * 6 for a 600 x 380 picture.
   */
  function halfX(width, height) {
    return toInt((4 * (width || 600)) / (height || 380));
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const half = halfX(o.width, o.height);
    const n = Math.max(N_MIN, Math.min(N_MAX, toInt(o.n == null ? START_N : o.n)));
    return {
      n,
      minX: o.minX == null ? -half : toInt(o.minX),
      maxX: o.maxX == null ? half : toInt(o.maxX),
      minY: o.minY == null ? -DEFAULT_Y : toInt(o.minY),
      maxY: o.maxY == null ? DEFAULT_Y : toInt(o.maxY),
    };
  }

  /** The degree of the last polynomial drawn: T(n-1) has degree 2(n-1). */
  function degree(state) {
    return 2 * (state.n - 1);
  }

  /**
   * The coefficients of the Taylor polynomial Tk of cos, low power first:
   * Tk(x) = sum from j=0 to k of (-1)^j x^(2j) / (2j)!.
   * RPolynomialTestCanvas.Reset builds the (2j)! in a long[] and then divides.
   */
  function taylor(k) {
    const coef = new Array(2 * k + 1).fill(0);
    let fact = 1; // (2j)!
    for (let j = 0; j <= k; j++) {
      if (j > 0) fact *= (2 * j - 1) * (2 * j);
      coef[2 * j] = (j % 2 ? -1 : 1) / fact;
    }
    return coef;
  }

  /** Every polynomial the position draws, T0 to T(n-1), in drawing order. */
  function polys(state) {
    const out = [];
    for (let i = 0; i < state.n; i++) out.push(taylor(i));
    return out;
  }

  /** Horner's rule, as RPolynomial.Value evaluates the coefficients. */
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

  /**
   * The two scales of the window: x runs pixels to maths, y runs maths to
   * pixels. Reset passes RF.GetYExtent(), which is Point(MaxY, MinY), so the y
   * scale is upside down and MaxY is the top of the picture.
   */
  function scales(state, width, height) {
    return {
      x: getScale(state.minX, state.maxX, 0, width),
      y: getScale(state.maxY, state.minY, 0, height),
    };
  }

  /**
   * RPolynomial.Value: a pixel x in, a pixel y out. The x scale is inverted
   * (pixel to maths), the polynomial is evaluated there, and the y scale is
   * applied to the value.
   */
  function valueAtPixel(state, coef, px, width, height) {
    const s = scales(state, width, height);
    return apply(s.y, value(coef, apply(inverse(s.x), px)));
  }

  /** DrawCosine: the true cosine at a pixel x, as a pixel y. */
  function cosAtPixel(state, px, width, height) {
    const s = scales(state, width, height);
    return apply(s.y, Math.cos(reverse(s.x, px)));
  }

  /**
   * RPolynomial.Draw for one polynomial: the segments [x1, y1, x2, y2],
   * sampled every `step` pixels. A segment is left out when either end is
   * more than Y_LIMIT pixels from the axis.
   */
  function samplePoly(state, coef, width, height, step) {
    const dx = step || STEP;
    const out = [];
    let x = 0;
    let y1 = javaRound(valueAtPixel(state, coef, x, width, height));
    while (x < width) {
      x += dx;
      const y2 = javaRound(valueAtPixel(state, coef, x, width, height));
      if (Math.abs(y1) <= Y_LIMIT && Math.abs(y2) <= Y_LIMIT) out.push([x - dx, y1, x, y2]);
      y1 = y2;
    }
    return out;
  }

  /** Every polynomial's segments, in the applet's drawing order. */
  function sample(state, width, height, step) {
    return polys(state).map((coef) => samplePoly(state, coef, width, height, step));
  }

  /**
   * DrawCosine: the segments of cos x. The applet walks x from 0 to the width
   * inclusive, so the last segment may end exactly on the right edge.
   */
  function sampleCos(state, width, height, step) {
    const dx = step || STEP;
    const out = [];
    let x = 0;
    let y1 = javaRound(cosAtPixel(state, x, width, height));
    while (x <= width) {
      const y2 = javaRound(cosAtPixel(state, x, width, height));
      if (x > 0) out.push([x - dx, y1, x, y2]);
      y1 = y2;
      x += dx;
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
  function press(state, target, box, x, y) {
    if (!isHit(box, x, y)) return { hit: false, up: false, state };
    const up = isUp(box, x);
    return { hit: true, up, state: change(state, { ...target, up }) };
  }

  /**
   * One step of a number, up or down. Kinds of target:
   *   { kind: "n" }            the number of polynomials, kept in 1..11
   *   { kind: "bound", which } one of minX, maxX, minY, maxY, no limit
   */
  function change(state, target) {
    const up = !!target.up;
    const step = up ? 1 : -1;
    if (target.kind === "n") {
      // CTKNumberLim.UpdateFast: one step, and nothing past a limit.
      return { ...state, n: Math.max(N_MIN, Math.min(N_MAX, state.n + step)) };
    }
    if (target.kind === "bound" && ["minX", "maxX", "minY", "maxY"].includes(target.which)) {
      return { ...state, [target.which]: state[target.which] + step };
    }
    return state;
  }

  /** The window back to the applet's opening one (the N is kept). */
  function resetView(state, width, height) {
    const half = halfX(width, height);
    return { ...state, minX: -half, maxX: half, minY: -DEFAULT_Y, maxY: DEFAULT_Y };
  }

  return {
    N_MIN,
    N_MAX,
    START_N,
    MAX_DEGREE,
    STEP,
    Y_LIMIT,
    DEFAULT_Y,
    javaRound,
    halfX,
    start,
    degree,
    taylor,
    polys,
    value,
    getScale,
    apply,
    reverse,
    inverse,
    scales,
    valueAtPixel,
    cosAtPixel,
    samplePoly,
    sample,
    sampleCos,
    isHit,
    isUp,
    press,
    change,
    resetView,
  };
})();
