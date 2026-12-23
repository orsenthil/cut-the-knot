"use strict";

/*
 * Peano Complete, from Alexander Bogomolny's Java applet PeanoComplete.
 *
 * The applet draws the polygonal stages of a Peano space-filling curve. A stage
 * is one unbroken walk through the centres of a 3^n by 3^n grid of cells. It
 * builds the walk as a string of four direction digits: the base stage walks
 * up, up, right, down, down, right, up, through a 3 by 3 block, and every
 * finer stage replaces each of those nine cells by a rotated or reflected
 * copy of the string. Nine checkboxes pick the two possible S-shaped copies
 * in each cell; two more checkboxes show the curve and the "maze" walls.
 *
 * The key idea transcribed below is the applet's own string machinery:
 * ReflectInX swaps 0<->2, ReflectInY swaps 1<->3, rotate(k) adds k mod 4, and
 * combine() glues nine transformed copies together with the fixed connector
 * digits 2,2,1,0,0,1,2,2. Clicking the picture runs Reset(): the order rises
 * by one and the step is divided by three, wrapping when the step is no
 * longer greater than one. There is no win or loss.
 *
 * No document, no window, no storage: one global, PeanoCompleteCore. The
 * position is plain data, so the page and the Node test can share it.
 */
const PeanoCompleteCore = (() => {
  // Java's int division truncates towards zero; all our operands are positive.
  const div = (a, b) => Math.trunc(a / b);

  /* The applet's fields. Dirs is never read by its code: a harmless leftover. */
  const DIRS = [0, 1, 0, 2, 3, 2, 0, 1, 2];
  const CONNECTORS = ["2", "2", "1", "0", "0", "1", "2", "2"];

  /* Strings[initialDirection][variant], verbatim from PeanoCompleteCanvas. */
  const BASE = [
    ["22100122", "11233211"],
    ["22300322", "33211233"],
    ["00122100", "11033011"],
    ["00322300", "33011033"],
  ];

  const DEFAULT_CANVAS = 540; // the applet was embedded at 560 x 630

  function charToInt(c) { return c.charCodeAt(0) - 48; }

  /* IntToChar's tableswitch maps 0..3 to '0'..'3' and everything else to '0'. */
  function intToChar(v) {
    return String.fromCharCode(v >= 0 && v <= 3 ? 48 + v : 48);
  }

  function reflectInX(s) {
    let out = "";
    for (const c of s) {
      const d = charToInt(c);
      out += intToChar(d === 0 ? 2 : d === 2 ? 0 : d);
    }
    return out;
  }

  function reflectInY(s) {
    let out = "";
    for (const c of s) {
      const d = charToInt(c);
      out += intToChar(d === 1 ? 3 : d === 3 ? 1 : d);
    }
    return out;
  }

  function rotate(k, s) {
    let out = "";
    for (const c of s) out += intToChar((charToInt(c) + k + 4) % 4);
    return out;
  }

  /* combine(level): the applet's StringBuffer builder, with an optional log
   * of the nine sub-strings it chose at each level (used by the logic test). */
  function combineAt(level, maxStep, selections, log) {
    if (level === maxStep) {
      const base = BASE[0][selections[0] === 1 ? 1 : 0];
      if (log) log.push([base]);
      return base;
    }
    const sub = combineAt(level + 1, maxStep, selections, log);
    const rx = reflectInX(sub);
    const ry = reflectInY(sub);
    const rxry = reflectInX(ry);
    const rm = rotate(-1, sub);
    const rp = rotate(1, sub);
    const rxrm = reflectInX(rm);
    const rxrp = reflectInX(rp);
    const s = selections;
    const pieces = [
      s[0] ? rxrm : sub,
      s[1] ? rp   : ry,
      s[2] ? rxrm : sub,
      s[3] ? rm   : rx,
      s[4] ? rxrp : rxry,
      s[5] ? rm   : rx,
      s[6] ? rxrm : sub,
      s[7] ? rp   : ry,
      s[8] ? rxrm : sub,
    ];
    if (log) log.push(pieces);
    let out = "";
    for (let i = 0; i < 9; i++) {
      out += pieces[i];
      if (i < 8) out += CONNECTORS[i]; // no connector after the ninth piece
    }
    return out;
  }

  function combine(selections, order) {
    return combineAt(1, order, selections, null);
  }

  /** The nine chosen sub-strings at every level, deepest level last. */
  function levels(selections, order) {
    const log = [];
    combineAt(1, order, selections, log);
    return log.reverse(); // outermost level first, deepest level last
  }

  /** init(): the geometry for a square canvas of `canvas` pixels. */
  function geometry(canvas) {
    const side = Math.trunc(canvas) || 1;
    let step = div(side, 3);
    let absMaxStep = 1;
    while (div(step, 3) >= 6) {
      step = div(step, 3);
      absMaxStep++;
    }
    let power = 1;
    for (let i = 0; i < absMaxStep; i++) power *= 3;
    const span = 6 * power;
    const x0 = div(side - span, 2);
    const y0 = div(side - span, 2);
    return {
      canvas: side,
      absMaxStep: absMaxStep,
      maxOrder: absMaxStep + 1, // Reset wraps when the step reaches 0 or 1
      startStep: div(span, 3),
      span: span,
      x0: x0,
      y0: y0,
    };
  }

  const FIXED = geometry(DEFAULT_CANVAS);

  function normalizeSelections(sel) {
    const out = [];
    for (let i = 0; i < 9; i++) out.push(sel && sel[i] === 1 ? 1 : 0);
    return out;
  }

  /** The starting position: order 1, all nine boxes off, curve on, maze off. */
  function start(options) {
    const o = options || {};
    const canvas = o.canvas || DEFAULT_CANVAS;
    const g = geometry(canvas);
    return {
      canvas: g.canvas,
      order: 1,
      step: g.startStep,
      selections: normalizeSelections(o.selections),
      curve: o.curve === undefined ? true : !!o.curve,
      maze: o.maze === undefined ? false : !!o.maze,
    };
  }

  /** Reset(): one click refines; the last order wraps back to the first. */
  function next(state) {
    const g = geometry(state.canvas);
    let order = state.order + 1;
    let step = div(state.step, 3);
    if (step <= 1) {
      step = g.startStep;
      order = 1;
    }
    return {
      canvas: state.canvas, order: order, step: step,
      selections: state.selections.slice(),
      curve: state.curve, maze: state.maze,
    };
  }

  /** SetSelections(i, boolean) from the panel's nine checkboxes. */
  function setSelection(state, index, on) {
    if (!Number.isInteger(index) || index < 0 || index > 8) return {
      canvas: state.canvas, order: state.order, step: state.step,
      selections: state.selections.slice(), curve: state.curve, maze: state.maze,
    };
    const sel = state.selections.slice();
    sel[index] = on ? 1 : 0;
    return {
      canvas: state.canvas, order: state.order, step: state.step,
      selections: sel, curve: state.curve, maze: state.maze,
    };
  }

  /** The panel's Curve and Maze checkboxes. */
  function setView(state, options) {
    const o = options || {};
    return {
      canvas: state.canvas, order: state.order, step: state.step,
      selections: state.selections.slice(),
      curve: o.curve === undefined ? state.curve : !!o.curve,
      maze: o.maze === undefined ? state.maze : !!o.maze,
    };
  }

  /** Restart(): the applet recomputes the string from the same position. */
  function restart(state) {
    return {
      canvas: state.canvas, order: state.order, step: state.step,
      selections: state.selections.slice(), curve: state.curve, maze: state.maze,
    };
  }

  /** The string DrawCurve walks, plus the origin and size of its square. */
  function drawing(state) {
    const g = geometry(state.canvas);
    const step = state.step;
    const half = div(step, 2);
    return {
      str: combine(state.selections, state.order),
      step: step,
      half: half,
      x0: g.x0,
      y0: g.y0,
      span: g.span,
      start: { x: g.x0 + half, y: g.y0 - half + g.span },
    };
  }

  /**
   * DrawCurve + DrawIt: the polyline of cell centres and the maze walls.
   * 0 down, 1 right, 2 up, 3 left; the wall sits half a step across the link.
   * The applet paints the walls in the background colour to cut the links;
   * the page draws them as guide lines, on the same geometry.
   */
  function trace(state) {
    const d = drawing(state);
    const step = d.step;
    const half = d.half;
    const s = d.str;
    const points = [{ x: d.start.x, y: d.start.y }];
    const walls = [];
    let x = d.start.x;
    let y = d.start.y;
    for (let i = 0; i < s.length; i++) {
      let x1 = x, y1 = y;
      let ax, ay, bx, by;
      switch (s[i]) {
        case "0":
          y1 = y + step;
          ax = x + half - 1; ay = y + half; bx = x - half + 1; by = y + half;
          break;
        case "1":
          x1 = x + step;
          ax = x + half; ay = y + half - 1; bx = x + half; by = y - half + 1;
          break;
        case "2":
          y1 = y - step;
          ax = x + half - 1; ay = y - half; bx = x - half + 1; by = y - half;
          break;
        case "3":
          x1 = x - step;
          ax = x - half; ay = y + half - 1; bx = x - half; by = y - half + 1;
          break;
        default:
          ax = x; ay = y; bx = x; by = y;
          break;
      }
      if (state.maze) {
        walls.push({ x1: ax, y1: ay, x2: bx, y2: by });
        if (i === 0) {
          const dx = x - x1, dy = y - y1;
          walls.push({ x1: ax + dx, y1: ay + dy, x2: bx + dx, y2: by + dy });
        } else if (i === s.length - 1) {
          const dx = x - x1, dy = y - y1;
          walls.push({ x1: ax - dx, y1: ay - dy, x2: bx - dx, y2: by - dy });
        }
      }
      if (state.curve) points.push({ x: x1, y: y1 });
      x = x1;
      y = y1;
    }
    return { points: points, walls: walls };
  }

  /** Plain data for the status line, the player's record and the tutor. */
  function describe(state) {
    const g = geometry(state.canvas);
    const cells = 3 ** state.order;
    return {
      canvas: state.canvas,
      order: state.order,
      maxOrder: g.maxOrder,
      step: state.step,
      cellsPerSide: cells,
      cells: cells * cells,
      segments: cells * cells - 1,
      selections: state.selections.slice(),
      variant: state.selections[0],
      curve: state.curve,
      maze: state.maze,
    };
  }

  return {
    start: start, next: next, setSelection: setSelection, setView: setView,
    restart: restart, geometry: geometry, combine: combine, levels: levels,
    drawing: drawing, trace: trace, describe: describe,
    reflectInX: reflectInX, reflectInY: reflectInY, rotate: rotate,
    charToInt: charToInt, intToChar: intToChar,
    BASE: BASE, DIRS: DIRS, CONNECTORS: CONNECTORS,
    DEFAULT_CANVAS: DEFAULT_CANVAS, MAX_ORDER: FIXED.maxOrder,
  };
})();
