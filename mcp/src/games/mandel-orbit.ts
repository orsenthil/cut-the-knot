/*
 * run_game_logic actions and saved-position reader for the Mandelbrot Set
 * Explorer.
 *
 * Everything is computed with the game's real core
 * (mandel-orbit/mandel-orbit-core.js, copied into src/generated/cores/ at
 * build time as cores["mandel-orbit"]). A point c = a + bi is in the set when
 * the orbit z0 = c, z(n+1) = z(n)^2 + c stays bounded; the applet counts the
 * steps until |z|^2 passes 4.1 (at most 960). Clicking the picture fixes c and
 * Iterate follows the orbit. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface C2 { a: number; b: number; }
interface Px { x: number; y: number; }

interface MandelState {
  c: C2 | null;
  z: C2 | null;
  prev: C2 | null;
  p1: Px | null;
  p2: Px | null;
  steps: number;
  running: boolean;
}

interface MandelCoreType {
  SIZE: number;
  VPORT: { x: number; y: number; width: number; height: number };
  MAX_ITER: number;
  ESCAPE: number;
  escapeTime(x: number, y: number, a: number, b: number): number;
  colourIndex(it: number): number;
  clickPoint(px: number, py: number): C2;
  toPixel(a: number, b: number): Px;
  label(px: number, py: number): string;
  click(state: MandelState | null, px: number, py: number): MandelState | null;
  step(state: MandelState): MandelState | null;
  result(state: MandelState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MandelCoreType => {
  const entry = (cores as unknown as Record<string, { MandelOrbitCore: MandelCoreType } | undefined>)["mandel-orbit"];
  if (!entry?.MandelOrbitCore) {
    throw new Error(
      'the generated cores have no "mandel-orbit" entry yet: add ' +
      '"mandel-orbit/mandel-orbit-core.js": ["MandelOrbitCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MandelOrbitCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const sq = (p: C2): number => p.a * p.a + p.b * p.b;

const NOTE =
  "c = a + bi. The orbit is z0 = c, z(n+1) = z(n)^2 + c. The escape time is the number of steps until |z|^2 passes " +
  "4.1 (the applet's test), capped at 960; a point that never gets there is painted as inside the set. " +
  "The picture shows the window a from -2.2 to 0.8 and b from -1.5 to 1.5 on a 256 x 256 canvas.";

/** The orbit of c for up to `steps` steps, stopping early once |z|^2 passes the escape radius. */
function orbit(C: MandelCoreType, c: C2, steps: number) {
  let s = C.click(null, 0, 0) as MandelState;
  s = { ...s, c: { ...c }, z: { ...c }, prev: { ...c }, p1: C.toPixel(c.a, c.b), p2: C.toPixel(c.a, c.b), steps: 0, running: false };
  const points: { n: number; a: number; b: number; modulusSquared: number }[] = [
    { n: 0, a: r6(c.a), b: r6(c.b), modulusSquared: r6(sq(c)) },
  ];
  let escapedAt: number | null = sq(c) > C.ESCAPE ? 0 : null;
  while (s.steps < steps && escapedAt === null) {
    const nx = C.step(s);
    if (!nx) break;
    s = nx;
    const z = s.z as C2;
    points.push({ n: s.steps, a: r6(z.a), b: r6(z.b), modulusSquared: r6(sq(z)) });
    if (sq(z) > C.ESCAPE) escapedAt = s.steps;
  }
  return { points, escapedAt, stepsTaken: s.steps };
}

function pointArg(args: Json): C2 {
  return { a: num(args, "a"), b: num(args, "b") };
}

