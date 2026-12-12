/*
 * run_game_logic actions and saved-position reader for Scrub Tile.
 *
 * Everything is computed with the game's real core
 * (scrub-tile/scrub-tile-core.js, copied into src/generated/cores/ at build
 * time as cores["scrub-tile"]). Ten three-letter tiles sit in a ring of ten
 * cells; two tiles may be neighbours only when they share a letter, and since
 * every letter occurs exactly twice among the ten words, two words share at
 * most one letter and each word has exactly three partners. The words are a
 * graph with a dot per word and an edge when two words share a letter, so a
 * filled ring is a Hamiltonian circuit of that graph. Variant 1 (the page's
 * numbering; HUT, SON) is the Petersen graph and has no such circuit, while
 * variant 2 (HOT, SUN) has six loops. The page marks the ring closed as done.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface ScrubState { variant: number; cells: (string | null)[]; }

interface ScrubTileCoreType {
  RING: number;
  words(variant: number): string[];
  shareLetter(a: string, b: string): boolean;
  neighbours(variant: number, word: string): string[];
  start(variant?: number): ScrubState;
  cellOf(state: ScrubState, word: string): number;
  tray(state: ScrubState): string[];
  place(state: ScrubState, word: string, cell: number): ScrubState | null;
  take(state: ScrubState, cell: number): ScrubState | null;
  filled(state: ScrubState): number;
  badPairs(state: ScrubState): number[][];
  ringOk(state: ScrubState): boolean;
  result(state: ScrubState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ScrubTileCoreType => {
  const entry = (cores as unknown as Record<string, { ScrubTileCore: ScrubTileCoreType } | undefined>)["scrub-tile"];
  if (!entry?.ScrubTileCore) {
    throw new Error(
      'the generated cores have no "scrub-tile" entry yet: add ' +
      '"scrub-tile/scrub-tile-core.js": ["ScrubTileCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ScrubTileCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The saved variant is the core's index 0 or 1; the page calls them Variant 1 and Variant 2. */
const variantIndex = (C: ScrubTileCoreType, v: unknown, fallback?: number): number => {
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error('missing required argument "variant" (0 for the page\'s Variant 1, 1 for Variant 2)');
  }
  const n = Number(v);
  if (!Number.isInteger(n) || (n !== 0 && n !== 1)) {
    throw new Error(`"variant" must be 0 or 1 (0 is the page's Variant 1, HUT and SON; 1 is Variant 2, HOT and SUN), got ${JSON.stringify(v)}`);
  }
  C.start(n); // the core's own check, kept as the authority
  return n;
};

const variantName = (variant: number): string =>
  variant === 0 ? "Variant 1 (HUT, SON), the Petersen graph, which has no closed loop" : "Variant 2 (HOT, SUN), which has six closed loops";

/** The words of a variant, checked against the core's own list. */
const wordOf = (C: ScrubTileCoreType, variant: number, raw: unknown, key: string): string => {
  const known = C.words(variant);
  if (typeof raw !== "string" || !known.includes(raw)) {
    throw new Error(`"${key}" must be one of ${known.join(", ")}, got ${JSON.stringify(raw)}`);
  }
  return raw;
};

/** What the core says about a ring: cells, filled count, failing neighbour pairs and the result. */
function summary(C: ScrubTileCoreType, s: ScrubState): Json {
  const result = C.result(s);
  return {
    variant: s.variant,
    variantName: variantName(s.variant),
    cells: s.cells,
    filled: C.filled(s),
    tray: C.tray(s),
    badEdges: C.badPairs(s).map(([a, b]) => ({ cells: [a, b], words: [s.cells[a], s.cells[b]] })),
    closedRing: C.ringOk(s),
    result,
    finished: result === "done",
  };
}

