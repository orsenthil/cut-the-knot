/*
 * run_game_logic actions and saved-position reader for Peano.
 *
 * The real core is peano/peano-core.js, copied into src/generated/cores/ at
 * build time. It stores each finite curve as a word of direction digits
 * (0 down, 1 right, 2 up, 3 left): level 1 visits the nine cells of a 3x3
 * grid in an S, and each higher level puts nine reflected/rotated copies in
 * the cells and joins them with eight single steps, so level n visits 9^n
 * cells with 9^n - 1 digits and a grid side of 3^n. Peano and Wunderlich 1
 * and 2 are switch-back curves; Wunderlich 3 meanders. Every number below is
 * measured by the core (or, for the page's 272-curve count, enumerated); no
 * figure is copied from the page into a result. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Cell = { x: number; y: number };
type State = {
  author: string;
  order: number;
  step: number;
  curve: boolean;
  maze: boolean;
  clicks: number;
  explored: boolean;
};
type Geometry = {
  step: number;
  side: number;
  origin: number;
  square: number;
  points: Cell[];
  grid: unknown[];
  walls: unknown[];
};
type Core = {
  BOARD: number;
  MAX_ORDER: number;
  SQUARE: number;
  ORIGIN: number;
  START_STEP: number;
  AUTHORS: string[];
  TYPES: Record<string, string>;
  BASE: Record<string, string>;
  DELTA: Record<string, Cell>;
  start(options?: Json): State;
  word(author: string, order: number): string | null;
  cells(author: string, order: number): Cell[] | null;
  stepFor(order: number): number;
  geometry(state: State): Geometry;
  reflectY(s: string): string;
  rotate(k: number, s: string): string;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
};

const core = (): Core => cores["peano"].PeanoCore as unknown as Core;

/* The core works in integers; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const preview = (s: string): string =>
  s.length <= 100 ? s : `${s.slice(0, 40)}…${s.slice(-40)}`;

const LEGEND_NOTE =
  "The applet's digits are 0 = down, 1 = right, 2 = up and 3 = left in screen coordinates, and drawing starts in the lower-left cell. digitCount is the number of steps, expectedSteps is 9^n - 1, and visitsEveryCellOnce checks both the count and that every visited cell lies inside the 3^n by 3^n grid.";
const GRID_NOTE =
  "Nine copies, eight joins: the assembly seeds the new word with the previous one and appends eight connector steps, so level n has 9^n - 1 digits. Each cell has side 3^-n of the square and takes 9^-n = (3^-n)^2 of the time interval, which is the scaling of a space-filling curve; finite stages never cross themselves.";
const ENDS_NOTE =
  "Switch-back curves end in the cell diagonally opposite the start, while the meandering curve ends in the far cell of the starting row; measuredType reads that from the core's cells rather than from the applet's label. Maze mode draws the grid in ink and cuts a gap wherever the curve crosses it, adding a wall at each open end, so its wall count is the cell count plus one.";
const MIRROR_NOTE =
  "The diagonal digit map 0<->1 and 2<->3 (right<->down, up<->left) is the core's rotate(1) followed by reflectY, and applying it twice restores the word. W3's mirror is not one of the four words the applet shows, and from the mirrored starting corner it fills the grid exactly once; from the applet's lower-left corner the same mirrored digits leave the grid, so both traces are reported. The page's claim that there are only two meandering curves comes from Sagan's book, not from this applet.";
const COUNT_NOTE =
  "The page counts curves by nine binary choices: 2^9 = 512 words, of which 2 * 2^4 = 32 read the same backwards, leaving 480 in mirror pairs and 480/2 + 32 = 272 distinct curves apart from central symmetry. This action enumerates the 9-bit words and applies Burnside's count (512 + 32)/2 to check that arithmetic; it does not assume the page's answer. The applet shows four level-1 examples.";
const POSITION_NOTE =
  "Track.state saves the chosen curve, the level, the board step, the two display checkboxes, the click count and the explored flag; the core rebuilds the 9^n-cell word and grid from the curve and level and measures the step, endpoints and maze walls. This is a demo, so the only result is 'done' once a control has been used.";

function authorArg(args: Json, key: string, fallback: string, C: Core): string {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string" || !C.AUTHORS.includes(v)) {
    throw new Error(`argument "${key}" must be one of ${C.AUTHORS.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v;
}

function orderArg(args: Json, key: string, fallback: number, C: Core): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > C.MAX_ORDER) {
    throw new Error(`argument "${key}" must be an integer from 1 to ${C.MAX_ORDER}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function clicksArg(args: Json): number {
  const v = args.clicks;
  if (v === undefined || v === null) return 0;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "clicks" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state; omitted fields keep the page's opening values. */
