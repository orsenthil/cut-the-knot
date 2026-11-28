/*
 * run_game_logic actions and saved-position reader for Parallelogram Law In 4.
 *
 * The real core is parallelogram-law-in-4/parallelogram-law-in-4-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 400 x 250 SVG,
 * y downward. A, B and C are the draggable corners and the core derives
 * J = A + B - C, the fourth corner of parallelogram A-J-B-C.
 *
 * The page is a proof without words: the two squared diagonals balance the
 * four squared sides, the octagon grown from the two side vectors has
 * four-fold rotational symmetry, and four translated copies cut that octagon
 * in different ways whose coloured areas obey the same identity. This is a
 * demo with no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; J: Pt;
  view: string; labels: boolean; moves: number; explored: boolean;
};
type Fill = { tone: number; names: string[] };
type Copy = { key: string; points: Record<string, Pt>; fills: Fill[]; edges: string[][] };
type Geometry = {
  p: Record<string, Pt>;
  octagon: Pt[];
  center: Pt;
  switched: boolean;
  angle: number;
  copies: Copy[];
  shifts: Record<"right" | "down" | "diagonal", Pt>;
  starts: Pt[];
};
type Law = {
  sides: number[];
  diagonals: number[];
  sideSum: number;
  diagonalSum: number;
  residual: number;
};
type Areas = Record<string, number>;
type Core = {
  WIDTH: number; HEIGHT: number; HANDLES: string[]; VIEWS: string[]; TONES: string[];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  clampPoint(p: Pt): Pt | null;
  opening(): State;
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  compute(s: State): Geometry;
  law(s: State): Law;
  angleAtA(s: State): number;
  symmetryError(g: Geometry): number;
  decompositionAreas(g: Geometry): Areas;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["parallelogram-law-in-4"].ParallelogramLawIn4Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const deg = (v: number): number => (Number.isFinite(v) ? r6(v * (180 / Math.PI)) : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const LAW_NOTE =
  "The blue parallelogram is A-J-B-C: its sides are AJ, JB, BC and CA and its diagonals are AB and JC. The page's identity |AB|² + |JC|² = |AJ|² + |JB|² + |BC|² + |CA|² = 2(a² + b²) holds because J = A + B - C, so each diagonal is u + v or u - v and the two cross terms cancel; the law of cosines is the same cancellation. The residual is diagonals minus sides, and holds compares it with a tolerance scaled by the size of the squares.";
const SYMMETRY_NOTE =
  "Rotating each side a quarter turn builds the points S, T, R, Q, P, M, N, F, H and G. Eight of them — A, J, B, Q, N, P, M, S — form the ring whose centre is the mean of the four corners; quarterTurnError is the worst distance from a corner spun a quarter turn about that centre to its nearest ring corner. The other three pictures are translations of the same base picture by the shifts below, which reflect its centre across the board's half-width and half-height.";
const AREAS_NOTE =
  "decompositionAreas sums the coloured pieces of each of the four copies in board units. With u = A - C, v = B - C, a² = |v|² and b² = |u|², the base and right cuts each total T = a² + b² + 2(|u·v| + |u×v|), and the down and diagonal cuts always total 2T together. When the angle at A is not acute the down cut alone totals the octagon's own area; when it is acute the applet switches which cyan pieces are painted, so the down and diagonal cuts can each depart from T while their sum stays 2T.";
const SWITCH_NOTE =
  "The core's SwitchParas test is ComputeAngle(C, A, B) < π/2. Walking A from its current position to the target with real core point drags crosses that threshold; the cyan fills move to different corners, and the down and diagonal areas trade places around T while their sum stays 2T. Samples are the actual core states after each one-unit fraction of the walk, so the move count grows by one per step.";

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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function countArg(args: Json, key: string, fallback: number, max: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0 || n > max) {
    throw new Error(`argument "${key}" must be an integer from 0 to ${max}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * A real core state. A, B and C may be supplied; J is always derived by the
 * core, off-board points are clamped as in a drag, and view, labels, moves and
 * explored are the page's options. Degenerate triangles are rejected because
 * the angle at A (and so the applet's switch) is undefined there.
 */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const opening = C.opening();
  const options: Json = {
    A: pointArg(args, "A", opening.A),
    B: pointArg(args, "B", opening.B),
    C: pointArg(args, "C", opening.C),
  };
  const viewArg = args.view;
  const view = viewArg === undefined || viewArg === null ? C.VIEWS[0] : String(viewArg);
  if (!C.VIEWS.includes(view)) {
    throw new Error(`${where}.view must be one of ${C.VIEWS.join(", ")}, got ${JSON.stringify(viewArg)}`);
  }
  options.view = view;
  options.labels = boolArg(args, "labels", true);
  const s = C.start(options);
  s.moves = countArg(args, "moves", 0, 1e6);
  s.explored = boolArg(args, "explored", false);
  if (!Number.isFinite(C.angleAtA(s))) {
    throw new Error(`${where}: A, B and C must be far enough apart for the angle at A to be defined`);
  }
  return s;
}

