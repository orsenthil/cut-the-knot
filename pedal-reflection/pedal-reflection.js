"use strict";

/*
 * The page for Pedal Reflection: drawing and input only; all the geometry is
 * in pedal-reflection-core.js. A 360 by 240 SVG board holds the triangle ABC,
 * the feet of its three altitudes, the point P sliding on AB, and the red
 * six-leg path whose sides are parallel to the orthic triangle. Drag A, B, C
 * or P with a pointer, or focus a handle and move it with the arrow keys
 * (Shift for a bigger step). The two checkboxes are the applet's "Show orthic
 * triangle" and "Show altitudes".
 */

(function () {
  const Core = PedalReflectionCore;
  const statusEl = document.getElementById("status");
  const pedalBox = document.getElementById("pedalBox");
  const altitudesBox = document.getElementById("altitudesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guideLayer = board.layer("guides");
  const orthicLayer = board.layer("orthic");
  const altitudeLayer = board.layer("altitudes");
  const chainLayer = board.layer("chain");
  const triangleLayer = board.layer("triangle");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start();
  const O = { x: 0, y: 0 };

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is an illustration, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* All the objects are made once and only their attributes change, so a
     focused handle keeps its focus across a redraw. */
  const make = (count, cls, layer) =>
    Array.from({ length: count }, () => board.segment(O, O, cls, layer));
  const footLines = make(6, "foot-line", guideLayer);
  const guides = make(12, "chain-guide", guideLayer);
  const orthicSides = make(3, "orthic-side", orthicLayer);
  const altitudes = make(3, "altitude-line", altitudeLayer);
  const legs = make(6, "chain-leg", chainLayer);
  const sides = make(3, "tri-edge", triangleLayer);

  const labels = {};
  for (const name of ["A", "B", "C", "P"]) {
    labels[name] = board.label(O, name, "point-label", 7, -7, labelLayer);
  }

  const handleNames = ["A", "B", "C", "P"];
  const handles = {};
  for (const name of handleNames) {
    handles[name] = board.handle(name, state[name], {
      r: name === "P" ? 7 : 8,
      step: 2,
      shift: 10,
      cls: name === "P" ? "geom-handle point-handle" : "geom-handle vertex-handle",
      label: "Point " + name + (name === "P" ? " on side AB" : " of the triangle") +
        ". Drag it, or focus it and use the arrow keys.",
      clamp: (q) => Core.clampPoint(state, name, q) || state[name],
      onMove: (p) => {
        state = Core.move(state, name, p);
        render();
      },
      layer: handleLayer,
    });
  }

  /** Draw one segment, or hide it when an end is missing. */
  function show(obj, pair, on = true) {
    const ok = on && pair && pair[0] && pair[1] &&
      Number.isFinite(pair[0].x) && Number.isFinite(pair[1].x);
    obj.show(ok);
    if (ok) obj.set(pair[0], pair[1]);
  }

  function render() {
    const f = Core.compute(state);

    f.footLines.forEach((pair, i) => show(footLines[i], pair));
    f.guides.forEach((pair, i) => show(guides[i], pair));
    f.orthic.forEach((pair, i) => show(orthicSides[i], pair, state.showPedal));
    f.altitudes.forEach((pair, i) => show(altitudes[i], pair, state.showAltitudes));
    f.legs.forEach((pair, i) => show(legs[i], pair));
    show(sides[0], [f.A, f.B]);
    show(sides[1], [f.B, f.C]);
    show(sides[2], [f.C, f.A]);

    const at = { A: [f.A, -14, 16], B: [f.B, 8, 16], C: [f.C, 7, -9], P: [f.P, 9, -8] };
    for (const name in at) {
      const [p, dx, dy] = at[name];
      labels[name].set(p, name, dx, dy);
    }

    for (const name of handleNames) handles[name].set(state[name]);

    pedalBox.checked = state.showPedal;
    altitudesBox.checked = state.showAltitudes;

    say(Core.describe(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  pedalBox.addEventListener("change", () => {
    state = Core.option(state, "showPedal", pedalBox.checked);
    render();
  });
  altitudesBox.addEventListener("change", () => {
    state = Core.option(state, "showAltitudes", altitudesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
