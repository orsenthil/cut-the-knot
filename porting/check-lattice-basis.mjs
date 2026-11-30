#!/usr/bin/env node
"use strict";

/*
 * Logic test for lattice-basis/lattice-basis-core.js.
 *
 *   node porting/check-lattice-basis.mjs
 *
 * 1. Gauss's reduction finds the true successive minima: compared with a
 *    brute-force search of every lattice vector in a big box, for every
 *    puzzle and for 300 random bases.
 * 2. Every move keeps the area |det| and the lattice itself (the old arrows
 *    are still whole-number combinations of the new ones).
 * 3. Each puzzle's par is the fewest moves to a reduced basis, by
 *    breadth-first search; following the hint reaches a reduced basis in
 *    exactly par moves on every puzzle.
 * 4. undo restores the position; the start is not already reduced.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("lattice-basis/lattice-basis-core.js", "LatticeBasisCore");

function bruteMinima(a, b) {
  const vs = [];
  for (let i = -60; i <= 60; i++) for (let j = -60; j <= 60; j++) {
    if (!i && !j) continue;
    vs.push([i * a[0] + j * b[0], i * a[1] + j * b[1]]);
  }
  vs.sort((p, q) => C.len2(p) - C.len2(q));
  const u = vs[0], v = vs.find((w) => C.det(u, w) !== 0);
  return [C.len2(u), C.len2(v)];
}

{
  let ok = true;
  for (const p of C.PUZZLES) if (C.minima(p.a, p.b).join() !== bruteMinima(p.a, p.b).join()) ok = false;
  check("Gauss's minima match brute force on every puzzle", ok);
  let seed = 7, bad = 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 13) - 6;
  for (let k = 0; k < 300; k++) {
    let a = [rnd(), rnd()], b = [rnd(), rnd()];
    if (C.det(a, b) === 0) continue;
    // skew it with a few random moves so the search has work to do
    for (let t = 0; t < 3; t++) b = [b[0] + 2 * a[0], b[1] + 2 * a[1]];
    if (C.minima(a, b).join() !== bruteMinima(a, b).join()) bad++;
  }
  equal("Gauss's minima match brute force on 300 random skewed bases (mismatches)", bad, 0);
}

{
  let areaOk = true, latticeOk = true;
  for (const p of C.PUZZLES) {
    let s = C.start({ puzzle: C.PUZZLES.indexOf(p) });
    const area = Math.abs(C.det(s.a, s.b));
    for (const m of [...C.MOVES, ...C.MOVES.slice().reverse(), "a+b", "b-a", "b-a"]) {
      s = C.move(s, m);
      if (Math.abs(C.det(s.a, s.b)) !== area) areaOk = false;
      // old a and b in terms of new: solve with Cramer's rule, must be whole numbers
      const d = C.det(s.a, s.b);
      for (const w of [p.a, p.b]) {
        const i = C.det(w, s.b) / d, j = C.det(s.a, w) / d;
        if (!Number.isInteger(i) || !Number.isInteger(j)) latticeOk = false;
      }
    }
  }
  check("every move keeps the parallelogram's area", areaOk);
  check("every move keeps the lattice (old arrows are whole combinations of new)", latticeOk);
}

function bfs(p) {
  const key = (a, b) => `${a},${b}`;
  const box = 3 * Math.max(...p.a.map(Math.abs), ...p.b.map(Math.abs));
  let frontier = [{ a: p.a, b: p.b }], seen = new Set([key(p.a, p.b)]);
  for (let depth = 0; depth < 30; depth++) {
    if (frontier.some((s) => C.isReduced(s.a, s.b))) return depth;
    const next = [];
    for (const s of frontier) for (const m of C.MOVES) {
      const t = C.move({ ...s, moves: 0, history: [] }, m);
      if ([...t.a, ...t.b].some((x) => Math.abs(x) > box)) continue;
      const k = key(t.a, t.b);
      if (!seen.has(k)) { seen.add(k); next.push({ a: t.a, b: t.b }); }
    }
    frontier = next;
  }
  return -1;
}

{
  const pars = C.PUZZLES.map(bfs);
  console.log("    pars by search:", pars.join(" "));
  equal("each puzzle's stored par is the fewest moves (breadth-first search)", C.PUZZLES.map((p) => p.par).join(" "), pars.join(" "));
  let hintOk = true, hintMoves = [];
  C.PUZZLES.forEach((p, n) => {
    let s = C.start({ puzzle: n });
    for (let k = 0; k < 40 && C.result(s) !== "win"; k++) s = C.move(s, C.hint(s));
    if (C.result(s) !== "win") hintOk = false;
    hintMoves.push(s.moves);
  });
  console.log("    moves following the hint:", hintMoves.join(" "));
  check("following the hint always reaches a reduced basis", hintOk);
  check("following the hint takes exactly par moves", hintMoves.every((m, n) => m === C.PUZZLES[n].par));
}

{
  const s0 = C.start({ puzzle: 3 });
  const s1 = C.undo(C.move(C.move(s0, "b-a"), "a+b"));
  equal("undo takes back the last move", JSON.stringify([s1.a, s1.b, s1.moves]), JSON.stringify([[4, 1], [7, 2], 1]));
  check("no puzzle starts reduced; a bad move name is refused", C.PUZZLES.every((p, n) => C.result(C.start({ puzzle: n })) === null) && C.move(s0, "x") === null);
  check("a reduced basis has no hint", C.hint({ a: [1, 0], b: [0, 1] }) === null);
}

done("lattice-basis");
