"use strict";

/*
 * The page for the dot patterns: drawing and input only.
 *
 * The picture is the applet's grid of dots, each one the two above it added
 * modulo the chosen number. The arithmetic is in patterns-core.js; this file
 * draws it as SVG, lets the top row be clicked or reached with the arrow
 * keys, and wires the applet's options. The top row is the only thing that
 * can be changed, as in the original.
 */
(function () {
  const Core = PatternsCore;
  const NS = "http://www.w3.org/2000/svg";
  const board = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const undoBtn = document.getElementById("undoBtn");
  const moduloIn = document.getElementById("modulo");
  const moduloOut = document.getElementById("moduloOut");
  const rowsIn = document.getElementById("rows");
  const rowsOut = document.getElementById("rowsOut");
  const firstField = document.getElementById("firstField");
  const shapeRadios = document.querySelectorAll('input[name="shape"]');
  const firstRadios = document.querySelectorAll('input[name="first"]');
  const digitsIn = document.getElementById("digits");
  const multiplesIn = document.getElementById("multiples");
  const skipZerosIn = document.getElementById("skipZeros");

  const DOT = 0.4; // dot radius, in cell units

  let state = Core.create({});
  let focusCol = Math.floor(state.rows / 2); // roving focus along the top row

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) {
      if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    }
    (parent || board).appendChild(e);
    return e;
  }

  function render() {
    const hadFocus = board.contains(document.activeElement);
    board.textContent = "";

    const ext = Core.extent(state);
    const numbers = Core.rowNumbers(state);
    const pad = 0.5;
    const numSpace = numbers ? 1.6 : 0;
    board.setAttribute("viewBox", `0 0 ${ext.width + 2 * pad + numSpace} ${ext.height + 2 * pad}`);
    const g = el("g", { transform: `translate(${pad} ${pad})` });

    if (numbers) {
      for (let row = 0; row < state.rows; row++) {
        el("text", { x: ext.width + 0.25, y: row + 0.5, class: "row-num" }, g).textContent = String(row);
      }
    }

    const topCount = Core.topCount(state);
    focusCol = Math.min(focusCol, topCount - 1);
    for (const cell of Core.cells(state)) {
      if (Core.hidden(state, cell.value)) continue;
      const shown = Core.display(state, cell.value);
      const isTop = cell.row === 0 && cell.col < topCount;
      const parent = isTop
        ? el("g", {
            class: "top",
            "data-top": String(cell.col),
            tabindex: String(cell.col === focusCol ? 0 : -1),
            role: "button",
            "aria-label": `Top dot ${cell.col + 1}, value ${cell.value}. Activate to add one, or use the arrow keys to pick another.`,
          }, g)
        : g;
      if (isTop) {
        // one whole slot is the target, so a dot is as easy to hit as possible
        el("rect", { x: cell.x, y: -0.15, width: 1 + (state.shape === "triangle" ? 0 : 1), height: 1.5, class: "hit" }, parent);
      }
      el("circle", {
        cx: cell.x + 0.5,
        cy: cell.y + 0.5,
        r: DOT,
        class: "dot " + (shown.fill === "colour" ? "v" + shown.colour : shown.fill === "zero" ? "v0" : "hollow"),
      }, parent);
      if (shown.kind === "digit") {
        el("text", {
          x: cell.x + 0.5,
          y: cell.y + 0.5,
          class: "digit v" + shown.colour,
        }, g).textContent = shown.text;
      }
      if (isTop) {
        parent.addEventListener("focus", () => { focusCol = cell.col; });
        parent.addEventListener("click", () => activate(cell.col));
        parent.addEventListener("keydown", onTopKey);
      }
    }

    moduloIn.value = String(state.modulo);
    moduloOut.textContent = String(state.modulo);
    rowsIn.value = String(state.rows);
    rowsOut.textContent = String(state.rows);
    digitsIn.checked = state.digits;
    multiplesIn.checked = state.multiples;
    skipZerosIn.checked = state.skipZeros;
    for (const r of shapeRadios) r.checked = r.value === state.shape;
    for (const r of firstRadios) r.checked = r.value === state.first;
    firstField.disabled = state.shape === "triangle";
    undoBtn.disabled = state.stack.length === 0;

    if (window.Track) window.Track.state(Core.position(state));

    if (hadFocus) {
      const again = board.querySelector(`[data-top="${focusCol}"]`);
      if (again) again.focus();
    }
  }

  function activate(col) {
    state = Core.click(state, col);
    render();
    say(`Top dot ${col + 1} is now ${state.chips[0][col]}.`);
  }

  function onTopKey(e) {
    const col = Number(e.currentTarget.dataset.top);
    const count = Core.topCount(state);
    let next = null;
    if (e.key === "ArrowRight") next = Math.min(count - 1, col + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, col - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = count - 1;
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(col); return; }
    else return;
    e.preventDefault();
    focusCol = next;
    render();
  }

  moduloIn.addEventListener("input", () => {
    state = Core.configure(state, { modulo: Number(moduloIn.value) });
    render();
    say(`Modulo ${state.modulo}: dots count 0 to ${state.modulo - 1} and then start again.`);
  });

  rowsIn.addEventListener("input", () => {
    state = Core.configure(state, { rows: Number(rowsIn.value) });
    render();
    say(`${state.rows} rows.`);
  });

  for (const r of shapeRadios) {
    r.addEventListener("change", () => {
      if (!r.checked) return;
      state = Core.configure(state, { shape: r.value });
      render();
      say(r.value === "triangle"
        ? "Triangle: each row is one dot longer."
        : "Rectangle: every other row slides half a step.");
    });
  }

  for (const r of firstRadios) {
    r.addEventListener("change", () => {
      if (!r.checked) return;
      state = Core.configure(state, { first: r.value });
      render();
      say(r.value === "single" ? "One dot in the top row."
        : r.value === "random" ? "A random top row."
        : "Every top dot is 1.");
    });
  }

  digitsIn.addEventListener("change", () => {
    state = Core.configure(state, { digits: digitsIn.checked });
    render();
    say(digitsIn.checked ? "Showing digits." : "Showing dots.");
  });

  multiplesIn.addEventListener("change", () => {
    state = Core.configure(state, { multiples: multiplesIn.checked });
    render();
    say(multiplesIn.checked ? "Multiples: only the zeros are coloured." : "Every dot keeps its own colour.");
  });

  skipZerosIn.addEventListener("change", () => {
    state = Core.configure(state, { skipZeros: skipZerosIn.checked });
    render();
    say(skipZerosIn.checked ? "Zero dots are hidden." : "Zero dots are shown again.");
  });

  undoBtn.addEventListener("click", () => {
    const col = state.stack[state.stack.length - 1];
    state = Core.undo(state);
    render();
    if (col === undefined) say("Nothing to take back.");
    else say(`Took back the change to top dot ${col + 1}.`);
  });

  render();
  say("Click a dot in the top row to change it.");
})();
