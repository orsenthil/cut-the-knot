"use strict";

/*
 * The page for Parallelogram Identity: drawing and input only. Every point of
 * both dissections comes from parallelogram-identity-core.js. Four corner
 * handles move one vertex and its neighbour (keeping ABCD a parallelogram),
 * and a centre handle or a drag inside the shape slides the whole parallelogram
 * and shifts the second picture, just as the applet's MoveablePoly does. The
 * three checkboxes are the applet's "#1", "#2" and "colors". There is no win
 * or loss: the illustration counts as explored after the first change.
 */

(function () {
  const Core = ParallelogramIdentityCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const boxes = {
    show1: document.getElementById("show1"),
    show2: document.getElementById("show2"),
    showColors: document.getElementById("showColors"),
  };

  let state = Core.start();
  const g0 = Core.compute(state);

  const layers = {
    fills2: board.layer("fills2"),
    lines2: board.layer("lines2"),
    fills1: board.layer("fills1"),
    lines1: board.layer("lines1"),
    labels: board.layer("labels"),
    hit: board.layer("hit"),
    handles: board.layer("handles"),
  };

  // DrawII is painted before DrawI, so the first view lies on top, as in
  // ParallelogramIdentityCanvas.Draw().
  const fills2 = g0.fills2.map((piece) =>
    board.polygon(piece.points, "piece c" + piece.colour, layers.fills2));
  const squares2 = g0.secondSquares.map(() =>
    board.polygon([g0.A, g0.A, g0.A, g0.A], "second-line square-shape", layers.lines2));
  const lines2 = g0.secondLines.map(() =>
    board.segment(g0.A, g0.B, "second-line", layers.lines2));

  const fills1 = g0.fills1.map((piece) =>
    board.polygon(piece.points, "piece c" + piece.colour, layers.fills1));
  const para = board.polygon([g0.A, g0.B, g0.C, g0.D], "para-line", layers.lines1);
  const squares1 = g0.squares.map(() =>
    board.polygon([g0.A, g0.A, g0.A, g0.A], "first-line square-shape", layers.lines1));
  const outline = g0.outline.map(() =>
    board.segment(g0.A, g0.B, "first-line outline-line", layers.lines1));
  const diagonal = board.segment(g0.B, g0.D, "first-line diagonal-line", layers.lines1);

  const labelOffsets = { A: [-17, 19], B: [6, 19], C: [6, -9], D: [-17, -9] };
  const labels = {};
  for (const name of Core.CORNERS) {
    labels[name] = board.label(g0[name], name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  // A transparent copy of the parallelogram lets a pointer slide the whole
  // shape, like dragging MoveablePoly in the applet.
  const hit = board.polygon([g0.A, g0.B, g0.C, g0.D], "para-hit", layers.hit);

  const handles = {};
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, state[name], {
      r: 12, step: 5, shift: 5, layer: layers.handles,
      cls: "geom-handle corner-handle",
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys (Shift for bigger steps).`,
      describe: (p) => `at board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => {
        state = Core.movePoint(state, which, p);
        render();
      },
    });
  }
  handles.M = board.handle("M", Core.centre(state), {
    r: 12, step: 5, shift: 5, layer: layers.handles,
    cls: "geom-handle centre-handle",
    label: "Move whole parallelogram. Drag it, or focus it and use the arrow keys (Shift for bigger steps).",
    describe: (p) => `at board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => {
      const c = Core.centre(state);
      state = Core.moveShape(state, { x: p.x - c.x, y: p.y - c.y });
      render();
    },
  });

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    const g = Core.compute(state);

    fills2.forEach((shape, i) => {
      shape.set(g.fills2[i].points).show(state.show2 && state.showColors);
    });
    squares2.forEach((shape, i) => {
      shape.set(g.secondSquares[i]).show(state.show2);
    });
    lines2.forEach((shape, i) => {
      shape.set(g.secondLines[i][0], g.secondLines[i][1]).show(state.show2);
    });

    fills1.forEach((shape, i) => {
      shape.set(g.fills1[i].points).show(state.showColors);
    });
    para.set([g.A, g.B, g.C, g.D]);
    squares1.forEach((shape, i) => shape.set(g.squares[i]));
    outline.forEach((shape, i) => shape.set(g.outline[i][0], g.outline[i][1]));
    diagonal.set(g.diagonal[0], g.diagonal[1]).show(state.show2);

    board.root.classList.toggle("quiet-first", !state.show1);
    board.root.classList.toggle("second-blue", Math.hypot(state.V.x, state.V.y) < 1);

    for (const name of Core.CORNERS) {
      handles[name].set(state[name]);
      labels[name].set(state[name]);
    }
    handles.M.set(Core.centre(state));
    hit.set([g.A, g.B, g.C, g.D]);
    for (const key of Object.keys(boxes)) boxes[key].checked = state[key];
  }

  /** Redraw, speak the two totals and save the board-unit position for the tutor. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    const m = Core.measurements(state);
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        centre: Core.centre(state), V: state.V,
        show1: state.show1, show2: state.show2, showColors: state.showColors,
        sidesSquared: m.sides, diagonalsSquared: m.diagonals,
        moves: state.moves, result: Core.result(state),
      });
    }
  }

  for (const key of Object.keys(boxes)) {
    boxes[key].addEventListener("change", () => {
      state = Core.setOption(state, key, boxes[key].checked);
      render();
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  /* Pointer drag on the parallelogram itself, with coordinates mapped through
     the SVG transform so the board scales down on a phone. */
  let sliding = null;
  hit.node.addEventListener("pointerdown", (e) => {
    sliding = { at: board.toLocal(e.clientX, e.clientY) };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!sliding) return;
    const here = board.toLocal(e.clientX, e.clientY);
    state = Core.moveShape(state, {
      x: here.x - sliding.at.x, y: here.y - sliding.at.y,
    });
    sliding.at = here;
    render();
    e.preventDefault();
  });
  const stop = () => { sliding = null; };
  board.root.addEventListener("pointerup", stop);
  board.root.addEventListener("pointercancel", stop);
  board.root.addEventListener("lostpointercapture", stop);

  board.onTheme(draw);
  render();
})();
