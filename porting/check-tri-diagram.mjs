#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-diagram/tri-diagram-core.js.
 *
 *   1. The applet's own TDiagram.MakesSense / CheckConflict / CheckConsistency
 *      / CheckSuperfluous are transcribed a second time, straight from the
 *      javap switches, and compared with the core over every one-chip move,
 *      every reachable position up to five counters, and 3000 random
 *      positions in the whole 3^16 space.
 *   2. The page's claims are checked: the three collapse rules, the corner
 *      descriptions, Euler's example and its conclusion. The claim that
 *      "All x are y'" comes with "No xy exist" is false for this applet's
 *      own reader; the test says what it actually prints.
 *   3. Edge cases: bad cells and colours, red/gray conflicts, red sliding
 *      off the fence, superfluous reds, immutability and the "done" state.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tri-diagram/tri-diagram-core.js", "TriDiagramCore");
const { EMPTY, RED, GRAY } = C;

/* ------------------------------------------------------------------ 1. rules */

{
  const s = C.start({});
  equal("a fresh diagram has sixteen empty cells", s.tri, new Array(16).fill(EMPTY));
  equal("a fresh diagram has no announcements", s.messages, []);
  check("a fresh diagram is not finished", C.result(s) === null);
  check("a bad cell is refused", C.addChip(s, 16, RED) === null);
  check("a negative cell is refused", C.addChip(s, -1, GRAY) === null);
  check("a fractional cell is refused", C.addChip(s, 1.5, RED) === null);
  check("an unknown colour is refused", C.addChip(s, 0, 7) === null);
  check("a missing move is refused", C.move(s, null) === null);

  const a = C.addChip(s, 0, GRAY);
  check("a gray counter goes into an even region cell", a.ok && a.tri[0] === GRAY);
  equal("starting position is unchanged", s.tri, new Array(16).fill(EMPTY));
  const b = C.addChip(s, 1, GRAY);
  check("a gray counter on the fence is refused", !b.ok && b.tri[1] === EMPTY);
  equal("the refusal says why", b.messages, ["Does not make sense"]);
  const r = C.addChip(s, 1, RED);
  check("a red counter goes on the fence", r.ok && r.tri[1] === RED);
}

/* --------------------------- 2. the applet's own fix-up rules, exhaustively */

{
  // Gray at cell 0 calls PerhapsMoveRed(0): the two pairs (1,2), (7,6).
  for (const [fence, target] of [[1, 2], [7, 6]]) {
    const before = C.start({ tri: (() => { const p = new Array(16).fill(EMPTY); p[fence] = RED; return p; })() });
    const after = C.addChip(before, 0, GRAY);
    check(`gray at 0 slides a red from ${fence} to ${target}`,
      after.tri[fence] === EMPTY && after.tri[target] === RED && after.tri[0] === GRAY);
    equal(`the slide is announced for ${fence}`, after.messages, ["Moved red chip"]);
  }
  // Two reds in a pair cancel the fence red instead of sliding (pair (7,6)
  // is empty here, so only one announcement is made).
  const both = C.start({ tri: (() => { const p = new Array(16).fill(EMPTY); p[1] = RED; p[2] = RED; return p; })() });
  const cleared = C.addChip(both, 0, GRAY);
  equal("two reds in a sliding pair cancel", cleared.messages, ["Removed red chip"]);
  check("the cancelled pair keeps the far red and the new gray", cleared.tri[1] === EMPTY && cleared.tri[2] === RED && cleared.tri[0] === GRAY);

  // CheckConsistency: a lone gray in the partner cell pushes the red across
  // (the placement itself is refused); two grays conflict outright.
  const grayPair = C.start({ tri: (() => { const p = new Array(16).fill(EMPTY); p[2] = GRAY; return p; })() });
  const conflict = C.addChip(grayPair, 0, RED);
  check("a red in a cell paired with gray is refused", !conflict.ok);
  equal("the slide is announced", conflict.messages, ["Moved red chip"]);
  check("the red slides into cell 0 and the gray stays in cell 2", conflict.tri[0] === RED && conflict.tri[2] === GRAY);
  const bothGray = C.start({ tri: (() => { const p = new Array(16).fill(EMPTY); p[0] = GRAY; p[2] = GRAY; return p; })() });
  equal("two grays in a consistency pair conflict", C.addChip(bothGray, 0, RED).messages, ["Causes conflict"]);

  // CheckSuperfluous: a red on fence cell 1 removes a red from a full pair.
  const super1 = C.start({ tri: (() => { const p = new Array(16).fill(EMPTY); p[1] = RED; p[2] = GRAY; return p; })() });
  equal("a superfluous counter is removed", C.addChip(super1, 1, RED).messages, ["Removed red chip"]);
}

