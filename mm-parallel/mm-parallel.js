"use strict";

/*
 * MMParallel — drawing and input only.  The geometry is in
 * mm-parallel-core.js: A, B, C and D are the corners, E and F slide along the
 * lines AD and BC, and K = AF∩CE, H = BE∩DF.  The four side lines and the
 * four crossing segments are drawn once and updated in place, so a handle
 * keeps keyboard focus when the parallelogram adjustment moves another dot.
 */

(function () {
  const Core = MmParallelCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("showNames");
  const keepBox = document.getElementById("keepParallel");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const crossing = board.layer("crossing");
  const result = board.layer("result");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const top = board.layer("handles");

  /* The applet draws AD, BC, AB, CD and KH as whole lines, and BE, AF, CE,
   * DF as the four segments that locate H and K. */
  const sideKeys = ["AD", "BC", "AB", "CD"];
  const sides = {};
  for (const key of sideKeys) sides[key] = board.line(state.A, state.B, "side-line", guides);
  const segmentKeys = ["BE", "AF", "CE", "DF"];
  const segments = {};
  for (const key of segmentKeys) segments[key] = board.segment(state.A, state.B, "cevian", crossing);
  const khLine = board.line(state.A, state.B, "kh-line", result);
  const hDot = board.point(state.A, "cross-dot", 5, dots);
  const kDot = board.point(state.B, "cross-dot", 5, dots);

  const labelAt = {
    A: [-16, -9], B: [-16, 18], C: [10, 18], D: [10, -9],
    E: [10, -9], F: [10, 18], H: [10, -10], K: [-18, -10],
  };
  const labelKeys = Core.HANDLES.concat(["H", "K"]);
  const labelsFor = {};
  for (const key of labelKeys) {
    const off = labelAt[key];
    labelsFor[key] = board.label(state.A, key, "point-label", off[0], off[1], labelsLayer);
  }

  const handles = {};
  for (const key of Core.HANDLES) {
    const sliding = key === "E" || key === "F";
    handles[key] = board.handle(key, state[key], {
      step: 5, shift: 15, r: 9, layer: top,
      clamp: (p) => Core.clamp(p),
      label: sliding
        ? `Point ${key}. Drag it along its side line, or focus it and use the arrow keys.`
        : `Corner ${key}. Drag it, or focus it and use the arrow keys to move the quadrilateral.`,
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
    const g = Core.compute(state);
    for (const key of Core.HANDLES) handles[key].set(state[key]);
    for (const key of sideKeys) g.lines[key] && sides[key].set(g.lines[key][0], g.lines[key][1]);
    for (const key of segmentKeys) g.segments[key] && segments[key].set(g.segments[key][0], g.segments[key][1]);

    /* A coincident crossing leaves the applet without an HK line; hide it
     * instead of handing NaN coordinates to SVG. */
    const drawn = !!g && g.claims.wellDefined && Core.finite(g.KH[1]);
    khLine.show(drawn);
    hDot.show(drawn);
    kDot.show(drawn);
    if (drawn) {
      khLine.set(g.KH[0], g.KH[1]);
      hDot.set(g.H);
      kDot.set(g.K);
    }

    for (const key of Core.HANDLES) {
      labelsFor[key].set(state[key]);
      labelsFor[key].show(state.options.showNames);
    }
    for (const key of ["H", "K"]) {
      labelsFor[key].set(key === "H" ? (drawn ? g.H : state.A) : (drawn ? g.K : state.B));
      labelsFor[key].show(state.options.showNames && drawn);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D, E: state.E, F: state.F,
        H: drawn ? g.H : null, K: drawn ? g.K : null,
        options: state.options, claims: drawn ? g.claims : null,
      });
    }
  }

  namesBox.checked = state.options.showNames;
  keepBox.checked = state.options.keepParallel;
  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "showNames", namesBox.checked);
    render();
  });
  keepBox.addEventListener("change", () => {
    state = Core.setOption(state, "keepParallel", keepBox.checked);
    keepBox.checked = state.options.keepParallel;
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.options.showNames;
    keepBox.checked = state.options.keepParallel;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
