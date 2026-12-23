"use strict";

/*
 * The drawing and input for Two Segments In Arbelos. All the geometry is in
 * two-segments-in-arbelos-core.js; this file only puts the three arcs, the
 * twin circle S, the upright line through C and the two highlighted
 * segments AC and DE on an SVG board. C is the one draggable handle, held
 * on the baseline. The two checkboxes and Reset are drawing options: the
 * names, and the helping lines HT, GD and FM with their points G, H, M, T.
 */

(function () {
  const Core = TwoSegmentsInArbelosCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: the arbelos wash, the helping lines, the three
   * arcs and baseline, the twin circle, the highlighted segments, small
   * dots, names, then the handle. */
  const wash = board.layer("wash");
  const guides = board.layer("guides");
  const arcs = board.layer("arcs");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const washPath = board.el("path", null, "arbelos-fill", wash);
  const bigArc = board.arc({ x: 0, y: 0 }, 1, Math.PI, 2 * Math.PI, "arc arc-big", arcs);
  const leftArc = board.arc({ x: 0, y: 0 }, 1, Math.PI, 2 * Math.PI, "arc", arcs);
  const rightArc = board.arc({ x: 0, y: 0 }, 1, Math.PI, 2 * Math.PI, "arc", arcs);
  const baseline = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "baseline", arcs);
  const upright = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "upright", arcs);

  const hintLines = [
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint", guides), // H-T
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint", guides), // G-D
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint", guides), // F-M
  ];
  const twin = board.circle({ x: 0, y: 0 }, 1, "twin", shapes);
  const segDE = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "equal-seg", shapes);
  const segAC = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "equal-seg", shapes);

  const dotKeys = ["A", "B", "D", "E", "F"];
  const hintDotKeys = ["H", "M", "T", "G"];
  const dotByKey = {};
  for (const key of dotKeys) dotByKey[key] = board.point({ x: 0, y: 0 }, "dot dot-touch", 3.5, dots);
  for (const key of hintDotKeys) dotByKey[key] = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.5, dots);

  const labelOffsets = {
    A: [-4, 22], B: [5, 22], C: [12, 24],
    D: [8, -8], E: [-20, 16], F: [8, -10],
    G: [7, 34], H: [-16, 22], M: [7, 16], T: [8, -8],
  };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    labels[key] = board.label({ x: 0, y: 0 }, key, "point-label", labelOffsets[key][0], labelOffsets[key][1], names);
  }

  const handle = board.handle("C", state.C, {
    label: "Point C on the baseline. Drag it, or focus it and use the arrow keys.",
    r: 9, step: 5, shift: 15, layer: top,
    clamp: (q) => Core.project(q),
    describe: (p) => "on the baseline at x = " + Math.round(p.x),
    onMove: (p) => {
      state = Core.move(state, p);
      render();
    },
  });

  /** Only the three classes below tell the record that a play has ended. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The arbelos: big upper arc, then the right and left arcs back to A. */
  function arbelosPath(g) {
    return "M " + g.A.x + " " + g.A.y +
      " A " + g.R + " " + g.R + " 0 0 1 " + g.B.x + " " + g.B.y +
      " A " + g.b + " " + g.b + " 0 0 0 " + g.C.x + " " + g.C.y +
      " A " + g.a + " " + g.a + " 0 0 0 " + g.A.x + " " + g.A.y + " Z";
  }

  function render() {
    const g = Core.geometry(state);
    if (!g) {
      say("Drag C between A and B.");
      if (window.Track) window.Track.state(state);
      return;
    }

    handle.set(state.C);
    washPath.setAttribute("d", arbelosPath(g));
    bigArc.set(g.H, g.R, Math.PI, 2 * Math.PI);
    leftArc.set(g.K, g.a, Math.PI, 2 * Math.PI);
    rightArc.set(g.G, g.b, Math.PI, 2 * Math.PI);
    baseline.set(g.A, g.B);
    upright.set(g.C, g.E);
    twin.set(g.F, g.r);
    segDE.set(g.D, g.E);
    segAC.set(g.A, g.C);

    hintLines[0].set(g.H, g.T);
    hintLines[1].set(g.G, g.D);
    hintLines[2].set(g.F, g.M);
    for (const line of hintLines) line.show(state.hint);

    for (const key of dotKeys) dotByKey[key].set(g[key]);
    for (const key of hintDotKeys) {
      // G gets the slightly larger dot, as in the sketch this follows.
      dotByKey[key].set(g[key], key === "G" ? 4.5 : 3.5);
      dotByKey[key].show(state.hint);
    }

    for (const key of Object.keys(labels)) {
      labels[key].set(g[key]);
      labels[key].show(state.names && (!hintDotKeys.includes(key) || state.hint));
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, K: g.K, G: g.G, H: g.H,
        F: g.F, FLeft: g.FLeft, M: g.M, D: g.D, E: g.E, T: g.T,
        a: g.a, b: g.b, R: g.R, r: g.r, w: g.w, y: g.y,
        circles: g.circles, options: { names: state.names, hint: state.hint },
      });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setOption(state, "hint", hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
    render();
  });

  board.onTheme(render);
  render();
})();
