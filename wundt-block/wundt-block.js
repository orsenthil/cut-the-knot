"use strict";

/*
 * The page for Wundt Block: drawing and input only. Every outline point
 * comes from wundt-block-core.js, which rebuilds the two laminas from the
 * four raw slider values. A 500 x 320 SVG holds the two curved strips; a
 * focusable grip sits in the middle of each strip and can be dragged or
 * moved with the arrow keys, and a strip itself can be grabbed anywhere
 * and dragged (grabbing one also brings it to the front). The four range
 * inputs are the applet's four scrollbars, with their reachable ranges.
 */

(function () {
  const Core = WundtBlockCore;
  const W = Core.BOARD.width;
  const H = Core.BOARD.height;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const sliders = {};
  const readouts = {};
  for (const key of Core.OPTIONS) {
    sliders[key] = document.getElementById(key);
    readouts[key] = document.getElementById(key + "Out");
  }

  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const shapes = board.layer("shapes");
  const handlesLayer = board.layer("handles");

  // One polygon per lamina, created once and repainted by .set(...).
  const strips = [
    board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], "lamina lamina-0", shapes),
    board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], "lamina lamina-1", shapes),
  ];

  let state = Core.start();
  let drag = null;

  /**
   * Shows a line under the picture. This illustration has no win or loss,
   * so no kind is passed.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function clampGrip(p) {
    return {
      x: Geom.clamp(p.x, 10, W - 10),
      y: Geom.clamp(p.y, 10, H - 10),
    };
  }

  /** Repaint everything from the position; the only place that speaks. */
  function render() {
    // Draw in stacking order: the lamina on top is appended last.
    for (const index of state.order) {
      const lam = Core.lamina(state, index);
      strips[index].set(lam.points);
      shapes.appendChild(strips[index].node);
    }
    for (let i = 0; i < 2; i++) grips[i].set(Core.handlePoint(state, i));

    const params = Core.derived(state);
    sliders.radius.value = String(state.radius);
    sliders.gap.value = String(state.gap);
    sliders.sweep.value = String(state.sweep);
    sliders.lower.value = String(state.lower);
    readouts.radius.textContent = `${Math.round(params.R)}`;
    readouts.gap.textContent = `${Math.round(params.D)}`;
    readouts.sweep.textContent = `${((params.Alpha * 180) / Math.PI).toFixed(1)}°`;
    readouts.lower.textContent = `${state.lower}%`;

    say(Core.describe(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const grips = [0, 1].map((index) => board.handle(
    index === 0 ? "upper lamina" : "lower lamina",
    Core.handlePoint(state, index),
    {
      r: 11,
      step: 5,
      shift: 20,
      layer: handlesLayer,
      label: (index === 0 ? "Upper lamina grip" : "Lower lamina grip") +
        ". Drag it, or focus it and use the arrow keys to move this lamina",
      describe: (p) => `grip at ${Math.round(p.x)}, ${Math.round(p.y)} on a ${W} by ${H} board`,
      clamp: clampGrip,
      onMove: (p) => {
        state = Core.moveHandleTo(state, index, p);
        render();
      },
    }));

  for (const key of Core.OPTIONS) {
    sliders[key].addEventListener("input", () => {
      state = Core.option(state, key, sliders[key].value);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  // Grab a lamina by its body (the grips have their own pointer handling
  // in Geom). The grabbed lamina is promoted to the front, then follows
  // the pointer by the same step, kept on the board by its grip.
  svg.addEventListener("pointerdown", (e) => {
    if (grips.some((g) => g.node === e.target)) return;
    const local = board.toLocal(e.clientX, e.clientY);
    const hit = Core.hitTest(state, local);
    if (hit < 0) return;
    state = Core.grab(state, hit);
    drag = {
      index: hit,
      start: local,
      centre: { ...state.centres[hit] },
      base: state,
    };
    if (svg.setPointerCapture) {
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
    }
    grips[hit].node.focus();
    e.preventDefault();
    render();
  });

  svg.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const local = board.toLocal(e.clientX, e.clientY);
    const desired = {
      x: drag.centre.x + (local.x - drag.start.x),
      y: drag.centre.y + (local.y - drag.start.y),
    };
    const off = Core.handleOffset(drag.base);
    const grip = clampGrip({ x: desired.x + off.x, y: desired.y + off.y });
    const clampedCentre = { x: grip.x - off.x, y: grip.y - off.y };
    state = Core.moveLamina(
      drag.base, drag.index,
      clampedCentre.x - drag.centre.x, clampedCentre.y - drag.centre.y);
    render();
    e.preventDefault();
  });

  const endDrag = () => { drag = null; };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

  // A theme flip changes only CSS here, but redraw through the same path.
  board.onTheme(render);

  render();
})();
