/*
 * Forge the Secret Key — UI controller.
 *
 * Renders the two live Bézout equation rows, handles quick and custom
 * subtractions, direct key submissions, undo/give-up/reset controls, and
 * reports live state to Track.state() for progress & tutor integration.
 */
(function () {
  "use strict";

  const Core = window.KeyForgerCore;

  const metaParams = document.getElementById("metaParams");
  const stepsStat = document.getElementById("stepsStat");
  const mistakesStat = document.getElementById("mistakesStat");

  const cardA = document.getElementById("cardA");
  const cardB = document.getElementById("cardB");
  const roleA = document.getElementById("roleA");
  const roleB = document.getElementById("roleB");
  const formulaA = document.getElementById("formulaA");
  const formulaB = document.getElementById("formulaB");
  const barA = document.getElementById("barA");
  const barB = document.getElementById("barB");
  const footA = document.getElementById("footA");
  const footB = document.getElementById("footB");

  const actionPrompt = document.getElementById("actionPrompt");
  const btnSub1 = document.getElementById("btnSub1");
  const btnSub10 = document.getElementById("btnSub10");
  const btnSubMax = document.getElementById("btnSubMax");
  const qInput = document.getElementById("qInput");
  const qApplyBtn = document.getElementById("qApplyBtn");
  const dInput = document.getElementById("dInput");
  const dSubmitBtn = document.getElementById("dSubmitBtn");

  const verifyBox = document.getElementById("verifyBox");
  const verifyTitle = document.getElementById("verifyTitle");
  const verifyInv = document.getElementById("verifyInv");
  const verifyRsa = document.getElementById("verifyRsa");
  const stepLog = document.getElementById("stepLog");

  const puzzleSelect = document.getElementById("puzzleSelect");
  const undoBtn = document.getElementById("undoBtn");
  const giveUpBtn = document.getElementById("giveUpBtn");
  const resetBtn = document.getElementById("resetBtn");
  const statusEl = document.getElementById("status");

  let state = Core.start({ puzzleIndex: 0 });

  function populatePuzzles() {
    puzzleSelect.textContent = "";
    Core.PUZZLES.forEach((p, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = `${idx + 1}. ${p.name}`;
      puzzleSelect.appendChild(opt);
    });
    puzzleSelect.value = String(state.puzzleIndex);
  }

  function formatSigned(n) {
    return n < 0 ? `−${Math.abs(n)}` : `${n}`;
  }

  function renderFormula(container, row, e, phi) {
    container.textContent = "";

    const rem = document.createElement("span");
    rem.className = "eq-rem";
    rem.textContent = String(row.r);

    const eq = document.createElement("span");
    eq.textContent = "=";

    const ceSpan = document.createElement("span");
    ceSpan.className = "eq-ce";
    ceSpan.textContent = `(${formatSigned(row.ce)})·${e}`;

    const plus = document.createElement("span");
    plus.textContent = row.cphi < 0 ? "−" : "+";

    const cphiSpan = document.createElement("span");
    cphiSpan.className = "eq-cphi";
    cphiSpan.textContent = `${Math.abs(row.cphi)}·${phi}`;

    container.append(rem, eq, ceSpan, plus, cphiSpan);
  }

  function renderRow(card, roleEl, formulaEl, barEl, footEl, row, isLarger, puzzle) {
    const forged = row.r === 1;
    card.classList.toggle("larger", !forged && isLarger && state.status === "playing");
    card.classList.toggle("forged", forged);

    if (forged) {
      roleEl.textContent = "Forged (r = 1)";
    } else if (state.status !== "playing") {
      roleEl.textContent = `r = ${row.r}`;
    } else {
      roleEl.textContent = isLarger ? "Larger (target)" : "Smaller (subtractor)";
    }

    renderFormula(formulaEl, row, puzzle.e, puzzle.phi);

    // Log-scaled progress bar so large remainders still visibly shrink
    const frac = row.r <= 1
      ? 100
      : Math.max(4, Math.min(100, Math.round((Math.log(row.r + 1) / Math.log(puzzle.phi + 1)) * 100)));
    barEl.style.width = `${frac}%`;

    const holds = Core.verifyInvariant(row, puzzle.e, puzzle.phi);
    if (forged) {
      const dNorm = Core.normalizeMod(row.ce, puzzle.phi);
      footEl.textContent = row.ce < 0
        ? `✓ invariant holds · d ≡ ${formatSigned(row.ce)} ≡ ${dNorm} (mod ${puzzle.phi})`
        : `✓ invariant holds · d = ${dNorm}`;
    } else {
      footEl.textContent = holds
        ? `✓ invariant holds: ${row.r} = (${formatSigned(row.ce)})·${puzzle.e} + (${formatSigned(row.cphi)})·${puzzle.phi}`
        : "Invariant check failed";
    }
  }

  function render() {
    const p = state.puzzle;
    const playing = state.status === "playing";
    const { largerKey, larger, smaller, maxQ } = Core.getLargerSmaller(state);

    // Meta bar
    metaParams.textContent = "";
    const chips = [
      `p = ${p.p}`,
      `q = ${p.q}`,
      `n = ${p.n}`,
      `φ(n) = ${p.phi}`,
      `e = ${p.e}`
    ];
    chips.forEach((txt) => {
      const span = document.createElement("span");
      span.className = "meta-chip";
      span.textContent = txt;
      metaParams.appendChild(span);
    });

    stepsStat.textContent = `Steps: ${state.steps}`;
    mistakesStat.textContent = `Strikes: ${state.mistakes}/${state.maxMistakes}`;
    mistakesStat.classList.toggle("warn", state.mistakes > 0);

    // Rows
    renderRow(cardA, roleA, formulaA, barA, footA, state.rowA, largerKey === "rowA", p);
    renderRow(cardB, roleB, formulaB, barB, footB, state.rowB, largerKey === "rowB", p);

    // Action panel
    const largerName = largerKey === "rowA" ? "Row A" : "Row B";
    const smallerName = largerKey === "rowA" ? "Row B" : "Row A";
    if (playing) {
      actionPrompt.textContent = `Subtract ${smallerName} (${smaller.r}) from ${largerName} (${larger.r}) — max exact multiple is ×${maxQ}:`;
    } else if (state.status === "won") {
      actionPrompt.textContent = `Secret key d = ${state.forgedD} forged! Pick another puzzle or reset to play again.`;
    } else {
      actionPrompt.textContent = `Round over. Secret key was d = ${p.d}. Reset or pick another puzzle to try again.`;
    }

    btnSub1.disabled = !playing || maxQ < 1;
    btnSub10.disabled = !playing || maxQ < 10;
    btnSubMax.disabled = !playing || maxQ < 1;
    btnSubMax.textContent = playing ? `Subtract ×Max (×${maxQ})` : "Subtract ×Max";

    qInput.disabled = !playing;
    qApplyBtn.disabled = !playing;
    dInput.disabled = !playing;
    dSubmitBtn.disabled = !playing;

    undoBtn.disabled = !playing || state.history.length === 0;
    giveUpBtn.disabled = !playing;

    // Live RSA verification box on win
    if (state.status === "won" && state.verification) {
      const v = state.verification;
      verifyBox.hidden = false;
      verifyTitle.textContent = `Live RSA Verification Passed (d = ${state.forgedD})`;
      verifyInv.textContent = `${p.e} · ${state.forgedD} = ${p.e * state.forgedD} ≡ 1 (mod ${p.phi})`;
      verifyRsa.textContent = `Message M = ${v.M} → Encrypt C = ${v.M}^${p.e} mod ${p.n} = ${v.C} → Decrypt ${v.C}^${state.forgedD} mod ${p.n} = ${v.decrypted} ✓`;
    } else {
      verifyBox.hidden = true;
    }

    // Step history
    if (state.log.length > 0) {
      stepLog.hidden = false;
      stepLog.textContent = "";
      state.log.forEach((entry) => {
        const li = document.createElement("li");
        li.textContent = `#${entry.step}: Row ${entry.from} − ${entry.q}×Row ${entry.sub} → r = ${entry.r} (ce = ${formatSigned(entry.ce)}, cφ = ${formatSigned(entry.cphi)})`;
        stepLog.appendChild(li);
      });
    } else {
      stepLog.hidden = true;
    }

    // Status line
    statusEl.textContent = state.lastMessage;
    statusEl.className = "";
    if (state.status === "won") {
      statusEl.classList.add("win");
    } else if (state.status === "lost") {
      statusEl.classList.add("lose");
    }

    if (window.Track && typeof window.Track.state === "function") {
      window.Track.state(Core.serializeState(state));
    }
  }

  function applySubtraction(q) {
    const prevStatus = state.status;
    state = Core.subtractStep(state, q);
    if (prevStatus === "playing" && state.status !== "playing") {
      qInput.value = "";
      dInput.value = "";
    }
    render();
  }

  function startPuzzle(index) {
    state = Core.start({ puzzleIndex: index });
    puzzleSelect.value = String(state.puzzleIndex);
    qInput.value = "";
    dInput.value = "";
    if (window.Track && typeof window.Track.start === "function") {
      window.Track.start();
    }
    render();
  }

  btnSub1.addEventListener("click", () => applySubtraction(1));
  btnSub10.addEventListener("click", () => applySubtraction(10));
  btnSubMax.addEventListener("click", () => {
    const { maxQ } = Core.getLargerSmaller(state);
    applySubtraction(maxQ);
  });

  function handleCustomQ() {
    const val = qInput.value.trim();
    if (val === "") {
      applySubtraction(NaN);
      return;
    }
    applySubtraction(Number(val));
    qInput.value = "";
  }

  qApplyBtn.addEventListener("click", handleCustomQ);
  qInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      handleCustomQ();
    }
  });

  function handleSubmitD() {
    const val = dInput.value.trim();
    state = Core.submitKey(state, val === "" ? NaN : Number(val));
    if (state.status !== "playing") {
      dInput.value = "";
    }
    render();
  }

  dSubmitBtn.addEventListener("click", handleSubmitD);
  dInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      handleSubmitD();
    }
  });

  undoBtn.addEventListener("click", () => {
    state = Core.undo(state);
    render();
  });

  giveUpBtn.addEventListener("click", () => {
    state = Core.giveUp(state);
    render();
  });

  resetBtn.addEventListener("click", () => {
    startPuzzle(state.puzzleIndex);
  });

  puzzleSelect.addEventListener("change", () => {
    startPuzzle(Number(puzzleSelect.value));
  });

  populatePuzzles();
  render();
})();
