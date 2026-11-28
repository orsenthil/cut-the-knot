/*
 * run_game_logic actions and saved-position reader for Multifacet Cork
 * (Bogomolny's MultifacetCork applet), an illustration with no win or loss.
 *
 * The real core is multifacet-cork/multifacet-cork-core.js, copied into
 * src/generated/cores/ at build time. The plug has a circular base, a straight
 * top edge above a diameter, and a tent of flat triangles. Every upright slice
 * at distance x from the middle is a triangle of area h*sqrt(r^2 - x^2) cut
 * from a rectangle of twice that area, so Cavalieri's principle makes the
 * ideal plug half its cylinder: with the page's r = 1, h = 2 that is pi.
 *
 * The applet's own drawn mesh is a different shape. Its top-edge samples are
 * paired with base samples at a different angle, so its continuous limit has
 * volume h*r^2*(pi/3 + 4/(3*pi)), about 0.937 of the ideal half-cylinder --
 * close to, but not, pi and not 1/e. The finite mesh edges closer from above
 * as N grows. Every number below is computed by that core. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Section = {
  x: number; halfWidth: number; triangleArea: number; rectangleArea: number; ratio: number;
};
type State = {
  n: number; mode: string; generators: boolean; transparent: boolean;
  yaw: number; pitch: number; sliceX: number;
};
type Flags = {
  code: number; frameOnly: boolean; solid: boolean; frame: boolean;
  transparent: boolean; generatorsEnabled: boolean; transparentEnabled: boolean;
};
type Geometry = { n: number; step: number; ringStep: number; points: number[][]; faces: (number[] | null)[] };

interface Core {
  MIN_N: number; MAX_N: number; N_STEP: number; DEFAULT_N: number;
  R: number; H: number; MIN_PITCH: number; MAX_PITCH: number;
  start(o?: Json): State;
  section(x: number, r?: number, h?: number): Section | null;
  cylinderVolume(r: number, h: number): number;
  idealVolume(r: number, h: number): number;
  continuumVolume(r: number, h: number): number;
  meshVolume(n: number): number;
  geometry(n: number): Geometry;
  rendering(s: State): Flags;
  describe(s: State): string;
}

const core = (): Core => cores["multifacet-cork"].MultifacetCorkCore as unknown as Core;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);

/** A strictly positive radius or height. */
function positiveArg(args: Json, key: string, fallback: number): number {
  const n = num(args, key, fallback);
  if (!(n > 0)) throw new Error(`argument "${key}" must be positive, got ${n}`);
  return n;
}

/** An integer spinner value inside the core's range and on its step grid. */
function panelArg(args: Json, key: string, C: Core): number {
  const n = num(args, key, C.DEFAULT_N);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be a whole number, got ${n}`);
  if (n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "${key}" must be from ${C.MIN_N} to ${C.MAX_N}, got ${n}`);
  }
  if ((n - C.MIN_N) % C.N_STEP !== 0) {
    throw new Error(`argument "${key}" must be ${C.MIN_N} plus a multiple of ${C.N_STEP}, got ${n}`);
  }
  return n;
}

/** The saved controls, validated, then snapped by the real core's start(). */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("state must be an object of saved cork controls");
  const n = panelArg(args, "n", C);
  const mode = args.mode === undefined || args.mode === null ? "frame" : args.mode;
  if (mode !== "frame" && mode !== "solid") throw new Error('"mode" must be "frame" or "solid"');
  const generators = args.generators === undefined ? false : args.generators;
  if (typeof generators !== "boolean") throw new Error('"generators" must be true or false');
  const transparent = args.transparent === undefined ? false : args.transparent;
  if (typeof transparent !== "boolean") throw new Error('"transparent" must be true or false');
  return C.start({
    n, mode, generators, transparent,
    yaw: num(args, "yaw", 35),
    pitch: num(args, "pitch", 25),
    sliceX: num(args, "sliceX", 0),
  });
}

/** The core's several readings of one saved state. */
function reading(C: Core, s: State) {
  const cut = C.section(s.sliceX);
  const g = C.geometry(s.n);
  const mesh = C.meshVolume(s.n);
  const ideal = C.idealVolume(C.R, C.H);
  const continuum = C.continuumVolume(C.R, C.H);
  return {
    description: C.describe(s),
    rendering: C.rendering(s),
    slice: cut,
    mesh: {
      panels: s.n,
      points: g.points.length,
      filledFaces: g.faces.filter(Boolean).length,
      volume: mesh,
    },
    volumes: {
      drawingUnits: {
        radius: C.R, height: C.H,
        cylinder: C.cylinderVolume(C.R, C.H),
        ideal, continuum, mesh,
        continuumToIdeal: continuum / ideal,
        meshToIdeal: mesh / ideal,
      },
      pageUnits: {
        radius: 1, height: 2,
        cylinder: C.cylinderVolume(1, 2),
        ideal: C.idealVolume(1, 2),
        continuum: C.continuumVolume(1, 2),
      },
    },
  };
}

