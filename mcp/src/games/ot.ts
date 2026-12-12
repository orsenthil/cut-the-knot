/*
 * run_game_logic actions and saved-position reader for One-Two (the "ot"
 * applet), a row of squares and circles.
 *
 * A merge is XOR when a square is 0 and a circle is 1: two alike shapes make
 * a square (0 + 0 = 1 + 1 = 0) and a mixed pair makes a circle (0 + 1 = 1).
 * So the number of circles changes by 0 or 2 on every move, its parity never
 * changes, and it fixes the last shape, and the winner, before the first
 * move: an odd circle count leaves a circle and you win, an even one leaves
 * a square and the computer wins. Everything is computed with the game's real
 * core (ot/ot-core.js, copied into src/generated/cores/ at build time as
 * cores["ot"]); the saved state is the one ot/ot.js hands to Track.state.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

interface OtLast {
  i: number;
  j: number;
  beforeI: number;
  beforeJ: number;
  made: number;
  computer: boolean;
}

interface OtState {
  n: number;
  shapes: number[];
  turn: "you" | "computer";
  over: boolean;
  winner: "you" | "computer" | null;
  selected: number[];
  moves: number;
  wins: number;
  losses: number;
  message: string | null;
  last: OtLast | null;
}

interface OtCoreType {
  EMPTY: number;
  SQUARE: number;
  CIRCLE: number;
  NONE: number;
  MIN_N: number;
  MAX_N: number;
  start: (options?: {
    shapes?: number[];
    n?: number;
    random?: boolean;
    wins?: number;
    losses?: number;
    rnd?: () => number;
  }) => OtState;
  click: (state: OtState, i: number) => OtState;
  combine: (shapes: number[], i: number, j: number) => number[];
  result: (state: OtState) => "win" | "lose" | null;
  legalMoves: (state: OtState) => number[][];
  whatRemains: (shapes: number[]) => boolean;
  presentIndices: (shapes: number[]) => number[];
  circleCount: (shapes: number[]) => number;
  squareCount: (shapes: number[]) => number;
  predictedWinner: (shapes: number[]) => "you" | "computer";
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): OtCoreType => {
  const entry = (cores as unknown as Record<string, { OtCore: OtCoreType } | undefined>)["ot"];
  if (!entry?.OtCore) {
    throw new Error(
      'the generated cores have no "ot" entry yet: add ' +
      '"ot/ot-core.js": ["OtCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.OtCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const shapeName = (C: OtCoreType, v: number): string =>
  v === C.SQUARE ? "square" : v === C.CIRCLE ? "circle" : "gone";

const parityWord = (circles: number): "even" | "odd" => (circles % 2 === 0 ? "even" : "odd");

/** A row of shapes as the core uses it: 0 gone, 1 square, 2 circle. */
function readShapes(C: OtCoreType, raw: unknown, where: string): number[] {
  if (!Array.isArray(raw)) throw new Error(`${where}: "shapes" must be an array of shape values`);
  if (raw.length < C.MIN_N || raw.length > C.MAX_N) {
    throw new Error(`${where}: "shapes" must have ${C.MIN_N} to ${C.MAX_N} entries, got ${raw.length}`);
  }
  const shapes = raw.map((v, i) => {
    if (typeof v !== "number" || !Number.isInteger(v) || v < C.EMPTY || v > C.CIRCLE) {
      throw new Error(`${where}: shapes[${i}] must be 0 (gone), 1 (square) or 2 (circle), got ${JSON.stringify(v)}`);
    }
    return v;
  });
  if (C.presentIndices(shapes).length === 0) throw new Error(`${where}: "shapes" must keep at least one shape`);
  return shapes;
}

