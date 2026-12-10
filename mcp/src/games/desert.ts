/*
 * run_game_logic actions and saved-position reader for Sending Scouts
 * into the Desert. Both use the game's real core (DesertCore, copied into
 * src/generated/cores/ at build time); see _shared.ts for the shape.
 *
 * Coordinates everywhere are the core's: x is the column from the left and
 * y is the row from the top, so row 0 is the far side of the desert and a
 * jump must land exactly two steps straight up, down or sideways over a
 * scout, removing that scout.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Move = { from: Pt; to: Pt };

const core = () => cores["desert"].DesertCore;

/** An integer argument, with its allowed range spelled out in the error. */
function intValue(raw: unknown, label: string, fallback: number, lo: number, hi: number): number {
  const n = raw === undefined || raw === null ? fallback : Number(raw);
  if (typeof raw === "boolean" || !Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`"${label}" must be an integer between ${lo} and ${hi}, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function coord(raw: unknown, label: string): number {
  const n = Number(raw);
  if (typeof raw === "boolean" || !Number.isInteger(n)) {
    throw new Error(`${label} must be an integer coordinate, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function point(raw: unknown, label: string): Pt {
  if (Array.isArray(raw) && raw.length === 2) {
    return { x: coord(raw[0], `${label}[0]`), y: coord(raw[1], `${label}[1]`) };
  }
  if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, `${label}.x`), y: coord(o.y, `${label}.y`) };
  }
  throw new Error(`${label} must be a [column, row] pair, got ${JSON.stringify(raw)}`);
}

/** A board as the core holds it: one column per x, one cell per row y. */
function checkedBoard(raw: unknown, label: string, allowSelected: boolean): number[][] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error(`"${label}" must be a non-empty array of columns, got ${JSON.stringify(raw)}`);
  }
  const max = allowSelected ? 2 : 1;
  return raw.map((col: unknown, x: number) => {
    if (!Array.isArray(col) || col.length === 0) {
      throw new Error(`"${label}[${x}]" must be a non-empty array of cells, one per row`);
    }
    return col.map((v: unknown, y: number) => {
      const n = Number(v);
      if (typeof v === "boolean" || !Number.isInteger(n) || n < 0 || n > max) {
        throw new Error(
          `"${label}[${x}][${y}]" must be 0 (empty) or 1 (scout)${allowSelected ? " or 2 (selected scout)" : ""}, got ${JSON.stringify(v)}`,
        );
      }
      return n;
    });
  });
}

function checkBoardShape(board: number[][], cols: number, rows: number, label: string) {
  if (board.length !== cols) {
    throw new Error(`"${label}" must have ${cols} columns (one per x), got ${board.length}`);
  }
  board.forEach((col, x) => {
    if (col.length !== rows) {
      throw new Error(`"${label}[${x}]" must have ${rows} cells (one per y), got ${col.length}`);
    }
  });
}

const fmtMove = (m: Move) => ({ from: [m.from.x, m.from.y], to: [m.to.x, m.to.y] });
const moveText = (m: Move) => `[${m.from.x},${m.from.y}] -> [${m.to.x},${m.to.y}]`;

/** Play one jump the way the page does: press the scout, then its target. */
function play(state: unknown, m: Move) {
  const D = core();
  return D.click(D.click(state, m.from.x, m.from.y), m.to.x, m.to.y);
}

function parseJumps(raw: unknown): Move[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new Error('"jumps" must be an array of [fromX, fromY, toX, toY] moves or { from, to } moves');
  }
  return raw.map((entry: unknown, i: number) => {
    if (Array.isArray(entry) && entry.length === 4) {
      return {
        from: { x: coord(entry[0], `jumps[${i}][0]`), y: coord(entry[1], `jumps[${i}][1]`) },
        to: { x: coord(entry[2], `jumps[${i}][2]`), y: coord(entry[3], `jumps[${i}][3]`) },
      };
    }
    if (entry !== null && typeof entry === "object") {
      const o = entry as Json;
      return { from: point(o.from, `jumps[${i}].from`), to: point(o.to, `jumps[${i}].to`) };
    }
    throw new Error(`jumps[${i}] must be [fromX, fromY, toX, toY] or { from, to }, got ${JSON.stringify(entry)}`);
  });
}

/**
 * The starting position for an action: a fresh solid army (cols wide, army
 * rows deep, level desert rows), or a custom "starting" board, with any
 * requested jumps then played through the core. Every jump is checked
 * against the core's own legal moves before it is played.
 */
