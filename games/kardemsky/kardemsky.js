"use strict";

/*
 * The page for Subtraction in a Rectangular Array: drawing and input only.
 * The rules live in kardemsky-core.js.
 *
 * The board is one <svg> drawn with the shared Geom helpers. Every cell is a
 * focusable group with role="button", so Tab or the arrow keys reach it and
 * Enter or Space presses it: a press picks a square, and a second press on a
 * neighbour takes the same amount from both. The controls are the applet's:
 * N and M (2..10), D (1..20), the "Speed subtraction" box, "Put back" and
 * "Reset".
 */

(function () {
  const Core = KardemskyCore;
  const SIZE = 100; // user units per cell
  const PAD = 8;

  const boardEl = document.getElementById("board");
  const tallyEl = document.getElementById("tally");
  const statusEl = document.getElementById("status");
  const nSel = document.getElementById("nSel");
  const mSel = document.getElementById("mSel");
  const dSel = document.getElementById("dSel");
  const fastChk = document.getElementById("fastChk");
  const undoBtn = document.getElementById("undoBtn");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(boardEl);
  const cellsLayer = board.layer("cells");

  let state = null;
  let cells = [];   // { group, rect, text } in row-major order
  let focusAt = 0;

  /**
   * Shows a line under the board. `kind` is "win", "lose" or "done"; those
   * classes are how the player's record learns that a play has ended
   * (assets/progress.js), so they are used for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function fillSelect(select, low, high) {
    for (let k = low; k <= high; k++) {
      const option = document.createElement("option");
      option.value = String(k);
      option.textContent = String(k);
      select.appendChild(option);
    }
  }

  function newBoard() {
    state = Core.start(
      { n: Number(nSel.value), m: Number(mSel.value), d: Number(dSel.value), fast: fastChk.checked },
      Math.random,
    );
    buildBoard();
    say("");
    render();
  }

  function buildBoard() {
    board.clear(cellsLayer);
    boardEl.setAttribute("viewBox", `0 0 ${state.m * SIZE + 2 * PAD} ${state.n * SIZE + 2 * PAD}`);
    boardEl.style.setProperty("--m", String(state.m));
    cells = [];
    for (let i = 0; i < state.n; i++) {
      for (let j = 0; j < state.m; j++) {
        const x = PAD + j * SIZE;
        const y = PAD + i * SIZE;
        const group = board.el("g", { role: "button", "aria-pressed": "false", "data-i": i, "data-j": j }, "cell", cellsLayer);
        const rect = board.el("rect", { x, y, width: SIZE, height: SIZE, rx: 16 }, "cell-bg", group);
        const text = board.el(
          "text", { x: x + SIZE / 2, y: y + SIZE / 2, "text-anchor": "middle", "dominant-baseline": "central" },
          "cell-num", group,
        );
        group.addEventListener("click", () => press(i, j));
        group.addEventListener("keydown", onKey);
        group.addEventListener("focus", () => setTabStop(cells.findIndex((c) => c.group === group), false));
        cells.push({ group, rect, text });
      }
    }
    focusAt = Math.min(focusAt, cells.length - 1);
    setTabStop(focusAt, false);
  }

  function setTabStop(index, moveFocus) {
    focusAt = index;
    cells.forEach((cell, k) => { cell.group.setAttribute("tabindex", k === index ? "0" : "-1"); });
    if (moveFocus) cells[index].group.focus();
  }

  // Arrow keys walk the grid; Enter and Space press the focused cell.
  function onKey(event) {
    const i = Number(event.currentTarget.dataset.i);
    const j = Number(event.currentTarget.dataset.j);
    let ni = i, nj = j;
    switch (event.key) {
      case "ArrowUp": ni = Math.max(0, i - 1); break;
      case "ArrowDown": ni = Math.min(state.n - 1, i + 1); break;
      case "ArrowLeft": nj = Math.max(0, j - 1); break;
      case "ArrowRight": nj = Math.min(state.m - 1, j + 1); break;
      case "Home": nj = 0; break;
      case "End": nj = state.m - 1; break;
      case "Enter":
      case " ":
        event.preventDefault();
        press(i, j);
        return;
      default:
        return;
    }
    event.preventDefault();
    setTabStop(ni * state.m + nj, true);
  }

  function press(i, j) {
    const before = state;
    state = Core.click(state, i, j);
    render();
    announce(before);
  }

  function announce(before) {
    const result = Core.finished(state);
    if (result === "zero") {
      say("Every square is zero. The board is cleared!", "done");
      return;
    }
    if (result === "stuck") {
      say("No two neighbours are both positive, but some squares are not zero. Put back a move or start a new board.", "done");
      return;
    }
    if (state.pairs.length > before.pairs.length) {
      const pair = state.pairs[state.pairs.length - 1];
      const took = pair.va - state.values[pair.a[0]][pair.a[1]];
      const place = (p) => `row ${p[0] + 1}, column ${p[1] + 1}`;
      say(`Took ${took} from ${place(pair.a)} and ${place(pair.b)}.`);
      return;
    }
    if (state.selected && !before.selected) {
      const [i, j] = state.selected;
      say(`Picked row ${i + 1}, column ${j + 1} (${state.values[i][j]}). Click a neighbour.`);
      return;
    }
    if (before.selected && !state.selected) say("Nothing picked.");
  }

  function render() {
    const { n, m, values, selected } = state;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        const cell = cells[i * m + j];
        const value = values[i][j];
        const picked = selected !== null && selected[0] === i && selected[1] === j;
        cell.text.textContent = String(value);
        cell.rect.setAttribute("class", `cell-bg ${(i + j) % 2 === 0 ? "dark" : "light"}${value === 0 ? " zero" : ""}${picked ? " picked" : ""}`);
        cell.group.setAttribute("aria-pressed", picked ? "true" : "false");
        cell.group.setAttribute(
          "aria-label",
          `Row ${i + 1}, column ${j + 1}: ${value}${picked ? ", picked" : ""}`,
        );
      }
    }
    let dark = 0, light = 0;
    values.forEach((row, i) => row.forEach((v, j) => { if ((i + j) % 2 === 0) dark += v; else light += v; }));
    tallyEl.textContent = `Dark squares ${dark} · light squares ${light}${dark === light ? " (equal)" : ""}`;
    undoBtn.disabled = state.pairs.length === 0;

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        n, m, d: state.d, fast: state.fast, values, selected,
        taken: state.pairs.length,
      });
    }
  }

  /* ------------------------------------------------------------- the controls */

  fillSelect(nSel, Core.MIN_SIZE, Core.MAX_SIZE);
  fillSelect(mSel, Core.MIN_SIZE, Core.MAX_SIZE);
  fillSelect(dSel, Core.MIN_D, Core.MAX_D);
  nSel.value = "3";
  mSel.value = "3";
  dSel.value = "1";

  const sizeChanged = () => {
    state = Core.resize(state, Number(nSel.value), Number(mSel.value), Math.random);
    buildBoard();
    say("A new board.");
    render();
  };
  nSel.addEventListener("change", sizeChanged);
  mSel.addEventListener("change", sizeChanged);

  dSel.addEventListener("change", () => {
    state = Core.setTake(state, Number(dSel.value));
    say(`Take is now ${state.d}.`);
    render();
  });

  fastChk.addEventListener("change", () => {
    state = Core.setFast(state, fastChk.checked);
    say(fastChk.checked ? "Speed subtraction on." : "Speed subtraction off.");
    render();
  });

  undoBtn.addEventListener("click", () => {
    const before = state;
    state = Core.undo(state);
    render();
    if (state !== before) say("Put back the last pair.");
  });

  resetBtn.addEventListener("click", newBoard);

  newBoard();
})();
