"use strict";

/*
 * The page for Genetic Frogs and Toads: drawing and input only; the
 * evolutionary algorithm is in gen-ft-core.js.
 *
 * An SVG board shows the Toads and Frogs row that the best guess reaches,
 * with the goal row as a faint guide. Under it, one bar per chromosome shows
 * the population's fitness, and the best guess's genes are printed as the
 * move numbers they are. The controls are the applet's: 1, 100 and 1000
 * steps, Reset, a Best/Worst replacement policy, and Puzzle, which turns the
 * board into the game itself so the row can be played by hand.
 */

(() => {
  const Core = GenFtCore;
  const board = Geom.board(document.getElementById("board"));
  const squaresLayer = board.layer("squares");
  const piecesLayer = board.layer("pieces");

  const figures = [
    document.getElementById("population"),
    document.getElementById("genes"),
  ];
  const statusEl = document.getElementById("status");
  const frogsInput = document.getElementById("frogsInput");
  const toadsInput = document.getElementById("toadsInput");
  const stepBtn = document.getElementById("stepBtn");
  const step100Btn = document.getElementById("step100Btn");
  const step1000Btn = document.getElementById("step1000Btn");
  const resetBtn = document.getElementById("resetBtn");
  const puzzleBtn = document.getElementById("puzzleBtn");
  const backBtn = document.getElementById("backBtn");
  const watchControls = document.getElementById("watchControls");
  const puzzleControls = document.getElementById("puzzleControls");
  const policyInputs = [...document.querySelectorAll('input[name="policy"]')];

  const VIEW_W = 360;
  const CELL_MAX = 44;

  let mode = "watch";
  let state = Core.start({ frogs: 3, toads: 3 });
  let puzzle = null; // { frogs, toads, cells, history }
  let focusCell = 0;
  let cellNodes = [];

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const count = (v) => (v === Core.FROG ? "frog" : v === Core.TOAD ? "toad" : "empty square");

  /* ------------------------------------------------------------ the board */

  function drawFrog(c, r, parent) {
    board.circle(c, r, "frog", parent);
    board.circle({ x: c.x - r * 0.38, y: c.y - r * 0.42 }, r * 0.2, "frog-eye", parent);
    board.circle({ x: c.x + r * 0.38, y: c.y - r * 0.42 }, r * 0.2, "frog-eye", parent);
    board.el("path", {
      d: `M ${c.x - r * 0.45} ${c.y + r * 0.2} Q ${c.x} ${c.y + r * 0.6} ${c.x + r * 0.45} ${c.y + r * 0.2}`,
      fill: "none",
    }, "frog-mouth", parent);
  }

  function drawToad(c, r, parent) {
    board.circle(c, r, "toad", parent);
    board.circle({ x: c.x - r * 0.34, y: c.y - r * 0.3 }, r * 0.22, "toad-eye", parent);
    board.circle({ x: c.x + r * 0.34, y: c.y - r * 0.3 }, r * 0.22, "toad-eye", parent);
    board.el("path", {
      d: `M ${c.x - r * 0.4} ${c.y + r * 0.25} Q ${c.x} ${c.y + r * 0.45} ${c.x + r * 0.4} ${c.y + r * 0.25}`,
      fill: "none",
    }, "toad-mouth", parent);
  }

  /**
   * Draws one row of squares. In Puzzle mode a square holding an animal that
   * can move is a button: click it, or focus it and press Enter or Space.
   */
  /** The cell a keyboard player should be on: the one asked for if it can
      move, otherwise the first that can. */
  function pickFocus(cells, prefer) {
    if (prefer >= 0 && prefer < cells.length && Core.boardTarget(cells, prefer)) return prefer;
    for (let i = 0; i < cells.length; i++) if (Core.boardTarget(cells, i)) return i;
    return 0;
  }

  function drawRow(cells, interactive, frogs, toads) {
    board.clear(squaresLayer);
    board.clear(piecesLayer);
    cellNodes = [];
    if (interactive) focusCell = pickFocus(cells, focusCell);
    const n = cells.length;
    const cw = Math.min(CELL_MAX, Math.floor((VIEW_W - 20) / n));
    const x0 = Math.round((VIEW_W - n * cw) / 2);
    const y = 34;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * cw;
      const movable = interactive && cells[i] !== Core.EMPTY && !!Core.boardTarget(cells, i);
      const attrs = {
        class: "cell" + (movable ? " movable" : ""),
        role: movable ? "button" : "img",
        "aria-label": `Square ${i + 1}: ${count(cells[i])}${movable ? ", can move" : ""}`,
      };
      if (movable) attrs.tabindex = String(i === focusCell ? 0 : -1);
      const g = board.el("g", attrs, null, squaresLayer);
      const at = { x: x + cw / 2, y: y + cw / 2 };
      board.el("rect", { x: x + 2, y: y + 2, width: cw - 4, height: cw - 4, rx: 9 }, "square", g);
      if (cells[i] === Core.FROG) drawFrog(at, cw * 0.3, g);
      else if (cells[i] === Core.TOAD) drawToad(at, cw * 0.3, g);
      cellNodes.push({ node: g, movable });
      if (movable) {
        g.addEventListener("click", () => playPuzzle(i));
        g.addEventListener("keydown", (e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (step) {
            e.preventDefault();
            moveFocus(i + step);
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            playPuzzle(i);
          }
        });
      }
    }
    // The goal row, as a faint guide under the board.
    const gy = y + cw + 22;
    const goal = Core.boardStart(frogs, toads).map((v) =>
      v === Core.FROG ? "frog" : v === Core.TOAD ? "toad" : "hole");
    goal.forEach((what, i) => {
      board.el("rect", { x: x0 + i * cw + 2, y: gy, width: cw - 4, height: cw * 0.5, rx: 7 },
        `goal ${what}`, piecesLayer);
    });
  }

  /** Focuses the next cell that can move, going right (or left) in a ring. */
  function moveFocus(i) {
    if (!cellNodes.length) return;
    const n = cellNodes.length;
    const dir = i < focusCell ? -1 : 1;
    let next = ((i % n) + n) % n;
    for (let guard = 0; guard < n && !cellNodes[next].movable; guard++) {
      next = (next + dir + n) % n;
    }
    if (!cellNodes[next].movable) return;
    focusCell = next;
    cellNodes.forEach((cell, k) => {
      if (cell.movable) cell.node.setAttribute("tabindex", k === next ? "0" : "-1");
    });
    cellNodes[next].node.focus();
  }

  /* ------------------------------------------------- the population bars */

  function drawPopulation() {
    const list = figures[0];
    list.textContent = "";
    if (mode !== "watch") return;
    const min = Math.max(1, Core.minimum(state.frogs, state.toads));
    state.population.forEach((chro, i) => {
      const li = document.createElement("li");
      li.className = "bar" + (i === 0 ? " best" : "") + (chro.finished ? " solved" : "");
      li.setAttribute("aria-label",
        `Chromosome ${i + 1}: ${chro.fitness} legal moves${chro.finished ? ", reaches the goal" : ""}`);
      const fill = document.createElement("span");
      fill.className = "fill";
      fill.style.width = Math.min(100, (100 * chro.fitness) / min) + "%";
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = String(chro.fitness);
      li.append(fill, num);
      list.appendChild(li);
    });
    figures[1].textContent = state.population[0].genes.join(" ");
  }

  /* --------------------------------------------------------------- render */

  function position() {
    const best = state.population[0];
    const pos = {
      frogs: state.frogs,
      toads: state.toads,
      policy: state.policy,
      seed: state.seed,
      generation: state.generation,
      steps: state.steps,
      solved: state.solved,
      best: { genes: best.genes, fitness: best.fitness },
      fitness: state.population.map((c) => c.fitness),
    };
    const sol = state.solved ? Core.solution(state) : null;
    if (sol) pos.solution = { genes: state.population[sol.index].genes, moves: sol.moves };
    return pos;
  }

  function renderPuzzle() {
    const solved = Core.boardWon(puzzle.cells, puzzle.frogs, puzzle.toads);
    drawRow(puzzle.cells, true, puzzle.frogs, puzzle.toads);
    figures[0].textContent = "";
    figures[1].textContent = puzzle.history.join(" ") || "no moves yet";
    backBtn.disabled = puzzle.history.length === 0;
    if (solved) {
      say(`You did it in ${puzzle.history.length} moves. The shortest is ${Core.minimum(puzzle.frogs, puzzle.toads)}.`, "done");
    } else {
      say(`${puzzle.history.length} moves. The shortest solution takes ${Core.minimum(puzzle.frogs, puzzle.toads)}.`, null);
    }
    if (window.Track) {
      window.Track.state({
        mode: "puzzle",
        frogs: puzzle.frogs,
        toads: puzzle.toads,
        cells: puzzle.cells,
        moves: puzzle.history,
      });
    }
  }

  function render() {
    if (mode === "puzzle") {
      renderPuzzle();
      return;
    }
    const shown = state.solved ? Core.solution(state) : Core.board(state);
    drawRow(shown.cells, false, state.frogs, state.toads);
    drawPopulation();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(position());
  }

  /* ---------------------------------------------------------------- input */

  function playPuzzle(i) {
    const before = puzzle.cells;
    const next = Core.boardMove(before, i);
    if (!next) return;
    puzzle.cells = next;
    puzzle.history.push(i);
    // Focus the animal that just moved.
    const landed = next.findIndex((v, k) => v !== before[k] && v !== Core.EMPTY);
    focusCell = pickFocus(next, landed < 0 ? 0 : landed);
    render();
    const target = cellNodes[focusCell];
    if (target && target.movable) target.node.focus();
  }

  function fillCounts() {
    for (const n of [1, 2, 3, 4, 5]) {
      for (const sel of [frogsInput, toadsInput]) {
        const opt = document.createElement("option");
        opt.value = String(n);
        opt.textContent = String(n);
        sel.appendChild(opt);
      }
    }
    frogsInput.value = String(state.frogs);
    toadsInput.value = String(state.toads);
  }

  function readCounts() {
    return { frogs: Number(frogsInput.value), toads: Number(toadsInput.value) };
  }

  function readPolicy() {
    return policyInputs.find((r) => r.checked)?.value === "worst" ? "worst" : "best";
  }

  function restartCounts() {
    const { frogs, toads } = readCounts();
    state = Core.restart(state, frogs, toads);
    puzzle = newPuzzle(frogs, toads);
    focusCell = 0;
    render();
  }

  function newPuzzle(frogs, toads) {
    return { frogs, toads, cells: Core.boardStart(frogs, toads), history: [] };
  }

  function setMode(next) {
    mode = next;
    watchControls.hidden = next !== "watch";
    puzzleControls.hidden = next !== "puzzle";
    puzzleBtn.setAttribute("aria-pressed", String(next === "puzzle"));
    if (next === "puzzle") puzzle = newPuzzle(state.frogs, state.toads);
    render();
  }

  stepBtn.addEventListener("click", () => { state = Core.advance(state, 1); render(); });
  step100Btn.addEventListener("click", () => { state = Core.advance(state, 100); render(); });
  step1000Btn.addEventListener("click", () => { state = Core.advance(state, 1000); render(); });
  resetBtn.addEventListener("click", () => {
    if (mode === "puzzle") puzzle = newPuzzle(puzzle.frogs, puzzle.toads);
    else state = Core.reset(state);
    focusCell = 0;
    render();
  });
  puzzleBtn.addEventListener("click", () => setMode(mode === "puzzle" ? "watch" : "puzzle"));
  backBtn.addEventListener("click", () => {
    const last = puzzle.history.pop();
    if (last === undefined) return;
    // Undo by replaying the remaining moves from the start.
    const cells = Core.boardStart(puzzle.frogs, puzzle.toads);
    for (const i of puzzle.history) {
      const next = Core.boardMove(cells, i);
      for (let k = 0; k < cells.length; k++) cells[k] = next[k];
    }
    puzzle.cells = cells;
    focusCell = pickFocus(cells, last);
    render();
    if (cellNodes[focusCell] && cellNodes[focusCell].movable) cellNodes[focusCell].node.focus();
  });
  frogsInput.addEventListener("change", restartCounts);
  toadsInput.addEventListener("change", restartCounts);
  for (const r of policyInputs) {
    r.addEventListener("change", () => { state = Core.setPolicy(state, readPolicy()); render(); });
  }
  fillCounts();
  setMode("watch");
})();
