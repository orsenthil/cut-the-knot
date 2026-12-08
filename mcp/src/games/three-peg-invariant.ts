/*
 * run_game_logic actions and saved-position reader for Three Peg Invariant.
 *
 * The real core is three-peg-invariant/three-peg-invariant-core.js (global
 * ThreePegInvariantCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in grid units on [-9, 11] x [-8, 12]
 * (y down). See _shared.ts for the module shape.
 *
 * The puzzle: three pegs A, B, C start on the vertices (0, 0), (3, 0), (3, 3)
 * of a 3-by-3 right triangle (signed area +4.5). A legal move slides one peg
 * along the line through it parallel to the line through the other two pegs.
 * Because both the base and the perpendicular height are unchanged, the signed
 * area (and orientation) is strictly invariant at +4.5, so the pegs can never
 * land on the dashed 4-by-2 target right triangle of area 4 at (-1, 0), (3, 0),
 * (3, 2).
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type PegTriple = [Pt, Pt, Pt];
type State = {
  pegs: PegTriple;
  showGrid: boolean;
  moves: number;
};
type Track = {
  index: number;
  others: [number, number];
  base: [Pt, Pt];
  line: [Pt, Pt];
  dir: Pt;
};
type Facts = {
  pegs: PegTriple;
  target: PegTriple;
  area: number;
  signedArea: number;
  targetArea: number;
  sides: [number, number, number];
  track: Track | null;
  distanceToTarget: number;
  matchesTarget: boolean;
  showGrid: boolean;
  moves: number;
};
type Core = {
  GRID_N: number;
  X_MIN: number;
  X_MAX: number;
  Y_MIN: number;
  Y_MAX: number;
  CELL: number;
  MARGIN: number;
  WIDTH: number;
  HEIGHT: number;
  INITIAL_PEGS: PegTriple;
  TARGET: PegTriple;
  INITIAL_AREA: number;
  TARGET_AREA: number;
  toSvg(p: Pt): Pt;
  fromSvg(s: Pt): Pt;
  signedArea(pegs: Pt[]): number;
  area(pegs: Pt[]): number;
  sideLengths(pegs: Pt[]): [number, number, number];
  parallelTrack(pegs: Pt[], index: number): Track;
  projectOnTrack(pegs: Pt[], index: number, targetPt: Pt, clampToBoard?: boolean): Pt;
  distanceToTarget(pegs: Pt[]): number;
  matchesTarget(pegs: Pt[], eps?: number): boolean;
  start(opts?: { showGrid?: boolean }): State;
  movePeg(state: State, index: number, targetPt: Pt, clampToBoard?: boolean): State;
  setShowGrid(state: State, showGrid: boolean): State;
  compute(state: State, activeIndex?: number): Facts;
};

const PEG_NAMES = ["A", "B", "C"] as const;
const TOLERANCE = 1e-6;
const BOUND_EPS = 1e-9;
const MAX_SLIDE_STEPS = 50;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreePegInvariantCore: Core }>)["three-peg-invariant"]
    .ThreePegInvariantCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return Object.is(n, -0) ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Saved positions and structured inputs have exact fields; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function readPoint(C: Core, value: unknown, label: string, enforceBoard: boolean): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${label}.x must be a finite number`);
  if (typeof y !== "number" || !Number.isFinite(y)) throw new Error(`${label}.y must be a finite number`);
  if (enforceBoard) {
    if (x < C.X_MIN - BOUND_EPS || x > C.X_MAX + BOUND_EPS) {
      throw new Error(`${label}.x must be in ${C.X_MIN}..${C.X_MAX}`);
    }
    if (y < C.Y_MIN - BOUND_EPS || y > C.Y_MAX + BOUND_EPS) {
      throw new Error(`${label}.y must be in ${C.Y_MIN}..${C.Y_MAX}`);
    }
  }
  return { x, y };
}

function readPegs(C: Core, value: unknown, label: string): PegTriple {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new Error(`${label} must be an array of three peg points [A, B, C]`);
  }
  return [
    readPoint(C, value[0], `${label}[0] (A)`, true),
    readPoint(C, value[1], `${label}[1] (B)`, true),
    readPoint(C, value[2], `${label}[2] (C)`, true),
  ];
}

function readPegIndex(value: unknown, label: string): number {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0 || value > 2) {
      throw new Error(`${label} must be 0, 1, 2 or "A", "B", "C"`);
    }
    return value;
  }
  if (typeof value === "string") {
    const idx = (PEG_NAMES as readonly string[]).indexOf(value);
    if (idx !== -1) return idx;
  }
  throw new Error(`${label} must be 0, 1, 2 or "A", "B", "C"`);
}

/** Rebuild the page's saved state, enforcing exact fields and board bounds. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["pegs", "showGrid", "moves"], label);
  const pegs = readPegs(C, source.pegs, `${label} pegs`);
  if (typeof source.showGrid !== "boolean") throw new Error(`${label} showGrid must be a boolean`);
  if (
    typeof source.moves !== "number" ||
    !Number.isFinite(source.moves) ||
    !Number.isInteger(source.moves) ||
    source.moves < 0
  ) {
    throw new Error(`${label} moves must be a non-negative integer`);
  }
  return {
    pegs,
    showGrid: source.showGrid,
    moves: source.moves,
  };
}

/** Tool arguments start from the opening 3-by-3 triangle; pegs and showGrid may be overridden. */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = new Set(["pegs", "showGrid", ...extraAllowed]);
  for (const k of Object.keys(args)) {
    if (!allowed.has(k)) throw new Error(`unknown argument "${k}"`);
  }
  const opening = C.start();
  const pegs = "pegs" in args ? readPegs(C, args.pegs, 'argument "pegs"') : opening.pegs;
  let showGrid = opening.showGrid;
  if ("showGrid" in args) {
    if (typeof args.showGrid !== "boolean") throw new Error('argument "showGrid" must be true or false');
    showGrid = args.showGrid;
  }
  return { pegs, showGrid, moves: 0 };
}

