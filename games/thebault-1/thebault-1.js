"use strict";

/*
 * The page for Thebault 1: drawing and input only; the geometry is in
 * thebault-1-core.js. A 400 by 300 SVG board (with a little room around it for
 * the squares) holds parallelogram ABCD, four squares on its sides and the
 * quadrilateral EFGH through their centres. Drag A, B, C or D with a pointer,
 * or focus a handle and use the arrow keys (Shift makes a bigger step). The
 * select switches the page's outside/inside cases, the box shows both at once,
 * and the names box mirrors the applet's hidden-by-default labels. This is an
 * illustration with no win or loss: the status line reports what is true.
 */

(function () {
  const Core = Thebault1Core;
  const statusEl = document.getElementById("status");
  const sideSel = document.getElementById("sideSel");
  const bothBox = document.getElementById("bothBox");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const squaresLayer = board.layer("squares");
  const centreLayer = board.layer("centres");
  const paraLayer = board.layer("para");
  const hintsLayer = board.layer("hints");
  const textLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");
  const at = { x: 200, y: 150 };

  let state = Core.start();

  /**
   * Shows a line under the figure. `kind` is "win", "lose" or "done" and
   * tells the player's record that a play has ended; an illustration has no
   * ending, so no kind is ever passed here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const para = board.polygon([at, at, at, at], "para-edge", paraLayer);
  const centreShape = {
    out: board.polygon([at, at, at, at], "centre-out", centreLayer),
    in: board.polygon([at, at, at, at], "centre-in", centreLayer),
  };
  const squareShape = { out: [], in: [] };
  const rightAngle = { out: null, in: null };
  for (const side of ["out", "in"]) {
    for (let i = 0; i < 4; i++) squareShape[side].push(board.polygon([at, at, at, at], "square-" + side, squaresLayer));
    rightAngle[side] = board.rightAngle(at, at, at, 10, "right-angle", hintsLayer);
  }

  const label = {};
  for (const name of ["A", "B", "C", "D", "E", "F", "G", "H"]) {
    const offset = { A: [-18, -10], B: [8, -10], C: [8, 18], D: [-20, 18],
      E: [-18, -10], F: [8, -14], G: [10, 18], H: [-18, 18] }[name];
    label[name] = board.label(at, name, "point-label", offset[0], offset[1], textLayer);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 15,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys.",
      describe: (p) => "now at " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (p) => Core.clampPoint(p),
      onMove: (p) => {
        state = Core.move(state, name, p);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    para.set([f.A, f.B, f.C, f.D]);

    for (const side of ["out", "in"]) {
      const show = state.both || state.side === side;
      const fam = side === "in" ? f.inside : f.outside;
      for (let i = 0; i < 4; i++) squareShape[side][i].show(show).set(fam.squares[i].vertices);
      centreShape[side].show(show).set(fam.centres);
      rightAngle[side].show(show && f.valid).set(fam.H, f.D, f.A, 10);
    }

    const labelled = state.side === "in" && !state.both ? f.inside : f.outside;
    const spots = { A: f.A, B: f.B, C: f.C, D: f.D,
      E: labelled.E, F: labelled.F, G: labelled.G, H: labelled.H };
    for (const name in spots) {
      label[name].show(state.showNames && f.valid).set(spots[name], name);
    }

    for (const name of Core.NAMES) handles[name].set(state[name]);
    sideSel.value = state.side;
    bothBox.checked = state.both;
    namesBox.checked = state.showNames;

    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [node, key] of [[sideSel, "side"], [bothBox, "both"], [namesBox, "showNames"]]) {
    node.addEventListener("change", () => {
      const value = node.type === "checkbox" ? node.checked : node.value;
      state = Core.option(state, key, value);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    say("");
    render();
  });

  board.onTheme(render);
  render();
})();
