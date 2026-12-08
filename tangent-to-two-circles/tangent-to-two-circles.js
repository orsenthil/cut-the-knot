"use strict";

/*
 * The page for Tangent to Two Circles: drawing and input only; all the
 * geometry is in tangent-to-two-circles-core.js. A 600 by 550 SVG board holds
 * the line AB, the two circles touching at T, and, when asked, the tangent at T,
 * the three equal segments from O and the dashed locus circle. Drag A and B
 * along the line, or C and D up and down; a focused handle also moves with the
 * arrow keys (Shift for a bigger step). This is an illustration, so nothing
 * ends in a win or a loss and the status line only describes the figure.
 */

(function () {
  const Core = TangentToTwoCirclesCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const traceBox = document.getElementById("traceBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const trail = board.layer("trail");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let traceNodes = [];

  /**
   * Shows a line under the figure. "win", "lose" and "done" tell the player's
   * record that a play ended; this demo never ends, so no kind is needed here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const first = Core.compute(state);
  const at = first.T;
  const baseline = board.segment(state.A, state.B, "baseline", shapes);
  const circleA = board.circle(first.C, first.rA, "circle-a", shapes);
  const circleB = board.circle(first.D, first.rB, "circle-b", shapes);
  const locus = board.circle(first.M, first.d / 2, "locus", guides);
  const tangent = board.line(at, at, "tangent", shapes);
  const hintA = board.segment(at, at, "hint-seg", guides);
  const hintT = board.segment(at, at, "hint-seg", guides);
  const hintB = board.segment(at, at, "hint-seg", guides);
  const dotT = board.point(at, "t-point", 8, dots);
  const dotO = board.point(at, "o-point", 8, dots);
  const dotM = board.point(at, "m-point", 5, dots);

  const text = {};
  for (const name of ["A", "B", "C", "D", "T", "O"]) {
    text[name] = board.label(at, name, "point-label", 9, -9, labelsLayer);
  }

  const handles = {};
  for (const name of Core.POINTS) {
    handles[name] = board.handle(name, state[name], {
      r: 18,
      step: 3,
      shift: 12,
      cls: "geom-handle point-handle",
      label: "Point " + name + ". " + (
        name === "A" || name === "B"
          ? "Drag it along the line, or focus it and use the left and right arrow keys."
          : "Drag it up or down, or focus it and use the up and down arrow keys."
      ),
      clamp: (q) => Core.clampPoint(state, name, q),
      layer: handlesLayer,
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    });
  }

  /** Rebuild only the small trail layer, so handles keep their focus. */
  function drawTrace(points) {
    while (traceNodes.length > points.length) {
      const shape = traceNodes.pop();
      shape.node.parentNode.removeChild(shape.node);
    }
    for (let i = 0; i < points.length; i++) {
      if (!traceNodes[i]) traceNodes[i] = board.point(points[i], "trace-dot", 5, trail);
      else traceNodes[i].set(points[i]);
    }
  }

  function render() {
    const f = Core.compute(state);
    const showHint = state.showHint && Core.finite(f.O);
    const hasT = Core.finite(f.T);

    baseline.set(f.A, f.B);
    circleA.set(f.C, f.rA);
    circleB.set(f.D, f.rB);
    locus.show(state.showHint && f.d > 1);
    if (state.showHint && f.d > 1) locus.set(f.M, f.d / 2);

    tangent.show(showHint && hasT);
    hintA.show(showHint && hasT);
    hintT.show(showHint && hasT);
    hintB.show(showHint && hasT);
    if (showHint && hasT) {
      tangent.set(f.T, f.O);
      hintA.set(f.O, f.A);
      hintT.set(f.O, f.T);
      hintB.set(f.O, f.B);
    }

    dotT.show(hasT);
    if (hasT) dotT.set(f.T);
    dotO.show(showHint);
    if (showHint) dotO.set(f.O);
    dotM.show(state.showHint && Core.finite(f.M));
    if (state.showHint) dotM.set(f.M);

    drawTrace(state.tracePoints ? f.trace : []);

    const spots = {
      A: [f.A, -26, 32], B: [f.B, 22, 32], C: [f.C, -26, -20], D: [f.D, 22, -20],
      T: [f.T, 20, -20], O: [f.O, 22, 32],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const exists = name !== "O" || showHint;
      text[name].show(state.showNames && exists && Core.finite(p));
      if (exists && Core.finite(p)) text[name].set(p, name, dx, dy);
    }

    for (const name of Core.POINTS) handles[name].set(state[name]);
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    traceBox.checked = state.tracePoints;

    say(Core.describe(f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [hintBox, "showHint"], [traceBox, "tracePoints"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