function build(args: Json) {
  const D = core();
  const cols = intValue(args.cols, "cols", D.DEFAULT_X, D.MIN_X, D.MAX_X);
  const army = intValue(args.army ?? args.habitable, "army", D.DEFAULT_Y, D.MIN_Y, D.MAX_Y);
  const level = intValue(args.level, "level", D.DEFAULT_LEVEL, D.MIN_LEVEL, D.MAX_LEVEL);
  const rows = army + level;

  const rawStarting = args.starting ?? args.board;
  let state;
  if (rawStarting === undefined || rawStarting === null) {
    state = D.start({ cols, army, level });
  } else {
    const starting = checkedBoard(rawStarting, "starting", false);
    checkBoardShape(starting, cols, rows, "starting");
    state = D.start({ cols, army, level, starting });
  }

  const jumpsApplied: Move[] = [];
  for (const [i, m] of parseJumps(args.jumps).entries()) {
    if (state.won) {
      throw new Error(`jump ${i + 1} (${moveText(m)}) comes after the winning jump; the page ignores presses once a scout has reached row 0`);
    }
    for (const [label, p] of [["from", m.from], ["to", m.to]] as const) {
      if (!D.inBounds(state, p.x, p.y)) {
        throw new Error(`jump ${i + 1} (${moveText(m)}) has its ${label} cell [${p.x},${p.y}] outside the ${cols} by ${rows} board`);
      }
    }
    const legal: Move[] = D.legalMoves(state);
    if (!legal.some((ok: Move) => ok.from.x === m.from.x && ok.from.y === m.from.y && ok.to.x === m.to.x && ok.to.y === m.to.y)) {
      throw new Error(
        `jump ${i + 1} (${moveText(m)}) is not legal here: a jump lands two steps straight away over a scout, on an empty cell. Legal jumps now: ${legal.map(moveText).join(", ") || "none"}`,
      );
    }
    const before = state.history.length;
    state = play(state, m);
    if (state.history.length !== before + 1) {
      throw new Error(`jump ${i + 1} (${moveText(m)}) was refused by the core`);
    }
    jumpsApplied.push(m);
  }
  return { state, jumpsApplied };
}

function highestScoutRow(board: number[][]): number | null {
  let best: number | null = null;
  board.forEach((col) => {
    col.forEach((v, y) => {
      if (v !== 0 && (best === null || y < best)) best = y;
    });
  });
  return best;
}

function scoutsInDesert(board: number[][], level: number): number {
  let n = 0;
  for (let y = 0; y < level; y++) {
    for (const col of board) if (col[y] !== 0) n++;
  }
  return n;
}

