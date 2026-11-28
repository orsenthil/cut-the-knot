"use strict";

/*
 * The page for Para In Para Carpet: drawing and input only; every geometric
 * fact lives in para-in-para-carpet-core.js. Five focusable handles move the
 * four corners (sideways only, like the applet's Fix(2)) and the point M along
 * the diagonal BD. The red triangle A-F-E, the two blue triangles and the
 * optional pink hint line are redrawn from the core on every change. No SVG
 * object is rebuilt, so keyboard focus stays on the handle that moved.
 */

(function () {
  const Core = ParaInParaCarpetCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  const g0 = Core.compute(state);

  const fills = board.layer("fills");
  const inner = board.layer("inner");
  const frame = board.layer("frame");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const red = board.polygon([g0.A, g0.A, g0.A], "red-fill", fills);
  const blueN = board.polygon([g0.A, g0.A, g0.A], "blue-fill", fills);
  const blueP = board.polygon([g0.A, g0.A, g0.A], "blue-fill", fills);

  /* The four segments the applet hides when M leaves BD. */
  const cuts = [
    board.segment(g0.A, g0.A, "cut", inner),   // M-N
    board.segment(g0.A, g0.A, "cut", inner),   // M-P
    board.segment(g0.A, g0.A, "cut", inner),   // A-N
    board.segment(g0.A, g0.A, "cut", inner),   // A-P
  ];
  const outline = board.polygon([g0.A, g0.B, g0.C, g0.D], "outline", frame);
  const diagonal = board.segment(g0.B, g0.D, "diagonal", frame);
  const hint = board.segment(g0.A, g0.A, "hint-line", frame);

  const offsets = {
    A: [-17, 18], B: [7, 18], C: [7, -9], D: [-17, -9],
    M: [8, -8], N: [8, -8], P: [8, 17], E: [8, 17], F: [-18, -8],
  };
  const labelsFor = {};
  for (const name of Core.NAMES) {
    labelsFor[name] = board.label(g0.A, name, "point-label",
      offsets[name][0], offsets[name][1], labelsLayer);
  }

  const handles = {};
  for (const name of ["A", "B", "C", "D"]) {
    handles[name] = board.handle(name, state[name + "m"], {
      r: 13, step: 4, shift: 5, layer: handlesLayer,
      cls: "geom-handle corner-handle",
      label: `Corner ${name}. Drag it sideways, or focus it and use the left and right arrow keys.`,
      clamp: (q) => Core.pt(q.x, state[name + "m"].y),
      onMove: (p, which) => { state = Core.movePoint(state, which, p); render(); },
    });
  }
  handles.M = board.handle("M", Core.at(state.Bm, state.Dm, state.coef), {
    r: 13, step: 4, shift: 5, layer: handlesLayer,
    cls: "geom-handle m-handle",
    label: "Point M. Drag it along the diagonal BD, or focus it and use the arrow keys",
    describe: (p) => `at board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
    clamp: (q) => Core.clampPoint(q),
    onMove: (p) => { state = Core.movePoint(state, "M", p); render(); },
  });

  /** #status is how the record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** A name is suppressed when it would sit on top of another marked point. */
  const far = (p, q) => Core.dist(p, q) > 10;

  function render() {
    const g = Core.compute(state);
    const draw = !g.noDraw;

    red.set([g.A, g.F, g.E]).show(draw);
    blueN.set([g.B, g.E, g.N]).show(draw);
    blueP.set([g.D, g.F, g.P]).show(draw);

    cuts[0].set(g.M, g.N).show(draw);
    cuts[1].set(g.M, g.P).show(draw);
    cuts[2].set(g.A, g.N).show(draw);
    cuts[3].set(g.A, g.P).show(draw);
    outline.set([g.A, g.B, g.C, g.D]);
    diagonal.set(g.B, g.D);
    hint.set(g.A, g.M).show(state.showHint);

    for (const name of ["A", "B", "C", "D"]) handles[name].set(state[name + "m"]);
    handles.M.set(g.M);

    const showName = {
      A: true, B: true, C: true, D: true,
      M: far(g.B, g.M) && far(g.D, g.M),
      N: far(g.B, g.N) && far(g.C, g.N),
      P: far(g.D, g.P) && far(g.C, g.P),
      E: far(g.B, g.E) && far(g.D, g.E) && far(g.E, g.M),
      F: far(g.B, g.F) && far(g.D, g.F) && far(g.F, g.M),
    };
    const shown = g.noDraw ? ["A", "B", "C", "D", "M"] : Core.NAMES;
    for (const name of shown) {
      labelsFor[name].set(g[name]).show(state.showNames && showName[name]);
    }
    for (const name of Core.NAMES) {
      if (!shown.includes(name)) labelsFor[name].show(false);
    }

    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    say(Core.describe(state), Core.result(state));

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D, M: g.M,
        N: g.finiteAll ? g.N : null, P: g.finiteAll ? g.P : null,
        E: g.finiteAll ? g.E : null, F: g.finiteAll ? g.F : null,
        coef: state.coef, showNames: state.showNames, showHint: state.showHint,
        red: g.redTriangle, blueN: g.blueN, blueP: g.blueP, blue: g.blue,
        noDraw: g.noDraw,
      });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "showNames", namesBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setOption(state, "showHint", hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours come from CSS classes, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(render);
  render();
})();
