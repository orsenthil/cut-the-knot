/*
 * run_game_logic actions and saved-position reader for Three Pieces Dissection.
 *
 * The real core is three-pieces-dissection/three-pieces-dissection-core.js
 * (global ThreePiecesDissectionCore), copied into src/generated/cores/ at build
 * time. Every number reported here comes from it, in board units of the page's
 * 440 x 320 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction (Vo Duc Dien's method for 2010 All-Russian Olympiad #8):
 * given triangle ABC with active vertex A (cycled by rotation 0..2), take the
 * midpoints E of AB and F of AC, make two parallel cuts E-E' and F-F' to line
 * BC controlled by Slant (-30..180 deg), and rotate the cut-off triangles
 * EBE' and FCF' by Angle (0..180 deg) around E and F. When E' and F' both lie
 * on segment BC, rotating by 180 degrees assembles a parallelogram E'F'F''E''
 * of the same area as ABC. It is a rhombus iff |EE'| = |FF'| = |EF|/2 = a/4
 * (equivalently |EE'| + |FF'| = |E'F'|), which exists iff the A-altitude h
 * satisfies h <= a/2 (Hubert Shutrick's condition: 2 sin B sin C <= sin A).
 * The opening 81.5 / 64.5 / 34 degree triangle is Bogomolny's counterexample:
 * the Olympiad median premise holds at all three vertices yet h > side/2 at all
 * three, so Dien's two-parallel-cuts method cannot produce a rhombus from any
 * corner.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Flags = {
  showNames: boolean;
  showInfo: boolean;
  showHint: boolean;
};
type State = {
  V: Pt[];
  rotation: number;
  angle: number;
  slant: number;
} & Flags;
type Solution = {
  Fs: Pt;
  Es: Pt;
  slantDeg: number;
  inside: boolean;
};
type Computed = {
  valid: boolean;
  orient?: number;
  A: Pt;
  B: Pt;
  C: Pt;
  M?: Pt;
  E?: Pt;
  F?: Pt;
  X?: Pt;
  G?: Pt | null;
  Es?: Pt | null;
  Fs?: Pt | null;
  Bm?: Pt;
  Cm?: Pt;
  Em?: Pt | null;
  Fm?: Pt | null;
  sides?: { a: number; b: number; c: number };
  medians?: { A: number; B: number; C: number };
  medianOk?: { A: boolean; B: boolean; C: boolean };
  angles?: { A: number; B: number; C: number };
  isAcute?: boolean;
  area?: number;
  h?: number;
  halfA?: number;
  shutrickLhs?: number;
  shutrickRhs?: number;
  dEEs?: number;
  dFFs?: number;
  dEsFs?: number;
  good: boolean;
  doFill: boolean;
  finished: boolean;
  circleE?: Circle;
  circleF?: Circle;
  bMoving?: Pt[] | null;
  cMoving?: Pt[] | null;
  pentagon?: Pt[] | null;
  solutions: Solution[];
  validSolutions?: Solution[];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  GOOD_TOL: number;
  ANGLE_MIN: number;
  ANGLE_MAX: number;
  ANGLE_INIT: number;
  SLANT_MIN: number;
  SLANT_MAX: number;
  SLANT_INIT: number;
  start(options?: Partial<State>): State;
  withVertex(state: State, index: number, p: Pt): State;
  rotateVertices(state: State): State;
  withAngle(state: State, angle: number): State;
  withSlant(state: State, slant: number): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  activeVertices(state: State): { A: Pt; B: Pt; C: Pt };
  compute(state: State): Computed;
};

const MARGIN = 16;
const CORNERS = ["A", "B", "C"] as const;
const VERTEX_NAMES = ["V0", "V1", "V2"] as const;
const FLAGS = ["showNames", "showInfo", "showHint"] as const;
const ARG_KEYS = [...CORNERS, "rotation", "angle", "slant", ...FLAGS] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreePiecesDissectionCore: Core }>)["three-pieces-dissection"]
    .ThreePiecesDissectionCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number | undefined): number | null => (typeof v === "number" && Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null | undefined): Pt | null => (p == null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null | undefined): { center: Pt | null; radius: number } | null =>
  (c == null ? null : { center: pt(c.center), radius: r6(c.radius) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

function diagonalAngleDeg(p1: Pt, p2: Pt, q1: Pt, q2: Pt): number | null {
  const ux = p2.x - p1.x;
  const uy = p2.y - p1.y;
  const vx = q2.x - q1.x;
  const vy = q2.y - q1.y;
  const nu = Math.hypot(ux, uy);
  const nv = Math.hypot(vx, vy);
  if (nu < 1e-12 || nv < 1e-12) return null;
  const cos = Math.min(1, Math.max(0, Math.abs(ux * vx + uy * vy) / (nu * nv)));
  return r6((Math.acos(cos) * 180) / Math.PI);
}

/** Points on the page's 440 x 320 board stay inside the 16-unit margin. */
function readPoint(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const minX = MARGIN;
  const maxX = C.WIDTH - MARGIN;
  const minY = MARGIN;
  const maxY = C.HEIGHT - MARGIN;
  if (
    typeof x !== "number" || typeof y !== "number" ||
    !Number.isFinite(x) || !Number.isFinite(y) ||
    x < minX || x > maxX || y < minY || y > maxY
  ) {
    throw new Error(`${label} must be {x,y} with x in ${minX}..${maxX} and y in ${minY}..${maxY}`);
  }
  return { x, y };
}

