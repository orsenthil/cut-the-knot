"use strict";

/*
 * One-Two: the page for the "ot" applet. Drawing and input only; the rules
 * live in ot-core.js.
 *
 * The board is a wrapping row of shape buttons, each holding a small SVG
 * square or circle. Clicking two of them merges them (the core decides what
 * they become); the computer then picks two shapes of its own after a short
 * pause. Every button is a real <button>, so Tab and Enter play the game too,
 * and the buttons are reused across redraws so keyboard focus stays on the
 * board when the computer replies.
 */

(function () {
  const Core = OtCore;
  const SVG = "http://www.w3.org/2000/svg";

  const boardEl = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const randomBox = document.getElementById("randomBox");
  const resetBtn = document.getElementById("resetBtn");
  const goBtn = document.getElementById("goBtn");

  const COMPUTER_DELAY = 550; // ms; the applet animates its move in about this long

  let state = null;
  const buttons = [];         // one <button> per cell, kept across redraws for focus
  let computerTimer = 0;
  let firstReset = true;      // the applet's first Reset keeps the spin value
  let note = "";             // what the last merge did, in words
  let pulsedMoves = -1;       // the move whose result has already flashed

  /** Shows a line under the game; "win"/"lose"/"done" also end the play for Track. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const shapeName = (v) => (v === Core.SQUARE ? "square" : "circle");

  function describeMove(last, who) {
    if (!last || last.j === undefined) return "";
    const a = shapeName(last.beforeI);
    const b = shapeName(last.beforeJ);
    const pair = a === b ? `two ${a}s` : `a ${a} and a ${b}`;
    return `${who} merged ${pair} into ${last.made === Core.SQUARE ? "a square" : "a circle"}.`;
  }

  function makeButton(i) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "shape";
    b.dataset.index = String(i);
    b.addEventListener("click", () => clickShape(i));
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 40 40");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    b.appendChild(svg);
    return b;
  }

  function drawShape(button, i, value, selected, pulse) {
    button.classList.toggle("square", value === Core.SQUARE);
    button.classList.toggle("circle", value === Core.CIRCLE);
    button.classList.toggle("gone", value === Core.EMPTY);
    button.classList.toggle("selected", selected);
    button.classList.toggle("pulse", pulse);
    button.setAttribute("aria-pressed", selected ? "true" : "false");
    button.setAttribute("aria-disabled", String(state.over || state.turn !== "you"));
    button.disabled = value === Core.EMPTY;
    const label = value === Core.EMPTY
      ? `Shape ${i + 1} has gone`
      : `${shapeName(value)} ${i + 1}${selected ? ", chosen" : ""}`;
    button.setAttribute("aria-label", label);

    if (button.dataset.value !== String(value)) {
      button.dataset.value = String(value);
      const svg = button.firstElementChild;
      svg.textContent = "";
      if (value !== Core.EMPTY) {
        const el = document.createElementNS(SVG, value === Core.SQUARE ? "rect" : "circle");
        if (value === Core.SQUARE) {
          el.setAttribute("x", "5");
          el.setAttribute("y", "5");
          el.setAttribute("width", "30");
          el.setAttribute("height", "30");
          el.setAttribute("rx", "3");
        } else {
          el.setAttribute("cx", "20");
          el.setAttribute("cy", "20");
          el.setAttribute("r", "15");
        }
        svg.appendChild(el);
      }
    }
  }

  function statusText() {
    if (state.over) {
      const score = `Computer ${state.wins} : you ${state.losses}`;
      const line = state.winner === "you"
        ? `A circle is left, so you win. ${score}.`
        : `A square is left, so the computer wins. ${score}.`;
      return `${line} Press Reset to play again.`;
    }
    if (state.message) return state.message;
    if (state.turn === "computer") return "The computer is choosing two shapes…";
    if (Core.presentIndices(state.shapes).length < 2) {
      return "One shape has nothing to merge with. Press Reset.";
    }
    if (state.selected[0] !== Core.NONE) {
      return (note ? note + " " : "") + "Pick a second shape.";
    }
    return (note ? note + " " : "") + "Pick two shapes.";
  }

  function render() {
    const focused = document.activeElement && document.activeElement.dataset
      ? Number(document.activeElement.dataset.index) : -1;

    while (buttons.length < state.n) {
      const b = makeButton(buttons.length);
      boardEl.appendChild(b);
      buttons.push(b);
    }
    while (buttons.length > state.n) buttons.pop().remove();

    const pulse = state.last && state.moves !== pulsedMoves ? state.moves : -1;
    if (pulse !== -1) pulsedMoves = state.moves;
    for (let i = 0; i < state.n; i++) {
      drawShape(buttons[i], i, state.shapes[i], state.selected.includes(i),
        pulse === state.moves && state.last.i === i);
    }

    // If the shape that had focus has just gone, keep the focus on its result.
    if (focused >= 0 && buttons[focused] && buttons[focused].disabled &&
        state.last && buttons[state.last.i] && !buttons[state.last.i].disabled) {
      buttons[state.last.i].focus();
    }

    nInput.disabled = randomBox.checked;
    goBtn.disabled = state.over || state.turn !== "you" ||
      Core.presentIndices(state.shapes).length < 2;

    if (state.over) say(statusText(), state.winner === "you" ? "win" : "lose");
    else say(statusText());

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        shapes: state.shapes,
        selected: state.selected,
        turn: state.turn,
        moves: state.moves,
        wins: state.wins,
        losses: state.losses,
        over: state.over,
      });
    }
  }

  function scheduleComputer() {
    clearTimeout(computerTimer);
    if (!state || state.over || state.turn !== "computer") return;
    computerTimer = setTimeout(() => {
      const next = Core.computerMove(state);
      if (!next) return;
      state = next;
      note = describeMove(state.last, "The computer");
      render();
    }, COMPUTER_DELAY);
  }

  function clickShape(i) {
    if (!state) return;
    if (state.over || state.turn !== "you") return;
    const moves = state.moves;
    state = Core.click(state, i);
    if (state.moves !== moves) note = describeMove(state.last, "You");
    else if (state.message) note = "";
    render();
    scheduleComputer();
  }

  function newGame() {
    clearTimeout(computerTimer);
    const n = Math.max(1, Math.min(20, Math.trunc(Number(nInput.value)) || 5));
    nInput.value = String(n);
    // The applet's very first Reset (at startup) keeps the spin value even with
    // Random checked; every later one picks a length from 3 to 20.
    const random = !firstReset && randomBox.checked;
    state = Core.start({
      n,
      random,
      wins: state ? state.wins : 0,
      losses: state ? state.losses : 0,
    });
    firstReset = false;
    if (random) nInput.value = String(state.n);
    note = "";
    pulsedMoves = -1;
    render();
  }

  resetBtn.addEventListener("click", newGame);
  randomBox.addEventListener("change", newGame);
  nInput.addEventListener("change", newGame);

  goBtn.addEventListener("click", () => {
    if (!state || state.over || state.turn !== "you") return;
    const next = Core.goComputer(state);
    if (next === state) return;
    state = next;
    note = describeMove(state.last, "The computer");
    render();
  });

  newGame();
})();
