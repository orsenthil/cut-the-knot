"use strict";

/*
 * The page for Pappus Pyth: drawing and input only. The construction and the
 * four-step shear cycle live in pappus-pyth-core.js.
 *
 * Five focusable handles A, B, C, D and F change the triangle and the two
 * parallelograms. The Move button runs one shear at a time: stage 0 -> 1
 * slides each far edge along itself to the crossing H, 1 -> 2 slides it to
 * the parallelogram on the third side, and 2 -> 3 -> 0 slide both back.
 * Show names adds the applet's point labels. There is no win or loss: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = PappusPythCore;
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const moveBtn = document.getElementById("moveBtn");
  const namesBtn = document.getElementById("namesBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    paras: board.layer("paras"),
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let slideStart = 0;
  let lastStep = -1;

  /** Status line and the "done" marker for the record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const parallelogram = [0, 1].map((i) => board.polygon([],
    i === 0 ? "para para-one" : "para para-two", layers.paras));
  const edges = [
    board.line(state.A, state.B, "triangle-edge", layers.triangle),
    board.line(state.B, state.C, "triangle-edge", layers.triangle),
    board.line(state.C, state.A, "triangle-edge", layers.triangle),
  ];
  // The guide lines the applet draws dashed: the far edges through H, the
  // third-side split, the sides of the starting parallelograms, and (after
  // the first shear) A-U and B-V.
  const guides = Array.from({ length: 11 }, () =>
    board.line(state.A, state.B, "guide", layers.guides));

  const markedNames = ["H", "L", "M", "R", "S", "E", "G", "U", "V"];
  const marks = Object.fromEntries(markedNames.map((n) => [n,
    board.point(state.A, "marked-point", 4, layers.marks)]));

  const labelNames = ["A", "B", "C", "D", "F", "H", "L", "M", "R", "S", "E", "G", "U", "V"];
  const labels = Object.fromEntries(labelNames.map((n) => [n,
    board.label(state.A, n, "point-label", 7, -7, layers.labels)]));

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 3,
      shift: 5,
      cls: "geom-handle draggable-point",
      layer: layers.handles,
      label: `Point ${name}. Drag it, or focus it and use the arrow keys, to reshape the parallelograms.`,
      describe: (p) => `board position ${Math.round(p.x)}, ${Math.round(p.y)}`,
      clamp: (p) => Core.clampPoint(p, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Only finite points get marks; the applet hides NaN intersections. */
  function showMark(name, p, yes) {
    marks[name].set(p).show(yes && Core.finite(p));
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= state.width && p.y >= 0 && p.y <= state.height;
  }

  function drawGuides(g) {
    const pairs = [
      [g.D, g.H], [g.F, g.H], [g.A, g.L], [g.L, g.M], [g.M, g.B],
      [g.H, g.S], [g.A, g.D], [g.B, g.F], [g.L, g.M],
      [g.A, g.U], [g.B, g.V],
    ];
    pairs.forEach(([p, q], i) => {
      guides[i].set(p, q).show(Core.finite(p) && Core.finite(q) &&
        (i < 9 || state.stage !== 0));
    });
  }

  function draw() {
    const f = Core.frame(state);
    const g = f.g;
    const showE = Core.dist(g.H, g.E) > 10;
    const showG = Core.dist(g.H, g.G) > 10;

    parallelogram[0].set(f.one);
    parallelogram[1].set(f.two);
    edges[0].set(g.A, g.B);
    edges[1].set(g.B, g.C);
    edges[2].set(g.C, g.A);
    drawGuides(g);

    for (const name of ["H", "L", "M", "R", "S", "U", "V"]) showMark(name, g[name], true);
    showMark("E", g.E, state.stage === 0 && showE);
    showMark("G", g.G, state.stage === 0 && showG);

    for (const name of labelNames) {
      const p = g[name];
      const on = state.showNames && visible(p) &&
        !(name === "E" && (state.stage !== 0 || !showE)) &&
        !(name === "G" && (state.stage !== 0 || !showG));
      labels[name].set(p, name).show(on);
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);

    const signed = g.areaOne + g.areaTwo + g.areaThird;
    readoutEl.textContent = g.finite
      ? `${fmt(Math.abs(g.areaOne))} + ${fmt(Math.abs(g.areaTwo))} = ${fmt(Math.abs(g.areaThird))} square units on AB (signed sum ${fmt(signed)})`
      : "The two far edges are parallel here, so H has run off the picture.";

    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    moveBtn.disabled = state.running;
  }

  const fmt = (n) => (Math.abs(n) >= 1000 ? Math.round(n) : n.toFixed(1));

  function statusText() {
    const g = Core.compute(state);
    if (!g.finite) {
      return "The far edges are parallel while C sits on AB. Drag C off that line to bring back the crossing H.";
    }
    if (state.running) {
      const stage = state.stage;
      const word = stage === 1 ? "toward H" : stage === 2 ? "down onto side AB" :
        stage === 3 ? "back up to H" : "back to the starting parallelograms";
      return `Sliding the two parallelograms ${word}: frame ${state.step} of ${state.steps}.`;
    }
    const rest = [
      "Two parallelograms stand on sides AC and BC. Press Move to shear them.",
      "Step 1 of 4: each far edge now passes through the crossing H.",
      "Step 2 of 4: the two sheared parallelograms now stand on side AB.",
      "Step 3 of 4: back through H, the second half of the proof.",
    ][state.stage];
    const extra = state.showNames ? " Point names are shown." : "";
    return rest + extra + ` The areas still add to ${fmt(Math.abs(g.areaThird))} square units.`;
  }

  /** Redraw, speak what happened and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not available here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  function tick(now) {
    if (!state.running) return;
    const target = Math.floor((now - slideStart) / 20);
    let guard = 0;
    while (state.running && state.step < target && guard++ < 200) {
      state = Core.move(state, { type: "tick" });
    }
    render();
    if (state.running) requestAnimationFrame(tick);
  }

  function startSlide() {
    if (state.running) return;
    state = Core.move(state, { type: "move" });
    slideStart = performance.now();
    render();
    requestAnimationFrame(tick);
  }

  moveBtn.addEventListener("click", startSlide);
  namesBtn.addEventListener("click", () => apply({ type: "names" },
    state.showNames ? "Point names hidden." : "Point names are shown: A, B, C, D, F and the six crossings."));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Back to the opening picture, with the view you chose."));

  // Clicking empty space cancels a slide, as the applet's mousePressed() does
  // when it misses every draggable circle.
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".geom-handle")) return;
    if (state.running) apply({ type: "stop" }, "Slide stopped. Press Move to start it again.");
  });

  // The vectors are styled with site tokens, so a theme flip needs no new
  // colours; redrawing keeps the readout and the saved position in step.
  board.onTheme(() => render());
  render();
})();
