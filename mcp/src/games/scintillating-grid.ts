/*
 * run_game_logic actions and saved-position reader for Scintillating Grid.
 *
 * The real core is scintillating-grid/scintillating-grid-core.js (global
 * ScintillatingGridCore), copied into src/generated/cores/ at build time. It
 * paints N x N squares (2 to 10 in a row) on a 360 x 358 board with a light
 * grey disc on every crossing of the bars, the border ones included. "Part" is
 * the "Square size" slider, 0 to 100; "switched" swaps black and white.
 *
 * Everything computed here is about what is painted. That the discs seem to
 * flash is what viewers report; no code can confirm it for this player.
 *
 * The saved position is the core's state, { n, part, switched }. It is a
 * demonstration: nothing to win or lose. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type State = { n: number; part: number; switched: boolean };
type Range = { initial: number; min: number; max: number };
type Square = { kind: "square"; i: number; j: number; x: number; y: number; size: number };
type Disc = { kind: "disc"; i: number; j: number; cx: number; cy: number; r: number };
type Layout = {
  width: number; height: number; side: number; gapX: number; gapY: number; radius: number;
  ops: (Square | Disc)[];
};
type Measure = {
  squares: number; discs: number; inner: number; side: number; barMin: number; barMax: number; across: number;
};
type Core = {
  N_RANGE: Range; PART_RANGE: Range; FORE: string; BACK: string; DISC: string;
  start(): State;
  colors(s: State): { figure: string; background: string; disc: string };
  layout(s: State): Layout;
  measure(s: State): Measure;
  describe(s: State): string;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's line is in build-index. */
const core = (): Core =>
  (cores as unknown as Record<string, { ScintillatingGridCore: Core }>)["scintillating-grid"]
    .ScintillatingGridCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r2 = (v: number): number => Math.round(v * 100) / 100 + 0;

function whole(v: unknown, label: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v + 0;
}

