"use strict";

/*
 * The page for Shearing and Translation in Pythagorean Pants: drawing and
 * input only. pyth-i47-pww-unfolded-core.js holds the geometry and the
 * four-phase Move cycle transcribed from the Java applet.
 *
 * The board is the applet's 450 by 400 canvas. A, B and C are focusable Geom
 * handles: A and B rebuild the right triangle at the same angle, C rides round
 * its circumcircle. The square on the hypotenuse and the two unfolded leg
 * squares are drawn in ink; the two sliding shapes are filled yellow and pink
 * as in the applet. The five gray construction lines and the small yellow
 * points are the ones the applet draws, including As and Bs. Move is disabled
 * while its thread runs (21 or 41 ticks, as the applet's MStep dictates).
 * There is no win or loss: any press or drag marks the illustration explored.
 */

(function () {
  const Core = PythI47PWWUnfoldedCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const moveBtn = document.getElementById("moveBtn");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let frame = null;

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Back to front. */
  const fills = board.layer("fills");
  const guides = board.layer("guides");
  const outlines = board.layer("outlines");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const initial = Core.compute(state);
  const blank = [state.A, state.A, state.A, state.A];
  const slides = [
    board.polygon(blank, "slide slide-yellow", fills),
    board.polygon(blank, "slide slide-pink", fills),
  ];
  const hypSquare = board.polygon(blank, "square", outlines);
  const unfolded = [
    board.polygon(blank, "square", outlines),
    board.polygon(blank, "square", outlines),
  ];
  const rightMark = board.rightAngle(state.C, state.A, state.B, 12, "right-mark", guides);
  const guideLines = initial.guides.map(() =>
    board.segment(state.A, state.B, "guide", guides));
  const dotsByName = {};
  for (const name of initial.dotNames) {
    dotsByName[name] = board.point(state.A, "construction-dot", 3.2, dots);
  }
  const labelOffsets = { A: [-15, -12], B: [7, -12], C: [4, -13] };
  const labelsByName = {};
  for (const name of ["A", "B", "C"]) {
    labelsByName[name] = board.label(state.A, name, "point-label", 0, 0, labels);
  }

  const clampPoint = (p) => ({
    x: Core.clamp(p.x, Core.EDGE, Core.WIDTH - Core.EDGE),
    y: Core.clamp(p.y, Core.EDGE, Core.HEIGHT - Core.EDGE),
  });
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 4,
      shift: 20,
      cls: "geom-handle vertex-handle",
      layer: top,
      clamp: clampPoint,
      label: "Point " + name + ". Drag it, or focus it and press the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const visible = (p) => Core.finite(p) && p.x >= -1 && p.x <= Core.WIDTH + 1 &&
    p.y >= -1 && p.y <= Core.HEIGHT + 1;
  const safe = (points) => (points.every(visible) ? points : blank);

  /** Every SVG object is updated, not rebuilt, so keyboard focus survives. */
  function draw() {
    const g = Core.compute(state);
    const quads = Core.shapes(state);

    quads.forEach((quad, i) => {
      const points = quad.every((p) => Core.finite(p)) ? quad : blank;
      slides[i].set(points).show(!g.noDraw && quad.every((p) => visible(p)));
    });
    hypSquare.set(safe(g.squares[0])).show(!g.noDraw);
    g.unfold.forEach((quad, i) => unfolded[i].set(safe(quad)).show(!g.noDraw));
    rightMark.set(g.C, g.A, g.B, 12).show(!g.noDraw);
    g.guides.forEach((line, i) => {
      const on = !g.noDraw && visible(line[0]) && visible(line[1]);
      guideLines[i].set(on ? line[0] : g.A, on ? line[1] : g.B).show(on);
    });
    for (const name of g.dotNames) {
      const on = !g.noDraw && visible(g[name]);
      dotsByName[name].set(on ? g[name] : state.A).show(on);
    }
    for (const name of ["A", "B", "C"]) {
      const on = state.showNames && !g.noDraw && visible(g[name]);
      labelsByName[name].set(on ? g[name] : state.A, name, labelOffsets[name][0],
        labelOffsets[name][1]).show(on);
    }
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    moveBtn.disabled = Core.busy(state);
    namesBox.checked = state.showNames;
  }

  /** Redraw, speak what happened, and save the board position for the tutor. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(action) {
    state = Core.move(state, action);
    render();
  }

  /** One animation frame per applet thread tick: 21 or 41 frames per slide. */
  function animate() {
    frame = null;
    if (!Core.busy(state)) return;
    state = Core.move(state, { type: "tick" });
    render();
    if (Core.busy(state)) frame = requestAnimationFrame(animate);
  }

  function startAnimation() {
    if (Core.busy(state)) return;
    apply({ type: "move" });
    if (Core.busy(state) && frame === null) frame = requestAnimationFrame(animate);
  }

  moveBtn.addEventListener("click", startAnimation);
  namesBox.addEventListener("change", () => apply({ type: "names", on: namesBox.checked }));
  resetBtn.addEventListener("click", () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    apply({ type: "reset" });
  });

  // SVG colours come from CSS classes, so a theme flip needs no recompute;
  // redrawing anyway keeps the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
