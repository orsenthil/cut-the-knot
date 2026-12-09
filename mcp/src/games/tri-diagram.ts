/*
 * run_game_logic actions and saved-position reader for Trilateral Diagrams
 * (Lewis Carroll's trilateral diagrams, from Bogomolny's TriDiagram applet).
 *
 * The real core is tri-diagram/tri-diagram-core.js, copied into
 * src/generated/cores/ at build time; every reading below is measured by it.
 * The board has sixteen cells: even cells are the corner "region" squares,
 * odd cells are the dashed fence squares between them. A red counter means
 * "some ... exist", a pair of gray counters means "no ... exist". Collapsing
 * the diagram reads each corner square on its own — two grays pass one gray,
 * any red passes one red, anything else passes nothing — which removes the
 * middle letter m and leaves a plain bilateral diagram over x and y alone.
 *
 * This is an illustration (kind "demo"), so there is no win or loss: the
 * core reports result "done" once the collapsed diagram says something,
 * which is what the page shows with the .done status. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type State = {
  tri: number[];
  messages: string[];
  ok: boolean;
  changed: boolean;
  last: { cell: number; color: number; accepted: boolean } | null;
};
type Reading = {
  b: number[];
  tri: string[];
  conclusions: string[];
  headline: string;
};
type CoreApi = {
  EMPTY: number;
  RED: number;
  GRAY: number;
  CORNERS: number[][];
  CELL_NAMES: string[];
  start(options?: { tri?: number[] }): State;
  move(s: State, m: { cell: number; color: number }): State | null;
  read(s: State): Reading;
  result(s: State): string | null;
};

const core = (): CoreApi =>
  cores["tri-diagram"].TriDiagramCore as unknown as CoreApi;

const NO_GAME =
  "This is an illustration, so there is no win or loss; the core reports result \"done\" once the collapsed diagram says something.";
const OCCUPIED = "That square already has a counter. Use Reset to clear the board.";
const CORNER_META = [
  { corner: "north-west", label: "xy" },
  { corner: "north-east", label: "xy\u2032" },
  { corner: "south-east", label: "x\u2032y\u2032" },
  { corner: "south-west", label: "x\u2032y" },
];

const word = (C: CoreApi, code: number): string =>
  code === C.RED ? "red" : code === C.GRAY ? "gray" : "empty";

/** The sixteen counters as the page saves them: 0 empty, 1 red, 2 gray. */
function readTri(raw: unknown, label: string): number[] {
  if (!Array.isArray(raw)) {
    throw new Error(`${label} must be an array of 16 counters (0 empty, 1 red, 2 gray), got ${JSON.stringify(raw)}`);
  }
  if (raw.length !== 16) {
    throw new Error(`${label} must have exactly 16 counters, got ${raw.length}`);
  }
  return raw.map((v, i) => {
    if (v === null || v === undefined || typeof v === "boolean" || typeof v === "object") {
      throw new Error(`${label}[${i}] must be 0 (empty), 1 (red) or 2 (gray), got ${JSON.stringify(v)}`);
    }
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 2) {
      throw new Error(`${label}[${i}] must be 0 (empty), 1 (red) or 2 (gray), got ${JSON.stringify(v)}`);
    }
    return n;
  });
}

