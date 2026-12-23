/*
 * The Prime Padlock — UI controller.
 *
 * Drives both "Crack the Lock" (prime probing with higher/lower feedback and
 * a live work meter) and "Forge a Lock" (multiplying two primes in 1 step and
 * comparing Eve's worst-case trial divisions against Gardner's 1977 scale).
 */
"use strict";

(function () {
  const C = window.PrimePadlockCore;

  const $ = (id) => document.getElementById(id);
  const modeCrackBtn = $("modeCrack");
  const modeForgeBtn = $("modeForge");
  const crackPanel = $("crackPanel");
  const forgePanel = $("forgePanel");

  const padlockSvg = $("padlockSvg");
  const lockNumberText = $("lockNumberText");
  const lockFactorText = $("lockFactorText");
  const lockNote = $("lockNote");
  const probeMeterVal = $("probeMeterVal");
  const probeMeterFill = $("probeMeterFill");
  const rangeHint = $("rangeHint");
  const probeForm = $("probeForm");
  const probeInput = $("probeInput");
  const probeBtn = $("probeBtn");
  const probeError = $("probeError");
  const primeChips = $("primeChips");
  const probeLog = $("probeLog");
  const resultCard = $("resultCard");
  const resultTitle = $("resultTitle");
  const crackScale = $("crackScale");

  const forgePInput = $("forgeP");
  const forgeQInput = $("forgeQ");
  const forgeBtn = $("forgeBtn");
  const forgePresets = $("forgePresets");
  const forgeError = $("forgeError");
  const forgeHeadline = $("forgeHeadline");
  const forgeTrialsVal = $("forgeTrialsVal");
  const forgeScale = $("forgeScale");

  const tierGroup = $("tierGroup");
  const nextBtn = $("nextBtn");
  const resetBtn = $("resetBtn");
  const statusEl = $("status");

  let state = C.start({ tier: 0, puzzleIndex: 0 });
  let lastError = "";
  let forgeErrorMsg = "";

  function renderScale(container, currentLabel, currentLog10, currentTrialsText) {
    const maxLog = 65; // RSA-129 is ~62.3; keeps 4-digit..129-digit visually distinct
    const items = [
      {
        label: currentLabel,
        stat: currentTrialsText,
        log10: currentLog10,
        current: true,
      },
      ...C.GARDNER_SCALE.slice(0, 3).map((g) => ({
        label: g.label,
        stat: `${g.trialsText} · ${g.timeText}`,
        log10: g.log10Trials,
        current: false,
      })),
    ];

    container.innerHTML = "";
    for (const item of items) {
      const pct = Math.max(4, Math.min(100, (item.log10 / maxLog) * 100));
      const row = document.createElement("div");
      row.className = "scale-row" + (item.current ? " current" : "");

      const head = document.createElement("div");
      head.className = "scale-head";
      const nameSpan = document.createElement("span");
      nameSpan.className = "scale-name";
      nameSpan.textContent = item.label;
      const statSpan = document.createElement("span");
      statSpan.className = "scale-stat";
      statSpan.textContent = item.stat;
      head.append(nameSpan, statSpan);

      const track = document.createElement("div");
      track.className = "scale-track";
      const fill = document.createElement("div");
      fill.className = "scale-fill";
      fill.style.width = pct.toFixed(1) + "%";
      track.append(fill);

      row.append(head, track);
      container.append(row);
    }
  }

  function renderTiers() {
    tierGroup.innerHTML = "";
    C.TIERS.forEach((tier, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = tier.label;
      btn.setAttribute("aria-pressed", String(state.tier === idx));
      btn.addEventListener("click", () => {
        state = C.start({
          tier: idx,
          puzzleIndex: 0,
          mode: "crack",
          forgeP: state.forgeP,
          forgeQ: state.forgeQ,
        });
        lastError = "";
        probeInput.value = "";
        render();
      });
      tierGroup.append(btn);
    });
  }

  function renderForgePresets() {
    forgePresets.innerHTML = "";
    for (const preset of C.FORGE_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = preset.label;
      btn.addEventListener("click", () => {
        forgePInput.value = String(preset.p);
        forgeQInput.value = String(preset.q);
        applyForge();
      });
      forgePresets.append(btn);
    }
  }

  function renderForge() {
    const forged = C.forge(state.forgeP, state.forgeQ);
    forgeError.textContent = forgeErrorMsg;
    if (!forged.ok) return;
    forgeHeadline.textContent = `${forged.p} × ${forged.q} = ${forged.n} (${forged.digits} digits) — locked in 1 step`;
    forgeTrialsVal.textContent = `${forged.worstCaseTrials.toLocaleString()} primes (up to √n = ${forged.sqrtBound})`;
    renderScale(
      forgeScale,
      `Your lock (${forged.digits} digits, n = ${forged.n})`,
      forged.log10Trials,
      `${forged.worstCaseTrials.toLocaleString()} worst-case prime trials`
    );
  }

  function renderCrack() {
    padlockSvg.classList.toggle("unlocked", state.status === "won");
    padlockSvg.classList.toggle("failed", state.status === "lost");
    lockNumberText.textContent = String(state.n);

    if (state.status === "won" || state.status === "lost") {
      lockFactorText.textContent = `${state.p} × ${state.q}`;
    } else {
      lockFactorText.textContent = "? × ?";
    }
    lockNote.textContent = `${C.TIERS[state.tier].label} lock #${state.puzzleIndex + 1} · ${state.note}`;

    const used = state.probes.length;
    probeMeterVal.textContent = `${used} / ${state.budget} probes (√n: ${state.worstCase} primes)`;
    const pct = Math.min(100, (used / state.budget) * 100);
    probeMeterFill.style.width = pct.toFixed(1) + "%";
    probeMeterFill.classList.toggle("good", state.status === "won");
    probeMeterFill.classList.toggle("warn", state.status === "lost" || (state.status === "playing" && used >= state.budget - 1));

    if (state.status === "playing") {
      rangeHint.innerHTML =
        `Smaller prime factor <strong>p</strong> is between <strong>${state.lowBound}</strong> and <strong>${state.highBound}</strong> (⌊√${state.n}⌋ = ${state.sqrtBound}).`;
    } else {
      rangeHint.innerHTML =
        `Trapdoor factors: <strong>${state.p} × ${state.q} = ${state.n}</strong> (⌊√${state.n}⌋ = ${state.sqrtBound}).`;
    }

    probeInput.disabled = state.status !== "playing";
    probeBtn.disabled = state.status !== "playing";
    probeError.textContent = lastError;

    // Candidate primes <= floor(sqrt(n))
    const testedMap = new Map(state.probes.map((entry) => [entry.d, entry]));
    const primes = C.candidatePrimes(state.n);
    primeChips.innerHTML = "";
    for (const prime of primes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = String(prime);
      btn.dataset.prime = String(prime);
      const entry = testedMap.get(prime);
      if (entry) {
        btn.className = entry.hit ? "hit" : "tested";
        btn.disabled = true;
        btn.setAttribute("aria-label", entry.hit ? `${prime}, factor found` : `${prime}, already tested`);
      } else {
        if (state.status !== "playing") {
          btn.disabled = true;
        } else if (prime < state.lowBound || prime > state.highBound) {
          btn.className = "eliminated";
        }
        btn.setAttribute("aria-label", `Test prime ${prime}`);
        btn.addEventListener("click", () => handleProbe(prime));
      }
      primeChips.append(btn);
    }

    // Probe log (newest first so the latest hint is immediately visible)
    probeLog.innerHTML = "";
    for (let i = state.probes.length - 1; i >= 0; i--) {
      const entry = state.probes[i];
      const li = document.createElement("li");
      if (entry.hit) li.className = "hit";

      const eq = document.createElement("span");
      eq.textContent = `${state.n} ÷ ${entry.d} = ${entry.quotient} rem ${entry.remainder}`;

      const dir = document.createElement("span");
      dir.className = "probe-dir";
      if (entry.hit) {
        dir.textContent = "Cracked!";
      } else if (entry.pastSqrt) {
        dir.textContent = `Past √${state.n} — try lower`;
      } else if (entry.direction === "higher") {
        dir.textContent = "Try higher";
      } else {
        dir.textContent = "Try lower";
      }

      li.append(eq, dir);
      probeLog.append(li);
    }

    // Result & Gardner scale comparison
    if (state.status === "won" || state.status === "lost") {
      resultCard.hidden = false;
      const digits = String(state.n).length;
      if (state.status === "won") {
        resultTitle.textContent = `Cracked in ${used} ${used === 1 ? "probe" : "probes"} (vs. ${state.worstCase} worst-case √n trials):`;
      } else {
        resultTitle.textContent = `Trapdoor held after ${used} probes (${state.n} = ${state.p} × ${state.q}):`;
      }
      renderScale(
        crackScale,
        `This lock (${digits} digits, n = ${state.n})`,
        Math.log10(Math.max(1, state.worstCase)),
        `${state.worstCase} worst-case trials · you used ${used}`
      );
    } else {
      resultCard.hidden = true;
    }
  }

  function renderStatus() {
    statusEl.className = "";
    if (state.mode === "forge") {
      statusEl.textContent = "Pick any two primes to see how fast a lock snaps shut compared to cracking it.";
      return;
    }
    if (state.status === "won") {
      statusEl.className = "win";
      const nProbes = state.probes.length;
      statusEl.textContent = `Unlocked! ${state.n} = ${state.p} × ${state.q}, cracked in ${nProbes} ${nProbes === 1 ? "probe" : "probes"}.`;
    } else if (state.status === "lost") {
      statusEl.className = "lose";
      statusEl.textContent = `Out of probes! The secret factors of ${state.n} were ${state.p} and ${state.q}.`;
    } else if (state.probes.length === 0) {
      statusEl.textContent = `Crack ${state.n} within ${state.budget} prime probes.`;
    } else {
      const left = state.budget - state.probes.length;
      const last = state.probes[state.probes.length - 1];
      const hint = last.direction === "higher" ? "higher" : "lower";
      statusEl.textContent = `${state.n} mod ${last.d} = ${last.remainder} (try ${hint}). ${left} ${left === 1 ? "probe" : "probes"} left.`;
    }
  }

  function render() {
    const isForge = state.mode === "forge";
    modeCrackBtn.setAttribute("aria-pressed", String(!isForge));
    modeForgeBtn.setAttribute("aria-pressed", String(isForge));
    crackPanel.hidden = isForge;
    forgePanel.hidden = !isForge;

    renderTiers();
    if (isForge) {
      renderForge();
    } else {
      renderCrack();
    }
    renderStatus();

    if (window.Track && typeof window.Track.state === "function") {
      window.Track.state({
        mode: state.mode,
        tier: state.tierId,
        n: state.n,
        probes: state.probes.map((p) => p.d),
        budget: state.budget,
        lowBound: state.lowBound,
        highBound: state.highBound,
        status: state.status,
      });
    }
  }

  function handleProbe(divisor) {
    const res = C.probe(state, divisor);
    if (res.error) {
      lastError = res.error;
    } else {
      state = res.state;
      lastError = "";
      probeInput.value = "";
    }
    render();
  }

  function applyForge() {
    const p = Number(forgePInput.value);
    const q = Number(forgeQInput.value);
    const res = C.forge(p, q);
    if (!res.ok) {
      forgeErrorMsg = res.error;
    } else {
      forgeErrorMsg = "";
      state = Object.assign({}, state, { forgeP: res.p, forgeQ: res.q });
    }
    render();
  }

  modeCrackBtn.addEventListener("click", () => {
    if (state.mode !== "crack") {
      state = Object.assign({}, state, { mode: "crack" });
      render();
    }
  });

  modeForgeBtn.addEventListener("click", () => {
    if (state.mode !== "forge") {
      state = Object.assign({}, state, { mode: "forge" });
      forgePInput.value = String(state.forgeP);
      forgeQInput.value = String(state.forgeQ);
      forgeErrorMsg = "";
      render();
    }
  });

  probeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!probeInput.value.trim()) {
      lastError = "Enter a prime number to test.";
      render();
      return;
    }
    handleProbe(Number(probeInput.value));
  });

  forgeBtn.addEventListener("click", applyForge);
  forgePInput.addEventListener("keydown", (e) => { if (e.key === "Enter") applyForge(); });
  forgeQInput.addEventListener("keydown", (e) => { if (e.key === "Enter") applyForge(); });

  nextBtn.addEventListener("click", () => {
    state = C.start({
      tier: state.tier,
      puzzleIndex: state.puzzleIndex + 1,
      mode: "crack",
      forgeP: state.forgeP,
      forgeQ: state.forgeQ,
    });
    lastError = "";
    probeInput.value = "";
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = C.start({
      tier: state.tier,
      puzzleIndex: state.puzzleIndex,
      mode: "crack",
      forgeP: state.forgeP,
      forgeQ: state.forgeQ,
    });
    lastError = "";
    probeInput.value = "";
    render();
  });

  renderForgePresets();
  render();
})();