/** The page's selected pair: two indices, -1 for nothing selected. */
function readSelected(C: OtCoreType, shapes: number[], raw: unknown, where: string): [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2) {
    throw new Error(`${where}: "selected" must be a pair [first, second] of shape indices, with -1 for none`);
  }
  const pair: number[] = [];
  for (let k = 0; k < 2; k++) {
    const v = raw[k];
    if (typeof v !== "number" || !Number.isInteger(v) || v < C.NONE || v >= shapes.length) {
      throw new Error(`${where}: selected[${k}] must be -1 or an index from 0 to ${shapes.length - 1}, got ${JSON.stringify(v)}`);
    }
    if (v !== C.NONE && shapes[v] === C.EMPTY) {
      throw new Error(`${where}: selected[${k}] is ${v}, but that shape has already gone`);
    }
    pair.push(v);
  }
  if (pair[0] !== C.NONE && pair[0] === pair[1]) {
    throw new Error(`${where}: "selected" cannot name the same shape twice (the page swaps the pair instead)`);
  }
  return [pair[0], pair[1]];
}

function readCount(state: Json, key: string, where: string): number {
  const v = state[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) {
    throw new Error(`${where}: "${key}" must be a whole number of at least 0, got ${JSON.stringify(v)}`);
  }
  return v;
}

function readIndex(C: OtCoreType, args: Json, key: string, shapes: number[]): number {
  const v = args[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= shapes.length) {
    throw new Error(`argument "${key}" must be a shape index from 0 to ${shapes.length - 1}, got ${JSON.stringify(v)}`);
  }
  if (shapes[v] === C.EMPTY) throw new Error(`argument "${key}": shape ${v} has already gone`);
  return v;
}

export function actions(): GameActions {
  return {
    merge_shapes: {
      describe:
        "Merge two shapes of a One-Two row and return what the core does. Alike shapes become one square, a square and a circle become one circle, and the second shape disappears: this is addition mod 2 with square = 0 and circle = 1. Reports the row before and after, the shapes merged, the shape made, whose turn is next, and whether the round ended.",
      args: '{ "shapes": [1, 2, 2, 2, 2], "first": 0, "second": 1 }',
      run: (args) => {
        const C = core();
        const shapes = readShapes(C, args["shapes"], "argument");
        if (C.presentIndices(shapes).length < 2) {
          throw new Error('argument "shapes" needs at least two shapes still on the board to merge');
        }
        const first = readIndex(C, args, "first", shapes);
        const second = readIndex(C, args, "second", shapes);
        if (first === second) throw new Error('"first" and "second" must name two different shapes');
        let state = C.start({ shapes });
        state = C.click(state, first);
        state = C.click(state, second);
        const last = state.last;
        const predictedWinner = C.predictedWinner(state.shapes);
        return {
          shapesBefore: shapes,
          first,
          second,
          merged: last ? [shapeName(C, last.beforeI), shapeName(C, last.beforeJ)] : null,
          made: last ? shapeName(C, last.made) : null,
          shapesAfter: state.shapes,
          moves: state.moves,
          turn: state.turn,
          over: state.over,
          winner: state.winner,
          result: C.result(state),
          predictedWinner,
          predictedFinalShape: predictedWinner === "you" ? "circle" : "square",
          message: state.message,
          note: state.over
            ? `The round is over: ${state.winner === "you" ? "you won" : "the computer won"} (the applet's wins : yours = ${state.wins}:${state.losses}).`
            : `Circle parity is unchanged, so the last shape is still fixed: ${predictedWinner === "you" ? "a circle, and you win" : "a square, and the computer wins"}.`,
        };
      },
    },

    predict_winner: {
      describe:
        "Predict who wins a One-Two row before any move. A merge is XOR (square = 0, circle = 1), so the circle count changes by 0 or 2 and its parity never changes: an odd count leaves a circle and you win, an even count leaves a square and the computer wins. Also merges the first two shapes over and over to show the same final shape.",
      args: '{ "shapes": [1, 2, 2, 2, 2] }',
      run: (args) => {
        const C = core();
        const shapes = readShapes(C, args["shapes"], "argument");
        const circles = C.circleCount(shapes);
        const squares = C.squareCount(shapes);
        const predictedWinner = C.predictedWinner(shapes);
        const predictedFinalShape = predictedWinner === "you" ? "circle" : "square";
        let row = shapes.slice();
        let merges = 0;
        while (C.presentIndices(row).length > 1) {
          const [i, j] = C.presentIndices(row);
          row = C.combine(row, i, j);
          merges++;
        }
        const finalIndex = C.presentIndices(row)[0];
        const playedFinalShape = row[finalIndex] === C.CIRCLE ? "circle" : "square";
        return {
          shapes,
          squares,
          circles,
          parity: parityWord(circles),
          predictedWinner,
          predictedFinalShape,
          playedOut: { merges, finalShape: playedFinalShape, row },
          predictionHolds: playedFinalShape === predictedFinalShape,
          note: `${circles} circle${circles === 1 ? "" : "s"} ${circles === 1 ? "makes" : "make"} an ${parityWord(circles)} count, so the last shape must be a ${predictedFinalShape} and ${predictedWinner === "you" ? "you win" : "the computer wins"}.`,
        };
      },
    },
  };
}