function formatTrack(C: Core, pegs: PegTriple, track: Track) {
  const baseLength = dist(track.base[0], track.base[1]);
  const triArea = C.area(pegs);
  const height = baseLength > 1e-12 ? (2 * triArea) / baseLength : null;
  return {
    peg: PEG_NAMES[track.index],
    others: [PEG_NAMES[track.others[0]], PEG_NAMES[track.others[1]]] as [string, string],
    base: [pt(track.base[0]), pt(track.base[1])] as [Pt, Pt],
    line: [pt(track.line[0]), pt(track.line[1])] as [Pt, Pt],
    dir: pt(track.dir),
    baseLength: r6(baseLength),
    height: height === null ? null : r6(height),
  };
}

/** Full geometric report from one compute() call. */
function report(C: Core, s: State, activeIndex?: number) {
  const g = C.compute(s, activeIndex);
  const degenerate = g.area < TOLERANCE;
  return {
    pegs: { A: pt(g.pegs[0]), B: pt(g.pegs[1]), C: pt(g.pegs[2]) },
    target: g.target.map(pt),
    area: r6(g.area),
    signedArea: r6(g.signedArea),
    initialArea: C.INITIAL_AREA,
    targetArea: g.targetArea,
    areaDifferenceFromTarget: r6(g.area - g.targetArea),
    sides: { AB: r6(g.sides[0]), BC: r6(g.sides[1]), CA: r6(g.sides[2]) },
    degenerate,
    invariantHolds: Math.abs(g.signedArea - C.INITIAL_AREA) < TOLERANCE,
    distanceToTarget: r6(g.distanceToTarget),
    matchesTarget: g.matchesTarget,
    track: g.track ? formatTrack(C, g.pegs, g.track) : null,
    showGrid: g.showGrid,
    moves: g.moves,
    note:
      "Three pegs start on the 3-by-3 right triangle (area 4.5). Sliding any peg parallel to the opposite side preserves both the base and the perpendicular height, locking the signed area at +4.5 so the 4-by-2 target triangle (area 4) is unreachable.",
  };
}

