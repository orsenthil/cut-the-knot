/*
 * run_game_logic actions and saved-position reader for Stereo.
 * Real core: stereo/stereo-core.js -> src/generated/cores/ at build time; the
 * depth maps, the separations, the dot links and the dots themselves all come
 * from StereoCore. This file validates, reports and counts. See _shared.ts for
 * the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Start = { shape: string; pixelSize: number; pixelShape: string; side: number; seed: number; explored: boolean };
type Core = {
  SHAPES: string[]; LABELS: string[]; MIN_PIXEL: number; MAX_PIXEL: number; DEFAULT_SIDE: number; E: number; MU: number;
  start(o?: Record<string, unknown>): Start;
  gridSize(s: Start): number;
  separationPx(z: number): number;
  separation(z: number, ps: number): number;
  depthMap(shape: string, n: number): number[][];
  linkRow(n: number, ps: number, depth: (x: number) => number): number[];
  picture(s: Start): number[][];
  describe(s: Start): string;
};
const core = (): Core => (cores as unknown as Record<string, { StereoCore: Core }>)["stereo"].StereoCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;

const MIN_SIDE = 50, MAX_SIDE = 600, MAX_SEED = 4294967295;

function int(v: number, lo: number, hi: number, label: string): number {
  if (!Number.isInteger(v) || v < lo || v > hi) throw new Error(`${label} must be a whole number from ${lo} to ${hi}`);
  return v;
}
function oneOf(v: unknown, list: string[], label: string): string {
  if (typeof v !== "string" || !list.includes(v)) throw new Error(`${label} must be one of ${list.join(", ")}`);
  return v;
}

/** A picture from action arguments: the opening one with shape, pixelSize, pixelShape, side, seed replaced. */
function picture(C: Core, a: Json): Start {
  const s = C.start();
  if (a.shape != null) s.shape = oneOf(a.shape, C.SHAPES, 'argument "shape"');
  s.pixelSize = int(num(a, "pixelSize", s.pixelSize), C.MIN_PIXEL, C.MAX_PIXEL, 'argument "pixelSize"');
  if (a.pixelShape != null) s.pixelShape = oneOf(a.pixelShape, ["circle", "square"], 'argument "pixelShape"');
  s.side = int(num(a, "side", s.side), MIN_SIDE, MAX_SIDE, 'argument "side"');
  s.seed = int(num(a, "seed", s.seed), 0, MAX_SEED, 'argument "seed"');
  return s;
}

/** Counts from the depth map: how much of the picture is near, far, or in between. */
function depthFacts(C: Core, s: Start) {
  const n = C.gridSize(s), map = C.depthMap(s.shape, n);
  let near = 0, far = 0, between = 0, sum = 0;
  for (const col of map) for (const z of col) {
    sum += z;
    if (z === 1) near++; else if (z === 0) far++; else between++;
  }
  const total = n * n;
  return { cells: n, cellsInPicture: total, nearCells: near, farCells: far, inBetweenCells: between,
    nearFraction: r6(near / total), meanDepth: r6(sum / total) };
}

function sepFacts(C: Core, ps: number) {
  const far = C.separationPx(0), near = C.separationPx(1);
  return { farPixels: r6(far), nearPixels: r6(near), farCells: r6(C.separation(0, ps)), nearCells: r6(C.separation(1, ps)),
    farRoundedCells: Math.floor(C.separation(0, ps) + 0.5), nearRoundedCells: Math.floor(C.separation(1, ps) + 0.5) };
}

/** Generate the dots and check that every dot linked to another is the same colour as it. */
function linkFacts(C: Core, s: Start) {
  const n = C.gridSize(s), map = C.depthMap(s.shape, n), rows = C.picture(s);
  let linked = 0, broken = 0, dots = 0;
  const offsets = new Set<number>();
  for (let y = 0; y < n; y++) {
    const same = C.linkRow(n, s.pixelSize, (x) => map[x][y]);
    for (let x = 0; x < n; x++) {
      if (rows[y][x]) dots++;
      if (same[x] !== x) {
        linked++;
        offsets.add(same[x] - x);
        if (rows[y][x] !== rows[y][same[x]]) broken++;
      }
    }
  }
  return { cells: n, dotsDrawn: dots, dotFraction: r6(dots / (n * n)), linkedCells: linked, linksBroken: broken,
    distinctGapsBetweenCopies: [...offsets].sort((p, q) => p - q) };
}

