"use strict";

/*
 * Triangular Numbers in a Square, from Alexander Bogomolny's applet Square
 * (its canvas class is SquareCanvas).
 *
 * The picture is an N by N square of dots. A dot in column i and row j sits
 * in the upper staircase when i + j < N, so the upper staircase has rows of
 * N, N-1, ..., 1 dots: T(N) = N(N+1)/2. Everything else is the lower
 * staircase, with T(N-1) = N(N-1)/2 dots. Counting the same N by N square
 * both ways gives T(N-1) + T(N) = N^2: the applet's proof without words.
 *
 * The applet starts at N = 6 and every click moves to the next N, cycling
 * 3, 4, ..., 9, and swaps which staircase gets the special colour. The dots
 * are radius R with a gap of 10, centred in the canvas with a margin of 20;
 * R is the largest radius that fits both ways. The applet's own info string
 * calls it "Triangular numbers", which is what it really shows.
 *
 * The position is plain data: { n, whichUp }. This file is DOM-free and
 * defines one global, SquareAppletCore.
 */
const SquareAppletCore = (() => {
  const MIN_N = 3;
  const MAX_N = 9;
  const DEFAULT_N = 6;
  const GAP = 10;
  const MARGIN = 20;

  /** A fresh picture: the applet's starting N and colour. */
  function start() {
    return { n: DEFAULT_N, whichUp: false };
  }

  /**
   * The applet's mouseClicked: N becomes (N - 2) % 7 + 3, which walks
   * 3..9 forever, and the special colour swaps staircases. N is always at
   * least 3 here, so Java's % and JavaScript's % agree.
   */
  function next(state) {
    return { n: ((state.n - 2) % 7) + 3, whichUp: !state.whichUp };
  }

  /** The n-th triangular number, T(n) = n(n+1)/2 (T(0) = 0). */
  function triangular(n) {
    return (n * (n + 1)) / 2;
  }

  /** How many dots each staircase holds: T(N), T(N-1), and N^2 in all. */
  function counts(n) {
    return { upper: triangular(n), lower: triangular(n - 1), total: n * n };
  }

  /** Which staircase a dot belongs to: the anti-diagonal counts as upper. */
  function side(i, j, n) {
    return i + j < n ? "upper" : "lower";
  }

  /** Every dot of the N by N picture, in the applet's own loop order. */
  function cells(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) out.push({ i, j, side: side(i, j, n) });
    }
    return out;
  }

  /** Which staircase the applet paints in the special colour. */
  function highlighted(state) {
    return state.whichUp ? "lower" : "upper";
  }

  /**
   * The applet's SetCircles: the dot radius and the margins for an n by n
   * picture in a width by height canvas. Java's integer casts and divisions
   * truncate towards zero, which is what Math.trunc does.
   */
  function layout(n, width, height) {
    const span = GAP * (n - 1);
    const fit = Math.min((width - span - 2 * MARGIN) / n, (height - 2 * MARGIN - span) / n);
    const r = Math.trunc(Math.trunc(fit + 0.5) / 2);
    const grid = 2 * r * n;
    return {
      n,
      width,
      height,
      r,
      gap: GAP,
      marginX: Math.trunc((width - grid - span) / 2),
      marginY: Math.trunc((height - grid - span) / 2),
    };
  }

  /**
   * The centre of a dot, given a layout. The applet works with the corner
   * of the oval's bounding box; a circle drawn from its centre is half a
   * diameter further in each direction.
   */
  function position(l, i, j) {
    return {
      x: l.marginX + i * (2 * l.r + l.gap) + l.r,
      y: l.marginY + j * (2 * l.r + l.gap) + l.r,
      r: l.r,
    };
  }

  /** A plain-English line for the status bar. */
  function describe(state) {
    const c = counts(state.n);
    return (
      `N = ${state.n}: the upper staircase has ${c.upper} dots (T${state.n}) and the lower has ` +
      `${c.lower} (T${state.n - 1}), so ${c.upper} + ${c.lower} = ${c.total} = ${state.n} × ${state.n}. ` +
      `The highlighted staircase is the ${highlighted(state)} one.`
    );
  }

  return {
    MIN_N,
    MAX_N,
    DEFAULT_N,
    GAP,
    MARGIN,
    start,
    next,
    triangular,
    counts,
    side,
    cells,
    highlighted,
    layout,
    position,
    describe,
  };
})();