/** Check the area/signed-area invariant and the miss distances against the 4-by-2 target. */
function invariantReport(C: Core, s: State) {
  const g = C.compute(s);
  const signedAreaError = Math.abs(g.signedArea - C.INITIAL_AREA);
  const areaGapToTarget = Math.abs(g.area - g.targetArea);
  const targetSides = C.sideLengths(C.TARGET);
  // Target is (-1,0), (3,0), (3,2): sides are leg 4, leg 2, hypotenuse 2*sqrt(5).
  const [leg4, leg2, hyp] = targetSides;
  return {
    area: r6(g.area),
    signedArea: r6(g.signedArea),
    initialArea: C.INITIAL_AREA,
    targetArea: g.targetArea,
    signedAreaError: r6(signedAreaError),
    areaGapToTarget: r6(areaGapToTarget),
    tolerance: TOLERANCE,
    invariantHolds: signedAreaError < TOLERANCE,
    canReachTarget: areaGapToTarget < TOLERANCE,
    distanceToTarget: r6(g.distanceToTarget),
    matchesTarget: g.matchesTarget,
    twoPegMissDistances: {
      onLeg4: r6((2 * areaGapToTarget) / leg4),
      onLeg2: r6((2 * areaGapToTarget) / leg2),
      onHypotenuse: r6((2 * areaGapToTarget) / hyp),
    },
    note:
      "Because every legal slide preserves signed area, a configuration can reach the target triangle only if its area equals 4. From the starting area 4.5, placing two pegs on any side of the 4-by-2 target still leaves the third peg's parallel track short of the third corner by 0.25 (on leg 4), 0.5 (on leg 2), or 1/(2*sqrt(5)) ≈ 0.223607 (on the hypotenuse).",
  };
}

type SlideStep = { index: number; target: Pt };

