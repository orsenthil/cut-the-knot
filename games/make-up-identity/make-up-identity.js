"use strict";

/*
 * Make An Identity - the page for MakeUpIdentity: drawing and input only.
 *
 * Ten rows, each a target in brackets and a row of digit and gap characters.
 * A gap is a button; pressing it opens the applet's selector list inline, and
 * a symbol of the current set replaces the character. Expand/Shrink add or
 * remove spaces in every row (the applet's own buttons), Help shows the
 * generated solution instead of the row, and Reset makes ten new rows.
 * The rules and the buffer logic are in make-up-identity-core.js.
 */

(function () {
  const Core = MakeUpIdentityCore;
  const problemsEl = document.getElementById("problems");
  const statusEl = document.getElementById("status");
  const digitsInput = document.getElementById("digitsInput");
  const minInput = document.getElementById("minInput");
  const maxInput = document.getElementById("maxInput");
  const opsInput = document.getElementById("opsInput");
  const selectionInput = document.getElementById("selectionInput");
  const underlineInput = document.getElementById("underlineInput");
  const helpInput = document.getElementById("helpInput");
  const expandBtn = document.getElementById("expandBtn");
  const shrinkBtn = document.getElementById("shrinkBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = null;
  let openGap = null; // { row, index } while a selector list is showing
  let seed = 1;

  /** The applet's selector lists, named for the page. */
  const SELECTION_NAMES = ["anything", "plus and minus", "with brackets", "no brackets", "decimals"];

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

  function focusGap(row, index) {
    return () => {
      const el = problemsEl.querySelector(`.gap[data-row="${row}"][data-index="${index}"]`);
      if (el) el.focus();
    };
  }

  function render(focus) {
    problemsEl.textContent = "";
    problemsEl.dataset.options = JSON.stringify(state.options);
    state.problems.forEach((p, row) => {
      const rowEl = document.createElement("div");
      rowEl.className = "problem";
      rowEl.dataset.row = String(row);
      rowEl.setAttribute("role", "group");
      rowEl.setAttribute("aria-label", `Problem ${row + 1}, target ${p.target}`);
      const solved = Core.isSolved(p);
      if (solved) rowEl.classList.add("solved");

      const target = document.createElement("span");
      target.className = "target";
      target.textContent = "[" + p.target + "]:";
      rowEl.append(target);

      const expr = document.createElement("span");
      expr.className = "expr";
      if (helpInput.checked) {
        const help = document.createElement("span");
        help.className = "help";
        help.textContent = Core.helpOf(p);
        expr.append(help);
      } else {
        p.buffer.forEach((ch, index) => {
          if (ch >= "0" && ch <= "9") {
            const digit = document.createElement("span");
            digit.className = "digit";
            digit.textContent = ch;
            expr.append(digit);
            return;
          }
          const gap = document.createElement("button");
          gap.type = "button";
          gap.className = "gap" + (ch === " " ? " empty" : "");
          gap.dataset.row = String(row);
          gap.dataset.index = String(index);
          gap.textContent = ch === " " ? "" : ch;
          gap.setAttribute(
            "aria-label",
            `Problem ${row + 1}, gap ${index}: ${ch === " " ? "empty" : ch}. Choose a symbol.`,
          );
          gap.setAttribute("aria-expanded", String(!!openGap && openGap.row === row && openGap.index === index));
          gap.addEventListener("click", () => {
            state = Core.select(state, row);
            openGap = { row, index };
            render(() => {
              const el = problemsEl.querySelector(`.chooser[data-row="${row}"] .symbol`);
              if (el) el.focus();
            });
          });
          expr.append(gap);
        });
      }
      rowEl.append(expr);

      if (solved) {
        const mark = document.createElement("span");
        mark.className = "mark";
        mark.textContent = "\u2713";
        mark.setAttribute("aria-label", "this row is an identity");
        rowEl.append(mark);
      }
      problemsEl.append(rowEl);
      if (openGap && openGap.row === row && !helpInput.checked) appendChooser(rowEl, row);
    });

    problemsEl.classList.toggle("show-gaps", underlineInput.checked);

    const count = Core.solvedCount(state);
    if (Core.result(state) === "done") {
      say("All ten are identities! Press Reset for ten new problems.", "done");
    } else if (helpInput.checked) {
      say("Help is on: each row shows one solution. Untick Help to edit again.");
    } else if (openGap) {
      say(`Choose a symbol for problem ${openGap.row + 1}, gap ${openGap.index}.`);
    } else {
      say(`${count} of 10 rows are identities. Put signs in the gaps to make each row true.`);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        options: state.options,
        current: state.current,
        rows: state.problems.map((p, row) => ({
          row: row + 1,
          digits: p.digits,
          target: p.target,
          expression: Core.expressionOf(p),
          solved: Core.isSolved(p),
        })),
      });
    }

    if (focus) focus();
  }

  /** The applet's Selector list, inline under its row. */
  function appendChooser(rowEl, row) {
    const chooser = document.createElement("div");
    chooser.className = "chooser";
    chooser.dataset.row = String(row);
    chooser.setAttribute("role", "group");
    chooser.setAttribute("aria-label", `Symbols for problem ${row + 1}, gap ${openGap.index}`);

    const close = () => {
      const gap = openGap;
      openGap = null;
      render(focusGap(gap.row, gap.index));
    };

    Core.SELECTIONS[state.options.selection].forEach((symbol, symbolIndex) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "symbol";
      b.dataset.symbol = symbol;
      b.dataset.symbolIndex = String(symbolIndex);
      if (state.problems[row].buffer[openGap.index] === symbol) {
        b.classList.add("current");
        b.setAttribute("aria-current", "true");
      }
      b.textContent = symbol === " " ? "blank" : symbol;
      b.setAttribute("aria-label", symbol === " " ? "leave it blank" : `insert ${symbol}`);
      b.addEventListener("click", () => {
        const gap = openGap;
        state = Core.setChar(state, row, gap.index, symbol);
        openGap = null;
        render(focusGap(gap.row, gap.index));
      });
      chooser.append(b);
    });

    const x = document.createElement("button");
    x.type = "button";
    x.className = "close";
    x.textContent = "\u00d7";
    x.setAttribute("aria-label", "close the symbol list");
    x.addEventListener("click", close);
    chooser.append(x);

    chooser.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });
    rowEl.append(chooser);
  }

  /** Read the controls; the applet gets these from the page's parameters. */
  function readOptions() {
    let min = Math.max(0, Math.min(999, Math.trunc(Number(minInput.value) || 0)));
    let max = Math.max(0, Math.min(999, Math.trunc(Number(maxInput.value) || 0)));
    if (min > max) { const t = min; min = max; max = t; }
    return {
      min,
      max,
      nDigits: Math.max(3, Math.min(9, Math.trunc(Number(digitsInput.value) || 6))),
      ops: opsInput.checked ? 1 : 0,
      selection: Math.max(0, Math.min(4, Math.trunc(Number(selectionInput.value) || 0))),
    };
  }

  function reset() {
    openGap = null;
    const options = readOptions();
    try {
      state = Core.start(options, Core.createRng(seed++));
    } catch {
      say("Those target settings cannot make ten identities. Try a wider range.", "");
      return;
    }
    render();
  }

  expandBtn.addEventListener("click", () => { openGap = null; state = Core.expand(state); render(); });
  shrinkBtn.addEventListener("click", () => { openGap = null; state = Core.shrink(state); render(); });
  resetBtn.addEventListener("click", reset);
  helpInput.addEventListener("change", () => { openGap = null; render(); });
  underlineInput.addEventListener("change", () => render());
  digitsInput.addEventListener("change", reset);
  minInput.addEventListener("change", reset);
  maxInput.addEventListener("change", reset);
  opsInput.addEventListener("change", reset);
  selectionInput.addEventListener("change", reset);

  // The applet's five symbol sets are fixed; fill the select from the core.
  SELECTION_NAMES.forEach((name, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = name;
    selectionInput.append(option);
  });
  selectionInput.value = String(Core.DEFAULTS.selection);
  digitsInput.value = String(Core.DEFAULTS.nDigits);
  minInput.value = String(Core.DEFAULTS.min);
  maxInput.value = String(Core.DEFAULTS.max);
  opsInput.checked = !!Core.DEFAULTS.ops;

  reset();
})();