export function actions(): GameActions {
  const ARGS = "shape is one of circle, square, rombus, disks, shear, house, 28, USA; pixelSize 1..7; pixelShape circle or square; side 50..600 pixels (the page uses 300); seed a whole number from 0 up to 4294967295. Anything omitted is as the page opens.";
  return {
    hidden_picture: {
      describe: "Build the hidden depth picture for a shape and report how many of its cells are near, far or in between, with the separations that make near and far dots. " + ARGS,
      args: '{"shape":"circle","pixelSize":3}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        return { shape: s.shape, pixelSize: s.pixelSize, side: s.side, ...depthFacts(C, s), separations: sepFacts(C, s.pixelSize), says: C.describe(s) };
      },
    },
    separation_at_depth: {
      describe: "How far apart the two copies of a dot are when the viewer should see it at depth z (0 far, 1 near), in screen pixels and in cells of the given size. Uses s(z) = (1 - z/3) * 180 / (2 - z/3) from the core.",
      args: '{"z":0.5,"pixelSize":3}',
      run: (args) => {
        const C = core(), z = num(args, "z");
        if (z < 0 || z > 1) throw new Error('argument "z" must be from 0 to 1');
        const ps = int(num(args, "pixelSize", 3), C.MIN_PIXEL, C.MAX_PIXEL, 'argument "pixelSize"');
        return { z, pixelSize: ps, separationPixels: r6(C.separationPx(z)), separationCells: r6(C.separation(z, ps)),
          roundedCells: Math.floor(C.separation(z, ps) + 0.5), eyeSpacingPixels: C.E,
          note: "Nearer parts of the picture have copies closer together. The page rounds the separation to whole cells, so depth comes in steps." };
      },
    },
    check_links: {
      describe: "Generate the dots for a picture and check that every dot the stereogram links to another copy has the same colour as it, row by row. Reports the gaps between copies that occur. " + ARGS,
      args: '{"shape":"square","pixelSize":4,"seed":2}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = linkFacts(C, s);
        return { shape: s.shape, pixelSize: s.pixelSize, seed: s.seed, ...f, everyLinkMatches: f.linksBroken === 0 };
      },
    },
    new_dots_differ: {
      describe: "Compare the dots for two seeds of the same picture: how many cells differ, and whether the hidden depth map is unchanged. " + ARGS,
      args: '{"shape":"circle","seed":1}',
      run: (args) => {
        const C = core(), s = picture(C, args), t = { ...s, seed: (s.seed + 1) >>> 0 };
        const a = C.picture(s), b = C.picture(t), n = C.gridSize(s);
        let differ = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (a[y][x] !== b[y][x]) differ++;
        return { shape: s.shape, seedA: s.seed, seedB: t.seed, cells: n, cellsThatDiffer: differ, fractionDiffering: r6(differ / (n * n)),
          depthMapUnchanged: JSON.stringify(C.depthMap(s.shape, n)) === JSON.stringify(C.depthMap(t.shape, n)),
          note: "New dots change the random scatter but not the hidden shape, because the shape lives in the spacing of the repeated dots." };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute what the picture holds. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Stereo state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Stereo position must be an object");
  const C = core();
  const whole = (k: string, lo: number, hi: number): number => {
    const v = state[k];
    if (typeof v !== "number") throw new Error(`saved ${k} must be a number`);
    return int(v, lo, hi, `saved ${k}`);
  };
  const s = C.start();
  s.shape = oneOf(state.shape, C.SHAPES, "saved shape");
  s.pixelShape = oneOf(state.pixelShape, ["circle", "square"], "saved pixelShape");
  s.pixelSize = whole("pixelSize", C.MIN_PIXEL, C.MAX_PIXEL);
  s.side = whole("side", MIN_SIDE, MAX_SIDE);
  s.seed = whole("seed", 0, MAX_SEED);
  const n = C.gridSize(s);
  if (whole("cells", 1, MAX_SIDE) !== n) throw new Error("saved cells does not match the saved side and pixel size");
  if (typeof state.showingMap !== "boolean") throw new Error("saved showingMap must be a boolean");
  for (const [k, z] of [["farSeparation", 0], ["nearSeparation", 1]] as const) {
    const v = state[k];
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v - C.separationPx(z)) > 1e-9) {
      throw new Error(`saved ${k} does not match the separation for depth ${z}`);
    }
  }
  const explored = s.shape !== "circle" || s.pixelSize !== 3 || s.pixelShape !== "circle" || s.seed !== 1 || state.showingMap === true;
  const f = linkFacts(C, s);
  return {
    stateVersion, kind: "demo", shape: s.shape, shapeLabel: C.LABELS[C.SHAPES.indexOf(s.shape)],
    pixelSize: s.pixelSize, pixelShape: s.pixelShape, side: s.side, seed: s.seed,
    showingHiddenShapeNotDots: state.showingMap,
    openingPicture: !explored,
    ...depthFacts(C, s), separations: sepFacts(C, s.pixelSize),
    dotsDrawn: f.dotsDrawn, linkedCells: f.linkedCells, everyLinkMatches: f.linksBroken === 0,
    says: C.describe(s),
    note: "A picture to explore, with no win or loss. " + (state.showingMap ? "The player was looking at the hidden shape itself, not the dots." : "The player was looking at the dots."),
  };
}
