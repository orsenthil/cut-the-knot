"use strict";

/*
 * The page for Odd Sum: drawing and input only. The picture's rules live in
 * odd-sum-core.js. The stage is one SVG drawn from the core's layout: an N by N
 * grid of dots. Pressing or dragging anywhere on the dots picks the cell under
 * the pointer and highlights its corner; the ring handle is the same cursor for
 * the keyboard. A size slider changes N, which the applet fixed at 8.
 */

(function () {
  const Core = OddSumCore;
  const board = Geom.board(document.getElementById("board"));
  const svg = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const nRange = document.getElementById("nRange");
  const nValue = document.getElementById("nValue");

  const DIMS = { width: Core.VIEW.width, height: Core.VIEW.height };

  let state = Core.start({});
  let cursor = { i: 0, j: 0 };
  let pointerDown = false;
  let dots = [];
  let cornerHandle = null;

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const dotsLayer = board.layer("dots");
  const marksLayer = board.layer("marks");
  const topLayer = board.layer("tops");

  const ring = board.circle({ x: 0, y: 0 }, 0, "corner-ring", marksLayer);

  const layout = () => Core.layout(state, DIMS);
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The cell nearest a point of the viewBox, kept inside the grid. */
  function snap(p) {
    const L = layout();
    return {
      i: clampInt(Math.round((p.x - L.marginX - L.r) / L.pitch), 0, state.n - 1),
      j: clampInt(Math.round((p.y - L.marginY - L.r) / L.pitch), 0, state.n - 1),
    };
  }

  /** The focusable ring: the corner cursor for the keyboard and for dragging. */
  function buildHandle() {
    if (cornerHandle) cornerHandle.node.remove();
    const L = layout();
    cornerHandle = board.handle("corner", Core.centre(L, cursor.i, cursor.j), {
      r: Math.max(16, L.r + 6),
      step: Math.max(1, L.pitch),
      shift: Math.max(1, L.pitch * 2),
      cls: "cursor-handle",
      layer: topLayer,
      label: "Corner cursor. Drag it, or focus it and use the arrow keys, to pick the corner of the square.",
      describe: () => `row ${cursor.j + 1}, column ${cursor.i + 1}; the corner is ${Math.min(cursor.i, cursor.j) + 1}`,
      clamp: (q) => {
        const at = snap(q);
        cursor = { i: at.i, j: at.j };
        return Core.centre(L, at.i, at.j);
      },
      onMove: () => {
        state = { ...state, dragging: true, corner: Math.min(cursor.i, cursor.j) };
        render();
      },
    });
    cornerHandle.node.addEventListener("blur", () => {
      if (!state.dragging) return;
      state = Core.release(state);
      render();
    });
  }

  function buildBoard() {
    board.clear(dotsLayer);
    dots = [];
    const L = layout();
    for (let i = 0; i < state.n; i++) {
      const row = [];
      for (let j = 0; j < state.n; j++) {
        row.push(board.point(Core.centre(L, i, j), "dot", L.r, dotsLayer));
      }
      dots.push(row);
    }
    buildHandle();
    render();
  }

  function render() {
    const L = layout();
    const rows = Core.grid(state);
    for (let i = 0; i < state.n; i++) {
      for (let j = 0; j < state.n; j++) {
        dots[i][j].set(Core.centre(L, i, j), L.r);
        dots[i][j].node.setAttribute("class", "dot dot-" + rows[i][j]);
      }
    }
    const k = state.corner;
    if (state.dragging && k >= 0 && k < state.n) {
      ring.set(Core.centre(L, k, k), L.r + 4).show(true);
    } else {
      ring.show(false);
    }
    if (cornerHandle) cornerHandle.set(Core.centre(L, cursor.i, cursor.j));
    nRange.value = String(state.n);
    nValue.textContent = String(state.n);
    say(Core.describe(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* Pointer play: press anywhere on the dots, drag, release - as the applet. */
  function moveCursorTo(p) {
    const at = Core.locate(state, p.x, p.y, DIMS);
    cursor = { i: clampInt(at.i, 0, state.n - 1), j: clampInt(at.j, 0, state.n - 1) };
  }

  svg.addEventListener("pointerdown", (e) => {
    if (cornerHandle && e.target === cornerHandle.node) return; // Geom drags the ring
    pointerDown = true;
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.press(state, p.x, p.y, DIMS);
    moveCursorTo(p);
    render();
    e.preventDefault();
  });

  svg.addEventListener("pointermove", (e) => {
    if (!pointerDown) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.drag(state, p.x, p.y, DIMS);
    moveCursorTo(p);
    render();
    e.preventDefault();
  });

  function endPointer() {
    if (!pointerDown) return;
    pointerDown = false;
    state = Core.release(state);
    render();
  }
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener("lostpointercapture", endPointer);

  nRange.addEventListener("input", () => {
    state = Core.setN(state, Number(nRange.value));
    cursor = { i: clampInt(cursor.i, 0, state.n - 1), j: clampInt(cursor.j, 0, state.n - 1) };
    buildBoard();
  });

  newBtn.addEventListener("click", () => {
    state = Core.start({});
    cursor = { i: 0, j: 0 };
    buildBoard();
  });

  buildBoard();
})();
