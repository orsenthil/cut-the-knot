/*
 * run_game_logic actions and saved-position reader for Corner the Lady
 * (withoff, Wythoff's Nim as a queen game).
 *
 * Both use the game's real core (withoff/ in the site, copied into
 * src/generated/cores/ at build time). See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Move {
  i: number;
  j: number;
  kind: string;
}

interface SquareState {
  n: number;
  i: number;
  j: number;
  turn: string;
  winner: string | null;
  over: boolean;
  moves: number;
  history: unknown[];
  last: unknown;
}

const core = () => cores["withoff"].WithoffCore;

function whole(value: number, what: string): number {
  if (!Number.isInteger(value)) throw new Error(`${what} must be a whole number, got ${value}`);
  return value;
}

/** A board size and a square on it, from the numbers a learner would give. */
function readSquare(args: Json) {
  const C = core();
  const n = whole(num(args, "n", C.DEFAULT_N), "n");
  if (n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`n must be a whole number from ${C.MIN_N} to ${C.MAX_N}`);
  }
  const i = whole(num(args, "i"), "i");
  const j = whole(num(args, "j"), "j");
  if (i < 0 || i >= n || j < 0 || j >= n) {
    throw new Error(`i and j must lie on the ${n} by ${n} board (0 to ${n - 1})`);
  }
  return { n, i, j };
}

/** Every legal move from this state that lands on a cold square. */
function movesToColdSquare(C: ReturnType<typeof core>, state: SquareState): Move[] {
  return (C.legalMoves(state) as Move[])
    .filter((m) => C.isCold(m.i, m.j))
    .map((m) => ({ i: m.i, j: m.j, kind: m.kind }));
}

export function actions(): GameActions {
  return {
    analyse_square: {
      describe:
        "For a queen square (i, j), say whether it is a cold (losing for the player to move) Wythoff square and list every legal move to a cold square. From a non-cold square moving to a cold square wins against perfect play, and no move from a cold square reaches another cold square.",
      args: '{ "n": 18, "i": 5, "j": 7 }',
      run: (args) => {
        const C = core();
        const { n, i, j } = readSquare(args);
        const state = C.startAt(n, i, j, "you") as SquareState;
        const cold: boolean = C.isCold(i, j);
        const difference = Math.abs(i - j);
        const legal = C.legalMoves(state) as Move[];
        const corner = i === 0 && j === 0;
        return {
          boardSize: n,
          queen: { i, j },
          piles: [i, j],
          cold,
          difference,
          coldPairForThisDifference: C.pair(difference),
          legalMoves: legal.length,
          movesToColdSquare: movesToColdSquare(C, state),
          playerToMoveCanWinAgainstPerfectPlay: !cold,
          note: corner
            ? "The corner (0, 0) is cold: the game is already over there, so the player to move has lost."
            : cold
              ? "A cold square: every legal move leaves it, and the other player can answer by moving back to a cold square."
              : "Move to a cold square; from there every reply of the other player can be answered the same way, until (0, 0).",
        };
      },
    },
    goal_move: {
      describe:
        "The computer's goal move from a square: it scans the cold pairs in increasing order and takes the first cold square the queen can reach in one move, or null when there is none. In the page the computer follows this plan except for about one random reply in ten.",
      args: '{ "n": 18, "i": 5, "j": 5 }',
      run: (args) => {
        const C = core();
        const { n, i, j } = readSquare(args);
        const state = C.startAt(n, i, j, "computer") as SquareState;
        const goal = C.goalMove(state) as { i: number; j: number; kind: string; k: number } | null;
        return {
          boardSize: n,
          queen: { i, j },
          cold: C.isCold(i, j),
          goalMove: goal ? { i: goal.i, j: goal.j, kind: goal.kind, k: goal.k } : null,
          note: goal
            ? "The first reachable cold square in the scan (a_k, b_k) before (b_k, a_k) for each k; other cold squares may also be reachable in one move."
            : "No cold square is reachable, which happens exactly on a cold square: the page computer then moves at random, and it also takes a random move about one time in ten even when a goal exists.",
        };
      },
    },
  };
}

