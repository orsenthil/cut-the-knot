"use strict";

/*
 * Wittenbauer — drawing and input only.  The geometry lives in
 * wittenbauer-core.js: four draggable corners A, B, C, D; eight marked
 * points, two on each side, which all share one setting T (dragging
 * any one of them slides T, and all eight follow); the parallelogram
 * enclosed by the lines through the pairs next to each corner; the
 * lines joining the four triangle centroids; and, once the setting is
 * within 0.01 of a third, the medians of triangles ABC and ADC with
 * diagonal AC.  A slider sets the same shared T directly.
 * Shapes are created once and only updated on a redraw, so a handle
 * keeps keyboard focus while it is being moved.
 */

(function () {
  const Core = WittenbauerCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("tSlider");
  const tOut = document.getElementById("tOut");
  const diagonalsBox = document.getElementById("diagonals");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const baryLayer = board.layer("barycentres");
  const inner = board.layer("inner");
  const reveal = board.layer("reveal");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", guides);
  const diagAC = board.segment(state.A, state.C, "diag", guides);
  const diagBD = board.segment(state.B, state.D, "diag", guides);
  const sideLines = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "ext-side", guides));
  const fullWLines = [0, 1, 2, 3].map(() => board.line(state.A, state.B, "wline-full", guides));

  const baryLines = [
    board.segment(state.A, state.B, "bary-line", baryLayer),
    board.segment(state.A, state.B, "bary-line", baryLayer),
  ];
  const centroidDots = [0, 1, 2, 3].map(() => board.point(state.A, "centroid", 4, dots));

  const wPoly = board.polygon([state.A, state.B, state.C, state.D], "witten", inner);
  const wDiags = [
    board.segment(state.A, state.C, "wdiag", inner),
    board.segment(state.A, state.C, "wdiag", inner),
  ];

  const medianSegs = [0, 1, 2, 3, 4, 5].map(() => board.segment(state.A, state.B, "median", reveal));
  const revealDiagAC = board.segment(state.A, state.C, "reveal-diag", reveal);

  const centreDot = board.point(state.A, "centre-w", 5, dots);
  const baryRing = board.circle(state.A, 7, "centre-b", dots);

  const cornerKeys = ["A", "B", "C", "D"];
  const labelPos = { A: [10, -8], B: [8, 16], C: [-16, 16], D: [8, -8] };
  const labelsFor = {};
  for (const key of cornerKeys) {
    const off = labelPos[key];
    labelsFor[key] = board.label(state.A, key, "point-label", off[0], off[1], labels);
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

  const divNames = {
    ABB: "on AB, near A", DAA: "on DA, near A",
    ABA: "on AB, near B", BCB: "on BC, near B",
    BCC: "on BC, near C", CDD: "on CD, near C",
    CDC: "on CD, near D", DAD: "on DA, near D",
  };
  const divHandles = {};
  for (const key of Core.DIV_KEYS) {
    divHandles[key] = board.handle(key, Core.divisionPoints(state.A, state.B, state.C, state.D, state.T)[key], {
      step: 1, shift: 5, r: 7, layer: top, cls: "div-handle",
      label: `Marked point ${divNames[key]}. Drag it along its side, or focus it and use the arrow keys; all eight marked points share one setting.`,
      describe: () => `${Math.round(state.T * 100)} percent along from its corner.`,
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  /** #status is how the player's record sees a finished setting. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);

    slider.value = String(Math.round(state.T * 1000));
    tOut.textContent = `${Math.round(state.T * 100)}%`;

    for (const key of cornerKeys) handles[key].set(state[key]);

    if (!g) {
      quad.show(false);
      wPoly.show(false);
      diagAC.show(false); diagBD.show(false);
      for (const s of sideLines) s.show(false);
      for (const s of fullWLines) s.show(false);
      for (const s of baryLines) s.show(false);
      for (const s of wDiags) s.show(false);
      for (const s of medianSegs) s.show(false);
      revealDiagAC.show(false);
      centreDot.show(false); baryRing.show(false);
      for (const d of centroidDots) d.show(false);
      for (const key of Core.DIV_KEYS) divHandles[key].show(false);
      for (const key of cornerKeys) labelsFor[key].show(false);
      say(Core.describe(state), Core.result(state) ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    for (const key of Core.DIV_KEYS) {
      divHandles[key].set(g[key]);
      divHandles[key].show(true);
    }

    quad.show(true).set([g.A, g.B, g.C, g.D]);

    diagAC.set(g.A, g.C);
    diagBD.set(g.B, g.D);
    diagAC.show(state.options.showDiagonals && !g.showMedians);
    diagBD.show(state.options.showDiagonals);

    const sidePairs = [[g.A, g.B], [g.B, g.C], [g.C, g.D], [g.D, g.A]];
    for (let i = 0; i < 4; i++) {
      sideLines[i].set(sidePairs[i][0], sidePairs[i][1]);
      sideLines[i].show(g.showExtendedSides);
    }
    const wPairs = [g.lines.atA, g.lines.atB, g.lines.atC, g.lines.atD];
    for (let i = 0; i < 4; i++) {
      fullWLines[i].set(wPairs[i][0], wPairs[i][1]);
      fullWLines[i].show(g.showFullWLines && g.hasW);
    }

    baryLines[0].set(g.M, g.N);
    baryLines[1].set(g.P, g.Q);
    for (const s of baryLines) s.show(true);
    const centKeys = ["M", "N", "P", "Q"];
    for (let i = 0; i < 4; i++) {
      centroidDots[i].set(g[centKeys[i]]);
      centroidDots[i].show(true);
    }

    if (g.hasW) {
      wPoly.show(true).set([g.X, g.Y, g.Z, g.W]);
      wDiags[0].set(g.X, g.Z);
      wDiags[1].set(g.Y, g.W);
      for (const s of wDiags) s.show(true);
      centreDot.set(g.centre).show(true);
    } else {
      wPoly.show(false);
      for (const s of wDiags) s.show(false);
      centreDot.show(false);
    }
    if (g.bary) baryRing.set(g.bary, 7).show(true);
    else baryRing.show(false);

    const meds = g.mediansABC.concat(g.mediansADC);
    for (let i = 0; i < meds.length; i++) {
      medianSegs[i].set(meds[i][0], meds[i][1]);
      medianSegs[i].show(g.showMedians);
    }
    revealDiagAC.set(g.A, g.C);
    revealDiagAC.show(g.showMedians);

    for (const key of cornerKeys) {
      labelsFor[key].set(g[key]);
      labelsFor[key].show(true);
    }

    say(Core.describe(state), Core.result(state) ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D, T: state.T,
        ABB: g.ABB, ABA: g.ABA, BCB: g.BCB, BCC: g.BCC,
        CDD: g.CDD, CDC: g.CDC, DAD: g.DAD, DAA: g.DAA,
        X: g.X, Y: g.Y, Z: g.Z, W: g.W,
        centre: g.centre, bary: g.bary, lamina: g.lamina,
        M: g.M, N: g.N, P: g.P, Q: g.Q,
        kind: g.kind, finished: g.finished,
        showDiagonals: state.options.showDiagonals,
        claims: g.claims,
      });
    }
  }

  slider.addEventListener("input", () => {
    state = Core.setT(state, Number(slider.value) / 1000);
    render();
  });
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
