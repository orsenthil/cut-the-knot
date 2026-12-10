"use strict";

/*
 * The page for Apollonius Gasket: drawing and input only. The geometry is
 * in apollonius-gasket-core.js. Points A, B and C are draggable dots; the
 * three touching circles sit on them, and every smaller circle drawn in
 * the gaps is coloured by the level at which it was generated. Shapes are
 * kept in a pool and updated in place, so keyboard focus on a point
 * survives a redraw.
 */

(function () {
  const Core = ApolloniusGasketCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const depthInput = document.getElementById("depthInput");
  const fillInput = document.getElementById("fillInput");
  const resetBtn = document.getElementById("newBtn");
  const board = Geom.board(document.getElementById("board"));

  const initialLayer = board.layer("initial");
  const innerLayer = board.layer("inner");
  const handlesLayer = board.layer("handles");
  const labelsLayer = board.layer("labels");

  let state = Core.start({});

  const NAMES = ["A", "B", "C"];
  const initialShapes = NAMES.map(() =>
    board.circle(state.points.A, 1, "initial", initialLayer));

  /* Generated circles come and go with the depth and the points, so the
     shapes are pooled and only grown when a deeper picture needs more. */
  const innerPool = [];
  function ensureInner(count) {
    while (innerPool.length < count) {
      const shape = board.circle({ x: 0, y: 0 }, 1, "inner lvl-1", innerLayer);
      shape.show(false);
      innerPool.push(shape);
    }
  }

  /**
   * The shared status line. "win", "lose" and "done" are how the player's
   * record learns a play has ended; this is a picture with nothing to
   * win, so the text is only a report and no class is added.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = NAMES.map((name) => board.handle(name, state.points[name], {
    r: 10, step: 3, shift: 15, layer: handlesLayer,
    label: "Point " + name + ", centre of one touching circle. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => "at (" + Math.round(p.x) + ", " + Math.round(p.y) + ")",
    clamp: (q) => ({
      x: Geom.clamp(q.x, Core.DRAG_MARGIN, state.width - Core.DRAG_MARGIN),
      y: Geom.clamp(q.y, Core.DRAG_MARGIN, state.height - Core.DRAG_MARGIN),
    }),
    onMove: (point) => {
      state = Core.movePoint(state, name, point);
      render();
    },
  }));

  const pointLabels = NAMES.map((name, i) =>
    board.label(state.points[name], name, "point-label", i === 0 ? -22 : 12, -10, labelsLayer));

  function render() {
    const g = Core.gasket(state);
    for (let i = 0; i < 3; i++) {
      const c = g.initial[i];
      initialShapes[i].show(c.radius > 0);
      if (c.radius > 0) initialShapes[i].set({ x: c.x, y: c.y }, c.radius);
      handles[i].set(state.points[NAMES[i]]);
      pointLabels[i].set(state.points[NAMES[i]], NAMES[i]);
    }

    ensureInner(g.inner.length);
    for (let i = 0; i < innerPool.length; i++) {
      const c = g.inner[i];
      innerPool[i].show(!!c);
      if (!c) continue;
      innerPool[i].set({ x: c.x, y: c.y }, c.radius);
      innerPool[i].node.setAttribute(
        "class", "inner lvl-" + c.colorIndex + (state.fill ? " filled" : ""));
    }

    depthInput.value = String(state.depth);
    fillInput.checked = state.fill;

    if (g.initial.some((c) => c.radius <= 0)) {
      say("The three points line up or meet, so there is no triangular gap to fill. " +
        "Drag a point off the line to bring the circles back.");
    } else if (g.inner.length === 0) {
      say("No smaller circle is drawn here: the first circle in the gap has radius 1 or less. " +
        "Drag the points apart to make the gap bigger.");
    } else {
      say("Three touching circles, with " + g.inner.length + " smaller circle" +
        (g.inner.length === 1 ? "" : "s") + " drawn in their gaps at depth " + state.depth +
        ". Drag point A, B or C, or focus a point and press the arrow keys.");
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  depthInput.addEventListener("change", () => {
    const v = Number(depthInput.value);
    state = Core.setDepth(state, depthInput.value.trim() === "" ? state.depth : v);
    render();
  });
  fillInput.addEventListener("change", () => {
    state = Core.setFill(state, fillInput.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(() => render());
  render();
})();