function readSlideSteps(C: Core, args: Json): SlideStep[] {
  const hasSteps = "steps" in args;
  const hasSingle = "peg" in args || "target" in args;
  if (hasSteps && hasSingle) {
    throw new Error('pass either "steps" or "peg" + "target", not both');
  }
  if (hasSteps) {
    if (!Array.isArray(args.steps) || args.steps.length === 0 || args.steps.length > MAX_SLIDE_STEPS) {
      throw new Error(`argument "steps" must be an array of 1..${MAX_SLIDE_STEPS} moves`);
    }
    return args.steps.map((raw, idx) => {
      if (!isPlain(raw)) throw new Error(`steps[${idx}] must be an object { peg, target }`);
      exactFields(raw, ["peg", "target"], `steps[${idx}]`);
      return {
        index: readPegIndex(raw.peg, `steps[${idx}].peg`),
        target: readPoint(C, raw.target, `steps[${idx}].target`, false),
      };
    });
  }
  if (!("peg" in args) || !("target" in args)) {
    throw new Error('slide requires either "steps" or both "peg" and "target"');
  }
  return [
    {
      index: readPegIndex(args.peg, 'argument "peg"'),
      target: readPoint(C, args.target, 'argument "target"', false),
    },
  ];
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Inspect a Three Peg Invariant configuration on the [-9, 11] x [-8, 12] grid (y down) and report the triangle's area, signed area, side lengths, distance to the 4-by-2 target triangle, and optionally one peg's parallel track. Accepts optional pegs (three { x, y } points), showGrid (boolean), and activePeg (\"A\"|\"B\"|\"C\" or 0..2). Anything omitted starts from the opening 3-by-3 triangle.",
      args: '{ "activePeg": "A" }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["activePeg"]);
        const activeIndex = "activePeg" in args ? readPegIndex(args.activePeg, 'argument "activePeg"') : undefined;
        return report(C, s, activeIndex);
      },
    },
    slide: {
      describe:
        "Slide one peg (or a sequence of steps) along its parallel track using the real core's movePeg(), verifying that signed area stays invariant after every move. Pass either { peg, target } or { steps: [{ peg, target }, ...] }, plus optional starting pegs, showGrid, and clampToBoard (default true).",
      args: '{ "peg": "A", "target": { "x": 0, "y": 5 } }',
      run: (args) => {
        const C = core();
        let cur = stateFromArgs(C, args, ["peg", "target", "steps", "clampToBoard"]);
        let clampToBoard = true;
        if ("clampToBoard" in args) {
          if (typeof args.clampToBoard !== "boolean") {
            throw new Error('argument "clampToBoard" must be true or false');
          }
          clampToBoard = args.clampToBoard;
        }
        const steps = readSlideSteps(C, args);
        const startSignedArea = C.signedArea(cur.pegs);
        let maxSignedAreaDrift = 0;
        const trace = steps.map((step) => {
          const from = cur.pegs[step.index];
          const prevMoves = cur.moves;
          cur = C.movePeg(cur, step.index, step.target, clampToBoard);
          const to = cur.pegs[step.index];
          const sa = C.signedArea(cur.pegs);
          const drift = Math.abs(sa - startSignedArea);
          if (drift > maxSignedAreaDrift) maxSignedAreaDrift = drift;
          return {
            peg: PEG_NAMES[step.index],
            from: pt(from),
            to: pt(to),
            moved: cur.moves > prevMoves,
            area: r6(C.area(cur.pegs)),
            signedArea: r6(sa),
            signedAreaDrift: r6(drift),
          };
        });
        return {
          ...report(C, cur),
          clampToBoard,
          steps: trace,
          maxSignedAreaDrift: r6(maxSignedAreaDrift),
          invariantPreserved: maxSignedAreaDrift < TOLERANCE,
        };
      },
    },
    parallel_track: {
      describe:
        "Compute a peg's opposite base line, parallel track direction, base length and perpendicular height with the real core, and optionally project a target point onto that track. Accepts optional pegs, showGrid, peg (\"A\"|\"B\"|\"C\" or 0..2, default \"A\"), target ({ x, y }), and clampToBoard (default true).",
      args: '{ "peg": "C", "target": { "x": 8, "y": 3 } }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["peg", "target", "clampToBoard"]);
        const index = "peg" in args ? readPegIndex(args.peg, 'argument "peg"') : 0;
        let clampToBoard = true;
        if ("clampToBoard" in args) {
          if (typeof args.clampToBoard !== "boolean") {
            throw new Error('argument "clampToBoard" must be true or false');
          }
          clampToBoard = args.clampToBoard;
        }
        const track = C.parallelTrack(s.pegs, index);
        const formatted = formatTrack(C, s.pegs, track);
        let projected: Pt | null = null;
        if ("target" in args) {
          const targetPt = readPoint(C, args.target, 'argument "target"', false);
          projected = pt(C.projectOnTrack(s.pegs, index, targetPt, clampToBoard));
        }
        return {
          ...formatted,
          area: r6(C.area(s.pegs)),
          signedArea: r6(C.signedArea(s.pegs)),
          degenerate: formatted.height === null || C.area(s.pegs) < TOLERANCE,
          clampToBoard,
          projected,
          note:
            "Every point on the parallel track keeps the same opposite base and perpendicular height, so Area = (base * height) / 2 is constant along the whole line.",
        };
      },
    },
    invariant_check: {
      describe:
        "Verify the signed-area invariant (4.5 vs target 4) and report why the 4-by-2 target triangle cannot be reached, including the miss distance of the third peg when two pegs sit on any side of the target. Accepts optional pegs and showGrid.",
      args: "{}",
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        return invariantReport(C, s);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Peg Invariant state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Peg Invariant position");
  const opening = C.start();
  const openingPicture =
    s.moves === 0 &&
    s.showGrid === opening.showGrid &&
    s.pegs.every((p, i) => dist(p, opening.pegs[i]) < TOLERANCE);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    invariantCheck: invariantReport(C, s),
    note:
      "A puzzle demonstration with no win or loss. The saved pegs are rebuilt with the same core the page draws with; because every legal slide preserves signed area (+4.5), the 4-by-2 target triangle (area 4) can never be reached.",
  };
}
