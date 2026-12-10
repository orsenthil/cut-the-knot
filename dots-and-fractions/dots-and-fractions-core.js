"use strict";

/*
 * Dots and Fractions — the logic behind Alexander Bogomolny's applet
 * "DotsAndFractions".
 *
 * A segment has the same two black ends in every row. The red row cuts it
 * into R equal parts, the blue row into B parts and the yellow row into Y
 * parts, so the coloured interior dots of a row with n parts sit at the
 * fractions 1/n, 2/n, ..., (n-1)/n of the way from the left end to the
 * right. R, B and Y are each at least 2. A "Link" setting keeps the yellow
 * count equal to red + blue and disables the yellow controls while it is on.
 *
 * The key idea is about when two rows share an interior dot. A red dot and a
 * blue dot sit at the same fraction exactly when k/R = j/B for some interior
 * k and j, and that happens exactly when gcd(R, B) > 1; the shared interior
 * fractions are then 1/g, 2/g, ..., (g-1)/g for g = gcd(R, B). So no pair of
 * rows has an interior meeting exactly when every pair of counts is coprime,
 * and that is exactly when all three rows are drawn on a single line: with
 * no interior meetings, nothing is hidden behind a dot of another colour.
 * If any pair is not coprime the rows are drawn apart, red two row-gaps
 * above yellow and blue one row-gap above, so the meetings line up
 * vertically. (In the original drawing the row gap is 10 pixels, or 0 when
 * every pair is coprime.)
 *
 * This file is DOM-free: no document, no window, no storage. It defines one
 * global, DotsAndFractionsCore. A position is plain data —
 * { red, blue, yellow, linked, moves, explored } — and every function
 * returns new data rather than changing what it was given.
 *
 * The original counters have no upper bound: the ">" buttons climb forever
 * and a typed number is only refused when it is below 2. MAX_COUNT is this
 * port's control range, chosen so that a row with the largest count is still
 * a row of separate dots on a phone screen.
 */

