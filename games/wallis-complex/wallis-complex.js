"use strict";

/*
 * Wallis Complex: the drawing and input for Wallis' picture, with all the
 * geometry in wallis-complex-core.js.
 *
 * The board has three draggable handles: A on the line, P above it, and an
 * unmarked point T that sets the radius PB of the orange circle around P.
 * C is the foot of P on the line.  When the circle reaches the line, B and B'
 * are its two cuts of the line; when it does not, B and B' are where it meets
 * the pink circle on diameter PC, and b, b' are their shadows on the line.
 * The two checkboxes are the applet's "names" and "hint" boxes; the right
 * angle marks sit at C or at B and B' depending on the case.
 */

(function () {
  const Core = WallisComplexCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({ names: true, hint: true });
  const g0 = Core.geometry(state);

  /* Layers, back to front: the line, circles and segments, then the right
   * angle marks, the dots and labels, then the handles that stay on top. */
  const back = board.layer("back");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const baseline = board.line(g0.A, g0.Ap, "baseline", back);
  const circleP = board.circle(g0.circleP.c, g0.circleP.r, "circle-p", back);
  const circlePC = board.circle(g0.P, 1, "circle-pc", back);
  const segPA = board.segment(g0.P, g0.A, "ink-line", back);
  const segPC = board.segment(g0.P, g0.C, "muted-line", back);
  const segPB = board.segment(g0.P, g0.B, "ink-line", back);
  const segPBp = board.segment(g0.P, g0.Bp, "ink-line", back);
  const segBC = board.segment(g0.B, g0.C, "muted-line", back);
  const segBpC = board.segment(g0.Bp, g0.C, "muted-line", back);
  const segBb = board.segment(g0.B, g0.b, "bad-line", back);
  const segBpbp = board.segment(g0.Bp, g0.bp, "bad-line", back);
  const segAB = board.segment(g0.A, g0.B, "accent-line", back);
  const segABp = board.segment(g0.A, g0.Bp, "accent-line", back);

  const right1 = board.rightAngle(g0.C, g0.P, g0.A, 12, "right-angle", marks);
  const right2 = board.rightAngle(g0.C, g0.P, g0.A, 12, "right-angle", marks);

  const dotB = board.point(g0.B, "dot-accent", 4, dots);
  const dotBp = board.point(g0.Bp, "dot-accent", 4, dots);
  const dotb = board.point(g0.b, "dot-bad", 4, dots);
  const dotbp = board.point(g0.bp, "dot-bad", 4, dots);

  const labelA = board.label(g0.A, "A", "point-label", -16, 20, labels);
  const labelC = board.label(g0.C, "C", "point-label", 8, 20, labels);
  const labelP = board.label(g0.P, "P", "point-label", 12, -10, labels);
  const labelB = board.label(g0.B, "B", "point-label", -16, -10, labels);
  const labelBp = board.label(g0.Bp, "B′", "point-label", 8, -10, labels);

  const handleA = board.handle("A", state.A, {
    r: 12, step: 5, shift: 20, layer: top,
    label: "Point A on the line",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)}). Drag it, or use the arrow keys.`,
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => { state = Core.move(state, "A", p); render(); },
  });
  const handleP = board.handle("P", state.P, {
    r: 12, step: 5, shift: 20, layer: top,
    label: "Point P above the line",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)}). Drag it, or use the arrow keys.`,
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => { state = Core.move(state, "P", p); render(); },
  });
  const handleT = board.handle("T", state.T, {
    r: 12, step: 5, shift: 20, layer: top,
    label: "Radius point: it sets how big the orange circle around P is",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)}). Drag it, or use the arrow keys.`,
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => { state = Core.move(state, "T", p); render(); },
  });

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; a demo counts as finished once it has been explored, so the
   * "done" class is what the player's record reads.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    handleA.set(g.A);
    handleP.set(g.P);
    handleT.set(g.T);

    baseline.set(g.A, g.Ap);
    circleP.set(g.circleP.c, g.circleP.r);
    circlePC.show(!!g.circlePC);
    if (g.circlePC) circlePC.set(g.circlePC.c, g.circlePC.r);

    segPA.set(g.P, g.A);
    segPC.set(g.P, g.C);
    segPB.set(g.P, g.B);
    segPBp.set(g.P, g.Bp);

    for (const [shape, on] of [[segBC, g.complex], [segBpC, g.complex],
      [segBb, g.complex], [segBpbp, g.complex], [segAB, g.complex], [segABp, g.complex]]) {
      shape.show(on);
    }
    segBC.set(g.B, g.C);
    segBpC.set(g.Bp, g.C);
    segBb.set(g.B, g.b);
    segBpbp.set(g.Bp, g.bp);
    segAB.set(g.A, g.B);
    segABp.set(g.A, g.Bp);

    const [r1, r2] = g.rightAngles;
    right1.set(r1.vertex, r1.p, r1.q, 12);
    right2.set(r2.vertex, r2.p, r2.q, 12);
    right1.show(state.options.hint);
    right2.show(state.options.hint);

    dotB.set(g.B);
    dotBp.set(g.Bp);
    dotb.set(g.b).show(g.complex);
    dotbp.set(g.bp).show(g.complex);

    const names = state.options.names;
    labelA.set(g.A);
    labelC.set(g.C);
    labelP.set(g.P);
    labelB.set(g.B);
    labelBp.set(g.Bp);
    labelA.show(names);
    labelC.show(names);
    labelP.show(names);
    // When B and B' nearly coincide one label is enough; when they sit on C,
    // the C label already says where they are.
    const apart = Core.dist(g.B, g.Bp) > 14;
    const far = Core.dist(g.B, g.C) > 10;
    labelB.show(names && apart);
    labelBp.show(names && far);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, P: g.P, T: g.T, C: g.C, B: g.B, Bp: g.Bp, b: g.b, bp: g.bp,
        complex: g.complex, r: g.r, d: g.d, options: state.options,
      });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setOption(state, "hint", hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.options.names;
    hintBox.checked = state.options.hint;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