function readRotation(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 2) {
    throw new Error(`${label} must be an integer in 0..2`);
  }
  return value;
}

function readAngle(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < C.ANGLE_MIN || value > C.ANGLE_MAX) {
    throw new Error(`${label} must be an integer in ${C.ANGLE_MIN}..${C.ANGLE_MAX}`);
  }
  return value;
}

function readSlant(C: Core, value: unknown, label: string, requireInteger: boolean): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    (requireInteger && !Number.isInteger(value)) ||
    value < C.SLANT_MIN ||
    value > C.SLANT_MAX
  ) {
    const kind = requireInteger ? "an integer" : "a number";
    throw new Error(`${label} must be ${kind} in ${C.SLANT_MIN}..${C.SLANT_MAX}`);
  }
  return value;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's saved state through start(), enforcing exact bounds and field names. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V", "rotation", "angle", "slant", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three points`);
  }
  const V: Pt[] = [
    readPoint(C, source.V[0], `${label} V[0]`),
    readPoint(C, source.V[1], `${label} V[1]`),
    readPoint(C, source.V[2], `${label} V[2]`),
  ];
  const rotation = readRotation(source.rotation, `${label} rotation`);
  const angle = readAngle(C, source.angle, `${label} angle`);
  const slant = readSlant(C, source.slant, `${label} slant`, true);
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
  }
  return C.start({
    V,
    rotation,
    angle,
    slant,
    showNames: source.showNames as boolean,
    showInfo: source.showInfo as boolean,
    showHint: source.showHint as boolean,
  });
}

