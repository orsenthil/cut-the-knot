"use strict";

/*
 * UI for Square and Multiply: renders the target exponent, binary prefix
 * comparison, Square / Multiply controls, and modular step trail. All
 * arithmetic and state transitions live in square-and-multiply-core.js.
 */

(function () {
  const Core = SquareMultiplyCore;

  const puzzleSelect = document.getElementById("puzzleSelect");
  const randomBtn = document.getElementById("randomBtn");
  const customToggleBtn = document.getElementById("customToggleBtn");
  const customBar = document.getElementById("customBar");
  const customM = document.getElementById("customM");
  const customE = document.getElementById("customE");
  const customN = document.getElementById("customN");

  const goalExpr = document.getElementById("goalExpr");
  const stepCount = document.getElementById("stepCount");
  const parCount = document.getElementById("parCount");
  const goalNote = document.getElementById("goalNote");

  const curExp = document.getElementById("curExp");
  const curBits = document.getElementById("curBits");
  const curVal = document.getElementById("curVal");
  const curValNote = document.getElementById("curValNote");

  const squareBtn = document.getElementById("squareBtn");
  const squareSub = document.getElementById("squareSub");
  const mulBtn = document.getElementById("mulBtn");
  const mulSub = document.getElementById("mulSub");

  const targetBitsLabel = document.getElementById("targetBitsLabel");
  const trailEl = document.getElementById("trail");

  const undoBtn = document.getElementById("undoBtn");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("status");

  let activeConfig = Core.PUZZLES[0];
  let state = Core.start(activeConfig);

  function populatePicker() {
    puzzleSelect.textContent = "";
    Core.PUZZLES.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.label;
      puzzleSelect.appendChild(opt);
    });
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function renderBits(container, currentK, targetE) {
    container.textContent = "";
    const cur = currentK.toString(2);
    const tgt = targetE.toString(2);
    const label = document.createElement("span");
    label.textContent = "Binary ";
    container.appendChild(label);

    const wrap = document.createElement("span");
    wrap.className = "bits";
    for (let i = 0; i < cur.length; i++) {
      const b = document.createElement("span");
      b.className = "bit";
      if (i < tgt.length && cur[i] === tgt[i]) {
        b.classList.add("matched");
      } else {
        b.classList.add("mismatch");
      }
      b.textContent = cur[i];
      wrap.appendChild(b);
    }
    if (cur.length < tgt.length) {
      for (let i = cur.length; i < tgt.length; i++) {
        const b = document.createElement("span");
        b.className = "bit pending";
        b.textContent = "·";
        wrap.appendChild(b);
      }
    }
    container.appendChild(wrap);
  }

  function renderTrail() {
    trailEl.textContent = "";
    state.history.forEach((entry, idx) => {
      const li = document.createElement("li");
      const isLast = idx === state.history.length - 1;
      if (isLast) {
        li.classList.add("latest");
        if (state.status === "win") li.classList.add("win");
        if (state.status === "lose") li.classList.add("lose");
      }

      const left = document.createElement("span");
      left.className = "step-left";

      const num = document.createElement("span");
      num.className = "step-num";
      num.textContent = `#${idx}`;
      left.appendChild(num);

      const badge = document.createElement("span");
      badge.className = `op-badge op-${entry.op}`;
      badge.textContent = entry.op === "start" ? "Start" : entry.op === "square" ? "Square" : `× ${state.M}`;
      left.appendChild(badge);

      const expSpan = document.createElement("span");
      expSpan.className = "step-exp";
      expSpan.textContent = `k=${entry.k}`;
      left.appendChild(expSpan);

      const binSpan = document.createElement("span");
      binSpan.className = "step-bin";
      binSpan.textContent = `(${entry.k.toString(2)}₂)`;
      left.appendChild(binSpan);

      const right = document.createElement("span");
      right.className = "step-val";
      if (idx === 0) {
        right.appendChild(document.createTextNode(`${state.M} mod ${state.n} = `));
      } else {
        const prev = state.history[idx - 1];
        if (entry.op === "square") {
          right.appendChild(document.createTextNode(`${prev.val}² mod ${state.n} = `));
        } else {
          right.appendChild(document.createTextNode(`${prev.val}×${state.M} mod ${state.n} = `));
        }
      }
      const strong = document.createElement("strong");
      strong.textContent = String(entry.val);
      right.appendChild(strong);

      li.appendChild(left);
      li.appendChild(right);
      trailEl.appendChild(li);
    });
    trailEl.scrollTop = trailEl.scrollHeight;
  }

  function render() {
    goalExpr.textContent = `${state.M}^${state.e} mod ${state.n}`;
    stepCount.textContent = `${state.steps} / ${state.budget}`;
    parCount.textContent = String(state.par);
    goalNote.textContent = state.note;

    curExp.textContent = `${state.k} / ${state.e}`;
    curExp.classList.remove("win", "lose");
    if (state.status === "win") curExp.classList.add("win");
    if (state.status === "lose") curExp.classList.add("lose");
    renderBits(curBits, state.k, state.e);

    curVal.textContent = String(state.val);
    curVal.classList.remove("win", "lose");
    if (state.status === "win") curVal.classList.add("win");
    curValNote.textContent = `${state.M}^${state.k} mod ${state.n} (always < ${state.n})`;

    const playing = state.status === "playing";
    squareBtn.disabled = !playing;
    mulBtn.disabled = !playing;
    undoBtn.disabled = state.history.length <= 1;

    squareSub.textContent = `k: ${state.k} → ${state.k * 2}`;
    mulSub.textContent = `k: ${state.k} → ${state.k + 1}`;
    targetBitsLabel.textContent = `Target e = ${state.e} (${state.e.toString(2)}₂)`;

    renderTrail();

    if (state.status === "win") {
      const parMsg = state.reason === "par"
        ? `matched the binary par of ${state.par}!`
        : `solved in ${state.steps} steps (binary par is ${state.par}).`;
      say(`Reached k = ${state.e}: ${state.M}^${state.e} mod ${state.n} = ${state.val} — ${parMsg}`, "win");
    } else if (state.status === "lose") {
      if (state.reason === "overshoot") {
        say(`Overshot! Exponent ${state.k} passed target ${state.e}. Press Undo or Reset to try again.`, "lose");
      } else {
        say(`Out of moves (${state.steps}/${state.budget}) at exponent ${state.k}, short of ${state.e}. Press Undo or Reset.`, "lose");
      }
    } else {
      const left = state.budget - state.steps;
      say(`Target ${state.e} (${state.e.toString(2)}₂). ${left} ${left === 1 ? "move" : "moves"} left in budget.`);
    }

    if (window.Track) {
      window.Track.state({
        puzzleId: state.puzzleId,
        M: state.M,
        e: state.e,
        n: state.n,
        k: state.k,
        val: state.val,
        steps: state.steps,
        par: state.par,
        budget: state.budget,
        status: state.status,
      });
    }
  }

  function loadConfig(cfg) {
    activeConfig = cfg;
    state = Core.start(cfg);
    render();
  }

  function doOp(op) {
    if (state.status !== "playing") return;
    state = Core.step(state, op);
    render();
  }

  squareBtn.addEventListener("click", () => doOp("square"));
  mulBtn.addEventListener("click", () => doOp("mul"));
  undoBtn.addEventListener("click", () => {
    state = Core.undo(state);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start(activeConfig);
    render();
  });

  puzzleSelect.addEventListener("change", () => {
    const found = Core.PUZZLES.find((p) => p.id === puzzleSelect.value);
    if (found) loadConfig(found);
  });

  randomBtn.addEventListener("click", () => {
    loadConfig(Core.randomPuzzle());
  });

  customToggleBtn.addEventListener("click", () => {
    const nextHidden = !customBar.hidden;
    customBar.hidden = nextHidden;
    customToggleBtn.setAttribute("aria-expanded", String(!nextHidden));
    if (!nextHidden) customM.focus();
  });

  customBar.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const M = Math.max(2, Math.min(99999, Math.floor(Number(customM.value) || 2)));
    const e = Math.max(2, Math.min(1023, Math.floor(Number(customE.value) || 2)));
    const n = Math.max(2, Math.min(99999, Math.floor(Number(customN.value) || 17)));
    customM.value = String(M);
    customE.value = String(e);
    customN.value = String(n);
    loadConfig({
      id: "custom",
      label: `Custom: ${M}^${e} mod ${n}`,
      note: `Custom puzzle: reach exponent ${e} (${e.toString(2)}₂) modulo ${n}.`,
      M,
      e,
      n,
    });
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const tag = ev.target && ev.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    const key = ev.key.toLowerCase();
    if (key === "s") {
      ev.preventDefault();
      doOp("square");
    } else if (key === "m") {
      ev.preventDefault();
      doOp("mul");
    } else if (key === "u") {
      ev.preventDefault();
      state = Core.undo(state);
      render();
    } else if (key === "r") {
      ev.preventDefault();
      state = Core.start(activeConfig);
      render();
    }
  });

  populatePicker();
  render();
})();
