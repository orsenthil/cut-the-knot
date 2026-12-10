"use strict";

/*
 * Page for Wythoff's Nim as a queen game: drawing and input only; the
 * rules and the computer live in withoff-core.js.
 *
 * The board is an SVG grid, one square per cell, with the bottom-left
 * corner at column 0, row 0. The queen is the red square. A round
 * marker (a Geom handle) sits on the square the player is aiming at:
 * drag it with a pointer, or focus it and use the arrow keys, then
 * press Enter -- or simply click or tap a square the queen can move
 * to. Legal squares are pressable buttons; with Hint on they are
 * coloured. The computer answers at once, and the status line says in
 * words where it moved the queen.
 *
 * The score is kept across resets and board-size changes, computer
 * first, as on the original panel. Board sizes run from 4 to 40; a
 * cell is never shown smaller than 24 pixels across -- the stage
 * scrolls instead, and follows the queen when she moves.
 */

(function () {
  const Core = WithoffCore;
  const svg = document.getElementById("board");
  const scroller = document.getElementById("boardScroll");
  const statusEl = document.getElementById("status");
  const posEl = document.getElementById("posLine");
  const scoreEl = document.getElementById("scoreLine");
  const sizeSel = document.getElementById("sizeInput");
  const hintInput = document.getElementById("hintInput");
  const newBtn = document.getElementById("newBtn");

  const CELL = 20;
  const board = Geom.board(svg);
  const cellsLayer = board.layer("cells");
  const cursorLayer = board.layer("cursor");
  const queenLayer = board.layer("queen");
  const handlesLayer = board.layer("handles");
  // The queen's letter sits above the marker, so the red square and
  // its Q stay readable when the (translucent) marker is on her square;
  // the marker itself, above the queen, keeps its focus ring visible.
  const queenTextLayer = board.layer("queenText");

  let state = null;
  let cursor = { i: 0, j: 0 };
  let scores = { computer: 0, you: 0 };
  let handle = null;
  let dragStart = null;
  let builtSignature = "";
  let legalCount = 0;
  let lastQueenKey = "";

  for (let n = Core.MIN_N; n <= Core.MAX_N; n++) {
    const opt = document.createElement("option");
    opt.value = String(n);
    opt.textContent = String(n);
    if (n === Core.DEFAULT_N) opt.selected = true;
    sizeSel.appendChild(opt);
  }

  /* ------------------------------------------------------------- helpers */

  function centre(i, j) {
    return {
      x: i * CELL + CELL / 2,
      y: (state.n - 1 - j) * CELL + CELL / 2,
    };
  }

  function cellFromPoint(p) {
    const n = state ? state.n : Core.DEFAULT_N;
    const i = Geom.clamp(Math.round(p.x / CELL - 0.5), 0, n - 1);
    const rowTop = Geom.clamp(Math.round(p.y / CELL - 0.5), 0, n - 1);
    return { i, j: n - 1 - rowTop };
  }

  function snap(p) {
    const c = cellFromPoint(p);
    return centre(c.i, c.j);
  }

  function directionWords(kind) {
    if (kind === "west") return "left";
    if (kind === "south") return "down";
    return "diagonally down-left";
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------- persistent drawing objects */

  const queenRect = board.el("rect", {}, "queen", queenLayer);
  const queenLabel = board.label({ x: 0, y: 0 }, "Q", "queen-label", 0, 4, queenTextLayer);
  const cursorRect = board.el("rect", {}, "cursor-cell", cursorLayer);

  function syncQueen() {
    const c = centre(state.i, state.j);
    queenRect.setAttribute("x", state.i * CELL + 2);
    queenRect.setAttribute("y", (state.n - 1 - state.j) * CELL + 2);
    queenRect.setAttribute("width", CELL - 4);
    queenRect.setAttribute("height", CELL - 4);
    queenRect.setAttribute("rx", 4);
    queenLabel.set(c, "Q", 0, 4);
  }

  function syncCursor() {
    cursorRect.setAttribute("x", cursor.i * CELL + 1);
    cursorRect.setAttribute("y", (state.n - 1 - cursor.j) * CELL + 1);
    cursorRect.setAttribute("width", CELL - 2);
    cursorRect.setAttribute("height", CELL - 2);
    cursorRect.setAttribute("rx", 5);
    if (handle) handle.set(centre(cursor.i, cursor.j));
  }

  /** Scroll the board container so a cell is visible (centred if asked). */
  function revealCell(i, j, centreIt) {
    if (!scroller || !scroller.clientWidth || !scroller.clientHeight) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cellPx = rect.width / state.n;
    const cx = (i + 0.5) * cellPx;
    const cy = (state.n - j - 0.5) * cellPx;
    const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    const maxTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    if (centreIt) {
      scroller.scrollLeft = Geom.clamp(cx - scroller.clientWidth / 2, 0, maxLeft);
      scroller.scrollTop = Geom.clamp(cy - scroller.clientHeight / 2, 0, maxTop);
    } else {
      if (cx < scroller.scrollLeft + cellPx) {
        scroller.scrollLeft = Math.max(0, cx - cellPx);
      } else if (cx > scroller.scrollLeft + scroller.clientWidth - cellPx) {
        scroller.scrollLeft = Math.min(maxLeft, cx - scroller.clientWidth + cellPx);
      }
      if (cy < scroller.scrollTop + cellPx) {
        scroller.scrollTop = Math.max(0, cy - cellPx);
      } else if (cy > scroller.scrollTop + scroller.clientHeight - cellPx) {
        scroller.scrollTop = Math.min(maxTop, cy - scroller.clientHeight + cellPx);
      }
    }
  }

  /* ---------------------------------------------------------------- build */

  function buildCells() {
    board.clear(cellsLayer);
    const legal = new Map();
    if (!state.over && state.turn === "you") {
      for (const m of Core.legalMoves(state)) legal.set(`${m.i},${m.j}`, m);
    }
    legalCount = legal.size;
    const hinted = hintInput.checked;

    for (let rowTop = 0; rowTop < state.n; rowTop++) {
      const j = state.n - 1 - rowTop;
      for (let i = 0; i < state.n; i++) {
        let cls = (i + j) % 2 === 0 ? "cell cell-a" : "cell cell-b";
        if (i === 0 && j === 0) cls += " corner";
        const m = legal.get(`${i},${j}`);
        if (m) cls += " legal" + (hinted ? " hinted" : "");
        const node = board.el("rect", {
          x: i * CELL, y: rowTop * CELL, width: CELL, height: CELL,
        }, cls, cellsLayer);
        node.setAttribute("data-cell", `${i},${j}`);
        if (m) {
          node.setAttribute("tabindex", "0");
          node.setAttribute("role", "button");
          node.setAttribute(
            "aria-label",
            `Move queen ${directionWords(m.kind)} to column ${i}, row ${j}`
          );
          node.addEventListener("click", () => tryPlayerMove(i, j));
          node.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              tryPlayerMove(i, j);
            }
          });
        } else {
          node.addEventListener("click", () => cannotMove(i, j));
        }
      }
    }
    syncQueen();
  }

  /* --------------------------------------------------------------- render */

  function render() {
    const active = document.activeElement;
    const focusWasHandle = handle && active === handle.node;
    const focusCell =
      active && active.getAttribute && active.getAttribute("data-cell");

    svg.setAttribute("viewBox", `0 0 ${state.n * CELL} ${state.n * CELL}`);
    svg.style.minWidth = `${state.n * 24}px`;

    const signature = [
      state.n, state.i, state.j, state.turn, state.over ? 1 : 0,
      state.moves, hintInput.checked ? 1 : 0,
    ].join("|");
    if (signature !== builtSignature) {
      buildCells();
      builtSignature = signature;
    }
    syncCursor();

    posEl.textContent =
      `Queen at column ${state.i}, row ${state.j}. ` +
      `The bottom-left corner is column 0, row 0.` +
      (!state.over && hintInput.checked
        ? ` The ${legalCount} coloured squares are where the queen can move.`
        : (!state.over
          ? ` Turn on Hint to colour the squares the queen can move to.`
          : ""));
    scoreEl.textContent = `Computer ${scores.computer} : ${scores.you} You`;
    svg.setAttribute(
      "aria-label",
      `Queen board, ${state.n} by ${state.n} squares. ` +
      `Queen at column ${state.i}, row ${state.j}. ` +
      `Move it left, down, or diagonally down-left to column 0, row 0.`
    );

    const queenKey = `${state.n}|${state.i}|${state.j}`;
    if (queenKey !== lastQueenKey) {
      revealCell(state.i, state.j, true);
      lastQueenKey = queenKey;
    } else if (focusWasHandle) {
      revealCell(cursor.i, cursor.j, false);
    }

    if (window.Track) window.Track.state(state);

    // Rebuilding the cells drops focus from a pressed square; put the
    // keyboard back on the board -- the same square if it is still a
    // legal move, otherwise the round marker.
    if (focusCell) {
      const el = svg.querySelector(`[data-cell="${focusCell}"].legal`);
      if (el) el.focus({ preventScroll: true });
      else if (handle) handle.node.focus({ preventScroll: true });
    } else if (focusWasHandle && handle) {
      handle.node.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------------- moves */

  function cannotMove(i, j) {
    if (!state || state.over || state.turn !== "you") return;
    cursor = { i, j };
    render();
    say(
      `The queen cannot move from (${state.i}, ${state.j}) to (${i}, ${j}). ` +
      `It moves left, down, or diagonally down-left, at least one square.`,
      null
    );
  }

  function tryPlayerMove(i, j) {
    if (!state || state.over || state.turn !== "you") return false;
    const afterPlayer = Core.playerMove(state, i, j);
    if (!afterPlayer) {
      cannotMove(i, j);
      return false;
    }
    const playerEntry = afterPlayer.last;
    if (afterPlayer.over) {
      state = afterPlayer;
      scores.you++;
      cursor = { i: state.i, j: state.j };
      render();
      say(`${Core.describe(playerEntry)}, the bottom-left corner. You win!`, "win");
      return true;
    }
    state = Core.computerMove(afterPlayer);
    if (state.over) scores.computer++;
    cursor = { i: state.i, j: state.j };
    render();
    if (state.over) {
      say(
        `${Core.describe(playerEntry)}. ${Core.describe(state.last)}, ` +
        `the bottom-left corner, so the computer wins.`,
        "lose"
      );
    } else {
      say(`${Core.describe(playerEntry)}. ${Core.describe(state.last)}. Your move.`, null);
    }
    return true;
  }

  function newGame() {
    const n = Number(sizeSel.value) || Core.DEFAULT_N;
    state = Core.start({ n });
    cursor = { i: state.i, j: state.j };
    builtSignature = "";
    render();
    say(
      `New game. Your move. The queen is at column ${state.i}, row ${state.j}, ` +
      `on the top row or the far-right column. Move it left, down, or ` +
      `diagonally down-left towards column 0, row 0.`,
      null
    );
  }

  /* ------------------------------------------------------ marker handling */

  state = Core.start({ n: Core.DEFAULT_N });
  cursor = { i: state.i, j: state.j };

  handle = board.handle("queen marker", centre(cursor.i, cursor.j), {
    r: 6.8,
    step: CELL,
    shift: CELL * 5,
    cls: "geom-handle cursor-handle",
    layer: handlesLayer,
    label: "Queen marker. Drag it to a square, or focus it and use the " +
      "arrow keys to move it, then press Enter to move the queen there",
    describe: (p) => {
      const c = cellFromPoint(p);
      return `at column ${c.i}, row ${c.j}`;
    },
    clamp: snap,
    onMove: (p) => {
      cursor = cellFromPoint(p);
      render();
    },
  });

  handle.node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!state.over && state.turn === "you") {
        tryPlayerMove(cursor.i, cursor.j);
      }
    }
  });

  svg.addEventListener("pointerdown", (e) => {
    if (e.target === handle.node) dragStart = { ...cursor };
  });
  svg.addEventListener("pointerup", () => {
    if (!dragStart) return;
    const start = dragStart;
    dragStart = null;
    if (cursor.i === start.i && cursor.j === start.j) return;
    if (!state || state.over || state.turn !== "you") {
      cursor = { i: state.i, j: state.j };
      render();
      return;
    }
    if (Core.isLegal(state, cursor.i, cursor.j)) {
      tryPlayerMove(cursor.i, cursor.j);
    } else {
      cannotMove(cursor.i, cursor.j);
    }
  });

  /* ---------------------------------------------------------------- wiring */

  newBtn.addEventListener("click", newGame);
  sizeSel.addEventListener("change", newGame);
  hintInput.addEventListener("change", () => render());
  board.onTheme(render);

  newGame();
})();
