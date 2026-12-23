"use strict";

/*
 * Lewis Carroll's bilateral diagram, from Alexander Bogomolny's applet LCarroll.
 *
 * The square has four boxes for two attributes: x / x' in the rows and
 * y / y' in the columns. Two counters write facts on it: red in a box means
 * "some exist", grey in a box means "none exist", and red on the line between
 * two boxes means "at least one of these two". The applet's rules keep the
 * writing honest - grey never goes on a line, a red counter on a line slides
 * into the other box when one side is grey, and a red counter in a box clears
 * line counters it makes superfluous - and then Interpret reads the square
 * back as a list of sentences.
 *
 * This file is that logic and nothing else: no document, no window. It
 * defines one global, LCarrollCore.
 *
 * Places: 0..3 are the boxes (0 = x y, 1 = x y', 2 = x' y', 3 = x' y);
 * 4..7 are the lines between neighbouring boxes (4 left, 5 top, 6 right,
 * 7 bottom). A place holds 0 (empty), 1 (red) or 2 (grey).
 */
const LCarrollCore = (() => {
  const EMPTY = 0;
  const RED = 1;
  const GRAY = 2;
  const N = 8;

  /** The two boxes each line separates, in the applet's own argument order. */
  const LINE_CELLS = [null, null, null, null, [3, 0], [0, 1], [1, 2], [2, 3]];

  /** For a grey counter dropped in a box: the (line, box) pairs CheckConflict runs on. */
  const CONFLICT_PAIRS = [
    [[5, 1], [4, 3]],
    [[5, 0], [6, 2]],
    [[6, 1], [7, 3]],
    [[4, 0], [7, 2]],
  ];

  /** For a red counter dropped in a box: (line, box, line, box) for CheckSuperfluous. */
  const SUPERFLUOUS = [
    [4, 3, 5, 1],
    [5, 0, 6, 2],
    [6, 1, 7, 3],
    [7, 2, 4, 0],
  ];

  /** How each place is spoken and written. */
  const LABELS = [
    "Box x y",
    "Box x y'",
    "Box x' y'",
    "Box x' y",
    "Line between x' y and x y",
    "Line between x y and x y'",
    "Line between x y' and x' y'",
    "Line between x' y' and x' y",
  ];

  /** An empty square. */
  function empty() {
    return new Array(N).fill(EMPTY);
  }

  /* The applet's four helpers. Each may change `p` and add messages even when
     the counter it was called for is not placed: that is the applet's own
     behaviour, not an accident of this port. */

  function checkConflict(p, line, cell, notes) {
    if (p[line] !== RED) return false;
    if (p[cell] === RED) notes.push("Removed red chip");
    else {
      p[cell] = RED;
      notes.push("Moved red chip");
    }
    p[line] = EMPTY;
    return true;
  }

  function checkConsistency(p, a, b, notes) {
    if (p[a] === GRAY && p[b] === GRAY) {
      notes.push("Causes conflict");
      return false;
    }
    if (p[a] !== EMPTY && p[b] !== EMPTY) {
      notes.push("Does not make sense");
      return false;
    }
    if (p[a] === GRAY) {
      p[b] = RED;
      notes.push("Moved red chip");
      return false;
    }
    if (p[b] === GRAY) {
      p[a] = RED;
      notes.push("Moved red chip");
      return false;
    }
    return true;
  }

  function checkSuperfluous(p, l1, c1, l2, c2, notes) {
    if (p[l1] !== EMPTY && p[c1] !== EMPTY) {
      p[l1] = EMPTY;
      notes.push("Removed red chip");
    }
    if (p[l2] !== EMPTY && p[c2] !== EMPTY) {
      p[l2] = EMPTY;
      notes.push("Removed red chip");
    }
  }

  /** MakesSense(pos, place, chip): may this counter be written there? */
  function makesSense(p, region, chip, notes) {
    if (chip === GRAY) {
      if (region >= N / 2) {
        notes.push("Does not make sense");
        return false;
      }
      for (const [line, cell] of CONFLICT_PAIRS[region]) checkConflict(p, line, cell, notes);
    }
    if (chip === RED) {
      if (region >= N / 2) {
        const [a, b] = LINE_CELLS[region];
        if (!checkConsistency(p, a, b, notes)) return false;
      } else {
        checkSuperfluous(p, ...SUPERFLUOUS[region], notes);
      }
    }
    return true;
  }

  /**
   * Drop a counter on a place, as the applet's CanSettle does.
   * Returns { pos (a new square), ok (whether it was written), notes (messages) }.
   */
  function place(pos, region, chip) {
    const p = pos.slice();
    const notes = [];
    if (!(region >= 0 && region < N)) {
      notes.push("Ambiguous move");
      return { pos: p, ok: false, notes };
    }
    if (p[region] !== EMPTY) {
      notes.push("Position is occupied");
      return { pos: p, ok: false, notes };
    }
    const ok = makesSense(p, region, chip, notes);
    if (ok) p[region] = chip;
    return { pos: p, ok, notes };
  }

  /** Interpret: every sentence the square expresses, in the applet's order. */
  function interpret(pos) {
    const out = [];
    const add = (kind, text) => out.push({ kind, text });

    const existOne = (name, r) => {
      if (pos[r] === RED) add("some-one", `Some ${name} exist`);
    };
    const noExistOne = (name, a, b) => {
      if (pos[a] === GRAY && pos[b] === GRAY) add("no-one", `No ${name} exist`);
    };
    const existSome = (name, a, b) => {
      if (pos[a] === RED && pos[b] === RED) add("some-one", `Some ${name} exist`);
    };
    const existTwo = (a, b, r) => {
      if (pos[r] !== RED) return;
      add("some-two", `Some ${a} ${b} exist`);
      add("equiv", `= Some ${a} are ${b}`);
      add("equiv", `= Some ${b} are ${a}`);
    };
    const noExistTwo = (a, b, r) => {
      if (pos[r] !== GRAY) return;
      add("no-two", `No ${a} ${b} exist`);
      add("equiv", `= No ${a} are ${b}`);
      add("equiv", `= No ${b} are ${a}`);
    };
    const allExist = (a, b, ra, rb) => {
      if (pos[ra] === RED && pos[rb] === GRAY) add("all", `All ${a} are ${b}`);
    };

    existOne("y", 4);
    existOne("x", 5);
    existOne("y'", 6);
    existOne("x'", 7);
    noExistOne("x", 0, 1);
    noExistOne("x'", 2, 3);
    noExistOne("y", 3, 0);
    noExistOne("y'", 1, 2);
    existSome("x", 0, 1);
    existSome("x'", 2, 3);
    existSome("y", 0, 3);
    existSome("y'", 1, 2);
    existTwo("x", "y", 0);
    existTwo("x'", "y", 3);
    existTwo("x", "y'", 1);
    existTwo("x'", "y'", 2);
    noExistTwo("x", "y", 0);
    noExistTwo("x'", "y", 3);
    noExistTwo("x", "y'", 1);
    noExistTwo("x'", "y'", 2);
    allExist("x", "y", 0, 1);
    allExist("x", "y'", 1, 0);
    allExist("x'", "y", 3, 2);
    allExist("x'", "y'", 2, 3);
    allExist("y", "x", 0, 3);
    allExist("y", "x'", 3, 0);
    allExist("y'", "x", 1, 2);
    allExist("y'", "x'", 2, 1);

    return out;
  }

  return { EMPTY, RED, GRAY, N, LABELS, empty, place, interpret };
})();
