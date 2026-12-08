/*
 * run_game_logic actions and saved-position reader for Structural Constellation.
 * Real core: structural-constellation/structural-constellation-core.js ->
 * src/generated/cores/ at build time; every point, test, branch and segment
 * comes from StructuralConstellationCore. This file validates and reports.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  truthful: boolean; angleLeft: number; angleRight: number; width: number; length: number; height: number; mid: number;
};
type Key = Exclude<keyof State, "truthful">;
type Figure = {
  points: Record<string, Pt>; tests: { t36: boolean; t38: boolean; t39: boolean };
  branch: "A" | "B" | "C"; lines: number[][];
};
type Core = {
  RANGES: Record<Key, { min: number; max: number; start: number }>; KEYS: Key[]; APPLET_W: number; APPLET_H: number;
  start(): State; figure(s: State, w: number, h: number): Figure; segments(s: State, w: number, h: number): number[][];
};
const core = (): Core =>
  (cores as unknown as Record<string, { StructuralConstellationCore: Core }>)["structural-constellation"].StructuralConstellationCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r2 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 100) / 100 : (null as unknown as number));

function whole(C: Core, k: Key, v: unknown, label: string): number {
  const r = C.RANGES[k];
  if (typeof v !== "number" || !Number.isInteger(v) || v < r.min || v > r.max) {
    throw new Error(`${label} must be a whole number from ${r.min} to ${r.max}`);
  }
  return v;
}

/** A position from action arguments: the opening one with any slider (and truthful) replaced. */
function picture(C: Core, a: Json): State {
  const s = C.start();
  for (const k of C.KEYS) if (a[k] != null) s[k] = whole(C, k, Number(a[k]), `argument "${k}"`);
  if (a.truthful != null) {
    if (typeof a.truthful !== "boolean") throw new Error('argument "truthful" must be true or false');
    s.truthful = a.truthful;
  }
  return s;
}

const SLIDERS = "Sliders (whole numbers, the applet's ranges): angleLeft 5..79, angleRight 5..74, width, length, height 5..99, mid 0..99 (where the inner box sits along the right-hand edge); truthful is true or false. Anything omitted is as the page opens.";

function say(s: State, lines: number): string {
  return (s.truthful
    ? "Truthful: two of the long edges stop at the inner box."
    : "Plain: the same two edges run the whole way, joining the two views into one impossible figure.") +
    " " + lines + " lines are drawn.";
}

function report(C: Core, s: State) {
  const f = C.figure(s, C.APPLET_W, C.APPLET_H);
  const pt = (n: string) => ({ x: r2(f.points[n].x), y: r2(f.points[n].y) });
  return {
    sliders: Object.fromEntries(C.KEYS.map((k) => [k, s[k]])), truthful: s.truthful,
    canvas: { width: C.APPLET_W, height: C.APPLET_H },
    branch: f.branch, insideTests: f.tests, linesDrawn: f.lines.length,
    cornerB: pt("B"), innerBoxCorner: pt("p17"), outerFarCorner: pt("p23"),
    segments: C.segments(s, C.APPLET_W, C.APPLET_H),
    says: say(s, f.lines.length),
  };
}

export function actions(): GameActions {
  return {
    figure: {
      describe: "Draw the figure for a set of slider values with the real core: which of the three branches of extra segments applies, the three inside/outside tests, the number of lines, key corners and every segment [x1,y1,x2,y2] on the 600 x 550 canvas. " + SLIDERS,
      args: '{"angleLeft":30,"mid":70,"truthful":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    compare_views: {
      describe: "Draw the same sliders as Plain (impossible figure) and as Truthful, and list the segments that appear in only one of them. " + SLIDERS,
      args: '{"angleLeft":30,"mid":70}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        const key = (g: number[]) => g.join(",");
        const plain = C.segments({ ...s, truthful: false }, C.APPLET_W, C.APPLET_H);
        const truth = C.segments({ ...s, truthful: true }, C.APPLET_W, C.APPLET_H);
        const pk = new Set(plain.map(key)), tk = new Set(truth.map(key));
        return {
          plainLines: plain.length, truthfulLines: truth.length,
          onlyInPlain: plain.filter((g) => !tk.has(key(g))), onlyInTruthful: truth.filter((g) => !pk.has(key(g))),
          branchPlain: C.figure({ ...s, truthful: false }, C.APPLET_W, C.APPLET_H).branch,
          branchTruthful: C.figure({ ...s, truthful: true }, C.APPLET_W, C.APPLET_H).branch,
          note: "Truthful replaces two segments so the outline joins up as a real solid; the rest is the same.",
        };
      },
    },
    sweep: {
      describe: "Move one slider through its whole range with the others fixed, and report each run of values over which the same branch (A, B or C) of extra segments is drawn, with the line count. vary names the slider. " + SLIDERS,
      args: '{"vary":"width","angleLeft":30}',
      run: (args) => {
        const C = core(), vary = args.vary;
        if (typeof vary !== "string" || !(C.KEYS as string[]).includes(vary)) {
          throw new Error(`argument "vary" must be one of ${C.KEYS.join(", ")}`);
        }
        const k = vary as Key, s = picture(C, { ...args, [k]: null });
        const runs: { from: number; to: number; branch: string; linesDrawn: number; insideTests: unknown }[] = [];
        for (let v = C.RANGES[k].min; v <= C.RANGES[k].max; v++) {
          const f = C.figure({ ...s, [k]: v } as State, C.APPLET_W, C.APPLET_H);
          const t = JSON.stringify(f.tests), last = runs[runs.length - 1];
          if (last && last.branch === f.branch && JSON.stringify(last.insideTests) === t && last.linesDrawn === f.lines.length) last.to = v;
          else runs.push({ from: v, to: v, branch: f.branch, linesDrawn: f.lines.length, insideTests: f.tests });
        }
        return { varied: k, runs, branchesSeen: [...new Set(runs.map((r) => r.branch))] };
      },
    },
  };
}

/** Check the saved sliders are ones the page can reach, then redraw the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Structural Constellation state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Structural Constellation position must be an object");
  const C = core(), s = C.start();
  if (typeof state.truthful !== "boolean") throw new Error("saved truthful must be true or false");
  s.truthful = state.truthful;
  for (const k of C.KEYS) s[k] = whole(C, k, state[k], `saved ${k}`);
  const opening = C.start();
  const openingPicture = s.truthful === opening.truthful && C.KEYS.every((k) => s[k] === opening[k]);
  const r = report(C, s);
  return {
    stateVersion, kind: "demo", openingPicture, ...r,
    note: "A picture to explore, with no win or loss. " + r.says,
  };
}
