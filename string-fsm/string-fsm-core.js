"use strict";

/*
 * Triangular tremas, from Alexander Bogomolny's applet StringFSM.
 *
 * A triangle is cut into 4 (or 2, or 3) smaller triangles and each piece is
 * given a one-symbol name: 0, 1, 2, 3. Cut the pieces again and the names
 * grow into strings, so every little triangle has an address such as 103.
 * Pick a "word" (up to five symbols). Every triangle whose address ENDS with
 * the word is a trema, a hole; it is removed (or drawn) and not cut again.
 * Because each trema is stopped the moment its address first ends with the
 * word, the holes are exactly the pieces whose address contains the word
 * anywhere. For the word "0" and the four-way cut this is Sierpinski's gasket.
 *
 * The key idea is that the pattern depends on two things only: the word, and
 * how each piece's three corners are numbered. Each of the pieces carries one
 * of the six symmetries of a triangle (a "dihedral" element: a rotation and/or
 * a reflection) and the applet's two clickable devices (arrow heads rotate,
 * the inside flips) walk through all six.
 *
 * Transcribed from TremaTriangle (Transform, Transform2, Shrink2/3/3Sym/4,
 * GetPermutation), FSMPermuations$Perm (Rotate, Flip), StringFSMCanvas
 * (DrawSierpinski, SetSplit, SetNumOfDigits, Append). Complement and the
 * "Hint"/"StringFSM" flags of the applet are never switched on and are left out.
 *
 * Differences from the applet, on purpose: the page opens on the word "0",
 * 5 iterations (the applet starts on a random non-zero symbol and 0
 * iterations); and in Randomize mode every piece draws its own fresh random
 * symmetry without changing the stored ones (the applet overwrote them).
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, StringFsmCore. The position is plain data,
 * so it can be saved for the player's record and handed to the tutor as it is.
 * Functions take a position and return a new one; they do not change it.
 */
