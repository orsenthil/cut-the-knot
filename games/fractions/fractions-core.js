"use strict";

/*
 * Fractions — Alexander Bogomolny's applet Fractions, the picture on the
 * "Equivalent Fractions" page (he calls the series "Fractions Series" in
 * getAppletInfo()).
 *
 * The picture is a series of 16 rows. Row d holds the fractions 0/d, 1/d,
 * ..., d/d, spread evenly across one fixed strip. Putting p/q at position p/q
 * along that strip makes every way of writing the same number land in the
 * same column, so moving a narrow window across the picture lights up
 * several equal fractions at once. There is no win, no loss and no buttons:
 * the applet has only a mouse position, two guide lines and a highlight.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, FractionsCore, so the page loads it with a
 * plain script and porting/check-fractions.mjs loads it in Node. The position
 * is plain data; functions take a position and return a new one.
 */
const FractionsCore = (() => {
  // The applet's own numbers: m_N = 16, m_Rect.width = 35 * m_N, m_WW = 8,
  // and the two-pixel inset of its highlight test.
  const N = 16;
  const CELL = 35;          // pixels per denominator unit in the applet
  const WIDTH = 640;        // the applet's size on its page
  const HEIGHT = 450;
  const WW = 8;
  const INSET = 2;

  /** java's int division: truncation towards zero, not a floor. */
  const idiv = (a, b) => Math.trunc(a / b);

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  function reduce(p, q) {
    if (!Number.isFinite(p) || !Number.isFinite(q) || q === 0) return null;
    const g = gcd(p, q);
    return { num: p / g, den: q / g };
  }

  const key = (p, q) => {
    const r = reduce(p, q);
    return r ? `${r.num}/${r.den}` : "undefined";
  };

  /** The four operations the Explanation page writes out. */
  const add = (a, b) => reduce(a.num * b.den + b.num * a.den, a.den * b.den);
  const mul = (a, b) => reduce(a.num * b.num, a.den * b.den);
  const div = (a, b) => reduce(a.num * b.den, a.den * b.num);
  const same = (a, b) => key(a.num, a.den) === key(b.num, b.den);

  /**
   * The applet's Reset geometry. x is the centre of a fraction's text box:
   * the applet sets the box's left edge to
   * m_Rect.x + 35*N*j/d - boxWidth/2 and draws the text at box.x + boxWidth/2,
   * so the two halves cancel exactly and no font metric can move the centre.
   * cell is 35 in the applet; the page passes a smaller one to fit a phone.
   */
  function layout(state) {
    const n = state.n;
    const track = state.cell * n;
    const origin = idiv(state.width - track, 2);
    const rowH = idiv(state.height, n);
    const rows = [];
    for (let d = 1; d <= n; d++) {
      const cells = [];
      for (let num = 0; num <= d; num++) {
        cells.push({
          row: d - 1,
          num,
          den: d,
          key: key(num, d),
          x: origin + idiv(track * num, d),
          barY: rowH * (d - 1) + idiv(rowH, 2),
        });
      }
      rows.push(cells);
    }
    return { n, width: state.width, height: state.height, cell: state.cell, track, origin, rowH, rows };
  }

  /**
   * The applet's DrawFractions test, literally: a fraction is lit only when
   * m_DragOn and x - m_WW/2 + 2 < mouseX < x + m_WW/2 - 2, both strict.
   */
  function selectedCells(state) {
    const lit = [];
    if (!state.active) return lit;
    const halfWW = idiv(WW, 2);
    for (const row of layout(state).rows) {
      for (const c of row) {
        if (c.x - halfWW + INSET >= state.cursor) continue;
        if (c.x + halfWW - INSET <= state.cursor) continue;
        lit.push({ row: c.row, num: c.num, den: c.den, key: c.key, x: c.x, barY: c.barY });
      }
    }
    return lit;
  }

  /** DrawMovingLines: two lines m_WW either side of the mouse, full height. */
  function guides(state) {
    if (!state.active) return [];
    const y1 = 0, y2 = state.height;
    return [
      { x: state.cursor - WW, y1, y2 },
      { x: state.cursor + WW, y1, y2 },
    ];
  }

  /**
   * The position the applet opens with, before any mouse event. The applet's
   * m_MouseX starts at 0; the port starts the cursor at the middle of the
   * board so that a keyboard player begins at the centre of the picture.
   * Nothing is lit either way until the cursor moves.
   */
  function start(options) {
    const o = options || {};
    const n = Number.isInteger(o.n) && o.n >= 2 && o.n <= 24 ? o.n : N;
    const width = Number.isFinite(o.width) && o.width > 0 ? Math.trunc(o.width) : WIDTH;
    const height = Number.isFinite(o.height) && o.height > 0 ? Math.trunc(o.height) : HEIGHT;
    const cell = Number.isFinite(o.cell) && o.cell > 0 ? o.cell : CELL;
    return {
      n, width, height, cell,
      cursor: idiv(width, 2),
      active: false,
      seen: [],
      matched: false,
      moves: 0,
    };
  }

  /**
   * mousePressed / mouseMoved: store the mouse x exactly as the applet does
   * (no clamping: the applet keeps whatever getX() returns) and turn the
   * guide lines on.
   */
  function moveTo(state, x) {
    if (!Number.isFinite(x)) return state;
    const cursor = Math.trunc(x);
    const next = { ...state, cursor, active: true, moves: state.moves + 1 };
    const counts = new Map();
    const seen = next.seen.slice();
    for (const c of selectedCells(next)) {
      counts.set(c.key, (counts.get(c.key) || 0) + 1);
      if (!seen.includes(c.key)) seen.push(c.key);
    }
    const matched = next.matched || [...counts.values()].some((k) => k > 1);
    return { ...next, seen, matched };
  }

  /** mouseReleased: hide the guide lines and the highlight. */
  function setActive(state, on) {
    return state.active === Boolean(on) ? state : { ...state, active: Boolean(on) };
  }

  /** What is lit, grouped by the value written on the board. */
  function summary(state) {
    const lit = selectedCells(state);
    const groups = [];
    for (const c of lit) {
      let g = groups.find((x) => x.key === c.key);
      if (!g) { g = { key: c.key, cells: [] }; groups.push(g); }
      g.cells.push(c);
    }
    return {
      cursor: state.cursor,
      active: state.active,
      lit,
      groups,
      mixed: groups.length > 1,
      equalGroup: groups.find((g) => g.cells.length > 1) || null,
    };
  }

  /** The line under the board; it says exactly which fractions are lit. */
  function describe(state) {
    if (!state.active) {
      return "Move the pointer over the picture, or focus the cursor and use the arrow keys, to light up fractions.";
    }
    const s = summary(state);
    const text = (cells) => cells.map((c) => `${c.num}/${c.den}`).join(" = ");
    if (!s.lit.length) {
      return "No fraction under the guide lines: move a little to the left or right.";
    }
    if (s.groups.length === 1) {
      const g = s.groups[0];
      return g.cells.length === 1
        ? `One fraction lit: ${text(g.cells)}.`
        : `${g.cells.length} fractions lit, all the same size: ${text(g.cells)}.`;
    }
    const parts = s.groups.map((g) => text(g.cells)).join(", ");
    const equal = s.equalGroup
      ? ` ${text(s.equalGroup.cells)} are equal, but the window can catch a neighbour too.`
      : " They are close together in the picture, not equal.";
    return `${s.lit.length} fractions lit at once: ${parts}.${equal}`;
  }

  /** Nothing is won or lost; the picture is done once equality has been seen. */
  function result(state) {
    return state && state.matched ? "done" : null;
  }

  return {
    N, CELL, WIDTH, HEIGHT, WW, INSET,
    gcd, reduce, key, add, mul, div, same, idiv,
    layout, selectedCells, guides, start, moveTo, setActive,
    summary, describe, result,
  };
})();
