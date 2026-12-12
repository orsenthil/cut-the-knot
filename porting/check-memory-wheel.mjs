#!/usr/bin/env node
"use strict";

/*
 * Logic test for memory-wheel/memory-wheel-core.js.
 *
 *   node porting/check-memory-wheel.mjs
 *
 * Checked: the greedy rule against a second transcription of the applet's
 * method (a Hashtable of strings, as in GetDeBruijn) for every radix 2..15
 * and every n 2..15 where radix^n is small enough to run in full, and the
 * claims of the cut-the-knot pages: the string never gets stuck, it has
 * radix^n + n - 1 symbols, every n-tuple appears exactly once round the ring,
 * and every (n-1)-tuple appears exactly radix times.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("memory-wheel/memory-wheel-core.js", "MemoryWheelCore");
const S = C.SYMBOLS;

/* The applet's own method, again, straight from GetDeBruijn's bytecode:
 * a string and a Hashtable keyed by strings. */
function appletMethod(N, Radix, maxLen) {
  const Hash = new Map();
  const L2 = Math.pow(Radix, N) - 1;
  let str = "0".repeat(N);
  Hash.set(str, str);
  for (let i = 0; i < L2; i++) {
    const tail = str.substring(str.length - N + 1);
    let found = false;
    for (let d = Radix - 1; !found && d > -1; d--) {
      const key = tail + S[d];
      if (Hash.get(key) === undefined) {
        str += S[d];
        Hash.set(key, key);
        found = true;
      }
    }
    if (!found) { str = "ERROR"; break; }
    if (str.length >= maxLen) break;
  }
  return str;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  check("a new game is not over", C.result(s) === null);
  equal("defaults n=5 radix=2", [s.n, s.radix], [5, 2]);
  equal("the binary n=5 string starts with 5 zeros then ones", s.text.slice(0, 8), "00000111");
  equal("known dBC(2,3) string (greedy, largest first)", C.start({ n: 3, radix: 2 }).text, "0001110100");
  equal("known dBC(3,2)", C.start({ n: 2, radix: 3 }).text, "0022120110");
  const lo = C.start({ n: -4, radix: 99 });
  equal("options are clamped to 2..15", [lo.n, lo.radix], [2, 15]);
  check("moving the window wraps round the ring", C.move(C.start({ n: 3, radix: 2 }), "prev").at === 7);
  check("a window position outside the ring is refused", C.move(C.start({ n: 3, radix: 2 }), { at: 8 }) === null);
  check("a nonsense move is refused", C.move(s, "sideways") === null);
  check("moves do not change the old position", (() => { const t = C.start({}); C.move(t, "next"); return t.at === 0; })());
  equal("window reads round the ring", C.windowAt(C.start({ n: 3, radix: 2 }), 7), "100"); // positions 7,0,1 of 00011101
}

/* ------------------------------------------- 2. every case, where it is small */

let cases = 0;
let tupleCases = 0;
for (let radix = C.MIN; radix <= C.MAX; radix++) {
  for (let n = C.MIN; n <= C.MAX; n++) {
    const size = Math.pow(radix, n);
    if (size > 200000) break;
    cases++;
    const digits = C.generate(n, radix, Infinity);
    const tag = `radix ${radix} n ${n}`;
    if (!digits) { check(`${tag}: greedy never gets stuck`, false); continue; }
    if (digits.length !== size + n - 1) check(`${tag}: length radix^n + n - 1`, false, String(digits.length));
    // Every n-tuple once round the ring.
    const ring = digits.slice(0, size);
    const seen = new Set();
    let dup = false;
    for (let i = 0; i < size; i++) {
      let key = 0;
      for (let j = 0; j < n; j++) key = key * radix + ring[(i + j) % size];
      if (seen.has(key)) dup = true;
      seen.add(key);
    }
    if (dup || seen.size !== size) check(`${tag}: every n-tuple exactly once`, false);
    // The tail is the start again, so the linear string has no new tuple.
    for (let j = 0; j < n - 1; j++) if (digits[size + j] !== ring[j]) check(`${tag}: tail repeats the start`, false);
    // Every (n-1)-tuple appears exactly radix times round the ring.
    if (n >= 2 && size <= 20000) {
      const cnt = new Map();
      for (let i = 0; i < size; i++) {
        let key = 0;
        for (let j = 0; j < n - 1; j++) key = key * radix + ring[(i + j) % size];
        cnt.set(key, (cnt.get(key) || 0) + 1);
      }
      let ok = cnt.size === Math.pow(radix, n - 1);
      for (const v of cnt.values()) if (v !== radix) ok = false;
      if (!ok) check(`${tag}: every (n-1)-tuple exactly radix times`, false);
      tupleCases++;
    }
  }
}
check(`greedy string is a de Bruijn cycle in all ${cases} sizes tried`, cases > 40);
check(`(n-1)-tuples counted in ${tupleCases} sizes`, tupleCases > 30);
// Sanity: the full spinner range is covered where it can be.
check("radix 15 n 2..4 were run", C.generate(4, 15, Infinity).length === 15 ** 4 + 3);
check("radix 2 n 15 was run", C.generate(15, 2, Infinity).length === 2 ** 15 + 14);

/* ----------------------------- 3. the same answers as the applet's own method */

{
  let same = 0, bad = 0;
  for (let radix = C.MIN; radix <= C.MAX; radix++) {
    for (let n = C.MIN; n <= C.MAX; n++) {
      if (Math.pow(radix, n) > 60000) break;
      const a = appletMethod(n, radix, Infinity);
      const b = C.generate(n, radix, Infinity).map((d) => S[d]).join("");
      if (a === b) same++; else bad++;
      // The capped string is a prefix of the full one, as the applet's early break gives.
      const cap = 37;
      const c = C.generate(n, radix, cap);
      const full = a.slice(0, cap);
      if (toStr(c) !== full) bad++;
      const ap = appletMethod(n, radix, cap);
      if (ap !== full) bad++;
    }
  }
  check(`the core and the Hashtable method agree on ${same} sizes, capped and full`, bad === 0 && same > 40, `${bad} differ`);
}

function toStr(d) { return d.map((x) => S[x]).join(""); }

/* The page's own start with the cap: the shown string is a prefix of the full one. */
{
  const s = C.start({ n: 10, radix: 3 });
  equal("a long string is cut at the cap", s.text.length, C.CAP);
  check("and says it was cut", s.truncated === true);
  equal("but knows its full length", s.length, 3 ** 10 + 9);
  equal("exact size at the largest options", C.start({ n: 15, radix: 15 }).ring, "437893890380859375");
  equal("exact length at the largest options", C.start({ n: 15, radix: 15 }).lengthText, "437893890380859389");
  const t = C.start({ n: 4, radix: 2 });
  check("a short one is whole", !t.truncated && t.text.length === t.length);
}

/* The window: every position reads a tuple, all different, over the whole ring. */
{
  for (const [n, radix] of [[2, 2], [3, 2], [4, 3], [5, 2], [3, 5]]) {
    let s = C.start({ n, radix });
    const seen = new Set();
    for (let i = 0; i < C.positions(s); i++) {
      seen.add(C.windowAt(s, s.at));
      s = C.move(s, "next");
    }
    check(`dBC(${radix},${n}): walking the window shows ${radix ** n} different strings`, seen.size === radix ** n && s.at === 0);
  }
  const t = C.start({ n: 12, radix: 2 }); // cut
  check("a cut string has every shown window whole", t.truncated && C.windowAt(t, C.positions(t) - 1) !== null);
}

done("memory-wheel");
