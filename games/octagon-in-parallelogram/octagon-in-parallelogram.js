"use strict";

/*
 * Octagon in Parallelogram — drawing and input only.  The geometry lives in
 * octagon-in-parallelogram-core.js: four draggable corners A,B,C,D of a
 * parallelogram, the midpoints M,N,P,Q of its sides, eight median segments and
 * the octagon X1...X8 they cut out.  Radio button 1 shades the 1/8 and 1/12
 * triangles, radio button 2 shades the 1/9 parallelogram plus its four
 * triangles; "Names" labels the points as on the original page.  Shapes are
 * made once and only updated on a redraw, so a handle keeps keyboard focus.
 */

(function () {
  const Core = OctagonInParallelogramCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const resetBtn = document.getElementById("resetBtn");
  const viewRadios = Array.from(document.querySelectorAll('input[name="view"]'));

  let state = Core.start();

  /* Layers, back to front. */
  const shading = board.layer("shading");
  const guides = board.layer("guides");
  const innerLines = board.layer("inner-lines");
  const octLayer = board.layer("octagon");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  /* Solution 1: four triangles of area 1/8 and four of area 1/12. */
  const eighth = Array.from({ length: 4 }, () => board.polygon([state.A], "fill-eighth", shading));
  const twelfth = Array.from({ length: 4 }, () => board.polygon([state.A], "fill-twelfth", shading));
  /* Solution 2: the inner parallelogram X1X3X5X7 and its four triangles. */
  const innerQuad = board.polygon([state.A], "fill-inner", shading);
  const innerTris = Array.from({ length: 4 }, () => board.polygon([state.A], "fill-inner-triangle", shading));
  const innerDiagonals = Array.from({ length: 2 }, () => board.segment(state.A, state.B, "inner-diag", innerLines));

  const outline = board.polygon([state.A, state.B, state.C, state.D], "para", guides);
  const guideLines = Array.from({ length: 12 }, () => board.segment(state.A, state.B, "guide", guides));
  const octagon = board.polygon([state.A], "octagon", octLayer);

  const midKeys = ["M", "N", "P", "Q"];
  const xKeys = ["X1", "X2", "X3", "X4", "X5", "X6", "X7", "X8"];
  const midDots = midKeys.map((key) => board.point(state.A, "mid-dot", 4, dots));
  const xDots = xKeys.map((key) => board.point(state.A, "x-dot", 3.5, dots));
  const oDot = board.point(state.A, "o-dot", 4.5, dots);

  const labelKeys = ["A", "B", "C", "D"].concat(midKeys, xKeys, ["O"]);
  const labelPos = {
    A: [-18, -8], B: [8, -8], C: [8, 17], D: [-18, 17],
    M: [-6, -8], N: [6, -8], P: [6, 16], Q: [-15, 16],
    O: [7, 18],
  };
  const labelsFor = {};
  for (const key of labelKeys) {
    const off = labelPos[key] || [5, -7];
    const cls = /^X/.test(key) ? "x-label" : "point-label";
    labelsFor[key] = board.label(state.A, key, cls, off[0], off[1], labels);
  }

  const handleOptions = {
    step: 5, shift: 15, r: 9, layer: top,
    clamp: (p) => Core.clamp(p),
    label: "Corner. Drag it, or focus it and use the arrow keys to move the parallelogram",
  };
  const handles = {};
  for (const key of ["A", "B", "C", "D"]) {
    handles[key] = board.handle(key, state[key], Object.assign({}, handleOptions, {
      label: `Corner ${key}. Drag it, or focus it and use the arrow keys to move the parallelogram`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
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
      for (const s of eighth.concat(twelfth, [innerQuad], innerTris, innerDiagonals,
        [outline], guideLines, [octagon], midDots, xDots, [oDot])) s.show(false);
      for (const key of labelKeys) labelsFor[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state({ A: state.A, B: state.B, C: state.C, D: state.D });
      return;
    }

    outline.show(true).set([g.A, g.B, g.C, g.D]);
    for (let i = 0; i < guideLines.length; i++) guideLines[i].set(g.lines[i][0], g.lines[i][1]);
    for (const s of guideLines) s.show(true);

    octagon.show(true).set(g.octagon);

    for (let i = 0; i < 4; i++) {
      eighth[i].set(g.tri8[i]).show(state.options.mode === 1);
      twelfth[i].set(g.tri12[i]).show(state.options.mode === 1);
      innerTris[i].set(g.inner.triangles[i]).show(state.options.mode === 2);
    }
    innerQuad.set(g.inner.quad).show(state.options.mode === 2);
    for (let i = 0; i < 2; i++) {
      innerDiagonals[i].set(g.inner.diagonals[i][0], g.inner.diagonals[i][1])
        .show(state.options.mode === 2);
    }

    for (let i = 0; i < 4; i++) midDots[i].set(g[midKeys[i]]).show(true);
    for (let i = 0; i < 8; i++) xDots[i].set(g.X[i]).show(true);
    oDot.set(g.O).show(state.options.mode === 2);

    for (const key of ["A", "B", "C", "D", "M", "N", "P", "Q"]) {
      labelsFor[key].set(g[key]);
      labelsFor[key].show(state.options.showNames);
    }
    for (let i = 0; i < 8; i++) {
      labelsFor[xKeys[i]].set(g.X[i]);
      labelsFor[xKeys[i]].show(state.options.showNames);
    }
    labelsFor.O.set(g.O);
    labelsFor.O.show(state.options.showNames && state.options.mode === 2);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D,
        M: g.M, N: g.N, P: g.P, Q: g.Q, O: g.O,
        X: g.X, mode: state.options.mode, showNames: state.options.showNames,
        ratio: g.ratio, claims: g.claims,
      });
    }
  }

  namesBox.checked = state.options.showNames;
  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "showNames", namesBox.checked);
    render();
  });
  for (const radio of viewRadios) {
    radio.checked = Number(radio.value) === state.options.mode;
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      state = Core.setOption(state, "mode", Number(radio.value));
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.options.showNames;
    for (const radio of viewRadios) radio.checked = Number(radio.value) === state.options.mode;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
