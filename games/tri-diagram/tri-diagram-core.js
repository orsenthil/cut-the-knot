"use strict";

/*
 * Tri Diagram: Lewis Carroll's trilateral diagrams from Bogomolny's applet
 * TriDiagram.  A trilateral diagram is a large bilateral diagram (the four
 * regions outside the middle square, m') superimposed on a smaller one (the
 * four regions inside it, m).  A red counter on one of the eight "fence" cells
 * says "some ... exist"; a pair of gray counters in the region cells says
 * "no ... exist".  The middle letter m is eliminated by reading four corner
 * squares and transferring a counter to a plain, bilateral diagram.
 *
 * This file is the whole logic: no document, no window, no storage.  It
 * defines one global, TriDiagramCore.  Positions are plain data and every
 * function returns a new position; the applet's own fix-up rules (a red
 * counter sliding from the fence, a superfluous red counter being removed)
 * are transcribed from TDiagram.MakesSense and its helpers.
 */
const TriDiagramCore = (() => {
  const EMPTY = 0;
  const RED = 1;
  const GRAY = 2;

  // The partners used by TDiagram.TestAllExist and by the counter fix-ups.
  // Adjunct[i][0], Adjunct[i][1] are the two region cells that share the
  // attribute named by fence cell i.
  const ADJUNCT = [
    [1, 7], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 0],
    [9, 15], [8, 10], [9, 11], [10, 12], [11, 13], [12, 14], [13, 15], [14, 8],
  ];

  // Which two trilateral cells make each corner square of the bilateral
  // diagram: NW, NE, SE, SW (TDiagram.GetNW/GetNE/GetSE/GetSW).
  const CORNERS = [[8, 0], [2, 10], [4, 12], [14, 6]];

  // Plain-English names of the sixteen cells, used by the page for aria labels.
  const CELL_NAMES = [
    "x y outside the middle square", "x outside the middle square",
    "x y-prime outside the middle square", "y-prime outside the middle square",
    "x-prime y-prime outside the middle square", "x-prime outside the middle square",
    "x-prime y outside the middle square", "y outside the middle square",
    "x y inside the middle square", "x inside the middle square",
    "x y-prime inside the middle square", "y-prime inside the middle square",
    "x-prime y-prime inside the middle square", "x-prime inside the middle square",
    "x-prime y inside the middle square", "y inside the middle square",
  ];

  function copy(p) {
    return p.slice();
  }

  /** A new diagram: sixteen empty cells, no announcements, nothing read yet. */
  function start(options) {
    const tri = new Array(16).fill(EMPTY);
    if (options && Array.isArray(options.tri)) {
      for (let i = 0; i < 16; i++) {
        const v = options.tri[i];
        if (v === RED || v === GRAY) tri[i] = v;
      }
    }
    return { tri, messages: [], ok: true, changed: false, last: null };
  }

  function announce(messages, text) {
    messages.push(text);
  }

  // TDiagram.CheckConflict: a red counter in `a` slides to `b`, or both reds
  // cancel.  TDiagram.PerhapsMoveRed calls this in pairs when a gray counter
  // is put into a region of the large or the small diagram.
  function checkConflict(pos, a, b, messages) {
    if (pos[a] !== RED) return false;
    if (pos[b] === RED) announce(messages, "Removed red chip");
    else {
      pos[b] = RED;
      announce(messages, "Moved red chip");
    }
    pos[a] = EMPTY;
    return true;
  }

  // TDiagram.CheckConsistency: a red cannot share a region with a counter,
  // and two grays conflict.  One gray alone pushes a red into its partner.
  function checkConsistency(pos, a, b, messages) {
    if (pos[a] === GRAY && pos[b] === GRAY) {
      announce(messages, "Causes conflict");
      return false;
    }
    if (pos[a] > EMPTY && pos[b] > EMPTY) {
      announce(messages, "Does not make sense");
      return false;
    }
    if (pos[a] === GRAY) {
      pos[b] = RED;
      announce(messages, "Moved red chip");
      return false;
    }
    if (pos[b] === GRAY) {
      pos[a] = RED;
      announce(messages, "Moved red chip");
      return false;
    }
    return true;
  }

  // TDiagram.CheckSuperfluous: when two neighbouring squares are both
  // occupied, the first counter is redundant and is removed.
  function checkSuperfluous(pos, a, b, c, d, messages) {
    if (pos[a] !== EMPTY && pos[b] !== EMPTY) {
      pos[a] = EMPTY;
      announce(messages, "Removed red chip");
    }
    if (pos[c] !== EMPTY && pos[d] !== EMPTY) {
      pos[c] = EMPTY;
      announce(messages, "Removed red chip");
    }
  }

  // TDiagram.PerhapsMoveRed, transcribed from its tableswitch.
  const SLIDES = [
    [[1, 2], [7, 6]], [[], []], [[1, 0], [3, 4]], [[], []],
    [[3, 2], [5, 6]], [[], []], [[5, 4], [7, 0]], [[], []],
    [[9, 10], [15, 14]], [[], []], [[9, 8], [11, 12]], [[], []],
    [[11, 10], [13, 14]], [[], []], [[13, 12], [15, 8]], [[], []],
  ];

  // TDiagram.MakesSense's gray-chip consistency pairs and red-chip
  // superfluous pairs, indexed by the cell being changed.
  const CONSISTENCY = [[0, 2], null, [2, 4], null, [4, 6], null, [6, 0], null,
    [8, 10], null, [10, 12], null, [12, 14], null, [14, 8], null];
  const SUPERFLUOUS = [
    null, [1, 2, 7, 6], null, [1, 0, 3, 4], null, [3, 2, 5, 6], null,
    [7, 0, 5, 4], null, [9, 10, 15, 14], null, [9, 8, 11, 12], null,
    [11, 10, 13, 14], null, [13, 12, 15, 8], null,
  ];

  /** Try to add a counter: the new position always comes back, with messages. */
  function addChip(state, cell, color) {
    if (!state || !Number.isInteger(cell) || cell < 0 || cell > 15 ||
        (color !== RED && color !== GRAY)) return null;
    const pos = copy(state.tri);
    const messages = [];
    let accepted = false;

    if (color === GRAY) {
      if (cell % 2 === 1) {
        announce(messages, "Does not make sense");
      } else {
        for (const pair of SLIDES[cell]) checkConflict(pos, pair[0], pair[1], messages);
        accepted = true;
      }
    } else if (cell % 2 === 1) {
      checkSuperfluous(pos, ...SUPERFLUOUS[cell], messages);
      accepted = true;
    } else {
      accepted = checkConsistency(pos, ...CONSISTENCY[cell], messages);
    }
    if (accepted) pos[cell] = color;

    const next = {
      tri: pos,
      messages,
      ok: accepted,
      changed: accepted || messages.length > 0,
      last: { cell, color, accepted },
    };
    return next;
  }

  /** The template's move shape: a move is {cell, color}. */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    return addChip(state, m.cell, m.color);
  }

  // TDiagram.CheckReturn: two grays pass one gray on; a red wins over a gray.
  function checkReturn(pos, a, b) {
    if (pos[a] === GRAY && pos[b] === GRAY) return GRAY;
    if (pos[a] === RED || pos[b] === RED) return RED;
    return EMPTY;
  }

  /** Collapse the trilateral diagram to a 4-cell bilateral diagram. */
  function collapse(pos) {
    return CORNERS.map(([a, b]) => checkReturn(pos, a, b));
  }

  function pushExist(list, a, b, cell, pos) {
    if (pos[cell] !== RED) return;
    list.push(`Some ${a} ${b} exist`);
    list.push(`    = Some ${a} are ${b}`);
    list.push(`    = Some ${b} are ${a}`);
  }

  function pushNoExist(list, a, b, i, j, pos) {
    if (pos[i] !== GRAY || pos[j] !== GRAY) return;
    list.push(`No ${a} ${b} exist`);
    list.push(`    = No ${a} are ${b}`);
    list.push(`    = No ${b} are ${a}`);
  }

  function pushAll(list, a, b, cell, i, j, pos) {
    const fence = pos[cell] === RED ||
      (pos[ADJUNCT[cell][0]] === RED && pos[ADJUNCT[cell][1]] === RED);
    if (fence && pos[i] === GRAY && pos[j] === GRAY) list.push(`All ${a} are ${b}`);
  }

  /** TDiagram.Interpret, in the applet's own order. */
  function interpretTri(raw) {
    const pos = Array.isArray(raw) ? raw : raw.tri;
    const list = [];
    pushExist(list, "x", "m'", 1, pos);
    pushExist(list, "x", "m", 9, pos);
    pushExist(list, "x'", "m", 13, pos);
    pushExist(list, "x'", "m'", 5, pos);
    pushExist(list, "y", "m'", 7, pos);
    pushExist(list, "y", "m", 15, pos);
    pushExist(list, "y'", "m", 11, pos);
    pushExist(list, "y'", "m'", 3, pos);
    pushNoExist(list, "x", "m", 8, 10, pos);
    pushNoExist(list, "x", "m'", 0, 2, pos);
    pushNoExist(list, "x'", "m", 14, 12, pos);
    pushNoExist(list, "x'", "m'", 6, 4, pos);
    pushNoExist(list, "y", "m", 8, 14, pos);
    pushNoExist(list, "y", "m'", 0, 6, pos);
    pushNoExist(list, "y'", "m", 10, 12, pos);
    pushNoExist(list, "y'", "m'", 2, 4, pos);
    pushAll(list, "x", "m", 9, 0, 2, pos);
    pushAll(list, "x", "m'", 1, 8, 10, pos);
    pushAll(list, "x'", "m", 13, 4, 6, pos);
    pushAll(list, "x'", "m'", 5, 12, 14, pos);
    pushAll(list, "m", "x", 9, 12, 14, pos);
    pushAll(list, "m", "x'", 13, 8, 10, pos);
    pushAll(list, "m'", "x", 1, 4, 6, pos);
    pushAll(list, "m'", "x'", 5, 0, 2, pos);
    pushAll(list, "y", "m", 15, 0, 6, pos);
    pushAll(list, "y", "m'", 7, 8, 14, pos);
    pushAll(list, "y'", "m", 11, 2, 4, pos);
    pushAll(list, "y'", "m'", 3, 10, 12, pos);
    pushAll(list, "m", "y", 15, 10, 12, pos);
    pushAll(list, "m", "y'", 11, 8, 14, pos);
    pushAll(list, "m'", "y", 7, 2, 4, pos);
    pushAll(list, "m'", "y'", 3, 0, 6, pos);
    return list;
  }

  function pushSomeTwo(list, a, b, cell, pos) {
    if (pos[cell] !== RED) return;
    list.push(`Some ${a} ${b} exist`);
    list.push(` = Some ${a} are ${b}`);
    list.push(` = Some ${b} are ${a}`);
  }

  function pushNoOne(list, a, i, j, pos) {
    if (pos[i] === GRAY && pos[j] === GRAY) list.push(`No ${a} exist`);
  }

  function pushNoTwo(list, a, b, i, j, k, pos) {
    if (pos[i] !== GRAY || pos[j] !== EMPTY || pos[k] !== EMPTY) return;
    list.push(`No ${a} ${b} exist`);
    list.push(` = No ${a} are ${b}`);
    list.push(` = No ${b} are ${a}`);
  }

  function pushAllAre(list, a, b, i, j, pos) {
    if (pos[i] === RED && pos[j] === GRAY) list.push(`All ${a} are ${b}`);
  }

  /** BDiagram.Interpret, in the applet's own order. */
  function interpretB(raw) {
    const pos = Array.isArray(raw) ? raw : raw.b;
    const list = [];
    pushNoOne(list, "x", 0, 1, pos);
    pushNoOne(list, "y'", 1, 2, pos);
    pushNoOne(list, "x'", 2, 3, pos);
    pushNoOne(list, "y", 3, 0, pos);
    pushSomeTwo(list, "x", "y", 0, pos);
    pushSomeTwo(list, "x", "y'", 1, pos);
    pushSomeTwo(list, "x'", "y'", 2, pos);
    pushSomeTwo(list, "x'", "y", 3, pos);
    pushNoTwo(list, "x", "y", 0, 1, 3, pos);
    pushNoTwo(list, "x", "y'", 1, 0, 2, pos);
    pushNoTwo(list, "x'", "y'", 2, 1, 3, pos);
    pushNoTwo(list, "x'", "y", 3, 0, 2, pos);
    pushAllAre(list, "x", "y", 0, 1, pos);
    pushAllAre(list, "x", "y'", 1, 0, pos);
    pushAllAre(list, "x'", "y", 3, 2, pos);
    pushAllAre(list, "x'", "y'", 2, 3, pos);
    pushAllAre(list, "y", "x", 0, 3, pos);
    pushAllAre(list, "y", "x'", 3, 0, pos);
    pushAllAre(list, "y'", "x", 1, 2, pos);
    pushAllAre(list, "x'", "y'", 2, 1, pos);
    return list;
  }

  /** Read both diagrams; the conclusion is the first plain B statement. */
  function read(state) {
    const tri = interpretTri(state.tri);
    const b = collapse(state.tri);
    const conclusions = interpretB(b);
    const headline = conclusions.find((s) => s[0] !== " ") || "";
    return { b, tri, conclusions, headline };
  }

  /* An illustration has no win or loss: it is done once the collapsed
     diagram says something.  The shared #status then gets .done. */
  function result(state) {
    return read(state).conclusions.length > 0 ? "done" : null;
  }

  /* Board geometry (plain data, shared by the page).  The trilateral board
     is an outer 3x3 ring of cells around a middle square; the middle square
     is itself a 3x3 ring (its centre is the crossing of the fences).  Even
     cells are the corner "region" cells, odd cells are the fence cells. */
  const TRI_ORIGIN = { x: 24, y: 24 };
  const TRI_OUTER = 288; // the outer ring spans three slots of 96
  const CELL_SLOTS = [
    [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1],
  ];
  const CELL_RECTS = CELL_SLOTS.map(([c, r]) => ({
    x: TRI_ORIGIN.x + c * 96, y: TRI_ORIGIN.y + r * 96, w: 96, h: 96,
  })).concat(CELL_SLOTS.map(([c, r]) => ({
    x: TRI_ORIGIN.x + 96 + c * 32, y: TRI_ORIGIN.y + 96 + r * 32, w: 32, h: 32,
  })));

  /** The collapsed bilateral diagram: a 2x2 square to the right. */
  const B_ORIGIN = { x: 396, y: 80 };
  const B_CELL = 88;
  const B_RECTS = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([c, r]) => ({
    x: B_ORIGIN.x + c * B_CELL,
    y: B_ORIGIN.y + r * B_CELL,
    w: B_CELL, h: B_CELL,
  }));

  /** Which trilateral cell (if any) contains a board point. */
  function cellAt(p) {
    for (let i = 0; i < 16; i++) {
      const r = CELL_RECTS[i];
      if (p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h) return i;
    }
    return -1;
  }

  return {
    EMPTY, RED, GRAY, ADJUNCT, CORNERS, CELL_NAMES,
    TRI_ORIGIN, TRI_OUTER, CELL_RECTS, B_ORIGIN, B_CELL, B_RECTS, cellAt,
    start, move, addChip, checkReturn, collapse,
    interpretTri, interpretB, read, result,
  };
})();
