"use strict";

/*
 * The page for Gray Codes: drawing and input only. The table and the codes
 * are in gray-core.js.
 *
 * One SVG board holds a table of fourteen rows. Each row shows a number in
 * decimal, the same number in binary, and its Gray code; the digit that
 * changes from the row above is coloured when the highlight is on. The
 * controls set the number of digits (2 to 15, as in the applet's spinner)
 * and toggle the highlight.
 */

(() => {
  const Core = GrayCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const digitsOut = document.getElementById("digitsOut");
  const minusBtn = document.getElementById("minus");
  const plusBtn = document.getElementById("plus");
  const markBtn = document.getElementById("markBtn");
  const resetBtn = document.getElementById("resetBtn");

  const headerLayer = board.layer("header");
  const rowsLayer = board.layer("rows");
  const marksLayer = board.layer("marks");

  /* Layout, in viewBox units. The codes are monospaced, so one column of
     digits has a fixed width and the changed digit's box can be placed. */
  const HEAD_Y = 24;
  const FIRST_Y = 50;
  const STEP = 21;
  const NUM_X = 52;
  const BIN_X = 100;
  const GRAY_X = 236;
  const CHAR_W = 7.8;

  let state = Core.start({ highlight: true });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* One code string, with the changing digit in its own tspan. */
  function codeText(x, y, code, changed) {
    const t = board.el("text", { x, y }, "code", rowsLayer);
    if (changed < 0 || !state.highlight) {
      t.textContent = code;
      return t;
    }
    const before = document.createElementNS(Geom.NS, "tspan");
    before.textContent = code.slice(0, changed);
    const hit = document.createElementNS(Geom.NS, "tspan");
    hit.setAttribute("class", "changed");
    hit.textContent = code[changed];
    const after = document.createElementNS(Geom.NS, "tspan");
    after.textContent = code.slice(changed + 1);
    t.append(before, hit, after);
    return t;
  }

  function drawTable() {
    board.clear(headerLayer);
    board.clear(rowsLayer);
    board.clear(marksLayer);
    board.el("text", { x: NUM_X, y: HEAD_Y }, "head num", headerLayer, "number");
    board.el("text", { x: BIN_X, y: HEAD_Y }, "head", headerLayer, "binary");
    board.el("text", { x: GRAY_X, y: HEAD_Y }, "head", headerLayer, "Gray code");

    const rows = Core.rows(state);
    rows.forEach((row, r) => {
      const y = FIRST_Y + r * STEP;
      if (r % 2 === 1) {
        board.el("rect", { x: 8, y: y - 13, width: 364, height: STEP, rx: 4 }, "row-band", marksLayer);
      }
      board.el("text", { x: NUM_X, y }, "num", rowsLayer, String(row.index));
      if (row.binary) board.el("text", { x: BIN_X, y }, "code", rowsLayer, row.binary);
      if (row.gray === "etc.") {
        board.el("text", { x: GRAY_X, y }, "code etc", rowsLayer, "etc.");
      } else if (row.gray) {
        codeText(GRAY_X, y, row.gray, row.change);
      }
    });
  }

  function describe() {
    const n = state.digits;
    const size = Core.total(n);
    const shown = Math.min(size, state.rows);
    const count = shown === 1 ? "1 code" : shown + " codes";
    const head = Core.more(state)
      ? `${count} of ${n} digits shown; there are ${size} codes in all.`
      : `All ${size} codes of ${n} digits fit in the table.`;
    if (!state.explored) {
      return `${head} Each Gray code differs from the one above it in a single digit.`;
    }
    return `${head} Neighbouring codes always differ in exactly one digit.`;
  }

  function render() {
    drawTable();
    digitsOut.textContent = String(state.digits);
    minusBtn.disabled = state.digits <= Core.MIN_DIGITS;
    plusBtn.disabled = state.digits >= Core.MAX_DIGITS;
    markBtn.setAttribute("aria-pressed", String(state.highlight));
    const result = Core.result(state);
    say(describe(), result);
    if (window.Track) window.Track.state(state);
  }

  function setDigits(n) {
    state = Core.setDigits(state, n);
    render();
  }

  minusBtn.addEventListener("click", () => setDigits(state.digits - 1));
  plusBtn.addEventListener("click", () => setDigits(state.digits + 1));
  markBtn.addEventListener("click", () => {
    state = Core.toggleHighlight(state);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({ highlight: true });
    render();
  });

  render();
})();
