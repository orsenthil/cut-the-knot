"use strict";

/*
 * Straight Lines In Circle: the drawing and input; the geometry is in
 * straight-lines-in-circle-core.js. One SVG board (400 x 250, the applet's
 * canvas) holds the two lines, the triangle APB, the triangle AOB and six
 * handles: O, X, Y (the ends of the lines), A, B and P. Every move goes to
 * Core.drag, which either returns the new position or the old one, and the
 * handles are then put where the core says they are. The three check boxes
 * are the applet's "names", "hint" and "trace".
 */

(function () {
  const Core = StraightLinesInCircleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const traceBox = document.getElementById("trace");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let moves = 0;

  const back = board.layer("back");
  const guides = board.layer("guides");
  const marks = board.layer("marks");
  const names = board.layer("names");
  const top = board.layer("handles");

  const lineX = board.line(state.O, state.X, "ray", back);
  const lineY = board.line(state.O, state.Y, "ray", back);
  const trace = board.line(state.O, state.O, "trace", back);
  const circ = board.circle({ x: 200, y: 125 }, 50, "circum", back);
  const triAOB = board.polygon([state.O, state.A, state.B], "tri-o", guides);
  const triAPB = board.polygon([state.O, state.A, state.B], "tri-p", guides);
  const hintOP = board.segment(state.O, state.O, "hint-line", guides);
  const arcO = board.angleArc(state.O, state.A, state.B, 22, "angle-mark", marks);
  const arcB = board.angleArc(state.O, state.A, state.B, 22, "angle-mark", marks);
  const labels = {};
  for (const key of ["O", "P", "A", "B"]) labels[key] = board.label(state.O, key, "point-label", key === "O" ? -18 : -14, key === "O" ? 20 : -10, names);

  const opts = (label) => ({
    label, step: 5, shift: 15, r: 9, layer: top,
    onMove: (p, name) => {
      const next = Core.drag(state, name, p);
      if (next !== state) moves++;
      state = next;
      render();
    },
  });
  const handles = {
    O: board.handle("O", state.O, opts("Point O, where the two lines cross. Drag it, or use the arrow keys, to move the whole picture.")),
    X: board.handle("X", state.X, opts("Point X, the end of the first line. Drag it, or use the arrow keys, to turn that line.")),
    Y: board.handle("Y", state.Y, opts("Point Y, the end of the second line. Drag it, or use the arrow keys, to turn that line.")),
    A: board.handle("A", state.A, opts("Point A, on the first line. Drag it, or use the arrow keys, to slide the triangle.")),
    B: board.handle("B", state.B, opts("Point B, on the second line. Drag it, or use the arrow keys, to slide the triangle.")),
    P: board.handle("P", state.A, opts("Point P, the third corner. Drag it, or use the arrow keys, to change the triangle's shape.")),
  };
  for (const key of ["X", "Y", "O"]) handles[key].node.classList.add("handle-line");
  handles.P.node.classList.add("handle-p");

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    for (const key of ["O", "X", "Y", "A", "B", "P"]) handles[key].set(g[key]);

    lineX.set(g.O, g.X);
    lineY.set(g.O, g.Y);
    triAOB.set([g.O, g.A, g.B]);
    triAPB.set([g.A, g.P, g.B]);
    if (g.circle) circ.set(g.circle.c, g.circle.r);
    for (const key of ["O", "P", "A", "B"]) labels[key].set(g[key]);
    for (const key of Object.keys(labels)) labels[key].show(state.options.names);

    const far = Math.hypot(g.P.x - g.O.x, g.P.y - g.O.y) > 1;
    trace.set(g.O, far ? g.P : g.O).show(state.options.trace && far);
    circ.show(state.options.hint);
    hintOP.set(g.O, g.P).show(state.options.hint && !state.options.trace);
    // The hint's equal angles: POA at O and PBA at B stand on the same arc PA.
    arcO.set(g.O, g.P, g.A, 22).show(state.options.hint);
    arcB.set(g.B, g.P, g.A, 22).show(state.options.hint);

    say(Core.describe(state), moves > 0 ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        O: g.O, X: g.X, Y: g.Y, A: g.A, B: g.B, P: g.P, circle: g.circle,
        lengthAB: g.lengthAB, angleAOB: g.angleAOB, angleAPB: g.angleAPB,
        angAtA: state.angA, angAtB: state.angB, options: state.options,
      });
    }
  }

  function toggle(name, box) {
    box.addEventListener("change", () => {
      state = Core.setOption(state, name, box.checked);
      render();
    });
  }
  toggle("names", namesBox);
  toggle("hint", hintBox);
  toggle("trace", traceBox);
  resetBtn.addEventListener("click", () => {
    const options = state.options;
    state = Core.setOption(Core.start(), "names", options.names);
    state = Core.setOption(Core.setOption(state, "hint", options.hint), "trace", options.trace);
    moves = 0;
    render();
  });

  board.onTheme(render);
  render();
})();
