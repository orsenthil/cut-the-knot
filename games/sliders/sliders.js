"use strict";

/*
 * Slider Puzzles — UI script.
 *
 * Renders the N x N grid with edge slide buttons, the topological edge-gluing
 * diagram, and the optional cycle decomposition (for N <= 5). Updates tiles
 * in place during moves so keyboard focus stays on the active arrow button.
 */

(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  const SURFACE_DESCRIPTIONS = {
    torus: "Opposite edges wrap straight across.",
    klein: "Left and right edges wrap with a vertical flip.",
    projective: "Both opposite edge pairs wrap with a flip.",
  };

  const DIR_GLYPHS = {
    up: "\u25b2",
    down: "\u25bc",
    left: "\u25c0",
    right: "\u25b6",
  };

  const boardEl = document.getElementById("board");
  const surfaceSvg = document.getElementById("surfaceSvg");
  const surfaceNameEl = document.getElementById("surfaceName");
  const surfaceDescEl = document.getElementById("surfaceDesc");
  const moveCounterEl = document.getElementById("moveCounter");
  const cyclesBox = document.getElementById("cyclesBox");
  const cyclesText = document.getElementById("cyclesText");
  const surfaceSelect = document.getElementById("surfaceSelect");
  const lessBtn = document.getElementById("lessBtn");
  const moreBtn = document.getElementById("moreBtn");
  const dimDisplay = document.getElementById("dimDisplay");
  const cyclesLabel = document.getElementById("cyclesLabel");
  const cyclesCheck = document.getElementById("cyclesCheck");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("status");

  let state = SlidersCore.createSolved(SlidersCore.DEFAULT_N, "torus");
  let builtN = 0;
  let tileEls = [];
  let lastMoved = new Set();
  let previewCells = new Set();

  function say(text, cls) {
    statusEl.textContent = text;
    statusEl.className = cls || "";
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function drawSurfaceDiagram(surface) {
    surfaceSvg.textContent = "";
    const arrows = SlidersCore.SURFACE_ARROWS[surface];
    const label = SlidersCore.SURFACE_LABELS[surface];
    surfaceSvg.setAttribute("aria-label", "Edge wrapping diagram for " + label);

    // Base square (12..52)
    surfaceSvg.appendChild(svgEl("rect", {
      x: 12, y: 12, width: 40, height: 40, rx: 3, class: "sq-fill",
    }));

    // Left and right edges (accent)
    surfaceSvg.appendChild(svgEl("line", { x1: 12, y1: 12, x2: 12, y2: 52, class: "edge-v" }));
    surfaceSvg.appendChild(svgEl("line", { x1: 52, y1: 12, x2: 52, y2: 52, class: "edge-v" }));
    // Top and bottom edges (ink)
    surfaceSvg.appendChild(svgEl("line", { x1: 12, y1: 12, x2: 52, y2: 12, class: "edge-h" }));
    surfaceSvg.appendChild(svgEl("line", { x1: 12, y1: 52, x2: 52, y2: 52, class: "edge-h" }));

    function arrowHead(dir, cx, cy, cls) {
      let pts;
      const d = 5;
      if (dir === "u") {
        pts = `${cx - d},${cy + d} ${cx},${cy - d} ${cx + d},${cy + d}`;
      } else if (dir === "d") {
        pts = `${cx - d},${cy - d} ${cx},${cy + d} ${cx + d},${cy - d}`;
      } else if (dir === "r") {
        pts = `${cx - d},${cy - d} ${cx + d},${cy} ${cx - d},${cy + d}`;
      } else {
        pts = `${cx + d},${cy - d} ${cx - d},${cy} ${cx + d},${cy + d}`;
      }
      surfaceSvg.appendChild(svgEl("polyline", { points: pts, class: cls }));
    }

    arrowHead(arrows.left, 12, 32, "edge-v");
    arrowHead(arrows.right, 52, 32, "edge-v");
    arrowHead(arrows.top, 32, 12, "edge-h");
    arrowHead(arrows.bottom, 32, 52, "edge-h");
  }

  function makeSlideButton(dir, index) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slide-btn";
    btn.dataset.dir = dir;
    btn.dataset.index = String(index);
    const axis = dir === "left" || dir === "right" ? "row" : "column";
    btn.setAttribute("aria-label", `Slide ${axis} ${index + 1} ${dir}`);
    btn.textContent = DIR_GLYPHS[dir];

    btn.addEventListener("click", () => handleMove(dir, index));
    btn.addEventListener("mouseenter", () => setPreview(dir, index));
    btn.addEventListener("mouseleave", clearPreview);
    btn.addEventListener("focus", () => setPreview(dir, index));
    btn.addEventListener("blur", clearPreview);
    return btn;
  }

  function buildBoard(n) {
    builtN = n;
    tileEls = new Array(n * n);
    boardEl.textContent = "";
    boardEl.dataset.n = String(n);
    boardEl.style.gridTemplateColumns = `auto repeat(${n}, auto) auto`;

    // Top row: corner + N up buttons + corner
    const tl = document.createElement("div");
    tl.className = "corner";
    boardEl.appendChild(tl);
    for (let c = 0; c < n; c++) {
      boardEl.appendChild(makeSlideButton("up", c));
    }
    const tr = document.createElement("div");
    tr.className = "corner";
    boardEl.appendChild(tr);

    // Middle N rows: left button + N tiles + right button
    for (let r = 0; r < n; r++) {
      boardEl.appendChild(makeSlideButton("left", r));
      for (let c = 0; c < n; c++) {
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.dataset.cell = String(r * n + c);
        tileEls[r * n + c] = tile;
        boardEl.appendChild(tile);
      }
      boardEl.appendChild(makeSlideButton("right", r));
    }

    // Bottom row: corner + N down buttons + corner
    const bl = document.createElement("div");
    bl.className = "corner";
    boardEl.appendChild(bl);
    for (let c = 0; c < n; c++) {
      boardEl.appendChild(makeSlideButton("down", c));
    }
    const br = document.createElement("div");
    br.className = "corner";
    boardEl.appendChild(br);
  }

  function setPreview(dir, index) {
    previewCells = new Set(SlidersCore.affectedCells(state.n, state.surface, dir, index));
    updateTileClasses();
  }

  function clearPreview() {
    if (previewCells.size === 0) return;
    previewCells = new Set();
    updateTileClasses();
  }

  function updateTileClasses() {
    for (let i = 0; i < tileEls.length; i++) {
      const tile = tileEls[i];
      const val = state.grid[i];
      let cls = "tile";
      if (val === i + 1) cls += " home";
      if (state.won) cls += " win-tile";
      if (lastMoved.has(i)) cls += " moved";
      if (previewCells.has(i)) cls += " preview";
      tile.className = cls;
    }
  }

  function describeMove(dir, index) {
    const n = state.n;
    const opp = n - 1 - index;
    const isRow = dir === "left" || dir === "right";
    const axis = isRow ? "row" : "column";
    const paired =
      opp !== index &&
      ((isRow && state.surface !== "torus") ||
        (!isRow && state.surface === "projective"));
    if (paired) {
      return `Slid ${axis}s ${index + 1} and ${opp + 1} ${dir}.`;
    }
    return `Slid ${axis} ${index + 1} ${dir}.`;
  }

  function handleMove(dir, index) {
    const affected = SlidersCore.affectedCells(state.n, state.surface, dir, index);
    lastMoved = new Set(affected);
    state = SlidersCore.applyMove(state, dir, index);
    render();
    if (state.won) {
      const unit = state.moves === 1 ? "move" : "moves";
      say(`Solved in ${state.moves} ${unit}!`, "win");
    } else {
      say(describeMove(dir, index));
    }
  }

  function handleShuffle() {
    lastMoved = new Set();
    previewCells = new Set();
    state = SlidersCore.shuffle(state.n, state.surface);
    render();
    const label = SlidersCore.SURFACE_LABELS[state.surface];
    say(`Shuffled on ${label} (${state.n} \u00d7 ${state.n}). Slide rows and columns to restore 1\u2013${state.n * state.n}.`);
  }

  function handleReset(newN, newSurface) {
    const n = newN == null ? state.n : SlidersCore.clampN(newN);
    const surf = newSurface == null ? state.surface : SlidersCore.normalizeSurface(newSurface);
    lastMoved = new Set();
    previewCells = new Set();
    state = SlidersCore.createSolved(n, surf);
    render();
    const label = SlidersCore.SURFACE_LABELS[state.surface];
    say(`Ready on ${label} (${state.n} \u00d7 ${state.n}). Press Shuffle to scramble, or slide any row or column.`);
  }

  function render() {
    if (builtN !== state.n) {
      buildBoard(state.n);
    }

    for (let i = 0; i < state.grid.length; i++) {
      tileEls[i].textContent = String(state.grid[i]);
    }
    updateTileClasses();

    surfaceSelect.value = state.surface;
    surfaceNameEl.textContent = SlidersCore.SURFACE_LABELS[state.surface];
    surfaceDescEl.textContent = SURFACE_DESCRIPTIONS[state.surface];
    drawSurfaceDiagram(state.surface);

    moveCounterEl.textContent = `Moves: ${state.moves}`;
    dimDisplay.textContent = `${state.n} \u00d7 ${state.n}`;
    lessBtn.disabled = state.n <= SlidersCore.MIN_N;
    moreBtn.disabled = state.n >= SlidersCore.MAX_N;

    const canShowCycles = state.n <= SlidersCore.MAX_CYCLES_N;
    cyclesCheck.disabled = !canShowCycles;
    cyclesLabel.classList.toggle("disabled", !canShowCycles);
    if (canShowCycles && cyclesCheck.checked) {
      cyclesBox.hidden = false;
      cyclesText.textContent = SlidersCore.toCyclesString(state.grid);
    } else {
      cyclesBox.hidden = true;
    }

    if (typeof Track !== "undefined" && Track.state) {
      Track.state(state);
    }
  }

  surfaceSelect.addEventListener("change", () => {
    handleReset(state.n, surfaceSelect.value);
  });

  lessBtn.addEventListener("click", () => {
    if (state.n > SlidersCore.MIN_N) handleReset(state.n - 1, state.surface);
  });

  moreBtn.addEventListener("click", () => {
    if (state.n < SlidersCore.MAX_N) handleReset(state.n + 1, state.surface);
  });

  cyclesCheck.addEventListener("change", () => render());
  shuffleBtn.addEventListener("click", handleShuffle);
  resetBtn.addEventListener("click", () => handleReset(state.n, state.surface));

  handleReset(SlidersCore.DEFAULT_N, "torus");
})();