export function actions(): GameActions {
  return {
    escape_time: {
      describe:
        "The applet's escape time for c = a + bi: the number of steps of z -> z^2 + c from z0 = c until |z|^2 passes 4.1, capped at 960, with the palette index the picture paints it and whether the point counts as inside the set.",
      args: '{ "a": -0.75, "b": 0.1 }',
      run: (args) => {
        const C = core();
        const { a, b } = pointArg(args);
        const it = C.escapeTime(a, b, a, b);
        const k = C.colourIndex(it);
        return {
          c: { a, b },
          escapeTime: it,
          paletteIndex: k,
          inside: k === 0,
          note: "A palette index of 0 means the point never escaped within the cap (or only on the last step) and is painted as part of the set. " + NOTE,
        };
      },
    },

    orbit: {
      describe:
        "Follow the orbit of c = a + bi for up to `steps` steps (default 20, at most 200), using the core's own step. Returns each z and its |z|^2, and the step at which |z|^2 first passes 4.1, if it does.",
      args: '{ "a": -0.5, "b": 0.5, "steps": 20 }',
      run: (args) => {
        const C = core();
        const c = pointArg(args);
        const steps = num(args, "steps", 20);
        if (!Number.isInteger(steps) || steps < 0 || steps > 200) {
          throw new Error(`argument "steps" must be a whole number from 0 to 200, got ${JSON.stringify(args.steps)}`);
        }
        const o = orbit(C, c, steps);
        return {
          c,
          orbit: o.points,
          escapedAtStep: o.escapedAt,
          escapeTime: C.escapeTime(c.a, c.b, c.a, c.b),
          note: "The orbit stops being followed once |z|^2 passes 4.1. " + NOTE,
        };
      },
    },

    click_pixel: {
      describe:
        "The complex number the applet picks when the picture is clicked at pixel (px, py) (0 to 255 each), with the label the page shows and the escape time of that point. A click outside the canvas is ignored.",
      args: '{ "px": 100, "py": 128 }',
      run: (args) => {
        const C = core();
        const px = num(args, "px");
        const py = num(args, "py");
        const s = C.click(null, px, py);
        if (!s || !s.c) return { px, py, ignored: true, note: "Outside the 256 x 256 canvas, so the page ignores the click." };
        const it = C.escapeTime(s.c.a, s.c.b, s.c.a, s.c.b);
        return {
          px, py,
          c: { a: r6(s.c.a), b: r6(s.c.b) },
          label: C.label(px, py),
          escapeTime: it,
          inside: C.colourIndex(it) === 0,
          note: NOTE,
        };
      },
    },
  };
}

function savedPoint(v: unknown, what: string): C2 | null {
  if (v === null || v === undefined) return null;
  if (!isPlain(v) || typeof v.a !== "number" || typeof v.b !== "number" || !Number.isFinite(v.a) || !Number.isFinite(v.b)) {
    throw new Error(`saved Mandelbrot position: ${what} must be null or {a, b} with finite numbers, got ${JSON.stringify(v)}`);
  }
  return { a: v.a, b: v.b };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Mandelbrot state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Mandelbrot position must be an object with c, z, steps and running");
  const C = core();
  const c = savedPoint(state.c, "c");
  const z = savedPoint(state.z, "z");
  const steps = state.steps;
  if (typeof steps !== "number" || !Number.isInteger(steps) || steps < 0) {
    throw new Error(`saved Mandelbrot position: "steps" must be a whole number of at least 0, got ${JSON.stringify(steps)}`);
  }
  if (typeof state.running !== "boolean") {
    throw new Error(`saved Mandelbrot position: "running" must be true or false, got ${JSON.stringify(state.running)}`);
  }
  if ((c === null) !== (z === null)) {
    throw new Error("saved Mandelbrot position: c and z must both be chosen or both be null");
  }
  const finished = steps >= 1;
  if (!c || !z) {
    return {
      valid: true, chosen: false, steps, running: state.running,
      c: null, z: null, escapeTime: null, inside: null, finished,
      note: "No point has been chosen yet. This is an exploration with no win or loss; the page counts it done once an orbit has been followed. " + NOTE,
    };
  }
  // Replay the orbit from c to check the saved z is where `steps` steps lead.
  const o = orbit(C, c, steps);
  const replay = o.points[o.points.length - 1];
  const it = C.escapeTime(c.a, c.b, c.a, c.b);
  const zOk = o.stepsTaken === steps && Math.abs(replay.a - r6(z.a)) < 1e-4 && Math.abs(replay.b - r6(z.b)) < 1e-4;
  return {
    valid: true,
    chosen: true,
    c: { a: r6(c.a), b: r6(c.b) },
    pixel: C.toPixel(c.a, c.b),
    z: { a: r6(z.a), b: r6(z.b) },
    steps,
    running: state.running,
    modulusSquared: r6(sq(z)),
    escaped: sq(z) > C.ESCAPE,
    escapeTime: it,
    inside: C.colourIndex(it) === 0,
    savedZMatchesOrbit: zOk,
    finished,
    result: finished ? "done" : null,
    note: "This is an exploration with no win or loss: the page counts it done after the first orbit step. " + NOTE,
  };
}
