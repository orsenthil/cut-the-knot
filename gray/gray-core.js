"use strict";

/*
 * Gray: a table of binary numbers and their Gray codes, from Alexander
 * Bogomolny's applet Gray ("Gray Codes").
 *
 * The applet shows, for each number 0, 1, 2, ... in turn, three things: the
 * number in ordinary decimal, the same number written in base 2, and a
 * Gray code of the same length. Its codes are made by the reflected recursion
 * in GrayCanvas.GetGrayCodesRecursive: start with ["0", "1"], and repeatedly
 * put a 0 in front of the old list in order and a 1 in front of the old list
 * backwards. The recursion stops as soon as the first string is N digits long.
 * This is the same list as i XOR (i >> 1); the logic test checks the two
 * transcriptions against each other for every N and every code.
 *
 * The position is plain data: the number of digits, whether the one-bit
 * change between neighbouring codes is highlighted, and how many rows the
 * table has. No document, no window, no storage. It defines one global,
 * GrayCore, so a page loads it with a plain <script> and the logic test
 * loads it in Node.
 */
const GrayCore = (() => {
  /** PVNumeric.setMinValue(2), setMaxValue(15) in GrayPanel's constructor. */
  const MIN_DIGITS = 2;
  const MAX_DIGITS = 15;
  /** GrayCanvas uses N = 5 when there is no "Num" applet parameter. */
  const DEFAULT_DIGITS = 5;
  /** The cut-the-knot page embeds the applet with <param name="num" value="2">. */
  const PAGE_DIGITS = 2;
  /** Rows of our SVG table; the applet's rows came from its canvas height. */
  const ROWS = 14;

  function clampDigits(n) {
    const v = Math.trunc(Number(n));
    if (!Number.isFinite(v)) return PAGE_DIGITS;
    return Math.max(MIN_DIGITS, Math.min(MAX_DIGITS, v));
  }

  /** A fresh table. The page's own applet starts with two digits. */
  function start(options) {
    const o = options || {};
    return {
      digits: clampDigits(o.digits === undefined ? PAGE_DIGITS : o.digits),
      highlight: Boolean(o.highlight),
      rows: o.rows === undefined ? ROWS : Math.max(1, Math.trunc(o.rows)),
      explored: false,
    };
  }

  function setDigits(position, n) {
    const digits = clampDigits(n);
    return { ...position, digits, explored: true };
  }

  /** The spinner's two arrows, clamped exactly as PVNumeric clamps its value. */
  function step(position, delta) {
    return setDigits(position, position.digits + delta);
  }

  function toggleHighlight(position) {
    return { ...position, highlight: !position.highlight, explored: true };
  }

  function reset() {
    return start();
  }

  function total(digits) {
    return 2 ** clampDigits(digits);
  }

  /*
   * A literal transcription of GrayCanvas.GetGrayCodes(int N, int cells) and
   * GetGrayCodesRecursive. "cells" is rows * columns in the applet; only that
   * many codes are needed, so the recursion stops filling entries after the
   * index the drawing can reach (the `if (i > cells) done = 1` bytecode).
   * Java StringBuffers start as "0" or "1"; we use strings, which behave the
   * same under append and toString.
   */
  function grayCodes(n, cells) {
    const digits = clampDigits(n);
    let codes = ["0", "1"];
    const limit = Math.max(0, Math.trunc(cells));
    while (codes[0].length < digits) {
      const len = codes.length;
      const next = new Array(2 * len);
      for (let i = 0; i < len; i++) next[i] = "0";
      for (let i = 0; i < len; i++) next[i + len] = "1";
      let done = false;
      for (let i = 0; i < len && !done; i++) {
        next[i] += codes[i];
        if (i > limit) done = true;
      }
      done = false;
      for (let i = 0; i < len && !done; i++) {
        next[i + len] += codes[len - 1 - i];
        if (i + len > limit) done = true;
      }
      codes = next;
    }
    return codes;
  }

  /** BaseSys(2).ConvertNum(i), left-padded to N places with PrependZeros. */
  function binary(i, n) {
    const digits = clampDigits(n);
    let s = i.toString(2);
    while (s.length < digits) s = "0" + s;
    return s;
  }

  /** Which place changes from a to b (both N-bit strings), or -1. */
  function changedBit(a, b) {
    if (a.length !== b.length) return -1;
    let change = -1;
    for (let j = 0; j < a.length; j++) {
      if (a[j] !== b[j]) {
        if (change !== -1) return -1;
        change = j;
      }
    }
    return change;
  }

  /*
   * GrayCanvas.update draws codes for i = row * cols + col while i < 2^N,
   * except that the very last cell of the grid is reserved: it reads "etc."
   * when the whole list fits in the grid and is blank otherwise. We reproduce
   * that quirk in the rows below (the middle cells with no number are blank
   * too, as in the applet).
   */
  function rows(position) {
    const n = position.digits;
    const cells = position.rows;
    const size = total(n);
    const codes = grayCodes(n, cells);
    const out = [];
    const last = cells - 1;
    for (let i = 0; i < cells; i++) {
      if (i === last) {
        // GrayCanvas.update draws "etc." in the very last cell when the grid
        // has no more cells than codes (rows*cols <= 2^N), and leaves it blank
        // otherwise. The last code is then replaced by the word.
        const label = cells <= size ? "etc." : "";
        out.push({ index: i, binary: "", gray: label, last: label, change: -1 });
      } else if (i >= size) {
        out.push({ index: i, binary: "", gray: "", last: "", change: -1 });
      } else {
        out.push({
          index: i,
          binary: binary(i, n),
          gray: codes[i],
          last: "",
          change: i === 0 ? -1 : changedBit(codes[i - 1], codes[i]),
        });
      }
    }
    return out;
  }

  /** There are more codes than the table can show. */
  function more(position) {
    return total(position.digits) > position.rows;
  }

  /** A demo is finished once the player has explored an option. */
  function result(position) {
    return position.explored ? "done" : null;
  }

  return {
    MIN_DIGITS, MAX_DIGITS, DEFAULT_DIGITS, PAGE_DIGITS, ROWS,
    clampDigits, start, setDigits, step, toggleHighlight, reset,
    total, grayCodes, binary, changedBit, rows, more, result,
  };
})();
