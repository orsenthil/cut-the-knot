"use strict";

/*
 * The page for Jess Sticks: drawing and input only. The rules, the computer's
 * move and the applet's messages live in jess-sticks-core.js.
 *
 * The stage draws the pile as sticks (up to 39, in rows of ten), with the
 * sticks already taken faded. Below it, one control row at a time follows the
 * applet's phases: who moves first, the pile size, the largest take, the take
 * buttons, then "play again?". The log keeps the applet's console lines.
 */

(function () {
  const Core = JessSticksCore;
  const boardEl = document.getElementById("board");
  const countEl = document.getElementById("count");
  const logEl = document.getElementById("log");
  const choicesEl = document.getElementById("choices");
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");

  /* The pile: 39 sticks in four rows of ten, drawn once and shown by count. */
  const board = Geom.board(boardEl);
  const layer = board.layer("sticks");
  const PER_ROW = 10;
  const sticks = [];
  for (let i = 0; i < Core.PILE_MAX; i++) {
    const x = 27 + (i % PER_ROW) * 34;
    const y = 30 + Math.floor(i / PER_ROW) * 34;
    sticks.push(board.line({ x, y }, { x, y: y + 24 }, "stick", layer));
  }

  let state = Core.start();
  let takeRow = null; // the take buttons, kept while a game is on so focus stays

  let said = null;

  /**
   * Shows a line under the game. `kind` is "win", "lose" or "done"; those
   * classes are how the player's record learns that a play has ended
   * (assets/progress.js), so they are used for that and nothing else.
   */
  function say(text, kind) {
    const key = `${kind || ""}\u0000${text}`;
    if (key === said) return;
    said = key;
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function button(label, onClick, attrs = {}) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    b.addEventListener("click", onClick);
    return b;
  }

  function select(id, values, label) {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const sel = document.createElement("select");
    sel.id = id;
    for (const v of values) {
      const o = document.createElement("option");
      o.value = String(v);
      o.textContent = String(v);
      sel.append(o);
    }
    wrap.append(sel);
    return wrap;
  }

  function drawPile() {
    const dealt = state.startPile ?? 0;
    const left = state.pile ?? 0;
    sticks.forEach((stick, i) => {
      stick.show(i < dealt);
      stick.node.classList.toggle("taken", i >= left);
    });
    const word = Core.stickWord(left);
    countEl.textContent = state.pile == null ? "" : `${left} ${word} in the pile`;
    boardEl.setAttribute("aria-label",
      state.pile == null ? "The pile of sticks" : `The pile: ${left} ${word} left`);
  }

  function buildChoices() {
    takeRow = null;
    const hadFocus = choicesEl.contains(document.activeElement);
    const frag = document.createDocumentFragment();
    if (state.phase === "player") {
      frag.append(
        button("You go first", () => choosePlayer("human")),
        button("Computer goes first", () => choosePlayer("computer")),
      );
    } else if (state.phase === "pile") {
      frag.append(
        select("pileSelect", Core.pileChoices(), "Sticks in the pile"),
        button("Deal", () => {
          const next = Core.choosePile(state, Number(document.getElementById("pileSelect").value));
          if (next) { state = next; render(); }
        }, { class: "primary" }),
      );
    } else if (state.phase === "max") {
      frag.append(
        select("maxSelect", Core.maxTakeChoices(state.pile), "Most to take"),
        button("Start", () => {
          const next = Core.chooseMaxTake(state, Number(document.getElementById("maxSelect").value));
          if (!next) return;
          state = next;
          if (state.turn === "computer") state = Core.computerTake(state) || state;
          render();
        }, { class: "primary" }),
      );
    } else if (state.phase === "again") {
      frag.append(
        button("Yes, play again", () => again(true), { class: "primary" }),
        button("No thanks", () => again(false)),
      );
    }
    choicesEl.replaceChildren(frag);
    // Keep the keyboard where the player was: on the new choices.
    if (hadFocus) {
      const next = choicesEl.querySelector("button:not(:disabled), select");
      if (next) next.focus({ preventScroll: true });
    }
  }

  /** The take buttons stay put while a game is on, so focus is kept. */
  function ensureTakeRow() {
    if (takeRow) return;
    takeRow = document.createElement("div");
    takeRow.className = "choices takes";
    takeRow.setAttribute("role", "group");
    takeRow.setAttribute("aria-label", "How many sticks to take");
    for (let k = 1; k <= Core.MAX_TAKE; k++) {
      takeRow.append(button(String(k), () => play(k), {
        class: "take",
        "data-take": String(k),
        "aria-label": `Take ${k} ${Core.stickWord(k)}`,
      }));
    }
    choicesEl.replaceChildren(takeRow);
  }

  function render() {
    drawPile();
    logEl.textContent = state.log.join("\n");
    logEl.scrollTop = logEl.scrollHeight;

    if (state.phase === "play" && !state.over) {
      ensureTakeRow();
      const legal = Core.legalTakes(state);
      for (const b of takeRow.children) {
        const k = Number(b.dataset.take);
        b.hidden = k > state.maxTake;
        b.disabled = !legal.includes(k);
      }
      // If the take that was pressed is gone, keep the keyboard on the board.
      const active = document.activeElement;
      const inChoices = active === document.body || choicesEl.contains(active);
      const usable = takeRow.contains(active) && !active.disabled && !active.hidden;
      if (inChoices && !usable) {
        const next = takeRow.querySelector("button:not(:disabled):not([hidden])");
        if (next) next.focus({ preventScroll: true });
      }
    } else {
      buildChoices();
    }

    if (state.over) {
      say(state.winner === "human" ? "You win!" : "You lose.",
        state.winner === "human" ? "win" : "lose");
    } else {
      say(Core.prompt(state));
    }

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        phase: state.phase, turn: state.turn, pile: state.pile,
        startPile: state.startPile, maxTake: state.maxTake,
        over: state.over, winner: state.winner,
      });
    }
  }

  function choosePlayer(who) {
    const next = Core.choosePlayer(state, who);
    if (!next) return;
    state = next;
    render();
  }

  function play(k) {
    const next = Core.take(state, k);
    if (!next) return;
    state = next;
    if (!state.over && state.turn === "computer") state = Core.computerTake(state) || state;
    render();
  }

  function again(yes) {
    const next = yes ? Core.playAgain(state) : Core.declineAgain(state);
    if (!next) return;
    state = next;
    render();
  }

  function newGame() {
    state = Core.start();
    render();
  }

  newBtn.addEventListener("click", newGame);
  render();
})();
