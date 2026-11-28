/*
 * run_game_logic actions and saved-position reader for Perigal's Proof.
 *
 * The real core is perigal/perigal-core.js, copied into src/generated/cores/
 * at build time; every number below is measured by it. Coordinates are board
 * units of the page's 480 x 340 SVG, y downward. ABC is right-angled at C:
 * A slides horizontally (A.y = C.y), B vertically (B.x = C.x), and C is free.
 * The core erects squares on the legs and hypotenuse, cuts the square on the
 * longer leg by two lines through its centre M (one parallel, one perpendicular
 * to the hypotenuse), and translates the four pieces into the c-square. This
 * is a demo with no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Quad = Pt[];
type State = {
  A: Pt; B: Pt; C: Pt;
  moves: number; explored: boolean;
  names: boolean; colors: boolean; hint: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; Bc: Pt; Ba: Pt; Ab: Pt; Ac: Pt; Ca: Pt; Cb: Pt;
  M: Pt; W: Pt; X: Pt; Y: Pt; Z: Pt; H: Pt; similarPoint: Pt;
  a: number; b: number; c: number; dissectAC: boolean; nan: boolean;
  original: Quad[]; moved: Quad[]; quad1: Pt[]; quad2: Pt[];
  cutSide: Pt[];
  squares: { legA: Pt[]; legB: Pt[]; hyp: Pt[] };
  hint: { segment: Pt[]; marked: Pt[][] };
  names: [Pt, string][];
};
type Facts = {
  a: number; b: number; c: number;
  chordParallel: number; chordPerpendicular: number;
  halfTriangle: number[];
  areaPieces: number; areaCentral: number;
  hypArea: number; legAreas: number[];
};
type Core = {
  WIDTH: number; HEIGHT: number; S2: number; S3: number; EDGE: number;
  START: { A: Pt; B: Pt; C: Pt };
  POINT_NAMES: string[]; OPTION_NAMES: string[]; PIECE_CLASSES: string[];
  finite(p: Pt | null | undefined): boolean;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  signedArea(points: Pt[]): number;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  facts(state: State): Facts | null;
};

const core = (): Core => cores["perigal"].PerigalCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const sorted = (a: number, b: number): number[] => (a <= b ? [a, b] : [b, a]);

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function movesArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/**
 * A real core state. A, B and C may be supplied; the core keeps the right
 * angle (A.y = C.y and B.x = C.x). names/colors/hint/moves/explored are the
 * page's options. Thin triangles, where the applet's |det| < 1 test discards
 * the cut points, are refused because there is no dissection to measure.
 */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    names: boolArg(args, "names", false),
    colors: boolArg(args, "colors", false),
    hint: boolArg(args, "hint", false),
  });
  s.moves = movesArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !f || g.nan || !C.finite(g.M)) {
    throw new Error(`${where}: that triangle is too thin for the core's cut points; move the corners apart`);
  }
  return { s, g, f };
}

/** What every action and position() says about one legal picture. */
function reading(C: Core, s: State, g: Geometry, f: Facts) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(f.a), b: r6(f.b), c: r6(f.c),
      longerLeg: g.dissectAC ? "b" : "a",
      dissectAC: g.dissectAC,
      rightAngleAt: "C",
      constructionValid: !g.nan,
    },
    options: { moves: s.moves, explored: s.explored, names: s.names, colors: s.colors, hint: s.hint },
    result: C.result(s),
  };
}

/** The two lines through M and the half-size triangle the hint draws. */
const CHORDS_NOTE =
  "The core cuts the square on the longer leg with one line parallel and one perpendicular to the hypotenuse AB. Its facts report each chord inside that square as c long, split by the centre M into halves of c/2. The foot H of the perpendicular from M to the cut side and the cut point form a triangle with sides b/2, a/2 and c/2 — a half-size copy of ABC — which is why the cut points land where they do.";

