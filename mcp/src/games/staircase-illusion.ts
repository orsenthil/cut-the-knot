/*
 * run_game_logic actions and saved-position reader for the Staircase Illusion.
 *
 * The picture is a ribbon of 2N parallelograms joined along their long edges.
 * Every face has the same long side (C across, E up); the short side alternates
 * between the two steps (A1, B1) and (A2, B2). The ribbon marches down-right
 * while all its long edges point up-right, exactly like a staircase drawn in an
 * oblique projection. With no right angles, no overlapping faces and no other
 * depth clue, the same outline reads as a staircase seen from above or from
 * below -- the ambiguous staircase (Schröder's staircase) -- and reading the
 * ribbon from the far end swaps the roles of the two short sides. Darkening one
 * set of faces or the other tips which reading the eye prefers: Shade #1
 * darkens the first face of each step, Shade #2 the second.
 *
 * Everything is computed with the game's real core
 * (staircase-illusion/staircase-illusion-core.js, copied into
 * src/generated/cores/ at build time as cores["staircase-illusion"]), on the
 * page's 460 x 460 board. Nothing is won or lost: changing any option marks the
 * picture "done". See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface Face {
  index: number;
  step: number;
  kind: number;
  points: Pt[];
  tone: string;
}

interface Metrics {
  width: number;
  height: number;
  m: number;
  a1: number;
  b1: number;
  a2: number;
  b2: number;
  c: number;
  e: number;
  x0: number;
  y0: number;
}

interface Layout { metrics: Metrics; quads: Face[]; end: Pt; }

interface StaircaseState {
  explored: boolean;
  A1: number;
  B1: number;
  A2: number;
  B2: number;
  C: number;
  E: number;
  N: number;
  shade: number;
}

interface Limit {
  min?: number;
  max?: number;
  step?: number;
  start?: number;
  values?: number[];
}

interface StaircaseIllusionCoreType {
  LIMITS: Record<string, Limit>;
  SLIDERS: string[];
  start(options?: Partial<StaircaseState>): StaircaseState;
  reset(state: StaircaseState): StaircaseState;
  withOption(state: StaircaseState, name: string, value: number): StaircaseState;
  metrics(state: StaircaseState, width: number, height: number): Metrics;
  layout(state: StaircaseState, width: number, height: number): Layout;
  tone(shade: number, index: number): string;
  result(state: StaircaseState): "done" | null;
  describe(state: StaircaseState, width: number, height: number): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): StaircaseIllusionCoreType => {
  const entry = (cores as unknown as Record<string, { StaircaseIllusionCore: StaircaseIllusionCoreType } | undefined>)["staircase-illusion"];
  if (!entry?.StaircaseIllusionCore) {
    throw new Error(
      'the generated cores have no "staircase-illusion" entry yet: add ' +
      '"staircase-illusion/staircase-illusion-core.js": ["StaircaseIllusionCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.StaircaseIllusionCore;
};

/** The page's SVG viewBox; its coordinates are the core's canvas. */
const CANVAS = { width: 460, height: 460 };

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const settingsOf = (s: StaircaseState) => ({
  A1: s.A1,
  B1: s.B1,
  A2: s.A2,
  B2: s.B2,
  C: s.C,
  E: s.E,
  N: s.N,
  shade: s.shade,
});

/**
 * The six sliders, the step count and the shading, each checked against the
 * core's own limits. `bad` reports the first problem (actions throw, the saved
 * position prefixes the message).
 */
