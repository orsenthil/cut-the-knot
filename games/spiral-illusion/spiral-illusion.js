"use strict";

/*
 * The page for the Unfolding Spirals Illusion: drawing and input only; the
 * geometry is in spiral-illusion-core.js. A square canvas shows the middle of
 * the applet's picture (nothing it draws reaches past the outer radius), five
 * sliders stand for its five scrollbars, and "Trace circles", an addition,
 * lays a true circle along one ring of each band.
 */

(function () {
  const Core = SpiralIllusionCore;
  const canvas = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const edgesBtn = document.getElementById("edgesBtn");
  const resetBtn = document.getElementById("resetBtn");
  const KEYS = Object.keys(Core.OPTIONS);
  const inputs = {};
  for (const key of KEYS) inputs[key] = document.getElementById(key);

  const VIEW = 2 * (Core.RADIUS + 7); // side of the square, in applet pixels
  // The tiles are the illusion's own colours, the same in both themes.
  const PAINT = { black: "#000000", white: "#ffffff", grey: "#808080" };

  let state = Core.start();

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    const side = canvas.clientWidth;
    if (!side) return;
    const pixels = Math.round(side * (window.devicePixelRatio || 1));
    if (canvas.width !== pixels || canvas.height !== pixels) {
      canvas.width = pixels;
      canvas.height = pixels;
    }
    const g = canvas.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAINT.white;
    g.fillRect(0, 0, pixels, pixels);
    const k = pixels / VIEW;
    g.setTransform(k, 0, 0, k, k * (VIEW / 2 - Core.CX), k * (VIEW / 2 - Core.CY));

    const list = Core.rings(state);
    for (const ring of list) {
      for (let i = 0; i < 2 * ring.N; i++) {
        const points = Core.arcPolygon(ring, i);
        if (!points) continue;
        g.beginPath();
        g.moveTo(points[0].x, points[0].y);
        for (let j = 1; j < points.length; j++) g.lineTo(points[j].x, points[j].y);
        g.closePath();
        g.fillStyle = PAINT[Core.colourOf(i)];
        g.fill("evenodd");
      }
    }

    if (state.edges) {
      g.strokeStyle = getComputedStyle(document.documentElement)
        .getPropertyValue("--bad").trim();
      g.lineWidth = 1.5;
      const middle = Math.floor(state.rings / 2);
      for (const ring of list) {
        // Only for a ring that fits outside the middle.
        if (ring.k !== middle || Core.ringKind(ring) !== "whole") continue;
        g.beginPath();
        g.arc(Core.CX, Core.CY, (ring.inner + ring.outer) / 2, 0, 2 * Math.PI);
        g.stroke();
      }
    }
  }

  function render() {
    for (const key of KEYS) {
      inputs[key].value = String(state[key]);
      const shown = key === "pieces" ? 6 * state.pieces : state[key];
      document.getElementById(key + "Out").textContent = String(shown);
    }
    inputs.pieces.setAttribute("aria-valuetext", 6 * state.pieces + " pieces");
    edgesBtn.setAttribute("aria-pressed", String(state.edges));
    draw();
    let text = Core.status(state);
    if (state.edges) {
      const middle = Math.floor(state.rings / 2);
      const traced = Core.rings(state)
        .filter((r) => r.k === middle && Core.ringKind(r) === "whole").length;
      text += traced
        ? " The red lines are " + (traced === 1 ? "a true circle." : "true circles.")
        : " No middle ring is whole here, so there is no circle to trace.";
    }
    say(text, Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  for (const key of KEYS) {
    inputs[key].addEventListener("input", () =>
      apply({ type: "option", key, value: inputs[key].value }));
  }
  edgesBtn.addEventListener("click", () => apply({ type: "edges" }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));
  window.addEventListener("resize", draw);
  window.addEventListener("themechange", draw);

  render();
})();
