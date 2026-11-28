"use strict";

/*
 * The page for Pythagoras' Theorem By Sheer Shearing: drawing and input only.
 * pyht-i47-pww-core.js holds the geometry and the four-phase Move cycle.
 *
 * The board is the applet's 450 by 400 canvas. A, B and C are focusable
 * Geom handles: A and B rebuild the right triangle at the same angle, C rides
 * round its circumcircle. The three square outlines stay in ink; the two
 * sliding shapes are filled yellow and pink as in the applet. Move is disabled
 * for the 21 animation ticks, just as the Java button is. There is no win or
 * loss: pressing Move or dragging a point marks the illustration as explored.
 */

(function () {
  const Core = PyhtI47PWWCore;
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
  const squareLines = [0, 1, 2].map(() => board.polygon(blank, "square", outlines));
  const triangle = board.polygon(blank, "triangle", outlines);
  const rightMark = board.rightAngle(state.C, state.A, state.B, 12, "right-mark", guides);
  const guideLines = [
    board.segment(state.A, state.B, "guide", guides),
    board.segment(initial.M, initial.Mq, "guide guide-middle", guides),
    board.segment(initial.Bq, initial.Mq, "guide guide-middle", guides),
    board.segment(initial.Aq, initial.Mq, "guide guide-middle", guides),
  ];
  const dotNames = ["M", "Mp", "Mq", "Ap", "Bp", "Aq", "Bq", "Cp", "Cq"];
  const dotsByName = {};
  for (const name of dotNames) dotsByName[name] = board.point(state.A, "construction-dot", 3.2, dots);

  const labelNames = ["A", "B", "C", "M", "Mp", "Mq"];
  const labelOffsets = {
    A: [-15, -12], B: [7, -12], C: [4, -13],
    M: [4, 18], Mp: [4, -9], Mq: [4, -7],
  };
  const labelsByName = {};
  for (const name of labelNames) {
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
      shift: 5,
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
      slides[i].set(points).show(!g.noDraw);
    });
    g.squares.forEach((square, i) => squareLines[i].set(safe(square)).show(!g.noDraw));
    triangle.set(safe(g.triangle)).show(!g.noDraw);
    rightMark.set(g.C, g.A, g.B, 12).show(!g.noDraw);
    guideLines[0].set(g.A, g.B).show(!g.noDraw);
    [guideLines[1], guideLines[2], guideLines[3]].forEach((line) => {
      line.set(g.M, g.Mq).show(!g.noDraw && g.midValid);
    });
    guideLines[2].set(g.Bq, g.Mq);
    guideLines[3].set(g.Aq, g.Mq);

    for (const name of dotNames) {
      const on = !g.noDraw && visible(g[name]);
      dotsByName[name].set(on ? g[name] : state.A).show(on);
    }
    for (const name of labelNames) {
      const on = state.showNames && !g.noDraw && visible(g[name]);
      const [dx, dy] = labelOffsets[name];
      labelsByName[name].set(on ? g[name] : state.A, name, dx, dy).show(on);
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

  /** One rAF per applet thread tick; Move stays disabled until tick 21. */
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
