/*
 * run_game_logic actions and saved-position reader for Para Carpets 1.
 *
 * The real core is para-carpets-1/para-carpets-1-core.js, copied into
 * src/generated/cores/ at build time. ABCD is a parallelogram on the core's
 * 400 x 300 board (y downward), driven by four sideways-sliding corner handles
 * Am, Bm, Cm, Dm and a freely dragged point M. E and F are the perpendicular
 * feet from M to the lines AB and CD. While M is between those sides the two
 * heights add to the distance between them (ME + MF = EF), so the red triangles
 * AMB and CMD and the blue triangles BMC and DMA each take half the area; on a
 * diagonal the pairs split into equal halves. Matt Henderson's two lines
 * through M parallel to the sides give four small parallelograms, each cut in
 * two by a diagonal from M. Every number below is measured by that core. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  Am: Pt; Bm: Pt; Cm: Pt; Dm: Pt; M: Pt;
  showNames: boolean; showHint: boolean; noDraw: boolean;
  explored: boolean; moves: number;
};
type Cell = { pts: Pt[]; area: number; halves: [number, number]; diagonal: boolean };
type Four = { u: number; v: number; cells: Cell[] };
type Picture = {
  Am: Pt; Bm: Pt; Cm: Pt; Dm: Pt; M: Pt; A: Pt; B: Pt; C: Pt; D: Pt;
  E: Pt; F: Pt; swapped: boolean; inside: boolean; inStrip: boolean;
  eOnBase: boolean; fOnBase: boolean; me: number; mf: number; ef: number;
  ab: number; cd: number; amb: number; bmc: number; cmd: number; dma: number;
  red: number; blue: number; para: number; half: number;
  onAC: boolean; onBD: boolean; hint: Pt[][];
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; MIN_BASE: number;
  HANDLES: string[]; LABELS: Record<string, string>; OPTIONS: string[];
  finite(p: Pt | null | undefined): boolean;
  dist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt, r: Pt): number;
  triangleArea(p: Pt, q: Pt, r: Pt): number;
  polygonArea(pts: Pt[]): number;
  insideQuad(p: Pt, a: Pt, b: Pt, c: Pt, d: Pt): boolean;
  insideSegment(p: Pt, a: Pt, b: Pt): boolean;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  start(options?: Json): State;
  compute(s: State): Picture;
  fourParallelograms(s: State): Four | null;
  describe(s: State): string;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["para-carpets-1"].ParaCarpets1Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
/** Relative tolerance, scaled by the size of the picture being measured. */
const close = (a: number, b: number, scale: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-6 * Math.max(1, scale, Math.abs(a), Math.abs(b));

const SUM_NOTE =
  "AB and CD are equal and parallel. Dropping perpendiculars from M gives heights ME and MF with ME + MF = EF while M lies between the two sides, so [AMB] + [CMD] = AB*ME/2 + CD*MF/2 = AB*EF/2 = [ABCD]/2; the other two triangles fill the remaining half. The core measures the four triangles and both sums directly; outside the strip the height identity and the half-area sums need no longer hold.";
const HEIGHT_NOTE =
  "E and F are the core's perpendicular feet from M onto the lines AB and CD, not clipped to the segments. When M is in the strip between those lines, E, M and F are collinear with M between E and F, so ME + MF = EF, the distance between the sides; AB = CD follows from the way the corner handles are moved together. The feet are reported with where they fall along each side, and the on/off-strip cases are measured rather than assumed.";
const DIAGONAL_NOTE =
  "On AC the core finds [AMB] = [AMD] and [BMC] = [CMD]; on BD it finds [AMB] = [BMC] and [AMD] = [CMD]. These are the equal-pair statements from the original diagonal-only problem, still true because the triangles in each pair share a base and their altitudes are equal. Off both diagonals they generally fail, while the two sums of opposite triangles remain half the parallelogram.";
const CELLS_NOTE =
  "Matt Henderson's cut draws through M a line parallel to AB and a line parallel to AD, making four small parallelograms. With M = A + u(B-A) + v(D-A) their areas are uv, (1-u)v, (1-u)(1-v) and u(1-v) of the whole; the diagonal from M to each outer corner bisects its cell, and pairs of those halves make the two equal carpets. The core builds the four cells; the action checks each bisection and that the four areas tile the whole parallelogram.";
const POSITION_NOTE =
  "Track.state saves the five handles, the two checkbox flags, the hide flag, the move count and the explored flag. The core rebuilds M and the feet E, F from those handles, re-measures the four triangles, the two half-area sums, the heights, both diagonals and Henderson's four cells, and reports the status line the page would show.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt, where: string): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where}.${key} must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${where}.${key} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where}.${key} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number, where: string): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`${where}.${key} must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean, where: string): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`${where}.${key} must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function intArg(args: Json, key: string, fallback: number, where: string): number {
  const n = numArg(args, key, fallback, where);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`${where}.${key} must be a non-negative integer, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** A real core state. Omitted handles and flags keep the page's opening picture. */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and flags`);
  const opening = C.start();
  const options: Json = {};
  for (const name of ["Am", "Bm", "Cm", "Dm", "M"] as const) {
    options[name] = pointArg(args, name, opening[name], where);
  }
  for (const flag of ["showNames", "showHint"] as const) {
    options[flag] = boolArg(args, flag, false, where);
  }
  const s = C.start(options);
  s.noDraw = boolArg(args, "noDraw", false, where);
  s.explored = boolArg(args, "explored", false, where);
  s.moves = intArg(args, "moves", 0, where);
  /* The page moves the bottom corners together: the two horizontal sides stay
   * equal and horizontal. Four unrelated points are not the shape whose area
   * claims are being measured. */
  const base = Math.abs(s.Bm.x - s.Am.x);
  const residual = Math.max(
    Math.abs((s.Bm.x - s.Am.x) - (s.Cm.x - s.Dm.x)),
    Math.abs(s.Bm.y - s.Am.y),
    Math.abs(s.Cm.y - s.Dm.y),
  );
  if (base < C.MIN_BASE || residual > 1e-6 * C.WIDTH) {
    throw new Error(
      `${where}: Am, Bm, Cm, Dm must be a non-collapsed parallelogram with horizontal sides ` +
        `(Bm.x - Am.x = Cm.x - Dm.x and equal y on each side); got a residual of ${residual}`,
    );
  }
  return s;
}