function readState(C: Core, args: Json): { s: State; savedStep: number | null } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start({
    author: authorArg(args, "author", C.AUTHORS[0], C),
    order: orderArg(args, "order", 1, C),
    curve: boolArg(args, "curve", true),
    maze: boolArg(args, "maze", false),
  });
  s.clicks = clicksArg(args);
  s.explored = boolArg(args, "explored", false);
  let savedStep: number | null = null;
  if (args.step !== undefined && args.step !== null) {
    const n = Number(args.step);
    if (!Number.isFinite(n)) throw new Error(`argument "step" must be a number, got ${JSON.stringify(args.step)}`);
    savedStep = n;
  }
  return { s, savedStep };
}

/** The word, the visited cells and the 9^n counts for one curve and level. */
function wordReading(C: Core, author: string, order: number) {
  const w = C.word(author, order);
  const cs = C.cells(author, order);
  if (!w || !cs) throw new Error(`the core cannot build ${author} at level ${order}`);
  const side = 3 ** order;
  const seen = new Set(cs.map((c) => `${c.x},${c.y}`));
  const inGrid = cs.every(
    (c) => Number.isInteger(c.x) && Number.isInteger(c.y)
      && c.x >= 0 && c.x < side && c.y >= 0 && c.y < side,
  );
  return {
    w,
    cs,
    side,
    digitCount: w.length,
    expectedSteps: 9 ** order - 1,
    cells: cs.length,
    expectedCells: 9 ** order,
    distinctCells: seen.size,
    visitsEveryCellOnce: seen.size === side * side && cs.length === side * side && inGrid,
    start: cs[0],
    end: cs[cs.length - 1],
  };
}

