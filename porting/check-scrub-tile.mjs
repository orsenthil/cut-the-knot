#!/usr/bin/env node
"use strict";

/*
 * Logic test for scrub-tile/scrub-tile-core.js.
 *
 *   node porting/check-scrub-tile.mjs
 *
 * Checks, exhaustively wherever the ten words allow:
 *   - every letter occurs exactly twice, so two words share at most one
 *     letter (as the Word Ways article on the puzzle notes);
 *   - a second, literal transcription of ScrubTileCanvas.Match and
 *     IsFinished agrees with shareLetter and ringOk over all 20x20 word
 *     pairs and over all 10! arrangements of each variant (plus every
 *     partial placement of up to four words);
 *   - the words' graph is 3-regular on 10 vertices, variant 0 has girth 5
 *     and is isomorphic to the Petersen graph, and a full search finds no
 *     Hamiltonian circuit in variant 0 but six in variant 1;
 *   - the page's claims: the two variants differ only in HUT/SON against
 *     HOT/SUN, the first is the Petersen graph (unsolvable), the second is
 *     solvable, and a solution is a Hamiltonian circuit;
 *   - place, take and tray keep each word in at most one cell and never
 *     change the position they are given.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("scrub-tile/scrub-tile-core.js", "ScrubTileCore");
const VARIANTS = [C.words(0), C.words(1)];
// The applet's own names: its Variant #1 is row 0 (HUT, SON), #2 is row 1.
const VNAME = ["variant 1 (HUT, SON)", "variant 2 (HOT, SUN)"];

/* ------------------------------- the applet's methods, transcribed again */

/** ScrubTileCanvas.Match, straight from javap: any letter of s1 found in s2. */
function originalMatch(s1, s2) {
  const n = s1.length; // the applet calls String.length()
  for (let i = 0; i < n; i++) {
    if (s2.indexOf(s1.substring(i, i + 1)) !== -1) return true; // String.indexOf
  }
  return false;
}

/** IsFinished: every chain entry non-null, and every neighbour pair matched. */
function originalIsFinished(chain) {
  const n = chain.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (chain[i] === null || chain[j] === null) return false;
    if (!originalMatch(chain[i], chain[j])) return false;
  }
  return true;
}

/* ------------------------------------------------------------ utilities */

/** Heap's algorithm, for the 10! arrangements. */
function* permutations(a) {
  const n = a.length;
  const c = new Array(n).fill(0);
  yield a.slice();
  let i = 0;
  while (i < n) {
    if (c[i] < i) {
      if (i % 2 === 0) [a[0], a[i]] = [a[i], a[0]];
      else [a[c[i]], a[i]] = [a[i], a[c[i]]];
      yield a.slice();
      c[i]++;
      i = 0;
    } else {
      c[i] = 0;
      i++;
    }
  }
}

function adjacency(variant) {
  const ws = VARIANTS[variant];
  return ws.map((w) => {
    const out = [];
    ws.forEach((x, j) => {
      if (x !== w && C.shareLetter(w, x)) out.push(j);
    });
    return out;
  });
}

/** The Petersen graph as it is usually drawn: a pentagon, a star, five spokes. */
function petersen() {
  const adj = Array.from({ length: 10 }, () => []);
  const add = (a, b) => { adj[a].push(b); adj[b].push(a); };
  for (let i = 0; i < 5; i++) add(i, (i + 1) % 5);          // outer pentagon
  for (let i = 0; i < 5; i++) add(5 + i, 5 + ((i + 2) % 5)); // inner star
  for (let i = 0; i < 5; i++) add(i, 5 + i);                 // spokes
  return adj;
}

/** Brute-force graph isomorphism by backtracking (ten vertices). */
function isomorphic(g1, g2) {
  const n = g1.length;
  const map = new Array(n).fill(-1);
  const used = new Array(n).fill(false);
  function go(i) {
    if (i === n) return true;
    for (let j = 0; j < n; j++) {
      if (used[j] || g1[i].length !== g2[j].length) continue;
      let ok = true;
      for (let k = 0; k < i && ok; k++) {
        if (g1[i].includes(k) !== g2[j].includes(map[k])) ok = false;
      }
      if (!ok) continue;
      map[i] = j;
      used[j] = true;
      if (go(i + 1)) return true;
      used[j] = false;
      map[i] = -1;
    }
    return false;
  }
  return go(0);
}

/** Shortest cycle: BFS from every vertex, and every non-tree edge closes one. */
function girth(adj) {
  let best = Infinity;
  for (let s = 0; s < adj.length; s++) {
    const dist = new Array(adj.length).fill(-1);
    const parent = new Array(adj.length).fill(-1);
    dist[s] = 0;
    const queue = [s];
    for (let q = 0; q < queue.length; q++) {
      const u = queue[q];
      for (const w of adj[u]) {
        if (dist[w] === -1) {
          dist[w] = dist[u] + 1;
          parent[w] = u;
          queue.push(w);
        }
      }
    }
    for (let u = 0; u < adj.length; u++) {
      for (const w of adj[u]) {
        if (w > u && parent[u] !== w && parent[w] !== u) best = Math.min(best, dist[u] + dist[w] + 1);
      }
    }
  }
  return best;
}

