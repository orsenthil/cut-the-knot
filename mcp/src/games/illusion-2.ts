/*
 * run_game_logic actions and saved-position reader for Illusion 2.
 *
 * Everything is computed with the game's real core
 * (illusion-2/illusion-2-core.js, copied into src/generated/cores/ at build
 * time as cores["illusion-2"]). The picture is one sheet of slanted
 * parallelograms repeated across the board, then the very same sheet drawn
 * into a 3/5-size window in the middle, slanted the opposite way unless
 * "Same direction" is ticked. A stripe is a parallelogram with horizontal top
 * and bottom edges Width long and sides that lean dx = round(2H / tan(angle))
 * across the board's full height 2H; the next stripe starts Dist + Width
 * further right. So every edge is straight and the apparent twist and bulge
 * are added by the eye, not by the drawing.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Size { width: number; height: number; }
interface Box { x: number; y: number; width: number; height: number; }

/** The five things the applet's three scrollbars and two checkboxes set. */
interface Settings {
  dist: number;
  angle: number;
  width: number;
  fgr: boolean;
  dir: boolean;
}

/** The position the page saves: the settings plus a count of changes made. */
interface IllusionState extends Settings { touches: number; }

/** One DrawLines pass: its shear, stripe step, bounds and the stripes drawn. */
interface Pass {
  dx: number;
  step: number;
  startX: number;
  reach: number;
  polygons: Pt[][];
}

interface Geometry {
  size: Size;
  outer: Pass;
  inner: Pass;
  rect: Box;
  border: Box;
  colors: { outer: string; inner: string };
}

interface Scrollbar { value: number; visible: number; min: number; max: number; }

type ParamName = "dist" | "angle" | "width";
type Limits = Record<ParamName, [number, number]>;