/** Everything the actions and position() say about one legal picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const law = C.law(s);
  const angle = C.angleAtA(s);
  const scale = Math.max(1, law.sideSum, law.diagonalSum);
  const tolerance = 1e-9 * scale;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), J: pt(s.J) },
    options: { view: s.view, labels: s.labels, moves: s.moves, explored: s.explored },
    result: C.result(s),
    angle: { radians: r6(angle), degrees: deg(angle), acute: angle < Math.PI / 2 },
    switched: g.switched,
    octagon: { corners: g.octagon.length, center: pt(g.center), pictures: g.copies.length },
    law: {
      sides: law.sides.map(r6),
      sideSum: r6(law.sideSum),
      diagonals: law.diagonals.map(r6),
      diagonalSum: r6(law.diagonalSum),
      residual: sig(law.residual),
      tolerance: sig(tolerance),
      holds: Math.abs(law.residual) < tolerance,
    },
  };
}

/** The cyan pieces of a copy, named exactly as the applet's SwitchParas does. */
const cyan = (copy: Copy): string[] =>
  [...new Set(copy.fills.filter((f) => f.tone === 4).flatMap((f) => f.names))];

/** Example: the saved position from porting/live-fixtures/parallelogram-law-in-4.json. */
const SAVED_ARGS =
  '{"A":[58.28571428571429,116.92307692307692],' +
  '"B":[164.28571428571428,106.92307692307692],' +
  '"C":[114.28571428571429,76.92307692307692],' +
  '"J":[108.28571428571428,146.9230769230769],' +
  '"view":"all","labels":true,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    parallelogram_law: {
      describe:
        "Rebuild parallelogram A-J-B-C with the game's real core (J = A + B - C) and check the page's four-copy identity. Give A, B and C as [x, y] or { x, y } in the 400 x 250 board, y downward, omitting any to use the opening corners; off-board points are clamped and J, view, labels, moves and explored are optional. The action returns the four squared sides, the two squared diagonals, their sums and scaled residual, the angle at A and the side vectors u = A - C, v = B - C with 2(a² + b²).",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const u = C.sub(s.A, s.C);
        const v = C.sub(s.B, s.C);
        const a2 = C.sqDist(s.B, s.C);   // |AJ|² = |BC|²
        const b2 = C.sqDist(s.A, s.C);   // |JB|² = |CA|²
        return {
          ...reading(C, s),
          vectors: { u: pt(u), v: pt(v), dot: r6(C.dot(u, v)), cross: r6(C.cross(u, v)) },
          sideSquares: { a2: r6(a2), b2: r6(b2), twiceSum: r6(2 * (a2 + b2)) },
          note: LAW_NOTE,
        };
      },
    },

    octagon_fourfold: {
      describe:
        "Measure the eight-corner ring A, J, B, Q, N, P, M, S that the applet grows by quarter-turning the parallelogram's sides. Optional A, B, C, view, labels, moves and explored choose the picture, with the same point format and clamping as parallelogram_law. The action lists the ring, its centre, the worst quarter-turn landing error, and the shifts and translation errors of all four copies; a small error confirms the four-fold rotational symmetry the dissection relies on.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const g = C.compute(s);
        const error = C.symmetryError(g);
        const shifts: Record<string, Pt> = {
          base: { x: 0, y: 0 },
          right: g.shifts.right,
          down: g.shifts.down,
          diagonal: g.shifts.diagonal,
        };
        const pictures = g.copies.map((copy) => {
          const d = shifts[copy.key];
          let worst = 0;
          for (const name in copy.points) {
            const expected = C.add(g.p[name], d);
            worst = Math.max(worst, Math.sqrt(C.sqDist(copy.points[name], expected)));
          }
          return {
            key: copy.key,
            shift: pt(d),
            corners: Object.keys(copy.points).length,
            fills: copy.fills.length,
            edges: copy.edges.length,
            translationError: sig(worst),
          };
        });
        return {
          ...reading(C, s),
          ring: { names: ["A", "J", "B", "Q", "N", "P", "M", "S"], corners: g.octagon.map(pt) },
          quarterTurnError: sig(error),
          fourFold: error < 1e-8,
          pictures,
          note: SYMMETRY_NOTE,
        };
      },
    },

    four_cut_areas: {
      describe:
        "Count the coloured pieces in each of the four translated copies and test the wordless proof's area invariant. A, B, C and the other picture options are optional and validated as in parallelogram_law. The action reports the octagon's own area, the base, right, down and diagonal cut totals, the formula T = a² + b² + 2(|u·v| + |u×v|), the down-plus-diagonal sum against 2T, and whether the down cut alone matches the octagon — which happens when the angle at A is not acute.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const g = C.compute(s);
        const areas = C.decompositionAreas(g);
        const u = C.sub(s.A, s.C);
        const v = C.sub(s.B, s.C);
        const a2 = C.sqDist(s.B, s.C);
        const b2 = C.sqDist(s.A, s.C);
        const dot = C.dot(u, v);
        const cross = C.cross(u, v);
        const T = a2 + b2 + 2 * (Math.abs(dot) + Math.abs(cross));
        const scale = Math.max(1, T, areas.octagon);
        const rel = (value: number): number => sig((value - T) / scale);
        const downAndDiagonal = areas.down + areas.diagonal;
        return {
          ...reading(C, s),
          formula: { a2: r6(a2), b2: r6(b2), dot: r6(dot), cross: r6(cross), T: r6(T) },
          areas: {
            octagon: r6(areas.octagon),
            base: r6(areas.base),
            right: r6(areas.right),
            down: r6(areas.down),
            diagonal: r6(areas.diagonal),
          },
          sums: {
            downPlusDiagonal: r6(downAndDiagonal),
            twiceT: r6(2 * T),
            twiceTRelativeError: sig((downAndDiagonal - 2 * T) / scale),
          },
          relativeToT: { base: rel(areas.base), right: rel(areas.right), down: rel(areas.down), diagonal: rel(areas.diagonal) },
          downEqualsOctagon: Math.abs(areas.down - areas.octagon) < 1e-6 * scale,
          tolerance: 1e-6,
          note: AREAS_NOTE,
        };
      },
    },

    angle_switch: {
      describe:
        "Walk corner A in a straight line to a required target [x, y] or { x, y } with the real core's point drags and watch the applet's acute-angle quirk. Optional A, B, C, view, labels, moves and explored set the starting picture; steps (integer 0 to 64, default 8) sets how many equal drags are used. Each sample reports the angle at A, the switch flag, the cyan corners of the down and diagonal cuts and their coloured areas, so a crossing of π/2 shows the pieces jumping while the law and the down-plus-diagonal total survive.",
      args: '{"A":[58.28571428571429,116.92307692307692],"B":[164.28571428571428,106.92307692307692],"C":[114.28571428571429,76.92307692307692],"target":[140,77],"steps":8}',
      run: (args) => {
        const C = core();
        const start = readState(C, args, "argument");
        if (args.target === undefined || args.target === null) {
          throw new Error('missing required argument "target" (where A is dragged)');
        }
        const target = pointArg(args, "target", start.A);
        const steps = countArg(args, "steps", 8, 64);
        const from = { ...start.A };
        let s = start;
        const samples = [];
        for (let i = 0; i <= steps; i++) {
          if (i > 0) {
            const p = {
              x: from.x + ((target.x - from.x) * i) / steps,
              y: from.y + ((target.y - from.y) * i) / steps,
            };
            const next = C.move(s, { type: "point", name: "A", point: p });
            if (!next) throw new Error("the core refused a drag on that walk; try a different target");
            s = next;
          }
          const g = C.compute(s);
          const areas = C.decompositionAreas(g);
          const law = C.law(s);
          const angle = C.angleAtA(s);
          const scale = Math.max(1, areas.octagon, 2 * (areas.down + areas.diagonal));
          samples.push({
            step: i,
            A: pt(s.A),
            angleDeg: deg(angle),
            switched: g.switched,
            cyan: { down: cyan(g.copies[2]), diagonal: cyan(g.copies[3]) },
            areas: { octagon: r6(areas.octagon), down: r6(areas.down), diagonal: r6(areas.diagonal) },
            downEqualsOctagon: Math.abs(areas.down - areas.octagon) < 1e-6 * scale,
            lawResidual: sig(law.residual),
            moves: s.moves,
          });
        }
        const flips: number[] = [];
        for (let i = 1; i < samples.length; i++) {
          if (samples[i].switched !== samples[i - 1].switched) flips.push(i);
        }
        return {
          from: pt(from),
          target: pt(target),
          steps,
          samples,
          switchFlipsAt: flips,
          switchedAtStart: samples[0].switched,
          switchedAtEnd: samples[samples.length - 1].switched,
          result: C.result(s),
          note: SWITCH_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parallelogram Law In 4 state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  const savedJ = state.J === undefined || state.J === null ? null : pointArg(state, "J", s.J);
  const shownJ = savedJ ?? s.J;
  const residual = C.sub(s.J, shownJ);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), J: pt(shownJ),
    view: s.view, labels: s.labels, explored: s.explored, moves: s.moves,
    // What the core says about the same picture.
    derivedJ: pt(s.J),
    savedJResidual: pt(residual),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three draggable corners, the derived fourth corner J, the view and name flags, the move count and the explored flag. The core rebuilds J from A, B and C, then grows the octagon, its four translated copies and the coloured cuts; savedJResidual is the core's J minus the saved one. "
        + `${LAW_NOTE} ${SYMMETRY_NOTE} ${AREAS_NOTE} ${SWITCH_NOTE}`,
    },
  };
}
