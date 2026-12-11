/*
 * run_game_logic actions and saved-position reader for IMO 1984 Problem 4
 * ("Circles with Tangent Diameters").
 *
 * Everything is computed with the game's real core
 * (imo1984-4/imo1984-4-core.js): ABCD is a convex quadrilateral, O and Q are
 * the midpoints of AB and CD, R is the foot from O to CD and P the foot from Q
 * to AB. Thales' theorem makes ABR and CDP right triangles, so PXRY is a
 * rectangle and X, Y lie on the radical axis of the two diameter circles.
 * IMO 1984 Problem 4: if CD is tangent to the circle on AB as diameter, then
 * AB is tangent to the circle on CD exactly when BC and AD are parallel. The
 * applet hides a foot when its line comes within one pixel of the circle, so
 * the tangency case also hides X and Y.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface Geometry {
  A: Pt; B: Pt; C: Pt; D: Pt; O: Pt; Q: Pt;
  abRadius: number; cdRadius: number;
  rawP: Pt; rawR: Pt; P: Pt | null; R: Pt | null;
  X: Pt | null; Y: Pt | null;
  dOR: number; dQP: number;
  cdTangentToO: boolean; abTangentToQ: boolean;
  finished: boolean;
}

interface Options { names: boolean; hint: boolean; }

interface ImoState {
  A: Pt; B: Pt; C: Pt; D: Pt;
  options: Options;
  explored: boolean;
}

interface ImoCoreType {
  VIEW: { x: number; y: number; width: number; height: number };
  MARGIN: number;
  NAMES: string[];
  OPTIONS: string[];
  DEFAULT_OPTIONS: Options;
  START: Record<string, Pt>;
  finite(p: Pt): boolean;
  dist(p: Pt, q: Pt): number;
  clampPoint(p: Pt): Pt | null;
  start(options?: Json): ImoState;
  reset(state: ImoState): ImoState;
  move(state: ImoState, m: Json): ImoState | null;
  geometry(state: ImoState): Geometry;
  result(state: ImoState): string | null;
  legalMoves(state: ImoState): Json[];
  describe(state: ImoState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ImoCoreType => {
  const entry = (cores as unknown as Record<string, { Imo19844Core: ImoCoreType } | undefined>)["imo1984-4"];
  if (!entry?.Imo19844Core) {
    throw new Error(
      'the generated cores have no "imo1984-4" entry yet: add ' +
      '"imo1984-4/imo1984-4-core.js": ["Imo19844Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.Imo19844Core;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const finitePt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? pt(p) : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The board's reachable box, from the core's view and margin. */
function board(C: ImoCoreType) {
  return {
    minX: C.VIEW.x + C.MARGIN,
    maxX: C.VIEW.x + C.VIEW.width - C.MARGIN,
    minY: C.VIEW.y + C.MARGIN,
    maxY: C.VIEW.y + C.VIEW.height - C.MARGIN,
  };
}

function onBoard(C: ImoCoreType, p: Pt, what: string): Pt {
  const b = board(C);
  if (p.x < b.minX || p.x > b.maxX || p.y < b.minY || p.y > b.maxY) {
    throw new Error(`${what} must be on the board (x ${b.minX}..${b.maxX}, y ${b.minY}..${b.maxY}), got (${p.x}, ${p.y})`);
  }
  return p;
}

function boardPoint(C: ImoCoreType, v: unknown, what: string): Pt {
  if (!isPlain(v)) throw new Error(`${what} must be an object with x and y, got ${JSON.stringify(v)}`);
  return onBoard(C, { x: num(v, "x"), y: num(v, "y") }, what);
}

/**
 * Everything the core can say about one figure: the diameter circles, the
 * feet, the crossings, the tangency gaps and the two sides of the IMO
 * statement (BC parallel AD, AB tangent to the circle on CD).
 */
function figure(C: ImoCoreType, state: ImoState) {
  const g = C.geometry(state);
  const bc = { x: g.C.x - g.B.x, y: g.C.y - g.B.y };
  const ad = { x: g.D.x - g.A.x, y: g.D.y - g.A.y };
  const lenBC = Math.hypot(bc.x, bc.y);
  const lenAD = Math.hypot(ad.x, ad.y);
  const cross = bc.x * ad.y - bc.y * ad.x;
  const dot = bc.x * ad.x + bc.y * ad.y;
  const parallel = lenBC > 0 && lenAD > 0 && Math.abs(cross) <= 1e-9 * lenBC * lenAD;
  const angle = lenBC > 0 && lenAD > 0 ? (Math.atan2(Math.abs(cross), dot) * 180) / Math.PI : null;
  const turn = (p: Pt, q: Pt, r: Pt): number => (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x);
  const turns = [turn(g.A, g.B, g.C), turn(g.B, g.C, g.D), turn(g.C, g.D, g.A), turn(g.D, g.A, g.B)];
  const convex = turns.every((t) => t > 0) || turns.every((t) => t < 0);
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    convex,
    circles: {
      onAB: { centre: pt(g.O), radius: r6(g.abRadius) },
      onCD: { centre: pt(g.Q), radius: r6(g.cdRadius) },
    },
    feet: {
      P: { footFromQToAB: finitePt(g.rawP), shown: finitePt(g.P), hiddenAtTangency: g.abTangentToQ },
      R: { footFromOToCD: finitePt(g.rawR), shown: finitePt(g.R), hiddenAtTangency: g.cdTangentToO },
    },
    crossings: { X: finitePt(g.X), Y: finitePt(g.Y) },
    tangency: {
      cdToCircleOnAB: {
        distanceFromO: r6(g.dOR),
        radius: r6(g.abRadius),
        gap: r6(g.dOR - g.abRadius),
        withinOnePixel: g.cdTangentToO,
      },
      abToCircleOnCD: {
        distanceFromQ: r6(g.dQP),
        radius: r6(g.cdRadius),
        gap: r6(g.dQP - g.cdRadius),
        withinOnePixel: g.abTangentToQ,
      },
    },
    bcAndAd: {
      lengths: { BC: r6(lenBC), AD: r6(lenAD) },
      angleDegrees: angle === null ? null : r6(angle),
      parallel,
    },
    imo1984: {
      premiseCDTangentToCircleOnAB: g.cdTangentToO,
      abTangentToCircleOnCD: g.abTangentToQ,
      bcParallelAD: parallel,
      sidesAgree: g.abTangentToQ === parallel,
    },
    constructionComplete: g.finished,
  };
}

