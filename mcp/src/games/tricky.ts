/*
 * run_game_logic actions and saved-position reader for Tricky (99 = 100).
 *
 * Each action calls the game's real core (tricky/tricky-core.js, copied into
 * src/generated/cores/ at build time). See _shared.ts for the shape.
 *
 * The page cuts an (n-1) by (n+1) rectangle with an n-step staircase and lets
 * the upper piece be dragged one cell right and one cell up, where it seems
 * to fill an n by n square. The steps are only (n-1)/n of a cell tall, so an
 * honest piece would leave a gap 1/n of a cell tall all along its top. The
 * core's CheatHere quietly raises that top edge by whole pixels (at most
 * floor(s/n), where s is the cell size in pixels) while the piece is lifted
 * less than about two thirds of a cell, then switches the stretch off. At
 * n=25 the cell is 9 pixels, floor(9/25) is 0, and no strip is drawn at all,
 * although the algebra still gives n * (1/n) = 1 whole square. This is a
 * demo illustration: fitting the piece is "done", and there is no loss.
 *
 * The page saves its position with Track.state as { n, dx, dy, fitted },
 * where dx/dy are applet pixels from the rectangle's top-left corner; there
 * is no width, height or revealed flag in the saved state.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };
type State = { n: number; width: number; height: number; dx: number; dy: number };
type Geometry = {
  n: number;
  s: number;
  rectS: Rect;
  rectE: Rect;
  dx: number;
  dy: number;
  upperLeft: Pt;
  cheater: number;
  finished: boolean;
  lower: Pt[];
  upper: Pt[];
};
type Core = {
  MIN_N: number;
  MAX_N: number;
  WIDTH: number;
  HEIGHT: number;
  clampN(n: number): number;
  cellSize(n: number, width?: number, height?: number): number;
  cheat(n: number, s: number, dy: number): number;
  start(options?: { n?: number }): State;
  dragTo(state: State, dx: number, dy: number): State;
  geometry(state: State): Geometry;
  result(state: State): "done" | null;
  polygonArea(pts: Pt[]): number;
};

/*
 * The generated cores map is keyed by slug and is built from CORE_GLOBALS.
 * Read TrickyCore through the map so this reader type-checks against the
 * map's own shape; the parent adds "tricky/..." to CORE_GLOBALS and rebuilds.
 */
const core = (): Core =>
  (cores as unknown as Record<string, { TrickyCore: Core }>)["tricky"].TrickyCore;

