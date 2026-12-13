/*
 * run_game_logic actions and saved-position reader for the Möbius Strip Viewer.
 *
 * The band is parametric: with R = 1, H half turns, N patches along the strip,
 * M across it and width L, point (i, j) sits at
 *
 *   phi = 2*pi*i/N,  t = pi*H*i/N,  u = (L/M)*j - L/2
 *   (x, y, z) = ((R/2 + u sin t) cos phi, (R/2 + u sin t) sin phi, u cos t)
 *
 * (the core's own formula, with R = 1). H = 0 closes the strip into a plain
 * cylinder; odd H glues the last ring to the first upside down, which is the
 * Möbius band (one side, one boundary loop that runs twice round, a double
 * cover of the centre circle); even H keeps the rows in order (two sides, two
 * loops). That seam flip is the whole of one-sidedness. After gluing there are
 * V = N(M+1) vertices, E = 2NM + N edges and F = NM patches, so V - E + F = 0,
 * and the 2N boundary edges form one loop of 2N (odd H) or two loops of N.
 *
 * Everything is computed with the game's real core
 * (view-p/view-p-core.js, copied into src/generated/cores/ at build time as
 * cores["view-p"]). Board units: x to the right, y downwards, the page's view
 * is 480 x 400. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt3 = [number, number, number];
type Pt2 = [number, number];
type Mat3 = number[][];
type Range = { min: number; max: number; step?: number };
type Options = { H: number; N: number; M: number; L: number };
type Surface = { points: Pt3[]; faces: number[][]; normals: Pt3[]; options: Options };
type SceneFace = {
  index: number;
  face: number[];
  polygon: Pt2[];
  depth: number;
  turn: number;
  brightness: number;
};
type SceneData = {
  points: Pt3[];
  normals: Pt3[];
  projected: Pt2[];
  faces: SceneFace[];
  light: Pt3;
};
type Boundary = { edges: number; loops: number[] };
type Euler = { V: number; E: number; F: number; chi: number };

interface ViewPCoreType {
  R: number;
  EYE: number;
  SIZE_FACTOR: number;
  LIGHT: number[];
  RANGES: { H: Range; N: Range; M: Range; L: Range; sizeFactor: Range };
  DEFAULTS: Options;
  clamp(v: number, lo: number, hi: number): number;
  options(input?: Json | Options): Options;
  surface(input?: Json | Options): Surface;
  identity(): Mat3;
  matMul(a: Mat3, b: Mat3): Mat3;
  rotationMatrix(angles: number[]): Mat3;
  rotateVector(v: Pt3, m: Mat3): Pt3;
  rotatePoints(points: Pt3[], m: Mat3): Pt3[];
  normalize3(v: Pt3): Pt3;
  light(): Pt3;
  project(points: Pt3[], view?: { width?: number; height?: number }, sizeFactor?: number): Pt2[];
  faceNormalZ(polygon: Pt2[]): number;
  scene(surf: Surface, matrix?: Mat3, view?: { width?: number; height?: number }, sizeFactor?: number): SceneData;
  sortOrder(scene: SceneData): number[];
  contains(polygon: Pt2[], p: { x: number; y: number }): boolean;
  pick(scene: SceneData, order: number[], p: { x: number; y: number }, hidden?: number[]): number;
  toggleHidden(hidden: number[], index: number): number[];
  seamRow(H: number, M: number, j: number): number;
  oneSided(H: number): boolean;
  boundary(surf: Surface): Boundary;
  euler(surf: Surface): Euler;
  area(points: Pt3[], face: number[]): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ViewPCoreType => {
  const entry = (cores as unknown as Record<string, { ViewPCore: ViewPCoreType } | undefined>)["view-p"];
  if (!entry?.ViewPCore) {
    throw new Error(
      'the generated cores have no "view-p" entry yet: add ' +
      '"view-p/view-p-core.js": ["ViewPCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ViewPCore;
};

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;

const NOTE =
  "Board units: x to the right, y downwards, the page's view is 480 x 400. H is the number of half turns, N the patches along the strip, M across it and L the width; the applet's ranges are H 0..10, N 5..200, M 1..10, L 0.1..3. " +
  "Odd H glues the last ring to the first upside down (one side, one boundary loop of 2N edges); even H glues row j to row j (two sides, two loops of N). " +
  "After gluing V = N(M+1), E = 2NM + N and F = NM, so V - E + F = 0; the core's points array also keeps one unused pivot at the origin.";

const PICK_NOTE =
  "The click is in board units on the 480 x 400 view. The core projects the rotated band with the eye at distance 3 and sorts patches farthest first; pick takes the nearest hidden patch under the point if one is there (a second click brings it back), else the nearest visible one. " +
  "turn is the sign of the projected face's normal z and brightness the dot of its normal with the fixed light, so the two sides of the band never share a shade at once.";

const POSITION_NOTE =
  "An exploration with no win or loss. H, N, M and L are checked against the applet's ranges, and the band's counts, boundary loops and Euler characteristic are read from the core's surface; mode, generators, transparent, zoom, hidden, spin and matrix are the page's saved view controls (matrix is the 3x3 rotation, row by row). " +
  NOTE;

/** H, N, M and L from the arguments, validated against the applet's ranges. */
function bandOptions(C: ViewPCoreType, args: Json): Options {
  const intArg = (key: "H" | "N" | "M"): number => {
    if (args[key] === undefined || args[key] === null) return C.DEFAULTS[key];
    const v = num(args, key);
    const r = C.RANGES[key];
    if (!Number.isInteger(v) || v < r.min || v > r.max) {
      throw new Error(`argument "${key}" must be an integer from ${r.min} to ${r.max}, got ${JSON.stringify(args[key])}`);
    }
    return v;
  };
  const H = intArg("H");
  const N = intArg("N");
  const M = intArg("M");
  const lr = C.RANGES.L;
  const L = args.L === undefined || args.L === null ? C.DEFAULTS.L : num(args, "L");
  if (L < lr.min || L > lr.max) {
    throw new Error(`argument "L" must be a number from ${lr.min} to ${lr.max}, got ${JSON.stringify(args.L)}`);
  }
  return C.options({ H, N, M, L });
}