const FIGURE_NOTE =
  "Board coordinates are the applet's: x to the right, y downwards, on a 500 by 450 drawing. " +
  "Tangency is the core's one-pixel test (|distance - radius| < 1), and gap is distance minus radius, so 0 is exactly tangent. " +
  "The feet P and R are hidden at tangency (the applet's guard), and X and Y exist only while both are drawn. " +
  "sidesAgree compares AB-tangent with BC parallel AD; IMO 1984 Problem 4 makes them equivalent once CD is tangent to the circle on AB.";

export function actions(): GameActions {
  return {
    drag_corner: {
      describe:
        "Drag one corner (\"A\", \"B\", \"C\" or \"D\") of the applet's opening quadrilateral to a board point, using the core, and return the figure: the two diameter circles, the feet P and R (hidden when a side is within one pixel of the other circle), the crossings X and Y, the tangency gaps, and whether BC and AD are parallel.",
      args: '{ "corner": "A", "x": 129, "y": 112.5 }',
      run: (args) => {
        const C = core();
        const corner = String(args.corner);
        if (!C.NAMES.includes(corner)) {
          throw new Error(`argument "corner" must be one of ${C.NAMES.join(", ")}, got ${JSON.stringify(args.corner)}`);
        }
        const to = onBoard(C, { x: num(args, "x"), y: num(args, "y") }, "the target point");
        const s = C.move(C.start({}), { type: "point", name: corner, point: to });
        if (!s) throw new Error(`the core refused dragging ${corner} to (${to.x}, ${to.y})`);
        return { moved: corner, to: pt(to), ...figure(C, s), status: C.describe(s), note: FIGURE_NOTE };
      },
    },

    check_imo1984: {
      describe:
        "Build ABCD from four corner points with the core and test IMO 1984 Problem 4: with CD tangent to the circle on AB as diameter, is AB tangent to the circle on CD exactly when BC and AD are parallel? Returns each tangency gap (distance minus radius), the angle between BC and AD, whether ABCD is convex, and whether the two sides of the if-and-only-if agree.",
      args: '{ "A": { "x": 125, "y": 112.5 }, "B": { "x": 250, "y": 112.5 }, "C": { "x": 250, "y": 175 }, "D": { "x": 125, "y": 175 } }',
      run: (args) => {
        const C = core();
        const options: Json = {};
        for (const name of C.NAMES) options[name] = boardPoint(C, args[name], `"${name}"`);
        const s = C.start(options);
        return { ...figure(C, s), status: C.describe(s), note: FIGURE_NOTE };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: ImoCoreType, state: Json): ImoState {
  const b = board(C);
  const savedPt = (v: unknown, what: string): Pt => {
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
        !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      throw new Error(`saved IMO 1984-4 position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = { x: v.x, y: v.y };
    if (p.x < b.minX || p.x > b.maxX || p.y < b.minY || p.y > b.maxY) {
      throw new Error(
        `saved IMO 1984-4 position: ${what} must be on the board (x ${b.minX}..${b.maxX}, ` +
        `y ${b.minY}..${b.maxY}), got (${p.x}, ${p.y})`,
      );
    }
    return p;
  };

  const corners: Record<string, Pt> = {};
  for (const name of C.NAMES) corners[name] = savedPt(state[name], `"${name}"`);

  const options = state.options;
  if (!isPlain(options) || typeof options.names !== "boolean" || typeof options.hint !== "boolean") {
    throw new Error(
      `saved IMO 1984-4 position: "options" must hold boolean "names" and "hint", got ${JSON.stringify(options)}`,
    );
  }
  const explored = state.explored;
  if (typeof explored !== "boolean") {
    throw new Error(`saved IMO 1984-4 position: "explored" must be true or false, got ${JSON.stringify(explored)}`);
  }

  // Rebuild through the core's own start(), then restore what start() clears.
  const rebuilt = C.start({
    A: corners.A, B: corners.B, C: corners.C, D: corners.D,
    names: options.names, hint: options.hint,
  });
  rebuilt.explored = explored;
  return rebuilt;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported IMO 1984-4 state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved IMO 1984-4 position must be an object with A, B, C, D, options and explored");
  }
  const C = core();
  const s = savedState(C, state);
  const result = C.result(s);
  return {
    valid: true,
    ...figure(C, s),
    options: s.options,
    explored: s.explored,
    result,
    finished: result === "done",
    status: C.describe(s),
    note:
      "This is a picture with nothing to win or lose: it is done once it has been explored. " +
      "constructionComplete means P and R are both drawn, which the applet's one-pixel tangency guard can hide; " +
      "X and Y are drawn only then, and only with the hint option on. " + FIGURE_NOTE,
  };
}
