/*
 * Crack the Cipher (rsa-129-crack) — UI controller.
 *
 * Connects the three cryptanalysis levels in Rsa129CrackCore (shared-prime gcd,
 * Fermat's difference of squares, and the quadratic sieve congruence of squares)
 * to the DOM, handling mouse/touch/keyboard input, status updates, and
 * progress reporting via Track.state().
 */
"use strict";

(() => {
  const Core = Rsa129CrackCore;
  const stageEl = document.getElementById("stage");
  const statusEl = document.getElementById("status");
  const levelBar = document.getElementById("levelBar");
  const actionBtn = document.getElementById("actionBtn");
  const nextBtn = document.getElementById("nextBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({ level: "shared", puzzleIndex: 0 });
  let sharedPicks = [];
  let statusText = "Select two public keys that might share a prime factor, then run gcd.";
  let statusClass = "";

  function setStatus(text, cls) {
    statusText = text;
    statusClass = cls || "";
    statusEl.textContent = statusText;
    statusEl.className = statusClass;
  }

  function defaultPrompt(st) {
    if (st.level === "shared") {
      return "Select two public keys that might share a prime factor, then click Run gcd.";
    }
    if (st.level === "fermat") {
      return st.isSquare
        ? `a = ${st.a} already gives a perfect square (${st.diff} = ${st.b}²)! Click Split n to crack it.`
        : `Step a upward from ${st.a0} until a² − ${st.n} is a perfect square, then click Split n.`;
    }
    return "Toggle smooth relations until every prime badge is even, then click Combine & Crack.";
  }

  function loadPuzzle(level, puzzleIndex) {
    state = Core.start({ level, puzzleIndex });
    sharedPicks = [];
    setStatus(defaultPrompt(state), "");
    render();
  }

  function renderLevelBar() {
    const btns = levelBar.querySelectorAll("button[data-level]");
    for (const btn of btns) {
      btn.setAttribute("aria-pressed", btn.dataset.level === state.level ? "true" : "false");
    }
  }

  function renderShared() {
    const head = document.createElement("div");
    head.className = "panel-head";
    head.innerHTML =
      `<p class="panel-title">Level 1: Shared-Prime Blunder</p>` +
      `<span class="meter">Strikes: ${state.strikes} / ${state.maxStrikes}</span>`;

    const desc = document.createElement("p");
    desc.className = "panel-desc";
    desc.textContent = "Four RSA moduli intercepted on the wire. Exactly two share a secret prime.";

    const grid = document.createElement("div");
    grid.className = "key-grid";
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "Intercepted public keys");

    state.keys.forEach((n, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-card";
      btn.dataset.keyIndex = String(idx);
      const isSelected = sharedPicks.includes(idx);
      const isCracked = state.solution && state.solution.pair.includes(idx);
      if (isCracked) btn.classList.add("cracked");
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      btn.disabled = Boolean(state.outcome);

      const label = document.createElement("span");
      label.className = "key-label";
      label.textContent = `Key n${idx + 1}`;

      const val = document.createElement("span");
      val.className = "key-val";
      val.textContent = String(n);

      btn.append(label, val);

      if (isCracked) {
        const fac = document.createElement("span");
        fac.className = "key-factors";
        const pairPos = state.solution.pair.indexOf(idx);
        const f = pairPos === 0 ? state.solution.factorsA : state.solution.factorsB;
        fac.textContent = `= ${f[0]} × ${f[1]}`;
        btn.append(fac);
      }

      btn.addEventListener("click", () => {
        if (state.outcome) return;
        const pos = sharedPicks.indexOf(idx);
        if (pos >= 0) {
          sharedPicks.splice(pos, 1);
        } else if (sharedPicks.length < 2) {
          sharedPicks.push(idx);
        } else {
          sharedPicks = [sharedPicks[1], idx];
        }
        render();
      });

      grid.append(btn);
    });

    stageEl.append(head, desc, grid);

    if (state.tested.length > 0) {
      const log = document.createElement("ul");
      log.className = "log-list";
      log.setAttribute("aria-label", "Tested key pairs");
      for (const t of state.tested) {
        const li = document.createElement("li");
        const verdict = t.gcd > 1 ? `shared prime ${t.gcd}!` : "coprime (strike)";
        li.textContent = `gcd(n${t.pair[0] + 1}, n${t.pair[1] + 1}) = gcd(${t.a}, ${t.b}) = ${t.gcd} — ${verdict}`;
        log.append(li);
      }
      stageEl.append(log);
    }

    actionBtn.textContent = "Run gcd";
    actionBtn.disabled = Boolean(state.outcome) || sharedPicks.length !== 2;
  }

  function renderFermat() {
    const head = document.createElement("div");
    head.className = "panel-head";
    head.innerHTML =
      `<p class="panel-title">Level 2: Close-Primes Trap (n = ${state.n})</p>` +
      `<span class="meter">Steps: ${state.steps} / ${state.maxSteps}</span>`;

    const desc = document.createElement("p");
    desc.className = "panel-desc";
    desc.textContent = `Start at a = ⌈√${state.n}⌉ = ${state.a0}. Find a where a² − ${state.n} is a perfect square b².`;

    const box = document.createElement("div");
    box.className = "fermat-box";

    const eq = document.createElement("p");
    eq.className = "fermat-eq";
    eq.textContent = `a = ${state.a}  ⇒  a² − n = ${state.a}² − ${state.n} = ${state.diff}`;

    const verdict = document.createElement("p");
    verdict.className = "fermat-verdict";
    if (state.isSquare) {
      verdict.classList.add("square");
      verdict.textContent = `Perfect square! ${state.diff} = ${state.b}² — click Split n to factor ${state.n}.`;
    } else if (state.a > state.aSol) {
      verdict.classList.add("warn");
      verdict.textContent = `${state.diff} is not a square — you overshot past the solution!`;
    } else {
      verdict.textContent = `${state.diff} is not a perfect square yet.`;
    }
    box.append(eq, verdict);

    const actions = document.createElement("div");
    actions.className = "fermat-actions";

    const stepBtn = document.createElement("button");
    stepBtn.type = "button";
    stepBtn.id = "stepBtn";
    stepBtn.textContent = "Step a + 1";
    stepBtn.disabled = Boolean(state.outcome);
    stepBtn.addEventListener("click", () => {
      const { state: next, result } = Core.fermatStep(state);
      state = next;
      handleFermatStepResult(result);
      render();
    });

    const jumpLabel = document.createElement("label");
    jumpLabel.textContent = "Jump to a ";
    const jumpInput = document.createElement("input");
    jumpInput.type = "number";
    jumpInput.id = "jumpInput";
    jumpInput.min = String(state.a0);
    jumpInput.value = String(state.a + 1);
    jumpInput.disabled = Boolean(state.outcome);
    jumpLabel.append(jumpInput);

    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.id = "jumpBtn";
    jumpBtn.textContent = "Jump";
    jumpBtn.disabled = Boolean(state.outcome);
    jumpBtn.addEventListener("click", () => {
      const val = Number(jumpInput.value);
      const { state: next, result } = Core.fermatStep(state, val);
      state = next;
      if (!result.ok && result.reason === "too-small") {
        setStatus(`Enter an integer a ≥ ${state.a0}.`, "");
      } else {
        handleFermatStepResult(result);
      }
      render();
    });

    actions.append(stepBtn, jumpLabel, jumpBtn);
    stageEl.append(head, desc, box, actions);

    const recent = state.history.slice(-5);
    const log = document.createElement("ul");
    log.className = "log-list";
    log.setAttribute("aria-label", "Fermat probe history");
    for (const h of recent) {
      const li = document.createElement("li");
      li.textContent = h.isSquare
        ? `a = ${h.a}: ${h.a}² − ${state.n} = ${h.diff} = ${h.b}² (square!)`
        : `a = ${h.a}: ${h.a}² − ${state.n} = ${h.diff}`;
      log.append(li);
    }
    stageEl.append(log);

    actionBtn.textContent = "Split n";
    actionBtn.disabled = Boolean(state.outcome);
  }

  function handleFermatStepResult(result) {
    if (result.outcome === "lose") {
      if (result.reason === "overshoot") {
        setStatus(`Overshot! a = ${result.a} went too far past the square. Reset to try again.`, "lose");
      } else {
        setStatus(`Out of steps (${state.maxSteps}/${state.maxSteps}) before finding a square. Reset to try again.`, "lose");
      }
    } else if (result.isSquare) {
      setStatus(`Found a square: ${result.diff} = ${result.b}²! Click Split n to crack ${state.n}.`, "");
    } else if (result.overshot) {
      setStatus(`Careful — a = ${result.a} overshot the square! Jump back or reset.`, "");
    } else {
      setStatus(`a = ${result.a} gives ${result.diff} (not a square). Keep stepping.`, "");
    }
  }

  function renderSieve() {
    const head = document.createElement("div");
    head.className = "panel-head";
    head.innerHTML =
      `<p class="panel-title">Level 3: Congruence of Squares (n = ${state.n})</p>` +
      `<span class="meter">Strikes: ${state.strikes} / ${state.maxStrikes}</span>`;

    const desc = document.createElement("p");
    desc.className = "panel-desc";
    desc.textContent = "Toggle smooth relations x² ≡ y (mod n) until every prime exponent sums to an even number.";

    const strip = document.createElement("div");
    strip.className = "parity-strip";
    strip.setAttribute("aria-label", "Combined exponent parity");

    const hasSelection = state.selected.length > 0;
    for (const p of Core.FACTOR_BASE) {
      const total = state.totals[p];
      const isEven = total % 2 === 0;
      const badge = document.createElement("span");
      badge.className = "parity-badge";
      badge.dataset.prime = String(p);
      if (hasSelection) {
        badge.classList.add(isEven ? "even" : "odd");
      }
      const label = p === -1 ? "−1" : String(p);
      const stateWord = hasSelection ? (isEven ? "even" : "odd") : "0";
      badge.textContent = hasSelection ? `${label}: ${total} (${stateWord})` : `${label}: 0`;
      strip.append(badge);
    }

    const list = document.createElement("div");
    list.className = "rel-list";
    list.setAttribute("role", "group");
    list.setAttribute("aria-label", "Smooth relations");

    state.relations.forEach((rel, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rel-row";
      btn.dataset.relIndex = String(idx);
      const pressed = state.selected.includes(idx);
      btn.setAttribute("aria-pressed", pressed ? "true" : "false");
      btn.disabled = Boolean(state.outcome);

      const left = document.createElement("span");
      const yStr = rel.y < 0 ? `−${Math.abs(rel.y)}` : String(rel.y);
      left.textContent = `${rel.x}² ≡ ${yStr} (mod ${state.n})`;

      const right = document.createElement("span");
      right.className = "rel-fact";
      right.textContent = Core.formatFactorization(rel.exponents);

      btn.append(left, right);
      btn.addEventListener("click", () => {
        if (state.outcome) return;
        state = Core.toggleRelation(state, idx);
        if (state.allEven) {
          setStatus("Every exponent is even! Click Combine & Crack to test gcd(|X − Y|, n).", "");
        } else {
          setStatus("Toggle rows until every prime badge turns even.", "");
        }
        render();
      });

      list.append(btn);
    });

    stageEl.append(head, desc, strip, list);

    if (state.solution && state.solution.message) {
      const banner = document.createElement("p");
      banner.className = "cipher-reveal";
      banner.textContent = `RSA-129 (1994): "${state.solution.message}"`;
      stageEl.append(banner);
    }

    actionBtn.textContent = "Combine & Crack";
    actionBtn.disabled = Boolean(state.outcome);
  }

  function render() {
    renderLevelBar();
    stageEl.innerHTML = "";
    if (state.level === "shared") renderShared();
    else if (state.level === "fermat") renderFermat();
    else renderSieve();

    statusEl.textContent = statusText;
    statusEl.className = statusClass;

    if (window.Track && typeof Track.state === "function") {
      Track.state(Core.summarize(state));
    }
  }

  actionBtn.addEventListener("click", () => {
    if (state.outcome) return;

    if (state.level === "shared") {
      if (sharedPicks.length !== 2) return;
      const { state: next, result } = Core.checkSharedPair(state, sharedPicks[0], sharedPicks[1]);
      state = next;
      if (result.ok) {
        setStatus(
          `Cracked! gcd(n${result.pair[0] + 1}, n${result.pair[1] + 1}) = ${result.sharedPrime} shatters both keys.`,
          "win"
        );
      } else if (result.outcome === "lose") {
        setStatus(
          `3 strikes — gcd(n${result.pair[0] + 1}, n${result.pair[1] + 1}) = 1. Out of probes!`,
          "lose"
        );
      } else {
        setStatus(
          `Coprime! gcd(n${result.pair[0] + 1}, n${result.pair[1] + 1}) = 1 (strike ${result.strikes}/${state.maxStrikes}). Try another pair.`,
          ""
        );
        sharedPicks = [];
      }
      render();
      return;
    }

    if (state.level === "fermat") {
      const { state: next, result } = Core.fermatSplit(state);
      state = next;
      if (result.ok) {
        setStatus(
          `Cracked! ${state.n} = ${result.a}² − ${result.b}² = ${result.p} × ${result.q}.`,
          "win"
        );
      } else if (result.outcome === "lose") {
        setStatus(
          `${result.diff} is not a perfect square and your step budget ran out.`,
          "lose"
        );
      } else {
        setStatus(
          `Not a square: ${result.a}² − ${state.n} = ${result.diff}. Step a further first.`,
          ""
        );
      }
      render();
      return;
    }

    // level === "sieve"
    const { state: next, result } = Core.combineRelations(state);
    state = next;
    if (result.ok) {
      setStatus(
        `Cracked! ${result.X}² ≡ ${result.Y}² (mod ${state.n}) ⇒ gcd(|${result.X} − ${result.Y}|, ${state.n}) = ${result.gcd}, so ${state.n} = ${result.p} × ${result.q}!`,
        "win"
      );
    } else if (result.trivial) {
      setStatus(
        `Trivial congruence: X = ${result.X}, Y = ${result.Y} (X ≡ ±Y mod ${state.n}) gives gcd = ${result.gcd}. Try another subset!`,
        ""
      );
    } else if (result.outcome === "lose") {
      setStatus(
        `3 strikes — invalid subset (${result.reason === "empty" ? "no rows selected" : "odd exponents remain"}). Reset to try again.`,
        "lose"
      );
    } else if (result.reason === "empty") {
      setStatus(`Select at least one smooth relation first (strike ${result.strikes}/${state.maxStrikes}).`, "");
    } else {
      const odds = result.oddPrimes.map((p) => (p === -1 ? "−1" : String(p))).join(", ");
      setStatus(`Odd exponents remain for {${odds}} (strike ${result.strikes}/${state.maxStrikes}). Make every badge even!`, "");
    }
    render();
  });

  levelBar.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-level]");
    if (!btn) return;
    loadPuzzle(btn.dataset.level, 0);
  });

  nextBtn.addEventListener("click", () => {
    loadPuzzle(state.level, state.puzzleIndex + 1);
  });

  resetBtn.addEventListener("click", () => {
    loadPuzzle(state.level, state.puzzleIndex);
  });

  setStatus(defaultPrompt(state), "");
  render();
})();
