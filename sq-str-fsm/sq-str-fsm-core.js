"use strict";

/*
 * Square tremas with vertex permutations, from Alexander Bogomolny's applet
 * SqStrFSM ("Variations on the Theme of (Rectangular) Tremas").
 *
 * A quadrilateral is split into M = 3, 4, 5 or 9 smaller ones, each of those
 * is split again, and so on. Every small piece has an address: the string of
 * piece numbers (digits 0..M-1) that leads to it. A piece whose address ends
 * in the trema string is drawn and not split any further.
 *
 * The key idea: a piece does not simply inherit the corner order of its place.
 * Each of the M places has its own permutation p of the corners 1..4, and the
 * point that would be corner k of the new piece becomes its corner p(k). The
 * next split reads the corners in the new order, so the permutations steer the
 * whole picture. Whether an address is a trema does not depend on geometry at
 * all: a finite-state machine reading the digits decides it, which is how the
 * pieces can be counted without drawing them.
 *
 * Transcribed from FSM4Permuations (+ $Perm, $PCycle), SqStrFSMCanvas
 * (SetSplit, SetNumOfDigits, Append, DrawSierpinski) and TremaSquare
 * (Shrink3/4/5/9, FormTremaSq).
 *
 * DOM-free: it defines one global, SqStrFsmCore. The position is plain data;
 * functions return a new position and leave the old one alone.
 */
