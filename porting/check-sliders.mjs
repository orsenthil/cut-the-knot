#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "../sliders/sliders-core.js"), "utf8");
const SlidersCore = new Function(src + "; return SlidersCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

// Direct transcription of slidergame.java (m_Values[col][row], m_Which = 0/1/2)
function javaRefRotate(grid, n, which, dir, index) {
  const vals = Array.from({ length: n }, (_, c) =>
    Array.from({ length: n }, (_, r) => grid[r * n + c])
  );
  function RotateL(r) {
    const out = vals[0][r];
    for (let c = 1; c < n; c++) vals[c - 1][r] = vals[c][r];
    vals[n - 1][r] = out;
    return out;
  }
  function RotateR(r) {
    const out = vals[n - 1][r];
    for (let c = n - 1; c > 0; c--) vals[c][r] = vals[c - 1][r];
    vals[0][r] = out;
    return out;
  }
  function RotateT(c) {
    const out = vals[c][0];
    for (let r = 1; r < n; r++) vals[c][r - 1] = vals[c][r];
    vals[c][n - 1] = out;
    return out;
  }
  function RotateB(c) {
    const out = vals[c][n - 1];
    for (let r = n - 1; r > 0; r--) vals[c][r] = vals[c][r - 1];
    vals[c][0] = out;
    return out;
  }

  const opp = n - 1 - index;
  if (dir === "left") {
    if (which === 0 || index === opp) {
      RotateL(index);
    } else {
      const a = RotateL(index);
      const b = RotateL(opp);
      vals[n - 1][index] = b;
      vals[n - 1][opp] = a;
    }
  } else if (dir === "right") {
    if (which === 0 || index === opp) {
      RotateR(index);
    } else {
      const a = RotateR(index);
      const b = RotateR(opp);
      vals[0][index] = b;
      vals[0][opp] = a;
    }
  } else if (dir === "up") {
    if (which === 0 || which === 1 || index === opp) {
      RotateT(index);
    } else {
      const a = RotateT(index);
      const b = RotateT(opp);
      vals[index][n - 1] = b;
      vals[opp][n - 1] = a;
    }
  } else if (dir === "down") {
    if (which === 0 || which === 1 || index === opp) {
      RotateB(index);
    } else {
      const a = RotateB(index);
      const b = RotateB(opp);
      vals[index][0] = b;
      vals[opp][0] = a;
    }
  }

  const seq = new Array(n * n);
  for (let c = 0; c < n; c++) {
    for (let r = 0; r < n; r++) {
      seq[c + r * n] = vals[c][r];
    }
  }
  return seq;
}

check("constants match applet ranges", () => {
  assert.equal(SlidersCore.MIN_N, 3);
  assert.equal(SlidersCore.MAX_N, 7);
  assert.equal(SlidersCore.DEFAULT_N, 4);
  assert.equal(SlidersCore.MAX_CYCLES_N, 5);
  assert.deepEqual(SlidersCore.SURFACES, ["torus", "klein", "projective"]);
});

check("clampN and normalizeSurface handle edge inputs", () => {
  assert.equal(SlidersCore.clampN(1), 3);
  assert.equal(SlidersCore.clampN(99), 7);
  assert.equal(SlidersCore.clampN("bad"), 4);
  assert.equal(SlidersCore.normalizeSurface(0), "torus");
  assert.equal(SlidersCore.normalizeSurface(1), "klein");
  assert.equal(SlidersCore.normalizeSurface(2), "projective");
  assert.equal(SlidersCore.normalizeSurface("unknown"), "torus");
});

check("createSolved produces 1..N^2 row-major grid", () => {
  for (let n = 3; n <= 7; n++) {
    const s = SlidersCore.createSolved(n, "torus");
    assert.equal(s.grid.length, n * n);
    assert.equal(s.grid[0], 1);
    assert.equal(s.grid[n * n - 1], n * n);
    assert.equal(s.solved, true);
    assert.equal(s.won, false);
    assert.equal(s.moves, 0);
  }
});

check("exact bytecode match across all N=3..7, all 3 surfaces, all 4 dirs, all indices", () => {
  const dirs = ["left", "right", "up", "down"];
  for (let n = 3; n <= 7; n++) {
    const base = SlidersCore.solvedGrid(n);
    for (let which = 0; which < 3; which++) {
      const surf = SlidersCore.SURFACES[which];
      for (const dir of dirs) {
        for (let idx = 0; idx < n; idx++) {
          const got = SlidersCore.rotateGrid(base, n, surf, dir, idx);
          const want = javaRefRotate(base, n, which, dir, idx);
          assert.deepEqual(got, want, `mismatch N=${n} ${surf} ${dir} ${idx}`);
        }
      }
    }
  }
});

check("every move is inverted by inverseDir on the same index", () => {
  const dirs = ["left", "right", "up", "down"];
  for (let n = 3; n <= 7; n++) {
    const base = SlidersCore.solvedGrid(n);
    for (const surf of SlidersCore.SURFACES) {
      for (const dir of dirs) {
        const inv = SlidersCore.inverseDir(dir);
        for (let idx = 0; idx < n; idx++) {
          const moved = SlidersCore.rotateGrid(base, n, surf, dir, idx);
          assert.equal(SlidersCore.isSolved(moved), false);
          const back = SlidersCore.rotateGrid(moved, n, surf, inv, idx);
          assert.deepEqual(back, base);
        }
      }
    }
  }
});

check("every move has exact cycle order equal to moveCycleLength", () => {
  const dirs = ["left", "right", "up", "down"];
  for (let n = 3; n <= 7; n++) {
    const base = SlidersCore.solvedGrid(n);
    for (const surf of SlidersCore.SURFACES) {
      for (const dir of dirs) {
        for (let idx = 0; idx < n; idx++) {
          const order = SlidersCore.moveCycleLength(n, surf, dir, idx);
          let g = base;
          for (let step = 1; step <= order; step++) {
            g = SlidersCore.rotateGrid(g, n, surf, dir, idx);
            if (step < order) {
              assert.equal(SlidersCore.isSolved(g), false, `early return N=${n} ${surf} ${dir} ${idx} at ${step}`);
            } else {
              assert.equal(SlidersCore.isSolved(g), true, `did not return N=${n} ${surf} ${dir} ${idx} at ${order}`);
            }
          }
        }
      }
    }
  }
});

check("Klein bottle middle row on odd N is an N-cycle, outer rows are 2N-cycles", () => {
  for (const n of [3, 5, 7]) {
    const mid = (n - 1) / 2;
    assert.equal(SlidersCore.moveCycleLength(n, "klein", "left", mid), n);
    assert.equal(SlidersCore.moveCycleLength(n, "klein", "left", 0), 2 * n);
    assert.equal(SlidersCore.moveCycleLength(n, "klein", "up", 0), n);
  }
});

check("Projective plane couples both rows and columns except middle of odd N", () => {
  for (const n of [3, 5, 7]) {
    const mid = (n - 1) / 2;
    assert.equal(SlidersCore.moveCycleLength(n, "projective", "left", mid), n);
    assert.equal(SlidersCore.moveCycleLength(n, "projective", "up", mid), n);
    assert.equal(SlidersCore.moveCycleLength(n, "projective", "left", 0), 2 * n);
    assert.equal(SlidersCore.moveCycleLength(n, "projective", "up", 0), 2 * n);
  }
  for (const n of [4, 6]) {
    for (let i = 0; i < n; i++) {
      assert.equal(SlidersCore.moveCycleLength(n, "projective", "left", i), 2 * n);
      assert.equal(SlidersCore.moveCycleLength(n, "projective", "up", i), 2 * n);
    }
  }
});

check("Klein bottle horizontal wrap swaps the exiting tiles between mirror rows", () => {
  // 4x4 solved: row 0 = [1,2,3,4], row 3 = [13,14,15,16]
  // RotateLeft(0) on Klein: row 0 -> [2,3,4,13], row 3 -> [14,15,16,1]
  const g = SlidersCore.rotateGrid(SlidersCore.solvedGrid(4), 4, "klein", "left", 0);
  assert.deepEqual(g.slice(0, 4), [2, 3, 4, 13]);
  assert.deepEqual(g.slice(12, 16), [14, 15, 16, 1]);
  assert.deepEqual(g.slice(4, 12), [5, 6, 7, 8, 9, 10, 11, 12]);
});

check("Projective plane vertical wrap swaps the exiting tiles between mirror columns", () => {
  // 3x3 solved: col 0 = [1,4,7], col 2 = [3,6,9]
  // RotateTop(0) on Projective: col 0 -> [4,7,3], col 2 -> [6,9,1]
  const g = SlidersCore.rotateGrid(SlidersCore.solvedGrid(3), 3, "projective", "up", 0);
  assert.deepEqual([g[0], g[3], g[6]], [4, 7, 3]);
  assert.deepEqual([g[2], g[5], g[8]], [6, 9, 1]);
  assert.deepEqual([g[1], g[4], g[7]], [2, 5, 8]);
});

check("toCyclesString matches Permutation.toCycles() in ShiftUp mode", () => {
  assert.equal(
    SlidersCore.toCyclesString(SlidersCore.solvedGrid(3)),
    "(1)(2)(3)(4)(5)(6)(7)(8)(9)"
  );
  const g = SlidersCore.rotateGrid(SlidersCore.solvedGrid(3), 3, "torus", "left", 0);
  assert.equal(SlidersCore.toCyclesString(g), "(1 2 3)(4)(5)(6)(7)(8)(9)");
});

check("page claim: basic Torus move is even iff N is odd", () => {
  for (let n = 3; n <= 7; n++) {
    const expectedParity = n % 2 === 1 ? 0 : 1;
    for (const dir of ["left", "right", "up", "down"]) {
      for (let i = 0; i < n; i++) {
        const g = SlidersCore.rotateGrid(SlidersCore.solvedGrid(n), n, "torus", dir, i);
        assert.equal(SlidersCore.parity(g), expectedParity, `N=${n} ${dir} ${i}`);
      }
    }
  }
});

check("page claim: 3x3 Torus generates A_9 (exactly 9!/2 = 181,440 reachable states)", () => {
  const start = SlidersCore.solvedGrid(3);
  const seen = new Set([start.join(",")]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const dir of ["left", "right", "up", "down"]) {
      for (let i = 0; i < 3; i++) {
        const nxt = SlidersCore.rotateGrid(cur, 3, "torus", dir, i);
        const k = nxt.join(",");
        if (!seen.has(k)) {
          assert.equal(SlidersCore.parity(nxt), 0);
          seen.add(k);
          queue.push(nxt);
        }
      }
    }
  }
  assert.equal(seen.size, 181440);
});