/** Tool arguments start from the opening counterexample triangle; any vertex, rotation, angle, slant or flag may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(ARG_KEYS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  const opening = C.start();
  const V: Pt[] = opening.V.map((p) => ({ x: p.x, y: p.y }));
  for (let i = 0; i < 3; i++) {
    const name = CORNERS[i];
    if (name in args) V[i] = readPoint(C, args[name], `argument "${name}"`);
  }
  const rotation = "rotation" in args ? readRotation(args.rotation, 'argument "rotation"') : opening.rotation;
  const angle = "angle" in args ? readAngle(C, args.angle, 'argument "angle"') : opening.angle;
  const slant = "slant" in args ? readSlant(C, args.slant, 'argument "slant"', false) : opening.slant;
  const flags: Flags = {
    showNames: opening.showNames,
    showInfo: opening.showInfo,
    showHint: opening.showHint,
  };
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      flags[flag] = args[flag] as boolean;
    }
  }
  return C.start({ V, rotation, angle, slant, ...flags });
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showInfo: s.showInfo,
    showHint: s.showHint,
  };
}

function roundSolution(sol: Solution) {
  return {
    Es: pt(sol.Es),
    Fs: pt(sol.Fs),
    slantDeg: r6(sol.slantDeg),
    inside: sol.inside,
  };
}

/** The whole picture from one compute(); null fields mean collinear vertices or parallel cuts. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const vertices = { V0: pt(s.V[0]), V1: pt(s.V[1]), V2: pt(s.V[2]) };
  const activeCorners = { A: pt(g.A), B: pt(g.B), C: pt(g.C) };
  if (!g.valid) {
    return {
      valid: false,
      vertices,
      rotation: s.rotation,
      activeCorners,
      angle: s.angle,
      slant: r6(s.slant),
      midpoints: null,
      cuts: null,
      rotatedPoints: null,
      sides: null,
      anglesDeg: null,
      isAcute: false,
      medians: null,
      medianBetweenAdjacentSides: null,
      altitude: null,
      shutrickCondition: null,
      rhombusCut: false,
      cutsOnBase: false,
      finished: false,
      assembled: false,
      assembledRhombus: false,
      validSolutionCount: 0,
      hintCircles: null,
      shown: shownFlags(s),
      note: "The three vertices are collinear (degenerate triangle), so no dissection can be constructed.",
    };
  }
  const h = g.h!;
  const halfA = g.halfA!;
  const shutrickLhs = g.shutrickLhs!;
  const shutrickRhs = g.shutrickRhs!;
  const validSolutions = g.validSolutions ?? [];
  return {
    valid: true,
    vertices,
    rotation: s.rotation,
    activeCorners,
    angle: s.angle,
    slant: r6(s.slant),
    midpoints: { M: pt(g.M), E: pt(g.E), F: pt(g.F), X: pt(g.X) },
    cuts: {
      Es: pt(g.Es),
      Fs: pt(g.Fs),
      G: pt(g.G),
      dEEs: optNum(g.dEEs),
      dFFs: optNum(g.dFFs),
      dEsFs: optNum(g.dEsFs),
      insideBC: g.doFill,
    },
    rotatedPoints: {
      Bm: pt(g.Bm),
      Cm: pt(g.Cm),
      Em: pt(g.Em),
      Fm: pt(g.Fm),
    },
    sides: { a: r6(g.sides!.a), b: r6(g.sides!.b), c: r6(g.sides!.c) },
    anglesDeg: { A: r6(g.angles!.A), B: r6(g.angles!.B), C: r6(g.angles!.C) },
    isAcute: Boolean(g.isAcute),
    medians: { A: r6(g.medians!.A), B: r6(g.medians!.B), C: r6(g.medians!.C) },
    medianBetweenAdjacentSides: {
      A: g.medianOk!.A,
      B: g.medianOk!.B,
      C: g.medianOk!.C,
    },
    altitude: {
      h: r6(h),
      halfBase: r6(halfA),
      meetsCondition: h <= halfA + 1e-6,
    },
    shutrickCondition: {
      lhs_2sinBsinC: r6(shutrickLhs),
      rhs_sinA: r6(shutrickRhs),
      holds: shutrickLhs <= shutrickRhs + 1e-9,
    },
    rhombusCut: g.good,
    cutsOnBase: g.doFill,
    finished: g.finished,
    assembled: g.doFill && s.angle === 180,
    assembledRhombus: g.finished && s.angle === 180,
    validSolutionCount: validSolutions.length,
    hintCircles: {
      E: circle(g.circleE),
      F: circle(g.circleF),
    },
    shown: shownFlags(s),
    note:
      "Two parallel cuts E-E' and F-F' from the midpoints of AB and AC meet line BC at slant deg. When both E' and F' lie on segment BC, rotating by 180 degrees assembles parallelogram E'F'F''E'', which is a rhombus iff |EE'| + |FF'| = |E'F'|.",
  };
}

/** Check the rhombus condition, exact cut solutions, and assembled quadrilateral at the active vertex. */
function rhombusCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      valid: false,
      note: "The triangle is degenerate, so no rhombus cut or altitude condition can be evaluated.",
    };
  }
  const h = g.h!;
  const halfA = g.halfA!;
  const shutrickLhs = g.shutrickLhs!;
  const shutrickRhs = g.shutrickRhs!;
  const discrepancy =
    typeof g.dEEs === "number" && Number.isFinite(g.dEEs) &&
    typeof g.dFFs === "number" && Number.isFinite(g.dFFs) &&
    typeof g.dEsFs === "number" && Number.isFinite(g.dEsFs)
      ? r6(Math.abs(g.dEEs + g.dFFs - g.dEsFs))
      : null;

  const assembled = g.doFill && s.angle === 180 && Boolean(g.Es && g.Fs && g.Em && g.Fm);
  let quadrilateral: {
    corners: { Es: Pt | null; Fs: Pt | null; Fm: Pt | null; Em: Pt | null };
    sideLengths: { EsFs: number; FsFm: number; FmEm: number; EmEs: number };
    diagonalAngleDeg: number | null;
  } | null = null;
  if (assembled && g.Es && g.Fs && g.Em && g.Fm) {
    quadrilateral = {
      corners: { Es: pt(g.Es), Fs: pt(g.Fs), Fm: pt(g.Fm), Em: pt(g.Em) },
      sideLengths: {
        EsFs: r6(dist(g.Es, g.Fs)),
        FsFm: r6(dist(g.Fs, g.Fm)),
        FmEm: r6(dist(g.Fm, g.Em)),
        EmEs: r6(dist(g.Em, g.Es)),
      },
      diagonalAngleDeg: diagonalAngleDeg(g.Es, g.Fm, g.Fs, g.Em),
    };
  }

  const solutions = g.solutions.map(roundSolution);
  const validSolutions = (g.validSolutions ?? []).map(roundSolution);
  return {
    valid: true,
    rotation: s.rotation,
    angle: s.angle,
    slant: r6(s.slant),
    h: r6(h),
    halfBase: r6(halfA),
    hLeHalfBase: h <= halfA + 1e-6,
    shutrickLhs: r6(shutrickLhs),
    shutrickRhs: r6(shutrickRhs),
    shutrickHolds: shutrickLhs <= shutrickRhs + 1e-9,
    dEEs: optNum(g.dEEs),
    dFFs: optNum(g.dFFs),
    dEsFs: optNum(g.dEsFs),
    rhombusDiscrepancy: discrepancy,
    tolerance: C.GOOD_TOL,
    isRhombusCut: g.good,
    cutsOnBase: g.doFill,
    finished: g.finished,
    assembled,
    assembledRhombus: g.finished && s.angle === 180,
    quadrilateral,
    solutions,
    validSolutions,
    note:
      "A rhombus cut exists at the active vertex iff the hint circles of radius a/4 centred at E and F reach segment BC (requiring h <= a/2). At angle = 180 degrees, the assembled parallelogram is a rhombus iff all four sides equal a/2 and its diagonals meet at 90 degrees.",
  };
}

