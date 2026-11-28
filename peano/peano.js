"use strict";

/*
 * The page for Peano: drawing and input only; the construction is in
 * peano-core.js. A single SVG path carries the curve, another the grid and
 * another the maze openings. Nothing is rebuilt between levels, so the board
 * keeps keyboard focus. Clicking the board or pressing Next refinement walks
 * through the five levels and wraps, exactly like a click on the Java canvas.
 * There is no win or loss: the first change marks the picture explored.
 */

(function () {
  const Core = PeanoCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const radios = [...document.querySelectorAll('input[name="author"]')];
  const curveBox = document.getElementById("curveBox");
  const mazeBox = document.getElementById("mazeBox");
  const nextBtn = document.getElementById("nextBtn");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    grid: board.layer("grid"),
    walls: board.layer("walls"),
    curve: board.layer("curve"),
  };
  const gridPath = board.el("path", { d: "" }, "grid", layers.grid);
  const wallPath = board.el("path", { d: "" }, "wall", layers.walls);
  const curvePath = board.el("path", { d: "" }, "curve", layers.curve);

  let state = Core.start();
  let drawn = null;

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function pathData(segments) {
    // Cell centres are whole board units for every level of this square.
    let d = "";
    for (const s of segments) {
      d += `M${Math.round(s.a.x)},${Math.round(s.a.y)}L${Math.round(s.b.x)},${Math.round(s.b.y)}`;
    }
    return d;
  }

  function curveData(points) {
    let d = "";
    for (let i = 0; i < points.length; i++) {
      d += (i ? "L" : "M") + Math.round(points[i].x) + "," + Math.round(points[i].y);
    }
    return d;
  }

  function draw() {
    drawn = Core.geometry(state);
    gridPath.setAttribute("d", pathData(drawn.grid));
    gridPath.classList.toggle("grid-maze", state.maze);
    wallPath.setAttribute("d", state.maze ? pathData(drawn.walls) : "");
    curvePath.setAttribute("d", state.curve ? curveData(drawn.points) : "");
    // At level 5 a cell is only two units wide; keep the line inside it so
    // the gaps stay visible instead of merging into one solid blue square.
    curvePath.style.strokeWidth = String(Math.max(0.65, Math.min(2.2, drawn.step / 2)));
  }

  function statusText() {
    const name = { peano: "Peano", w1: "Wunderlich 1", w2: "Wunderlich 2", w3: "Wunderlich 3" }[state.author];
    return `${name}, level ${state.order} of ${Core.MAX_ORDER}: ${drawn.side} by ${drawn.side} cells, ` +
      `${drawn.side * drawn.side} visits. Blue curve ${state.curve ? "on" : "off"}, maze ${state.maze ? "on" : "off"}. ` +
      "Click the picture or press Next refinement to add detail.";
  }

  function syncControls() {
    for (const r of radios) r.checked = r.value === state.author;
    curveBox.checked = state.curve;
    mazeBox.checked = state.maze;
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    syncControls();
    say(note ? `${note} ${statusText()}` : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That choice is already selected.", Core.result(state));
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  nextBtn.addEventListener("click", () => {
    const wrapping = Math.floor(state.step / 3) <= 1;
    apply({ type: "advance" }, wrapping
      ? "After level 5 the applet wraps back to level 1."
      : "A finer level: every cell is now split into nine smaller cells.");
  });

  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Back to level 1, keeping the curve you chose and the maze setting."));

  for (const r of radios) {
    r.addEventListener("change", () => {
      if (r.checked) apply({ type: "author", author: r.value },
        `Showing the ${r.value === "peano" ? "Peano" : "Wunderlich " + r.value.slice(1)} curve, back at level 1.`);
    });
  }
  curveBox.addEventListener("change", () => apply({ type: "curve", on: curveBox.checked },
    curveBox.checked ? "The blue curve is drawn." : "The blue curve is hidden."));
  mazeBox.addEventListener("change", () => apply({ type: "maze", on: mazeBox.checked },
    mazeBox.checked ? "Maze on: the grid is dark and the curve cuts a door through each wall." :
      "Maze off: the grid is light again."));

  // A click on the Java canvas advanced the level. Map the pointer through
  // the SVG transform, then do the same; Enter/Space/right/up work too.
  board.root.addEventListener("click", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    if (p.x >= 0 && p.x <= Core.BOARD && p.y >= 0 && p.y <= Core.BOARD) {
      apply({ type: "advance" }, "One more level: the same S repeated in every small square.");
    }
  });
  board.root.addEventListener("keydown", (e) => {
    if (["Enter", " ", "ArrowRight", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      apply({ type: "advance" }, "One more level: the same S repeated in every small square.");
    }
  });

  render();
})();
