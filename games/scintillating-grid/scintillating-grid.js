"use strict";

/*
 * The page for the scintillating grid: drawing and input only. The geometry is
 * in scintillating-grid-core.js. One canvas shows the applet's 360 x 358
 * board, scaled to the screen; two sliders and the "Switch colors" box are the
 * applet's own controls, and Reset brings back its starting picture. There is
 * nothing to win: the record counts the page as seen once it has been explored.
 */

(function () {
  const Core = ScintillatingGridCore;
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const partInput = document.getElementById("partInput");
  const switchBox = document.getElementById("switchBox");
  const nOut = document.getElementById("nOut");
  const partOut = document.getElementById("partOut");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /** The line under the picture. A demo has no win or loss to report. */
  function say(text) {
    statusEl.textContent = text;
  }

  /* The picture's colours are fixed ones, so a theme change leaves it alone. */
  function draw() {
    const g = Core.layout(state);
    const c = Core.colors(state);
    const cssWidth = canvas.clientWidth || g.width;
    const w = Math.round(cssWidth * (window.devicePixelRatio || 1));
    const h = Math.round((w * g.height) / g.width);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w / g.width, 0, 0, h / g.height, 0, 0);
    ctx.fillStyle = c.background;
    ctx.fillRect(0, 0, g.width, g.height);
    for (const op of g.ops) {
      if (op.kind === "square") {
        ctx.fillStyle = c.figure;
        ctx.fillRect(op.x, op.y, op.size, op.size);
      } else {
        ctx.fillStyle = c.disc;
        ctx.beginPath();
        ctx.arc(op.cx, op.cy, op.r, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    // The applet's one-pixel frame, in the figure colour.
    ctx.fillStyle = c.figure;
    ctx.fillRect(0, 0, g.width, 1);
    ctx.fillRect(0, g.height - 1, g.width, 1);
    ctx.fillRect(0, 0, 1, g.height);
    ctx.fillRect(g.width - 1, 0, 1, g.height);
  }

  function render() {
    nInput.value = String(state.n);
    partInput.value = String(state.part);
    switchBox.checked = state.switched;
    nOut.textContent = String(state.n);
    partOut.textContent = `${state.part}%`;
    draw();
    const text = Core.describe(state);
    canvas.setAttribute("aria-label", `Grid of squares with a grey disc on each crossing. ${text}`);
    say(text);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function use(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  nInput.addEventListener("input", () => use({ type: "n", value: Number(nInput.value) }));
  partInput.addEventListener("input", () => use({ type: "part", value: Number(partInput.value) }));
  switchBox.addEventListener("change", () => use({ type: "switch" }));
  resetBtn.addEventListener("click", () => use({ type: "reset" }));
  window.addEventListener("resize", draw);

  render();
})();
