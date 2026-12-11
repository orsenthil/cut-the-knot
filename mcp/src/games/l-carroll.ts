/*
 * run_game_logic actions and saved-position reader for Lewis Carroll's
 * Bilateral Diagram.
 *
 * Everything is computed with the game's real core
 * (l-carroll/l-carroll-core.js, copied into src/generated/cores/ at build time
 * as cores["l-carroll"]). The square asks two yes-or-no questions about a
 * thing, x? and y?, so it has four boxes (x y, x y', x' y', x' y) and the four
 * lines between them. A place is 0..7 in that order, boxes then lines (left,
 * top, right, bottom); a counter there is 0 (none), 1 (red, "some exist") or
 * 2 (grey, "none exist"). Interpret reads the square back as sentences: the
 * reading is sound (every sentence holds in every world the counters allow)
 * but not complete (one red counter in x y already forces "Some x exist", and
 * only the two-attribute sentence is printed). Writing keeps the square
 * honest: a red line counter slides into the other box when one side turns
 * grey, and a red box counter clears the line counters it makes superfluous.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Sentence { kind: string; text: string; }
interface Drop { pos: number[]; ok: boolean; notes: string[]; }

interface LCarrollCoreType {
  EMPTY: number;
  RED: number;
  GRAY: number;
  N: number;
  LABELS: string[];
  empty(): number[];
  place(pos: number[], region: number, chip: number): Drop;
  interpret(pos: number[]): Sentence[];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LCarrollCoreType => {
  const entry = (cores as unknown as Record<string, { LCarrollCore: LCarrollCoreType } | undefined>)["l-carroll"];
  if (!entry?.LCarrollCore) {
    throw new Error(
      'the generated cores have no "l-carroll" entry yet: add ' +
      '"l-carroll/l-carroll-core.js": ["LCarrollCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LCarrollCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const key = (pos: number[]): string => pos.join(",");
const counterName = (C: LCarrollCoreType, v: number): "red" | "grey" | null =>
  v === C.RED ? "red" : v === C.GRAY ? "grey" : null;

const BOX_NAMES = ["x y", "x y'", "x' y'", "x' y"];
/* The two boxes each line separates, by line 0..3 (places 4..7). */
const LINE_BOXES: [number, number][] = [[3, 0], [0, 1], [1, 2], [2, 3]];

/** An 8-counter square: each entry 0 (empty), 1 (red) or 2 (grey). */
function readPos(v: unknown, what: string): number[] {
  if (!Array.isArray(v) || v.length !== 8) {
    throw new Error(`${what} must be an array of 8 counters (0 empty, 1 red, 2 grey), got ${JSON.stringify(v)}`);
  }
  return (v as unknown[]).map((x, i) => {
    if (x !== 0 && x !== 1 && x !== 2) {
      throw new Error(`${what}[${i}] must be 0 (empty), 1 (red) or 2 (grey), got ${JSON.stringify(x)}`);
    }
    return x as number;
  });
}

function readChip(C: LCarrollCoreType, v: unknown): number {
  if (v === "red") return C.RED;
  if (v === "grey") return C.GRAY;
  throw new Error(`argument "chip" must be "red" or "grey", got ${JSON.stringify(v)}`);
}

/** The worlds (4-bit sets of nonempty boxes) the counters allow. */
function allowedWorlds(pos: number[]): number[] {
  const out: number[] = [];
  for (let w = 0; w < 16; w++) {
    let ok = true;
    for (let box = 0; box < 4 && ok; box++) {
      const nonempty = (w >> box) & 1;
      if (pos[box] === 1 && !nonempty) ok = false;
      if (pos[box] === 2 && nonempty) ok = false;
    }
    for (let line = 0; line < 4 && ok; line++) {
      if (pos[4 + line] === 1) {
        const [a, b] = LINE_BOXES[line];
        if (!(((w >> a) & 1) || ((w >> b) & 1))) ok = false;
      }
    }
    if (ok) out.push(w);
  }
  return out;
}

function worldSummary(worlds: number[]) {
  const some = (box: number): boolean => worlds.some((w) => ((w >> box) & 1) === 1);
  const every = (box: number): boolean => worlds.length > 0 && worlds.every((w) => ((w >> box) & 1) === 1);
  return {
    possibleWorlds: worlds.length,
    mustBeNonempty: BOX_NAMES.filter((_, box) => every(box)),
    mayBeNonempty: BOX_NAMES.filter((_, box) => some(box)),
    mustBeEmpty: BOX_NAMES.filter((_, box) => !some(box)),
  };
}