function readSetting(C: StaircaseIllusionCoreType, source: Json, bad: (why: string) => never): StaircaseState {
  const options: Record<string, number> = {};
  for (const name of C.SLIDERS) {
    const lim = C.LIMITS[name] ?? {};
    const min = lim.min ?? 0;
    const max = lim.max ?? 2;
    const raw = source[name];
    if (raw === undefined || raw === null) bad(`"${name}" is missing`);
    const v = Number(raw);
    if (!Number.isFinite(v)) bad(`"${name}" must be a number, got ${JSON.stringify(raw)}`);
    if (v < min || v > max) bad(`"${name}" must be between ${min} and ${max}, got ${v}`);
    options[name] = v;
  }
  const nLim = C.LIMITS["N"] ?? {};
  const nMin = nLim.min ?? 1;
  const nMax = nLim.max ?? 10;
  const rawN = source["N"];
  if (rawN === undefined || rawN === null) bad(`"N" is missing`);
  const n = Number(rawN);
  if (!Number.isInteger(n) || n < nMin || n > nMax) {
    bad(`"N" must be a whole number of steps from ${nMin} to ${nMax}, got ${JSON.stringify(rawN)}`);
  }
  options["N"] = n;
  const shadeLim = C.LIMITS["shade"] ?? {};
  const shades = shadeLim.values ?? [0, 1, 2];
  const rawShade = source["shade"];
  if (rawShade === undefined || rawShade === null) bad(`"shade" is missing`);
  const shade = Number(rawShade);
  if (!shades.includes(shade)) {
    bad(`"shade" must be one of ${shades.join(", ")} (0 none, 1 the first face dark, 2 the second face dark), got ${JSON.stringify(rawShade)}`);
  }
  options["shade"] = shade;
  return C.start(options as Partial<StaircaseState>);
}

/** An action's setting: omitted arguments take the core's starting values. */
function actionSetting(C: StaircaseIllusionCoreType, args: Json): StaircaseState {
  const filled: Json = { ...C.start() };
  for (const [key, value] of Object.entries(args)) {
    if (value !== undefined && value !== null) filled[key] = value;
  }
  return readSetting(C, filled, (why) => {
    throw new Error(why);
  });
}

function toneCounts(quads: Face[]): { none: number; dark: number; light: number } {
  const counts = { none: 0, dark: 0, light: 0 };
  for (const q of quads) {
    if (q.tone === "dark") counts.dark++;
    else if (q.tone === "light") counts.light++;
    else counts.none++;
  }
  return counts;
}

const faceList = (quads: Face[]): Json[] =>
  quads.map((q) => ({ index: q.index, step: q.step, kind: q.kind, tone: q.tone, points: q.points }));

/** The four corners of the ribbon: the step chain's ends, and each plus the long side. */
function cornersOf(L: Layout) {
  const m = L.metrics;
  return {
    start: { x: m.x0, y: m.y0 },
    end: { x: L.end.x, y: L.end.y },
    startOfLongSide: { x: m.x0 + m.c, y: m.y0 - m.e },
    endOfLongSide: { x: L.end.x + m.c, y: L.end.y - m.e },
  };
}

/**
 * The two readings of the ribbon, as the logic test checks them: walk the
 * faces forwards, then walk them backwards from the far end with each step's
 * short side reversed. The same set of faces comes back exactly when the
 * picture is ambiguous.
 */
function readingsAgree(L: Layout): boolean {
  const key = (pts: Pt[]): string => pts.map((p) => `${p.x},${p.y}`).sort().join(" ");
  const forward = L.quads.map((q) => key(q.points)).sort();
  const backward: string[] = [];
  let p: Pt = { x: L.end.x, y: L.end.y };
  for (let i = L.quads.length - 1; i >= 0; i--) {
    const pts = L.quads[i].points;
    const d = { x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y };
    const w = { x: pts[3].x - pts[0].x, y: pts[3].y - pts[0].y };
    backward.push(key([
      p,
      { x: p.x - d.x, y: p.y - d.y },
      { x: p.x - d.x + w.x, y: p.y - d.y + w.y },
      { x: p.x + w.x, y: p.y + w.y },
    ]));
    p = { x: p.x - d.x, y: p.y - d.y };
  }
  return forward.join("|") === backward.sort().join("|");
}

