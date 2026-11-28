"use strict";

/*
 * Browser UI for the Occluded Wheel illusion: drawing and input only. The
 * wheel's geometry, the fence's rectangles and the frame-by-frame motion come
 * from occluded-wheel-core.js, which is a straight transcription of the applet.
 *
 * The SVG shows the black rim and spokes first, then paints the picket fence
 * over them, exactly in the applet's order. Two handles let a player push the
 * fence sideways or turn the wheel by hand; the eight sliders and the Opposite
 * checkbox are the applet's own eight PVSpins and its one checkbox. Start runs
 * the same 40 ms animation the applet's thread ran. There is no win or loss.
 */

(() => {
  const Core = OccludedWheelCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const toggleBtn = document.getElementById("toggleBtn");
  const stepBtn = document.getElementById("stepBtn");
  const newBtn = document.getElementById("newBtn");
  const oppositeBox = document.getElementById("opposite");

  const wheelLayer = board.layer("wheel");
  const fenceLayer = board.layer("fence");
  const markLayer = board.layer("marks");
  const handleLayer = board.layer("handles");

  const rimDisc = board.circle({ x: 0, y: 0 }, 1, "wheel-rim", wheelLayer);
  const holeDisc = board.circle({ x: 0, y: 0 }, 1, "wheel-hole", wheelLayer);
  const spokes = Array.from({ length: 44 }, () => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "spoke", wheelLayer));
  // The smallest picket period is 2, so 302 rects cover the widest board.
  const pickets = Array.from({ length: 305 }, () => board.el("rect", null, "picket", fenceLayer));
  const rotationMark = board.point({ x: 0, y: 0 }, "turn-mark", 5, markLayer);

  const OPTION_IDS = {
    rim: "rim", spoke: "spoke", spokes: "spokes", transparency: "transparency",
    wheelSpeed: "wheelSpeed", fenceSpeed: "fenceSpeed",
    picketWidth: "picketWidth", picketGap: "picketGap",
  };
  const inputs = {};
  const outputs = {};

  let state = Core.start();
  let raf = null;
  let lastTime = null;
  let carried = 0;
  let shownPickers = 0;

  /**
   * Says what changed in words. `kind` is kept for the shared status line;
   * an illustration never passes "win" or "lose" and so has no result.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function clampPicket(p) {
    return { x: Math.max(8, Math.min(Core.VIEW.width - 8, Math.round(p.x))), y: 20 };
  }

  function clampTurn(p) {
    const g = Core.canvas(state);
    const r = Math.max(1, g.innerRadius);
    const angle = Math.atan2(p.y - g.cy, p.x - g.cx);
    return { x: g.cx + r * Math.cos(angle), y: g.cy + r * Math.sin(angle) };
  }

  const picketH = board.handle("picket", { x: 30, y: 20 }, {
    r: 11, step: 4, layer: handleLayer, clamp: clampPicket,
    label: "Picket fence handle. Drag it sideways, or focus it and use the left and right arrow keys",
    describe: () => `The fence's X0 is ${Math.round(state.x0)} drawing units`,
    onMove: (p) => {
      state = { ...state, x0: Math.round(p.x - state.picketWidth / 2) };
      render();
    },
  });
  const turnH = board.handle("turn", { x: 300, y: 55 }, {
    r: 11, step: 4, layer: handleLayer, clamp: clampTurn,
    label: "Wheel turn handle. Drag it around the rim, or focus it and use the arrow keys",
    describe: () => `The wheel has turned ${(state.angle * 180 / Math.PI).toFixed(0)} degrees`,
    onMove: (p) => {
      const g = Core.canvas(state);
      state = { ...state, angle: Math.atan2(p.y - g.cy, p.x - g.cx) };
      render();
    },
  });

  function syncInputs() {
    for (const name of Object.keys(OPTION_IDS)) {
      const id = OPTION_IDS[name];
      if (inputs[id]) inputs[id].value = String(state[name]);
      if (outputs[id]) outputs[id].textContent = String(state[name]);
    }
    oppositeBox.checked = state.opposite;
    toggleBtn.textContent = state.running ? "Stop" : "Start";
    toggleBtn.setAttribute("aria-label", state.running
      ? "Stop the wheel and fence"
      : "Start the wheel and fence moving");
    toggleBtn.setAttribute("aria-pressed", String(state.running));
  }

  function render() {
    const g = Core.canvas(state);
    const lines = Core.spokes(state);
    const fence = Core.fence(state);
    const center = { x: g.cx, y: g.cy };

    rimDisc.set(center, g.radius);
    holeDisc.set(center, Math.max(0, g.innerRadius));

    lines.forEach((line, i) => {
      const shape = spokes[i];
      shape.show(true).set(line.from, line.to);
      shape.node.setAttribute("stroke-width", String(state.spoke));
    });
    for (let i = lines.length; i < spokes.length; i++) spokes[i].show(false);

    fence.bars.forEach((bar, i) => {
      const node = pickets[i];
      node.setAttribute("x", bar.x);
      node.setAttribute("y", bar.y);
      node.setAttribute("width", bar.width);
      node.setAttribute("height", bar.height);
      node.setAttribute("fill-opacity", String(Core.fenceAlpha(state) / 255));
      node.style.display = "";
    });
    for (let i = fence.bars.length; i < shownPickers; i++) pickets[i].style.display = "none";
    shownPickers = fence.bars.length;

    const first = fence.bars.find((b) => b.x >= 0) || fence.bars[0];
    if (first) picketH.set({ x: first.x + Math.min(state.picketWidth, 20) / 2, y: 20 });
    const last = lines[0] ? lines[0].to : { x: g.cx, y: g.cy - g.innerRadius };
    rotationMark.set(last);
    turnH.set(last);

    const speed = state.wheelSpeed === 0 ? "the wheel is still" :
      `the wheel turns ${state.wheelSpeed} units of angle per frame`;
    const drift = state.fenceSpeed === 0 ? "the fence is still" :
      `the fence slides ${state.fenceSpeed} units ${state.opposite ? "right" : "left"} per frame`;
    say(`A wheel with ${state.spokes} spokes behind ${fence.bars.length} pickets: ${speed} and ${drift}. ` +
      (state.running ? "Press Stop to look closer." : "Press Start, drag a handle, or press Step."), null);

    syncInputs();
    // The plain position, in board units, for the player's record and tutor.
    if (window.Track) window.Track.state(state);
  }

  function frame(now) {
    if (!state.running) { raf = null; return; }
    if (lastTime === null) lastTime = now;
    carried += now - lastTime;
    lastTime = now;
    let moved = false;
    while (carried >= Core.PERIOD_MS) {
      state = Core.advance(state, 1);
      carried -= Core.PERIOD_MS;
      moved = true;
    }
    if (moved) render();
    raf = requestAnimationFrame(frame);
  }

  function run(on) {
    state = Core.setRunning(state, on);
    if (on && raf === null) {
      lastTime = null;
      carried = 0;
      raf = requestAnimationFrame(frame);
    } else if (!on && raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
    render();
  }

  toggleBtn.addEventListener("click", () => run(!state.running));
  stepBtn.addEventListener("click", () => {
    if (state.running) run(false);
    state = Core.advance(state, 1);
    render();
  });
  newBtn.addEventListener("click", () => {
    run(false);
    state = Core.reset();
    render();
  });
  oppositeBox.addEventListener("change", () => {
    state = Core.setOption(state, "opposite", oppositeBox.checked);
    render();
  });

  for (const [name, id] of Object.entries(OPTION_IDS)) {
    const input = document.getElementById(id);
    const out = document.getElementById(id + "Val");
    const [lo, hi] = Core.LIMITS[name];
    input.min = String(lo);
    input.max = String(hi);
    input.step = "1";
    inputs[id] = input;
    outputs[id] = out;
    input.addEventListener("input", () => {
      state = Core.setOption(state, name, Number(input.value));
      render();
    });
  }

  board.onTheme(render);
  syncInputs();
  render();
})();
