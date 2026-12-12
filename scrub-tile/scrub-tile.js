"use strict";

/*
 * The page for Scrub Tile: drawing and input only. The rules are in
 * scrub-tile-core.js.
 *
 * The ten cells sit in a ring, read clockwise from the top left - the order
 * the applet lays them out in - and the words wait in a tray below. A word
 * goes into a cell by pressing the word and then the cell, by dragging it
 * there with a mouse or a finger, or with the keyboard alone (Enter on a word,
 * then the arrow keys walk round the ring and Enter places it). Pressing a
 * filled cell takes its word back to the tray.
 */

(() => {
  const Core = ScrubTileCore;
  const ringEl = document.getElementById("ring");
  const trayEl = document.getElementById("tray");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const variantInputs = Array.from(document.querySelectorAll('input[name="variant"]'));

  let state = Core.start(0);
  let selected = null; // the word in hand, or null
  let drag = null;     // a pointer drag in progress
  let swallowClick = false;

  const cells = [];
  const words = new Map();

  const variant = () => Number(variantInputs.find((i) => i.checked).value);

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

  const cellName = (i) => `cell ${i + 1}`;

  /* ------------------------------------------------------------ drawing */

  function render() {
    state.cells.forEach((word, i) => {
      const b = cells[i];
      b.textContent = word || "";
      b.classList.toggle("filled", word !== null);
      b.classList.toggle("selected", word !== null && word === selected);
      b.setAttribute("aria-label", word
        ? `Cell ${i + 1} of 10: ${word}. Press to take it back.`
        : `Cell ${i + 1} of 10: empty.`);
    });
    for (const [word, b] of words) {
      const inRing = Core.cellOf(state, word) !== -1;
      b.hidden = inRing;
      b.classList.toggle("selected", word === selected);
      b.setAttribute("aria-pressed", String(word === selected));
    }
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function buildTray() {
    trayEl.textContent = "";
    words.clear();
    for (const word of Core.words(state.variant)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "word";
      b.textContent = word;
      b.dataset.word = word;
      b.addEventListener("click", () => wordPress(word));
      b.addEventListener("pointerdown", (e) => dragStart(e, word, null));
      trayEl.append(b);
      words.set(word, b);
    }
  }

  for (let i = 0; i < Core.RING; i++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `cell cell-${i}`;
    b.dataset.cell = String(i);
    b.addEventListener("click", () => cellPress(i));
    b.addEventListener("keydown", (e) => ringKey(e, i));
    b.addEventListener("pointerdown", (e) => {
      if (state.cells[i] !== null) dragStart(e, state.cells[i], i);
    });
    ringEl.append(b);
    cells.push(b);
  }

  /* ------------------------------------------------------------ playing */

  function wordPress(word) {
    if (swallowClick) { swallowClick = false; return; }
    selected = selected === word ? null : word;
    say(selected ? `${word} in hand. Choose a cell.` : "");
    render();
    // Keyboard flow: after picking a word, the ring is the next place to go.
    if (selected !== null) {
      const first = state.cells.indexOf(null);
      cells[first === -1 ? 0 : first].focus();
    }
  }

  function cellPress(i) {
    if (swallowClick) { swallowClick = false; return; }
    if (selected !== null) place(selected, i);
    else if (state.cells[i] !== null) takeBack(i);
    else say("Choose a word first, then a cell.");
  }

  function place(word, cell) {
    state = Core.place(state, word, cell);
    selected = null;
    render();
    announce(cell);
    cells[cell].focus();
  }

  function announce(cell) {
    if (Core.result(state) === "done") {
      say("The ring is closed: every pair of neighbours shares a letter.", "done");
    } else if (Core.filled(state) === Core.RING) {
      const [a, b] = Core.badPairs(state)[0];
      say(`${state.cells[a]} and ${state.cells[b]} are neighbours but share no letter.`, "");
    } else {
      say(`${state.cells[cell]} in ${cellName(cell)}.`, "");
    }
  }

  function takeBack(cell) {
    const word = state.cells[cell];
    state = Core.take(state, cell);
    selected = null;
    render();
    say(`${word} is back in the tray.`);
    if (words.has(word)) words.get(word).focus();
  }

  function ringKey(e, i) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      cells[(i + step + Core.RING) % Core.RING].focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      cells[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      cells[Core.RING - 1].focus();
    }
  }

  /* -------------------------------------------------------------- drag */

  function dragStart(e, word, fromCell) {
    if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag = { word, fromCell, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, ghost: null };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function cellAt(x, y) {
    const el = document.elementFromPoint(x, y);
    const cell = el && el.closest(".cell");
    return cell ? Number(cell.dataset.cell) : null;
  }

  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
    drag.moved = true;
    if (!drag.ghost) {
      drag.ghost = document.createElement("div");
      drag.ghost.className = "drag-ghost";
      drag.ghost.textContent = drag.word;
      drag.ghost.setAttribute("aria-hidden", "true");
      document.body.append(drag.ghost);
    }
    drag.ghost.style.transform =
      `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
    const over = cellAt(e.clientX, e.clientY);
    cells.forEach((c, i) => c.classList.toggle("over", i === over));
  }

  function dragEnd(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.ghost) d.ghost.remove();
    cells.forEach((c) => c.classList.remove("over"));
    if (!d.moved) return;
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
    const cell = cellAt(e.clientX, e.clientY);
    if (cell !== null) place(d.word, cell);
    else if (d.fromCell !== null) takeBack(d.fromCell);
  }

  document.addEventListener("pointermove", dragMove);
  document.addEventListener("pointerup", dragEnd);
  document.addEventListener("pointercancel", dragEnd);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && selected !== null) {
      selected = null;
      say("");
      render();
    }
  });

  /* ----------------------------------------------------------- the rest */

  function reset(message) {
    state = Core.start(variant());
    selected = null;
    buildTray();
    say(message || "");
    render();
  }

  for (const input of variantInputs) {
    input.addEventListener("change", () => reset(
      variant() === 0 ? "Variant 1: HUT and SON." : "Variant 2: HOT and SUN."
    ));
  }
  resetBtn.addEventListener("click", () => reset("The ring is empty again."));

  reset();
})();
