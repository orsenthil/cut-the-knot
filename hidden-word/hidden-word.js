"use strict";

/*
 * The page for Hidden Word: drawing and input only. The rules are in
 * hidden-word-core.js.
 *
 * Five arithmetic word problems, each with an answer blank in the middle of
 * the sentence, as on the cut-the-knot page that uses the applet. A blank is
 * a button holding a small SVG canvas: a line while nothing is picked, then
 * the picked answer, underlined while it is wrong (the applet's Canvas and
 * its Draw). Pressing a blank opens the menu of its answers as real buttons
 * (the applet's popup menu); the "Line up" option is the applet's ADJUST
 * parameter, and the congratulations panel is its Greetings dialog.
 */

(function () {
  const Core = HiddenWordCore;
  const problemsEl = document.getElementById("problems");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const dialogEl = document.getElementById("dialog");
  const dialogTitle = document.getElementById("dialogTitle");
  const dialogText = document.getElementById("dialogText");
  const dialogPhrase = document.getElementById("dialogPhrase");
  const closeBtn = document.getElementById("closeBtn");
  const adjustInputs = Array.from(document.querySelectorAll('input[name="adjust"]'));

  const W = 100;   // the blank's viewBox width
  const BASE = 22; // its baseline

  const adjustValue = () => {
    const on = adjustInputs.find((i) => i.checked);
    return on ? Number(on.value) : 1;
  };

  let state = null;
  let openMenu = null;
  let lastPick = null; // the blank last answered, to speak the result
  let blanks = [];

  // The applet's parameters: five problems on the page, ADJUST, and the
  // running total (a static field in the applet, kept here across rounds).
  const options = () => ({
    adjust: adjustValue(),
    numProblems: Core.DEFAULT_PROBLEMS.length,
    done: state ? state.done : 0,
  });

  state = Core.start(options());

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function blankLabel(p, i) {
    let s = "Problem " + (i + 1) + ": ";
    if (p.current === null) s += "answer blank. Press to choose an answer.";
    else if (Core.isRight(p)) s += "answered " + p.current + ", correct.";
    else s += "answered " + p.current + ", not right. Press to choose again.";
    return s;
  }

  function statusText() {
    if (state.dialog) return Core.message(state);
    if (Core.result(state) === "win") return "Every blank is right. " + Core.message(state);
    // The underline says it on screen; this says it out loud.
    const p = lastPick === null ? null : state.problems[lastPick];
    const lead = p && p.current !== null
      ? (Core.isRight(p) ? p.current + " is right. " : p.current + " is not right. ")
      : "";
    const answered = state.problems.filter((p) => p.current !== null).length;
    return lead + answered + " of " + state.problems.length +
      " blanks answered. Press a blank to see its answers.";
  }

  /* Builds the five problems once: the sentence with its blank, and the menu
     of answers, hidden until the blank is pressed. */
  function buildProblems() {
    problemsEl.textContent = "";
    blanks = state.problems.map((p, i) => {
      const li = document.createElement("li");
      li.className = "problem";

      const prompt = document.createElement("p");
      prompt.className = "prompt";
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${W} 30`);
      svg.setAttribute("class", "blank-board");
      svg.setAttribute("aria-hidden", "true");
      const blank = document.createElement("button");
      blank.type = "button";
      blank.className = "blank";
      blank.append(svg);
      blank.addEventListener("click", () => (openMenu === i ? closeMenu() : openFor(i)));

      const parts = p.text.split("__");
      prompt.append(document.createTextNode(parts[0]));
      prompt.append(blank);
      if (parts[1]) prompt.append(document.createTextNode(parts.slice(1).join("__")));
      li.append(prompt);

      const menu = document.createElement("div");
      menu.className = "menu";
      menu.setAttribute("role", "group");
      menu.setAttribute("aria-label", "Answers for problem " + (i + 1));
      menu.hidden = true;
      const buttons = Core.menu(p).map((word) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = word;
        b.dataset.word = word;
        b.addEventListener("click", () => pick(i, word));
        menu.append(b);
        return b;
      });
      li.append(menu);

      problemsEl.append(li);

      const board = Geom.board(svg);
      const shapes = board.layer("shapes");
      const baseline = board.line({ x: 0, y: BASE }, { x: W, y: BASE }, "baseline", shapes);
      const underline = board.segment({ x: 0, y: BASE + 4 }, { x: 0, y: BASE + 4 }, "underline", shapes);
      const answer = board.el("text", { x: 0, y: BASE }, "answer", shapes);

      return { li, blank, menu, buttons, baseline, underline, answer };
    });
  }

  function render() {
    state.problems.forEach((p, i) => {
      const ui = blanks[i];
      if (!ui) return;

      if (p.current === null) {
        ui.baseline.show(true);
        ui.underline.show(false);
        ui.answer.textContent = "";
      } else {
        ui.baseline.show(false);
        ui.answer.textContent = p.current;
        const width = ui.answer.getComputedTextLength();
        const x = Core.alignX(state.adjust, W, width);
        ui.answer.setAttribute("x", x);
        const wrong = !Core.isRight(p);
        ui.underline.show(wrong);
        if (wrong) ui.underline.set({ x: x, y: BASE + 4 }, { x: x + width, y: BASE + 4 });
      }

      ui.blank.setAttribute("aria-label", blankLabel(p, i));
      ui.blank.setAttribute("aria-expanded", String(openMenu === i));
      ui.menu.hidden = openMenu !== i;
      for (const b of ui.buttons) {
        b.setAttribute("aria-pressed", String(b.dataset.word === p.current));
      }
    });

    say(statusText(), Core.result(state) === "win" ? "win" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function openFor(i) {
    openMenu = i;
    render();
    const ui = blanks[i];
    (ui.buttons[0] || ui.blank).focus();
  }

  function closeMenu() {
    const i = openMenu;
    openMenu = null;
    render();
    if (i !== null && blanks[i]) blanks[i].blank.focus();
  }

  function pick(i, word) {
    const before = state;
    state = Core.choose(state, i, word, Math.random);
    openMenu = null;
    lastPick = i;
    render();
    if (state.dialog && !before.dialog) openDialog();
    else blanks[i].blank.focus();
  }

  function openDialog() {
    dialogTitle.textContent = state.dialog.title;
    dialogText.textContent = Core.message(state);
    dialogPhrase.textContent = state.dialog.phrase;
    dialogEl.hidden = false;
    closeBtn.focus();
  }

  function closeTheDialog() {
    dialogEl.hidden = true;
    state = Core.closeDialog(state);
    render();
    resetBtn.focus();
  }

  closeBtn.addEventListener("click", closeTheDialog);

  for (const input of adjustInputs) {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = Core.setAdjust(state, Number(input.value));
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    dialogEl.hidden = true;
    openMenu = null;
    lastPick = null;
    state = Core.start(options());
    buildProblems();
    render();
  });

  // Escape closes an open answer menu, as a popup menu would.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openMenu !== null) {
      e.preventDefault();
      closeMenu();
    }
  });

  buildProblems();
  render();
})();
