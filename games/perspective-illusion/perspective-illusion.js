"use strict";

/*
 * The page for Perspective Illusion: drawing and input only. The geometry of
 * the fan and the red square is in perspective-illusion-core.js. The SVG is
 * the applet's 400x300 canvas; two sliders set the number of lines and how
 * strongly they converge, and the picture is redrawn on every change.
 */

(() => {
  const Core = PerspectiveIllusionCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const linesInput = document.getElementById("lines");
  const linesVal = document.getElementById("linesVal");
  const diffInput = document.getElementById("diff");
  const diffVal = document.getElementById("diffVal");
  const resetBtn = document.getElementById("newBtn");

  const CANVAS = { width: Core.WIDTH, height: Core.HEIGHT };
  const fanLayer = board.layer("fan");
  const squareLayer = board.layer("square");

  let state = Core.start();
  const fanNodes = [];
  const squareNodes = [];

  /** Status text, never a win or a loss: this is an illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const L = Core.layout(state, CANVAS);

    for (let i = 0; i < L.fan.length; i++) {
      if (!fanNodes[i]) fanNodes[i] = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "fan-line", fanLayer);
      fanNodes[i].set({ x: L.fan[i].x1, y: L.fan[i].y1 }, { x: L.fan[i].x2, y: L.fan[i].y2 });
      fanNodes[i].show(true);
    }
    for (let i = L.fan.length; i < fanNodes.length; i++) fanNodes[i].show(false);

    for (let i = 0; i < L.square.lines.length; i++) {
      if (!squareNodes[i]) squareNodes[i] = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "square-line", squareLayer);
      const ln = L.square.lines[i];
      squareNodes[i].set({ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 });
    }

    linesInput.value = String(state.N);
    linesVal.textContent = String(state.N);
    diffInput.value = String(state.Diff);
    diffVal.textContent = String(state.Diff);

    const gap = state.Diff === 0
      ? `evenly spaced ${L.LSide} px apart and exactly parallel`
      : `gaps of ${L.LSide} px at the left and ${L.RSide} px at the right`;
    say(`${state.N} lines, ${gap}. The red square is still ${L.square.side} by ${L.square.side}.`);

    if (window.Track) window.Track.state(state);
  }

  linesInput.addEventListener("input", () => {
    state = Core.withSetting(state, "N", linesInput.value);
    render();
  });
  diffInput.addEventListener("input", () => {
    state = Core.withSetting(state, "Diff", diffInput.value);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
    linesInput.focus();
  });

  render();
})();
