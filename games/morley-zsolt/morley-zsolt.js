"use strict";

/*
 * Morley Zsolt — the drawing and the controls; all geometry is in
 * morley-zsolt-core.js. Three focusable corners sit in a 400x250 SVG. The six
 * step buttons walk through Kiss's backward proof: Morley triangle, equal
 * chords, trapezoid angles, a cyclic pentagon, three circles and back again.
 * Every mark is a Geom shape in a named layer, so a redraw never rebuilds a
 * handle and keyboard focus survives. Colours come from the site's tokens.
 */

(function () {
  const Core = MorleyZsoltCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const stepButtons = Array.from(document.querySelectorAll(".step-btn"));
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Back to front: circles, guides, trisectors, chords, triangle, dots. */
  const circleLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const sectorLayer = board.layer("sectors");
  const chordLayer = board.layer("chords");
  const trapLayer = board.layer("trapezoids");
  const triLayer = board.layer("triangle");
  const arcLayer = board.layer("angles");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const triEdges = [0, 1, 2].map(() =>
    board.segment(state.vertices[0], state.vertices[1], "tri-edge", triLayer));
  const morleyEdges = [0, 1, 2].map(() =>
    board.segment(state.vertices[0], state.vertices[1], "morley-edge", triLayer));
  const morleyDots = [0, 1, 2].map(() =>
    board.point(state.vertices[0], "morley-dot", 3.6, dotLayer));
  const sectors = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment(state.vertices[0], state.vertices[1], "sector", sectorLayer));
  const circles = [0, 1, 2].map(() =>
    board.circle(state.vertices[0], 1, "proof-circle", circleLayer));
  const circleDots = [0, 1, 2].map(() =>
    board.point(state.vertices[0], "circle-dot", 2.4, dotLayer));
  const chords = [0, 1, 2].map(() =>
    board.segment(state.vertices[0], state.vertices[1], "chord", chordLayer));
  const trapSides = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment(state.vertices[0], state.vertices[1], "trap-side", trapLayer));
  const crossDots = [0, 1, 2, 3, 4, 5].map(() =>
    board.point(state.vertices[0], "cross-dot", 3.1, dotLayer));
  const outerLines = [0, 1, 2].map(() =>
    board.line(state.vertices[0], state.vertices[1], "outer-line", guideLayer));
  const arcs = [0, 1, 2, 3, 4, 5].map(() =>
    board.angleArc(state.vertices[0], state.vertices[1], state.vertices[2], 17,
      "third-arc", arcLayer));
  const cornerLabels = ["A", "B", "C"].map((name) =>
    board.label(state.vertices[0], name, "point-label", -12, -10, labelLayer));
  const morleyLabels = ["A′", "B′", "C′"].map((name) =>
    board.label(state.vertices[0], name, "morley-label", 7, -4, labelLayer));

  const handles = ["A", "B", "C"].map((name, i) =>
    board.handle(name, state.vertices[i], {
      step: 6, shift: 18, r: 8, layer: handleLayer, cls: "geom-handle",
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys, to move the triangle.",
      clamp: (p) => ({
        x: Math.max(1, Math.min(state.width - 1, p.x)),
        y: Math.max(1, Math.min(state.height - 1, p.y)),
      }),
      onMove: (p) => {
        state = Core.moveVertex(state, i, p);
        render();
      },
    }));

  /** `#status` is how the player's record sees an illustration's position. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Never write a NaN into an SVG attribute: hide that shape instead. A
     circle can miss a side for a very skinny triangle (Java returns null). */
  function segment(shape, p, q, show) {
    if (show && Core.valid(p) && Core.valid(q)) shape.set(p, q).show(true);
    else shape.show(false);
  }
  function dot(shape, p, show) {
    if (show && Core.valid(p)) shape.set(p).show(true);
    else shape.show(false);
  }
  function longLine(shape, p, q, show) {
    if (show && Core.valid(p) && Core.valid(q)) shape.set(p, q).show(true);
    else shape.show(false);
  }

  function render() {
    const g = Core.compute(state);
    const step = state.step;

    stepButtons.forEach((btn, i) => {
      btn.setAttribute("aria-pressed", String(i === step));
      btn.classList.toggle("selected", i === step);
    });

    for (let i = 0; i < 3; i++) {
      const next = g.vertices[(i + 1) % 3];
      segment(triEdges[i], g.vertices[i], next, true);
      segment(morleyEdges[i], g.morleys[i], g.morleys[(i + 1) % 3], true);
      dot(morleyDots[i], g.morleys[i], true);
      if (Core.valid(g.morleys[i])) {
        morleyLabels[i].set(g.morleys[i], ["A′", "B′", "C′"][i], 7, -4).show(true);
      } else morleyLabels[i].show(false);
      if (Core.valid(g.vertices[i])) {
        cornerLabels[i].set(g.vertices[i], "ABC"[i], -12, -10).show(true);
      } else cornerLabels[i].show(false);
      handles[i].set(state.vertices[i]);

      const cc = g.circles[i];
      const showCircle = step === 4 && Core.valid(cc.c) && Number.isFinite(cc.r);
      if (showCircle) {
        circles[i].set(cc.c, cc.r).show(true);
        circleDots[i].set(cc.c).show(true);
      } else {
        circles[i].show(false);
        circleDots[i].show(false);
      }
      const chord = g.chords[i];
      segment(chords[i], chord.from, chord.to, step >= 1);
      segment(trapSides[2 * i], g.crosses[2 * i], g.morleys[i], step >= 1 && step <= 4);
      segment(trapSides[2 * i + 1], g.crosses[2 * i + 1], g.morleys[i], step >= 1 && step <= 4);
      const outer = g.outerLines[i];
      longLine(outerLines[i], outer[0], outer[1], step === 4);
    }

    for (let i = 0; i < 6; i++) {
      const [a, b] = g.sectors[i];
      segment(sectors[i], a, b, true);
      dot(crossDots[i], g.crosses[i], step >= 1);
      const v = g.vertices[Math.floor(i / 2)];
      const adjacent = i % 2 === 0 ? g.vertices[(Math.floor(i / 2) + 1) % 3]
        : g.vertices[(Math.floor(i / 2) + 2) % 3];
      const arcShape = arcs[i];
      if (step >= 2 && step <= 4 && Core.valid(v) && Core.valid(adjacent) && Core.valid(g.rays[i])) {
        arcShape.set(v, adjacent, g.rays[i], 17 + 5 * (i % 2)).show(true);
      } else arcShape.show(false);
    }

    say(Core.describe(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  stepButtons.forEach((btn, i) => {
    btn.addEventListener("click", () => {
      state = Core.setStep(state, i);
      render();
    });
  });

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // No colour is computed in JS: theme changes are pure CSS class changes,
  // but recompute once so a future theme-dependent measurement stays right.
  board.onTheme(() => render());

  render();
})();