interface Illusion2CoreType {
  VIEW: Size;
  SCROLLBARS: Record<ParamName, Scrollbar>;
  LIMITS: Limits;
  START: Settings;
  clamp(v: number, lo: number, hi: number): number;
  scrollbar(args: number[]): Scrollbar;
  limitOf(sb: Scrollbar): [number, number];
  clampParam(name: string, value: unknown): number | null;
  start(options?: Partial<Settings>): IllusionState;
  setParam(state: IllusionState, name: string, value: unknown): IllusionState;
  setFlag(state: IllusionState, name: string, value: unknown): IllusionState;
  result(): null;
  theta(state: IllusionState): number;
  passAngle(state: IllusionState, which: "outer" | "inner"): number;
  shear(state: IllusionState, which: "outer" | "inner", height: number): number;
  pass(state: IllusionState, which: "outer" | "inner", size?: Size): Pass;
  innerRect(size?: Size): Box;
  colors(state: IllusionState): { outer: string; inner: string };
  geometry(state: IllusionState, size?: Size): Geometry;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): Illusion2CoreType => {
  const entry = (cores as unknown as Record<string, { Illusion2Core: Illusion2CoreType } | undefined>)["illusion-2"];
  if (!entry?.Illusion2Core) {
    throw new Error(
      'the generated cores have no "illusion-2" entry yet: add ' +
      '"illusion-2/illusion-2-core.js": ["Illusion2Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.Illusion2Core;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The five settings, named for what a player sees rather than the applet's fields. */
function settingsOf(s: IllusionState) {
  return {
    spacing: s.dist,
    slantDegrees: s.angle,
    stripeWidth: s.width,
    sameDirection: s.dir,
    whiteBlackSwapped: s.fgr,
  };
}

/** What both sheets of the picture do, straight from the core's geometry. */
function pictureOf(g: Geometry) {
  return {
    shear: { outer: g.outer.dx, inner: g.inner.dx },
    stripeStep: g.outer.step,
    stripes: { outer: g.outer.polygons.length, inner: g.inner.polygons.length },
    innerCopy: g.rect,
    colors: g.colors,
  };
}

/**
 * One stripe's four corners and the checks that it is a parallelogram: the
 * diagonals bisect each other exactly when both pairs of opposite sides are
 * parallel, and its two slanted sides shift by the shear over 2H.
 */
function stripeShape(poly: Pt[]) {
  const [a, b, c, d] = poly;
  return {
    corners: poly,
    width: b.x - a.x,
    shearOverFullHeight: d.x - a.x,
    height: c.y - b.y,
    parallelogram: a.x + c.x === b.x + d.x && a.y + c.y === b.y + d.y,
  };
}

const DRAW_NOTE =
  "A stripe's top and bottom edges are horizontal and its slanted sides are equal and parallel, " +
  "so every edge is straight: the apparent twist comes from the two families of stripes crossing, not from a bent line. " +
  "The middle copy is the same drawing clipped to a 3/5-size window and centred, not a different picture.";

const CROSSING_NOTE =
  "The shear is the horizontal shift of a stripe edge over the board's full height: dx = round(2H / tan(slant)). " +
  "With `dir` off the middle copy's slant is negated, so its shear is exactly the outer one with the sign flipped and the two families cross; " +
  "with `dir` on both passes use the same slant and the crossing is gone. " +
  "In both cases the middle copy is the same drawing clipped to the 3/5 window.";

export function actions(): GameActions {
  return {
    draw: {
      describe:
        "Set the stripe spacing, slant and stripe width through the core's own slider clamp (spacing 1 to 45, slant 15 to 87 degrees, width 5 to 44) and tick or clear the two boxes (`fgr` swaps white and black, `dir` makes the middle copy lean the same way), then read the picture the core draws: each sheet's shear over the full height, its stripe count, the first stripe and the middle copy.",
      args: '{ "dist": 20, "angle": 87, "width": 10, "dir": false }',
      run: (args) => {
        const C = core();
        let s = C.start();
        const asked: Partial<Record<ParamName | "fgr" | "dir", number | boolean>> = {};
        for (const name of ["dist", "angle", "width"] as const) {
          if (args[name] === undefined) continue;
          const v = num(args, name);
          asked[name] = v;
          s = C.setParam(s, name, v);
        }
        for (const name of ["fgr", "dir"] as const) {
          const v = args[name];
          if (v === undefined) continue;
          if (typeof v !== "boolean") {
            throw new Error(`argument "${name}" must be true or false, got ${JSON.stringify(v)}`);
          }
          asked[name] = v;
          s = C.setFlag(s, name, v);
        }
        const g = C.geometry(s);
        return {
          settings: settingsOf(s),
          changes: s.touches,
          clamped: (["dist", "angle", "width"] as const)
            .filter((name) => asked[name] !== undefined && asked[name] !== s[name])
            .map((name) => ({ name, asked: asked[name], applied: s[name] })),
          ...pictureOf(g),
          firstStripe: stripeShape(g.outer.polygons[0]),
          note: DRAW_NOTE,
        };
      },
    },

    compare_directions: {
      describe:
        "With the same sliders, draw the picture with the middle copy leaning the opposite way (`dir` off) and the same way (`dir` on) and compare: each sheet's shear and stripe count, whether the two sheets are mirror images or parallel, and the middle copy's rectangle (3/5 of the board, centred).",
      args: '{ "angle": 45 }',
      run: (args) => {
        const C = core();
        let base = C.start();
        for (const name of ["dist", "angle", "width"] as const) {
          if (args[name] !== undefined) base = C.setParam(base, name, num(args, name));
        }
        const crossing = C.geometry(C.setFlag(base, "dir", false));
        const parallel = C.geometry(C.setFlag(base, "dir", true));
        return {
          settings: settingsOf(base),
          oppositeWays: {
            outerShear: crossing.outer.dx,
            innerShear: crossing.inner.dx,
            mirrorImages: crossing.outer.dx === -crossing.inner.dx,
            stripes: { outer: crossing.outer.polygons.length, inner: crossing.inner.polygons.length },
          },
          sameWay: {
            outerShear: parallel.outer.dx,
            innerShear: parallel.inner.dx,
            parallelSheets: parallel.outer.dx === parallel.inner.dx,
            stripes: { outer: parallel.outer.polygons.length, inner: parallel.inner.polygons.length },
          },
          innerCopy: crossing.rect,
          note: CROSSING_NOTE,
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: Illusion2CoreType, state: Json): IllusionState {
  const bad = (why: string): never => {
    throw new Error(`saved Illusion 2 position: ${why}`);
  };
  const whole = (key: ParamName): number => {
    const [lo, hi] = C.LIMITS[key];
    const v = state[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
      bad(`"${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
    }
    return v as number;
  };
  const flag = (key: "fgr" | "dir"): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };
  const rawTouches = state.touches;
  if (typeof rawTouches !== "number" || !Number.isInteger(rawTouches) || rawTouches < 0) {
    bad(`"touches" must be a whole number of changes, 0 or more, got ${JSON.stringify(rawTouches)}`);
  }
  const s = C.start({
    dist: whole("dist"),
    angle: whole("angle"),
    width: whole("width"),
    fgr: flag("fgr"),
    dir: flag("dir"),
  });
  return { ...s, touches: rawTouches as number };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Illusion 2 state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Illusion 2 position must be an object with dist, angle, width, fgr, dir and touches");
  }
  const C = core();
  const s = savedState(C, state);
  const g = C.geometry(s);
  return {
    valid: true,
    settings: settingsOf(s),
    changesMade: s.touches,
    ...pictureOf(g),
    result: C.result(),
    finished: false,
    note:
      "This is an illustration with no win or loss (a demo): nothing in the picture can be completed, and the site counts a demo as finished once it has been explored. " +
      "Every stripe edge is straight; the twist and bulge are the eye's.",
  };
}
