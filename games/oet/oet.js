"use strict";

/*
 * The page for OET: drawing and input only. The rule and the run are in
 * oet-core.js.
 *
 * The play area has two parts. On top, the starting number is a row of digit
 * wheels: press a wheel's top half to raise it, its bottom half to lower it,
 * drag it up or down, or focus it and use the arrow keys. Below, the run is
 * listed step by step, with the loop at the end marked. Changing the base or
 * the number of digits makes a new starting number, as the applet does; the
 * "Autonomous digits" box decides whether a wheel that wraps carries into its
 * neighbour (unchecked) or not (checked).
 */

(() => {
  const Core = OetCore;
  const el = (id) => document.getElementById(id);
  const stageEl = el("stage");
  const digitsEl = el("digits");
  const sequenceEl = el("sequence");
  const baseInput = el("baseInput");
  const lengthInput = el("lengthInput");
  const autoInput = el("autoInput");
  const newBtn = el("newBtn");
  const statusEl = el("status");

  let state = Core.start({ base: 10, length: 10 });
  let digitButtons = [];

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const digitLabel = (i, v) =>
    `Digit ${i + 1} of ${state.digits.length}: ${Core.DIGITS[v]}. ` +
    "Press the top half to raise it or the bottom half to lower it; arrow keys work too.";

  function buildDigits() {
    digitsEl.textContent = "";
    digitButtons = state.digits.map((v, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "digit";
      btn.dataset.index = String(i);
      btn.setAttribute("aria-label", digitLabel(i, v));
      btn.textContent = Core.DIGITS[v];
      wireDigit(btn, i);
      digitsEl.append(btn);
      return btn;
    });
  }

  function updateDigits() {
    if (digitButtons.length !== state.digits.length) {
      buildDigits();
      return;
    }
    state.digits.forEach((v, i) => {
      const btn = digitButtons[i];
      btn.textContent = Core.DIGITS[v];
      btn.setAttribute("aria-label", digitLabel(i, v));
    });
  }

  function bumpDigit(index, delta) {
    const next = Core.bump(state, index, delta);
    if (!next) return;
    state = next;
    render();
    digitButtons[index]?.focus();
  }

  function wireDigit(btn, index) {
    let startY = null;
    let moved = 0;
    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      startY = e.clientY;
      moved = 0;
      btn.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    btn.addEventListener("pointermove", (e) => {
      if (startY === null) return;
      const steps = Math.trunc((startY - e.clientY) / 14);
      if (steps !== moved) {
        bumpDigit(index, steps - moved);
        moved = steps;
      }
    });
    const end = (e) => {
      if (startY === null) return;
      if (moved === 0 && e.type === "pointerup") {
        const r = btn.getBoundingClientRect();
        bumpDigit(index, e.clientY < r.top + r.height / 2 ? 1 : -1);
      }
      startY = null;
      moved = 0;
    };
    btn.addEventListener("pointerup", end);
    btn.addEventListener("pointercancel", end);
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        bumpDigit(index, 1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        bumpDigit(index, -1);
      }
    });
  }

  function renderSequence() {
    const run = Core.iterate(state);
    sequenceEl.textContent = "";
    run.values.forEach((value, i) => {
      const { even, odd } = Core.counts(Core.parse(value, state.base));
      const li = document.createElement("li");
      li.className = "step";
      if (run.cycleStart >= 0 && i > run.cycleStart) li.classList.add("cycle");
      if (run.cycleStart >= 0 && i === run.values.length - 1) li.classList.add("repeat");
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = value;
      const why = document.createElement("span");
      why.className = "why";
      why.textContent =
        i === 0
          ? `${even} even, ${odd} odd, ${even + odd} in all`
          : i === run.values.length - 1 && run.cycleStart >= 0
            ? `back to step ${run.cycleStart + 1}`
            : `${even} even, ${odd} odd, ${even + odd} in all`;
      li.append(num, why);
      sequenceEl.append(li);
    });
    if (run.cycleStart >= 0) {
      const loop = run.values.slice(run.cycleStart, run.values.length - 1);
      const steps = run.values.length - 1 - run.cycleStart;
      const stepWord = `${steps} step${steps === 1 ? "" : "s"}`;
      say(
        loop.length > 1
          ? `The numbers loop (${loop.join(" → ")}): ${loop[0]} comes back after ${stepWord}.`
          : `The numbers settle on ${loop[0]}: it comes back after ${stepWord}.`,
        "done",
      );
    } else {
      say(`No repeat within ${state.maxIter} steps.`);
    }
  }

  function render() {
    updateDigits();
    renderSequence();
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ digits: state.digits, base: state.base, connected: state.connected });
  }

  function regenerate() {
    const base = Math.min(Core.MAX_BASE, Math.max(Core.MIN_BASE, parseInt(baseInput.value, 10) || 10));
    const length = Math.min(Core.MAX_LENGTH, Math.max(1, parseInt(lengthInput.value, 10) || 10));
    baseInput.value = String(base);
    lengthInput.value = String(length);
    state = Core.start({ base, length, connected: !autoInput.checked });
    render();
  }

  baseInput.addEventListener("change", regenerate);
  lengthInput.addEventListener("change", regenerate);
  autoInput.addEventListener("change", () => {
    state = { ...state, connected: !autoInput.checked };
    render();
  });
  newBtn.addEventListener("click", regenerate);

  render();
})();
