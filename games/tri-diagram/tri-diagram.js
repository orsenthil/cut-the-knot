"use strict";

/*
 * Tri Diagram: drawing and input only.  The rules are in
 * tri-diagram-core.js.  On the left is the trilateral board (an outer ring of
 * cells around the middle square, which is itself a ring of cells); on the
 * right is the collapsed bilateral board.  Two counters, red and gray, sit in
 * a tray under the boards: they can be dragged, moved with the arrow keys
 * (Geom handles), or chosen with the colour buttons and placed by pressing a
 * square.  The lists under the stage read the two diagrams aloud, exactly as
 * the applet's list did.
 */

(function () {
  const Core = TriDiagramCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const triReadEl = document.getElementById("triRead");
  const bilReadEl = document.getElementById("bilRead");
  const redBtn = document.getElementById("redBtn");
  const grayBtn = document.getElementById("grayBtn");
  const exampleBtn = document.getElementById("exampleBtn");
  const newBtn = document.getElementById("newBtn");

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   * This illustration has no win or loss: "done" is used once the collapsed
   * diagram reads a conclusion.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  let state = Core.start({});
  let selected = Core.RED;
  const HOMES = {
    [Core.RED]: { x: 150, y: 356 },
    [Core.GRAY]: { x: 214, y: 356 },
  };
  const chipPos = { [Core.RED]: { ...HOMES[Core.RED] }, [Core.GRAY]: { ...HOMES[Core.GRAY] } };
  let dragged = null; // colour of the chip currently being dragged

  /* Layers in paint order: cells, counters, labels, handles. */
  const cellsLayer = board.layer("cells");
  const countersLayer = board.layer("counters");
  const labelsLayer = board.layer("labels");
  const topsLayer = board.layer("handles");

  const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const CORNER_LABEL = { 0: "xy", 2: "xy\u2032", 4: "x\u2032y\u2032", 6: "x\u2032y" };

  board.el("rect", {
    x: Core.TRI_ORIGIN.x, y: Core.TRI_ORIGIN.y,
    width: Core.TRI_OUTER, height: Core.TRI_OUTER,
  }, "outer-frame", cellsLayer);

  const cellNodes = [];
  const cellCounters = [];
  for (let i = 0; i < 16; i++) {
    const r = Core.CELL_RECTS[i];
    const node = board.el("rect", {
      x: r.x, y: r.y, width: r.w, height: r.h,
      tabindex: "0", role: "button", "data-cell": String(i),
    }, "cell " + (i % 2 === 0 ? "cell-region" : "cell-fence"), cellsLayer);
    node.addEventListener("click", () => tryPlace(i, selected));
    node.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter" || evt.key === " ") {
        evt.preventDefault();
        tryPlace(i, selected);
      } else if (evt.key.startsWith("Arrow")) {
        evt.preventDefault();
        focusNeighbour(i, evt.key);
      }
    });
    cellNodes.push(node);
    const rad = Math.min(r.w, r.h) * 0.32;
    const counter = board.circle(centre(r), rad, "counter counter-red", countersLayer);
    counter.show(false);
    cellCounters.push(counter);
    const corner = i < 8 ? CORNER_LABEL[i] : CORNER_LABEL[i - 8];
    if (corner) {
      const small = i >= 8;
      board.label({ x: r.x + (small ? 3 : 6), y: r.y + (small ? 11 : 16) }, corner,
        small ? "cell-label cell-label-small" : "cell-label", 0, 0, labelsLayer);
    }
  }

  /* The middle square (m) inside the outer ring, out to which m\u2032 cells lie. */
  board.el("rect", { x: 120, y: 120, width: 96, height: 96 }, "middle", cellsLayer);
  board.label({ x: 168, y: 168 }, "m", "board-title", 0, 5, labelsLayer);
  board.label({ x: 168, y: 330 }, "inside the square is m; outside it is m\u2032",
    "caption", 0, 0, labelsLayer);

  /* The arrow that eliminates m, and the collapsed bilateral board. */
  board.segment({ x: 328, y: 168 }, { x: 372, y: 168 }, "arrow", labelsLayer);
  board.el("polygon", { points: "372,168 362,162 362,174" }, "arrow-head", labelsLayer);
  board.label({ x: 350, y: 150 }, "collapse", "caption", 0, 0, labelsLayer);
  board.label({ x: 484, y: 62 }, "after removing m", "board-title", 0, 0, labelsLayer);

  const bNodes = [];
  const bCounters = [];
  const B_LABELS = ["xy", "xy\u2032", "x\u2032y\u2032", "x\u2032y"];
  for (let i = 0; i < 4; i++) {
    const r = Core.B_RECTS[i];
    const node = board.el("rect", {
      x: r.x, y: r.y, width: r.w, height: r.h, "data-bcell": String(i),
    }, "bcell", cellsLayer);
    bNodes.push(node);
    const counter = board.circle(centre(r), 26, "counter counter-red", countersLayer);
    counter.show(false);
    bCounters.push(counter);
    board.label({ x: r.x + 7, y: r.y + 18 }, B_LABELS[i], "cell-label", 0, 0, labelsLayer);
  }
  void bNodes;

  board.label({ x: 24, y: 362 }, "Counters:", "board-title", 0, 0, labelsLayer)
    .node.style.textAnchor = "start";
  board.label(HOMES[Core.RED], "red", "caption", 30, 5, labelsLayer)
    .node.style.textAnchor = "start";
  board.label(HOMES[Core.GRAY], "gray", "caption", 30, 5, labelsLayer)
    .node.style.textAnchor = "start";
  board.label({ x: 24, y: 392 },
    "Drag a counter onto a square, or choose a colour and press a square.",
    "caption", 0, 0, labelsLayer).node.style.textAnchor = "start";

  /** Nearest cell centre in an arrow direction, for keyboard travel. */
  function focusNeighbour(from, key) {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    const a = centre(Core.CELL_RECTS[from]);
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < 16; i++) {
      if (i === from) continue;
      const b = centre(Core.CELL_RECTS[i]);
      const along = (b.x - a.x) * dir[0] + (b.y - a.y) * dir[1];
      if (along <= 0) continue;
      const across = Math.abs((b.x - a.x) * dir[1] - (b.y - a.y) * dir[0]);
      const score = along + across * 3;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best >= 0) cellNodes[best].focus();
  }

  const colourName = (c) => (c === Core.RED ? "red" : "gray");

  function setSelected(colour) {
    selected = colour;
    redBtn.setAttribute("aria-pressed", String(colour === Core.RED));
    grayBtn.setAttribute("aria-pressed", String(colour === Core.GRAY));
  }

  const clampChip = (p) => ({
    x: Math.max(14, Math.min(606, p.x)),
    y: Math.max(14, Math.min(386, p.y)),
  });

  function chipAtHome(colour) {
    return chipPos[colour].x === HOMES[colour].x && chipPos[colour].y === HOMES[colour].y;
  }

  const handles = {};
  for (const colour of [Core.RED, Core.GRAY]) {
    const h = board.handle(colourName(colour) + " counter", chipPos[colour], {
      r: 17, step: 5, shift: 20, layer: topsLayer,
      cls: "chip " + (colour === Core.RED ? "chip-red" : "chip-gray"),
      label: `The ${colourName(colour)} counter. Drag it onto a square, or focus it and move it with the arrow keys, then press Enter to place it.`,
      describe: (p) => {
        const cell = Core.cellAt(p);
        return cell >= 0 ? `over the ${Core.CELL_NAMES[cell]} square` : "in the tray";
      },
      clamp: clampChip,
      onMove: (p) => { chipPos[colour] = { x: p.x, y: p.y }; render(); },
    });
    handles[colour] = h;
    h.node.addEventListener("pointerdown", () => { dragged = colour; });
    h.node.addEventListener("keydown", (evt) => {
      if (evt.key !== "Enter" && evt.key !== " ") return;
      evt.preventDefault();
      const cell = Core.cellAt(h.point);
      if (cell >= 0) {
        tryPlace(cell, colour, true);
      } else {
        say(`Move the ${colourName(colour)} counter onto a square, then press Enter.`);
      }
      h.node.focus();
    });
  }

  /* A drag ends on the square under the counter; a tap just chooses the colour. */
  const svg = document.getElementById("board");
  svg.addEventListener("pointerup", (evt) => {
    if (dragged === null) return;
    const colour = dragged;
    dragged = null;
    const p = board.toLocal(evt.clientX, evt.clientY);
    const cell = Core.cellAt(p);
    if (cell >= 0) {
      tryPlace(cell, colour, true);
    } else {
      setSelected(colour);
      chipPos[colour] = { ...HOMES[colour] };
      render();
    }
    handles[colour].node.focus();
  });

  function cellContents(i) {
    const v = state.tri[i];
    return v === Core.EMPTY ? "empty" : `a ${colourName(v)} counter`;
  }

  function fillList(el, lines, emptyText) {
    el.textContent = "";
    const shown = lines.length ? lines : [emptyText];
    for (const line of shown) {
      const li = document.createElement("li");
      li.textContent = line;
      el.appendChild(li);
    }
  }

  function render() {
    const reading = Core.read(state);
    const targets = new Set();
    for (const colour of [Core.RED, Core.GRAY]) {
      if (!chipAtHome(colour)) {
        const cell = Core.cellAt(chipPos[colour]);
        if (cell >= 0) targets.add(cell);
      }
    }
    for (let i = 0; i < 16; i++) {
      const v = state.tri[i];
      const counter = cellCounters[i];
      counter.show(v !== Core.EMPTY);
      if (v !== Core.EMPTY) {
        counter.node.setAttribute("class",
          "counter " + (v === Core.RED ? "counter-red" : "counter-gray"));
      }
      cellNodes[i].setAttribute("aria-label",
        `${Core.CELL_NAMES[i]} square, ${cellContents(i)}. Press Enter to place the selected ${colourName(selected)} counter here.`);
      const base = "cell " + (i % 2 === 0 ? "cell-region" : "cell-fence");
      cellNodes[i].setAttribute("class", targets.has(i) ? base + " cell-target" : base);
    }
    for (let i = 0; i < 4; i++) {
      const v = reading.b[i];
      const counter = bCounters[i];
      counter.show(v !== Core.EMPTY);
      if (v !== Core.EMPTY) {
        counter.node.setAttribute("class",
          "counter " + (v === Core.RED ? "counter-red" : "counter-gray"));
      }
    }
    for (const colour of [Core.RED, Core.GRAY]) handles[colour].set(chipPos[colour]);
    fillList(triReadEl, reading.tri, "Nothing read yet — place a counter.");
    fillList(bilReadEl, reading.conclusions, "Nothing yet — collapse the corners above.");

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /**
   * Place a counter.  `fromChip` means the counter came off the tray, so it
   * goes home again whatever happens — the applet always returned its chips.
   */
  function tryPlace(cell, colour, fromChip) {
    if (fromChip) {
      chipPos[colour] = { ...HOMES[colour] };
      setSelected(colour);
    }
    if (state.tri[cell] !== Core.EMPTY) {
      render();
      say("That square already has a counter. Use Reset to clear the board.");
      return;
    }
    const next = Core.move(state, { cell, color: colour });
    if (!next) return;
    state = next;
    render();
    const reading = Core.read(state);
    if (reading.conclusions.length) {
      say(`The collapsed diagram reads: ${reading.headline}`, "done");
    } else if (next.messages.length) {
      say(next.messages.join(". ") + ".");
    }
  }

  /** Euler's example from the page: All x are m and No y are m. */
  function example() {
    state = Core.start({});
    const steps = [
      [0, Core.GRAY], [2, Core.GRAY], [8, Core.GRAY], [14, Core.GRAY],
      [9, Core.RED], [10, Core.RED],
    ];
    for (const [cell, colour] of steps) {
      const next = Core.move(state, { cell, color: colour });
      if (next) state = next;
    }
    setSelected(Core.RED);
    chipPos[Core.RED] = { ...HOMES[Core.RED] };
    chipPos[Core.GRAY] = { ...HOMES[Core.GRAY] };
    render();
    const reading = Core.read(state);
    if (reading.conclusions.length) {
      say("Euler's example: " + reading.conclusions.filter((s) => s[0] !== " ").join("; "), "done");
    }
  }

  function newGame() {
    state = Core.start({});
    setSelected(Core.RED);
    chipPos[Core.RED] = { ...HOMES[Core.RED] };
    chipPos[Core.GRAY] = { ...HOMES[Core.GRAY] };
    dragged = null;
    say("Choose a counter, then press a square to place it.");
    render();
  }

  redBtn.addEventListener("click", () => { setSelected(Core.RED); render(); });
  grayBtn.addEventListener("click", () => { setSelected(Core.GRAY); render(); });
  exampleBtn.addEventListener("click", example);
  newBtn.addEventListener("click", newGame);
  board.onTheme(render);

  newGame();
})();