export function actions(): GameActions {
  return {
    graph: {
      describe:
        "The ten words of one variant as a graph: a dot per word and an edge whenever two words share a letter. Every letter occurs exactly twice, so every word has exactly three neighbours. Variant 0 is the page's Variant 1 (HUT, SON), the Petersen graph, which has no loop through all ten words; variant 1 is Variant 2 (HOT, SUN), which has six.",
      args: '{ "variant": 1 }',
      run: (args) => {
        const C = core();
        const variant = variantIndex(C, args["variant"], 0);
        const words = C.words(variant);
        const edges: [string, string][] = [];
        words.forEach((a, i) => {
          for (const b of words.slice(i + 1)) if (C.shareLetter(a, b)) edges.push([a, b]);
        });
        const neighbours: Json = {};
        for (const w of words) neighbours[w] = C.neighbours(variant, w);
        return {
          variant,
          variantName: variantName(variant),
          words,
          neighbours,
          edges: edges.map(([a, b]) => `${a}-${b}`),
          edgeCount: edges.length,
          degree: words.length ? C.neighbours(variant, words[0]).length : 0,
        };
      },
    },

    move_word: {
      describe:
        "Put a word in a cell of the ring, or take a cell's word back to the tray by leaving `word` out. Returns the ring afterwards: how many cells are filled, which neighbouring pairs share no letter, and whether the ring is closed (all ten filled with every neighbour pair sharing a letter), which the page marks done.",
      args: '{ "variant": 1, "word": "HOT", "cell": 2 }',
      run: (args) => {
        const C = core();
        const variant = variantIndex(C, args["variant"], 0);
        const cell = num(args, "cell");
        if (!Number.isInteger(cell) || cell < 0 || cell >= C.RING) {
          throw new Error(`"cell" must be an integer 0..${C.RING - 1}, got ${JSON.stringify(args["cell"])}`);
        }
        const raw = args["word"];
        let s: ScrubState;
        let moved: Json;
        if (raw === undefined || raw === null) {
          const next = C.take(C.start(variant), cell);
          if (!next) throw new Error(`cannot take cell ${cell}`);
          s = next;
          moved = { took: true, cell };
        } else {
          const word = wordOf(C, variant, raw, "word");
          const next = C.place(C.start(variant), word, cell);
          if (!next) throw new Error(`cannot place ${word} in cell ${cell}`);
          s = next;
          moved = { took: false, word, cell };
        }
        return { moved, ...summary(C, s) };
      },
    },

    adjacency: {
      describe:
        "Whether two words of a variant share a letter, so they may sit next to each other in the ring, with each word's three graph neighbours.",
      args: '{ "variant": 1, "a": "HOT", "b": "MOB" }',
      run: (args) => {
        const C = core();
        const variant = variantIndex(C, args["variant"], 0);
        const a = wordOf(C, variant, args["a"], "a");
        const b = wordOf(C, variant, args["b"], "b");
        return {
          variant,
          a,
          b,
          shareLetter: C.shareLetter(a, b),
          canBeNeighbours: C.shareLetter(a, b),
          aNeighbours: C.neighbours(variant, a),
          bNeighbours: C.neighbours(variant, b),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Scrub Tile state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Scrub Tile position must be an object");
  const C = core();
  const variant = variantIndex(C, state.variant);
  const known = C.words(variant);
  const raw = state.cells;
  if (!Array.isArray(raw) || raw.length !== C.RING) {
    throw new Error(`saved Scrub Tile position: "cells" must be an array of ${C.RING} entries, each a word or null, got ${JSON.stringify(raw)}`);
  }
  const seen = new Set<string>();
  const cells: (string | null)[] = raw.map((w: unknown, i: number) => {
    if (w === null) return null;
    if (typeof w !== "string" || !known.includes(w)) {
      throw new Error(`saved Scrub Tile position: cells[${i}] must be null or one of ${known.join(", ")}, got ${JSON.stringify(w)}`);
    }
    if (seen.has(w)) {
      throw new Error(`saved Scrub Tile position: cells[${i}] repeats ${w}; each word can be in the ring only once`);
    }
    seen.add(w);
    return w;
  });
  const s: ScrubState = { variant, cells };
  const reading = summary(C, s);
  return {
    valid: true,
    stateVersion,
    ...reading,
    note:
      "The ring is closed when all ten cells are filled and every pair of neighbours shares a letter; the page then marks the play done. " +
      (variant === 0
        ? "This variant is the Petersen graph: fill all ten cells and the ring still cannot close."
        : "This variant has six closed loops, counting a loop once however it is rotated or reversed."),
  };
}
