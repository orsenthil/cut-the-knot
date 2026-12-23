"use strict";

/*
 * One-Two — Alexander Bogomolny's applet "ot".
 *
 * A row of squares and circles. A move picks two of them: identical shapes
 * become one square, different shapes become one circle, and the second
 * shape disappears. Play alternates, and when a single shape is left you win
 * if it is a circle, otherwise the computer wins. The computer in the applet
 * picks two remaining shapes at random, so there is no strategy to copy.
 *
 * The one idea the code relies on is the invariant behind the puzzle: the
 * number of circles changes by 0 or -2 on every move, so its parity never
 * changes. Consequently the winner is fixed by the starting row: an odd
 * number of circles ends in a circle (you win), an even number in a square
 * (the computer wins). porting/check-ot.mjs tests this for every starting
 * row up to 10 cells and compares every method with a second transcription
 * of the bytecode.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, OtCore. The position is plain data, so
 * it can be saved and handed to the tutor as it is. Functions take a
 * position and return a new one; they do not change what they are given.
 */
const OtCore = (() => {
  // m_Results in otcanvas, in the applet's own order.
  const MSG = [
    "I won! It's now",
    "you won! It's now",
    "Click on a shape, please!",
    "The shape has been removed, don't you see that?",
    "Please Reset the game",
  ];

  // m_Shapes values: 0 = gone, 1 = square, 2 = circle.
  const EMPTY = 0, SQUARE = 1, CIRCLE = 2;

  // otselect.SetSpin gives 1..20; otcanvas's constructor uses 5 when NUM is
  // absent; Reset with Random checked uses 3 + (int)(Math.random() * 18).
  const MIN_N = 1;
  const MAX_N = 20;
  const DEFAULT_N = 5;
  const RANDOM_MIN = 3;
  const RANDOM_SPAN = 18;
  const NONE = -1; // m_Index1 / m_Index2 when no shape is selected

  const clampN = (n) =>
    Number.isFinite(n) ? Math.max(MIN_N, Math.min(MAX_N, Math.trunc(n))) : DEFAULT_N;
  const copy = (a) => a.slice();

  /** WhatRemains(): true while a square is still on the board. */
  function whatRemains(shapes) {
    for (let i = 0; i < shapes.length; i++) {
      if (shapes[i] !== EMPTY && shapes[i] === SQUARE) return true;
    }
    return false;
  }

  /** PlayIt(): the two shapes at i and j become one at i; j is emptied. */
  function combine(shapes, i, j) {
    const next = copy(shapes);
    next[i] = next[i] === next[j] ? SQUARE : CIRCLE;
    next[j] = EMPTY;
    return next;
  }

  /**
   * SetAnnouncement(): the applet's closing line, including the running score.
   * The applet's concatenation drops every space at the joins ("HenceI won!");
   * the port writes them, since it is only a presentation slip.
   */
  function announcement(wins, losses, squareRemains) {
    return (squareRemains ? "Square" : "Circle") +
      " remains. Hence " + (squareRemains ? MSG[0] : MSG[1]) + " " +
      wins + ":" + losses;
  }

  /** CheckFinished(), with the applet's turn toggle and closing message. */
  function finishRound(state) {
    let left = 0, last = NONE;
    for (let i = 0; i < state.shapes.length; i++) {
      if (state.shapes[i] !== EMPTY) {
        left++;
        last = i;
      }
    }
    if (left !== 1) {
      return { ...state, turn: state.turn === "you" ? "computer" : "you", message: null };
    }
    const squareRemains = whatRemains(state.shapes);
    const wins = state.wins + (squareRemains ? 1 : 0);
    const losses = state.losses + (squareRemains ? 0 : 1);
    return {
      ...state,
      turn: "you", // the applet sets m_bMyMove = false when it finishes
      over: true,
      winner: squareRemains ? "computer" : "you",
      wins,
      losses,
      remaining: last,
      message: announcement(wins, losses, squareRemains),
    };
  }

  /** PlayIt(): the two selected shapes' move. Applet: state 1 -> PlayIt/CheckFinished. */
  function playSelection(state) {
    const [i, j] = state.selected;
    if (i === NONE || j === NONE || i === j) return state;
    const beforeI = state.shapes[i], beforeJ = state.shapes[j];
    const shapes = combine(state.shapes, i, j);
    return finishRound({
      ...state, shapes, selected: [NONE, NONE], moves: state.moves + 1,
      last: { i, j, beforeI, beforeJ, made: shapes[i], computer: false },
    });
  }

  /**
   * Reset(). A caller can supply `shapes` (a finished row) to replay an exact
   * puzzle, which the play scenario uses; otherwise the row is random as in
   * the applet. Random only chooses the LENGTH: the shapes are always random.
   */
  function start(options = {}) {
    const rnd = options.rnd || Math.random;
    let n;
    let shapes;
    if (Array.isArray(options.shapes) && options.shapes.length) {
      shapes = copy(options.shapes);
      n = shapes.length;
    } else {
      const useRandom = options.random === undefined ? true : !!options.random;
      n = useRandom
        ? clampN(RANDOM_MIN + Math.floor(rnd() * RANDOM_SPAN))
        : clampN(options.n === undefined ? DEFAULT_N : options.n);
      shapes = [];
      for (let i = 0; i < n; i++) shapes.push(Math.floor(rnd() * 2) + 1);
    }
    return {
      n,
      shapes,
      turn: "you",
      over: false,
      winner: null,
      selected: [NONE, NONE],
      moves: 0,
      wins: options.wins || 0,
      losses: options.losses || 0,
      message: null,
      last: null,
    };
  }

  /**
   * CheckHit(), expressed by cell index: a hit on a still-present shape
   * selects it. Clicking the first selected one again swaps it with the
   * second, exactly as the bytecode does; a second, different shape plays
   * the move. Clicks on a removed or empty cell keep the applet's notices.
   */
  function click(state, i) {
    if (state.over) return { ...state, message: MSG[4] };
    if (state.turn !== "you") return state; // the applet ignores clicks on its turn
    if (!Number.isInteger(i) || i < 0 || i >= state.n) {
      return { ...state, message: MSG[2] };
    }
    if (state.shapes[i] === EMPTY) return { ...state, message: MSG[3] };

    const [a, b] = state.selected;
    if (a === i) return { ...state, selected: [b, NONE], message: null };
    if (a === NONE) return { ...state, selected: [i, NONE], message: null };
    if (b === NONE) return playSelection({ ...state, selected: [a, i], message: null });
    return { ...state, message: MSG[2] };
  }

  /** The two indices of the shapes that are still on the board. */
  function presentIndices(shapes) {
    const list = [];
    for (let i = 0; i < shapes.length; i++) if (shapes[i] !== EMPTY) list.push(i);
    return list;
  }

  /** MyMove(): two distinct remaining shapes, picked exactly as the applet does. */
  function computerMove(state, rnd = Math.random) {
    if (state.over || state.turn !== "computer") return null;
    const present = presentIndices(state.shapes);
    if (present.length < 2) return null;
    let p = Math.floor(rnd() * present.length);
    let q = Math.floor(rnd() * present.length);
    while (q === p) q = Math.floor(rnd() * present.length);
    const i = present[p], j = present[q];
    const beforeI = state.shapes[i], beforeJ = state.shapes[j];
    const shapes = combine(state.shapes, i, j);
    const next = finishRound({
      ...state, shapes, selected: [NONE, NONE], moves: state.moves + 1, message: null,
      last: { i, j, beforeI, beforeJ, made: shapes[i], computer: true },
    });
    return next;
  }

  /** MakeGo(): the "Go, computer, go!" button hands this turn to the computer. */
  function goComputer(state, rnd = Math.random) {
    if (state.over) return state;
    return computerMove({ ...state, turn: "computer" }, rnd) || state;
  }

  /** "win" / "lose" from the player's point of view, or null while playing. */
  function result(state) {
    if (state.winner === "you") return "win";
    if (state.winner === "computer") return "lose";
    return null;
  }

  /** Every ordered pair of shapes a player could pick from this position. */
  function legalMoves(state) {
    if (state.over || state.turn !== "you") return [];
    const p = presentIndices(state.shapes);
    const moves = [];
    for (const i of p) for (const j of p) if (i !== j) moves.push([i, j]);
    return moves;
  }

  const circleCount = (shapes) => shapes.reduce((c, v) => c + (v === CIRCLE ? 1 : 0), 0);
  const squareCount = (shapes) => shapes.reduce((c, v) => c + (v === SQUARE ? 1 : 0), 0);

  /** The parity prediction: an odd number of circles leaves a circle, so you win. */
  function predictedWinner(shapes) {
    return circleCount(shapes) % 2 === 1 ? "you" : "computer";
  }

  return {
    MSG, EMPTY, SQUARE, CIRCLE, MIN_N, MAX_N, DEFAULT_N, RANDOM_MIN, RANDOM_SPAN, NONE,
    start, click, combine, computerMove, goComputer, result, legalMoves,
    whatRemains, finishRound, presentIndices, circleCount, squareCount,
    predictedWinner, announcement,
  };
})();