const DotsAndFractionsCore = (() => {
  const DEFAULT_RED = 3;
  const DEFAULT_BLUE = 5;
  const DEFAULT_YELLOW = 8; // red + blue at the defaults, with Link on
  const MIN_COUNT = 2;       // every count, in both the buttons and the boxes
  const MAX_COUNT = 60;      // this port's control range; see the header note
  const ROW_GAP = 10;        // pixels between rows when they are drawn apart

  const COLOURS = ["red", "blue", "yellow"];

  /* ------------------------------------------------------------- arithmetic */

  /** Euclid's algorithm, as in the applet's GCD.gcd(int, int). */
  function gcd(a, b) {
    let x = Math.abs(Math.trunc(a));
    let y = Math.abs(Math.trunc(b));
    while (y) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  /** The least common multiple of two positive counts (0 if either is not). */
  function lcm(a, b) {
    if (!(a >= 1) || !(b >= 1)) return 0;
    return (a * b) / gcd(a, b);
  }

  /** gcd of a list of counts; gcd of an empty list is 0. */
  function gcdOf(list) {
    return list.reduce((g, n) => gcd(g, n), 0);
  }

  /** Is n a usable direct count: a whole number of at least MIN_COUNT? */
  function isCount(n) {
    return Number.isInteger(n) && n >= MIN_COUNT;
  }

  /** A typed or stepped count, clamped to this port's control range. */
  function clampCount(n) {
    return Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.trunc(n)));
  }

  /** The value a fraction k/n reduces to, in lowest terms. */
  function reduceFraction(num, den) {
    if (!(den > 0)) return { num: 0, den: 1 };
    const g = gcd(num, den) || 1;
    return { num: num / g, den: den / g };
  }

  /* -------------------------------------------------------------- positions */

  /**
   * The start position. Options may carry { red, blue, yellow, linked }.
   * With Link on and no yellow given, yellow is red + blue; an explicitly
   * given yellow is kept as supplied, as a starting page could supply it.
   */
  function start(options) {
    const o = options || {};
    const red = isCount(o.red) ? clampCount(o.red) : DEFAULT_RED;
    const blue = isCount(o.blue) ? clampCount(o.blue) : DEFAULT_BLUE;
    const linked = o.linked === undefined ? true : Boolean(o.linked);
    let yellow;
    if (isCount(o.yellow)) yellow = clampCount(o.yellow);
    else if (linked) yellow = red + blue;
    else yellow = DEFAULT_YELLOW;
    return { red, blue, yellow, linked, moves: 0, explored: false };
  }

  /** The three counts of a position, by colour. */
  function counts(state) {
    return { red: state.red, blue: state.blue, yellow: state.yellow };
  }

  /** All dot positions of a row with n parts, ends included, as fractions. */
  function positions(n) {
    const out = [];
    for (let k = 0; k <= n; k++) {
      const r = reduceFraction(k, n);
      out.push({ k, n, value: k / n, num: r.num, den: r.den });
    }
    return out;
  }

  /** Interior dot positions only (the ends are the shared black dots). */
  function interiorPositions(n) {
    return positions(n).filter((p) => p.k > 0 && p.k < n);
  }

  /**
   * The interior fractions shared by rows of a and b parts, in increasing
   * order: s/g for s = 1..g-1, where g = gcd(a, b), each reduced to lowest
   * terms in the { num, den } fields. There are gcd(a, b) - 1 of them.
   */
  function commonPositions(a, b) {
    const g = gcd(a, b);
    const out = [];
    for (let s = 1; s < g; s++) {
      const r = reduceFraction(s, g);
      out.push({ num: r.num, den: r.den, value: s / g });
    }
    return out;
  }

  /** The greatest common divisors of the three counts, pair by pair. */
  function pairwiseGcds(state) {
    return {
      redBlue: gcd(state.red, state.blue),
      redYellow: gcd(state.red, state.yellow),
      blueYellow: gcd(state.blue, state.yellow),
      allThree: gcdOf([state.red, state.blue, state.yellow]),
    };
  }

  /** True when every pair of counts is coprime (gcd 1, pair by pair). */
  function pairwiseCoprime(state) {
    const g = pairwiseGcds(state);
    return g.redBlue === 1 && g.redYellow === 1 && g.blueYellow === 1;
  }

  /**
   * The rows sit on one line exactly when every pair is coprime: only then
   * is there no interior meeting for a dot to hide behind.
   */
  function rowsCollapse(state) {
    return pairwiseCoprime(state);
  }

  /** The row spacing of the original drawing: 0 on one line, else ROW_GAP. */
  function rowSpacing(state) {
    return rowsCollapse(state) ? 0 : ROW_GAP;
  }

  /**
   * Row offsets in row-gap units, measured from the yellow row: red is two
   * gaps above it and blue one gap above, or all zero on a single line.
   */
  function rowOffsets(state) {
    if (rowsCollapse(state)) return { red: 0, blue: 0, yellow: 0 };
    return { red: -2, blue: -1, yellow: 0 };
  }

  /** Interior meetings, pair by pair and all three together, for a position. */
  function coincidences(state) {
    const g = pairwiseGcds(state);
    const triple = [];
    for (let s = 1; s < g.allThree; s++) {
      const r = reduceFraction(s, g.allThree);
      triple.push({ num: r.num, den: r.den, value: s / g.allThree });
    }
    return {
      redBlue: commonPositions(state.red, state.blue),
      redYellow: commonPositions(state.red, state.yellow),
      blueYellow: commonPositions(state.blue, state.yellow),
      triple,
    };
  }

  /* ------------------------------------------------------------ changing it */

  /** The position with yellow set to red + blue, as linking requires. */
  function withLinkedYellow(state) {
    return { ...state, yellow: state.red + state.blue };
  }

  /**
   * Set one count to a typed value. Returns null when the move is refused:
   * a non-whole number, a value below 2, an unknown colour, or the yellow
   * count while Link is on (its controls are disabled then). A value above
   * MAX_COUNT is clamped to MAX_COUNT. While Link is on, changing red or
   * blue also resets yellow to red + blue.
   */
  function setCount(state, colour, value) {
    if (!COLOURS.includes(colour)) return null;
    if (colour === "yellow" && state.linked) return null;
    if (!Number.isFinite(Number(value))) return null;
    const v = Math.trunc(Number(value));
    if (String(value).trim() !== "" && v !== Number(value)) return null;
    if (v < MIN_COUNT) return null;
    const next = clampCount(v);
    if (next === state[colour]) return state;
    const out = { ...state, [colour]: next, moves: state.moves + 1, explored: true };
    return out.linked ? withLinkedYellow(out) : out;
  }

  /**
   * Step one count by delta (the < and > buttons use -1 and +1). Returns
   * null at the ends of the range, where the applet's "<" rests at 2, and
   * for the yellow count while Link is on.
   */
  function step(state, colour, delta) {
    if (!COLOURS.includes(colour)) return null;
    if (colour === "yellow" && state.linked) return null;
    const d = Math.trunc(Number(delta));
    if (d === 0) return null;
    const target = state[colour] + d;
    if (target < MIN_COUNT || target > MAX_COUNT) return null;
    return setCount(state, colour, target);
  }

  /**
   * Turn Link on or off. Turning it on disables the yellow controls and
   * resets yellow to red + blue at once; turning it off leaves yellow where
   * it is and hands its controls back.
   */
  function setLinked(state, linked) {
    const on = Boolean(linked);
    if (on === state.linked) return state;
    const out = { ...state, linked: on, moves: state.moves + 1, explored: true };
    return on ? withLinkedYellow(out) : out;
  }

  /** Every move available from this position: each other count, plus Link. */
  function legalMoves(state) {
    const out = [];
    for (const colour of COLOURS) {
      if (colour === "yellow" && state.linked) continue;
      for (let v = MIN_COUNT; v <= MAX_COUNT; v++) {
        if (v !== state[colour]) out.push({ colour, value: v });
      }
    }
    out.push({ linked: !state.linked });
    return out;
  }

  /**
   * Apply a move: { colour, value } sets a count, { linked } flips Link.
   * Returns the new position, the same position for a no-change request, or
   * null when the move is refused.
   */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    if (typeof m.linked === "boolean") return setLinked(state, m.linked);
    if (typeof m.colour === "string") return setCount(state, m.colour, m.value);
    return null;
  }

  /** A demo: nothing to win or lose; "done" once the picture has been changed. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /* ------------------------------------------------------------ describing */

  function fmtList(list) {
    return list.map((f) => `${f.num}/${f.den}`).join(", ");
  }

  /** The meetings readout: which pairs meet inside, and at which fractions. */
  function meetingsText(state) {
    const c = coincidences(state);
    const parts = [];
    const add = (label, list) => {
      if (list.length) parts.push(`${label} meet inside at ${fmtList(list)}`);
    };
    add("Red and blue", c.redBlue);
    add("Red and yellow", c.redYellow);
    add("Blue and yellow", c.blueYellow);
    if (c.triple.length) add("All three", c.triple);
    return parts.length ? parts.join(". ") + "." : "No interior dots meet.";
  }

  /** One plain sentence about this position, for the status line. */
  function describe(state) {
    const head = `Red ${state.red}, blue ${state.blue}, yellow ${state.yellow}`;
    if (rowsCollapse(state)) {
      return `${head}: every pair is coprime, so no interior dots meet and all three rows sit on one line.`;
    }
    const c = coincidences(state);
    const pairs = [];
    if (c.redBlue.length) pairs.push("red meets blue");
    if (c.redYellow.length) pairs.push("red meets yellow");
    if (c.blueYellow.length) pairs.push("blue meets yellow");
    return `${head}: the rows are drawn apart; ${pairs.join(", ")} inside.`;
  }

  /** The plain-data position handed to the player's record. */
  function position(state) {
    return {
      red: state.red,
      blue: state.blue,
      yellow: state.yellow,
      linked: state.linked,
      collapsed: rowsCollapse(state),
      gcds: pairwiseGcds(state),
      moves: state.moves,
      explored: state.explored,
    };
  }

  return {
    DEFAULT_RED,
    DEFAULT_BLUE,
    DEFAULT_YELLOW,
    MIN_COUNT,
    MAX_COUNT,
    ROW_GAP,
    COLOURS,
    gcd,
    lcm,
    gcdOf,
    isCount,
    clampCount,
    reduceFraction,
    start,
    counts,
    positions,
    interiorPositions,
    commonPositions,
    pairwiseGcds,
    pairwiseCoprime,
    rowsCollapse,
    rowSpacing,
    rowOffsets,
    coincidences,
    setCount,
    step,
    setLinked,
    legalMoves,
    move,
    result,
    meetingsText,
    describe,
    position,
  };
})();
