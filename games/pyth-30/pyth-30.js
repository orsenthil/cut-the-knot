"use strict";

/*
 * The page for Pyth30: drawing and input only. pyth-30-core.js builds the
 * four congruent right isosceles triangles and their apex square; this file
 * turns that plain data into SVG. A, B and C are focusable Geom handles with
 * the applet's three constrained drags. There is no win or loss: the picture
 * counts as explored after the first change.
 */

(function () {
  const Core = Pyth30Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    fills: board.layer("fills"),
    edges: board.layer("edges"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const blank = [state.A, state.B, state.C];
  const original = board.polygon(blank, "orig-tri", layers.fills);
  const redTriangle = board.polygon(blank, "red-tri", layers.fills);
  const greenTriangles = [0, 1].map(() => board.polygon(blank, "green-tri", layers.fills));
  const guideLines = [0, 1, 2].map(() => board.segment(state.A, state.B, "guide", layers.guides));
  const isoEdges = Array.from({ length: 11 }, () =>
    board.segment(state.A, state.B, "iso-edge", layers.edges));
  const hypEdges = Array.from({ length: 4 }, () =>
    board.segment(state.A, state.B, "hyp-edge", layers.edges));
  const squareEdges = Array.from({ length: 4 }, () =>
    board.segment(state.A, state.B, "square-edge", layers.edges));

  const labelNames = ["A", "B", "C", "P10", "P11", "P12", "P13"];
  const labelOffsets = {
    A: [-16, 18], B: [8, -12], C: [8, -10],
    P10: [8, -8], P11: [8, 16], P12: [-28, 16], P13: [-28, -8],
  };
  const labels = labelNames.map(() => board.label(state.A, "", "point-label", 0, 0, layers.labels));

  function limit(p) {
    return Core.clampPoint(p) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  }
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 4,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => limit(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;

    original.set(g.original);
    redTriangle.set([g.B, g.C, g.P10]);
    g.green.forEach((poly, i) => greenTriangles[i].set(poly));
    g.guides.forEach((segment, i) => guideLines[i].set(segment[0], segment[1]));
    g.redEdges.forEach((segment, i) => isoEdges[i].set(segment[0], segment[1]));
    g.hypotenuses.forEach((segment, i) => hypEdges[i].set(segment[0], segment[1]));
    g.squareEdges.forEach((segment, i) => squareEdges[i].set(segment[0], segment[1]));

    const named = {
      A: g.A, B: g.B, C: g.C, P10: g.P10, P11: g.P11, P12: g.P12, P13: g.P13,
    };
    labels.forEach((label, i) => {
      const name = labelNames[i];
      const [dx, dy] = labelOffsets[name];
      label.set(named[name], name, dx, dy);
    });
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "The picture is too small to draw. Move a corner apart.";
    const midpoint = f.cuts.every((side) => side >= 0) &&
      f.cutFractions.every((w) => Math.abs(w - 0.5) < 1e-6)
      ? "Each hypotenuse cuts a side of the square at its midpoint."
      : "The hypotenuse lines still hit the square's midpoints, but one segment ends early.";
    return "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) +
      ", c = " + f.c.toFixed(1) + ". Four triangles each have area b²/4 = " +
      (f.b * f.b / 4).toFixed(0) + ", and a² + b² = c². " + midpoint;
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render() {
    draw();
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    note = message || (m.type === "point" ? "You moved " + m.name + "." : "");
    render();
    return true;
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle. Explore it again by dragging A, B or C."));

  board.onTheme(() => draw());
  render();
})();