check("3x3 Klein bottle generates all of S_9 (362,880 states) because 2N-cycles are odd", () => {
  const start = SlidersCore.solvedGrid(3);
  const seen = new Set([start.join(",")]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const dir of ["left", "right", "up", "down"]) {
      for (let i = 0; i < 3; i++) {
        const nxt = SlidersCore.rotateGrid(cur, 3, "klein", dir, i);
        const k = nxt.join(",");
        if (!seen.has(k)) {
          seen.add(k);
          queue.push(nxt);
        }
      }
    }
  }
  assert.equal(seen.size, 362880);
});

check("3x3 Projective plane generates all of S_9 (362,880 states)", () => {
  const start = SlidersCore.solvedGrid(3);
  const seen = new Set([start.join(",")]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const dir of ["left", "right", "up", "down"]) {
      for (let i = 0; i < 3; i++) {
        const nxt = SlidersCore.rotateGrid(cur, 3, "projective", dir, i);
        const k = nxt.join(",");
        if (!seen.has(k)) {
          seen.add(k);
          queue.push(nxt);
        }
      }
    }
  }
  assert.equal(seen.size, 362880);
});

check("page claim: 4x4 Torus supports swapping two adjacent tiles leaving all others fixed", () => {
  const moves = [
    ["left", 0],
    ["down", 3], ["left", 1], ["left", 1],
    ["up", 1], ["left", 0], ["down", 1], ["right", 0],
    ["right", 1], ["right", 1], ["up", 3],
  ];
  let g = SlidersCore.solvedGrid(4);
  for (const [d, i] of moves) g = SlidersCore.rotateGrid(g, 4, "torus", d, i);
  assert.deepEqual(g, [2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.equal(SlidersCore.parity(g), 1);
});

check("applyMove tracks moves and sets won=true upon returning to solved", () => {
  let s = SlidersCore.createSolved(4, "torus");
  s = SlidersCore.applyMove(s, "left", 0);
  assert.equal(s.moves, 1);
  assert.equal(s.solved, false);
  assert.equal(s.won, false);
  assert.equal(s.shuffled, true);
  s = SlidersCore.applyMove(s, "right", 0);
  assert.equal(s.moves, 2);
  assert.equal(s.solved, true);
  assert.equal(s.won, true);
});

check("shuffle produces a non-solved permutation of 1..N^2 with moves=0", () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let n = 3; n <= 7; n++) {
    for (const surf of SlidersCore.SURFACES) {
      const s = SlidersCore.shuffle(n, surf, rng);
      assert.equal(s.solved, false);
      assert.equal(s.won, false);
      assert.equal(s.shuffled, true);
      assert.equal(s.moves, 0);
      assert.deepEqual([...s.grid].sort((a, b) => a - b), SlidersCore.solvedGrid(n));
    }
  }
});

check("affectedCells returns exact cell count matching moveCycleLength", () => {
  for (let n = 3; n <= 7; n++) {
    for (const surf of SlidersCore.SURFACES) {
      for (const dir of ["left", "right", "up", "down"]) {
        for (let i = 0; i < n; i++) {
          const cells = SlidersCore.affectedCells(n, surf, dir, i);
          assert.equal(cells.length, SlidersCore.moveCycleLength(n, surf, dir, i));
        }
      }
    }
  }
});

check("SURFACE_ARROWS match DrawSymbolRect edge identifications", () => {
  assert.deepEqual(SlidersCore.SURFACE_ARROWS.torus, { left: "u", right: "u", top: "r", bottom: "r" });
  assert.deepEqual(SlidersCore.SURFACE_ARROWS.klein, { left: "u", right: "d", top: "r", bottom: "r" });
  assert.deepEqual(SlidersCore.SURFACE_ARROWS.projective, { left: "u", right: "d", top: "r", bottom: "l" });
});

console.log(`ok (${passed} checks)`);