/** What the core says about the position ot/ot.js saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported One-Two state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved One-Two position must be an object");
  function bad(why: string): never {
    throw new Error(`saved One-Two position: ${why}`);
  }
  const C = core();
  const where = "saved One-Two position";
  const shapes = readShapes(C, state["shapes"], where);
  const selected = readSelected(C, shapes, state["selected"], where);
  const turnRaw = state["turn"];
  if (turnRaw !== "you" && turnRaw !== "computer") {
    bad(`"turn" must be "you" or "computer", got ${JSON.stringify(turnRaw)}`);
  }
  const turn: "you" | "computer" = turnRaw;
  const overRaw = state["over"];
  if (typeof overRaw !== "boolean") bad(`"over" must be true or false, got ${JSON.stringify(overRaw)}`);
  const over: boolean = overRaw;
  const moves = readCount(state, "moves", where);
  const wins = readCount(state, "wins", where);
  const losses = readCount(state, "losses", where);

  const present = C.presentIndices(shapes);
  if (over && present.length !== 1) {
    bad(`"over" is true but ${present.length} shapes are still on the board; a finished round leaves exactly one`);
  }
  // The page does not save the winner; when the round is over, the last shape decides it.
  const winner: "you" | "computer" | null = over ? (C.whatRemains(shapes) ? "computer" : "you") : null;
  const game: OtState = {
    n: shapes.length,
    shapes,
    turn,
    over,
    winner,
    selected,
    moves,
    wins,
    losses,
    message: null,
    last: null,
  };

  const circles = C.circleCount(shapes);
  const squares = C.squareCount(shapes);
  const predictedWinner = C.predictedWinner(shapes);
  const predictedFinalShape = predictedWinner === "you" ? "circle" : "square";
  const legalMerges = C.legalMoves(game);
  const result = C.result(game);
  const note = over
    ? `The round is over: ${winner === "you" ? "a circle is left, so you won" : "a square is left, so the computer won"}. The score reads ${wins}:${losses} (the applet's wins : yours).`
    : `${circles} circle${circles === 1 ? "" : "s"} ${circles === 1 ? "makes" : "make"} an ${parityWord(circles)} count, so the last shape must be a ${predictedFinalShape} and ${predictedWinner === "you" ? "you win" : "the computer wins"}, however the shapes are merged.`;

  return {
    valid: true,
    shapes,
    present,
    squares,
    circles,
    parity: parityWord(circles),
    predictedWinner,
    predictedFinalShape,
    turn,
    selected,
    moves,
    wins,
    losses,
    over,
    winner,
    result,
    finished: over,
    legalMerges,
    legalMergeCount: legalMerges.length,
    predictionMatchesWinner: over ? predictedWinner === winner : null,
    note,
  };
}