function readCell(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a cell number from 0 to 15, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 15) {
    throw new Error(`${label} must be a cell number from 0 to 15, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function readColor(C: CoreApi, raw: unknown, label: string): number {
  if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    if (s === "red") return C.RED;
    if (s === "gray" || s === "grey") return C.GRAY;
  }
  if (raw === C.RED || raw === C.GRAY) return raw;
  throw new Error(`${label} must be "red" (1) or "gray" (2), got ${JSON.stringify(raw)}`);
}

type Placement = { cell: number; color: number };

function readMoves(C: CoreApi, raw: unknown): Placement[] {
  if (!Array.isArray(raw)) {
    throw new Error('argument "moves" must be an array of [cell, colour] pairs or { cell, color } objects');
  }
  if (raw.length > 32) throw new Error(`argument "moves" has ${raw.length} moves; at most 32 are allowed`);
  return raw.map((entry, i) => {
    if (Array.isArray(entry)) {
      if (entry.length !== 2) throw new Error(`moves[${i}] must be [cell, colour] or { cell, color }`);
      return { cell: readCell(entry[0], `moves[${i}] cell`), color: readColor(C, entry[1], `moves[${i}] colour`) };
    }
    if (entry && typeof entry === "object") {
      const o = entry as Json;
      return {
        cell: readCell(o.cell, `moves[${i}] cell`),
        color: readColor(C, o.color ?? o.colour, `moves[${i}] colour`),
      };
    }
    throw new Error(`moves[${i}] must be [cell, colour] or { cell, color }, got ${JSON.stringify(entry)}`);
  });
}

function requireArgs(args: Json, hint: string): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(`arguments must be an object: ${hint}`);
  }
  return args;
}

/** One start() + read() + result() pass over a board, shaped for the model. */
function reading(C: CoreApi, tri: number[]) {
  const state = C.start({ tri: tri.slice() });
  const r = C.read(state);
  const result = C.result(state);
  const counts = {
    red: tri.filter((v) => v === C.RED).length,
    gray: tri.filter((v) => v === C.GRAY).length,
    empty: tri.filter((v) => v === C.EMPTY).length,
  };
  return {
    tri: tri.slice(),
    counts,
    cells: tri.map((v, i) => ({
      cell: i,
      name: C.CELL_NAMES[i],
      kind: i % 2 === 0 ? "region" : "fence",
      counter: word(C, v),
    })),
    corners: C.CORNERS.map(([a, b], i) => ({
      corner: CORNER_META[i].corner,
      label: CORNER_META[i].label,
      cells: [a, b],
      counters: [word(C, tri[a]), word(C, tri[b])],
      passes: word(C, r.b[i]),
    })),
    collapsed: r.b.slice(),
    triReadings: r.tri.slice(),
    conclusions: r.conclusions.slice(),
    headline: r.headline,
    result,
    finished: result === "done",
  };
}

type BoardReading = ReturnType<typeof reading>;

function readingNote(r: BoardReading): string {
  const bigHeadlines = r.triReadings.filter((s) => !s.startsWith(" ")).length;
  if (r.conclusions.length > 0) {
    return (
      `The collapsed bilateral diagram reads: ${r.headline} ` +
      `(${r.conclusions.filter((s) => !s.startsWith(" ")).length} headline line(s); the big diagram reads ${bigHeadlines}). ` +
      "Collapsing each corner — two grays pass one gray, any red passes one red, anything else passes nothing — has removed m. " +
      NO_GAME
    );
  }
  if (r.triReadings.length > 0) {
    return (
      `The big diagram already reads ${bigHeadlines} headline line(s) (${r.triReadings[0]}), but collapsing the four corners gives no conclusion yet. ` +
      NO_GAME
    );
  }
  return (
    "Nothing read yet — place a counter: a red counter on a fence square says some things exist, and two gray counters in a pair of region squares say none do. " +
    NO_GAME
  );
}

/** Place one counter exactly as the page does (occupied squares are refused before the core is called). */
function place(
  C: CoreApi,
  base: number[],
  cell: number,
  color: number,
): { next: State; occupied: boolean } {
  if (base[cell] !== C.EMPTY) {
    return { next: C.start({ tri: base.slice() }), occupied: true };
  }
  const next = C.move(C.start({ tri: base.slice() }), { cell, color });
  if (!next) throw new Error(`the core refused cell ${cell} with colour ${word(C, color)}`);
  return { next, occupied: false };
}

export function actions(): GameActions {
  return {
    read_diagram: {
      describe:
        "Read a trilateral diagram given as tri, an array of 16 counters (0 empty, 1 red, 2 gray; even cells are region squares, odd cells are fence squares). Runs the real core to list what the big diagram says, collapse each corner square to the plain bilateral diagram (two grays pass one gray, any red passes one red), and list what the small diagram concludes, with its headline and result.",
      args: '{ "tri": [2,0,2,0,0,0,0,0,2,1,1,0,0,0,2,0] }',
      run: (args) => {
        requireArgs(args, 'pass { "tri": [...16 counters...] }');
        const C = core();
        if (args.tri === undefined) throw new Error('missing required argument "tri"');
        const r = reading(C, readTri(args.tri, 'argument "tri"'));
        return { ...r, note: readingNote(r) };
      },
    },

    place_chip: {
      describe:
        "Place one red or gray counter on a cell (0 to 15) of a trilateral diagram (optional tri, default the empty board), exactly as the page places one chip: the core may refuse it (accepted: false) while still sliding or removing another red, and its messages say which happened. If the square already holds a counter the page refuses it outright, so the board comes back unchanged. Returns the new tri with its full reading.",
      args: '{ "cell": 0, "color": "gray" }',
      run: (args) => {
        requireArgs(args, 'pass { "cell": 0, "color": "gray" } with an optional "tri"');
        const C = core();
        const cell = readCell(args.cell, 'argument "cell"');
        const color = readColor(C, args.color, 'argument "color"');
        const base = args.tri === undefined ? new Array(16).fill(C.EMPTY) : readTri(args.tri, 'argument "tri"');
        const { next, occupied } = place(C, base, cell, color);
        const r = reading(C, next.tri);
        return {
          cell,
          cellName: C.CELL_NAMES[cell],
          color: word(C, color),
          accepted: occupied ? false : next.ok,
          occupied,
          changed: occupied ? false : next.changed,
          messages: occupied ? [OCCUPIED] : next.messages.slice(),
          ...r,
          note: occupyingNote(occupied, next, cell, color, C) + " " + readingNote(r),
        };
      },
    },

    replay_moves: {
      describe:
        "Replay a sequence of placements (moves as [cell, colour] pairs or { cell, color } objects, colour \"red\"/\"gray\" or 1/2) from an empty board, or an optional starting tri, through the real core step by step, and read the final diagram. The example is Euler's: All x are m and No y are m conclude All x are y' with Some x y' exist once the red counter joins the north-east corner.",
      args: '{ "moves": [[0,"gray"],[2,"gray"],[8,"gray"],[14,"gray"],[9,"red"],[10,"red"]] }',
      run: (args) => {
        requireArgs(args, 'pass { "moves": [[cell, colour], ...] } with an optional starting "tri"');
        const C = core();
        if (args.moves === undefined) throw new Error('missing required argument "moves"');
        const moves = readMoves(C, args.moves);
        let current = args.tri === undefined ? new Array(16).fill(C.EMPTY) : readTri(args.tri, 'argument "tri"');
        const steps = moves.map((m, index) => {
          const { next, occupied } = place(C, current, m.cell, m.color);
          current = next.tri.slice();
          return {
            step: index + 1,
            cell: m.cell,
            cellName: C.CELL_NAMES[m.cell],
            color: word(C, m.color),
            accepted: occupied ? false : next.ok,
            occupied,
            changed: occupied ? false : next.changed,
            messages: occupied ? [OCCUPIED] : next.messages.slice(),
            tri: current.slice(),
          };
        });
        const r = reading(C, current);
        return {
          steps,
          movesApplied: steps.filter((s) => s.accepted).length,
          ...r,
          note:
            "Each step is one placement through the real core, starting from the empty board (or the given tri); a refused placement can still slide a red counter, which its messages record. " +
            readingNote(r),
        };
      },
    },
  };
}

function occupyingNote(occupied: boolean, next: State, cell: number, color: number, C: CoreApi): string {
  if (occupied) return `Cell ${cell} already holds a counter, so the page refuses this placement and the board is unchanged.`;
  if (!next.ok && next.messages.length > 0) {
    return `The core refused the ${word(C, color)} counter at cell ${cell} (${next.messages.join("; ")}), though the board may still have changed.`;
  }
  return `The ${word(C, color)} counter was placed at cell ${cell}.`;
}

/** Echo the saved core state, then re-read the diagram with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Trilateral Diagrams state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      "Trilateral Diagrams position must be an object saved by the page (with a tri array of 16 counters: 0 empty, 1 red, 2 gray)",
    );
  }
  const C = core();
  const tri = readTri(state.tri, "saved tri");
  const r = reading(C, tri);
  return {
    ...state,
    stateVersion,
    tri,
    counts: r.counts,
    cells: r.cells,
    corners: r.corners,
    collapsed: r.collapsed,
    triReadings: r.triReadings,
    conclusions: r.conclusions,
    headline: r.headline,
    result: r.result,
    finished: r.finished,
    note:
      "Track.state saved the whole core state (tri, messages, ok, changed, last); the reading below is rebuilt from tri with the same core. " +
      readingNote(r),
  };
}
