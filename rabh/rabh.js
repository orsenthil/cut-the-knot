"use strict";

/*
 * The page for RABH: drawing and input only; all construction rules and option
 * ranges live in rabh-core.js.
 *
 * The stage holds a centred box of concentric rings. Moving the peel control
 * unrolls the outermost ring first: a straight middle with two curled ends,
 * then a full straight line, and so on inward. A draggable, focusable handle on
 * the bottom track and a normal range slider both set the same scrollbar
 * value from the applet. No win or loss: the picture is "done" once explored.
 */

(function () {
  const Core = RABHCore;
  const board = Geom.board("board");
  const guides = board.layer("guides");
  const rings = board.layer("rings");
  const handles = board.layer("handles");

  const statusEl = document.getElementById("status");
  const inputs = {
    layers: document.getElementById("layersInput"),
    thickness: document.getElementById("thicknessInput"),
    gap: document.getElementById("gapInput"),
    step: document.getElementById("stepInput"),
  };
  const outputs = {
    layers: document.getElementById("layersOut"),
    thickness: document.getElementById("thicknessOut"),
    gap: document.getElementById("gapOut"),
    step: document.getElementById("stepOut"),
  };
  const grayBtn = document.getElementById("grayBtn");
  const colorsBtn = document.getElementById("colorsBtn");

  let state = Core.start({
    NLayers: Number(inputs.layers.value),
    T: Number(inputs.thickness.value),
    Gap: Number(inputs.gap.value),
    Step: Number(inputs.step.value),
  });

  // One reusable path per possible drawing primitive (three per layer).
  const MAX_PATHS = 30 * 3;
  const paths = [];
  for (let k = 0; k < MAX_PATHS; k++) {
    paths.push(board.el("path", { fill: "none", "vector-effect": "non-scaling-stroke" }, "rabh-shape", rings));
  }
  const track = board.segment(
    { x: Core.TRACK.x0, y: Core.TRACK.y }, { x: Core.TRACK.x1, y: Core.TRACK.y },
    "rabh-track", guides);
  const centerDot = board.point({ x: Core.CX, y: Core.CY }, "rabh-center", 2.6, rings);

  /** Shows a line under the picture. "done" is how the record sees a demo end. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText() {
    const g = Core.geometry(state);
    if (g.q === 0 && g.rem === 0) {
      return `${state.NLayers} rings. Move the peel control to roll the rings out into a triangle.`;
    }
    if (g.q >= state.NLayers) {
      return `All ${state.NLayers} rings are flat: a triangle with base 2πR ≈ ${g.circumference.toFixed(0)} ` +
        `and height R ≈ ${g.radius.toFixed(0)}, so its area is ½LR = πR².`;
    }
    if (g.rem === 0) {
      return `${g.q} rings are flat. The next ring is still a circle; keep peeling to see the triangle grow.`;
    }
    return `Ring ${g.q + 1} of ${state.NLayers} is peeling: a straight middle plus two curled ends, ` +
      `the same length as its circle.`;
  }

  function draw() {
    const pieces = Core.pieces(state);
    const scale = Core.layoutScale(state);
    // The applet's coordinates stay in board units; one transform fits them all.
    rings.setAttribute("transform",
      `translate(${Core.WIDTH / 2 - scale * Core.CX} ${Core.HEIGHT / 2 - scale * Core.CY}) scale(${scale})`);
    pieces.forEach((p, k) => {
      const node = paths[k];
      node.setAttribute("d", Core.pathFor(p));
      node.setAttribute("class", "rabh-shape " + (state.rainbow
        ? "rainbow-" + p.rainbowIndex
        : "gray-" + p.grayBucket));
      node.style.display = "";
    });
    for (let k = pieces.length; k < paths.length; k++) paths[k].style.display = "none";
    centerDot.set({ x: Core.CX, y: Core.CY });
    track.set({ x: Core.TRACK.x0, y: Core.TRACK.y }, { x: Core.TRACK.x1, y: Core.TRACK.y });

    const at = { x: Core.xFromStep(state.Step, state), y: Core.TRACK.y };
    peel.set(at);
  }

  function syncControls() {
    inputs.layers.value = String(state.NLayers);
    inputs.thickness.value = String(state.T);
    inputs.gap.value = String(state.Gap);
    inputs.step.max = String(Core.maxStep(state));
    inputs.step.value = String(state.Step);
    outputs.layers.value = String(state.NLayers);
    outputs.thickness.value = String(state.T);
    outputs.gap.value = String(state.Gap);
    outputs.step.value = `${state.Step} / ${Core.maxStep(state)}`;
    grayBtn.setAttribute("aria-pressed", String(!state.rainbow));
    colorsBtn.setAttribute("aria-pressed", String(state.rainbow));
  }

  /** Redraw, speak what is on screen, and save the position for the tutor. */
  function render(note) {
    syncControls();
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one option change; a refused or repeated change leaves the picture. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next || next === state) return false;
    state = next;
    render(note);
    return true;
  }

  const peel = board.handle("peel", { x: Core.xFromStep(0, state), y: Core.TRACK.y }, {
    r: 18,
    // The track is 602 units wide and has up to 185 steps: 4 units is about
    // one scrollbar step, and Shift jumps roughly six.
    step: 4,
    shift: 24,
    cls: "geom-handle rabh-peel",
    layer: handles,
    label: "Peel control. Drag along the track, or focus it and use the arrow keys; Shift moves five steps.",
    describe: () => `step ${state.Step} of ${Core.maxStep(state)}`,
    clamp: (p) => ({ x: Core.xFromStep(Core.stepFromX(p.x, state), state), y: Core.TRACK.y }),
    onMove: (p) => apply({ type: "step", value: Core.stepFromX(p.x, state) }),
  });
  peel.node.id = "peelHandle";

  inputs.layers.addEventListener("input", () => apply({ type: "layers", value: Number(inputs.layers.value) }));
  inputs.thickness.addEventListener("input", () => apply({ type: "thickness", value: Number(inputs.thickness.value) }));
  inputs.gap.addEventListener("input", () => apply({ type: "gap", value: Number(inputs.gap.value) }));
  inputs.step.addEventListener("input", () => apply({ type: "step", value: Number(inputs.step.value) }));

  const pair = (id, type, delta) => document.getElementById(id).addEventListener("click", () =>
    apply({ type, value: state[type === "layers" ? "NLayers" : type === "thickness" ? "T" : type === "gap" ? "Gap" : "Step"] + delta }));
  pair("layersLess", "layers", -1);
  pair("layersMore", "layers", 1);
  pair("thicknessLess", "thickness", -1);
  pair("thicknessMore", "thickness", 1);
  pair("gapLess", "gap", -1);
  pair("gapMore", "gap", 1);
  pair("stepLess", "step", -1);
  pair("stepMore", "step", 1);

  grayBtn.addEventListener("click", () => apply({ type: "colors", value: false },
    "Gray scale: the rings now run from dark to light."));
  colorsBtn.addEventListener("click", () => apply({ type: "colors", value: true },
    "Colors: the rings cycle through the applet's blue, green, red, magenta, grey and orange."));
  document.getElementById("unrollBtn").addEventListener("click", () =>
    apply({ type: "step", value: Core.maxStep(state) }, "Unrolled: every ring is now a straight line."));
  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" },
    "Reset: 25 rings stacked as circles, with the applet's starting thickness and gap."));

  // Colours come from CSS classes, so a theme flip only needs the shapes redrawn.
  board.onTheme(() => draw());
  render();
})();