function truth(v: unknown, label: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${label} must be true or false, got ${JSON.stringify(v) ?? "nothing"}`);
  return v;
}

function object(v: unknown): Json {
  if (!isPlain(v)) throw new Error("arguments must be an object");
  return v;
}

/** A picture from arguments; what is left out is as the page opens. */
function pictureArg(C: Core, args: Json): State {
  const s = C.start();
  return {
    n: args.n === undefined ? s.n : whole(args.n, 'argument "n"', C.N_RANGE.min, C.N_RANGE.max),
    part: args.part === undefined ? s.part : whole(args.part, 'argument "part"', C.PART_RANGE.min, C.PART_RANGE.max),
    switched: args.switched === undefined ? s.switched : truth(args.switched, 'argument "switched"'),
  };
}

const discsOf = (g: Layout): Disc[] => g.ops.filter((o): o is Disc => o.kind === "disc");

const onBorder = (n: number, d: Disc): boolean => d.i < 0 || d.j < 0 || d.i === n - 1 || d.j === n - 1;
const reachesEdge = (g: Layout, d: Disc): boolean =>
  d.cx - d.r <= 0 || d.cy - d.r <= 0 || d.cx + d.r >= g.width || d.cy + d.r >= g.height;

const nextTo = (a: Disc, b: Disc): boolean => Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1;
const overlaps = (a: Disc, b: Disc): boolean => a.r + b.r > Math.hypot(a.cx - b.cx, a.cy - b.cy);

/** How many pairs of neighbouring discs (side by side or one above the other) run into each other. */
function overlapCount(g: Layout): { overlapping: number; neighbouringPairs: number } {
  const discs = discsOf(g);
  let overlapping = 0;
  let neighbouringPairs = 0;
  discs.forEach((a, k) => {
    for (const b of discs.slice(k + 1)) {
      if (!nextTo(a, b)) continue;
      neighbouringPairs++;
      if (overlaps(a, b)) overlapping++;
    }
  });
  return { overlapping, neighbouringPairs };
}

function colourName(C: Core, hex: string): string {
  if (hex === C.FORE) return "black";
  if (hex === C.BACK) return "white";
  if (hex === C.DISC) return "light grey";
  return hex;
}

/** What is painted for one picture, in the original board's pixels. */
function account(C: Core, s: State) {
  const g = C.layout(s);
  const m = C.measure(s);
  const c = C.colors(s);
  const border = discsOf(g).filter((d) => onBorder(s.n, d));
  const atEdge = border.filter((d) => reachesEdge(g, d)).length;
  const hasSquares = m.side > 0;
  return {
    squaresInARow: s.n,
    squareSizePercent: s.part,
    colorsSwitched: s.switched,
    colours: {
      squares: colourName(C, c.figure),
      barsAndMargin: colourName(C, c.background),
      discs: colourName(C, c.disc),
    },
    counts: {
      squares: m.squares,
      discs: m.discs,
      discsOnCrossingsBetweenFourSquares: m.inner,
      discsAroundTheBorder: m.discs - m.inner,
    },
    pixels: {
      board: `${g.width} by ${g.height}`,
      squareSide: m.side,
      ...(hasSquares ? { narrowestBar: m.barMin, widestBar: m.barMax } : {}),
      discRadius: g.radius,
      discAcross: m.across,
    },
    ...(!hasSquares
      ? { squaresShow: false, barNote: "The squares have no size, so there are no squares or bars to see." }
      : {
        squaresShow: true,
        ...(m.barMin <= 0
          ? { barNote: "Rounding to whole pixels leaves some neighbouring squares touching or overlapping: a bar of 0 or less." }
          : {}),
      }),
    neighbouringDiscs: overlapCount(g),
    borderDiscsTouchingOrPastTheEdge: atEdge,
    borderDiscsWhollyInsideTheMargin: border.length - atEdge,
    pageSays: C.describe(s),
  };
}

const FLASHING =
  "The picture is still: nothing in it moves or blinks until a control is used. That the discs seem to flash as the eyes wander is a report from viewers, which differs between people and screens; nothing computed here can tell what this player sees, so ask them.";

/** Distance from a point to the nearest point of a square. */
function toSquare(q: Square, x: number, y: number): number {
  const dx = Math.max(q.x - x, 0, x - (q.x + q.size));
  const dy = Math.max(q.y - y, 0, y - (q.y + q.size));
  return Math.hypot(dx, dy);
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Say what the real core paints for one setting: n squares in a row (2 to 10), part (the Square size slider, 0 to 100) and switched (the Switch colors box). Gives counts, colours, sizes in the original board's pixels and which discs overlap. Anything left out is as the page opens.",
      args: '{"n":8,"part":75,"switched":false}',
      run: (args) => {
        const C = core();
        return { ...account(C, pictureArg(C, object(args))), aboutTheFlashing: FLASHING };
      },
    },

    crossing: {
      describe:
        "Look closely at one disc: its centre and radius, how far the corners of the squares around it are from the centre (the circle through a bar crossing's corners has radius bar width / sqrt 2), and which squares paint over its edge. column and row count crossings from 0 (left, top) to n.",
      args: '{"n":8,"part":75,"column":3,"row":3}',
      run: (args) => {
        const a = object(args);
        const C = core();
        const s = pictureArg(C, a);
        const column = whole(a.column, 'argument "column"', 0, s.n);
        const row = whole(a.row, 'argument "row"', 0, s.n);
        const g = C.layout(s);
        const at = g.ops.findIndex((o) => o.kind === "disc" && o.i === column - 1 && o.j === row - 1);
        const disc = g.ops[at] as Disc;
        const corners: { square: { column: number; row: number }; corner: string; distanceFromDiscCentre: number }[] = [];
        const trimmedBy: { column: number; row: number }[] = [];
        const paintsOver: { column: number; row: number }[] = [];
        g.ops.forEach((o, k) => {
          if (o.kind !== "square") return;
          const di = o.i - disc.i;
          const dj = o.j - disc.j;
          if (di < 0 || di > 1 || dj < 0 || dj > 1) {
            if (o.size > 0 && toSquare(o, disc.cx, disc.cy) < disc.r) (k > at ? trimmedBy : paintsOver).push({ column: o.i, row: o.j });
            return;
          }
          const name = { column: o.i, row: o.j };
          if (o.size > 0) {
            const x = di ? o.x : o.x + o.size;
            const y = dj ? o.y : o.y + o.size;
            corners.push({
              square: name,
              corner: `${dj ? "top" : "bottom"} ${di ? "left" : "right"}`,
              distanceFromDiscCentre: r2(Math.hypot(x - disc.cx, y - disc.cy)),
            });
            if (toSquare(o, disc.cx, disc.cy) < disc.r) (k > at ? trimmedBy : paintsOver).push(name);
          }
        });
        const others = discsOf(g).filter((d) => nextTo(disc, d));
        return {
          setting: s,
          crossing: { column, row },
          onTheBorder: onBorder(s.n, disc),
          disc: { centre: { x: disc.cx, y: disc.cy }, radius: disc.r, touchesOrPassesTheBoardEdge: reachesEdge(g, disc) },
          facingCorners: corners,
          squaresPaintedLaterThatCoverPartOfTheDisc: trimmedBy,
          squaresTheDiscIsPaintedOver: paintsOver,
          neighbouringDiscs: others.length,
          neighbouringDiscsItRunsInto: others.filter((d) => overlaps(disc, d)).length,
          note:
            `Squares are numbered by column and row from 0 to ${s.n - 1}. The radius is the rounded value of (rounded bar width + 1) / sqrt 2; whole pixels make the fit to the corners inexact. Pixels are those of the original ${g.width} by ${g.height} board.`,
        };
      },
    },

    sweep_square_size: {
      describe:
        "Run the Square size slider for one n (2 to 10): sizes of squares, bars and discs at the values in parts (up to 21 of them, each 0 to 100), and the largest values at which any, and every, pair of neighbouring discs runs into each other, found by trying all 101.",
      args: '{"n":8,"parts":[0,31,32,50,75,90,100]}',
      run: (args) => {
        const a = object(args);
        const C = core();
        const n = pictureArg(C, { n: a.n }).n;
        let parts = [0, 20, 40, 60, 75, 90, 100];
        if (a.parts !== undefined) {
          if (!Array.isArray(a.parts) || a.parts.length < 1 || a.parts.length > 21) {
            throw new Error('argument "parts" must be a list of 1 to 21 whole numbers');
          }
          parts = a.parts.map((p, k) => whole(p, `parts[${k}]`, C.PART_RANGE.min, C.PART_RANGE.max));
        }
        let anyUpTo: number | null = null;
        let everyUpTo: number | null = null;
        for (let part = C.PART_RANGE.min; part <= C.PART_RANGE.max; part++) {
          const o = overlapCount(C.layout({ n, part, switched: false }));
          if (o.overlapping > 0) anyUpTo = part;
          if (o.overlapping === o.neighbouringPairs) everyUpTo = part;
        }
        return {
          squaresInARow: n,
          rows: parts.map((part) => {
            const s = { n, part, switched: false };
            const m = C.measure(s);
            return {
              part,
              squareSide: m.side,
              bars: m.side > 0 ? { narrowest: m.barMin, widest: m.barMax } : null,
              discAcross: m.across,
              neighbouringDiscs: overlapCount(C.layout(s)),
            };
          }),
          largestPartWhereSomeNeighbouringDiscsOverlap: anyUpTo,
          largestPartWhereAllNeighbouringDiscsOverlap: everyUpTo,
          note: `Pixels are those of the original board. Switch colors changes no size. ${FLASHING}`,
        };
      },
    },
  };
}

/** Say what the player's saved settings paint. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Scintillating Grid state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved Scintillating Grid position must be an object");
  const C = core();
  const s: State = {
    n: whole(state.n, "saved n", C.N_RANGE.min, C.N_RANGE.max),
    part: whole(state.part, "saved part", C.PART_RANGE.min, C.PART_RANGE.max),
    switched: truth(state.switched, "saved switched"),
  };
  const first = C.start();
  const changed: string[] = [];
  if (s.n !== first.n) changed.push(`squares in a row: ${first.n} to ${s.n}`);
  if (s.part !== first.part) changed.push(`square size: ${first.part}% to ${s.part}%`);
  if (s.switched !== first.switched) changed.push("colors switched");
  return {
    ...account(C, s),
    isTheOpeningPicture: changed.length === 0,
    changedFromTheOpeningPicture: changed,
    aboutTheFlashing: FLASHING,
    note: "Scintillating Grid is a demonstration: there is nothing to win or lose.",
  };
}
