"use strict";

/*
 * The page for Black Hole: drawing and input only; the iteration and the
 * digit-editing rules live in black-hole-core.js. The stage is a Geom SVG
 * board: the starting number's digits are focusable cells (click the right
 * half of a digit to raise it, the left half to lower it, arrow keys do the
 * same), with the iterated terms listed underneath. That list is the
 * applet's pop-up frame shown in place instead of a second window.
 */

(function () {
  const Core = BlackHoleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const stepEl = document.getElementById("stepText");
  const seqListEl = document.getElementById("seqList");
  const seqWrapEl = document.getElementById("seqWrap");
  const digitsIn = document.getElementById("digitsIn");
  const baseIn = document.getElementById("baseIn");
  const powerIn = document.getElementById("powerIn");
  const autoIn = document.getElementById("autoIn");
  const newBtn = document.getElementById("newBtn");

  const MAX_DIGITS = Core.LENGTH.max;
  const VIEW_W = 640;

  let state = Core.start({});
  let layout = { startX: 0, cellW: 64, y: 44, h: 80, count: 0 };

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

  /* Layers in paint order: cells, digit glyphs, captions. The digit nodes
   * are created once (19 at most) and updated in place, so keyboard focus
   * on a digit survives every redraw. */
  const cellLayer = board.layer("cells");
  const digitLayer = board.layer("digits");
  const caption = board.label({ x: 18, y: 24 }, "Starting number", "board-caption", 0, 0, digitLayer);
  caption.node.style.textAnchor = "start";

  const cellRects = [];
  const digitTexts = [];
  for (let i = 0; i < MAX_DIGITS; i++) {
    const rect = board.el("rect", { x: 0, y: 0, width: 10, height: 10, rx: 10 }, "digit-cell", cellLayer);
    cellRects.push(rect);
    const shape = board.label({ x: 0, y: 0 }, "", "digit", 0, 0, digitLayer);
    shape.node.setAttribute("tabindex", "0");
    shape.node.setAttribute("role", "button");
    shape.node.dataset.index = String(i);
    digitTexts.push(shape);
  }

  const placeName = (fromRight) =>
    ["units", "tens", "hundreds", "thousands"] [fromRight] ?? `place ${fromRight + 1} from the right`;

  function summary(seq) {
    const startText = seq.terms[0];
    if (seq.fixedPoint !== null) {
      return `Starting from ${startText}, the numbers reach ${seq.fixedPoint} and stay there.`;
    }
    if (seq.found && seq.cycle.length <= 6) {
      return `Starting from ${startText}, the numbers fall into the repeating cycle ` +
        `${seq.cycle.join("\u2192")}\u2192${seq.cycle[0]}.`;
    }
    if (seq.found) {
      return `Starting from ${startText}, the numbers fall into a repeating cycle of ` +
        `${seq.cycle.length} numbers, beginning ${seq.cycle.slice(0, 3).join("\u2192")} and eventually returning to ${seq.cycle[0]}.`;
    }
    return `Starting from ${startText}, no number repeats within ${state.maxIter} steps.`;
  }

  function render() {
    const active = document.activeElement;
    const activeDigit = active && active.dataset && active.dataset.index !== undefined
      ? Number(active.dataset.index) : -1;

    const count = state.digitValues.length;
    const cellW = Math.min(72, (VIEW_W - 32) / count);
    const cellH = 80;
    const y = 44;
    const startX = (VIEW_W - cellW * count) / 2;
    layout = { startX, cellW, y, h: cellH, count };
    /* A long starting number keeps fingertip-wide cells and scrolls
     * sideways inside the stage instead of shrinking. */
    board.root.style.minWidth = count > 12 ? `${(count * 2.6).toFixed(1)}rem` : "";

    caption.set({ x: 18, y: 24 }, "Starting number");

    for (let i = 0; i < MAX_DIGITS; i++) {
      const shown = i < count;
      const rect = cellRects[i];
      const shape = digitTexts[i];
      rect.style.display = shown ? "" : "none";
      shape.node.style.display = shown ? "" : "none";
      if (!shown) continue;
      const x = startX + i * cellW;
      rect.setAttribute("x", String(x + 2));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", String(cellW - 4));
      rect.setAttribute("height", String(cellH));
      const glyph = Core.GLYPHS[state.digitValues[i]];
      shape.set({ x: x + cellW / 2, y: y + cellH / 2 }, glyph);
      shape.node.setAttribute("aria-label",
        `Digit ${glyph}, ${placeName(count - 1 - i)} place of the starting number in base ${state.base}. ` +
        "Click its right half or press Up to increase it; click its left half or Down to decrease it. " +
        "Left and Right arrow keys move between digits.");
    }

    /* If the focused digit was hidden by a smaller digit count, land on the
     * last remaining digit instead of dropping focus to the body. */
    if (activeDigit >= count && count > 0) digitTexts[count - 1].node.focus({ preventScroll: true });

    const seq = Core.sequence(state);
    const startText = seq.terms[0];
    const powers = [...startText].map((ch) => `${ch}^${state.power}`).join(" + ");
    stepEl.textContent = state.power === 2
      ? `${powers} = ${seq.terms[1]} (sum of squared digits), then the same again on ${seq.terms[1]}.`
      : `${powers} = ${seq.terms[1]} (sum of digits to the power ${state.power}), then the same again on ${seq.terms[1]}.`;

    seqListEl.replaceChildren();
    seq.terms.forEach((term, i) => {
      const li = document.createElement("li");
      if (seq.found && i >= seq.cycleStart && i < seq.terms.length - 1) li.className = "cycle";
      if (seq.found && i === seq.terms.length - 1) li.className = "repeat";
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = `${i + 1})`;
      li.appendChild(num);
      li.appendChild(document.createTextNode(term));
      seqListEl.appendChild(li);
    });
    if (seq.cutShort && !seq.found) {
      const li = document.createElement("li");
      li.className = "cut";
      li.textContent = "Cut short ...";
      seqListEl.appendChild(li);
    }
    seqWrapEl.scrollTop = seqWrapEl.scrollHeight;

    digitsIn.value = String(state.digits);
    baseIn.value = String(state.base);
    powerIn.value = String(state.power);
    autoIn.checked = state.autonomous;

    say(summary(seq), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function edit(index, direction) {
    const next = Core.editDigit(state, index, direction);
    if (next === state) return;
    state = next;
    render();
  }

  function options(patch) {
    state = Core.withOptions(state, patch);
    render();
  }

  /* Pointer: map through the board's viewBox transform, then split the
   * digit's cell at its midpoint, right half up and left half down. */
  board.root.addEventListener("pointerdown", (event) => {
    const p = board.toLocal(event.clientX, event.clientY);
    if (p.x < layout.startX || p.y < layout.y - 6 || p.y > layout.y + layout.h + 6) return;
    const index = Math.floor((p.x - layout.startX) / layout.cellW);
    if (index < 0 || index >= layout.count) return;
    const within = p.x - (layout.startX + index * layout.cellW);
    event.preventDefault();
    digitTexts[index].node.focus({ preventScroll: true });
    edit(index, within > layout.cellW / 2 ? 1 : -1);
  });

  board.root.addEventListener("keydown", (event) => {
    const target = event.target;
    if (!target || !target.dataset || target.dataset.index === undefined) return;
    const i = Number(target.dataset.index);
    if (event.key === "ArrowUp" || event.key === "+" || event.key === "Enter") {
      event.preventDefault();
      edit(i, 1);
    } else if (event.key === "ArrowDown" || event.key === "-" || event.key === " ") {
      event.preventDefault();
      edit(i, -1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const next = i + (event.key === "ArrowLeft" ? -1 : 1);
      if (next >= 0 && next < state.digitValues.length) digitTexts[next].node.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      digitTexts[0].node.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      digitTexts[state.digitValues.length - 1].node.focus();
    }
  });

  digitsIn.addEventListener("change", () => options({ digits: digitsIn.value }));
  baseIn.addEventListener("change", () => options({ base: baseIn.value }));
  powerIn.addEventListener("change", () => options({ power: powerIn.value }));
  autoIn.addEventListener("change", () => options({ autonomous: autoIn.checked }));
  newBtn.addEventListener("click", () => options({ newNumber: true }));

  board.onTheme(render);
  render();
})();
