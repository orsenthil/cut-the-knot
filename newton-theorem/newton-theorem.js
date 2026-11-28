"use strict";

/*
 * Newton's Theorem — drawing and input only.  The geometry lives in
 * newton-theorem-core.js: four draggable touch points on one circle, the four
 * tangents that wrap a quadrilateral around it, the two diagonals of that
 * quadrilateral, the midpoints of the diagonals and the red Newton line
 * through the circle's centre.  Shapes are made once and only updated on a
 * redraw, so a handle keeps keyboard focus.
 */

(function () {
  const Core = NewtonTheoremCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const tangentsLayer = board.layer("tangents");
  const quadLayer = board.layer("quadrilateral");
  const diagonalsLayer = board.layer("diagonals");
  const lineLayer = board.layer("newton-line");
  const marksLayer = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const keys = Core.NAMES;
  const incircle = board.circle(state.center, state.radius, "incircle", guides);
  const radii = keys.map(() => board.segment(state.center, state.A, "radius", guides));
  const tangentLines = keys.map(() => board.line(state.A, state.B, "tangent", tangentsLayer));
  const outer = board.polygon(keys.map((k) => state[k]), "quad", quadLayer);
  const diagonals = [
    board.segment(state.A, state.B, "diag", diagonalsLayer),
    board.segment(state.B, state.C, "diag", diagonalsLayer),
  ];
  const newton = board.segment(state.A, state.B, "newton", lineLayer);
  const vertexDots = keys.map(() => board.point(state.A, "vertex", 4, marksLayer));
  const midDots = [board.point(state.A, "midpoint", 5, marksLayer),
    board.point(state.A, "midpoint", 5, marksLayer)];
  const centreDot = board.point(state.center, "centre", 6, marksLayer);

  const offsets = { A: [-14, -8], B: [8, -8], C: [8, 16], D: [-14, 16] };
  const touchLabels = {};
  for (const key of keys) {
    touchLabels[key] = board.label(state[key], key, "point-label",
      offsets[key][0], offsets[key][1], labelsLayer);
  }
  const ELabel = board.label(state.A, "E", "point-label", 8, -8, labelsLayer);
  const FLabel = board.label(state.B, "F", "point-label", 8, -8, labelsLayer);
  const OLabel = board.label(state.center, "O", "point-label", -16, -8, labelsLayer);

  const handles = {};
  for (const key of keys) {
    handles[key] = board.handle(key, state[key], {
      r: 8, step: 4, shift: 12, layer: handlesLayer,
      clamp: (p) => Core.project(p, state.center, state.radius) || state[key],
      label: `Touch point ${key}. Drag it, or focus it and use the arrow keys to move it around the circle`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)} in the drawing`,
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
    for (const key of keys) handles[key].set(state[key]);

    if (!g) {
      incircle.show(false);
      for (const s of radii.concat(tangentLines, diagonals, [outer, newton],
        vertexDots, midDots, [centreDot])) s.show(false);
      for (const key of keys) touchLabels[key].show(false);
      for (const l of [ELabel, FLabel, OLabel]) l.show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    incircle.set(g.center, g.radius).show(true);
    for (let i = 0; i < keys.length; i++) {
      radii[i].set(g.center, state[keys[i]]).show(true);
      tangentLines[i].set(g.tangents[i][0], g.tangents[i][1]).show(true);
    }
    for (const key of keys) touchLabels[key].set(state[key]).show(true);

    const drawn = !g.degenerate;
    if (drawn) {
      outer.set(g.vertices).show(true);
      diagonals[0].set(g.vertices[0], g.vertices[2]).show(true);
      diagonals[1].set(g.vertices[1], g.vertices[3]).show(true);
      for (let i = 0; i < vertexDots.length; i++) {
        vertexDots[i].set(g.vertices[i]).show(true);
      }
      const showLine = !g.parallelogram;
      newton.set(g.E, g.F).show(showLine);
      midDots[0].set(g.E).show(showLine);
      midDots[1].set(g.F).show(showLine);
      ELabel.set(g.E).show(showLine);
      FLabel.set(g.F).show(showLine);
    } else {
      /* Parallel or coincident tangents leave no vertices to draw. */
      for (const s of [outer].concat(diagonals, vertexDots, [newton],
        midDots, [ELabel, FLabel])) s.show(false);
    }
    centreDot.set(g.center).show(drawn);
    OLabel.set(g.center).show(drawn);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        center: g.center, radius: g.radius, E: g.E, F: g.F,
        vertices: g.vertices, degenerate: g.degenerate,
        inscribed: g.inscribed, parallelogram: g.parallelogram,
        claims: g.claims, measures: g.measures,
      });
    }
  }

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
