"use strict";

/*
 * The page for Integer Fractal: drawing and input only. The shades are
 * computed in integer-fractal-core.js, which knows nothing about the page.
 *
 * One dot is drawn for every pair (column x, row y) on an SVG board. In the
 * square shape the applet also mirrors each dot across the diagonal, and in
 * the triangle shape only the lower-left half is drawn; the core hands back
 * the finished grid either way. A dot's grey shade is drawn as the page's ink
 * colour at an opacity: colour 0 is full ink, the last colour is transparent
 * (the applet's white dot on a white background), so the picture reads in
 * both light and dark themes.
 */
(function () {
  const Core = IntegerFractalCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const statusEl = document.getElementById("status");
  const rowsInput = document.getElementById("rows");
  const rowsOut = document.getElementById("rowsOut");
  const colorsInput = document.getElementById("colors");
  const colorsOut = document.getElementById("colorsOut");
  const opSelect = document.getElementById("op");
  const reverseChk = document.getElementById("reverse");
  const resetBtn = document.getElementById("resetBtn");

  /* The board is 360 by 340 user units with a left margin for the row
   * numbers, so the widest picture (rows = 64) still leaves room for them. */
  const VIEW_W = 360;
  const VIEW_H = 340;
  const LEFT = 34;

  let state = Core.start({});
  let touched = false;

  Core.OPS.forEach((op, i) => {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = op.label;
    opSelect.append(option);
  });

  /**
   * Shows a line under the picture. `kind` is "done" once the picture has
   * been changed: this is a demo with nothing to win or lose, so changing it
   * is the whole play.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function describe() {
    const op = Core.OPS[state.op];
    const used = new Set();
    for (const row of Core.grid(state)) for (const v of row) if (v !== null) used.add(v);
    const mode = state.modulo ? `modulo ${state.colors}` : "in binary";
    return `${state.shape === "square" ? "Square" : "Triangle"} of ${state.rows} rows, ` +
      `${op.label} ${mode}${state.reverse ? ", colours reversed" : ""}: ` +
      `${used.size} shade${used.size === 1 ? "" : "s"} of ${state.colors} appear.` +
      (op.id === "and" && !state.modulo ? " The zero dots form Sierpinski's gasket." : "");
  }

  function render() {
    const cells = Core.grid(state);
    const rows = state.rows;
    board.clear(dotsLayer);
    board.clear(labelsLayer);

    /* The applet's own layout: cell size = min(width/(rows+4), height/(rows+2)),
     * the rows-by-rows rectangle centred, and the triangle centred inside it. */
    const size = Math.min((VIEW_W - LEFT) / (rows + 4), VIEW_H / (rows + 2));
    const side = size * rows;
    const rectX = LEFT + (VIEW_W - LEFT - side) / 2;
    const rectY = (VIEW_H - side) / 2;
    const r = size / 2;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < rows; x++) {
        const shade = cells[y][x];
        if (shade === null) continue;
        const cx = state.shape === "square"
          ? rectX + size * (x + 0.5)
          : rectX + side / 2 + size * (x + 0.5) - (size * (y + 1)) / 2;
        const cy = rectY + size * (y + 0.5);
        const dot = board.el("circle", { cx, cy, r }, "dot", dotsLayer);
        dot.style.opacity = String(1 - Core.gray(shade, state.colors) / 255);
      }
      if (rows < 51) {
        /* Row numbers, as in the applet (it draws them for fewer than 51 rows). */
        const fontSize = Math.min(10, Math.max(5, size * 0.8));
        board.el("text", {
          x: rectX - 4,
          y: rectY + size * (y + 0.5) + fontSize * 0.35,
          "font-size": fontSize,
        }, "row-label", labelsLayer, String(y));
      }
    }

    svg.setAttribute("aria-label", describe());
    say(describe(), touched ? "done" : "");
    if (window.Track) {
      window.Track.state({
        shape: state.shape,
        rows: state.rows,
        colors: state.colors,
        op: Core.OPS[state.op].id,
        modulo: state.modulo,
        reverse: state.reverse,
      });
    }
  }

  function readControls() {
    state = Core.start({
      shape: document.querySelector('input[name="shape"]:checked').value,
      rows: Number(rowsInput.value),
      colors: Number(colorsInput.value),
      op: Number(opSelect.value),
      modulo: document.querySelector('input[name="mode"]:checked').value === "mod",
      reverse: reverseChk.checked,
    });
    rowsOut.value = String(state.rows);
    colorsOut.value = String(state.colors);
  }

  function syncControls() {
    for (const input of document.querySelectorAll('input[name="shape"]')) {
      input.checked = input.value === state.shape;
    }
    for (const input of document.querySelectorAll('input[name="mode"]')) {
      input.checked = (input.value === "mod") === state.modulo;
    }
    rowsInput.value = String(state.rows);
    colorsInput.value = String(state.colors);
    opSelect.value = String(state.op);
    reverseChk.checked = state.reverse;
    rowsOut.value = String(state.rows);
    colorsOut.value = String(state.colors);
  }

  function changed() {
    readControls();
    touched = true;
    render();
  }

  for (const input of document.querySelectorAll('input[name="shape"], input[name="mode"]')) {
    input.addEventListener("change", changed);
  }
  rowsInput.addEventListener("input", changed);
  colorsInput.addEventListener("input", changed);
  opSelect.addEventListener("change", changed);
  reverseChk.addEventListener("change", changed);
  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    touched = false;
    syncControls();
    render();
  });

  syncControls();
  render();
})();
