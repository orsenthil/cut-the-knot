"use strict";

/*
 * Stereo: drawing and input only; the dots are made in stereo-core.js.
 * One canvas: a strip at the top with two guide dots, then the square of random
 * dots. "Show the hidden shape" swaps the dots for the depth map they encode.
 */

(function () {
  const Core = StereoCore;
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const shapeSel = document.getElementById("shapeSel");
  const sizeSel = document.getElementById("sizeSel");
  const dotShapeRadios = document.querySelectorAll("input[name=dotShape]");
  const mapBox = document.getElementById("mapBox");
  const newBtn = document.getElementById("newBtn");

  const STRIP = 40; // room above the picture for the two guide dots

  let state = Core.start();
  state.explored = false;

  /** The shared status line; "done" is how the record sees a finished demo. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const token = (name, fallback) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

  function render() {
    const ps = state.pixelSize;
    const n = Core.gridSize(state);
    const ink = token("--ink", "#111");
    const bg = token("--stage", "#fff");
    const muted = token("--muted", "#888");
    const accent = token("--accent", "#36c");

    canvas.width = state.side;
    canvas.height = state.side + STRIP;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Two guide dots, as far apart as the far background repeats: look at them
    // so that each eye sees one, and a third appears between them.
    const mid = state.side / 2, gap = Core.separationPx(0) / 2;
    ctx.fillStyle = accent;
    for (const x of [mid - gap, mid + gap]) {
      ctx.beginPath();
      ctx.arc(x, STRIP / 2, 5, 0, 2 * Math.PI);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(0, STRIP);
    if (mapBox.checked) {
      const pic = Core.depthMap(state.shape, n);
      ctx.fillStyle = ink;
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
          if (!pic[x][y]) continue;
          ctx.globalAlpha = 0.15 + 0.85 * pic[x][y];
          ctx.fillRect(x * ps, y * ps, ps, ps);
        }
      ctx.globalAlpha = 1;
    } else {
      const rows = Core.picture(state);
      ctx.fillStyle = ink;
      ctx.beginPath();
      const round = state.pixelShape === "circle" && ps > 2;
      for (let y = 0; y < n; y++) {
        const row = rows[y];
        for (let x = 0; x < n; x++) {
          if (!row[x]) continue;
          if (round) {
            ctx.moveTo(x * ps + ps, y * ps + ps / 2);
            ctx.arc(x * ps + ps / 2, y * ps + ps / 2, ps / 2, 0, 2 * Math.PI);
          } else ctx.rect(x * ps, y * ps, ps, ps);
        }
      }
      ctx.fill();
    }
    ctx.strokeStyle = muted;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, n * ps - 1, n * ps - 1);
    ctx.restore();

    shapeSel.value = state.shape;
    sizeSel.value = String(state.pixelSize);
    for (const r of dotShapeRadios) r.checked = r.value === state.pixelShape;

    const shown = Core.describe(state) + (mapBox.checked ? " Showing the hidden shape, not the dots." : "");
    say(shown, Core.result(state));

    // The position for the player's record and the tutor: no dots, just the choices.
    if (window.Track) {
      window.Track.state({
        shape: state.shape, pixelSize: state.pixelSize, pixelShape: state.pixelShape,
        side: state.side, seed: state.seed, cells: n, showingMap: mapBox.checked,
        farSeparation: Core.separationPx(0), nearSeparation: Core.separationPx(1),
      });
    }
  }

  function apply(next) {
    if (!next) return;
    state = next;
    render();
  }

  shapeSel.addEventListener("change", () => apply(Core.setShape(state, shapeSel.value)));
  sizeSel.addEventListener("change", () => apply(Core.setPixelSize(state, sizeSel.value)));
  for (const r of dotShapeRadios) r.addEventListener("change", () => r.checked && apply(Core.setPixelShape(state, r.value)));
  mapBox.addEventListener("change", render);
  newBtn.addEventListener("click", () => apply(Core.newDots(state)));

  window.addEventListener("themechange", render);
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
  if (dark && dark.addEventListener) dark.addEventListener("change", render);

  render();
})();