export function actions(): GameActions {
  return {
    cavalieri_slices: {
      describe:
        "Cut the ideal plug of radius `r` and height `h` (positive numbers; defaults 1 and 2, the page's question) with an upright plane at `x`, where |x| <= r. The real core reports the triangle slice of area h*sqrt(r^2 - x^2) and the rectangle it is half of, at x and at four other stations, each in the ratio 1 : 2; Cavalieri's principle then gives the plug half the cylinder's volume, pi for r = 1, h = 2. Reports the slice areas, their ratio and the ideal/cylinder volumes.",
      args: '{ "r": 1, "h": 2, "x": 0 }',
      run: (args) => {
        const C = core();
        const r = positiveArg(args, "r", 1);
        const h = positiveArg(args, "h", 2);
        const x = num(args, "x", 0);
        if (Math.abs(x) > r) throw new Error(`argument "x" must satisfy |x| <= r (${r}), got ${x}`);
        const cut = C.section(x, r, h);
        if (!cut) throw new Error(`no section at x = ${x} for a plug of radius ${r}`);
        const stations = [-0.75, -0.5, 0, 0.5, 0.75].map((f) => {
          const at = f * r;
          const s = C.section(at, r, h);
          return { x: round(at), triangleArea: s ? round(s.triangleArea) : null,
            rectangleArea: s ? round(s.rectangleArea) : null,
            ratio: s ? round(s.rectangleArea / s.triangleArea) : null };
        });
        const cylinder = C.cylinderVolume(r, h);
        const ideal = C.idealVolume(r, h);
        return {
          radius: r,
          height: h,
          sliceX: x,
          halfWidth: cut.halfWidth,
          triangleArea: cut.triangleArea,
          rectangleArea: cut.rectangleArea,
          ratio: cut.rectangleArea / cut.triangleArea,
          stations,
          cylinderVolume: cylinder,
          idealVolume: ideal,
          idealToCylinder: ideal / cylinder,
          note:
            `At x = ${x} the triangle has area ${cut.triangleArea.toFixed(4)} and the rectangle ${cut.rectangleArea.toFixed(4)}, ` +
            `twice as much: every upright slice is half its cylinder slice (halfWidth = sqrt(${r}^2 - x^2)). ` +
            `So by Cavalieri the plug's volume is half of pi*r^2*h = ${cylinder.toFixed(6)}, namely ${ideal.toFixed(6)}` +
            (r === 1 && h === 2 ? " = pi" : "") + ".",
        };
      },
    },

    mesh_vs_ideal: {
      describe:
        "Compare the ideal half-cylinder with the volume of the applet's actual triangular mesh at `n` panels (an integer 5 to 200, stepping by 5; default 25). The real core integrates each face's height over its shadow and also gives the continuous-triangulation limit h*r^2*(pi/3 + 4/(3*pi)); both are about 0.937 of the ideal volume, not exactly pi, and the finite mesh approaches that limit from above as n grows. Reports the mesh's points and filled faces, the mesh, ideal and continuum volumes in drawing units (R = 0.5, H = 1) and at the page's scale (R = 1, H = 2), and the mesh/ideal and continuum/ideal ratios.",
      args: '{ "n": 25 }',
      run: (args) => {
        const C = core();
        const n = panelArg(args, "n", C);
        const g = C.geometry(n);
        const mesh = C.meshVolume(n);
        const ideal = C.idealVolume(C.R, C.H);
        const continuum = C.continuumVolume(C.R, C.H);
        return {
          panels: n,
          points: g.points.length,
          filledFaces: g.faces.filter(Boolean).length,
          meshVolume: mesh,
          drawingUnits: {
            radius: C.R, height: C.H,
            ideal, continuum, mesh,
            continuumToIdeal: continuum / ideal,
            meshToIdeal: mesh / ideal,
          },
          pageUnits: {
            radius: 1, height: 2,
            ideal: C.idealVolume(1, 2),
            continuum: C.continuumVolume(1, 2),
            continuumToIdeal: C.continuumVolume(1, 2) / C.idealVolume(1, 2),
          },
          note:
            `The ${n}-panel mesh encloses ${mesh.toFixed(6)} drawing units, ${(100 * mesh / ideal).toFixed(1)}% of the ideal ${ideal.toFixed(6)} = pi/8. ` +
            `As n grows it tends to ${continuum.toFixed(6)}, which is (pi/3 + 4/(3*pi))/(pi/2) = ${(continuum / ideal).toFixed(4)} of the ideal -- ` +
            `at page scale (R = 1, H = 2) that is ${C.continuumVolume(1, 2).toFixed(4)} versus pi, about 0.937, not 1/e. ` +
            "The drawn plug is close to the ideal but is not the same solid.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-read that plug with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Multifacet Cork state version ${stateVersion}`);
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let s: State;
  let savedReadable = true;
  try {
    s = buildState(C, src);
  } catch {
    s = C.start({});
    savedReadable = false;
  }
  const r = reading(C, s);
  const saved = src as Record<string, unknown>;
  const same = (key: string, made: unknown): boolean =>
    saved[key] !== undefined && Number(saved[key]) === Number(made);
  const savedMatchesCore = !savedReadable ? false
    : ["n", "yaw", "pitch", "sliceX"].every((key) =>
      same(key, (s as unknown as Record<string, unknown>)[key]))
      && (saved.mode === undefined || saved.mode === s.mode)
      && (saved.generators === undefined || saved.generators === s.generators)
      && (saved.transparent === undefined || saved.transparent === s.transparent);

  return {
    ...src,
    stateVersion,
    savedReadable,
    savedMatchesCore,
    reading: r,
    note:
      `Track.state saved ${s.n} panels in ${s.mode} mode with the slice at x = ${s.sliceX.toFixed(2)}. ` +
      `The core reads ${r.description}; at this slice the triangle is half the rectangle, ` +
      `and the ideal plug is half the cylinder (pi at R = 1, H = 2) while the drawn mesh's limit is about 0.937 of that. ` +
      "This illustration has no win or loss, so the tracker only records that it was explored.",
  };
}
