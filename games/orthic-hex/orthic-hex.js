"use strict";

/*
 * Orthic Hex: drawing and input only. The geometry is in orthic-hex-core.js.
 *
 * The stage is one SVG in the applet's canvas units, 550 by 400, cropped to
 * the stripe. It shows the six rolled copies of ABC (the original filled),
 * the blue segment from P to its image P', and - when "Show reflections" is
 * ticked - the green hexagon the segment folds into inside ABC. "Show
 * altitudes" adds the three altitude lines and the orthic triangle of ABC.
 * A, B, C and P are handles: drag them, or focus one and use the arrow keys.
 * Every shape is created once and only updated on a redraw, so a dragged
 * point keeps keyboard focus.
 */

(function () {
  const Core = OrthicHexCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const altBox = document.getElementById("altBox");
  const reflBox = document.getElementById("reflBox");
  const checkBtn = document.getElementById("checkBtn");

  let state = Core.start();
  let checked = false;

  /**
   * Shows a line under the picture. `kind` is "win", "lose" or "done" and is
   * how a play ends for the player's record: this is a demonstration, so the
   * only kind it ever uses is "done", once the fold has been checked.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Back to front. */
  const stripeLayer = board.layer("stripe");
  const altLayer = board.layer("altitudes");
  const lineLayer = board.layer("line");
  const foldLayer = board.layer("fold");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const O = { x: 0, y: 0 };
  const stripe = [];
  for (let i = 0; i < 6; i++) {
    stripe.push(board.polygon([O, O, O], i === 0 ? "tri-original" : "tri-copy", stripeLayer));
  }
  const pp = board.segment(O, O, "pp", lineLayer);
  const ppDots = [board.point(O, "pp-dot", 4, lineLayer), board.point(O, "pp-dot", 4, lineLayer)];
  const hexagon = board.polygon([O, O, O, O, O, O], "fold", foldLayer);
  const foldDots = [];
  for (let i = 0; i < 5; i++) foldDots.push(board.point(O, "fold-dot", 3.5, foldLayer));
  const altitudes = [];
  for (let i = 0; i < 3; i++) altitudes.push(board.segment(O, O, "altitude", altLayer));
  const orthicTri = board.polygon([O, O, O], "orthic", altLayer);

  const label = (text, cls) => board.label(O, text, "point-label " + (cls || ""), 0, 0, labelLayer);
  const names = { A: label("A"), B: label("B"), C: label("C"), P: label("P", "p-label"), P6: label("P′", "p6-label") };
  const offsets = { A: [9, 16], B: [-16, 18], C: [-4, -10], P: [-10, 14], P6: [8, -8] };

  const view = board.viewBox;
  const inView = (p) => ({
    x: Geom.clamp(p.x, view.x + 10, view.x + view.width - 10),
    y: Geom.clamp(p.y, view.y + 10, view.y + view.height - 10),
  });
  const corners = ["A", "B", "C"].map((name) =>
    board.handle(name, state[name], {
      r: 14, step: 4, shift: 16, layer: handleLayer, cls: "geom-handle vertex-handle", clamp: inView,
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move it`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => {
        state = Core.withCorner(state, name, p);
        checked = false;
        render();
      },
    }),
  );
  const hP = board.handle("P", Core.pointOnAB(state), {
    r: 13, step: 4, shift: 16, layer: handleLayer, cls: "geom-handle point-handle",
    label: "Point P on side AB. Drag along the side, or focus it and use the arrow keys",
    describe: () => `${Math.round(state.t * 100)} percent of the way from B to A`,
    clamp: (p) => Core.pointOnAB({ ...state, t: Core.fractionOf(state, p) }),
    onMove: (p) => {
      state = Core.withPoint(state, p);
      checked = false;
      render();
    },
  });

  function render() {
    const m = Core.compute(state);
    const f = m.fold;

    for (let i = 0; i < 6; i++) stripe[i].set([m.stripe[i].A, m.stripe[i].B, m.stripe[i].C]);
    pp.set(m.P, m.P6);
    ppDots[0].set(m.P);
    ppDots[1].set(m.P6);

    const folded = state.showReflections && f.valid;
    hexagon.set(f.valid ? f.verts : []).show(folded);
    for (let i = 0; i < 5; i++) foldDots[i].set(f.valid ? f.verts[i + 1] : O).show(folded);

    for (let i = 0; i < 3; i++) {
      altitudes[i].set(m.altitudes[i][0], m.altitudes[i][1]).show(state.showAltitudes);
    }
    orthicTri.set(m.orthic).show(state.showAltitudes);

    corners[0].set(m.A); corners[1].set(m.B); corners[2].set(m.C);
    hP.set(m.P);
    const at = { A: m.A, B: m.B, C: m.C, P: m.P, P6: m.P6 };
    for (const key of Object.keys(names)) {
      names[key].set({ x: at[key].x + offsets[key][0], y: at[key].y + offsets[key][1] });
    }

    altBox.checked = state.showAltitudes;
    reflBox.checked = state.showReflections;

    if (!f.valid) {
      say("The blue line leaves the six triangles: slide P until it stays inside them.", null);
    } else if (checked) {
      say("Folded: the line closes into a hexagon whose six corners lie on the sides of ABC.", "done");
    } else if (!state.showReflections) {
      say("The blue line stays inside the six triangles: tick Show reflections to see the hexagon.", null);
    } else {
      say("The blue line folds into the green hexagon: move P along AB and watch it change.", null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function reset() {
    state = Core.start();
    checked = false;
    render();
    hP.node.focus();
  }

  function toggle(name) {
    state = Core.withOption(state, name, !(name === "altitudes" ? state.showAltitudes : state.showReflections));
    render();
  }

  function checkFold() {
    checked = true;
    render();
  }

  newBtn.addEventListener("click", reset);
  altBox.addEventListener("change", () => toggle("altitudes"));
  reflBox.addEventListener("change", () => toggle("reflections"));
  checkBtn.addEventListener("click", checkFold);
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    else if (key === "a") toggle("altitudes");
    else if (key === "f") toggle("reflections");
    else if (key === "c") checkFold();
  });

  board.onTheme(render);
  render();
})();
