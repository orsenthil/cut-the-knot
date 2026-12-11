"use strict";

/*
 * The page for Lewis Carroll's bilateral diagram: drawing and input only.
 * The placement rules and the reading of the square live in
 * l-carroll-core.js.
 *
 * The stage holds the square - four boxes, and the four lines between
 * them - with the two counters below it. Every place is a button: Tab to
 * it and press Enter to write the selected counter. A counter can also be
 * dragged onto the square, or moved with the arrow keys and dropped with
 * Enter, the way the applet's counters are dragged.
 */

(function () {
  const Core = LCarrollCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const saysEl = document.getElementById("says");
  const redBtn = document.getElementById("redChip");
  const grayBtn = document.getElementById("grayChip");
  const interpretBtn = document.getElementById("interpretBtn");
  const resetBtn = document.getElementById("resetBtn");

  /* Board geometry, in viewBox units. The square is 2 x 2 boxes of CELL. */
  const CELL = 120;
  const LEFT = 80;
  const TOP = 50;
  const TRAY = { red: { x: 120, y: 330 }, grey: { x: 240, y: 330 } };

  /* The middle of each place: boxes 0..3, then lines 4..7 (left, top, right, bottom). */
  const CENTRES = [
    { x: LEFT + CELL / 2, y: TOP + CELL / 2 },
    { x: LEFT + CELL * 1.5, y: TOP + CELL / 2 },
    { x: LEFT + CELL * 1.5, y: TOP + CELL * 1.5 },
    { x: LEFT + CELL / 2, y: TOP + CELL * 1.5 },
    { x: LEFT + CELL / 2, y: TOP + CELL },
    { x: LEFT + CELL, y: TOP + CELL / 2 },
    { x: LEFT + CELL * 1.5, y: TOP + CELL },
    { x: LEFT + CELL, y: TOP + CELL * 1.5 },
  ];

  const state = { pos: Core.empty(), chip: Core.RED };
  let dragging = null;

  /**
   * The line under the game. `kind` stays for the shared status classes; an
   * illustration has no win or loss to report.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: the square, the counters written on it, the
     invisible buttons, the labels, then the counters being dragged. */
  const grid = board.layer("grid");
  const marks = board.layer("marks");
  const targets = board.layer("targets");
  const text = board.layer("text");
  const tops = board.layer("handles");

  /* ------------------------------------------------------------- the square */

  for (let r = 0; r < 4; r++) {
    board.el("rect", {
      x: LEFT + (r % 2) * CELL,
      y: TOP + Math.floor(r / 2) * CELL,
      width: CELL,
      height: CELL,
    }, "cell", grid);
  }
  board.el("rect", { x: LEFT, y: TOP, width: 2 * CELL, height: 2 * CELL }, "frame", grid);
  /* The four lines between boxes, one per place 4..7. */
  const LINE_ENDS = [
    [{ x: LEFT, y: TOP + CELL }, { x: LEFT + CELL, y: TOP + CELL }],
    [{ x: LEFT + CELL, y: TOP }, { x: LEFT + CELL, y: TOP + CELL }],
    [{ x: LEFT + CELL, y: TOP + CELL }, { x: LEFT + 2 * CELL, y: TOP + CELL }],
    [{ x: LEFT + CELL, y: TOP + CELL }, { x: LEFT + CELL, y: TOP + 2 * CELL }],
  ];
  LINE_ENDS.forEach(([a, b]) => board.segment(a, b, "fence", grid));

  /* One red and one grey mark per place, shown or hidden by render(). */
  const markShapes = CENTRES.map((c) => ({
    red: board.circle(c, 15, "mark mark-red", marks),
    gray: board.circle(c, 15, "mark mark-grey", marks),
  }));

  /* --------------------------------------------------------- the buttons */

  function bindTarget(node, region) {
    const write = () => attempt(region, state.chip);
    node.addEventListener("click", write);
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        write();
      }
    });
  }

  for (let r = 0; r < 4; r++) {
    const node = board.el("rect", {
      x: LEFT + (r % 2) * CELL + 2,
      y: TOP + Math.floor(r / 2) * CELL + 2,
      width: CELL - 4,
      height: CELL - 4,
      tabindex: "0",
      role: "button",
      id: "region-" + r,
      "aria-label": `${Core.LABELS[r]}. Press Enter to write the selected counter.`,
    }, "target", targets);
    bindTarget(node, r);
  }
  /* The lines are a strip around each fence, on top of the boxes. */
  const BAND = 22;
  const LINE_RECTS = [
    { x: LEFT, y: TOP + CELL - BAND, width: CELL, height: 2 * BAND },
    { x: LEFT + CELL - BAND, y: TOP, width: 2 * BAND, height: CELL },
    { x: LEFT + CELL, y: TOP + CELL - BAND, width: CELL, height: 2 * BAND },
    { x: LEFT + CELL - BAND, y: TOP + CELL, width: 2 * BAND, height: CELL },
  ];
  LINE_RECTS.forEach((rect, i) => {
    const r = 4 + i;
    const node = board.el("rect", {
      ...rect,
      tabindex: "0",
      role: "button",
      id: "region-" + r,
      "aria-label": `${Core.LABELS[r]}. Press Enter to write the selected counter.`,
    }, "target", targets);
    bindTarget(node, r);
  });

  /* ---------------------------------------------------------- the labels */

  board.label({ x: LEFT - 26, y: TOP + CELL / 2 }, "x", "diagram-label", 0, 0, text);
  board.label({ x: LEFT - 26, y: TOP + CELL * 1.5 }, "x'", "diagram-label", 0, 0, text);
  board.label({ x: LEFT + CELL / 2, y: TOP - 22 }, "y", "diagram-label", 0, 0, text);
  board.label({ x: LEFT + CELL * 1.5, y: TOP - 22 }, "y'", "diagram-label", 0, 0, text);

  /* --------------------------------------------------------- the counters */

  board.el("rect", { x: 70, y: 305, width: 220, height: 52, rx: 26 }, "tray", tops);

  function chipHandle(name, colour, home) {
    const chip = colour === "red" ? Core.RED : Core.GRAY;
    const handle = board.handle(name, home, {
      r: 22,
      step: 20,
      cls: "chip-handle chip-" + colour,
      layer: tops,
      label:
        colour === "red"
          ? "Red counter, meaning some exist. Drag it onto the square, or move it with the arrow keys and press Enter to write it."
          : "Grey counter, meaning none exist. Drag it onto the square, or move it with the arrow keys and press Enter to write it.",
      describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
      clamp: (p) => ({ x: Geom.clamp(p.x, 20, 340), y: Geom.clamp(p.y, 20, 360) }),
      onMove: () => {},
    });
    handle.node.addEventListener("pointerdown", () => {
      dragging = { handle, chip };
    });
    handle.node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        drop(handle, chip, false);
      }
    });
    return handle;
  }

  chipHandle("red counter", "red", TRAY.red);
  chipHandle("grey counter", "grey", TRAY.grey);

  board.root.addEventListener("pointerup", () => {
    if (!dragging) return;
    const { handle, chip } = dragging;
    dragging = null;
    drop(handle, chip, true);
  });

  /* ------------------------------------------------------------- the play */

  /** Which place is nearest to this point, or -1 when it is off the square. */
  function regionUnder(p) {
    if (p.x < LEFT - 8 || p.x > LEFT + 2 * CELL + 8 || p.y < TOP - 8 || p.y > TOP + 2 * CELL + 8) return -1;
    let best = -1;
    let bestDistance = Infinity;
    CENTRES.forEach((c, r) => {
      const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
      if (d < bestDistance) {
        bestDistance = d;
        best = r;
      }
    });
    return best;
  }

  /** Write a counter in a place, as the applet's CanSettle does. */
  function attempt(region, chip) {
    const out = Core.place(state.pos, region, chip);
    state.pos = out.pos;
    saysEl.replaceChildren(); // an old reading no longer describes the square
    interpretBtn.disabled = false; // the applet enables Interpret after any drop
    if (out.notes.length) say(out.notes.join(" "));
    else say(`${chip === Core.RED ? "Red" : "Grey"} counter written in ${Core.LABELS[region].toLowerCase()}.`);
    render();
  }

  /** A counter was let go: write it at the place under it, then send it home. */
  function drop(handle, chip, quiet) {
    const region = regionUnder(handle.point);
    if (region < 0) {
      if (!quiet) say("Move the counter onto the square first.");
    } else {
      attempt(region, chip);
    }
    handle.set(chip === Core.RED ? TRAY.red : TRAY.grey);
  }

  function render() {
    for (let r = 0; r < Core.N; r++) {
      markShapes[r].red.show(state.pos[r] === Core.RED);
      markShapes[r].gray.show(state.pos[r] === Core.GRAY);
    }
    redBtn.setAttribute("aria-pressed", String(state.chip === Core.RED));
    grayBtn.setAttribute("aria-pressed", String(state.chip === Core.GRAY));

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({ pos: state.pos.slice(), chip: state.chip === Core.RED ? "red" : "grey" });
    }
  }

  redBtn.addEventListener("click", () => {
    state.chip = Core.RED;
    render();
  });
  grayBtn.addEventListener("click", () => {
    state.chip = Core.GRAY;
    render();
  });

  interpretBtn.addEventListener("click", () => {
    const lines = Core.interpret(state.pos);
    saysEl.replaceChildren();
    for (const line of lines) {
      const li = document.createElement("li");
      li.textContent = line.text;
      if (line.kind === "equiv") li.className = "equiv";
      saysEl.appendChild(li);
    }
    say(lines.length ? "" : "The square says nothing yet.");
  });

  resetBtn.addEventListener("click", () => {
    state.pos = Core.empty();
    state.chip = Core.RED;
    saysEl.replaceChildren();
    interpretBtn.disabled = true;
    say("");
    render();
  });

  render();
})();
