"use strict";

/*
 * The page for Dots and Fractions: drawing and input only; the arithmetic
 * lives in dots-and-fractions-core.js. One segment is drawn three times, once
 * for each colour. The red row cuts it into one number of equal parts, the
 * blue row into another, and the yellow row into a third; the black dots at
 * the ends belong to every row. When every pair of counts is coprime there
 * is no interior meeting, so the three rows sit on a single line; otherwise
 * they are drawn apart so that meetings line up. The Link box keeps the
 * yellow count at red + blue and disables the yellow controls, exactly as
 * the applet's panel did. Every pressable thing is a real button or input,
 * so the whole picture can be driven from the keyboard.
 */

(function () {
  const Core = DotsAndFractionsCore;
  const board = Geom.board(document.getElementById("board"));
  const svg = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const linkChk = document.getElementById("linkChk");
  const newBtn = document.getElementById("newBtn");

  const LEFT = 30;
  const RIGHT = 330;
  const BASE_Y = 128;
  const GAP = 36;
  const COLOURS = ["red", "blue", "yellow"];
  const NAMES = { red: "Red", blue: "Blue", yellow: "Yellow" };

  const inputs = {
    red: document.getElementById("redInput"),
    blue: document.getElementById("blueInput"),
    yellow: document.getElementById("yellowInput"),
  };
  const lessBtns = {
    red: document.getElementById("redLess"),
    blue: document.getElementById("blueLess"),
    yellow: document.getElementById("yellowLess"),
  };
  const moreBtns = {
    red: document.getElementById("redMore"),
    blue: document.getElementById("blueMore"),
    yellow: document.getElementById("yellowMore"),
  };

  let state = Core.start({});

  /* Layers, back to front: the three lines, the coloured dots, the shared
   * black ends, then the row names. */
  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const endsLayer = board.layer("ends");
  const labelsLayer = board.layer("labels");

  const rowLines = COLOURS.map(() => board.segment({ x: LEFT, y: BASE_Y }, { x: RIGHT, y: BASE_Y }, "row-line", linesLayer));
  const endDots = [];
  for (let i = 0; i < 6; i++) endDots.push(board.point({ x: LEFT, y: BASE_Y }, "endpoint-dot", 5, endsLayer));
  const rowLabels = COLOURS.map(() => board.label({ x: LEFT, y: BASE_Y }, "", "row-label", 0, -12, labelsLayer));

  let dotsCache = "";
  let colourDots = { red: [], blue: [], yellow: [] };

  /**
   * Shows a line under the game. `kind` is "done" once the picture has been
   * changed (this is a demo with nothing to win or lose), or nothing while
   * the opening picture is untouched.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function rowY(colour, collapsed) {
    if (collapsed) return BASE_Y - GAP;
    return BASE_Y + Core.rowOffsets(state)[colour] * GAP;
  }

  /* Dots are rebuilt only when a count (or the collapsed shape) changes;
   * the controls that drive them live outside the SVG, so focus is safe. */
  function ensureDots(collapsed) {
    const key = `${state.red}|${state.blue}|${state.yellow}|${collapsed ? 1 : 0}`;
    if (key === dotsCache) return;
    dotsCache = key;
    board.clear(dotsLayer);
    colourDots = { red: [], blue: [], yellow: [] };
    for (const colour of COLOURS) {
      const n = state[colour];
      const spacing = (RIGHT - LEFT) / n;
      const r = Math.min(4.6, Math.max(1.3, spacing * 0.36));
      const y = rowY(colour, collapsed);
      for (let k = 1; k < n; k++) {
        colourDots[colour].push(
          board.point({ x: LEFT + k * spacing, y }, "dot dot-" + colour, r, dotsLayer),
        );
      }
    }
  }

  function fmtMeetings(list) {
    const parts = list.map((f) => `${f.num}/${f.den}`);
    if (parts.length <= 8) return parts.join(", ");
    return `${parts.slice(0, 3).join(", ")}, … ${parts[parts.length - 1]} (${parts.length} meetings)`;
  }

  function readoutText(collapsed) {
    if (collapsed) {
      return "No interior dots meet, so the rows share one line. The ends, 0 and 1, meet in every row.";
    }
    const c = Core.coincidences(state);
    const bits = [];
    const add = (label, list) => { if (list.length) bits.push(`${label} ${fmtMeetings(list)}`); };
    add("Red and blue meet inside at", c.redBlue);
    add("Red and yellow at", c.redYellow);
    add("Blue and yellow at", c.blueYellow);
    add("All three at", c.triple);
    return bits.join(". ") + ". The ends, 0 and 1, always meet.";
  }

  function render() {
    const collapsed = Core.rowsCollapse(state);
    ensureDots(collapsed);

    COLOURS.forEach((colour, i) => {
      const y = rowY(colour, collapsed);
      rowLines[i].set({ x: LEFT, y }, { x: RIGHT, y });
      endDots[2 * i].set({ x: LEFT, y });
      endDots[2 * i + 1].set({ x: RIGHT, y });
      const dy = collapsed ? (colour === "red" ? -26 : colour === "blue" ? -12 : 22) : (colour === "yellow" ? 20 : -12);
      rowLabels[i].set({ x: LEFT, y }, `${NAMES[colour]} ${state[colour]}`, 2, dy);
    });

    svg.setAttribute("aria-label",
      `A segment cut into ${state.red} equal red parts, ${state.blue} blue parts and ${state.yellow} yellow parts. ` +
      (collapsed ? "Every pair is coprime, so all three rows lie on one line." : "The rows are drawn on separate lines so meetings line up."));

    readoutEl.textContent = readoutText(collapsed);

    for (const colour of COLOURS) {
      inputs[colour].value = String(state[colour]);
      const yellowOff = colour === "yellow" && state.linked;
      inputs[colour].disabled = yellowOff;
      lessBtns[colour].disabled = yellowOff || state[colour] <= Core.MIN_COUNT;
      moreBtns[colour].disabled = yellowOff || state[colour] >= Core.MAX_COUNT;
    }
    linkChk.checked = state.linked;

    say(Core.describe(state), Core.result(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function step(colour, delta) {
    const next = Core.step(state, colour, delta);
    if (!next) return;
    state = next;
    render();
  }

  for (const colour of COLOURS) {
    lessBtns[colour].addEventListener("click", () => step(colour, -1));
    moreBtns[colour].addEventListener("click", () => step(colour, 1));
    inputs[colour].addEventListener("change", () => {
      const next = Core.setCount(state, colour, inputs[colour].value);
      if (!next) {
        inputs[colour].value = String(state[colour]);
        say(`Counts are whole numbers from ${Core.MIN_COUNT} to ${Core.MAX_COUNT}. That entry was not used.`, Core.result(state));
        return;
      }
      state = next;
      render();
    });
  }

  linkChk.addEventListener("change", () => {
    state = Core.setLinked(state, linkChk.checked);
    render();
  });

  newBtn.addEventListener("click", () => {
    state = Core.start({});
    render();
  });

  board.onTheme(() => render());
  render();
})();