/** Check Dien's altitude/Shutrick condition and Olympiad median premise across all three vertex rotations. */
function allVerticesCheck(C: Core, s: State) {
  const g0 = C.compute(s);
  if (!g0.valid) {
    return {
      valid: false,
      isAcute: false,
      olympiadPremiseAtAllVertices: false,
      worksAtAnyVertex: false,
      workingRotations: [] as number[],
      isCounterexample: false,
      rotations: [],
      note: "The triangle is degenerate, so no vertex rotations can be evaluated.",
    };
  }
  const rotations = [0, 1, 2].map((rot) => {
    const gr = C.compute(C.start({ ...s, rotation: rot }));
    const validSols = gr.validSolutions ?? [];
    return {
      rotation: rot,
      activeVertex: VERTEX_NAMES[rot],
      angleDeg: r6(gr.angles!.A),
      baseLength: r6(gr.sides!.a),
      halfBase: r6(gr.halfA!),
      altitude: r6(gr.h!),
      hLeHalfBase: gr.h! <= gr.halfA! + 1e-6,
      shutrickLhs: r6(gr.shutrickLhs!),
      shutrickRhs: r6(gr.shutrickRhs!),
      shutrickHolds: gr.shutrickLhs! <= gr.shutrickRhs! + 1e-9,
      medianBetweenAdjacentSides: gr.medianOk!.A,
      validSolutionCount: validSols.length,
      validSlantAnglesDeg: validSols.map((sol) => r6(sol.slantDeg)),
    };
  });
  const isAcute = Boolean(g0.isAcute);
  const olympiadPremiseAtAllVertices = rotations.every((r) => r.medianBetweenAdjacentSides);
  const workingRotations = rotations.filter((r) => r.validSolutionCount > 0).map((r) => r.rotation);
  const worksAtAnyVertex = workingRotations.length > 0;
  const isCounterexample = isAcute && olympiadPremiseAtAllVertices && !worksAtAnyVertex;
  return {
    valid: true,
    isAcute,
    olympiadPremiseAtAllVertices,
    worksAtAnyVertex,
    workingRotations,
    isCounterexample,
    rotations,
    note:
      "Tests each corner V0, V1, V2 as the active vertex A. Bogomolny's opening 81.5 / 64.5 / 34 degree triangle is acute and satisfies the Olympiad median premise at all three corners, yet h > base/2 at all three, so Dien's two-parallel-cuts construction fails everywhere.",
  };
}

