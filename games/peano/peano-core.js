"use strict";

/*
 * Peano — Alexander Bogomolny's applet Peano (cut-the-knot.org/Curriculum/
 * Geometry/Peano.shtml; the live page still embeds the Java applet).
 *
 * The applet encodes each finite curve as a string of direction digits:
 * 0 = down, 1 = right, 2 = up, 3 = left (screen coordinates). A level-1 word
 * visits the nine cells of a 3x3 grid in an S. For a higher level, each of
 * those nine cells holds a copy of the previous word, reflected or rotated;
 * the eight one-cell steps between the copies are written into the word too.
 * Clicking the canvas raises the level and divides the cell size by three;
 * after the last level it wraps back to level 1. The radio pair chooses
 * Peano or one of three Wunderlich variants; the two checkboxes draw the
 * blue curve and the black maze grid (the maze "walls" are gaps cut through
 * the grid where the curve crosses it, plus a wall at each open end).
 *
 * This is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them.
 */

const PeanoCore = (() => {
  // The applet sizes itself from its canvas: m_Step = min(w,h)/3, then it
  // divides by three while the quotient is at least 2, counting m_AbsMaxStep;
  // the drawn square is A = 2*3^m_AbsMaxStep. A 500-unit board gives exactly
  // the applet's 550x600 canvas values: five levels, a 486-unit square.
  const BOARD = 500;

  function limits(boardSize) {
    let step = Math.floor(Math.min(boardSize, boardSize) / 3);
    let maxOrder = 1;
    while (Math.floor(step / 3) >= 2) {
      step = Math.floor(step / 3);
      maxOrder++;
    }
    const square = 2 * 3 ** maxOrder;
    return { maxOrder, square, origin: Math.floor((boardSize - square) / 2) };
  }

  const L = limits(BOARD);
  const MAX_ORDER = L.maxOrder;          // 5
  const SQUARE = L.square;               // 486
  const ORIGIN = L.origin;               // 7
  const START_STEP = SQUARE / 3;         // 162, the applet's m_StartStep

  // Strings 11 and 22 of PeanoCanvas: the four level-1 words.
  const BASE = {
    peano: "22100122",
    w1: "11233211",
    w2: "22100122",
    w3: "22110301",
  };
  const AUTHORS = ["peano", "w1", "w2", "w3"];
  const TYPES = { peano: "switch-back", w1: "switch-back", w2: "switch-back", w3: "meandering" };

  // ReflectInY swaps right/left; ReflectInX swaps up/down. Both are their
  // own inverse and commute, so ReflectInXY is their composition.
  function reflectY(s) {
    let out = "";
    for (const c of s) out += c === "1" ? "3" : c === "3" ? "1" : c;
    return out;
  }
  function reflectX(s) {
    let out = "";
    for (const c of s) out += c === "0" ? "2" : c === "2" ? "0" : c;
    return out;
  }
  function reflectXY(s) {
    return reflectX(reflectY(s));
  }
  /** rotate(k, s): every direction d becomes (d - k + 4) mod 4. */
  function rotate(k, s) {
    let out = "";
    for (const c of s) out += String((Number(c) - k + 400) % 4);
    return out;
  }
  /** reverse(k, s): the applet's unused helper, kept for completeness. */
  function reverse(k, s) {
    let out = "";
    for (const c of [...s].reverse()) out += String((Number(c) + k + 2 + 400) % 4);
    return out;
  }

  /**
   * combine(1) in the applet, with m_MaxStep = order. The StringBuffer is
   * *seeded* with the previous word before the eight connector-step appends,
   * so a level holds nine copies and eight joins: 9^n - 1 steps in all.
   */
  function word(author, order) {
    if (!AUTHORS.includes(author)) return null;
    if (!Number.isInteger(order) || order < 1 || order > MAX_ORDER) return null;

    function rec(level) {
      if (level === order) return BASE[author];
      const p = rec(level + 1);
      if (author === "w3") {
        // CombineW3: ReflectInY(rotate(-1, prev)), then rotate(+1) and
        // ReflectInX; blocks a a b b b c d d b, joins 2 2 1 1 0 3 0 1.
        const a = reflectY(rotate(-1, p));
        const b = reflectX(rotate(1, a));
        const c = reflectXY(b);
        const d = reflectXY(a);
        return a + "2" + a + "2" + b + "1" + b + "1" + b + "0" + c + "3" + d + "0" + d + "1" + b;
      }
      if (author === "w2") {
        const b = rotate(1, p);
        const a = reflectXY(b);
        const c = reflectXY(p);
        return p + "2" + a + "2" + p + "1" + b + "0" + c + "0" + b + "1" + p + "2" + a + "2" + p;
      }
      // CombinePeano and CombineW1 share this assembly; only the seed word
      // differs (Wunderlich 1 starts with 11233211 instead of 22100122).
      const a = reflectY(p);
      const b = reflectX(p);
      const c = reflectY(b);
      return p + "2" + a + "2" + p + "1" + b + "0" + c + "0" + b + "1" + p + "2" + a + "2" + p;
    }
    return rec(1);
  }

  const DELTA = {
    0: { x: 0, y: 1 },   // down
    1: { x: 1, y: 0 },   // right
    2: { x: 0, y: -1 },  // up
    3: { x: -1, y: 0 },  // left
  };

  /** The cells visited, in cell units, starting at the lower left corner. */
  function cells(author, order) {
    const w = word(author, order);
    if (!w) return null;
    const side = 3 ** order;
    let x = 0;
    let y = side - 1; // DrawCurve starts at m_y0 + A - m_Step/2
    const out = [{ x, y }];
    for (const ch of w) {
      const d = DELTA[Number(ch)];
      x += d.x;
      y += d.y;
      out.push({ x, y });
    }
    return out;
  }

  function stepFor(order) {
    return SQUARE / 3 ** order;
  }

  function gridLines(state) {
    const step = stepFor(state.order);
    const side = 3 ** state.order;
    const lines = [];
    for (let i = 0; i <= side; i++) {
      const v = ORIGIN + i * step;
      lines.push({ a: { x: v, y: ORIGIN }, b: { x: v, y: ORIGIN + SQUARE } });
      lines.push({ a: { x: ORIGIN, y: v }, b: { x: ORIGIN + SQUARE, y: v } });
    }
    return lines;
  }

  /**
   * The maze walls of DrawIt: a short segment across the cell boundary at
   * every step, shifted by one step at the first and last step to close the
   * entrance and the exit. Drawn in the background colour, they open the
   * grid where the curve passes and close it everywhere else.
   */
  function walls(state) {
    const step = stepFor(state.order);
    const half = (step - 2) / 2; // DrawIt uses m_Step/2 - 1 on each side
    const pts = cells(state.author, state.order).map((c) => ({
      x: ORIGIN + (c.x + 0.5) * step,
      y: ORIGIN + (c.y + 0.5) * step,
    }));
    const out = [];
    const add = (cx, cy, dx, dy) => {
      out.push(dx !== 0
        ? { a: { x: cx, y: cy + half }, b: { x: cx, y: cy - half } }
        : { a: { x: cx + half, y: cy }, b: { x: cx - half, y: cy } });
    };
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      const dx = Math.sign(q.x - p.x);
      const dy = Math.sign(q.y - p.y);
      add(p.x + dx * step / 2, p.y + dy * step / 2, dx, dy);
      if (i === 0) add(p.x - dx * step / 2, p.y - dy * step / 2, dx, dy);
      if (i === pts.length - 2) add(q.x + dx * step / 2, q.y + dy * step / 2, dx, dy);
    }
    return out;
  }

  /** Everything the page needs to draw one state, in board units. */
  function geometry(state) {
    const step = stepFor(state.order);
    const side = 3 ** state.order;
    return {
      step,
      side,
      origin: ORIGIN,
      square: SQUARE,
      points: cells(state.author, state.order).map((c) => ({
        x: ORIGIN + (c.x + 0.5) * step,
        y: ORIGIN + (c.y + 0.5) * step,
      })),
      grid: gridLines(state),
      walls: walls(state),
    };
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {
      author: AUTHORS.includes(o.author) ? o.author : AUTHORS[0],
      order: 1,
      step: START_STEP,
      curve: o.curve === undefined ? true : !!o.curve,
      maze: !!o.maze,
      clicks: 0,
      explored: false,
    };
    if (Number.isInteger(o.order) && o.order >= 1 && o.order <= MAX_ORDER) {
      s.order = o.order;
      s.step = stepFor(o.order);
    }
    return s;
  }

  function legalMoves(state) {
    if (!state) return [];
    return [
      { type: "advance" },
      ...AUTHORS.filter((a) => a !== state.author).map((author) => ({ type: "author", author })),
      { type: "curve", on: !state.curve },
      { type: "maze", on: !state.maze },
      { type: "reset" },
    ];
  }

  /**
   * One control change. Reset() advances the order and divides m_Step by
   * three, wrapping back to level 1 when the step would be 1 or less;
   * SetAuthor() only acts when a *different* author is selected, and returns
   * that author to level 1. The Reset button here is a page convenience.
   */
  function move(state, m) {
    if (!state || !m) return null;
    const next = { ...state, clicks: state.clicks + 1, explored: true };
    if (m.type === "advance") {
      const step = Math.floor(state.step / 3);
      if (step <= 1) {
        next.order = 1;
        next.step = START_STEP;
      } else {
        next.order = state.order + 1;
        next.step = step;
      }
    } else if (m.type === "author") {
      if (!AUTHORS.includes(m.author) || m.author === state.author) return null;
      next.author = m.author;
      next.order = 1;
      next.step = START_STEP;
    } else if (m.type === "curve" || m.type === "maze") {
      if (typeof m.on !== "boolean") return null;
      next[m.type] = m.on;
    } else if (m.type === "reset") {
      next.order = 1;
      next.step = START_STEP;
    } else {
      return null;
    }
    return next;
  }

  /** A picture cannot be won or lost; the first change marks it explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    BOARD, MAX_ORDER, SQUARE, ORIGIN, START_STEP, AUTHORS, BASE, TYPES, DELTA,
    limits, stepFor, word, reflectY, reflectX, reflectXY, rotate, reverse,
    cells, gridLines, walls, geometry, start, legalMoves, move, result,
  };
})();
