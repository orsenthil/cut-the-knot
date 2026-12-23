"use strict";

/*
 * The page for Age Problem: drawing and input only. The rules are in
 * age-problem-core.js.
 *
 * The stage shows the two lines, one above the other:
 *
 *     a + b ? c
 *     a - b ? d
 *
 * The first two numbers are the same in both lines, and each number has a
 * + button above it and a - button below it. Clicking a number itself works
 * as in the applet: its right half goes up by one, its left half goes down
 * by one. Holding a button repeats, like dragging over a number did. Below
 * the stage, "New Target" picks fresh right-hand numbers, and the maximum
 * number controls how large the total of a new target can be.
 */

(function () {
  const Core = AgeProblemCore;
  const statusEl = document.getElementById("status");
  const newTargetBtn = document.getElementById("newTargetBtn");
  const lessBtn = document.getElementById("maxLess");
  const moreBtn = document.getElementById("maxMore");
  const maxInput = document.getElementById("maxNum");
  const signEls = { sum: document.getElementById("sign-sum"), diff: document.getElementById("sign-diff") };
  const valueEls = {
    a1: document.getElementById("num-a1"),
    b1: document.getElementById("num-b1"),
    c: document.getElementById("num-c"),
    a2: document.getElementById("num-a2"),
    b2: document.getElementById("num-b2"),
    d: document.getElementById("num-d"),
  };
  const valueOf = { a1: "a", b1: "b", c: "c", a2: "a", b2: "b", d: "d" };
  const placeOf = { a: "the first number, shared by both lines", b: "the second number, shared by both lines", c: "the total on the right of the first line", d: "the difference on the right of the second line" };

  let state = Core.start();

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    for (const key of Object.keys(valueEls)) {
      const which = valueOf[key];
      valueEls[key].textContent = which === "b" && state.b < 0 ? `(${state.b})` : String(state[which]);
      valueEls[key].setAttribute("aria-label",
        `${state[which]}: ${placeOf[which]}. Click the right half to add one, the left half to take one away`);
    }
    const rel = Core.relations(state);
    const t = Core.texts(state);
    for (const line of ["sum", "diff"]) {
      signEls[line].textContent = rel[line];
      signEls[line].className = "sign " + (rel[line] === "=" ? "eq" : "ineq");
    }
    maxInput.value = String(state.maxNum);
    lessBtn.disabled = state.maxNum <= Core.MIN_MAX_NUM;

    let line = `${t.sum} and ${t.diff}.`;
    if (Core.isSolved(state)) {
      line = `Both lines are true: ${t.sum} and ${t.diff}.`;
    } else if (!Core.hasIntegerSolution(state.c, state.d)) {
      line += ` No two integers can make both true with ${state.c} and ${state.d} on the right: they have different parity.`;
    }
    say(line);

    if (window.Track) window.Track.state(state);
  }

  function nudge(which, delta) {
    const next = Core.nudge(state, which, delta);
    if (next) { state = next; render(); }
  }

  /** Press and hold repeats, as dragging over a number did. */
  function holdable(el, action) {
    let t1 = null, t2 = null;
    const stop = () => { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; };
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      action(e);
      t1 = setTimeout(() => { t2 = setInterval(() => action(e), 80); }, 400);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => el.addEventListener(ev, stop));
    // Keyboard and assistive clicks arrive as click with no pointer.
    el.addEventListener("click", (e) => { if (e.detail === 0) action(e); });
  }

  document.querySelectorAll("[data-nudge]").forEach((btn) => {
    const [which, d] = btn.dataset.nudge.split(":");
    holdable(btn, () => nudge(which, Number(d)));
  });
  for (const key of Object.keys(valueEls)) {
    const which = valueOf[key];
    holdable(valueEls[key], (e) => {
      if (e.detail === 0 && e.type === "click") return nudge(which, 1);
      const r = valueEls[key].getBoundingClientRect();
      nudge(which, e.clientX > r.left + r.width / 2 ? 1 : -1);
    });
    valueEls[key].addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); nudge(which, 1); }
      else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); nudge(which, -1); }
    });
  }

  newTargetBtn.addEventListener("click", () => {
    state = Core.newTarget(state);
    render();
  });
  lessBtn.addEventListener("click", () => {
    state = Core.decreaseMaxNum(state);
    render();
  });
  moreBtn.addEventListener("click", () => {
    state = Core.increaseMaxNum(state);
    render();
  });

  /** The typed maximum, as the applet's text field took it: at least 10, or it stays. */
  function applyMaxInput() {
    const value = Number(maxInput.value.trim());
    state = Core.setMaxNum(state, Number.isInteger(value) ? value : NaN);
    render();
  }
  maxInput.addEventListener("change", applyMaxInput);
  maxInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyMaxInput();
      maxInput.blur();
    }
  });

  render();
})();