interface Summary {
  settings: ReturnType<typeof settingsOf>;
  canvas: { width: number; height: number };
  metrics: Metrics;
  faces: Json[];
  faceCount: number;
  tones: { none: number; dark: number; light: number };
  corners: ReturnType<typeof cornersOf>;
  twoReadingsAgree: boolean;
  status: string;
}

/** What the core draws for a setting. */
function summary(C: StaircaseIllusionCoreType, s: StaircaseState): Summary {
  const L = C.layout(s, CANVAS.width, CANVAS.height);
  const m = L.metrics;
  return {
    settings: settingsOf(s),
    canvas: { width: m.width, height: m.height },
    metrics: m,
    faces: faceList(L.quads),
    faceCount: L.quads.length,
    tones: toneCounts(L.quads),
    corners: cornersOf(L),
    twoReadingsAgree: readingsAgree(L),
    status: C.describe(s, m.width, m.height),
  };
}

export function actions(): GameActions {
  return {
    drawing_metrics: {
      describe:
        "For a Staircase Illusion setting (six sliders A1, B1, A2, B2, C, E from 0 to 2, steps N from 1 to 10, shading 0 to 2), report the whole-number drawing metrics the applet uses on the page's 460 x 460 board: a1, b1, a2, b2, c, e and the starting corner x0, y0. Each step advances by (a1 + b2, b1 + a2), every long edge is c across and e up, and the margins show the ribbon is centred.",
      args: '{ "A1": 1, "B1": 1, "A2": 1, "B2": 1, "C": 1.01, "E": 1, "N": 5, "shade": 1 }',
      run: (args) => {
        const C = core();
        const s = actionSetting(C, args);
        const m = C.metrics(s, CANVAS.width, CANVAS.height);
        const across = s.N * (m.a1 + m.b2) + m.c;
        const down = s.N * (m.b1 + m.a2);
        const margins = {
          left: m.x0,
          right: m.width - across - m.x0,
          above: m.y0 - m.e,
          below: m.height - down - m.y0,
        };
        return {
          settings: settingsOf(s),
          canvas: { width: m.width, height: m.height },
          metrics: m,
          faceCount: 2 * s.N,
          ribbon: { across, down, longAcross: m.c, longRise: m.e },
          margins,
          centredToWithinOnePixel:
            Math.abs(margins.left - margins.right) <= 1 && Math.abs(margins.above - margins.below) <= 1,
          status: C.describe(s, m.width, m.height),
        };
      },
    },

    faces: {
      describe:
        "For a Staircase Illusion setting, list the 2N parallelogram faces in drawing order, each with its step, kind (0 uses the short side (A1, B1), 1 uses (A2, B2)), corner points and shading tone, plus the tone counts and whether reading the ribbon from the far end with the two steps swapped rebuilds exactly the same faces. That agreement is what lets the staircase be seen from above or from below.",
      args: '{ "A1": 1, "B1": 1, "A2": 1, "B2": 1, "C": 1.01, "E": 1, "N": 5, "shade": 2 }',
      run: (args) => {
        const C = core();
        const s = actionSetting(C, args);
        return summary(C, s);
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Staircase Illusion state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Staircase Illusion position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Staircase Illusion position: ${why}`);
  };
  const s = readSetting(C, state, bad);
  const explored = state.explored;
  if (explored !== undefined && typeof explored !== "boolean") {
    bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  }
  const reading = summary(C, s);
  return {
    valid: true,
    stateVersion,
    explored: explored === true,
    ...reading,
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: the page marks the picture done once any option changes. " +
      `${reading.faceCount} faces with ${reading.tones.dark} dark and ${reading.tones.light} light under shading ${s.shade}; ` +
      (reading.twoReadingsAgree
        ? "reading the ribbon from the far end with the two steps swapped rebuilds exactly the same faces, so the picture really has two consistent readings."
        : "the reversed reading does not rebuild the same faces at these settings, so one reading is forced."),
  };
}
