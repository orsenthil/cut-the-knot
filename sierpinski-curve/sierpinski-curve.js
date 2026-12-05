"use strict";

/*
 * The page for Sierpinski Curve: drawing and input only. The word, the
 * vertices, the click cycle and the probe are all in sierpinski-curve-core.js.
 *
 * An SVG in board units holds the square frame, the optional grid, the closed
 * polygonal chain, a step marker and one focusable probe handle. Clicking the
 * picture advances the approximation exactly as a click in the applet does;
 * the sliders choose a level and a step along the chain. Nothing is won or
 * lost: seeing every level ends the exploration with a "done" status.
 */

(function () {
  const Core = SierpinskiCurveCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nextBtn = document.getElementById("nextBtn");
  const levelPick = document.getElementById("levelPick");
  const levelOut = document.getElementById("levelOut");
  const stepPick = document.getElementById("stepPick");
  const stepOut = document.getElementById("stepOut");
  const gridCheck = document.getElementById("gridCheck");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start({});
  levelPick.max = String(state.maxDepth);

  const frameLayer = board.layer("frame");
  const meshLayer = board.layer("mesh");
  const curveLayer = board.layer("curve");
  const marksLayer = board.layer("marks");
  const handlesLayer = board.layer("handles");

  /* Created once; render() only changes their attributes. */
  const frame = board.polygon([], "frame", frameLayer);
  const mesh = board.el("path", null, "mesh", meshLayer);
  const curve = board.el("path", null, "curve", curveLayer);
  const stepDot = board.circle(state.probe, 1.2, "step-dot", marksLayer);
  const probeDot = board.circle(state.probe, 1.7, "probe-dot", marksLayer);

  /** Shows a line under the picture. "done" marks an illustration as explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function pathThrough(points) {
    return "M " + points.map((p) => `${p.x},${p.y}`).join(" L ");
  }

  function meshPath(s) {
    const cells = Math.pow(2, s.depth);
    const w = s.side / cells;
    let d = "";
    for (let i = 0; i <= cells; i += 1) {
      const x = s.x0 + i * w, y = s.y0 + i * w;
      d += `M ${x} ${s.y0} V ${s.y0 + s.side} M ${s.x0} ${y} H ${s.x0 + s.side} `;
    }
    return d;
  }

  function render() {
    const points = Core.vertices(state.depth, state);
    const corner = (x, y) => ({ x: x, y: y });
    frame.set([
      corner(state.x0, state.y0), corner(state.x0 + state.side, state.y0),
      corner(state.x0 + state.side, state.y0 + state.side), corner(state.x0, state.y0 + state.side),
    ]);
    mesh.setAttribute("d", meshPath(state));
    mesh.style.display = gridCheck.checked ? "" : "none";
    curve.setAttribute("d", pathThrough(points));

    const at = points[Core.stepIndex(state)] || points[0];
    stepDot.set(at);
    probeDot.set(state.probe);
    probeHandle.set(state.probe);

    if (String(levelPick.value) !== String(state.depth)) levelPick.value = String(state.depth);
    levelOut.textContent = String(state.depth);
    const cursor = Math.round(state.cursor * 100);
    if (String(stepPick.value) !== String(cursor)) stepPick.value = String(cursor);
    stepOut.textContent = String(cursor);

    say(Core.describe(state), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const clampProbe = (p) => Core.moveProbe(state, p).probe;
  const describeProbe = (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;

  const probeHandle = board.handle("probe", state.probe, {
    r: 4, step: 2, shift: 8, layer: handlesLayer,
    label: "Probe point. Drag it, or focus it and use the arrow keys to move it.",
    describe: describeProbe,
    clamp: clampProbe,
    onMove: (p) => { state = Core.moveProbe(state, p); render(); },
  });

  function advance() {
    state = Core.next(state);
    render();
  }

  nextBtn.addEventListener("click", advance);
  document.getElementById("board").addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    advance();
  });
  levelPick.addEventListener("input", () => {
    state = Core.setDepth(state, Number(levelPick.value));
    render();
  });
  stepPick.addEventListener("input", () => {
    state = Core.setCursor(state, Number(stepPick.value) / 100);
    render();
  });
  gridCheck.addEventListener("change", render);
  newBtn.addEventListener("click", () => {
    state = Core.start({});
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "n" || e.key === "N") advance();
    else if (e.key === "r" || e.key === "R") { state = Core.start({}); render(); }
  });

  board.onTheme(render);
  render();
})();
