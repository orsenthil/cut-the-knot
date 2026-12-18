"use strict";

/*
 * UI for Conway's Silver Dollar Game. The rules and computer strategy live in
 * silver-dollar-core.js; this script renders the board and drives turns.
 *
 * Square 0 is the moneybag and can hold any number of coins; every other
 * square holds at most one. One coin is the Silver Dollar ($). Press a coin
 * to pick it up, then press a lit square to its left (mouse, touch, or
 * keyboard with Tab/Enter/Escape).
 */
(() => {
  const C = SilverDollarCore;

  const scrollEl = document.getElementById("boardScroll");
  const boardEl = scrollEl.querySelector(".board");
  const hintEl = document.getElementById("slideHint");
  const statusEl = document.getElementById("status");
  const scoreEl = document.getElementById("score");
  const grabInput = document.getElementById("grabInput");
  const lengthInput = document.getElementById("lengthInput");
  const chipsInput = document.getElementById("chipsInput");
  const newBtn = document.getElementById("newBtn");

  const THINK_MS = 600;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const YOUR_MOVE = "Your move. Pick a coin.";

  let state = null;
  let selected = null; // index of the picked-up coin
  let last = null;     // computer's last move: { chip, from, to, isSilver }
  let busy = false;
  let timer = null;
  const score = { you: 0, computer: 0 };

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function showScore() {
    scoreEl.textContent = `Score: you ${score.you}, computer ${score.computer}`;
  }

  function showHint() {
    hintEl.hidden = scrollEl.scrollWidth <= scrollEl.clientWidth + 1;
  }

  /** Target squares the picked-up coin may move to. */
  function targets() {
    if (selected === null) return [];
    return C.legalMoves(state).filter((m) => m.chip === selected).map((m) => m.to);
  }

  /* ------------------------------------------------------------ drawing */

  function render(focus) {
    const canPlay = !state.over && !busy && state.turn === "you";
    const movable = new Set(C.legalMoves(state).map((m) => m.chip));
    const open = new Set(canPlay ? targets() : []);
    const bagCount = C.activeStart(state.positions);
    const silverInBag = state.positions[state.silver] === 0;

    grabInput.disabled = state.moves > 0 || state.over || busy;

    boardEl.replaceChildren();
    boardEl.style.setProperty("--n", String(state.length));

    for (let p = 0; p < state.length; p++) {
      const col = document.createElement("div");
      col.className = "col";
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.pos = String(p);

      if (p === 0) {
        cell.classList.add("bag");
        if (last && last.to === 0) cell.classList.add("arrived");
        if (bagCount > 0) {
          const disc = document.createElement("span");
          disc.className = silverInBag ? "disc silver" : "disc";
          if (silverInBag) disc.textContent = "$";
          cell.append(disc);
          if (bagCount > 1) {
            const badge = document.createElement("span");
            badge.className = "bag-count";
            badge.textContent = String(bagCount);
            cell.append(badge);
          }
        }
        if (open.has(0)) {
          cell.classList.add("target");
          cell.setAttribute(
            "aria-label",
            `Move coin into moneybag square 0${bagCount > 0 ? ` (${bagCount} inside)` : ""}`
          );
          cell.addEventListener("click", () => drop(0));
        } else {
          const desc = bagCount === 0
            ? "Moneybag square 0, empty"
            : `Moneybag square 0, ${bagCount} ${bagCount === 1 ? "coin" : "coins"}${silverInBag ? " including the Silver Dollar" : ""}`;
          cell.setAttribute("aria-label", desc);
          cell.disabled = true;
        }
      } else {
        const index = state.positions.indexOf(p);
        if (index >= 0) {
          const isSilver = index === state.silver;
          cell.classList.add("counter");
          if (isSilver) cell.classList.add("silver-cell");
          const disc = document.createElement("span");
          disc.className = isSilver ? "disc silver" : "disc";
          if (isSilver) disc.textContent = "$";
          cell.append(disc);
          const moved = last && last.to === p;
          if (moved) cell.classList.add("arrived");
          if (selected === index) cell.classList.add("selected");
          const name = isSilver ? "Silver Dollar" : "Coin";
          cell.setAttribute(
            "aria-label",
            `${name} on square ${p}${moved ? ", just moved by the computer" : ""}`
          );
          cell.setAttribute("aria-pressed", selected === index ? "true" : "false");
          if (canPlay && movable.has(index)) cell.addEventListener("click", () => pick(index));
          else cell.disabled = true;
        } else {
          if (last && last.from === p) cell.classList.add("left");
          if (open.has(p)) {
            cell.classList.add("target");
            cell.setAttribute("aria-label", `Move coin to square ${p}`);
            cell.addEventListener("click", () => drop(p));
          } else {
            cell.setAttribute("aria-label", `Empty square ${p}`);
            cell.disabled = true;
          }
        }
      }

      const label = document.createElement("span");
      label.className = "col-label";
      label.textContent = p === 0 ? "Bag" : String(p);
      col.append(cell, label);
      boardEl.append(col);
    }

    showHint();
    if (focus !== undefined) {
      const el =
        boardEl.querySelector(`.cell[data-pos="${focus}"]:not(:disabled)`) ||
        boardEl.querySelector(".cell.counter:not(:disabled)");
      if (el) el.focus();
    }
    if (window.Track) window.Track.state(C.snapshot(state));
  }

  function reveal(p) {
    const el = boardEl.querySelector(`.cell[data-pos="${p}"]`);
    if (el) el.scrollIntoView({ block: "nearest", inline: "center" });
  }

  /* -------------------------------------------------------------- turns */

  function pick(index) {
    if (busy || state.over) return;
    selected = selected === index ? null : index;
    if (selected === null) {
      say(YOUR_MOVE, "");
    } else {
      const name = index === state.silver ? "Silver Dollar" : "coin";
      say(`Selected ${name} on square ${state.positions[index]}. Now pick a lit square to its left.`, "");
    }
    render(state.positions[index]);
  }

  function drop(to) {
    if (busy || selected === null) return;
    const chip = selected;
    selected = null;

    const next = C.move(state, { chip, to });
    if (!next) {
      say("A coin can only slide left without jumping over another coin.", "");
      render(state.positions[chip]);
      return;
    }
    state = next;
    last = null;

    if (state.over) {
      if (state.winner === "you") {
        score.you++;
        showScore();
        say("You grabbed the Silver Dollar! Congratulations, you won!", "win");
      } else {
        score.computer++;
        showScore();
        say("You put the Silver Dollar in the moneybag — I pick it up and win!", "lose");
      }
      render();
      newBtn.focus();
      return;
    }

    busy = true;
    say("Thinking…", "");
    render();

    timer = window.setTimeout(() => {
      timer = null;
      busy = false;
      const before = state.positions;
      const choice = C.computerChoice(state);
      state = C.computerMove(state);
      const reply = choice
        ? { chip: choice.chip, from: choice.from, to: choice.to, isSilver: choice.chip === state.silver }
        : (() => {
            const i = before.findIndex((p, k) => p !== state.positions[k]);
            return { chip: i, from: before[i], to: state.positions[i], isSilver: i === state.silver };
          })();
      last = reply;
      const piece = reply.isSilver ? "the Silver Dollar" : "a coin";
      const dest = reply.to === 0 ? "the moneybag (0)" : `square ${reply.to}`;

      if (state.over) {
        if (state.winner === "computer") {
          score.computer++;
          showScore();
          say(`I moved ${piece} from ${reply.from} to ${dest} and grabbed it. I won!`, "lose");
        } else {
          score.you++;
          showScore();
          say(`I had to move ${piece} from ${reply.from} to ${dest} — you pick it up! Congratulations, you won!`, "win");
        }
        render();
        reveal(reply.to);
        newBtn.focus();
        return;
      }

      say(`I moved ${piece} from ${reply.from} to ${dest}. ${YOUR_MOVE}`, "");
      render(document.activeElement === document.body ? to : undefined);
      reveal(reply.to);
    }, reduceMotion.matches ? 120 : THINK_MS);
  }

  /* ----------------------------------------------------------- controls */

  function stopThinking() {
    if (timer) window.clearTimeout(timer);
    timer = null;
    busy = false;
  }

  function newGame() {
    stopThinking();
    selected = null;
    last = null;
    state = C.start({
      length: Number(lengthInput.value),
      chips: Number(chipsInput.value),
      grab: grabInput.checked,
    });
    say(YOUR_MOVE, "");
    render();
    scrollEl.scrollLeft = 0;
  }

  function fill(select, from, to, value) {
    select.replaceChildren();
    for (let n = from; n <= to; n++) {
      const opt = document.createElement("option");
      opt.value = String(n);
      opt.textContent = String(n);
      if (n === value) opt.selected = true;
      select.append(opt);
    }
  }

  function fillChips(value) {
    const max = C.maxChips(Number(lengthInput.value));
    fill(chipsInput, C.MIN_CHIPS, max, Math.min(value, max));
  }

  fill(lengthInput, C.MIN_LENGTH, C.MAX_LENGTH, C.DEFAULT_LENGTH);
  fillChips(C.DEFAULT_CHIPS);

  grabInput.addEventListener("change", () => {
    if (state.moves === 0 && !state.over && !busy) {
      state = C.setGrab(state, grabInput.checked);
      selected = null;
      say(
        grabInput.checked
          ? "Grab dollar on: put the Silver Dollar in square 0 to win. Your move."
          : "Two-step mode: force the computer to put the Silver Dollar in square 0. Your move.",
        ""
      );
      render();
    }
  });

  lengthInput.addEventListener("change", () => {
    fillChips(Number(chipsInput.value));
    newGame();
  });
  chipsInput.addEventListener("change", newGame);
  newBtn.addEventListener("click", newGame);

  boardEl.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && selected !== null) {
      const p = state.positions[selected];
      selected = null;
      say(YOUR_MOVE, "");
      render(p);
    }
  });

  window.addEventListener("resize", showHint);

  showScore();
  newGame();
})();
