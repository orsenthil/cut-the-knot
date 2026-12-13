"use strict";

/*
 * Möbius Strip Viewer: the page for ViewP. Drawing and input only; the
 * geometry is in view-p-core.js.
 *
 * A canvas shows the band in perspective: N patches along, M across, joined
 * after H half turns, with the width L. Dragging spins it (and it keeps
 * spinning after the release, as the applet's inertia does); a click stops it;
 * Alt-dragging zooms; a right click removes the patch under the pointer and
 * another right click brings it back. The radio buttons pick the applet's
 * Frame only / Solid drawing, the checkboxes add the generators (the patch
 * outlines) and see-through colours, and the four inputs set H, N, M and L.
 * The canvas itself takes the keyboard: the arrow keys turn the band, + and -
 * zoom, space stops the spin and R resets.
 */

(function () {
  const Core = ViewPCore;
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");

  const W = 480;
  const H = 400;
  const view = { width: W, height: H };
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const $ = (id) => document.getElementById(id);
  const modeInputs = Array.from(document.querySelectorAll('input[name="mode"]'));
  const generatorsBox = $("generators");
  const transparentBox = $("transparent");
  const halfTurnsIn = $("halfTurns");
  const patchesNIn = $("patchesN");
  const patchesMIn = $("patchesM");
  const lengthIn = $("length");
  const lengthOut = $("lengthOut");
  const resetBtn = $("resetBtn");

  let state = {
    options: { ...Core.DEFAULTS },
    mode: "frame",
    generators: false,
    transparent: false,
    zoom: Core.SIZE_FACTOR,
    spin: [0, 0, 0],
    // A three-quarter view, so the band opens as a band and not as a ring.
    matrix: Core.rotationMatrix([0.9, -0.5, 0]),
    hidden: [],
  };
  let surf = Core.surface(state.options);
  let touched = false;
  let drag = null;
  let lastTap = null;

  /* ------------------------------------------------------------ the status */

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function summary() {
    const { H: turns, N, M } = state.options;
    const side = Core.oneSided(turns) ? "one side and one edge" : "two sides and two edges";
    const patches = `${N * M} patch${N * M === 1 ? "" : "es"}`;
    const removed = state.hidden.length
      ? ` ${state.hidden.length} removed.` : "";
    return `${patches} (${N} along, ${M} across), ${turns} half turn${turns === 1 ? "" : "s"}: ${side}.${removed}`;
  }

  /* -------------------------------------------------------------- drawing */

  const token = (styles, name, fallback) => styles.getPropertyValue(name).trim() || fallback;

  function draw() {
    const styles = getComputedStyle(document.documentElement);
    const stage = token(styles, "--stage", "#f3f5f8");
    const ink = token(styles, "--ink", "#1f2430");
    const accent = token(styles, "--accent", "#5b4ee8");
    const good = token(styles, "--good", "#15803d");

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = stage;
    ctx.fillRect(0, 0, W, H);

    const sc = Core.scene(surf, state.matrix, view, state.zoom);
    const order = Core.sortOrder(sc); // farthest first, so near patches paint over
    const hidden = new Set(state.hidden);
    for (const k of order) {
      if (hidden.has(k)) continue;
      const face = sc.faces[k];
      const poly = face.polygon;
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();

      // The two sides of the band get the two hues of the applet's
      // "greenish and bluish" faces; the light decides which is which.
      const colour = face.brightness >= 0 ? accent : good;
      if (state.mode === "solid") {
        const shade = Math.min(1, Math.abs(face.brightness));
        ctx.globalAlpha = state.transparent ? 0.3 : 0.18 + 0.72 * shade;
        ctx.fillStyle = colour;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (state.mode === "frame" || state.generators) {
        ctx.globalAlpha = state.mode === "frame" ? 0.85 : 0.45;
        ctx.strokeStyle = state.mode === "frame" ? colour : ink;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  /** The position, as plain data, for the player's record and the tutor. */
  function position() {
    const round = (v) => Math.round(v * 1e4) / 1e4;
    const { H: turns, N, M, L } = state.options;
    return {
      H: turns,
      N,
      M,
      L,
      mode: state.mode,
      generators: state.generators,
      transparent: state.transparent,
      zoom: round(state.zoom),
      spin: state.spin.map(round),
      matrix: state.matrix.flat().map(round),
      hidden: state.hidden.length,
    };
  }

  function render() {
    draw();
    say(summary(), touched ? "done" : null);
    if (window.Track) window.Track.state(position());
  }

  /* --------------------------------------------------------------- input */

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * W) / rect.width,
      y: ((e.clientY - rect.top) * H) / rect.height,
    };
  }

  function stopSpin() {
    state.spin = [0, 0, 0];
  }

  function zoomBy(delta) {
    state.zoom = Core.clamp(state.zoom + delta, Core.RANGES.sizeFactor.min, Core.RANGES.sizeFactor.max);
    touched = true;
    render();
  }

  function hideAt(p) {
    const sc = Core.scene(surf, state.matrix, view, state.zoom);
    const k = Core.pick(sc, Core.sortOrder(sc), p, state.hidden);
    if (k < 0) return;
    state.hidden = Core.toggleHidden(state.hidden, k);
    touched = true;
    render();
  }

  canvas.addEventListener("pointerdown", (e) => {
    canvas.focus();
    const p = canvasPoint(e);
    if (e.button === 2) return; // the contextmenu handler removes the patch
    if (e.button !== 0) return;
    // A press starts from rest, as PRenderCanvas.mousePressed does; a drag
    // then builds the spin up and it keeps going after the release.
    stopSpin();
    drag = { x: p.x, y: p.y, zoom: e.altKey, moved: false, touch: e.pointerType === "touch" };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch (err) {
      // A synthetic pointer event has no active pointer to capture; a real
      // mouse, pen or finger always does.
    }
    e.preventDefault();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = canvasPoint(e);
    const dx = p.x - drag.x;
    const dy = p.y - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true;
    if (drag.zoom) {
      state.zoom = Core.clamp(state.zoom - dy / 100,
        Core.RANGES.sizeFactor.min, Core.RANGES.sizeFactor.max);
    } else {
      // PRenderCanvas.mouseDragged, in the applet's own order.
      state.spin[1] = dx * 0.008 + state.spin[0] / 10;
      state.spin[0] = dy * 0.008 + state.spin[1] / 10;
    }
    drag.x = p.x;
    drag.y = p.y;
    touched = true;
    render();
  });

  function endDrag(e) {
    if (!drag) return;
    const p = canvasPoint(e);
    if (drag.touch && !drag.moved) {
      // Touch has no right button: a double tap removes a patch.
      const now = Date.now();
      if (lastTap && now - lastTap.time < 400 &&
        Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 24) {
        hideAt(p);
        lastTap = null;
      } else {
        lastTap = { time: now, x: p.x, y: p.y };
      }
    }
    drag = null;
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", () => { drag = null; });
  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    hideAt(canvasPoint(e));
  });

  const TURN = 0.08;
  canvas.addEventListener("keydown", (e) => {
    let angles = null;
    switch (e.key) {
      case "ArrowLeft": angles = [0, -TURN, 0]; break;
      case "ArrowRight": angles = [0, TURN, 0]; break;
      case "ArrowUp": angles = [-TURN, 0, 0]; break;
      case "ArrowDown": angles = [TURN, 0, 0]; break;
      case "+": case "=": zoomBy(0.05); break;
      case "-": case "_": zoomBy(-0.05); break;
      case " ": stopSpin(); break;
      case "r": case "R": reset(); break;
      default: return;
    }
    if (angles) {
      state.matrix = Core.matMul(state.matrix, Core.rotationMatrix(angles));
      touched = true;
      render();
    }
    e.preventDefault();
  });

  /* ------------------------------------------------------------ controls */

  function readOptions() {
    return {
      H: Number(halfTurnsIn.value),
      N: Number(patchesNIn.value),
      M: Number(patchesMIn.value),
      L: Number(lengthIn.value) / 100,
    };
  }

  function applyOptions() {
    state.options = Core.options(readOptions());
    // The applet rebuilds the geometry from scratch, so removed patches go.
    state.hidden = [];
    surf = Core.surface(state.options);
    stopSpin();
    halfTurnsIn.value = state.options.H;
    patchesNIn.value = state.options.N;
    patchesMIn.value = state.options.M;
    lengthIn.value = Math.round(state.options.L * 100);
    lengthOut.textContent = state.options.L.toFixed(2);
    touched = true;
    render();
  }

  for (const input of [halfTurnsIn, patchesNIn, patchesMIn, lengthIn]) {
    input.addEventListener(input === lengthIn ? "input" : "change", applyOptions);
  }

  modeInputs.forEach((input) => input.addEventListener("change", () => {
    if (!input.checked) return;
    state.mode = input.value;
    generatorsBox.disabled = state.mode !== "solid";
    transparentBox.disabled = state.mode !== "solid";
    touched = true;
    render();
  }));
  generatorsBox.addEventListener("change", () => {
    state.generators = generatorsBox.checked;
    touched = true;
    render();
  });
  transparentBox.addEventListener("change", () => {
    state.transparent = transparentBox.checked;
    touched = true;
    render();
  });

  function reset() {
    state = {
      options: { ...Core.DEFAULTS },
      mode: "frame",
      generators: false,
      transparent: false,
      zoom: Core.SIZE_FACTOR,
      spin: [0, 0, 0],
      matrix: Core.rotationMatrix([0.9, -0.5, 0]),
      hidden: [],
    };
    surf = Core.surface(state.options);
    modeInputs.forEach((input) => { input.checked = input.value === "frame"; });
    generatorsBox.checked = false;
    generatorsBox.disabled = true;
    transparentBox.checked = false;
    transparentBox.disabled = true;
    halfTurnsIn.value = Core.DEFAULTS.H;
    patchesNIn.value = Core.DEFAULTS.N;
    patchesMIn.value = Core.DEFAULTS.M;
    lengthIn.value = Math.round(Core.DEFAULTS.L * 100);
    lengthOut.textContent = Core.DEFAULTS.L.toFixed(2);
    touched = false;
    render();
  }
  resetBtn.addEventListener("click", reset);

  /* ------------------------------------------------------------- the loop */

  // PRenderCanvas.run wakes every 40 ms and applies the spin matrix once.
  let last = performance.now();
  let owed = 0;
  function frame(now) {
    const dt = Math.min(200, now - last);
    last = now;
    if (state.spin[0] || state.spin[1] || state.spin[2]) {
      owed += dt;
      let steps = 0;
      while (owed >= 40 && steps < 5) {
        state.matrix = Core.matMul(state.matrix, Core.rotationMatrix(state.spin));
        owed -= 40;
        steps++;
      }
      if (steps) render();
    } else {
      owed = 0;
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener("themechange", render);
  render();
  requestAnimationFrame(frame);
})();
