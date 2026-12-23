"use strict";

/*
 * Slider Puzzles (Sliders) — core logic.
 *
 * An N x N grid (3 <= N <= 7, default 4) holds the numbers 1..N^2.
 * Each move slides a whole row left/right or a whole column up/down,
 * wrapping around the opposite edge according to the chosen surface:
 *   - Torus: opposite edges glue with matching orientation. Every move
 *     is an N-cycle.
 *   - Klein bottle: top/bottom match, left/right are reversed. Vertical
 *     moves are N-cycles; horizontal moves couple row r with row N-1-r
 *     into a 2N-cycle (or an N-cycle for the middle row when N is odd).
 *   - Projective plane: both opposite edge pairs are reversed. Both
 *     horizontal and vertical moves couple index i with N-1-i into a
 *     2N-cycle (or an N-cycle for the middle row/column when N is odd).
 *
 * Faithfully reproduces Alexander Bogomolny's sliders.zip bytecode.
 */

const SlidersCore = (function () {
  const MIN_N = 3;
  const MAX_N = 7;
  const DEFAULT_N = 4;
  const MAX_CYCLES_N = 5;

  const SURFACES = Object.freeze(["torus", "klein", "projective"]);
  const SURFACE_LABELS = Object.freeze({
    torus: "Torus",
    klein: "Klein bottle",
    projective: "Projective plane",
  });

  // Edge arrow directions for the fundamental-polygon diagram (matching DrawSymbolRect).
  const SURFACE_ARROWS = Object.freeze({
    torus: Object.freeze({ left: "u", right: "u", top: "r", bottom: "r" }),
    klein: Object.freeze({ left: "u", right: "d", top: "r", bottom: "r" }),
    projective: Object.freeze({ left: "u", right: "d", top: "r", bottom: "l" }),
  });

  function clampN(n) {
    const v = Math.floor(Number(n));
    if (!Number.isFinite(v)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, v));
  }

  function normalizeSurface(surface) {
    if (typeof surface === "number") {
      return SURFACES[surface] || "torus";
    }
    return SURFACES.includes(surface) ? surface : "torus";
  }

  function solvedGrid(n) {
    const size = n * n;
    const grid = new Array(size);
    for (let i = 0; i < size; i++) grid[i] = i + 1;
    return grid;
  }

  function isSolved(grid) {
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== i + 1) return false;
    }
    return true;
  }

  function createSolved(n, surface) {
    const size = clampN(n == null ? DEFAULT_N : n);
    const surf = normalizeSurface(surface);
    return {
      n: size,
      surface: surf,
      grid: solvedGrid(size),
      moves: 0,
      shuffled: false,
      solved: true,
      won: false,
    };
  }

  // Primitive 1D row/column shifts on a mutable grid copy.
  // Mirrors slidergame.RotateL / RotateR / RotateT / RotateB exactly.
  function rotateL(g, n, r) {
    const base = r * n;
    const out = g[base];
    for (let c = 1; c < n; c++) g[base + c - 1] = g[base + c];
    g[base + n - 1] = out;
    return out;
  }

  function rotateR(g, n, r) {
    const base = r * n;
    const out = g[base + n - 1];
    for (let c = n - 1; c > 0; c--) g[base + c] = g[base + c - 1];
    g[base] = out;
    return out;
  }

  function rotateT(g, n, c) {
    const out = g[c];
    for (let r = 1; r < n; r++) g[(r - 1) * n + c] = g[r * n + c];
    g[(n - 1) * n + c] = out;
    return out;
  }

  function rotateB(g, n, c) {
    const out = g[(n - 1) * n + c];
    for (let r = n - 1; r > 0; r--) g[r * n + c] = g[(r - 1) * n + c];
    g[c] = out;
    return out;
  }

  function rotateGrid(grid, n, surface, dir, index) {
    const surf = normalizeSurface(surface);
    const g = grid.slice();
    const opp = n - 1 - index;

    if (dir === "left") {
      if (surf === "torus" || index === opp) {
        rotateL(g, n, index);
      } else {
        const a = rotateL(g, n, index);
        const b = rotateL(g, n, opp);
        g[index * n + (n - 1)] = b;
        g[opp * n + (n - 1)] = a;
      }
    } else if (dir === "right") {
      if (surf === "torus" || index === opp) {
        rotateR(g, n, index);
      } else {
        const a = rotateR(g, n, index);
        const b = rotateR(g, n, opp);
        g[index * n] = b;
        g[opp * n] = a;
      }
    } else if (dir === "up") {
      if (surf === "torus" || surf === "klein" || index === opp) {
        rotateT(g, n, index);
      } else {
        const a = rotateT(g, n, index);
        const b = rotateT(g, n, opp);
        g[(n - 1) * n + index] = b;
        g[(n - 1) * n + opp] = a;
      }
    } else if (dir === "down") {
      if (surf === "torus" || surf === "klein" || index === opp) {
        rotateB(g, n, index);
      } else {
        const a = rotateB(g, n, index);
        const b = rotateB(g, n, opp);
        g[index] = b;
        g[opp] = a;
      }
    } else {
      throw new Error("Unknown direction: " + dir);
    }

    return g;
  }

  function applyMove(state, dir, index) {
    const n = state.n;
    if (index < 0 || index >= n) {
      throw new RangeError("Move index out of range: " + index);
    }
    const grid = rotateGrid(state.grid, n, state.surface, dir, index);
    const solved = isSolved(grid);
    return {
      n,
      surface: state.surface,
      grid,
      moves: state.moves + 1,
      shuffled: state.shuffled || !solved,
      solved,
      won: solved,
    };
  }

  function affectedCells(n, surface, dir, index) {
    const surf = normalizeSurface(surface);
    const opp = n - 1 - index;
    const cells = [];
    if (dir === "left" || dir === "right") {
      for (let c = 0; c < n; c++) cells.push(index * n + c);
      if (surf !== "torus" && opp !== index) {
        for (let c = 0; c < n; c++) cells.push(opp * n + c);
      }
    } else {
      for (let r = 0; r < n; r++) cells.push(r * n + index);
      if (surf === "projective" && opp !== index) {
        for (let r = 0; r < n; r++) cells.push(r * n + opp);
      }
    }
    return cells;
  }

  function inverseDir(dir) {
    if (dir === "left") return "right";
    if (dir === "right") return "left";
    if (dir === "up") return "down";
    if (dir === "down") return "up";
    throw new Error("Unknown direction: " + dir);
  }

  // Shuffle with N^2 random valid moves (guaranteed reachable from solved,
  // and guaranteed not to leave the board solved).
  function shuffle(n, surface, rng) {
    const size = clampN(n == null ? DEFAULT_N : n);
    const surf = normalizeSurface(surface);
    const rand = typeof rng === "function" ? rng : Math.random;
    const dirs = ["left", "right", "up", "down"];
    let grid = solvedGrid(size);
    const steps = size * size;
    for (let k = 0; k < steps; k++) {
      const dir = dirs[Math.floor(rand() * 4)];
      const idx = Math.floor(rand() * size);
      grid = rotateGrid(grid, size, surf, dir, idx);
    }
    if (isSolved(grid)) {
      const dir = dirs[Math.floor(rand() * 4)];
      const idx = Math.floor(rand() * size);
      grid = rotateGrid(grid, size, surf, dir, idx);
    }
    return {
      n: size,
      surface: surf,
      grid,
      moves: 0,
      shuffled: true,
      solved: false,
      won: false,
    };
  }

  // Cycle decomposition matching Permutation.toCycles() in ShiftUp mode:
  // every element 1..N^2 appears in its cycle, including 1-cycles.
  function cycles(grid) {
    const len = grid.length;
    const seen = new Array(len).fill(false);
    const out = [];
    for (let start = 0; start < len; start++) {
      if (seen[start]) continue;
      const cyc = [];
      let cur = start;
      while (!seen[cur]) {
        seen[cur] = true;
        cyc.push(cur + 1);
        cur = grid[cur] - 1;
      }
      out.push(cyc);
    }
    return out;
  }

  function toCyclesString(grid) {
    return cycles(grid).map((c) => "(" + c.join(" ") + ")").join("");
  }

  // Permutation parity: 0 = even, 1 = odd.
  function parity(grid) {
    let p = 0;
    for (const c of cycles(grid)) {
      p ^= (c.length - 1) & 1;
    }
    return p;
  }

  function moveCycleLength(n, surface, dir, index) {
    const surf = normalizeSurface(surface);
    const opp = n - 1 - index;
    if (dir === "left" || dir === "right") {
      return surf !== "torus" && opp !== index ? 2 * n : n;
    }
    return surf === "projective" && opp !== index ? 2 * n : n;
  }

  return {
    MIN_N,
    MAX_N,
    DEFAULT_N,
    MAX_CYCLES_N,
    SURFACES,
    SURFACE_LABELS,
    SURFACE_ARROWS,
    clampN,
    normalizeSurface,
    solvedGrid,
    isSolved,
    createSolved,
    rotateGrid,
    applyMove,
    affectedCells,
    inverseDir,
    shuffle,
    cycles,
    toCyclesString,
    parity,
    moveCycleLength,
  };
})();
