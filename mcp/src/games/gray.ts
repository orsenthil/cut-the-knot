/*
 * run_game_logic actions and saved-position reader for Gray.
 *
 * Everything is computed with the game's real core (gray/gray-core.js,
 * copied into src/generated/cores/ at build time as cores["gray"]). The table
 * lists the numbers 0, 1, 2, ... in binary beside their Gray codes, built by
 * reflection: start with 0 and 1, then put a 0 in front of the list in order
 * and a 1 in front of it backwards, until the codes are n digits long. That
 * list is also i XOR (i >> 1), and any two neighbours differ in exactly one
 * digit, which the applet highlights. The core reports that digit as an index
 * from the left of the string (changedBit). See _shared.ts for the module
 * shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface GrayPosition {
  digits: number;
  highlight: boolean;
  rows: number;
  explored: boolean;
}

interface GrayRow {
  index: number;
  binary: string;
  gray: string;
  last: string;
  change: number;
}

interface GrayCoreType {
  MIN_DIGITS: number;
  MAX_DIGITS: number;
  DEFAULT_DIGITS: number;
  PAGE_DIGITS: number;
  ROWS: number;
  clampDigits(n: number): number;
  start(options?: { digits?: number; highlight?: boolean; rows?: number }): GrayPosition;
  total(digits: number): number;
  grayCodes(n: number, cells: number): string[];
  binary(i: number, n: number): string;
  changedBit(a: string, b: string): number;
  rows(position: GrayPosition): GrayRow[];
  more(position: GrayPosition): boolean;
  result(position: GrayPosition): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): GrayCoreType => {
  const entry = (cores as unknown as Record<string, { GrayCore: GrayCoreType } | undefined>)["gray"];
  if (!entry?.GrayCore) {
    throw new Error(
      'the generated cores have no "gray" entry yet: add "gray/gray-core.js": ["GrayCore"] ' +
      "to scripts/build-index.mjs and rebuild",
    );
  }
  return entry.GrayCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const MAX_CODES = 64;

/** A whole-number argument inside the range the core allows for it. */
function whole(args: Json, key: string, min: number, max: number): number {
  const v = num(args, key);
  if (!Number.isInteger(v) || v < min || v > max) {
    throw new Error(
      `argument "${key}" must be a whole number from ${min} to ${max}, got ${JSON.stringify(args[key])}`,
    );
  }
  return v;
}

/** One code of the core's list, with the digit that differs from the code before it. */
function codeEntry(C: GrayCoreType, codes: string[], index: number, digits: number) {
  const change = index === 0 ? -1 : C.changedBit(codes[index - 1], codes[index]);
  return {
    index,
    binary: C.binary(index, digits),
    gray: codes[index],
    changedDigitFromLeft: change < 0 ? null : change,
    changedPlaceFromRight: change < 0 ? null : digits - 1 - change,
  };
}

export function actions(): GameActions {
  return {
    first_codes: {
      describe:
        "The first `count` Gray codes for `digits` digits (2 to 15), built by the core's reflected recursion. Each entry also gives the binary of its index and which digit differs from the code above it, counted from the left (0 is the leading digit) and from the right (0 is the units).",
      args: '{ "digits": 4, "count": 8 }',
      run: (args) => {
        const C = core();
        const digits = whole(args, "digits", C.MIN_DIGITS, C.MAX_DIGITS);
        const count = Math.min(whole(args, "count", 1, MAX_CODES), C.total(digits));
        // The core fills the list only up to entry `cells`, so count - 1 is enough.
        const codes = C.grayCodes(digits, count - 1);
        const entries = Array.from({ length: count }, (_, i) => codeEntry(C, codes, i, digits));
        return {
          digits,
          totalCodes: C.total(digits),
          entries,
          allDistinct: new Set(entries.map((e) => e.gray)).size === entries.length,
          everyNeighbourDiffersInOneDigit: entries.slice(1).every((e) => e.changedDigitFromLeft !== null),
          note:
            "changedDigitFromLeft is the core's changedBit index; changedPlaceFromRight is the same digit as a place value. The reflected list is the same sequence as i XOR (i >> 1).",
        };
      },
    },

    code_at: {
      describe:
        "The Gray code at one `index` (0 up to 2^digits - 1) for `digits` digits, with its binary, the digit that differs from the code before it, and whether it matches the closed form i XOR (i >> 1).",
      args: '{ "digits": 3, "index": 5 }',
      run: (args) => {
        const C = core();
        const digits = whole(args, "digits", C.MIN_DIGITS, C.MAX_DIGITS);
        const index = whole(args, "index", 0, C.total(digits) - 1);
        const codes = C.grayCodes(digits, index);
        const entry = codeEntry(C, codes, index, digits);
        const xor = (index ^ (index >> 1)).toString(2).padStart(digits, "0");
        return {
          digits,
          ...entry,
          matchesXorOfIndexAndHalf: entry.gray === xor,
          note: "The core builds the list by reflection; this checks each code against the closed form i XOR (i >> 1).",
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: GrayCoreType, state: Json): GrayPosition {
  const bad = (why: string): never => {
    throw new Error(`saved Gray position: ${why}`);
  };
  const { digits, highlight, rows, explored } = state;
  if (typeof digits !== "number" || !Number.isInteger(digits) || digits < C.MIN_DIGITS || digits > C.MAX_DIGITS) {
    bad(`"digits" must be a whole number from ${C.MIN_DIGITS} to ${C.MAX_DIGITS}, got ${JSON.stringify(digits)}`);
  }
  if (typeof highlight !== "boolean") bad(`"highlight" must be true or false, got ${JSON.stringify(highlight)}`);
  if (typeof rows !== "number" || !Number.isInteger(rows) || rows < 1 || rows > 1000) {
    bad(`"rows" must be a whole number of table cells from 1 to 1000, got ${JSON.stringify(rows)}`);
  }
  if (typeof explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  return {
    digits: digits as number,
    highlight: highlight as boolean,
    rows: rows as number,
    explored: explored as boolean,
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Gray state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Gray position must be an object with digits, highlight, rows and explored");
  const C = core();
  const s = savedState(C, state);
  const total = C.total(s.digits);
  const codes = C.grayCodes(s.digits, total - 1);
  const table = C.rows(s);
  const changingDigitInEachRow = table
    .filter((r) => r.change >= 0)
    .map((r) => ({
      row: r.index,
      changedDigitFromLeft: r.change,
      changedPlaceFromRight: s.digits - 1 - r.change,
    }));
  const result = C.result(s);
  return {
    digits: s.digits,
    highlight: s.highlight,
    tableRows: s.rows,
    totalCodes: total,
    moreCodesThanTheTableShows: C.more(s),
    codesShown: table.filter((r) => r.binary !== "").length,
    firstCode: codes[0],
    lastCode: codes[total - 1],
    lastCell: table[table.length - 1].last,
    changingDigitInEachRow,
    result,
    finished: result === "done",
    note:
      "This is a demo with nothing to win or lose; it counts as done once the player has changed the number of digits or toggled the highlight. " +
      "The highlight only colours the changing digit, it does not change the codes; the last table cell reads \"etc.\" when the table has no more cells than codes, and is blank otherwise.",
  };
}
