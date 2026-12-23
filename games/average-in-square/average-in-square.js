"use strict";

/*
 * The page for Average In Square: drawing and input only. The rules are in
 * average-in-square-core.js.
 *
 * The stage is an SVG grid, one square per number, drawn with Geom. Each
 * square shows its number big in the middle and, small in its lower right
 * corner, the average of the squares counted around it. The counted
 * squares of the selected square are outlined, so turning
 * "Self included" or the 4/8 choice visibly changes them.
 *
 * Pressing a square works as it always has: the right half makes the
 * number one bigger, the left half one smaller, and holding or dragging
 * keeps changing numbers, square by square. With the keyboard, the arrow
 * keys move from square to square and + and - change the focused square.
 */

(function () {
  const Core = AverageInSquareCore;
  const CELL = 60;
  const svg = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const rowsInput = document.getElementById("rowsInput");
  const colsInput = document.getElementById("colsInput");
  const maxInput = document.getElementById("maxInput");
  const includedBox = document.getElementById("includedBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(svg);
  const cellsLayer = board.layer("cells");
  const textLayer = board.layer("text");

  let state = Core.start({});
  let selected = { y: 0, x: 0 };
  let cellEls = []; // {rect, value, avg} per square, row by row
  let dragging = null; // {y, x, dir, timer, repeater} while the pointer is down

  /** Shows a line under the game. A demonstration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function fillSelect(el, values, label) {
    for (const v of values) {
      const opt = document.createElement("option");
      opt.value = String(v);
      opt.textContent = String(v);
      opt.setAttribute("aria-label", `${label} ${v}`);
      el.appendChild(opt);
    }
  }
  fillSelect(rowsInput,
    Array.from({ length: Core.ROWS_MAX - Core.ROWS_MIN + 1 }, (_, i) => Core.ROWS_MIN + i), "rows");
  fillSelect(colsInput,
    Array.from({ length: Core.COLS_MAX - Core.COLS_MIN + 1 }, (_, i) => Core.COLS_MIN + i), "columns");
  fillSelect(maxInput,
    Array.from({ length: (Core.VALUE_MAX_MAX - Core.VALUE_MAX_MIN) / 10 + 1 },
      (_, i) => Core.VALUE_MAX_MIN + i * 10), "maximum");

  /** (Re)builds the squares for the state's size and sets the viewBox. */
  function buildCells() {
    board.clear(cellsLayer);
    board.clear(textLayer);
    svg.setAttribute("viewBox", `0 0 ${state.cols * CELL} ${state.rows * CELL}`);
    // A wide grid keeps readable squares and slides inside the stage
    // on a phone, rather than shrinking every square to a speck.
    svg.style.minWidth = Math.max(17, state.cols * 2.6) + "rem";
    cellEls = [];
    for (let y = 0; y < state.rows; y++) {
      const rowEls = [];
      for (let x = 0; x < state.cols; x++) {
        const rect = board.el("rect", {
          x: x * CELL, y: y * CELL, width: CELL, height: CELL,
          tabindex: "-1", role: "button",
        }, (x + y) % 2 ? "cell alt" : "cell", cellsLayer);
        rect.dataset.y = String(y);
        rect.dataset.x = String(x);
        const value = board.label(
          { x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 }, "", "cell-value", 0, 9, textLayer);
        value.node.setAttribute("text-anchor", "middle");
        value.node.style.pointerEvents = "none";
        const avg = board.label(
          { x: x * CELL + CELL - 4, y: y * CELL + CELL - 4 }, "", "cell-avg", 0, 0, textLayer);
        avg.node.setAttribute("text-anchor", "end");
        avg.node.style.pointerEvents = "none";
        rowEls.push({ rect: rect, value: value, avg: avg });
      }
      cellEls.push(rowEls);
    }
  }

  function describeSelected() {
    const y = selected.y, x = selected.x;
    const sc = Core.averageSumCount(state, y, x);
    const kind = state.eight ? "the 8 squares around it" : "the 4 squares up, down, left and right";
    const self = state.included ? ", with itself included" : ", itself not included";
    return `Row ${y + 1}, column ${x + 1} is ${state.values[y][x]}. ` +
      `Averaging ${kind}${self}: ${sc.sum} over ${sc.count} squares is ${Core.formatRational(sc.sum, sc.count)}.`;
  }

  function render() {
    const counted = new Set(Core.cellsInAverage(state, selected.y, selected.x)
      .map((c) => c[0] + "," + c[1]));
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const els = cellEls[y][x];
        const v = state.values[y][x];
        const avgText = Core.averageText(state, y, x);
        els.value.set({ x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 }, String(v), 0, 9);
        els.value.node.setAttribute("font-size", String(Math.abs(v) >= 1000 ? 17 : Math.abs(v) >= 100 ? 22 : 28));
        els.avg.set({ x: x * CELL + CELL - 4, y: y * CELL + CELL - 4 }, avgText, 0, 0);
        els.avg.node.setAttribute("font-size", String(avgText.length > 5 ? 13 : 16));
        const isSel = y === selected.y && x === selected.x;
        els.rect.setAttribute("class",
          "cell" + ((x + y) % 2 ? " alt" : "") +
          (counted.has(y + "," + x) && !isSel ? " counted" : "") +
          (isSel ? " selected" : ""));
        els.rect.setAttribute("tabindex", isSel ? "0" : "-1");
        els.rect.setAttribute("aria-label",
          `Row ${y + 1}, column ${x + 1}: ${v}, average ${avgText}. ` +
          `Arrow keys move between squares; plus adds one, minus takes one away. ` +
          `Click the right half to add one, the left half to take one away.`);
      }
    }
    rowsInput.value = String(state.rows);
    colsInput.value = String(state.cols);
    maxInput.value = String(state.max);
    document.getElementById("neigh8").checked = state.eight;
    document.getElementById("neigh4").checked = !state.eight;
    includedBox.checked = state.included;
    svg.setAttribute("aria-label",
      `Grid of ${state.rows} rows and ${state.cols} columns. Each square shows its number and the average around it. ` +
      `Row ${selected.y + 1}, column ${selected.x + 1} is selected: ${state.values[selected.y][selected.x]}.`);
    say(describeSelected());

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        rows: state.rows,
        cols: state.cols,
        max: state.max,
        eight: state.eight,
        included: state.included,
        values: state.values.map((row) => row.slice()),
        selected: { y: selected.y, x: selected.x },
      });
    }
  }

  function focusSelected() {
    const els = cellEls[selected.y] && cellEls[selected.y][selected.x];
    if (els) els.rect.focus();
  }

  function select(y, x, focus) {
    selected = {
      y: Math.max(0, Math.min(state.rows - 1, y)),
      x: Math.max(0, Math.min(state.cols - 1, x)),
    };
    render();
    if (focus) focusSelected();
  }

  function press(y, x, dir) {
    const next = Core.nudge(state, y, x, dir);
    if (!next) return;
    state = next;
    selected = { y: y, x: x };
    render();
  }

  function stopDrag() {
    if (!dragging) return;
    clearTimeout(dragging.timer);
    clearInterval(dragging.repeater);
    dragging = null;
  }

  /** The square under a pointer position, and which half of it was hit. */
  function hit(e) {
    const p = board.toLocal(e.clientX, e.clientY);
    const x = Math.floor(p.x / CELL);
    const y = Math.floor(p.y / CELL);
    if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return null;
    return { y: y, x: x, dir: p.x > x * CELL + CELL / 2 ? 1 : -1 };
  }

  svg.addEventListener("pointerdown", (e) => {
    const h = hit(e);
    if (!h) return;
    e.preventDefault();
    stopDrag();
    press(h.y, h.x, h.dir);
    focusSelected();
    const drag = { y: h.y, x: h.x, dir: h.dir, timer: null, repeater: null };
    dragging = drag;
    drag.timer = setTimeout(() => {
      drag.repeater = setInterval(() => {
        if (dragging === drag) press(drag.y, drag.x, drag.dir);
      }, 80);
    }, 400);
    if (svg.setPointerCapture) {
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* not critical */ }
    }
  });
  svg.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const h = hit(e);
    if (!h || (h.y === dragging.y && h.x === dragging.x)) return;
    dragging.y = h.y;
    dragging.x = h.x;
    dragging.dir = h.dir;
    press(h.y, h.x, h.dir);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) =>
    svg.addEventListener(ev, stopDrag));

  svg.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!t || !t.dataset || t.dataset.y === undefined) return;
    const y = Number(t.dataset.y), x = Number(t.dataset.x);
    if (y !== selected.y || x !== selected.x) select(y, x, false);
  });

  svg.addEventListener("keydown", (e) => {
    const t = e.target;
    if (!t || !t.dataset || t.dataset.y === undefined) return;
    const y = Number(t.dataset.y), x = Number(t.dataset.x);
    const moves = {
      ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0],
    };
    if (moves[e.key]) {
      e.preventDefault();
      select(y + moves[e.key][0], x + moves[e.key][1], true);
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      press(y, x, 1);
      focusSelected();
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      press(y, x, -1);
      focusSelected();
    } else if (e.key === "Enter" || e.key === " ") {
      // A button press through the keyboard: the right half, plus one.
      e.preventDefault();
      press(y, x, 1);
      focusSelected();
    }
  });

  board.onTheme(render);

  function applyOptions(options) {
    const resized = (options.rows !== undefined && options.rows !== state.rows) ||
      (options.cols !== undefined && options.cols !== state.cols);
    state = Core.setOptions(state, options);
    selected = {
      y: Math.min(selected.y, state.rows - 1),
      x: Math.min(selected.x, state.cols - 1),
    };
    if (resized) buildCells();
    render();
  }
  rowsInput.addEventListener("change", () => applyOptions({ rows: Number(rowsInput.value) }));
  colsInput.addEventListener("change", () => applyOptions({ cols: Number(colsInput.value) }));
  maxInput.addEventListener("change", () => applyOptions({ max: Number(maxInput.value) }));
  document.getElementById("neigh8").addEventListener("change", () => applyOptions({ eight: true }));
  document.getElementById("neigh4").addEventListener("change", () => applyOptions({ eight: false }));
  includedBox.addEventListener("change", () => applyOptions({ included: includedBox.checked }));

  resetBtn.addEventListener("click", () => {
    stopDrag();
    state = Core.reset(state);
    render();
  });

  buildCells();
  render();
})();
