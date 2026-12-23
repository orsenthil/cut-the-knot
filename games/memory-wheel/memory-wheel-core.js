"use strict";

/*
 * Memory Wheel, from Alexander Bogomolny's applet MemoryWheel.
 *
 * A de Bruijn cycle dBC(radix, n) is a ring of radix^n symbols in which every
 * one of the radix^n strings of n symbols appears exactly once as n symbols
 * in a row (reading round the ring). The applet builds one with a greedy
 * rule: write n zeros, then keep adding the largest symbol that makes a
 * string of the last n symbols not seen before. The string that ends up has
 * radix^n + n - 1 symbols; its first radix^n are the ring, and the last n - 1
 * only repeat the start. The applet shows the whole string, cut off with
 * ", etc." when it would not fit, so generate() takes a cap on its length.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, MemoryWheelCore. The position is plain data:
 *   { n, radix, text, length, ring, lengthText, truncated, at }
 * where text is the generated string (possibly cut at the cap), length is the
 * full length radix^n + n - 1 (ring and lengthText give radix^n and that
 * length exactly, as text), and at is the place on the ring the player has
 * the n-symbol window on.
 */
const MemoryWheelCore = (() => {
  const MIN = 2, MAX = 15;          // both spinners of the applet run 2..15
  const DEFAULT_N = 5, DEFAULT_RADIX = 2; // the applet's Num parameter, and its radix
  const CAP = 1000;                 // how many symbols the page shows before ", etc."
  const SYMBOLS = "0123456789ABCDE";

  const clamp = (v, d) => {
    v = Math.round(Number(v));
    return Number.isFinite(v) ? Math.min(MAX, Math.max(MIN, v)) : d;
  };

  /**
   * The applet's greedy string, as digit values, at most `cap` symbols (the
   * applet stops when the string reaches the length it can draw). Returns
   * null if the greedy rule gets stuck (the applet prints "ERROR"; the proof
   * on the page, and the logic test, say it never does).
   */
  function generate(n, radix, cap) {
    const total = Math.pow(radix, n) + n - 1;
    const limit = Math.min(total, cap);
    const seen = new Set();
    const out = new Array(n).fill(0);
    seen.add(out.join(","));
    // Each step appends one symbol, so at most radix^n - 1 steps.
    while (out.length < limit) {
      let placed = false;
      for (let d = radix - 1; d >= 0 && !placed; d--) {
        const key = out.slice(out.length - n + 1).concat(d).join(",");
        if (!seen.has(key)) {
          seen.add(key);
          out.push(d);
          placed = true;
        }
      }
      if (!placed) return null;
    }
    return out;
  }

  const toText = (digits) => digits.map((d) => SYMBOLS[d]).join("");

  /** The position a new game starts from. */
  function start(options) {
    const o = options || {};
    const n = clamp(o.n, DEFAULT_N);
    const radix = clamp(o.radix, DEFAULT_RADIX);
    const digits = generate(n, radix, CAP);
    const length = Math.pow(radix, n) + n - 1;
    // Exact, as text, for the sizes past 2^53 (radix 15, n 15 is about 4.4e17).
    const ring = (BigInt(radix) ** BigInt(n)).toString();
    return {
      n, radix,
      text: digits ? toText(digits) : "ERROR",
      length,
      ring,
      lengthText: (BigInt(ring) + BigInt(n - 1)).toString(),
      truncated: length > CAP,
      at: 0,
    };
  }

  /** The size of the ring: radix^n. */
  const ringSize = (state) => Math.pow(state.radix, state.n);

  /** How many window positions can be shown: all of the ring, or, when the string was cut, as many as still fit whole. */
  const positions = (state) =>
    state.truncated ? state.text.length - state.n + 1 : ringSize(state);

  /** The window moves are "next", "prev", or {at: k}. */
  function legalMoves(state) {
    return ["next", "prev"];
  }

  /** The window at position `at`, read round the ring, as a string, if the ring is on screen. */
  function windowAt(state, at) {
    const size = ringSize(state);
    let s = "";
    for (let i = 0; i < state.n; i++) {
      const j = (at + i) % size;
      if (j >= state.text.length) return null; // beyond what was generated
      s += state.text[j];
    }
    return s;
  }

  /** The position after moving the window, or null if not allowed. */
  function move(state, m) {
    const known = positions(state);
    let at;
    if (m === "next") at = (state.at + 1) % known;
    else if (m === "prev") at = (state.at + known - 1) % known;
    else if (m && Number.isInteger(m.at) && m.at >= 0 && m.at < known) at = m.at;
    else return null;
    return Object.assign({}, state, { at });
  }

  /** A demo: nothing to win. */
  function result(state) {
    return null;
  }

  return { MIN, MAX, DEFAULT_N, DEFAULT_RADIX, CAP, SYMBOLS, start, legalMoves, move, result, generate, windowAt, ringSize, positions };
})();
