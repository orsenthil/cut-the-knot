"use strict";

/*
 * The page for Pyth Lattice: drawing and input only. The triangle, the two
 * tessellations and every measurement come from pyth-lattice-core.js.
 *
 * The applet had two checkboxes, Triangle and Demonstration: press one to
 * edit a right triangle, the other to slide a tilted grid of c-squares over
 * the grid of a- and b-squares. Here they are two buttons with aria-pressed,
 * plus three focusable triangle corners and one focusable overlay handle.
 * Arrow keys move a handle, Shift takes bigger steps, and Reset is a new
 * convenience button. There is no win or loss: the picture counts as explored
 * once the player changes it or looks at both views.
 */

(function () {
  const Core = PythLatticeCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const modeButtons = [...document.querySelectorAll("[data-mode]")];
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    straight: board.layer("straight"),
    skewed: board.layer("skewed"),
    triangle: board.layer("triangle"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };
  const clampBoard = (p) => ({
    x: Math.max(14, Math.min(Core.WIDTH - 14, p.x)),
    y: Math.max(14, Math.min(Core.HEIGHT - 14, p.y)),
  });
  const panPoint = () => ({
    x: Core.CENTER.x + state.offset.x,
    y: Core.CENTER.y + state.offset.y,
  });

  let state = Core.start();

  /** The one place that writes status text and the record's 'done' marker. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Shapes are created once and re-set on every redraw, so keyboard focus on
  // a handle is never lost when the applet's construction is rebuilt.
  const aSquares = board.el("path", null, "a-square", layers.straight);
  const bSquares = board.el("path", null, "b-square", layers.straight);
  const gridA = board.el("path", null, "grid-line grid-hyp", layers.skewed);
  const gridB = board.el("path", null, "grid-line grid-perp", layers.skewed);
  const cSquare = board.polygon(state.triangle, "c-square", layers.skewed);
  const triangleShape = board.polygon(state.triangle, "tri-shape", layers.triangle);
  const rightAngle = board.rightAngle(state.triangle[1], state.triangle[0], state.triangle[2],
    10, "tri-right-angle", layers.triangle);
  const legLabels = [0, 1, 2].map(() => board.label(state.triangle[0], "", "tri-label", 0, 0, layers.labels));

  const handles = [0, 1, 2].map((i) => board.handle("ABC"[i], state.triangle[i], {
    r: 13,
    step: 2,
    shift: 5,
    layer: layers.handles,
    label: "Triangle corner " + "ABC"[i] + ". Drag it, or focus it and use the arrow keys to change the legs",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: clampBoard,
    onMove: (p) => {
      apply({ type: "vertex", index: i, point: p },
        "Corner " + "ABC"[i] + " moved. The applet rounds the pixel distances when you let go. {legs}");
      handles[i].set(state.triangle[i]);
    },
  }));

  const panHandle = board.handle("overlay", panPoint(), {
    r: 12,
    step: 4,
    shift: 5,
    cls: "overlay-handle",
    layer: layers.handles,
    label: "Overlay handle. Drag it, or focus it and use the arrow keys to slide the tilted square grid",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: clampBoard,
    onMove: (p) => {
      apply({ type: "pan", point: p },
        "The tilted grid slid by {offset} in board units. {lattice}");
      panHandle.set(panPoint());
    },
  });

  function rectsPath(rects) {
    return rects.map((r) => "M " + r.x + " " + r.y + " h " + r.w + " v " + r.h +
      " h " + -r.w + " Z").join(" ");
  }
  function linesPath(lines) {
    return lines.map((l) => "M " + l.x1 + " 0 L " + l.x2 + " " + Core.HEIGHT).join(" ");
  }

  function draw() {
    const demo = state.mode === "demo";
    const T = state.triangle;

    if (demo) {
      const straight = Core.straightVisibleTiles(state.a, state.b);
      aSquares.setAttribute("d", rectsPath(straight.tiles.map((t) => t.aSquare)));
      bSquares.setAttribute("d", rectsPath(straight.tiles.map((t) => t.bSquare)));
      const skewed = Core.skewedGrid(state.a, state.b, state.offset);
      gridA.setAttribute("d", linesPath(skewed.lines.filter((l) => l.family === "hypotenuse")));
      gridB.setAttribute("d", linesPath(skewed.lines.filter((l) => l.family === "perpendicular")));
      cSquare.set(skewed.square);
    }
    aSquares.style.display = bSquares.style.display = gridA.style.display =
      gridB.style.display = cSquare.node.style.display = demo ? "" : "none";

    triangleShape.show(!demo);
    rightAngle.show(!demo);
    handles.forEach((h, i) => {
      h.show(!demo);
      h.set(T[i]);
    });
    panHandle.show(demo);
    if (demo) panHandle.set(panPoint());

    if (!demo) {
      triangleShape.set(T);
      rightAngle.set(T[1], T[0], T[2], 10);
      const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      const spots = [mid(T[0], T[1]), mid(T[1], T[2]), mid(T[0], T[2])];
      const words = ["a = " + state.a, "b = " + state.b,
        "c ≈ " + Math.round(Math.hypot(state.a, state.b))];
      const shift = [[0, -10], [spots[1].x > Core.WIDTH - 70 ? -62 : 12, 0], [-12, -10]];
      legLabels.forEach((label, i) => label.set(spots[i], words[i], shift[i][0], shift[i][1]));
    }
    legLabels.forEach((label) => label.show(!demo));
  }

  function panWords() {
    const o = state.offset;
    return Math.abs(o.x) + (o.x >= 0 ? " right and " : " left and ") +
      Math.abs(o.y) + (o.y <= 0 ? " up" : " down");
  }

  function statusText(note) {
    if (note) {
      const q = Core.claims(state);
      return note
        .replace("{legs}", "a = " + q.a + ", b = " + q.b + ", c ≈ " + Math.round(q.c) +
          "; c² = " + q.a2 + " + " + q.b2 + " = " + q.c2 + ".")
        .replace("{offset}", panWords())
        .replace("{lattice}", " Both grids cover " + q.cellArea.toLocaleString() +
          " square units per cell, so the pieces can be put back as a² + b² or as c².");
    }
    if (state.mode === "triangle") {
      return "Triangle view: drag A, B or C (or use the arrow keys) to change the legs. " +
        "The applet rounds each leg to a whole pixel when you let go.";
    }
    return "Demonstration: the grid of a- and b-squares and the tilted grid of c-squares " +
      "share one lattice. Drag the overlay handle to slide one pattern over the other.";
  }

  /** Redraw, speak the result in words, and save the position for the record. */
  function render(note) {
    draw();
    for (const btn of modeButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.mode === state.mode));
    }
    say(statusText(note), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move would collapse a leg. Move the corner away from the right-angle corner.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const modeNotes = {
    triangle: "Triangle view: the applet shows only the right triangle and its three corners. {legs}",
    demo: "Demonstration: both square grids are superposed, one drawn over the other. {lattice}",
  };
  for (const btn of modeButtons) {
    btn.addEventListener("click", () =>
      apply({ type: "mode", value: btn.dataset.mode }, modeNotes[btn.dataset.mode]));
  }
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Reset: the legs are back to 50 and 90 and the overlay is centred. {legs}"));

  // SVG classes read the site's tokens; redrawing keeps the saved state and
  // the focus in step when the site's theme flips.
  board.onTheme(() => draw());
  render();
})();
