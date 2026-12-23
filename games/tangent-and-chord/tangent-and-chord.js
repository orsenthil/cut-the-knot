"use strict";

/*
 * The page for Common Chord and a Tangent: drawing and input only; all the
 * geometry is in tangent-and-chord-core.js. A 400 by 300 SVG board holds the
 * two circles, their common chord AB, and the tangent to (O) at B that meets
 * (Q) again at M. Drag A, B, O or Q with a pointer, or focus a handle and use
 * the arrow keys (Shift for a bigger step). O and Q stay on the perpendicular
 * bisector of AB. Tick "hint" once Q lies on (O) to see the three radii of
 * (Q) and the two equal halves of the angle at B. This is an illustration:
 * nothing to win, so the status line only describes the figure.
 */

(function () {
  const Core = TangentAndChordCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play ended (assets/progress.js).
   * This is a demo, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const f0 = Core.compute(state);
  const c0 = Core.construction(state);
  const circleO = board.circle(c0.O, f0.rO, "circ circ-o", shapes);
  const circleQ = board.circle(c0.Q, f0.rQ, "circ circ-q", shapes);
  const bisector = board.segment(c0.mid, c0.end, "bisector", guides);
  const chord = board.segment(f0.A, f0.B, "chord", shapes);
  const tangent = board.segment(f0.B, f0.M, "tangent", shapes);
  const radiusA = board.segment(c0.Q, f0.A, "hint-radius", guides);
  const radiusB = board.segment(c0.Q, f0.B, "hint-radius", guides);
  const radiusM = board.segment(c0.Q, f0.M, "hint-radius", guides);
  const angleA = board.angleArc(f0.B, f0.A, c0.Q, 20, "hint-angle", guides);
  const angleB = board.angleArc(f0.B, c0.Q, f0.M, 27, "hint-angle", guides);
  const dotM = board.point(f0.M, "aux-dot", 3.5, dots);
  const text = {};
  for (const name of ["A", "B", "O", "Q", "M"]) {
    text[name] = board.label(f0.A, name, "point-label", 8, -8, labels);
  }

  const descriptions = {
    A: "Point A, an end of the common chord. Drag it, or use the arrow keys.",
    B: "Point B, the other end of the common chord and the point of tangency. Drag it, or use the arrow keys.",
    O: "Centre O of the first circle. Drag it along the perpendicular bisector, or use the arrow keys.",
    Q: "Centre Q of the second circle. Drag it along the perpendicular bisector, or use the arrow keys.",
  };
  const handles = {};
  const handleAt = { A: state.A, B: state.B, O: c0.O, Q: c0.Q };
  for (const name of ["A", "B", "O", "Q"]) {
    handles[name] = board.handle(name, handleAt[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: descriptions[name],
      clamp: (q) => Core.clampPoint(q),
      onMove: (p) => {
        state = Core.move(state, name, p);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const c = Core.construction(state);
    const has = !f.noDraw;

    circleO.show(has); circleQ.show(has); chord.show(has); tangent.show(has);
    dotM.show(has); bisector.show(has);
    if (has) {
      circleO.set(c.O, f.rO);
      circleQ.set(c.Q, f.rQ);
      bisector.set(c.mid, c.end);
      chord.set(f.A, f.B);
      tangent.set(f.B, f.M);
      dotM.set(f.M);
    }

    const hint = f.showHint;
    radiusA.show(hint); radiusB.show(hint); radiusM.show(hint);
    angleA.show(hint); angleB.show(hint);
    if (hint) {
      radiusA.set(c.Q, f.A); radiusB.set(c.Q, f.B); radiusM.set(c.Q, f.M);
      angleA.set(f.B, f.A, c.Q, 20);
      angleB.set(f.B, c.Q, f.M, 27);
    }

    const spots = {
      A: [f.A, 8, -8], B: [f.B, 8, -8], O: [c.O, -18, -8],
      Q: [c.Q, 8, -8], M: [f.M || f.A, 8, 16],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      text[name].show(state.showNames && (name !== "M" || has)).set(p, name, dx, dy);
    }

    for (const name of ["A", "B"]) handles[name].set(state[name]);
    handles.O.set(c.O);
    handles.Q.set(c.Q);
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    hintBox.disabled = !f.hintEnabled;

    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [hintBox, "showHint"]]) {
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