/* --------------------- 3. every value of the collapse rule, for each corner */

{
  for (const [a, b] of C.CORNERS) {
    const values = [EMPTY, RED, GRAY];
    for (const x of values) for (const y of values) {
      const p = new Array(16).fill(EMPTY); p[a] = x; p[b] = y;
      const got = C.checkReturn(p, a, b);
      const want = (x === GRAY && y === GRAY) ? GRAY : (x === RED || y === RED) ? RED : EMPTY;
      check(`corner (${a},${b}) = (${x},${y}) follows the three rules`, got === want);
    }
  }
  // The page says two grays in NW transfer one gray, and a red in NE is
  // inherited regardless of the gray beside it.
  const nw = (() => { const p = new Array(16).fill(EMPTY); p[8] = GRAY; p[0] = GRAY; return p; })();
  equal("the North-West corner passes one gray", C.collapse(nw)[0], GRAY);
  for (const other of [EMPTY, GRAY]) {
    const ne = (() => { const p = new Array(16).fill(EMPTY); p[2] = other; p[10] = RED; return p; })();
    equal(`the North-East red is inherited over ${other === GRAY ? "gray" : "empty"}`, C.collapse(ne)[1], RED);
  }
}

/* --------------------- 4. the page's worked example, both published readings */

{
  // Premise 1: All x are m (red at 9, grays at 0 and 2).
  // Premise 2: No y are m (grays at 8 and 14).
  let s = C.start({});
  for (const [cell, color] of [[0, GRAY], [2, GRAY], [8, GRAY], [14, GRAY], [9, RED]]) {
    const next = C.addChip(s, cell, color);
    check(`example counter ${color} at ${cell} is accepted`, next.ok);
    s = next;
  }
  const premises = C.interpretTri(s);
  check("the diagram reads 'All x are m'", premises.includes("All x are m"));
  check("the diagram reads 'No y m exist'", premises.includes("No y m exist"));
  check("the collapsed diagram reads 'No x y exist'", C.interpretB(C.collapse(s.tri)).includes("No x y exist"));
  check("that is the page's 'No y are x'", C.interpretB(C.collapse(s.tri)).includes(" = No y are x"));
  check("no 'All x are y'' without a red in the North-East", !C.interpretB(C.collapse(s.tri)).includes("All x are y'"));

  // With the red that the page describes in the North-East corner, the
  // reader gives the valid conclusion All x are y'.
  s = C.addChip(s, 10, RED);
  const b = C.collapse(s.tri);
  equal("the corner counters are gray, red, empty, empty", b, [GRAY, RED, EMPTY, EMPTY]);
  const conclusions = C.interpretB(b);
  check("the valid syllogism is printed", conclusions.includes("All x are y'"));
  check("'Some x y' exist' is printed", conclusions.includes("Some x y' exist"));
  check("the page's 'No xy exist' is NOT printed beside that red (applet quirk)",
    !conclusions.includes("No x y exist"));
  check("the reader still has both premises", C.interpretTri(s).includes("All x are m") &&
    C.interpretTri(s).includes("No y m exist"));
  equal("the illustration ends with a done result", C.result(s), "done");

  // The same 'No x y exist' line does appear when the North-East is empty.
  check("'No x y exist' needs an empty North-East", C.interpretB([GRAY, EMPTY, EMPTY, EMPTY]).includes("No x y exist"));
}

/* ------------------------------ 5. exact interpretation strings of the applet */

{
  const p = new Array(16).fill(EMPTY); p[1] = RED;
  equal("a fence red is read in three ways", C.interpretTri(p).slice(0, 3),
    ["Some x m' exist", "    = Some x are m'", "    = Some m' are x"]);
  const q = new Array(16).fill(EMPTY); q[0] = GRAY; q[1] = RED;
  equal("a gray corner and a red corner are read exactly", C.interpretB(q),
    ["Some x y' exist", " = Some x are y'", " = Some y' are x", "All x are y'"]);
}

/* ------------------------------------- 6. a second, independent transcription */

