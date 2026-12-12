"use strict";

/*
 * Scrub Tile -- Alexander Bogomolny's applet ScrubTile (after Tom Rodgers).
 *
 * Ten three-letter words are placed in the ten cells of a ring so that any
 * two words next to each other in the ring share a letter. Each letter occurs
 * exactly twice among the ten words, so two words share at most one letter,
 * and the words form a graph: a vertex per word, an edge when two words share
 * a letter. A filled ring is exactly a Hamiltonian circuit of that graph.
 * Variant 2 (HOT, SUN) has one; variant 1 (HUT, SON) is the Petersen graph,
 * which has none.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, ScrubTileCore. A position is plain data,
 * { variant, cells } with cells[10] holding a word or null, so it can be saved
 * and handed to the tutor as it is. Every function returns a new position and
 * leaves the one it is given alone.
 */
const ScrubTileCore = (() => {
  const RING = 10;

  // The applet's Words table: variant 0 is "Variant #1" (the checked box at
  // start), variant 1 is "Variant #2". They differ only in HUT/SON against
  // HOT/SUN.
  const VARIANTS = [
    ["DIM", "WIT", "HUT", "MOB", "CUB", "CAR", "SAW", "SON", "HEN", "RED"],
    ["DIM", "WIT", "HOT", "MOB", "CUB", "CAR", "SAW", "SUN", "HEN", "RED"],
  ];

  const isVariant = (v) => v === 0 || v === 1;

  /** The ten words of one variant, in the applet's order. */
  function words(variant) {
    return VARIANTS[variant].slice();
  }

  /*
   * The applet's Match(a, b): true as soon as one letter of a is found in b.
   * Each letter occurs only twice, so "at least one" is "exactly one".
   */
  function shareLetter(a, b) {
    for (let i = 0; i < a.length; i++) if (b.indexOf(a[i]) !== -1) return true;
    return false;
  }

  /** The words that share a letter with this one (its graph neighbours). */
  function neighbours(variant, word) {
    return VARIANTS[variant].filter((w) => w !== word && shareLetter(word, w));
  }

  /** An empty ring: every word waits in the tray. */
  function start(variant = 0) {
    if (!isVariant(variant)) throw new Error("variant must be 0 or 1");
    return { variant, cells: new Array(RING).fill(null) };
  }

  function clone(state) {
    return { variant: state.variant, cells: state.cells.slice() };
  }

  /** The cell holding this word, or -1. */
  function cellOf(state, word) {
    return state.cells.indexOf(word);
  }

  /** The words not in the ring, in the applet's own order. */
  function tray(state) {
    return VARIANTS[state.variant].filter((w) => !state.cells.includes(w));
  }

  /*
   * Put a word in a cell. A word already in the ring leaves its old cell, and
   * a word already in the target cell goes back to the tray (the applet's
   * chain keeps only the last word dropped in a cell; this keeps its intent
   * without the stale index the applet can leave behind).
   */
  function place(state, word, cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= RING) return null;
    if (!VARIANTS[state.variant].includes(word)) return null;
    const next = clone(state);
    const old = next.cells.indexOf(word);
    if (old !== -1) next.cells[old] = null;
    next.cells[cell] = word;
    return next;
  }

  /** Take the word in a cell back to the tray. */
  function take(state, cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= RING) return null;
    const next = clone(state);
    next.cells[cell] = null;
    return next;
  }

  /** How many cells are filled. */
  function filled(state) {
    return state.cells.filter((w) => w !== null).length;
  }

  /** Adjacent filled cells whose words share no letter, as [cell, next]. */
  function badPairs(state) {
    const out = [];
    for (let i = 0; i < RING; i++) {
      const a = state.cells[i], b = state.cells[(i + 1) % RING];
      if (a !== null && b !== null && !shareLetter(a, b)) out.push([i, (i + 1) % RING]);
    }
    return out;
  }

  /** The applet's IsFinished: the ring is full and every neighbour pair shares a letter. */
  function ringOk(state) {
    return filled(state) === RING && badPairs(state).length === 0;
  }

  /** "done" once the ring closes; a demo has no win or loss beyond that. */
  function result(state) {
    return ringOk(state) ? "done" : null;
  }

  return {
    RING,
    words,
    shareLetter,
    neighbours,
    start,
    cellOf,
    tray,
    place,
    take,
    filled,
    badPairs,
    ringOk,
    result,
  };
})();