/** The equal-area pairs that hold at this particular M, in area order. */
function matchingPairs(g: Picture, scale: number): string[] {
  const pairs: [string, number, number][] = [
    ["AMB=BMC (BD)", g.amb, g.bmc],
    ["AMD=CMD (BD)", g.dma, g.cmd],
    ["AMB=AMD (AC)", g.amb, g.dma],
    ["BMC=CMD (AC)", g.bmc, g.cmd],
  ];
  return pairs.filter(([, a, b]) => close(a, b, scale)).map(([name]) => name);
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const scale = Math.max(1, g.para);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: {
      Am: pt(s.Am), Bm: pt(s.Bm), Cm: pt(s.Cm), Dm: pt(s.Dm), M: pt(s.M),
    },
    drawn: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), M: pt(g.M),
      cornersSwapped: g.swapped,
    },
    triangles: {
      AMB: r6(g.amb), BMC: r6(g.bmc), CMD: r6(g.cmd), DMA: r6(g.dma),
    },
    carpets: {
      red: r6(g.red), blue: r6(g.blue),
      halfOfParallelogram: r6(g.half), areaOfParallelogram: r6(g.para),
      redIsHalf: close(g.red, g.half, scale),
      blueIsHalf: close(g.blue, g.half, scale),
      insideParallelogram: g.inside,
    },
    heights: {
      E: pt(g.E), F: pt(g.F),
      ME: r6(g.me), MF: r6(g.mf), EF: r6(g.ef),
      sum: r6(g.me + g.mf), sumEqualsEF: close(g.me + g.mf, g.ef, scale),
      AB: r6(g.ab), CD: r6(g.cd), equalBases: close(g.ab, g.cd, scale),
      inStrip: g.inStrip, EOnAB: g.eOnBase, FOnCD: g.fOnBase,
    },
    diagonal: {
      onAC: g.onAC, onBD: g.onBD, matchingPairs: matchingPairs(g, scale),
    },
    shadingHidden: s.noDraw,
    moves: s.moves,
    explored: s.explored,
    status: C.describe(s),
  };
}

