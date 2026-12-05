"use strict";

/*
 * Sierpinski Curve, from Alexander Bogomolny's applet SierpinskiCurve.
 *
 * The applet has no moves and no opponent: clicking its canvas calls Reset(),
 * which raises m_MaxStep, halves m_Step and rebuilds the instruction word with
 * combine(1). When m_Step reaches 1 it restores the starting step and starts
 * the cycle again. The word is a sequence of eight drawing instructions; four
 * rotated, end-trimmed copies of the previous word make the next one, and a
 * fixed rotation (floor(n/2) + floor(n/8)) reorders the result. That is the one
 * idea the code relies on: the picture is a polygonal chain, not a fractal
 * drawn by recursion at paint time.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SierpinskiCurveCore, so the page loads it
 * with a plain <script> and porting/check-sierpinski-curve.mjs loads it in
 * Node. The position is plain data, so it can be saved for the tutor as is.
 */
const SierpinskiCurveCore = (() => {
  const PARAM = 0.5;                 // the applet's fixed Param field

  /** Java's Math.round: floor(x + 0.5), including for negative values. */
  function round(v) {
    return Math.floor(v + 0.5);
  }

  /** Applet's init(): sizes are derived from the smaller canvas dimension. */
  function geometry(size) {
    const smaller = Math.floor(size);
    let step = Math.floor(smaller / 2);
    let absMax = 1;
    while (Math.floor(step / 2) >= 2) {
      step = Math.floor(step / 2);
      absMax++;
    }
    const side = step * Math.pow(2, absMax);
    const x0 = Math.floor((smaller - side) / 2);
    const y0 = Math.floor((smaller - side) / 2);
    let maxStep = absMax;
    while (maxStep > 1) {
      maxStep--;
      step *= 2;
    }
    return {
      size: smaller, step: step, absMax: absMax, side: side,
      x0: x0, y0: y0, startStep: step,
    };
  }

  /** CutEnd() in the applet: the word without its last character. */
  function cutEnd(word) {
    return word.slice(0, -1);
  }

  /** IntToChar(): 0..7 -> '0'..'7', anything else -> '0'. */
  function intToChar(v) {
    return v >= 0 && v <= 7 ? String.fromCharCode(48 + v) : "0";
  }

  /** rotate(shift, word): add shift mod 4 to the low digit, keeping 4..7. */
  function rotate(shift, word) {
    let out = "";
    for (let i = 0; i < word.length; i++) {
      const v = word.charCodeAt(i) - 48;
      out += intToChar(v < 4 ? (v + shift) % 4 : 4 + ((v - 4 + shift) % 4));
    }
    return out;
  }

  /** splitAndRevert(): rotate the word by n/2 + n/8 places (int division). */
  function splitAndRevert(word) {
    const n = word.length;
    const shift = Math.floor(n / 2) + Math.floor(n / 8);
    let out = "";
    for (let i = 0; i < n; i++) out += word[(i + shift) % n];
    return out;
  }

  const SUBSTITUTION = { "0": "0730", "1": "1401", "2": "2512", "3": "3623" };

  /** combine(k) with m_MaxStep = depth; called by the applet as combine(1). */
  function combineWord(depth) {
    const max = depth;
    let word = "3012";
    for (let k = max - 1; k >= 1; k--) {
      if (k === max - 1) {
        let next = "";
        for (let i = 0; i < word.length; i++) next += SUBSTITUTION[word[i]] || "";
        word = next;
      } else {
        let next = "";
        for (let d = 0; d < 4; d++) next += cutEnd(rotate(d, word)) + intToChar(4 + d);
        word = splitAndRevert(next);
      }
    }
    return word;
  }

  /**
   * drawSierpinskiCurve(): the vertices visited by the applet's drawLine calls.
   * step here is the field value before the draw; the method doubles it first.
   */
  function vertices(depth, geom) {
    const g = geom || geometry(64);
    const maxLevel = g.absMax === undefined ? g.maxDepth : g.absMax;
    const level = Math.max(1, Math.min(maxLevel, Math.floor(depth)));
    const step = Math.floor(g.startStep / Math.pow(2, level - 1));
    const drawStep = step * 2;
    const delta = (drawStep / 2) * PARAM;
    const h = round(delta);
    const word = combineWord(level);
    let x = round(g.x0 + g.side - h);
    let y = round(g.y0 - delta + g.side);
    const points = [{ x: x, y: y }];

    for (let i = 0; i < word.length; i++) {
      const code = word.charCodeAt(i) - 48;
      switch (code) {
        case 0: x = round(x + delta); y = round(y - delta); break;
        case 1: x = round(x + delta); y = round(y + delta); break;
        case 2: x = round(x - delta); y = round(y + delta); break;
        case 3: x = round(x - delta); y = round(y - delta); break;
        case 4: x = round(x + drawStep - 2 * delta); break;
        case 5: y = round(y + drawStep - 2 * delta); break;
        case 6: x = round(x - drawStep + 2 * delta); break;
        case 7: y = round(y - drawStep + 2 * delta); break;
        default: break;
      }
      points.push({ x: x, y: y });
    }
    return points;
  }

  const seenAll = (state) => {
    for (let d = 1; d <= state.maxDepth; d++) if (state.seen.indexOf(d) < 0) return false;
    return true;
  };

  const marked = (state, depth) => ({
    ...state,
    seen: state.seen.indexOf(depth) < 0 ? state.seen.concat(depth).sort((a, b) => a - b) : state.seen,
  });

  /** The position a new illustration starts from. */
  function start(options) {
    const opts = options || {};
    const g = geometry(opts.size === undefined ? 64 : opts.size);
    return {
      size: g.size,
      maxDepth: g.absMax,
      absMax: g.absMax,
      depth: 1,
      step: g.startStep,
      side: g.side,
      x0: g.x0,
      y0: g.y0,
      startStep: g.startStep,
      probe: { x: g.x0 + g.side / 2, y: g.y0 + g.side / 2 },
      cursor: 0,
      seen: [1],
    };
  }

  /** One click in the applet area: Reset() exactly as in the bytecode. */
  function next(state) {
    let maxStep = state.depth + 1;
    let step = Math.floor(state.step / 2);
    if (step === 1) {
      step = state.startStep;
      maxStep = 1;
    }
    return marked({ ...state, depth: maxStep, step: step }, maxStep);
  }

  /** The level picker; the same step/maxStep values the clicks would give. */
  function setDepth(state, depth) {
    const level = Math.max(1, Math.min(state.maxDepth, Math.floor(depth)));
    const step = Math.floor(state.startStep / Math.pow(2, level - 1));
    return marked({ ...state, depth: level, step: step }, level);
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Move the free probe point; it stays inside the drawn square. */
  function moveProbe(state, p) {
    return {
      ...state,
      probe: {
        x: clamp(p.x, state.x0, state.x0 + state.side),
        y: clamp(p.y, state.y0, state.y0 + state.side),
      },
    };
  }

  /** Move the step marker along the rail; t is a fraction of the chain. */
  function setCursor(state, t) {
    return { ...state, cursor: clamp(t, 0, 1) };
  }

  /** Index of the vertex the step marker is pointing at. */
  function stepIndex(state) {
    const count = vertices(state.depth, state).length - 1;
    return Math.round(state.cursor * count);
  }

  /** The mesh cell under the probe, in grid coordinates. */
  function cellAt(state, p) {
    const cells = Math.pow(2, state.depth);
    const cell = state.side / cells;
    return {
      col: clamp(Math.floor((p.x - state.x0) / cell), 0, cells - 1),
      row: clamp(Math.floor((p.y - state.y0) / cell), 0, cells - 1),
    };
  }

  /** "done" means the whole cycle has been explored; an illustration has no loss. */
  function result(state) {
    return seenAll(state) ? "done" : null;
  }

  /** The status line: levels, segment count, chosen step and probe cell. */
  function describe(state) {
    const count = Math.pow(2, 2 * state.depth);
    const i = stepIndex(state);
    const pt = vertices(state.depth, state)[i];
    const cell = cellAt(state, state.probe);
    let text = `Approximation ${state.depth} of ${state.maxDepth}: ${count} straight pieces on a ` +
      `${Math.pow(2, state.depth)}×${Math.pow(2, state.depth)} grid. ` +
      `Step ${i} of ${count} is at (${Math.round(pt.x)}, ${Math.round(pt.y)}); ` +
      `the probe is in column ${cell.col + 1}, row ${cell.row + 1}.`;
    if (result(state) === "done") text += " You have seen every approximation; the curve keeps filling the square.";
    return text;
  }

  return {
    round, geometry, cutEnd, rotate, splitAndRevert, combineWord, vertices,
    start, next, setDepth, moveProbe, setCursor, stepIndex, cellAt,
    result, describe,
  };
})();
