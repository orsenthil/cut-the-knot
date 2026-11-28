"use strict";

/*
 * The page for Parahexagon: drawing and input only; the construction lives in
 * parahexagon-core.js. Six focusable corner handles drive the whole picture.
 * Hint and Cycle reproduce the applet's checkbox and seven-position button:
 * the first draws the opposite-corner lines and the two medians, the second
 * walks through the six consecutive-corner triangles and their centroids.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = ParahexagonCore;
  const statusEl = document.getElementById("status");
  const hintBtn = document.getElementById("hintBtn");
  const cycleBtn = document.getElementById("cycleBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    para: board.layer("para"),
    polygon: board.layer("polygon"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const diagonals = [0, 1, 2].map(() =>
    board.segment(state.P[0], state.P[3], "guide-diagonal", layers.guides));
  const medians = [0, 1].map(() =>
    board.segment(state.P[0], state.P[1], "guide-median", layers.guides));
  const triangleSides = [0, 1, 2, 3].map(() =>
    board.segment(state.P[0], state.P[1], "triangle-side", layers.triangle));
  const paraShape = board.polygon(state.P, "para-shape", layers.para);
  const outerShape = board.polygon(state.P, "outer-shape", layers.polygon);
  const indices = Array.from({ length: Core.N }, (_, i) => i);
  const centroidDots = indices.map(() => board.point(state.P[0], "centroid-dot", 4.5, layers.dots));
  const baryDot = board.point(state.P[0], "bary-dot", 6, layers.dots);

  const cornerOffsets = [[-17, -12], [-6, -16], [7, -12], [7, 20], [-4, 22], [-17, 20]];
  const cornerLabels = indices.map((i) =>
    board.label(state.P[i], Core.NAMES[i], "corner-label", cornerOffsets[i][0], cornerOffsets[i][1], layers.labels));
  const centroidLabels = indices.map((i) =>
    board.label(state.P[i], "Q" + (i + 1), "centroid-label", -10, -10, layers.labels));

  const handles = indices.map((i) => board.handle("P" + (i + 1), state.P[i], {
    r: 12,
    step: 3,
    shift: 5,
    layer: layers.handles,
    label: "Corner " + (i + 1) + ". Drag it, or focus it and use the arrow keys to move it",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => apply({ type: "point", index: i, point: p },
      "Corner " + (i + 1) + " moved. The six centres still make a parahexagon."),
  }));

  function draw() {
    const g = Core.compute(state);

    diagonals.forEach((d, i) => {
      const line = g.diagonals[i];
      d.set(line ? line.a : state.P[0], line ? line.b : state.P[1]).show(!!line);
    });
    medians.forEach((m, i) => {
      const line = g.medians[i];
      m.set(line ? line.a : state.P[0], line ? line.b : state.P[1]).show(!!line);
    });
    triangleSides.forEach((s, i) => {
      const side = g.triangle && g.triangle.sides[i];
      s.set(side ? side.a : state.P[0], side ? side.b : state.P[1]).show(!!side);
    });

    paraShape.set(g.Q);
    outerShape.set(state.P);
    centroidDots.forEach((dot, i) => dot.set(g.Q[i]));
    baryDot.set(g.marker ? g.marker.point : state.P[0])
      .show(!!g.marker && !g.marker.nan && Core.finite(g.marker.point));

    handles.forEach((h, i) => h.set(state.P[i]));
    cornerLabels.forEach((l, i) => l.set(state.P[i]));
    centroidLabels.forEach((l, i) => l.set(g.Q[i]).show(state.cycle > 0));
  }

  function statusText(note) {
    if (note) return note;
    if (state.cycle === 0) {
      return state.hint
        ? "Hint on: the red lines join opposite corners. Press Cycle to see how the triangle centres are found."
        : "Drag a corner. The blue hexagon joins the centres of six groups of three corners, and its opposite sides stay parallel and equal.";
    }
    const n = state.cycle - 1;
    const corners = [Core.NAMES[(n + Core.N - 1) % Core.N], Core.NAMES[n], Core.NAMES[(n + 1) % Core.N]];
    return "Cycle " + state.cycle + " of " + Core.CYCLES +
      ": triangle " + corners.join(", ") + " has its centre marked. " +
      (state.hint ? "The orange lines are its two medians, meeting at that centre." :
        "Press Hint to see the medians that locate that centre.");
  }

  function updateButtons() {
    hintBtn.setAttribute("aria-pressed", String(state.hint));
    cycleBtn.textContent = "Cycle " + state.cycle + " / " + Core.CYCLES;
    cycleBtn.setAttribute("aria-label", "Cycle " + state.cycle + " of " + Core.CYCLES +
      ". Press to show the next triangle, then wrap back to none.");
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(statusText(note), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move was not possible. Try a point inside the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  hintBtn.addEventListener("click", () => apply({ type: "hint" },
    state.hint ? "Hint off: only the two hexagons are shown."
      : "Hint on: red lines join opposite corners; orange lines follow the medians."));
  cycleBtn.addEventListener("click", () => apply({ type: "cycle" }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "A new random hexagon; the Hint and Cycle settings stay as they were."));

  // Classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
