"use strict";

/*
 * The page for Square Rectangle: drawing and input only; the geometry lives in
 * square-rectangle-core.js. The board is an SVG holding the square ABCD, the
 * slanted rectangle DEFU and the pieces both are cut into. The three blue dots
 * A, B and U slide along their line. The Colorful box is the applet's own, and
 * Reset puts the opening picture back.
 */

(function () {
  const Core = SquareRectangleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const colorBox = document.getElementById("colorBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const base = board.layer("base");
  const fills = board.layer("fills");
  const cuts = board.layer("cuts");
  const frame = board.layer("frame");
  const names = board.layer("names");
  const top = board.layer("handles");

  const v = Core.VIEW;
  board.segment({ x: v.x, y: Core.BASE }, { x: v.x + v.width, y: Core.BASE }, "ground", base);

  const origin = { x: 0, y: 0 };
  const square = board.polygon([origin, origin, origin], "square", frame);

  /* The label of each point and where it sits beside it. */
  const PLACES = {
    A: [-16, 32, "end"], B: [0, 34, "middle"], C: [10, -8, "start"], D: [-10, -8, "end"],
    E: [-10, 20, "end"], F: [-4, 28, "end"], U: [12, -12, "start"],
  };
  const labels = {};
  for (const key of Object.keys(PLACES)) {
    const [dx, dy, anchor] = PLACES[key];
    labels[key] = board.label({ x: 0, y: 0 }, key, "pt-label", dx, dy, names);
    labels[key].node.setAttribute("text-anchor", anchor);
  }

  const SPOKEN = {
    A: "Point A, the left corner of the square",
    B: "Point B, the right corner of the square",
    U: "Point U, the end of the slanted rectangle",
  };
  const handles = {};
  for (const key of ["A", "B", "U"]) {
    handles[key] = board.handle(key, { x: state[key.toLowerCase()], y: Core.BASE }, {
      r: 10, step: 1, shift: 10, layer: top, cls: "geom-handle",
      label: SPOKEN[key] + ". Drag it left or right, or use the left and right arrow keys",
      describe: (p) => `At ${Math.round(p.x)} along the line`,
      clamp: (p) => {
        const [lo, hi] = Core.range(state, key);
        return { x: Geom.clamp(Math.round(p.x), lo, hi), y: Core.BASE };
      },
      onMove: (p) => {
        state = Core.move(state, key, p.x);
        render();
      },
    });
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const f = Core.figure(state);

    board.clear(fills);
    board.clear(cuts);
    if (f.cut && state.colorful) {
      for (const piece of f.pieces) {
        if (piece.color === null) continue;
        const cls = "piece c" + (piece.color % Core.COLORS);
        board.polygon(piece.square, cls, fills);
        board.polygon(piece.rect, cls, fills);
      }
    }
    for (const line of f.lines) board.segment(line.p, line.q, line.kind, cuts);
    square.set([f.A, f.B, f.C, f.D]);

    for (const key of Object.keys(PLACES)) {
      const p = f[key];
      labels[key].show(!!p);
      if (p) labels[key].set(p);
    }
    for (const key of ["A", "B", "U"]) handles[key].set(f[key]);
    colorBox.checked = state.colorful;

    say(Core.status(state), state.explored ? "done" : null);

    if (window.Track) {
      window.Track.state({
        a: state.a, b: state.b, u: state.u,
        colorful: state.colorful, explored: state.explored, moves: state.moves,
        cut: f.cut,
        ratio: f.cut ? Math.round(f.ratio * 1000) / 1000 : null,
        pieces: f.cut ? f.pieces.length : 0,
      });
    }
  }

  colorBox.addEventListener("change", () => {
    state = Core.setColorful(state, colorBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start(state);
    render();
  });

  board.onTheme(render);
  render();
})();
