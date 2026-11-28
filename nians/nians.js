"use strict";

/*
 * The page for Nians: drawing and input only; the geometry is in
 * nians-core.js. The stage holds triangle ABC, the three cevians from the
 * marked side points, and (when asked for) the grid of parallels, the three
 * outside parallelograms and the red triangle of the N=2 case. Dragging a
 * corner updates all of them at once.
 */

(function () {
  const Core = NiansCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const gridBox = document.getElementById("gridBox");
  const colorBox = document.getElementById("colorBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /** The line under the drawing; an illustration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order follows NiansCanvas.Draw: fills, guides, triangle, cevians,
     the middle triangle, labels, then the focusable handles. */
  const fills = board.layer("parallelograms");
  const guides = board.layer("guides");
  const outlines = board.layer("outlines");
  const inside = board.layer("inside");
  const text = board.layer("text");
  const tops = board.layer("handles");

  const paraShapes = [0, 1, 2].map((i) =>
    board.polygon([state.A, state.B, state.C], "para para-" + i, fills));
  const gridPath = board.el("path", {}, "grid-lines", guides);
  const extensionPath = board.el("path", {}, "extension-lines", guides);
  const triangle = board.polygon([state.A, state.B, state.C], "triangle", outlines);
  const cevianShapes = [0, 1, 2].map(() =>
    board.segment(state.A, state.B, "cevian", outlines));
  const markShapes = [0, 1, 2].map(() => board.point(state.A, "mark", 3.5, inside));
  const middle = board.polygon([state.A, state.B, state.C], "middle", inside);
  const red = board.polygon([state.A, state.B, state.C], "red-tri", inside);

  const nameA = board.label(state.A, "A", "pt-label", -17, -9, text);
  const nameB = board.label(state.B, "B", "pt-label", 7, -9, text);
  const nameC = board.label(state.C, "C", "pt-label", 7, 16, text);

  const insideBoard = (p) => ({
    x: Geom.clamp(p.x, 1, Core.WIDTH - 1),
    y: Geom.clamp(p.y, 1, Core.HEIGHT - 1),
  });
  const spoken = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;
  const handleOpts = (letter) => ({
    r: 11, step: 4, cls: "geom-handle", layer: tops, clamp: insideBoard, describe: spoken,
    label: `Point ${letter}. Drag it, or focus it and use the arrow keys to move the triangle.`,
  });

  const handles = {
    A: board.handle("A", state.A, Object.assign({}, handleOpts("A"), {
      onMove: (p) => { state = Core.movePoint(state, "A", p); render(); },
    })),
    B: board.handle("B", state.B, Object.assign({}, handleOpts("B"), {
      onMove: (p) => { state = Core.movePoint(state, "B", p); render(); },
    })),
    C: board.handle("C", state.C, Object.assign({}, handleOpts("C"), {
      onMove: (p) => { state = Core.movePoint(state, "C", p); render(); },
    })),
  };

  /** One path per family of lines, so N = 20 stays light on a phone. */
  function segmentsPath(segments) {
    let d = "";
    for (const seg of segments) {
      const a = seg.from, b = seg.to;
      if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) continue;
      d += `M ${a.x} ${a.y} L ${b.x} ${b.y} `;
    }
    return d;
  }

  function render() {
    const g = Core.compute(state);

    paraShapes.forEach((shape, i) => {
      shape.set(g.parallelograms[i].points).show(state.addColor);
    });
    gridPath.setAttribute("d", state.showGrid ? segmentsPath(g.grid) : "");
    const extLines = state.showGrid
      ? g.extensions.reduce((all, e) => all.concat(e.lines), [])
      : [];
    extensionPath.setAttribute("d", segmentsPath(extLines));

    triangle.set([state.A, state.B, state.C]);
    cevianShapes.forEach((shape, i) => shape.set(g.cevians[i].from, g.cevians[i].to));
    [g.marks.P, g.marks.Q, g.marks.R].forEach((p, i) => markShapes[i].set(p));
    middle.set(g.routh);
    const showRed = state.N === 2 && state.showGrid;
    red.show(showRed);
    if (showRed) red.set(g.median.red);

    nameA.set(state.A, "A");
    nameB.set(state.B, "B");
    nameC.set(state.C, "C");
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);

    if (nInput.value !== String(state.N)) nInput.value = String(state.N);
    gridBox.checked = state.showGrid;
    colorBox.checked = state.addColor;

    say(Core.describe(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  nInput.addEventListener("change", () => {
    state = Core.setN(state, nInput.value);
    render();
  });
  gridBox.addEventListener("change", () => {
    state = Core.setOption(state, "showGrid", gridBox.checked);
    render();
  });
  colorBox.addEventListener("change", () => {
    state = Core.setOption(state, "addColor", colorBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({
      N: state.N, showGrid: state.showGrid, addColor: state.addColor,
    });
    render();
  });

  board.onTheme(render);
  render();
})();
