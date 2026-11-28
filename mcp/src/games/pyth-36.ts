/*
 * run_game_logic actions and saved-position reader for Böttcher's Dissection.
 *
 * The real core is pyth-36/pyth-36-core.js, copied into src/generated/cores/
 * at build time; every number below is measured by it. Coordinates are board
 * units of the page's 500 x 380 SVG, y downward. A keeps its row, C keeps its
 * column and B is free; the right angle at B is what makes the eight coloured
 * triangles fill the square on CA. When B leaves that angle the applet's
 * averaged cut length is no longer either of the two lengths it averages, the
 * cut point leaves the a : c ratio and the droodle stops proving anything.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  moves: number; explored: boolean; last: string;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  L3: Pt; L4: Pt; L5: Pt; L6: Pt; L7: Pt; L8: Pt;
  S9: Pt; S10: Pt; S12: Pt; S13: Pt;
  S14: Pt; S15: Pt; S16: Pt; S17: Pt; S24: Pt; S25: Pt;
  orientation: number; angle: number; t: number; meanLength: number;
  triangles: Record<string, Pt[][]>;
  lines: Pt[][];
  squares: Record<string, Pt[]>;
  nan: boolean;
};
type Facts = {
  a: number; b: number; c: number;
  rightDot: number; right: boolean;
  t: number; meanLength: number;
  segmentFromC: number; segmentFromL3: number; hypRatio: number;
  squareAreas: Record<string, number>;
  areas: Record<string, number[]>;
  legBC: number; legAB: number; hypCA: number;
  coversLegs: boolean; fillsHyp: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; A_OFFSET: number; B_OFFSET: number; EDGE: number;
  START: { A: Pt; B: Pt; C: Pt };
  COLOR_NAMES: string[];
  dist(p: Pt, q: Pt): number;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  facts(state: State): Facts | null;
};

const core = (): Core => cores["pyth-36"].Pyth36Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, scale);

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

function intArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function strArg(args: Json, key: string, fallback: string): string {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string") throw new Error(`argument "${key}" must be a string, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * A real core state. A, B and C may be supplied; the page constrains A to its
 * row and C to its column, so callers wanting a right angle must place B where
 * those two lines meet. The core's Intersect gives NaN for degenerate lines,
 * in which case there is no dissection to measure and the call is refused.
 */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
  });
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  s.last = strArg(args, "last", "");
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || g.nan || !f) {
    throw new Error(`${where}: the construction has no finite cut points; move the corners apart`);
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
      rightAngleAtB: f.right, rightDot: r6(f.rightDot),
    },
    options: { moves: s.moves, explored: s.explored, last: s.last },
    result: C.result(s),
    constructionValid: !g.nan,
  };
}

const TILING_NOTE =
  "Böttcher's eight-piece dissection: four triangles (two red, two blue) are cut from the BC square, four (two green, two yellow) from the AB square, and copies of all eight fill the CA square. The core measures each triangle's area: within a colour all four are congruent; red plus blue is a², green plus yellow is c², and the eight copies total b². Since a² + c² = b² when B is a right angle, the squares on the legs really are reassembled into the square on the hypotenuse.";
const CUT_NOTE =
  "With the right angle at B, the applet puts the cut point S on CA at the fraction t = a / (a + c) from A, so AS : SC = a : c. The matching length at the far corner of the CA square is also t·b. The core reports both lengths and the fraction it actually uses; the page's t is exact only while those two lengths agree.";
const DROODLE_NOTE =
  "A slides horizontally, C vertically, but B is free. Drag B off the right angle and the two lengths the applet averages stop being equal, so its mean drives the cut point away from the a : c ratio and the eight copies no longer fill the CA square. That is the page's mathematical droodle: the picture proves the Pythagorean theorem precisely when the angle at B is right.";
const MOVE_NOTE =
  "The core accepts three drags and a reset. A's move keeps its y (Fix(2)), C's keeps its x (Fix(1)), and B ('the Dude') is free; each accepted move increments moves, sets explored and reports result 'done'. Reset restores the opening right-angled picture.";

/** Example: the saved position from porting/live-fixtures/pyth-36.json. */
const SAVED_ARGS =
  '{"A":{"x":229,"y":235},"B":{"x":275,"y":235},"C":{"x":275,"y":145},' +
  '"moves":1,"explored":true,"last":"A"}';