/** A finite integer argument, or a clear error naming the argument. */
function intArg(args: Json, key: string, fallback: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${n}`);
  return n;
}

/** The page's size argument: an integer, clamped by the core to 5..25. */
function readN(C: Core, args: Json): { requestedN: number; n: number } {
  const requestedN = intArg(args, "n", 10);
  return { requestedN, n: C.clampN(requestedN) };
}

/**
 * One geometry() reading, plus the areas the core's own polygons measure:
 * the lower piece as drawn, the upper piece honestly (its area at the fit,
 * where the stretch is off; translating a piece does not change its area),
 * and the upper piece as drawn now.
 */
function measure(C: Core, state: State) {
  const g = C.geometry(state);
  const s = g.s;
  const n = g.n;
  const fitState = C.dragTo(C.start({ n }), s, -s);
  const fit = C.geometry(fitState);
  const cellPx = s * s;
  const lowerPx = C.polygonArea(g.lower);
  const upperHonestPx = C.polygonArea(fit.upper);
  const upperNowPx = C.polygonArea(g.upper);
  const honestPx = lowerPx + upperHonestPx;
  const drawnPx = lowerPx + upperNowPx;
  return {
    g,
    fit,
    fitState,
    s,
    n,
    cellPx,
    lowerPx,
    upperHonestPx,
    upperNowPx,
    honestPx,
    drawnPx,
    honestCells: honestPx / cellPx,
    drawnCells: drawnPx / cellPx,
    rectangle: {
      widthCells: n + 1,
      heightCells: n - 1,
      areaCells: (n - 1) * (n + 1),
      widthPixels: g.rectS.width,
      heightPixels: g.rectS.height,
    },
    square: {
      sideCells: n,
      areaCells: n * n,
      widthPixels: g.rectE.width,
      heightPixels: g.rectE.height,
    },
  };
}

export function actions(): GameActions {
  return {
    areas: {
      describe:
        "Reports, from the real TrickyCore polygons, the honest (n-1) by (n+1) rectangle area, the n by n square it pretends to fill, and the drawn strip that makes up the difference at rest and at the fit. Use it to show the staircase steps are only (n-1)/n of a cell tall, so the top edge is 1/n of a cell short and the ideal strip n by 1/n is exactly one square.",
      args: '{ "n": 10 }',
      run: (args) => {
        const C = core();
        const { requestedN, n } = readN(C, args);
        const rest = measure(C, C.start({ n }));
        const { g, fit, s } = rest;
        const stripPx = n * s * g.cheater;
        return {
          n,
          requestedN,
          clampedN: requestedN !== n,
          cellSizePixels: s,
          rectangle: rest.rectangle,
          square: rest.square,
          staircase: {
            steps: n,
            stepHeightCells: (n - 1) / n,
            stepHeightPixels: (s * (n - 1)) / n,
            gapAtSquareTopCells: 1 / n,
            gapAtSquareTopPixels: s / n,
          },
          honest: {
            lowerPixels: rest.lowerPx,
            upperPixels: rest.upperHonestPx,
            totalPixels: rest.honestPx,
            totalCells: rest.honestCells,
          },
          atRest: {
            dx: g.dx,
            dy: g.dy,
            finished: g.finished,
            cheaterPixels: g.cheater,
            drawnTotalPixels: rest.drawnPx,
            drawnTotalCells: rest.drawnCells,
            stripAreaPixels: stripPx,
            stripAreaCells: stripPx / rest.cellPx,
          },
          atFit: {
            dx: s,
            dy: -s,
            finished: fit.finished,
            result: C.result(rest.fitState),
            cheaterPixels: fit.cheater,
            drawnTotalPixels: rest.honestPx,
            drawnTotalCells: rest.honestCells,
          },
          idealStrip: { heightPixels: s / n, widthCells: n, areaCells: 1 },
          distributive: {
            rectangleSplitCells: [n - 1, (n - 1) * n],
            squareSplitCells: [n, n * (n - 1)],
            differenceCells: 1,
          },
          why:
            `The pieces honestly cover (${n}-1) x (${n}+1) = ${rest.honestCells} cells, one short of the ${n * n} the square claims. ` +
            `At rest the top edge is quietly raised by ${g.cheater} pixels across ${n} cells (a strip of ${stripPx} pixels, ` +
            `${stripPx / rest.cellPx} of a cell), and the ideal strip ${n} cells long by 1/${n} tall is exactly one whole square.`,
        };
      },
    },

    try_drag: {
      describe:
        "Drags the upper piece to dx, dy applet pixels from the rectangle's top-left corner (positive right/down, clamped by the core to the board) and reports whether it fits, the hidden stretch there, and how far it still is from one cell right and one cell up. For n=10 the cell is 21 pixels, so dx=21, dy=-21 is the fitting drag; dx and dy default to 0.",
      args: '{ "n": 10, "dx": 21, "dy": -21 }',
      run: (args) => {
        const C = core();
        const { requestedN, n } = readN(C, args);
        const requestedDx = intArg(args, "dx", 0);
        const requestedDy = intArg(args, "dy", 0);
        const state = C.dragTo(C.start({ n }), requestedDx, requestedDy);
        const m = measure(C, state);
        const g = m.g;
        return {
          n,
          requestedN,
          clampedN: requestedN !== n,
          dx: g.dx,
          dy: g.dy,
          requestedDx,
          requestedDy,
          clampedDrag: requestedDx !== g.dx || requestedDy !== g.dy,
          cellSizePixels: m.s,
          finished: g.finished,
          fitted: g.finished,
          result: C.result(state),
          upperLeft: g.upperLeft,
          stretchedTopEdgeY: g.upperLeft.y - g.cheater,
          squareTopEdgeY: g.rectE.y,
          cheaterPixels: g.cheater,
          fitsAt: { dx: m.s, dy: -m.s },
          stillToFit: { rightPixels: m.s - g.dx, upPixels: g.dy + m.s },
          honestAreaCells: m.honestCells,
          drawnAreaCellsNow: m.drawnCells,
          note: g.finished
            ? `dx=${g.dx}, dy=${g.dy} is exactly one cell right and one cell up, so the piece fits the square outline; the pieces still cover only ${m.honestCells} cells.`
            : g.cheater > 0
              ? `Not fitted: the piece still has to move ${m.s - g.dx} pixels right and ${g.dy + m.s} pixels up, and its top edge is currently stretched by ${g.cheater} pixels.`
              : `Not fitted: the stretch is off at this height, and the piece still has to move ${m.s - g.dx} pixels right and ${g.dy + m.s} pixels up.`,
        };
      },
    },

    hidden_sliver: {
      describe:
        "Scans the core's CheatHere stretch as the piece is lifted upward from dy=0 and reports the full pixel stretch, the ideal s/n pixels, where it switches off, and the strip area against one whole cell. At n=25 the cell is only 9 pixels, so the drawn stretch is 0 even though the algebra still gives one missing square; an optional dy reports the stretch at that height.",
      args: '{ "n": 10 }',
      run: (args) => {
        const C = core();
        const { requestedN, n } = readN(C, args);
        const dy = intArg(args, "dy", 0);
        const s = C.cellSize(n);
        const full = C.cheat(n, s, 0);
        let switchesOffAtDy: number | null = null;
        for (let y = 0; y >= -s; y--) {
          if (C.cheat(n, s, y) === 0) {
            switchesOffAtDy = y;
            break;
          }
        }
        const stripPx = n * s * full;
        const stripCells = stripPx / (s * s);
        return {
          n,
          requestedN,
          clampedN: requestedN !== n,
          cellSizePixels: s,
          dy,
          cheaterAtDy: C.cheat(n, s, dy),
          fullStretchPixels: full,
          idealStretchPixels: s / n,
          idealStretchCells: 1 / n,
          strip: {
            widthPixels: n * s,
            heightPixels: full,
            areaPixels: stripPx,
            areaCells: stripCells,
          },
          oneCell: { areaPixels: s * s, areaCells: 1 },
          stripIsWholeCell: Math.abs(stripCells - 1) < 1e-12,
          switchesOffAtDy,
          lastFullStretchDy: full === 0 || switchesOffAtDy === null ? null : switchesOffAtDy + 1,
          liftedCellsAtSwitchOff: switchesOffAtDy === null ? null : -switchesOffAtDy / s,
          atFit: { dy: -s, cheaterPixels: C.cheat(n, s, -s) },
          note:
            full === 0
              ? `At n=${n} the cell is ${s} pixels, so the whole-pixel stretch floor(s/n) is 0 and no sliver is drawn, although the ideal strip ${n} by 1/${n} is still one whole square.`
              : `At n=${n} the top edge is raised by ${full} pixels (ideal ${s / n}) across ${n} cells, a strip of ${stripPx} pixels = ${stripCells} of a cell, and the stretch switches off once the piece is lifted to dy=${switchesOffAtDy}.`,
        };
      },
    },
  };
}

/** One integer field of a saved position, or a clear malformed-state error. */
function savedInt(state: Json, key: string): number {
  const raw = state[key];
  if (raw === undefined || raw === null || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(
      `malformed Tricky position: "${key}" must be an integer, got ${JSON.stringify(raw)}`,
    );
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(
      `malformed Tricky position: "${key}" must be an integer, got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

/**
 * What the core says about a position saved by the page as
 * { n, dx, dy, fitted }: the rebuilt geometry, the honest area the pieces
 * really cover against the square they claim to fill, the hidden stretch at
 * the saved height, and how far the piece still is from the one fitting drag.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Tricky state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("malformed Tricky position: state must be an object { n, dx, dy, fitted }");
  }
  let savedFitted: boolean | null = null;
  if (state.fitted !== undefined && state.fitted !== null) {
    if (typeof state.fitted !== "boolean") {
      throw new Error(
        `malformed Tricky position: "fitted" must be a boolean, got ${JSON.stringify(state.fitted)}`,
      );
    }
    savedFitted = state.fitted;
  }

  const C = core();
  const requestedN = savedInt(state, "n");
  const requestedDx = savedInt(state, "dx");
  const requestedDy = savedInt(state, "dy");
  const n = C.clampN(requestedN);
  const rebuilt = C.dragTo(C.start({ n }), requestedDx, requestedDy);
  const m = measure(C, rebuilt);
  const g = m.g;
  const stripPx = n * m.s * g.cheater;

  return {
    n: g.n,
    dx: g.dx,
    dy: g.dy,
    fitted: g.finished,
    finished: g.finished,
    result: C.result(rebuilt),
    saved: { n: requestedN, dx: requestedDx, dy: requestedDy, fitted: savedFitted },
    savedFittedMatchesCore: savedFitted === null ? null : savedFitted === g.finished,
    clampedByCore: requestedN !== n || requestedDx !== g.dx || requestedDy !== g.dy,
    cellSizePixels: m.s,
    piece: {
      movedRightPixels: g.dx,
      movedUpPixels: -g.dy,
      movedRightCells: g.dx / m.s,
      movedUpCells: -g.dy / m.s,
      upperLeft: g.upperLeft,
    },
    fitsAt: { dx: m.s, dy: -m.s },
    stillToFit: { rightPixels: m.s - g.dx, upPixels: g.dy + m.s },
    rectangle: m.rectangle,
    square: m.square,
    honestArea: m.honestCells,
    areaOnScreenNow: m.drawnCells,
    squareItClaimsToFill: n * n,
    hiddenStretchPerColumn: g.cheater,
    hiddenStripAreaCells: stripPx / m.cellPx,
    idealGapAtTopPixels: m.s / n,
    note: g.finished
      ? `The piece is one cell right and one cell up, so it fits the ${n * n} outline, but the pieces honestly cover only ${m.honestCells} cells; the extra square is the hidden strip, switched off at this height.`
      : `The pieces honestly cover ${m.honestCells} cells, one short of the ${n * n} square. ` +
        `At this height the top edge is stretched by ${g.cheater} pixels across ${n} columns, and the piece still has to move ` +
        `${m.s - g.dx} pixels right and ${g.dy + m.s} pixels up to fit.`,
  };
}