/** The band's core reading: patches, sides, boundary loops, seam and V/E/F. */
function bandSummary(C: ViewPCoreType, o: Options): Json {
  const surf = C.surface(o);
  const b = C.boundary(surf);
  const e = C.euler(surf);
  const one = C.oneSided(o.H);
  return {
    options: o,
    patches: o.N * o.M,
    oneSided: one,
    sides: one ? 1 : 2,
    orientable: !one,
    boundaryLoops: b.loops.length,
    boundaryLoopLengths: b.loops,
    boundaryEdges: b.edges,
    seamRows: Array.from({ length: o.M }, (_, j) => C.seamRow(o.H, o.M, j)),
    euler: e,
    chi: e.chi,
  };
}

/** The 3x3 rotation: `angles` (Rx, Ry, Rz) or the page's saved flat `matrix`. */
function matrixArg(C: ViewPCoreType, args: Json): Mat3 {
  const raw = args.matrix;
  if (raw !== undefined && raw !== null) {
    if (!Array.isArray(raw) || raw.length !== 9 || !raw.every(finite)) {
      throw new Error(`argument "matrix" must be 9 finite numbers, the 3x3 rotation row by row, got ${JSON.stringify(raw)}`);
    }
    return [raw.slice(0, 3) as number[], raw.slice(3, 6) as number[], raw.slice(6, 9) as number[]];
  }
  const angles = args.angles;
  if (angles === undefined || angles === null) return C.rotationMatrix([0.9, -0.5, 0]);
  if (!Array.isArray(angles) || angles.length !== 3 || !angles.every(finite)) {
    throw new Error(`argument "angles" must be 3 finite numbers (Rx, Ry, Rz), got ${JSON.stringify(angles)}`);
  }
  return C.rotationMatrix(angles as number[]);
}

/** Patch indices already removed, each a real patch of this band. */
function hiddenArg(args: Json, o: Options): number[] {
  const raw = args.hidden;
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new Error(`argument "hidden" must be an array of patch indices, got ${JSON.stringify(raw)}`);
  const patches = o.N * o.M;
  return raw.map((v, i) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n >= patches) {
      throw new Error(`hidden[${i}] must be a patch index from 0 to ${patches - 1}, got ${JSON.stringify(v)}`);
    }
    return n;
  });
}