export function actions(): GameActions {
  return {
    digit_word: {
      describe:
        "Build the applet's direction-digit word for one of its four curves (peano, w1, w2, w3) at a level from 1 to 5, using the real core: 0 = down, 1 = right, 2 = up, 3 = left. It reports the level-1 seed, the word (a preview at high levels), the 9^n - 1 steps, the cell and grid counts, the board step and the start and end cells. Unknown authors, non-integer levels and levels above the board's maximum are rejected.",
      args: '{"author":"peano","order":2}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const author = authorArg(args, "author", C.AUTHORS[0], C);
        const order = orderArg(args, "order", 2, C);
        const r = wordReading(C, author, order);
        return {
          author,
          curveType: C.TYPES[author],
          order,
          levelOneWord: C.BASE[author],
          wordLength: r.digitCount,
          expectedSteps: r.expectedSteps,
          word: preview(r.w),
          wordTruncated: r.w.length > 100,
          gridSide: r.side,
          cellCount: r.cells,
          expectedCells: r.expectedCells,
          distinctCells: r.distinctCells,
          visitsEveryCellOnce: r.visitsEveryCellOnce,
          step: r6(C.stepFor(order)),
          square: C.SQUARE,
          start: r.start,
          end: r.end,
          note: `${LEGEND_NOTE} ${GRID_NOTE}`,
        };
      },
    },

    grid_and_ends: {
      describe:
        "Compare all four curves at one level: the core measures the 9^n cells on a 3^n by 3^n grid, the step in board units, the number of grid lines and maze walls, and the cell where each curve ends. Peano and the first two Wunderlich curves are switch-back and finish in the opposite corner, while Wunderlich 3 is meandering and finishes in the far cell of the starting row; the action checks the measured ends against the core's own labels.",
      args: '{"order":2}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const order = orderArg(args, "order", 2, C);
        const side = 3 ** order;
        const curves = C.AUTHORS.map((author) => {
          const r = wordReading(C, author, order);
          const g = C.geometry(C.start({ author, order }));
          const measured = r.end.x === side - 1 && r.end.y === 0
            ? "switch-back"
            : r.end.x === side - 1 && r.end.y === side - 1
              ? "meandering"
              : "other";
          return {
            author,
            coreType: C.TYPES[author],
            measuredType: measured,
            matchesCoreType: measured === C.TYPES[author],
            start: r.start,
            end: r.end,
            digitCount: r.digitCount,
            cellCount: r.cells,
            visitsEveryCellOnce: r.visitsEveryCellOnce,
            step: r6(g.step),
            gridLines: g.grid.length,
            mazeWalls: g.walls.length,
          };
        });
        return {
          order,
          gridSide: side,
          expectedCells: 9 ** order,
          curves,
          note: `${ENDS_NOTE} ${GRID_NOTE}`,
        };
      },
    },

    mirror_curve: {
      describe:
        "Reflect one curve's digit word in the diagonal by the map 0<->1 and 2<->3, composed from the core's own rotate and reflectY, and trace the result with its step table. For Wunderlich 3 the reflection is an involution, is different from all four curves the applet shows, and fills the grid when started from the mirrored upper-right cell; the action also shows that the same digits from the applet's lower-left cell leave the grid.",
      args: '{"author":"w3","order":3}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const author = authorArg(args, "author", "w3", C);
        const order = orderArg(args, "order", 3, C);
        const r = wordReading(C, author, order);
        const mirrored = C.reflectY(C.rotate(1, r.w));
        const twice = C.reflectY(C.rotate(1, mirrored));
        const side = r.side;
        const trace = (start: Cell) => {
          let x = start.x;
          let y = start.y;
          const seen = new Set([`${x},${y}`]);
          let outside = 0;
          for (const ch of mirrored) {
            const d = C.DELTA[Number(ch)];
            if (!d) throw new Error(`the core has no direction for digit ${JSON.stringify(ch)}`);
            x += d.x;
            y += d.y;
            if (x < 0 || x >= side || y < 0 || y >= side) outside++;
            seen.add(`${x},${y}`);
          }
          const inside = [...seen].filter((key) => {
            const [a, b] = key.split(",").map(Number);
            return a >= 0 && a < side && b >= 0 && b < side;
          });
          return {
            start: { ...start },
            end: { x, y },
            distinctCells: seen.size,
            cellsInsideGrid: inside.length,
            expectedCells: 9 ** order,
            outOfGridSteps: outside,
            visitsEveryCellOnce: outside === 0 && seen.size === 9 ** order && inside.length === 9 ** order,
          };
        };
        const fromMirroredCorner = trace({ x: side - 1, y: 0 });
        return {
          author,
          order,
          gridSide: side,
          digitCount: mirrored.length,
          word: preview(r.w),
          mirroredWord: preview(mirrored),
          involution: twice === r.w,
          sameAsShownCurves: C.AUTHORS.map((a) => ({ author: a, same: C.word(a, order) === mirrored })),
          differentFromShown: C.AUTHORS.every((a) => C.word(a, order) !== mirrored),
          fromMirroredCorner,
          fromAppletCorner: trace({ x: 0, y: side - 1 }),
          note: MIRROR_NOTE,
        };
      },
    },

    count_curves: {
      describe:
        "Enumerate the page's nine binary choices to check its curve count: 2^9 choice words, the palindromes among them, the remaining mirror pairs and the number of curves up to central symmetry. Burnside's count should give the page's 272 without assuming it; this is about the nine binary choices on the page, not a figure produced by the drawing core.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        let palindromes = 0;
        const canonical = new Set<string>();
        for (let bits = 0; bits < 512; bits++) {
          const s = bits.toString(2).padStart(9, "0");
          const reversed = [...s].reverse().join("");
          if (s === reversed) palindromes++;
          canonical.add(s < reversed ? s : reversed);
        }
        const words = 2 ** 9;
        const asymmetric = words - palindromes;
        const distinct = asymmetric / 2 + palindromes;
        return {
          binaryChoices: 9,
          words,
          palindromes,
          palindromesByFormula: 2 * 2 ** 4,
          asymmetric,
          distinctUpToCentralSymmetry: distinct,
          burnsideCount: (words + palindromes) / 2,
          matchesPage: palindromes === 2 * 2 ** 4 && distinct === 272,
          note: COUNT_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Peano state version ${stateVersion}`);
  const C = core();
  const { s, savedStep } = readState(C, state);
  const r = wordReading(C, s.author, s.order);
  const g = C.geometry(s);
  return {
    stateVersion,
    author: s.author,
    order: s.order,
    step: savedStep === null ? r6(g.step) : r6(savedStep),
    curve: s.curve,
    maze: s.maze,
    clicks: s.clicks,
    explored: s.explored,
    reading: {
      coreStep: r6(g.step),
      savedStepMatchesOrder: savedStep === null || savedStep === g.step,
      curveType: C.TYPES[s.author],
      gridSide: g.side,
      square: g.square,
      cellCount: r.cells,
      expectedCells: r.expectedCells,
      visitsEveryCellOnce: r.visitsEveryCellOnce,
      digitCount: r.digitCount,
      expectedSteps: r.expectedSteps,
      gridLines: g.grid.length,
      mazeWalls: g.walls.length,
      start: r.start,
      end: r.end,
      result: C.result(s),
      note: POSITION_NOTE,
    },
  };
}
