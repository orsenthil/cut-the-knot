"use strict";

/*
 * Rotating Top Illusion (Benham's Top): SVG drawing, animation loop, and input
 * only. The geometry and timing rules live in top-illusion-core.js. The disk
 * sits centered in a 360x360 Geom SVG board and rotates smoothly via
 * requestAnimationFrame when running.
 */

(() => {
  const Core = TopIllusionCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const actBtn = document.getElementById("actBtn");
  const resetBtn = document.getElementById("resetBtn");
  const variantInputs = Array.from(document.querySelectorAll('input[name="variant"]'));
  const speedInputs = Array.from(document.querySelectorAll('input[name="speed"]'));
  const widthRange = document.getElementById("widthRange");
  const widthOut = document.getElementById("widthOut");
  const openingRange = document.getElementById("openingRange");
  const openingOut = document.getElementById("openingOut");

  const CX = Core.CENTER;
  const CY = Core.CENTER;

  let state = Core.start();
  let rafId = null;
  let lastTime = null;

  // Build SVG layers once; update attributes in place.
  const baseLayer = board.layer("base");
  const diskLayer = board.layer("disk");

  board.circle({ x: CX, y: CY }, Core.DEFAULT_RADIUS, "disk-rim", baseLayer);

  const rotor = board.el("g", { transform: `rotate(0 ${CX} ${CY})` }, "top-rotor", diskLayer);
  const sectorEl = board.el("path", { d: "" }, "top-sector", rotor);
  const arcEls = [];
  for (let idx = 0; idx < Core.GROUPS * Core.GROUPS; idx++) {
    arcEls.push(board.el("path", { d: "" }, "top-arc", rotor));
  }
  board.circle({ x: CX, y: CY }, 2.5, "center-pin", diskLayer);

  /** A demo has no win/loss: status only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function applyRotation() {
    const deg = (state.angle * 180) / Math.PI;
    rotor.setAttribute("transform", `rotate(${deg.toFixed(2)} ${CX} ${CY})`);
  }

  function syncControls() {
    actBtn.textContent = state.running ? "Stop" : "Start";
    actBtn.setAttribute("aria-pressed", state.running ? "true" : "false");
    variantInputs.forEach((input) => {
      input.checked = Number(input.value) === state.variant;
    });
    speedInputs.forEach((input) => {
      input.checked = (input.value === "fast") === state.fast;
    });
    widthRange.value = String(state.lineWidth);
    widthOut.textContent = String(state.lineWidth);
    openingRange.value = String(state.opening);
    openingOut.textContent = state.opening + "\u00b0";
  }

  function render() {
    const g = Core.compute(state);

    // Solid black sector
    if (g.sector.visible) {
      sectorEl.setAttribute(
        "d",
        Core.sectorPath(CX, CY, g.sector.radius, g.sector.startDeg, g.sector.extentDeg)
      );
      sectorEl.style.display = "";
    } else {
      sectorEl.setAttribute("d", "");
      sectorEl.style.display = "none";
    }

    // 16 concentric arcs
    for (let idx = 0; idx < g.arcs.length; idx++) {
      const a = g.arcs[idx];
      const el = arcEls[idx];
      el.setAttribute("d", Core.arcPath(CX, CY, a.midRadius, a.startDeg, a.extentDeg));
      el.setAttribute("stroke-width", String(a.width));
    }

    applyRotation();
    syncControls();

    const variantLabel = state.variant === 2 ? "Variant 2 (Benham's disk)" : "Variant 1 (interleaved)";
    const speedLabel = state.fast ? `Fast (${g.hz.toFixed(1)} rev/s)` : `Slow (${g.hz.toFixed(1)} rev/s)`;
    const sectorNote = g.sector.visible
      ? `${g.sector.extentDeg}\u00b0 dark sector`
      : "no dark sector";

    if (state.running) {
      say(
        `Spinning ${speedLabel} \u2014 ${variantLabel}, line width ${state.lineWidth}, arc angle ${state.opening}\u00b0 (${sectorNote}).`
      );
    } else {
      say(
        `Stopped \u2014 ${variantLabel}, line width ${state.lineWidth}, arc angle ${state.opening}\u00b0 (${sectorNote}). Press Start to spin the disk.`
      );
    }

    if (window.Track) window.Track.state(state);
  }

  function tick(now) {
    if (!state.running) {
      rafId = null;
      lastTime = null;
      return;
    }
    if (lastTime !== null) {
      const dt = Math.min(100, Math.max(0, now - lastTime));
      state = Core.advance(state, dt);
      applyRotation();
    }
    lastTime = now;
    rafId = window.requestAnimationFrame(tick);
  }

  function startSpin() {
    if (state.running) return;
    state = Core.withRunning(state, true);
    render();
    lastTime = null;
    rafId = window.requestAnimationFrame(tick);
  }

  function stopSpin() {
    if (!state.running) return;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = null;
    state = Core.withRunning(state, false);
    render();
  }

  actBtn.addEventListener("click", () => {
    if (state.running) stopSpin();
    else startSpin();
  });

  variantInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.withVariant(state, Number(input.value));
      render();
    });
  });

  speedInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.withFast(state, input.value === "fast");
      render();
    });
  });

  widthRange.addEventListener("input", () => {
    state = Core.withLineWidth(state, Number(widthRange.value));
    render();
  });

  openingRange.addEventListener("input", () => {
    state = Core.withOpening(state, Number(openingRange.value));
    render();
  });

  resetBtn.addEventListener("click", () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = null;
    state = Core.start();
    render();
  });

  // Keyboard support on the SVG disk: Space/Enter toggles spin; Left/Right steps angle when stopped.
  board.root.addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (state.running) stopSpin();
      else startSpin();
    } else if (!state.running && (e.key === "ArrowRight" || e.key === "ArrowDown")) {
      e.preventDefault();
      state = Core.step(state, e.shiftKey ? 3 : 1);
      render();
    } else if (!state.running && (e.key === "ArrowLeft" || e.key === "ArrowUp")) {
      e.preventDefault();
      state = Core.step(state, e.shiftKey ? -3 : -1);
      render();
    }
  });

  board.onTheme(render);
  render();
})();
