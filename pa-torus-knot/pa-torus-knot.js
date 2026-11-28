"use strict";

/*
 * The page for Knots on a Torus: drawing and input only. The construction,
 * its applet defaults and its bounds live in pa-torus-knot-core.js.
 *
 * A 31 x 19 mesh stands for the torus; its U/Z sampled polygon is drawn as a
 * rainbow curve (the applet colours vertices by hue) with an optional tube
 * underneath it. Two focusable slider handles turn and tilt the camera; they
 * change only the view, never the curve. There is no win or loss: the picture
 * counts as explored after the first change.
 */

(function () {
  const Core = PaTorusKnotCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    mesh: board.layer("mesh"),
    faces: board.layer("faces"),
    tracks: board.layer("tracks"),
    tube: board.layer("tube"),
    knot: board.layer("knot"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Fixed elements, updated in place so keyboard focus on a handle survives. */
  const rows = [];
  for (let j = 0; j < Core.TORUS_V; j++) rows.push(board.el("path", null, "mesh-line", layers.mesh));
  const columns = [];
  for (let i = 0; i < Core.TORUS_U; i++) columns.push(board.el("path", null, "mesh-line mesh-column", layers.mesh));
  const faces = [];
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < 15; i++) faces.push(board.el("path", null, "mesh-face", layers.faces));
  }
  const tube = board.el("path", null, "tube-line", layers.tube);
  const knot = board.el("path", null, "knot-line", layers.knot);
  const guide = board.label({ x: 26, y: 232 }, "turn the view", "track-label", 0, -8, layers.labels);
  guide.node.setAttribute("text-anchor", "middle");
  const guide2 = board.label({ x: 264, y: 232 }, "tilt the view", "track-label", 0, -8, layers.labels);
  guide2.node.setAttribute("text-anchor", "middle");
  board.segment({ x: 60, y: 230 }, { x: 180, y: 230 }, "track-line", layers.tracks);
  board.segment({ x: 204, y: 230 }, { x: 324, y: 230 }, "track-line", layers.tracks);

  /** Two slider handles: their x position is the camera angle. */
  const spinAt = (spin) => ({ x: 120 + (spin / Core.SPIN_LIMIT) * 60, y: 230 });
  const tiltAt = (tilt) => ({ x: 264 + (tilt / Core.TILT_LIMIT) * 60, y: 230 });
  const fromSpin = (p) => Core.clamp(((p.x - 120) / 60) * Core.SPIN_LIMIT, -Core.SPIN_LIMIT, Core.SPIN_LIMIT);
  const fromTilt = (p) => Core.clamp(((p.x - 264) / 60) * Core.TILT_LIMIT, -Core.TILT_LIMIT, Core.TILT_LIMIT);

  function spinHandle(p) {
    return board.handle("spin", p, {
      r: 9, step: 2, shift: 5, cls: "geom-handle camera-handle", layer: layers.handles,
      label: "Turn the view. Drag left or right, or focus and use the arrow keys; hold Shift for bigger steps",
      describe: (q) => "turn " + Math.round(fromSpin(q) * 57.3) + " degrees.",
      clamp: (q) => ({ x: Core.clamp(q.x, 60, 180), y: 230 }),
      onMove: (q) => apply({ type: "camera", spin: fromSpin(q), tilt: state.tilt },
        "View turned to " + Math.round(fromSpin(q) * 57.3) + " degrees; the curve itself is unchanged."),
    });
  }
  function tiltHandle(p) {
    return board.handle("tilt", p, {
      r: 9, step: 2, shift: 5, cls: "geom-handle camera-handle", layer: layers.handles,
      label: "Tilt the view. Drag left or right, or focus and use the arrow keys; hold Shift for bigger steps",
      describe: (q) => "tilt " + Math.round(fromTilt(q) * 57.3) + " degrees.",
      clamp: (q) => ({ x: Core.clamp(q.x, 204, 324), y: 230 }),
      onMove: (q) => apply({ type: "camera", spin: state.spin, tilt: fromTilt(q) },
        "View tilted to " + Math.round(fromTilt(q) * 57.3) + " degrees; the curve itself is unchanged."),
    });
  }
  const spin = spinHandle(spinAt(state.spin));
  const tilt = tiltHandle(tiltAt(state.tilt));

  const path = (points) => points.map((p, i) => (i ? "L " : "M ") + p.x + " " + p.y).join(" ");

  function draw() {
    const grid = Core.torusGrid();
    const projected = (points) => points.map((p) => Core.toBoard(p, state));

    grid.rows.forEach((row, i) => rows[i].setAttribute("d", path(projected(row))));
    grid.columns.forEach((col, i) => columns[i].setAttribute("d", path(projected(col))));
    const meshOn = state.showTorus && !state.colorTorus;
    for (const line of [...rows, ...columns]) line.style.display = meshOn ? "" : "none";

    let f = 0;
    for (let j = 0; j < 9; j++) {
      for (let i = 0; i < 15; i++) {
        const quad = [grid.rows[j * 2][i * 2], grid.rows[j * 2][i * 2 + 2],
          grid.rows[j * 2 + 2][i * 2 + 2], grid.rows[j * 2 + 2][i * 2]];
        const pts = projected(quad);
        const depth = pts.reduce((sum, p) => sum + p.depth, 0) / 4;
        faces[f].setAttribute("d", path(pts) + " Z");
        faces[f].setAttribute("opacity", String(0.08 + 0.2 * Core.clamp((depth + 3) / 6, 0, 1)));
        faces[f].style.display = state.showTorus && state.colorTorus ? "" : "none";
        f++;
      }
    }

    const curve = Core.curve(state).map((p) => Core.toBoard(p, state));
    const d = curve.length ? path(curve) + " Z" : "";
    tube.setAttribute("d", d);
    knot.setAttribute("d", d);
    tube.style.display = state.showTube && curve.length > 0 ? "" : "none";
    knot.style.display = state.showKnot && curve.length > 0 ? "" : "none";

    spin.set(spinAt(state.spin));
    tilt.set(tiltAt(state.tilt));
  }

  function statusText() {
    const curve = Core.curve(state);
    if (!curve.length) return "This setting leaves no curve to draw. Raise the number of points to see one.";
    const shown = [state.showTorus && (state.colorTorus ? "a shaded torus" : "a torus grid"),
      state.showTube && "a tube", state.showKnot && "a coloured curve"].filter(Boolean);
    return "U = " + state.uWindings + " turns around the centre, Z = " + state.zWindings +
      " turns around the basic circle, " + state.discr + " points. Showing " +
      (shown.length ? shown.join(", ") : "nothing; tick a box to show it") + ".";
  }

  /** Redraw, speak what changed, record the position for the tutor. */
  function render(note) {
    draw();
    syncRanges();
    syncBoxes();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That control is off while the torus is hidden.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const controls = [
    ["uRange", "uWindings", (v) => "U set to " + v + ": the curve winds around the centre " + v + " times."],
    ["zRange", "zWindings", (v) => "Z set to " + v + ": the curve makes " + v + " turns around the basic circle."],
    ["discrRange", "discr", (v) => "The curve is now drawn with " + v + " points."],
  ];
  /** Keep the inputs and their read-outs in step with the saved position. */
  function syncRanges() {
    for (const [id, name] of controls) {
      const el = document.getElementById(id);
      el.value = String(state[name]);
      document.getElementById(id + "Value").textContent = String(state[name]);
    }
  }
  function syncBoxes() {
    for (const [name] of boxes) {
      const el = document.getElementById(name);
      el.checked = state[name];
      el.disabled = name === "colorTorus" && !Core.colorEnabled(state);
    }
  }

  for (const [id, name, note] of controls) {
    document.getElementById(id).addEventListener("input", (e) => {
      const v = Number(e.currentTarget.value);
      apply({ type: "option", name, value: v }, note(Core.clamp(v, Core.LIMITS[name].min, Core.LIMITS[name].max)));
    });
  }

  const boxes = [
    ["showTorus", "torus hidden; its boxes are switched off", "torus shown again as a wire grid"],
    ["colorTorus", "torus back to a wire grid", "torus shaded"],
    ["showTube", "tube hidden", "tube shown around the curve"],
    ["showKnot", "coloured curve hidden", "coloured curve shown again"],
  ];
  for (const [name, off, on] of boxes) {
    document.getElementById(name).addEventListener("change", (e) =>
      apply({ type: "toggle", name, value: e.currentTarget.checked }, e.currentTarget.checked ? on : off));
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Reset: U = 5, Z = 4 and 120 points again; your view and boxes stay as they were."));

  // Class-styled SVG needs no repaint on a theme flip, but redrawing keeps
  // the saved position and the two handles in step.
  board.onTheme(() => draw());
  render();
})();