const SAVED_ARGS =
  '{"Am":[84,240],"Bm":[240,240],"Cm":[320,60],"Dm":[164,60],' +
  '"M":[192,132],"showNames":false,"showHint":false,"noDraw":false,' +
  '"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    half_area_sums: {
      describe:
        "Measure the four triangles made by joining a draggable point M to the corners of the parallelogram ABCD on the 400 x 300 board. Give the corner handles Am, Bm, Cm, Dm and M as [x, y] or { x, y } (omit any to use the page's opening picture), plus optional showNames, showHint, noDraw, moves and explored. The real core reports each area, the red sum [AMB] + [CMD] and the blue sum [BMC] + [DMA] against half the parallelogram, whether M is inside, and which diagonal pairings happen to hold. Points off the board are clamped as on the page; a collapsed or non-horizontal parallelogram and bad flags are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args, "args")), note: SUM_NOTE };
      },
    },

    altitudes_and_strip: {
      describe:
        "For the same parallelogram (same optional Am, Bm, Cm, Dm, M and flags as half_area_sums), drop perpendiculars from M to the two sides AB and CD and measure the feet E and F with the core's nearestPoint(). Reports ME, MF, EF, the two base lengths AB and CD, whether the feet fall on the sides, and whether ME + MF = EF: this is the height identity behind the half-area sums. Use M to put the point outside the strip between the sides and the action shows the identity and the sums failing; M may be given as [x, y] or { x, y }.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "args");
        const g = C.compute(s);
        const scale = Math.max(1, g.para);
        const r = reading(C, s);
        return {
          ...r,
          identity: {
            equation: "ME + MF = EF",
            holds: close(g.me + g.mf, g.ef, scale),
            heightGap: r6(g.me + g.mf - g.ef),
            inStrip: g.inStrip,
            halfAreaSumsHold: r.carpets.redIsHalf === true && r.carpets.blueIsHalf === true,
          },
          note: HEIGHT_NOTE,
        };
      },
    },

    diagonal_pairings: {
      describe:
        "Move M onto a diagonal of the saved parallelogram (give M as [x, y] or [x, y]-style point; for AC use the midpoint of A and C, for BD the midpoint of B and D) and check the original equal-pair claims: [AMB] = [AMD] and [BMC] = [CMD] on AC, or [AMB] = [BMC] and [AMD] = [CMD] on BD. The core's onAC/onBD flags and all four areas are reported, together with the equal pairs it actually measures, so a point used with the wrong diagonal is visible. Corner handles and flags are optional as in half_area_sums.",
      args: '{"Am":[80,240],"Bm":[240,240],"Cm":[320,60],"Dm":[160,60],"M":[200,150]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args, "args");
        const g = C.compute(s);
        const r = reading(C, s);
        const from = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        return {
          ...r,
          diagonals: {
            midpointOfAC: pt(from(g.A, g.C)),
            midpointOfBD: pt(from(g.B, g.D)),
            onAC: g.onAC, onBD: g.onBD,
            expectedPairs: g.onAC
              ? ["AMB=AMD (AC)", "BMC=CMD (AC)"]
              : g.onBD
                ? ["AMB=BMC (BD)", "AMD=CMD (BD)"]
                : [],
            measuredPairs: r.diagonal.matchingPairs,
          },
          note: DIAGONAL_NOTE,
        };
      },
    },

    henderson_four_cuts: {
      describe:
        "Build Matt Henderson's four small parallelograms by drawing through M the line parallel to AB and the line parallel to AD. Give the same optional handles, M and flags as half_area_sums; the core returns the coefficients u and v in M = A + u(B-A) + v(D-A) and each cell's vertices, area and the two halves cut by its M-to-corner diagonal. The action checks that each diagonal bisects its cell and that the four cells tile the whole parallelogram, which is the short proof that the two carpets are equal. A collapsed parallelogram is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "args");
        const g = C.compute(s);
        const four = C.fourParallelograms(s);
        if (!four) throw new Error("the parallelogram is collapsed; Henderson's four cells need a nonzero area");
        const scale = Math.max(1, g.para);
        const cells = four.cells.map((c) => ({
          pts: c.pts.map((p) => pt(p)),
          area: r6(c.area),
          fractionOfWhole: r6(c.area / g.para),
          halves: [r6(c.halves[0]), r6(c.halves[1])],
          bisected: close(c.halves[0], c.halves[1], scale) && close(c.halves[0] + c.halves[1], c.area, scale),
          diagonalIsOppositeCorners: c.diagonal,
        }));
        const tiled = cells.reduce((sum, c) => sum + c.area, 0);
        return {
          u: r6(four.u), v: r6(four.v),
          MInsideInBothDirections: four.u >= -1e-9 && four.u <= 1 + 1e-9 &&
            four.v >= -1e-9 && four.v <= 1 + 1e-9,
          cells,
          tiling: {
            totalOfFourCells: r6(tiled), parallelogram: r6(g.para),
            tilesWhole: close(tiled, g.para, scale),
          },
          carpets: {
            red: r6(g.red), blue: r6(g.blue), half: r6(g.half),
            eachIsHalf: close(g.red, g.half, scale) && close(g.blue, g.half, scale),
          },
          note: CELLS_NOTE,
        };
      },
    },

  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Para Carpets 1 state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "state");
  const r = reading(C, s);
  const four = C.fourParallelograms(s);
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    Am: pt(s.Am), Bm: pt(s.Bm), Cm: pt(s.Cm), Dm: pt(s.Dm), M: pt(s.M),
    showNames: s.showNames, showHint: s.showHint, noDraw: s.noDraw,
    moves: s.moves, explored: s.explored,
    reading: {
      ...r,
      henderson: four
        ? {
            u: r6(four.u), v: r6(four.v),
            cellAreas: four.cells.map((c) => r6(c.area)),
            allCellsBisected: four.cells.every((c) =>
              close(c.halves[0], c.halves[1], Math.max(1, c.area)) && c.diagonal),
          }
        : null,
      note: POSITION_NOTE,
    },
  };
}