/**
 * Can the applet reach this square from empty? The page assigns the core's
 * returned square even when a drop is refused (the applet's helpers may still
 * slide or remove a chip), so every returned square is explored, not only the
 * accepted ones.
 */
function reachableFromEmpty(C: LCarrollCoreType, target: number[]): boolean {
  const want = key(target);
  const first = C.empty();
  if (want === key(first)) return true;
  const seen = new Set<string>([key(first)]);
  const queue: number[][] = [first];
  while (queue.length) {
    const pos = queue.shift() as number[];
    for (let region = 0; region < C.N; region++) {
      for (const chip of [C.RED, C.GRAY]) {
        const next = C.place(pos, region, chip).pos;
        const k = key(next);
        if (!seen.has(k)) {
          if (k === want) return true;
          seen.add(k);
          queue.push(next);
        }
      }
    }
  }
  return false;
}

export function actions(): GameActions {
  return {
    drop_counter: {
      describe:
        "Drop a counter (`chip` \"red\" or \"grey\") on one `place` of a square with the core's own rules: 0-3 are the boxes x y, x y', x' y', x' y and 4-7 the lines left, top, right, bottom. Optionally start from an 8-counter `pos` (0 empty, 1 red, 2 grey) instead of the empty square. Returns whether the drop was accepted, the applet's notes (\"Moved red chip\", \"Removed red chip\", \"Causes conflict\", ...), the square before and after, and the reading of the result.",
      args: '{ "place": 5, "chip": "red" }',
      run: (args) => {
        const C = core();
        const place = num(args, "place");
        if (!Number.isInteger(place) || place < 0 || place >= C.N) {
          throw new Error(`argument "place" must be a whole number from 0 to ${C.N - 1}, got ${JSON.stringify(args.place)}`);
        }
        const chip = readChip(C, args.chip);
        const before = args.pos === undefined ? C.empty() : readPos(args.pos, 'argument "pos"');
        const out = C.place(before, place, chip);
        return {
          place,
          label: C.LABELS[place],
          chip: counterName(C, chip),
          accepted: out.ok,
          notes: out.notes,
          changed: key(before) !== key(out.pos),
          before,
          after: out.pos,
          reading: C.interpret(out.pos),
        };
      },
    },

    check_square: {
      describe:
        "Read an 8-counter square (0 empty, 1 red, 2 grey; boxes 0-3 then lines 4-7) with the core: every sentence Interpret prints, the worlds the counters allow (a world is the set of boxes that hold something), which boxes must or may hold something or must be empty, and whether the square is one the applet can reach from an empty board.",
      args: '{ "pos": [0, 0, 0, 1, 0, 0, 0, 0] }',
      run: (args) => {
        const C = core();
        const pos = readPos(args.pos, 'argument "pos"');
        const worlds = allowedWorlds(pos);
        return {
          pos,
          reading: C.interpret(pos),
          ...worldSummary(worlds),
          consistent: worlds.length > 0,
          reachableFromEmpty: reachableFromEmpty(C, pos),
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: LCarrollCoreType, state: Json): { pos: number[]; chip: "red" | "grey" } {
  const bad = (why: string): never => {
    throw new Error(`saved L-Carroll position: ${why}`);
  };
  const pos = readPos(state.pos, 'saved L-Carroll position: "pos"');
  if (!reachableFromEmpty(C, pos)) {
    bad("the counters are not a square the applet can reach from an empty board");
  }
  const chip = state.chip;
  if (chip !== "red" && chip !== "grey") {
    bad(`"chip" must be "red" or "grey", got ${JSON.stringify(chip)}`);
  }
  return { pos, chip: chip as "red" | "grey" };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported L-Carroll state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved L-Carroll position must be an object with pos and chip");
  const C = core();
  const s = savedState(C, state);
  const worlds = allowedWorlds(s.pos);
  return {
    valid: true,
    chipSelected: s.chip,
    counters: C.LABELS.map((label, place) => ({ place, label, counter: counterName(C, s.pos[place]) })),
    reading: C.interpret(s.pos),
    ...worldSummary(worlds),
    consistent: worlds.length > 0,
    finished: null,
    note:
      "Track.state saved the eight places (boxes x y, x y', x' y', x' y at 0..3; lines left, top, right, bottom at 4..7) and the selected counter, and the square is checked to be one the applet can reach from empty through the core's own placement rules (338 squares). " +
      "The reading is the core's Interpret: sound, since every sentence holds in every world the counters allow, but not complete - one red counter in x y already forces \"Some x exist\" and is not printed. " +
      "This is a demo with nothing to win or lose: finished is null because the record counts it done by exploration (time on the page and a few drops), which the saved position does not record.",
  };
}
