"use strict";

/*
 * Age Problem, from Alexander Bogomolny's applet AgeProblem.
 *
 * Two numbers are shared by two equations:
 *
 *     a + b ? c
 *     a - b ? d
 *
 * The two signs in the middle are worked out: each is "=", ">" or "<",
 * according as the left side is equal to, more than or less than the
 * right side. The player nudges any of the four numbers up or down by
 * one — a and b appear in both equations, so changing one changes both
 * lines at once — and watches the signs. It starts at the fruit problem:
 * 12 fruits in all, 2 more apples than peaches, which is 7 and 5.
 *
 * "New Target" picks a fresh pair of right-hand numbers: first a total
 * below the maximum number, then a difference below that first total
 * (see newTarget). The maximum number starts at 20, can be raised
 * without limit, and cannot go below 10.
 *
 * The idea the code relies on: adding the two equations gives 2a, and
 * subtracting the second from the first gives 2b, so a = (c + d) / 2 and
 * b = (c - d) / 2. Two whole numbers answer a given total and difference
 * exactly when the total and difference have the same parity.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, AgeProblemCore, so the page loads it
 * with a plain <script> and porting/check-age-problem.mjs loads it in Node.
 * The position is plain data (numbers in a plain object), so it can be
 * saved and handed to the tutor as it is. Functions take a position and
 * return a new one; they do not change what they are given.
 */
const AgeProblemCore = (() => {
  const DEFAULT_MAX_NUM = 20;
  const MIN_MAX_NUM = 10;

  /** A sane maximum number: an integer of at least 10, else the default. */
  function saneMax(value) {
    return Number.isInteger(value) && value >= MIN_MAX_NUM ? value : DEFAULT_MAX_NUM;
  }

  /** The position a new game starts from: 7 + 5 = 12 and 7 - 5 = 2. */
  function start(options = {}) {
    return { a: 7, b: 5, c: 12, d: 2, maxNum: saneMax(options.maxNum) };
  }

  /** How `left` compares with `right`: ">", "<" or "=". */
  function compare(left, right) {
    if (left > right) return ">";
    if (left < right) return "<";
    return "=";
  }

  /** The two signs, as SimpleEquation.Compute works them out for + and -. */
  function relations(s) {
    return { sum: compare(s.a + s.b, s.c), diff: compare(s.a - s.b, s.d) };
  }

  /** Both equations hold as equalities. */
  function isSolved(s) {
    const r = relations(s);
    return r.sum === "=" && r.diff === "=";
  }

  /** The two left sides: a + b and a - b. */
  function leftValues(s) {
    return { sum: s.a + s.b, diff: s.a - s.b };
  }

  function bracketedB(s) {
    return s.b < 0 ? `(${s.b})` : String(s.b);
  }

  /** The two lines as the applet writes them. */
  function texts(s) {
    const r = relations(s);
    return {
      sum: `${s.a} + ${bracketedB(s)} ${r.sum} ${s.c}`,
      diff: `${s.a} − ${bracketedB(s)} ${r.diff} ${s.d}`,
    };
  }

  /**
   * One of the four numbers up or down by one, with no limits on the
   * numbers themselves. Nudging a or b changes both equations, because
   * both lines use the same two numbers; nudging c or d changes only its
   * own line. Anything else is refused with null.
   */
  function nudge(s, which, delta) {
    if (!["a", "b", "c", "d"].includes(which) || (delta !== 1 && delta !== -1)) return null;
    return { ...s, [which]: s[which] + delta };
  }

  /**
   * Pick fresh right-hand numbers, as the applet's New Target does:
   * total = floor(rand * maxNum), then difference = floor(rand * total),
   * and while the total is 0 the total is rolled again (the difference
   * is not rolled again, so it stays 0 in that rare case). The two
   * numbers on the left are left as they are. `rand` is injectable so
   * the exact sequence of rolls can be checked.
   */
  function newTarget(s, rand = Math.random) {
    let total = Math.floor(rand() * s.maxNum);
    let difference = Math.floor(rand() * total);
    while (total === 0) total = Math.floor(rand() * s.maxNum);
    return { ...s, c: total, d: difference };
  }

  /** The ">" button for the maximum number: up by one, no ceiling. */
  function increaseMaxNum(s) {
    return { ...s, maxNum: s.maxNum + 1 };
  }

  /** The "<" button: down by one, but never below 10. */
  function decreaseMaxNum(s) {
    return { ...s, maxNum: Math.max(MIN_MAX_NUM, s.maxNum - 1) };
  }

  /**
   * Typing a maximum number: accepted when it is an integer of at least
   * 10; anything else leaves the maximum where it was (the text field
   * shows the old value again).
   */
  function setMaxNum(s, value) {
    if (!Number.isInteger(value) || value < MIN_MAX_NUM) return { ...s };
    return { ...s, maxNum: value };
  }

  /**
   * The unique pair of numbers with sum `total` and difference
   * `difference` (first minus second), when that pair is made of whole
   * numbers in the counting sense used by the fruit problem: integers,
   * both at least 0. Returns null when there is no such pair: when the
   * total and difference have different parity, or the difference is
   * bigger than the total, or either given number is negative.
   */
  function wholeNumberSolution(total, difference) {
    if (!Number.isInteger(total) || !Number.isInteger(difference)) return null;
    if (total < 0 || difference < 0 || difference > total) return null;
    if ((total + difference) % 2 !== 0) return null;
    return { a: (total + difference) / 2, b: (total - difference) / 2 };
  }

  /**
   * The pair with a given sum and difference allowing any integers
   * (negative allowed): the same formulas, needing only matching parity.
   */
  function integerSolution(total, difference) {
    if ((total + difference) % 2 !== 0) return null;
    return { a: (total + difference) / 2, b: (total - difference) / 2 };
  }

  /** Whether any two integers have this sum and difference. */
  function hasIntegerSolution(total, difference) {
    return integerSolution(total, difference) !== null;
  }

  return {
    DEFAULT_MAX_NUM,
    MIN_MAX_NUM,
    start,
    relations,
    isSolved,
    leftValues,
    texts,
    nudge,
    newTarget,
    increaseMaxNum,
    decreaseMaxNum,
    setMaxNum,
    wholeNumberSolution,
    integerSolution,
    hasIntegerSolution,
  };
})();