/** Every Hamiltonian circuit, counting each undirected one once. */
function hamiltonianCircuits(adj) {
  let directed = 0;
  function dfs(path, used) {
    const last = path[path.length - 1];
    if (path.length === adj.length) {
      if (adj[last].includes(0)) directed++;
      return;
    }
    for (const n of adj[last]) {
      if (used.has(n)) continue;
      used.add(n);
      path.push(n);
      dfs(path, used);
      path.pop();
      used.delete(n);
    }
  }
  dfs([0], new Set([0]));
  return directed / 2; // each circuit is walked in two directions
}

/* ------------------------------------------- 1. the words and the letters */

{
  const article = "every letter occurs exactly twice and any two letters occur in at most one word";
  for (let v = 0; v < 2; v++) {
    const ws = VARIANTS[v];
    check(`${VNAME[v]}: ten three-letter words`, ws.length === 10 && ws.every((w) => /^[A-Z]{3}$/.test(w)));

    const count = {};
    for (const w of ws) for (const ch of w) count[ch] = (count[ch] || 0) + 1;
    const letters = Object.keys(count);
    check(`${VNAME[v]}: fifteen letters, each exactly twice (${article})`,
      letters.length === 15 && letters.every((ch) => count[ch] === 2));

    // Each letter appears in exactly two words, so a pair of words can share
    // a letter at most once: "share a letter" is "share one common letter".
    let pairOk = true;
    for (let i = 0; i < ws.length; i++) {
      for (let j = i + 1; j < ws.length; j++) {
        const shared = ws[i].split("").filter((ch) => ws[j].includes(ch));
        if (new Set(shared).size !== shared.length || shared.length > 1) pairOk = false;
      }
    }
    check(`${VNAME[v]}: two words share at most one letter`, pairOk);
  }

  const diff = [];
  for (let i = 0; i < 10; i++) if (VARIANTS[0][i] !== VARIANTS[1][i]) diff.push(i);
  equal("the variants differ only at positions 2 and 7", diff, [2, 7]);
  equal("variant 1 has HUT and SON", [VARIANTS[0][2], VARIANTS[0][7]], ["HUT", "SON"]);
  equal("variant 2 has HOT and SUN", [VARIANTS[1][2], VARIANTS[1][7]], ["HOT", "SUN"]);
}

/* -------------------------- 2. Match against shareLetter, every word pair */

{
  const all = [...new Set([...VARIANTS[0], ...VARIANTS[1]])];
  let mismatches = 0;
  for (const a of all) for (const b of all) if (C.shareLetter(a, b) !== originalMatch(a, b)) mismatches++;
  check(`shareLetter agrees with the applet's Match on all ${all.length}x${all.length} pairs`, mismatches === 0);

  // Each letter lives in exactly two words, so sharing is symmetric here.
  let asymmetric = 0;
  for (const a of all) for (const b of all) if (C.shareLetter(a, b) !== C.shareLetter(b, a)) asymmetric++;
  check("sharing a letter is symmetric on these words", asymmetric === 0);

  const ws = VARIANTS[0];
  equal("DIM's neighbours", C.neighbours(0, "DIM").sort(), ["MOB", "RED", "WIT"]);
}

/* ------------------------------------------------------- 3. the graph */

{
  const pet = petersen();
  for (let v = 0; v < 2; v++) {
    const adj = adjacency(v);
    check(`${VNAME[v]}: 10 vertices, each of degree 3`, adj.length === 10 && adj.every((a) => a.length === 3));
    const edges = adj.reduce((s, a) => s + a.length, 0) / 2;
    check(`${VNAME[v]}: 15 edges`, edges === 15);
    check(`${VNAME[v]}: connected`, (() => {
      const seen = new Set([0]);
      const queue = [0];
      while (queue.length) for (const n of adj[queue.shift()]) if (!seen.has(n)) { seen.add(n); queue.push(n); }
      return seen.size === 10;
    })());
  }
  const adj0 = adjacency(0);
  check("variant 1 (HUT, SON) has girth 5", girth(adj0) === 5);
  check("variant 1 (HUT, SON) is the Petersen graph (isomorphic to pentagon+star+spokes)", isomorphic(adj0, pet));
  check("variant 2 (HOT, SUN) has girth 4 (DIM-WIT-HOT-MOB-DIM), so it is not Petersen", girth(adjacency(1)) === 4);
}

/* --------------------------- 4. the page's solvability claims, by search */

{
  const c0 = hamiltonianCircuits(adjacency(0));
  const c1 = hamiltonianCircuits(adjacency(1));
  check("variant 1 (HUT, SON) has no Hamiltonian circuit (the page: not solvable)", c0 === 0);
  check("variant 2 (HOT, SUN) has six Hamiltonian circuits (the page: solvable)", c1 === 6);
}