const SqStrFsmCore = (() => {
  const SPLITS = [3, 4, 5, 9];
  const MIN_LENGTH = 1, MAX_LENGTH = 5;
  const MAX_STEPS = 12;
  const MODES = ["fill", "draw", "rich"];
  const LEVEL_COLORS = 9;
  const BOARD = 400;
  /** The applet opens at 0 steps (an empty frame); this page opens at 4. */
  const START_STEPS = 4;

  /** FSM4Permuations.Fours: the 24 orders in Johnson-Trotter sequence. */
  const FOURS = [
    "1234", "1243", "1423", "4123", "4132", "1432", "1342", "1324",
    "3124", "3142", "3412", "4312", "4321", "3421", "3241", "3214",
    "2314", "2341", "2431", "4231", "4213", "2413", "2143", "2134",
  ].map((s) => s.split("").map(Number));

  /* ------------------------------------------------- corner permutations */

  /** Cycles of p (p[k-1] is the image of k), each starting at its smallest. */
  function cyclesOf(p) {
    const seen = [false, false, false, false];
    const out = [];
    for (let s = 1; s <= 4; s++) {
      if (seen[s - 1]) continue;
      const c = [];
      for (let k = s; !seen[k - 1]; k = p[k - 1]) { seen[k - 1] = true; c.push(k); }
      out.push(c);
    }
    return out;
  }

  const newPiece = (flip) => ({ flip, rot: cyclesOf(FOURS[flip]).map(() => 0) });

  /**
   * The order a piece really uses: Perm.GetIndexArray. With every cycle
   * unturned (rot 0) this is FOURS[flip]. A cycle turned to rotation r sends
   * the element in place i+r to the element in place i+1.
   */
  function effective(piece) {
    const out = [0, 0, 0, 0];
    cyclesOf(FOURS[piece.flip]).forEach((c, n) => {
      const len = c.length, r = piece.rot[n] || 0;
      for (let i = 0; i < len; i++) out[c[(i + r) % len] - 1] = c[(i + 1) % len];
    });
    return out;
  }

  /**
   * The arrows the applet draws for a piece (Perm.CreateArrows): a fixed
   * corner has none, a swap has one, longer cycles have one per corner.
   * `slot` is the arrow's place in the applet's list, which gives its colour.
   */
  function arrows(piece) {
    const out = [];
    cyclesOf(FOURS[piece.flip]).forEach((c, n) => {
      const len = c.length, r = piece.rot[n] || 0;
      const count = len === 1 ? 0 : len === 2 ? 1 : len;
      for (let i = 0; i < count; i++) {
        out.push({ cycle: n, from: c[(i + r) % len], to: c[(i + 1 + r) % len], slot: out.length });
      }
    });
    return out;
  }

  /** Which of the dihedral moves of a square: true for the 8, false for 16. */
  function keepsShape(p) {
    for (let k = 0; k < 4; k++) {
      const d = Math.abs(p[k] - p[(k + 1) % 4]);
      if (d !== 1 && d !== 3) return false;
    }
    return true;
  }

  /* -------------------------------------------------------- trema string */

  const randomDigit = (rng, n) => Math.min(n - 1, Math.floor(rng() * n));

  /** SqStrFSMCanvas.Append: a brand new string never starts with 0. */
  function append(s, count, M, rng) {
    let out = s;
    for (let i = 0; i < count; i++) {
      out += i === 0 && s.length === 0 ? 1 + randomDigit(rng, M - 1) : randomDigit(rng, M);
    }
    return out;
  }

  const clampInt = (v, lo, hi, def) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
  };

  /* ------------------------------------------------------------ position */

  function defaultQuad() {
    return [{ x: 50, y: 350 }, { x: 350, y: 350 }, { x: 350, y: 50 }, { x: 50, y: 50 }];
  }

  function start(options) {
    const o = options || {};
    const rng = o.rng || Math.random;
    const split = SPLITS.includes(o.split) ? o.split : 4;
    return {
      split,
      pieces: Array.from({ length: split }, () => newPiece(0)),
      trema: append("", 1, split, rng),
      steps: START_STEPS,
      mode: "draw",
      colorful: false,
      longestOnly: false,
      quad: defaultQuad(),
    };
  }

  /**
   * A new split: fresh permutations and a fresh random trema of the same
   * length. (The applet also drops the step count to 0; this page keeps it.)
   */
  function setSplit(state, split, rng) {
    if (!SPLITS.includes(split) || split === state.split) return state;
    return Object.assign({}, state, {
      split,
      pieces: Array.from({ length: split }, () => newPiece(0)),
      trema: append("", state.trema.length, split, rng || Math.random),
    });
  }

  /** Longer strings get random digits at the end, shorter ones are cut. */
  function setLength(state, length, rng) {
    const L = clampInt(length, MIN_LENGTH, MAX_LENGTH, state.trema.length);
    const have = state.trema.length;
    if (L === have) return state;
    const trema = L > have ? append(state.trema, L - have, state.split, rng || Math.random)
      : state.trema.substring(0, L);
    return Object.assign({}, state, { trema });
  }

  /** A click on one digit: up or down by one, wrapping, with no carry. */
  function bumpDigit(state, index, delta) {
    if (!(index >= 0 && index < state.trema.length)) return state;
    const M = state.split;
    const d = (Number(state.trema[index]) + (delta < 0 ? M - 1 : 1)) % M;
    return Object.assign({}, state, {
      trema: state.trema.slice(0, index) + d + state.trema.slice(index + 1),
    });
  }

  const withPiece = (state, i, piece) => Object.assign({}, state, {
    pieces: state.pieces.map((q, k) => (k === i ? piece : q)),
  });

  /** A click on a piece: the next order in the list (turns are forgotten). */
  function flipPiece(state, i) {
    const q = state.pieces[i];
    return q ? withPiece(state, i, newPiece((q.flip + 1) % FOURS.length)) : state;
  }

  /** A click on an arrow: PCycle.Rotate, one place back. */
  function turnCycle(state, i, n) {
    const q = state.pieces[i];
    if (!q) return state;
    const c = cyclesOf(FOURS[q.flip])[n];
    if (!c || c.length < 2) return state;
    const rot = q.rot.slice();
    rot[n] = (rot[n] - 1 + c.length) % c.length;
    return withPiece(state, i, { flip: q.flip, rot });
  }

  function setSteps(state, steps) {
    return Object.assign({}, state, { steps: clampInt(steps, 0, MAX_STEPS, state.steps) });
  }

  function setOption(state, key, value) {
    if (key === "mode") return MODES.includes(value) ? Object.assign({}, state, { mode: value }) : state;
    if (key === "colorful" || key === "longestOnly") return Object.assign({}, state, { [key]: !!value });
    return state;
  }

  function setCorner(state, i, p) {
    if (!state.quad[i] || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    return Object.assign({}, state, { quad: state.quad.map((q, k) => (k === i ? { x: p.x, y: p.y } : q)) });
  }

  function moveQuad(state, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return state;
    return Object.assign({}, state, { quad: state.quad.map((q) => ({ x: q.x + dx, y: q.y + dy })) });
  }

  /* ------------------------------------------------------------ presets */

  const PRESETS = {
    carpet: { split: 9, trema: "8", flips: [0, 0, 0, 0, 0, 0, 0, 0, 0], steps: 5, mode: "fill", longestOnly: false },
    gasket: { split: 4, trema: "2", flips: [0, 0, 0, 0], steps: 8, mode: "fill", longestOnly: false },
    // Found by searching all orders against the picture on the original page.
    dragon: { split: 4, trema: "2", flips: [10, 3, 0, 3], steps: 8, mode: "fill", longestOnly: true },
  };

  function preset(state, name) {
    const p = PRESETS[name];
    if (!p) return state;
    return {
      split: p.split,
      pieces: p.flips.map(newPiece),
      trema: p.trema,
      steps: p.steps,
      mode: p.mode,
      colorful: false,
      longestOnly: p.longestOnly,
      quad: defaultQuad(),
    };
  }

  /* ------------------------------------------------------------ geometry */

  const lerp = (a, b, t) => ({ x: a.x * (1 - t) + b.x * t, y: a.y * (1 - t) + b.y * t });
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const mid4 = (a, b, c, d) => ({ x: (a.x + b.x + c.x + d.x) / 4, y: (a.y + b.y + c.y + d.y) / 4 });

  /** The M places of a split, each as four corners in their natural order. */
  function places(V, M) {
    const [a, b, c, d] = V;
    if (M === 9) {
      const e = lerp(a, b, 1 / 3), f = lerp(a, b, 2 / 3);
      const g = lerp(b, c, 1 / 3), h = lerp(b, c, 2 / 3);
      const i = lerp(c, d, 1 / 3), j = lerp(c, d, 2 / 3);
      const k = lerp(d, a, 1 / 3), l = lerp(d, a, 2 / 3);
      const s = lerp(l, g, 1 / 3), t = lerp(l, g, 2 / 3);
      const u = lerp(k, h, 2 / 3), v = lerp(k, h, 1 / 3);
      return [
        [a, e, s, l], [e, f, t, s], [f, b, g, t], [t, g, h, u], [u, h, c, i],
        [v, u, i, j], [k, v, j, d], [l, s, v, k], [s, t, u, v],
      ];
    }
    const ab = mid(a, b), bc = mid(b, c), cd = mid(c, d), da = mid(d, a);
    if (M === 3) {
      const o = mid4(a, b, c, d);
      return [[a, ab, cd, d], [b, bc, o, ab], [c, cd, o, bc]];
    }
    if (M === 4) {
      const o = mid4(a, b, c, d);
      return [[a, ab, o, da], [ab, b, bc, o], [o, bc, c, cd], [da, o, cd, d]];
    }
    const p = lerp(a, d, 1 / 3), q = lerp(a, d, 2 / 3);
    const r = lerp(ab, cd, 1 / 3), s = lerp(ab, cd, 2 / 3), o = mid(ab, cd);
    return [[a, ab, r, p], [ab, b, bc, o], [o, bc, c, cd], [q, s, cd, d], [p, r, s, q]];
  }

  /** TremaSquare.FormTremaSq: natural corner k becomes corner p(k). */
  function reorder(corners, p) {
    const out = new Array(4);
    for (let k = 0; k < 4; k++) out[p[k] - 1] = corners[k];
    return out;
  }

  function children(V, state, orders) {
    const o = orders || state.pieces.map(effective);
    return places(V, state.split).map((c, i) => reorder(c, o[i]));
  }

  /**
   * DrawSierpinski down to `depth` splits. visit(corners, address) is called
   * for every piece the applet draws. With longestOnly only the pieces whose
   * address is exactly `depth` long are drawn.
   */
  function walk(state, depth, visit) {
    const orders = state.pieces.map(effective);
    const t = state.trema;
    const go = (V, id, left) => {
      if (id.endsWith(t)) {
        if (id.length === depth || !state.longestOnly) visit(V, id);
        return;
      }
      if (left === 0) return;
      const kids = children(V, state, orders);
      for (let i = 0; i < kids.length; i++) go(kids[i], id + i, left - 1);
    };
    go(state.quad, "", depth);
  }

  /* ----------------------------------------------------- the state machine */

  /** next[s][digit]: how much of the trema the address now ends with. */
  function machine(trema, M) {
    const L = trema.length;
    const next = [];
    for (let s = 0; s < L; s++) {
      next.push([]);
      for (let d = 0; d < M; d++) {
        const w = trema.slice(0, s) + d;
        let k = Math.min(L, w.length);
        while (k > 0 && !w.endsWith(trema.slice(0, k))) k--;
        next[s].push(k);
      }
    }
    return next;
  }

  /**
   * Level by level, without drawing: tremas[k] addresses of length k end in
   * the trema for the first time, alive[k] have not met it yet. With weights
   * (one per digit) each address counts as the product of its weights.
   */
  function tally(trema, M, depth, weights) {
    const next = machine(trema, M), L = trema.length;
    let at = new Array(L).fill(0);
    at[0] = 1;
    const tremas = [0], alive = [1];
    for (let k = 1; k <= depth; k++) {
      const now = new Array(L).fill(0);
      let hit = 0;
      for (let s = 0; s < L; s++) {
        if (!at[s]) continue;
        for (let d = 0; d < M; d++) {
          const v = at[s] * (weights ? weights[d] : 1);
          if (next[s][d] === L) hit += v; else now[next[s][d]] += v;
        }
      }
      at = now;
      tremas.push(hit);
      alive.push(now.reduce((x, y) => x + y, 0));
    }
    return { tremas, alive };
  }

  /** The number of pieces the applet would draw after `depth` steps. */
  function drawnCount(state, depth) {
    const t = tally(state.trema, state.split, depth).tremas;
    return state.longestOnly ? t[depth] : t.reduce((x, y) => x + y, 0);
  }

  /**
   * The deepest level up to state.steps whose whole tree has at most `budget`
   * pieces. The applet always recursed to the full step count, which at
   * 12 steps of a 9-split means billions of pieces.
   */
  function depthWithin(state, budget) {
    const a = tally(state.trema, state.split, state.steps).alive;
    let cost = 1, d = 0;
    while (d < state.steps) {
      cost += a[d] * state.split;
      if (cost > budget) break;
      d++;
    }
    return d;
  }

  /* --------------------------------------------------------------- areas */

  const AREA = {
    3: [1 / 2, 1 / 4, 1 / 4],
    4: [1 / 4, 1 / 4, 1 / 4, 1 / 4],
    5: [1 / 6, 1 / 4, 1 / 4, 1 / 6, 1 / 6],
    9: [1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9],
  };

  function isParallelogram(q) {
    return Math.abs(q[0].x + q[2].x - q[1].x - q[3].x) < 1e-6 &&
      Math.abs(q[0].y + q[2].y - q[1].y - q[3].y) < 1e-6;
  }

  function area(q) {
    let s = 0;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      s += a.x * b.y - b.x * a.y;
    }
    return Math.abs(s) / 2;
  }

  /**
   * The share of the frame covered by all the tremas down to `depth`, when it
   * has a plain answer: a parallelogram with some area, and every place's order
   * one of the 8 that keep the shape. Otherwise null (pieces turn into
   * bow ties, which can overlap and spill).
   */
  function tremaShare(state, depth) {
    if (!isParallelogram(state.quad) || area(state.quad) < 1) return null;
    if (!state.pieces.every((q) => keepsShape(effective(q)))) return null;
    const t = tally(state.trema, state.split, depth, AREA[state.split]).tremas;
    return state.longestOnly ? t[depth] : t.reduce((x, y) => x + y, 0);
  }

  return {
    SPLITS, MIN_LENGTH, MAX_LENGTH, MAX_STEPS, MODES, LEVEL_COLORS, BOARD,
    START_STEPS, FOURS, AREA, PRESETS,
    cyclesOf, effective, arrows, keepsShape, newPiece, append,
    start, setSplit, setLength, bumpDigit, flipPiece, turnCycle, setSteps,
    setOption, setCorner, moveQuad, preset, defaultQuad,
    places, reorder, children, walk, machine, tally, drawnCount, depthWithin,
    isParallelogram, area, tremaShare,
  };
})();
