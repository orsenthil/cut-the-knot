"use strict";

/*
 * The page for Polygons Formed by Perpendicular Bisectors. All geometry lives
 * in perp-bisect-poly-core.js; this script only draws the core's plain-data
 * answer and takes input. Up to sixteen focusable corner handles drive the
 * picture; sliders mirror the applet's N (4..16), Total iterates (0..20) and
 * #iterates shown (0..20), and the checkbox mirrors Show bisectors. Changing
 * N re-seeds the polygon, exactly as the applet's NEdit handler does.
 *
 * There is no win or loss: after any change the status gets the shared `done`
 * class so the player's record knows the picture was explored.
 */

(function () {
  const Core = PerpBisectPolyCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const nEl = document.getElementById("nRange");
  const kEl = document.getElementById("kRange");
  const lEl = document.getElementById("lRange");
  const bisectEl = document.getElementById("bisectToggle");
  const nOut = document.getElementById("nValue");
  const kOut = document.getElementById("kValue");
  const lOut = document.getElementById("lValue");
  const newBtn = document.getElementById("newBtn");

  const layers = {
    bisectors: board.layer("bisectors"),
    iterates: board.layer("iterates"),
    original: board.layer("original"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status text and the record's 'done' marker, together. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Every SVG node is made once and then re-set, so keyboard focus stays on
  // the handle the player is moving and a theme flip costs no rebuilding.
  const bisectorLines = Array.from({ length: Core.K_MAX * Core.N_MAX }, () =>
    board.line(state.P[0], state.P[1], "bisector", layers.bisectors));
  const polygons = Array.from({ length: Core.K_MAX + 1 }, () =>
    board.polygon(state.P, "iter-poly", layers.iterates));
  const labels = Array.from({ length: Core.N_MAX }, (_, i) =>
    board.label(state.P[0], String(i + 1), "corner-label", 12, -12, layers.labels));

  const handles = Array.from({ length: Core.N_MAX }, (_, i) =>
    board.handle("P" + (i + 1), state.P[0] || { x: 0, y: 0 }, {
      r: 14,
      step: 4,
      shift: 5,
      layer: layers.handles,
      label: "Corner " + (i + 1) + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p) => apply({ type: "point", index: i, point: p },
        (s) => "Corner " + (i + 1) + " moved. The bisectors and the polygons they form were rebuilt. " + detailText(s)),
    }));

  function detailText(position) {
    const s = position || state;
    const c = Core.claims(s);
    if (!c.q1) return "The bisectors no longer meet in separate points; drag a corner to continue.";
    if (s.N === 4 && c.homothety && c.homothety.residual < 1e-6) {
      const scale = Math.abs(c.homothety.k);
      return "With four corners, Q2 is a scaled copy of Q0, with scale " +
        (scale < 0.01 ? scale.toExponential(1) : scale.toFixed(2)) + ".";
    }
    return "Q1 has " + c.q1.length + " corners, and Q2 " +
      (c.q2 ? c.q2.length + "." : "not been formed.");
  }

  function draw() {
    const picture = Core.compute(state);
    // Applet order: Q0 is drawn in ink; later iterates are drawn only for the
    // last L steps, in the eight-colour cycle from PerpBisectPolyCanvas.
    picture.iterates.forEach((it, i) => {
      const poly = polygons[i];
      const seen = picture.visible.indexOf(i) !== -1;
      poly.set(it.points).show(seen);
      poly.node.setAttribute("class", i === 0 ? "iter-poly original-poly" : "iter-poly iter-" + ((i - 1) % 8));
    });
    polygons.slice(picture.iterates.length).forEach((poly) => poly.show(false));

    let lineIndex = 0;
    picture.bisectorSteps.forEach((lines) => {
      for (const line of lines) {
        const node = bisectorLines[lineIndex++];
        if (!node) break;
        node.set(line.a, line.b).show(true);
      }
    });
    bisectorLines.slice(lineIndex).forEach((line) => line.show(false));

    handles.forEach((h, i) => {
      const active = i < state.N;
      h.show(active);
      labels[i].show(active);
      if (active) {
        h.set(state.P[i]);
        labels[i].set(state.P[i]);
      }
    });
  }

  function statusText(note) {
    if (note) return note;
    if (state.K === 0) {
      return "Drag a corner. Raise Total iterates to draw the polygons made by the perpendicular bisectors.";
    }
    const picture = Core.compute(state);
    if (picture.stopped) {
      return "The bisectors no longer meet in separate points. Drag a corner or change N to continue. " + detailText();
    }
    return "The last " + picture.visible.length + " polygons are shown. " + detailText();
  }

  function render(note) {
    draw();
    nEl.value = String(state.N);
    kEl.value = String(state.K);
    lEl.value = String(state.L);
    nOut.textContent = String(state.N);
    kOut.textContent = String(state.K);
    lOut.textContent = String(state.L);
    bisectEl.checked = state.showBisectors;
    say(statusText(note), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move was not possible. Try a point inside the board.");
      return false;
    }
    state = next;
    render(typeof note === "function" ? note(state) : note);
    return true;
  }

  nEl.addEventListener("input", () => apply({ type: "N", value: Number(nEl.value) },
    (s) => "Now " + s.N + " corners. The applet re-seeds a fresh polygon whenever N changes. " + detailText(s)));
  kEl.addEventListener("input", () => apply({ type: "K", value: Number(kEl.value) },
    (s) => "Total iterates set to " + s.K + ". " + detailText(s)));
  lEl.addEventListener("input", () => apply({ type: "L", value: Number(lEl.value) },
    (s) => "Showing the last " + s.L + " iterates. " + detailText(s)));
  bisectEl.addEventListener("change", () => apply({ type: "showBisectors", value: bisectEl.checked },
    (s) => (s.showBisectors ? "Bisectors shown: " : "Bisectors hidden: ") +
      "the pale lines are the perpendicular bisectors of the current polygon's sides."));
  newBtn.addEventListener("click", () => apply({ type: "reset" },
    (s) => "New polygon: " + s.N + " fresh randomly placed corners; the options are kept. " + detailText(s)));

  board.onTheme(() => draw());
  render();
})();
