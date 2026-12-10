"use strict";

/*
 * Two Pairs of Parallels in a Quadrilateral — drawing and input only.  The
 * geometry is in two-pairs-of-parallels-in-quadrilateral-core.js: four
 * draggable corners A, B, C, D; E where the line through A parallel to CD
 * meets BD; F where the line through D parallel to AB meets AC; and EF,
 * which stays parallel to BC.  AE and DF are drawn as whole lines clipped
 * to the board, EF likewise, BM and CM dashed, the diagonals AC and BD
 * extended to F and E when those points fall outside the segments (the
 * applet's three-point DrawLine), and the points E, F, G, H, M dotted.
 * Shapes are created once and only updated on a redraw, so a handle keeps
 * keyboard focus.
 */

(function () {
  const Core = TwoPairsOfParallelsInQuadrilateralCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    names: document.getElementById("names"),
    hint: document.getElementById("hint"),
  };

  let state = Core.start();

  /* Layers, back to front. */
  const back = board.layer("back");
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marksLayer = board.layer("marks");
  const dots = board.layer("dots");
  const namesLayer = board.layer("names");
  const top = board.layer("handles");

  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", guides);
  const diagAC = board.segment(state.A, state.C, "diag", guides);
  const diagBD = board.segment(state.B, state.D, "diag", guides);
  const auxBM = board.segment(state.B, state.M || state.C, "aux", back);
  const auxCM = board.segment(state.C, state.M || state.B, "aux", back);
  const lineAE = board.line(state.A, state.B, "construction", shapes);
  const lineDF = board.line(state.D, state.C, "construction", shapes);
  const lineEF = board.line(state.A, state.B, "claimed", shapes);

  const dotKeys = ["E", "F", "G", "H", "M"];
  const dotShapes = {};
  for (const key of dotKeys) dotShapes[key] = board.point(state.A, "marked-point", 4, dots);

  /* One set of nested arcs per hint angle, created once. */
  const hintArcs = Core.HINTS.map((hint) => {
    const arcs = [];
    for (let i = 0; i < hint.marks; i++) {
      arcs.push(board.angleArc(state.A, state.B, state.C, 16 + 6 * i, "angle-mark", marksLayer));
    }
    return { hint: hint, arcs: arcs };
  });

  const labelKeys = ["A", "B", "C", "D", "E", "F", "G", "H", "M"];
  const labelOffsets = {
    A: [8, -8], B: [-20, 6], C: [10, 6], D: [8, -8],
    E: [-6, -10], F: [8, -10], G: [-18, -6], H: [8, -8], M: [8, 14],
  };
  const labels = {};
  for (const key of labelKeys) {
    const [dx, dy] = labelOffsets[key];
    labels[key] = board.label(state.A, key, "point-label", dx, dy, namesLayer);
  }

  const handleOptions = {
    step: 5, shift: 15, r: 9, layer: top,
    clamp: (p) => Core.clamp(p),
    label: "Corner. Drag it, or focus it and use the arrow keys to move the quadrilateral.",
  };
  const handles = {};
  for (const key of ["A", "B", "C", "D"]) {
    handles[key] = board.handle(key, state[key], Object.assign({}, handleOptions, {
      label: `Corner ${key}. Drag it, or focus it and use the arrow keys to move the quadrilateral.`,
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    }));
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    for (const key of ["A", "B", "C", "D"]) handles[key].set(state[key]);

    if (!g) {
      quad.show(true).set([state.A, state.B, state.C, state.D]);
      diagAC.show(true).set(state.A, state.C);
      diagBD.show(true).set(state.B, state.D);
      auxBM.show(false);
      auxCM.show(false);
      lineAE.show(false);
      lineDF.show(false);
      lineEF.show(false);
      for (const key of dotKeys) dotShapes[key].show(false);
      for (const { arcs } of hintArcs) for (const arc of arcs) arc.show(false);
      for (const key of labelKeys) labels[key].show(state.options.names && "ABCD".includes(key));
      for (const key of ["A", "B", "C", "D"]) labels[key].set(state[key]);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) {
        window.Track.state({ A: state.A, B: state.B, C: state.C, D: state.D, options: state.options });
      }
      return;
    }

    quad.show(true).set([g.A, g.B, g.C, g.D]);
    diagAC.show(true).set(g.diagAC[0], g.diagAC[1]);
    diagBD.show(true).set(g.diagBD[0], g.diagBD[1]);

    lineAE.show(Core.dist(g.A, g.E) > 1e-9).set(g.A, g.E);
    lineDF.show(Core.dist(g.D, g.F) > 1e-9).set(g.D, g.F);
    lineEF.show(g.claims.efDefined).set(g.E, g.F);

    auxBM.show(!!g.M).set(g.B, g.M || g.B);
    auxCM.show(!!g.M).set(g.C, g.M || g.C);

    for (const key of dotKeys) {
      const p = g[key];
      dotShapes[key].show(!!p);
      if (p) dotShapes[key].set(p);
    }

    for (const key of labelKeys) {
      const p = g[key];
      labels[key].show(!!p && state.options.names && g.labelsVisible[key] !== false);
      if (p) labels[key].set(p);
    }

    const points = g;
    for (const { hint, arcs } of hintArcs) {
      const vertex = points[hint.vertex];
      const first = points[hint.p];
      const second = points[hint.q];
      const usable = state.options.hint && vertex && first && second
        && Core.dist(vertex, first) > 1e-9 && Core.dist(vertex, second) > 1e-9;
      for (let i = 0; i < arcs.length; i++) {
        arcs[i].show(!!usable);
        if (usable) arcs[i].set(vertex, first, second, 16 + 6 * i);
      }
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D,
        E: g.E, F: g.F, G: g.G, H: g.H, M: g.M, I: g.I,
        diagAC: g.diagAC, diagBD: g.diagBD, center: g.center,
        options: state.options, claims: g.claims, measures: g.measures,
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
    for (const key of Object.keys(boxes)) boxes[key].checked = state.options[key];
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
