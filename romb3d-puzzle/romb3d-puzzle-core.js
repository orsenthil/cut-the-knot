"use strict";

/*
 * Romb3dPuzzle — Tiling a Triangulated Hexagon (Calissons)
 *
 * A regular hexagon of side length N is partitioned into 6*N^2 unit
 * equilateral triangles. Pairing adjacent triangles forms 3*N^2 rhombi
 * (lozenges / calissons) in three orientations (types 0, 1, 2).
 *
 * Key idea:
 * Every unit triangle is uniquely indexed by three strip coordinates
 * (y, i, j) with 0 <= y, i, j < 2N, satisfying:
 *   i + j - y = N      for upward-pointing triangles
 *   i + j - y = N - 1  for downward-pointing triangles
 * Two triangles share an edge if and only if |y1-y2|+|i1-i2|+|j1-j2| = 1.
 *
 * Theorem (David & Tomei, 1989): every complete tiling of a regular
 * N-hexagon contains exactly N^2 rhombi of each of the 3 orientations.
 * More generally, every complete tiling of an a x b x c hexagon contains
 * a*b, b*c, and c*a rhombi of the three orientations respectively.
 */

const Romb3dPuzzleCore = (function () {
  const MIN_N = 1;
  const MAX_N = 10;
  const DEFAULT_N = 3;
  const SQRT3 = Math.sqrt(3);
  const H = SQRT3 / 2;

  function triKey(y, i, j) {
    return y + "," + i + "," + j;
  }

  function parseKey(key) {
    const parts = key.split(",");
    return {
      y: parseInt(parts[0], 10),
      i: parseInt(parts[1], 10),
      j: parseInt(parts[2], 10),
    };
  }

  function triDist(a, b) {
    return Math.abs(a.y - b.y) + Math.abs(a.i - b.i) + Math.abs(a.j - b.j);
  }

  function computeX(n, y, i, j) {
    if (y < n) {
      const l1 = 2 * i;
      const l2 = l1 + 1;
      const l5 = n + y - j;
      const l3 = 2 * l5 - 1;
      const l4 = l3 + 1;
      return (l1 === l3 || l1 === l4) ? l1 : l2;
    }
    const l3base = n - y + i;
    const l1 = 2 * l3base - 1;
    const l2 = l1 + 1;
    const l5 = 2 * n - j - 1;
    const l3 = 2 * l5;
    const l4 = l3 + 1;
    return (l1 === l3 || l1 === l4) ? l1 : l2;
  }

  /*
   * Build the triangulated grid for a general semi-regular a x b x c hexagon
   * (opposite sides equal: top/bottom = a, upper-left/lower-right = b,
   * upper-right/lower-left = c).
   *
   * Strip bounds:
   *   0 <= y < b + c   (horizontal strips, top to bottom)
   *   0 <= i < a + c   (strips parallel to upper-left edge)
   *   0 <= j < a + b   (strips parallel to upper-right edge)
   *   i + j - y === a      => upward triangle
   *   i + j - y === a - 1  => downward triangle
   *
   * For a regular N-hexagon, a = b = c = N.
   */
  function buildGeneralHexagon(a, b, c) {
    const triangles = [];
    const byKey = Object.create(null);

    for (let y = 0; y < b + c; y++) {
      for (let i = 0; i < a + c; i++) {
        // Upward triangle: j = a + y - i
        const jUp = a + y - i;
        if (jUp >= 0 && jUp < a + b) {
          const key = triKey(y, i, jUp);
          const t = {
            key,
            y,
            i,
            j: jUp,
            up: true,
            x: (a === b && b === c) ? computeX(a, y, i, jUp) : -1,
          };
          triangles.push(t);
          byKey[key] = t;
        }
        // Downward triangle: j = a - 1 + y - i
        const jDown = a - 1 + y - i;
        if (jDown >= 0 && jDown < a + b) {
          const key = triKey(y, i, jDown);
          const t = {
            key,
            y,
            i,
            j: jDown,
            up: false,
            x: (a === b && b === c) ? computeX(a, y, i, jDown) : -1,
          };
          triangles.push(t);
          byKey[key] = t;
        }
      }
    }

    // Sort by (y, x) when regular, or (y, i, j) in general, for deterministic order
    triangles.sort(function (p, q) {
      if (p.y !== q.y) return p.y - q.y;
      if (p.x >= 0 && q.x >= 0 && p.x !== q.x) return p.x - q.x;
      if (p.i !== q.i) return p.i - q.i;
      return q.j - p.j;
    });

    const neighbors = Object.create(null);
    for (let idx = 0; idx < triangles.length; idx++) {
      const t = triangles[idx];
      const adj = [];
      const candidates = t.up
        ? [
            triKey(t.y + 1, t.i, t.j), // type 0 (below)
            triKey(t.y, t.i - 1, t.j), // type 1 (upper-left)
            triKey(t.y, t.i, t.j - 1), // type 2 (upper-right)
          ]
        : [
            triKey(t.y - 1, t.i, t.j), // type 0 (above)
            triKey(t.y, t.i + 1, t.j), // type 1 (lower-right)
            triKey(t.y, t.i, t.j + 1), // type 2 (lower-left)
          ];
      for (let m = 0; m < candidates.length; m++) {
        if (byKey[candidates[m]]) adj.push(candidates[m]);
      }
      neighbors[t.key] = adj;
    }

    return { a, b, c, triangles, byKey, neighbors };
  }

  const gridCache = Object.create(null);

  function buildGrid(n) {
    if (!gridCache[n]) {
      const g = buildGeneralHexagon(n, n, n);
      g.n = n;
      gridCache[n] = g;
    }
    return gridCache[n];
  }

  function rhombusType(t1, t2) {
    if (t1.y !== t2.y) return 0;
    if (t1.i !== t2.i) return 1;
    return 2;
  }

  function makeRhombus(t1, t2) {
    const type = rhombusType(t1, t2);
    let a = t1;
    let b = t2;
    if (type === 0) {
      if (t1.y >= t2.y) { a = t2; b = t1; }
    } else if (type === 1) {
      if (t1.i >= t2.i) { a = t2; b = t1; }
    } else {
      if (t1.j <= t2.j) { a = t2; b = t1; }
    }
    return { t1: a.key, t2: b.key, type };
  }

  /*
   * Normalized geometry for a regular N-hexagon with unit triangle side = 1.
   * Width = 2*N, Height = 2*N*H = N*sqrt(3).
   * Top edge spans x in [N/2, 3*N/2] at y = 0.
   */
  function triCenter(n, tri) {
    const k = Math.min(tri.y, 2 * n - 1 - tri.y);
    const cx = n / 2 + 0.5 * tri.x - 0.5 * k;
    const cy = (tri.y + (tri.up ? 2 / 3 : 1 / 3)) * H;
    return { x: cx, y: cy };
  }

  function triVertices(n, tri) {
    const k = Math.min(tri.y, 2 * n - 1 - tri.y);
    const cx = n / 2 + 0.5 * tri.x - 0.5 * k;
    const y0 = tri.y * H;
    const y1 = (tri.y + 1) * H;
    if (tri.up) {
      return [
        { x: cx, y: y0 },
        { x: cx - 0.5, y: y1 },
        { x: cx + 0.5, y: y1 },
      ];
    }
    return [
      { x: cx - 0.5, y: y0 },
      { x: cx + 0.5, y: y0 },
      { x: cx, y: y1 },
    ];
  }

  function rhombusPolygon(n, t1, t2, type) {
    const k = Math.min(t1.y, 2 * n - 1 - t1.y);
    const cx = n / 2 + 0.5 * t1.x - 0.5 * k;
    const y0 = t1.y * H;
    if (type === 0) {
      return [
        { x: cx, y: y0 },
        { x: cx - 0.5, y: y0 + H },
        { x: cx, y: y0 + 2 * H },
        { x: cx + 0.5, y: y0 + H },
      ];
    }
    if (type === 1) {
      return [
        { x: cx - 0.5, y: y0 },
        { x: cx + 0.5, y: y0 },
        { x: cx + 1.0, y: y0 + H },
        { x: cx, y: y0 + H },
      ];
    }
    return [
      { x: cx, y: y0 },
      { x: cx + 1.0, y: y0 },
      { x: cx + 0.5, y: y0 + H },
      { x: cx - 0.5, y: y0 + H },
    ];
  }

  function hexVertices(n) {
    return [
      { x: n / 2, y: 0 },
      { x: 1.5 * n, y: 0 },
      { x: 2 * n, y: n * H },
      { x: 1.5 * n, y: 2 * n * H },
      { x: n / 2, y: 2 * n * H },
      { x: 0, y: n * H },
    ];
  }

  function pointToTri(n, px, py) {
    const yf = py / H;
    const y = Math.floor(yf);
    const i = Math.floor(px + (yf - n) / 2);
    const j = Math.floor(1.5 * n - px + yf / 2);
    if (y < 0 || y >= 2 * n || i < 0 || i >= 2 * n || j < 0 || j >= 2 * n) {
      return null;
    }
    const grid = buildGrid(n);
    return grid.byKey[triKey(y, i, j)] || null;
  }

  function clampN(n) {
    const v = Math.round(Number(n));
    if (!Number.isFinite(v)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, v));
  }

  function start(opts) {
    const o = opts || {};
    const n = o.n !== undefined ? clampN(o.n) : DEFAULT_N;
    const mode = o.mode === "rhombi" ? "rhombi" : "sticks";
    const colorThem = Boolean(o.colorThem);
    return {
      n,
      mode,
      colorThem,
      selected: null,
      rhombi: [],
    };
  }

  function occupiedSet(state) {
    const occ = new Set();
    for (let k = 0; k < state.rhombi.length; k++) {
      occ.add(state.rhombi[k].t1);
      occ.add(state.rhombi[k].t2);
    }
    return occ;
  }

  function validNeighbors(state, key) {
    const grid = buildGrid(state.n);
    const adj = grid.neighbors[key];
    if (!adj) return [];
    const occ = occupiedSet(state);
    if (occ.has(key)) return [];
    const out = [];
    for (let k = 0; k < adj.length; k++) {
      if (!occ.has(adj[k])) out.push(adj[k]);
    }
    return out;
  }

  function placePair(state, key1, key2) {
    const grid = buildGrid(state.n);
    const t1 = grid.byKey[key1];
    const t2 = grid.byKey[key2];
    if (!t1 || !t2) return { state, ok: false, reason: "invalid" };
    if (triDist(t1, t2) !== 1) return { state, ok: false, reason: "not-adjacent" };
    const occ = occupiedSet(state);
    if (occ.has(key1) || occ.has(key2)) {
      return { state, ok: false, reason: "occupied" };
    }
    const romb = makeRhombus(t1, t2);
    const next = {
      n: state.n,
      mode: state.mode,
      colorThem: state.colorThem,
      selected: null,
      rhombi: state.rhombi.concat([romb]),
    };
    return { state: next, ok: true, type: romb.type };
  }

  function clickTri(state, key) {
    const grid = buildGrid(state.n);
    const t = key ? grid.byKey[key] : null;
    if (!t) {
      if (state.selected === null) return { state, event: "invalid" };
      return {
        state: {
          n: state.n,
          mode: state.mode,
          colorThem: state.colorThem,
          selected: null,
          rhombi: state.rhombi,
        },
        event: "cancel",
      };
    }

    const occ = occupiedSet(state);
    if (state.selected === null) {
      if (occ.has(key)) {
        return { state, event: "occupied" };
      }
      return {
        state: {
          n: state.n,
          mode: state.mode,
          colorThem: state.colorThem,
          selected: key,
          rhombi: state.rhombi,
        },
        event: "select",
      };
    }

    if (occ.has(key)) {
      return {
        state: {
          n: state.n,
          mode: state.mode,
          colorThem: state.colorThem,
          selected: null,
          rhombi: state.rhombi,
        },
        event: "cancel",
      };
    }

    const prev = grid.byKey[state.selected];
    if (prev && triDist(prev, t) === 1) {
      const res = placePair(state, state.selected, key);
      return { state: res.state, event: "place", type: res.type };
    }

    return {
      state: {
        n: state.n,
        mode: state.mode,
        colorThem: state.colorThem,
        selected: null,
        rhombi: state.rhombi,
      },
      event: "cancel",
    };
  }

  function pop(state) {
    if (state.rhombi.length === 0) {
      return { state, popped: null };
    }
    const popped = state.rhombi[state.rhombi.length - 1];
    return {
      state: {
        n: state.n,
        mode: state.mode,
        colorThem: state.colorThem,
        selected: null,
        rhombi: state.rhombi.slice(0, -1),
      },
      popped,
    };
  }

  function reset(state) {
    return {
      n: state.n,
      mode: state.mode,
      colorThem: state.colorThem,
      selected: null,
      rhombi: [],
    };
  }

  function setN(state, n) {
    return {
      n: clampN(n),
      mode: state.mode,
      colorThem: state.colorThem,
      selected: null,
      rhombi: [],
    };
  }

  function setOptions(state, opts) {
    const o = opts || {};
    return {
      n: state.n,
      mode: o.mode !== undefined ? (o.mode === "rhombi" ? "rhombi" : "sticks") : state.mode,
      colorThem: o.colorThem !== undefined ? Boolean(o.colorThem) : state.colorThem,
      selected: state.selected,
      rhombi: state.rhombi,
    };
  }

  function counts(state) {
    const c = [0, 0, 0];
    for (let k = 0; k < state.rhombi.length; k++) {
      c[state.rhombi[k].type]++;
    }
    return c;
  }

  function hasAnyMove(state) {
    const grid = buildGrid(state.n);
    const occ = occupiedSet(state);
    for (let idx = 0; idx < grid.triangles.length; idx++) {
      const k = grid.triangles[idx].key;
      if (occ.has(k)) continue;
      const adj = grid.neighbors[k];
      for (let m = 0; m < adj.length; m++) {
        if (!occ.has(adj[m])) return true;
      }
    }
    return false;
  }

  function isolatedCount(state) {
    const grid = buildGrid(state.n);
    const occ = occupiedSet(state);
    let iso = 0;
    for (let idx = 0; idx < grid.triangles.length; idx++) {
      const k = grid.triangles[idx].key;
      if (occ.has(k)) continue;
      const adj = grid.neighbors[k];
      let hasFree = false;
      for (let m = 0; m < adj.length; m++) {
        if (!occ.has(adj[m])) {
          hasFree = true;
          break;
        }
      }
      if (!hasFree) iso++;
    }
    return iso;
  }

  function totalRhombi(n) {
    return 3 * n * n;
  }

  function result(state) {
    const target = totalRhombi(state.n);
    if (state.rhombi.length === target) return "win";
    if (!hasAnyMove(state)) return "lose";
    return null;
  }

  /*
   * Build the canonical "empty corner" tiling of a regular N-hexagon
   * (three N x N rhombic regions, one of each orientation).
   *
   * Region 0 (type 0, vertical):   i < N and j < N  => y = i + j - N? Wait:
   * Let's verify the 3 regions in (y, i, j) coordinates:
   *   - Type 0 pairs (y, i, j) [up] with (y+1, i, j) [down], where 0 <= i < N, N <= j < 2N?
   *     Check: for up triangle i + j - y = N => y = i + j - N.
   *     For 0 <= y and y + 1 < 2N:
   *     Let i in [0, N-1], j in [0, N-1]: then i + j <= 2N - 2, so y = i + j - N can be negative!
   *     Instead:
   *       Region 0 (type 0, bottom face of box):
   *         up triangles with i in [N, 2N-1], j in [N, 2N-1] => y = i + j - N in [N, 3N-2]? No, y < 2N!
   *     Let's use the exact 3 faces of the N x N x N corner box:
   *       Face A (type 0, top/bottom horizontal-edge rhombi):
   *         i in [0, N-1], j in [N, 2N-1]? Wait: i + j in [N, 3N-2] => y = i + j - N in [0, 2N-2], y+1 in [1, 2N-1]!
   *         Every (i, j) in [0, N-1] x [N, 2N-1] gives a valid pair:
   *           up = (y, i, j) and down = (y+1, i, j)!
   *         Wait: does i + j - N stay in [0, 2N-2]?
   *         Min: 0 + N - N = 0. Max: (N-1) + (2N-1) - N = 2N - 2. So y+1 <= 2N - 1! YES!
   *       Face B (type 1, left face):
   *         y in [0, N-1], j in [0, N-1]:
   *         down = (y, i, j) with i = N - 1 + y - j, up = (y, i+1, j).
   *         Check i in [0, 2N-2]: min i = N-1 + 0 - (N-1) = 0; max i = N-1 + (N-1) - 0 = 2N-2, so i+1 <= 2N-1! YES!
   *         Disjoint from Face A? In Face A, j >= N; in Face B, j < N! Disjoint!
   *       Face C (type 2, right face):
   *         y in [N, 2N-1], i in [N, 2N-1]:
   *         up = (y, i, j) with j = N + y - i, down = (y, i, j-1).
   *         Check j-1 >= 0 and j < 2N:
   *         min j = N + N - (2N-1) = 1 => j-1 >= 0!
   *         max j = N + (2N-1) - N = 2N-1 < 2N! YES!
   *         Disjoint from Face A? In Face A, i < N; in Face C, i >= N!
   *         Disjoint from Face B? In Face B, y < N; in Face C, y >= N!
   *     Total pairs: N^2 + N^2 + N^2 = 3*N^2! Disjoint and covering all 6*N^2 triangles!
   */
  function canonicalTiling(n) {
    const grid = buildGrid(n);
    const rhombi = [];
    // Type 0: i in [0, n-1], j in [n, 2n-1]
    for (let i = 0; i < n; i++) {
      for (let j = n; j < 2 * n; j++) {
        const y = i + j - n;
        const t1 = grid.byKey[triKey(y, i, j)];
        const t2 = grid.byKey[triKey(y + 1, i, j)];
        rhombi.push(makeRhombus(t1, t2));
      }
    }
    // Type 1: y in [0, n-1], j in [0, n-1]
    for (let y = 0; y < n; y++) {
      for (let j = 0; j < n; j++) {
        const i = n - 1 + y - j;
        const t1 = grid.byKey[triKey(y, i, j)];
        const t2 = grid.byKey[triKey(y, i + 1, j)];
        rhombi.push(makeRhombus(t1, t2));
      }
    }
    // Type 2: y in [n, 2n-1], i in [n, 2n-1]
    for (let y = n; y < 2 * n; y++) {
      for (let i = n; i < 2 * n; i++) {
        const j = n + y - i;
        const t1 = grid.byKey[triKey(y, i, j)];
        const t2 = grid.byKey[triKey(y, i, j - 1)];
        rhombi.push(makeRhombus(t1, t2));
      }
    }
    return rhombi;
  }

  /*
   * Exhaustively enumerate all complete tilings of an a x b x c hexagon.
   * Used for combinatorial verification on small sizes (e.g. N = 1, 2, 3 and
   * small a x b x c). Calls onTiling(counts) for each tiling found, and
   * returns the total number of tilings.
   */
  function enumerateTilings(a, b, c, onTiling) {
    const g = buildGeneralHexagon(a, b, c);
    const tris = g.triangles;
    const total = tris.length;
    const indexByKey = Object.create(null);
    for (let idx = 0; idx < total; idx++) {
      indexByKey[tris[idx].key] = idx;
    }
    const adjIdx = new Array(total);
    const adjType = new Array(total);
    for (let idx = 0; idx < total; idx++) {
      const t = tris[idx];
      const nbs = g.neighbors[t.key];
      adjIdx[idx] = nbs.map(function (k) { return indexByKey[k]; });
      adjType[idx] = nbs.map(function (k) { return rhombusType(t, g.byKey[k]); });
    }

    const used = new Uint8Array(total);
    const curCounts = [0, 0, 0];
    let found = 0;

    function backtrack(startIdx, remaining) {
      if (remaining === 0) {
        found++;
        if (onTiling) onTiling([curCounts[0], curCounts[1], curCounts[2]]);
        return;
      }
      // Pick the first uncovered triangle with minimum available neighbors (MRV)
      let best = -1;
      let bestDeg = 4;
      for (let idx = startIdx; idx < total; idx++) {
        if (used[idx]) continue;
        let deg = 0;
        const nbs = adjIdx[idx];
        for (let m = 0; m < nbs.length; m++) {
          if (!used[nbs[m]]) deg++;
        }
        if (deg === 0) return; // dead end
        if (deg < bestDeg) {
          bestDeg = deg;
          best = idx;
          if (deg === 1) break;
        }
      }
      if (best === -1) return;

      // Advance startIdx past already-used prefix
      let nextStart = startIdx;
      while (nextStart < total && used[nextStart]) nextStart++;

      used[best] = 1;
      const nbs = adjIdx[best];
      const types = adjType[best];
      for (let m = 0; m < nbs.length; m++) {
        const nb = nbs[m];
        if (used[nb]) continue;
        used[nb] = 1;
        curCounts[types[m]]++;
        backtrack(nextStart, remaining - 2);
        curCounts[types[m]]--;
        used[nb] = 0;
      }
      used[best] = 0;
    }

    backtrack(0, total);
    return found;
  }

  return {
    MIN_N,
    MAX_N,
    DEFAULT_N,
    SQRT3,
    H,
    triKey,
    parseKey,
    triDist,
    computeX,
    buildGrid,
    buildGeneralHexagon,
    rhombusType,
    makeRhombus,
    triCenter,
    triVertices,
    rhombusPolygon,
    hexVertices,
    pointToTri,
    clampN,
    start,
    occupiedSet,
    validNeighbors,
    placePair,
    clickTri,
    pop,
    reset,
    setN,
    setOptions,
    counts,
    hasAnyMove,
    isolatedCount,
    totalRhombi,
    result,
    canonicalTiling,
    enumerateTilings,
  };
})();
