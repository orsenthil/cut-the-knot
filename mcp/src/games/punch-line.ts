/*
 * run_game_logic actions and saved-position reader for Punch Line.
 *
 * Everything is computed with the game's real core
 * (punch-line/punch-line-core.js, copied into src/generated/cores/ at build
 * time as cores["punch-line"]). The applet is a one-line banner: it repeats a
 * message - the question "What Is It?", or the punch line while hovered -
 * across the canvas, keeping one more whole copy only while the line plus the
 * next copy still fits, then centres the line with Java's integer division,
 * which truncates toward zero (so an over-wide line starts left of the edge
 * and -1/2 is 0, not -1). Every copy is followed by a space that is added
 * after the fit test, so the finished line can be one space wider than the
 * banner. There is nothing to win: it is a demo, done once the punch line has
 * been seen.
 *
 * The page measures text with the browser's font; here a made-up font is used
 * instead - every character `charWidth` units wide, half the font size by
 * default - so the reader plays the part the canvas plays in the page.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface PunchState {
  width: number;
  height: number;
  fontSize: number;
  punch: string;
  url: string;
  hovered: boolean;
  revealed: boolean;
}
type Measure = (s: string) => number;
interface Colors { background: string; foreground: string; }

interface PunchLineCoreType {
  QUESTION: string;
  DEFAULTS: { punch: string; url: string; fontSize: number; width: number; height: number };
  start(options?: Partial<PunchState>): PunchState;
  announce(text: string, width: number, measure: Measure): string;
  message(s: PunchState): string;
  colors(s: PunchState): Colors;
  line(s: PunchState, measure: Measure): string;
  place(s: PunchState, measure: Measure, ascent: number, descent: number): { x: number; y: number };
  hover(s: PunchState, on: boolean): PunchState;
  result(s: PunchState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PunchLineCoreType => {
  const entry = (cores as unknown as Record<string, { PunchLineCore: PunchLineCoreType } | undefined>)["punch-line"];
  if (!entry?.PunchLineCore) {
    throw new Error(
      'the generated cores have no "punch-line" entry yet: add ' +
      '"punch-line/punch-line-core.js": ["PunchLineCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PunchLineCore;
};

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const bool = (args: Json, key: string, fallback: boolean): boolean => {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
};

const positive = (v: number, what: string): number => {
  if (!(v > 0)) throw new Error(`${what} must be a positive number, got ${v}`);
  return v;
};

/** A made-up font: every character, space included, is the same width. */
const uniformFont = (charWidth: number): Measure => (s) => s.length * charWidth;

/** The banner the core computes from a state, with the made-up font. */
function summary(C: PunchLineCoreType, s: PunchState, charWidth: number): Json {
  const measure = uniformFont(charWidth);
  const message = C.message(s);
  const line = C.line(s, measure);
  const at = C.place(s, measure, s.fontSize * 0.8, s.fontSize * 0.2);
  const lineWidth = measure(line);
  return {
    message,
    line,
    copies: message.length > 0 ? line.length / (message.length + 1) : 0,
    width: s.width,
    height: s.height,
    fontSize: s.fontSize,
    charWidth,
    lineWidth,
    roomLeft: s.width - lineWidth,
    widerThanBanner: lineWidth > s.width,
    lineIsMaximal: lineWidth + measure(message) >= s.width,
    x: at.x,
    y: at.y,
    colors: C.colors(s),
    hovered: s.hovered,
    punchSeen: s.revealed,
    coreResult: C.result(s),
  };
}

const stateFrom = (C: PunchLineCoreType, args: Json): PunchState =>
  C.hover(
    C.start({
      width: positive(num(args, "width", C.DEFAULTS.width), 'argument "width"'),
      height: positive(num(args, "height", C.DEFAULTS.height), 'argument "height"'),
      fontSize: positive(num(args, "fontSize", C.DEFAULTS.fontSize), 'argument "fontSize"'),
      punch: args["punch"] === undefined ? C.DEFAULTS.punch : String(args["punch"]),
    }),
    bool(args, "hovered", false),
  );

const NOTE =
  "Each copy of the message is followed by a space added after the fit test, so the line can be one space wider than the banner; " +
  "x is centred with Java's integer division, which truncates toward zero (the odd pixel rounds up, and an over-wide line starts " +
  "left of the edge), while y centres the ascent and descent in the height. " +
  "The page measures the real font; here every character is `charWidth` units wide (half the font size unless given).";

export function actions(): GameActions {
  return {
    layout: {
      describe:
        "Repeat the message across a banner and report what the core draws: the repeated line, how many whole copies fit, its width, and the centred x and y. The message is the question, or the punch line while `hovered`. A made-up font is used, every character `charWidth` wide (default half the font size), since the real page measures the browser's font.",
      args: '{ "punch": "Here we go!", "hovered": true, "width": 640, "fontSize": 30 }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const charWidth = positive(num(args, "charWidth", s.fontSize / 2), 'argument "charWidth"');
        return { ...summary(C, s, charWidth), question: C.QUESTION, note: NOTE };
      },
    },

    hover: {
      describe:
        "Hover the banner in or out: the message swaps from the question to the punch line (or back), the background and text colours swap roles, and once the punch line has been seen the core marks the exploration done. Hovering twice is the identity: the question and the original colours come back.",
      args: '{ "punch": "Here we go!", "on": true }',
      run: (args) => {
        const C = core();
        const punch = args["punch"] === undefined ? C.DEFAULTS.punch : String(args["punch"]);
        const on = bool(args, "on", true);
        const view = (s: PunchState) => ({
          message: C.message(s),
          colors: C.colors(s),
          hovered: s.hovered,
          punchSeen: s.revealed,
          coreResult: C.result(s),
        });
        const before = C.start({ punch });
        const after = C.hover(before, on);
        return {
          before: view(before),
          after: view(after),
          afterHoveringAgain: view(C.hover(after, !on)),
          note: "There is no win or loss: coreResult is \"done\" once the punch line has been seen, else null.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Punch Line state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Punch Line position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Punch Line position: ${why}`);
  };
  const dimension = (key: string): number => {
    const v = state[key];
    if (!finite(v) || v <= 0) bad(`"${key}" must be a positive number, got ${JSON.stringify(v)}`);
    return v as number;
  };
  const width = dimension("width");
  const height = dimension("height");
  const fontSize = dimension("fontSize");
  const { punch, url, hovered, revealed } = state;
  if (typeof punch !== "string") bad(`"punch" must be a string, got ${JSON.stringify(punch)}`);
  if (typeof url !== "string") bad(`"url" must be a string, got ${JSON.stringify(url)}`);
  if (typeof hovered !== "boolean") bad(`"hovered" must be true or false, got ${JSON.stringify(hovered)}`);
  if (typeof revealed !== "boolean") bad(`"revealed" must be true or false, got ${JSON.stringify(revealed)}`);
  const s: PunchState = {
    width,
    height,
    fontSize,
    punch: punch as string,
    url: url as string,
    hovered: hovered as boolean,
    revealed: revealed as boolean,
  };
  return {
    valid: true,
    ...summary(C, s, fontSize / 2),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: coreResult is \"done\" once the punch line has been seen, else null. " +
      "The saved state has no text measurements, so the line is recomputed with a made-up font: every character is half the saved font size wide. " +
      NOTE,
  };
}
