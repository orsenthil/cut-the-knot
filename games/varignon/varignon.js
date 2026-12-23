"use strict";

/*
 * Varignon — drawing and input only.  The geometry lives in
 * varignon-core.js: four draggable corners A, B, C, D, the midpoints
 * E, F, G, H of the sides, the figure those midpoints make, and (when
 * the box is ticked) the diagonals AC and BD it runs parallel to.
 * Shapes are created once and only updated on a redraw, so a handle
 * keeps keyboard focus while it is being moved.
 */

(function () {
  const Core = VarignonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const diagonalsBox = document.getElementById("diagonals");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const middle = board.layer("varignon");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", guides);
  const diagonals = [
    board.segment(state.A, state.C, "diag", guides),
    board.segment(state.B, state.D, "diag", guides),
  ];
  const varignon = board.polygon([state.A, state.B, state.C, state.D], "varignon", middle);

  const midKeys = ["E", "F", "G", "H"];
  const midDots = midKeys.map(() => board.point(state.A, "midpoint", 4.5, dots));

  const cornerKeys = ["A", "B", "C", "D"];
  const labelKeys = cornerKeys.concat(midKeys);
  const labelPos = {
    A: [10, -8], B: [8, 16], C: [-16, 16], D: [8, -8],
    E: [8, -7], F: [8, 15], G: [-15, 15], H: [-15, -7],
  };
  const labelsFor = {};
  for (const key of labelKeys) {
    const off = labelPos[key];
    const cls = cornerKeys.includes(key) ? "point-label" : "mid-label";
    labelsFor[key] = board.label(state.A, key, cls, off[0], off[1], labels);
  }

  const handles = {};
  for (const key of cornerKeys) {
    handles[key] = board.handle(key, state[key], {
      step: 5, shift: 15, r: 9, layer: top,
      clamp: (p) => Core.clamp(p),
      label: `Corner ${key}. Drag it, or focus it and use the arrow keys to move the quadrilateral.`,
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    for (const key of cornerKeys) handles[key].set(state[key]);

    if (!g) {
      quad.show(false);
      varignon.show(false);
      for (const s of diagonals) s.show(false);
      for (const d of midDots) d.show(false);
      for (const key of labelKeys) labelsFor[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) {
        window.Track.state({ A: state.A, B: state.B, C: state.C, D: state.D, showDiagonals: state.options.showDiagonals });
      }
      return;
    }

    quad.show(true).set([g.A, g.B, g.C, g.D]);
    varignon.show(true).set([g.E, g.F, g.G, g.H]);

    diagonals[0].set(g.A, g.C);
    diagonals[1].set(g.B, g.D);
    for (const s of diagonals) s.show(state.options.showDiagonals);

    for (let i = 0; i < midKeys.length; i++) {
      midDots[i].set(g[midKeys[i]]);
      midDots[i].show(true);
    }
    for (const key of labelKeys) {
      labelsFor[key].set(g[key]);
      labelsFor[key].show(true);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D,
        E: g.E, F: g.F, G: g.G, H: g.H, O: g.O,
        kind: g.kind, showDiagonals: state.options.showDiagonals,
        claims: g.claims, measures: g.measures,
      });
    }
  }

  diagonalsBox.checked = state.options.showDiagonals;
  diagonalsBox.addEventListener("change", () => {
    state = Core.setOption(state, "showDiagonals", diagonalsBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    diagonalsBox.checked = state.options.showDiagonals;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
