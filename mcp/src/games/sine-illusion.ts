/*
 * run_game_logic actions and saved-position reader for Sine Illusion. The
 * picture always comes from SineIllusionCore.compute (the file the page runs,
 * copied into src/generated/cores/ at build time); only the three sliders are
 * read from a saved position, never its derived figures. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Name = "length" | "margin" | "spacing";
type S = { length: number; margin: number; spacing: number; moves: number; explored: boolean };
type Line = { x: number; y1: number; y2: number };
type D = {
  width: number; height: number; half: number; a: number; b: number; amplitude: number; lines: Line[];
  lineLength: number; flat: boolean; cut: number; shortestVisible: number; longestVisible: number; narrowest: number;
};
type Core = {
  VIEW: { width: number; height: number }; SLACK: number;
  RANGES: Record<Name, { min: number; max: number; start: number }>; NAMES: Name[];
  start(o?: Json): S; compute(s: S): D; slopeAt(d: D, x: number): number; bandWidth(d: D, x: number): number;
  narrowing(slope: number): number; result(s: S): string | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SineIllusionCore: Core }>)["sine-illusion"].SineIllusionCore;
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;

function slider(c: Core, name: Name, v: unknown, label: string): number {
  const r = c.RANGES[name];
  if (typeof v !== "number" || !Number.isInteger(v) || v < r.min || v > r.max) {
    throw new Error(`${label} must be a whole number from ${r.min} to ${r.max}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

/** The opening picture, with whichever sliders the arguments set. */
function fromArgs(c: Core, args: Json): S {
  const s = c.start();
  for (const name of c.NAMES) {
    if (args[name] === undefined || args[name] === null) continue;
    s[name] = slider(c, name, num(args, name), `argument "${name}"`);
  }
  return s;
}

/** What the core's picture holds, with the degenerate cases put in words. */
function picture(c: Core, s: S) {
  const d = c.compute(s);
  const tops = d.lines.map((l) => l.y1);
  const drawn = d.lines.map((l) => l.y2 - l.y1);
  const wave = d.flat ? "level" : d.amplitude > 0 ? "sine wave" : "upside-down sine wave";
  const notes: string[] = [];
  if (d.lineLength === 0) {
    notes.push(d.flat
      ? "The lines have no length and the wave is level: only a flat row of dots."
      : "The lines have no length: only dots tracing the wave.");
  } else {
    notes.push(`All ${d.lines.length} lines are drawn ${d.lineLength} units long.`);
    if (d.cut > 0) {
      notes.push(`${d.cut} of them run off the picture, so the visible parts are not all equal: ${d.shortestVisible} to ${d.longestVisible} units.`);
    }
    if (d.flat) notes.push("The wave is level (up to rounding to whole units), so the band is equally thick everywhere and the sine illusion is gone.");
    else notes.push(`Measured at right angles between the tangents to its two edges, the band on the steepest part is ${Math.round(d.narrowest * 100)}% of the line length, against 100% at crest and trough.`);
    if (!d.flat && d.amplitude < 0) notes.push("The margin and length add up to more than 100, so the wave stands on its head.");
  }
  return {
    sliders: { length: s.length, margin: s.margin, spacing: s.spacing },
    board: { width: d.width, height: d.height },
    lineCount: d.lines.length,
    lineLength: d.lineLength,
    shortestDrawn: Math.min(...drawn),
    longestDrawn: Math.max(...drawn),
    wave,
    waveSwing: r4(d.amplitude),
    highestTop: Math.min(...tops),
    lowestTop: Math.max(...tops),
    linesRunningOffThePicture: d.cut,
    shortestVisible: d.shortestVisible,
    longestVisible: d.longestVisible,
    bandOnSteepestPartAsFractionOfLength: r4(d.narrowest),
    note: notes.join(" "),
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    picture: {
      describe: "Draw the picture for slider settings (length 0..100, margin 0..100, spacing 1..38; omitted ones take the opening values 10, 10, 5): line count, the drawn and visible line lengths, the wave's swing (negative means upside down), lines running off the picture, and how thin the band is across the steepest part.",
      args: '{ "length": 20, "margin": 10, "spacing": 5 }',
      run: (args) => picture(c, fromArgs(c, args)),
    },
    line_at: {
      describe: "Measure the drawn line nearest column x (0..500) for the given sliders: its ends, its upright length, the wave's tilt there, and the band's width at right angles (distance between the parallel tangents to the two edges, L / sqrt(1 + slope^2)). Compare a column on the crest (about 125) with one on a slope (about 250).",
      args: '{ "x": 250, "length": 10, "margin": 10, "spacing": 5 }',
      run: (args) => {
        const x = num(args, "x");
        if (x < 0 || x > c.VIEW.width) throw new Error(`argument "x" must be from 0 to ${c.VIEW.width}`);
        const s = fromArgs(c, args);
        const d = c.compute(s);
        const line = d.lines.reduce((best, l) => (Math.abs(l.x - x) < Math.abs(best.x - x) ? l : best));
        const slope = c.slopeAt(d, line.x);
        return {
          sliders: { length: s.length, margin: s.margin, spacing: s.spacing },
          askedColumn: x,
          line: { x: line.x, top: line.y1, bottom: line.y2 },
          uprightLength: line.y2 - line.y1,
          visibleLength: Math.max(0, Math.min(d.height, line.y2) - Math.max(0, line.y1)),
          slope: r4(slope),
          tiltDegrees: r4((Math.atan(Math.abs(slope)) * 180) / Math.PI),
          bandWidthAcross: r4(c.bandWidth(d, line.x)),
          bandAsFractionOfLength: r4(c.narrowing(slope)),
          note: "Upright length is the same for every line; the width across the band shrinks as the wave steepens. The usual explanation of the illusion is that the eye judges the width across; the geometry is computed, but how it looks is for the viewer to judge. The across width compares tangent lines, so on curved edges the true shortest gap differs a little.",
        };
      },
    },
    flatten: {
      describe: "Level the wave for a chosen line length (0..100) by setting the margin to 100 minus the length, and report the resulting picture. This is the setting where the band is equally thick everywhere.",
      args: '{ "length": 20 }',
      run: (args) => {
        const length = slider(c, "length", num(args, "length"), 'argument "length"');
        const s = fromArgs(c, { length, margin: c.RANGES.margin.max - length, spacing: args.spacing });
        return picture(c, s);
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sine Illusion state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("saved Sine Illusion position must be an object");
  const c = core();
  const { moves, explored } = state;
  if (typeof moves !== "number" || !Number.isSafeInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (typeof explored !== "boolean" || explored !== moves > 0) throw new Error("saved explored must be true exactly when a slider has been moved");
  const s: S = {
    length: slider(c, "length", state.length, "saved length"),
    margin: slider(c, "margin", state.margin, "saved margin"),
    spacing: slider(c, "spacing", state.spacing, "saved spacing"),
    moves, explored,
  };
  // Each move changes one slider and Reset restores all three.
  if (c.NAMES.filter((n) => s[n] !== c.RANGES[n].start).length > moves) {
    throw new Error("saved sliders differ from the opening picture in more places than the saved moves allow");
  }
  return { stateVersion, moves, explored, result: c.result(s), ...picture(c, s) };
}
