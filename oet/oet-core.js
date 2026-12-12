"use strict";

/*
 * OET, from Alexander Bogomolny's applet OET (cut-the-knot.org, "The Drills To Play").
 *
 * A number is a string of digits in some base. One step replaces it with three
 * numbers written side by side: E, the count of even digits; O, the count of
 * odd digits; and E+O, the count of all the digits. Repeating the step quickly
 * reaches a fixed point or a short cycle. In base ten it always reaches 123,
 * because 123 has one even digit (2), two odd digits (1 and 3) and three digits
 * in all, so the step writes 123 again.
 *
 * The one idea the code relies on: the next string depends only on E and O,
 * that is, on the length of the string and how many of its digits are odd,
 * never on their order. That is why the sequence settles so fast, and it is
 * what lets the test cover the whole parameter space with one string per
 * (E, O) pair.
 *
 * The applet's constants come from the bytecode: OETPanel sets the base range
 * 2..36 and MaxLength 40 (a parameter, default 40); OETCanvas sets MaxIter 150
 * (a parameter, default 150) and starts with 10 digits in base 10. Its unused
 * "Power" field is left out: no control in OETPanel ever sends it.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, OetCore, so the page loads it with a plain <script>
 * and porting/check-oet.mjs loads it in Node. The position is plain data, so it
 * can be saved and handed to the tutor as it is; functions take a position and
 * return a new one without changing what they are given.
 */
const OetCore = (() => {
  // BaseSys: digits 0-9 then A-Z, uppercase.
  const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const MIN_BASE = 2; // OETPanel: CTKNumberCanvas.SetRange(2, 36)
  const MAX_BASE = 36;
  const MAX_LENGTH = 40; // OETPanel: MaxLength, a parameter with default 40
  const MAX_ITER = 150; // OETCanvas: MaxIter, a parameter with default 150
  const START_LENGTH = 10; // OETCanvas: NumOfDigits = 10
  const START_BASE = 10; // OETCanvas: base 10 before there is an IntegerString

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** The value of a digit character, 0..35, or -1 if it is not one (BaseSys.Check). */
  function digitValue(ch) {
    return DIGITS.indexOf(String(ch).toUpperCase());
  }

  /** A number as digit values, most significant first (IntegerString stores them reversed). */
  function parse(text, base) {
    return Array.from(String(text), (ch) => {
      const v = digitValue(ch);
      // IntegerString.Init: BaseSys.Check gives -1 for a bad digit, which it
      // then stores as 0.
      return v < 0 || v >= base ? 0 : v;
    });
  }

  /** Digit values as text. */
  function text(digits) {
    return digits.map((v) => DIGITS[v]).join("");
  }

  /** A value written in a base (BaseSys.ConvertNum: 0 is "0", then remainders). */
  function format(value, base) {
    let v = Math.max(0, Math.floor(value));
    if (v === 0) return "0";
    let out = "";
    while (v > 0) {
      out = DIGITS[v % base] + out;
      v = Math.floor(v / base);
    }
    return out;
  }

  /** How many digits are even and how many are odd (OETCanvas.Func). */
  function counts(digits) {
    let even = 0;
    let odd = 0;
    for (const v of digits) {
      if (v % 2 === 0) even++;
      else odd++;
    }
    return { even, odd };
  }

  /** One step: E, O and E+O written side by side in the base (OETCanvas.Func). */
  function step(digits, base) {
    const { even, odd } = counts(digits);
    return parse(format(even, base) + format(odd, base) + format(even + odd, base), base);
  }

  /**
   * The whole run from a position (OETCanvas.RunIterations): the starting
   * string, each step after it, and the first repeated string again at the end.
   * `cycleStart` is the index the last entry loops back to, or -1 if MaxIter
   * was reached first.
   */
  function iterate(state) {
    const base = state.base;
    const maxIter = state.maxIter ?? MAX_ITER;
    const seen = new Map();
    const values = [];
    let current = text(state.digits);
    seen.set(current, 0);
    values.push(current);
    let cycleStart = -1;
    for (let i = 0; i < maxIter; i++) {
      current = text(step(parse(current, base), base));
      if (seen.has(current)) {
        values.push(current);
        cycleStart = seen.get(current);
        break;
      }
      seen.set(current, values.length);
      values.push(current);
    }
    return { values, cycleStart };
  }

  /**
   * A new position. With `digits` it uses exactly those; otherwise it makes a
   * random string the way OETCanvas.SetNumOfDigits does: the first digit is
   * 1..base-1 (so it is never 0), each later digit 0..base-1.
   */
  function start(options = {}) {
    const base = clamp(options.base ?? START_BASE, MIN_BASE, MAX_BASE);
    const maxIter = options.maxIter ?? MAX_ITER;
    const connected = options.connected ?? true;
    let digits;
    if (Array.isArray(options.digits)) {
      digits = options.digits.map((v) => ((Math.trunc(v) % base) + base) % base);
    } else {
      const length = clamp(options.length ?? START_LENGTH, 1, MAX_LENGTH);
      const random = options.random ?? Math.random;
      digits = [1 + Math.floor(random() * (base - 1))];
      while (digits.length < length) digits.push(Math.floor(random() * base));
    }
    if (!digits.length) digits = [1];
    return { digits, base, maxIter, connected };
  }

  /**
   * The position after raising (delta > 0) or lowering (delta < 0) the digit at
   * `index`, or null if there is no such digit (IntegerString.Update). With
   * `connected` a digit that wraps carries into its neighbour, as an odometer
   * does; otherwise only that digit changes.
   */
  function bump(state, index, delta) {
    if (!Number.isInteger(index) || index < 0 || index >= state.digits.length) return null;
    const d = Math.sign(delta);
    if (!d) return null;
    const base = state.base;
    const digits = state.digits.slice();
    let i = index;
    let carry = d;
    while (carry !== 0 && i >= 0 && i < digits.length) {
      const v = digits[i] + carry;
      if (v < 0) {
        digits[i] = base - 1;
        carry = -1;
      } else if (v >= base) {
        digits[i] = 0;
        carry = 1;
      } else {
        digits[i] = v;
        carry = 0;
      }
      if (carry !== 0 && state.connected) i -= 1; // the neighbour on the left is more significant
      else break;
    }
    return { ...state, digits };
  }

  /** "done" once the run has looped, otherwise null (a demo has nothing to win). */
  function result(state) {
    return iterate(state).cycleStart >= 0 ? "done" : null;
  }

  return {
    DIGITS,
    MIN_BASE,
    MAX_BASE,
    MAX_LENGTH,
    MAX_ITER,
    START_LENGTH,
    digitValue,
    parse,
    text,
    format,
    counts,
    step,
    iterate,
    start,
    bump,
    result,
  };
})();