function describeLast(C: ReturnType<typeof core>, last: unknown): string | null {
  if (last === null || last === undefined) return null;
  if (typeof last !== "object" || Array.isArray(last)) {
    throw new Error("saved withoff last move must be an object or null");
  }
  const entry = last as { from?: { i?: unknown; j?: unknown }; to?: { i?: unknown; j?: unknown } };
  const bad = (p: { i?: unknown; j?: unknown } | undefined) =>
    !p || typeof p !== "object" || !Number.isInteger(p.i) || !Number.isInteger(p.j);
  if (bad(entry.from) || bad(entry.to)) {
    throw new Error("saved withoff last move must have from and to squares with whole-number i and j");
  }
  return C.describe(entry) as string;
}

/**
 * What the core says about a position saved by the page (Track.state(state)
 * in withoff.js, where the state is the core's own plain-data state): where
 * the queen is, whose turn it is, whether the square is cold, and the moves
 * to a cold square.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported withoff state version ${stateVersion}`);
  const C = core();

  const n = whole(num(state, "n"), "n");
  if (n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`saved withoff board size n must be a whole number from ${C.MIN_N} to ${C.MAX_N}`);
  }
  const i = whole(num(state, "i"), "i");
  const j = whole(num(state, "j"), "j");
  if (i < 0 || i >= n || j < 0 || j >= n) {
    throw new Error(`saved withoff queen (${i}, ${j}) must lie on the ${n} by ${n} board`);
  }

  const savedTurn = state.turn === undefined ? "you" : String(state.turn);
  if (savedTurn !== "you" && savedTurn !== "computer" && savedTurn !== "over") {
    throw new Error(`saved withoff turn must be "you", "computer" or "over", got ${JSON.stringify(state.turn)}`);
  }
  let over: boolean;
  if (state.over === undefined) over = savedTurn === "over";
  else if (typeof state.over !== "boolean") throw new Error("saved withoff over must be a boolean");
  else over = state.over || savedTurn === "over";

  const winner = state.winner === undefined ? null : state.winner;
  if (winner !== null && winner !== "you" && winner !== "computer") {
    throw new Error(`saved withoff winner must be null, "you" or "computer", got ${JSON.stringify(winner)}`);
  }

  const moves = state.moves === undefined ? 0 : whole(num(state, "moves"), "moves");
  if (moves < 0) throw new Error("saved withoff moves must not be negative");

  const history = state.history === undefined ? [] : state.history;
  if (!Array.isArray(history)) throw new Error("saved withoff history must be an array");

  const last = state.last === undefined ? null : state.last;

  const game: SquareState = {
    n,
    i,
    j,
    turn: over ? "over" : savedTurn === "computer" ? "computer" : "you",
    winner: winner as string | null,
    over,
    moves,
    history,
    last,
  };

  const cold: boolean = C.isCold(i, j);
  const difference = Math.abs(i - j);
  const legal = over ? [] : (C.legalMoves(game) as Move[]);
  const toCold = over ? [] : movesToColdSquare(C, game);
  const goal =
    !over && game.turn === "computer"
      ? (C.goalMove(game) as { i: number; j: number; kind: string; k: number } | null)
      : null;
  const corner = i === 0 && j === 0;

  return {
    finished: over,
    boardSize: n,
    queen: { i, j },
    turn: game.turn,
    winner: game.winner,
    result: C.result(game),
    movesSoFar: moves,
    historyLength: history.length,
    lastMove: describeLast(C, last),
    cold,
    difference,
    coldPairForThisDifference: C.pair(difference),
    legalMoves: legal.length,
    movesToColdSquare: toCold,
    youCanWinFromHere: over ? game.winner === "you" : game.turn === "computer" ? cold : !cold,
    computerGoalMove: goal ? { i: goal.i, j: goal.j, kind: goal.kind, k: goal.k } : null,
    note: over
      ? corner
        ? "The queen is in the bottom-left corner (0, 0): the game is over."
        : "The game is over."
      : cold
        ? corner
          ? "The corner (0, 0) is cold and the game would be over there."
          : "A cold square for the player to move: every move from here can be answered by moving to another cold square. On the page the computer still slips about one reply in ten."
        : game.turn === "computer"
          ? "Not cold, so the computer has a goal move to a cold square (unless its one-in-ten random slip happens)."
          : "Not cold: move to one of the cold squares listed and keep doing so, and you reach (0, 0) first against perfect play.",
  };
}
