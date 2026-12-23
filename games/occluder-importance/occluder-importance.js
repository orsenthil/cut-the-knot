"use strict";

/*
 * Browser UI for Occluder Importance: drawing and input only. The geometry,
 * the three scrollbar ranges and the 100-frame wobble live in the core.
 *
 * The SVG shows the red regular n-gon first and the filled m-gon occluders
 * on top of it, exactly as the applet's update() does. Two focusable dots
 * scrub the 100-frame wobble and set the occluder size; buttons choose the
 * two shapes and run or stop the animation. At shade 0 the occluders are
 * filled with the stage colour and vanish, as on the original page. There
 * is nothing to win or lose.
 */

(() => {
  const Core = OccluderImportanceCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const startBtn = document.getElementById("startBtn");
  const stepBtn = document.getElementById("stepBtn");
  const newBtn = document.getElementById("newBtn");
  const inputs = {
    side: document.getElementById("sideRange"),
    delay: document.getElementById("delayRange"),
    shade: document.getElementById("shadeRange"),
  };
  const readouts = {
    side: document.getElementById("sideOut"),
    delay: document.getElementById("delayOut"),
    shade: document.getElementById("shadeOut"),
  };

  const guideLayer = board.layer("guide");
  const objectLayer = board.layer("object");
  const occluderLayer = board.layer("occluders");
  const handlesLayer = board.layer("handles");

  // Built once, so dragging never loses keyboard focus.
  const wobbleGuide = board.circle({ x: 200, y: 150 }, 20, "wobble-guide", guideLayer);
  const spoke = board.segment({ x: 200, y: 150 }, { x: 200, y: 150 }, "spoke", guideLayer);
  const objectShape = board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], "object", objectLayer);
  const occluderShapes = [];
  for (let i = 0; i < Core.MAX_OCCLUDER_POINTS; i++) {
    occluderShapes.push(board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], "occluder", occluderLayer));
  }

  let state = Core.start();

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; those classes are how the player's record sees a finished
   * play. This illustration has no winner, so no kind is ever passed here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const clampHandle = (p, name) => name === "frame"
    ? Core.clampFrameHandle(state, p)
    : Core.clampSideHandle(state, p);

  const describe = (name) => () => name === "frame"
    ? `Wobble frame ${state.frame + 1} of ${Core.FRAMES}.`
    : `Occluder size ${state.side} drawing units.`;

  const onMove = (p, name) => {
    const change = Core.paramFromHandle(state, name, p);
    if (!change) return;
    state = Core.setParam(state, change.name, change.value);
    render();
  };

  const frameH = board.handle("frame", Core.frameHandle(state), {
    r: 9, step: 2, shift: 10, layer: handlesLayer, clamp: clampHandle, onMove,
    cls: "geom-handle frame-handle", describe: describe("frame"),
    label: "Wobble point on the dashed circle. Drag it, or focus it and use the arrow keys, to step the moving shape through its 100 frames.",
  });
  const sideH = board.handle("side", Core.sideHandle(state), {
    r: 8, step: 2, shift: 8, layer: handlesLayer, clamp: clampHandle, onMove,
    cls: "geom-handle side-handle", describe: describe("side"),
    label: "Occluder corner next to a fixed vertex. Drag it, or focus it and use the arrow keys, to change the occluder size from 0 to 80.",
  });

  // The applet's palette is fixed; here the background follows the theme.
  function occluderFill() {
    const css = getComputedStyle(document.documentElement);
    const bg = css.getPropertyValue("--stage").trim() || "#f3f5f8";
    const c = Core.occluderColor(state, bg);
    return `rgb(${c.r}, ${c.g}, ${c.b})`;
  }

  function render() {
    const g = Core.geometry(state, "#ffffff");
    const fill = occluderFill();
    board.root.style.setProperty("--occluder-fill", fill);

    wobbleGuide.set(g.center, Math.abs(g.inradius));
    wobbleGuide.show(Math.abs(g.inradius) > 1);
    spoke.set(g.center, { x: g.center.x + g.offset.x, y: g.center.y + g.offset.y });
    spoke.show(Math.abs(g.inradius) > 1);

    objectShape.set(g.object);
    occluderShapes.forEach((shape, i) => {
      const row = g.occluders[i];
      shape.show(Boolean(row));
      if (row) shape.set(row);
    });

    frameH.set({ x: g.center.x + g.offset.x, y: g.center.y + g.offset.y });
    sideH.set(g.occluders[0][0]);

    for (const name of ["side", "delay", "shade"]) {
      inputs[name].value = String(state[name]);
    }
    readouts.side.textContent = String(state.side);
    readouts.delay.textContent = `${Core.interval(state)} ms`;
    readouts.shade.textContent = state.shade === 0 ? "invisible" : String(state.shade);

    const occName = Core.SHAPE_NAMES[state.occluderShape];
    const rotName = Core.SHAPE_NAMES[state.rotShape];
    document.querySelectorAll("button[data-code]").forEach((b) => {
      const group = b.closest("[data-shape-group]");
      b.setAttribute("aria-pressed", String(Boolean(group) && Core.SHAPE_CODES[b.dataset.code] === state[group.dataset.shapeGroup]));
    });

    startBtn.textContent = state.running ? "Stop" : "Start";
    startBtn.setAttribute("aria-label", state.running
      ? "Stop the wobbling shape"
      : "Start the wobbling shape");
    startBtn.setAttribute("aria-pressed", String(state.running));

    const hidden = state.shade === 0;
    say(`${occName[0].toUpperCase() + occName.slice(1)} occluders of size ${state.side} ` +
      (hidden ? "match the background and are invisible" : `at shade ${state.shade}`) +
      `; the ${rotName} is on frame ${state.frame + 1} of ${Core.FRAMES}` +
      (state.running ? " and moving." : ", held still.") +
      (hidden ? " Only pieces of the moving outline meet the eye; the shape itself never changes."
        : " The occluders stay still while the shape wobbles behind them."), null);

    // The position, for the player's record and the tutor (board units).
    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------ animation */

  let timer = null;
  function schedule() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    // Java's Thread.sleep throws for a negative interval and the run loop
    // spins; the browser simply uses the smallest delay it can.
    if (!state.running) return;
    const ms = Math.max(0, Core.interval(state));
    timer = window.setTimeout(() => {
      timer = null;
      if (!state.running) return;
      state = Core.step(state);
      render();
      schedule();
    }, ms);
  }

  /* --------------------------------------------------------------- input */

  for (const name of ["side", "delay", "shade"]) {
    inputs[name].addEventListener("input", () => {
      state = Core.setParam(state, name, inputs[name].value);
      render();
      schedule();
    });
  }

  document.querySelectorAll("[data-shape-group]").forEach((group) => {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-code]");
      if (!btn) return;
      state = Core.setShape(state, group.dataset.shapeGroup, btn.dataset.code);
      render();
    });
  });

  startBtn.addEventListener("click", () => {
    state = Core.setRunning(state, !state.running);
    render();
    schedule();
  });
  stepBtn.addEventListener("click", () => {
    state = Core.setRunning(state, false);
    state = Core.step(state);
    render();
    schedule();
  });
  newBtn.addEventListener("click", () => {
    state = Core.start();
    render();
    schedule();
  });

  board.onTheme(render);
  render();
})();
