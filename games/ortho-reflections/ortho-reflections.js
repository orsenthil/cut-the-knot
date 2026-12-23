"use strict";

/*
 * The page for Reflections of a Line Through the Orthocenter: drawing and
 * input only; every construction is in ortho-reflections-core.js. The 400 by
 * 300 SVG board holds the triangle ABC, the orthocenter H, a movable point M
 * on the line through H, the circumcircle, the three altitude feet and their
 * reflections K, and the three reflected lines meeting at Q. Drag A, B, C or
 * M, or focus a dot and use the arrow keys (Shift for a bigger step). The two
 * checkboxes are the applet's "Show names" and "altitudes" switches.
 */

(function () {
  const Core = OrthoReflectionsCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const altitudesBox = document.getElementById("altitudesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const back = board.layer("back");
  const guides = board.layer("guides");
  const sidesLayer = board.layer("sides");
  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is a drawing, so only "done" is used once it has been explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* The objects are created once and then only updated, so a focused handle
     keeps its keyboard focus across a redraw. */
  const circum = board.circle({ x: 200, y: 150 }, 75, "circum", back);
  const sideLines = [
    board.segment(state.A, state.B, "side", sidesLayer),
    board.segment(state.B, state.C, "side", sidesLayer),
    board.segment(state.C, state.A, "side", sidesLayer),
  ];
  const givenLine = board.line(state.M, state.B, "given-line", linesLayer);
  const reflections = ["a", "b", "c"].map(() => board.line(state.A, state.B, "reflected", linesLayer));
  const mirrorRays = [];
  for (let i = 0; i < 6; i++) mirrorRays.push(board.segment(state.A, state.B, "mirror-ray", guides));
  const altitudes = ["a", "b", "c"].map(() => board.line(state.A, state.B, "altitude", guides));

  const feetDots = ["a", "b", "c"].map(() => board.point(state.A, "foot-dot", 3.2, dotsLayer));
  const kDots = ["a", "b", "c"].map(() => board.point(state.A, "k-dot", 4, dotsLayer));
  const hDot = board.point(state.A, "h-dot", 4, dotsLayer);
  const tDots = ["a", "b", "c"].map(() => board.point(state.A, "t-dot", 2.8, dotsLayer));
  const qDot = board.point(state.A, "q-dot", 6, dotsLayer);

  const labelKeys = ["A", "B", "C", "H", "M", "Q", "Ha", "Hb", "Hc", "Ka", "Kb", "Kc"];
  const labelText = {
    A: "A", B: "B", C: "C", H: "H", M: "M", Q: "Q",
    Ha: "Hₐ", Hb: "H_b", Hc: "H_c", Ka: "Kₐ", Kb: "K_b", Kc: "K_c",
  };
  const offsets = {
    A: [-14, -9], B: [-15, 17], C: [8, -7], H: [8, -9], M: [8, -7], Q: [9, 18],
    Ha: [7, 16], Hb: [-25, -8], Hc: [7, -8], Ka: [7, 17], Kb: [-26, -8], Kc: [7, -8],
  };
  const labels = {};
  for (const key of labelKeys) {
    labels[key] = board.label(state.A, labelText[key], "point-label",
      offsets[key][0], offsets[key][1], labelsLayer);
  }

  const clamp = (p) => Core.clampPoint(p);
  const onMove = (name) => (p) => {
    const next = Core.move(state, { type: "point", name, point: p });
    if (next) state = next;
    render();
  };
  const options = {
    step: 3, shift: 12, r: 9, layer: handlesLayer, clamp,
    cls: "geom-handle vertex-handle",
  };
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], Object.assign({}, options, {
      label: `Point ${name} of the triangle. Drag it, or focus it and use the arrow keys to move it.`,
      onMove: onMove(name),
    }));
  }
  handles.M = board.handle("M", state.M, Object.assign({}, options, {
    r: 8,
    cls: "geom-handle line-handle",
    label: "Point M on the moving line through the orthocenter. Drag it, or focus it and use the arrow keys to move the line.",
    onMove: onMove("M"),
  }));

  const shapes = [circum, givenLine, ...sideLines, ...reflections, ...mirrorRays,
    ...altitudes, ...feetDots, ...kDots, hDot, ...tDots, qDot];

  function render() {
    const g = Core.compute(state);
    if (g.degenerate) {
      for (const s of shapes) s.show(false);
      for (const key of labelKeys) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    circum.set(g.circle.c, g.circle.r).show(true);
    sideLines[0].set(g.A, g.B).show(true);
    sideLines[1].set(g.B, g.C).show(true);
    sideLines[2].set(g.C, g.A).show(true);
    givenLine.set(g.M, g.H).show(true);

    const at = { A: g.A, B: g.B, C: g.C, H: g.H, M: g.M, Q: g.Q };
    for (const key of ["a", "b", "c"]) {
      const side = g.sides[key];
      const i = ["a", "b", "c"].indexOf(key);
      reflections[i].set(side.T, side.K).show(finitePoint(side.K));
      mirrorRays[2 * i].set(side.T, side.P).show(finitePoint(side.T));
      mirrorRays[2 * i + 1].set(side.T, side.Q).show(finitePoint(side.T));
      altitudes[i].set(side.P, side.foot).show(state.altitudes && finitePoint(side.foot));
      feetDots[i].set(side.foot).show(true);
      kDots[i].set(side.K).show(true);
      tDots[i].set(side.T).show(finitePoint(side.T));
      at["H" + key] = side.foot;
      at["K" + key] = side.K;
    }
    hDot.set(g.H).show(true);
    qDot.set(g.Q).show(finitePoint(g.Q));

    for (const key of labelKeys) {
      const p = at[key];
      const visible = !!p && finitePoint(p) && (state.names || ["A", "B", "C", "M"].includes(key));
      labels[key].show(visible);
      if (visible) labels[key].set(p, labelText[key], offsets[key][0], offsets[key][1]);
    }

    for (const name of ["A", "B", "C", "M"]) handles[name].set(state[name]);
    namesBox.checked = state.names;
    altitudesBox.checked = state.altitudes;

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state({
      A: g.A, B: g.B, C: g.C, M: g.M, H: g.H, Q: g.Q,
      K: g.K, feet: g.feet, circle: g.circle,
      names: state.names, altitudes: state.altitudes,
    });
  }

  function finitePoint(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  for (const [box, key] of [[namesBox, "names"], [altitudesBox, "altitudes"]]) {
    box.addEventListener("change", () => {
      state = Core.move(state, { type: "option", key, value: box.checked }) || state;
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "reset" }) || state;
    render();
  });

  board.onTheme(render);
  render();
})();
