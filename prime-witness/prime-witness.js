"use strict";

/*
 * Prime or Impostor? — UI controller.
 *
 * Drives the interactive primality-testing workbench using PrimeWitnessCore:
 * players inspect 6 odd candidates per batch with Fermat and Strong (Miller–Rabin)
 * witness tests, classify each as Prime or Composite, and win by finishing the
 * batch with at most one mistake.
 */

(function () {
  const C = PrimeWitnessCore;

  const $ = (id) => document.getElementById(id);
  const batchLabelEl = $("batchLabel");
  const scoreSummaryEl = $("scoreSummary");
  const candidatesEl = $("candidates");
  const candNumEl = $("candNum");
  const candDecompEl = $("candDecomp");
  const revealBoxEl = $("revealBox");
  const baseRowEl = $("baseRow");
  const randBaseBtn = $("randBaseBtn");
  const fermatBtn = $("fermatBtn");
  const strongBtn = $("strongBtn");
  const markPrimeBtn = $("markPrimeBtn");
  const markCompBtn = $("markCompBtn");
  const nextBtn = $("nextBtn");
  const logEl = $("log");
  const statusEl = $("status");
  const newBatchBtn = $("newBatchBtn");
  const resetBtn = $("resetBtn");
  const modeRadios = document.querySelectorAll('input[name="mode"]');

  let state = C.start({ mode: "standard", batchIndex: 0 });
  let selectedBase = 2;
  let randomMode = false;

  function factorTwoPower(n) {
    let d = n - 1;
    let s = 0;
    while (d % 2 === 0) {
      d /= 2;
      s++;
    }
    return { s, d };
  }

  function formatReveal(cand) {
    if (cand.kind === "prime") {
      return `${cand.n} is a genuine prime.`;
    }
    const fact = C.formatFactors(cand.n);
    if (cand.kind === "carmichael") {
      return `${cand.n} = ${fact} \u2014 Carmichael impostor (fools every coprime Fermat base)!`;
    }
    return `${cand.n} = ${fact} \u2014 composite.`;
  }

  function renderCandidates() {
    candidatesEl.textContent = "";
    state.candidates.forEach((cand, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cand-btn";
      if (cand.correct === true) btn.classList.add("ok");
      if (cand.correct === false) btn.classList.add("err");
      btn.setAttribute("aria-pressed", String(idx === state.selected));

      const numSpan = document.createElement("span");
      numSpan.textContent = String(cand.n);

      const badge = document.createElement("span");
      badge.className = "cand-badge";
      if (cand.verdict === null) {
        badge.textContent = cand.logs.length > 0 ? `${cand.logs.length} test${cand.logs.length === 1 ? "" : "s"}` : "untested";
      } else if (cand.correct) {
        badge.textContent = cand.verdict === "prime" ? "\u2713 Prime" : "\u2713 Impostor";
      } else {
        badge.textContent = cand.kind === "prime" ? "\u2717 Was prime" : "\u2717 Impostor";
      }

      btn.setAttribute(
        "aria-label",
        `Candidate ${cand.n}, ${cand.verdict === null ? "unclassified" : cand.correct ? "classified correctly" : "classified incorrectly"}`
      );
      btn.appendChild(numSpan);
      btn.appendChild(badge);
      btn.addEventListener("click", () => {
        state = C.select(state, idx);
        render();
      });
      candidatesEl.appendChild(btn);
    });
  }

  function renderLog(cand) {
    logEl.textContent = "";
    if (cand.logs.length === 0) {
      const p = document.createElement("p");
      p.className = "log-empty";
      p.textContent = "No tests run on this candidate yet. Pick a base and run a Fermat or Strong test.";
      logEl.appendChild(p);
      return;
    }

    cand.logs.forEach((entry) => {
      const card = document.createElement("div");
      card.className = `log-entry ${entry.witness ? "witness" : "pass"}`;

      const top = document.createElement("div");
      top.className = "log-top";

      const meta = document.createElement("span");
      meta.className = "log-meta";
      if (entry.tool === "fermat") {
        meta.textContent = `Fermat (a = ${entry.a}): ${entry.a}^${entry.n - 1} \u2261 ${entry.result} (mod ${entry.n})`;
      } else {
        meta.textContent = `Strong (a = ${entry.a}): d = ${entry.d}, s = ${entry.s}`;
      }

      const tag = document.createElement("span");
      tag.className = "log-tag";
      tag.textContent = entry.witness ? "Composite witness!" : "Passes";

      top.appendChild(meta);
      top.appendChild(tag);
      card.appendChild(top);

      if (entry.tool === "strong") {
        const chainEl = document.createElement("div");
        chainEl.className = "chain";
        entry.chain.forEach((node, i) => {
          if (i > 0) {
            const arr = document.createElement("span");
            arr.className = "chain-arrow";
            arr.textContent = "\u2192";
            chainEl.appendChild(arr);
          }
          const pill = document.createElement("span");
          pill.className = "chain-node";
          if (entry.reason === "nontrivial-sqrt" && i === entry.rootStep) {
            pill.classList.add("root");
            pill.title = "Nontrivial square root of 1 (mod n)";
          } else if (node.value === 1 || node.value === entry.n - 1) {
            pill.classList.add("one");
          }
          pill.textContent = node.value === entry.n - 1 ? `${node.value} (\u22121)` : String(node.value);
          chainEl.appendChild(pill);
        });
        card.appendChild(chainEl);
      }

      const note = document.createElement("p");
      note.className = "log-note";
      if (entry.tool === "fermat") {
        if (entry.factorHint) {
          note.textContent = `gcd(${entry.a}, ${entry.n}) = ${entry.factorHint} shares a factor directly!`;
        } else if (entry.witness) {
          note.textContent = `Remainder is ${entry.result} \u2260 1, so ${entry.n} cannot be prime.`;
        } else {
          note.textContent = "Passes Fermat for this base. Try more bases or the Strong test.";
        }
      } else {
        if (entry.reason === "nontrivial-sqrt") {
          const hint = entry.factorHint ? ` (gcd(${entry.nontrivialRoot} \u2212 1, ${entry.n}) = ${entry.factorHint})` : "";
          note.textContent = `Nontrivial square root of 1: ${entry.nontrivialRoot}\u00b2 \u2261 1 (mod ${entry.n}), unmasking ${entry.n}${hint}!`;
        } else if (entry.witness) {
          note.textContent = `Chain finishes at ${entry.fermatResult} \u2260 1 (mod ${entry.n}), proving ${entry.n} is composite.`;
        } else {
          note.textContent = "Squaring chain passes (hits 1 or \u22121 cleanly).";
        }
      }
      card.appendChild(note);
      logEl.appendChild(card);
    });
  }

  function render() {
    const cand = state.candidates[state.selected];
    const modeTitle = state.mode === "carmichael" ? "Carmichael challenge" : "Standard batch";
    batchLabelEl.textContent = `${modeTitle} ${state.batchIndex + 1}`;
    scoreSummaryEl.innerHTML =
      `Classified: <strong>${state.solved} / ${state.candidates.length}</strong> &middot; ` +
      `Mistakes: <strong>${state.mistakes} / ${state.maxMistakes}</strong>`;

    renderCandidates();

    candNumEl.textContent = `n = ${cand.n}`;
    const { s, d } = factorTwoPower(cand.n);
    candDecompEl.innerHTML = `n &minus; 1 = 2<sup>${s}</sup> &middot; ${d}`;

    const showReveal = cand.verdict !== null || state.status !== "playing";
    if (showReveal) {
      revealBoxEl.hidden = false;
      revealBoxEl.className = "reveal-box";
      if (cand.correct === true) revealBoxEl.classList.add("ok");
      else if (cand.correct === false) revealBoxEl.classList.add("err");
      revealBoxEl.textContent = formatReveal(cand);
    } else {
      revealBoxEl.hidden = true;
    }

    const playing = state.status === "playing";
    const canClassify = playing && cand.verdict === null;
    fermatBtn.disabled = !playing;
    strongBtn.disabled = !playing;
    markPrimeBtn.disabled = !canClassify;
    markCompBtn.disabled = !canClassify;

    const hasRemaining = playing && state.solved < state.candidates.length && cand.verdict !== null;
    nextBtn.hidden = !hasRemaining;

    baseRowEl.querySelectorAll(".base-btn").forEach((btn) => {
      const val = btn.dataset.base;
      const active = randomMode ? val === "random" : val === String(selectedBase);
      btn.setAttribute("aria-pressed", String(active));
    });

    renderLog(cand);

    statusEl.className = "";
    if (state.status === "won") {
      statusEl.classList.add("win");
      statusEl.textContent =
        state.mistakes === 0
          ? `Clean sweep! You classified all ${state.candidates.length} numbers without a single mistake.`
          : `Batch cleared with 1 mistake! All impostors unmasked.`;
    } else if (state.status === "lost") {
      statusEl.classList.add("lose");
      statusEl.textContent =
        `Too many mistakes (${state.mistakes}). Click any candidate above to inspect its factorization, or try a new batch.`;
    } else {
      statusEl.textContent = state.lastMessage || "Pick a base and run a witness test, then classify this candidate.";
    }

    if (typeof Track !== "undefined" && Track.state) {
      Track.state({
        mode: state.mode,
        batchIndex: state.batchIndex,
        selected: state.selected,
        candidate: cand.n,
        solved: state.solved,
        mistakes: state.mistakes,
        status: state.status,
      });
    }
  }

  function activeBaseFor(n) {
    if (randomMode) return C.randomCoprimeBase(n);
    return selectedBase;
  }

  baseRowEl.addEventListener("click", (ev) => {
    const btn = ev.target.closest(".base-btn");
    if (!btn) return;
    if (btn.dataset.base === "random") {
      randomMode = true;
    } else {
      randomMode = false;
      selectedBase = Number(btn.dataset.base);
    }
    render();
  });

  fermatBtn.addEventListener("click", () => {
    const cand = state.candidates[state.selected];
    const base = activeBaseFor(cand.n);
    state = C.runTest(state, "fermat", base);
    render();
  });

  strongBtn.addEventListener("click", () => {
    const cand = state.candidates[state.selected];
    const base = activeBaseFor(cand.n);
    state = C.runTest(state, "strong", base);
    render();
  });

  markPrimeBtn.addEventListener("click", () => {
    state = C.classify(state, "prime");
    render();
  });

  markCompBtn.addEventListener("click", () => {
    state = C.classify(state, "composite");
    render();
  });

  nextBtn.addEventListener("click", () => {
    state = C.select(state, C.nextUnclassified(state));
    render();
  });

  newBatchBtn.addEventListener("click", () => {
    state = C.start({ mode: state.mode, batchIndex: state.batchIndex + 1 });
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = C.start({ mode: state.mode, batchIndex: state.batchIndex });
    render();
  });

  modeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      state = C.start({ mode: radio.value, batchIndex: 0 });
      render();
    });
  });

  render();
})();