const StringFsmCore = (() => {
  const SPLITS = ["2", "3a", "3b", "4"];
  const ALPHABET = { "2": 2, "3a": 3, "3b": 3, "4": 4 };
  const MAX_ITER = { 2: 18, 3: 12, 4: 8 }; // by number of pieces
  const MIN_LEN = 1;
  const MAX_LEN = 5;
  const MODES = ["fill", "draw", "rich"];
  const BOARD = { width: 420, height: 320 };
  /** The applet's nine colours, cycled by how many cuts were still to come. */
  const PALETTE = [
    "#e53935", "#f48fb1", "#1e66f5", "#fb8c00", "#1b7f3a",
    "#d81b9a", "#00acc1", "#8a8f98", "#bf7fbf",
  ];

  const pieces = (split) => ALPHABET[split];
  const maxIterations = (split) => MAX_ITER[pieces(split)];
  const clampInt = (v, lo, hi, def) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
  };

  /* --- the six symmetries of a triangle's corners ------------------------ */

  /** The identity: corner k keeps its number. `o` remembers the orientation. */
  const identity = () => ({ p: [1, 2, 3], o: 0 });

  /** Perm.Flip: swap the last two entries, and the orientation. */
  function flipPerm(q) {
    return { p: [q.p[0], q.p[2], q.p[1]], o: 1 - q.o };
  }

  /** Perm.Rotate: a cyclic shift, in the direction the orientation says. */
  function rotatePerm(q) {
    const p = q.p;
    return q.o === 0
      ? { p: [p[1], p[2], p[0]], o: q.o }
      : { p: [p[2], p[0], p[1]], o: q.o };
  }

  /** Permutation.CreateRandom: a uniform shuffle of 1, 2, 3. */
  function randomPerm(rand) {
    const a = [3, 1, 2];
    for (let i = 3; i > 1; i--) {
      const j = Math.floor(rand() * i);
      const t = a[j]; a[j] = a[i - 1]; a[i - 1] = t;
    }
    return a;
  }

  /** A small seeded generator, for Randomize that does not flicker on redraw. */
  function seeded(seed) {
    let a = (seed >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* --- cutting a triangle ------------------------------------------------ */

  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  /**
   * The corner lists of a triangle's pieces, before the symmetries. Entry i is
   * the piece with symbol i; its k-th point is then sent to corner p[k]-1.
   */
  function piecePoints(split, V) {
    if (split === "2") {
      const m = mid(V[0], V[1]);
      return [[V[0], V[2], m], [V[2], V[1], m]];
    }
    if (split === "3a") {
      const a = { x: (V[0].x + 2 * V[2].x) / 3, y: (V[0].y + 2 * V[2].y) / 3 };
      const b = mid(V[1], a);
      return [[a, V[1], V[2]], [V[0], V[1], b], [V[0], b, a]];
    }
    if (split === "3b") {
      const c = {
        x: (V[0].x + V[1].x + V[2].x) / 3,
        y: (V[0].y + V[1].y + V[2].y) / 3,
      };
      return [[c, V[1], V[2]], [c, V[2], V[0]], [c, V[0], V[1]]];
    }
    // "4": symbol 0 is the middle piece, symbols 1..3 are the corner pieces.
    const out = [[0, 1, 2].map((k) => mid(V[(k + 1) % 3], V[(k + 2) % 3]))];
    for (let i = 1; i < 4; i++) out.push([0, 1, 2].map((k) => mid(V[i - 1], V[k])));
    return out;
  }

  /** The pieces of triangle V, each as { digit, v }, with their symmetries. */
  function cut(split, V, perms, rand) {
    const pts = piecePoints(split, V);
    return pts.map((list, i) => {
      const p = rand ? randomPerm(rand) : perms[i].p;
      const v = [null, null, null];
      for (let k = 0; k < 3; k++) v[p[k] - 1] = list[k];
      return { digit: i, v };
    });
  }

  /**
   * StringFSMCanvas.DrawSierpinski: the tremas of the triangle `tri` (three
   * points) for this position, each { id, v, n } where n is how many cuts were
   * still to come (the applet colours by n mod 9). A triangle whose address
   * ends with the word is a trema: it is kept (unless Show longest only is on
   * and it is shorter than the iteration count) and is not cut again.
   */
  function tremas(state, tri, rand) {
    const word = state.word.join("");
    const split = state.split;
    const N = state.iterations;
    const out = [];
    const walk = (V, id, n) => {
      if (n < 0) return;
      if (id.endsWith(word)) {
        if (id.length === N || !state.showLongest) out.push({ id, v: V, n });
        return;
      }
      for (const c of cut(split, V, state.perms, rand)) walk(c.v, id + c.digit, n - 1);
    };
    walk(tri.map((p) => ({ x: p.x, y: p.y })), "", N);
    return out;
  }

  /** The unit triangle the page draws in, then maps onto the player's triangle. */
  const UNIT = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }];

  /** The tremas as the page draws them: the picture in the unit triangle. */
  function pattern(state) {
    const rand = state.randomize ? seeded(state.seed) : null;
    return tremas(state, UNIT, rand);
  }

  /* --- counting, without drawing ---------------------------------------- */

  /**
   * How many of the pieces at the last cut (M^N of them, all of the same
   * area) have no hole in their address: those that never contained the
   * word. Counted with the automaton that reads the word, so it is cheap.
   */
  function survivors(state) {
    const w = state.word;
    const M = pieces(state.split);
    const L = w.length;
    // KMP automaton: states 0..L-1 (L is the trapped state, not stored).
    const fail = new Array(L).fill(0);
    for (let i = 1, k = 0; i < L; i++) {
      while (k > 0 && w[i] !== w[k]) k = fail[k - 1];
      if (w[i] === w[k]) k++;
      fail[i] = k;
    }
    const next = (s, c) => {
      while (s > 0 && c !== w[s]) s = fail[s - 1];
      return c === w[s] ? s + 1 : s;
    };
    let cur = new Array(L).fill(0);
    cur[0] = 1;
    for (let step = 0; step < state.iterations; step++) {
      const nx = new Array(L).fill(0);
      for (let s = 0; s < L; s++) {
        if (!cur[s]) continue;
        for (let c = 0; c < M; c++) {
          const t = next(s, c);
          if (t < L) nx[t] += cur[s];
        }
      }
      cur = nx;
    }
    return cur.reduce((a, b) => a + b, 0);
  }

  /* --- the position ------------------------------------------------------ */

  /** The triangle init() makes: two low corners and one high, off to the right. */
  function defaultTriangle(w, h) {
    const ix = Math.trunc(w / 6);
    const iy = Math.trunc(h / 6);
    const A = { x: ix, y: h - iy };
    const B = { x: w - ix, y: h - iy };
    return [A, B, { x: (A.x + 2 * B.x) / 3, y: iy }];
  }

  const freshPerms = (split) => Array.from({ length: pieces(split) }, identity);

  /** The position a new picture starts from. */
  function start(options = {}) {
    const split = SPLITS.includes(options.split) ? options.split : "4";
    return {
      split,
      word: options.word ? options.word.slice() : [0],
      iterations: clampInt(options.iterations, 0, maxIterations(split), 5),
      mode: MODES.includes(options.mode) ? options.mode : "draw",
      showLongest: !!options.showLongest,
      colorful: !!options.colorful,
      randomize: !!options.randomize,
      seed: 1,
      perms: options.perms || freshPerms(split),
      tri: options.tri || defaultTriangle(BOARD.width, BOARD.height),
    };
  }

  /** StringFSMCanvas.Append: random symbols on the right of `word`. */
  function appendRandom(word, count, M, rand) {
    const out = word.slice();
    for (let i = 0; i < count; i++) {
      out.push(i === 0 && out.length === 0
        ? Math.floor(rand() * (M - 1)) + 1
        : Math.floor(rand() * M));
    }
    return out;
  }

  /** The string-length buttons: keep the left part, or add random symbols. */
  function setLength(state, n, rand = Math.random) {
    const len = clampInt(n, MIN_LEN, MAX_LEN, state.word.length);
    const M = pieces(state.split);
    const word = len < state.word.length
      ? state.word.slice(0, len)
      : appendRandom(state.word, len - state.word.length, M, rand);
    return Object.assign({}, state, { word });
  }

  /**
   * The 2-, 3a-, 3b-, 4-split buttons: every piece goes back to the identity,
   * the iteration count goes back to 0 and the word is drawn afresh (a random
   * first symbol other than 0, then random ones) in the new alphabet.
   */
  function setSplit(state, split, rand = Math.random) {
    if (!SPLITS.includes(split)) return state;
    const M = pieces(split);
    return Object.assign({}, state, {
      split,
      iterations: 0,
      word: appendRandom([], state.word.length, M, rand),
      perms: freshPerms(split),
    });
  }

  function setIterations(state, n) {
    return Object.assign({}, state, {
      iterations: clampInt(n, 0, maxIterations(state.split), state.iterations),
    });
  }

  /** A click on one symbol of the word: 0, 1, 2, 3, then back to 0. */
  function cycleSymbol(state, i) {
    if (i < 0 || i >= state.word.length) return state;
    const word = state.word.slice();
    word[i] = (word[i] + 1) % pieces(state.split);
    return Object.assign({}, state, { word });
  }

  function setSymbol(state, i, d) {
    const M = pieces(state.split);
    if (i < 0 || i >= state.word.length || !(d >= 0 && d < M)) return state;
    const word = state.word.slice();
    word[i] = d;
    return Object.assign({}, state, { word });
  }

  function withPerm(state, slot, fn) {
    if (slot < 0 || slot >= state.perms.length) return state;
    const perms = state.perms.slice();
    perms[slot] = fn(perms[slot]);
    return Object.assign({}, state, { perms });
  }
  const rotate = (state, slot) => withPerm(state, slot, rotatePerm);
  const flip = (state, slot) => withPerm(state, slot, flipPerm);

  const setMode = (state, mode) =>
    (MODES.includes(mode) ? Object.assign({}, state, { mode }) : state);
  const setFlag = (state, name, on) => {
    if (!["showLongest", "colorful", "randomize"].includes(name)) return state;
    return Object.assign({}, state, { [name]: !!on });
  };
  const reshuffle = (state) => Object.assign({}, state, { seed: state.seed + 1 });

  function withPoint(state, i, p) {
    const tri = state.tri.map((q) => ({ x: q.x, y: q.y }));
    tri[i] = { x: p.x, y: p.y };
    return Object.assign({}, state, { tri });
  }

  /** Drag the whole triangle: every corner moves by (dx, dy). */
  function shift(state, dx, dy) {
    return Object.assign({}, state, {
      tri: state.tri.map((q) => ({ x: q.x + dx, y: q.y + dy })),
    });
  }

  /** The matrix that carries the unit triangle onto the player's. */
  function matrix(tri) {
    const [A, B, C] = tri;
    return [B.x - A.x, B.y - A.y, C.x - A.x, C.y - A.y, A.x, A.y];
  }

  const wordText = (state) => state.word.join("");

  /** One plain sentence about what the picture shows. */
  function describe(state) {
    const M = pieces(state.split);
    const word = wordText(state);
    const N = state.iterations;
    const kept = survivors(state);
    const total = Math.pow(M, N);
    const cuts = state.split === "2" ? "halves" : (M === 3 ? "thirds" : "quarters");
    if (N === 0) {
      return `Word ${word}. No cuts yet: raise the iterations to cut the triangle into ${cuts}.`;
    }
    return `Word ${word}, cutting into ${cuts}, ${N} ${N === 1 ? "round" : "rounds"}: `
      + `${kept} of the ${total} smallest pieces have no ${word} in their address.`
      + (state.showLongest ? " Only the holes found in the last round are shown." : "");
  }

  return {
    SPLITS, ALPHABET, MAX_ITER, MIN_LEN, MAX_LEN, MODES, PALETTE, BOARD, UNIT,
    pieces, maxIterations,
    identity, flipPerm, rotatePerm, randomPerm, seeded,
    piecePoints, cut, tremas, pattern, survivors,
    defaultTriangle, start, appendRandom,
    setLength, setSplit, setIterations, cycleSymbol, setSymbol,
    rotate, flip, setMode, setFlag, reshuffle, withPoint, shift,
    matrix, wordText, describe,
  };
})();