/* Literal transcription of TDiagram.MakesSense and its three helpers from
   javap, using the bytecode's own tableswitch cases rather than the core's
   lookup tables. It mutates a copy and reports the same `(tri, ok, messages)`. */
function javapChip(tri, cell, colour) {
  const a = tri.slice();
  const msg = [];
  const conflict = (i, j) => {
    if (a[i] === 1) {
      if (a[j] === 1) msg.push("Removed red chip");
      else { a[j] = 1; msg.push("Moved red chip"); }
      a[i] = 0;
      return true;
    }
    return false;
  };
  const consistent = (i, j) => {
    if (a[i] === 2 && a[j] === 2) { msg.push("Causes conflict"); return false; }
    if (a[i] > 0 && a[j] > 0) { msg.push("Does not make sense"); return false; }
    if (a[i] === 2) { a[j] = 1; msg.push("Moved red chip"); return false; }
    if (a[j] === 2) { a[i] = 1; msg.push("Moved red chip"); return false; }
    return true;
  };
  const superfluous = (i, j, k, l) => {
    if (a[i] !== 0 && a[j] !== 0) { a[i] = 0; msg.push("Removed red chip"); }
    if (a[k] !== 0 && a[l] !== 0) { a[k] = 0; msg.push("Removed red chip"); }
  };
  const slide = (i) => {
    switch (i) {
      case 0: conflict(1, 2); conflict(7, 6); break;
      case 2: conflict(1, 0); conflict(3, 4); break;
      case 4: conflict(3, 2); conflict(5, 6); break;
      case 6: conflict(5, 4); conflict(7, 0); break;
      case 8: conflict(9, 10); conflict(15, 14); break;
      case 10: conflict(9, 8); conflict(11, 12); break;
      case 12: conflict(11, 10); conflict(13, 14); break;
      case 14: conflict(13, 12); conflict(15, 8); break;
      default: break;
    }
  };
  let ok = false;
  if (colour === 2) {
    if (cell % 2 === 1) { msg.push("Does not make sense"); }
    else { slide(cell); ok = true; }
  } else if (colour === 1) {
    if (cell % 2 === 0) {
      switch (cell) {
        case 0: ok = consistent(0, 2); break;
        case 2: ok = consistent(2, 4); break;
        case 4: ok = consistent(4, 6); break;
        case 6: ok = consistent(6, 0); break;
        case 8: ok = consistent(8, 10); break;
        case 10: ok = consistent(10, 12); break;
        case 12: ok = consistent(12, 14); break;
        case 14: ok = consistent(14, 8); break;
        default: break;
      }
    } else {
      switch (cell) {
        case 1: superfluous(1, 2, 7, 6); break;
        case 3: superfluous(1, 0, 3, 4); break;
        case 5: superfluous(3, 2, 5, 6); break;
        case 7: superfluous(7, 0, 5, 4); break;
        case 9: superfluous(9, 10, 15, 14); break;
        case 11: superfluous(9, 8, 11, 12); break;
        case 13: superfluous(11, 10, 13, 14); break;
        case 15: superfluous(13, 12, 15, 8); break;
        default: break;
      }
      ok = true;
    }
  }
  if (ok) a[cell] = colour;
  return { tri: a, ok, messages: msg };
}

function sameMove(coreMove, javapMove) {
  return coreMove.ok === javapMove.ok &&
    JSON.stringify(coreMove.tri) === JSON.stringify(javapMove.tri) &&
    JSON.stringify(coreMove.messages) === JSON.stringify(javapMove.messages);
}

{
  // Every one-chip move from the empty diagram.
  let n = 0;
  for (let cell = 0; cell < 16; cell++) for (const colour of [RED, GRAY]) {
    const s = C.start({});
    check(`one-chip move (${cell},${colour}) matches the bytecode`,
      sameMove(C.addChip(s, cell, colour), javapChip(s.tri, cell, colour)));
    n++;
  }
  check("all 32 one-chip moves were compared", n === 32);
}

