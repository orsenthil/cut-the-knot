"use strict";

/*
 * Sierpinski Tremas — the page. The construction and the addressing live in
 * sierpinski-tremas-core.js; this file only draws and takes input.
 *
 * An SVG holds the big triangle with three draggable corners (the applet's
 * MoveablePoint[]), the gasket drawn one <path> per level, and a label with
 * the address of the little triangle last clicked. The Steps control (0..8)
 * and the Colorful checkbox follow the applet's panel; clicking the picture
 * runs LocateSierpinski and reveals that triangle's address, as in the applet.
 */

(function () {
  const Core = SierpinskiTremasCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const stepsInput = document.getElementById("stepsInput");
  const colorBox = document.getElementById("colorBox");
  const minusBtn = document.getElementById("minusBtn");
  const plusBtn = document.getElementById("plusBtn");
  const newBtn = document.getElementById("newBtn");

  const view = board.viewBox;
  const insideBoard = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });

  let state = Core.start({});

  /**
   * The line under the game. `kind` is "done" once a triangle's address has
   * been revealed (an illustration has nothing to win or lose); those three
   * classes are also how the player's record learns that a play has ended.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers, bottom to top. Everything above the hit rect lets the pointer
     fall through to it; the corner handles sit on top and keep their clicks. */
  const hitLayer = board.layer("hit");
  const gasketLayer = board.layer("gasket");
  const outlineLayer = board.layer("outline");
  const marksLayer = board.layer("marks");
  const handleLayer = board.layer("handles");

  const hit = board.el("rect", {
    x: view.x, y: view.y, width: view.width, height: view.height,
  }, "board-hit", hitLayer);

  // One <path> per level, appended lv8 ... lv0 so the deepest level is painted
  // last, on top, exactly as the applet's recursive DrawSierpinski does.
  const gasket = [];
  for (let level = Core.PALETTE.length - 1; level >= 0; level--) {
    gasket[level] = board.el("path", null, "lv" + level, gasketLayer);
  }

  const sides = [
    board.segment(state.A, state.B, "tri-side", outlineLayer),
    board.segment(state.B, state.C, "tri-side", outlineLayer),
    board.segment(state.C, state.A, "tri-side", outlineLayer),
  ];
  const cornerLabels = [
    board.label(state.A, "1", "vlabel", -14, 4, marksLayer),
    board.label(state.B, "2", "vlabel", 8, 4, marksLayer),
    board.label(state.C, "3", "vlabel", 0, -8, marksLayer),
  ];
  const addressLabel = board.label(state.probe, "", "addr-label", 0, -10, marksLayer);
  const highlight = board.polygon([state.A, state.B, state.C], "reveal-outline", marksLayer);

  // Three draggable corners. Moving one clears any revealed address.
  const makeCorner = (name, p) => board.handle(name, p, {
    r: 9, step: 2, cls: "geom-handle", layer: handleLayer,
    label: "Corner " + name + " — drag it, or focus it and use the arrow keys to reshape the triangle",
    describe: (q) => `at ${Math.round(q.x)} across, ${Math.round(q.y)} down`,
    clamp: (q) => insideBoard(q),
    onMove: (q) => { state = Core.withPoint(state, name, q); render(); },
  });
  const corners = {
    A: makeCorner("A", state.A),
    B: makeCorner("B", state.B),
    C: makeCorner("C", state.C),
  };

  function render() {
    const groups = Core.drawGroups(state);
    for (let level = 0; level < Core.PALETTE.length; level++) {
      gasket[level].setAttribute("d", groups[level] || "");
    }
    sides[0].set(state.A, state.B);
    sides[1].set(state.B, state.C);
    sides[2].set(state.C, state.A);
    cornerLabels[0].set(state.A, "1");
    cornerLabels[1].set(state.B, "2");
    cornerLabels[2].set(state.C, "3");
    corners.A.set(state.A);
    corners.B.set(state.B);
    corners.C.set(state.C);

    // Show the address of the last clicked triangle, with the applet's "..." 
    // meaning "a common prefix for the gasket points lying inside it".
    if (state.address !== null) {
      const t = Core.triangleForPath(state, state.address);
      if (t) {
        highlight.set(t.v);
        highlight.show(true);
        addressLabel.set(Core.centroid(t), state.address + "\u2026");
        addressLabel.show(true);
      } else {
        highlight.show(false);
        addressLabel.show(false);
      }
    } else {
      highlight.show(false);
      addressLabel.show(false);
    }

    stepsInput.value = String(state.steps);
    colorBox.checked = state.colorful;

    if (state.address !== null) {
      say(`Address ${state.address}\u2026: this little triangle's name. Every point of the gasket inside it has an address starting with ${state.address}.`, "done");
    } else {
      say(Core.describe(state) + " Click a small triangle to reveal its address.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  // A click that is not on a handle reveals the deepest triangle under it.
  hit.addEventListener("click", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.reveal(state, p);
    render();
  });

  minusBtn.addEventListener("click", () => { state = Core.setSteps(state, state.steps - 1); render(); });
  plusBtn.addEventListener("click", () => { state = Core.setSteps(state, state.steps + 1); render(); });
  stepsInput.addEventListener("change", () => {
    const v = Number(stepsInput.value);
    state = Core.setSteps(state, Number.isFinite(v) ? v : state.steps);
    render();
  });
  colorBox.addEventListener("change", () => { state = Core.setColorful(state, colorBox.checked); render(); });
  newBtn.addEventListener("click", () => { state = Core.start({}); render(); });

  board.onTheme(render);
  render();
})();
