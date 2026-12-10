/*
 * run_game_logic actions and saved-position reader for Dots and Fractions.
 *
 * Each action calls the game's real core (dots-and-fractions/ in the site),
 * copied into src/generated/cores/ at build time. See _shared.ts for the
 * shape. The page saves the core state itself with Track.state:
 * { red, blue, yellow, linked, moves, explored }.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["dots-and-fractions"].DotsAndFractionsCore;

type Fraction = { num: number; den: number };
type State = {
  red: number;
  blue: number;
  yellow: number;
  linked: boolean;
  moves: number;
  explored: boolean;
};

const fmt = (list: Fraction[]): string[] => list.map((f) => `${f.num}/${f.den}`);

/** A directly-entered count: a whole number within the core's control range. */
function countArg(args: Json, key: string): number {
  const C = core();
  const v = num(args, key);
  if (!Number.isInteger(v) || v < C.MIN_COUNT || v > C.MAX_COUNT) {
    throw new Error(
      `argument "${key}" must be a whole number between ${C.MIN_COUNT} and ${C.MAX_COUNT}, got ${JSON.stringify(v)}`,
    );
  }
  return v;
}

function linkedArg(args: Json): boolean {
  const v = args.linked;
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") {
    throw new Error(`argument "linked" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/**
 * Build a starting position through the core. With linked true the core
 * sets yellow to red + blue (any yellow given is ignored, as on the page);
 * with linked false a yellow count is required.
 */
function readState(args: Json): State {
  const C = core();
  const red = countArg(args, "red");
  const blue = countArg(args, "blue");
  const linked = linkedArg(args);
  if (linked) return C.start({ red, blue, linked: true }) as State;
  if (args.yellow === undefined || args.yellow === null) {
    throw new Error('missing required argument "yellow" when "linked" is false');
  }
  return C.start({ red, blue, yellow: countArg(args, "yellow"), linked: false }) as State;
}

/** The core's reading of a position: counts, gcds, meetings and collapse. */
function reading(s: State) {
  const C = core();
  const c = C.coincidences(s) as {
    redBlue: Fraction[];
    redYellow: Fraction[];
    blueYellow: Fraction[];
    triple: Fraction[];
  };
  return {
    red: s.red,
    blue: s.blue,
    yellow: s.yellow,
    counts: C.counts(s),
    linked: s.linked,
    gcds: C.pairwiseGcds(s),
    pairwiseCoprime: C.pairwiseCoprime(s),
    collapsed: C.rowsCollapse(s),
    rowSpacing: C.rowSpacing(s),
    rowOffsets: C.rowOffsets(s),
    meetings: {
      redBlue: fmt(c.redBlue),
      redYellow: fmt(c.redYellow),
      blueYellow: fmt(c.blueYellow),
      triple: fmt(c.triple),
    },
    meetingCounts: {
      redBlue: c.redBlue.length,
      redYellow: c.redYellow.length,
      blueYellow: c.blueYellow.length,
      triple: c.triple.length,
    },
    meetingsText: C.meetingsText(s),
    describe: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    analyze: {
      describe:
        "For red, blue and yellow part counts (each 2 to 60; with `linked` true, yellow is red+blue instead), report the pairwise gcds, the interior fractions where each pair of rows meets, and whether all three rows collapse onto one line. Two rows meet inside exactly when the gcd of their counts is greater than 1, at 1/g, 2/g, ... for g = gcd.",
      args: '{ "red": 6, "blue": 10, "yellow": 15, "linked": false }',
      run: (args) => reading(readState(args)),
    },
    set_count: {
      describe:
        "Start from the given counts and change one colour (`red`, `blue` or `yellow`) to a new whole value of at least 2, using the core's setCount and respecting Link: while linked, yellow cannot be changed directly and changing red or blue resets yellow to red+blue. Returns the resulting counts with gcds, meetings and collapse reading; a value above 60 is clamped to 60 by the core.",
      args: '{ "red": 4, "blue": 6, "yellow": 10, "linked": true, "colour": "red", "value": 5 }',
      run: (args) => {
        const C = core();
        const state = readState(args);
        const colour = String(args.colour ?? "");
        if (!(C.COLOURS as string[]).includes(colour)) {
          throw new Error(
            `argument "colour" must be one of ${C.COLOURS.join(", ")}, got ${JSON.stringify(args.colour)}`,
          );
        }
        const value = num(args, "value");
        if (!Number.isInteger(value) || value < C.MIN_COUNT) {
          throw new Error(
            `argument "value" must be a whole number of at least ${C.MIN_COUNT}, got ${JSON.stringify(value)}`,
          );
        }
        const next = C.setCount(state, colour, value) as State | null;
        if (!next) {
          throw new Error(
            colour === "yellow" && state.linked
              ? 'cannot change "yellow" while "linked" is true: yellow is red + blue, so change red or blue, or set "linked" to false first'
              : `the core refused to set ${colour} to ${value}`,
          );
        }
        return {
          ...reading(next),
          changed: { colour, requestedValue: value, appliedValue: next[colour as keyof State] },
          moves: next.moves,
          explored: next.explored,
          result: C.result(next),
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page: the core state
 * { red, blue, yellow, linked, moves, explored }, rebuilt through the core
 * (preserving a linked yellow above the typed range, which is red + blue),
 * plus the gcds, interior meetings and collapse the core derives from it.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Dots and Fractions state version ${stateVersion}`);
  }
  const C = core();
  const red = countArg(state, "red");
  const blue = countArg(state, "blue");
  const yellow = num(state, "yellow");
  if (!Number.isInteger(yellow) || yellow < C.MIN_COUNT || yellow > 2 * C.MAX_COUNT) {
    throw new Error(
      `saved "yellow" must be a whole number between ${C.MIN_COUNT} and ${2 * C.MAX_COUNT}, got ${JSON.stringify(yellow)}`,
    );
  }
  const linked = linkedArg(state);
  const moves = state.moves === undefined || state.moves === null ? 0 : num(state, "moves");
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved "moves" must be a whole number of at least 0, got ${JSON.stringify(state.moves)}`);
  }
  if (state.explored !== undefined && typeof state.explored !== "boolean") {
    throw new Error(`saved "explored" must be true or false, got ${JSON.stringify(state.explored)}`);
  }
  const explored = state.explored === true;
  const rebuilt: State = {
    ...(C.start({ red, blue, yellow: C.clampCount(yellow), linked: false }) as State),
    yellow,
    linked,
    moves,
    explored,
  };
  return {
    ...reading(rebuilt),
    red,
    blue,
    yellow,
    linked,
    moves,
    explored,
    result: C.result(rebuilt),
    finished: C.result(rebuilt) !== null,
  };
}