/** Find and assemble an exact rhombus dissection at the active vertex (if one exists). */
function solveRhombus(C: Core, s: State) {
  const g0 = C.compute(s);
  if (!g0.valid) {
    return {
      valid: false,
      found: false,
      note: "The triangle is degenerate, so no rhombus dissection exists.",
    };
  }
  const validSols = g0.validSolutions ?? [];
  if (validSols.length === 0) {
    return {
      valid: true,
      found: false,
      rotation: s.rotation,
      h: r6(g0.h!),
      halfBase: r6(g0.halfA!),
      hLeHalfBase: g0.h! <= g0.halfA! + 1e-6,
      note:
        g0.h! > g0.halfA! + 1e-6
          ? "No rhombus cut exists from this corner because altitude h exceeds half-base a/2 (the hint circles miss line BC)."
          : "The hint circles meet line BC, but no cut pair lands with both E' and F' inside segment BC.",
    };
  }
  const exactSolutions = validSols.map((sol) => {
    const exactState = C.start({ ...s, angle: 180, slant: sol.slantDeg });
    const exactCheck = rhombusCheck(C, exactState);
    const sliderSlant = Math.max(C.SLANT_MIN, Math.min(C.SLANT_MAX, Math.round(sol.slantDeg)));
    const sliderState = C.start({ ...s, angle: 180, slant: sliderSlant });
    const sliderG = C.compute(sliderState);
    return {
      slantDeg: r6(sol.slantDeg),
      nearestIntegerSlant: sliderSlant,
      sliderMeetsTolerance: sliderG.finished,
      Es: pt(sol.Es),
      Fs: pt(sol.Fs),
      assembledRhombus: exactCheck.assembledRhombus,
      rhombusDiscrepancy: exactCheck.rhombusDiscrepancy,
      quadrilateral: exactCheck.quadrilateral,
    };
  });
  return {
    valid: true,
    found: true,
    rotation: s.rotation,
    h: r6(g0.h!),
    halfBase: r6(g0.halfA!),
    count: exactSolutions.length,
    solutions: exactSolutions,
    note:
      "Each solution gives an exact slant angle that places E' and F' on the hint circles inside segment BC and assembles a rhombus at angle = 180 degrees, along with whether the nearest integer slider value falls within GOOD_TOL.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Evaluate Three Pieces Dissection on the 440 by 320 board (y down) and report the active vertices A, B, C, midpoints, parallel cuts E-E' and F-F', rotated corners, altitude h vs a/2, Shutrick's condition, and whether a rhombus is formed. Accepts optional A, B, C ({x,y} inside 16..424 x 16..304), rotation (0..2), angle (0..180), slant (-30..180), and showNames/showInfo/showHint booleans. Anything omitted is as the page opens.",
      args: '{ "angle": 180, "slant": 60 }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    rhombus_check: {
      describe:
        "Check Dien's rhombus condition at the active vertex with the real core: compare altitude h to a/2, test Shutrick's 2 sin B sin C <= sin A, list all exact rhombus cut solutions, measure |EE'| + |FF'| - |E'F'| for the current slant, and (at angle = 180) measure the assembled quadrilateral's side lengths and diagonal angle. Accepts the same arguments as picture.",
      args: '{ "A": { "x": 180, "y": 140 }, "B": { "x": 60, "y": 260 }, "C": { "x": 380, "y": 260 }, "angle": 180, "slant": 100 }',
      run: (args) => {
        const C = core();
        return rhombusCheck(C, stateFromArgs(C, args));
      },
    },
    all_vertices: {
      describe:
        "Test all three vertex rotations (V0, V1, V2 as active corner A) to compare altitude h against half-base a/2, check Shutrick's inequality and the Olympiad median premise at every corner, and determine whether the triangle is a counterexample where Dien's two-parallel-cuts construction fails from all three vertices. Accepts the same A, B, C and flag arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return allVerticesCheck(C, stateFromArgs(C, args));
      },
    },
    solve_rhombus: {
      describe:
        "Find every exact rhombus-producing cut slant at the active vertex and assemble each one at angle = 180 degrees with the real core, reporting the four rhombus corners, equal side lengths, 90-degree diagonal angle, and whether the nearest integer slider slant meets GOOD_TOL. Accepts the same A, B, C and rotation arguments as picture.",
      args: '{ "A": { "x": 180, "y": 140 }, "B": { "x": 60, "y": 260 }, "C": { "x": 380, "y": 260 } }',
      run: (args) => {
        const C = core();
        return solveRhombus(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Pieces Dissection state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Pieces Dissection position");
  const opening = C.start();
  const openingPicture =
    s.V.every((p, i) => p.x === opening.V[i].x && p.y === opening.V[i].y) &&
    s.rotation === opening.rotation &&
    s.angle === opening.angle &&
    s.slant === opening.slant &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    rhombusCheck: rhombusCheck(C, s),
    allVertices: allVerticesCheck(C, s),
    note:
      "A geometry exploration with no win or loss. Parallel cuts from midpoints E and F to side BC rotate by 180 degrees to form a parallelogram, which becomes a rhombus iff |EE'| + |FF'| = |E'F'| (requiring altitude h <= a/2). On Bogomolny's opening 81.5 / 64.5 / 34 degree triangle, h > side/2 at all three vertices.",
  };
}
