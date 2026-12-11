"use strict";

/*
 * Family Statistics, from Alexander Bogomolny's applet FamilyStatistics.
 *
 * Random families are made one at a time: first the number of children
 * (0 to 5, from the applet's own cumulative table), then each child is a
 * boy or a girl on a fair coin. A family of b boys and g girls gives its
 * boys b*g sisters in all and its girls g*(g-1), and the question is
 * whether, in the long run, a boy has more sisters than a girl does.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, FamilyStatisticsCore.
 *
 * The position is plain data:
 *   rows  rows[n][b] = how many families so far have n children, b of them boys
 *   last  the newest family, { b, g }
 * Every total the page shows follows from `rows`.
 */
const FamilyStatisticsCore = (() => {
  /* The applet's cumulative weights for 0, 1, ... 5 children. They end at
     76.9, not 100; the draw is scaled to that last figure. */
  const SIZE_CUM = [25, 51, 66, 73, 75.5, 76.9];
  const MAX_CHILDREN = SIZE_CUM.length - 1;
  /* The applet's "Add families" buttons. */
  const BATCHES = [1, 10, 100, 1000, 10000];
  /* Families after which the page calls the experiment done. */
  const DONE_AT = 1000;

  /** Number of children for a draw u in [0, 1). */
  function sizeFor(u) {
    const x = u * SIZE_CUM[MAX_CHILDREN];
    for (let k = 0; k < MAX_CHILDREN; k++) {
      if (x <= SIZE_CUM[k]) return k;
    }
    return MAX_CHILDREN;
  }

  /** Whether a draw u in [0, 1) is a boy. */
  function isBoy(u) {
    return Math.floor(u * 2) === 1;
  }

  /** One random family: a draw for the size, then one for each child. */
  function trial(rand) {
    const n = sizeFor(rand());
    let b = 0, g = 0;
    for (let i = 0; i < n; i++) {
      if (isBoy(rand())) b++;
      else g++;
    }
    return { b, g };
  }

  /** No families yet (the applet's Reset). */
  function start() {
    const rows = [];
    for (let n = 0; n <= MAX_CHILDREN; n++) rows.push(new Array(n + 1).fill(0));
    return { rows, last: { b: 0, g: 0 } };
  }

  function copy(state) {
    return { rows: state.rows.map((r) => r.slice()), last: { b: state.last.b, g: state.last.g } };
  }

  /** The position after `count` more random families, or null if the
      count is not one of the buttons. */
  function run(state, count, rand = Math.random) {
    if (!BATCHES.includes(count)) return null;
    const next = copy(state);
    for (let i = 0; i < count; i++) {
      const f = trial(rand);
      next.rows[f.b + f.g][f.b]++;
      next.last = f;
    }
    return next;
  }

  /** The totals of the table. */
  function totals(state) {
    let families = 0, boys = 0, girls = 0, boySisters = 0, girlSisters = 0;
    const sizes = [];
    state.rows.forEach((row, n) => {
      let inRow = 0;
      row.forEach((count, b) => {
        const g = n - b;
        inRow += count;
        boys += count * b;
        girls += count * g;
        boySisters += count * b * g;
        girlSisters += count * g * (g - 1);
      });
      sizes.push(inRow);
      families += inRow;
    });
    return { families, children: boys + girls, boys, girls, boySisters, girlSisters, sizes };
  }

  /** The five averages shown, each 0 while there is nothing to divide by. */
  function averages(state) {
    const t = totals(state);
    const over = (a, b) => (b === 0 ? 0 : a / b);
    return {
      children: over(t.children, t.families),
      boys: over(t.boys, t.families),
      girls: over(t.girls, t.families),
      sistersPerBoy: over(t.boySisters, t.boys),
      sistersPerGirl: over(t.girlSisters, t.girls),
    };
  }

  /** Three decimals, halves to even, as Java's NumberFormat rounds. An
      exact half can only happen for an odd number of sixteenths. */
  function format3(x) {
    const sixteenths = x * 16;
    if (Number.isInteger(sixteenths) && sixteenths % 2 !== 0) {
      let k = Math.floor(x * 1000);
      if (k % 2 !== 0) k++;
      return (k / 1000).toFixed(3);
    }
    return x.toFixed(3);
  }

  /** "done" once enough families have been added; nothing is won or lost. */
  function result(state) {
    return totals(state).families >= DONE_AT ? "done" : null;
  }

  return {
    SIZE_CUM, MAX_CHILDREN, BATCHES, DONE_AT,
    sizeFor, isBoy, trial, start, run, totals, averages, format3, result,
  };
})();