/** The side split (a+b)/2 and (b-a)/2 of the page, written for the longer leg. */
const SPLIT_NOTE =
  "Writing L for the longer leg and S for the shorter, the core's four cut points divide each side of the dissected square into lengths (L+S)/2 and (L-S)/2; the page assumes b > a and calls these (a+b)/2 and (b-a)/2. Their difference is S, the side of the small square that appears in the hypotenuse square. The core measures all eight pieces (two on each of four sides); their order changes with the branch and orientation, so they are reported as an unordered pair.";

/** The four translated pieces, the central square and Pythagoras. */
const TILING_NOTE =
  "The square on the longer leg splits into four pieces of equal area L²/4, which are translated — never turned or stretched — into the square on c around a central square of side S. Their areas plus S² equal c², and since L² + S² = a² + b² this is a dissection proof of a² + b² = c². The core's original and moved quadrilaterals are compared vertex by vertex to confirm each move is a rigid translation.";

/** Example: the saved position from porting/live-fixtures/perigal.json. */
const SAVED_ARGS =
  '{"A":{"x":304,"y":204},"B":{"x":180,"y":136},"C":{"x":180,"y":204},' +
  '"moves":1,"explored":true,"names":false,"colors":false,"hint":false}';

export function actions(): GameActions {
  return {
    chords_and_half_triangle: {
      describe:
        "Rebuild Perigal's right triangle and its two cuts through M with the real core, then measure the chords and the hint's small triangle. Optional A, B, C are { x, y } or [x, y] in the 480 x 340 board (y downward), and names, colors, hint, moves and explored are optional options; A, B and C are forced back onto a right angle at C. The action returns a, b, c, both chord lengths with their c/2 halves, and the three sides of the half-size triangle beside their b/2, a/2, c/2 targets.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const tol = 1e-6 * Math.max(1, f.c);
        const sides = f.halfTriangle.map(r6);
        const expected = [g.b / 2, g.a / 2, g.c / 2].map(r6);
        return {
          ...reading(C, s, g, f),
          chords: {
            throughCentre: pt(g.M),
            parallel: { length: r6(f.chordParallel), half: r6(f.chordParallel / 2) },
            perpendicular: { length: r6(f.chordPerpendicular), half: r6(f.chordPerpendicular / 2) },
            c: r6(f.c), cHalf: r6(f.c / 2),
            bothEqualC:
              Math.abs(f.chordParallel - f.c) < tol &&
              Math.abs(f.chordPerpendicular - f.c) < tol,
          },
          halfTriangle: {
            foot: pt(g.H), cutPoint: pt(g.similarPoint),
            sides, expected,
            isHalfSize: sides.every((v, i) => Math.abs(v - expected[i]) < 1e-6),
          },
          tolerance: 1e-6,
          note: CHORDS_NOTE,
        };
      },
    },

    side_split: {
      describe:
        "Measure how the core's four cut points split the sides of the square on the longer leg. A, B, C and the other options are optional and validated as in chords_and_half_triangle. Each of the four sides is reported with its two piece lengths against the targets (L+S)/2 and (L-S)/2, where L and S are the longer and shorter legs, plus the worst error.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const longer = Math.max(f.a, f.b);
        const shorter = Math.min(f.a, f.b);
        const expected = sorted((longer + shorter) / 2, (longer - shorter) / 2);
        // The four sides of the cut square and the cut point on each, in the
        // applet's two branches (longer leg AC, or the mirror on BC).
        const sides: Record<string, Pt[]> = g.dissectAC
          ? {
              "A-C": [g.A, g.C, g.W],
              "C-Bc": [g.C, g.Bc, g.X],
              "Ba-Bc": [g.Ba, g.Bc, g.Y],
              "A-Ba": [g.A, g.Ba, g.Z],
            }
          : {
              "C-B": [g.C, g.B, g.W],
              "B-Ab": [g.B, g.Ab, g.X],
              "Ac-Ab": [g.Ac, g.Ab, g.Y],
              "C-Ac": [g.C, g.Ac, g.Z],
            };
        let worst = 0;
        const measured = Object.fromEntries(
          Object.entries(sides).map(([name, [p, q, cut]]) => {
            const pair = sorted(C.dist(p, cut), C.dist(cut, q));
            const error = Math.max(Math.abs(pair[0] - expected[0]), Math.abs(pair[1] - expected[1]));
            worst = Math.max(worst, error);
            return [name, { cut: pt(cut), pieces: pair.map(r6), error: r6(error) }];
          }),
        );
        return {
          ...reading(C, s, g, f),
          split: {
            longer: r6(longer), shorter: r6(shorter),
            expected: expected.map(r6),
            difference: r6(expected[1] - expected[0]),
          },
          sides: measured,
          worstError: r6(worst),
          allSidesMatch: worst < 1e-6 * Math.max(1, longer),
          tolerance: 1e-6,
          note: SPLIT_NOTE,
        };
      },
    },

    tiling_check: {
      describe:
        "Verify the four-piece dissection that proves the Pythagorean theorem, using the real core's quadrilaterals. A, B, C and the other options are optional and validated as in chords_and_half_triangle. The action reports each piece's area and translation from its original, the four pieces plus the central square against the hypotenuse square, and a² + b² against c².",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const longer = g.dissectAC ? f.b : f.a;
        const quarter = (longer * longer) / 4;
        const scale = Math.max(1, f.hypArea);
        const tol = 1e-6 * scale;
        const pieces = g.original.map((q, i) => {
          const d = C.sub(g.moved[i][0], q[0]);
          let drift = 0;
          for (let k = 0; k < q.length; k++) {
            const dk = C.sub(g.moved[i][k], q[k]);
            drift = Math.max(drift, Math.abs(dk.x - d.x), Math.abs(dk.y - d.y));
          }
          return {
            index: i,
            area: r6(Math.abs(C.signedArea(q))),
            translation: { x: r6(d.x), y: r6(d.y) },
            drift: r6(drift),
            isTranslate: drift < tol,
          };
        });
        const a2 = f.a * f.a;
        const b2 = f.b * f.b;
        return {
          ...reading(C, s, g, f),
          dissection: {
            longerLeg: r6(longer),
            quarterArea: r6(quarter),
            pieceCount: g.original.length,
            pieces,
            allTranslated: pieces.every((p) => p.isTranslate && Math.abs(p.area - quarter) < tol),
            piecesTotal: r6(f.areaPieces),
            centralSquareArea: r6(f.areaCentral),
            centralSquareSide: r6(Math.sqrt(f.areaCentral)),
            shorterLeg: r6(Math.min(f.a, f.b)),
            hypArea: r6(f.hypArea),
            piecesPlusCentral: r6(f.areaPieces + f.areaCentral),
            a2: r6(a2), b2: r6(b2), a2PlusB2: r6(a2 + b2),
          },
          fillsHypSquare: Math.abs(f.areaPieces + f.areaCentral - f.hypArea) < tol,
          pythagoras: Math.abs(a2 + b2 - f.hypArea) < tol,
          tolerance: 1e-6,
          note: TILING_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Perigal state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    moves: s.moves, explored: s.explored,
    names: s.names, colors: s.colors, hint: s.hint,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, g, f),
      chords: {
        parallel: r6(f.chordParallel),
        perpendicular: r6(f.chordPerpendicular),
        c: r6(f.c),
      },
      halfTriangle: f.halfTriangle.map(r6),
      dissection: {
        pieces: g.original.length,
        piecesTotal: r6(f.areaPieces),
        centralSquareArea: r6(f.areaCentral),
        hypArea: r6(f.hypArea),
        pythagoras: Math.abs(f.a * f.a + f.b * f.b - f.hypArea) < 1e-6 * Math.max(1, f.hypArea),
      },
      note:
        "Track.state saves the three right-angle-constrained corners A, B and C, the move count, the explored flag and the names, colors and hint checkboxes. The core rebuilds the triangle, erects the three squares and derives the two cuts through M, the four translated pieces and the central square; a² + b² = c² here is checked from its measured areas. "
        + `${CHORDS_NOTE} ${SPLIT_NOTE} ${TILING_NOTE}`,
    },
  };
}
