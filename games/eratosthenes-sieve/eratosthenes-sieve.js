"use strict";

/*
 * The page for the Sieve of Eratosthenes: drawing and input only; the sieve
 * is in eratosthenes-sieve-core.js. An SVG grid, as near square as the applet
 * made it, shows the numbers 1 to N: a box round each prime, a cross through
 * each number struck out, and shading on the latest strikes. One button does
 * a step, and a number box with -100 and +100 arrows sets N. This is a
 * demonstration, so there is no win or loss; it is done when the sieve stops.
 */

(function () {
  const Core = EratosthenesSieveCore;
  const statusEl = document.getElementById("status");
  const listEl = document.getElementById("primeList");
  const stepBtn = document.getElementById("stepBtn");
  const resetBtn = document.getElementById("resetBtn");
  const downBtn = document.getElementById("downBtn");
  const upBtn = document.getElementById("upBtn");
  const sizeInput = document.getElementById("sizeInput");
  const scroller = document.getElementById("scroller");
  const svg = document.getElementById("board");

  const CELL = 40; // one square of the grid, in drawing units
  const board = Geom.board(svg);
  const cellsLayer = board.layer("cells");

  let state = Core.start({});
  let cells = [];

  /**
   * Shows a line under the grid. "done" tells the player's record that the
   * sieve has finished; there is no win or loss in this demonstration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Lays out an empty grid for the current N. */
  function build() {
    const { cols, rows } = Core.grid(state.n);
    board.clear(cellsLayer);
    svg.setAttribute("viewBox", `0 0 ${cols * CELL} ${rows * CELL}`);
    // Squares shrink to fit, but not below a readable size: then the grid slides.
    // (Up to 11 columns of short numbers fit a phone; longer ones need more room.)
    svg.style.minWidth = cols * (cols <= 11 ? 1.8 : 2.3) + "rem";
    svg.style.maxWidth = cols * 2.6 + "rem";
    scroller.scrollLeft = 0;
    cells = [];
    for (let i = 0; i < state.n; i++) {
      const x = (i % cols) * CELL;
      const y = Math.floor(i / cols) * CELL;
      const g = board.el("g", null, "cell", cellsLayer);
      Geom.el("rect", { x: x + 2.5, y: y + 6, width: CELL - 5, height: CELL - 12, rx: 5 }, "box", g);
      Geom.el("path", {
        d: `M ${x + 8} ${y + 8} l ${CELL - 16} ${CELL - 16} m 0 ${16 - CELL} l ${16 - CELL} ${CELL - 16}`,
      }, "cross", g);
      Geom.el("text", { x: x + CELL / 2, y: y + CELL / 2 }, "num", g, String(i + 1));
      cells.push(g);
    }
  }

  const plural = (k, word) => `${k} ${word}${k === 1 ? "" : "s"}`;

  function describe() {
    const root = Math.trunc(Math.sqrt(state.n));
    const last = Core.lastStep(state);
    if (!last) {
      return `The numbers 1 to ${state.n}, with 1 crossed out. Press the button to sieve with 2.`;
    }
    let text = `Boxed ${last.p} as a prime and struck out ${plural(last.fresh.length, "new number")}.`;
    if (state.finished) {
      const side = root * root === state.n ? `, which is ${root}` : ` (between ${root} and ${root + 1})`;
      text += ` The next one, ${state.next}, is past the square root of ${state.n}${side}, ` +
        `so everything left is prime: ${plural(Core.primes(state).length, "prime")} up to ${state.n}.`;
    } else {
      text += ` Next is ${state.next}.`;
    }
    return text;
  }

  function render() {
    const sign = Core.signs(state);
    const last = Core.lastStep(state);
    const fresh = new Set(last ? last.fresh : []);
    cells.forEach((g, i) => {
      let cls = "cell";
      if (sign[i] === Core.PRIME) cls += " prime";
      if (sign[i] === Core.COMPOSITE) cls += " composite";
      if (fresh.has(i + 1)) cls += " fresh";
      g.setAttribute("class", cls);
    });

    stepBtn.textContent = state.finished ? `Finished (next: ${state.next})` : `Sieve with ${state.next}`;
    stepBtn.disabled = state.finished;
    if (document.activeElement !== sizeInput) sizeInput.value = String(state.n);
    downBtn.disabled = state.n <= Core.MIN_N;
    upBtn.disabled = state.n >= Core.MAX_N;

    const found = Core.primes(state);
    listEl.textContent = found.length ? "Primes boxed so far: " + found.join(", ") : "";
    svg.setAttribute("aria-label",
      `A grid of the numbers 1 to ${state.n}. ${plural(found.length, "number")} boxed as prime, ` +
      `${plural(sign.filter((s) => s === Core.COMPOSITE).length, "number")} crossed out.`);

    say(describe(), Core.result(state));

    if (window.Track) window.Track.state(state);
  }

  /** A new sieve for N: the applet starts over whenever N is set. */
  function fresh(n) {
    state = Core.start({ n });
    sizeInput.value = String(state.n);
    build();
    render();
  }

  stepBtn.addEventListener("click", () => {
    const next = Core.move(state, "step");
    if (!next) return;
    state = next;
    render();
    // The button turns off at the end: keep keyboard players on the controls.
    if (state.finished) resetBtn.focus({ preventScroll: true });
  });

  resetBtn.addEventListener("click", () => fresh(state.n));

  function spin(way, button, other) {
    fresh(Core.spin(state.n, way));
    if (button.disabled) other.focus({ preventScroll: true });
  }
  downBtn.addEventListener("click", () => spin(-1, downBtn, upBtn));
  upBtn.addEventListener("click", () => spin(1, upBtn, downBtn));

  /* A typed number is brought into 5..1000; an empty box goes back to N. */
  const typed = () => fresh(sizeInput.value === "" ? state.n : sizeInput.value);
  sizeInput.addEventListener("change", typed);
  sizeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") typed();
  });

  build();
  render();
})();
