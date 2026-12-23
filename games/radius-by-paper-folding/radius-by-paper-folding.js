"use strict";

/*
 * The page for Radius of a Circle by Paper Folding. All geometry is in
 * radius-by-paper-folding-core.js; this file only draws it and takes input.
 *
 * Two handles work like the applet's two draggable points: X slides along the
 * right edge BC and O slides along the diagonal AC, changing the circle's
 * radius. The crease AT, the folded flap XN and the little triangle NMP are
 * redrawn from the core. The applet's "names" and "hint" checkboxes become
 * buttons. The half-pixel tangency highlight is the illustration's only end
 * state: it marks the diagram as explored, with no win or loss.
 */

(function () {
  const Core = RadiusByPaperFoldingCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");

  const ORIGIN = { x: 80, y: 45 };
  const SIDE = Core.SIDE;
  const at = (p) => ({ x: ORIGIN.x + SIDE * p.x, y: ORIGIN.y + SIDE * p.y });
  const toUnit = (p) => ({ x: (p.x - ORIGIN.x) / SIDE, y: (p.y - ORIGIN.y) / SIDE });
  const fmt = (v) => (Number.isFinite(v) ? (v * SIDE).toFixed(1) : "—");

  let state = Core.start();

  const paperLayer = board.layer("paper");
  const linesLayer = board.layer("lines");
  const hintLayer = board.layer("hint");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const initial = Core.compute(state, SIDE).points;
  const paper = board.polygon([], "paper", paperLayer);
  const baseLines = Core.compute(state, SIDE).lines.map(() => board.line(initial.A, initial.B, "fold-line", linesLayer));
  const fatLines = [board.segment(initial.P, initial.N, "fat-line", linesLayer),
    board.segment(initial.O, initial.R, "fat-line", linesLayer)];
  const circle = board.circle(initial.O, 1, "corner-circle", linesLayer);
  const hintCircle = board.circle(initial.A, SIDE - 1, "hint-circle", hintLayer);
  const hintSegments = [board.segment(initial.D, initial.M, "hint-line", hintLayer),
    board.segment(initial.N, initial.M, "hint-line", hintLayer),
    board.segment(initial.A, initial.T, "hint-line alt", hintLayer),
    board.segment(initial.X, initial.T, "hint-line alt", hintLayer)];
  const hintDot = board.point(initial.K, "hint-dot", 5, hintLayer);

  const labelOffsets = {
    A: [-17, 21], B: [8, 21], C: [8, -8], D: [-17, -8],
    M: [-8, 19], O: [7, -9], N: [-17, -9], P: [7, -9],
    X: [9, -3], T: [-8, 21], K: [8, -9],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(initial.A, name, "glabel",
      labelOffsets[name][0], labelOffsets[name][1], labelsLayer);
  }

  /** Say what the diagram shows. "done" marks an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.compute(state, SIDE);
    const p = {};
    for (const name of Object.keys(g.points)) p[name] = at(g.points[name]);
    paper.set([p.A, p.B, p.C, p.D]);

    for (let i = 0; i < baseLines.length; i++) {
      const [u, v] = g.lines[i];
      baseLines[i].set(at(u), at(v));
    }
    for (let i = 0; i < fatLines.length; i++) {
      const [u, v] = g.fatLines[i] || [p.P, p.N];
      fatLines[i].set(at(u), at(v));
      fatLines[i].show(g.emphasize);
    }
    circle.set(p.O, g.circle.radius * SIDE);

    hintCircle.set(p.A, SIDE - 1);
    hintCircle.show(state.showHint);
    const hintPairs = [[p.D, p.M], [p.N, p.M], [p.A, p.T], [p.X, p.T]];
    for (let i = 0; i < hintSegments.length; i++) {
      hintSegments[i].set(hintPairs[i][0], hintPairs[i][1]);
      hintSegments[i].show(state.showHint);
    }
    hintDot.set(p.K);
    hintDot.show(state.showHint);

    for (const name of Object.keys(labels)) {
      labels[name].set(p[name], undefined, labelOffsets[name][0], labelOffsets[name][1]);
      labels[name].show(state.showNames || state.showHint && name === "K");
    }

    handles.X.set(p.X);
    handles.O.set(p.O);

    if (g.emphasize) {
      say(`The folded edge just touches the circle. The flap NP is ${fmt(g.measure.np)} units long — exactly the radius.`, "done");
    } else {
      say(`Circle radius ${fmt(g.circle.radius)}; flap NP ${fmt(g.measure.np)}. Move X or O until the fold just touches the circle.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({
      X: p.X, O: p.O, k: state.k, r: state.r,
      showNames: state.showNames, showHint: state.showHint,
    });
  }

  function move(name, q) {
    state = Core.withPoint(state, name, toUnit(q));
    render();
  }

  const clampX = (q) => ({
    x: ORIGIN.x + SIDE,
    y: Geom.clamp(q.y, ORIGIN.y, ORIGIN.y + SIDE - 1),
  });
  const clampO = (q) => {
    const u = ((ORIGIN.x + SIDE - q.x) + (q.y - ORIGIN.y)) / (2 * SIDE);
    return at({ x: 1 - Geom.clamp(u, 0, Core.R_MAX), y: Geom.clamp(u, 0, Core.R_MAX) });
  };
  const handleOptions = (name, clamp) => ({
    r: 7, step: 2, shift: 10, layer: handlesLayer, clamp,
    label: name === "X"
      ? "Point X on the right edge. Drag it, or focus it and use the arrow keys to slide it along the edge"
      : "Centre O on the diagonal. Drag it, or focus it and use the arrow keys to change the circle's radius",
    describe: (q) => (name === "X"
      ? `at ${Math.round((ORIGIN.y + SIDE - q.y) / SIDE * 100)} percent up the edge`
      : `radius ${fmt((q.y - ORIGIN.y) / SIDE)} units`),
    onMove: (q) => move(name, q),
  });

  const handles = {
    X: board.handle("X", at(initial.X), handleOptions("X", clampX)),
    O: board.handle("O", at(initial.O), handleOptions("O", clampO)),
  };

  function toggle(name, btn, onText, offText) {
    state = Core.withOption(state, name, !state[name]);
    btn.setAttribute("aria-pressed", String(state[name]));
    btn.textContent = state[name] ? onText : offText;
    render();
  }

  function reset() {
    state = Core.start({ showNames: state.showNames, showHint: state.showHint });
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    hintBtn.setAttribute("aria-pressed", String(state.showHint));
    namesBtn.textContent = state.showNames ? "Hide names" : "Show names";
    hintBtn.textContent = state.showHint ? "Hide hint" : "Show hint";
    render();
    handles.X.node.focus();
  }

  resetBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", () => toggle("showNames", namesBtn, "Hide names", "Show names"));
  hintBtn.addEventListener("click", () => toggle("showHint", hintBtn, "Hide hint", "Show hint"));
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "n" || e.key === "N") namesBtn.click();
    if (e.key === "h" || e.key === "H") hintBtn.click();
  });

  board.onTheme(render);
  render();
})();
