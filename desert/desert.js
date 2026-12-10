"use strict";

/*
 * UI for Desert. The board is an SVG drawn with Geom: each cell is a
 * focusable rectangle (the desert rows sandy, the army rows green), and each
 * scout is a circle on top that lets clicks pass through to its cell. Press
 * a scout, then an empty cell two steps away over another scout.
 *
 * A keyboard player tabs to the board, moves cell to cell with the arrow
 * keys (focus stays on the board after every press), and presses Enter or
 * Space to press the focused cell.
 */

(function () {
  const Core = DesertCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const cellsLayer = board.layer("cells");
  const pegsLayer = board.layer("pegs");
  const statusEl = document.getElementById("status");
  const colsInput = document.getElementById("colsInput");
  const armyInput = document.getElementById("armyInput");
  const levelInput = document.getElementById("levelInput");
  const setPosInput = document.getElementById("setPosInput");
  const backBtn = document.getElementById("backBtn");
  const newBtn = document.getElementById("newBtn");

  const CELL = 48;

  let state = null;
  let focus = { x: 0, y: 2 };
  let cellNodes = [];
  let restoreFocus = false;

  function fillSelect(sel, lo, hi, val) {
    sel.innerHTML = "";
    for (let n = lo; n <= hi; n++) {
      const o = document.createElement("option");
      o.value = String(n);
      o.textContent = String(n);
      sel.appendChild(o);
    }
    sel.value = String(val);
  }

  fillSelect(colsInput, Core.MIN_X, Core.MAX_X, Core.DEFAULT_X);
  fillSelect(armyInput, Core.MIN_Y, Core.MAX_Y, Core.DEFAULT_Y);
  fillSelect(levelInput, Core.MIN_LEVEL, Core.MAX_LEVEL, Core.DEFAULT_LEVEL);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function targets() {
    const set = new Set();
    if (!state.selected) return set;
    for (const m of Core.legalMoves(state)) {
      if (m.from.x === state.selected.x && m.from.y === state.selected.y) {
        set.add(m.to.x + "," + m.to.y);
      }
    }
    return set;
  }

  function render() {
    const tset = targets();
    svg.setAttribute("viewBox", "0 0 " + state.cols * CELL + " " + state.rows * CELL);
    board.clear(cellsLayer);
    board.clear(pegsLayer);
    cellNodes = [];

    for (let y = 0; y < state.rows; y++) {
      cellNodes[y] = [];
      for (let x = 0; x < state.cols; x++) {
        const v = state.board[x][y];
        const zone = y < state.level ? "desert" : "army";
        let cls = "cell " + zone;
        if (v === Core.SELECTED) cls += " selected";
        if (tset.has(x + "," + y)) cls += " target";
        const node = board.el(
          "rect",
          { x: x * CELL + 1.5, y: y * CELL + 1.5, width: CELL - 3, height: CELL - 3, rx: 8 },
          cls,
          cellsLayer
        );
        node.setAttribute("tabindex", focus.x === x && focus.y === y ? "0" : "-1");
        node.setAttribute("role", "button");
        node.dataset.x = String(x);
        node.dataset.y = String(y);
        node.setAttribute(
          "aria-label",
          zone + " cell, row " + (y + 1) + ", column " + (x + 1) +
            (v === Core.SELECTED ? ", selected scout" :
              v === Core.SCOUT ? ", scout" :
                tset.has(x + "," + y) ? ", empty landing cell" : ", empty") +
            ". Press Enter or Space to press this cell."
        );
        node.addEventListener("click", () => onPress(x, y));
        node.addEventListener("keydown", onKey);
        cellNodes[y][x] = node;

        if (v === Core.SCOUT || v === Core.SELECTED) {
          board.circle(
            { x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 },
            15,
            v === Core.SELECTED ? "peg selected" : "peg",
            pegsLayer
          );
        }
      }
    }

    backBtn.disabled = state.history.length === 0 || state.won;

    if (state.won) say("Congratulations! You did it!", "win");
    else if (state.setting) say("Set position: press cells to add or remove scouts in the starting layout, then press Reset to start from it.");
    else if (state.selected) say("Now press an empty cell two steps away, over another scout.");
    else if (Core.legalMoves(state).length === 0) say("No jumps left. Press Take Back, or Reset to start again.");
    else say("Press a scout, then an empty cell two steps away over another scout.");

    if (restoreFocus && cellNodes[focus.y] && cellNodes[focus.y][focus.x]) {
      cellNodes[focus.y][focus.x].focus();
    }
    restoreFocus = false;

    if (window.Track) window.Track.state(Core.snapshot(state));
  }

  function onPress(x, y) {
    focus = { x, y };
    state = Core.click(state, x, y);
    restoreFocus = true;
    render();
  }

  function onKey(ev) {
    const x = Number(ev.currentTarget.dataset.x);
    const y = Number(ev.currentTarget.dataset.y);
    let nx = x, ny = y;
    if (ev.key === "ArrowLeft") nx = Math.max(0, x - 1);
    else if (ev.key === "ArrowRight") nx = Math.min(state.cols - 1, x + 1);
    else if (ev.key === "ArrowUp") ny = Math.max(0, y - 1);
    else if (ev.key === "ArrowDown") ny = Math.min(state.rows - 1, y + 1);
    else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      onPress(x, y);
      return;
    } else return;
    ev.preventDefault();
    focus = { x: nx, y: ny };
    restoreFocus = true;
    render();
  }

  function clampFocus() {
    focus.x = Math.max(0, Math.min(state.cols - 1, focus.x));
    focus.y = Math.max(0, Math.min(state.rows - 1, focus.y));
  }

  function newGame() {
    state = Core.start({
      cols: Number(colsInput.value),
      army: Number(armyInput.value),
      level: Number(levelInput.value),
    });
    setPosInput.checked = false;
    focus = { x: 0, y: state.level };
    render();
  }

  newBtn.addEventListener("click", () => {
    state = Core.reset(state);
    clampFocus();
    render();
  });
  backBtn.addEventListener("click", () => {
    state = Core.undo(state);
    render();
  });
  setPosInput.addEventListener("change", () => {
    state = Core.setSetting(state, setPosInput.checked);
    render();
  });
  function onDim() {
    state = Core.setDims(state, {
      cols: Number(colsInput.value),
      army: Number(armyInput.value),
      level: Number(levelInput.value),
    });
    clampFocus();
    render();
  }
  colsInput.addEventListener("change", onDim);
  armyInput.addEventListener("change", onDim);
  levelInput.addEventListener("change", onDim);

  newGame();
})();
