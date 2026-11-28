#!/usr/bin/env node
"use strict";

/*
 * Logic test for peano/peano-core.js.
 *
 *   1. The board geometry the applet derives from its canvas size.
 *   2. Every control: the five levels and their wrap, the four authors, the
 *      Curve and Maze checkboxes, and the Reset button.
 *   3. All 4 authors x 5 levels against (a) a second, independent
 *      transcription of CombinePeano/W1/W2/W3 and (b) SHA-256 fixtures made
 *      by running the original PeanoCanvas.combine() bytecode in a Java
 *      reflection harness.
 *   4. Exhaustive geometry checks: every cell of every grid up to 243x243
 *      visited exactly once, unit steps, wall and grid counts, and the
 *      page's claims about intervals, the two curve types and 272 curves.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";
import { createHash } from "node:crypto";

const C = loadCore("peano/peano-core.js", "PeanoCore");

/* -------------------------------------------- a second, literal transcription */

/* This one is written from the bytecode without using any core helper. */
const Second = (() => {
  const seed = { peano: "22100122", w1: "11233211", w2: "22100122", w3: "22110301" };
  const swap = (s, from, to) => [...s].map((c) => (c === from ? to : c === to ? from : c)).join("");
  const reflY = (s) => swap(s, "1", "3");
  const reflX = (s) => swap(s, "0", "2");
  const reflXY = (s) => reflX(reflY(s));
  const rot = (k, s) => [...s].map((c) => String(((Number(c) - k) % 4 + 4) % 4)).join("");

  function combine(author, n, max) {
    if (n === max) return seed[author];
    const p = combine(author, n + 1, max);
    if (author === "w3") {
      const a = reflY(rot(-1, p));
      const b = reflX(rot(1, a));
      const c = reflXY(b);
      const d = reflXY(a);
      return [a, "2", a, "2", b, "1", b, "1", b, "0", c, "3", d, "0", d, "1", b].join("");
    }
    if (author === "w2") {
      const b = rot(1, p), a = reflXY(b), c = reflXY(p);
      return [p, "2", a, "2", p, "1", b, "0", c, "0", b, "1", p, "2", a, "2", p].join("");
    }
    const a = reflY(p), b = reflX(p), c = reflY(b);
    return [p, "2", a, "2", p, "1", b, "0", c, "0", b, "1", p, "2", a, "2", p].join("");
  }
  return { combine, reflY, reflX, reflXY, rot };
})();

/* SHA-256 of PeanoCanvas.combine(1), obtained by running the original Java
 * bytecode with m_MaxStep=1..5 and Which=0..3 in a reflection harness. */
const JAVA_HASH = {
  peano: [
    "6b219b504d2da0d232f85a88052463e2878d12a1ec9c850c17909896aa4eeda5",
    "81ace35a9b1fd2dc8d18fc4cfe27847f3c469aad1cc692ade6a20a4615af9bb6",
    "12ebd7c45eb1dd127a4254bc778fd970b9f86456403833516db92bc7b018a86d",
    "3bb4ce7575152502ff696d1ebbfa279082405020d4561a92ce6404b82742f41f",
    "824be01bca28e1ae9c2c34a5a5b3bb8b4c6499c79a6dda7bb15abbd5455a13ab",
  ],
  w1: [
    "3c31c12b081e9a987da13936b44ee2eaae8152fe1ed1e20e1e98566c9e0d360d",
    "d7bc7434a56e0724658cd9d739a6e8ad3b72161abd259a81f0852c3fe9ad97d6",
    "9b2fefb376fa651d170e0b35b35e6a079dd1bfab50dd16cc30ecd21ed30fc95c",
    "f6bfadc1a0c1563d070394a0e97475ae95a791f90cf8bd646b6d5da61d43ff38",
    "8cee0aa3319c69c62a8febf6328c1da62d44385cf161635e11ce4cc825e2735e",
  ],
  w2: [
    "6b219b504d2da0d232f85a88052463e2878d12a1ec9c850c17909896aa4eeda5",
    "6918d43f9cc0a849ab1c8fc98528546530f8cde58d646e03227c607293c5f8bf",
    "e3a58b8d1b5233b1768efe5e4b5e6ac1671f903c562694cc90fe9a3898562b10",
    "7465d5de3bdedea6643a509884da52d899935aed4ad1f42212d3e292b04be460",
    "71e2ec04f14ce5e34ca157f22207497d536817a7e9e187bc290a4c831506547f",
  ],
  w3: [
    "65a0e22f520c2434dc98c5cd57c46e967404bfe29fa99ee60bfd3f37f8d6369b",
    "a89f80b7daee09bdc352bc540c78ff3e9175e2ceaf57994c986d621848811573",
    "4ac2bc3ab8a008d851796216969d402a27f12a9f5a68faa65c9ae0a30d494b8a",
    "99cb56112aefaccdffaaa83d062b7c0f1858dbd91e7a97a69d73f7d1c14332eb",
    "a6d91cfb4d390ff39afbb33f2008d78461308c1497f63225b53249f716612ed8",
  ],
};
const hash = (s) => createHash("sha256").update(s, "utf8").digest("hex");

