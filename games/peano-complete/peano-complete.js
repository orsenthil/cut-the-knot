"use strict";

/*
 * The page for Peano Complete: drawing and input only; the string machinery
 * is in peano-complete-core.js. The SVG holds a square grid, the maze walls,
 * and one polyline through the centres of all the cells. The nine numbered
 * buttons and the two checkboxes mirror the applet's panel; pressing Refine,
 * clicking the picture or pressing Enter on it runs the applet's Reset().
 * There is no win or loss: the deepest order is marked done and wraps.
 */

(function () {
  const C = PeanoCompleteCore;
  const board = Geom.board(document.getElementById("board"));
  const svg = board.root;
  const statusEl = document.getElementById("status");
  const refineBtn = document.getElementById("newBtn");
  const curveBox = document.getElementById("curveBox");
  const mazeBox = document.getElementById("mazeBox");
  const toggles = Array.from(document.querySelectorAll(".choice"));

  const PAD = 10;
  const BOX = 300;
  const CANVAS = 81; // a small applet canvas: the same rule, orders 1..3
  const MAX_CELLS = 27;

  const grid = board.layer("grid");
  const wallLayer = board.layer("walls");
  const curveLayer = board.layer("curve");
  const marks = board.layer("marks");

  board.el("rect", { x: PAD, y: PAD, width: BOX, height: BOX, rx: 3 }, "frame", grid);

  const guides = [];
  for (let i = 0; i <= MAX_CELLS; i++) {
    guides.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "mesh", grid));
    guides.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "mesh", grid));
  }

  const wallPath = board.el("path", null, "maze-wall", wallLayer);
  const curveNode = board.el("polyline", null, "curve", curveLayer);
  const startDot = board.point({ x: PAD, y: PAD }, "end-dot", 4, marks);
  const endDot = board.point({ x: PAD, y: PAD }, "end-dot end", 4, marks);

  let state = C.start({ canvas: CANVAS });

  /**
   * Shows the status line. "done" is for a completed exploration and is the
   * class the player's record reads; it is never used for ordinary progress.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function toScreen(p, g) {
    return {
      x: PAD + (p.x - g.x0) * BOX / g.span,
      y: PAD + (p.y - g.y0) * BOX / g.span,
    };
  }

  function render() {
    const d = C.describe(state);
    const g = C.geometry(state.canvas);
    const cells = d.cellsPerSide;
    const cell = BOX / cells;
    const t = C.trace(state);

    for (let i = 0; i < guides.length; i++) {
      const k = Math.floor(i / 2);
      const show = k <= cells;
      guides[i].show(show);
      if (!show) continue;
      const v = PAD + k * cell;
      if (i % 2 === 0) guides[i].set({ x: v, y: PAD }, { x: v, y: PAD + BOX });
      else guides[i].set({ x: PAD, y: v }, { x: PAD + BOX, y: v });
    }

    const path = t.walls.map((w) => {
      const a = toScreen({ x: w.x1, y: w.y1 }, g);
      const b = toScreen({ x: w.x2, y: w.y2 }, g);
      return `M${a.x.toFixed(2)},${a.y.toFixed(2)}L${b.x.toFixed(2)},${b.y.toFixed(2)}`;
    }).join("");
    wallPath.setAttribute("d", path);
    wallPath.style.display = state.maze ? "" : "none";

    const pts = t.points.map((p) => toScreen(p, g));
    curveNode.setAttribute("points", pts.map((p) =>
      `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "));
    curveNode.style.display = state.curve ? "" : "none";
    curveNode.setAttribute("class", cells > 9 ? "curve fine" : "curve");

    startDot.set(pts[0]);
    endDot.set(pts[pts.length - 1]);

    const on = state.selections.map((v, i) => v ? i + 1 : null).filter(Boolean);
    say(`Order ${d.order} of ${d.maxOrder}: a ${cells} by ${cells} grid, ` +
        `${d.cells} centres joined in ${d.segments} steps. ` +
        `Boxes on: ${on.length ? on.join(", ") : "none"}. ` +
        `${state.curve ? "Curve on" : "Curve off"}; ` +
        `${state.maze ? "maze on" : "maze off"}. ` +
        (d.order === d.maxOrder
          ? "That is the finest draw; Refine starts again."
          : "Press Refine or click the picture to go finer."),
        d.order === d.maxOrder ? "done" : null);

    toggles.forEach((b) => {
      const isOn = state.selections[Number(b.dataset.index)] === 1;
      b.setAttribute("aria-pressed", isOn ? "true" : "false");
    });
    curveBox.checked = state.curve;
    mazeBox.checked = state.maze;
    refineBtn.textContent = d.order === d.maxOrder ? "Start again" : "Refine";
    refineBtn.setAttribute("aria-label", d.order === d.maxOrder
      ? "Wrap back to the first order" : `Refine to order ${d.order + 1}`);
    svg.setAttribute("aria-label",
      `Peano curve, order ${d.order}: a ${cells} by ${cells} grid. ` +
      `Press Enter or click to refine.`);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(C.describe(state));
  }

  function refine() {
    state = C.next(state);
    render();
  }

  toggles.forEach((b) => b.addEventListener("click", () => {
    const i = Number(b.dataset.index);
    state = C.setSelection(state, i, state.selections[i] !== 1);
    render();
  }));
  curveBox.addEventListener("change", () => {
    state = C.setView(state, { curve: curveBox.checked });
    render();
  });
  mazeBox.addEventListener("change", () => {
    state = C.setView(state, { maze: mazeBox.checked });
    render();
  });
  refineBtn.addEventListener("click", refine);

  /* Pointer coordinates go through Geom's viewBox mapping, so a phone-width
   * SVG still responds where the player actually touched. */
  svg.addEventListener("pointerdown", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    if (p.x >= PAD && p.x <= PAD + BOX && p.y >= PAD && p.y <= PAD + BOX) refine();
  });
  svg.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      refine();
    }
  });

  board.onTheme(render);
  render();
})();