/* ---------- 5. IsFinished against ringOk over all 10! arrangements */

let okCount = [0, 0];
{
  for (let v = 0; v < 2; v++) {
    let mismatches = 0;
    let n = 0;
    for (const p of permutations(VARIANTS[v].slice())) {
      n++;
      const state = { variant: v, cells: p };
      const want = originalIsFinished(p);
      if (C.ringOk(state) !== want) mismatches++;
      if (C.result(state) !== (want ? "done" : null)) mismatches++;
      if (want) okCount[v]++;
    }
    check(`${VNAME[v]}: ringOk and result agree with IsFinished on all ${n} arrangements`, mismatches === 0);
  }
  check("variant 1 (HUT, SON): no arrangement closes the ring (exhaustive)", okCount[0] === 0);
  check("variant 2 (HOT, SUN): 120 arrangements close the ring (6 circuits x 2 directions x 10 rotations)", okCount[1] === 120);
}

/* --------------------------- 6. partial placements: a null cell is never finished */

{
  let mismatches = 0, tried = 0;
  for (let v = 0; v < 2; v++) {
    const ws = VARIANTS[v];
    const chain = new Array(10).fill(null);
    // Every way to place k words into k distinct cells, each state once:
    // cells are chosen in increasing order and words assigned in order.
    const place = (k, from, used) => {
      if (k === 0) {
        tried++;
        if (C.ringOk({ variant: v, cells: chain }) !== originalIsFinished(chain)) mismatches++;
        return;
      }
      for (let c = from; c < 10; c++) {
        for (const w of ws) {
          if (used.has(w)) continue;
          chain[c] = w;
          used.add(w);
          place(k - 1, c + 1, used);
          used.delete(w);
          chain[c] = null;
        }
      }
    };
    for (let k = 0; k <= 4; k++) place(k, 0, new Set());
  }
  check(`ringOk agrees with IsFinished on all ${tried} partial placements of up to four words`, mismatches === 0);
}

/* ------------------------------- 7. place, take and tray keep the invariants */

{
  let s = C.start(1);
  equal("a new ring is empty", s.cells, new Array(10).fill(null));
  equal("the tray starts with all ten words", C.tray(s), VARIANTS[1]);
  const frozen = JSON.stringify(s);

  s = C.place(s, "DIM", 0);
  s = C.place(s, "WIT", 1);
  equal("after two placements the tray has eight words", C.tray(s).length, 8);
  equal("the position is not mutated in place", JSON.parse(frozen), { variant: 1, cells: new Array(10).fill(null) });

  s = C.place(s, "HOT", 0); // over DIM
  equal("placing over a word sends it back to the tray", C.cellOf(s, "DIM"), -1);
  equal("the newcomer holds the cell", s.cells[0], "HOT");
  check("no word is in two cells", new Set(s.cells.filter(Boolean)).size === s.cells.filter(Boolean).length);

  s = C.place(s, "HOT", 5); // move it
  equal("moving a word clears its old cell", [s.cells[0], s.cells[5]], [null, "HOT"]);

  s = C.take(s, 5);
  equal("taking a word back frees the cell", s.cells[5], null);
  equal("the tray keeps the applet's order", C.tray(s), ["DIM", "HOT", "MOB", "CUB", "CAR", "SAW", "SUN", "HEN", "RED"]);

  check("place refuses a cell out of range", C.place(s, "DIM", 10) === null && C.place(s, "DIM", -1) === null);
  check("place refuses a word not in the variant", C.place(s, "ZZZ", 0) === null);
  check("start refuses an unknown variant", (() => { try { C.start(2); return false; } catch { return true; } })());
}

/* ------------------------------- 8. the ring wraps: cell 9 is next to cell 0 */

{
  const cycle = ["DIM", "WIT", "HOT", "MOB", "CUB", "CAR", "SAW", "SUN", "HEN", "RED"];
  const ring = { variant: 1, cells: cycle };
  check("a full applet chain (RED beside DIM across the wrap) closes the ring", C.ringOk(ring));
  equal("no bad pair in the closed ring", C.badPairs(ring), []);

  const path = ["DIM", "WIT", "HOT", "MOB", "CUB", "CAR", "RED", "HEN", "SUN", "SAW"];
  const open = { variant: 1, cells: path };
  check("a Hamiltonian path is not a circuit", C.filled(open) === 10 && !C.ringOk(open));
  equal("the one bad pair is the wrap", C.badPairs(open), [[9, 0]]);

  const rotated = cycle.slice(9).concat(cycle.slice(0, 9)); // RED first, DIM last
  check("rotating the circuit keeps it closed", C.ringOk({ variant: 1, cells: rotated }));

  // The applet's own word list is in ring order: in variant 1 it is already a
  // solution, in variant 0 it is not.
  check("the applet's own word order closes variant 2's ring",
    C.ringOk({ variant: 1, cells: VARIANTS[1] }));
  check("the applet's own word order does not close variant 1's ring",
    !C.ringOk({ variant: 0, cells: VARIANTS[0] }));
}

done("scrub-tile");
