"use strict";

/*
 * The page for Pyth Trip: drawing and input only; the arithmetic lives in
 * pyth-trip-core.js.
 *
 * The board is the applet's canvas: a unit circle about the origin O, the
 * fixed point P = (-1, 0), a line through P and a draggable dot, and the
 * right triangle from the circle's second point Q. Three dots can be dragged
 * (the dot on the line, the centre of the axes, and the point (1, 0) that sets
 * the scale); the "Snap to grid" box keeps the slope whole. Each dot is a
 * focusable button, so the arrow keys do everything a pointer can.
 */

(function () {
  const Core = PythTripCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const slateEl = document.getElementById("slate");
  const snapBox = document.getElementById("snapBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /** The line under the picture. A demo has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers are created in paint order: the grid, the picture, the marks, the
     labels, then the handles (so they are always on top). */
  const grid = board.layer("grid");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const text = board.layer("labels");
  const tops = board.layer("handles");

  const circle = board.circle(state.origin, state.scale, "circle", shapes);
  const slant = board.line(Core.fixedPoint(state), state.dot, "slant", shapes);
  const triangle = board.polygon([state.origin, state.origin, state.origin], "tri", shapes);
  const rightAngle = board.rightAngle(state.origin, state.origin, state.origin, 10, "right", marks);
  const qPoint = board.point(state.origin, "q-point", 5, marks);
  const pPoint = board.point(Core.fixedPoint(state), "fixed-point", 5, shapes);
  const legX = board.label(state.origin, "x", "leg-label", 0, 17, text);
  const legY = board.label(state.origin, "y", "leg-label", 9, 0, text);
  const pLabel = board.label(Core.fixedPoint(state), "(-1, 0)", "pt-label end", -8, 22, text);
  const uLabel = board.label(Core.unitPoint(state), "(1, 0)", "pt-label start", 8, 22, text);
  const oLabel = board.label(state.origin, "O", "pt-label end", -14, 20, text);

  /** Applies a move to the core, or says nothing when it is refused. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  /* Handles are made in the order they are painted, so the dot - the one
     that changes the slope - is last and wins when two of them overlap. */
  const originHandle = board.handle("O", state.origin, {
    r: 16, step: 4, shift: 20, cls: "geom-handle hit", layer: tops,
    label: "The centre of the axes. Drag it, or use the arrow keys, to move the grid.",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
    onMove: (p) => apply({ type: "origin", x: p.x, y: p.y }),
  });
  originHandle.node.id = "handle-origin";

  const unitHandle = board.handle("U", Core.unitPoint(state), {
    r: 16, step: 4, shift: 20, cls: "geom-handle unit-handle", layer: tops,
    label: "The point (1, 0). Drag it left or right, or use the arrow keys, to change the scale.",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
    onMove: (p) => apply({ type: "unit", x: p.x }),
  });
  unitHandle.node.id = "handle-unit";

  const dotHandle = board.handle("D", state.dot, {
    r: 16, step: 0, shift: 0, cls: "geom-handle hit", layer: tops,
    label: "The dot on the line. Drag it, or focus it and use the arrow keys, to change the slope.",
    describe: (p) => {
      const m = Core.toModel(state, p);
      return `at grid point (${m.x.toFixed(1)}, ${m.y.toFixed(1)})`;
    },
    onMove: (p) => {
      const m = Core.toModel(state, p);
      apply({ type: "dot", x: m.x, y: m.y });
    },
  });
  dotHandle.node.id = "handle-dot";

  /* Geom moves the dot by a fixed number of board units, but one arrow press
     should be one grid step when snapping (or one board unit when not), so the
     dot's own keys are handled here (its handle has step 0). */
  dotHandle.node.addEventListener("keydown", (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    const m = Core.toModel(state, state.dot);
    const step = (e.shiftKey ? 5 : 1) * (state.snap ? 1 : 1 / state.scale);
    apply({ type: "dot", x: m.x + dir[0] * step, y: m.y + dir[1] * step });
  });

  /** The grid and axes, redrawn whenever the centre or the scale changes. */
  function drawGrid() {
    board.clear(grid);
    const { origin, scale } = state;
    for (let x = origin.x % scale; x <= Core.BOARD.w; x += scale) {
      board.segment({ x, y: 0 }, { x, y: Core.BOARD.h }, "grid", grid);
    }
    for (let y = origin.y % scale; y <= Core.BOARD.h; y += scale) {
      board.segment({ x: 0, y }, { x: Core.BOARD.w, y }, "grid", grid);
    }
    board.segment({ x: 0, y: origin.y }, { x: Core.BOARD.w, y: origin.y }, "axis", grid);
    board.segment({ x: origin.x, y: 0 }, { x: origin.x, y: Core.BOARD.h }, "axis", grid);
  }

  /** The text slate: three titled blocks, as the applet's green box had. */
  function slateNodes(sections) {
    return sections.map((section) => {
      const box = document.createElement("section");
      const title = document.createElement("p");
      title.className = "slate-title";
      title.textContent = section.title;
      box.append(title);
      for (const line of section.lines) {
        const p = document.createElement("p");
        p.className = "eq";
        p.textContent = line;
        box.append(p);
      }
      return box;
    });
  }

  function render(note) {
    drawGrid();
    const P = Core.fixedPoint(state);
    const U = Core.unitPoint(state);
    const s = Core.solution(state);
    circle.set(state.origin, state.scale);
    slant.set(P, state.dot);
    pPoint.set(P, 5);
    qPoint.show(!s.degenerate);
    triangle.show(!s.degenerate);
    rightAngle.show(!s.degenerate);
    if (!s.degenerate) {
      const F = { x: state.origin.x + state.scale * s.q.x, y: state.origin.y };
      const Q = { x: F.x, y: state.origin.y - state.scale * s.q.y };
      triangle.set([state.origin, F, Q]);
      rightAngle.set(F, state.origin, Q, 10);
      qPoint.set(Q, 5);
      legX.set(Geom.midpoint(state.origin, F), "x");
      legY.set(Geom.midpoint(F, Q), "y");
    }
    dotHandle.set(state.dot);
    originHandle.set(state.origin);
    unitHandle.set(U);
    pLabel.set(P, "(-1, 0)");
    uLabel.set(U, "(1, 0)");
    oLabel.set(state.origin, "O");
    slateEl.replaceChildren(...slateNodes(Core.slate(state).sections));
    snapBox.checked = state.snap;
    say(note || Core.describe(state), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  snapBox.addEventListener("change", () => {
    apply({ type: "snap", value: snapBox.checked }, snapBox.checked ? "Snapped to the grid." : "The dot moves freely.");
  });
  resetBtn.addEventListener("click", () => apply({ type: "reset" }, "Back to the opening picture."));

  render();
})();
