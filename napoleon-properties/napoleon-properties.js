"use strict";

/*
 * Napoleon Properties — the drawing and input only.  All geometry, the four
 * options and the page's claims live in napoleon-properties-core.js.
 *
 * The stage is one SVG: the reference triangle ABC, three equilateral tips on
 * its sides, and the Napoleon triangle joining their centres.  The four Show
 * boxes uncover the construction midpoints, the two sets of medians, Fermat's
 * point with its three lines and three circles, and the names of the points.
 * Every object is created once and only updated on a redraw, so a dragged
 * handle keeps keyboard focus.
 */

(function () {
  const Core = NapoleonPropertiesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const controls = {
    names: document.getElementById("names"),
    construction: document.getElementById("construction"),
    medians: document.getElementById("medians"),
    fermat: document.getElementById("fermat"),
  };
  const resetBtn = document.getElementById("resetBtn");
  let state = Core.start();

  /* Back to front, following the order of the applet's Draw(). */
  const fills = board.layer("fills");
  const guides = board.layer("guides");
  const circlesLayer = board.layer("circles");
  const constructionLayer = board.layer("construction");
  const mediansLayer = board.layer("medians");
  const ceviansLayer = board.layer("cevians");
  const baseLayer = board.layer("base");
  const dotsLayer = board.layer("dots");
  const textsLayer = board.layer("texts");
  const top = board.layer("handles");

  const napoleon = board.polygon([state.A, state.B, state.C], "napoleon-fill", fills);
  const smallSides = [0, 1, 2].map(() => [
    board.segment(state.A, state.B, "small-side", guides),
    board.segment(state.A, state.B, "small-side", guides),
  ]);
  const circles = [0, 1, 2].map(() => board.circle(state.A, 1, "fermat-circle", circlesLayer));
  const constructLines = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() =>
    board.segment(state.A, state.B, "construct-line", constructionLayer));
  const baseMedians = [0, 1, 2].map(() =>
    board.segment(state.A, state.B, "median", mediansLayer));
  const napMedians = [0, 1, 2].map(() =>
    board.segment(state.A, state.B, "median", mediansLayer));
  const cevians = [0, 1, 2].map(() =>
    board.line(state.A, state.B, "cevian", ceviansLayer));
  const base = board.polygon([state.A, state.B, state.C], "abc", baseLayer);

  const apexDots = [0, 1, 2].map(() => board.point(state.A, "apex-dot", 4, dotsLayer));
  const napDots = [0, 1, 2].map(() => board.point(state.A, "nap-dot", 4.5, dotsLayer));
  const midDots = [0, 1, 2].map(() => board.point(state.A, "mid-dot", 3, dotsLayer));
  const napMidDots = [0, 1, 2].map(() => board.point(state.A, "mid-dot", 3, dotsLayer));
  const centroidDot = board.point(state.A, "g-dot", 4.5, dotsLayer);
  const fermatDot = board.point(state.A, "f-dot", 5, dotsLayer);

  const labelKeys = ["A", "B", "C", "A″", "B″", "C″", "A′", "B′", "C′", "G"];
  const labels = {};
  for (const key of labelKeys) labels[key] = board.label(state.A, key, "point-label", 8, -8, textsLayer);

  const handle = (name) => board.handle(name, state[name], {
    step: 5, shift: 15, r: 9, layer: top,
    clamp: (p) => Core.clamp(p),
    label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle`,
    describe: (p) => `now at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, which) => {
      state = Core.move(state, which, p);
      render();
    },
  });
  const handles = { A: handle("A"), B: handle("B"), C: handle("C") };

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Push a label away from the middle of the picture so it stays readable. */
  function away(from, p, size) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const n = Math.hypot(dx, dy) || 1;
    return { x: (dx / n) * size, y: (dy / n) * size };
  }

  function showLabels(g, opts) {
    const V = [g.A, g.B, g.C];
    const tips = [g.Ap, g.Bp, g.Cp];
    const naps = [g.Aq, g.Bq, g.Cq];
    const tipNames = ["A″", "B″", "C″"];
    const napNames = ["A′", "B′", "C′"];
    const mid = { x: (g.A.x + g.B.x + g.C.x) / 3, y: (g.A.y + g.B.y + g.C.y) / 3 };
    for (let i = 0; i < 3; i++) {
      const a = away(mid, V[i], 14);
      labels["ABC"[i]].set(V[i], "ABC"[i], a.x - 4, a.y - 5);
      const b = away(mid, tips[i], 15);
      labels[tipNames[i]].set(tips[i], tipNames[i], b.x - 4, b.y - 5);
      const c = away(mid, naps[i], 15);
      labels[napNames[i]].set(naps[i], napNames[i], c.x - 4, c.y - 5);
    }
    labels.G.set(g.G, "G", 7, -6);
    for (const key of labelKeys) {
      const on = opts.names && (key !== "G" || opts.medians);
      labels[key].show(on);
    }
  }

  function render() {
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    const g = Core.geometry(state);
    if (!g) {
      napoleon.show(false);
      for (const line of [].concat(...smallSides, circles, constructLines,
        baseMedians, napMedians, cevians)) line.show(false);
      base.show(false);
      for (const dot of [...apexDots, ...napDots, ...midDots, ...napMidDots,
        centroidDot, fermatDot]) dot.show(false);
      for (const key of labelKeys) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    const o = state.options;
    napoleon.show(true).set([g.Aq, g.Bq, g.Cq]);
    const tips = [g.Ap, g.Bp, g.Cp];
    const naps = [g.Aq, g.Bq, g.Cq];
    const mids = [g.Am, g.Bm, g.Cm];
    const napMids = [g.Na, g.Nb, g.Nc];

    for (let i = 0; i < 3; i++) {
      smallSides[i][0].show(true).set(tips[i], [g.A, g.B, g.C][i]);
      smallSides[i][1].show(true).set(tips[i], [g.A, g.B, g.C][(i + 1) % 3]);
      apexDots[i].show(true).set(tips[i]);
      napDots[i].show(true).set(naps[i]);
      midDots[i].show(o.medians).set(mids[i]);
      napMidDots[i].show(o.medians).set(napMids[i]);
      baseMedians[i].show(o.medians).set([g.A, g.B, g.C][i], mids[i]);
      cevians[i].show(o.fermat).set([g.A, g.B, g.C][i], tips[i]);
      const cir = g.circles[i];
      circles[i].show(o.fermat && !!cir && cir.radius < 5 * Math.max(g.scale, 100));
      if (cir) circles[i].set(cir.centre, cir.radius);
    }
    /* The applet's Draw() calls the third Napoleon median Cq-Nb, not Cq-Nc;
     * the quirk is kept in the picture and explained under "Look for the math". */
    napMedians[0].show(o.medians).set(g.Aq, g.Na);
    napMedians[1].show(o.medians).set(g.Bq, g.Nb);
    napMedians[2].show(o.medians).set(g.Cq, g.Nb);
    centroidDot.show(o.medians).set(g.G);
    fermatDot.show(o.fermat && !!g.F).set(g.F || g.G);
    base.show(true).set([g.A, g.B, g.C]);

    /* The construction option joins each tip to the midpoints of the side it
     * stands on, then to the midpoint of the original side. */
    const halves = [
      [Core.midpoint(g.A, g.Cp), Core.midpoint(g.B, g.Cp), g.Cp, g.Cm],
      [Core.midpoint(g.B, g.Ap), Core.midpoint(g.C, g.Ap), g.Ap, g.Am],
      [Core.midpoint(g.C, g.Bp), Core.midpoint(g.A, g.Bp), g.Bp, g.Bm],
    ];
    const segments = [
      [g.A, halves[0][0]], [g.B, halves[0][0]], [halves[0][2], halves[0][3]],
      [g.B, halves[1][0]], [g.C, halves[1][0]], [halves[1][2], halves[1][3]],
      [g.C, halves[2][0]], [g.A, halves[2][0]], [halves[2][2], halves[2][3]],
    ];
    for (let i = 0; i < 9; i++) {
      constructLines[i].show(o.construction).set(segments[i][0], segments[i][1]);
    }
    showLabels(g, o);

    say(Core.describe(state), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    state.position = {
      A: g.A, B: g.B, C: g.C,
      tips: tips, centres: naps, G: g.G, F: g.F,
      options: Object.assign({}, o),
      measures: Object.assign({}, g.measures),
    };
    if (window.Track) window.Track.state(state);
  }

  function syncControls() {
    for (const key of Object.keys(controls)) controls[key].checked = state.options[key];
  }

  for (const key of Object.keys(controls)) {
    controls[key].addEventListener("change", () => {
      state = Core.setOption(state, key, controls[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    syncControls();
    render();
  });

  // SVG colours are CSS classes, but keep the shared redraw hook alive.
  board.onTheme(render);
  syncControls();
  render();
})();