/* ------------------------------------------------------------ 1. the board */

{
  equal("canvas-derived limits", C.limits(C.BOARD), { maxOrder: 5, square: 486, origin: 7 });
  equal("level-1 cell size", C.stepFor(1), 162);
  equal("last level cell size", C.stepFor(C.MAX_ORDER), 2);
  equal("a new picture is not explored", C.result(C.start()), null);
  equal("default options", (({ author, order, step, curve, maze, clicks }) =>
    ({ author, order, step, curve, maze, clicks }))(C.start()), {
    author: "peano", order: 1, step: 162, curve: true, maze: false, clicks: 0,
  });
  equal("seven controls are offered", C.legalMoves(C.start()).length, 7);
}

/* ------------------------------------------------- 2. every control action */

{
  let s = C.start();
  const levels = [s.order];
  for (let i = 0; i < C.MAX_ORDER; i++) {
    s = C.move(s, { type: "advance" });
    levels.push(s.order);
    equal("advance step " + (i + 1), s.step, C.stepFor(s.order));
  }
  equal("clicks cycle 1..5 and wrap", levels, [1, 2, 3, 4, 5, 1]);
  equal("five clicks counted", s.clicks, 5);
  equal("the picture is done after one change", C.result(s), "done");

  s = C.move(s, { type: "author", author: "w3" });
  equal("a new author starts at level 1", [s.author, s.order, s.step], ["w3", 1, 162]);
  equal("selecting the same author is refused", C.move(s, { type: "author", author: "w3" }), null);
  equal("an unknown author is refused", C.move(s, { type: "author", author: "hilbert" }), null);
  equal("an unknown action is refused", C.move(s, { type: "fly" }), null);
  equal("a move from no position is refused", C.move(null, { type: "advance" }), null);
  s = C.move(C.start({ order: 4 }), { type: "reset" });
  equal("Reset keeps the author and returns to level 1", [s.order, s.step, s.author, s.maze], [1, 162, "peano", false]);
  s = C.move(C.start(), { type: "curve", on: false });
  equal("Curve can be switched off", s.curve, false);
  s = C.move(s, { type: "curve", on: true });
  equal("Curve can be switched back on", s.curve, true);
  s = C.move(s, { type: "maze", on: true });
  equal("Maze can be switched on", s.maze, true);
  equal("a checkbox needs a boolean", C.move(s, { type: "maze", on: "yes" }), null);
  s = C.move(s, { type: "maze", on: false });
  equal("Maze can be switched off", s.maze, false);
  equal("start accepts a legal order", C.start({ order: 3, author: "w2", maze: true }).order, 3);
}

/* ------------------------------- 3. core against a second transcription and Java */

{
  for (const author of C.AUTHORS) {
    for (let order = 1; order <= C.MAX_ORDER; order++) {
      const w = C.word(author, order);
      check(`${author} ${order}: matches the second transcription`, w === Second.combine(author, 1, order));
      check(`${author} ${order}: matches the original Java bytecode`, hash(w) === JAVA_HASH[author][order - 1]);
    }
  }
  equal("an unknown author has no word", C.word("nope", 1), null);
  equal("an out-of-range level has no word", C.word("peano", 6), null);
}

/* ------------------------------------------- 4. exhaustive geometry per level */

{
  const allCells = (author, order) => {
    const side = 3 ** order;
    const pts = C.cells(author, order);
    const seen = new Uint8Array(side * side);
    let ok = pts.length === side * side;
    for (const p of pts) {
      if (p.x < 0 || p.x >= side || p.y < 0 || p.y >= side) { ok = false; continue; }
      const k = p.y * side + p.x;
      if (seen[k]) ok = false;
      seen[k] = 1;
    }
    let adjacent = true;
    for (let i = 1; i < pts.length; i++) {
      if (Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y) !== 1) adjacent = false;
    }
    return { ok, adjacent, pts };
  };

  for (const author of C.AUTHORS) {
    for (let order = 1; order <= C.MAX_ORDER; order++) {
      const { ok, adjacent, pts } = allCells(author, order);
      check(`${author} ${order}: visits all ${9 ** order} cells exactly once`, ok);
      check(`${author} ${order}: every step joins neighbour cells`, adjacent);
      check(`${author} ${order}: ${9 ** order - 1} steps`, C.word(author, order).length === 9 ** order - 1);
      if (order === 1) {
        equal(`${author} level 1 starts at the lower left`, pts[0], { x: 0, y: 2 });
      }
    }
  }

  // Drawing objects: the maze has one opening wall per step plus two end
  // walls, and the grid has one vertical and one horizontal line per division.
  for (let order = 1; order <= C.MAX_ORDER; order++) {
    const st = C.start({ order });
    const g = C.geometry(st);
    const side = 3 ** order;
    equal(`level ${order}: grid line count`, g.grid.length, 2 * (side + 1));
    equal(`level ${order}: wall count`, g.walls.length, 9 ** order + 1);
    check(`level ${order}: every point sits in the square`, g.points.every((p) =>
      p.x >= C.ORIGIN && p.x <= C.ORIGIN + C.SQUARE &&
      p.y >= C.ORIGIN && p.y <= C.ORIGIN + C.SQUARE));
    check(`level ${order}: walls are short enough to leave corner gaps`, g.walls.every((w) =>
      Math.abs(w.a.x - w.b.x) + Math.abs(w.a.y - w.b.y) === C.stepFor(order) - 2));
  }
  equal("level 2 extra wall closes the bottom entrance", C.geometry(C.start({ order: 2 })).walls[1], {
    a: { x: 60, y: 493 }, b: { x: 8, y: 493 },
  });
}

