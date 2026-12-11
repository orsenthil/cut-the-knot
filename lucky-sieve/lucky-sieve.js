"use strict";

/*
 * The page for Lucky Sieve: drawing and input only. The rules are in
 * lucky-sieve-core.js. The numbers sit in a square grid: a number still in
 * play is plain, a lucky one is ringed, a crossed one is struck through.
 */

(function () {
  const Core = LuckySieveCore;
  const gridEl = document.getElementById("grid");
  const statusEl = document.getElementById("status");
  const stepBtn = document.getElementById("stepBtn");
  const finishBtn = document.getElementById("finishBtn");
  const resetBtn = document.getElementById("resetBtn");
  const sizeEl = document.getElementById("sizeInput");

  let state = Core.start({});

  function ordinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js).
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    gridEl.style.setProperty("--cols", state.size);
    gridEl.textContent = "";
    const next = Core.nextCandidate(state);
    for (let m = 1; m <= state.n; m++) {
      const w = state.which[m - 1];
      const cell = document.createElement("span");
      cell.className =
        "cell" +
        (w === Core.LUCKY ? " lucky" : w === Core.CROSSED ? " crossed" : "") +
        (m === next ? " next" : "");
      cell.textContent = m;
      cell.setAttribute("role", "listitem");
      cell.setAttribute("aria-label", `${m}: ${w === Core.LUCKY ? "lucky" : w === Core.CROSSED ? "crossed out" : "still in"}`);
      gridEl.appendChild(cell);
    }
    const more = Core.canStep(state);
    stepBtn.disabled = !more;
    finishBtn.disabled = !more;
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function doStep() {
    const m = Core.nextCandidate(state);
    state = Core.step(state);
    render();
    if (Core.result(state) === "done") {
      say(`The sieve is done: ${Core.luckyNumbers(state).length} lucky numbers up to ${state.n}.`, "done");
    } else {
      say(`${m} is lucky: every ${ordinal(m)} number still in the list was crossed out.`);
    }
  }

  function doFinish() {
    state = Core.finish(state);
    render();
    say(`The sieve is done: ${Core.luckyNumbers(state).length} lucky numbers up to ${state.n}.`, "done");
  }

  function reset() {
    state = Core.start({ size: sizeEl.value });
    sizeEl.value = state.size;
    say(`A table of ${state.n} numbers. Press "One step" to cross out every 2nd number still in the list.`);
    render();
  }

  stepBtn.addEventListener("click", doStep);
  finishBtn.addEventListener("click", doFinish);
  resetBtn.addEventListener("click", reset);
  sizeEl.addEventListener("change", reset);
  reset();
})();