export function actions(): GameActions {
  return {
    legal_jumps: {
      describe:
        "List the legal checker jumps from a Desert start (cols 4-9, army 3-9, level 2-5; an optional custom starting board and a sequence of jumps may be given). Coordinates are [column, row] with row 0 at the top, and each jump removes the scout it jumps over.",
      args: '{ "cols": 6, "army": 3, "level": 2, "jumps": [[0, 3, 0, 1]] }',
      run: (args) => {
        const D = core();
        const { state, jumpsApplied } = build(args);
        const moves: Move[] = state.won ? [] : D.legalMoves(state);
        const winning = moves.filter((m) => m.to.y === 0);
        return {
          cols: state.cols,
          army: state.army,
          level: state.level,
          rows: state.rows,
          scouts: D.scoutCount(state),
          won: state.won,
          result: D.result(state),
          topReached: D.topReached(state),
          highestScoutRow: highestScoutRow(state.board),
          scoutsInDesert: scoutsInDesert(state.board, state.level),
          jumpsApplied: jumpsApplied.map(fmtMove),
          legalJumps: moves.map(fmtMove),
          winningJumps: winning.map(fmtMove),
          note: state.won
            ? "Won: a scout reached row 0, the top desert row."
            : moves.length === 0
              ? "No jumps are left: press Take Back or Reset on the page. A jump needs a scout, another scout two steps away in a straight line, and an empty landing cell."
              : `${moves.length} legal jump${moves.length === 1 ? "" : "s"}; each one removes the jumped-over scout, so the scout count falls by one per jump.`,
        };
      },
    },
    shortest_win: {
      describe:
        "Breadth-first search for the fewest jumps that put a scout in the top row (row 0), from a fresh army or after the given jumps. When no win is found it says whether every reachable board was searched, so unreachable starts are proved, not guessed.",
      args: '{ "cols": 5, "army": 3, "level": 3 }',
      run: (args) => {
        const D = core();
        const { state: start, jumpsApplied } = build(args);
        const maxStates = intValue(args.maxStates, "maxStates", 200000, 1, 200000);
        const dims = { cols: start.cols, army: start.army, level: start.level, rows: start.rows };
        const applied = { jumpsApplied: jumpsApplied.map(fmtMove) };

        if (start.won) {
          return {
            ...dims,
            ...applied,
            found: true,
            fewestJumps: 0,
            path: [],
            scoutsAtWin: D.scoutCount(start),
            statesVisited: 1,
            provedUnreachable: false,
            note: "This position has already been won.",
          };
        }

        const keyOf = (s: { board: number[][] }) =>
          s.board.map((col) => col.map((v) => (v === D.SELECTED ? D.SCOUT : v)).join("")).join("|");
        const startKey = keyOf(start);
        const parent = new Map<string, { prev: string | null; move: Move | null }>([[startKey, { prev: null, move: null }]]);
        const queue = [start];
        for (let head = 0; head < queue.length; head++) {
          const here = queue[head];
          const hereKey = keyOf(here);
          for (const m of D.legalMoves(here) as Move[]) {
            const next = play(here, m);
            const k = keyOf(next);
            if (parent.has(k)) continue;
            parent.set(k, { prev: hereKey, move: m });
            if (next.won) {
              const path: Move[] = [];
              for (let cur: string | null = k; cur !== null && cur !== startKey;) {
                const node = parent.get(cur);
                if (!node || !node.move) break;
                path.push(node.move);
                cur = node.prev;
              }
              path.reverse();
              return {
                ...dims,
                ...applied,
                found: true,
                fewestJumps: path.length,
                path: path.map(fmtMove),
                scoutsAtWin: D.scoutCount(next),
                statesVisited: parent.size,
                provedUnreachable: false,
                note: `A scout reaches the top row in ${path.length} jump${path.length === 1 ? "" : "s"}, leaving ${D.scoutCount(next)} scouts: every jump removes the scout it jumps over.`,
              };
            }
            if (parent.size >= maxStates) {
              return {
                ...dims,
                ...applied,
                found: false,
                fewestJumps: null,
                path: null,
                scoutsAtWin: null,
                statesVisited: parent.size,
                provedUnreachable: false,
                note: `The search stopped at ${maxStates} boards without reaching the top row, so this proves nothing either way about this start.`,
              };
            }
            queue.push(next);
          }
        }
        return {
          ...dims,
          ...applied,
          found: false,
          fewestJumps: null,
          path: null,
          scoutsAtWin: null,
          statesVisited: parent.size,
          provedUnreachable: true,
          note: "Every board reachable from this start was searched and none puts a scout in row 0, so this start cannot be won.",
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page
 * (DesertCore.snapshot(state)): the board's dimensions and scout count,
 * how far the leading scout has climbed, and the jumps open now. The
 * snapshot carries no selection and no jump history beyond their count,
 * so restore() rebuilds the board and movesSoFar is that saved count.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Desert state version ${stateVersion}`);
  const D = core();
  if (!Array.isArray(state.board)) {
    throw new Error('desert position needs a "board" saved by the page (one array of 0/1/2 cells per column)');
  }
  const board = checkedBoard(state.board, "board", true);
  if (state.army === undefined || state.army === null || state.level === undefined || state.level === null) {
    throw new Error('desert position needs the saved "army" and "level" fields to rebuild the board');
  }
  const cols = intValue(state.cols, "cols", board.length, D.MIN_X, D.MAX_X);
  const army = intValue(state.army, "army", D.DEFAULT_Y, D.MIN_Y, D.MAX_Y);
  const level = intValue(state.level, "level", D.DEFAULT_LEVEL, D.MIN_LEVEL, D.MAX_LEVEL);
  const rows = army + level;
  checkBoardShape(board, cols, rows, "board");

  let starting: number[][] | undefined;
  if (state.starting !== undefined && state.starting !== null) {
    starting = checkedBoard(state.starting, "starting", true);
    checkBoardShape(starting, cols, rows, "starting");
  }
  const movesSoFar = intValue(state.historyLength, "historyLength", 0, 0, 1000000000);

  let selected: Pt | null = null;
  board.forEach((col, x) => {
    col.forEach((v, y) => {
      if (v === D.SELECTED && selected === null) selected = { x, y };
    });
  });

  const game = D.restore({ cols, army, level, rows, board, starting, won: state.won === true });
  const moves: Move[] = game.won ? [] : D.legalMoves(game);
  const winning = moves.filter((m) => m.to.y === 0);
  return {
    cols: game.cols,
    army: game.army,
    level: game.level,
    rows: game.rows,
    scouts: D.scoutCount(game),
    movesSoFar,
    won: game.won,
    result: D.result(game),
    topReached: D.topReached(game),
    highestScoutRow: highestScoutRow(game.board),
    scoutsInDesert: scoutsInDesert(game.board, game.level),
    selected,
    legalJumps: moves.map(fmtMove),
    winningJumps: winning.map(fmtMove),
    deadEnd: !game.won && moves.length === 0,
    note: game.won
      ? "Won: a scout reached row 0, the top desert row."
      : moves.length === 0
        ? "No jumps are left: take back a jump or reset. A jump needs a scout, another scout in a straight line two steps away, and an empty landing cell."
        : winning.length > 0
          ? `A jump to row 0 wins at once (${winning.map(moveText).join(", ")}).`
          : `${moves.length} jumps are open. Each jump removes the jumped-over scout, so climbing needs sideways jumps to refill a column before the next climb.`,
  };
}