/* --------------------------------------- 5. the page's claims, checked */

{
  // "Hilbert maps 2^-2n into 2^-n squares; Peano maps 3^-2n into 3^-n."
  // The finite curve has 9^n cells, each of side 3^-n, so a cell takes
  // time 9^-n = (3^-n)^2. Verified above for all five levels by the word
  // length 9^n-1 and the grid side 3^n; check the numbers once more here.
  for (let n = 1; n <= C.MAX_ORDER; n++) {
    check(`interval 9^-${n} matches a cell of side 3^-${n}`,
      (3 ** n) ** 2 === 9 ** n && C.stepFor(n) === C.SQUARE / 3 ** n);
  }

  // "Switch-back (Peano and the first two) and meandering (the third)."
  // The switch-back curves cross the square to the opposite corner; the
  // meandering one ends in the opposite cell of the same bottom row.
  for (let n = 1; n <= C.MAX_ORDER; n++) {
    const side = 3 ** n - 1;
    for (const author of ["peano", "w1", "w2"]) {
      const pts = C.cells(author, n);
      equal(`${author} ${n}: switch-back ends at the far corner`, pts[pts.length - 1], { x: side, y: 0 });
    }
    const pts = C.cells("w3", n);
    equal(`w3 ${n}: meandering ends on the same row`, pts[pts.length - 1], { x: side, y: side });
  }

  // "There are only two curves of the meandering type. They are reflections
  // of each other in the (0,0)-(1,1) diagonal." The mirror of Wunderlich 3
  // is indeed another full curve, distinct from all four shown. The applet
  // shows only one of the pair, so the "only two" part is Sagan's theorem,
  // not something this single applet can prove.
  const diagonal = (s) => [...s].map((c) => String([1, 0, 3, 2][Number(c)])).join("");
  const mirror = diagonal(C.word("w3", 3));
  equal("the diagonal reflection is an involution", diagonal(mirror), C.word("w3", 3));
  check("the reflected meander is a different curve", C.AUTHORS.every((a) => C.word(a, 3) !== mirror));
  {
    const side = 27;
    const seen = new Set();
    let x = 0, y = side - 1;
    seen.add(`${x},${y}`);
    for (const ch of mirror) {
      const d = C.DELTA[Number(ch)];
      x += d.x; y += d.y;
      seen.add(`${x},${y}`);
    }
    equal("the reflected meander still fills the square", seen.size, side * side);
  }

  // "2^9 = 512 curves; 2*2^4 = 32 palindromic; 480 asymmetric; 272 distinct."
  // The nine binary choices are bits of a 9-bit word; central symmetry pairs
  // a word with its reversal (palindromes are their own partner). Burnside's
  // count (512 + 32)/2 is exactly the page's 480/2 + 32.
  let palindromes = 0;
  const canonical = new Set();
  for (let bits = 0; bits < 512; bits++) {
    const s = bits.toString(2).padStart(9, "0");
    const r = [...s].reverse().join("");
    if (s === r) palindromes++;
    canonical.add(s < r ? s : r);
  }
  equal("nine binary choices give 512 curves", 512, 2 ** 9);
  equal("palindromic nine-bit words", palindromes, 2 * 2 ** 4);
  equal("asymmetric words", 512 - palindromes, 480);
  equal("curves up to central symmetry", canonical.size, 480 / 2 + 32);
  equal("the page's final count", canonical.size, 272);

  // Peano's digit map k(t) = 2 - t is used twice per coordinate digit.
  for (let t = 0; t <= 2; t++) check(`k(k(${t})) = ${t}`, 2 - (2 - t) === t);
}

done("peano");