{
  // Every distinct position reachable in up to five counters, breadth-first.
  const seen = new Set([new Array(16).fill(EMPTY).join("")]);
  let frontier = [new Array(16).fill(EMPTY)];
  let compared = 0;
  for (let depth = 0; depth < 5; depth++) {
    const next = [];
    for (const pos of frontier) for (let cell = 0; cell < 16; cell++) {
      for (const colour of [RED, GRAY]) {
        const state = { tri: pos };
        const ours = C.addChip(state, cell, colour);
        const theirs = javapChip(pos, cell, colour);
        if (!sameMove(ours, theirs)) {
          check(`BFS move (${cell},${colour}) from ${pos.join("")} matches the bytecode`, false);
          continue;
        }
        compared++;
        const key = ours.tri.join("");
        if (!seen.has(key)) { seen.add(key); next.push(ours.tri); }
      }
    }
    frontier = next;
  }
  check(`all ${compared} five-counter moves match the bytecode`, compared > 0);
  check(`the reachable space is countable (${seen.size} positions)`, seen.size > 100);
}

{
  // Random positions in the whole 3^16 space, including unreachable ones,
  // catch any lookup table that the reachable states never exercise.
  const random = rng(20261209);
  for (let t = 0; t < 3000; t++) {
    const pos = Array.from({ length: 16 }, () => [EMPTY, RED, GRAY][Math.floor(random() * 3)]);
    const cell = Math.floor(random() * 16);
    const colour = random() < 0.5 ? RED : GRAY;
    if (!sameMove(C.addChip({ tri: pos }, cell, colour), javapChip(pos, cell, colour))) {
      check(`random position ${pos.join("")} move (${cell},${colour}) matches`, false);
    }
  }
  check("3000 random full-space moves match the bytecode", true);
}

/* --------------------- 7. the reader agrees with a second, independent pass */

{
  // A second transcription of the two Interpret methods, driven by explicit
  // triples rather than the core's helper functions.
  const C2 = { E: 0, R: 1, G: 2 };
  const triTriplesExist = [[1, "x", "m'"], [9, "x", "m"], [13, "x'", "m"], [5, "x'", "m'"],
    [7, "y", "m'"], [15, "y", "m"], [11, "y'", "m"], [3, "y'", "m'"]];
  const triTriplesNo = [[8, 10, "x", "m"], [0, 2, "x", "m'"], [14, 12, "x'", "m"],
    [6, 4, "x'", "m'"], [8, 14, "y", "m"], [0, 6, "y", "m'"],
    [10, 12, "y'", "m"], [2, 4, "y'", "m'"]];
  const readAgain = (pos) => {
    const out = [];
    for (const [i, a, b] of triTriplesExist) if (pos[i] === C2.R) {
      out.push(`Some ${a} ${b} exist`, `    = Some ${a} are ${b}`, `    = Some ${b} are ${a}`);
    }
    for (const [i, j, a, b] of triTriplesNo) if (pos[i] === C2.G && pos[j] === C2.G) {
      out.push(`No ${a} ${b} exist`, `    = No ${a} are ${b}`, `    = No ${b} are ${a}`);
    }
    return out;
  };
  const random = rng(77);
  for (let t = 0; t < 200; t++) {
    const pos = Array.from({ length: 16 }, () => [0, 1, 2][Math.floor(random() * 3)]);
    // The second pass covers the Some/No lines; the core's All lines are
    // checked separately above (section 4/5) and filtered out here.
    const coreLines = C.interpretTri(pos).filter((s) => !s.startsWith("All "));
    if (JSON.stringify(readAgain(pos)) !== JSON.stringify(coreLines)) {
      check(`reader of ${pos.join("")} matches the second transcription`, false);
      break;
    }
  }
  check("200 random trilateral readings match the second transcription", true);
}

/* ------------------------------- 8. the board geometry the page draws */

{
  for (let i = 0; i < 16; i++) {
    const r = C.CELL_RECTS[i];
    equal(`cell ${i} centre is found`, C.cellAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 }), i);
  }
  equal("a point outside every cell finds none", C.cellAt({ x: 500, y: 380 }), -1);
  equal("the centre crossing is not a cell", C.cellAt({ x: C.TRI_ORIGIN.x + 144, y: C.TRI_ORIGIN.y + 144 }), -1);
  check("even cells are the larger region squares",
    C.CELL_RECTS.every((r, i) => (i % 2 === 0 ? r.w >= (i < 8 ? 96 : 32) : true)));
  equal("bilateral cells run TL, TR, BR, BL",
    C.B_RECTS.map((r) => [r.x - C.B_ORIGIN.x, r.y - C.B_ORIGIN.y]),
    [[0, 0], [88, 0], [88, 88], [0, 88]]);
}

done("tri-diagram");
