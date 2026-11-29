"use strict";

/*
 * Quadri Three Eq Sides — drawing and input only. The quadrilateral is kept
 * with BC = CD = AD by the DOM-free core: dragging A or C fixes D, dragging
 * B or D fixes C. E is the crossing of the dashed diagonals; when AE and BE
 * match, the equal pieces and the angle at E are marked, exactly as the
 * applet's DrawFinished does. Every SVG object is created once and only its
 * attributes are updated, so a handle keeps keyboard focus on a redraw.
 */

(function () {
  const Core = QuadriThreeEqSidesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    names: document.getElementById("names"),
    premise: document.getElementById("premise"),
  };

  let state = Core.start();

  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", shapes);
  const diagonals = [
    board.segment(state.A, state.C, "diagonal", guides),
    board.segment(state.B, state.D, "diagonal", guides),
  ];
  const eDot = board.point(state.A, "e-dot", 4, shapes);

  /* The premise checkbox marks the three equal sides, as ShowHint does. */
  const ticks = [];
  for (let i = 0; i < 6; i++) {
    ticks.push(board.segment(state.A, state.B, "side-tick", marks));
  }

  /* The finished picture marks AE and BE and the two angles at E. */
  const match = [
    board.segment(state.A, state.E || state.A, "match", marks),
    board.segment(state.B, state.E || state.A, "match", marks),
  ];
  const angleBEC = board.angleArc(state.A, state.B, state.C, 18, "angle", marks);
  const angleAED = board.angleArc(state.A, state.A, state.D, 26, "angle angle-sixty", marks);
  const angleLabel = board.label(state.A, "", "angle-label", 12, -10, labelsLayer);

  const labelKeys = ["A", "B", "C", "D", "E"];
  const labels = {};
  for (const key of labelKeys) {
    labels[key] = board.label(state.A, key, "point-label", 8, -8, labelsLayer);
  }

  const handleNames = ["A", "B", "C", "D"];
  const descriptions = {
    A: "Point A. Drag it, or focus it and use the arrow keys; D follows to keep the sides equal",
    B: "Point B. Drag it, or focus it and use the arrow keys; C follows to keep the sides equal",
    C: "Point C. Drag it, or focus it and use the arrow keys; D follows to keep the sides equal",
    D: "Point D. Drag it, or focus it and use the arrow keys; C follows to keep the sides equal",
  };
  const handles = {};
  for (const key of handleNames) {
    handles[key] = board.handle(key, state[key], {
      r: 9, step: 5, shift: 15, layer: handlesLayer,
      label: descriptions[key],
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

  /** Two short strokes across a side, for the applet's equal-length marks. */
  function setTick(shape, a, b, along, on) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const n = Math.hypot(dx, dy) || 1;
    const ux = dx / n, uy = dy / n;
    const mx = (a.x + b.x) / 2 + ux * along, my = (a.y + b.y) / 2 + uy * along;
    shape.show(on).set({ x: mx - uy * 5, y: my + ux * 5 },
      { x: mx + uy * 5, y: my - ux * 5 });
  }

  function render() {
    for (const key of handleNames) handles[key].set(state[key]);
    const g = Core.geometry(state);

    if (!g) {
      diagonals.forEach((s) => s.show(false));
      quad.show(false);
      eDot.show(false);
      ticks.concat(match).forEach((s) => s.show(false));
      angleBEC.show(false); angleAED.show(false); angleLabel.show(false);
      for (const key of labelKeys) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    quad.set([g.A, g.B, g.C, g.D]).show(!state.stopDraw);
    diagonals[0].set(g.A, g.C).show(!state.stopDraw);
    diagonals[1].set(g.B, g.D).show(!state.stopDraw);
    eDot.set(g.E).show(!state.stopDraw);

    const sides = [[g.A, g.D], [g.B, g.C], [g.C, g.D]];
    sides.forEach((pair, i) => {
      setTick(ticks[2 * i], pair[0], pair[1], -4, state.options.premise);
      setTick(ticks[2 * i + 1], pair[0], pair[1], 4, state.options.premise);
    });

    match[0].set(g.A, g.E).show(g.finished);
    match[1].set(g.B, g.E).show(g.finished);
    angleBEC.set(g.E, g.B, g.C, 18).show(g.finished);
    angleAED.set(g.E, g.A, g.D, 26).show(g.finished);
    angleLabel.set(g.E, `${Math.round(g.angleDeg)}°`, 12, -10).show(g.finished);

    for (const key of labelKeys) {
      labels[key].set(g[key]);
      labels[key].show(key === "E" ? g.finished : state.options.names);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // Board units, not pixels: the record and the tutor read this position.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D, E: g.E,
        lengths: g.lengths, gapAE: g.gapAE, gapCE: g.gapCE,
        finished: g.finished, angleDeg: g.angleDeg, claims: g.claims,
        options: state.options, stopDraw: g.stopDraw,
      });
    }
  }

  for (const key of Object.keys(boxes)) {
    boxes[key].checked = state.options[key];
    boxes[key].addEventListener("change", () => {
      state = Core.setOption(state, key, boxes[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // The SVG colours are CSS classes, so a theme flip changes nothing here;
  // redraw anyway to keep the shared hook and the described position current.
  board.onTheme(render);
  render();
})();