export function actions(): GameActions {
  return {
    bottcher_tiling: {
      describe:
        "Rebuild Böttcher's eight-piece dissection with the real core and check that the coloured triangles tile the square on CA. Optional A, B, C are { x, y } or [x, y] on the 500 x 380 board (y downward); put B where A's row meets C's column for the right angle, and moves, explored and last are optional saved options. The action returns each colour's four areas, the two leg squares against the pieces cut from them, the eight copies against b², and a² + c² against b².",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const a2 = f.a * f.a, c2 = f.c * f.c, b2 = f.b * f.b;
        const tol = TOL * Math.max(1, b2);
        const colours = Object.fromEntries((C.COLOR_NAMES.length ? C.COLOR_NAMES : ["red", "blue", "green", "yellow"]).map((name) => {
          const areas = f.areas[name] ?? [];
          const total = areas.reduce((p, q) => p + q, 0);
          const spread = areas.length ? Math.max(...areas) - Math.min(...areas) : Infinity;
          return [name, {
            pieces: areas.length,
            areas: areas.map(r6),
            eachArea: r6(areas.length ? total / areas.length : NaN),
            congruent: areas.length === 4 && spread <= tol,
          }];
        }));
        return {
          ...reading(C, s, g, f),
          dissection: {
            squareAreas: {
              BC: r6(f.squareAreas.BC), AB: r6(f.squareAreas.AB), CA: r6(f.squareAreas.CA),
            },
            piecesFromBC: {
              redPlusBlue: r6(f.legBC), a2: r6(a2), matches: close(f.legBC, a2, Math.max(1, a2)),
            },
            piecesFromAB: {
              greenPlusYellow: r6(f.legAB), c2: r6(c2), matches: close(f.legAB, c2, Math.max(1, c2)),
            },
            copiesInCA: {
              eightPieces: r6(f.hypCA), b2: r6(b2), matches: close(f.hypCA, b2, Math.max(1, b2)),
            },
            coversLegs: f.coversLegs,
            fillsHyp: f.fillsHyp,
          },
          pythagoras: {
            a2PlusC2: r6(a2 + c2), b2: r6(b2), holds: close(a2 + c2, b2, Math.max(1, b2)),
          },
          colours,
          note: TILING_NOTE,
        };
      },
    },

    cut_ratio: {
      describe:
        "Measure the cut point the applet puts on CA and compare it with a / (a + c). A, B, C and the other options are optional and validated as in bottcher_tiling. The action returns the fraction from A against a/(a+c), the AS : SC ratio against a : c, both lengths used for the mean against t·b, and the averaged value the core actually divides by b.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const targetT = f.a / (f.a + f.c);
        const targetRatio = f.a / f.c;
        return {
          ...reading(C, s, g, f),
          cut: {
            pointOnCA: pt(g.S24),
            oppositePoint: pt(g.S25),
            fractionFromA: r6(f.t),
            targetFraction: r6(targetT),
            fractionIsATarget: close(f.t, targetT),
            ratioASoverSC: r6(f.hypRatio),
            targetRatio: r6(targetRatio),
            ratioIsATarget: close(f.hypRatio, targetRatio, Math.max(1, targetRatio)),
            segmentFromC: r6(f.segmentFromC),
            segmentFromFarCorner: r6(f.segmentFromL3),
            eachTarget: r6(targetT * f.b),
            equalLengths: close(f.segmentFromC, f.segmentFromL3, Math.max(1, f.b)),
            averaged: r6(f.meanLength),
            halfOfCA: r6(f.b / 2),
          },
          note: CUT_NOTE,
        };
      },
    },

    free_b_droodle: {
      describe:
        "Compare the picture before and after dragging the free point B with the real core, which is the page's mathematical droodle. A, B, C and the other options are optional and validated as in bottcher_tiling; dragB is an optional { x, y } or [x, y] destination for B (by default B moves up half of |BC|). The action reports the right-angle flag, the two averaged lengths and AS : SC ratio, and whether the eight pieces still fill the CA square on each side.",
      args: '{"A":{"x":229,"y":235},"B":{"x":275,"y":235},"C":{"x":275,"y":145},"dragB":{"x":275,"y":205}}',
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const dragB = pointArg(args, "dragB", { x: s.B.x, y: s.B.y - Math.max(10, f.a / 2) });
        const moved = C.move(s, { type: "point", name: "B", point: dragB });
        if (!moved) throw new Error("dragB: the core refused the drag of the free point B");
        const gm = C.compute(moved);
        const fm = C.facts(moved);
        if (!gm || gm.nan || !fm) {
          throw new Error("dragB: the dragged triangle has no finite cut points");
        }
        const targetRatio = fm.a / fm.c;
        return {
          ...reading(C, s, g, f),
          before: {
            fillsHyp: f.fillsHyp,
            coversLegs: f.coversLegs,
            segmentGap: r6(Math.abs(f.segmentFromC - f.segmentFromL3)),
          },
          dragged: {
            B: pt(moved.B),
            triangle: {
              a: r6(fm.a), b: r6(fm.b), c: r6(fm.c),
              rightAngleAtB: fm.right, rightDot: r6(fm.rightDot),
            },
            cut: {
              segmentFromC: r6(fm.segmentFromC),
              segmentFromFarCorner: r6(fm.segmentFromL3),
              gap: r6(Math.abs(fm.segmentFromC - fm.segmentFromL3)),
              averaged: r6(fm.meanLength),
              fractionFromA: r6(fm.t),
              ratioASoverSC: r6(fm.hypRatio),
              targetRatio: r6(targetRatio),
              ratioMatches: close(fm.hypRatio, targetRatio, Math.max(1, targetRatio)),
            },
            pieces: {
              legBC: r6(fm.legBC), legAB: r6(fm.legAB), copiesInCA: r6(fm.hypCA),
              coversLegs: fm.coversLegs, fillsHyp: fm.fillsHyp,
            },
            moves: moved.moves, explored: moved.explored, last: moved.last,
            result: C.result(moved),
          },
          note: DROODLE_NOTE,
        };
      },
    },

    drag_constraints: {
      describe:
        "Apply the core's three drags and its Reset to the current picture and report which coordinates actually move. A, B, C and the other options are optional and validated as in bottcher_tiling; no extra arguments are needed. The action shows that A keeps its row, C its column, B is free, every drag sets result 'done', and Reset returns the opening right angle.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const snap = (x: State) => ({
          A: pt(x.A), B: pt(x.B), C: pt(x.C),
          moves: x.moves, explored: x.explored, last: x.last, result: C.result(x),
        });
        const dragA = C.move(s, { type: "point", name: "A", point: { x: s.A.x + 10, y: s.A.y + 50 } });
        const dragB = C.move(s, { type: "point", name: "B", point: { x: s.B.x + 10, y: s.B.y - 50 } });
        const dragC = C.move(s, { type: "point", name: "C", point: { x: s.C.x + 50, y: s.C.y + 10 } });
        const reset = C.move(s, { type: "reset" });
        if (!dragA || !dragB || !dragC || !reset) throw new Error("drag_constraints: the core refused a move");
        const atStart = (x: State): boolean =>
          JSON.stringify([x.A, x.B, x.C]) === JSON.stringify([C.START.A, C.START.B, C.START.C]);
        return {
          ...reading(C, s, g, f),
          drags: {
            A: snap(dragA), B: snap(dragB), C: snap(dragC), reset: snap(reset),
            AKeepsRow: dragA.A.y === s.A.y,
            CKeepsColumn: dragC.C.x === s.C.x,
            BIsFree: dragB.B.x === s.B.x + 10 && dragB.B.y === s.B.y - 50,
            resetReturnsToStart: atStart(reset),
          },
          legalMoves: C.legalMoves(s).map((m) => ({ type: m.type, name: m.name ?? null })),
          note: MOVE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-36 state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    moves: s.moves, explored: s.explored, last: s.last,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, g, f),
      sides: { BC: r6(f.a), CA: r6(f.b), AB: r6(f.c) },
      squareAreas: {
        BC: r6(f.squareAreas.BC), AB: r6(f.squareAreas.AB), CA: r6(f.squareAreas.CA),
      },
      cut: {
        fractionFromA: r6(f.t),
        targetFraction: r6(f.a / (f.a + f.c)),
        ratioASoverSC: r6(f.hypRatio),
        segmentFromC: r6(f.segmentFromC),
        segmentFromFarCorner: r6(f.segmentFromL3),
        averaged: r6(f.meanLength),
      },
      pieces: {
        legBC: r6(f.legBC), legAB: r6(f.legAB), copiesInCA: r6(f.hypCA),
        coversLegs: f.coversLegs, fillsHyp: f.fillsHyp,
      },
      note:
        "Track.state saves the three draggable corners (A on a fixed row, C on a fixed column, B free), the move count, the explored flag and the last handle dragged. The core rebuilds the three squares and the cut points, then measures the two leg pieces and the eight copies in the CA square. "
        + `${TILING_NOTE} ${CUT_NOTE} ${DROODLE_NOTE}`,
    },
  };
}