export function actions(): GameActions {
  return {
    band: {
      describe:
        "Build the band from H half turns, N patches along, M across and width L (all optional, in the applet's ranges), and read it with the core: the number of patches, whether it has one side, the boundary loops and their lengths, how the last ring is glued to the first, and the vertex, edge and face counts with the Euler characteristic.",
      args: '{ "H": 1, "N": 25, "M": 3, "L": 0.5 }',
      run: (args) => {
        const C = core();
        return { ...bandSummary(C, bandOptions(C, args)), note: NOTE };
      },
    },

    pick_patch: {
      describe:
        "Pick the patch under a click at board x, y on the 480 x 400 canvas, with the same depth-sorted ray test as the page: build the band, rotate it by Rx·Ry·Rz (`angles`, or give the page's saved 3x3 `matrix` as 9 row-major numbers), project it at `zoom`, and return the picked patch with its depth, turn, brightness and area. `hidden` lists patches already removed; picking a hidden one brings it back, so hiddenAfter is the new list.",
      args: '{ "H": 1, "N": 25, "M": 3, "L": 0.5, "angles": [0.9, -0.5, 0], "zoom": 0.3, "x": 300, "y": 196, "hidden": [] }',
      run: (args) => {
        const C = core();
        const o = bandOptions(C, args);
        const surf = C.surface(o);
        const matrix = matrixArg(C, args);
        const zr = C.RANGES.sizeFactor;
        const zoom = args.zoom === undefined || args.zoom === null ? C.SIZE_FACTOR : num(args, "zoom");
        if (zoom < zr.min || zoom > zr.max) {
          throw new Error(`argument "zoom" must be a number from ${zr.min} to ${zr.max}, got ${JSON.stringify(args.zoom)}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const hidden = hiddenArg(args, o);
        const sc = C.scene(surf, matrix, { width: 480, height: 400 }, zoom);
        const order = C.sortOrder(sc);
        const k = C.pick(sc, order, { x, y }, hidden);
        const face = k >= 0 ? sc.faces[k] : null;
        return {
          options: o,
          click: { x, y },
          zoom: r4(zoom),
          hiddenBefore: hidden,
          picked: k,
          pickedPatch: face
            ? {
                index: k,
                face: face.face,
                depth: r4(face.depth),
                turn: face.turn,
                brightness: r4(face.brightness),
                area: r4(C.area(surf.points, face.face)),
              }
            : null,
          hiddenAfter: k >= 0 ? C.toggleHidden(hidden, k) : hidden,
          note: PICK_NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Möbius Strip Viewer state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Möbius Strip Viewer position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Möbius Strip Viewer position: ${why}`);
  };

  const intField = (key: "H" | "N" | "M"): number => {
    const v = state[key];
    const r = C.RANGES[key];
    return finite(v) && Number.isInteger(v) && v >= r.min && v <= r.max
      ? v
      : bad(`"${key}" must be an integer from ${r.min} to ${r.max}, got ${JSON.stringify(v)}`);
  };
  const H = intField("H");
  const N = intField("N");
  const M = intField("M");
  const lr = C.RANGES.L;
  const L = finite(state.L) && state.L >= lr.min && state.L <= lr.max
    ? state.L
    : bad(`"L" must be a number from ${lr.min} to ${lr.max}, got ${JSON.stringify(state.L)}`);

  const mode = state.mode;
  if (mode !== "frame" && mode !== "solid") bad(`"mode" must be "frame" or "solid", got ${JSON.stringify(mode)}`);
  const boolField = (key: string): boolean => {
    const v = state[key];
    return typeof v === "boolean" ? v : bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
  };
  const generators = boolField("generators");
  const transparent = boolField("transparent");

  const zr = C.RANGES.sizeFactor;
  const zoom = finite(state.zoom) && state.zoom >= zr.min && state.zoom <= zr.max
    ? state.zoom
    : bad(`"zoom" must be a number from ${zr.min} to ${zr.max}, got ${JSON.stringify(state.zoom)}`);

  const patches = N * M;
  const hidden = state.hidden;
  if (!finite(hidden) || !Number.isInteger(hidden) || hidden < 0 || hidden > patches) {
    bad(`"hidden" must be a count from 0 to ${patches}, got ${JSON.stringify(hidden)}`);
  }

  const spin = state.spin;
  if (!Array.isArray(spin) || spin.length !== 3 || !spin.every(finite)) {
    bad(`"spin" must be 3 finite numbers, got ${JSON.stringify(spin)}`);
  }
  const matrix = state.matrix;
  if (!Array.isArray(matrix) || matrix.length !== 9 || !matrix.every(finite)) {
    bad(`"matrix" must be 9 finite numbers, the 3x3 rotation row by row, got ${JSON.stringify(matrix)}`);
  }

  const o = C.options({ H, N, M, L });
  return {
    valid: true,
    ...bandSummary(C, o),
    view: {
      mode,
      generators,
      transparent,
      zoom: r4(zoom),
      hidden,
      spin: (spin as number[]).map(r4),
      matrix: (matrix as number[]).map(r4),
    },
    result: null,
    finished: null,
    note: POSITION_NOTE,
  };
}
