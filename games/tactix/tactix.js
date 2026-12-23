"use strict";

/*
 * TacTix UI — interactive 4×4 board with click, drag, and keyboard selection.
 *
 * Delegates all game rules and exact optimal move selection to TactixCore.
 * Supports mouse, touch (pointer drag or two-tap line selection), and keyboard
 * navigation (arrow keys to move, Space to select/extend, Enter to remove,
 * Escape to clear). Reports position state to Track.state() on every render.
 */

(function () {
  const T = TactixCore;
  const N = T.N;

  const boardEl = document.getElementById("board");
  const metaRowEl = document.getElementById("metaRow");
  const statusEl = document.getElementById("status");
  const moveBtn = document.getElementById("moveBtn");
  const newBtn = document.getElementById("newBtn");
  const modeInput = document.getElementById("modeInput");
  const turnInput = document.getElementById("turnInput");
  const levelInput = document.getElementById("levelInput");

  let state = null;
  let anchor = -1; // first cell chosen in current selection
  let selMask = 0; // bitmask of currently selected contiguous chips
  let busy = false;
  let timer = null;
  let dragging = false;
  let dragMoved = false;
  let toggleOffOnClick = false;

  const cells = [];

  function buildBoard() {
    boardEl.innerHTML = "";
    cells.length = 0;
    for (let i = 0; i < T.CELLS; i++) {
      const r = (i / N) | 0;
      const c = i % N;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cell";
      btn.dataset.idx = String(i);
      btn.dataset.r = String(r);
      btn.dataset.c = String(c);
      btn.setAttribute("role", "gridcell");

      btn.addEventListener("pointerdown", (e) => onPointerDown(i, e));
      btn.addEventListener("pointerenter", () => onPointerEnter(i));
      btn.addEventListener("click", (e) => onCellClick(i, e));
      btn.addEventListener("keydown", (e) => onCellKeyDown(i, e));

      boardEl.appendChild(btn);
      cells.push(btn);
    }

    boardEl.addEventListener("pointermove", onBoardPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  }

  function clearSelection() {
    anchor = -1;
    selMask = 0;
  }

  function isHumanTurn() {
    return !busy && state.winner === 0 && state.turn === T.HUMAN;
  }

  function onPointerDown(i, e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (!isHumanTurn()) return;
    if ((state.mask & (1 << i)) === 0) return;

    dragging = true;
    dragMoved = false;
    toggleOffOnClick = false;

    // If the player already has an anchor and clicks another chip in the same
    // contiguous line, extend the selection; otherwise start a fresh anchor on drag.
    if (anchor !== -1 && anchor !== i) {
      const extended = T.lineMask(state.mask, anchor, i);
      if (extended !== 0) {
        selMask = extended;
        render();
        return;
      }
    }

    // If clicking the sole already-selected chip, allow dragging from it,
    // or toggle it off on click release if no drag happened.
    if (anchor === i && selMask === (1 << i)) {
      toggleOffOnClick = true;
      return;
    }

    anchor = i;
    selMask = 1 << i;
    render();
  }

  function onPointerEnter(i) {
    if (!dragging || anchor === -1) return;
    if (i !== anchor) dragMoved = true;
    const line = T.lineMask(state.mask, anchor, i);
    if (line !== 0 && line !== selMask) {
      selMask = line;
      render();
    }
  }

  function onBoardPointerMove(e) {
    if (!dragging || anchor === -1) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || !el.classList || !el.classList.contains("cell")) return;
    const i = Number(el.dataset.idx);
    if (!Number.isNaN(i)) onPointerEnter(i);
  }

  function onPointerUp() {
    if (!dragging) return;
    dragging = false;
  }

  function onCellClick(i, e) {
    // Keyboard activation (detail === 0) or simple click without drag
    if (!isHumanTurn()) return;
    if ((state.mask & (1 << i)) === 0) return;

    if (dragMoved) {
      dragMoved = false;
      return;
    }

    // Keyboard click (Space / Enter on focused button)
    if (e.detail === 0) {
      if (anchor === i && selMask === (1 << i)) {
        clearSelection();
      } else if (anchor !== -1 && anchor !== i) {
        const extended = T.lineMask(state.mask, anchor, i);
        if (extended !== 0) {
          selMask = extended;
        } else {
          anchor = i;
          selMask = 1 << i;
        }
      } else {
        anchor = i;
        selMask = 1 << i;
      }
      render();
      return;
    }

    // Mouse/touch click on the single already-selected anchor toggles it off
    if (toggleOffOnClick && anchor === i && selMask === (1 << i)) {
      toggleOffOnClick = false;
      clearSelection();
      render();
    }
  }

  function onCellKeyDown(i, e) {
    const r = (i / N) | 0;
    const c = i % N;
    let nr = r;
    let nc = c;

    if (e.key === "ArrowUp") nr = (r + N - 1) % N;
    else if (e.key === "ArrowDown") nr = (r + 1) % N;
    else if (e.key === "ArrowLeft") nc = (c + N - 1) % N;
    else if (e.key === "ArrowRight") nc = (c + 1) % N;
    else if (e.key === "Escape") {
      if (selMask !== 0) {
        e.preventDefault();
        clearSelection();
        render();
      }
      return;
    } else if (e.key === "Enter" && selMask !== 0) {
      e.preventDefault();
      commitHumanMove();
      return;
    } else {
      return;
    }

    e.preventDefault();
    cells[nr * N + nc].focus();
  }

  function commitHumanMove() {
    if (!isHumanTurn() || selMask === 0) return;
    const mv = selMask;
    if (!T.applyMove(state, mv)) return;
    clearSelection();
    render();
    if (state.winner === 0 && state.turn === T.COMPUTER) {
      scheduleComputerMove();
    }
  }

  function scheduleComputerMove() {
    busy = true;
    render();
    timer = window.setTimeout(() => {
      timer = null;
      const mv = T.chooseMove(state);
      if (mv) T.applyMove(state, mv);
      busy = false;
      render();
    }, 260);
  }

  function startNewGame() {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    busy = false;
    clearSelection();
    state = T.start({
      mode: modeInput.value,
      level: levelInput.value,
      humanFirst: turnInput.value === "first",
    });
    render();
    if (state.turn === T.COMPUTER) {
      scheduleComputerMove();
    }
  }

  function render() {
    const chipsLeft = T.popcount(state.mask);
    const selCount = T.popcount(selMask);

    boardEl.classList.toggle("busy", busy);

    for (let i = 0; i < T.CELLS; i++) {
      const btn = cells[i];
      const bit = 1 << i;
      const present = (state.mask & bit) !== 0;
      const selected = (selMask & bit) !== 0;
      const lastRemoved = !present && state.lastBy === T.COMPUTER && (state.lastMove & bit) !== 0;

      btn.classList.toggle("has-chip", present);
      btn.classList.toggle("empty", !present);
      btn.classList.toggle("selected", selected);
      btn.classList.toggle("last-removed", lastRemoved);
      btn.disabled = !present || !isHumanTurn();

      const r = ((i / N) | 0) + 1;
      const c = (i % N) + 1;
      const desc = !present
        ? `Row ${r}, column ${c}, empty`
        : selected
          ? `Row ${r}, column ${c}, selected`
          : `Row ${r}, column ${c}, chip`;
      btn.setAttribute("aria-label", desc);
      btn.setAttribute("aria-pressed", selected ? "true" : "false");
    }

    moveBtn.disabled = !isHumanTurn() || selMask === 0;
    moveBtn.textContent = selCount > 0 ? `Remove (${selCount})` : "Remove";

    const modeWord = state.mode === T.MODE_MISERE ? "Misère: last chip loses" : "Normal: last chip wins";
    metaRowEl.textContent = `${chipsLeft} ${chipsLeft === 1 ? "chip" : "chips"} left · ${modeWord}`;

    statusEl.className = "";
    if (state.winner === T.HUMAN) {
      statusEl.className = "win";
      statusEl.textContent =
        state.mode === T.MODE_MISERE
          ? "You win! The computer had to take the last chip."
          : "You win! You took the last chip.";
    } else if (state.winner === T.COMPUTER) {
      statusEl.className = "lose";
      statusEl.textContent =
        state.mode === T.MODE_MISERE
          ? "Computer wins — you took the last chip."
          : "Computer wins — it took the last chip.";
    } else if (busy) {
      statusEl.textContent = "Computer is thinking…";
    } else if (selCount > 0) {
      statusEl.textContent = `${selCount} ${selCount === 1 ? "chip" : "chips"} selected. Click another in the same row or column to extend, or press Remove.`;
    } else {
      statusEl.textContent = "Your move. Select a contiguous line of chips in one row or column.";
    }

    if (window.Track) {
      Track.state({
        mask: state.mask,
        mode: state.mode,
        level: state.level,
        humanFirst: state.humanFirst,
        turn: state.turn,
        winner: state.winner,
        moves: state.moves,
      });
    }
  }

  moveBtn.addEventListener("click", commitHumanMove);
  newBtn.addEventListener("click", startNewGame);
  modeInput.addEventListener("change", startNewGame);
  turnInput.addEventListener("change", startNewGame);
  levelInput.addEventListener("change", startNewGame);

  buildBoard();
  startNewGame();
})();
